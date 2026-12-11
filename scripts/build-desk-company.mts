/**
 * Builds the per-company files behind the desk Company page from the research standards on D: (the standards' own
 * files; the research database is never read here, and nothing is written to it):
 *   statements/<cik>.json  40 quarters of income, balance sheet and cash flow lines, with fiscal-year and trailing-year
 *                          figures, from the standard fundamentals (splits from the standard prices set the share basis)
 *   guidance/<cik>.json    what the company guided for each period, release after release (revenue, EPS, margins,
 *                          income, cash flows, capital spending, the tax rate and growth), and for revenue and EPS what
 *                          it then reported, from the guidance standard and the standard fundamentals (a fiscal year's
 *                          GAAP EPS from the 10-K in SEC companyfacts; adjusted EPS from the releases, a8 and f1)
 *   actions/<cik>.json     splits, dividends and other distributions, from the standard prices; for a company without
 *                          them (the Russell companies outside the S&P 500), from Yahoo's corporate actions (the newest
 *                          weekly archive of job yahoo-actions-r1000-weekly, --yahoo-actions), whose splits also set the
 *                          share basis of the statements
 *   holders/<cik>.json     every quarter of fund holdings in the 13F standard (holders, share of the stock, entries and
 *                          exits), from its company quarters
 *   insiders/<cik>.json    three years of insider stock transactions and 20 quarters of open-market purchases and
 *                          sales, from the insider standard's per-company files
 *   insiders-market.json   the same lines across companies: the last 90 days' totals, recent purchases, windows of
 *                          several buying insiders, the largest net buyers and sellers
 *   guidance-market.json   guidance across companies: the changes of the last year with the releases' own words,
 *                          and each company's record against its own guidance
 *   screen.json            the Screener's fundamentals for all companies: the last four quarters' revenue, net
 *                          income, free cash flow and diluted earnings per share, the three-month dollar volume and
 *                          the last twelve months' dividends a share (the desk snapshot's dividend yield)
 *   filings-latest.json    the last 90 days' filings across all companies, newest first (the Today page's feed)
 *   filings/<cik>.json     five years of 10-K, 10-Q and 8-K filings with the cached exhibits of the earnings releases,
 *                          from the release calendar (D:\research\alpha-engine\engine\events, --calendar) and, for the
 *                          days since the calendar was built, from the nightly SEC cache's manifests (--exhibits)
 *
 *   npx tsx scripts/build-desk-company.mts [--source <fundamentals standard folder>] [--guidance <guidance build folder>]
 *                                           [--prices <standard prices daily folder>] [--holders <13F standard folder>]
 *                                           [--insiders <insider standard build folder>] [--calendar <release calendar folder>]
 *                                           [--exhibits <EDGAR exhibit cache>] [--adjusted <adjusted-eps build folder>]
 *                                           [--figures <figures standard f1 folder> | --figures-pointer <current.json>]
 *                                           [--facts <SEC companyfacts cache>] [--yahoo-actions <Yahoo actions folder>]
 *                                           [--out <folder>] [--quarters 40] [--dry-run]
 *                                           [--calendar-files <name,name>] [--no-insiders]
 *                                           [--insiders-pointer <current.json>] [--no-insider-market]
 *
 * The Russell 1000 companies outside the S&P 500 (since 2026-12-01) are built by the same code into their own folder,
 * which the server and the snapshot read after this one (job desk-company-r1000):
 *   --source-pointer D:/research/alpha-engine/fundamentals/standard-r1000/current.json --calendar-files filings-r1000.jsonl
 *   --insiders-pointer D:/research/alpha-engine/insiders/r1000/current.json --no-insider-market
 *   --out worker/.runs/desk-company-r1000
 * --no-insider-market suppresses the unused across-company file; the server falls back per company only, so it cannot
 * replace the S&P insiders-market.json. Guidance comes from g3 when it is published (both lists); holders come from
 * the 13F standard for both lists (k16.10 adds the Russell companies, k16.11 the 52 large filers not tracked before,
 * k16.12 the weighted-average basic shares where a company files no usable total share count, k16.13 the other listed
 * classes and older CUSIPs the fund books count, k16.14 the balance sheet's count of the listed classes where a company
 * has an unlisted class, as Nike's class A).
 *
 * Defaults: D:\research\alpha-engine\fundamentals\standard\v3.2 (share counts and per-share figures back on their scale,
 * docs/engine/STANDARD_FUNDAMENTALS.md section 10), D:\research\alpha-engine\guidance\std\20261123T033803Z (g1.2 final),
 * D:\research\alpha-engine\prices\std\daily, D:\research\alpha-engine\fund-books\std-k16.14 (k16.14: the history from
 * 2013, 416 filers with their successor links, the Russell companies, the S&P counts of fundamentals v3.3, the
 * weighted-average basic shares standing in, the books' other listed classes, older CUSIPs and Russell successors, and the listed classes' count; files only, the research database keeps the final k16.5), D:\research\alpha-engine\insiders\std\20261116T223552Z
 * (i1.1 final), D:\research\alpha-engine\engine\events, worker/cache/edgar, D:\research\alpha-engine\engine\adjusted-eps\a8 and
 * the figures standard f1 its pointer names (D:\research\alpha-engine\engine\release-read\figures-merged\current.json).
 * Output: worker/.runs/desk-company, written atomically, with index.json. A missing or unreadable source stops the build and leaves the previous files in place (AGENTS.md
 * section 3.1: a missing D: is never an empty archive).
 */
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { DESK_COMPANY_SCHEMA_VERSION, DESK_GUIDANCE_METRICS, type DeskCompanyFilings, type DeskCompanyGuidance, type DeskCompanyIndex, type DeskCompanyInsiders, type DeskScreen, type DeskScreenCompany } from "../contracts/desk-company";
import {
  buildDeskCompanyActions, buildDeskCompanyFilings, periodDay, checkedYahooActions, buildDeskLatestFilings, calendarRowsFromCache, buildDeskCompanyGuidance, buildDeskCompanyHolders, buildDeskCompanyInsiders, buildDeskCompanyStatements, buildDeskGuidanceMarket, guidanceReadOf, buildDeskInsiderMarket, buildDeskInsiderPersons, buildDeskScreenCompany, fiscalYearEpsFromFacts, isGuidanceRow, mergeAdjustedActuals,
  type AdjustedEpsActual, type CachedFilingEntry, type CalendarFilingRow, type GuidanceReleaseRow, type GuidanceStatementRow, type InsiderFilingDoc, type StandardCompanyDoc, type StandardField, type StandardPriceRow, type ThirteenFCompanyQuarter, type ThirteenFDenominatorExclusion, type YahooChartActions,
} from "../worker/lib/desk-company";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { deskCompanyInsiderArgs, listedTicker } from "../worker/lib/desk-company-input";
import { russellOtherCompanies } from "../worker/lib/schwab-price-series";
import { publishedStandardDir } from "../worker/lib/published-standard";
import { newestYahooActions } from "../worker/lib/yahoo-r1000-actions";

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : null; };
// the standard fundamentals are refreshed on a schedule (lab std-fundamentals-refresh.mts); its pointer names the published build
// --source-pointer: another standard's pointer (the Russell standard: D:/research/alpha-engine/fundamentals/standard-r1000/current.json)
const sourcePointer = arg("--source-pointer");
if (sourcePointer && !existsSync(sourcePointer)) throw new Error(`${sourcePointer} is not there (is the D: drive away?); nothing was changed`);
const source = path.resolve(arg("--source") ?? (sourcePointer ? publishedStandardDir(sourcePointer, "") : publishedStandardDir("D:/research/alpha-engine/fundamentals/standard/current.json", "D:/research/alpha-engine/fundamentals/standard/v3.2")));
// the guidance standard is refreshed on a schedule; its pointer names the published build. g3 (2026-12-05, lab
// std-guidance-g3-refresh.mts) joins both readings of every company's releases and replaces g1.2 (S&P only) once published
const G3_POINTER = "D:/research/alpha-engine/guidance/g3/current.json";
const guidanceDir = path.resolve(arg("--guidance") ?? (existsSync(G3_POINTER) ? publishedStandardDir(G3_POINTER, "")
  : publishedStandardDir("D:/research/alpha-engine/guidance/std/current.json", "D:/research/alpha-engine/guidance/std/20261123T033803Z")));
