/**
 * The desk's regulatory capital file (rule rc1: worker/lib/fry9c.ts; research input, no production write and no
 * database write).
 *
 *   npx tsx scripts/build-desk-bank-capital.mts [--root <FR Y-9C folder>] [--facts <SEC companyfacts cache>] [--out <file>]
 *
 * 1. Lists the quarters: the Chicago Fed's CSV files (<root>/chicago-fed, each checked against the SHA-256 its
 *    download manifest recorded) before March 2021, the NIC's ZIP files (<root>/nic, downloaded by hand) from March
 *    2021 on. Every quarter from the first to the last must be there once.
 * 2. Reads the tax number (EIN) and the present and former names of every company of the Financials sector we hold
 *    from its SEC submissions, kept in <root>/sec-ein.json; a company not yet there is asked for once.
 * 3. Reads every quarter's Y-9C reports and links a filer to a company by the tax number, else by the name
 *    (worker/lib/fry9c.ts); every report of a linked filer is read.
 * 4. Checks each link on total assets: the reports' against the company's own balance sheets (SEC companyfacts) on
 *    the same days. A link whose median gap is over half a percent is dropped, with the reason; a single report more
 *    than 2% from the company's own is not read (First Hawaiian's holding company held Bank of the West until 2016).
 * 5. Writes worker/.runs/desk-company/bank-capital.json atomically.
 * The folder missing (it lives on D:, which may be away), a file whose hash changed, a missing quarter, no company
 * linked, or a count of linked companies that fell by a tenth stops the build and leaves the desk's file as it was.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskBankCapital, type DeskBankCapitalCompany, type DeskSectorSets } from "../contracts/desk-company";
import type { DeskSnapshot } from "../contracts/desk-snapshot";
import { secGet } from "../worker/lib/edgar";
import { BANK_CAPITAL_RULE, NIC_FROM, chicagoQuarter, nameKey, nicQuarter, normalizeEin, parseChicagoCsv, readNicZip, tableReports, type Y9cReport, type Y9cTable } from "../worker/lib/fry9c";
import { writeJsonAtomic } from "../worker/lib/json-file";

const readJsonFile = <T,>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T;

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const ROOT = path.resolve(arg("--root") ?? "D:/research/alpha-engine/fry9c");
const FACTS = path.resolve(arg("--facts") ?? "worker/cache/companyfacts");
const OUT = path.resolve(arg("--out") ?? "worker/.runs/desk-company/bank-capital.json");
const SNAPSHOT = path.resolve("public/reports/desk-snapshot.json");
const SECTOR_SETS = path.resolve("worker/.runs/desk-company/sector-sets.json");
const EINS = path.join(ROOT, "sec-ein.json");
/** A link holds when the report's total assets and the company's stand at most this far apart (the median over the common days). */
const ASSETS_APART = 0.005;
/** A report is not read where its total assets stand further than this from the company's own on the same day. */
const QUARTER_APART = 0.02;

if (!existsSync(ROOT)) throw new Error(`Bank capital: the FR Y-9C folder not found at ${ROOT} (is the D: drive away?); the desk file is kept`);
if (!arg("--root") && !/^d:/i.test(realpathSync(ROOT))) throw new Error("Bank capital: the FR Y-9C folder must resolve to D:");
for (const file of [SNAPSHOT, SECTOR_SETS]) if (!existsSync(file)) throw new Error(`Bank capital: ${file} not found; the desk file is kept`);
if (!existsSync(FACTS)) throw new Error(`Bank capital: the SEC companyfacts cache not found at ${FACTS}; the desk file is kept`);

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

