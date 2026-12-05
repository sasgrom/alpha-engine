/**
 * Reads the per-company files built by scripts/build-desk-company.mts (worker/.runs/desk-company). Parsed files are
 * kept while their modification time and size are unchanged; the cache is bounded. A missing file is null: the page
 * says the statements are not built for that company, it does not guess.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskCompanyEarningsHistory, type DeskCompanyInsiders, type DeskInsiderPerson, type DeskLatestFilings, type DeskScreen, type DeskWatchInsiderBuy, WATCH_INSIDER_DAYS } from "@contracts/desk-company";

const MAX_CACHED = 60;
const cache = new Map<string, { mtimeMs: number; size: number; value: unknown }>();

export function deskCompanyRoot(): string {
  return path.resolve(process.cwd(), "worker/.runs/desk-company");
}

/** The Russell 1000 companies outside the S&P 500 (since 2026-12-01): the same builder's files in their own folder. */
export function deskCompanyRussellRoot(): string {
  return path.resolve(process.cwd(), "worker/.runs/desk-company-r1000");
}

/** A per-company file (<kind>/<cik>.json) missing from the main folder is read from the Russell folder; the
 * across-company files (screen, insiders-market, filings-latest, guidance-market, index) stay the main folder's. */
const PER_COMPANY = /^[a-z-]+[\\/]\d+\.json$/;

export function readDeskCompanyFile<T extends { schemaVersion: number }>(relative: string, root: string = deskCompanyRoot()): T | null {
  let file = path.join(root, relative);
  if (!existsSync(file) && root === deskCompanyRoot() && PER_COMPANY.test(relative)) file = path.join(deskCompanyRussellRoot(), relative);
  if (!existsSync(file)) return null;
  const { mtimeMs, size } = statSync(file);
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === mtimeMs && hit.size === size) {
    cache.delete(file);
    cache.set(file, hit);
    return hit.value as T;
  }
  const value = JSON.parse(readFileSync(file, "utf8")) as T;
  if (value.schemaVersion !== DESK_COMPANY_SCHEMA_VERSION) {
    throw new Error(`Desk company file schema ${String(value.schemaVersion)} is not the expected ${DESK_COMPANY_SCHEMA_VERSION}; rebuild it`);
  }
  cache.set(file, { mtimeMs, size, value });
  while (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  return value;
}

/**
 * A person's insider record from the main and the Russell folders as one: a person can be an insider of an S&P 500
 * company and of a Russell company outside it. Companies and trades are joined (newest first, the trade caps of each
 * file kept), counts summed, the newer file's name leads. Null when neither folder has the person.
 */
/**
 * A company's earnings history for one reader: the reactions are stored closes and public filing times (every signed-in
 * reader), the analysts' consensus of each report is presentation content like the snapshot's (the owner and
 * NDA-accepted reviewers only).
 */
export function earningsHistoryFor(history: DeskCompanyEarningsHistory | null, presentation: boolean): DeskCompanyEarningsHistory | null {
  if (!history || presentation) return history;
  return { ...history, summary: { ...history.summary, consensus: null }, reactions: history.reactions.map((reaction) => ({ ...reaction, consensus: null })) };
}

export function readInsiderPerson(ownerCik: number, root: string = deskCompanyRoot(), russellRoot: string = deskCompanyRussellRoot()): DeskInsiderPerson | null {
  const relative = path.join("insiders", "persons", `${ownerCik}.json`);
  const files = [readDeskCompanyFile<DeskInsiderPerson>(relative, root), readDeskCompanyFile<DeskInsiderPerson>(relative, russellRoot)].filter((file): file is DeskInsiderPerson => file !== null);
  return mergeInsiderPersons(files);
}

export function mergeInsiderPersons(files: DeskInsiderPerson[]): DeskInsiderPerson | null {
  if (!files.length) return null;
  if (files.length === 1) return files[0];
  const newest = [...files].sort((a, b) => b.asOf.localeCompare(a.asOf))[0];
  const seen = new Set<number>();
  const companies = files.flatMap((file) => file.companies)
    .filter((company) => !seen.has(company.cik) && Boolean(seen.add(company.cik)))
    .sort((a, b) => b.last.localeCompare(a.last) || a.ticker.localeCompare(b.ticker));
  const trades = files.flatMap((file) => file.trades)
    .sort((a, b) => b.date.localeCompare(a.date) || b.filed.localeCompare(a.filed) || (b.valueUsd ?? 0) - (a.valueUsd ?? 0) || a.ticker.localeCompare(b.ticker));
  const names = [...new Set(files.flatMap((file) => [file.name, ...file.names]))].filter((name) => name !== newest.name);
  return {
    ...newest, names: names.slice(0, 5), since: files.map((file) => file.since).sort()[0], companies, trades,
    tradeCount: files.reduce((sum, file) => sum + file.tradeCount, 0), marketCount: files.reduce((sum, file) => sum + file.marketCount, 0),
  };
}

