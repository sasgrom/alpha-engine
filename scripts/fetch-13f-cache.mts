/**
 * Fetches 13F reports into the local cache only, for the funds of the fund books (owner, 2026-11-26: "go ahead with
 * the famous people data"). No database write (scripts/13f-refresh.mts also writes fund_holdings and signals; the books
 * read the cache, not that table).
 *
 *   SEC_RPS=4 npx tsx scripts/fetch-13f-cache.mts --ciks 1649339,1536411 [--since 2020-06-30]
 *   npx tsx scripts/fetch-13f-cache.mts --all-cached --since-days 400 [--out <folder>]
 *
 * --all-cached takes every fund that already has a folder in the cache, which is the fund list of
 * scripts/build-fund-books.mts. The nightly job fund-books-fetch runs it with --since-days 400: the last four quarter
 * ends and their amendments. Only the submissions pages that reach the start date are read.
 *
 * Per fund, every 13F-HR and 13F-HR/A whose report date is on or after the start: the information table (the largest
 * XML document of the filing) as worker/cache/13f/<cik>/<accession>.xml and the cover page as <accession>.primary.xml,
 * the same layout as 13f-refresh. A file already in the cache is never fetched again; files are written whole (temp
 * file, then rename), so a stop never leaves half a table behind.
 *
 * A fund whose list fails, or a filing that fails, is tried twice more (owner's rule of 2026-11-26), then written to
 * todo.jsonl and skipped; one more pass over those follows the main pass. A missing document (HTTP 404 or 410) is not
 * retried. Only infrastructure stops the run with exit 1: the cache not on D:, an SEC refusal (HTTP 403), or no fund
 * listed at all. summary.json (counts, every new table, what is still failing) and todo.jsonl are written under --out
 * (default D:/research/alpha-engine/fund-books/fetch/<UTC stamp>).
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SecHttpError, fetchDoc, isPermanentSecMissing, listFilingDocs } from "../worker/lib/edgar";
import { listFilingsSince, type DetailedEdgarFiling } from "../worker/lib/edgar-listing";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const CACHE = path.resolve("worker/cache/13f");
const FORMS = new Set(["13F-HR", "13F-HR/A"]);
const ATTEMPTS = 3;

function assertCache() {
  if (!existsSync(CACHE) || !/^d:/i.test(realpathSync(CACHE))) throw new Error("The 13F cache must exist and resolve to D: (the drive may be away); the run stops here");
}
assertCache();

const sinceDays = Number(arg("--since-days") ?? NaN);
const since = Number.isFinite(sinceDays) && sinceDays > 0
  ? new Date(Date.now() - sinceDays * 86_400_000).toISOString().slice(0, 10)
  : arg("--since") ?? "2020-06-30";
if (!/^\d{4}-\d{2}-\d{2}$/.test(since)) throw new Error(`--since must be a date (YYYY-MM-DD), got ${since}`);
const ciks = process.argv.includes("--all-cached")
  ? readdirSync(CACHE).filter((name) => /^\d+$/.test(name)).map(Number).sort((a, b) => a - b)
  : (arg("--ciks") ?? "").split(",").map(Number).filter(Boolean);
if (!ciks.length) throw new Error("--ciks or --all-cached is required");
const startedAt = new Date().toISOString();
const OUT = path.resolve(arg("--out") ?? `D:/research/alpha-engine/fund-books/fetch/${startedAt.replace(/[-:]/g, "").slice(0, 15)}Z`);
mkdirSync(OUT, { recursive: true });
const todoFile = path.join(OUT, "todo.jsonl");

function save(file: string, body: string) {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(`${file}.part`, body);
  renameSync(`${file}.part`, file);
}

/** Runs one step with the owner's two retries. An SEC refusal stops the run; a missing document is not retried. */
async function withRetries<T>(step: () => Promise<T>): Promise<{ value?: T; error?: string; attempts: number }> {
  let error = "";
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      assertCache();
      return { value: await step(), attempts: attempt };
    } catch (caught) {
      if (caught instanceof SecHttpError && caught.status === 403) throw caught;
      if (/resolve to D:|ENOSPC/i.test(String(caught))) throw caught;
      error = String((caught as Error).message ?? caught).slice(0, 200);
      if (isPermanentSecMissing(caught)) return { error, attempts: attempt };
    }
  }
  return { error, attempts: ATTEMPTS };
}

