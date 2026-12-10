/**
 * Builds the desk's implied-volatility history: for every company we hold with listed options, the option standard
 * o1's constant-maturity readings since 2019 (alpha_research.std_option_daily, read only; the S&P 500) carried past the
 * standard's last session with the same reading of the nightly Schwab chains (worker/lib/option-reading.ts; a company
 * outside the standard has the chains' readings only, from its archive's first evening), and where today's
 * 30-day implied volatility stands in its year (contracts DeskOptionHistory, DeskOptionMarket). Read-only on every
 * input:
 *   - the option standard (RESEARCH_DATABASE_URL, SELECT only): std_option_builds (the build must be final) and
 *     std_option_daily;
 *   - the Schwab chain archives on D: (schwab-sp500 since 11 November 2026, the research companies' schwab since
 *     31 October, schwab-r1000 for the other Russell 1000 companies since 28 November) through their manifests; a
 *     chain whose file no longer matches its recorded hash (a later capture
 *     of the same day overwrote it) is not read;
 *   - local MySQL (read only): the stored daily closes (identity check and the 21-day realized volatility) and SPY's
 *     sessions;
 *   - the desk snapshot: every company we hold (`companies` and `others`) and their tickers;
 *   - when present, DoltHub's chains for the sessions between a company's last DoltHub row of the standard and its
 *     first Schwab evening, read the same way (D:/research/alpha-engine/option-desk/dolthub-bridge.r4.json,
 *     scripts/build-option-bridge.mts).
 * Each chain's reading is kept in D:/research/alpha-engine/option-desk/readings.r4.jsonl, so a night reads only new
 * captures. A session is read only from its own evening capture (made from 16:00 Eastern on that day): a later fetch
 * holds the same quotes with the vendor's volatilities valued again at another price and fewer days. Writes
 * option-history/<cik>.json and option-market.json beside the desk company files. A missing D: archive stops the
 * build and the previous files stay.
 *
 *   npx tsx scripts/build-option-history.mts [--desk worker/.runs/desk-company] [--dry-run]
 */
import "dotenv/config";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { getDb } from "../api/queries/connection";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskOptionHistory, type DeskOptionLatest, type DeskOptionMarket } from "../contracts/desk-company";
import type { DeskSnapshot } from "../contracts/desk-snapshot";
import { spliceCloses, type Close, type StoredCloseRow } from "../worker/lib/desk-snapshot";
import { eveningCaptureDay } from "../worker/lib/earnings-moves";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { chainReading, ivRank, realized21, samePrice, type ChainReading, type OptionBridge } from "../worker/lib/option-reading";
import { normalizeSchwabChain } from "../worker/lib/schwab-normalize";

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : null; };
const dryRun = process.argv.includes("--dry-run");
const desk = path.resolve(arg("--desk") ?? "worker/.runs/desk-company");
const ROOTS = [{ name: "sp500", root: "D:/research/alpha-engine/schwab-sp500" }, { name: "research", root: "D:/research/alpha-engine/schwab" }, { name: "r1000", root: "D:/research/alpha-engine/schwab-r1000" }];
const CACHE_DIR = "D:/research/alpha-engine/option-desk";
// the reading's version: r2 (2026-12-05) left adjusted contracts (nonStandard, roots like FOXA1) out of the chains;
// r3 (2026-12-05) takes a contract's implied volatility only with a two-sided quote (worker/lib/option-reading.ts);
// r4 (2026-12-06) reads the 25-delta skew only from quotes that pin the volatility within two points
const CACHE = path.join(CACHE_DIR, "readings.r4.jsonl");
const BRIDGE = path.join(CACHE_DIR, "dolthub-bridge.r4.json");
const SNAPSHOT = path.resolve("public/reports/desk-snapshot.json");
/** The year a reading is ranked in, and the fewest readings that make a rank. */
const RANK_DAYS = 365;
const MIN_RANK_READINGS = 100;
const started = Date.now();
const log = (line: string) => console.log(`[option-history] ${line}`);
const round = (value: number | null | undefined, digits = 4) => (value === null || value === undefined || !Number.isFinite(value) ? null : Math.round(value * 10 ** digits) / 10 ** digits);

// --- inputs on D: -----------------------------------------------------------------------------------------------------
for (const { root } of ROOTS) if (!existsSync(path.join(root, "manifest.json"))) throw new Error(`Schwab archive not reachable: ${root} (is the D: drive mounted?) — the previous files are kept`);
if (!existsSync("D:/research/alpha-engine")) throw new Error("D:/research/alpha-engine is not reachable — the previous files are kept");
if (!existsSync(SNAPSHOT)) throw new Error(`${SNAPSHOT} is missing: build the desk snapshot first; nothing was changed`);
const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as DeskSnapshot;
const companies = [...snapshot.companies, ...(snapshot.others ?? [])].map((company) => ({ cik: company.cik, ticker: company.ticker }));
const cikOfTicker = new Map(companies.map((company) => [company.ticker, company.cik]));

