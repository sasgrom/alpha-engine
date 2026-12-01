/**
 * Builds the sectors of the Russell 1000 companies outside the S&P 500, which the desk shows for them (`others` in
 * desk-snapshot.json). Sources per company, in order (worker/lib/russell-sectors.ts):
 *   1. the GICS sector and sub-industry in Wikipedia's S&P 400 list (worker/sp400-gics-list.mts), when the listed name
 *      matches the company's;
 *   2. otherwise Yahoo's profile sector mapped to GICS's eleven, with three industry rules, and Yahoo's industry
 *      (worker/yahoo-sector-profiles.mts; the map and the rules in worker/lib/yahoo-sector-profiles.ts).
 * A company with neither gets no sector here, and the desk keeps the Russell panel's SIC-mapped sector.
 * Yahoo's mapping is checked wherever GICS is known: the S&P 500 snapshot and the Russell companies in the S&P 400 list;
 * the panel's SIC-mapped sectors are measured on the same companies for comparison.
 * Read-only on every input. Writes D:/research/alpha-engine/sectors/russell-sectors/<stamp>/ and, with --publish when
 * every gate passes, the pointer D:/research/alpha-engine/sectors/russell-sectors/current.json that the desk reads.
 *
 *   npx tsx scripts/build-russell-sectors.mts [--profiles <yahoo-profiles folder>] [--sp400 <sp400-wikipedia folder>] [--publish]
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GICS_SNAPSHOT_AS_OF, GICS_SP500 } from "../api/services/gics-snapshot";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { russellSectorRows, type ProfileEvidence, type RussellSectorPointer, type RussellUniverseRow } from "../worker/lib/russell-sectors";
import { normalizeListSymbol, readConstituentsTable, type IndexListRow } from "../worker/lib/wikipedia-constituents";
import { mappingAgreement, readYahooAssetProfile, safeProfileTicker, YAHOO_INDUSTRY_TO_GICS, YAHOO_SECTOR_TO_GICS, type MappingCheckRow } from "../worker/lib/yahoo-sector-profiles";

const ROOT = "D:/research/alpha-engine/sectors";
const POINTER = `${ROOT}/russell-sectors/current.json`;
const UNIVERSE = path.resolve("worker/research-universe-r1000-current.json");
const PANEL_POINTER = "D:/research/alpha-engine/engine/r1000-panel/current.json";
// floors that a broken fetch or a changed Yahoo taxonomy would break; measured 2026-12-01: 96.8% and 92.0%
const MIN_SP500_AGREEMENT = 0.94;
const MIN_SP400_AGREEMENT = 0.88;

const arg = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : null; };
const publish = process.argv.includes("--publish");
const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const readJson = (file: string): any => JSON.parse(readFileSync(file, "utf8"));
const here = fileURLToPath(import.meta.url);
const codeHash = sha256(["worker/lib/russell-sectors.ts", "worker/lib/wikipedia-constituents.ts", "worker/lib/yahoo-sector-profiles.ts"]
  .map((file) => readFileSync(path.resolve(file), "utf8")).concat(readFileSync(here, "utf8")).join("\n")).slice(0, 12);

/** The newest dated folder under a root whose manifest has one of the given statuses. */
function newestFolder(root: string, statuses: string[]): string {
  const folders = existsSync(root) ? readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory() && /^\d{8}T\d{6}Z$/.test(entry.name)).map((entry) => entry.name).sort().reverse() : [];
  for (const name of folders) {
    const manifest = path.join(root, name, "manifest.json");
    if (existsSync(manifest) && statuses.includes(readJson(manifest).status)) return path.join(root, name);
  }
  throw new Error(`No usable folder under ${root} (manifest status ${statuses.join(" or ")})`);
}

const failures: string[] = [];

