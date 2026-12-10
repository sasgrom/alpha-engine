/**
 * What the desk reads from one company's saved Yahoo look-up (worker/yahoo-estimates.mts): the analysts' consensus
 * for the quarter reported next, the latest report with the consensus that stood before it, and the next report's
 * date and session.
 *
 * Checked against our own records on the look-ups of 2026-12-03 (500 S&P companies):
 * - Yahoo's latest report date equals the desk's on 493 companies and is within three days on 4 more. Of the other 3,
 *   two (ATO, EXPD) are the desk's error: it took a later date from Schwab or from an item 2.02 8-K that is not results.
 * - Yahoo's report time falls in the same session as the SEC acceptance time of that day's item 2.02 8-K in 1,856 of
 *   1,901 quarters (97.6%). Most of the rest are releases sent on the wire before the open and filed later, where
 *   Yahoo holds the release time.
 * - 8 of 1,996 report times sit at exactly midnight UTC (APA, APTV, DOW, NTAP, SYF on 2026-12-03): a date without a
 *   time. Those keep the UTC date and no session.
 * Yahoo keeps the reported EPS and the consensus on its own basis (the figure the release headlines), so a surprise
 * read here compares like with like (docs/desk/COMPANY_OUTLOOK.md, section 16).
 * A company that reports in another currency (Yahoo's `financialCurrency`, e.g. Spotify's euros) has its EPS and
 * consensus in that currency: the desk shows dollars, so those figures are left out and only the dates are read.
 */
import type { DeskConsensus, DeskReportSession } from "../../contracts/desk-snapshot";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ET = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function number(value: unknown): number | null {
  const raw = (value as { raw?: unknown } | null | undefined)?.raw;
  return typeof raw === "number" && Number.isFinite(raw) ? raw : null;
}

function day(value: unknown): string | null {
  const text = typeof value === "string" ? value : (value as { fmt?: unknown } | null | undefined)?.fmt;
  return typeof text === "string" && DAY.test(text) ? text : null;
}

/** New York date and session of a Unix time: before the open (to 9:30), during it, or after the close (16:00 on). */
export function reportSession(seconds: number): { date: string; session: DeskReportSession } {
  const parts = Object.fromEntries(ET.formatToParts(new Date(seconds * 1000)).map((part) => [part.type, part.value]));
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);
  return { date: `${parts.year}-${parts.month}-${parts.day}`, session: minutes < 9 * 60 + 30 ? "before" : minutes >= 16 * 60 ? "after" : "during" };
}

export interface YahooReading {
  consensus: DeskConsensus;
  /** The next report as Yahoo holds it; `announced` only where Yahoo marks the date as no estimate of its own. */
  next: { date: string; announced: boolean; session: DeskReportSession | null } | null;
  /** The session of the last reports when they all fell in the same one (at least three), else null. */
  habit: DeskReportSession | null;
  /** The latest report's New York day and session, by Yahoo's release time (no session when Yahoo holds only the date). */
  latestReport: { date: string; session: DeskReportSession | null } | null;
}

/** Past reports: the earnings chart carries each quarter's reported time, its EPS and the consensus before it; oldest first. */
function chartReports(result: any) {
  const chart: any[] = Array.isArray(result.earnings?.earningsChart?.quarterly) ? result.earnings.earningsChart.quarterly : [];
  return chart
    .map((row) => {
      const seconds = number(row?.reportedDate);
      // a time of exactly midnight UTC is Yahoo's date without a time: keep the date, not a session
      const when: { date: string; session: DeskReportSession | null } | null = seconds === null ? null
        : seconds % 86_400 === 0 ? { date: new Date(seconds * 1000).toISOString().slice(0, 10), session: null } : reportSession(seconds);
      return { when, quarterEnd: day(row?.periodEndDate), eps: number(row?.actual), consensus: number(row?.estimate) };
    })
    .filter((row) => row.when !== null)
    .sort((a, b) => a.when!.date.localeCompare(b.when!.date));
}

