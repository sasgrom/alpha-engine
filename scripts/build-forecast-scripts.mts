/**
 * The desk's forecast scripts (job desk-forecast-scripts; research input, no production write and no database write).
 *
 *   npx tsx scripts/build-forecast-scripts.mts
 *
 * 1. Refuses uncommitted lab code under src/engine2/figures, consensus and portfolio (everything the set-up imports):
 *    the estimates the page shows, and the forward record they leave, have to be on record.
 * 2. Runs the lab's set-up ib2 (python -I src/engine2/figures/forecast_scripts.py): for every company of the desk
 *    snapshot with standard fundamentals, the estimate of the next quarter's revenue, net income and EPS from what was
 *    public before today, with the weight each part has earned on that company. The lab writes a stamped build under
 *    D:/research/alpha-engine/engine/figures/desk and moves the pointer current.json to it; it keeps the day's
 *    estimates under engine/figures/ib2/forward, to be scored when the quarters are reported. A file error stops the
 *    run; a run with more than 12 failed companies or fewer than 1,000 scripts writes nothing.
 * 3. Checks the pointed build (worker/lib/forecast-scripts.ts): today's, of this set-up and schema, with at least 1,000
 *    scripts. A company the run left out is named and the job ends with an error; the desk reads the build as it is.
 * 4. Scores the forward record (python -I src/engine2/figures/forward_score.py): every estimate written before a
 *    quarter's figures were public, held against the reported figures once the quarter is in the standard. It rewrites
 *    engine/figures/ib2/forward-score.json from the forward files, which are never rewritten. A scorer that fails ends
 *    the job with an error after the build is published.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { forecastScriptsLine, forwardRecordLine, type ForecastScriptsSummary, type ForwardScoreSummary } from "../worker/lib/forecast-scripts";

const lab = path.resolve("../alpha-engine-lab");
const ENGINE = "D:/research/alpha-engine/engine";
const POINTER = `${ENGINE}/figures/desk/current.json`;
const FORWARD_SCORE = `${ENGINE}/figures/ib2/forward-score.json`;
const CODE = ["src/engine2/figures", "src/engine2/consensus", "src/engine2/portfolio"];

// D: may be away: a stop before anything runs
if (!existsSync(ENGINE)) throw new Error(`Forecast scripts: ${ENGINE} is not reachable; nothing was run`);
const dirty = execFileSync("git", ["-C", lab, "status", "--porcelain", "--", ...CODE], { encoding: "utf8" }).trim();
if (dirty) throw new Error(`The lab's forecast-script code has uncommitted changes; commit it before the run:\n${dirty}`);

const local = new Date();
const today = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, "0")}-${String(local.getDate()).padStart(2, "0")}`;
const run = spawnSync("python", ["-I", "src/engine2/figures/forecast_scripts.py"], { cwd: lab, encoding: "utf8", timeout: 45 * 60_000, maxBuffer: 64 * 1024 * 1024 });
const tail = (text: string | null) => (text ?? "").trim().split("\n").slice(-12).join("\n");

if (!existsSync(POINTER)) throw new Error(`Forecast scripts: no pointer at ${POINTER}; the run ended with ${run.status ?? run.signal}:\n${tail(run.stderr)}`);
const pointer = JSON.parse(readFileSync(POINTER, "utf8")) as { dir: string };
const summary = JSON.parse(readFileSync(path.join(pointer.dir, "summary.json"), "utf8")) as ForecastScriptsSummary;
let line: string;
try {
  line = forecastScriptsLine(summary, today);
} catch (error) {
  throw new Error(`${(error as Error).message}\nThe run ended with ${run.status ?? run.signal}:\n${tail(run.stderr)}`);
}
if (run.status !== 0) throw new Error(`Forecast scripts: the run ended with ${run.status ?? run.signal} after publishing ${pointer.dir}:\n${tail(run.stderr)}`);
console.log(`[forecast-scripts] ${line} · ${pointer.dir}`);

const score = spawnSync("python", ["-I", "src/engine2/figures/forward_score.py"], { cwd: lab, encoding: "utf8", timeout: 15 * 60_000, maxBuffer: 64 * 1024 * 1024 });
if (score.status !== 0) throw new Error(`Forecast scripts: ${pointer.dir} is published; the forward record was not scored (${score.status ?? score.signal}):\n${tail(score.stderr)}`);
console.log(`[forecast-scripts] ${forwardRecordLine(JSON.parse(readFileSync(FORWARD_SCORE, "utf8")) as ForwardScoreSummary)}`);
