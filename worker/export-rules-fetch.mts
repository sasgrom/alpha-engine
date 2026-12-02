// Broken IPv6 egress (Boot Camp / some ISPs) hangs Node's fetch — force IPv4 first.
import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
/**
 * U.S. export-control rule notices from the Federal Register public API (no key).
 * Run: npx tsx worker/export-rules-fetch.mts
 *
 * Asks for every rule (final and interim final) of the Commerce Department's Bureau of Industry and Security
 * published from 2018-01-01 to today, 100 per page, oldest first, and follows `next_page_url`.
 *
 * Output, local only, under D:/research/alpha-engine/macro/export-rules:
 *   raw/<UTC fetch timestamp>/page-<n>.json   every page exactly as received
 *   rules.jsonl                               one row per document, oldest first, one row per document number
 *   manifest.json                             what was asked, what came back, counts and the sha256 of rules.jsonl
 *
 * rules.jsonl and manifest.json are replaced only by a complete answer: every page read, every document of the
 * asked agency and type, and as many documents as the API reports. A request that fails gets two retries; after
 * that the run stops and the previous rules.jsonl stays as it was. The pages already saved stay under raw/ with a
 * failed.json beside them. The run refuses to start when the macro archive on D: is not there and never creates it.
 *
 * No database, no production, no scheduled job. At most two requests per second.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { BIS_AGENCY_SLUG, EXPORT_RULES_FIELDS, EXPORT_RULES_TYPE, EXPORT_RULES_TYPE_CONDITION, flagCounts, hasAgency, orderRules, ruleRow, rulesJsonl, rulesPage, rulesQueryUrl, type ExportRuleRow, type RulesPage, type SkippedDocument } from "./lib/export-rules";
import { renameWithRetry, writeJsonAtomic } from "./lib/json-file";

const JOB = "export-rules-fetch";
const MACRO_ROOT = "D:/research/alpha-engine/macro";
const PUBLISHED_FROM = "2018-01-01";
const PER_PAGE = 100;
const USER_AGENT = "alpha-engine-research";
/** 600 ms between request starts keeps the run under two requests per second. */
const MIN_INTERVAL_MS = 600;
const REQUEST_TIMEOUT_MS = 60_000;
const RETRIES = 2;
const RETRY_WAIT_MS = [2_000, 5_000];
/** A loop guard only: 200 pages of 100 is far above the roughly 300 rules of the window. */
const MAX_PAGES = 200;

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 400);

/** The one summary line of the run. */
function finish(summary: Record<string, unknown>): void {
  console.log(JSON.stringify({ job: JOB, ...summary }));
}

function writeTextAtomic(file: string, text: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  try {
    writeFileSync(tmp, text, "utf8");
    renameWithRetry(tmp, file);
  } finally {
    rmSync(tmp, { force: true });
  }
}

/** The macro archive must already be there, on D: by its real path. A disconnected drive is never replaced. */
function archiveRoot(): string {
  if (!existsSync(MACRO_ROOT) || !statSync(MACRO_ROOT).isDirectory()) {
    throw new Error(`${MACRO_ROOT} does not exist; the D: drive may be disconnected. Nothing was created and nothing was fetched.`);
  }
  const real = realpathSync(MACRO_ROOT);
  if (!/^D:[\\/]/i.test(real)) throw new Error(`${MACRO_ROOT} resolves outside D:; nothing was fetched.`);
  return real;
}

class RequestFailed extends Error {}

