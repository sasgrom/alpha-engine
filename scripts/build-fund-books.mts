/**
 * Builds the quarter-end books of the tracked funds from the filed 13F tables in the local cache
 * (worker/cache/13f/<fund CIK>/<accession>.xml with its cover page <accession>.primary.xml): every row of every
 * table summed per security, in dollars, with all filings of a quarter merged (a restatement replaces the book,
 * new holdings add to it). The database table fund_holdings keeps one filed row per security and is not read.
 *
 * Which security is which company is decided by prices, not by a lookup: the price the filers report for a security
 * (value ÷ shares at a quarter end) over the company's split-adjusted close of that day is exactly 1 for the
 * company's stock, or the split factor since (4, 20, …). That ratio also puts every share count on today's split
 * basis. The split-adjusted close is the standard prices' as-traded close on today's basis for a standard company
 * (D:/research/alpha-engine/prices/std), Schwab's history for the others, and Yahoo's closes with its listed
 * distributions undone for a company Schwab's history (spin-offs and special distributions taken out) leaves without
 * a clean level (the newest Russell 1000 Yahoo actions run on D:), and for an older security of a Russell company
 * before a CUSIP change, when that security carries the company's issuer prefix or a former name of it at the SEC. An
 * old CUSIP retired at a reverse split stands at a whole fraction of today's close (a fortieth at a 1-for-40). The
 * stored CUSIP map only proposes candidates for securities with a short record. Another share class with its own price
 * is found by its steady price ratio to the company's main security, or, at a varying premium (HEICO's class A), as an
 * equity issue of the same issuer filed under a share-class title whose price moves with the main security's: one
 * share for one share.
 *
 * Read-only on the cache, the standard prices, the Yahoo actions, the SEC submissions files of the event calendar
 * (former names) and the database (cusip_map, companies, prices). Writes under --out
 * (default D:/research/alpha-engine/fund-books):
 *   filings/<fund CIK>/<accession>.json   one result per filing; reused while the reader version and the size and
 *                                          modification time of both source files are unchanged
 *   quarters/<quarter>.json               positions per fund and company, and what each fund filed in all
 *   manifest.json                         counts, checks, hashes of the quarter files and what was left out
 *
 * A missing cache or output drive stops the run; finished filings are kept and reused by the next run.
 *
 *   npx tsx scripts/build-fund-books.mts [--out <folder>] [--verify] [--explain <cusip[=ticker],cusip>]
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { getDb } from "../api/queries/connection";
import { FUND_BOOKS_SCHEMA_VERSION, type FundBookEntry, type FundBooksManifest, type FundBooksQuarter } from "../contracts/fund-books";
import type { YahooChartActions } from "../worker/lib/desk-company";
import { equityIssueNumber, filedTitles, findSuccessors, isShareClassTitle, issuerFormerName, listedClassRecord, positionBasis, standardPriceHistory, yahooSplitOnlyCloses, type CompanyHistory } from "../worker/lib/fund-books-matching";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { newestYahooActions } from "../worker/lib/yahoo-r1000-actions";
import {
  FILED_TABLE_VERSION,
  classShares,
  cleanLevel,
  levelRecord,
  levelRecordConfirms,
  mergeFiledParts,
  middle,
  movesWith,
  readCoverPage,
  readInfoTable,
  valueUnit,
  type BookPosition,
  type FiledCover,
  type FiledPart,
  type ValueUnit,
} from "../worker/lib/thirteenf-table";

const argument = (name: string) => {
  const index = process.argv.indexOf(name);
  return index > 0 ? process.argv[index + 1] : null;
};
const CACHE = path.resolve("worker/cache/13f");
const OUT = path.resolve(argument("--out") ?? "D:/research/alpha-engine/fund-books");
const VERIFY = process.argv.includes("--verify");
const FILING_SCHEMA = 1;
/** Quarters a security must be widely held in before prices alone may name its company. */
const MATCH_PERIODS = 6;
/** Filers that make a quarter-end price of a security trustworthy. */
const MIN_FILERS = 3;

if (!existsSync(CACHE)) throw new Error(`The 13F cache ${CACHE} cannot be reached (is the D: drive connected?). Nothing was changed.`);
if (!existsSync(path.dirname(OUT))) throw new Error(`The output parent ${path.dirname(OUT)} cannot be reached (is the D: drive connected?). Nothing was changed.`);

const client = getDb().$client.promise();
const select = async <T,>(sql: string, params: unknown[] = []): Promise<T[]> => {
  if (!/^\s*SELECT\b/i.test(sql)) throw new Error("The fund-book build reads only");
  return (await client.query(sql, params))[0] as T[];
};
const sum = (values: Iterable<number>) => {
  let total = 0;
  for (const value of values) total += value;
  return total;
};
const sha256 = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");
const codeVersion = sha256([path.resolve("scripts/build-fund-books.mts"), path.resolve("worker/lib/thirteenf-table.ts"), path.resolve("worker/lib/fund-books-matching.ts")].map((file) => readFileSync(file, "utf8")).join("\n")).slice(0, 12);

// --- every filing, read once -----------------------------------------------------------------------------------------------
interface FilingFile {
  schema: number;
  reader: number;
  fund: number;
  accession: string;
  source: { bytes: number; modified: number; sha256: string; coverBytes: number; coverModified: number; coverSha256: string };
  cover: FiledCover;
  rows: number;
  value: number;
  cusips: string[];
  shares: number[];
  values: number[];
  puts: [number, number][];
  calls: [number, number][];
  principal: [number, number][];
}
interface Filing {
  fund: number;
  accession: string;
  cover: FiledCover;
  rows: number;
  /** Sum of the value column over all rows, in the unit of the filing. */
  value: number;
  /** Securities by id (index into `cusips`), with shares and value in the units of the filing. */
  ids: Uint32Array;
  shares: Float64Array;
  values: Float64Array;
  puts: Map<number, number>;
  calls: Map<number, number>;
  /** Totals in the unit of the filing. */
  shareValue: number;
  putsTotal: number;
  callsTotal: number;
  principal: number;
  securities: number;
  unit: ValueUnit | null;
  unitAssumed: boolean;
}

let reused = 0;
let parsed = 0;
function readFiling(fund: number, accession: string, tablePath: string, coverPath: string): FilingFile {
  const tableStat = statSync(tablePath);
  const coverStat = statSync(coverPath);
  const stored = path.join(OUT, "filings", String(fund), `${accession}.json`);
  if (existsSync(stored)) {
    let file: FilingFile | null = null;
    try { file = JSON.parse(readFileSync(stored, "utf8")) as FilingFile; } catch { file = null; } // an unreadable stored result is read again from the source
    const same =
      file !== null && file.schema === FILING_SCHEMA && file.reader === FILED_TABLE_VERSION && file.source.bytes === tableStat.size && file.source.modified === Math.floor(tableStat.mtimeMs) &&
      file.source.coverBytes === coverStat.size && file.source.coverModified === Math.floor(coverStat.mtimeMs);
    if (file !== null && same) {
      if (VERIFY && (sha256(readFileSync(tablePath)) !== file.source.sha256 || sha256(readFileSync(coverPath)) !== file.source.coverSha256)) {
        throw new Error(`The source of ${fund}/${accession} no longer matches the hash in its stored result ${stored}. The run stops so that it can be looked at.`);
      }
      reused++;
      return file;
    }
  }
  const tableBytes = readFileSync(tablePath);
  const coverBytes = readFileSync(coverPath);
  const table = readInfoTable(tableBytes.toString("utf8"));
  const sparse = (pick: "puts" | "calls" | "principal") => table.securities.flatMap((row, index): [number, number][] => (row[pick] ? [[index, row[pick]]] : []));
  const file: FilingFile = {
    schema: FILING_SCHEMA,
    reader: FILED_TABLE_VERSION,
    fund,
    accession,
    source: { bytes: tableStat.size, modified: Math.floor(tableStat.mtimeMs), sha256: sha256(tableBytes), coverBytes: coverStat.size, coverModified: Math.floor(coverStat.mtimeMs), coverSha256: sha256(coverBytes) },
    cover: readCoverPage(coverBytes.toString("utf8")),
    rows: table.rows,
    value: table.value,
    cusips: table.securities.map((row) => row.cusip),
    shares: table.securities.map((row) => row.shares),
    values: table.securities.map((row) => row.value),
    puts: sparse("puts"),
    calls: sparse("calls"),
    principal: sparse("principal"),
  };
  writeJsonAtomic(stored, file);
  parsed++;
  return file;
}