const pricesDir = path.resolve(arg("--prices") ?? "D:/research/alpha-engine/prices/std/daily");
const holdersDir = path.resolve(arg("--holders") ?? "D:/research/alpha-engine/fund-books/std-k16.14");
// the insider standard is refreshed on a schedule (lab std-insiders-refresh.mts); its pointer names the published build
const insiderArgs = deskCompanyInsiderArgs(process.argv);
if (insiderArgs.pointer && !existsSync(insiderArgs.pointer)) throw new Error(`${insiderArgs.pointer} is not there (is the D: drive away?); nothing was changed`);
const insidersDir = path.resolve(insiderArgs.explicitDir ?? (insiderArgs.pointer
  ? publishedStandardDir(insiderArgs.pointer, "")
  : publishedStandardDir("D:/research/alpha-engine/insiders/std/current.json", "D:/research/alpha-engine/insiders/std/20261116T223552Z")));
const calendarDir = path.resolve(arg("--calendar") ?? "D:/research/alpha-engine/engine/events");
// The adjusted earnings per share the releases print (scripts/build-adjusted-eps.mts), beside the adjusted guidance;
// a read that is missing stops the build (below).
const adjustedDir = path.resolve(arg("--adjusted") ?? "D:/research/alpha-engine/engine/adjusted-eps/a8");
// The figures standard f1 (Claude Haiku's reading of every release, S&P and Russell; lab figures_merge.py, refreshed
// nightly by std-guidance-g3-refresh): its adjusted EPS fills the quarters the table reader did not read
// (mergeAdjustedActuals). A missing pointer stops the build like a missing a8.
const FIGURES_POINTER = "D:/research/alpha-engine/engine/release-read/figures-merged/current.json";
const figuresPointer = arg("--figures-pointer") ?? FIGURES_POINTER;
if (!arg("--figures") && !existsSync(figuresPointer)) throw new Error(`${figuresPointer} is not there (is the D: drive away?); nothing was changed`);
const figuresDir = path.resolve(arg("--figures") ?? publishedStandardDir(figuresPointer, ""));
const out = path.resolve(arg("--out") ?? "worker/.runs/desk-company");
const quarters = Number(arg("--quarters") ?? 40);
const dryRun = process.argv.includes("--dry-run");
if (!Number.isInteger(quarters) || quarters < 4) throw new Error("--quarters must be an integer of at least 4");