// 1. the quarters and their files
interface Planned { end: string; file: string; from: "chicago-fed" | "nic" }
const chicagoDir = path.join(ROOT, "chicago-fed"), nicDir = path.join(ROOT, "nic");
const manifest = JSON.parse(readFileSync(path.join(chicagoDir, "manifest.json"), "utf8")) as { files: Record<string, { status: string; sha256: string }> };
const planned: Planned[] = [];
for (const name of readdirSync(chicagoDir)) {
  const end = chicagoQuarter(name);
  if (end && end < NIC_FROM) planned.push({ end, file: path.join(chicagoDir, name), from: "chicago-fed" });
}
for (const name of readdirSync(nicDir)) {
  const end = nicQuarter(name);
  if (end && end >= NIC_FROM) planned.push({ end, file: path.join(nicDir, name), from: "nic" });
}
planned.sort((a, b) => a.end.localeCompare(b.end));
if (!planned.length) throw new Error("Bank capital: no FR Y-9C file found; the desk file is kept");
const quarterEnds = (first: string, last: string) => {
  const out: string[] = [];
  for (let year = Number(first.slice(0, 4)); year <= Number(last.slice(0, 4)); year++) {
    for (const end of ["03-31", "06-30", "09-30", "12-31"]) { const date = `${year}-${end}`; if (date >= first && date <= last) out.push(date); }
  }
  return out;
};
const expected = quarterEnds(planned[0].end, planned.at(-1)!.end);
const ends = planned.map((entry) => entry.end);
if (ends.length !== new Set(ends).size || expected.join() !== ends.join()) {
  throw new Error(`Bank capital: the quarters are not continuous: missing ${expected.filter((end) => !ends.includes(end)).join(" ") || "none"}, twice ${ends.filter((end, index) => ends.indexOf(end) !== index).join(" ") || "none"}; the desk file is kept`);
}
if (!ends.includes(NIC_FROM)) throw new Error(`Bank capital: the NIC file of ${NIC_FROM} is missing; the desk file is kept`);

// 2. the tax numbers of the Financials companies we hold
const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as DeskSnapshot;
const held = [...snapshot.companies, ...(snapshot.others ?? [])].filter((company) => company.sector === "Financials");
const sectorSets = JSON.parse(readFileSync(SECTOR_SETS, "utf8")) as DeskSectorSets;
const banks = sectorSets.companies.filter((company) => company.set === "bank");
const wanted = new Map<number, string>();
for (const company of [...held, ...banks]) wanted.set(company.cik, company.ticker);

interface EinEntry { ein: string | null; name: string; formerNames: string[]; fetchedAt: string }
const eins: Record<string, EinEntry> = existsSync(EINS) ? readJsonFile<Record<string, EinEntry>>(EINS) : {};
let asked = 0;
for (const cik of wanted.keys()) {
  if (eins[cik]?.formerNames) continue;
  const submissions = await (await secGet(`https://data.sec.gov/submissions/CIK${String(cik).padStart(10, "0")}.json`)).json() as { ein?: unknown; name?: unknown; formerNames?: Array<{ name?: unknown }> };
  eins[cik] = {
    ein: normalizeEin(typeof submissions.ein === "string" ? submissions.ein : null),
    name: typeof submissions.name === "string" ? submissions.name : "",
    formerNames: (submissions.formerNames ?? []).flatMap((entry) => (typeof entry.name === "string" ? [entry.name] : [])),
    fetchedAt: new Date().toISOString(),
  };
  asked++;
}
if (asked) writeJsonAtomic(EINS, eins, true);
const byEin = new Map<string, number[]>();
for (const cik of wanted.keys()) {
  const ein = eins[cik]?.ein;
  if (ein) byEin.set(ein, [...(byEin.get(ein) ?? []), cik]);
}
for (const [ein, ciks] of byEin) if (ciks.length > 1) throw new Error(`Bank capital: the tax number ${ein} belongs to ${ciks.length} companies (${ciks.join(", ")}); the desk file is kept`);

