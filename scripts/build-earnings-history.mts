/**
 * Builds the desk's earnings history: every earnings release of every company in the desk company files (the S&P 500
 * and the other Russell 1000 members), with its first reaction, the market over the same closes, and the drift to the next report's eve
 * (contracts DeskCompanyEarningsHistory, DeskEarningsSeasons; worker/lib/earnings-history.ts). Read-only on every input:
 *   - the desk company files' filings (worker/.runs/desk-company/filings and worker/.runs/desk-company-r1000/filings):
 *     the earnings releases and their SEC acceptance times;
 *   - local MySQL (read only): the stored daily closes (Stooq history, Schwab bars after the last Stooq date), SPY for
 *     the market;
 *   - the desk snapshot (public/reports/desk-snapshot.json): each company's sector, its index memberships (the seasons
 *     are read over every company, the S&P 500's members and the Russell 1000's), and its latest reaction as a check;
 *   - the analysts' consensus of each report, on D:: the EPS each release printed (the figures standard f1, by the
 *     release's accession), Yahoo's saved look-ups (job yahoo-estimates-daily; each holds the last four quarters) and
 *     Alpha Vantage's stored histories (job alpha-vantage-earnings; S&P 500, back to 1996), paired by the rule
 *     consensus_pair (worker/lib/earnings-history.ts consensusPair). A missing archive stops the build: a drive that
 *     is not there is not an empty archive.
 * Writes earnings-history/<cik>.json and earnings-seasons.json beside the desk company files.
 *
 *   npx tsx scripts/build-earnings-history.mts [--desk worker/.runs/desk-company] [--out <folder>] [--figures-pointer <current.json>]
 *     [--yahoo-lookups <folder>] [--alpha-vantage <folder>] [--dry-run]
 */
import "dotenv/config";
import { createReadStream, existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { getDb } from "../api/queries/connection";
import {
  DESK_COMPANY_SCHEMA_VERSION,
  type DeskCompanyEarningsHistory,
  type DeskCompanyFilings,
  type DeskEarningsReaction,
  type DeskEarningsSeason,
  type DeskEarningsSeasons,
} from "../contracts/desk-company";
import type { DeskIndex, DeskSnapshot } from "../contracts/desk-snapshot";
import { ALPHA_VANTAGE_EARNINGS_ROOT, classifyAnswer, type Manifest as AlphaVantageManifest } from "../worker/lib/alpha-vantage-earnings";
import { addDays, normalizeTicker, spliceCloses, type StoredCloseRow } from "../worker/lib/desk-snapshot";
import { joinConsensus, releaseReactions, seasonRows, summarizeHistory, type ConsensusQuarter, type ReleaseEps, type ReleaseInput } from "../worker/lib/earnings-history";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { yahooReportedQuarters } from "../worker/lib/yahoo-consensus";
import { YAHOO_ESTIMATES_ROOT } from "../worker/lib/yahoo-estimates";

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : null; };
const dryRun = process.argv.includes("--dry-run");
const desk = path.resolve(arg("--desk") ?? "worker/.runs/desk-company");
/** Where the files are written: beside the desk company files unless another folder is named (a trial build). */
const out = path.resolve(arg("--out") ?? desk);
const russellDesk = path.resolve("worker/.runs/desk-company-r1000");
const SNAPSHOT = path.resolve("public/reports/desk-snapshot.json");
const figuresPointer = path.resolve(arg("--figures-pointer") ?? "D:/research/alpha-engine/engine/release-read/figures-merged/current.json");
const yahooLookups = path.resolve(arg("--yahoo-lookups") ?? path.join(YAHOO_ESTIMATES_ROOT, "lookups"));
const alphaVantageRoot = path.resolve(arg("--alpha-vantage") ?? ALPHA_VANTAGE_EARNINGS_ROOT);
/** A season with fewer reports is the edge of the filings window, not a season. */
const MIN_SEASON_REPORTS = 100;
const started = Date.now();
const log = (line: string) => console.log(`[earnings-history] ${line}`);

