import "dotenv/config";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { secGet } from "../worker/lib/edgar";
import { listFilingsDetailed } from "../worker/lib/edgar-listing";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { r1000CompareSchwabBars, r1000CompanyFactsPeriod, r1000DeterministicSample, r1000LastCandle, r1000LatestFiling, r1000PanelCloseMatches, r1000ReusablePanelFreshness } from "../worker/lib/r1000-freshness";
import { createSchwabSession } from "../worker/lib/schwab-paced";
import { schwabDailyPriceHistoryPath } from "../worker/lib/schwab";
import { schwabSymbol } from "../worker/lib/schwab-price-series";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : null; };
const sha = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const universeFile = path.resolve(arg("--universe") ?? "worker/research-universe-r1000-current.json");
const universe = JSON.parse(readFileSync(universeFile, "utf8")) as { cik: number; ticker: string }[];
const count = Number(arg("--count") ?? 20), seed = Number(arg("--seed") ?? 35);
if (!Number.isInteger(count) || count < 1 || !Number.isInteger(seed)) throw new Error("--count must be positive and --seed an integer");
const market = process.argv.includes("--market");
const panelByCik = new Map<number, any>();
const panelMarketById = new Map<string, { date: string; close: number }>();
let panelPointer: any = null;
let sampleUniverse = universe;
if (market) {
  panelPointer = JSON.parse(readFileSync("D:/research/alpha-engine/engine/r1000-panel/current.json", "utf8"));
  const entities = JSON.parse(readFileSync(path.join(panelPointer.panel, "entities.json"), "utf8"));
  for (const entity of entities) panelByCik.set(entity.cik, entity);
  const members = spawnSync("python", ["-c", "import json,numpy as np,sys; z=np.load(sys.argv[1]); print(json.dumps(z['ids'][z['member'][-1]].tolist()))", path.join(panelPointer.panel, "member.npz")], { encoding: "utf8" });
  if (members.error || members.status !== 0) throw new Error(`Panel membership could not be read: ${members.stderr}`);
  const memberIds = new Set(JSON.parse(members.stdout));
  sampleUniverse = entities.filter((row: any) => row.priceSource && memberIds.has(row.id));
  if (!sampleUniverse.length) throw new Error("The current panel has no priced members to sample");
  const closeReader = `
import json,numpy as np,sys
z=np.load(sys.argv[1])
ids=z['ids'].tolist()
dates=z['dates'].tolist()
values=z['close']
columns={str(value):i for i,value in enumerate(ids)}
out={}
for id_ in json.loads(sys.argv[2]):
    column=columns[id_]
    finite=np.flatnonzero(np.isfinite(values[:,column]))
    if len(finite):
        out[id_]={'date':str(dates[finite[-1]]),'close':float(values[finite[-1],column])}
print(json.dumps(out))`;
  const closes = spawnSync("python", ["-c", closeReader, path.join(panelPointer.panel, "px.npz"), JSON.stringify([...memberIds])], { encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
  if (closes.error || closes.status !== 0) throw new Error(`Panel closes could not be read: ${closes.stderr}`);
  for (const [id, value] of Object.entries(JSON.parse(closes.stdout))) panelMarketById.set(id, value as { date: string; close: number });
}
const sample = r1000DeterministicSample(sampleUniverse, count, seed);
const scope = { sample: sample.map(row => row.cik), market, sampling: market ? "all-priced-members" : "universe", panel: panelPointer?.panel ?? null, universeSha256: sha(readFileSync(universeFile)) };
const codeHash = sha([fileURLToPath(import.meta.url), "worker/lib/r1000-freshness.ts"].map(file => readFileSync(path.resolve(file))).join("\0"));
const root = path.resolve(arg("--resume") ?? arg("--out") ?? `D:/research/alpha-engine/engine/r1000-freshness/${new Date().toISOString().replaceAll(":", "").replaceAll(".", "")}`);
mkdirSync(root, { recursive: true });
if (!/^d:/i.test(realpathSync(root))) throw new Error("Freshness evidence must resolve to D:");
const runFile = path.join(root, "run.json");
let manifest: any = { schemaVersion: 1, status: "running", pid: process.pid, scope, codeHash, results: [] };
if (arg("--resume")) {
  const previous = JSON.parse(readFileSync(runFile, "utf8"));
  if (previous.schemaVersion !== 1 || previous.codeHash !== codeHash || JSON.stringify(previous.scope) !== JSON.stringify(scope)) throw new Error("Freshness resume identity differs");
  manifest = previous;
}
mkdirSync(path.join(root, "companies"), { recursive: true });
const completed = new Set(manifest.results.filter((row: any) => row.pass === true).map((row: any) => row.cik));
let schwabRequests = 0;
function save() {
  const latest = new Map<number, any>();
  for (const row of manifest.results) latest.set(row.cik, row);
  manifest.results = [...latest.values()];
  manifest.counts = { companies: manifest.results.length, passed: manifest.results.filter((row: any) => row.pass).length, failed: manifest.results.filter((row: any) => !row.pass).length };
  manifest.status = manifest.results.length === sample.length && manifest.results.every((row: any) => row.pass) ? "complete" : "partial";
  manifest.schwabRequests = schwabRequests;
  manifest.updatedAt = new Date().toISOString();
  writeJsonAtomic(runFile, manifest, true);
}
save();
const schwab = market ? createSchwabSession({ log: line => console.log(`[freshness] ${line}`) }) : null;
const schwabGet = async (pathname: string) => { schwabRequests++; return schwab!.get(pathname); };
await schwab?.prepare();
for (const company of sample) {
  if (completed.has(company.cik)) {
    const checkpoint = manifest.results.find((row: any) => row.cik === company.cik);
    if (sha(readFileSync(checkpoint.checkpoint.file)) !== checkpoint.checkpoint.sha256) throw new Error(`Damaged freshness checkpoint: ${company.ticker}`);
    console.log(`[freshness] ${company.ticker} resumed`);
    continue;
  }
  let result: any = { cik: company.cik, ticker: company.ticker, pass: false };
  try {
    const sourceFilings = await listFilingsDetailed(company.cik);
    const sourceLatest = r1000LatestFiling(sourceFilings);
    const cached = JSON.parse(readFileSync(path.resolve("worker/cache/edgar", String(company.cik), "manifest.json"), "utf8"));
    const cachedLatest = r1000LatestFiling(cached);
    const sourceText = await (await secGet(`https://data.sec.gov/api/xbrl/companyfacts/CIK${String(company.cik).padStart(10, "0")}.json`)).text();
    const sourceFacts = JSON.parse(sourceText), cachedFacts = JSON.parse(readFileSync(path.resolve("worker/cache/companyfacts", `${company.cik}.json`), "utf8"));
    const factsManifest = JSON.parse(readFileSync(path.resolve("worker/cache/companyfacts/manifest", `${company.cik}.json`), "utf8"));
    const sourcePeriod = r1000CompanyFactsPeriod(sourceFacts), cachedPeriod = r1000CompanyFactsPeriod(cachedFacts);
    const sourceFactsHash = sha(JSON.stringify(sourceFacts)), cachedFactsHash = sha(JSON.stringify(cachedFacts));
    const filingPass = Boolean(sourceLatest && cachedLatest && sourceLatest.accessionNo === cachedLatest.accessionNo && sourceLatest.form === cachedLatest.form && sourceLatest.filingDate === cachedLatest.filingDate);
    const factsPass = sourcePeriod !== null && cachedPeriod !== null && sourcePeriod === cachedPeriod && sourceFactsHash === cachedFactsHash && factsManifest.rawSha256 === cachedFactsHash;
    result = {
      ...result,
      filing: { source: sourceLatest, cached: cachedLatest, sourceNormalizedHash: sha(JSON.stringify(sourceFilings)), pass: filingPass },
      facts: { sourcePeriod, cachedPeriod, sourcePayloadHash: sourceFactsHash, cachedPayloadHash: cachedFactsHash, sourceBodySha256: sha(sourceText), manifestSha256: factsManifest.rawSha256, pass: factsPass },
    };
    if (schwab) {
      const raw = await schwabGet(schwabDailyPriceHistoryPath(schwabSymbol(company.ticker), Date.now()));
      const freshCapturedAt = new Date().toISOString();
      const freshPayload = JSON.parse(raw);
      const source = r1000LastCandle(freshPayload);
      const cachedSource = ["D:/research/alpha-engine/schwab-r1000", "D:/research/alpha-engine/schwab-sp500", "D:/research/alpha-engine/schwab"]
        .map(root => ({ root, file: path.join(root, "pricehistory", `${company.ticker}.json`) })).find(row => existsSync(row.file));
      if (!cachedSource) throw new Error(`No cached Schwab history for ${company.ticker}`);
      const cachedBody = readFileSync(cachedSource.file);
      const cached = r1000LastCandle(JSON.parse(cachedBody.toString("utf8")));
      const cachedManifestFile = path.join(cachedSource.root, "manifest.json");
      const cachedManifestBody = readFileSync(cachedManifestFile);
      const cachedManifest = JSON.parse(cachedManifestBody.toString("utf8"));
      const cachedCapture = (Array.isArray(cachedManifest.tickers) ? cachedManifest.tickers : []).filter((row: any) => row.ticker === company.ticker && row.status === "complete" && typeof row.capturedAt === "string").sort((a: any, b: any) => a.capturedAt.localeCompare(b.capturedAt)).at(-1);
      const comparison = r1000CompareSchwabBars(JSON.parse(cachedBody.toString("utf8")), freshPayload, typeof cachedCapture?.capturedAt === "string" ? cachedCapture.capturedAt : null, freshCapturedAt);
      result.schwab = { ...comparison, source, cached, cachedFile: cachedSource.file, cachedManifestFile, cachedManifestSha256: sha(cachedManifestBody), sourceBodySha256: sha(raw), cachedBodySha256: sha(cachedBody), pass: comparison.pass };
      const entity = panelByCik.get(company.cik);
      const panelPrice = panelMarketById.get(String(entity?.id)) ?? null;
      const comparisonToPanel = r1000PanelCloseMatches(panelPrice?.close ?? null, source?.close ?? null);
      result.panel = { panel: panelPointer.panel, last: panelPrice?.date ?? null, close: panelPrice?.close ?? null, sourceClose: source?.close ?? null, ...comparisonToPanel, pass: Boolean(source && panelPrice?.date === source.date && comparisonToPanel.pass) };
    }
    result.pass = result.filing.pass && result.facts.pass && (!schwab || result.schwab.pass && result.panel.pass);
  } catch (error) {
    result.error = String(error).slice(0, 500);
  }
  const file = path.join(root, "companies", `${company.cik}-${Date.now()}.json`);
  writeJsonAtomic(file, result, true);
  manifest.results.push({ ...result, checkpoint: { file, sha256: sha(readFileSync(file)) } });
  save();
  console.log(`[freshness] ${company.ticker}: ${result.pass ? "pass" : "fail"}${result.schwab?.status === "provisional bar replaced" ? " provisional bar replaced" : ""}${result.error ? ` ${result.error}` : ""}`);
}
if (schwab) {
  const pointer = JSON.parse(readFileSync("D:/research/alpha-engine/engine/r1000-panel/current.json", "utf8"));
  const panelFile = path.join(pointer.panel, "px.npz");
  const panelDate = spawnSync("python", ["-c", "import numpy as np,sys; print(np.load(sys.argv[1])['dates'][-1])", panelFile], { encoding: "utf8" });
  if (panelDate.error || panelDate.status !== 0) throw new Error(`Panel date could not be read: ${panelDate.stderr}`);
  const date = panelDate.stdout.trim();
  if (r1000ReusablePanelFreshness(manifest.panel, pointer.panel, date)) console.log("[freshness] panel benchmark resumed");
  else {
    const benchmarkRaw = await schwabGet(schwabDailyPriceHistoryPath("SPY", Date.now()));
    const benchmark = r1000LastCandle(JSON.parse(benchmarkRaw));
    manifest.panel = { panel: pointer.panel, date, benchmark, benchmarkBodySha256: sha(benchmarkRaw), pass: date === benchmark?.date };
  }
  save();
}
manifest.pass = manifest.status === "complete" && (!schwab || manifest.panel?.pass === true);
save();
console.log(JSON.stringify({ runFile, pass: manifest.pass, counts: manifest.counts, panel: manifest.panel ?? null }, null, 1));
if (!manifest.pass) process.exitCode = 1;