const cusips: string[] = [];
const cusipIds = new Map<string, number>();
const idOf = (cusip: string): number => {
  let id = cusipIds.get(cusip);
  if (id === undefined) {
    id = cusips.length;
    cusips.push(cusip);
    cusipIds.set(cusip, id);
  }
  return id;
};

const started = Date.now();
const filings: Filing[] = [];
const withoutCover: string[] = [];
const principalSecurities = new Set<number>();
const shareSecurities = new Set<number>();
const fundFolders = readdirSync(CACHE).filter((name) => /^\d+$/.test(name));
let seen = 0;
for (const folderName of fundFolders) {
  const folder = path.join(CACHE, folderName);
  for (const name of readdirSync(folder)) {
    if (!name.endsWith(".xml") || name.endsWith(".primary.xml")) continue;
    const accession = name.slice(0, -4);
    const coverPath = path.join(folder, `${accession}.primary.xml`);
    if (!existsSync(coverPath)) { withoutCover.push(`${folderName}/${accession}`); continue; }
    let file: FilingFile;
    try {
      file = readFiling(Number(folderName), accession, path.join(folder, name), coverPath);
    } catch (error) {
      throw new Error(`Reading ${folderName}/${name} failed (${error instanceof Error ? error.message : String(error)}). The run stops; the ${parsed} filings read so far are stored and will be reused.`);
    }
    const ids = new Uint32Array(file.cusips.length);
    for (let index = 0; index < file.cusips.length; index++) {
      ids[index] = idOf(file.cusips[index]);
      if (file.shares[index] > 0) shareSecurities.add(ids[index]);
    }
    for (const [index] of file.principal) principalSecurities.add(ids[index]);
    filings.push({
      fund: file.fund, accession, cover: file.cover, rows: file.rows, value: file.value, ids, shares: Float64Array.from(file.shares), values: Float64Array.from(file.values),
      puts: new Map(file.puts.map(([index, value]) => [ids[index], value])),
      calls: new Map(file.calls.map(([index, value]) => [ids[index], value])),
      shareValue: sum(file.values), putsTotal: sum(file.puts.map((entry) => entry[1])), callsTotal: sum(file.calls.map((entry) => entry[1])), principal: sum(file.principal.map((entry) => entry[1])),
      securities: file.shares.filter((shares) => shares > 0).length,
      unit: null, unitAssumed: false,
    });
    if (++seen % 1000 === 0) console.log(`[fund-books] ${seen} filings (${parsed} read, ${reused} reused) in ${Math.round((Date.now() - started) / 1000)} s`);
  }
}
console.log(`[fund-books] ${filings.length} filings of ${fundFolders.length} funds: ${parsed} read, ${reused} reused, ${withoutCover.length} without a cover page, ${cusips.length} securities, ${Math.round((Date.now() - started) / 1000)} s`);

// what the tables add up to against what the cover pages state
const totals = { agree: 0, rowsDiffer: 0, valueThousandfold: 0, valueDiffers: 0, notStated: 0, noTable: 0, partTable: 0 };
const totalsAgree = new Map<Filing, boolean>();
/**
 * Cached files that are not the whole table. `noTable`: no row at all although the cover page states some (the
 * cache then holds a copy of the cover page: the table was filed confidentially or was not found). `partTable`:
 * under half the stated rows and a value that does not add up to the stated total either.
 */
const noTable = new Set<Filing>();
const partTable = new Set<Filing>();
for (const filing of filings) {
  const declared = filing.cover.declaredValue;
  const stated = filing.cover.declaredRows;
  const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(2, 1e-6 * Math.abs(b));
  let verdict: keyof typeof totals;
  if (declared === null || stated === null) verdict = "notStated";
  else if (stated !== filing.rows) verdict = "rowsDiffer";
  else if (close(declared, filing.value)) verdict = "agree";
  else if (close(declared * 1000, filing.value) || close(declared, filing.value * 1000)) verdict = "valueThousandfold";
  else verdict = "valueDiffers";
  if (filing.rows === 0 && (stated ?? 0) > 0) {
    noTable.add(filing);
    verdict = "noTable";
  } else if (declared !== null && declared > 0 && stated !== null && filing.rows < 0.5 * stated) {
    // the same total, or the same total stated in the other unit, means only the row count on the cover is off
    const share = filing.value / declared;
    const sameTotal = (share >= 0.5 && share <= 2) || (share * 1000 >= 0.9 && share * 1000 <= 1.1) || (share / 1000 >= 0.9 && share / 1000 <= 1.1);
    if (!sameTotal) {
      partTable.add(filing);
      verdict = "partTable";
    }
  }
  totals[verdict]++;
  totalsAgree.set(filing, verdict === "agree" || verdict === "valueThousandfold");
}

// --- the unit of each filing, from prices ------------------------------------------------------------------------------------
const usable = filings.filter((filing) => filing.cover.period !== null);
const periods = [...new Set(usable.map((filing) => filing.cover.period!))].sort();
const periodIndex = new Map(periods.map((period, index) => [period, index]));
const key = (period: number, id: number) => period * 2 ** 22 + id;
/** Middle price per quarter and security over the filers, given a way to turn a filing's value column into dollars. */
function middlePrices(dollarsOf: (filing: Filing) => number | null, minimum: number): Map<number, { price: number; holders: number }> {
  const lists = new Map<number, number[]>();
  for (const filing of usable) {
    const dollars = dollarsOf(filing);
    if (dollars === null) continue;
    const period = periodIndex.get(filing.cover.period!)!;
    const perShare = dollars / (filing.unit?.shares ?? 1);
    for (let index = 0; index < filing.ids.length; index++) {
      if (!(filing.shares[index] > 0 && filing.values[index] > 0)) continue;
      const id = key(period, filing.ids[index]);
      const list = lists.get(id);
      if (list) list.push((filing.values[index] / filing.shares[index]) * perShare);
      else lists.set(id, [(filing.values[index] / filing.shares[index]) * perShare]);
    }
  }
  const prices = new Map<number, { price: number; holders: number }>();
  for (const [id, list] of lists) if (list.length >= minimum) prices.set(id, { price: middle(list)!, holders: list.length });
  return prices;
}
// first reading: thousands of dollars in reports signed before 3 January 2023, dollars since; the middle over at least five filers is the reference
const eraGuess = (filing: Filing): 1 | 1000 => ((filing.cover.signed ?? filing.cover.period ?? "") >= "2023-01-03" ? 1 : 1000);
const firstReference = middlePrices(eraGuess, 5);
const unitCounts: Record<string, number> = {};
const unitUnknown: string[] = [];
for (const filing of usable) {
  const period = periodIndex.get(filing.cover.period!)!;
  const ratios: number[] = [];
  for (let index = 0; index < filing.ids.length; index++) {
    const reference = firstReference.get(key(period, filing.ids[index]));
    if (reference && filing.shares[index] > 0 && filing.values[index] > 0) ratios.push(filing.values[index] / filing.shares[index] / reference.price);
  }
  if (!ratios.length) {
    filing.unit = { dollars: eraGuess(filing), shares: 1 };
    filing.unitAssumed = true;
  } else filing.unit = valueUnit(ratios);
  const label = filing.unit === null ? "unknown" : `${filing.unitAssumed ? "assumed " : ""}${filing.unit.dollars === 1000 ? "thousands" : "dollars"}${filing.unit.shares === 1000 ? ", shares in thousands" : ""} · ${eraGuess(filing) === 1 ? "signed 2023 or later" : "signed before 2023"}`;
  unitCounts[label] = (unitCounts[label] ?? 0) + 1;
  if (filing.unit === null) unitUnknown.push(`${filing.fund}/${filing.accession} ${filing.cover.period} (${filing.cover.manager ?? "?"}; middle ratio ${middle(ratios)?.toPrecision(3)}, ${ratios.length} securities)`);
}
/** The price the books imply for a security at a quarter end, with the number of filers behind it. */
const implied = middlePrices((filing) => filing.unit?.dollars ?? null, 1);
console.log(`[fund-books] units decided: ${JSON.stringify(unitCounts)}`);