// --- releases ----------------------------------------------------------------------------------------------------------
// a company's lists are its index memberships in the desk snapshot (read below): an index is a filter over every company
interface Company { cik: number; ticker: string; indexes: DeskIndex[]; releases: ReleaseInput[] }
const companies: Company[] = [];
for (const folder of [desk, russellDesk]) {
  const dir = path.join(folder, "filings");
  if (!existsSync(dir)) throw new Error(`No desk company filings at ${dir}: build the desk company files first; nothing was changed`);
  for (const name of readdirSync(dir).filter((file) => /^\d+\.json$/.test(file))) {
    const doc = JSON.parse(readFileSync(path.join(dir, name), "utf8")) as DeskCompanyFilings;
    if (companies.some((company) => company.cik === doc.cik)) continue;
    const releases = doc.filings.filter((filing) => filing.earnings && filing.acceptedEt).map((filing) => ({ accession: filing.accession, acceptedEt: filing.acceptedEt! }));
    if (releases.length) companies.push({ cik: doc.cik, ticker: doc.ticker, indexes: [], releases });
  }
}
if (!companies.length) throw new Error("No earnings releases in the desk company files; nothing was changed");
const firstRelease = companies.flatMap((company) => company.releases.map((release) => release.acceptedEt.slice(0, 10))).sort()[0];
log(`${companies.length} companies, ${companies.reduce((sum, company) => sum + company.releases.length, 0)} releases from ${firstRelease}`);

// --- sectors, tickers and the snapshot's latest reactions -----------------------------------------------------------
if (!existsSync(SNAPSHOT)) throw new Error(`${SNAPSHOT} is missing: build the desk snapshot first; nothing was changed`);
const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as DeskSnapshot;
const sectorOf = new Map<number, string>();
for (const company of [...snapshot.companies, ...(snapshot.others ?? [])]) sectorOf.set(company.cik, company.sector ?? "Other");
// the Russell filings files carry "CIK<number>" in place of a ticker: the snapshot's traded ticker names the company
const tickerOf = new Map([...snapshot.companies, ...(snapshot.others ?? [])].map((company) => [company.cik, company.ticker]));
for (const company of companies) company.ticker = tickerOf.get(company.cik) ?? company.ticker;
const snapshotCompanies = [...snapshot.companies, ...(snapshot.others ?? [])];
if (!snapshotCompanies.some((company) => company.indexes)) throw new Error("The desk snapshot carries no index memberships: rebuild it first (scripts/build-desk-snapshot.mts); nothing was changed");
const indexesOf = new Map(snapshotCompanies.map((company) => [company.cik, company.indexes ?? []]));
for (const company of companies) company.indexes = indexesOf.get(company.cik) ?? [];
// the latest report's session is the snapshot's (the filing's time with Yahoo's); its reaction must then be the snapshot's
const latestReport = new Map([...snapshot.companies, ...(snapshot.others ?? [])].filter((company) => company.lastEarnings).map((company) => [company.cik, { date: company.lastEarnings!, session: company.lastEarningsSession ?? null, reaction: company.lastEarningsReaction }]));
for (const company of companies) {
  const latest = latestReport.get(company.cik);
  if (!latest) continue;
  const release = company.releases.filter((item) => item.acceptedEt.slice(0, 10) === latest.date).sort((a, b) => a.acceptedEt.localeCompare(b.acceptedEt))[0];
  if (release) release.session = latest.session;
}

