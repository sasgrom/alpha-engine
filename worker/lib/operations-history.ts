/**
 * The history of the scheduler's runs: one JSON line a finished run (done, error, stopped, a failed preflight, a run
 * the scheduler's restart interrupted), in one file a month under worker/.runs/operations-runs/ (YYYY-MM.jsonl, by
 * the run's start). The scheduler's state keeps only the last run of each job; this keeps them all. Runs from before
 * 2026-12-05 are read from their log files by scripts/backfill-operations-runs.mts: their start (the log's name) and
 * the log's last write, without a result (status null), since the scheduler did not keep it.
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export const OPERATIONS_HISTORY_SCHEMA_VERSION = 1;

export interface OperationHistoryRun {
  v: typeof OPERATIONS_HISTORY_SCHEMA_VERSION;
  runId: string;
  jobId: string;
  trigger: "cron" | "dependency" | "manual" | null;
  startedAt: string;
  endedAt: string | null;
  /** null: a run read back from its log file, whose result was not kept. */
  status: "done" | "error" | "killed" | null;
  exitCode: number | null;
  error: string | null;
  /** "scheduler": written when the run ended; "log": read back from its log file. */
  source: "scheduler" | "log";
}

export const historyDir = (runsDir: string) => path.join(runsDir, "operations-runs");
export const historyFile = (runsDir: string, startedAt: string) => path.join(historyDir(runsDir), `${startedAt.slice(0, 7)}.jsonl`);

/** Appends a finished run; a failure to write must never end the scheduler, so it is reported and swallowed. */
export function appendRunHistory(runsDir: string, run: { runId: string; jobId: string; trigger: OperationHistoryRun["trigger"]; startedAt: string; endedAt: string | null; status: string; exitCode: number | null; error: string | null }): void {
  const status = run.status === "done" || run.status === "error" || run.status === "killed" ? run.status : "error";
  const line: OperationHistoryRun = {
    v: OPERATIONS_HISTORY_SCHEMA_VERSION, runId: run.runId, jobId: run.jobId, trigger: run.trigger, startedAt: run.startedAt, endedAt: run.endedAt,
    status, exitCode: run.exitCode, error: run.error ? run.error.slice(0, 300) : null, source: "scheduler",
  };
  try {
    mkdirSync(historyDir(runsDir), { recursive: true });
    appendFileSync(historyFile(runsDir, run.startedAt), `${JSON.stringify(line)}\n`);
  } catch (error) {
    console.error(`[operations] run history not written for ${run.runId}: ${String(error).slice(0, 200)}`);
  }
}

