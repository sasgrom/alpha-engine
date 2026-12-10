/**
 * The desk's debt and refinancing file (rule rf1, maturity tables by rules rf1 to rf4; job desk-debt; research input,
 * no production write and no database write).
 *
 *   npx tsx scripts/build-desk-debt.mts [--facts <SEC companyfacts cache>] [--filings <D: archive>] [--out <file>] [--dry-run]
 *
 * 1. Reads the desk snapshot: every company we hold, its sector and market value.
 * 2. Reads the Screener's file of both desk folders (the last four quarters: debt, interest expense, operating income)
 *    and the bonds view's file (today's effective yields of the ICE BofA rating indexes).
 * 3. For each company, reads the maturity table of its latest 10-K from its SEC companyfacts document in the nightly
 *    cache (worker/lib/debt-maturities.ts); where those hold none, the table the 10-K's own XBRL tags on a dimension
 *    (rule rf2), else a table of the notes it tags one by one, each in the year it matures (rule rf3; both
 *    worker/lib/debt-filing-facts.ts, facts fetched by worker/debt-filings-fetch.mts into
 *    D:/research/alpha-engine/debt/filings), else the table a language model read from the text of its debt notes, when
 *    read from that same 10-K and checked (rule rf4; worker/lib/debt-text-read.ts, readings published by the lab's
 *    src/debt_read/read.py to D:/research/alpha-engine/debt/footnote-read/published.json). A successor registrant without a 10-K of its own reads its predecessor's
 *    (the standard fundamentals' "mergedInto": ExxonMobil). Then forms the rate paid, the estimated rating and the
 *    cost of refinancing the first two years' principal (worker/lib/debt-refinancing.ts).
 * 4. Writes worker/.runs/desk-company/debt-refinancing.json atomically.
 * The cache folder missing (it lives on D:, which may be away), no bonds file, a rating index without a yield, no
 * company with a maturity table, or a count of tables that fell by a tenth stops the build and leaves the desk's file
 * as it was.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { DeskBonds } from "../contracts/desk-bonds";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskDebtCompany, type DeskDebtMaturities, type DeskDebtRefinancing, type DeskScreen, type DeskScreenCompany } from "../contracts/desk-company";
import type { DeskCompany, DeskSnapshot } from "../contracts/desk-snapshot";
import { DEBT_FILING_FACTS_VERSION, filingMaturities, noteMaturities, type FilingFact, type NoteMaturityDate } from "../worker/lib/debt-filing-facts";
import { debtMaturities, financeLeaseInterest, latestAnnualFiling } from "../worker/lib/debt-maturities";
import { DEBT_REFINANCING_RULE, RATING_INDEX, debtRefinancing, ratingYields } from "../worker/lib/debt-refinancing";
import { DEBT_TEXT_READINGS, textMaturities, type DebtTextReadings } from "../worker/lib/debt-text-read";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { STANDARD_FUNDAMENTALS_POINTER, publishedStandardDir, standardPredecessors } from "../worker/lib/published-standard";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const FACTS = path.resolve(arg("--facts") ?? "worker/cache/companyfacts");
const OUT = path.resolve(arg("--out") ?? "worker/.runs/desk-company/debt-refinancing.json");
const SNAPSHOT = path.resolve("public/reports/desk-snapshot.json");
/** The latest 10-Ks' own facts (worker/debt-filings-fetch.mts); a missing folder leaves rule rf1's companyfacts tables only. */
const FILINGS = path.resolve(arg("--filings") ?? "D:/research/alpha-engine/debt/filings");
const BONDS = path.resolve("worker/.runs/desk-company/bonds.json");
/** Tables read from the text of the debt notes (rule rf4); a missing file leaves rules rf1 to rf3 only. */
const READINGS = path.resolve(arg("--readings") ?? DEBT_TEXT_READINGS);
/** The Screener's files: the main folder first, then the Russell companies outside the S&P 500. */
const SCREENS = [path.resolve("worker/.runs/desk-company/screen.json"), path.resolve("worker/.runs/desk-company-r1000/screen.json")];
const dryRun = process.argv.includes("--dry-run");

if (!existsSync(SNAPSHOT)) throw new Error(`Debt: the desk snapshot not found at ${SNAPSHOT}; the desk file is kept`);
if (!existsSync(FACTS)) throw new Error(`Debt: the SEC companyfacts cache not found at ${FACTS} (is the D: drive away?); the desk file is kept`);
if (!existsSync(BONDS)) throw new Error(`Debt: the bonds view's file not found at ${BONDS}; the desk file is kept`);
const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as DeskSnapshot;
const held: DeskCompany[] = [...snapshot.companies, ...(snapshot.others ?? [])];
if (!held.length) throw new Error("Debt: the snapshot lists no company; the desk file is kept");
const bonds = JSON.parse(readFileSync(BONDS, "utf8")) as DeskBonds;
const yields = ratingYields(bonds);
const missing = [...new Set(Object.values(RATING_INDEX).map((index) => index.seriesId))].filter((id) => !yields.get(id)?.now);
if (missing.length) throw new Error(`Debt: no effective yield of ${missing.join(", ")} in the bonds file; the desk file is kept`);
const screen = new Map<number, DeskScreenCompany>();
for (const file of SCREENS) {
  if (!existsSync(file)) throw new Error(`Debt: the Screener's file not found at ${file}; the desk file is kept`);
  for (const row of (JSON.parse(readFileSync(file, "utf8")) as DeskScreen).companies) if (!screen.has(row.cik)) screen.set(row.cik, row);
}

