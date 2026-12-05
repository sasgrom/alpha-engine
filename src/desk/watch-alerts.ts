/**
 * The Watchlist's alerts: what needs a look at the companies the viewer follows, from data the desk already holds.
 * Reports of the next two weeks and of the last week (the Today page's radar), the last session's move when it is at
 * least three times the company's usual daily move, a close at a 52-week high or low, insider purchases outside trading
 * plans filed in the last 30 days, and guidance changes of the last week not dated to a report (those stand with their
 * report). Descriptions of what happened, not forecasts.
 */
import type { DeskGuidanceChange, DeskWatchInsiderBuy } from "@contracts/desk-company";
import type { DeskCompany, DeskSnapshot } from "@contracts/desk-snapshot";
import { daysBetween } from "./format";

/** A move counts when it is at least this many times the company's usual daily move. */
export const MOVE_TIMES = 3;
/** Days back for reports and guidance, days ahead for reports (the Today page's radar). */
export const RECENT_DAYS = 7;
export const AHEAD_DAYS = 14;
/** The fewest daily returns the usual move is measured on. */
const MIN_RETURNS = 20;

/** One person's purchases at one company in one filing day (a Form 4 often lists several days of buying). */
export interface WatchInsiderBuying {
  owner: string;
  ownerCik: number | null;
  role: string | null;
  filed: string;
  first: string;
  last: string;
  lines: number;
  shares: number | null;
  /** Dollars of the lines with a usable value; null when none has one. */
  valueUsd: number | null;
}

export type WatchAlert =
  | { kind: "report-ahead"; date: string; company: DeskCompany }
  | { kind: "reported"; date: string; company: DeskCompany; guidance: DeskGuidanceChange[] }
  | { kind: "move"; date: string; company: DeskCompany; move: number; times: number }
  | { kind: "high" | "low"; date: string; company: DeskCompany }
  | { kind: "insider"; date: string; company: DeskCompany; buying: WatchInsiderBuying }
  | { kind: "guidance"; date: string; company: DeskCompany; rows: DeskGuidanceChange[] };

const RECENT_ORDER: Record<WatchAlert["kind"], number> = { reported: 0, guidance: 1, move: 2, high: 3, low: 3, insider: 4, "report-ahead": 5 };

/**
 * The usual daily move of a series of closes: the standard deviation of its daily log returns, the last one left out
 * (it is the move being judged). Null with fewer than twenty returns before it.
 */
export function usualDailyMove(closes: readonly number[]): number | null {
  const logs: number[] = [];
  for (let index = 1; index < closes.length - 1; index += 1) {
    if (closes[index] > 0 && closes[index - 1] > 0) logs.push(Math.log(closes[index] / closes[index - 1]));
  }
  if (logs.length < MIN_RETURNS) return null;
  const average = logs.reduce((sum, value) => sum + value, 0) / logs.length;
  const sd = Math.sqrt(logs.reduce((sum, value) => sum + (value - average) ** 2, 0) / (logs.length - 1));
  return sd > 0 ? sd : null;
}

/** A person's lines at one company filed the same day, as one purchase: dates spanned, shares and dollars summed. */
export function groupInsiderBuys(buys: readonly DeskWatchInsiderBuy[]): Array<{ cik: number; buying: WatchInsiderBuying }> {
  const groups = new Map<string, { cik: number; buying: WatchInsiderBuying }>();
  for (const trade of buys) {
    const key = `${trade.cik}|${trade.ownerCik ?? trade.owner}|${trade.filed}`;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, { cik: trade.cik, buying: { owner: trade.owner, ownerCik: trade.ownerCik ?? null, role: trade.role, filed: trade.filed, first: trade.date, last: trade.date, lines: 1, shares: trade.shares, valueUsd: trade.valueUsd } });
      continue;
    }
    const buying = group.buying;
    buying.first = trade.date < buying.first ? trade.date : buying.first;
    buying.last = trade.date > buying.last ? trade.date : buying.last;
    buying.lines += 1;
    buying.shares = buying.shares === null || trade.shares === null ? buying.shares ?? trade.shares : buying.shares + trade.shares;
    buying.valueUsd = buying.valueUsd === null || trade.valueUsd === null ? buying.valueUsd ?? trade.valueUsd : buying.valueUsd + trade.valueUsd;
  }
  return [...groups.values()];
}