// --- the option standard (read only) ----------------------------------------------------------------------------------
const research = await mysql.createConnection(process.env.RESEARCH_DATABASE_URL!);
const selectResearch = async <T,>(sql: string, params: unknown[] = []): Promise<T[]> => {
  if (!/^\s*SELECT\b/i.test(sql)) throw new Error("The option history build reads the research database only");
  const [rows] = await research.query(sql, params);
  return rows as T[];
};
const builds = await selectResearch<{ buildVersion: string; status: string }>("SELECT buildVersion, status FROM std_option_builds WHERE status = 'final' ORDER BY createdAt DESC LIMIT 1");
if (!builds.length) throw new Error("No final build of the option standard: nothing was changed");
const build = builds[0].buildVersion;
interface StandardRow { cik: number; session: string; source: string; iv30: number | null; iv60: number | null; iv91: number | null; skew30: number | null; termSlope: number | null; rv21: number | null; putCallOiRatio: number | null }
const standardRows = new Map<number, StandardRow[]>();
for (let index = 0; index < companies.length; index += 100) {
  const ciks = companies.slice(index, index + 100).map((company) => company.cik);
  const rows = await selectResearch<StandardRow>(
    "SELECT cik, DATE_FORMAT(quoteSession, '%Y-%m-%d') AS session, source, iv30, iv60, iv91, skew30, termSlope, rv21, putCallOiRatio FROM std_option_daily WHERE buildVersion = ? AND cik IN (?) ORDER BY cik, quoteSession",
    [build, ciks],
  );
  for (const row of rows) standardRows.set(Number(row.cik), [...(standardRows.get(Number(row.cik)) ?? []), row]);
}
await research.end();
const through = [...standardRows.values()].flat().map((row) => row.session).sort().at(-1);
if (!through) throw new Error("The option standard holds no rows for the desk's companies: nothing was changed");
log(`standard ${build}: ${[...standardRows.values()].reduce((sum, rows) => sum + rows.length, 0)} readings of ${standardRows.size} companies through ${through}`);

// --- sessions and closes (read only) ----------------------------------------------------------------------------------
const client = getDb().$client.promise();
const select = async <T,>(sql: string, params: unknown[] = []): Promise<T[]> => {
  if (!/^\s*SELECT\b/i.test(sql)) throw new Error("The option history build reads only");
  const [rows] = await client.query(sql, params);
  return rows as T[];
};
const CLOSES_FROM = "2026-09-01";
const sessions = spliceCloses(await select<StoredCloseRow>("SELECT DATE_FORMAT(date, '%Y-%m-%d') AS date, close, source FROM prices WHERE cik = 0 AND ticker = 'SPY' AND date >= ? AND source IN ('stooq', 'schwab')", [CLOSES_FROM])).map((row) => row.date);
const sessionDays = new Set(sessions);
const closes = new Map<number, Close[]>();
{
  const rows = await select<StoredCloseRow & { cik: number }>("SELECT cik, DATE_FORMAT(date, '%Y-%m-%d') AS date, close, source FROM prices FORCE INDEX (uq_prices_bar) WHERE date >= ? AND source IN ('stooq', 'schwab') AND cik IN (?)", [CLOSES_FROM, companies.map((company) => company.cik)]);
  // the planner otherwise scans by date (65 s against 22 s on 2026-12-05)
  const byCik = new Map<number, StoredCloseRow[]>();
  for (const row of rows) byCik.set(Number(row.cik), [...(byCik.get(Number(row.cik)) ?? []), row]);
  for (const [cik, list] of byCik) closes.set(cik, spliceCloses(list));
}
await client.end();
const closeOn = (cik: number, session: string) => closes.get(cik)?.find((point) => point.date === session)?.close ?? null;

