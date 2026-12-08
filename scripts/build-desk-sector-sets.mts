/**
 * The desk's sector sets file (job desk-sector-sets; research input, no production write and no database write).
 *
 *   npx tsx scripts/build-desk-sector-sets.mts [--facts <SEC companyfacts cache>] [--out <file>]
 *
 * 1. Reads the desk snapshot: the sector and industry of every company we hold.
 * 2. For each company of a set's industries (src/desk/sector-sets.ts), reads the set's concepts from the company's
 *    SEC companyfacts document in the nightly cache (worker/lib/sector-facts.ts, rule s1): fiscal years and the last
 *    four quarters, each period from its first report. Every other company of the Financials sector is read by the bank
 *    set and kept when its own statements make it a bank (deposits fund half its assets or more: isDepositFunded).
 * 3. Writes worker/.runs/desk-company/sector-sets.json atomically.
 * The cache folder missing (it lives on D:, which may be away), no company read, or a count of companies read that
 * fell by a tenth stops the build and leaves the desk's file as it was.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskSectorCompany, type DeskSectorSetKey, type DeskSectorSets } from "../contracts/desk-company";
import type { DeskCompany, DeskSnapshot } from "../contracts/desk-snapshot";
import { SECTOR_SETS, SECTOR_SETS_RULE, isDepositFunded, sectorSetOf } from "../src/desk/sector-sets";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { sectorFigures } from "../worker/lib/sector-facts";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const FACTS = path.resolve(arg("--facts") ?? "worker/cache/companyfacts");
const OUT = path.resolve(arg("--out") ?? "worker/.runs/desk-company/sector-sets.json");
const SNAPSHOT = path.resolve("public/reports/desk-snapshot.json");

if (!existsSync(SNAPSHOT)) throw new Error(`Sector sets: the desk snapshot not found at ${SNAPSHOT}; the desk file is kept`);
if (!existsSync(FACTS)) throw new Error(`Sector sets: the SEC companyfacts cache not found at ${FACTS} (is the D: drive away?); the desk file is kept`);
const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as DeskSnapshot;
const held: DeskCompany[] = [...snapshot.companies, ...(snapshot.others ?? [])];
if (!held.length) throw new Error("Sector sets: the snapshot lists no company; the desk file is kept");

const read = (cik: number, key: DeskSectorSetKey) => {
  const file = path.join(FACTS, `${cik}.json`);
  if (!existsSync(file)) return "no file of the company in the SEC companyfacts cache";
  const set = SECTOR_SETS[key];
  return sectorFigures(JSON.parse(readFileSync(file, "utf8")), { concepts: set.concepts, anchor: set.anchor }) ?? "no fiscal year under US GAAP in the company's SEC facts";
};

const companies: DeskSectorCompany[] = [];
const unread: DeskSectorSets["unread"] = [];
let byStatements = 0;
for (const company of held) {
  const named = sectorSetOf(company.industry);
  if (named) {
    const figures = read(company.cik, named);
    if (typeof figures === "string") unread.push({ cik: company.cik, ticker: company.ticker, set: named, why: figures });
    else companies.push({ cik: company.cik, ticker: company.ticker, set: named, ...figures });
    continue;
  }
  // a financial company of another industry that is a bank by its own statements
  if (company.sector !== "Financials") continue;
  const figures = read(company.cik, "bank");
  if (typeof figures === "string" || !isDepositFunded(figures)) continue;
  companies.push({ cik: company.cik, ticker: company.ticker, set: "bank", ...figures });
  byStatements++;
}
companies.sort((a, b) => a.ticker.localeCompare(b.ticker));
if (!companies.length) throw new Error("Sector sets: no company was read; the desk file is kept");
if (existsSync(OUT)) {
  const before = (JSON.parse(readFileSync(OUT, "utf8")) as DeskSectorSets).companies.length;
  if (companies.length < before * 0.9) throw new Error(`Sector sets: ${companies.length} companies read against ${before} in the desk's file; the desk file is kept`);
}

const file: DeskSectorSets = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION, rule: SECTOR_SETS_RULE, builtAt: new Date().toISOString(),
  source: "SEC companyfacts (each company's own XBRL facts, the nightly cache)", companies, unread,
};
writeJsonAtomic(OUT, file);
const counts = new Map<string, number>();
for (const company of companies) counts.set(company.set, (counts.get(company.set) ?? 0) + 1);
console.log(`[sector-sets] ${companies.length} companies (${[...counts].map(([set, count]) => `${set} ${count}`).join(", ")}; ${byStatements} banks by their own statements) · ${unread.length} not read${unread.length ? `: ${unread.map((row) => row.ticker).join(" ")}` : ""} · ${OUT}`);
