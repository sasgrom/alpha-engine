import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { r1000TsxInvocation } from "../worker/lib/r1000-current-panel";
import { selectR1000StandardStage } from "../worker/lib/r1000-standard-universe";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : undefined; };
const universeFile = path.resolve(arg("--universe") ?? "worker/research-universe-r1000-standard.json");
const universe = JSON.parse(readFileSync(universeFile, "utf8"));
if (universe.schemaVersion !== 1 || !Array.isArray(universe.companies)) throw new Error("Invalid Russell standard-fundamentals universe");
const hash = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");
for (const input of universe.inputs) {
  if (statSync(input.path).size !== input.bytes || hash(input.path) !== input.sha256) throw new Error(`Russell standard universe input changed: ${input.path}`);
}
const all = process.argv.includes("--all");
const seed = Number(arg("--seed") ?? 36);
if (!Number.isInteger(seed)) throw new Error("The pilot seed must be an integer");
const selected = selectR1000StandardStage(universe.companies, all, seed);
if (selected.length !== (all ? universe.companies.length : 20)) throw new Error(`The stage selected ${selected.length} companies instead of ${all ? universe.companies.length : 20}`);
const control = all ? null : JSON.parse(readFileSync(universe.panel.entities, "utf8")).find((row: any) => row.ticker === "CVNA");
if (!all && (!control || !existsSync(path.join(universe.standard.dir, "company", `${control.cik}.json`)))) throw new Error("CVNA is not the expected published-standard control");
const buildCompanies = control ? [...selected, control].sort((a, b) => a.cik - b.cik) : selected;
if (new Set(buildCompanies.map(row => row.cik)).size !== (all ? selected.length : 21)) throw new Error("The selected companies are not distinct");
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const out = `D:/research/alpha-engine/fundamentals/standard-r1000/r1-${stamp}`;
if (existsSync(out)) throw new Error(`The pilot stamp already exists: ${out}`);
mkdirSync(out, { recursive: true });
if (!/^d:/i.test(realpathSync(out))) throw new Error("The Russell fundamentals pilot must stay on D:");
const standardDir = `${out.replaceAll("\\", "/")}/`;
const overrides = path.join(out, "overrides.json");
writeJsonAtomic(overrides, {});
const labRoot = path.resolve("../alpha-engine-lab");
const mainCommit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const labCommit = execFileSync("git", ["-C", labRoot, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const documentName = all ? "run.json" : "pilot.json", summaryName = all ? "stage2-summary.json" : "pilot-summary.json";
const pilotFile = path.join(out, documentName);
const pilot = {
  schemaVersion: 1, stage: all ? "stage2_all" : "stage1_pilot", status: "running", startedAt: new Date().toISOString(), seed,
  universe: { file: universeFile, sha256: hash(universeFile), counts: universe.counts },
  companies: selected,
  ...(control ? { control: { ...control, reason: "CVNA is already in the published S&P standard; retained as a control outside the 20 new-company pilot" } } : {}),
  inputs: universe.inputs,
  code: { mainCommit, labCommit, runnerSha256: hash(path.resolve("scripts/run-r1000-standard-pilot.mts")) },
  overrides: { file: overrides, companies: 0 },
  productionWrite: false, databaseWrite: false, pointerMoved: false,
};
writeJsonAtomic(pilotFile, pilot, true);
const env = { ...process.env, STANDARD_DIR: standardDir, STANDARD_OVERRIDES: overrides, ...(all ? { STANDARD_STATEMENT_FALLBACK: "1", STANDARD_COMPONENT_TOTALS_R1000: "1" } : {}) };
const timings: Record<string, number> = {};
const run = (name: string, command: string, args: string[]) => {
  const started = Date.now();
  const result = spawnSync(command, args, { cwd: process.cwd(), env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  writeFileSync(path.join(out, `${name}.log`), output);
  timings[name] = (Date.now() - started) / 1000;
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${name} failed with exit ${result.status}; see ${out}/${name}.log`);
};
try {
  const build = r1000TsxInvocation(path.join(labRoot, "src/fundamentals/build.mts"), [...buildCompanies.map(row => String(row.cik)), "--continue-on-error"]);
  run("build", build.command, build.args);
  const qa = r1000TsxInvocation(path.join(labRoot, "src/fundamentals/qa.mts"), []);
  run("qa", qa.command, qa.args);
  run("checks", "python", ["-I", path.join(labRoot, "src/fundamentals/checks.py"), standardDir]);
} catch (error) {
  writeJsonAtomic(pilotFile, { ...pilot, status: "failed", error: error instanceof Error ? error.message : String(error), timings }, true);
  throw error;
}
const read = (file: string) => JSON.parse(readFileSync(path.join(out, file), "utf8"));
const index = read("index.json"), qa = read("qa.json"), checks = read("checks.json"), todo = read("todo.json"), scale = read("scale-repairs.json");
const standardQa = JSON.parse(readFileSync(path.join(universe.standard.dir, "qa.json"), "utf8"));
const selectedCiks = new Set(selected.map(row => row.cik)), selectedByCik = new Map(selected.map(row => [row.cik, row]));
const coreMean = (company: any) => { const values = Object.values(company.core ?? {}).map(Number); return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0; };
const worstCompanies = qa.companies.filter((row: any) => selectedCiks.has(row.cik)).sort((a: any, b: any) => a.fields - b.fields || coreMean(a) - coreMean(b) || b.since2010 - a.since2010).slice(0, 3)
  .map((row: any) => ({ ...row, ticker: selectedByCik.get(row.cik)!.ticker, name: selectedByCik.get(row.cik)!.name }));
const tieOut = Object.entries(checks.tieOut).map(([code, value]: [string, any]) => {
  const compared = Number(value.equal ?? 0) + Number(value.different ?? 0);
  return { code, compared, equal: Number(value.equal ?? 0), different: Number(value.different ?? 0), equalShare: compared ? Number(value.equal ?? 0) / compared : null, examples: value.examples ?? [] };
});
const summary = {
  ...pilot,
  status: todo.count ? "complete_with_todo" : "complete",
  finishedAt: new Date().toISOString(),
  timings,
  counts: {
    newCompanies: selected.length, controls: control ? 1 : 0, indexedCompanies: index.companies.length, builtCompanyFiles: qa.summary.companies,
    todo: todo.count, companyQuartersSince2010: qa.summary.companyQuartersSince2010, scaleRepairs: scale.count,
  },
  perField: qa.fields.map((field: any) => {
    const standard = standardQa.fields.find((row: any) => row.code === field.code);
    return { code: field.code, coverage: field.coverage, standardCoverage: standard?.coverage ?? null, coverageDelta: standard ? +(field.coverage - standard.coverage).toFixed(4) : null,
      companiesAny: field.companiesAny, companies90: field.companies90, gaps: field.gaps, revisedShare: field.revisedShare };
  }),
  worstCompanies,
  qaChecks: qa.summary.checks,
  standardQaChecks: standardQa.summary.checks,
  tieOut,
  freshness: checks.freshness,
  sourceDownloads: 0,
  artifacts: [documentName, "index.json", "coverage.json", "scale-repairs.json", "todo.json", "qa.json", "checks.json", "overrides.json", "build.log", "qa.log", "checks.log"].map(file => ({ file, bytes: statSync(path.join(out, file)).size, sha256: hash(path.join(out, file)) })),
};
writeJsonAtomic(path.join(out, summaryName), summary, true);
console.log(JSON.stringify({ out, status: summary.status, counts: summary.counts, companies: all ? { count: selected.length } : selected.map(row => row.ticker), control: control?.ticker ?? null, worstCompanies: worstCompanies.map((row: any) => ({ cik: row.cik, ticker: row.ticker, fields: row.fields, coreMean: coreMean(row) })) }, null, 1));