const predecessors = existsSync(STANDARD_FUNDAMENTALS_POINTER) ? standardPredecessors(publishedStandardDir(STANDARD_FUNDAMENTALS_POINTER, "")) : new Map<number, { cik: number; name: string }[]>();
const companies: DeskDebtCompany[] = [];
const counts = { filings: 0, fromFilings: 0, fromNotes: 0, fromText: 0, textRefused: 0, fromPredecessors: 0, notFetched: 0 };
const readings = existsSync(READINGS) ? (JSON.parse(readFileSync(READINGS, "utf8")) as DebtTextReadings) : null;
const companyFacts = (cik: number): unknown => { const file = path.join(FACTS, `${cik}.json`); return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null; };

/**
 * The maturity table of one registrant's latest 10-K: its companyfacts (rule rf1), else the table its own XBRL tags on
 * a dimension (rule rf2), else its notes tagged one by one, each in the year it matures (rule rf3), else the reading of
 * its debt notes' text (rule rf4).
 */
function registrantTable(cik: number, document: unknown, debt: number | null): DeskDebtMaturities | string {
  const maturities = debtMaturities(document);
  if (typeof maturities !== "string") return maturities;
  const filing = latestAnnualFiling(document);
  if (!filing) return maturities;
  const stored = path.join(FILINGS, String(cik), filing.accession, "facts.json");
  const facts = existsSync(stored) ? (JSON.parse(readFileSync(stored, "utf8")) as { version: number; accession: string; facts: FilingFact[]; maturityDates?: NoteMaturityDate[] }) : null;
  if (!facts || facts.version !== DEBT_FILING_FACTS_VERSION || facts.accession !== filing.accession) {
    counts.notFetched++;
    return maturities;
  }
  counts.filings++;
  const fromFiling = filingMaturities(facts.facts, filing.end, filing.filed, debt);
  if (typeof fromFiling !== "string") {
    counts.fromFilings++;
    return fromFiling;
  }
  const fromNotes = noteMaturities(facts.facts, facts.maturityDates ?? [], filing.end, filing.filed, debt);
  if (typeof fromNotes !== "string") {
    counts.fromNotes++;
    return fromNotes;
  }
  const fromText = textMaturities(readings?.companies[String(cik)], filing, debt);
  if (typeof fromText !== "string") {
    counts.fromText++;
    return fromText;
  }
  if (fromText.startsWith("its debt note was read, and the reading was refused")) counts.textRefused++;
  return `${fromFiling}, and ${fromNotes}; ${fromText}`;
}

for (const company of held) {
  const document = companyFacts(company.cik);
  const debt = screen.get(company.cik)?.debt ?? null;
  let maturities: DeskDebtMaturities | string = document ? registrantTable(company.cik, document, debt) : "no file of the company in the SEC companyfacts cache";
  let leaseInterest = document ? financeLeaseInterest(document) : null;
  // a successor registrant without a 10-K of its own reads its predecessor's latest one (ExxonMobil's CIK 34088 before 2115436)
  if (typeof maturities === "string" && !(document && latestAnnualFiling(document))) {
    for (const predecessor of predecessors.get(company.cik) ?? []) {
      const before = companyFacts(predecessor.cik);
      const table = before ? registrantTable(predecessor.cik, before, debt) : null;
      if (!table || typeof table === "string") continue;
      maturities = { ...table, registrant: predecessor };
      leaseInterest ??= financeLeaseInterest(before);
      counts.fromPredecessors++;
      break;
    }
  }
  companies.push(debtRefinancing({
    company: { cik: company.cik, ticker: company.ticker, sector: company.sector, marketCap: company.marketCap },
    screen: screen.get(company.cik) ?? null,
    maturities,
    yields,
    leaseInterest,
  }));
}
companies.sort((a, b) => a.ticker.localeCompare(b.ticker));
console.log(`[desk-debt] ${companies.filter((company) => company.maturities).length} maturity tables of ${companies.length} companies; of the ${counts.filings} filings read, ${counts.fromFilings} tag a table on a dimension (rule rf2) and ${counts.fromNotes} give one from their notes (rule rf3); ${counts.fromText} read from the text of their debt notes (rule rf4) and ${counts.textRefused} readings refused; ${counts.fromPredecessors} from a predecessor's 10-K; ${counts.notFetched} latest 10-Ks not fetched yet`);
const tables = companies.filter((company) => company.maturities).length;
if (!tables) throw new Error("Debt: no company has a maturity table; the desk file is kept");
if (existsSync(OUT)) {
  const before = (JSON.parse(readFileSync(OUT, "utf8")) as DeskDebtRefinancing).companies.filter((company) => company.maturities).length;
  if (tables < before * 0.9) throw new Error(`Debt: ${tables} maturity tables against ${before} in the desk's file; the desk file is kept`);
}
const result: DeskDebtRefinancing = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION,
  rule: DEBT_REFINANCING_RULE,
  builtAt: new Date().toISOString(),
  source: "SEC companyfacts (each company's latest 10-K) and, where those hold no maturity table, the 10-K's own XBRL (its table, else its notes); the Screener's last four quarters; the bonds view's ICE BofA effective yields",
  yieldsBuiltAt: bonds.builtAt,
  companies,
};
if (!dryRun) writeJsonAtomic(OUT, result);
const rated = companies.filter((company) => company.rating).length;
const refinanced = companies.filter((company) => company.refinance).length;
const apart = companies.filter((company) => company.tableApart).length;
console.log(`[desk-debt] ${dryRun ? "dry run · " : ""}${companies.length} companies · ${tables} maturity tables (${apart} apart from the last quarter's debt) · ${rated} estimated ratings · ${refinanced} refinancing figures · ${OUT}`);
