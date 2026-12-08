/**
 * Pure computations behind the desk snapshot (contracts/desk-snapshot.ts). The builder script does the reading;
 * everything here is deterministic and unit-tested.
 *
 * Price rule: the stored Stooq series (split and dividend adjusted) is the history; stored Schwab daily bars are
 * used only for dates after the last Stooq date of the same series, so the two adjustments never alternate.
 */
import {
  DESK_INDEXES,
  DESK_SNAPSHOT_SCHEMA_VERSION,
  type DeskBreadth,
  type DeskCompany,
  type DeskConsensus,
  type DeskIndex,
  type DeskIndexFilter,
  type DeskIndexView,
  type DeskReportSession,
  type DeskInsiderSummary,
  type DeskLive,
  type DeskOptions,
  type DeskReturns,
  type DeskSector,
  type DeskSectorSource,
  type DeskShortInterest,
  type DeskSnapshot,
  type DeskSnapshotInputs,
} from "../../contracts/desk-snapshot";
import { eveningCaptureDay, releaseSession } from "./earnings-moves";
import type { YahooReading } from "./yahoo-consensus";

export interface StoredCloseRow {
  date: string;
  close: number | null;
  source: string;
  /** Shares traded (Stooq's history is adjusted for splits like its closes); only the dollar volume reads it. */
  volume?: number | null;
}

export interface Close {
  date: string;
  close: number;
}

const DAY_MS = 86_400_000;
const SPARK_LENGTH = 63;
/** A look-back base further than this from its anchor date is treated as missing, not as a long-gone close. */
const MAX_BASE_GAP_DAYS = 10;
/**
 * A company whose shares have not traded for this many sessions has left trading: a closed merger, a delisting (rule
 * of 2026-12-07). Seven and not fewer: a halt of a few sessions is not a departure.
 */
export const LEFT_TRADING_SESSIONS = 7;

/** How many of the calendar's sessions lie after `lastDate`, up to and including `session`. */
export function sessionsBehind(calendar: string[], lastDate: string, session: string): number {
  let count = 0;
  for (const date of calendar) if (date > lastDate && date <= session) count++;
  return count;
}

// ---------------------------------------------------------------------------
// dates
// ---------------------------------------------------------------------------
function toUtc(date: string): number {
  return Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** Calendar month shift; the day is clamped to the target month's last day (31 Mar − 1 month = 28/29 Feb). */
export function addMonths(date: string, months: number): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7)) - 1 + months;
  const day = Number(date.slice(8, 10));
  const targetYear = year + Math.floor(month / 12);
  const targetMonth = ((month % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return fromUtc(Date.UTC(targetYear, targetMonth, Math.min(day, lastDay)));
}

// ---------------------------------------------------------------------------
// series
// ---------------------------------------------------------------------------
/**
 * The session's provisional close from the intraday prices, after the series' last stored close. A series that already
 * has a close on or after the session keeps it (an official close always wins), and a missing price changes nothing.
 * `tradedOn` is the New York day of the quote's last regular-session trade, where the quote tells it: a price last
 * traded on another day is no close of this session. A share that has left the market keeps answering with its last
 * price (AES and Bio-Techne after their mergers closed on 2026-12-02), and before the open every quote still holds
 * the close of the session before.
 */
export function withLiveClose(series: Close[], session: string, last: number | null | undefined, tradedOn?: string | null): Close[] {
  if (!series.length || typeof last !== "number" || !Number.isFinite(last) || last <= 0) return series;
  if (tradedOn && tradedOn !== session) return series;
  if (series.at(-1)!.date >= session) return series;
  return [...series, { date: session, close: last }];
}

/** Stooq history plus Schwab bars after the last Stooq date; ascending, one close per date, positive closes only. */
export function spliceCloses(rows: StoredCloseRow[]): Close[] {
  let lastStooq = "";
  for (const row of rows) if (row.source === "stooq" && row.date > lastStooq) lastStooq = row.date;
  const byDate = new Map<string, number>();
  for (const row of rows) if (row.source === "stooq" && row.close !== null) byDate.set(row.date, row.close);
  for (const row of rows) if (row.source === "schwab" && row.close !== null && row.date > lastStooq) byDate.set(row.date, row.close);
  return [...byDate]
    .filter(([, close]) => Number.isFinite(close) && close > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, close]) => ({ date, close }));
}

