// Broken IPv6 egress (Boot Camp / some ISPs) hangs Node's fetch — force IPv4 first.
import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
/**
 * SEC filings of the linked companies (owner, 2026-12-01: "full stack of facts so that we dont have to come back to
 * partial filled company"). A linked company is one a company's outlook names as a driver and that is outside our
 * universes: a foreign supplier or customer that files 6-K and 20-F, which the main filing fetcher does not take.
 *
 *   npx tsx worker/linked-filings-fetch.mts [--only TICKER] [--from YYYY-MM-DD] [--limit N]
 *
 * For every company of worker/research-universe-linked.json:
 *   - the list of ALL its filings (every form) is kept in the manifest;
 *   - for its listed forms (and their amendments) every text document of the filing is saved: the primary document
 *     and the exhibits (a 6-K's content is in its exhibits). PDFs, images and archives are listed, not downloaded.
 * D:/research/alpha-engine/linked/edgar/<cik>/manifest.json and <cik>/<accession>/<document>.
 * Resumable: a saved document is never fetched again. A filing that fails gets two more tries on later runs, then
 * stays recorded as failed and is skipped (the collector skip rule). Every SEC request goes through the shared
 * rate-limited client (worker/lib/edgar.ts).
 */
import "dotenv/config";
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fetchDoc, listFilingDocs, listFilings } from "./lib/edgar";
import { writeJsonAtomic } from "./lib/json-file";
import { documentKind, pickDocuments, type LinkedCompany, type LinkedFiling, type LinkedManifest } from "./lib/linked-filings";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const only = arg("--only")?.toUpperCase() ?? null;
const from = arg("--from") ?? "2006-01-01";
const limit = Number(arg("--limit") ?? 0);
if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) throw new Error("--from must be YYYY-MM-DD");

const archive = "D:/research/alpha-engine";
if (!existsSync(archive) || !/^d:/i.test(realpathSync(archive))) throw new Error("The research archive on D: is not reachable; nothing was fetched");
const root = path.join(archive, "linked", "edgar");
const universe = (JSON.parse(readFileSync(path.resolve(import.meta.dirname, "research-universe-linked.json"), "utf8")) as LinkedCompany[]).filter((company) => !only || company.ticker === only);
if (!universe.length) throw new Error(only ? `No linked company ${only}` : "The linked universe is empty");

const everyForm = { has: () => true } as unknown as Set<string>;
const summary: Record<string, unknown>[] = [];
for (const company of universe) {
  const dir = path.join(root, String(company.cik));
  mkdirSync(dir, { recursive: true });
  const manifestFile = path.join(dir, "manifest.json");
  const previous = existsSync(manifestFile) ? (JSON.parse(readFileSync(manifestFile, "utf8")) as LinkedManifest) : null;
  const known = new Map((previous?.filings ?? []).map((filing) => [filing.accessionNo, filing]));
  const listed = (await listFilings(company.cik, everyForm)).sort((a, b) => a.eventTs.localeCompare(b.eventTs));
  const wanted = new Set(company.forms.flatMap((form) => [form, `${form}/A`]));
  const filings: LinkedFiling[] = listed.map((row) => known.get(row.accessionNo) ?? { ...row, wanted: wanted.has(row.form) && row.filingDate >= from, docs: [], complete: false, attempts: 0 });
  // a wider --from or a new form on a later run widens what is wanted; it never narrows it
  for (const filing of filings) if (wanted.has(filing.form) && filing.filingDate >= from) filing.wanted = true;
  const manifest: LinkedManifest = { schemaVersion: 1, cik: company.cik, ticker: company.ticker, name: company.name, updatedAt: new Date().toISOString(), filings };
  const todo = filings.filter((filing) => filing.wanted && !filing.complete && filing.attempts < 3);
  let fetched = 0, bytes = 0, failed = 0;
  console.log(`${company.ticker}: ${filings.length} filings listed, ${filings.filter((filing) => filing.wanted).length} wanted, ${todo.length} to fetch`);
  for (const [index, filing] of (limit > 0 ? todo.slice(0, limit) : todo).entries()) {
    filing.attempts += 1;
    try {
      const folder = path.join(dir, filing.accessionNo.replace(/-/g, ""));
      const items = await listFilingDocs(company.cik, filing.accessionNo);
      filing.docs = pickDocuments(items, filing.accessionNo).map((item) => ({ name: item.name, size: item.size, kind: documentKind(item.name), bytes: null }));
      for (const doc of filing.docs) {
        if (doc.kind !== "text") continue;
        const file = path.join(folder, doc.name);
        if (!existsSync(file)) {
          const text = await fetchDoc(company.cik, filing.accessionNo, doc.name);
          mkdirSync(folder, { recursive: true });
          writeFileSync(`${file}.tmp`, text, "utf8");
          renameSync(`${file}.tmp`, file);
          fetched += 1;
        }
        doc.bytes = statSync(file).size;
        bytes += doc.bytes;
      }
      filing.complete = true;
      delete filing.error;
    } catch (error) {
      failed += 1;
      filing.error = String((error as Error).message ?? error).slice(0, 200);
    }
    if ((index + 1) % 50 === 0) {
      manifest.updatedAt = new Date().toISOString();
      writeJsonAtomic(manifestFile, manifest);
      console.log(`  ${company.ticker}: ${index + 1} of ${todo.length} filings, ${fetched} documents saved`);
    }
  }
  manifest.updatedAt = new Date().toISOString();
  writeJsonAtomic(manifestFile, manifest);
  const wantedRows = filings.filter((filing) => filing.wanted);
  summary.push({ ticker: company.ticker, listed: filings.length, wanted: wantedRows.length, complete: wantedRows.filter((filing) => filing.complete).length,
    givenUp: wantedRows.filter((filing) => !filing.complete && filing.attempts >= 3).length, failedThisRun: failed, documentsSaved: fetched, megabytesTouched: Math.round(bytes / 1e6) });
}
console.log(JSON.stringify({ from, companies: summary }));
