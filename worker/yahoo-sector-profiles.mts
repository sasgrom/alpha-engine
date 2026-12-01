/**
 * Fetches Yahoo's asset profile (sector and industry) for the S&P 500 snapshot and the Russell 1000 companies outside
 * it: one request per ticker, 1 s apart, two retries, then the ticker goes to the todo file and the run moves on.
 * Raw answers are kept on D: with their hashes. An existing folder resumes: answers already saved are read, not
 * fetched again. No database write. The sectors themselves are derived by scripts/build-russell-sectors.mts.
 *
 *   npx tsx worker/yahoo-sector-profiles.mts [--out D:/research/alpha-engine/sectors/yahoo-profiles/<stamp>] [--only TICKER]
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { GICS_SNAPSHOT_AS_OF, GICS_SP500 } from "../api/services/gics-snapshot";
import { writeJsonAtomic } from "./lib/json-file";
import { fetchYahooAssetProfile, readYahooAssetProfile, safeProfileTicker, yahooProfileTargets } from "./lib/yahoo-sector-profiles";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : null; };
const only = arg("--only")?.toUpperCase() ?? null;
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const output = path.resolve(arg("--out") ?? `D:/research/alpha-engine/sectors/yahoo-profiles/${stamp}`);
if (process.platform === "win32" && !/^d:/i.test(output)) throw new Error("Yahoo profile archives must stay on D:");
mkdirSync(path.join(output, "raw"), { recursive: true });
mkdirSync(path.join(output, "errors"), { recursive: true });
if (process.platform === "win32" && !/^d:/i.test(realpathSync(output))) throw new Error("Yahoo profile archive must resolve to D:");
const free = statfsSync(output);
if (free.bavail * free.bsize < 2 * 1024 ** 3) throw new Error("Less than 2 GiB free on the Yahoo profile archive drive");

const russellFile = path.resolve("worker/research-universe-r1000-current.json");
const russell = JSON.parse(readFileSync(russellFile, "utf8"));
const allTargets = yahooProfileTargets(GICS_SP500, russell);
const targets = allTargets.filter(row => !only || row.ticker === only);
if (only && targets.length !== 1) throw new Error(`Unknown --only ${only}`);
const universeHash = createHash("sha256").update(JSON.stringify(allTargets)).digest("hex");
const manifestFile = path.join(output, "manifest.json");
const previous = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : null;
if (previous && previous.universeHash !== universeHash) throw new Error("The archive belongs to a different universe; choose a new output folder");
const priorRows = new Map<string, any>((previous?.results ?? []).map((row: any) => [row.ticker, row]));
const hash = (raw: string) => createHash("sha256").update(raw).digest("hex");
const results: any[] = [];
const todo: any[] = [];
let requests = 0;
const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const log = (message: string) => console.log(`[yahoo-profiles ${new Date().toISOString()}] ${message}`);

function writeRaw(file: string, raw: string): void {
  const temporary = `${file}.${process.pid}.tmp`;
  try {
    writeFileSync(temporary, raw, { flag: "wx" });
    renameSync(temporary, file);
  } finally {
    rmSync(temporary, { force: true });
  }
}

function save(status = "running") {
  writeJsonAtomic(manifestFile, {
    schemaVersion: 2, status, generatedAt: new Date().toISOString(), output,
    source: "Yahoo quoteSummary assetProfile", gicsSnapshotAsOf: GICS_SNAPSHOT_AS_OF,
    universeFiles: ["api/services/gics-snapshot.ts", russellFile], universeHash, only,
    counts: { targets: targets.length, sp500: targets.filter(row => row.scope === "sp500").length,
      russellOthers: targets.filter(row => row.scope === "r1000-other").length,
      ok: results.filter(row => row.status === "ok").length, resumed: results.filter(row => row.status === "resumed").length, todo: todo.length },
    requests, results, todoFile: path.join(output, "todo.jsonl"), productionWrite: false, databaseWrite: false,
  }, true);
  writeJsonAtomic(path.join(output, "todo.json"), todo, true);
  const temporary = path.join(output, `todo.jsonl.${process.pid}.tmp`);
  try {
    writeFileSync(temporary, todo.map(row => JSON.stringify(row)).join("\n") + (todo.length ? "\n" : ""));
    renameSync(temporary, path.join(output, "todo.jsonl"));
  } finally {
    rmSync(temporary, { force: true });
  }
}

// A result row keeps the target's registry GICS sector (gicsSector) beside Yahoo's own words (yahooSector,
// yahooIndustry); the profile has no GICS field, so nothing here can overwrite the registry's sector.
for (const [index, target] of targets.entries()) {
  const safe = safeProfileTicker(target.ticker);
  const file = path.join(output, "raw", `${safe}.json`);
  if (existsSync(file)) {
    const raw = readFileSync(file, "utf8");
    const profile = readYahooAssetProfile(JSON.parse(raw));
    const old = priorRows.get(target.ticker);
    results.push({ ...target, status: "resumed", ...profile, file, bytes: Buffer.byteLength(raw), sha256: hash(raw), capturedAt: old?.capturedAt ?? null });
    save();
    continue;
  }
  if (!(globalThis as any).__alphaYahooProfileSession) {
    const start = await fetch("https://fc.yahoo.com", { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }, redirect: "manual" }).catch(() => null);
    const cookie = (start?.headers.getSetCookie?.() ?? []).map(line => line.split(";")[0]).join("; ");
    const crumbResponse = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", Cookie: cookie } });
    const crumb = (await crumbResponse.text()).trim();
    if (!crumbResponse.ok || !crumb || crumb.length > 40) throw new Error(`Yahoo gave no crumb (HTTP ${crumbResponse.status})`);
    writeJsonAtomic(path.join(output, "session.json"), { establishedAt: new Date().toISOString(), crumbLength: crumb.length, cookiePresent: Boolean(cookie) }, true);
    (globalThis as any).__alphaYahooProfileSession = { cookie, crumb };
  }
  const session = (globalThis as any).__alphaYahooProfileSession as { cookie: string; crumb: string };
  const answer = await fetchYahooAssetProfile(target.ticker, session.crumb, session.cookie, fetch, wait);
  requests += answer.attempts;
  if (answer.profile && answer.raw) {
    writeRaw(file, answer.raw);
    results.push({ ...target, status: "ok", ...answer.profile, attempts: answer.attempts, file, bytes: Buffer.byteLength(answer.raw), sha256: hash(answer.raw), capturedAt: new Date().toISOString() });
  } else {
    let errorFile: string | null = null;
    if (answer.raw) {
      errorFile = path.join(output, "errors", `${safe}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
      writeRaw(errorFile, answer.raw);
    }
    const row = { ...target, attempts: answer.attempts, error: answer.error, errorFile, at: new Date().toISOString() };
    results.push({ ...row, status: "todo" });
    todo.push(row);
  }
  save();
  if ((index + 1) % 50 === 0) log(`progress ${index + 1}/${targets.length}; ${todo.length} todo`);
  if (index + 1 < targets.length) await wait(1000);
}

save(todo.length ? "partial" : "complete");
log(JSON.stringify({ output, requests, counts: { targets: targets.length, ok: results.filter(row => row.status === "ok").length, resumed: results.filter(row => row.status === "resumed").length, todo: todo.length } }));
log(`next: npx tsx scripts/build-russell-sectors.mts --profiles ${output}`);