const indexFile = path.join(source, "index.json");
const companyDir = path.join(source, "company");
if (!existsSync(indexFile) || !existsSync(companyDir)) throw new Error(`Standard fundamentals not found at ${source}; nothing was changed`);
const index = JSON.parse(readFileSync(indexFile, "utf8")) as { schemaVersion: number; generatedAt: string; fields: StandardField[]; companies: Array<{ cik: number; quarters: number }> };
if (index.schemaVersion !== 2 || !Array.isArray(index.fields) || !index.fields.length) throw new Error(`Unexpected standard index at ${indexFile}`);
const files = readdirSync(companyDir).filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));
// The index also lists companies without any quarter (a predecessor merged into its successor, a filer without
// us-gaap data); those have no file by design. Every company with quarters must have one.
const present = new Set(files.map((name) => Number.parseInt(name, 10)));
const missing = index.companies.filter((company) => company.quarters > 0 && !present.has(company.cik)).map((company) => company.cik);
if (missing.length) throw new Error(`Standard is incomplete: no file for ${missing.length} companies with quarters (${missing.slice(0, 5).join(", ")}); nothing was changed`);

// The guidance standard: one build folder with its own manifest; its statements are read once and kept per company.
const guidanceBuildFile = path.join(guidanceDir, "build.json");
const guidanceFile = path.join(guidanceDir, "statements.jsonl");
if (!existsSync(guidanceBuildFile) || !existsSync(guidanceFile)) throw new Error(`Guidance standard not found at ${guidanceDir}; nothing was changed`);
const guidanceBuild = JSON.parse(readFileSync(guidanceBuildFile, "utf8")) as { guidanceVersion: string; rows: { statements: number } };
const guidanceRows = new Map<number, GuidanceStatementRow[]>();
// the releases with a guidance row the desk keeps (cik|accession)
const guidanceShown = new Set<string>();
let guidanceRead = 0;
for await (const line of createInterface({ input: createReadStream(guidanceFile, "utf8"), crlfDelay: Infinity })) {
  if (!line) continue;
  guidanceRead++;
  const row = JSON.parse(line) as GuidanceStatementRow & { guidanceVersion: string };
  if (row.guidanceVersion !== guidanceBuild.guidanceVersion) throw new Error(`${guidanceFile} holds version ${row.guidanceVersion}, its manifest ${guidanceBuild.guidanceVersion}`);
  if (!Object.hasOwn(DESK_GUIDANCE_METRICS, row.metric) || !isGuidanceRow(row)) continue;
  // g3: a segment's or another entity's figure is not the company's guidance
  if (row.scope && row.scope !== "company") continue;
  const kept: GuidanceStatementRow = {
    cik: row.cik, availableFrom: row.availableFrom, acceptedEt: row.acceptedEt, metric: row.metric, basis: row.basis, periodKind: row.periodKind, periodEnd: row.periodEnd,
    timing: row.timing, duplicateOf: row.duplicateOf, flags: row.flags, low: row.low, high: row.high, mid: row.mid, unit: row.unit, quote: row.quote ?? null, accessionNo: row.accessionNo ?? null,
    ...(row.readers ? { readers: row.readers } : {}),
    ...(periodDay(row.periodText) ? { periodText: row.periodText } : {}),
  };
  guidanceRows.set(row.cik, [...(guidanceRows.get(row.cik) ?? []), kept]);
  if (row.periodEnd && row.availableFrom && row.accessionNo) guidanceShown.add(`${row.cik}|${row.accessionNo}`);
}
if (guidanceRead !== guidanceBuild.rows.statements) throw new Error(`Guidance statements read ${guidanceRead}, the manifest says ${guidanceBuild.rows.statements}; nothing was changed`);
// Every release the standard read, with or without guidance: tells a report read without a change from one not read.
const guidanceReleasesFile = path.join(guidanceDir, "releases.jsonl");
const guidanceReleases: GuidanceReleaseRow[] = [];
if (existsSync(guidanceReleasesFile)) {
  for await (const line of createInterface({ input: createReadStream(guidanceReleasesFile, "utf8"), crlfDelay: Infinity })) {
    if (!line) continue;
    const row = JSON.parse(line) as GuidanceReleaseRow & { guidanceVersion: string };
    if (row.guidanceVersion !== guidanceBuild.guidanceVersion) throw new Error(`${guidanceReleasesFile} holds version ${row.guidanceVersion}, its manifest ${guidanceBuild.guidanceVersion}`);
    guidanceReleases.push({ cik: Number(row.cik), accessionNo: row.accessionNo, acceptedEt: row.acceptedEt, availableFrom: row.availableFrom ?? null, status: row.status ?? null });
  }
}

