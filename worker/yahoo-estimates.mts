/**
 * Yahoo's earnings history and analysts' estimates for the desk's S&P 500 companies, every company with an outlook
 * thesis file and the Russell 1000 companies outside the S&P 500 (since 2026-12-05: the owner's "S&P 500 and Russell
 * 1000 are just a common filter"): one look-up a company a day, the raw answer kept on D: (owner's go of 2026-12-02).
 *
 *   npx tsx worker/yahoo-estimates.mts [--only TICKER] [--limit N]
 *
 * One request a company, a second apart, at most two retries; a company that still fails goes to the run's to-do
 * file and the run moves on. A company already looked up today (UTC) is not asked again, so a rerun resumes. Each
 * answer is written whole or not at all, under estimates/yahoo/lookups/<TICKER>/<time stamp>.json, where the lab's
 * outlook reads it (outlook_lib.yahoo_consensus, yahoo_trend). No database write and no production write.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "./lib/json-file";
import { estimateStamp, estimateTargets, estimatesRunFailed, fetchYahooEstimates, heldToday, YAHOO_ESTIMATE_MODULES, YAHOO_ESTIMATES_ROOT } from "./lib/yahoo-estimates";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : null; };
const only = arg("--only")?.toUpperCase() ?? null;
const limit = arg("--limit") ? Number(arg("--limit")) : null;
const AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";
const log = (message: string) => console.log(`[yahoo-estimates ${new Date().toISOString()}] ${message}`);
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// the archive stays on the data drive: a root that is missing or resolves elsewhere stops the run, and nothing is
// ever recreated on C:
const lookups = path.join(YAHOO_ESTIMATES_ROOT, "lookups");
const runs = path.join(YAHOO_ESTIMATES_ROOT, "runs");
if (process.platform === "win32" && !existsSync("D:/research/alpha-engine")) throw new Error("D:/research/alpha-engine is not there; the look-ups are not started on another drive");
mkdirSync(lookups, { recursive: true });
mkdirSync(runs, { recursive: true });
if (process.platform === "win32" && !/^d:/i.test(realpathSync(lookups))) throw new Error(`The Yahoo look-ups must stay on D: (${realpathSync(lookups)})`);
const free = statfsSync(lookups);
if (free.bavail * free.bsize < 2 * 1024 ** 3) throw new Error("Less than 2 GiB free on the look-ups' drive");

const snapshotFile = path.resolve("public/reports/desk-snapshot.json");
if (!existsSync(snapshotFile)) throw new Error(`No desk snapshot at ${snapshotFile}; the S&P 500 list comes from it`);
const snapshot = JSON.parse(readFileSync(snapshotFile, "utf8")) as { companies: Array<{ ticker: string }>; others?: Array<{ ticker: string }> };
const outlookFolder = path.resolve("../alpha-engine-lab/src/outlook/companies");
const outlook = existsSync(outlookFolder)
  ? readdirSync(outlookFolder).filter((name) => name.endsWith(".json") && !name.startsWith("_")).map((name) => String(JSON.parse(readFileSync(path.join(outlookFolder, name), "utf8")).ticker ?? ""))
  : [];
let targets = estimateTargets(snapshot.companies, outlook, snapshot.others ?? []);
if (only) targets = targets.filter((ticker) => ticker === only);
if (only && targets.length !== 1) throw new Error(`Unknown --only ${only}`);
if (limit !== null) targets = targets.slice(0, limit);

const started = new Date();
const stamp = estimateStamp(started);
const runFile = path.join(runs, `${stamp}.json`);
const todoFile = path.join(runs, `${stamp}-todo.jsonl`);
const results: Array<{ ticker: string; status: "saved" | "held" | "todo"; file?: string; bytes?: number; quarters?: number; periods?: number; attempts?: number; error?: string }> = [];
let requests = 0;
let sessions = 0;
let session: { cookie: string; crumb: string } | null = null;

async function openSession(): Promise<{ cookie: string; crumb: string }> {
  const start = await fetch("https://fc.yahoo.com", { headers: { "User-Agent": AGENT }, redirect: "manual", signal: AbortSignal.timeout(20_000) }).catch(() => null);
  const cookie = (start?.headers.getSetCookie?.() ?? []).map((line) => line.split(";")[0]).join("; ");
  const response = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", { headers: { "User-Agent": AGENT, Cookie: cookie }, signal: AbortSignal.timeout(20_000) });
  const crumb = (await response.text()).trim();
  if (!response.ok || !crumb || crumb.length > 40 || /\s/.test(crumb)) throw new Error(`Yahoo gave no crumb (HTTP ${response.status})`);
  sessions++;
  return { cookie, crumb };
}

function save(status: string): void {
  const todo = results.filter((row) => row.status === "todo");
  writeJsonAtomic(runFile, {
    schemaVersion: 1, status, startedAt: started.toISOString(), savedAt: new Date().toISOString(), source: `Yahoo quoteSummary ${YAHOO_ESTIMATE_MODULES}`, lookups,
    universe: { deskSnapshot: snapshot.companies.length, russellOthers: snapshot.others?.length ?? 0, outlook: outlook.length, only, limit },
    counts: { targets: targets.length, saved: results.filter((row) => row.status === "saved").length, held: results.filter((row) => row.status === "held").length, todo: todo.length },
    requests, sessions, todoFile, results, productionWrite: false, databaseWrite: false,
  }, true);
  const temporary = `${todoFile}.${process.pid}.tmp`;
  try {
    writeFileSync(temporary, todo.map((row) => JSON.stringify(row)).join("\n") + (todo.length ? "\n" : ""));
    renameSync(temporary, todoFile);
  } finally {
    rmSync(temporary, { force: true });
  }
}

log(`${targets.length} companies (${snapshot.companies.length} of the desk snapshot, ${outlook.length} with an outlook file)`);
for (const [index, ticker] of targets.entries()) {
  const folder = path.join(lookups, ticker);
  mkdirSync(folder, { recursive: true });
  const today = heldToday(readdirSync(folder), stamp);
  if (today) {
    results.push({ ticker, status: "held", file: path.join(folder, today).replace(/\\/g, "/") });
    continue;
  }
  try {
    session ??= await openSession();
    let answer = await fetchYahooEstimates(ticker, session.crumb, session.cookie, (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(30_000) }), wait);
    requests += answer.attempts;
    // a refused crumb: one new session for the run, then this company once more
    if (answer.unauthorized && sessions < 2) {
      session = await openSession();
      answer = await fetchYahooEstimates(ticker, session.crumb, session.cookie, (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(30_000) }), wait);
      requests += answer.attempts;
    }
    if (answer.raw && answer.held) {
      // a whole file or none: written beside its place, then moved into it
      const file = path.join(folder, `${estimateStamp(new Date())}.json`);
      const temporary = `${file}.${process.pid}.tmp`;
      try {
        writeFileSync(temporary, answer.raw, { flag: "wx" });
        renameSync(temporary, file);
      } finally {
        rmSync(temporary, { force: true });
      }
      results.push({ ticker, status: "saved", file: file.replace(/\\/g, "/"), bytes: Buffer.byteLength(answer.raw), quarters: answer.held.quarters, periods: answer.held.periods, attempts: answer.attempts });
    } else {
      results.push({ ticker, status: "todo", attempts: answer.attempts, error: answer.error });
    }
  } catch (error) {
    results.push({ ticker, status: "todo", error: (error instanceof Error ? error.message : String(error)).slice(0, 500) });
  }
  save("running");
  if ((index + 1) % 50 === 0) log(`progress ${index + 1}/${targets.length}; ${results.filter((row) => row.status === "todo").length} to do`);
  if (index + 1 < targets.length) await wait(1000);
}

const failed = results.filter((row) => row.status === "todo").length;
const bad = estimatesRunFailed(targets.length, failed);
save(bad ? "failed" : failed ? "partial" : "complete");
log(JSON.stringify({ run: runFile.replace(/\\/g, "/"), targets: targets.length, saved: results.filter((row) => row.status === "saved").length, held: results.filter((row) => row.status === "held").length, todo: failed, requests, sessions }));
if (failed) log(`to do: ${results.filter((row) => row.status === "todo").map((row) => row.ticker).join(", ")} (${todoFile.replace(/\\/g, "/")})`);
if (bad) {
  console.error(`${failed} of ${targets.length} companies could not be looked up; the run is reported as failed`);
  process.exit(1);
}
