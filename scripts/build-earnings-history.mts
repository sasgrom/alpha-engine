/**
 * Builds the desk's earnings history: every earnings release of the S&P 500 and of the other Russell 1000 members in the
 * desk company files, with its first reaction, the market over the same closes, and the drift to the next report's eve
 * (contracts DeskCompanyEarningsHistory, DeskEarningsSeasons; worker/lib/earnings-history.ts). Read-only on every input:
 *   - the desk company files' filings (worker/.runs/desk-company/filings and worker/.runs/desk-company-r1000/filings):
 *     the earnings releases and their SEC acceptance times;
 *   - local MySQL (read only): the stored daily closes (Stooq history, Schwab bars after the last Stooq date), SPY for
 *     the market;
 *   - the desk snapshot (public/reports/desk-snapshot.json): each company's sector, and its latest reaction as a check.
 * Writes earnings-history/<cik>.json and earnings-seasons.json beside the desk company files.
 *
 *   npx tsx scripts/build-earnings-history.mts [--desk worker/.runs/desk-company] [--dry-run]
 */
import "dotenv/config";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { getDb } from "../api/queries/connection";
import {
  DESK_COMPANY_SCHEMA_VERSION,
  type DeskCompanyEarningsHistory,
  type DeskCompanyFilings,
  type DeskEarningsGroup,
  type DeskEarningsReaction,
  type DeskEarningsSeason,
  type DeskEarningsSeasons,
} from "../contracts/desk-company";
import type { DeskSnapshot } from "../contracts/desk-snapshot";
import { addDays, spliceCloses, type StoredCloseRow } from "../worker/lib/desk-snapshot";
import { releaseReactions, seasonRows, summarizeHistory, type ReleaseInput } from "../worker/lib/earnings-history";
import { writeJsonAtomic } from "../worker/lib/json-file";

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : null; };
const dryRun = process.argv.includes("--dry-run");
const desk = path.resolve(arg("--desk") ?? "worker/.runs/desk-company");
const russellDesk = path.resolve("worker/.runs/desk-company-r1000");
const SNAPSHOT = path.resolve("public/reports/desk-snapshot.json");
/** A season with fewer reports is the edge of the filings window, not a season. */
const MIN_SEASON_REPORTS = 100;
const started = Date.now();
const log = (line: string) => console.log(`[earnings-history] ${line}`);

// --- releases ----------------------------------------------------------------------------------------------------------
interface Company { cik: number; ticker: string; group: Exclude<DeskEarningsGroup, "all">; releases: ReleaseInput[] }
const companies: Company[] = [];
for (const [folder, group] of [[desk, "sp500"], [russellDesk, "others"]] as const) {
  const dir = path.join(folder, "filings");
  if (!existsSync(dir)) throw new Error(`No desk company filings at ${dir}: build the desk company files first; nothing was changed`);
  for (const name of readdirSync(dir).filter((file) => /^\d+\.json$/.test(file))) {
    const doc = JSON.parse(readFileSync(path.join(dir, name), "utf8")) as DeskCompanyFilings;
    if (companies.some((company) => company.cik === doc.cik)) continue;
    const releases = doc.filings.filter((filing) => filing.earnings && filing.acceptedEt).map((filing) => ({ accession: filing.accession, acceptedEt: filing.acceptedEt! }));
    if (releases.length) companies.push({ cik: doc.cik, ticker: doc.ticker, group, releases });
  }
}
if (!companies.length) throw new Error("No earnings releases in the desk company files; nothing was changed");
const firstRelease = companies.flatMap((company) => company.releases.map((release) => release.acceptedEt.slice(0, 10))).sort()[0];
log(`${companies.length} companies (${companies.filter((company) => company.group === "sp500").length} S&P 500), ${companies.reduce((sum, company) => sum + company.releases.length, 0)} releases from ${firstRelease}`);