// 3. every Y-9C report of every quarter
const files: DeskBankCapital["files"] = [];
const all: Y9cReport[] = [];
for (const entry of planned) {
  const bytes = readFileSync(entry.file);
  const hash = sha256(bytes), name = path.basename(entry.file);
  if (entry.from === "chicago-fed") {
    const recorded = manifest.files[name];
    if (!recorded || recorded.status !== "ok" || recorded.sha256 !== hash) throw new Error(`Bank capital: ${name} does not match its download manifest; the desk file is kept`);
  }
  const table: Y9cTable = entry.from === "nic" ? readNicZip(bytes, name) : parseChicagoCsv(bytes.toString("latin1"), name);
  all.push(...tableReports(table, entry.end, name));
  files.push({ end: entry.end, file: name, sha256: hash, from: entry.from });
}
const byRssd = new Map<number, Y9cReport[]>();
for (const report of all) byRssd.set(report.quarter.rssd, [...(byRssd.get(report.quarter.rssd) ?? []), report]);

/** The filers linked to a company: by its tax number in any quarter, else by its present or former name at SEC. */
const linkOf = (cik: number): { rssds: Set<number>; by: DeskBankCapitalCompany["linkedBy"] } | null => {
  const entry = eins[cik];
  const byTax = new Set(all.filter((report) => entry?.ein && report.ein === entry.ein).map((report) => report.quarter.rssd));
  if (byTax.size) return { rssds: byTax, by: "taxNumber" };
  const names = new Set([entry?.name ?? "", ...(entry?.formerNames ?? [])].filter(Boolean).map(nameKey));
  const byName = new Set(all.filter((report) => names.has(nameKey(report.name))).map((report) => report.quarter.rssd));
  return byName.size ? { rssds: byName, by: "name" } : null;
};

// 4. the check on total assets
const ownAssets = (cik: number): Map<string, number[]> => {
  const out = new Map<string, number[]>();
  const file = path.join(FACTS, `${cik}.json`);
  if (!existsSync(file)) return out;
  const rows = (JSON.parse(readFileSync(file, "utf8")) as { facts?: { "us-gaap"?: { Assets?: { units?: { USD?: Array<{ end?: string; val?: number; form?: string }> } } } } }).facts?.["us-gaap"]?.Assets?.units?.USD ?? [];
  for (const row of rows) {
    if (typeof row.end !== "string" || typeof row.val !== "number" || !/^(10-K|10-Q)/.test(row.form ?? "")) continue;
    out.set(row.end, [...(out.get(row.end) ?? []), row.val]);
  }
  return out;
};
const median = (values: number[]) => { const sorted = [...values].sort((a, b) => a - b); const middle = sorted.length >> 1; return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2; };

