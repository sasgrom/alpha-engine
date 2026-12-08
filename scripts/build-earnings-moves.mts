/**
 * Builds the desk's earnings moves: for each earnings release of a company we hold since its option chains began, the stock's first
 * reaction against the move its options priced on the eve (contracts DeskEarningsMove; worker/lib/earnings-moves.ts).
 * Read-only on every input:
 *   - the desk company files (worker/.runs/desk-company/filings/<cik>.json, and desk-company-r1000 for the Russell
 *     companies outside the S&P 500): the earnings releases and their SEC acceptance times;
 *   - the Schwab chain archives on D: (schwab-sp500 since 11 November 2026, the research companies' schwab since
 *     31 October, schwab-r1000 since 28 November), through each archive's manifest; a chain whose content no longer
 *     matches its recorded hash is skipped and counted;
 *   - local MySQL (read only): the stored daily closes (Stooq history, Schwab bars after the last Stooq date);
 *   - the desk snapshot (public/reports/desk-snapshot.json): every company's next report date and session, for the
 *     reports of the next 30 days, priced from the latest evening chain.
 * Writes earnings-moves/<cik>.json and earnings-moves.json beside the desk company files. A missing D: archive stops
 * the build and the previous files stay.
 *
 *   npx tsx scripts/build-earnings-moves.mts [--desk worker/.runs/desk-company] [--dry-run]
 */
import "dotenv/config";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { getDb } from "../api/queries/connection";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskCompanyEarningsMoves, type DeskCompanyFilings, type DeskEarningsMove, type DeskEarningsMovesMarket, type DeskEarningsPriced } from "../contracts/desk-company";
import type { DeskSnapshot } from "../contracts/desk-snapshot";
import { addDays, daysBetween, earningsReaction, spliceCloses, type StoredCloseRow } from "../worker/lib/desk-snapshot";
import { captureSession, easternStamp, eventStraddle, releaseSession, summarizeMoves } from "../worker/lib/earnings-moves";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { normalizeSchwabChain } from "../worker/lib/schwab-normalize";

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : null; };
const dryRun = process.argv.includes("--dry-run");
const desk = path.resolve(arg("--desk") ?? "worker/.runs/desk-company");
const ROOTS = ["D:/research/alpha-engine/schwab-sp500", "D:/research/alpha-engine/schwab", "D:/research/alpha-engine/schwab-r1000"];
/** The company files of the S&P 500 and research companies, then those of the Russell companies outside the S&P 500. */
const RUSSELL_DESK = path.resolve(arg("--russell-desk") ?? "worker/.runs/desk-company-r1000");
const started = Date.now();

// --- chain archives ----------------------------------------------------------------------------------------------
interface Capture { root: string; capturedAt: string; file: string; sourceHash: string }
const captures = new Map<string, Capture[]>();
for (const root of ROOTS) {
  const manifest = path.join(root, "manifest.json");
  if (!existsSync(manifest)) throw new Error(`Schwab archive not reachable: ${root} (is the D: drive mounted?) — the previous files are kept`);
  const doc = JSON.parse(readFileSync(manifest, "utf8")) as { tickers: Array<{ ticker: string; status: string; capturedAt: string; file: string; sourceHash: string }> };
  for (const entry of doc.tickers) {
    if (entry.status !== "complete" || !entry.file.startsWith("chains/")) continue;
    captures.set(entry.ticker, [...(captures.get(entry.ticker) ?? []), { root, capturedAt: entry.capturedAt, file: entry.file, sourceHash: entry.sourceHash }]);
  }
}
const firstCapture = [...captures.values()].flat().map((capture) => capture.capturedAt).sort()[0];
if (!firstCapture) throw new Error("No complete chain in the archives");

