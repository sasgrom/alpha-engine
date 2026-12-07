/**
 * Caches the earnings-release filings a reader names into the shared EDGAR cache: the substantive exhibits (EX-99, or
 * the largest document without one) under the names edgar-exhibits.mts gives them, and the filing's own document as
 * <accession>.htm the way edgar-fetch.mts does. For filings the per-company manifests do not hold: the release reading
 * of the Russell 1000 found 748 filings of 2005-2026 with nothing cached (2026-12-05).
 *
 * Input:  --list <jsonl>  one line per filing: {"cik": 917520, "accessionNo": "0000917520-19-000002", "primaryDoc": "x.htm"}
 *         (primaryDoc from the SEC submissions file; null when unknown)
 * Output: --out <folder> fetched.jsonl (every file cached, with its SHA-256) and todo.jsonl (filings that failed three
 *         times: the collector skip rule, they never stop the run). Files already cached are kept, not fetched again.
 *
 *   npx tsx worker/edgar-release-exhibits.mts --list D:/.../list.jsonl --out D:/.../20261205
 */
import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
import "dotenv/config";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { fetchDoc, listFilingDocs, realCacheRoot } from "./lib/edgar";
import { exhibitCacheName, isXbrlViewerPage, selectSubstantiveExhibits } from "./lib/exhibits";

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : null; };
const ATTEMPTS = 3;
const MIN_FREE_BYTES = 15 * 2 ** 30;
const cacheRoot = path.resolve(import.meta.dirname, "cache");
const cacheDir = (cik: number) => path.join(cacheRoot, "edgar", String(cik));
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

interface Filing { cik: number; accessionNo: string; primaryDoc?: string | null }

function writeTextAtomic(file: string, text: string) {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try { writeFileSync(tmp, text); renameSync(tmp, file); }
  finally { rmSync(tmp, { force: true }); }
}

function assertCache() {
  // the cache lives on D: behind a junction: a drive that does not answer stops the run (it is never an empty cache)
  const stats = statfsSync(realCacheRoot(cacheRoot));
  if (stats.bavail * stats.bsize < MIN_FREE_BYTES) throw new Error("Free disk space below 15 GiB");
}

/**
 * A cached document that is a page of the XBRL viewer, by the header the SEC puts before every document of a filing
 * (<FILENAME>R1.htm). The cache holds such pages as exhibits of filings whose release is smaller than the page.
 */
export const isCachedViewerPage = (head: string): boolean => /<FILENAME>R\d+\.htm/i.test(head.slice(0, 400));

/**
 * What a filing needs: its exhibits unless some are cached, its own document unless cached. A cached page of the XBRL
 * viewer is no exhibit: by its name among the named exhibits, and for the single legacy exhibit <accession>.ex.htm by
 * its content, which the caller reads (legacyIsViewerPage).
 */
export function missingParts(names: Set<string>, accessionNo: string, legacyIsViewerPage = false) {
  const base = accessionNo.replace(/-/g, "");
  const exhibits = [...names].some((name) => (name.startsWith(`${base}.ex-`) && !isXbrlViewerPage(name.slice(base.length + 4)))
    || (name === `${base}.ex.htm` && !legacyIsViewerPage));
  return { exhibits: !exhibits, body: !names.has(`${base}.htm`) };
}

/**
 * The release's documents: EX-99s or the largest document (selectSubstantiveExhibits); else, when the primary document
 * is known, every other text document of the filing (Integra's release of 2019-01-08 is pressreleasefiledjan82019.htm,
 * 15 KB, neither named EX-99 nor over the 20 KB fallback). Never the complete submission file <accession>.txt and
 * never a page of the XBRL viewer.
 * With the primary document known, the largest other document is taken too when it is larger than every selected
 * one: the figures can sit in a document whose name has no "99" (L3Harris, 2023-04-27: a 7 KB release named
 * exhibit991..., and a 68 KB investor letter named l3harrisq12023investorle.htm).
 */