// --- which security is which company -----------------------------------------------------------------------------------------
const companies = new Map<number, string>();
for (const row of await select<{ cik: number; ticker: string }>("SELECT cik, ticker FROM companies")) companies.set(Number(row.cik), row.ticker);
const tickerOf = (company: number) => companies.get(company) ?? String(company);
// closes at the quarter ends: Schwab history carries the price alone (splits taken out, dividends not); the stored total-return closes are the fallback
const priceOnly = new Map<number, (number | null)[]>();
const totalReturn = new Map<number, (number | null)[]>();
{
  const rows = await select<{ cik: number; d: string; close: number; source: string }>(
    "SELECT cik, DATE_FORMAT(date,'%Y-%m-%d') d, close, source FROM prices WHERE source IN ('schwab-hist','schwab','stooq') AND cik > 0 AND close IS NOT NULL AND date >= DATE_SUB(?, INTERVAL 12 DAY) AND MONTH(date) IN (3,6,9,12) AND DAY(date) >= 18",
    [periods[0]],
  );
  // per company and quarter end: the latest close on or before it, at most ten days old
  const latest = new Map<string, { d: string; close: number }>();
  for (const row of rows) {
    const quarterEnd = periods.find((period) => period.slice(0, 7) === row.d.slice(0, 7));
    if (!quarterEnd || row.d > quarterEnd || (Date.parse(quarterEnd) - Date.parse(row.d)) / 86_400_000 > 10) continue;
    const kind = row.source === "stooq" ? "t" : row.source === "schwab-hist" ? "p" : "q";
    const id = `${kind}|${row.cik}|${quarterEnd}`;
    const held = latest.get(id);
    if (!held || row.d > held.d) latest.set(id, { d: row.d, close: Number(row.close) });
  }
  for (const cik of companies.keys()) {
    const series = (kind: string) => periods.map((period) => latest.get(`${kind}|${cik}|${period}`)?.close ?? null);
    const history = series("p");
    const recent = series("q");
    const combined = history.map((close, index) => close ?? recent[index]);
    if (combined.some((close) => close !== null)) priceOnly.set(cik, combined);
    const total = series("t");
    if (total.some((close) => close !== null)) totalReturn.set(cik, total);
  }
}
const STANDARD_PRICES = path.resolve("D:/research/alpha-engine/prices/std");
if (!existsSync(STANDARD_PRICES)) throw new Error("The standard price archive is unavailable (is D: connected?). Nothing new was built.");
if (!/^d:/i.test(realpathSync(STANDARD_PRICES))) throw new Error(`The standard price archive must stay on D: ${STANDARD_PRICES}`);
const standardCompanies = JSON.parse(readFileSync(path.join(STANDARD_PRICES, "companies.json"), "utf8")) as Record<string, { cik: string; ticker: string }>;
const standardHistories = new Map<number, ReturnType<typeof standardPriceHistory>>();
for (const cik of companies.keys()) {
  if (!standardCompanies[String(cik)]) continue;
  const file = path.join(STANDARD_PRICES, "daily", `${cik}.csv`);
  if (!existsSync(file)) throw new Error(`The standard price archive lists ${tickerOf(cik)} but has no ${file}`);
  const history = standardPriceHistory(readFileSync(file, "utf8"), periods);
  if (history) standardHistories.set(cik, history);
}
// the closes the price levels are tested against: a standard company's as-traded close on today's share basis (splits
// only, as the filed prices are), Schwab's history for the others. Schwab also takes some spin-offs and special
// dividends out of its history, which leaves no clean level (Corteva's closes before October 2026 stand at about a
// sixth of the traded price).
const levelCloses = new Map(priceOnly);
for (const [cik, history] of standardHistories) {
  const closes = history.map((row) => (row.close !== null && row.periodFactor ? row.close / row.periodFactor : null));
  if (closes.some((close) => close !== null)) levelCloses.set(cik, closes);
}
const holdersOf = (id: number): number[] => periods.map((_, period) => implied.get(key(period, id))?.holders ?? 0);
const fundHolders = new Map<number, Set<number>[]>();
for (const filing of usable) {
  const period = periodIndex.get(filing.cover.period!)!;
  for (const id of filing.ids) {
    const history = fundHolders.get(id) ?? Array.from({ length: periods.length }, () => new Set<number>());
    history[period].add(filing.fund);
    fundHolders.set(id, history);
  }
}
/** Filed prices of a security in the quarters in which it is widely held: at least `minimum` filers and a tenth of its widest quarter. */
const runOf = (id: number, minimum: number): (number | null)[] => {
  const holders = holdersOf(id);
  const floor = Math.max(minimum, 0.1 * Math.max(...holders));
  return holders.map((count, period) => (count >= floor ? implied.get(key(period, id))!.price : null));
};
/** Split factors a filed price may stand a little above when cash was paid out after the quarter end. */
const nearClean = [1, 1.5, 2, 3, 4, 5, 10, 20];

// candidates the stored map proposes: by company, and by ticker for rows that never received a company
const proposed = new Map<number, number>();
{
  const normal = (ticker: string) => ticker.toUpperCase().replace(/[./\s-]/g, "");
  const byTicker = new Map<string, number>();
  for (const [cik, ticker] of companies) byTicker.set(normal(ticker), cik);
  for (const row of await select<{ cusip: string; cik: number | null; ticker: string | null }>("SELECT cusip, cik, ticker FROM cusip_map WHERE cik IS NOT NULL OR ticker IS NOT NULL ORDER BY cusip")) {
    const id = cusipIds.get(row.cusip.trim().toUpperCase().padStart(9, "0"));
    if (id === undefined) continue;
    const company = row.cik !== null && companies.has(Number(row.cik)) ? Number(row.cik) : row.ticker ? byTicker.get(normal(row.ticker)) : undefined;
    if (company !== undefined && !proposed.has(id)) proposed.set(id, company);
  }
}

type MatchHow = "price levels" | "price levels on Yahoo's closes" | "map and price levels" | "map and price moves" | "map, company without price history" | "share class of the main security" | "listed class of the same issuer" | `successor of ${string}`;
interface SecurityMatch {
  id: number;
  company: number;
  how: MatchHow;
  /** Quarters tested, pairs of consecutive tested quarters, and pairs that fit. */
  periods: number;
  pairs: number;
  consistent: number;
  /** Today's shares of the company's main class per filed share, per quarter. */
  factors: number[];
  splits: [number, number][];
  value: number;
}
const matches = new Map<number, SecurityMatch>();
const rejected: { cusip: string; ticker: string; reason: string }[] = [];
const corrected: { cusip: string; mapped: string; matched: string }[] = [];
const securityIds = new Set<number>();
for (const id of implied.keys()) securityIds.add(id % 2 ** 22);
const flat = (factor: number) => new Array<number>(periods.length).fill(factor);