// --- releases ------------------------------------------------------------------------------------------------------
const filingsDirs = [path.join(desk, "filings"), path.join(RUSSELL_DESK, "filings")];
for (const dir of filingsDirs) if (!existsSync(dir)) throw new Error(`No desk company filings at ${dir}: build the desk company files first`);
const since = addDays(firstCapture.slice(0, 10), -5);
const companies: Array<{ cik: number; ticker: string; releases: Array<{ accession: string; acceptedEt: string }> }> = [];
const seen = new Set<number>();
for (const file of filingsDirs.flatMap((dir) => readdirSync(dir).filter((name) => /^\d+\.json$/.test(name)).map((name) => path.join(dir, name)))) {
  const doc = JSON.parse(readFileSync(file, "utf8")) as DeskCompanyFilings;
  // a company with files in both folders is read from the first (the S&P build), as the server reads it
  if (seen.has(doc.cik)) continue;
  seen.add(doc.cik);
  if (!captures.has(doc.ticker)) continue;
  const releases = doc.filings.filter((filing) => filing.earnings && filing.acceptedEt && filing.acceptedEt.slice(0, 10) >= since).map((filing) => ({ accession: filing.accession, acceptedEt: filing.acceptedEt! }));
  if (releases.length) companies.push({ cik: doc.cik, ticker: doc.ticker, releases });
}

// --- closes (read only) -----------------------------------------------------------------------------------------------
const client = getDb().$client.promise();
const select = async <T,>(sql: string, params: unknown[] = []): Promise<T[]> => {
  if (!/^\s*SELECT\b/i.test(sql)) throw new Error("The earnings moves build reads only");
  const [rows] = await client.query(sql, params);
  return rows as T[];
};
const from = addDays(since, -20);
const sessions = (await select<{ date: string }>(
  "SELECT DATE_FORMAT(date, '%Y-%m-%d') AS date FROM prices WHERE date >= ? AND source = 'schwab' GROUP BY date HAVING COUNT(*) > 100",
  [from],
)).map((row) => row.date).sort();
// the evening chains can be a session ahead of the stored closes: weekdays after the last stored session, to the day of
// the newest capture, count as sessions (a holiday among them only names a close no reaction starts from)
const newestCapture = [...captures.values()].flat().map((capture) => capture.capturedAt).sort().at(-1)!;
for (let day = addDays(sessions.at(-1) ?? since, 1); day <= easternStamp(newestCapture).slice(0, 10); day = addDays(day, 1)) {
  if (![0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay())) sessions.push(day);
}
const rows = companies.length ? await select<StoredCloseRow & { cik: number }>(
  "SELECT cik, DATE_FORMAT(date, '%Y-%m-%d') AS date, close, source FROM prices WHERE date >= ? AND source IN ('stooq', 'schwab') AND cik IN (?)",
  [from, companies.map((company) => company.cik)],
) : [];
await client.end();
const byCik = new Map<number, StoredCloseRow[]>();
for (const row of rows) byCik.set(Number(row.cik), [...(byCik.get(Number(row.cik)) ?? []), row]);

