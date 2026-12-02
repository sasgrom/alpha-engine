/**
 * The nightly refresh of the company outlook files (job desk-outlook-refresh; research input, no production write).
 *
 *   npx tsx scripts/refresh-desk-outlook.mts
 *
 * First the quarter's PC shipment release is looked for (lab src/outlook/pc_shipments.py collect) and the series read
 * from the linked companies' filings are rebuilt (lab src/outlook/linked_series.py).
 * Then, for every company that has a thesis file in the lab (src/outlook/companies/<TICKER>.json):
 *   0. look up Yahoo's earnings history and estimates once a day (lab src/outlook/yahoo_estimates.mts <TICKER>; one
 *      request, raw answer on D:); a failure is reported and the build uses the look-ups already saved
 *   1. export its stored signals from the app database (read-only): lab src/outlook/export_signals.mts <cik>
 *   2. build its outlook file: lab python -I src/outlook/build_outlook.py <TICKER>, which also keeps the day's copy
 *      under D:/research/alpha-engine/outlook/o1/daily/<date>/ (version two is tested forward on those copies)
 * Then scripts/build-desk-outlook.mts checks every built file and copies it for the desk.
 * A company whose step fails is reported and skipped; its previous desk file stays. The run fails at the end if any
 * company failed, so the job shows it. The lab must be committed: the build that the page shows has to be on record.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const lab = path.resolve("../alpha-engine-lab");
const companies = path.join(lab, "src/outlook/companies");
if (!existsSync(companies)) throw new Error(`No thesis files at ${companies}; nothing was built`);
const dirty = execFileSync("git", ["-C", lab, "status", "--porcelain", "--", "src/outlook"], { encoding: "utf8" }).trim();
if (dirty) throw new Error(`The lab's outlook code has uncommitted changes; commit it before the refresh:\n${dirty}`);

const run = (command: string, args: string[], cwd: string) => execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 20 * 60_000 });
// tsx through node itself: no shell, so no argument is ever re-read by one
const tsx = (script: string, args: string[] = []) => run(process.execPath, [path.resolve("node_modules/tsx/dist/cli.mjs"), script, ...args], process.cwd());
const failed: string[] = [];
let built = 0;
// the quarter's worldwide PC shipments (IDC's release, about ten days after a quarter ends): IDC's release index is
// asked only while a finished quarter has no row; a failure here leaves the series as it is
try {
  console.log(run("python", ["-I", "src/outlook/pc_shipments.py", "collect"], lab).trim());
} catch (error) {
  const detail = error as { stderr?: string; stdout?: string; message: string };
  console.error(`The PC shipments were not looked for: ${(detail.stderr || detail.stdout || detail.message).trim().split("\n").slice(-2).join(" | ")}`);
}
// the series read from the linked companies' filings (TSMC's monthly sales); a failure here leaves the previous series
try {
  console.log(run("python", ["-I", "src/outlook/linked_series.py", "tsmc"], lab).trim());
} catch (error) {
  const detail = error as { stderr?: string; message: string };
  console.error(`The linked series were not rebuilt: ${(detail.stderr || detail.message).trim().split("\n").slice(-2).join(" | ")}`);
}
// a file whose name starts with an underscore is not a company's (the lab's thesis list that needs no company
// knowledge, _generic.json): it has no ticker and nothing to build
for (const name of readdirSync(companies).filter((entry) => entry.endsWith(".json") && !entry.startsWith("_")).sort()) {
  const spec = JSON.parse(readFileSync(path.join(companies, name), "utf8")) as { ticker: string; cik: number };
  // the day's look-up of Yahoo's earnings history and estimates (one request a company, kept on D:): the consensus of
  // a quarter is read from it where Yahoo holds the release's own reported figure. A failure here leaves the look-ups
  // already saved, and the build goes on with them
  try {
    console.log(tsx(path.join(lab, "src/outlook/yahoo_estimates.mts"), [spec.ticker]).trim());
  } catch (error) {
    const detail = error as { stderr?: string; message: string };
    console.error(`${spec.ticker}: Yahoo's estimates were not looked up: ${(detail.stderr || detail.message).trim().split("\n").slice(-2).join(" | ")}`);
  }
  try {
    tsx(path.join(lab, "src/outlook/export_signals.mts"), [String(spec.cik)]);
    const output = run("python", ["-I", "src/outlook/build_outlook.py", spec.ticker], lab);
    console.log(output.split("\n")[0]);
    built++;
  } catch (error) {
    failed.push(spec.ticker);
    const detail = error as { stderr?: string; message: string };
    console.error(`${spec.ticker}: the build failed and is skipped: ${(detail.stderr || detail.message).trim().split("\n").slice(-3).join(" | ")}`);
  }
}
if (built > 0) console.log(tsx("scripts/build-desk-outlook.mts").trim());
console.log(JSON.stringify({ built, failed }));
if (failed.length) process.exit(1);