/** The company whose closes the security's filed prices fit at a clean split level over enough quarters, if any. */
function levelMatch(id: number, prices: (number | null)[], mapped: number | undefined, closes: Map<number, (number | null)[]>, how: MatchHow): SecurityMatch | null {
  let best: SecurityMatch | null = null;
  // a reverse split's whole fraction only for an equity issue: a note's price per dollar of principal can stand at one
  const reverse = equityIssueNumber(cusips[id]);
  let anchor = periods.length - 1;
  while (anchor >= 0 && prices[anchor] === null) anchor--;
  for (const [company, stock] of closes) {
    // the latest quarter decides most candidates at once: the filed price is the close times a split factor, or a little above it
    if (!stock[anchor]) continue;
    const level = prices[anchor]! / stock[anchor]!;
    if (cleanLevel(level, undefined, reverse) === null && !nearClean.some((clean) => level / clean > 1.006 && level / clean <= 1.12)) continue;
    const record = levelRecord(prices, stock, reverse);
    if (!record || !levelRecordConfirms(record, MATCH_PERIODS)) continue;
    // between two fits the company the map proposes, then the longer record
    if (!best || company === mapped || (best.company !== mapped && record.periods > best.periods)) {
      best = { id, company, how, periods: record.periods, pairs: record.pairs, consistent: record.exact, factors: record.factors, splits: record.splits, value: 0 };
    }
  }
  return best;
}

// 1. by price levels alone, and for a short record with the map's proposal
const unmatched: number[] = [];
for (const id of securityIds) {
  const mapped = proposed.get(id);
  const prices = runOf(id, MIN_FILERS);
  const tested = prices.filter((price) => price !== null).length;
  const best = tested >= MATCH_PERIODS ? levelMatch(id, prices, mapped, levelCloses, "price levels") : null;
  if (best) {
    if (mapped !== undefined && mapped !== best.company) corrected.push({ cusip: cusips[id], mapped: tickerOf(mapped), matched: tickerOf(best.company) });
    matches.set(id, best);
    continue;
  }
  if (mapped === undefined) { unmatched.push(id); continue; }
  // a short record: the map proposes, the prices must confirm
  const thin = runOf(id, 1);
  const stock = levelCloses.get(mapped);
  if (stock) {
    const record = levelRecord(thin, stock, equityIssueNumber(cusips[id]));
    if (record && (record.pairs === 0 ? record.anchorExact : record.near / record.pairs >= 0.6)) {
      matches.set(id, { id, company: mapped, how: "map and price levels", periods: record.periods, pairs: record.pairs, consistent: record.exact, factors: record.factors, splits: record.splits, value: 0 });
      continue;
    }
    unmatched.push(id); // may still be another share class of the proposed company
    continue;
  }
  const total = totalReturn.get(mapped);
  if (!total) { matches.set(id, { id, company: mapped, how: "map, company without price history", periods: 0, pairs: 0, consistent: 0, factors: flat(1), splits: [], value: 0 }); continue; }
  let pairs = 0;
  let agreed = 0;
  for (let period = 1; period < periods.length; period++) {
    if (thin[period - 1] === null || thin[period] === null || !total[period - 1] || !total[period]) continue;
    pairs++;
    if (movesWith(thin[period - 1]!, thin[period]!, total[period - 1]!, total[period]!)) agreed++;
  }
  if (pairs > 0 && agreed / pairs >= 0.6) matches.set(id, { id, company: mapped, how: "map and price moves", periods: pairs + 1, pairs, consistent: agreed, factors: flat(1), splits: [], value: 0 });
  else rejected.push({ cusip: cusips[id], ticker: tickerOf(mapped), reason: pairs ? `mapped, but its price moves with the stock in only ${agreed} of ${pairs} quarters` : "mapped, but too thinly held to test" });
}

