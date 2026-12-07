/**
 * The nightly refresh of the outlook files made from the sector templates (job desk-outlook-universe; research input,
 * no production write). Owner, 2026-12-02: the Company Outlook for the whole S&P 500.
 *
 *   npx tsx scripts/refresh-desk-outlook-universe.mts [--workers 8]
 *
 * 1. Refuses an uncommitted lab src/outlook: the build the page shows has to be on record.
 * 2. Builds every company of the lab's companies/sector/ folder (python -I src/outlook/sectors/build_universe.py
 *    --record): each company's signals exported from the app database (read-only), its outlook built, eight at a time,
 *    without the full daily copy; a company that fails twice more is listed and skipped (the owner's skip rule). Then
 *    the day's forward record: D:/research/alpha-engine/outlook/forward/<day>.jsonl, one line per company built that
 *    day (version one's forecast as made, never rewritten later).
 * 3. Checks and copies every built file for the desk (scripts/build-desk-outlook.mts; a defective file is skipped).
 * 4. Scores the forward record by rule f1 (lab docs/forward-score-f1-2026-12-06.md; python -I
 *    src/outlook/forward_score.py), then checks and copies the score for the desk page Research > Forward record
 *    (scripts/build-desk-outlook-forward.mts). The outlook files are already copied by then: a score that fails
 *    leaves the desk's earlier score in place and ends the job in error.
 * The hand-written companies (AMD, CVX, JPM) stay with the morning refresh (desk-outlook-refresh).
 */
import { execFileSync, spawnSync } from "node:child_process";
import path from "node:path";

const lab = path.resolve("../alpha-engine-lab");
const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const workers = Number(arg("--workers") ?? 8);
if (!Number.isInteger(workers) || workers < 1 || workers > 12) throw new Error("--workers must be 1 to 12");
const dirty = execFileSync("git", ["-C", lab, "status", "--porcelain", "--", "src/outlook"], { encoding: "utf8" }).trim();
if (dirty) throw new Error(`The lab's outlook code has uncommitted changes; commit it before the refresh:\n${dirty}`);

const built = spawnSync("python", ["-I", "src/outlook/sectors/build_universe.py", "--workers", String(workers), "--record"], { cwd: lab, stdio: "inherit", timeout: 4 * 3_600_000 });
if (built.status !== 0) throw new Error(`The universe build ended with ${built.status ?? built.signal}; the desk files were not copied`);
const tsx = path.resolve("node_modules/tsx/dist/cli.mjs");
const copied = spawnSync(process.execPath, [tsx, "scripts/build-desk-outlook.mts"], { stdio: "inherit", timeout: 30 * 60_000 });
if (copied.status !== 0) process.exit(copied.status ?? 1);

const scored = spawnSync("python", ["-I", "src/outlook/forward_score.py"], { cwd: lab, stdio: "inherit", timeout: 30 * 60_000 });
if (scored.status !== 0) throw new Error(`The forward score ended with ${scored.status ?? scored.signal}; the outlook files are copied, the desk keeps its earlier score`);
const served = spawnSync(process.execPath, [tsx, "scripts/build-desk-outlook-forward.mts"], { stdio: "inherit", timeout: 5 * 60_000 });
if (served.status !== 0) process.exit(served.status ?? 1);