/**
 * Mean dollars traded a day over the last `sessions` stored sessions (close times volume, spliced as spliceCloses:
 * Stooq history, Schwab bars after the last Stooq date); null with fewer than 21 sessions that have both.
 */
export function meanDollarVolume(rows: StoredCloseRow[], sessions = 63): number | null {
  let lastStooq = "";
  for (const row of rows) if (row.source === "stooq" && row.date > lastStooq) lastStooq = row.date;
  const byDate = new Map<string, number>();
  for (const row of rows) {
    if (row.source !== "stooq" && !(row.source === "schwab" && row.date > lastStooq)) continue;
    const close = row.close === null ? NaN : Number(row.close), volume = row.volume === null || row.volume === undefined ? NaN : Number(row.volume);
    if (close > 0 && volume > 0) byDate.set(row.date, close * volume);
  }
  const last = [...byDate].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).slice(-sessions);
  return last.length >= 21 ? Math.round(last.reduce((sum, [, dollars]) => sum + dollars, 0) / last.length) : null;
}

/** Latest close dated on or before `date` (binary search on an ascending series). */
export function closeOnOrBefore(series: Close[], date: string): Close | null {
  let low = 0;
  let high = series.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (series[mid].date <= date) {
      found = mid;
      low = mid + 1;
    } else high = mid - 1;
  }
  return found >= 0 ? series[found] : null;
}