// The 13F standard: its company quarters, checked against its manifest's row count.
const holdersBuildFile = path.join(holdersDir, "build.json");
const holdersFile = path.join(holdersDir, "company-quarters.jsonl");
if (!existsSync(holdersBuildFile) || !existsSync(holdersFile)) throw new Error(`13F standard not found at ${holdersDir}; nothing was changed`);
const holdersBuild = JSON.parse(readFileSync(holdersBuildFile, "utf8")) as { buildVersion: string; companyQuarterRows: number };
const holderRows = new Map<number, ThirteenFCompanyQuarter[]>();
let holdersRead = 0, holdersPeriod: string | null = null;
for await (const line of createInterface({ input: createReadStream(holdersFile, "utf8"), crlfDelay: Infinity })) {
  if (!line) continue;
  holdersRead++;
  const row = JSON.parse(line) as ThirteenFCompanyQuarter;
  if (row.buildVersion !== holdersBuild.buildVersion) throw new Error(`${holdersFile} holds build ${row.buildVersion}, its manifest ${holdersBuild.buildVersion}`);
  holderRows.set(row.cik, [...(holderRows.get(row.cik) ?? []), row]);
  if (holdersPeriod === null || row.period > holdersPeriod) holdersPeriod = row.period;
}
if (holdersRead !== holdersBuild.companyQuarterRows) throw new Error(`13F company quarters read ${holdersRead}, the manifest says ${holdersBuild.companyQuarterRows}; nothing was changed`);
// the share counts the standard found but would not divide by (too old, too small): the reason a share of the stock is missing
const holdersExclusions = new Map<number, Map<string, ThirteenFDenominatorExclusion>>();
{
  const file = path.join(holdersDir, "denominator-exclusions.json");
  if (!existsSync(file)) throw new Error(`13F standard denominator exclusions not found at ${file}; nothing was changed`);
  for (const row of JSON.parse(readFileSync(file, "utf8")) as ThirteenFDenominatorExclusion[]) {
    const byKey = holdersExclusions.get(row.cik) ?? holdersExclusions.set(row.cik, new Map()).get(row.cik)!;
    byKey.set(`${row.period}|${row.rowKind}`, row);
  }
}
const holdersMaxAgeDays = (holdersBuild as { inputs?: { shareCountMaxAgeDays?: number } }).inputs?.shareCountMaxAgeDays ?? null;
// the quarters shown: as on the Flows page, a quarter whose funds' reports on file number at least 60% of the typical
// quarter's (the first 13F quarter of the XML tables, March 2013, has only the few funds that filed in that format)
const holdersFundsFiled = new Map<string, number>();
for (const rows of holderRows.values()) for (const row of rows) holdersFundsFiled.set(row.period, Math.max(holdersFundsFiled.get(row.period) ?? 0, row.fundsFiled));
const holdersTypical = [...holdersFundsFiled.values()].sort((a, b) => a - b)[Math.floor(holdersFundsFiled.size / 2)] ?? 0;
const holdersPeriods = new Set([...holdersFundsFiled].filter(([, funds]) => funds >= 0.6 * holdersTypical).map(([period]) => period));
const holdersPeriodsLeftOut = [...holdersFundsFiled.keys()].filter((period) => !holdersPeriods.has(period)).sort();

// The release calendar: the 10-K, 10-Q and 8-K filings of the research 50, of the other index companies and of the six added later.
const calendarNames = arg("--calendar-files")?.split(",").map((name) => name.trim()).filter(Boolean) ?? null;
const calendarFiles = (calendarNames ?? ["filings-50.jsonl", "filings-rest.jsonl", "filings-six.jsonl"]).map((name) => path.join(calendarDir, name));
// the default list has an optional third file; a named list must exist in full
if ((calendarNames ? calendarFiles : calendarFiles.slice(0, 2)).some((file) => !existsSync(file))) throw new Error(`Release calendar not found at ${calendarDir}; nothing was changed`);
const filingRows = new Map<number, CalendarFilingRow[]>();
let filingsAsOf: string | null = null;
// each calendar file ends on the day it was built; a company's later filings come from the nightly cache (below)
const calendarEnds = new Map<string, string>(), calendarFileOf = new Map<number, string>();
for (const file of calendarFiles.filter((name) => existsSync(name))) {
  for await (const line of createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity })) {
    if (!line) continue;
    const row = JSON.parse(line) as CalendarFilingRow;
    filingRows.set(row.cik, [...(filingRows.get(row.cik) ?? []), {
      cik: row.cik, accessionNo: row.accessionNo, form: row.form, filingDate: row.filingDate, reportDate: row.reportDate, acceptedEt: row.acceptedEt, items: row.items,
      isEarningsRelease: row.isEarningsRelease, primaryDoc: row.primaryDoc, cachedFiles: row.isEarningsRelease ? row.cachedFiles : [],
    }]);
    if (filingsAsOf === null || row.filingDate > filingsAsOf) filingsAsOf = row.filingDate;
    if (row.filingDate > (calendarEnds.get(file) ?? "")) calendarEnds.set(file, row.filingDate);
    calendarFileOf.set(row.cik, file);
  }
}
if (!filingsAsOf) throw new Error(`Release calendar at ${calendarDir} holds no filings; nothing was changed`);
const calendarAsOf = filingsAsOf;
// The exhibits of an earnings release are taken from the exhibit cache itself (the folder the release-figure builder
// reads), because the calendar of the research 50 does not list them: every cached file named <accession>.ex*.htm.
const exhibitCache = path.resolve(arg("--exhibits") ?? "worker/cache/edgar");
if (!existsSync(exhibitCache)) throw new Error(`Exhibit cache not found at ${exhibitCache}; nothing was changed`);
// The filings since the calendar was built, from the manifests the nightly SEC fetch keeps beside the cached documents
// (worker/edgar-fetch.mts). A manifest that cannot be read stops the build: the previous files stay in place.
let filingsFromCache = 0;
for (const [cik, rows] of filingRows) {
  const manifestFile = path.join(exhibitCache, String(cik), "manifest.json");
  if (!existsSync(manifestFile)) continue;
  const added = calendarRowsFromCache({ cik, calendar: rows, cached: JSON.parse(readFileSync(manifestFile, "utf8")) as CachedFilingEntry[], calendarAsOf: calendarEnds.get(calendarFileOf.get(cik)!)! });
  if (!added.length) continue;
  filingRows.set(cik, [...rows, ...added]);
  filingsFromCache += added.length;
  for (const row of added) if (row.filingDate > filingsAsOf) filingsAsOf = row.filingDate;
}
function withCachedExhibits(cik: number, rows: CalendarFilingRow[]): CalendarFilingRow[] {
  const directory = path.join(exhibitCache, String(cik));
  if (!existsSync(directory)) return rows;
  const names = readdirSync(directory).filter((name) => /^\d{18}\.ex.*\.html?$/.test(name));
  const byStem = new Map<string, string[]>();
  for (const name of names) byStem.set(name.slice(0, 18), [...(byStem.get(name.slice(0, 18)) ?? []), name]);
  return rows.map((row) => {
    const found = row.isEarningsRelease ? byStem.get(row.accessionNo.replaceAll("-", "")) : undefined;
    return found ? { ...row, cachedFiles: found.map((name) => ({ name, bytes: statSync(path.join(directory, name)).size })) } : row;
  });
}