// --- Yahoo profiles: every saved answer, checked against the hash its run recorded ------------------------------------
const profilesDir = path.resolve(arg("--profiles") ?? newestFolder(`${ROOT}/yahoo-profiles`, ["complete", "partial"]));
const profilesManifestFile = path.join(profilesDir, "manifest.json");
const profilesManifest = readJson(profilesManifestFile);
const profiles = new Map<string, ProfileEvidence>();
let hashMismatches = 0;
for (const result of profilesManifest.results as Array<{ ticker: string; status: string; sha256?: string }>) {
  if (result.status !== "ok" && result.status !== "resumed") continue;
  // the raw file by its ticker inside this folder, named as the collector names it (never a path from the manifest)
  const file = path.join(profilesDir, "raw", `${safeProfileTicker(result.ticker)}.json`);
  const bytes = readFileSync(file);
  if (sha256(bytes) !== result.sha256) { hashMismatches++; failures.push(`Yahoo raw file ${result.ticker} does not match its recorded hash`); continue; }
  profiles.set(normalizeListSymbol(result.ticker), { ticker: result.ticker, sha256: result.sha256!, ...readYahooAssetProfile(JSON.parse(bytes.toString("utf8"))) });
}
const profilesTodo = (profilesManifest.results as Array<{ ticker: string; status: string; scope: string; error?: string }>).filter((row) => row.status === "todo");

// --- the S&P 400 list -------------------------------------------------------------------------------------------------
const sp400Dir = path.resolve(arg("--sp400") ?? newestFolder(`${ROOT}/sp400-wikipedia`, ["complete"]));
const sp400Manifest = readJson(path.join(sp400Dir, "manifest.json"));
const pageBytes = readFileSync(path.join(sp400Dir, "page.html"));
if (sha256(pageBytes) !== sp400Manifest.sha256) failures.push("The S&P 400 page does not match its recorded hash");
const sp400Rows = readConstituentsTable(pageBytes.toString("utf8"));
if (sp400Rows.length < 380 || sp400Rows.length > 420) failures.push(`The S&P 400 list has ${sp400Rows.length} rows, expected about 400`);
const sp400 = new Map<string, IndexListRow>(sp400Rows.map((row) => [normalizeListSymbol(row.symbol), row]));

// --- the companies ----------------------------------------------------------------------------------------------------
const universeBytes = readFileSync(UNIVERSE);
const universe = JSON.parse(universeBytes.toString("utf8")) as RussellUniverseRow[];
const sp500Ciks = new Set(GICS_SP500.map((row) => row.cik));
const rows = russellSectorRows(universe, sp500Ciks, sp400, profiles);
const counts = {
  companies: rows.length,
  sp400: rows.filter((row) => row.source === "sp400").length,
  yahoo: rows.filter((row) => row.source === "yahoo").length,
  yahooByIndustryRule: rows.filter((row) => row.source === "yahoo" && row.yahoo?.rule === "industry").length,
  none: rows.filter((row) => row.source === null).length,
  review: rows.filter((row) => row.review.length).length,
};

// --- checks where GICS is known -----------------------------------------------------------------------------------------
const sp500Check: MappingCheckRow[] = [];
const sp500Seen = new Set<number>();
for (const entry of GICS_SP500) {
  const profile = profiles.get(normalizeListSymbol(entry.ticker));
  if (!profile || sp500Seen.has(entry.cik)) continue;
  sp500Seen.add(entry.cik);
  sp500Check.push({ ticker: entry.ticker, gicsSector: entry.sector, profile });
}
const sp500Missing = [...new Set(GICS_SP500.map((entry) => entry.cik))].filter((cik) => !sp500Seen.has(cik))
  .map((cik) => GICS_SP500.find((entry) => entry.cik === cik)!.ticker);
const sp400Check: MappingCheckRow[] = rows.filter((row) => row.source === "sp400" && row.yahoo)
  .map((row) => ({ ticker: row.ticker, gicsSector: row.sp400!.gicsSector, profile: row.yahoo! }));
const sp500Agreement = mappingAgreement(sp500Check);
const sp400Agreement = mappingAgreement(sp400Check);