// --- sectors, tickers and the snapshot's latest reactions -----------------------------------------------------------
if (!existsSync(SNAPSHOT)) throw new Error(`${SNAPSHOT} is missing: build the desk snapshot first; nothing was changed`);
const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as DeskSnapshot;
const sectorOf = new Map<number, string>();
for (const company of [...snapshot.companies, ...(snapshot.others ?? [])]) sectorOf.set(company.cik, company.sector ?? "Other");
// the Russell filings files carry "CIK<number>" in place of a ticker: the snapshot's traded ticker names the company
const tickerOf = new Map([...snapshot.companies, ...(snapshot.others ?? [])].map((company) => [company.cik, company.ticker]));
for (const company of companies) company.ticker = tickerOf.get(company.cik) ?? company.ticker;
// the latest report's session is the snapshot's (the filing's time with Yahoo's); its reaction must then be the snapshot's
const latestReport = new Map([...snapshot.companies, ...(snapshot.others ?? [])].filter((company) => company.lastEarnings).map((company) => [company.cik, { date: company.lastEarnings!, session: company.lastEarningsSession ?? null, reaction: company.lastEarningsReaction }]));
for (const company of companies) {
  const latest = latestReport.get(company.cik);
  if (!latest) continue;
  const release = company.releases.filter((item) => item.acceptedEt.slice(0, 10) === latest.date).sort((a, b) => a.acceptedEt.localeCompare(b.acceptedEt))[0];
  if (release) release.session = latest.session;
}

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
const bySeason = new Map<string, Array<{ group: Exclude<DeskEarningsGroup, "all">; sector: string; reaction: DeskEarningsReaction }>>();
const counts = { companies: 0, withoutCloses: 0, releases: 0, measured: 0, checked: 0, checkDiffers: [] as string[] };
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
    const reactions = releaseReactions(series, market, company.releases);
    counts.measured += reactions.length;
    if (!reactions.length) continue;
    // the latest reaction must be the snapshot's: same closes, same rule
    const check = latestReport.get(company.cik);
    const own = check && check.reaction !== null ? reactions.find((row) => row.date === check.date) : undefined;
    if (check && check.reaction !== null && own) {
      counts.checked++;
      if (Math.abs(own.reaction - check.reaction) > 1e-4) counts.checkDiffers.push(`${company.ticker} ${check.date} ${own.reaction} vs ${check.reaction}`);
    }
    const sector = sectorOf.get(company.cik) ?? "Other";
    for (const reaction of reactions) bySeason.set(reaction.season, [...(bySeason.get(reaction.season) ?? []), { group: company.group, sector, reaction }]);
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
      sp500: seasonRows(list.filter((item) => item.group === "sp500")),
      others: seasonRows(list.filter((item) => item.group === "others")),
    },
  });
}
const seasonsFile: DeskEarningsSeasons = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION, builtAt, latestClose,
  companies: { sp500: histories.filter((history) => companies.find((company) => company.cik === history.cik)?.group === "sp500").length, others: histories.filter((history) => companies.find((company) => company.cik === history.cik)?.group === "others").length },
  seasons,
};

log(`${counts.measured} of ${counts.releases} releases measured at ${histories.length} companies (${counts.withoutCloses} without closes) · latest close ${latestClose}`);
log(`${seasons.length} seasons ${seasons.at(-1)?.season}..${seasons[0]?.season}${dropped.length ? ` (left out at the window's edge: ${dropped.join(", ")})` : ""}`);
log(`check against the snapshot's latest reaction: ${counts.checked - counts.checkDiffers.length} of ${counts.checked} agree${counts.checkDiffers.length ? `; differ: ${counts.checkDiffers.slice(0, 8).join(" | ")}` : ""}`);
if (counts.checkDiffers.length > Math.max(5, counts.checked * 0.01)) throw new Error("The reactions differ from the snapshot's for too many companies; nothing was written");
if (dryRun) {
  log(`dry run, nothing written (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  process.exit(0);
}
for (const history of histories) writeJsonAtomic(path.join(desk, "earnings-history", `${history.cik}.json`), history);
writeJsonAtomic(path.join(desk, "earnings-seasons.json"), seasonsFile);
log(`written ${histories.length} company files and earnings-seasons.json in ${((Date.now() - started) / 1000).toFixed(0)} s → ${desk}`);
process.exit(0);