/** The titles of class and issuer names the raw tables of up to five filings give each wanted security. */
function filedNames(ids: ReadonlySet<number>): Map<string, { titles: Map<string, number>; issuers: Map<string, number> }> {
  const holding = new Map<number, number>();
  const byFiling = new Map<Filing, Set<string>>();
  for (const filing of usable) {
    for (const id of filing.ids) {
      if (!ids.has(id) || (holding.get(id) ?? 0) >= 5) continue;
      holding.set(id, (holding.get(id) ?? 0) + 1);
      (byFiling.get(filing) ?? byFiling.set(filing, new Set()).get(filing)!).add(cusips[id]);
    }
  }
  const names = new Map<string, { titles: Map<string, number>; issuers: Map<string, number> }>();
  for (const [filing, wanted] of byFiling) {
    const file = path.join(CACHE, String(filing.fund), `${filing.accession}.xml`);
    for (const [cusip, row] of filedTitles(readFileSync(file, "utf8"), wanted)) {
      const entry = names.get(cusip) ?? names.set(cusip, { titles: new Map(), issuers: new Map() }).get(cusip)!;
      for (const [counts, value] of [[entry.titles, row.title.toUpperCase()], [entry.issuers, row.issuer.toUpperCase()]] as const) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return names;
}
const mostFiled = (counts: Map<string, number> | undefined): string | undefined => [...(counts?.entries() ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0];
/** A company's former names as the SEC lists them (the event calendar's submissions files on D:). */
const SEC_SUBMISSIONS = path.resolve("D:/research/alpha-engine/engine/events/sec-submissions");
function formerNames(cik: number): string[] {
  const file = path.join(SEC_SUBMISSIONS, `CIK${String(cik).padStart(10, "0")}.json`);
  if (!existsSync(file)) return [];
  const names = (JSON.parse(readFileSync(file, "utf8")) as { formerNames?: Array<{ name: string }> }).formerNames ?? [];
  return names.map((row) => row.name);
}

// 1b. Yahoo's closes for a company outside the standard prices. Schwab takes some spin-offs and special distributions
// out of its history (Corteva's 2026 separation, Array Digital's and Net Lease Office's special distributions), which
// leaves no clean level; Yahoo's closes with the distributions it lists undone are the traded price on today's split
// basis (worker/lib/fund-books-matching.ts yahooSplitOnlyCloses). Its splits are taken as listed here; the desk and the
// 13F standard check them against the filed share counts. A company the Schwab levels did match is tried too, for an
// older security of it: Outfront's CUSIP until 2024, which Schwab's history leaves 2% off, or Enovis's (Colfax's)
// before 2022, where Schwab's history starts. Yahoo keys a history by today's ticker, which can carry another company's
// prices (Legacy Healthcare Realty's before HR passed to the continuing Healthcare Trust of America), so such an older
// security counts only when it is the company's by its CUSIP's issuer prefix or the name filers give it is one of the
// company's former names at the SEC (Centennial Resource Development for Permian Resources), and it was not traded
// beside the company's own security (Spectrum Brands's HRG Group, whose old Spectrum Brands stock the Schwab levels
// matched). Only a company matched on Yahoo's closes alone reads them for its split basis below.
const yahooLevels = new Map<number, (number | null)[]>();
const yahooActionsDir = newestYahooActions();
{
  const covered = new Set([...matches.values()].map((match) => match.company));
  const yahooCloses = new Map<number, (number | null)[]>();
  if (yahooActionsDir) {
    const manifest = JSON.parse(readFileSync(path.join(yahooActionsDir, "manifest.json"), "utf8")) as { results: Array<{ ticker: string; status: string }> };
    const answered = new Set(manifest.results.filter((row) => row.status === "ok" || row.status === "resumed").map((row) => row.ticker));
    const universe = JSON.parse(readFileSync(path.resolve("worker/research-universe-r1000-current.json"), "utf8")) as Array<{ cik: number; ticker: string }>;
    for (const row of universe) {
      const cik = Number(row.cik);
      if (!companies.has(cik) || standardHistories.has(cik) || !answered.has(row.ticker)) continue;
      const file = path.join(yahooActionsDir, `${row.ticker}.json`);
      if (!existsSync(file)) continue;
      const closes = yahooSplitOnlyCloses(JSON.parse(readFileSync(file, "utf8")) as YahooChartActions, periods);
      if (closes) yahooCloses.set(cik, closes);
    }
  }
  const found: SecurityMatch[] = [];
  for (const id of unmatched) {
    if (matches.has(id)) continue;
    const prices = runOf(id, MIN_FILERS);
    if (prices.filter((price) => price !== null).length < MATCH_PERIODS) continue;
    const best = levelMatch(id, prices, proposed.get(id), yahooCloses, "price levels on Yahoo's closes");
    if (best) found.push(best);
  }
  // an older security of a company the Schwab levels matched: its issuer prefix or a former name, and widely held in at
  // most two quarters in which the company's own securities are too (the quarters of the change)
  const prefixes = new Map<number, Set<string>>();
  const heldQuarters = new Map<number, Set<number>>();
  for (const match of matches.values()) {
    (prefixes.get(match.company) ?? prefixes.set(match.company, new Set()).get(match.company)!).add(cusips[match.id].slice(0, 6));
    const held = heldQuarters.get(match.company) ?? heldQuarters.set(match.company, new Set()).get(match.company)!;
    runOf(match.id, MIN_FILERS).forEach((price, period) => { if (price !== null) held.add(period); });
  }
  const names = filedNames(new Set(found.filter((match) => covered.has(match.company)).map((match) => match.id)));
  const older: string[] = [];
  const refusedOlder: string[] = [];
  for (const best of found) {
    if (covered.has(best.company)) {
      const cusip = cusips[best.id], issuer = mostFiled(names.get(cusip)?.issuers) ?? "";
      const byPrefix = prefixes.get(best.company)?.has(cusip.slice(0, 6)) ?? false;
      if (!byPrefix && !issuerFormerName(issuer, formerNames(best.company))) { refusedOlder.push(`${tickerOf(best.company)} ${cusip} (${issuer || "no name"}: neither the issuer prefix nor a former name)`); continue; }
      const together = runOf(best.id, MIN_FILERS).filter((price, period) => price !== null && heldQuarters.get(best.company)!.has(period)).length;
      if (together > 2) { refusedOlder.push(`${tickerOf(best.company)} ${cusip} (${issuer || "no name"}: held beside the company's own security in ${together} quarters)`); continue; }
      older.push(`${tickerOf(best.company)} ${cusip} (${byPrefix ? "issuer prefix" : issuer})`);
    }
    const mapped = proposed.get(best.id);
    if (mapped !== undefined && mapped !== best.company) corrected.push({ cusip: cusips[best.id], mapped: tickerOf(mapped), matched: tickerOf(best.company) });
    matches.set(best.id, best);
    if (!covered.has(best.company)) yahooLevels.set(best.company, yahooCloses.get(best.company)!);
  }
  console.log(`[fund-books] Yahoo's closes: ${yahooLevels.size} companies matched on them alone (${[...yahooLevels.keys()].map(tickerOf).sort().join(", ") || "none"}); ${older.length} older securities of companies the Schwab levels matched (${older.join("; ") || "none"}); ${refusedOlder.length} refused (${refusedOlder.join("; ") || "none"})${yahooActionsDir ? "" : "; no Yahoo actions run on D:"}`);
}

// 2. other share classes: a steady price ratio to the company's main security, and prices that move together
interface MainSeries { price: (number | null)[]; factor: number[]; cusip: (string | null)[] }
const mains = new Map<number, MainSeries>();
{
  const widest = new Map<number, number[]>();
  for (const match of matches.values()) {
    if (match.how !== "price levels" && match.how !== "price levels on Yahoo's closes" && match.how !== "map and price levels") continue;
    const holders = holdersOf(match.id);
    const main = mains.get(match.company) ?? mains.set(match.company, { price: new Array(periods.length).fill(null), factor: flat(1), cusip: new Array(periods.length).fill(null) }).get(match.company)!;
    const most = widest.get(match.company) ?? widest.set(match.company, new Array(periods.length).fill(0)).get(match.company)!;
    for (let period = 0; period < periods.length; period++) {
      if (holders[period] <= most[period]) continue;
      most[period] = holders[period];
      main.price[period] = implied.get(key(period, match.id))!.price;
      main.factor[period] = match.factors[period];
      main.cusip[period] = cusips[match.id];
    }
  }
}

for (const id of unmatched.filter(id => !matches.has(id))) {
  const mapped = proposed.get(id);
  const prices = runOf(id, mapped === undefined ? MIN_FILERS : 1);
  const tested: number[] = [];
  for (let period = 0; period < periods.length; period++) if (prices[period] !== null) tested.push(period);
  let found: SecurityMatch | null = null;
  if (tested.length >= 12) {
    const first = tested[0];
    const last = tested[tested.length - 1];
    for (const [company, main] of mains) {
      // quick look at both ends of the record before the full comparison
      if (main.price[last] === null || main.price[first] === null) continue;
      const ends = prices[last]! / main.price[last]! / (prices[first]! / main.price[first]!);
      if (ends > 1.15 || ends < 1 / 1.15) continue;
      const ratios: number[] = [];
      let pairs = 0;
      let together = 0;
      let before = -1;
      for (const period of tested) {
        if (main.price[period] === null) continue;
        ratios.push(prices[period]! / main.price[period]!);
        if (before >= 0) {
          pairs++;
          if (Math.abs(prices[period]! / prices[before]! / (main.price[period]! / main.price[before]!) - 1) <= 0.025) together++;
        }
        before = period;
      }
      if (ratios.length < 12 || together / pairs < 0.85) continue;
      const perShare = classShares(ratios);
      if (perShare === null) continue;
      found = { id, company, how: "share class of the main security", periods: ratios.length, pairs, consistent: together, factors: main.factor.map((factor) => factor * perShare), splits: [], value: 0 };
      break;
    }
  }
  if (!found && mapped !== undefined) {
    // the map proposed a company and neither the price levels nor a class relation confirm it
    const stock = levelCloses.get(mapped);
    const levels = stock ? tested.filter((period) => stock[period]).map((period) => prices[period]! / stock[period]!) : [];
    const level = middle(levels);
    rejected.push({ cusip: cusips[id], ticker: tickerOf(mapped), reason: level === null ? "mapped, but never held in a quarter the company has a price for" : `mapped, but its price is ${level.toPrecision(3)} times the company's close` });
  }
  if (found) {
    if (mapped !== undefined && mapped !== found.company) corrected.push({ cusip: cusips[id], mapped: tickerOf(mapped), matched: tickerOf(found.company) });
    matches.set(id, found);
  }
}

// 3. successors: a short new CUSIP takes over the predecessor's funds, on the company's own price basis: the standard
// prices' as-traded closes and split factors for a standard company; for the others the closes its securities were
// matched on, which stand on today's split basis, so a new CUSIP is one of today's shares (Gates's CUSIP of September
// 2026; Service Properties' after its 1-for-5, where the old CUSIP's factor is a fifth)
// The predecessor is the main security of the quarter before; when no main security was held then (Qiagen's 2024 CUSIP
// is matched as another listed class, its 2025 CUSIP as a successor), the company's matched security with the most
// filers in that quarter, so that a chain of short CUSIPs links up (the second pass below, after 2c)
// (one share for one share: a class at a fixed ratio to the main, Berkshire's class A, is never a predecessor). The
// histories are kept per quarter within a pass, in which the matches do not change.
let passHistories = new Map<number, CompanyHistory[]>();
let matchedOf = new Map<number, number[]>();
const companyHistories = (t0: number): CompanyHistory[] => passHistories.get(t0) ?? passHistories.set(t0, [...mains.entries()].flatMap(([company, main]) => {
  const history = standardHistories.get(company);
  const closes = history ? history.map(row => row.close) : yahooLevels.get(company) ?? levelCloses.get(company);
  if (!closes) return [];
  let cusip = main.cusip[t0 - 1] ?? "";
  if ((fundHolders.get(cusipIds.get(cusip)!)?.[t0 - 1]?.size ?? 0) < MIN_FILERS) {
    let most = 0;
    for (const id of matchedOf.get(company) ?? []) {
      const held = fundHolders.get(id)?.[t0 - 1]?.size ?? 0;
      if (held > most) { most = held; cusip = cusips[id]; }
    }
    if (!most) cusip = main.cusip[t0 - 1] ?? main.cusip.find(value => value !== null) ?? "";
  }
  const predecessor = cusipIds.get(cusip);
  return [{ cusip, company, holders: fundHolders.get(predecessor!) ?? [], prices: closes, predecessorPrices: periods.map((_, period) => predecessor === undefined ? null : implied.get(key(period, predecessor))?.price ?? null), factors: history ? history.map((row, index) => row.periodFactor ?? main.factor[index]) : main.factor.map((factor, index) => (index < t0 ? factor : 1)) }];
})).get(t0)!;
const successors: ReturnType<typeof findSuccessors> = { matches: [], ambiguous: [] };
/** One pass over the short unmatched securities; returns the successors it matched. */
const successorPass = (): ReturnType<typeof findSuccessors>["matches"] => {
  const found: ReturnType<typeof findSuccessors> = { matches: [], ambiguous: [] };
  passHistories = new Map();
  matchedOf = new Map();
  for (const match of matches.values()) if (match.how !== "share class of the main security") (matchedOf.get(match.company) ?? matchedOf.set(match.company, []).get(match.company)!).push(match.id);
  for (const id of unmatched.filter(id => !matches.has(id))) {
    if ((principalSecurities.has(id) && !shareSecurities.has(id)) || runOf(id, MIN_FILERS).filter(price => price !== null).length >= MATCH_PERIODS) continue;
    const holders = fundHolders.get(id) ?? [];
    const result = findSuccessors([{ cusip: cusips[id], holders, prices: periods.map((_, period) => implied.get(key(period, id))?.price ?? null) }], companyHistories);
    found.matches.push(...result.matches);
    found.ambiguous.push(...result.ambiguous);
  }
  for (const successor of found.matches) {
    const id = cusipIds.get(successor.cusip)!;
    matches.set(id, { id, company: successor.company, how: `successor of ${successor.predecessor}`, periods: 1, pairs: 0, consistent: 1, factors: successor.factors, splits: [], value: 0 });
    const mapped = proposed.get(id);
    if (mapped !== undefined && mapped !== successor.company) corrected.push({ cusip: cusips[id], mapped: tickerOf(mapped), matched: tickerOf(successor.company) });
  }
  successors.matches.push(...found.matches);
  for (const row of found.ambiguous) if (!successors.ambiguous.some(seen => seen.cusip === row.cusip)) successors.ambiguous.push(row);
  return found.matches;
};
successorPass();

// 2c. another listed class of the same issuer (HEICO's and Brown-Forman's class A, U-Haul's non-voting Series N, News
// Corp's class B): an equity issue under the main security's 6-character issuer prefix, filed under a share-class title,
// whose filed prices stay between half and twice the main's (one event quarter excepted) and move with it within 10%
// (worker/lib/fund-books-matching.ts listedClassRecord). These classes trade at a varying voting premium or discount,
// so step 2's fixed ratio never fits them; their holders own the company one share for one share. A tracking stock of
// another group of the same issuer moves on its own and stays out.
const listedClasses: { cusip: string; ticker: string; title: string; periods: number; pairs: number; together: number; lowest: number; highest: number }[] = [];
{
  const owners = new Map<string, Set<number>>();
  for (const [company, main] of mains) for (const cusip of main.cusip) if (cusip) (owners.get(cusip.slice(0, 6)) ?? owners.set(cusip.slice(0, 6), new Set()).get(cusip.slice(0, 6))!).add(company);
  const candidates = new Map<number, number[]>();
  for (const id of securityIds) {
    if (matches.has(id) || !shareSecurities.has(id) || !equityIssueNumber(cusips[id])) continue;
    const companiesOf = owners.get(cusips[id].slice(0, 6));
    if (companiesOf) candidates.set(id, [...companiesOf]);
  }
  // the title of class, from the raw tables of up to five filings that hold the security
  const names = filedNames(new Set(candidates.keys()));
  for (const [id, companiesOf] of candidates) {
    const title = mostFiled(names.get(cusips[id])?.titles);
    if (!title || !isShareClassTitle(title)) continue;
    const prices = runOf(id, MIN_FILERS);
    const fits = companiesOf.flatMap((company) => {
      const record = listedClassRecord(prices, mains.get(company)!.price);
      return record ? [{ company, record }] : [];
    });
    if (fits.length !== 1) continue;
    const { company, record } = fits[0];
    matches.set(id, { id, company, how: "listed class of the same issuer", periods: record.periods, pairs: record.pairs, consistent: record.together, factors: [...mains.get(company)!.factor], splits: [], value: 0 });
    const mapped = proposed.get(id);
    if (mapped !== undefined && mapped !== company) corrected.push({ cusip: cusips[id], mapped: tickerOf(mapped), matched: tickerOf(company) });
    listedClasses.push({ cusip: cusips[id], ticker: tickerOf(company), title, ...record });
  }
  console.log(`[fund-books] other listed classes of the same issuer: ${listedClasses.length} of ${candidates.size} candidates (${listedClasses.map((row) => `${row.ticker} ${row.title} ${row.cusip}`).join("; ") || "none"})`);
}
// 3b. successors again, now that the listed classes are matched: a chain of short CUSIPs whose first link was matched
// as another listed class or as a successor (Qiagen's CUSIP of each synthetic share repurchase, 2024, 2025 and 2026)
{
  const later: string[] = [];
  for (let pass = 0; pass < 5; pass++) {
    const found = successorPass();
    if (!found.length) break;
    later.push(...found.map((row) => `${tickerOf(row.company)} ${row.cusip} after ${row.predecessor} (${periods[row.t0]})`));
  }
  console.log(`[fund-books] successors after the listed classes: ${later.length} (${later.join("; ") || "none"})`);
}
const classFactors = new Map<number, number[]>();
for (const match of matches.values()) {
  const history = standardHistories.get(match.company);
  if (!history) continue;
  const main = mains.get(match.company);
  const perClass = periods.map((_, period) => match.how === "share class of the main security" ? match.factors[period] / (main?.factor[period] ?? match.factors[period]) : 1);
  if (perClass.some(factor => !(factor > 0) || !Number.isFinite(factor))) throw new Error(`Invalid class factor for ${cusips[match.id]}`);
  classFactors.set(match.id, perClass);
  match.factors = history.map((row, period) => (row.periodFactor ?? main?.factor[period] ?? match.factors[period]) * perClass[period]);
}

// --explain <cusip[=ticker],…> prints what the books and the stock say about a security, quarter by quarter; a ticker
// names the company to compare with when the security is matched to none
const byTicker = new Map([...companies].map(([cik, ticker]) => [ticker.toUpperCase(), cik]));
for (const item of (argument("--explain") ?? "").split(",").filter(Boolean)) {
  const [cusip, named] = item.split("=");
  const id = cusipIds.get(cusip.toUpperCase());
  if (id === undefined) { console.log(`[explain] ${cusip}: not in any filing`); continue; }
  const match = matches.get(id);
  const company = match?.company ?? (named ? byTicker.get(named.toUpperCase()) : undefined) ?? proposed.get(id);
  const stock = company === undefined ? undefined : standardHistories.get(company)?.map(row => row.close) ?? yahooLevels.get(company) ?? priceOnly.get(company);
  console.log(`[explain] ${cusip}: ${match ? `matched ${tickerOf(match.company)} (${match.how}, ${match.consistent}/${match.pairs} pairs over ${match.periods} quarters)` : "not matched"}; map proposes ${proposed.has(id) ? tickerOf(proposed.get(id)!) : "nothing"}`);
  for (let period = 0; period < periods.length; period++) {
    const entry = implied.get(key(period, id));
    if (!entry) continue;
    const close = stock?.[period] ?? null;
    console.log(`   ${periods[period]}  filers ${String(entry.holders).padStart(3)}  price ${entry.price.toPrecision(6).padStart(10)}  stock ${close === null ? "—".padStart(9) : close.toPrecision(6).padStart(9)}  level ${close ? (entry.price / close).toPrecision(5).padStart(8) : "—".padStart(8)}  factor ${match ? match.factors[period] : "—"}`);
  }
}

// --- one book per fund and quarter ---------------------------------------------------------------------------------------------
interface FundQuarter { fund: number; period: string; manager: string | null; book: Map<string, BookPosition>; used: Filing[]; filed: number }
const grouped = new Map<string, Filing[]>();
for (const filing of usable) (grouped.get(`${filing.fund}|${filing.cover.period}`) ?? grouped.set(`${filing.fund}|${filing.cover.period}`, []).get(`${filing.fund}|${filing.cover.period}`)!).push(filing);
const fundQuarters: FundQuarter[] = [];
const leftOutUnit: string[] = [];
const leftOutIncomplete: string[] = [];
let additionsNotRead = 0;
for (const [groupKey, all] of grouped) {
  const [fund, period] = groupKey.split("|");
  const name = all.find((filing) => filing.cover.manager)?.cover.manager ?? "?";
  // filings without a table in the cache contribute nothing; what matters is whether a full report is among them
  const group = all.filter((filing) => !noTable.has(filing));
  const lost = all.filter((filing) => noTable.has(filing));
  const lostReports = lost.filter((filing) => filing.cover.amendment === null || filing.cover.amendment === "RESTATEMENT");
  if (!group.length) { leftOutIncomplete.push(`${groupKey} ${name}: no table in the cache (${lost.map((filing) => `${filing.accession}, ${filing.cover.declaredRows} rows stated`).join("; ")})`); continue; }
  if (group.some((filing) => filing.unit === null)) { leftOutUnit.push(groupKey); continue; }
  const parts: FiledPart[] = group.map((filing) => {
    const positions = new Map<string, BookPosition>();
    const unit = filing.unit!;
    for (let index = 0; index < filing.ids.length; index++) {
      const id = filing.ids[index];
      if (!matches.has(id)) continue;
      positions.set(cusips[id], { shares: filing.shares[index] * unit.shares, value: filing.values[index] * unit.dollars, puts: (filing.puts.get(id) ?? 0) * unit.dollars, calls: (filing.calls.get(id) ?? 0) * unit.dollars, principal: 0 });
    }
    return { accession: filing.accession, amendment: filing.cover.amendment, amendmentNo: filing.cover.amendmentNo, signed: filing.cover.signed, positions };
  });
  const merged = mergeFiledParts(parts);
  const used = merged.used.map((accession) => group.find((filing) => filing.accession === accession)!);
  const part = used.find((filing) => partTable.has(filing));
  if (part) { leftOutIncomplete.push(`${groupKey} ${name}: ${part.accession} holds ${part.rows} of the ${part.cover.declaredRows} rows its cover page states`); continue; }
  // a full report without a table: the rest is a book only if it is about as long (a filer whose report becomes public a year later as an amendment)
  const needed = Math.max(0, ...lostReports.map((filing) => filing.cover.declaredRows ?? 0));
  if (needed > 0 && Math.max(...used.map((filing) => filing.rows)) < 0.9 * needed) { leftOutIncomplete.push(`${groupKey} ${name}: the full report has no table in the cache (${lostReports.map((filing) => `${filing.accession}, ${filing.cover.declaredRows} rows stated`).join("; ")}); only additions are there`); continue; }
  additionsNotRead += lost.length - lostReports.length;
  fundQuarters.push({ fund: Number(fund), period, manager: used.at(-1)?.cover.manager ?? null, book: merged.book, used, filed: all.length });
}

// positions whose own price is off the price of the same security in the other books
let revalued = 0;
let recounted = 0;
let suspect = 0;
const suspects: { fund: number; quarter: string; cusip: string; ticker: string; value: number; ratio: number }[] = [];
for (const entry of fundQuarters) {
  const period = periodIndex.get(entry.period)!;
  const stated = sum(entry.used.map((filing) => filing.shareValue * filing.unit!.dollars));
  for (const [cusip, position] of entry.book) {
    if (!(position.shares > 0 && position.value > 0)) { position.shares = 0; position.value = 0; continue; }
    const id = cusipIds.get(cusip)!;
    const reference = implied.get(key(period, id));
    if (!reference) continue;
    const ratio = position.value / position.shares / reference.price;
    if (ratio > 1 / 3 && ratio < 3) continue;
    if (reference.holders < MIN_FILERS) {
      // nothing to compare with: too few other books hold the security
      suspect++;
      suspects.push({ fund: entry.fund, quarter: entry.period, cusip, ticker: tickerOf(matches.get(id)!.company), value: Math.round(position.value), ratio: Number(ratio.toPrecision(3)) });
      position.shares = 0;
      position.value = 0;
      continue;
    }
    // Shares and value contradict each other at the price of the other books: one of the two is wrong (a stale
    // price: one filer valued Alphabet at its pre-split $2,700 for two years; a slipped unit in a single row; a
    // share count that is something else). Which one cannot be told from the row, so the smaller reading is
    // kept: a wrong row must never add money to a book.
    const atOtherBooks = position.shares * reference.price;
    if (atOtherBooks < position.value) {
      position.value = atOtherBooks;
      revalued++;
    } else {
      position.shares = position.value / reference.price;
      recounted++;
    }
    if (atOtherBooks > 0.05 * stated || position.value > 0.05 * stated) suspects.push({ fund: entry.fund, quarter: entry.period, cusip, ticker: tickerOf(matches.get(id)!.company), value: Math.round(Math.max(atOtherBooks, ratio * atOtherBooks)), ratio: Number(ratio.toPrecision(3)) });
  }
}

// Select the company's own split basis after cross-filing outlier correction, as in the standard build.
const positionBases = new Map<FundQuarter, Map<string, number | null>>();
for (const entry of fundQuarters) {
  const period = periodIndex.get(entry.period)!;
  const bases = new Map<string, number | null>();
  for (const [cusip, position] of entry.book) {
    const match = matches.get(cusipIds.get(cusip)!)!;
    const standard = standardHistories.get(match.company)?.[period], standardFactor = standard?.periodFactor ?? null;
    const useStandard = standardFactor !== null && standardFactor > 0;
    const classFactor = useStandard ? classFactors.get(match.id)?.[period] ?? 1 : 1;
    const close = useStandard ? standard?.close ?? null : (yahooLevels.get(match.company) ?? priceOnly.get(match.company))?.[period] ?? null;
    const periodFactor = useStandard ? standardFactor : match.factors[period] ?? null;
    // another listed class trades at its own premium or discount, which must not be read as a split
    const candidates = useStandard && match.how !== "listed class of the same issuer" ? standard?.candidates ?? [] : periodFactor !== null ? [periodFactor] : [];
    const basis = positionBasis(position.shares, position.value, close, classFactor, periodFactor, candidates);
    bases.set(cusip, basis.factor === null ? null : basis.factor * classFactor);
  }
  positionBases.set(entry, bases);
}
for (const entry of fundQuarters) for (const [cusip, position] of entry.book) {
  const match = matches.get(cusipIds.get(cusip)!)!;
  match.value += position.value;
}

// --- quarter files ------------------------------------------------------------------------------------------------------------------
const quarterHashes: FundBooksManifest["quarters"] = [];
for (const period of periods) {
  const index = periodIndex.get(period)!;
  const fundRows: FundBookEntry[] = [];
  const positions: [number, number, number, number][] = [];
  for (const entry of fundQuarters.filter((candidate) => candidate.period === period).sort((a, b) => a.fund - b.fund)) {
    const perCompany = new Map<number, { shares: number; value: number }>();
    let puts = 0;
    let calls = 0;
    for (const [cusip, position] of entry.book) {
      const match = matches.get(cusipIds.get(cusip)!)!;
      puts += position.puts;
      calls += position.calls;
      if (!(position.shares > 0 && position.value > 0)) continue;
      const row = perCompany.get(match.company) ?? perCompany.set(match.company, { shares: 0, value: 0 }).get(match.company)!;
      row.shares += position.shares * (positionBases.get(entry)!.get(cusip) ?? match.factors[index]);
      row.value += position.value;
    }
    for (const [company, row] of [...perCompany].sort((a, b) => a[0] - b[0])) positions.push([entry.fund, company, Math.round(row.shares), Math.round(row.value)]);
    const dollars = (pick: (filing: Filing) => number) => Math.round(sum(entry.used.map((filing) => pick(filing) * filing.unit!.dollars)));
    fundRows.push({
      fund: entry.fund,
      manager: entry.manager,
      filings: entry.used.map((filing) => filing.accession),
      filed: entry.filed,
      signed: entry.used.map((filing) => filing.cover.signed ?? "").sort().at(-1) || null,
      book: dollars((filing) => filing.shareValue),
      covered: Math.round(sum([...perCompany.values()].map((row) => row.value))),
      positions: perCompany.size,
      securities: sum(entry.used.map((filing) => filing.securities)),
      optionsCovered: { puts: Math.round(puts), calls: Math.round(calls) },
      options: { puts: dollars((filing) => filing.putsTotal), calls: dollars((filing) => filing.callsTotal) },
      principal: dollars((filing) => filing.principal),
      thousands: entry.used.some((filing) => filing.unit!.dollars === 1000),
      totalsAgree: entry.used.every((filing) => totalsAgree.get(filing)),
    });
  }
  const file: FundBooksQuarter = { schemaVersion: FUND_BOOKS_SCHEMA_VERSION, quarter: period, codeVersion, funds: fundRows, positions };
  writeJsonAtomic(path.join(OUT, "quarters", `${period}.json`), file);
  quarterHashes.push({ quarter: period, funds: fundRows.length, positions: positions.length, companies: new Set(positions.map((row) => row[1])).size, book: Math.round(sum(fundRows.map((row) => row.book))), covered: Math.round(sum(fundRows.map((row) => row.covered))), sha256: sha256(JSON.stringify(file)) });
}

// --- manifest ---------------------------------------------------------------------------------------------------------------------
const matchedCompanies = new Set([...matches.values()].map((match) => match.company));
const byHow: Record<string, number> = {};
for (const match of matches.values()) byHow[match.how] = (byHow[match.how] ?? 0) + 1;
const splits = new Map<string, { ticker: string; quarter: string; ratio: number }>();
for (const match of matches.values()) for (const [index, ratio] of match.splits) splits.set(`${match.company}|${index}`, { ticker: tickerOf(match.company), quarter: periods[index], ratio });
const manifest: FundBooksManifest = {
  schemaVersion: FUND_BOOKS_SCHEMA_VERSION,
  generatedAt: new Date().toISOString(),
  codeVersion,
  readerVersion: FILED_TABLE_VERSION,
  cache: CACHE,
  yahooActions: yahooActionsDir,
  filings: {
    total: filings.length,
    read: parsed,
    reused,
    withoutCover,
    originals: filings.filter((filing) => filing.cover.amendment === null).length,
    restatements: filings.filter((filing) => filing.cover.amendment === "RESTATEMENT").length,
    additions: filings.filter((filing) => filing.cover.amendment === "NEW HOLDINGS").length,
    unknownAmendments: filings.filter((filing) => filing.cover.amendment === "UNKNOWN").map((filing) => `${filing.fund}/${filing.accession}`),
    withoutPeriod: filings.filter((filing) => filing.cover.period === null).map((filing) => `${filing.fund}/${filing.accession}`),
    totals,
  },
  units: { counts: unitCounts, unknown: unitUnknown },
  fundQuartersLeftOut: { unreadableUnit: leftOutUnit, incompleteTable: leftOutIncomplete.sort() },
  additionsNotRead,
  positions: { valueLowered: revalued, sharesLowered: recounted, leftOut: suspect, largest: suspects.sort((a, b) => b.value - a.value).slice(0, 40) },
  securities: {
    seen: cusips.length,
    proposedByMap: proposed.size,
    matched: matches.size,
    matchedBy: byHow,
    companies: matchedCompanies.size,
    companiesWithout: [...companies].filter(([cik]) => !matchedCompanies.has(cik)).map(([, ticker]) => ticker).sort(),
    list: [...matches.values()].sort((a, b) => b.value - a.value).map((match) => ({ cusip: cusips[match.id], ticker: tickerOf(match.company), how: match.how, periods: match.periods, pairs: match.pairs, consistent: match.consistent, factor: match.factors[periods.length - 1], value: Math.round(match.value) })),
    successors: successors.matches.map((match) => ({ cusip: match.cusip, predecessor: match.predecessor, company: tickerOf(match.company), firstQualifiedQuarter: periods[match.firstQualifiedQuarter], t0: periods[match.t0], overlap: match.overlap, predecessorOverlap: match.predecessorOverlap, priceRatio: match.priceRatio })),
    ambiguous: successors.ambiguous.map((row) => ({ cusip: row.cusip, t0: periods[row.t0], candidates: row.candidates.map(candidate => ({ company: tickerOf(candidate.company), predecessor: candidate.predecessor, overlap: candidate.overlap, predecessorOverlap: candidate.predecessorOverlap, priceRatio: candidate.priceRatio })) })),
    mapCorrected: corrected,
    rejected,
  },
  splits: [...splits.values()].sort((a, b) => a.quarter.localeCompare(b.quarter) || a.ticker.localeCompare(b.ticker)),
  quarters: quarterHashes,
};
writeJsonAtomic(path.join(OUT, "manifest.json"), manifest);
const full = quarterHashes.reduce((bestRow, row) => (row.funds > bestRow.funds ? row : bestRow), quarterHashes[0]);
console.log(
  `[fund-books] ${quarterHashes.length} quarters ${periods[0]}..${periods.at(-1)} · ${fundQuarters.length} fund-quarters (left out: ${leftOutUnit.length} for an unreadable unit, ${leftOutIncomplete.length} without a whole table in the cache; ${additionsNotRead} later additions without a table) · cover totals ${JSON.stringify(totals)} · ` +
    `securities matched ${matches.size} ${JSON.stringify(byHow)} for ${matchedCompanies.size} of ${companies.size} companies, ${rejected.length} map rows rejected, ${corrected.length} corrected, ${splits.size} splits · positions with a price off: value lowered ${revalued}, shares lowered ${recounted}, left out ${suspect} · ` +
    `${full.quarter}: ${full.funds} funds, ${full.companies} companies, filed $${(full.book / 1e12).toFixed(2)}tn, covered $${(full.covered / 1e12).toFixed(2)}tn · code ${codeVersion} · ${Math.round((Date.now() - started) / 1000)} s · ${OUT}`,
);
process.exit(0);