const companies: DeskBankCapitalCompany[] = [];
const unread: DeskBankCapital["unread"] = [];
const dropped: string[] = [];
const twice: string[] = [];
const checks: string[] = [];
const bankCiks = new Set(banks.map((company) => company.cik));
const first = planned[0].end, last = planned.at(-1)!.end;
for (const [cik, ticker] of [...wanted].sort((a, b) => a[1].localeCompare(b[1]))) {
  const link = linkOf(cik);
  if (!link) {
    if (!bankCiks.has(cik)) continue;
    const ein = eins[cik]?.ein;
    unread.push({ cik, ticker, why: `no FR Y-9C report from ${first} to ${last} carries the company's ${ein ? `tax number (${ein.slice(0, 2)}-${ein.slice(2)}) or its` : ""} name at SEC${ein ? "" : " (SEC gives no tax number for it)"}: it files no holding company report with the Federal Reserve` });
    continue;
  }
  // every report of the linked filers; two in one quarter: neither is read
  const found = [...link.rssds].flatMap((rssd) => byRssd.get(rssd) ?? []);
  const perQuarter = new Map<string, Y9cReport[]>();
  for (const report of found) perQuarter.set(report.quarter.end, [...(perQuarter.get(report.quarter.end) ?? []), report]);
  const kept = [...perQuarter.values()].filter((reports) => {
    if (reports.length > 1) twice.push(`${ticker} ${reports[0].quarter.end}`);
    return reports.length === 1;
  }).map((reports) => reports[0]);
  const reported = kept.map((report) => report.quarter).sort((a, b) => a.end.localeCompare(b.end));
  const own = ownAssets(cik);
  const gapAt = new Map(reported.flatMap((quarter) => {
    const filed = own.get(quarter.end);
    return filed ? [[quarter.end, Math.min(...filed.map((value) => Math.abs(value - quarter.assets) / Math.abs(value)))] as const] : [];
  }));
  const gaps = [...gapAt.values()];
  const gap = gaps.length ? median(gaps) : null;
  // a quarter whose report describes another perimeter than the company's own balance sheet is not read
  const apart = reported.filter((quarter) => (gapAt.get(quarter.end) ?? 0) > QUARTER_APART).map((quarter) => quarter.end);
  const quarters = reported.filter((quarter) => !apart.includes(quarter.end));
  checks.push(`${ticker} ${link.by === "name" ? "(by name) " : ""}${link.rssds.size > 1 ? `${link.rssds.size} filers ` : ""}${reported[0]?.end.slice(0, 7)}..${reported.at(-1)?.end.slice(0, 7)} ${reported.length}q ${gaps.length}d ${gap === null ? "-" : `${(gap * 100).toFixed(2)}%/${(Math.max(...gaps) * 100).toFixed(1)}%`}${apart.length ? ` apart ${apart.join(",")}` : ""}`);
  if (!quarters.length || gap === null || gap > ASSETS_APART) {
    const why = gap === null
      ? "the company's balance sheets give no total assets on a day its FR Y-9C reports, so the link cannot be checked"
      : `the total assets of the FR Y-9C linked to the company stand ${(gap * 100).toFixed(1)}% from the company's own (the median over ${gaps.length} days): the report is not read as the company's`;
    if (bankCiks.has(cik)) unread.push({ cik, ticker, why });
    dropped.push(`${ticker}: ${why}`);
    continue;
  }
  const latest = kept.reduce((a, b) => (b.quarter.end > a.quarter.end ? b : a));
  companies.push({ cik, ticker, name: latest.name, rssd: latest.quarter.rssd, linkedBy: link.by, quarters, apart });
}
if (!companies.some((company) => bankCiks.has(company.cik))) throw new Error("Bank capital: no company of the bank set was linked; the desk file is kept");
if (existsSync(OUT)) {
  const before = readJsonFile<DeskBankCapital>(OUT).companies.length;
  if (companies.length < before * 0.9) throw new Error(`Bank capital: ${companies.length} companies linked against ${before} in the desk's file; the desk file is kept`);
}

const file: DeskBankCapital = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION, rule: BANK_CAPITAL_RULE, builtAt: new Date().toISOString(),
  source: `the Federal Reserve's FR Y-9C bulk files: the Chicago Fed's copy to ${planned.filter((entry) => entry.from === "chicago-fed").at(-1)?.end ?? "-"}, the National Information Center's from ${NIC_FROM} to ${last}`,
  files, companies, unread,
};
writeJsonAtomic(OUT, file);
console.log(`[bank-capital] ${files.length} quarters ${first}..${last} · ${companies.length} companies linked (${companies.filter((company) => bankCiks.has(company.cik)).length} of the bank set's ${banks.length}) · ${asked} tax numbers asked of SEC`);
console.log(`[bank-capital] checks (quarters, days compared, median assets gap): ${checks.join(" · ")}`);
if (twice.length) console.log(`[bank-capital] two reports under one tax number, not read: ${twice.join(", ")}`);
if (dropped.length) console.log(`[bank-capital] links dropped: ${dropped.join(" | ")}`);
if (unread.length) console.log(`[bank-capital] bank set companies without capital: ${unread.map((row) => `${row.ticker} (${row.why})`).join(" | ")}`);
console.log(`[bank-capital] ${OUT}`);