// --- moves -------------------------------------------------------------------------------------------------------------
const counts = { releases: 0, measured: 0, noReaction: 0, beforeChains: 0, noCapture: 0, hashMismatch: 0, noStraddle: 0 };
const missing: string[] = [];
const builtAt = new Date().toISOString();
const written: DeskCompanyEarningsMoves[] = [];
for (const company of companies) {
  const series = spliceCloses(byCik.get(company.cik) ?? []);
  const moves: DeskEarningsMove[] = [];
  for (const release of company.releases) {
    counts.releases++;
    const date = release.acceptedEt.slice(0, 10);
    const session = releaseSession(release.acceptedEt);
    const reaction = earningsReaction(series, date, session);
    // the release's session timed, else the two sessions around it: a window still waiting for its close is left out
    if (!reaction || (!reaction.timed && reaction.sessions !== 2)) { counts.noReaction++; continue; }
    const held = (captures.get(company.ticker) ?? []).map((item) => ({ ...item, session: captureSession(item.capturedAt, sessions) }));
    const capture = held.filter((item) => item.session === reaction.start).sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))[0];
    if (!capture) {
      // an eve before the ticker's first evening capture is outside the archive, not missing from it
      if (!held.some((item) => item.session !== null && item.session <= reaction.start)) counts.beforeChains++;
      else { counts.noCapture++; missing.push(`${company.ticker} ${reaction.start}`); }
      continue;
    }
    const raw = readFileSync(path.join(capture.root, capture.file), "utf8");
    const chain = normalizeSchwabChain(raw, capture.capturedAt);
    if (chain.sourceHash !== capture.sourceHash) { counts.hashMismatch++; continue; }
    const straddle = chain.sourceStatus !== "SUCCESS" ? null : eventStraddle(chain.rows, reaction.end);
    if (!straddle) { counts.noStraddle++; continue; }
    counts.measured++;
    moves.push({
      accession: release.accession, date, session, eve: reaction.start, end: reaction.end, move: Math.round(reaction.reaction * 1e5) / 1e5,
      priced: Math.round(straddle.priced * 1e5) / 1e5, expiry: straddle.expiry,
      days: Math.round((Date.parse(`${straddle.expiry}T00:00:00Z`) - Date.parse(`${reaction.start}T00:00:00Z`)) / 86_400_000),
      strike: straddle.strike, spot: straddle.spot,
    });
  }
  if (!moves.length) continue;
  moves.sort((a, b) => b.date.localeCompare(a.date));
  written.push({ schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: company.cik, ticker: company.ticker, builtAt, summary: summarizeMoves(moves), moves, upcoming: null });
}
// --- the reports of the next 30 days, priced by the latest evening chain ----------------------------------------------
const SNAPSHOT = path.resolve("public/reports/desk-snapshot.json");
const upcoming: DeskEarningsPriced[] = [];
const lastSession = sessions.at(-1) ?? null;
if (existsSync(SNAPSHOT) && lastSession) {
  const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as DeskSnapshot;
  for (const company of [...snapshot.companies, ...(snapshot.others ?? [])]) {
    const report = company.nextEarnings;
    if (!report || report <= lastSession || daysBetween(lastSession, report) > 30) continue;
    const session = company.nextEarningsSession?.session ?? null;
    // the close the reaction would end on: the report day for a release before the open, else the next weekday
    let end = session === "before" ? report : addDays(report, 1);
    while ([0, 6].includes(new Date(`${end}T00:00:00Z`).getUTCDay())) end = addDays(end, 1);
    const capture = (captures.get(company.ticker) ?? []).filter((item) => captureSession(item.capturedAt, sessions) === lastSession).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt))[0];
    if (!capture) continue;
    const raw = readFileSync(path.join(capture.root, capture.file), "utf8");
    const chain = normalizeSchwabChain(raw, capture.capturedAt);
    if (chain.sourceHash !== capture.sourceHash || chain.sourceStatus !== "SUCCESS") continue;
    const straddle = eventStraddle(chain.rows, end);
    if (!straddle) continue;
    upcoming.push({
      cik: company.cik, ticker: company.ticker, report, session, asOf: lastSession, expiry: straddle.expiry, days: daysBetween(lastSession, straddle.expiry),
      priced: Math.round(straddle.priced * 1e5) / 1e5, spot: straddle.spot,
    });
  }
  upcoming.sort((a, b) => a.report.localeCompare(b.report) || a.ticker.localeCompare(b.ticker));
}

const market: DeskEarningsMovesMarket = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION, builtAt, chainsFrom: captureSession(firstCapture, sessions) ?? firstCapture.slice(0, 10),
  companies: written.map((company) => ({ cik: company.cik, ticker: company.ticker, summary: company.summary, latest: company.moves[0] })).sort((a, b) => a.ticker.localeCompare(b.ticker)),
  all: summarizeMoves(written.flatMap((company) => company.moves)),
  upcoming,
};
if (!dryRun) {
  // a company file for every company with a measured report or a priced coming one
  const files = new Map(written.map((company) => [company.cik, company]));
  for (const item of upcoming) {
    const held = files.get(item.cik) ?? { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: item.cik, ticker: item.ticker, builtAt, summary: summarizeMoves([]), moves: [], upcoming: null };
    files.set(item.cik, { ...held, upcoming: item });
  }
  for (const company of files.values()) writeJsonAtomic(path.join(desk, "earnings-moves", `${company.cik}.json`), company);
  writeJsonAtomic(path.join(desk, "earnings-moves.json"), market);
}
console.log(`[earnings-moves] ${dryRun ? "dry run · " : ""}${companies.length} companies with releases since ${since} · ${counts.releases} releases · ${counts.measured} measured · no reaction yet ${counts.noReaction} · eve before the chains ${counts.beforeChains} · eve chain missing ${counts.noCapture}${missing.length ? ` (${missing.slice(0, 12).join(", ")})` : ""} · hash mismatch ${counts.hashMismatch} · no straddle ${counts.noStraddle} · all: ${market.all.above} of ${market.all.reports} moved more than priced, median ${market.all.medianRatio}× · ${upcoming.length} reports of the next 30 days priced from the ${lastSession} chains · ${((Date.now() - started) / 1000).toFixed(0)} s · ${desk}`);