// The insider standard: one file of filings per company; only a build marked final is read (--no-insiders: none).
const noInsiders = process.argv.includes("--no-insiders");
const insidersFinalFile = path.join(insidersDir, "finalization.json");
const insidersCompanies = path.join(insidersDir, "companies");
if (!noInsiders && (!existsSync(insidersFinalFile) || !existsSync(insidersCompanies))) throw new Error(`Insider standard not found at ${insidersDir}; nothing was changed`);
const insidersFinal = noInsiders ? null : (JSON.parse(readFileSync(insidersFinalFile, "utf8")) as { status: string; buildVersion: string; rowsVersions?: string[] });
// an incremental build carries unchanged companies over: their rows keep the version of the build that computed them
const insiderRowVersions = new Set(insidersFinal ? [insidersFinal.buildVersion, ...(insidersFinal.rowsVersions ?? [])] : []);
if (insidersFinal && insidersFinal.status !== "final") throw new Error(`Insider standard at ${insidersDir} is ${insidersFinal.status}, not final; nothing was changed`);
/** Only the filings of the last years are kept, slimmed to what the page uses. */
const INSIDER_YEARS = 6;
const insiderSince = new Date(Date.now() - INSIDER_YEARS * 365.25 * 86_400_000).toISOString().slice(0, 10);
async function insiderFilings(cik: number): Promise<InsiderFilingDoc[] | null> {
  if (!insidersFinal) return null;
  const file = path.join(insidersCompanies, `${cik}.jsonl`);
  if (!existsSync(file)) return null;
  const filings: InsiderFilingDoc[] = [];
  for await (const line of createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity })) {
    if (!line) continue;
    const doc = JSON.parse(line) as InsiderFilingDoc;
    if (!insiderRowVersions.has(doc.filing.buildVersion)) throw new Error(`${file} holds build ${doc.filing.buildVersion}, the standard is ${insidersFinal.buildVersion} (rows of ${[...insiderRowVersions].join(", ")})`);
    if (doc.filing.filingDate < insiderSince) continue;
    filings.push({
      filing: { accessionNo: doc.filing.accessionNo, form: doc.filing.form, filingDate: doc.filing.filingDate, buildVersion: doc.filing.buildVersion },
      owners: doc.owners.map((owner) => ({ ownerName: owner.ownerName, groupId: owner.groupId, director: owner.director, officer: owner.officer, officerTitle: owner.officerTitle, tenPercentOwner: owner.tenPercentOwner, ownerCik: owner.ownerCik ?? null })),
      transactions: doc.transactions.filter((line) => !line.derivative).map((line) => ({
        groupId: line.groupId, derivative: line.derivative, transactionDate: line.transactionDate, code: line.code, shares: line.shares, price: line.price,
        valueUsd: line.valueUsd, plan10b5: line.plan10b5, duplicateOf: line.duplicateOf, flags: line.flags, directOrIndirect: line.directOrIndirect ?? null,
      })),
    });
  }
  return filings;
}

