/**
 * Builds public/reports/desk-snapshot.json, the one file behind the desk view's market map, screener and today
 * page (contracts/desk-snapshot.ts). Read-only on every input:
 *   - local MySQL: companies (S&P 500 classification plus the research companies), stored daily closes of the
 *     last ~14 months (Stooq history, Schwab bars after the last Stooq date), stored 8-K earnings events;
 *   - the Schwab archives on D: — instruments (fundamentals: market value, and P/E and earnings per share where the
 *     filings data has none) and the latest quotes folder of the S&P 500 root and of the research root (never the
 *     token file);
 *   - worker/.runs/desk-company/list-returns.json (three years of daily total returns of every priced company, job
 *     list-returns-weekly): each company's market beta (worker/lib/market-beta.ts, the rule of lab set-up be1). When
 *     the file is missing the snapshot is built without betas and says so (inputs.betaAsOf null);
 *   - the desk's company files' screen.json (worker/.runs/desk-company and desk-company-r1000): the last twelve
 *     months' dividends a share, for the dividend yield; for a Russell company without desk files, its chart in the
 *     newest Yahoo actions archive (D:/research/alpha-engine/prices/yahoo, job yahoo-actions-r1000-weekly);
 *   - worker/.runs/desk-company/option-features-sp500.json (every company's option features, from its latest evening
 *     chain in either Schwab archive; job option-features-sp500), when present;
 *   - each company's newest Yahoo look-up of the last four days (D:/research/alpha-engine/estimates/yahoo/lookups, job
 *     yahoo-estimates-daily): the analysts' consensus, the latest report's surprise and the announced next report date;
 *   - the Russell 1000 members outside the S&P 500 (worker/research-universe-r1000-current.json, sectors from the
 *     published Russell sector build — GICS from the S&P 400 list, else Yahoo's mapped to GICS, see
 *     scripts/build-russell-sectors.mts — and the accepted Russell panel's SIC-mapped sector where the build has none,
 *     Schwab fundamentals from the schwab-r1000 archive, their FINRA short interest and desk company files): built the
 *     same way into `others`;
 *   - the index lists, which are filters over every company we hold (owner, 2026-12-08): the S&P 500 from the cached
 *     constituents table, the Russell 1000 from the newest quarter of
 *     D:/research/alpha-engine/index-membership/russell1000/membership.json. Each company carries its `indexes`, and
 *     `views` holds the breadth and sectors of each filter (all, S&P 500, Russell 1000) over both lists;
 *   - during a session, the intraday prices (D:\research\alpha-engine\schwab-intraday\live.json, every five minutes):
 *     a session newer than the stored closes gets the live price as its provisional close, and the snapshot says so
 *     (live.asOf); once the session's official closes are stored the live file is ignored. The same run also builds
 *     desk-intraday-market.json from the session bars: breadth, funds, equal weight, movers and per-company paths.
 * The D: archives are required: when a root is missing the build stops and the previous snapshot stays in place.
 *
 *   npx tsx scripts/build-desk-snapshot.mts [--dry-run]
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDb } from "../api/queries/connection";
import { registryCorrections } from "../api/services/canonical-ticker";
import { buildDeskSnapshot, deskIndexViews, deskOptions, indexTags, meanDollarVolume, normalizeTicker, schwabFundamentals, seriesMetrics, shortInterestSummary, spliceCloses, withLiveClose, type DeskFundamentals, type InsiderTradeRow, type ShortInterestRow, type StoredCloseRow } from "../worker/lib/desk-snapshot";
import { buildIntradayMarket, easternDay } from "../worker/lib/intraday-views";
import { defaultIntradayRoot, listIntradaySessions, readStoredIntradaySession } from "../worker/lib/intraday-storage";
import type { DeskShortInterestFile } from "../worker/lib/finra-short-interest";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { unpackListReturns } from "../worker/lib/list-returns";
import { marketBetas, type MarketBetas } from "../worker/lib/market-beta";
import type { LivePrices } from "../worker/lib/schwab-intraday";
import { readRussellSectors } from "../worker/lib/russell-sectors";
import { YAHOO_ESTIMATES_ROOT } from "../worker/lib/yahoo-estimates";
import { readYahooConsensus, type YahooReading } from "../worker/lib/yahoo-consensus";
import type { DeskListReturns, DeskScreen } from "../contracts/desk-company";
import { buildDeskCompanyActionsFromYahoo, type YahooChartActions } from "../worker/lib/desk-company";
import { newestYahooActions } from "../worker/lib/yahoo-r1000-actions";
import type { DeskIndex, DeskLive, DeskOptions, DeskSectorSource } from "../contracts/desk-snapshot";

const SCHWAB_ROOTS = ["D:/research/alpha-engine/schwab-sp500", "D:/research/alpha-engine/schwab"];
// the Russell 1000 companies outside the S&P 500: their own Schwab archive never overrides a registry ticker's fields
const RUSSELL_ROOT = "D:/research/alpha-engine/schwab-r1000";
const RUSSELL = path.resolve("worker/research-universe-r1000-current.json");
const RUSSELL_PANEL = "D:/research/alpha-engine/engine/r1000-panel/current.json";
const RUSSELL_SECTORS = "D:/research/alpha-engine/sectors/russell-sectors/current.json";
// the Russell 1000 members: the newest quarter of the iShares Russell 1000 fund's N-PORT holdings (scripts/build-russell1000-membership.mts)
const RUSSELL_MEMBERSHIP = "D:/research/alpha-engine/index-membership/russell1000/membership.json";
const LIVE_FILE = "D:/research/alpha-engine/schwab-intraday/live.json";
const LIST_RETURNS = path.resolve("worker/.runs/desk-company/list-returns.json");
const OUT = path.resolve("public/reports/desk-snapshot.json");
const DIST_OUT = path.resolve("dist/public/reports/desk-snapshot.json");
const INTRADAY_MARKET_OUT = path.resolve("public/reports/desk-intraday-market.json");
const DIST_INTRADAY_MARKET_OUT = path.resolve("dist/public/reports/desk-intraday-market.json");
// every company's option features, from its latest evening chain in either archive (job option-features-sp500,
// scripts/build-option-features-sp500.mts)
const FEATURES_EVENING = path.resolve("worker/.runs/desk-company/option-features-sp500.json");
const RESEARCH = path.resolve("worker/research-universe-50.json");
const dryRun = process.argv.includes("--dry-run");

const here = fileURLToPath(import.meta.url);
const codeVersion = createHash("sha256")
  .update([here, path.resolve("worker/lib/desk-snapshot.ts"), path.resolve("worker/lib/yahoo-consensus.ts"), path.resolve("contracts/desk-snapshot.ts")].map((file) => readFileSync(file, "utf8")).join("\n"))
  .digest("hex")
  .slice(0, 12);

function readJson(file: string): any {
  return JSON.parse(readFileSync(file, "utf8"));
}

// --- Schwab archives (D:) -------------------------------------------------------------------------------------
const fundamentals = new Map<string, DeskFundamentals>();
const quoteDates: string[] = [];
let instrumentFiles = 0;
let quoteFiles = 0;
for (const root of [...SCHWAB_ROOTS, RUSSELL_ROOT]) {
  const russellRoot = root === RUSSELL_ROOT;
  const instrumentsDir = path.join(root, "instruments");
  const quotesDir = path.join(root, "quotes");
  if (!existsSync(instrumentsDir) || !existsSync(quotesDir)) {
    throw new Error(`Schwab archive not reachable: ${root} (is the D: drive mounted?) — the previous snapshot is kept`);
  }
  const latest = readdirSync(quotesDir).filter((name) => /^\d{4}-\d{2}-\d{2}$/.test(name) && readdirSync(path.join(quotesDir, name)).some((file) => file.endsWith(".json"))).sort().at(-1);
  if (latest) quoteDates.push(latest);
  const quotes = new Map<string, unknown>();
  if (latest) {
    for (const file of readdirSync(path.join(quotesDir, latest)).filter((name) => name.endsWith(".json"))) {
      const body = readJson(path.join(quotesDir, latest, file));
      const symbol = Object.keys(body)[0];
      if (symbol) quotes.set(normalizeTicker(symbol), body);
    }
  }
  for (const file of readdirSync(instrumentsDir).filter((name) => name.endsWith(".json"))) {
    const instrument = readJson(path.join(instrumentsDir, file));
    const symbol = instrument?.instruments?.[0]?.symbol ?? file.replace(/\.json$/, "");
    const key = normalizeTicker(symbol);
    if (russellRoot && fundamentals.has(key)) continue;
    fundamentals.set(key, schwabFundamentals(instrument, quotes.get(key) ?? null));
    instrumentFiles++;
    if (quotes.has(key)) quoteFiles++;
  }
}

// --- option features: each company's latest evening chain, both archives ------------------------------------------
// One file for every company since 2026-12-07 (scripts/build-option-features-sp500.mts). Until then the research 50
// came from public/reports/schwab-features.json, which reads the newest capture whatever its hour: on a Monday morning
// that is a pre-market fetch, the Friday close's quotes valued again by the vendor (AMD that morning: 114% at the
// money four days out). A capture older than four days is not shown as current.
const options = new Map<string, DeskOptions>();
let optionsGeneratedAt: string | null = null;
if (existsSync(FEATURES_EVENING)) {
  const features = readJson(FEATURES_EVENING);
  optionsGeneratedAt = typeof features.generatedAt === "string" ? features.generatedAt : null;
  for (const feature of features.tickers ?? []) {
    const key = normalizeTicker(String(feature.ticker)), value = deskOptions(feature);
    if (value && Date.now() - Date.parse(value.capturedAt) < 4 * 86_400_000) options.set(key, value);
  }
}

// --- database (read-only) ----------------------------------------------------------------------------------------
const client = getDb().$client.promise();
const select = async <T,>(sql: string, params: unknown[] = []): Promise<T[]> => {
  if (!/^\s*SELECT\b/i.test(sql)) throw new Error("The desk snapshot reads only");
  const [rows] = await client.query(sql, params);
  return rows as T[];
};

const research = new Set<number>((readJson(RESEARCH) as { cik: number }[]).map((row) => Number(row.cik)));
// The cached S&P 500 constituents table: display names ("Bank of America" rather than "BANK OF AMERICA CORP /DE/")
// and the GICS sector of members whose registry row has none.
const constituentRows = await select<{ payload: string; fetchedAt: string | null }>("SELECT payload, DATE_FORMAT(fetchedAt, '%Y-%m-%d') AS fetchedAt FROM external_cache WHERE `key` = 'idx-sp500'");
const constituents = new Map<number, { name: string; sector: string | null; industry: string | null }>();
try {
  for (const row of JSON.parse(constituentRows[0]?.payload ?? "[]") as { cik: number; name: string; sector?: string; industry?: string }[]) {
    if (!row?.cik || !row.name || constituents.has(Number(row.cik))) continue;
    constituents.set(Number(row.cik), { name: row.name.replace(/\s*\(Class [A-Z]\)$/, "").replace(/^(.+) \(The\)$/, "The $1"), sector: row.sector || null, industry: row.industry || null });
  }
} catch {
  // an unreadable cache only costs the nicer names and the fallback sectors
}
const companyRows = await select<{ cik: number; ticker: string; name: string | null; sector: string | null; industry: string | null }>(
  "SELECT cik, ticker, name, sector, industry FROM companies WHERE sector IS NOT NULL OR cik IN (?)",
  [[...research, ...constituents.keys()]],
);
const since = new Date(Date.now() - 430 * 86_400_000).toISOString().slice(0, 10);
const priceRows = await select<{ cik: number; ticker: string; date: string; open: number | null; high: number | null; low: number | null; close: number | null; source: string; volume: number | null }>(
  "SELECT cik, ticker, DATE_FORMAT(date, '%Y-%m-%d') AS date, open, high, low, close, source, volume FROM prices WHERE date >= ? AND source IN ('stooq', 'schwab')",
  [since],
);
// Earnings dates and insider trades come from the desk's company files (scripts/build-desk-company.mts), which cover
// every company and follow the nightly SEC cache and the insider standard. The app's events and insider_trades tables
// are not read: they held about 50 companies and ended on 2026-11-05. A company without a file has neither.
// The Russell companies outside the S&P 500 have their own folder (the same builder, the Russell standards).
const deskCompanyDirs = [path.resolve("worker/.runs/desk-company"), path.resolve("worker/.runs/desk-company-r1000")];
const deskCompanyFile = <T,>(kind: string, cik: number): T | null => {
  for (const dir of deskCompanyDirs) {
    const file = path.join(dir, kind, `${cik}.json`);
    if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8")) as T;
  }
  return null;
};
// --- the Russell 1000 companies outside the S&P 500 -----------------------------------------------------------------
const registryCiks = new Set(companyRows.map((row) => Number(row.cik)));
const panelDir = existsSync(RUSSELL_PANEL) ? String(readJson(RUSSELL_PANEL).panel ?? "") : "";
if (!panelDir || !existsSync(path.join(panelDir, "entities.json"))) throw new Error(`Russell panel not reachable: ${RUSSELL_PANEL} — the previous snapshot is kept`);
const panelSector = new Map<number, string | null>((readJson(path.join(panelDir, "entities.json")) as { cik: number | null; sector?: string | null }[]).filter((entity) => entity.cik).map((entity) => [Number(entity.cik), entity.sector ?? null]));
// the published sector build (null before the first publication); a broken pointer stops the build
const russellSectors = readRussellSectors(RUSSELL_SECTORS);
const russellRows = (readJson(RUSSELL) as { cik: number; ticker: string; name?: string }[])
  .filter((row) => row.cik && row.ticker && !registryCiks.has(Number(row.cik)))
  .map((row) => ({ cik: Number(row.cik), ticker: row.ticker, name: row.name ?? null, ...russellSector(Number(row.cik)) }));
function russellSector(cik: number): { sector: string | null; industry: string | null; sectorSource?: DeskSectorSource } {
  const built = russellSectors?.get(cik);
  if (built) return { sector: built.sector, industry: built.industry, sectorSource: built.source };
  const sic = panelSector.get(cik) ?? null;
  return sic ? { sector: sic, industry: null, sectorSource: "sic" } : { sector: null, industry: null };
}
const eventRows = [...companyRows, ...russellRows].flatMap((company) =>
  (deskCompanyFile<{ filings: { earnings: boolean; period: string | null; filed: string; acceptedEt?: string | null }[] }>("filings", Number(company.cik))?.filings ?? [])
    .filter((filing) => filing.earnings).map((filing) => ({ cik: Number(company.cik), date: filing.period ?? filing.filed, acceptedEt: filing.acceptedEt ?? null })));
// the SEC's acceptance time of each earnings release, the earliest of its day, keyed by the day it was accepted (an 8-K's
// event date can lie days before its release: MSTR's of 2026-10-29 names 10-26): with Yahoo's time it dates the session
const releaseTimes = new Map<number, Map<string, string>>();
for (const row of eventRows) {
  if (!row.acceptedEt) continue;
  const byDate = releaseTimes.get(row.cik) ?? releaseTimes.set(row.cik, new Map()).get(row.cik)!;
  const day = row.acceptedEt.slice(0, 10);
  const held = byDate.get(day);
  if (!held || row.acceptedEt < held) byDate.set(day, row.acceptedEt);
}
// Short interest: FINRA's settlement files for every company (worker/finra-short-interest.mts). The app's
// short_interest table is not read: it held 50 companies and ended on 2026-10-15. A missing file leaves the field empty.
const shortFile = path.resolve("worker/.runs/desk-short-interest.json");
const shortSince = new Date(Date.now() - 150 * 86_400_000).toISOString().slice(0, 10);
const shortRows: Array<ShortInterestRow & { cik: number }> = existsSync(shortFile)
  ? Object.entries((JSON.parse(readFileSync(shortFile, "utf8")) as DeskShortInterestFile).companies).flatMap(([cik, points]) =>
      points.filter((point) => point.date >= shortSince).map((point) => ({ cik: Number(cik), date: point.date, shares: point.shares, pctFloat: null, pctShares: point.shareOfShares ?? null, daysToCover: point.daysToCover })))
  : [];
const insiderSince = new Date(Date.now() - 150 * 86_400_000).toISOString().slice(0, 10);
const russellShortFile = path.resolve("worker/.runs/r1000-short-interest.json");
if (existsSync(russellShortFile)) {
  for (const [cik, points] of Object.entries((JSON.parse(readFileSync(russellShortFile, "utf8")) as DeskShortInterestFile).companies)) {
    if (registryCiks.has(Number(cik))) continue;
    shortRows.push(...points.filter((point) => point.date >= shortSince).map((point) => ({ cik: Number(cik), date: point.date, shares: point.shares, pctFloat: null, pctShares: point.shareOfShares ?? null, daysToCover: point.daysToCover })));
  }
}
const insiderTradeRows = [...companyRows, ...russellRows].flatMap((company) =>
  (deskCompanyFile<{ trades: { date: string | null; filed: string; owner: string | null; code: string; shares: number | null; price: number | null; plan: boolean }[] }>("insiders", Number(company.cik))?.trades ?? [])
    .filter((trade) => trade.filed >= insiderSince).map((trade) => ({ cik: Number(company.cik), date: trade.date ?? trade.filed, code: trade.code, insider: trade.owner, shares: trade.shares, price: trade.price, plan: trade.plan })));
const group = <T extends { cik: number }>(rows: T[]) => {
  const map = new Map<number, T[]>();
  for (const row of rows) map.set(Number(row.cik), [...(map.get(Number(row.cik)) ?? []), row]);
  return map;
};
const shortInterest = new Map([...group(shortRows)].map(([cik, rows]) => [cik, shortInterestSummary(rows.map((row) => ({ date: row.date, shares: row.shares === null ? null : Number(row.shares), pctFloat: row.pctFloat === null ? null : Number(row.pctFloat), pctShares: row.pctShares ?? null, daysToCover: row.daysToCover === null ? null : Number(row.daysToCover) })))!] as const));
const insiderRows = new Map<number, InsiderTradeRow[]>([...group(insiderTradeRows)].map(([cik, rows]) => [cik, rows.map((row) => ({ date: row.date, code: row.code, insider: row.insider, shares: row.shares === null ? null : Number(row.shares), price: row.price === null ? null : Number(row.price), plan: Boolean(row.plan) }))]));
// the registry check that keeps the ticker fix honest: index members whose row disagrees with the GICS snapshot
const registryIssues = registryCorrections(companyRows.map((row) => ({ cik: Number(row.cik), ticker: row.ticker, sector: row.sector, industry: row.industry }))).map((issue) =>
  issue.field === "ticker" ? `${issue.after} stored as ${issue.before}` : `CIK ${issue.cik} has no ${issue.field}`,
);
const registryName = (name: string | null, ticker: string) => (name ?? ticker).replace(/\s*\/[A-Z]{2,3}\/?\s*$/, "").replace(/\s*\/NEW\/?\s*$/i, "").trim() || ticker;

const rowsByCik = new Map<number, StoredCloseRow[]>();
const benchmarkRows: StoredCloseRow[] = [];
// The registry ticker of some companies is a preferred share, warrant or second class (MER-PK for Bank of America);
// the ticker the latest price row was fetched under is the traded common share, so the desk shows that one.
const fetchedTicker = new Map<number, { date: string; ticker: string }>();
for (const row of priceRows) {
  const value = {
    date: row.date,
    open: row.open === null ? null : Number(row.open),
    high: row.high === null ? null : Number(row.high),
    low: row.low === null ? null : Number(row.low),
    close: row.close === null ? null : Number(row.close),
    source: row.source,
    volume: row.volume === null ? null : Number(row.volume),
  };
  if (Number(row.cik) === 0) {
    if (row.ticker === "SPY") benchmarkRows.push(value);
    continue;
  }
  const list = rowsByCik.get(Number(row.cik));
  if (list) list.push(value);
  else rowsByCik.set(Number(row.cik), [value]);
  const seen = fetchedTicker.get(Number(row.cik));
  if (row.source === "stooq" && (!seen || row.date > seen.date)) fetchedTicker.set(Number(row.cik), { date: row.date, ticker: row.ticker });
}
const closes = new Map([...rowsByCik].map(([cik, rows]) => [cik, spliceCloses(rows)] as const));
// the Screener's dollar volume where a company has no standard prices (the Russell companies outside the S&P 500)
const dollarVolumes = new Map([...rowsByCik].map(([cik, rows]) => [cik, meanDollarVolume(rows)] as const));
let benchmarkCloses = benchmarkRows.length ? spliceCloses(benchmarkRows) : null;

// --- live prices of a session newer than the stored closes (schwab-intraday, every five minutes) ----------------------
let live: DeskLive | null = null;
if (existsSync(LIVE_FILE)) {
  const file = readJson(LIVE_FILE) as LivePrices;
  const lastStored = benchmarkCloses?.at(-1)?.date ?? [...closes.values()].reduce((latest, series) => (series.at(-1)!.date > latest ? series.at(-1)!.date : latest), "");
  if (file?.schemaVersion === 1 && typeof file.session === "string" && file.session > lastStored) {
    // a quote counts for the session only when its last trade is of that New York day (worker/lib/desk-snapshot.ts withLiveClose)
    const quotes = new Map(Object.entries(file.quotes ?? {}).map(([symbol, quote]) => [normalizeTicker(symbol), { last: quote.last, tradedOn: typeof quote.tradeTime === "number" ? easternDay(new Date(quote.tradeTime)) : null }] as const));
    let applied = 0;
    // the Russell companies outside the S&P 500 get their live price too (schwab-intraday asks their listed tickers)
    for (const row of [...companyRows, ...russellRows]) {
      const cik = Number(row.cik), series = closes.get(cik);
      if (!series) continue;
      const quote = quotes.get(normalizeTicker(fetchedTicker.get(cik)?.ticker ?? row.ticker)) ?? quotes.get(normalizeTicker(row.ticker));
      const updated = withLiveClose(series, file.session, quote?.last, quote?.tradedOn);
      if (updated !== series) { closes.set(cik, updated); applied++; }
    }
    if (benchmarkCloses) benchmarkCloses = withLiveClose(benchmarkCloses, file.session, quotes.get("SPY")?.last, quotes.get("SPY")?.tradedOn);
    live = { session: file.session, asOf: file.asOf, capturedAt: file.capturedAt, quotes: applied };
  }
}
const events = new Map<number, string[]>();
for (const row of eventRows) events.set(Number(row.cik), [...(events.get(Number(row.cik)) ?? []), row.date]);

// --- the dividend yield: the last twelve months' dividends a share from the desk's company files (the Screener's file) -
const dividends = new Map<number, number>();
let dividendFiles = 0;
for (const dir of deskCompanyDirs) {
  const file = path.join(dir, "screen.json");
  if (!existsSync(file)) continue;
  dividendFiles++;
  for (const row of (JSON.parse(readFileSync(file, "utf8")) as DeskScreen).companies) {
    if (typeof row.dividendsLastYear === "number" && !dividends.has(row.cik)) dividends.set(row.cik, row.dividendsLastYear);
  }
}
if (!dividends.size) console.warn(`[desk-snapshot] no dividends in the desk's screen files (${dividendFiles} read): this snapshot has no dividend yields`);
// a Russell company without desk files (no standard fundamentals: foreign filers, Bank OZK) takes the same twelve months
// from its chart in the newest Yahoo actions archive; the split check needs filed share counts, but the twelve months'
// sum does not (a split and a distribution divide the earlier dividends alike)
const yahooActionsDir = newestYahooActions();
let dividendsFromYahoo = 0;
if (yahooActionsDir) {
  const fetched = new Set((readJson(path.join(yahooActionsDir, "manifest.json")) as { results: Array<{ ticker: string; status: string }> }).results.filter((row) => row.status === "ok" || row.status === "resumed").map((row) => row.ticker));
  for (const row of russellRows) {
    if (dividends.has(row.cik)) continue;
    const ticker = [fetchedTicker.get(row.cik)?.ticker, row.ticker].find((name) => name && fetched.has(name));
    if (!ticker) continue;
    const actions = buildDeskCompanyActionsFromYahoo({ cik: row.cik, ticker, chart: readJson(path.join(yahooActionsDir, `${ticker}.json`)) as YahooChartActions, builtAt: "" });
    if (actions) { dividends.set(row.cik, actions.dividendsLastYear); dividendsFromYahoo++; }
  }
}

// --- analysts' consensus and announced report dates: each company's newest Yahoo look-up of the last four days ----------
const YAHOO_LOOKUPS = path.join(YAHOO_ESTIMATES_ROOT, "lookups");
const yahoo = new Map<string, YahooReading>();
let consensusAsOf: string | null = null;
if (existsSync(YAHOO_LOOKUPS)) {
  const oldest = new Date(Date.now() - 4 * 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
  for (const ticker of readdirSync(YAHOO_LOOKUPS)) {
    if (!/^[A-Z][A-Z0-9.-]{0,9}$/.test(ticker)) continue;
    const newest = readdirSync(path.join(YAHOO_LOOKUPS, ticker)).filter((name) => /^\d{8}T\d{6}Z\.json$/.test(name)).sort().at(-1);
    if (!newest || newest.slice(0, 8) < oldest) continue;
    const asOf = `${newest.slice(0, 4)}-${newest.slice(4, 6)}-${newest.slice(6, 8)}`;
    const reading = readYahooConsensus(readJson(path.join(YAHOO_LOOKUPS, ticker, newest)), asOf);
    if (!reading) continue;
    yahoo.set(normalizeTicker(ticker), reading);
    if (!consensusAsOf || asOf > consensusAsOf) consensusAsOf = asOf;
  }
} else {
  console.warn(`[desk-snapshot] no Yahoo look-ups at ${YAHOO_LOOKUPS}: no consensus and no announced report dates in this snapshot`);
}

// each company's market beta, from the file of daily returns the Portfolio page reads (rebuilt weekly)
let measuredBetas: MarketBetas | null = null;
if (existsSync(LIST_RETURNS)) {
  measuredBetas = marketBetas(unpackListReturns(JSON.parse(readFileSync(LIST_RETURNS, "utf8")) as DeskListReturns));
} else {
  console.warn(`[desk-snapshot] no file of daily returns at ${LIST_RETURNS}: no company has a beta in this snapshot`);
}
const betas = measuredBetas?.betas ?? new Map<number, number>();

const snapshot = buildDeskSnapshot({
  generatedAt: new Date().toISOString(),
  codeVersion,
  companies: companyRows.map((row) => ({
    cik: Number(row.cik),
    ticker: fetchedTicker.get(Number(row.cik))?.ticker ?? row.ticker,
    registryTicker: row.ticker,
    name: constituents.get(Number(row.cik))?.name ?? registryName(row.name, row.ticker),
    sector: row.sector ?? constituents.get(Number(row.cik))?.sector ?? null,
    industry: row.industry ?? constituents.get(Number(row.cik))?.industry ?? null,
    research: research.has(Number(row.cik)),
  })),
  closes,
  benchmark: benchmarkCloses ? { ticker: "SPY", closes: benchmarkCloses } : null,
  live,
  fundamentals,
  options,
  events,
  releaseTimes,
  shortInterest,
  insiderRows,
  yahoo,
  dollarVolumes,
  dividends,
  betas,
  inputs: {
    registryIssues,
    priceRows: priceRows.length,
    schwabQuoteDates: quoteDates,
    fundamentals: instrumentFiles,
    quotes: quoteFiles,
    optionTickers: options.size,
    optionsGeneratedAt,
    earningsEvents: eventRows.length,
    consensusLookups: yahoo.size,
    consensusAsOf,
    betaAsOf: measuredBetas?.to ?? null,
  },
});

// the Russell companies outside the S&P 500: the same per-company build on the same closes and session calendar; only
// their company entries are kept (`others`), so the S&P views' breadth and sectors stay the S&P's
const russellPriced = russellRows.filter((row) => (closes.get(row.cik)?.length ?? 0) > 0);
const russellBuild = russellPriced.length
  ? buildDeskSnapshot({
      generatedAt: snapshot.generatedAt,
      codeVersion,
      companies: russellPriced.map((row) => ({
        cik: row.cik,
        ticker: fetchedTicker.get(row.cik)?.ticker ?? row.ticker,
        registryTicker: row.ticker,
        name: registryName(row.name, row.ticker),
        sector: row.sector,
        industry: row.industry,
        ...(row.sectorSource ? { sectorSource: row.sectorSource } : {}),
        research: false,
      })),
      closes,
      benchmark: benchmarkCloses ? { ticker: "SPY", closes: benchmarkCloses } : null,
      live,
      fundamentals,
      options,
      events,
      releaseTimes,
      shortInterest,
      insiderRows,
      yahoo,
      dollarVolumes,
      dividends,
      betas,
      inputs: snapshot.inputs,
    })
  : null;
if (russellBuild && russellBuild.session !== snapshot.session) console.warn(`[desk-snapshot] the Russell companies reach session ${russellBuild.session}, the S&P ${snapshot.session}`);

// Index lists are filters over every company we hold (owner, 2026-12-05 and 2026-12-08): each company carries its
// memberships, and the breadth and sectors are computed for each filter over both lists.
const russellMembership = readJson(RUSSELL_MEMBERSHIP) as { quarters: Record<string, { source: { reportDate: string; accession: string }; members: { cik: number }[] }> };
const newestQuarter = Object.keys(russellMembership.quarters).sort().at(-1);
if (!newestQuarter) throw new Error(`No quarter in ${RUSSELL_MEMBERSHIP}`);
const russellQuarter = russellMembership.quarters[newestQuarter];
const indexMembers: Record<DeskIndex, Set<number>> = {
  sp500: new Set(constituents.keys()),
  r1000: new Set(russellQuarter.members.map((member) => Number(member.cik))),
};
if (!indexMembers.sp500.size) throw new Error("The cached S&P 500 constituents table (external_cache idx-sp500) holds no member");
const others = russellBuild?.companies ?? [];
snapshot.inputs.betas = [...snapshot.companies, ...others].filter((company) => company.beta !== null).length;
for (const company of [...snapshot.companies, ...others]) company.indexes = indexTags(company.cik, indexMembers);
const fullYear = new Set<string>();
for (const company of [...snapshot.companies, ...others]) {
  const series = closes.get(company.cik);
  if (series?.length && seriesMetrics(series, snapshot.session, snapshot.previousSession)?.fullYear) fullYear.add(company.ticker);
}
const output = {
  ...snapshot,
  others,
  views: deskIndexViews([...snapshot.companies, ...others], fullYear),
  indexSources: {
    sp500: { source: "external_cache idx-sp500 (the cached S&P 500 constituents table)", asOf: constituentRows[0]?.fetchedAt ?? null, members: indexMembers.sp500.size },
    r1000: { source: `iShares Russell 1000 ETF N-PORT holdings ${russellQuarter.source.accession}`, asOf: russellQuarter.source.reportDate, members: indexMembers.r1000.size },
  },
};

let intradayMarket: ReturnType<typeof buildIntradayMarket> | null = null;
const intradayRoot = defaultIntradayRoot(), latestIntradaySession = listIntradaySessions(intradayRoot).at(-1);
if (latestIntradaySession) {
  const stored = readStoredIntradaySession(intradayRoot, latestIntradaySession);
  if (stored) intradayMarket = buildIntradayMarket(stored, snapshot.companies.map(company => ({ ticker: company.ticker, name: company.name })));
}

const covered = snapshot.companies.filter((company) => company.marketCap !== null).length;
const sectorSources = Object.entries(output.others.reduce<Record<string, number>>((counts, company) => ({ ...counts, [company.sectorSource ?? "none"]: (counts[company.sectorSource ?? "none"] ?? 0) + 1 }), {}))
  .map(([source, count]) => `${count} ${source}`).join(", ");
if (registryIssues.length) console.warn(`[desk-snapshot] registry: ${registryIssues.length} rows disagree with the GICS snapshot, e.g. ${registryIssues.slice(0, 3).join("; ")} — run scripts/remediate-registry-tickers.mts`);
const summary = `[desk-snapshot] session ${snapshot.session} (previous ${snapshot.previousSession})${snapshot.live ? ` · live prices as of ${snapshot.live.asOf} for ${snapshot.live.quotes} series` : " · official closes"} · ${snapshot.companies.length} companies, ${covered} with market cap, ${snapshot.companies.filter((company) => company.options).length} with option features, ${snapshot.companies.filter((company) => company.consensus).length} with consensus, ${snapshot.companies.filter((company) => company.nextEarningsBasis === "announced").length} announced report dates · breadth ${snapshot.breadth.advancers} up / ${snapshot.breadth.decliners} down · ${snapshot.inputs.companiesWithoutPrices.length} without prices · ${output.others.length} of ${russellRows.length} Russell companies outside the S&P (sectors: ${sectorSources || "none"}) · dividends for ${dividends.size} (${dividendsFromYahoo} from Yahoo's actions alone) · betas for ${snapshot.inputs.betas ?? 0}${measuredBetas ? ` (returns to ${measuredBetas.to})` : ""} · indexes: S&P 500 ${output.views.sp500.companies} of ${indexMembers.sp500.size} members held, Russell 1000 ${output.views.r1000.companies} of ${indexMembers.r1000.size} (${newestQuarter}), ${output.views.all.companies} companies in all · code ${codeVersion}${intradayMarket ? ` · intraday ${intradayMarket.coverage.measured}/${intradayMarket.coverage.expected}` : ""}`;
if (dryRun) {
  console.log(`${summary} · dry run, nothing written`);
} else {
  writeJsonAtomic(OUT, output);
  if (existsSync(path.dirname(path.dirname(DIST_OUT)))) writeJsonAtomic(DIST_OUT, output);
  if (intradayMarket) {
    writeJsonAtomic(INTRADAY_MARKET_OUT, intradayMarket);
    if (existsSync(path.dirname(path.dirname(DIST_INTRADAY_MARKET_OUT)))) writeJsonAtomic(DIST_INTRADAY_MARKET_OUT, intradayMarket);
  }
  console.log(`${summary} · ${OUT}`);
}
process.exit(0);
