/**
 * Reads the scheduler's runs from before its run history (worker/lib/operations-history.ts, 2026-12-05) back from
 * their log files, worker/.runs/<start in ms>-<job>.log: the start from the name, the end from the log's last write.
 * The result was not kept for them (status null), except for each job's last run, which the scheduler's state holds.
 * A run already in the history is skipped, so the script can be run again; the running job's log is left alone.
 *
 *   npx tsx scripts/backfill-operations-runs.mts [--dry-run]
 */
import path from "node:path";
import { loadOperationsState, OPERATIONS_RUNS_DIR } from "../worker/lib/operations-scheduler";
import { appendReadBackRuns, runsFromLogs } from "../worker/lib/operations-history";

const dryRun = process.argv.includes("--dry-run");
const { rows, skipped } = runsFromLogs(OPERATIONS_RUNS_DIR, loadOperationsState());
const files = dryRun || !rows.length ? [] : appendReadBackRuns(OPERATIONS_RUNS_DIR, rows);
const withResult = rows.filter((row) => row.status !== null).length;
const months = [...new Set(rows.map((row) => row.startedAt.slice(0, 7)))];
console.log(`[operations-history] ${dryRun ? "dry run · " : ""}${rows.length} runs read back (${withResult} with the result the state kept, ${rows.length - withResult} without) · ${skipped} already in the history or running · months ${months.join(", ") || "none"}${files.length ? ` · wrote ${files.map((file) => path.basename(file)).join(", ")}` : ""}`);