// --- the analysts' consensus (read only, D:) -----------------------------------------------------------------------------
for (const [what, where] of [["figures standard pointer", figuresPointer], ["Yahoo look-ups", yahooLookups], ["Alpha Vantage manifest", path.join(alphaVantageRoot, "manifest.json")]]) {
  if (!existsSync(where)) throw new Error(`No ${what} at ${where}: the consensus archives live on D:; nothing was changed`);
}
const figuresDir = (JSON.parse(readFileSync(figuresPointer, "utf8")) as { dir: string }).dir;
const figuresFile = path.join(figuresDir, "quarters.jsonl");
if (!existsSync(figuresFile)) throw new Error(`Figures standard not found at ${figuresDir} (quarters.jsonl); nothing was changed`);
// the EPS each release printed, by the release's accession: its adjusted figure and its GAAP figure for the quarter
const releaseEps = new Map<string, ReleaseEps>();
for await (const line of createInterface({ input: createReadStream(figuresFile, "utf8"), crlfDelay: Infinity })) {
  if (!line) continue;
  const row = JSON.parse(line) as { figures: Record<string, { release?: { value: number; accession?: string; periodKind: string } | null } | undefined> };
  for (const [key, basis] of [["eps_adjusted", "adjusted"], ["eps_diluted", "gaap"]] as const) {
    const figure = row.figures[key]?.release;
    if (!figure || figure.periodKind !== "quarter" || !figure.accession || !Number.isFinite(figure.value)) continue;
    const entry = releaseEps.get(figure.accession) ?? releaseEps.set(figure.accession, { adjusted: null, gaap: null }).get(figure.accession)!;
    entry[basis] = figure.value;
  }
}
if (!releaseEps.size) throw new Error(`${figuresFile} holds no release EPS; nothing was changed`);
// Yahoo: every saved answer holds the last four quarters, so an answer every two months (and the newest) holds every
// report; the first answer that holds a report gives it
const yahooFolders = new Map(readdirSync(yahooLookups).filter((name) => /^[A-Z][A-Z0-9.-]{0,9}$/.test(name)).map((name) => [normalizeTicker(name), name]));
let yahooFiles = 0;
function yahooQuarters(ticker: string): ConsensusQuarter[] {
  const folder = yahooFolders.get(normalizeTicker(ticker));
  if (!folder) return [];
  const names = readdirSync(path.join(yahooLookups, folder)).filter((name) => /^\d{8}T\d{6}Z\.json$/.test(name)).sort();
  const day = (name: string) => Date.parse(`${name.slice(0, 4)}-${name.slice(4, 6)}-${name.slice(6, 8)}T00:00:00Z`) / 86_400_000;
  const picked: string[] = [];
  for (const [index, name] of names.entries()) {
    if (!picked.length || day(name) - day(picked.at(-1)!) >= 60 || index === names.length - 1) picked.push(name);
  }
  const byDate = new Map<string, ConsensusQuarter>();
  for (const name of picked) {
    yahooFiles++;
    for (const row of yahooReportedQuarters(JSON.parse(readFileSync(path.join(yahooLookups, folder, name), "utf8")))) {
      if (!byDate.has(row.date)) byDate.set(row.date, { date: row.date, reported: row.reported, consensus: row.consensus });
    }
  }
  return [...byDate.values()];
}
// Alpha Vantage: each company's newest stored answer (it holds the whole history), by the manifest's CIK
const alphaVantageManifest = JSON.parse(readFileSync(path.join(alphaVantageRoot, "manifest.json"), "utf8")) as AlphaVantageManifest;
const alphaVantage = new Map<number, ConsensusQuarter[]>();
for (const entry of Object.values(alphaVantageManifest.tickers)) {
  const newest = [...entry.files].sort((a, b) => a.date.localeCompare(b.date)).at(-1);
  if (!newest || alphaVantage.has(entry.cik)) continue;
  const answer = classifyAnswer(JSON.parse(readFileSync(path.join(alphaVantageRoot, newest.file), "utf8")));
  if (answer.kind !== "data") continue;
  alphaVantage.set(entry.cik, answer.quarters
    .filter((row) => row.reportedEPS !== null && row.estimatedEPS !== null)
    .map((row) => ({ date: row.reportedDate, reported: row.reportedEPS!, consensus: row.estimatedEPS! })));
}
log(`consensus inputs: release EPS of ${releaseEps.size} releases (${path.basename(figuresDir)}), Yahoo look-ups of ${yahooFolders.size} companies, Alpha Vantage histories of ${alphaVantage.size}`);

// --- closes (read only) ------------------------------------------------------------------------------------------------
const client = getDb().$client.promise();
const select = async <T,>(sql: string, params: unknown[] = []): Promise<T[]> => {
  if (!/^\s*SELECT\b/i.test(sql)) throw new Error("The earnings history build reads only");
  const [rows] = await client.query(sql, params);
  return rows as T[];
};
const from = addDays(firstRelease, -20);
const market = spliceCloses(await select<StoredCloseRow>(
  "SELECT DATE_FORMAT(date, '%Y-%m-%d') AS date, close, source FROM prices WHERE cik = 0 AND ticker = 'SPY' AND date >= ? AND source IN ('stooq', 'schwab')",
  [from],
));
if (market.length < 250) throw new Error(`Only ${market.length} SPY closes since ${from}: the prices table looks incomplete; nothing was changed`);
const latestClose = market.at(-1)!.date;