// the panel's SIC-mapped sectors on the same S&P 400 companies, for comparison
let sic: { panel: string; compared: number; agree: number; agreement: number | null } | null = null;
if (existsSync(PANEL_POINTER)) {
  const panel = String(readJson(PANEL_POINTER).panel ?? "");
  const entities = readJson(path.join(panel, "entities.json")) as Array<{ cik: number | null; sector?: string | null }>;
  const panelSector = new Map(entities.filter((entity) => entity.cik).map((entity) => [Number(entity.cik), entity.sector ?? null]));
  const compared = rows.filter((row) => row.source === "sp400" && panelSector.get(row.cik));
  const agree = compared.filter((row) => panelSector.get(row.cik) === row.sp400!.gicsSector).length;
  sic = { panel, compared: compared.length, agree, agreement: compared.length ? agree / compared.length : null };
}

// --- gates ------------------------------------------------------------------------------------------------------------
const maxWithout = Math.max(2, Math.floor(rows.length * 0.01));
const ruleChecks = Object.keys(YAHOO_INDUSTRY_TO_GICS).map((industry) => {
  const confirmed = [...sp500Agreement.rules[industry].confirmed, ...sp400Agreement.rules[industry].confirmed];
  const contradicted = [...sp500Agreement.rules[industry].contradicted, ...sp400Agreement.rules[industry].contradicted];
  return { industry, sector: YAHOO_INDUSTRY_TO_GICS[industry], confirmed, contradicted };
});
const gates = {
  hashes: { pass: hashMismatches === 0 && sha256(pageBytes) === sp400Manifest.sha256, yahooMismatches: hashMismatches },
  listSize: { pass: sp400Rows.length >= 380 && sp400Rows.length <= 420, rows: sp400Rows.length },
  coverage: { pass: counts.none <= maxWithout, without: counts.none, allowed: maxWithout },
  sp500Agreement: { pass: (sp500Agreement.agreement ?? 0) >= MIN_SP500_AGREEMENT, value: sp500Agreement.agreement, floor: MIN_SP500_AGREEMENT },
  sp400Agreement: { pass: (sp400Agreement.agreement ?? 0) >= MIN_SP400_AGREEMENT, value: sp400Agreement.agreement, floor: MIN_SP400_AGREEMENT },
  industryRules: { pass: ruleChecks.every((rule) => rule.confirmed.length > 0 && rule.contradicted.length === 0), rules: ruleChecks },
};
for (const [name, gate] of Object.entries(gates)) if (!gate.pass) failures.push(`gate ${name} failed: ${JSON.stringify(gate).slice(0, 300)}`);
const passed = Object.values(gates).every((gate) => gate.pass);

// --- outputs ----------------------------------------------------------------------------------------------------------
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const out = path.resolve(`${ROOT}/russell-sectors/${stamp}`);
mkdirSync(out, { recursive: true });
if (process.platform === "win32" && !/^d:/i.test(realpathSync(out))) throw new Error("The Russell sector build must resolve to D:");
const generatedAt = new Date().toISOString();
const inputs = {
  profiles: { folder: profilesDir, manifestSha256: sha256(readFileSync(profilesManifestFile)), answers: profiles.size, todo: profilesTodo.map((row) => row.ticker) },
  sp400: { folder: sp400Dir, page: path.join(sp400Dir, "page.html"), sha256: sp400Manifest.sha256, fetchedAt: sp400Manifest.fetchedAt, source: sp400Manifest.source, rows: sp400Rows.length },
  universe: { file: UNIVERSE, sha256: sha256(universeBytes), rows: universe.length },
  gicsSnapshot: { file: "api/services/gics-snapshot.ts", asOf: GICS_SNAPSHOT_AS_OF, sha256: sha256(readFileSync(path.resolve("api/services/gics-snapshot.ts"))) },
  panel: sic?.panel ?? null,
};
const sectorsFile = path.join(out, "sectors.json");
writeJsonAtomic(sectorsFile, { schemaVersion: 1, generatedAt, codeHash, inputs, sectorMap: YAHOO_SECTOR_TO_GICS, industryRules: YAHOO_INDUSTRY_TO_GICS, counts, rows }, true);
const validation = { schemaVersion: 1, generatedAt, sp500: { ...sp500Agreement, missingProfiles: sp500Missing }, sp400Russell: sp400Agreement, sicOnSp400Russell: sic };
writeJsonAtomic(path.join(out, "validation.json"), validation, true);

