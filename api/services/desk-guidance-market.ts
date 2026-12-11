/**
 * Guidance across companies for the Guidance page: the registry companies' file (worker/.runs/desk-company) and the
 * file of the Russell 1000 companies outside the S&P 500 (worker/.runs/desk-company-r1000), read as one. The S&P 500 and
 * the Russell 1000 are a filter on the page, not two records. The habit of all companies is recomputed from both
 * files' differences; a file built before it carried them leaves the habit to the registry file alone.
 */
import type { DeskGuidanceChange, DeskGuidanceMarket, DeskGuidanceMiss, DeskGuidanceRead } from "@contracts/desk-company";
import { guidanceHabitOf } from "../../worker/lib/desk-company";
import { deskCompanyRussellRoot, readDeskCompanyFile } from "./desk-company-files";

export function joinGuidanceMarkets(files: Array<DeskGuidanceMarket | null>): DeskGuidanceMarket | null {
  const present = files.filter((file): file is DeskGuidanceMarket => file !== null);
  if (present.length < 2) return present[0] ?? null;
  const [main, ...rest] = present;
  // a company is taken from the first file that lists it
  const seen = new Set([...main.changes.map((row) => row.cik), ...main.records.map((row) => row.cik)]);
  const changes = [...main.changes];
  const records = [...main.records];
  // the newest release read: the first file that names the company
  const read = new Map<number, DeskGuidanceRead>((main.read ?? []).map((row) => [row[0], row]));
  for (const file of rest) {
    changes.push(...file.changes.filter((row) => !seen.has(row.cik)));
    records.push(...file.records.filter((row) => !seen.has(row.cik)));
    for (const row of [...file.changes, ...file.records]) seen.add(row.cik);
    for (const row of file.read ?? []) if (!read.has(row[0])) read.set(row[0], row);
  }
  changes.sort((a, b) => b.issued.localeCompare(a.issued) || a.ticker.localeCompare(b.ticker) || b.periodEnd.localeCompare(a.periodEnd) || a.metric.localeCompare(b.metric) || a.kind.localeCompare(b.kind) || a.basis.localeCompare(b.basis));
  records.sort((a, b) => a.ticker.localeCompare(b.ticker) || a.metric.localeCompare(b.metric));
  const allMisses = present.every((file) => file.misses);
  // the differences of a company the registry file already lists are not counted twice
  const taken = new Set<number>();
  const misses = allMisses ? { revenue: [] as DeskGuidanceMiss[], eps: [] as DeskGuidanceMiss[] } : undefined;
  if (misses) {
    for (const file of present) {
      const own = new Set([...file.misses!.revenue, ...file.misses!.eps].map(([cik]) => cik));
      for (const metric of ["revenue", "eps"] as const) misses[metric].push(...file.misses![metric].filter(([cik]) => !taken.has(cik)));
      for (const cik of own) taken.add(cik);
    }
  }
  const standards = [...new Set(present.map((file) => file.standard))];
  return {
    ...main,
    standard: standards.join(" and "),
    // the day both files read to: a release from it on may not be read in one of them yet
    asOf: present.map((file) => file.asOf).reduce((earliest, day) => (day < earliest ? day : earliest)),
    companies: present.reduce((sum, file) => sum + file.companies, 0),
    changes,
    records,
    habit: misses ? { revenue: guidanceHabitOf(misses.revenue.map(([, miss]) => miss)), eps: guidanceHabitOf(misses.eps.map(([, miss]) => miss)) } : main.habit,
    ...(misses ? { misses } : {}),
    ...(present.some((file) => file.read) ? { read: [...read.values()].sort((a, b) => a[0] - b[0]) } : {}),
  };
}

let last: { inputs: Array<DeskGuidanceMarket | null>; value: DeskGuidanceMarket | null } | null = null;

/** Both files, joined once per pair of parsed files (the reader caches each file by its modification time). */
export function guidanceMarket(): DeskGuidanceMarket | null {
  const inputs = [readDeskCompanyFile<DeskGuidanceMarket>("guidance-market.json"), readDeskCompanyFile<DeskGuidanceMarket>("guidance-market.json", deskCompanyRussellRoot())];
  if (last && last.inputs.length === inputs.length && last.inputs.every((file, index) => file === inputs[index])) return last.value;
  const value = joinGuidanceMarkets(inputs);
  last = { inputs, value };
  return value;
}

/** Days of changes the Today page gets: its "Just reported" list covers a week of reports, a change counts up to four days after. */
export const RECENT_GUIDANCE_DAYS = 14;
type RecentGuidance = { asOf: string; changes: DeskGuidanceChange[]; read?: DeskGuidanceRead[] };
let recent: { market: DeskGuidanceMarket; value: RecentGuidance } | null = null;

/** The changes issued in the last RECENT_GUIDANCE_DAYS days to the files' day, for the Today page (a few hundred rows, not the year). */
export function recentGuidanceChanges(): RecentGuidance | null {
  const market = guidanceMarket();
  if (!market) return null;
  if (recent?.market === market) return recent.value;
  const value = recentOf(market, RECENT_GUIDANCE_DAYS);
  recent = { market, value };
  return value;
}

/** The changes issued from `days` days before the market's day on, and the releases read from then on. */
export function recentOf(market: Pick<DeskGuidanceMarket, "asOf" | "changes" | "read">, days: number): RecentGuidance {
  const from = new Date(Date.parse(`${market.asOf}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
  return {
    asOf: market.asOf, changes: market.changes.filter((row) => row.issued >= from),
    ...(market.read ? { read: market.read.filter((row) => row[1] >= from) } : {}),
  };
}