/** The guidance changes a report carries: issued from the day before the report date to four days after (guidanceAtReport's rule). */
const atReport = (row: DeskGuidanceChange, company: DeskCompany) =>
  company.lastEarnings !== null && daysBetween(company.lastEarnings, row.issued) >= -1 && daysBetween(company.lastEarnings, row.issued) <= 4;

/**
 * The alerts of the followed companies, split into what lies ahead (reports, soonest first) and what happened
 * (newest first). `today` is the viewer's date: a projected report already behind it is not ahead any more.
 * `guidance` is null for viewers who may not see the guidance readings.
 */
export function watchAlerts(
  snapshot: Pick<DeskSnapshot, "session">,
  companies: readonly DeskCompany[],
  inputs: { today: string; buys?: readonly DeskWatchInsiderBuy[] | null; guidance?: readonly DeskGuidanceChange[] | null },
): { ahead: WatchAlert[]; recent: WatchAlert[] } {
  const session = snapshot.session;
  const ahead: WatchAlert[] = [];
  const recent: WatchAlert[] = [];
  const byCik = new Map(companies.map((company) => [company.cik, company]));
  for (const company of companies) {
    if (company.nextEarnings) {
      const days = daysBetween(session, company.nextEarnings);
      if (days > 0 && days <= AHEAD_DAYS && company.nextEarnings >= inputs.today) ahead.push({ kind: "report-ahead", date: company.nextEarnings, company });
    }
    if (company.lastEarnings) {
      const days = daysBetween(company.lastEarnings, session);
      if (days >= 0 && days <= RECENT_DAYS) {
        recent.push({ kind: "reported", date: company.lastEarnings, company, guidance: (inputs.guidance ?? []).filter((row) => row.cik === company.cik && atReport(row, company)) });
      }
    }
    if (company.lastDate !== session) continue;
    const d1 = company.returns.d1;
    const usual = usualDailyMove(company.spark);
    // a report's own session is described by the report's reaction, not again as a move
    const reportMove = company.lastEarnings !== null && daysBetween(company.lastEarnings, session) >= 0 && daysBetween(company.lastEarnings, session) <= 1;
    if (d1 !== null && usual !== null && !reportMove) {
      const times = Math.abs(Math.log(1 + d1)) / usual;
      if (times >= MOVE_TIMES) recent.push({ kind: "move", date: session, company, move: d1, times });
    }
    // a 52-week extreme needs a year of closes (the one-year return exists only then)
    if (company.returns.y1 !== null) {
      if (company.high52 !== null && company.close >= company.high52) recent.push({ kind: "high", date: session, company });
      else if (company.low52 !== null && company.close <= company.low52) recent.push({ kind: "low", date: session, company });
    }
  }
  for (const { cik, buying } of groupInsiderBuys(inputs.buys ?? [])) {
    const company = byCik.get(cik);
    if (company) recent.push({ kind: "insider", date: buying.filed, company, buying });
  }
  const loose = new Map<string, DeskGuidanceChange[]>();
  for (const row of inputs.guidance ?? []) {
    const company = byCik.get(row.cik);
    if (!company || atReport(row, company)) continue;
    const days = daysBetween(row.issued, session);
    if (days < 0 || days > RECENT_DAYS) continue;
    const key = `${row.cik}|${row.issued}`;
    loose.set(key, [...(loose.get(key) ?? []), row]);
  }
  for (const rows of loose.values()) recent.push({ kind: "guidance", date: rows[0].issued, company: byCik.get(rows[0].cik)!, rows });
  const size = (alert: WatchAlert) => alert.company.marketCap ?? 0;
  ahead.sort((a, b) => a.date.localeCompare(b.date) || size(b) - size(a));
  recent.sort((a, b) => b.date.localeCompare(a.date) || RECENT_ORDER[a.kind] - RECENT_ORDER[b.kind] || size(b) - size(a));
  return { ahead, recent };
}