const pct = (value: number | null | undefined) => (value === null || value === undefined ? "n/a" : `${(100 * value).toFixed(1)}%`);
const disagreementLines = (list: typeof sp500Agreement.disagreements) => list.map((row) => `| ${row.ticker} | ${row.gicsSector} | ${row.mappedSector} | ${row.yahooSector} / ${row.yahooIndustry} |`);
const review = [
  "# Russell 1000 sectors outside the S&P 500", "",
  `Built ${generatedAt} (code ${codeHash}). Gates: ${passed ? "all passed" : "FAILED"}.`, "",
  "## Sources", "",
  "| Source | Companies |", "|---|---|",
  `| GICS from the S&P 400 list | ${counts.sp400} |`,
  `| Yahoo, mapped to GICS (of them by an industry rule: ${counts.yahooByIndustryRule}) | ${counts.yahoo} |`,
  `| None (the desk keeps the SIC-mapped sector) | ${counts.none} |`,
  `| **All** | **${counts.companies}** |`, "",
  "## How well each method matches GICS", "",
  "| Method | S&P 500 | Russell companies in the S&P 400 list |", "|---|---|---|",
  `| SEC industry code (SIC) map of the Russell panel | 78.2% (K26, 388 of 496) | ${pct(sic?.agreement)} (${sic?.agree ?? "?"} of ${sic?.compared ?? "?"}) |`,
  `| Yahoo, sector map and industry rules | ${pct(sp500Agreement.agreement)} (${sp500Agreement.agree} of ${sp500Agreement.eligible}) | ${pct(sp400Agreement.agreement)} (${sp400Agreement.agree} of ${sp400Agreement.eligible}) |`, "",
  "## Industry rules", "",
  "| Yahoo industry | GICS sector | Confirmed | Contradicted |", "|---|---|---|---|",
  ...ruleChecks.map((rule) => `| ${rule.industry} | ${rule.sector} | ${rule.confirmed.join(", ") || "none"} | ${rule.contradicted.join(", ") || "none"} |`), "",
  "## Yahoo against GICS: the S&P 500", "",
  "| Ticker | GICS | Yahoo mapped | Yahoo sector / industry |", "|---|---|---|---|", ...disagreementLines(sp500Agreement.disagreements), "",
  `No Yahoo profile: ${sp500Missing.join(", ") || "none"}.`, "",
  "## Yahoo against GICS: Russell companies in the S&P 400 list (the list's sector is used for them)", "",
  "| Ticker | GICS | Yahoo mapped | Yahoo sector / industry |", "|---|---|---|---|", ...disagreementLines(sp400Agreement.disagreements), "",
  "## For review", "",
  ...(rows.filter((row) => row.review.length).map((row) => `- ${row.ticker} (CIK ${row.cik}): ${row.review.join("; ")}`)), "",
  `Yahoo todo (no profile after three attempts): ${profilesTodo.map((row) => `${row.ticker} (${row.scope})`).join(", ") || "none"}.`, "",
  ...(failures.length ? ["## Failures", "", ...failures.map((failure) => `- ${failure}`), ""] : []),
];
writeFileSync(path.join(out, "review.md"), review.join("\n"));
const sectorsSha = sha256(readFileSync(sectorsFile));
const manifest = { schemaVersion: 1, status: passed ? "passed" : "failed", generatedAt, codeHash, inputs, counts, gates, failures,
  outputs: { sectors: { file: sectorsFile, sha256: sectorsSha }, validation: path.join(out, "validation.json"), review: path.join(out, "review.md") },
  published: false, productionWrite: false, databaseWrite: false };
if (publish && passed) {
  const pointer: RussellSectorPointer = { schemaVersion: 1, updatedAt: generatedAt, build: out, sectorsFile, sha256: sectorsSha, companies: rows.length };
  writeJsonAtomic(POINTER, pointer, true);
  manifest.published = true;
}
writeJsonAtomic(path.join(out, "manifest.json"), manifest, true);
console.log(`[russell-sectors] ${JSON.stringify({ out, status: manifest.status, published: manifest.published, counts, sp500: pct(sp500Agreement.agreement), sp400Russell: pct(sp400Agreement.agreement), sic: pct(sic?.agreement), failures })}`);
if (!passed) process.exit(1);
