/**
 * Saves Wikipedia's "List of S&P 400 companies" page to D: with a manifest: the GICS sector and sub-industry of each
 * S&P MidCap 400 member, the same kind of source as the S&P 500 snapshot (api/services/gics-snapshot.ts). Most Russell
 * 1000 companies outside the S&P 500 are members, so scripts/build-russell-sectors.mts takes their GICS sector from
 * here. One request with a generic client name; the page is kept even when it does not parse, for diagnosis.
 * No database write.
 *
 *   npx tsx worker/sp400-gics-list.mts [--out D:/research/alpha-engine/sectors/sp400-wikipedia/<stamp>]
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeJsonAtomic } from "./lib/json-file";
import { readConstituentsTable } from "./lib/wikipedia-constituents";

const URL = "https://en.wikipedia.org/wiki/List_of_S%26P_400_companies";
const arg = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : null; };
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const output = path.resolve(arg("--out") ?? `D:/research/alpha-engine/sectors/sp400-wikipedia/${stamp}`);
if (process.platform === "win32" && !/^d:/i.test(output)) throw new Error("The S&P 400 list archive must stay on D:");
mkdirSync(output, { recursive: true });
if (process.platform === "win32" && !/^d:/i.test(realpathSync(output))) throw new Error("The S&P 400 list archive must resolve to D:");

const codeHash = createHash("sha256")
  .update([fileURLToPath(import.meta.url), path.resolve("worker/lib/wikipedia-constituents.ts")].map((file) => readFileSync(file, "utf8")).join("\n"))
  .digest("hex").slice(0, 12);
const fetchedAt = new Date().toISOString();
const response = await fetch(URL, { headers: { "User-Agent": "alpha-research-sector-check/1.0", Accept: "text/html" } });
const page = await response.text();
const pageFile = path.join(output, "page.html");
const temporary = `${pageFile}.${process.pid}.tmp`;
try {
  writeFileSync(temporary, page, { flag: "wx" });
  renameSync(temporary, pageFile);
} finally {
  rmSync(temporary, { force: true });
}
const sha256 = createHash("sha256").update(page).digest("hex");
const manifest: Record<string, unknown> = {
  schemaVersion: 1, source: URL, fetchedAt, httpStatus: response.status, bytes: Buffer.byteLength(page), sha256, codeHash,
  page: pageFile, productionWrite: false, databaseWrite: false,
};
let failure: string | null = response.ok ? null : `HTTP ${response.status}`;
if (!failure) {
  try {
    const rows = readConstituentsTable(page);
    const sectors: Record<string, number> = {};
    for (const row of rows) sectors[row.gicsSector] = (sectors[row.gicsSector] ?? 0) + 1;
    Object.assign(manifest, { rows: rows.length, sectors });
    // the index has 400 members; a count far from it means the page or the table changed
    if (rows.length < 380 || rows.length > 420) failure = `the table has ${rows.length} rows, expected about 400`;
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error);
  }
}
manifest.status = failure ? "failed" : "complete";
manifest.error = failure;
writeJsonAtomic(path.join(output, "manifest.json"), manifest, true);
console.log(`[sp400-gics-list] ${JSON.stringify({ output, status: manifest.status, rows: manifest.rows ?? null, sha256, error: failure })}`);
if (failure) process.exit(1);