/** Figures in another currency than the dollar are not shown (the desk's EPS are dollars); the dates still are. */
const inDollars = (result: any) => {
  const currency = result.earnings?.financialCurrency;
  return typeof currency !== "string" || currency === "USD";
};

/**
 * Every past report one saved answer holds (Yahoo keeps the last four): its New York day, the EPS Yahoo holds as
 * reported and the consensus before it, oldest first. Empty for a company reporting in another currency.
 */
export function yahooReportedQuarters(body: unknown): Array<{ date: string; quarterEnd: string | null; reported: number; consensus: number }> {
  const result = (body as any)?.quoteSummary?.result?.[0];
  if (!result || !inDollars(result)) return [];
  return chartReports(result)
    .filter((row) => row.eps !== null && row.consensus !== null)
    .map((row) => ({ date: row.when!.date, quarterEnd: row.quarterEnd, reported: row.eps!, consensus: row.consensus! }));
}

/** Reads one saved answer; `asOf` is the UTC day of the look-up. Null when the answer holds nothing to show. */
export function readYahooConsensus(body: unknown, asOf: string): YahooReading | null {
  const result = (body as any)?.quoteSummary?.result?.[0];
  if (!result || !DAY.test(asOf)) return null;

  const reports = chartReports(result).filter((row) => row.when!.date <= asOf);
  const dollars = inDollars(result);
  const latest = dollars ? reports.filter((row) => row.quarterEnd && row.eps !== null && row.consensus !== null).at(-1) : undefined;
  const last = latest ? { reported: latest.when!.date, quarterEnd: latest.quarterEnd!, eps: latest.eps!, consensus: latest.consensus! } : null;
  const sessions = reports.slice(-4).map((row) => row.when!.session);
  const habit = sessions.length >= 3 && sessions[0] !== null && sessions.every((session) => session === sessions[0]) ? sessions[0] : null;

  // the quarter reported next: Yahoo's "0q", provided it ends after the latest reported quarter
  const trend: any[] = Array.isArray(result.earningsTrend?.trend) ? result.earningsTrend.trend : [];
  const current = trend.find((row) => row?.period === "0q");
  const quarterEnd = day(current?.endDate);
  const eps = number(current?.earningsEstimate?.avg);
  const next = dollars && current && quarterEnd && eps !== null && (!last || quarterEnd > last.quarterEnd)
    ? {
        quarterEnd,
        eps,
        epsLow: number(current.earningsEstimate?.low),
        epsHigh: number(current.earningsEstimate?.high),
        analysts: number(current.earningsEstimate?.numberOfAnalysts),
        eps90dAgo: number(current.epsTrend?.["90daysAgo"]),
        revenue: number(current.revenueEstimate?.avg),
        revenueAnalysts: number(current.revenueEstimate?.numberOfAnalysts),
      }
    : null;

  // the next report's date: one date that Yahoo does not mark as its own estimate is the company's announced date
  const dates: number[] = (Array.isArray(result.calendarEvents?.earnings?.earningsDate) ? result.calendarEvents.earnings.earningsDate : [])
    .map((row: unknown) => number(row))
    .filter((value: number | null): value is number => value !== null);
  const when = dates.length ? reportSession(Math.min(...dates)) : null;
  const announced = result.calendarEvents?.earnings?.isEarningsDateEstimate === false && new Set(dates.map((seconds) => reportSession(seconds).date)).size === 1;
  // a date on the day of the look-up itself is still the next report: the company reports that day
  const nextReport = when && when.date >= asOf ? { date: when.date, announced, session: announced ? when.session : null } : null;

  if (!last && !next && !nextReport) return null;
  const newest = reports.at(-1)?.when ?? null;
  return { consensus: { asOf, last, next }, next: nextReport, habit, latestReport: newest ? { date: newest.date, session: newest.session } : null };
}
