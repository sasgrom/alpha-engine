/**
 * Treasury auction results from the Fiscal Data API (rule ta1, worker/lib/treasury-auctions.ts): both tables of the
 * dataset "Treasury Securities Auctions Data", every row, merged into one archive of auctions on D:.
 *
 *   npx tsx worker/treasury-auctions-fetch.mts [--root <archive folder>] [--init] [--dry-run]
 *
 * - Public API, no key and no account; a generic client name; one request at a time, a second apart; each page asked
 *   at most three times. The data is offered "free, without restriction" (fiscaldata.treasury.gov/api-documentation).
 * - Each table is read whole in pages of 10,000 rows, sorted by auction date, CUSIP and issue date. Its rows are
 *   stored gzipped under raw/<capture time>/ only when they differ from the table's last stored copy; manifest.json
 *   lists every capture with each table's row count, SHA-256 and stored file.
 * - normalized/auctions.json keeps one record a security (CUSIP and issue date) with the time the archive first saw
 *   it and its results. A record is never dropped, and a result once seen is never taken back.
 * - Stops, merging nothing: the archive folder missing (the D: drive may be away; --init creates it once), a table
 *   answering no rows or fewer than 99% of its last capture's, a page whose rows do not match its count, a total that
 *   moves between pages, or a row that cannot be read.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { writeJsonAtomic } from "./lib/json-file";
import { AUCTION_TABLES, AUCTIONS_RULE, FISCAL_DATA_BASE, hasResults, mergeAuctions, type ArchivedAuction, type AuctionTable } from "./lib/treasury-auctions";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const root = path.resolve(arg("--root") ?? "D:/research/alpha-engine/treasury/auctions");
const init = process.argv.includes("--init"), dryRun = process.argv.includes("--dry-run");
const PAGE_SIZE = 10_000;
const SORT: Record<AuctionTable, string> = { auctions_query: "auction_date,cusip,issue_date", treasury_securities_auctions_v2: "comp_auction_close_date,cusip,issue_date" };

interface Manifest {
  source: string;
  rule: string;
  captures: Array<{ capturedAt: string; tables: Record<string, { rows: number; sha256: string; file: string; stored: boolean }> }>;
}
interface ArchiveFile { rule: string; updatedAt: string; captures: number; auctions: ArchivedAuction[] }

if (init && !existsSync(root)) {
  if (!arg("--root") && !existsSync("D:/research/alpha-engine")) throw new Error("D:/research/alpha-engine is not there (is the D: drive away?); nothing was created");
  for (const folder of ["raw", "normalized"]) mkdirSync(path.join(root, folder), { recursive: true });
  writeJsonAtomic(path.join(root, "manifest.json"), { source: `${FISCAL_DATA_BASE}/{${AUCTION_TABLES.join(",")}}`, rule: AUCTIONS_RULE, captures: [] } satisfies Manifest);
}
const manifestFile = path.join(root, "manifest.json"), archiveFile = path.join(root, "normalized", "auctions.json");
if (!existsSync(manifestFile)) throw new Error(`The auctions archive is not at ${root} (is the D: drive away? --init creates it once); nothing was fetched`);
if (!arg("--root") && !/^d:/i.test(realpathSync(root))) throw new Error("The auctions archive must resolve to D:");
const manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as Manifest;
const archive: ArchiveFile = existsSync(archiveFile) ? JSON.parse(readFileSync(archiveFile, "utf8")) as ArchiveFile : { rule: AUCTIONS_RULE, updatedAt: "", captures: 0, auctions: [] };

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let requests = 0;
async function page(table: AuctionTable, number: number): Promise<{ data: Record<string, string>[]; total: number; pages: number }> {
  const url = `${FISCAL_DATA_BASE}/${table}?sort=${SORT[table]}&page%5Bnumber%5D=${number}&page%5Bsize%5D=${PAGE_SIZE}`;
  let lastError = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    if (requests++ > 0) await pause(1_000 * attempt);
    try {
      const response = await fetch(url, { headers: { "User-Agent": "research-client/1.0", Accept: "application/json" }, signal: AbortSignal.timeout(120_000) });
      if (!response.ok) { lastError = `HTTP ${response.status}`; continue; }
      const body = await response.json() as { data?: Record<string, string>[]; meta?: { count?: number; "total-count"?: number; "total-pages"?: number } };
      if (!Array.isArray(body.data) || body.meta?.count !== body.data.length || typeof body.meta["total-count"] !== "number" || typeof body.meta["total-pages"] !== "number") throw new Error(`${table} page ${number}: the rows do not match the page's count`);
      return { data: body.data, total: body.meta["total-count"], pages: body.meta["total-pages"] };
    } catch (error) {
      if (String(error).includes("do not match")) throw error;
      lastError = String(error).slice(0, 200);
    }
  }
  throw new Error(`${table} page ${number}: ${lastError} after three attempts; nothing was merged`);
}

const capturedAt = new Date().toISOString();
const stamp = capturedAt.replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
const capture: { table: AuctionTable; rows: Record<string, string>[] }[] = [];
const entry: Manifest["captures"][number] = { capturedAt, tables: {} };
const lastCapture = manifest.captures.at(-1);
for (const table of AUCTION_TABLES) {
  const first = await page(table, 1);
  const rows = [...first.data];
  for (let number = 2; number <= first.pages; number++) {
    const next = await page(table, number);
    if (next.total !== first.total) throw new Error(`${table}: the total moved from ${first.total} to ${next.total} between pages; nothing was merged`);
    rows.push(...next.data);
  }
  if (rows.length !== first.total) throw new Error(`${table}: ${rows.length} rows read against a total of ${first.total}; nothing was merged`);
  const before = lastCapture?.tables[table]?.rows ?? 0;
  if (!rows.length || rows.length < before * 0.99) throw new Error(`${table}: ${rows.length} rows against ${before} at the last capture; nothing was merged`);
  const body = JSON.stringify(rows);
  const sha256 = createHash("sha256").update(body).digest("hex");
  const stored = [...manifest.captures].reverse().map((known) => known.tables[table]).find((known) => known?.stored);
  if (stored?.sha256 === sha256) entry.tables[table] = { rows: rows.length, sha256, file: stored.file, stored: false };
  else entry.tables[table] = { rows: rows.length, sha256, file: `raw/${stamp}/${table}.json.gz`, stored: true };
  capture.push({ table, rows });
}

const firstCapture = manifest.captures.length === 0;
const merged = mergeAuctions(archive.auctions, capture, capturedAt, firstCapture);
const withResults = merged.archive.filter(hasResults);
const newest = withResults.at(-1);
if (!dryRun) {
  for (const table of AUCTION_TABLES) {
    const item = entry.tables[table];
    if (!item.stored) continue;
    mkdirSync(path.join(root, "raw", stamp), { recursive: true });
    writeFileSync(path.join(root, item.file), gzipSync(JSON.stringify(capture.find((entryOf) => entryOf.table === table)!.rows)));
  }
  writeJsonAtomic(archiveFile, { rule: AUCTIONS_RULE, updatedAt: capturedAt, captures: archive.captures + 1, auctions: merged.archive } satisfies ArchiveFile);
  manifest.captures.push(entry);
  writeJsonAtomic(manifestFile, manifest);
}
console.log(`[treasury-auctions] ${dryRun ? "dry run · " : ""}${AUCTION_TABLES.map((table) => `${table} ${entry.tables[table].rows} rows${entry.tables[table].stored ? " (stored)" : " (unchanged)"}`).join(" · ")} · ${requests} requests · archive ${merged.archive.length} auctions, ${withResults.length} with results (newest ${newest ? `${newest.auctionDate} ${newest.originalTerm} ${newest.kind}` : "none"}) · added ${merged.added}, results added ${merged.resultsAdded}, changed ${merged.changed} · ${root}`);