// --- reactions -----------------------------------------------------------------------------------------------------------
const builtAt = new Date().toISOString();
const histories: DeskCompanyEarningsHistory[] = [];
const bySeason = new Map<string, Array<{ indexes: DeskIndex[]; sector: string; reaction: DeskEarningsReaction }>>();
const counts = { companies: 0, withoutCloses: 0, releases: 0, measured: 0, checked: 0, checkDiffers: [] as string[], consensus: 0, onRelease: 0, yahoo: 0, alphaVantage: 0 };
const CHUNK = 100;
for (let index = 0; index < companies.length; index += CHUNK) {
  const chunk = companies.slice(index, index + CHUNK);
  const rows = await select<StoredCloseRow & { cik: number }>(
    "SELECT cik, DATE_FORMAT(date, '%Y-%m-%d') AS date, close, source FROM prices WHERE date >= ? AND source IN ('stooq', 'schwab') AND cik IN (?)",
    [from, chunk.map((company) => company.cik)],
  );
  const byCik = new Map<number, StoredCloseRow[]>();
  for (const row of rows) byCik.set(Number(row.cik), [...(byCik.get(Number(row.cik)) ?? []), row]);
  for (const company of chunk) {
    counts.companies++;
    counts.releases += company.releases.length;
    const series = spliceCloses(byCik.get(company.cik) ?? []);
    if (series.length < 2) { counts.withoutCloses++; continue; }
    const reactions = joinConsensus(releaseReactions(series, market, company.releases), (accession) => releaseEps.get(accession) ?? null, yahooQuarters(company.ticker), alphaVantage.get(company.cik) ?? []);
    counts.measured += reactions.length;
    for (const reaction of reactions) {
      if (!reaction.consensus) continue;
      counts.consensus++;
      if (reaction.consensus.basis) counts.onRelease++;
      if (reaction.consensus.source === "yahoo") counts.yahoo++;
      else counts.alphaVantage++;
    }
    if (!reactions.length) continue;
    // the latest reaction must be the snapshot's: same closes, same rule
    const check = latestReport.get(company.cik);
    const own = check && check.reaction !== null ? reactions.find((row) => row.date === check.date) : undefined;
    if (check && check.reaction !== null && own) {
      counts.checked++;
      if (Math.abs(own.reaction - check.reaction) > 1e-4) counts.checkDiffers.push(`${company.ticker} ${check.date} ${own.reaction} vs ${check.reaction}`);
    }
    const sector = sectorOf.get(company.cik) ?? "Other";
    for (const reaction of reactions) bySeason.set(reaction.season, [...(bySeason.get(reaction.season) ?? []), { indexes: company.indexes, sector, reaction }]);
    histories.push({
      schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: company.cik, ticker: company.ticker, builtAt,
      summary: summarizeHistory(reactions), reactions: [...reactions].reverse(),
    });
  }
}
await client.end();

// --- seasons -------------------------------------------------------------------------------------------------------------
const seasons: DeskEarningsSeason[] = [];
const dropped: string[] = [];
for (const [season, list] of [...bySeason].sort(([a], [b]) => b.localeCompare(a))) {
  if (list.length < MIN_SEASON_REPORTS) { dropped.push(`${season} (${list.length})`); continue; }
  const days = list.map((item) => item.reaction.date).sort();
  seasons.push({
    season, first: days[0], last: days.at(-1)!,
    groups: {
      all: seasonRows(list),
      sp500: seasonRows(list.filter((item) => item.indexes.includes("sp500"))),
      r1000: seasonRows(list.filter((item) => item.indexes.includes("r1000"))),
    },
  });
}
const seasonsFile: DeskEarningsSeasons = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION, builtAt, latestClose,
  companies: {
    all: histories.length,
    sp500: histories.filter((history) => indexesOf.get(history.cik)?.includes("sp500")).length,
    r1000: histories.filter((history) => indexesOf.get(history.cik)?.includes("r1000")).length,
  },
  seasons,
};

log(`${counts.measured} of ${counts.releases} releases measured at ${histories.length} companies (${counts.withoutCloses} without closes) · latest close ${latestClose}`);
log(`consensus for ${counts.consensus} of ${counts.measured} reactions (Yahoo ${counts.yahoo}, Alpha Vantage ${counts.alphaVantage}; on a figure the release printed ${counts.onRelease}, a source's own pair ${counts.consensus - counts.onRelease}; ${yahooFiles} Yahoo answers read)`);
log(`${seasons.length} seasons ${seasons.at(-1)?.season}..${seasons[0]?.season}${dropped.length ? ` (left out at the window's edge: ${dropped.join(", ")})` : ""}`);
log(`check against the snapshot's latest reaction: ${counts.checked - counts.checkDiffers.length} of ${counts.checked} agree${counts.checkDiffers.length ? `; differ: ${counts.checkDiffers.slice(0, 8).join(" | ")}` : ""}`);
if (counts.checkDiffers.length > Math.max(5, counts.checked * 0.01)) throw new Error("The reactions differ from the snapshot's for too many companies; nothing was written");
if (dryRun) {
  log(`dry run, nothing written (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  process.exit(0);
}
for (const history of histories) writeJsonAtomic(path.join(out, "earnings-history", `${history.cik}.json`), history);
writeJsonAtomic(path.join(out, "earnings-seasons.json"), seasonsFile);
log(`written ${histories.length} company files and earnings-seasons.json in ${((Date.now() - started) / 1000).toFixed(0)} s → ${out}`);
process.exit(0);