// --- the chains after the standard ------------------------------------------------------------------------------------
interface Cached { key: string; ticker: string; session: string; capturedAt: string; status: "read" | "no-parity" | "hash" | "missing"; reading?: ChainReading }
const cache = new Map<string, Cached>();
if (existsSync(CACHE)) for (const line of readFileSync(CACHE, "utf8").split(/\r?\n/)) if (line.trim()) { const row = JSON.parse(line) as Cached; cache.set(row.key, row); }
if (!dryRun) mkdirSync(CACHE_DIR, { recursive: true });
const counts = { captures: 0, cached: 0, read: 0, noParity: 0, overwritten: 0, missing: 0, refused: 0, bridged: 0 };
const captures = new Map<string, Array<{ key: string; root: string; file: string; capturedAt: string; sourceHash: string }>>();
for (const { name, root } of ROOTS) {
  const manifest = JSON.parse(readFileSync(path.join(root, "manifest.json"), "utf8")) as { tickers: Array<{ ticker: string; status: string; capturedAt: string; file: string; sourceHash: string }> };
  for (const entry of manifest.tickers) {
    if (entry.status !== "complete" || !cikOfTicker.has(entry.ticker)) continue;
    // only a session's own evening capture carries volatilities valued at its close; a later fetch of the same quotes
    // (a morning's, a weekend's) is valued again by the vendor (worker/lib/earnings-moves.ts eveningCaptureDay)
    const session = eveningCaptureDay(entry.capturedAt);
    if (!session || !sessionDays.has(session) || session <= through) continue;
    const id = `${entry.ticker}|${session}`;
    captures.set(id, [...(captures.get(id) ?? []), { key: `${name}|${entry.file}|${entry.sourceHash}`, root, file: entry.file, capturedAt: entry.capturedAt, sourceHash: entry.sourceHash }]);
  }
}
const tail = new Map<number, Map<string, ChainReading>>();
for (const [id, list] of [...captures].sort(([a], [b]) => a.localeCompare(b))) {
  const [ticker, session] = id.split("|");
  const cik = cikOfTicker.get(ticker)!;
  // the session's earliest evening capture whose file is still the one recorded
  for (const capture of list.sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))) {
    counts.captures++;
    let cached = cache.get(capture.key);
    if (cached) counts.cached++;
    else {
      const file = path.resolve(capture.root, capture.file);
      if (!file.startsWith(path.resolve(capture.root) + path.sep)) throw new Error(`The manifest names a file outside the archive: ${capture.file}`);
      if (!existsSync(file)) cached = { key: capture.key, ticker, session, capturedAt: capture.capturedAt, status: "missing" };
      else {
        const normalized = normalizeSchwabChain(readFileSync(file, "utf8"), capture.capturedAt);
        if (normalized.sourceHash !== capture.sourceHash) cached = { key: capture.key, ticker, session, capturedAt: capture.capturedAt, status: "hash" };
        else {
          const reading = chainReading(normalized.rows, capture.capturedAt, session);
          cached = reading ? { key: capture.key, ticker, session, capturedAt: capture.capturedAt, status: "read", reading } : { key: capture.key, ticker, session, capturedAt: capture.capturedAt, status: "no-parity" };
        }
      }
      cache.set(capture.key, cached);
      // a missing file may come back with the drive: it is not remembered
      if (!dryRun && cached.status !== "missing") appendFileSync(CACHE, `${JSON.stringify(cached)}\n`);
    }
    if (cached.status === "missing") { counts.missing++; continue; }
    if (cached.status === "hash") { counts.overwritten++; continue; }
    if (cached.status === "no-parity" || !cached.reading) { counts.noParity++; continue; }
    if (!samePrice(cached.reading.spot, closeOn(cik, session))) { counts.refused++; continue; }
    counts.read++;
    const bySession = tail.get(cik) ?? tail.set(cik, new Map()).get(cik)!;
    bySession.set(session, cached.reading);
    break;
  }
}
log(`chains after ${through}: ${counts.captures} captures looked at (${counts.cached} from the cache), ${tail.size} companies, ${[...tail.values()].reduce((sum, map) => sum + map.size, 0)} sessions read · ${counts.overwritten} overwritten by a later capture · ${counts.noParity} without a parity price · ${counts.refused} refused (price more than 20% from the close) · ${counts.missing} files missing`);

// --- DoltHub's chains between the standard and the Schwab chains (scripts/build-option-bridge.mts) -----------------------
// absent: the series keep the gap between the sources (29 October to 10 November 2026 for the S&P 500)
const bridge: OptionBridge | null = existsSync(BRIDGE) ? (JSON.parse(readFileSync(BRIDGE, "utf8")) as OptionBridge) : null;
if (bridge && bridge.rule !== "r4") throw new Error(`The DoltHub bridge was read by rule ${bridge.rule}, not r4: rebuild it; nothing was changed`);
log(bridge ? `DoltHub bridge ${bridge.from}..${bridge.through}: ${Object.keys(bridge.companies).length} companies` : "no DoltHub bridge file: the gap between the sources stays");

