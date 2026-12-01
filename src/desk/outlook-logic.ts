/**
 * Pure logic of the company outlook page: which quarter was open on a day, what each thesis said about it by then,
 * and the counts per stage. The file holds every observation with the day it was public, so the page can show itself
 * as it would have read on any earlier day.
 */
import { OUTLOOK_STAGES, type CompanyOutlook, type OutlookEntry, type OutlookReport, type OutlookStage, type OutlookThesis } from "@contracts/company-outlook";

export type Lean = "for" | "against" | "neutral" | "todo" | "none";
export const LEAN_WORDS: Record<Lean, string> = { for: "For", against: "Against", neutral: "Neutral", todo: "To do", none: "No reading" };
export const STAGE_WORDS: Record<OutlookStage, { title: string; about: string }> = {
  world: { title: "World", about: "Economy, industry, customers, rivals" },
  business: { title: "Business", about: "Segments, costs, balance sheet" },
  results: { title: "Results", about: "The report and the guidance" },
  market: { title: "Market's view", about: "Analysts, options, flows, holders, crowd" },
};

/** The quarter whose report was still ahead on `day`: the first one published after it, else the quarter now open. */
export function quarterOpenOn(file: CompanyOutlook, day: string): { end: string; report: OutlookReport | null } {
  const report = file.reports.find((row) => row.pub.slice(0, 10) > day) ?? null;
  return { end: report ? report.end : file.period.quarterEnd, report };
}

/** What the thesis said about the quarter ending `end` by `day`: its latest observation public by then. */
export function readingOn(thesis: OutlookThesis, end: string, day: string): OutlookEntry | null {
  let found: OutlookEntry | null = null;
  for (const entry of thesis.history) {
    if (entry.end === end && entry.at <= day && (!found || entry.at >= found.at)) found = entry;
  }
  if (!found && thesis.reading && thesis.reading.end === end && thesis.reading.at <= day) found = thesis.reading;
  return found;
}

export function leanOf(thesis: OutlookThesis, entry: OutlookEntry | null): Lean {
  if (thesis.status === "todo") return "todo";
  if (!entry) return "none";
  return entry.sign > 0 ? "for" : entry.sign < 0 ? "against" : "neutral";
}

export type StageCounts = Record<OutlookStage, Record<Lean, number>>;

export function stageCounts(file: CompanyOutlook, end: string, day: string): StageCounts {
  const counts = Object.fromEntries(OUTLOOK_STAGES.map((stage) => [stage, { for: 0, against: 0, neutral: 0, todo: 0, none: 0 }])) as StageCounts;
  for (const thesis of file.theses) counts[thesis.stage][leanOf(thesis, readingOn(thesis, end, day))] += 1;
  return counts;
}

/** The thesis at each of the last `count` reports: its final sign before the report and whether the outcome it is
 * tested against came in above the company's own middle value (the median of the reports shown). */
export function pastCalls(thesis: OutlookThesis, reports: OutlookReport[], count = 16): { end: string; sign: -1 | 0 | 1 | null; outcome: number | null; high: boolean | null }[] {
  const target = thesis.records[0]?.target as keyof OutlookReport | undefined;
  const rows = reports.slice(-count).map((report) => {
    const finals = thesis.history.filter((entry) => entry.end === report.end && !entry.interim && entry.at < report.pub.slice(0, 10));
    const last = finals.length ? finals.reduce((a, b) => (b.at >= a.at ? b : a)) : null;
    const raw = target ? report[target] : null;
    return { end: report.end, sign: last ? last.sign : null, outcome: typeof raw === "number" ? raw : null };
  });
  const known = rows.map((row) => row.outcome).filter((value): value is number => value !== null).sort((a, b) => a - b);
  const middle = known.length ? (known[Math.floor((known.length - 1) / 2)] + known[Math.ceil((known.length - 1) / 2)]) / 2 : null;
  return rows.map((row) => ({ ...row, high: row.outcome === null || middle === null ? null : row.outcome > middle }));
}

const VERDICT_ORDER = ["held", "ran the other way", "leaned the stated way", "leaned the other way", "within chance", "not beyond the control", "too few reports", "no variation"];

/** The verdict that says most about a thesis: its strongest record first (a thesis may be tested against several outcomes). */
export function strongestVerdict(thesis: OutlookThesis): string {
  const verdicts = thesis.records.map((record) => record.verdict);
  if (!verdicts.length) return "no record yet";
  return verdicts.reduce((best, verdict) => (VERDICT_ORDER.indexOf(verdict) >= 0 && (VERDICT_ORDER.indexOf(best) < 0 || VERDICT_ORDER.indexOf(verdict) < VERDICT_ORDER.indexOf(best)) ? verdict : best));
}

/** The strip column of a day: the last week on or before it; -1 before the first week. */
export function weekOf(weeks: string[], day: string): number {
  let index = -1;
  for (let i = 0; i < weeks.length; i++) if (weeks[i] <= day) index = i;
  return index;
}

/** Days from one ISO date to another (b minus a). */
export function daysFrom(a: string, b: string): number {
  return Math.round((Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
}