export function releaseExhibits(docs: { name: string; size: number }[], filing: Filing) {
  const primary = filing.primaryDoc ?? null;
  const own = docs.filter((doc) => doc.name !== `${filing.accessionNo}.txt`);
  const selected = selectSubstantiveExhibits(own, primary);
  if (!primary) return selected;
  const others = own.filter((doc) => /\.(?:htm|txt)$/i.test(doc.name) && !/^index/i.test(doc.name) && !isXbrlViewerPage(doc.name) && doc.name !== primary
    && doc.size > 2000 && !selected.includes(doc)).sort((a, b) => b.size - a.size);
  if (!selected.length) return others;
  return others.length && selected.every((doc) => doc.size < others[0].size) ? [...selected, others[0]] : selected;
}

async function cacheFiling(filing: Filing) {
  const dir = cacheDir(filing.cik);
  mkdirSync(dir, { recursive: true });
  const names = new Set(readdirSync(dir));
  const legacy = `${filing.accessionNo.replace(/-/g, "")}.ex.htm`;
  const need = missingParts(names, filing.accessionNo, names.has(legacy) && isCachedViewerPage(readFileSync(path.join(dir, legacy), "utf8")));
  const written: { file: string; doc: string; bytes: number; sha256: string }[] = [];
  if (!need.exhibits && !need.body) return written;
  const docs = await listFilingDocs(filing.cik, filing.accessionNo);
  const save = async (doc: string, file: string) => {
    const text = await fetchDoc(filing.cik, filing.accessionNo, doc);
    writeTextAtomic(path.join(dir, file), text);
    written.push({ file, doc, bytes: Buffer.byteLength(text), sha256: sha256(text) });
  };
  if (need.exhibits) {
    for (const doc of releaseExhibits(docs, filing)) await save(doc.name, exhibitCacheName(filing.accessionNo, doc.name));
  }
  const primary = filing.primaryDoc && docs.some((doc) => doc.name === filing.primaryDoc) ? filing.primaryDoc : null;
  if (need.body && primary) await save(primary, `${filing.accessionNo.replace(/-/g, "")}.htm`);
  return written;
}

async function main() {
  const listFile = arg("--list");
  const outDir = arg("--out");
  if (!listFile || !outDir) throw new Error("usage: --list <jsonl> --out <folder>");
  const filings = readFileSync(listFile, "utf8").split("\n").filter((line) => line.trim()).map((line) => JSON.parse(line) as Filing);
  mkdirSync(outDir, { recursive: true });
  const fetchedLog = path.join(outDir, "fetched.jsonl");
  const todoLog = path.join(outDir, "todo.jsonl");
  const totals = { filings: filings.length, nothingToAdd: 0, fetched: 0, files: 0, nothingSelected: 0, failed: 0 };
  for (const [index, filing] of filings.entries()) {
    assertCache();
    let lastError = "";
    for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
      try {
        const written = await cacheFiling(filing);
        if (!written.length) {
          const left = missingParts(new Set(existsSync(cacheDir(filing.cik)) ? readdirSync(cacheDir(filing.cik)) : []), filing.accessionNo);
          if (left.exhibits && left.body) totals.nothingSelected++;
          else totals.nothingToAdd++;
        } else totals.fetched++;
        totals.files += written.length;
        for (const file of written) appendFileSync(fetchedLog, JSON.stringify({ cik: filing.cik, accessionNo: filing.accessionNo, ...file, at: new Date().toISOString() }) + "\n");
        lastError = "";
        break;
      } catch (error) {
        lastError = String(error).slice(0, 300);
        if (/does not answer|disk space/i.test(lastError)) throw error;
      }
    }
    if (lastError) {
      totals.failed++;
      appendFileSync(todoLog, JSON.stringify({ ...filing, error: lastError, at: new Date().toISOString() }) + "\n");
    }
    if ((index + 1) % 50 === 0) console.log(`${index + 1}/${filings.length}`, JSON.stringify(totals));
  }
  writeFileSync(path.join(outDir, "summary.json"), JSON.stringify({ list: listFile, finishedAt: new Date().toISOString(), ...totals }, null, 1));
  console.log("done", JSON.stringify(totals));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) await main();