const adjustedActuals = new Map<number, AdjustedEpsActual[]>();
// the adjusted figures are part of the page: a read that is missing is never an empty one (AGENTS.md section 3.1)
if (!existsSync(path.join(adjustedDir, "figures.jsonl")) || !existsSync(path.join(adjustedDir, "summary.json"))) throw new Error(`Adjusted-earnings read not found at ${adjustedDir} (figures.jsonl, summary.json); nothing was changed`);
const adjustedVersion = (JSON.parse(readFileSync(path.join(adjustedDir, "summary.json"), "utf8")) as { version: string }).version;
for await (const line of createInterface({ input: createReadStream(path.join(adjustedDir, "figures.jsonl"), "utf8"), crlfDelay: Infinity })) {
  if (!line) continue;
  const row = JSON.parse(line) as { cik: number; acceptedEt: string; fiscalPeriodEnd: string; quarter: { value: number; grade: string } | null; year: { value: number; grade: string } | null };
  const usable = (figure: { value: number; grade: string } | null) => figure !== null && (figure.grade === "confirmed" || figure.grade === "same_row");
  const list = adjustedActuals.get(row.cik) ?? adjustedActuals.set(row.cik, []).get(row.cik)!;
  // a release accepted after the close counts from the next day, like the guidance standard's availability
  const released = row.acceptedEt.slice(11, 16) >= "16:00" ? new Date(Date.parse(`${row.acceptedEt.slice(0, 10)}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : row.acceptedEt.slice(0, 10);
  if (usable(row.quarter)) list.push({ kind: "Q", periodEnd: row.fiscalPeriodEnd, value: row.quarter!.value, released });
  if (usable(row.year)) list.push({ kind: "FY", periodEnd: row.fiscalPeriodEnd, value: row.year!.value, released });
}
// Haiku's adjusted EPS of each quarter, as the release printed it (f1 keeps the release's figure apart from the filed ones)
const figuresFile = path.join(figuresDir, "quarters.jsonl");
if (!existsSync(figuresFile)) throw new Error(`Figures standard not found at ${figuresDir} (quarters.jsonl); nothing was changed`);
const haikuVersion = `f1 ${path.basename(figuresDir)}`;
const haikuActuals = new Map<number, AdjustedEpsActual[]>();
for await (const line of createInterface({ input: createReadStream(figuresFile, "utf8"), crlfDelay: Infinity })) {
  if (!line) continue;
  const row = JSON.parse(line) as { cik: number; quarterEnd: string; figures: { eps_adjusted?: { release?: { value: number; knownFrom: string; periodKind: string } | null } } };
  const figure = row.figures.eps_adjusted?.release;
  if (!figure || figure.periodKind !== "quarter" || !Number.isFinite(figure.value)) continue;
  const released = figure.knownFrom.slice(11, 16) >= "16:00" ? new Date(Date.parse(`${figure.knownFrom.slice(0, 10)}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : figure.knownFrom.slice(0, 10);
  const list = haikuActuals.get(row.cik) ?? haikuActuals.set(row.cik, []).get(row.cik)!;
  list.push({ kind: "Q", periodEnd: row.quarterEnd, value: figure.value, released, reader: "haiku" });
}
if (!haikuActuals.size) throw new Error(`${figuresFile} holds no adjusted earnings per share; nothing was changed`);
// A fiscal year's GAAP earnings per share as first filed: the 10-K's figure in SEC companyfacts (the nightly cache,
// --facts). The standard fundamentals hold quarters only. The folder missing stops the build (the cache lives on D:);
// a company without a file has no yearly figure.
const factsDir = path.resolve(arg("--facts") ?? "worker/cache/companyfacts");
if (!existsSync(factsDir)) throw new Error(`SEC companyfacts cache not found at ${factsDir} (is the D: drive away?); nothing was changed`);
let withYearEps = 0;
function fiscalYearEps(cik: number) {
  const file = path.join(factsDir, `${cik}.json`);
  if (!existsSync(file)) return [];
  const years = fiscalYearEpsFromFacts(JSON.parse(readFileSync(file, "utf8")));
  if (years.length) withYearEps++;
  return years;
}

if (!existsSync(pricesDir)) throw new Error(`Standard prices not found at ${pricesDir}; nothing was changed`);
function priceRows(cik: number): StandardPriceRow[] | null {
  const file = path.join(pricesDir, `${cik}.csv`);
  if (!existsSync(file)) return null;
  const [header, ...lines] = readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean);
  const names = header.split(",");
  const at = (name: string) => { const i = names.indexOf(name); if (i < 0) throw new Error(`${file} has no column ${name}`); return i; };
  const [date, close, dividend, splitRatio, distribution, volume] = [at("date"), at("close"), at("dividend"), at("splitRatio"), at("distribution"), at("volume")];
  return lines.map((line) => { const cells = line.split(","); return { date: cells[date], close: cells[close], dividend: cells[dividend], splitRatio: cells[splitRatio], distribution: cells[distribution], volume: cells[volume] }; });
}

// Yahoo's corporate actions for the companies without standard prices: the newest weekly archive of the Russell 1000
// universe (job yahoo-actions-r1000-weekly, one chart answer per listed ticker). No archive: those companies keep no
// actions file, as before.
const yahooActionsDir = arg("--yahoo-actions") ? path.resolve(arg("--yahoo-actions")!) : newestYahooActions();
const yahooTickers = new Set<string>();
if (yahooActionsDir) {
  const manifest = JSON.parse(readFileSync(path.join(yahooActionsDir, "manifest.json"), "utf8")) as { results: Array<{ ticker: string; status: string }> };
  for (const row of manifest.results) if (row.status === "ok" || row.status === "resumed") yahooTickers.add(row.ticker);
}
function yahooChart(ticker: string): YahooChartActions | null {
  if (!yahooActionsDir || !yahooTickers.has(ticker)) return null;
  const file = path.join(yahooActionsDir, `${ticker}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) as YahooChartActions : null;
}
const yahooSplitChecks = { agrees: 0, contradicted: 0, differs: 0, unchecked: 0 };
const yahooSplitsNamed: string[] = [];
let withYahooActions = 0;

// a refreshed build's folder is <rules>-<run time>: the pages show the rules and the day
const standard = path.basename(source).replace(/-(\d{4})(\d{2})(\d{2})T\d{6}Z$/, " of $1-$2-$3");
const builtAt = new Date().toISOString();
const hash = createHash("sha256");
// The hash covers what the page shows, not the build time, so unchanged standards give an unchanged hash.
const stable = (value: { builtAt: string }) => { const { builtAt: _builtAt, ...rest } = value; return JSON.stringify(rest); };
const companies: DeskCompanyIndex["companies"] = [];
const filedLists: DeskCompanyFilings[] = [];
let bytes = 0, withGuidance = 0, withActions = 0, withHolders = 0, withFilings = 0, outOfScale = 0, slipsRepaired = 0, pricesAsOf: string | null = null;
const insiderInputs: Array<{ cik: number; ticker: string; filings: InsiderFilingDoc[]; at: number }> = [];
const screen: DeskScreenCompany[] = [];
const guided: Array<{ guidance: DeskCompanyGuidance }> = [];
let insidersAsOf: string | null = null;
// the Russell standard names its companies by CIK: the desk files carry the listed ticker instead
const listed = new Map(russellOtherCompanies().map((company) => [company.cik, company.ticker]));
let relabelled = 0;
for (const name of files) {
  const doc = JSON.parse(readFileSync(path.join(companyDir, name), "utf8")) as StandardCompanyDoc;
  const ticker = listedTicker(doc, listed);
  if (ticker !== doc.ticker) { doc.ticker = ticker; relabelled++; }
  const prices = priceRows(doc.cik);
  const yahoo = prices ? null : yahooChart(doc.ticker);
  // Yahoo's splits against every filed share count of the company (checkedYahooActions): a split the counts contradict
  // is a distribution; the others that do not agree are named
  const checkedYahoo = yahoo ? checkedYahooActions({ doc, fields: index.fields, chart: yahoo, ticker: doc.ticker, builtAt }) : null;
  const actions = prices ? buildDeskCompanyActions({ cik: doc.cik, ticker: doc.ticker, rows: prices, builtAt }) : checkedYahoo?.actions ?? null;
  if (checkedYahoo) {
    withYahooActions++;
    for (const check of checkedYahoo.checks) {
      yahooSplitChecks[check.verdict]++;
      if (check.verdict === "contradicted" || check.verdict === "differs") yahooSplitsNamed.push(`${doc.ticker} ${check.date} ${check.ratio} ${check.verdict} (counts ${check.counted.join("/")})`);
    }
  }
  // without standard prices or Yahoo's actions the splits are unknown: no share basis, so no fiscal-year or trailing-year per-share figures
  const statementsWith = (splits: Array<{ date: string; ratio: number }> | null) => buildDeskCompanyStatements({ doc, fields: index.fields, standard, standardGeneratedAt: index.generatedAt, builtAt, quarters, splits });
  const statements = statementsWith(actions ? actions.splits : null);
  const screened = buildDeskScreenCompany({ statements, prices, actions });
  if (screened) screen.push(screened);
  const guidance = buildDeskCompanyGuidance({ doc, rows: guidanceRows.get(doc.cik) ?? [], guidanceVersion: guidanceBuild.guidanceVersion, standard, builtAt, adjusted: mergeAdjustedActuals(adjustedActuals.get(doc.cik), haikuActuals.get(doc.cik)), adjustedVersion, haikuVersion, fiscalYearEps: fiscalYearEps(doc.cik), splits: actions?.splits });
  if (guidance.periods.length) guided.push({ guidance });
  const holders = buildDeskCompanyHolders({ cik: doc.cik, ticker: doc.ticker, rows: (holderRows.get(doc.cik) ?? []).filter((row) => holdersPeriods.has(row.period)), builtAt, exclusions: holdersExclusions.get(doc.cik), maxAgeDays: holdersMaxAgeDays });
  const filings = await insiderFilings(doc.cik);
  if (filings) {
    for (const item of filings) if (insidersAsOf === null || item.filing.filingDate > insidersAsOf) insidersAsOf = item.filing.filingDate;
    insiderInputs.push({ cik: doc.cik, ticker: doc.ticker, filings, at: companies.length });
  }
  const filed = buildDeskCompanyFilings({ cik: doc.cik, ticker: doc.ticker, rows: withCachedExhibits(doc.cik, filingRows.get(doc.cik) ?? []), asOf: filingsAsOf, builtAt });
  if (filed) { withFilings++; filedLists.push(filed); }
  const texts = [stable(statements), stable(guidance), actions ? stable(actions) : "null", holders ? stable(holders) : "null", filed ? stable(filed) : "null"];
  hash.update(`${doc.cik}\0${texts.join("\0")}\0`);
  bytes += texts.reduce((sum, text) => sum + text.length, 0);
  if (guidance.periods.length) withGuidance++;
  if (holders) withHolders++;
  if (actions) {
    withActions++;
    if (pricesAsOf === null || actions.pricesAsOf > pricesAsOf) pricesAsOf = actions.pricesAsOf;
  }
  const rows = statements.statements.income.length + statements.statements.balance.length + statements.statements.cashflow.length;
  for (const row of [...statements.statements.income, ...statements.statements.balance]) {
    outOfScale += row.cells.filter((cell) => cell?.suspect).length;
    slipsRepaired += row.cells.filter((cell) => cell?.slip).length;
  }
  companies.push({ cik: doc.cik, ticker: doc.ticker, quarters: statements.quarters.length, lastQuarter: statements.quarters.at(-1)?.end ?? null, rows, guidancePeriods: guidance.periods.length, actions: actions !== null, holders: holders !== null, insiderTrades: 0, filings: filed?.filings.length ?? 0 });
  if (dryRun) continue;
  writeJsonAtomic(path.join(out, "statements", `${doc.cik}.json`), statements);
  // a company without guidance, or without a standard price file, gets no file: the page says so instead of guessing
  if (guidance.periods.length) writeJsonAtomic(path.join(out, "guidance", `${doc.cik}.json`), guidance);
  if (actions) writeJsonAtomic(path.join(out, "actions", `${doc.cik}.json`), actions);
  if (holders) writeJsonAtomic(path.join(out, "holders", `${doc.cik}.json`), holders);
  if (filed) writeJsonAtomic(path.join(out, "filings", `${doc.cik}.json`), filed);
}
// The insider windows end at the last filing date of all companies, so these files are built after the loop, in the same order.
let withInsiders = 0;
for (const input of insiderInputs) {
  const insiders: DeskCompanyInsiders | null = insidersAsOf ? buildDeskCompanyInsiders({ cik: input.cik, ticker: input.ticker, filings: input.filings, asOf: insidersAsOf, builtAt }) : null;
  const text = insiders ? stable(insiders) : "null";
  hash.update(`${input.cik}|insiders|${text}|`);
  bytes += text.length;
  if (!insiders) continue;
  withInsiders++;
  companies[input.at].insiderTrades = insiders.tradeCount;
  if (!dryRun) writeJsonAtomic(path.join(out, "insiders", `${input.cik}.json`), insiders);
}
// Each person's record across this folder's companies (insiders/persons/<ownerCik>.json); the server joins a person's
// S&P and Russell files. A person no longer in the loaded years loses their file.
let personFiles = 0;
if (insidersAsOf) {
  const persons = buildDeskInsiderPersons({ companies: insiderInputs, since: insiderSince, asOf: insidersAsOf, builtAt });
  hash.update(`insider-persons|${persons.length}|${persons.reduce((sum, person) => sum + person.tradeCount, 0)}|`);
  personFiles = persons.length;
  if (!dryRun) {
    const dir = path.join(out, "insiders", "persons");
    mkdirSync(dir, { recursive: true });
    const kept = new Set<string>();
    for (const person of persons) {
      const name = `${person.ownerCik}.json`;
      kept.add(name);
      writeJsonAtomic(path.join(dir, name), person);
    }
    for (const name of readdirSync(dir)) if (/^\d+\.json$/.test(name) && !kept.has(name)) rmSync(path.join(dir, name));
  }
}
// The S&P Ownership page reads only the main folder. The Russell run suppresses this unused across-company file.
const insiderMarket = insiderArgs.writeMarket && insidersAsOf ? buildDeskInsiderMarket({ companies: insiderInputs, asOf: insidersAsOf, builtAt }) : null;
hash.update(`insiders-market|${insiderMarket ? stable(insiderMarket) : "null"}|`);
if (insiderMarket && insiderArgs.writeMarket && !dryRun) writeJsonAtomic(path.join(out, "insiders-market.json"), insiderMarket);
const ownCiks = new Set(companies.map((company) => company.cik));
const guidanceReadNow = guidanceReleases.length ? guidanceReadOf(guidanceReleases.filter((release) => ownCiks.has(release.cik)), guidanceShown) : undefined;
const guidanceMarket = buildDeskGuidanceMarket({ companies: guided, standard, builtAt, read: guidanceReadNow });
hash.update(`guidance-market|${guidanceMarket ? stable(guidanceMarket) : "null"}|`);
if (guidanceMarket && !dryRun) writeJsonAtomic(path.join(out, "guidance-market.json"), guidanceMarket);
const screenFile: DeskScreen = { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, standard, pricesAsOf, builtAt, companies: screen };
// the Today page's feed: the last 90 days' filings across all companies
const latestFilings = buildDeskLatestFilings({ companies: filedLists, asOf: filingsAsOf, builtAt });
hash.update(`filings-latest|${stable(latestFilings)}|`);
if (!dryRun) writeJsonAtomic(path.join(out, "filings-latest.json"), latestFilings);
hash.update(`screen|${stable(screenFile)}|`);
if (!dryRun) writeJsonAtomic(path.join(out, "screen.json"), screenFile);
const summary: DeskCompanyIndex = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION, standard, standardGeneratedAt: index.generatedAt, guidanceVersion: guidanceBuild.guidanceVersion, pricesAsOf,
  holdersVersion: holdersBuild.buildVersion, holdersPeriod, insidersVersion: insidersFinal?.buildVersion ?? null, insidersAsOf, filingsAsOf, builtAt,
  contentHash: hash.digest("hex"), companies,
};
if (!dryRun) writeJsonAtomic(path.join(out, "index.json"), summary, true);
const empty = companies.filter((company) => company.quarters === 0).length;
console.log(`[desk-company] ${dryRun ? "dry run · " : ""}${companies.length} companies${relabelled ? ` (${relabelled} named by their listed ticker for the standard's CIK label)` : ""} · statements from ${standard} (${quarters} quarters, ${empty} without own quarters, ${outOfScale} figures marked out of scale, ${slipsRepaired} units slips repaired) · guidance ${guidanceBuild.guidanceVersion} for ${withGuidance} (adjusted earnings ${adjustedVersion ?? "not read"} for ${adjustedActuals.size} companies, ${haikuVersion} for ${haikuActuals.size}; yearly EPS from companyfacts for ${withYearEps}) · splits and dividends for ${withActions} (prices to ${pricesAsOf}${withYahooActions ? `; ${withYahooActions} from Yahoo's actions ${path.basename(yahooActionsDir!)}, splits since 2010 against filed share counts: ${yahooSplitChecks.agrees} agree, ${yahooSplitChecks.contradicted} contradicted (made distributions), ${yahooSplitChecks.differs} moved otherwise${yahooSplitsNamed.length ? ` (${yahooSplitsNamed.join("; ")})` : ""}, ${yahooSplitChecks.unchecked} unchecked` : ""}) · holders ${holdersBuild.buildVersion} for ${withHolders} (${holdersPeriods.size} quarters to ${holdersPeriod}${holdersPeriodsLeftOut.length ? `; left out for too few reports: ${holdersPeriodsLeftOut.join(", ")}` : ""}) · insiders ${insidersFinal?.buildVersion ?? "not read"} for ${withInsiders} (filings to ${insidersAsOf}; ${personFiles} person records) · filings for ${withFilings} (calendar to ${calendarAsOf}, with ${filingsFromCache} later ones from the nightly cache to ${filingsAsOf}) · ${(bytes / 1_048_576).toFixed(1)} MB · hash ${summary.contentHash.slice(0, 12)} · ${out}`);
