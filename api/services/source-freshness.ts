/**
 * The Operations page's "Sources" table: for each data source the newest day its data holds, read from the files the
 * desk itself serves, with the last run of the job that refreshes it (worker/lib/source-freshness.ts judges the age).
 * Read only; small files, kept while their modification time and size are unchanged.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { loadOperationsState } from "../../worker/lib/operations-scheduler";
import { sortSources, sourceFreshness, type SourceInput, type SourceRow } from "../../worker/lib/source-freshness";
import { readDeskSnapshot } from "./desk-snapshot";

const cache = new Map<string, { mtimeMs: number; size: number; value: unknown }>();
function readJson<T>(relative: string, root: string): T | null {
  const file = path.join(root, relative);
  if (!existsSync(file)) return null;
  const { mtimeMs, size } = statSync(file);
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === mtimeMs && hit.size === size) return hit.value as T;
  try {
    const value = JSON.parse(readFileSync(file, "utf8")) as T;
    cache.set(file, { mtimeMs, size, value });
    return value;
  } catch { return null; } // a file being rewritten: the row says unknown, the next request reads it
}

interface RefreshSummary { status?: string; finishedAt?: string; startedAt?: string; error?: string; note?: string }
type Runs = Record<string, { status?: string | null; endedAt?: string | null; error?: string | null } | undefined>;
type IndexCompany = { cik: number; quarters: number; lastQuarter: string | null; guidancePeriods: number; actions: boolean; holders: boolean; insiderTrades: number; filings: number };
type DeskIndex = { builtAt: string; filingsAsOf: string; insidersAsOf: string; insidersVersion: string; guidanceVersion: string; standard: string; standardGeneratedAt: string; holdersPeriod: string; holdersVersion: string; pricesAsOf: string; companies?: IndexCompany[] };
type ShortFile = { asOf: string; settlements?: string[]; companies?: Record<string, Array<{ date: string }>> };

/** A quarter that ended this many days before the desk files were built still counts as the company's latest. */
export const RECENT_QUARTER_DAYS = 135;

/** How many of a desk index's companies pass a test; null without the index's company list. */
function cover(index: DeskIndex | null, test: (company: IndexCompany) => boolean, what: string): SourceInput["coverage"] {
  const companies = index?.companies;
  return companies?.length ? { covered: companies.filter(test).length, of: companies.length, what } : null;
}
const recentQuarter = (index: DeskIndex | null) => {
  const cut = index?.builtAt ? new Date(Date.parse(index.builtAt) - RECENT_QUARTER_DAYS * 86_400_000).toISOString().slice(0, 10) : "9999";
  return cover(index, (company) => Boolean(company.lastQuarter && company.lastQuarter >= cut), `with a quarter ended in the ${RECENT_QUARTER_DAYS} days before the build`);
};
/** The index's companies with a reading at the newest settlement. */
function shortCover(index: DeskIndex | null, short: ShortFile | null): SourceInput["coverage"] {
  if (!short?.companies) return null;
  const readings = short.companies;
  return cover(index, (company) => (readings[String(company.cik)] ?? []).some((reading) => reading.date === short.asOf), "with a reading at the newest settlement");
}

/** The research archive on D: (the Russell quotes and panel); a test passes its own folder. */
export const RESEARCH_ROOT = "D:/research/alpha-engine";

/** The newest YYYY-MM-DD folder under `dir` and how many files it holds; nulls when the folder cannot be read. */
function newestDayFolder(dir: string): { day: string | null; files: number | null } {
  try {
    const day = readdirSync(dir).filter((name) => /^\d{4}-\d{2}-\d{2}$/.test(name)).sort().at(-1) ?? null;
    return { day, files: day ? readdirSync(path.join(dir, day)).length : null };
  } catch { return { day: null, files: null }; } // D: away: the row says unknown
}

/** The last session most Russell companies on the desk reach, and how many reach it. */
function russellSession(others: { lastDate: string | null }[]): { day: string | null; detail: string | null } {
  const counts = new Map<string, number>();
  for (const company of others) if (company.lastDate) counts.set(company.lastDate, (counts.get(company.lastDate) ?? 0) + 1);
  const [day, n] = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0] ?? [null, 0];
  return { day, detail: day ? `${n} of ${others.length} companies at ${day}` : null };
}