let lastRequestAt = 0;
let requests = 0;
/** One page as text. Network errors, timeouts, HTTP 408/429/5xx and a body that is not JSON get two retries. */
async function getPage(url: string): Promise<{ text: string; payload: unknown }> {
  let last = "";
  for (let attempt = 1; attempt <= RETRIES + 1; attempt++) {
    const wait = MIN_INTERVAL_MS - (Date.now() - lastRequestAt);
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    requests++;
    try {
      const response = await fetch(url, { headers: { "user-agent": USER_AGENT, accept: "application/json" }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
      const text = await response.text();
      if (!response.ok) {
        const message = `HTTP ${response.status}: ${text.slice(0, 200)}`;
        // Any other 4xx is a wrong request, which a retry cannot repair.
        if (response.status < 500 && response.status !== 408 && response.status !== 429) throw new RequestFailed(message);
        throw new Error(message);
      }
      return { text, payload: JSON.parse(text) as unknown };
    } catch (error) {
      if (error instanceof RequestFailed) throw error;
      last = errorText(error);
      if (attempt <= RETRIES) {
        console.error(`[${JOB}] attempt ${attempt} failed (${last}); retrying`);
        await sleep(RETRY_WAIT_MS[attempt - 1]);
      }
    }
  }
  throw new RequestFailed(`request failed after ${RETRIES + 1} attempts: ${last}`);
}

const startedAt = new Date();
const fetchedAt = startedAt.toISOString();
const stamp = fetchedAt.replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const queryUrl = rulesQueryUrl({ from: PUBLISHED_FROM, to: fetchedAt.slice(0, 10), perPage: PER_PAGE });

let root: string;
try {
  root = path.join(archiveRoot(), "export-rules");
} catch (error) {
  finish({ status: "refused", error: errorText(error) });
  process.exit(2);
}
const rulesPath = path.join(root, "rules.jsonl");
const manifestPath = path.join(root, "manifest.json");
const rawDir = path.join(root, "raw", stamp);

const rawPages: { page: number; file: string; sha256: string; documents: number; skipped: number }[] = [];
const rows: ExportRuleRow[] = [];
const skipped: (SkippedDocument & { page: number })[] = [];
let apiCount: number | null = null;
let pagesSaved = 0;
let rulesReplaced = false;

try {
  let url: string | null = queryUrl;
  while (url) {
    const pageNumber = rawPages.length + 1;
    if (pageNumber > MAX_PAGES) throw new Error(`more than ${MAX_PAGES} pages; the answer does not look like the asked window`);
    const { text, payload } = await getPage(url);
    writeTextAtomic(path.join(rawDir, `page-${pageNumber}.json`), text);
    pagesSaved++;
    const page: RulesPage = rulesPage(payload);
    if (apiCount === null) apiCount = page.count;
    else if (page.count !== apiCount) throw new Error(`the API count changed during the fetch (${apiCount} → ${page.count} on page ${pageNumber})`);
    for (const document of page.documents) {
      if (!hasAgency(document, BIS_AGENCY_SLUG)) throw new Error(`document ${document.document_number} on page ${pageNumber} does not list the agency ${BIS_AGENCY_SLUG}; the answer does not match the query`);
      if (document.type !== EXPORT_RULES_TYPE) throw new Error(`document ${document.document_number} on page ${pageNumber} has the type "${document.type}", not "${EXPORT_RULES_TYPE}"; the answer does not match the query`);
      rows.push(ruleRow(document));
    }
    skipped.push(...page.skipped.map((entry) => ({ page: pageNumber, ...entry })));
    rawPages.push({ page: pageNumber, file: `raw/${stamp}/page-${pageNumber}.json`, sha256: sha256(text), documents: page.documents.length, skipped: page.skipped.length });
    url = page.nextPageUrl;
  }

  const ordered = orderRules(rows);
  if (!ordered.rows.length) throw new Error("the API returned no rules; an empty list never replaces the existing one");
  if (ordered.rows.length + skipped.length !== apiCount) {
    throw new Error(`incomplete answer: ${ordered.rows.length} rules and ${skipped.length} skipped documents, but the API reports ${apiCount}`);
  }

  // What changed against the list on disk. An unreadable previous list stops the run instead of being replaced.
  let previous: { documents: number; added: string[]; removed: string[] } | null = null;
  if (existsSync(rulesPath)) {
    let before: Set<string>;
    try {
      before = new Set(readFileSync(rulesPath, "utf8").split("\n").filter(Boolean).map((line) => (JSON.parse(line) as ExportRuleRow).documentNumber));
    } catch (error) {
      throw new Error(`the existing rules.jsonl cannot be read (${errorText(error)}); it was left as it is`);
    }
    const now = new Set(ordered.rows.map((row) => row.documentNumber));
    previous = { documents: before.size, added: [...now].filter((number) => !before.has(number)), removed: [...before].filter((number) => !now.has(number)) };
  }

  const jsonl = rulesJsonl(ordered.rows);
  const counts = flagCounts(ordered.rows);
  writeTextAtomic(rulesPath, jsonl);
  rulesReplaced = true;
  writeJsonAtomic(manifestPath, {
    schemaVersion: 1,
    source: "Federal Register API v1 (https://www.federalregister.gov/developers/documentation/api/v1), public, no key",
    fetchedAt,
    query: {
      url: queryUrl,
      agency: BIS_AGENCY_SLUG,
      type: EXPORT_RULES_TYPE_CONDITION,
      publishedFrom: PUBLISHED_FROM,
      publishedTo: fetchedAt.slice(0, 10),
      order: "oldest",
      perPage: PER_PAGE,
      fields: EXPORT_RULES_FIELDS,
    },
    pages: rawPages.length,
    requests,
    apiCount,
    documents: ordered.rows.length,
    duplicates: ordered.duplicates,
    skipped,
    counts,
    firstPublishedOn: ordered.rows[0].publishedOn,
    lastPublishedOn: ordered.rows[ordered.rows.length - 1].publishedOn,
    flags: "Read from the title and the abstract only (whole words, any letter case); see EXPORT_RULE_PHRASES in worker/lib/export-rules.ts. The rule text itself is not read.",
    availability: "publishedOn is the Federal Register publication day (day precision). effectiveOn is the API's effective_on and can be null or earlier than the publication day.",
    rulesFile: "rules.jsonl",
    rulesSha256: sha256(jsonl),
    rawDir: `raw/${stamp}`,
    rawPages,
    previous,
  }, true);

  finish({
    status: "ok",
    fetchedAt,
    pages: rawPages.length,
    requests,
    documents: ordered.rows.length,
    apiCount,
    duplicates: ordered.duplicates,
    skipped: skipped.length,
    ...counts,
    firstPublishedOn: ordered.rows[0].publishedOn,
    lastPublishedOn: ordered.rows[ordered.rows.length - 1].publishedOn,
    added: previous ? previous.added.length : null,
    removed: previous ? previous.removed.length : null,
    rulesSha256: sha256(jsonl),
    rules: rulesPath,
    manifest: manifestPath,
    rawDir,
  });
} catch (error) {
  // rulesReplaced is true only when a complete list was written and the manifest write after it failed.
  const failure = { status: "failed", fetchedAt, error: errorText(error), requests, pagesSaved, documentsRead: rows.length, rulesReplaced };
  // Keep the evidence of the failed run beside its pages. If D: itself failed, this write fails too and is let go.
  try {
    writeJsonAtomic(path.join(rawDir, "failed.json"), { ...failure, query: queryUrl }, true);
  } catch {
    /* the summary line below still reports the failure */
  }
  finish({ ...failure, rawDir });
  process.exitCode = 1;
}