function lookbackReturn(series: Close[], end: number, anchor: string): number | null {
  const base = closeOnOrBefore(series, anchor);
  if (!base || daysBetween(base.date, anchor) > MAX_BASE_GAP_DAYS) return null;
  return end / base.close - 1;
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function roundPrice(value: number): number {
  return value >= 1 ? Math.round(value * 100) / 100 : Math.round(value * 10_000) / 10_000;
}

export interface SeriesMetrics {
  close: number;
  lastDate: string;
  returns: DeskReturns;
  high52: number | null;
  low52: number | null;
  /** The series covers the whole 52-week window (needed before calling a close a 52-week high or low). */
  fullYear: boolean;
  ma50: number | null;
  ma200: number | null;
  vol20: number | null;
  spark: number[];
}

const NO_RETURNS: DeskReturns = { d1: null, w1: null, m1: null, m3: null, ytd: null, y1: null };

/**
 * Metrics of one series at the snapshot session. A series whose last close is older than the session keeps its
 * close and range but gets no returns: comparing it with the other series would mix dates.
 */
export function seriesMetrics(series: Close[], session: string, previousSession: string | null): SeriesMetrics | null {
  const last = series.at(-1);
  if (!last) return null;
  const current = last.date === session;
  const prior = series.at(-2);
  const returns: DeskReturns = current
    ? {
        d1: previousSession && prior?.date === previousSession ? last.close / prior.close - 1 : null,
        w1: lookbackReturn(series, last.close, addDays(session, -7)),
        m1: lookbackReturn(series, last.close, addMonths(session, -1)),
        m3: lookbackReturn(series, last.close, addMonths(session, -3)),
        ytd: lookbackReturn(series, last.close, `${Number(session.slice(0, 4)) - 1}-12-31`),
        y1: lookbackReturn(series, last.close, addMonths(session, -12)),
      }
    : { ...NO_RETURNS };
  const yearStart = addMonths(last.date, -12);
  const window = series.filter((point) => point.date > yearStart).map((point) => point.close);
  const closes = series.map((point) => point.close);
  let vol20: number | null = null;
  if (closes.length >= 21) {
    const logs = closes.slice(-21).map((close, index, list) => (index === 0 ? 0 : Math.log(close / list[index - 1]))).slice(1);
    const average = mean(logs);
    vol20 = Math.sqrt(logs.reduce((sum, value) => sum + (value - average) ** 2, 0) / (logs.length - 1)) * Math.sqrt(252);
  }
  return {
    close: last.close,
    lastDate: last.date,
    returns,
    high52: window.length ? Math.max(...window) : null,
    low52: window.length ? Math.min(...window) : null,
    fullYear: series[0].date <= addDays(yearStart, MAX_BASE_GAP_DAYS),
    ma50: closes.length >= 50 ? mean(closes.slice(-50)) : null,
    ma200: closes.length >= 200 ? mean(closes.slice(-200)) : null,
    vol20,
    spark: closes.slice(-SPARK_LENGTH).map(roundPrice),
  };
}

/** Paired daily returns a beta needs: about half a year of sessions. */
export const BETA_MIN_RETURNS = 120;

/**
 * The stock's beta against the benchmark (SPY): the slope of its daily returns on the benchmark's over the year to the
 * session. A return counts on a benchmark session where the stock has a close on that day and on the benchmark's
 * session before it. Null with fewer than BETA_MIN_RETURNS such returns (a new listing).
 */
export function dailyBeta(series: Close[], benchmark: Close[], session: string): number | null {
  const start = addMonths(session, -12);
  const own = new Map(series.map((point) => [point.date, point.close]));
  const market: number[] = [];
  const stock: number[] = [];
  for (let index = 1; index < benchmark.length; index++) {
    const day = benchmark[index].date;
    if (day <= start || day > session) continue;
    const now = own.get(day);
    const before = own.get(benchmark[index - 1].date);
    if (now === undefined || before === undefined) continue;
    market.push(benchmark[index].close / benchmark[index - 1].close - 1);
    stock.push(now / before - 1);
  }
  if (market.length < BETA_MIN_RETURNS) return null;
  const marketMean = mean(market);
  const stockMean = mean(stock);
  let covariance = 0;
  let variance = 0;
  for (let index = 0; index < market.length; index++) {
    covariance += (market[index] - marketMean) * (stock[index] - stockMean);
    variance += (market[index] - marketMean) ** 2;
  }
  return variance > 0 ? Math.round((covariance / variance) * 1000) / 1000 : null;
}

/** The last twelve months' dividends a share over the last close (both on today's share basis); null without a figure. */
export function dividendYield(lastYear: number | undefined, close: number): number | null {
  if (lastYear === undefined || !Number.isFinite(lastYear) || lastYear < 0 || !(close > 0)) return null;
  return Math.round((lastYear / close) * 1e6) / 1e6;
}

/** Latest date reached by at least half of the series, and the trading date before it in the calendar. */
export function resolveSession(lastDates: string[], calendar: string[]): { session: string; previousSession: string | null } | null {
  if (!lastDates.length) return null;
  const counts = new Map<string, number>();
  for (const date of lastDates) counts.set(date, (counts.get(date) ?? 0) + 1);
  // A series ending on a date also covers every earlier date: count, from the newest date down, how many reached it.
  const dates = [...counts.keys()].sort().reverse();
  let reached = 0;
  let session: string | null = null;
  for (const date of dates) {
    reached += counts.get(date)!;
    if (reached * 2 >= lastDates.length) {
      session = date;
      break;
    }
  }
  if (!session) return null;
  const previousSession = [...calendar].sort().reverse().find((date) => date < session!) ?? null;
  return { session, previousSession };
}

// ---------------------------------------------------------------------------
// earnings
// ---------------------------------------------------------------------------
const SESSION_ORDER: Record<DeskReportSession, number> = { before: 0, during: 1, after: 2 };

/**
 * The session a release came in, from the SEC's acceptance time of its 8-K (Eastern) and Yahoo's release time when
 * Yahoo holds the report. A release cannot come after its filing, so Yahoo's session counts when it is not later
 * than the filing's (a release before the open filed in the morning, or before the open filed in the evening); a
 * Yahoo session later than the filing is Yahoo's error. Without Yahoo, a filing before the open or after the close
 * dates the release; one during the session leaves it unknown (the release may have come before the open).
 */
export function reportSession(acceptedEt: string | null, yahoo: DeskReportSession | null): DeskReportSession | null {
  const filed = acceptedEt ? releaseSession(acceptedEt) : null;
  if (!filed) return yahoo;
  if (yahoo && SESSION_ORDER[yahoo] <= SESSION_ORDER[filed]) return yahoo;
  return filed === "during" ? null : filed;
}

/**
 * The first reaction to a report. With the release's session known, from the last close before the release to the
 * first close after it (`timed`, one session): a report after the close runs from that day's close, one before the
 * open from the day before. Without it (or during the session), the two sessions around the report day.
 */
export function earningsReaction(series: Close[], reportDate: string, session: DeskReportSession | null = null): { reaction: number; sessions: 1 | 2; timed: boolean; start: string; end: string } | null {
  if (session === "after" || session === "before") {
    const start = session === "after" ? series.find((point) => point.date === reportDate) : closeOnOrBefore(series, addDays(reportDate, -1));
    const end = session === "after" ? series.find((point) => point.date > reportDate) : series.find((point) => point.date === reportDate);
    if (start && end) return { reaction: end.close / start.close - 1, sessions: 1, timed: true, start: start.date, end: end.date };
  }
  const before = closeOnOrBefore(series, addDays(reportDate, -1));
  if (!before) return null;
  const after = series.find((point) => point.date > reportDate);
  if (after) return { reaction: after.close / before.close - 1, sessions: 2, timed: false, start: before.date, end: after.date };
  const onDay = series.find((point) => point.date === reportDate);
  return onDay ? { reaction: onDay.close / before.close - 1, sessions: 1, timed: false, start: before.date, end: onDay.date } : null;
}

/**
 * Return from the close that ends the reaction window to the latest close: `windowEnd` is that close's date (the
 * reaction's `end`); without it, the first session after the report.
 */
export function earningsDrift(series: Close[], reportDate: string, windowEnd: string | null = null): { drift: number; sessions: number } | null {
  const start = windowEnd ? series.findIndex((point) => point.date === windowEnd) : series.findIndex((point) => point.date > reportDate);
  if (start < 0 || start >= series.length - 1) return null;
  return { drift: series[series.length - 1].close / series[start].close - 1, sessions: series.length - 1 - start };
}

/** Close a month before the session against the close a year before it; null when either base is missing. */
export function momentum12m1(series: Close[], session: string): number | null {
  const recent = closeOnOrBefore(series, addMonths(session, -1));
  const old = closeOnOrBefore(series, addMonths(session, -12));
  if (!recent || !old || daysBetween(old.date, addMonths(session, -12)) > MAX_BASE_GAP_DAYS) return null;
  return recent.close / old.close - 1;
}

export interface ShortInterestRow {
  date: string;
  shares: number | null;
  pctFloat: number | null;
  pctShares?: number | null;
  daysToCover: number | null;
}

/** Latest reading and the change in shares short from the one before it. */
export function shortInterestSummary(rows: ShortInterestRow[]): DeskShortInterest | null {
  const sorted = [...rows].sort((a, b) => b.date.localeCompare(a.date));
  const latest = sorted[0];
  if (!latest) return null;
  const prior = sorted.find((row) => row.date < latest.date && row.shares !== null && row.shares > 0);
  return {
    date: latest.date,
    shares: latest.shares,
    pctFloat: latest.pctFloat,
    ...(latest.pctShares !== undefined ? { pctShares: latest.pctShares } : {}),
    daysToCover: latest.daysToCover,
    changePct: latest.shares !== null && prior?.shares ? latest.shares / prior.shares - 1 : null,
  };
}

export interface InsiderTradeRow {
  date: string;
  code: string;
  insider: string | null;
  shares: number | null;
  price: number | null;
  plan: boolean;
}

/** Form 4 rows on or after `since`: open-market purchases outside trading plans, and open-market sales. */
export function insiderSummary(rows: InsiderTradeRow[], since: string): DeskInsiderSummary | null {
  const recent = rows.filter((row) => row.date >= since);
  if (!recent.length) return null;
  const usd = (row: InsiderTradeRow) => (row.shares !== null && row.price !== null ? row.shares * row.price : 0);
  const buys = recent.filter((row) => row.code === "P" && !row.plan);
  const sells = recent.filter((row) => row.code === "S");
  return {
    buys: buys.length,
    buyers: new Set(buys.map((row) => (row.insider ?? "").trim().toUpperCase())).size,
    buyUsd: buys.reduce((sum, row) => sum + usd(row), 0),
    lastBuy: buys.map((row) => row.date).sort().at(-1) ?? null,
    sells: sells.length,
    sellUsd: sells.reduce((sum, row) => sum + usd(row), 0),
  };
}

/**
 * Projected next report: the report of the same quarter a year earlier plus 52 weeks (same weekday) when the
 * history has one within three weeks of the expected spot, otherwise the last report plus 13 weeks. A projection
 * that is not after the session is dropped: the company has probably reported and the data has not caught up.
 */
export function projectNextEarnings(history: string[], last: string | null, session: string): { date: string; basis: "history" | "cadence" } | null {
  if (!last) return null;
  const cadence = addDays(last, 91);
  const yearEarlier = addDays(cadence, -364);
  const match = history
    .filter((date) => date < last && Math.abs(daysBetween(date, yearEarlier)) <= 21)
    .sort((a, b) => Math.abs(daysBetween(a, yearEarlier)) - Math.abs(daysBetween(b, yearEarlier)))[0];
  const projected = match ? addDays(match, 364) : cadence;
  if (projected <= session || daysBetween(last, projected) < 28) return null;
  return { date: projected, basis: match ? "history" : "cadence" };
}

/**
 * The next report: the company's announced date where Yahoo holds one after the session, at least four weeks after the
 * last report and within 200 days, else the projection; its session as announced, else the last reports' habit.
 */
export function nextReport(
  projected: { date: string; basis: "history" | "cadence" } | null,
  reading: YahooReading | null,
  lastEarnings: string | null,
  session: string,
): { date: string; basis: "announced" | "history" | "cadence"; session: { session: DeskReportSession; basis: "announced" | "habit" } | null } | null {
  const next = reading?.next;
  const announced = next?.announced && next.date > session && daysBetween(session, next.date) <= 200 && (!lastEarnings || daysBetween(lastEarnings, next.date) >= 28) ? next : null;
  const date = announced ? { date: announced.date, basis: "announced" as const } : projected;
  if (!date) return null;
  const when = announced?.session ? { session: announced.session, basis: "announced" as const } : reading?.habit ? { session: reading.habit, basis: "habit" as const } : null;
  return { ...date, session: when };
}

/**
 * The consensus shown with a company: the latest report only when it is the desk's last report (within three days),
 * and the quarter ahead only when Yahoo has already taken in the desk's last report (else its "next" quarter may be the
 * one just reported).
 */
export function deskConsensus(reading: YahooReading | null, lastEarnings: string | null): DeskConsensus | null {
  if (!reading) return null;
  const { asOf, last, next } = reading.consensus;
  const behind = !!lastEarnings && (!last || daysBetween(last.reported, lastEarnings) > 3);
  const matched = last && lastEarnings && Math.abs(daysBetween(last.reported, lastEarnings)) <= 3 ? last : null;
  const ahead = behind ? null : next;
  return matched || ahead ? { asOf, last: matched, next: ahead } : null;
}

// ---------------------------------------------------------------------------
// Schwab inputs
// ---------------------------------------------------------------------------
export function normalizeTicker(ticker: string): string {
  return ticker.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * The vendor fields the desk still reads from Schwab: market value, and P/E and earnings per share where the filings
 * data has no per-share figure (the pages show those grey). Beta and the dividend yield are the desk's own (dailyBeta,
 * and the dividends of the company's actions file): on 4 December 2026 Schwab's beta was 0 for 35 of 1,201 companies
 * and 131 other five-decimal values were each shared by two to four companies, and its yield is the indicated dividend
 * over an older price.
 */
export interface DeskFundamentals {
  marketCap: number | null;
  pe: number | null;
  epsTtm: number | null;
  lastEarnings: string | null;
}

function positive(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function finite(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Fields of a Schwab instruments file ({instruments:[{fundamental}]}) and a quotes file ({SYMBOL:{fundamental}}). */
export function schwabFundamentals(instrumentFile: any, quoteFile: any): DeskFundamentals {
  const fundamental = instrumentFile?.instruments?.[0]?.fundamental ?? null;
  const quote = quoteFile && typeof quoteFile === "object" ? (Object.values(quoteFile)[0] as any) : null;
  const lastEarnings = String(quote?.fundamental?.lastEarningsDate ?? "").slice(0, 10);
  return {
    marketCap: positive(fundamental?.marketCap),
    pe: positive(fundamental?.peRatio ?? quote?.fundamental?.peRatio),
    epsTtm: finite(fundamental?.epsTTM),
    lastEarnings: /^\d{4}-\d{2}-\d{2}$/.test(lastEarnings) ? lastEarnings : null,
  };
}

/** One ticker of public/reports/schwab-features.json. */
export function deskOptions(feature: any): DeskOptions | null {
  if (!feature || !Array.isArray(feature.buckets)) return null;
  // five decimals: the desk shows a tenth of a percent, and the snapshot carries every S&P 500 company's buckets
  const short = (value: unknown) => { const number = finite(value); return number === null ? null : Math.round(number * 1e5) / 1e5; };
  return {
    capturedAt: String(feature.capturedAt ?? ""),
    rv20: short(feature.rv20),
    ivRvSpread: short(feature.ivRvspread),
    buckets: feature.buckets.map((bucket: any) => ({
      bucket: String(bucket.bucket),
      days: Number(bucket.dte),
      atmIv: short(bucket.atmIv),
      expectedMovePct: short(bucket.expectedMovePct),
      skew25: short(bucket.skew25),
      putCallOiRatio: short(bucket.putCallOiRatio),
    })),
  };
}

/**
 * The option features with the 20-session realized volatility of the company's own daily closes through the capture's
 * session (21 closes, annualized, as worker/lib/schwab-features.ts rv20FromCandles). The features' own figure comes
 * from the vendor's one-month price history, which holds fewer than 21 closes in a month with a holiday (19 on
 * 2026-12-07) and then gives none for any company; it stays where the company's closes do not reach the session.
 */
export function withOwnRealized(options: DeskOptions | null, closes: Close[]): DeskOptions | null {
  const session = options ? eveningCaptureDay(options.capturedAt) : null;
  if (!options || !session) return options;
  const bars = closes.filter((bar) => bar.date <= session && bar.close > 0).slice(-21);
  if (bars.length < 21 || bars.at(-1)!.date !== session) return options;
  const returns = bars.slice(1).map((bar, index) => Math.log(bar.close / bars[index].close));
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const rv20 = Math.sqrt((returns.reduce((total, value) => total + (value - mean) ** 2, 0) / (returns.length - 1)) * 252);
  const front = options.buckets.find((bucket) => bucket.atmIv !== null)?.atmIv ?? null;
  const short = (value: number) => Math.round(value * 1e5) / 1e5;
  return { ...options, rv20: short(rv20), ivRvSpread: front !== null ? short(front - rv20) : null };
}

// ---------------------------------------------------------------------------
// aggregates
// ---------------------------------------------------------------------------
function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function computeBreadth(companies: DeskCompany[], fullYear: Set<string>): DeskBreadth {
  const moves = companies.map((company) => company.returns.d1).filter((value): value is number => value !== null);
  const current = companies.filter((company) => company.returns.d1 !== null);
  const withMa50 = current.filter((company) => company.ma50 !== null);
  const withMa200 = current.filter((company) => company.ma200 !== null);
  const yearSeries = current.filter((company) => fullYear.has(company.ticker));
  return {
    measured: moves.length,
    advancers: moves.filter((move) => move > 0).length,
    decliners: moves.filter((move) => move < 0).length,
    unchanged: moves.filter((move) => move === 0).length,
    medianChange: median(moves),
    newHighs: yearSeries.filter((company) => company.high52 !== null && company.close >= company.high52).length,
    newLows: yearSeries.filter((company) => company.low52 !== null && company.close <= company.low52).length,
    aboveMa50: withMa50.filter((company) => company.close > company.ma50!).length,
    withMa50: withMa50.length,
    aboveMa200: withMa200.filter((company) => company.close > company.ma200!).length,
    withMa200: withMa200.length,
  };
}

export function computeSectors(companies: DeskCompany[]): DeskSector[] {
  const groups = new Map<string, DeskCompany[]>();
  for (const company of companies) groups.set(company.sector, [...(groups.get(company.sector) ?? []), company]);
  return [...groups]
    .map(([name, members]) => {
      const returns = { ...NO_RETURNS };
      for (const period of Object.keys(returns) as (keyof DeskReturns)[]) {
        let weight = 0;
        let sum = 0;
        for (const member of members) {
          const value = member.returns[period];
          if (value === null || member.marketCap === null) continue;
          weight += member.marketCap;
          sum += member.marketCap * value;
        }
        returns[period] = weight > 0 ? sum / weight : null;
      }
      return {
        name,
        companies: members.length,
        marketCap: members.reduce((total, member) => total + (member.marketCap ?? 0), 0),
        returns,
        advancers: members.filter((member) => (member.returns.d1 ?? 0) > 0).length,
        decliners: members.filter((member) => (member.returns.d1 ?? 0) < 0).length,
      };
    })
    .sort((a, b) => b.marketCap - a.marketCap || a.name.localeCompare(b.name));
}

/** The index lists a company is a member of, in the order of DESK_INDEXES. */
export function indexTags(cik: number, members: Record<DeskIndex, Set<number>>): DeskIndex[] {
  return DESK_INDEXES.filter((index) => members[index].has(cik));
}

/**
 * Breadth and sectors of each index filter over every company we hold (the owner's rule: a list is a filter). A
 * company's membership is its `indexes`; `fullYear` holds the tickers whose series spans the 52-week window.
 */
export function deskIndexViews(companies: DeskCompany[], fullYear: Set<string>): Record<DeskIndexFilter, DeskIndexView> {
  const view = (members: DeskCompany[]): DeskIndexView => ({ companies: members.length, breadth: computeBreadth(members, fullYear), sectors: computeSectors(members) });
  return {
    all: view(companies),
    sp500: view(companies.filter((company) => company.indexes?.includes("sp500"))),
    r1000: view(companies.filter((company) => company.indexes?.includes("r1000"))),
  };
}

// ---------------------------------------------------------------------------
// assembly
// ---------------------------------------------------------------------------
export interface DeskCompanyInput {
  cik: number;
  ticker: string;
  registryTicker: string;
  name: string;
  sector: string | null;
  industry: string | null;
  /** Only for the Russell companies outside the S&P 500 (contracts/desk-snapshot.ts). */
  sectorSource?: DeskSectorSource;
  research: boolean;
}

export interface DeskBuildInput {
  generatedAt: string;
  codeVersion: string;
  companies: DeskCompanyInput[];
  /** Spliced closes per cik. */
  closes: Map<number, Close[]>;
  benchmark: { ticker: string; closes: Close[] } | null;
  /** Keyed by normalizeTicker(). */
  fundamentals: Map<string, DeskFundamentals>;
  options: Map<string, DeskOptions>;
  /** Stored earnings event dates per cik, any order. */
  events: Map<number, string[]>;
  /** The SEC's acceptance time (Eastern) of each earnings event per cik, keyed by the event date; the earliest of a day. */
  releaseTimes?: Map<number, Map<string, string>>;
  shortInterest?: Map<number, DeskShortInterest>;
  /** Form 4 rows per cik (any period); the snapshot keeps the 90 days up to the session. */
  insiderRows?: Map<number, InsiderTradeRow[]>;
  /** The latest Yahoo look-up per company, keyed by normalizeTicker() (worker/lib/yahoo-consensus.ts). */
  yahoo?: Map<string, YahooReading>;
  /** Mean dollar volume of the last three months per cik (meanDollarVolume). */
  dollarVolumes?: Map<number, number | null>;
  /**
   * Cash dividends a share of the last twelve months per cik, on today's share basis, from the desk's company files
   * (the Screener's file: standard prices for the S&P 500, Yahoo's actions for the other Russell companies). A company
   * without an entry has no dividend yield.
   */
  dividends?: Map<number, number>;
  inputs: Omit<DeskSnapshotInputs, "companiesWithoutPrices" | "priceSeries" | "latestPriceDate">;
  /** The intraday prices already added to `closes` as the session's provisional closes (withLiveClose). */
  live?: DeskLive | null;
}

export function buildDeskSnapshot(input: DeskBuildInput): DeskSnapshot {
  const priced = input.companies.filter((company) => (input.closes.get(company.cik)?.length ?? 0) > 0);
  const calendar = input.benchmark?.closes.map((point) => point.date) ?? [...new Set(priced.flatMap((company) => input.closes.get(company.cik)!.map((point) => point.date)))];
  const resolved = resolveSession(priced.map((company) => input.closes.get(company.cik)!.at(-1)!.date), calendar);
  if (!resolved) throw new Error("No stored closes: the desk snapshot needs at least one price series");
  const { session, previousSession } = resolved;
  const fullYear = new Set<string>();
  const companies: DeskCompany[] = [];
  for (const company of priced) {
    const series = input.closes.get(company.cik)!;
    const metrics = seriesMetrics(series, session, previousSession)!;
    if (metrics.fullYear) fullYear.add(company.ticker);
    const fundamentals = input.fundamentals.get(normalizeTicker(company.ticker)) ?? null;
    const history = [...(input.events.get(company.cik) ?? [])].filter((date) => date <= session).sort();
    const candidates = [history.at(-1) ?? null, fundamentals?.lastEarnings && fundamentals.lastEarnings <= session ? fundamentals.lastEarnings : null].filter((date): date is string => !!date);
    const lastEarnings = candidates.length ? candidates.sort().at(-1)! : null;
    const yahoo = input.yahoo?.get(normalizeTicker(company.ticker)) ?? null;
    // Yahoo's session counts only when its latest report is the desk's, on the same day; the SEC's filing time decides with it
    const yahooSession = yahoo?.latestReport && yahoo.latestReport.date === lastEarnings ? yahoo.latestReport.session : null;
    const lastSession = lastEarnings ? reportSession(input.releaseTimes?.get(company.cik)?.get(lastEarnings) ?? null, yahooSession) : null;
    const reaction = lastEarnings ? earningsReaction(series, lastEarnings, lastSession) : null;
    // a company that has left trading keeps its last close and its history; no report is expected of it
    const left = sessionsBehind(calendar, metrics.lastDate, session) >= LEFT_TRADING_SESSIONS;
    const next = left ? null : nextReport(projectNextEarnings(history, lastEarnings, session), yahoo, lastEarnings, session);
    const drift = lastEarnings && metrics.lastDate === session ? earningsDrift(series, lastEarnings, reaction?.end ?? null) : null;
    companies.push({
      ticker: company.ticker,
      registryTicker: company.registryTicker,
      cik: company.cik,
      name: company.name,
      sector: company.sector ?? "Other",
      industry: company.industry,
      ...(company.sectorSource ? { sectorSource: company.sectorSource } : {}),
      research: company.research,
      close: metrics.close,
      lastDate: metrics.lastDate,
      ...(left ? { leftTrading: true } : {}),
      returns: metrics.returns,
      high52: metrics.high52,
      low52: metrics.low52,
      ma50: metrics.ma50,
      ma200: metrics.ma200,
      vol20: metrics.vol20,
      dollarVolume: input.dollarVolumes?.get(company.cik) ?? null,
      marketCap: fundamentals?.marketCap ?? null,
      pe: fundamentals?.pe ?? null,
      beta: input.benchmark ? dailyBeta(series, input.benchmark.closes, session) : null,
      dividendYield: dividendYield(input.dividends?.get(company.cik), metrics.close),
      epsTtm: fundamentals?.epsTtm ?? null,
      lastEarnings,
      lastEarningsReaction: reaction?.reaction ?? null,
      lastEarningsReactionSessions: reaction?.sessions ?? null,
      lastEarningsReactionTimed: reaction?.timed ?? false,
      lastEarningsSession: lastSession,
      nextEarnings: next?.date ?? null,
      nextEarningsBasis: next?.basis ?? null,
      nextEarningsSession: next?.session ?? null,
      consensus: deskConsensus(yahoo, lastEarnings),
      lastEarningsDrift: drift?.drift ?? null,
      lastEarningsDriftSessions: drift?.sessions ?? null,
      momentum12m1: metrics.lastDate === session ? momentum12m1(series, session) : null,
      shortInterest: input.shortInterest?.get(company.cik) ?? null,
      insiders: insiderSummary(input.insiderRows?.get(company.cik) ?? [], addDays(session, -90)),
      options: withOwnRealized(input.options.get(normalizeTicker(company.ticker)) ?? null, series),
      spark: metrics.spark,
    });
  }
  companies.sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0) || a.ticker.localeCompare(b.ticker));
  const benchmarkMetrics = input.benchmark ? seriesMetrics(input.benchmark.closes, session, previousSession) : null;
  const latestPriceDate = priced.reduce((latest, company) => {
    const date = input.closes.get(company.cik)!.at(-1)!.date;
    return date > latest ? date : latest;
  }, "");
  return {
    schemaVersion: DESK_SNAPSHOT_SCHEMA_VERSION,
    generatedAt: input.generatedAt,
    codeVersion: input.codeVersion,
    session,
    previousSession,
    // live only while the provisional closes are what the snapshot's session stands on
    live: input.live && input.live.session === session ? input.live : null,
    inputs: {
      ...input.inputs,
      priceSeries: priced.length,
      latestPriceDate: latestPriceDate || null,
      companiesWithoutPrices: input.companies.filter((company) => !priced.includes(company)).map((company) => company.ticker).sort(),
    },
    benchmark: input.benchmark && benchmarkMetrics
      ? { ticker: input.benchmark.ticker, close: benchmarkMetrics.close, lastDate: benchmarkMetrics.lastDate, returns: benchmarkMetrics.returns, spark: benchmarkMetrics.spark }
      : null,
    breadth: computeBreadth(companies, fullYear),
    sectors: computeSectors(companies),
    companies,
  };
}