/**
 * The rows' inputs from what is on disk. `runs` are the scheduler's last runs by job id; `others` the desk snapshot's
 * Russell 1000 companies outside the S&P 500 (their closes); `research` the D: archive.
 */
export function sourceInputs(root: string, runs: Runs, snapshotSession: string | null, others: { lastDate: string | null }[] = [], research: string = RESEARCH_ROOT, companies: { lastDate: string | null }[] = []): SourceInput[] {
  const index = readJson<DeskIndex>("worker/.runs/desk-company/index.json", root);
  const russell = readJson<DeskIndex>("worker/.runs/desk-company-r1000/index.json", root);
  const russellShort = readJson<ShortFile>("worker/.runs/r1000-short-interest.json", root);
  const panel = readJson<{ updatedAt: string; panel: string }>("engine/r1000-panel/current.json", research);
  const quotes = newestDayFolder(path.join(research, "schwab-r1000", "quotes"));
  const closes = russellSession(others);
  const guidance = readJson<{ asOf: string }>("worker/.runs/desk-company/guidance-market.json", root);
  const macro = readJson<{ archiveGeneratedAt: string; series: { seriesId: string; date: string }[] }>("worker/.runs/desk-macro.json", root);
  const short = readJson<ShortFile>("worker/.runs/desk-short-interest.json", root);
  const markets = readJson<{ asOf: string }>("public/reports/prediction-markets.json", root);
  const refresh = (name: string): SourceInput["run"] => {
    const summary = readJson<RefreshSummary>(`worker/.runs/local-generated/${name}.json`, root);
    return summary ? { status: summary.status ?? null, endedAt: summary.finishedAt ?? summary.startedAt ?? null, error: summary.error ?? summary.note ?? null } : null;
  };
  const run = (jobId: string): SourceInput["run"] => { const last = runs[jobId]; return last ? { status: last.status ?? null, endedAt: last.endedAt ?? null, error: last.error ?? null } : null; };
  const dailyMacro = macro?.series.filter((point) => ["DGS10", "DGS2", "VIXCLS", "BAMLH0A0HYM2"].includes(point.seriesId)).map((point) => point.date).sort().at(-1) ?? null;
  return [
    { id: "filings", label: "SEC filings (10-K, 10-Q, 8-K)", newest: index?.filingsAsOf ?? null, what: "newest filing on the desk", arrives: "nightly 02:00, then the desk files", maxAgeDays: 4, run: run("desk-company-statements") ?? run("edgar-fetch-daily"), coverage: cover(index, (company) => company.filings > 0, "with filings on the desk") },
    { id: "insiders", label: "Insider forms (3, 4, 5)", newest: index?.insidersAsOf ?? null, what: "newest form in the standard", arrives: "nightly 03:35, gated refresh", maxAgeDays: 5, run: refresh("std-insiders-refresh"), detail: index?.insidersVersion ?? null, coverage: cover(index, (company) => company.insiderTrades > 0, "with insider trades") },
    { id: "guidance", label: "Guidance from earnings releases", newest: guidance?.asOf ?? null, what: "newest release with guidance", arrives: "nightly: release reading 03:20 (Haiku, every company) and the local model 02:25, gated build 05:15", maxAgeDays: 7, run: refresh("std-guidance-g3-refresh"), detail: index?.guidanceVersion ?? null, coverage: cover(index, (company) => company.guidancePeriods > 0, "with guidance (not every company gives it)") },
    { id: "fundamentals", label: "Fundamentals (company statements)", newest: index?.standardGeneratedAt ?? null, what: "day the standard was built", arrives: "nightly 03:12, gated refresh", maxAgeDays: 4, run: refresh("std-fundamentals-refresh"), detail: index?.standard ?? null, coverage: recentQuarter(index) },
    { id: "prices", label: "Prices (closes on the desk)", newest: snapshotSession, what: "last session", arrives: "weekdays 16:10 and 16:45, live every 5 minutes", maxAgeDays: 4, run: run("schwab-daily-bars"), coverage: companies.length && snapshotSession ? { covered: companies.filter((company) => company.lastDate === snapshotSession).length, of: companies.length, what: "with a close for the last session" } : null },
    { id: "standard-prices", label: "Standard prices, splits and dividends", newest: index?.pricesAsOf ?? null, what: "last session in the standard", arrives: "Sundays 02:00, gated refresh", maxAgeDays: 10, run: refresh("std-prices-refresh"), coverage: cover(index, (company) => company.actions, "with a splits and dividends file") },
    { id: "holders", label: "Fund holdings (13F)", newest: index?.holdersPeriod ?? null, what: "newest quarter", arrives: "quarterly filings, 45 days after quarter end; standard built by hand", maxAgeDays: 140, run: run("13f-refresh"), detail: index?.holdersVersion ?? null, coverage: cover(index, (company) => company.holders, "with fund holders") },
    { id: "short-interest", label: "Short interest (FINRA)", newest: short?.asOf ?? null, what: "newest settlement", arrives: "twice a month, about seven business days after settlement; checked daily 06:25", maxAgeDays: 30, run: run("finra-short-interest"), coverage: shortCover(index, short) },
    { id: "macro", label: "Macro (FRED daily series)", newest: dailyMacro, what: "newest daily observation", arrives: "daily 05:30", maxAgeDays: 6, run: run("desk-macro") ?? run("macro-fred-weekly") },
    { id: "prediction-markets", label: "Prediction markets (Kalshi, Polymarket)", newest: markets?.asOf ?? null, what: "last capture", arrives: "daily 16:15", maxAgeDays: 2, run: run("prediction-markets-daily") },
    // the Russell 1000 companies outside the S&P 500 (since 2026-11-30): their own jobs and files
    { id: "r1000-filings", label: "Russell 1000 · SEC filings", newest: russell?.filingsAsOf ?? null, what: "newest filing on the Russell pages", arrives: "nightly 02:40, then the Russell desk files", maxAgeDays: 4, run: run("desk-company-r1000") ?? run("edgar-fetch-r1000"), coverage: cover(russell, (company) => company.filings > 0, "with filings on the desk") },
    { id: "r1000-insiders", label: "Russell 1000 · insider forms", newest: russell?.insidersAsOf ?? null, what: "newest form in the published Russell standard", arrives: "nightly 04:00, gated refresh", maxAgeDays: 5, run: refresh("r1000-insiders-refresh"), detail: russell?.insidersVersion ?? null, coverage: cover(russell, (company) => company.insiderTrades > 0, "with insider trades") },
    { id: "r1000-fundamentals", label: "Russell 1000 · fundamentals", newest: russell?.standardGeneratedAt ?? null, what: "day the Russell standard was built", arrives: "nightly 04:12, gated refresh", maxAgeDays: 4, run: refresh("std-fundamentals-r1000-refresh"), detail: russell?.standard ?? null, coverage: recentQuarter(russell) },
    { id: "r1000-prices", label: "Russell 1000 · closes on the desk", newest: closes.day, what: "last session of most Russell companies", arrives: "with the S&P closes", maxAgeDays: 4, run: run("schwab-daily-bars"), detail: closes.detail },
    { id: "r1000-quotes", label: "Russell 1000 · Schwab quotes (market values)", newest: quotes.day, what: "newest quote day", arrives: "weekdays 17:10", maxAgeDays: 4, run: run("schwab-fetch-r1000"), detail: quotes.files !== null ? `${quotes.files} quote files` : null },
    { id: "r1000-short-interest", label: "Russell 1000 · short interest (FINRA)", newest: russellShort?.asOf ?? null, what: "newest settlement", arrives: "twice a month; checked daily 06:25", maxAgeDays: 30, run: run("finra-short-interest-r1000"), coverage: shortCover(russell, russellShort) },
    { id: "r1000-panel", label: "Russell 1000 · research price panel", newest: panel?.updatedAt ?? null, what: "day the panel was rebuilt", arrives: "Sundays 06:30, gated weekly build", maxAgeDays: 9, run: run("r1000-panel-weekly"), detail: panel?.panel ? path.basename(panel.panel) : null },
  ];
}

export function readSourceFreshness(now: Date = new Date(), root: string = process.cwd()): { checkedAt: string; sources: SourceRow[] } {
  const state = loadOperationsState();
  const snapshot = readDeskSnapshot();
  return { checkedAt: now.toISOString(), sources: sortSources(sourceFreshness(sourceInputs(root, (state.lastRuns ?? {}) as Runs, snapshot?.session ?? null, snapshot?.others ?? [], RESEARCH_ROOT, snapshot?.companies ?? []), now.toISOString())) };
}