interface NewTable { cik: number; accessionNo: string; form: string; reportDate: string; filingDate: string }
interface Failure { kind: "list" | "filing"; cik: number; accessionNo?: string; error: string; attempts: number }
/** The filing behind a failure, kept for the post-fetch pass. */
const failedFilings = new Map<string, DetailedEdgarFiling>();

const totals = { funds: ciks.length, listed: 0, filings: 0, fetched: 0, alreadyCached: 0, coverPagesAdded: 0, noTable: 0 };
const newTables: NewTable[] = [];

/** Caches one filing; true when it is now whole in the cache. */
async function cacheFiling(cik: number, filing: DetailedEdgarFiling): Promise<"fetched" | "cached" | "no table"> {
  const base = path.join(CACHE, String(cik), filing.accessionNo.replace(/-/g, ""));
  let outcome: "fetched" | "cached" | "no table" = "cached";
  if (!existsSync(`${base}.xml`)) {
    const docs = (await listFilingDocs(cik, filing.accessionNo)).filter((doc) => /\.xml$/i.test(doc.name) && doc.name !== "primary_doc.xml");
    const table = docs.sort((a, b) => b.size - a.size)[0];
    if (!table) return "no table";
    save(`${base}.xml`, await fetchDoc(cik, filing.accessionNo, table.name));
    outcome = "fetched";
  }
  if (!existsSync(`${base}.primary.xml`)) {
    save(`${base}.primary.xml`, await fetchDoc(cik, filing.accessionNo, "primary_doc.xml"));
    if (outcome === "cached") totals.coverPagesAdded++;
  }
  return outcome;
}

async function runFiling(cik: number, filing: DetailedEdgarFiling): Promise<Failure | null> {
  const result = await withRetries(() => cacheFiling(cik, filing));
  if (result.error !== undefined) {
    failedFilings.set(filing.accessionNo, filing);
    return { kind: "filing", cik, accessionNo: filing.accessionNo, error: result.error, attempts: result.attempts };
  }
  if (result.value === "fetched") {
    totals.fetched++;
    newTables.push({ cik, accessionNo: filing.accessionNo, form: filing.form, reportDate: filing.reportDate, filingDate: filing.filingDate });
  } else if (result.value === "cached") totals.alreadyCached++;
  else totals.noTable++;
  return null;
}

async function runFund(cik: number): Promise<Failure[]> {
  const listed = await withRetries(() => listFilingsSince(cik, FORMS, since));
  if (listed.error !== undefined) return [{ kind: "list", cik, error: listed.error, attempts: listed.attempts }];
  totals.listed++;
  const filings = listed.value!.filter((filing) => (filing.reportDate || filing.filingDate) >= since);
  totals.filings += filings.length;
  const failures: Failure[] = [];
  for (const filing of filings) {
    const failure = await runFiling(cik, filing);
    if (failure) failures.push(failure);
  }
  return failures;
}

let failures: Failure[] = [];
for (const [index, cik] of ciks.entries()) {
  const fundFailures = await runFund(cik);
  for (const failure of fundFailures) appendFileSync(todoFile, JSON.stringify({ ...failure, pass: "main", at: new Date().toISOString() }) + "\n");
  failures.push(...fundFailures);
  if ((index + 1) % 50 === 0) console.log(`[13f-fetch] ${index + 1}/${ciks.length} funds · ${JSON.stringify(totals)} · failed ${failures.length}`);
}

// the post-fetch pass over the todo list
const leftovers: Failure[] = [];
for (const failure of failures) {
  const again = failure.kind === "list" ? await runFund(failure.cik) : await runFiling(failure.cik, failedFilings.get(failure.accessionNo!)!);
  for (const left of Array.isArray(again) ? again : again ? [again] : []) {
    leftovers.push(left);
    appendFileSync(todoFile, JSON.stringify({ ...left, pass: "post", at: new Date().toISOString() }) + "\n");
  }
}
failures = leftovers;

const summary = { startedAt, finishedAt: new Date().toISOString(), since, ...totals, failed: failures.length, stillFailing: failures, newTables };
writeFileSync(path.join(OUT, "summary.json"), JSON.stringify(summary, null, 1));
console.log(`[13f-fetch] done: ${totals.listed}/${totals.funds} funds listed since ${since} · ${totals.filings} filings · ${totals.fetched} new tables · ${totals.alreadyCached} already cached · ${totals.noTable} without a table · ${failures.length} still failing · ${OUT}`);
if (totals.listed === 0) {
  console.error("[13f-fetch] no fund could be listed; the SEC or the network is down");
  process.exit(1);
}
process.exit(0);
