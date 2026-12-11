/**
 * The nightly refresh of the outlook files made from the sector templates (job desk-outlook-universe; research input,
 * no production write). Owner, 2026-12-02: the Company Outlook for the whole S&P 500; 2026-12-08: for every company we
 * hold, the index lists only filters (lab rule u1).
 *
 *   npx tsx scripts/refresh-desk-outlook-universe.mts [--workers 8]
 *
 * 1. Refuses an uncommitted lab src/outlook: the build the page shows has to be on record.
 * 2. Builds the companies of the lab's companies/sector/ folder in slices (rule u1 section 4, lab
 *    docs/outlook-universe-u1-2026-12-08.md; python -I src/outlook/sectors/build_universe.py --record --slice-minutes
 *    25): each run builds the day's companies still unbuilt for at most 25 minutes, eight at a time, and ends, so the
 *    scheduler's other jobs run between two slices; the job runs every half hour of the evening and the night. Per
 *    company: its signals exported from the app database (read-only), its outlook built without the full daily copy; a
 *    company that fails twice more is listed and skipped (the owner's skip rule). The day's company list and the
 *    outlook's code (a hash of the lab's src/outlook files and the lab files they import) are fixed by its first slice
 *    (from 18:30 local); a slice that finds that code changed stops with an error, and a lab commit that leaves those
 *    files alone does not. The
 *    slice that finishes the day writes its forward record: D:/research/alpha-engine/outlook/forward/<day>.jsonl, one
 *    line per company built that day (version one's forecast as made, never rewritten later). A slice that leaves
 *    companies for the next one, or finds no day to build, ends here without error.
 * 3. When the day is finished: checks and copies every built file for the desk (scripts/build-desk-outlook.mts; a
 *    defective file is skipped).
 * 4. Scores the forward record by rule f1 (lab docs/forward-score-f1-2026-12-06.md; python -I
 *    src/outlook/forward_score.py), then checks and copies the score for the desk page Research > Forward record
 *    (scripts/build-desk-outlook-forward.mts). The outlook files are already copied by then: a score that fails
 *    leaves the desk's earlier score in place and ends the job in error.
 * The hand-written companies (AMD, CVX, JPM) stay with the morning refresh (desk-outlook-refresh).
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const lab = path.resolve("../alpha-engine-lab");
const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const workers = Number(arg("--workers") ?? 8);
if (!Number.isInteger(workers) || workers < 1 || workers > 12) throw new Error("--workers must be 1 to 12");
const dirty = execFileSync("git", ["-C", lab, "status", "--porcelain", "--", "src/outlook"], { encoding: "utf8" }).trim();
if (dirty) throw new Error(`The lab's outlook code has uncommitted changes; commit it before the refresh:\n${dirty}`);

const startedAt = Date.now();
const built = spawnSync("python", ["-I", "src/outlook/sectors/build_universe.py", "--workers", String(workers), "--record", "--slice-minutes", "25"], { cwd: lab, stdio: "inherit", timeout: 2 * 3_600_000 });
const lastSlicePath = "D:/research/alpha-engine/outlook/logs/universe/days/last-slice.json";
const last = existsSync(lastSlicePath) ? JSON.parse(readFileSync(lastSlicePath, "utf8")) as { at: string; status: string; day: string | null; abandoned?: { day: string; built: number; of: number }[] } : null;
if (!last || Date.parse(last.at) < startedAt - 60_000) throw new Error(`The universe build ended with ${built.status ?? built.signal} and left no report of this slice`);
const abandoned = (last.abandoned ?? []).map((gone) => `${gone.day} (${gone.built} of ${gone.of} built)`).join(", ");
const failAbandoned = () => { if (abandoned) throw new Error(`An unfinished day was abandoned without its forward record: ${abandoned}`); };
if (built.status === 10 || built.status === 11) {
  console.log(built.status === 10 ? `Day ${last.day}: companies are left for the next slice` : "No day to build now");
  failAbandoned();
  process.exit(0);
}
if (built.status !== 0) throw new Error(`The universe build ended with ${built.status ?? built.signal} (${last.status}); the desk files were not copied`);
const env = { ...process.env, OUTLOOK_TODAY: last.day! };
const tsx = path.resolve("node_modules/tsx/dist/cli.mjs");
const copied = spawnSync(process.execPath, [tsx, "scripts/build-desk-outlook.mts"], { stdio: "inherit", timeout: 30 * 60_000, env });
if (copied.status !== 0) process.exit(copied.status ?? 1);

const scored = spawnSync("python", ["-I", "src/outlook/forward_score.py"], { cwd: lab, stdio: "inherit", timeout: 30 * 60_000, env });
if (scored.status !== 0) throw new Error(`The forward score ended with ${scored.status ?? scored.signal}; the outlook files are copied, the desk keeps its earlier score`);
const served = spawnSync(process.execPath, [tsx, "scripts/build-desk-outlook-forward.mts"], { stdio: "inherit", timeout: 5 * 60_000, env });
if (served.status !== 0) process.exit(served.status ?? 1);
failAbandoned();
