/**
 * The XBRL instance of each held company's latest 10-K, for the maturity tables SEC's companyfacts leaves out (rule
 * rf2, worker/lib/debt-filing-facts.ts): companyfacts keeps only facts without dimensions, and many companies tag the
 * table on one (Gilead: LongtermDebtTypeAxis = SeniorNotesMember).
 *
 *   npx tsx worker/debt-filings-fetch.mts [--root D:/research/alpha-engine/debt/filings] [--facts worker/cache/companyfacts] [--only CIK,CIK] [--dry-run]
 *
 * Which filings: every company of the desk snapshot (`companies` and `others`) whose companyfacts document has a 10-K
 * balance sheet but no maturity table at its date; the filing is the 10-K that first reported that balance sheet.
 * A filing already stored with the same accession and extractor version is not fetched again. Per filing:
 * `<cik>/<accession>/instance.xml.gz` (the raw instance), `facts.json` (the extracted facts, the instance's SHA-256) and
 * one line in `manifest.json`. Two requests to SEC per filing through the main SEC client (fair-access pacing). A
 * filing that fails is tried twice more, then listed in `todo.json` and skipped. The root must be on D:.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import type { DeskSnapshot } from "../contracts/desk-snapshot";
import { DEBT_FILING_FACTS_VERSION, filingFacts, instanceDocument, type DebtFilingRecord, type FilingFact } from "./lib/debt-filing-facts";
import { debtMaturities, latestAnnualFiling } from "./lib/debt-maturities";
import { fetchDoc, listFilingDocs } from "./lib/edgar";
import { writeJsonAtomic } from "./lib/json-file";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const ROOT = path.resolve(arg("--root") ?? "D:/research/alpha-engine/debt/filings");
const FACTS = path.resolve(arg("--facts") ?? "worker/cache/companyfacts");
const SNAPSHOT = path.resolve("public/reports/desk-snapshot.json");
const only = arg("--only")?.split(",").map(Number) ?? null;
const dryRun = process.argv.includes("--dry-run");
const ATTEMPTS = 3;

if (!/^d:/i.test(ROOT)) throw new Error(`The archive must stay on D: (${ROOT})`);
if (!existsSync("D:/research/alpha-engine")) throw new Error("D:/research/alpha-engine is not reachable (is the D: drive away?); nothing was fetched");
if (!existsSync(FACTS)) throw new Error(`The companyfacts cache is missing at ${FACTS}; nothing was fetched`);
if (!existsSync(SNAPSHOT)) throw new Error(`The desk snapshot is missing at ${SNAPSHOT}; nothing was fetched`);
mkdirSync(ROOT, { recursive: true });
if (!/^d:/i.test(realpathSync(ROOT))) throw new Error("The archive's real path must stay on D:");

const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as DeskSnapshot;
const held = [...snapshot.companies, ...(snapshot.others ?? [])].filter((company) => !only || only.includes(company.cik));
const MANIFEST = path.join(ROOT, "manifest.json");
const manifest = new Map<number, DebtFilingRecord>(existsSync(MANIFEST) ? (JSON.parse(readFileSync(MANIFEST, "utf8")) as { filings: DebtFilingRecord[] }).filings.map((record) => [record.cik, record]) : []);

const wanted: { cik: number; ticker: string; accession: string; form: string; end: string; filed: string }[] = [];
for (const company of held) {
  const file = path.join(FACTS, `${company.cik}.json`);
  if (!existsSync(file)) continue;
  const document: unknown = JSON.parse(readFileSync(file, "utf8"));
  if (typeof debtMaturities(document) !== "string") continue;
  const filing = latestAnnualFiling(document);
  if (!filing) continue;
  const known = manifest.get(company.cik);
  if (known && known.accession === filing.accession && known.version === DEBT_FILING_FACTS_VERSION && existsSync(path.join(ROOT, String(company.cik), filing.accession, "facts.json"))) continue;
  wanted.push({ cik: company.cik, ticker: company.ticker, ...filing });
}
console.log(`[debt-filings] ${held.length} companies held; ${wanted.length} filings to fetch (${manifest.size} stored)`);
if (dryRun) {
  for (const item of wanted.slice(0, 20)) console.log(`  ${item.ticker} ${item.accession} ${item.form} ${item.end}`);
  process.exit(0);
}

const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const writeAtomic = (file: string, data: string | Buffer) => { const temp = `${file}.${process.pid}.tmp`; writeFileSync(temp, data); renameSync(temp, file); };
const todo: { cik: number; ticker: string; accession: string; error: string }[] = [];
const saveManifest = () => writeJsonAtomic(MANIFEST, { version: DEBT_FILING_FACTS_VERSION, updatedAt: new Date().toISOString(), filings: [...manifest.values()].sort((a, b) => a.cik - b.cik) });
let done = 0;
for (const item of wanted) {
  let lastError = "";
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      const files = await listFilingDocs(item.cik, item.accession);
      const instance = instanceDocument(files);
      if (!instance) throw new Error("the filing lists no XBRL instance");
      const xml = await fetchDoc(item.cik, item.accession, instance);
      const facts: FilingFact[] = filingFacts(xml);
      const folder = path.join(ROOT, String(item.cik), item.accession);
      mkdirSync(folder, { recursive: true });
      const hash = sha256(xml);
      writeAtomic(path.join(folder, "instance.xml.gz"), gzipSync(xml));
      writeJsonAtomic(path.join(folder, "facts.json"), { version: DEBT_FILING_FACTS_VERSION, cik: item.cik, accession: item.accession, end: item.end, instance, sha256: hash, facts });
      manifest.set(item.cik, { cik: item.cik, ticker: item.ticker, accession: item.accession, form: item.form, end: item.end, filed: item.filed, instance, sha256: hash, bytes: Buffer.byteLength(xml), facts: facts.length, version: DEBT_FILING_FACTS_VERSION, fetchedAt: new Date().toISOString() });
      lastError = "";
      break;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
  }
  if (lastError) todo.push({ cik: item.cik, ticker: item.ticker, accession: item.accession, error: lastError.slice(0, 300) });
  done += 1;
  if (done % 25 === 0) { saveManifest(); console.log(`[debt-filings] ${done} of ${wanted.length} (${todo.length} to do)`); }
}
saveManifest();
writeJsonAtomic(path.join(ROOT, "todo.json"), { updatedAt: new Date().toISOString(), todo });
console.log(`[debt-filings] fetched ${wanted.length - todo.length} of ${wanted.length}; ${todo.length} to do; ${manifest.size} filings stored`);