/** The runs that started from `since` on, from the month files that can hold them; a line that does not parse is skipped. */
export function readRunHistory(runsDir: string, since: string): OperationHistoryRun[] {
  const dir = historyDir(runsDir);
  if (!existsSync(dir)) return [];
  const months = readdirSync(dir).filter((name) => /^\d{4}-\d{2}\.jsonl$/.test(name) && name.slice(0, 7) >= since.slice(0, 7)).sort();
  const runs = new Map<string, OperationHistoryRun>();
  for (const name of months) {
    for (const text of readFileSync(path.join(dir, name), "utf8").split(/\r?\n/)) {
      if (!text.trim()) continue;
      try {
        const run = JSON.parse(text) as OperationHistoryRun;
        if (run.v !== OPERATIONS_HISTORY_SCHEMA_VERSION || run.startedAt < since) continue;
        // the scheduler's own line wins over a line read back from the log of the same run
        const held = runs.get(run.runId);
        if (!held || (held.source === "log" && run.source === "scheduler")) runs.set(run.runId, run);
      } catch { /* a torn last line of a running append */ }
    }
  }
  return [...runs.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export interface JobRunSummary {
  jobId: string;
  runs: number;
  failed: number;
  /** Runs without a kept result (read back from their logs). */
  unknown: number;
  /** Median minutes of the runs with an end. */
  medianMinutes: number | null;
  lastFailure: { startedAt: string; error: string | null } | null;
  /** The results of the newest runs, newest first (at most STRIP_RUNS): a row of marks on the page. */
  strip: Array<OperationHistoryRun["status"]>;
  /** Newest first, at most `keep`. */
  recent: Array<Pick<OperationHistoryRun, "runId" | "trigger" | "startedAt" | "endedAt" | "status" | "exitCode" | "error" | "source">>;
}

export const STRIP_RUNS = 14;

/** Each job's runs over the period: counts, the median length, the last failure and the newest runs. */
export function summarizeRunHistory(runs: OperationHistoryRun[], keep = 30): JobRunSummary[] {
  const byJob = new Map<string, OperationHistoryRun[]>();
  for (const run of runs) byJob.set(run.jobId, [...(byJob.get(run.jobId) ?? []), run]);
  const out: JobRunSummary[] = [];
  for (const [jobId, list] of byJob) {
    const sorted = [...list].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const minutes = sorted.filter((run) => run.endedAt).map((run) => (Date.parse(run.endedAt!) - Date.parse(run.startedAt)) / 60_000).filter((value) => Number.isFinite(value) && value >= 0).sort((a, b) => a - b);
    const middle = minutes.length ? (minutes.length % 2 ? minutes[(minutes.length - 1) / 2] : (minutes[minutes.length / 2 - 1] + minutes[minutes.length / 2]) / 2) : null;
    const failure = sorted.find((run) => run.status === "error" || run.status === "killed");
    out.push({
      jobId,
      runs: sorted.length,
      failed: sorted.filter((run) => run.status === "error" || run.status === "killed").length,
      unknown: sorted.filter((run) => run.status === null).length,
      medianMinutes: middle === null ? null : Math.round(middle * 10) / 10,
      lastFailure: failure ? { startedAt: failure.startedAt, error: failure.error } : null,
      strip: sorted.slice(0, STRIP_RUNS).map((run) => run.status),
      recent: sorted.slice(0, keep).map(({ runId, trigger, startedAt, endedAt, status, exitCode, error, source }) => ({ runId, trigger, startedAt, endedAt, status, exitCode, error, source })),
    });
  }
  return out.sort((a, b) => a.jobId.localeCompare(b.jobId));
}

export interface RunHistoryView {
  days: number;
  since: string;
  /** The earliest start in the period, so the page can say when the history begins inside it. */
  firstRun: string | null;
  runs: number;
  failed: number;
  unknown: number;
  jobs: JobRunSummary[];
}

let memo: { key: string; runs: OperationHistoryRun[] } | null = null;

/** The period's runs, read again only when a month file changed or the period moved by an hour. */
function periodRuns(runsDir: string, since: string): OperationHistoryRun[] {
  const dir = historyDir(runsDir);
  const files = existsSync(dir) ? readdirSync(dir).filter((name) => /^\d{4}-\d{2}\.jsonl$/.test(name) && name.slice(0, 7) >= since.slice(0, 7)).sort() : [];
  const key = `${runsDir}|${since.slice(0, 13)}|${files.map((name) => { const stat = statSync(path.join(dir, name)); return `${name}:${stat.size}:${stat.mtimeMs}`; }).join(",")}`;
  if (memo?.key !== key) memo = { key, runs: readRunHistory(runsDir, `${since.slice(0, 13)}:00:00.000Z`) };
  return memo.runs;
}

/** The Runs tab's view of the last `days` days: totals and each job's summary, without the run lists. */
export function runHistoryView(runsDir: string, days: number, now = Date.now()): RunHistoryView {
  const since = new Date(now - days * 86_400_000).toISOString();
  const runs = periodRuns(runsDir, since);
  return {
    days,
    since: `${since.slice(0, 13)}:00:00.000Z`,
    firstRun: runs.length ? runs[runs.length - 1].startedAt : null,
    runs: runs.length,
    failed: runs.filter((run) => run.status === "error" || run.status === "killed").length,
    unknown: runs.filter((run) => run.status === null).length,
    jobs: summarizeRunHistory(runs, 0),
  };
}

/** One job's runs over the last `days` days, newest first, at most `keep`. */
export function jobRunHistory(runsDir: string, jobId: string, days: number, keep = 60, now = Date.now()): JobRunSummary["recent"] {
  const since = new Date(now - days * 86_400_000).toISOString();
  return summarizeRunHistory(periodRuns(runsDir, since).filter((run) => run.jobId === jobId), keep)[0]?.recent ?? [];
}

type KeptRun = { runId: string; jobId: string; trigger: OperationHistoryRun["trigger"]; startedAt: string; endedAt: string | null; status: string; exitCode: number | null; error: string | null };

/**
 * The runs to read back from the log files of `runsDir` (`<start in ms>-<job>.log`) that the history does not hold:
 * a job's last run with the result the scheduler's state kept, any other with its start and the log's last write and
 * no result. The running job's log is left alone. Returned oldest first, with the number skipped.
 */
export function runsFromLogs(runsDir: string, state: { current: { runId: string } | null; lastRuns: Record<string, KeptRun> }): { rows: OperationHistoryRun[]; skipped: number } {
  const known = new Set(readRunHistory(runsDir, "0000-00-00").map((run) => run.runId));
  const lastRuns = new Map(Object.values(state.lastRuns).map((run) => [run.runId, run]));
  const rows: OperationHistoryRun[] = [];
  let skipped = 0;
  for (const name of readdirSync(runsDir)) {
    const match = /^(\d{13})-([a-z0-9][a-z0-9-]*)\.log$/.exec(name);
    if (!match) continue;
    const runId = name.slice(0, -4);
    if (known.has(runId) || state.current?.runId === runId) { skipped++; continue; }
    const last = lastRuns.get(runId);
    if (last && last.status !== "running") {
      rows.push({
        v: OPERATIONS_HISTORY_SCHEMA_VERSION, runId, jobId: last.jobId, trigger: last.trigger, startedAt: last.startedAt, endedAt: last.endedAt,
        status: last.status === "done" || last.status === "killed" ? last.status : "error", exitCode: last.exitCode, error: last.error ? last.error.slice(0, 300) : null, source: "scheduler",
      });
      continue;
    }
    const startedAt = new Date(Number(match[1])).toISOString();
    const endedAt = new Date(statSync(path.join(runsDir, name)).mtimeMs).toISOString();
    rows.push({ v: OPERATIONS_HISTORY_SCHEMA_VERSION, runId, jobId: match[2], trigger: null, startedAt, endedAt: endedAt >= startedAt ? endedAt : null, status: null, exitCode: null, error: null, source: "log" });
  }
  return { rows: rows.sort((a, b) => a.startedAt.localeCompare(b.startedAt)), skipped };
}

/** Appends read-back runs to their month files; returns the files written. */
export function appendReadBackRuns(runsDir: string, rows: OperationHistoryRun[]): string[] {
  const months = new Map<string, string[]>();
  for (const row of rows) {
    const file = historyFile(runsDir, row.startedAt);
    months.set(file, [...(months.get(file) ?? []), JSON.stringify(row)]);
  }
  mkdirSync(historyDir(runsDir), { recursive: true });
  for (const [file, lines] of months) appendFileSync(file, `${lines.join("\n")}\n`);
  return [...months.keys()];
}