// --- each company's series ----------------------------------------------------------------------------------------------
const builtAt = new Date().toISOString();
const histories: DeskOptionHistory[] = [];
for (const company of companies) {
  const rows = new Map<string, { source: "dolthub" | "schwab"; iv30: number | null; iv60: number | null; iv91: number | null; skew30: number | null; termSlope: number | null; rv21: number | null; putCallOiRatio: number | null }>();
  for (const row of standardRows.get(company.cik) ?? []) {
    const dolthub = row.source === "dolthub";
    // DoltHub's chains reach about six weeks out: its 60- and 91-day values are carried flat from them, not read
    const held = rows.get(row.session);
    if (held && held.source === "schwab") continue;
    rows.set(row.session, { source: dolthub ? "dolthub" : "schwab", iv30: row.iv30, iv60: dolthub ? null : row.iv60, iv91: dolthub ? null : row.iv91, skew30: row.skew30, termSlope: dolthub ? null : row.termSlope, rv21: row.rv21, putCallOiRatio: row.putCallOiRatio });
  }
  for (const [session, reading] of tail.get(company.cik) ?? []) {
    rows.set(session, { source: "schwab", iv30: reading.iv30, iv60: reading.iv60, iv91: reading.iv91, skew30: reading.skew30, termSlope: reading.termSlope, rv21: realized21(closes.get(company.cik) ?? [], session), putCallOiRatio: reading.putCallOiRatio });
  }
  // DoltHub's chains between the standard's last DoltHub row and the first Schwab evening, read the same way
  const lastDolt = (standardRows.get(company.cik) ?? []).filter((row) => row.source === "dolthub").map((row) => row.session).sort().at(-1) ?? null;
  const firstSchwab = [...rows].filter(([, row]) => row.source === "schwab").map(([session]) => session).sort()[0] ?? null;
  const bridged: string[] = [];
  if (lastDolt) {
    for (const item of bridge?.companies[String(company.cik)] ?? []) {
      if (item.session <= lastDolt || (firstSchwab && item.session >= firstSchwab) || rows.has(item.session) || item.reading.iv30 === null) continue;
      rows.set(item.session, { source: "dolthub", iv30: item.reading.iv30, iv60: null, iv91: null, skew30: item.reading.skew30, termSlope: null, rv21: realized21(closes.get(company.cik) ?? [], item.session), putCallOiRatio: null });
      bridged.push(item.session);
    }
  }
  counts.bridged += bridged.length;
  const ordered = [...rows].filter(([, row]) => row.iv30 !== null).sort(([a], [b]) => a.localeCompare(b));
  if (!ordered.length) continue;
  const [lastSession, last] = ordered.at(-1)!;
  const yearFrom = new Date(Date.parse(`${lastSession}T00:00:00Z`) - RANK_DAYS * 86_400_000).toISOString().slice(0, 10);
  const year = ordered.filter(([session]) => session > yearFrom).map(([, row]) => row.iv30!);
  const standing = year.length >= MIN_RANK_READINGS ? ivRank(year, last.iv30!) : null;
  const latest: DeskOptionLatest = {
    session: lastSession, iv30: round(last.iv30)!, iv60: round(last.iv60), iv91: round(last.iv91), skew30: round(last.skew30), termSlope: round(last.termSlope),
    rv21: round(last.rv21), putCallOiRatio: round(last.putCallOiRatio, 3),
    rank: round(standing?.rank ?? null, 3), percentile: round(standing?.percentile ?? null, 3), low: round(standing?.low ?? null), high: round(standing?.high ?? null),
    window: year.length, iv30Before: ordered.length > 5 ? round(ordered.at(-6)![1].iv30) : null,
  };
  histories.push({
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: company.cik, ticker: company.ticker, builtAt,
    standard: { build, through },
    schwabFrom: ordered.find(([, row]) => row.source === "schwab")?.[0] ?? null,
    bridge: bridged.length ? { from: bridged.sort()[0], through: bridged.at(-1)!, sessions: bridged.length } : null,
    sessions: ordered.map(([session]) => session),
    iv30: ordered.map(([, row]) => round(row.iv30)),
    iv91: ordered.map(([, row]) => round(row.iv91)),
    skew30: ordered.map(([, row]) => round(row.skew30)),
    rv21: ordered.map(([, row]) => round(row.rv21)),
    latest,
  });
}
const session = histories.map((history) => history.latest!.session).sort().at(-1)!;
const current = histories.filter((history) => history.latest!.session === session);
const market: DeskOptionMarket = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION, builtAt, session, standard: { build, through },
  companies: current.map((history) => ({ cik: history.cik, ticker: history.ticker, latest: history.latest! })),
};
const ranked = current.filter((history) => history.latest!.rank !== null);
log(`${histories.length} companies, ${current.length} read on ${session} (${ranked.length} ranked in their year) · ${companies.length - histories.length} without options · ${counts.bridged} sessions from the DoltHub bridge`);
if (current.length < companies.length * 0.5) throw new Error(`Only ${current.length} companies have a reading on ${session}: the chains look incomplete; nothing was written`);
if (dryRun) {
  log(`dry run, nothing written (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  process.exit(0);
}
for (const history of histories) writeJsonAtomic(path.join(desk, "option-history", `${history.cik}.json`), history);
writeJsonAtomic(path.join(desk, "option-market.json"), market);
log(`written ${histories.length} company files and option-market.json in ${((Date.now() - started) / 1000).toFixed(0)} s → ${desk}`);
process.exit(0);