/** One line of the Today page's filings feed. */
export interface WatchlistFiling {
  /** The accession number: one line per filing. */
  id: string;
  cik: number;
  ticker: string;
  form: string;
  filingDate: string;
  accessionNo: string;
  acceptedEt: string | null;
  earnings: boolean;
}

/**
 * The latest-filings files of the main and the Russell folders as one feed, newest first: a followed Russell company
 * (in the registry since 2026-11-30) has its filings in the Russell folder only. Null when neither file exists.
 */
export function readLatestFilings(root: string = deskCompanyRoot(), russellRoot: string = deskCompanyRussellRoot()): DeskLatestFilings | null {
  const files = [readDeskCompanyFile<DeskLatestFilings>("filings-latest.json", root), readDeskCompanyFile<DeskLatestFilings>("filings-latest.json", russellRoot)].filter((file): file is DeskLatestFilings => file !== null);
  if (!files.length) return null;
  const seen = new Set<string>();
  const filings = files.flatMap((file) => file.filings)
    .filter((filing) => !seen.has(`${filing.cik}|${filing.accession}`) && Boolean(seen.add(`${filing.cik}|${filing.accession}`)))
    .sort((a, b) => (b.acceptedEt ?? b.filed).localeCompare(a.acceptedEt ?? a.filed));
  return { ...files[0], asOf: files.map((file) => file.asOf).sort().at(-1)!, filings };
}

/**
 * The screener's fundamentals of the main and the Russell folders as one file: a company is taken from the first
 * folder that lists it, the standards are named together, and the closes' day is the main folder's (the Russell
 * companies have no standard prices, so no dollar volume). Null when neither file exists.
 */
export function readDeskScreen(root: string = deskCompanyRoot(), russellRoot: string = deskCompanyRussellRoot()): DeskScreen | null {
  const files = [readDeskCompanyFile<DeskScreen>("screen.json", root), readDeskCompanyFile<DeskScreen>("screen.json", russellRoot)].filter((file): file is DeskScreen => file !== null);
  if (!files.length) return null;
  const seen = new Set<number>();
  const companies = files.flatMap((file) => file.companies).filter((company) => !seen.has(company.cik) && Boolean(seen.add(company.cik)));
  return { ...files[0], standard: [...new Set(files.map((file) => file.standard))].join(" and "), companies };
}

/**
 * The open-market purchases outside trading plans (code P, the snapshot's "buys") that the given companies' insiders
 * filed in the last `days` days to each insider file's day, newest filing first. A company without a file has none.
 */
export function recentInsiderPurchases(ciks: readonly number[], days = WATCH_INSIDER_DAYS, root: string = deskCompanyRoot()): DeskWatchInsiderBuy[] {
  const rows: DeskWatchInsiderBuy[] = [];
  for (const cik of new Set(ciks)) {
    const file = readDeskCompanyFile<DeskCompanyInsiders>(`insiders/${cik}.json`, root);
    if (!file) continue;
    const from = new Date(Date.parse(`${file.asOf}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
    for (const trade of file.trades) if (trade.code === "P" && !trade.plan && trade.filed >= from) rows.push({ ...trade, cik, ticker: file.ticker });
  }
  return rows.sort((a, b) => b.filed.localeCompare(a.filed) || b.date.localeCompare(a.date) || (b.valueUsd ?? 0) - (a.valueUsd ?? 0));
}

/**
 * The newest filings of the given companies from the desk's latest-filings file (already newest first). A missing
 * file gives an empty feed: the page says there is nothing to show, it does not fall back to another source.
 */
export function latestWatchlistFilings(file: { filings: Array<{ cik: number; ticker: string; accession: string; form: string; filed: string; acceptedEt: string | null; earnings: boolean }> } | null, ciks: number[], limit: number): WatchlistFiling[] {
  if (!file) return [];
  const wanted = new Set(ciks);
  const rows: WatchlistFiling[] = [];
  for (const filing of file.filings) {
    if (!wanted.has(filing.cik)) continue;
    rows.push({ id: filing.accession, cik: filing.cik, ticker: filing.ticker, form: filing.form, filingDate: filing.filed, accessionNo: filing.accession, acceptedEt: filing.acceptedEt, earnings: filing.earnings });
    if (rows.length >= limit) break;
  }
  return rows;
}
