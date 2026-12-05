import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync, appendFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { appendReadBackRuns, appendRunHistory, historyFile, jobRunHistory, readRunHistory, runHistoryView, runsFromLogs, summarizeRunHistory, type OperationHistoryRun } from "./operations-history";

let dir: string | null = null;
const runsDir = () => (dir ??= mkdtempSync(path.join(tmpdir(), "ops-history-")));
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = null;
});

const ended = (jobId: string, startedAt: string, minutes: number, status: string, extra: Partial<{ error: string; exitCode: number }> = {}) => ({
  runId: `${Date.parse(startedAt)}-${jobId}`, jobId, trigger: "cron" as const, startedAt, endedAt: new Date(Date.parse(startedAt) + minutes * 60_000).toISOString(),
  status, exitCode: status === "done" ? 0 : (extra.exitCode ?? 1), error: extra.error ?? null,
});

describe("the scheduler's run history", () => {
  it("keeps one line a finished run in the month of its start, and reads the runs from a day on, newest first", () => {
    appendRunHistory(runsDir(), ended("edgar", "2026-11-30T23:50:00.000Z", 20, "done"));
    appendRunHistory(runsDir(), ended("edgar", "2026-12-01T23:50:00.000Z", 30, "error", { error: "HTTP 503" }));
    appendRunHistory(runsDir(), ended("schwab", "2026-12-02T01:00:00.000Z", 5, "running"));
    expect(readFileSync(historyFile(runsDir(), "2026-11-30T23:50:00.000Z"), "utf8").trim().split("\n")).toHaveLength(1);
    const runs = readRunHistory(runsDir(), "2026-12-01T00:00:00.000Z");
    expect(runs.map((run) => [run.jobId, run.status])).toEqual([["schwab", "error"], ["edgar", "error"]]);
    expect(runs[1]).toMatchObject({ error: "HTTP 503", exitCode: 1, source: "scheduler", v: 1 });
    expect(readRunHistory(runsDir(), "2026-11-01")).toHaveLength(3);
  });

  it("prefers the scheduler's line of a run to one read back from its log, and skips a torn line", () => {
    const run = ended("edgar", "2026-12-01T10:00:00.000Z", 10, "done");
    const file = historyFile(runsDir(), run.startedAt);
    mkdirSync(path.dirname(file), { recursive: true });
    appendFileSync(file, `${JSON.stringify({ ...run, v: 1, status: null, exitCode: null, source: "log" })}\n`);
    appendRunHistory(runsDir(), run);
    appendFileSync(file, '{"v":1,"runId":"17');
    const runs = readRunHistory(runsDir(), "2026-12-01");
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ source: "scheduler", status: "done" });
  });

  it("sums each job's runs: failures, runs without a result, the median length, the last failure and the newest results", () => {
    const runs: OperationHistoryRun[] = [
      { ...ended("edgar", "2026-12-01T10:00:00.000Z", 10, "done"), v: 1, status: "done", source: "scheduler" },
      { ...ended("edgar", "2026-12-02T10:00:00.000Z", 30, "error", { error: "HTTP 503" }), v: 1, status: "error", source: "scheduler" },
      { ...ended("edgar", "2026-12-03T10:00:00.000Z", 20, "done"), v: 1, status: "done", source: "scheduler" },
      { ...ended("edgar", "2026-11-30T10:00:00.000Z", 40, "done"), v: 1, status: null, exitCode: null, trigger: null, source: "log" },
    ];
    const [summary] = summarizeRunHistory(runs, 2);
    expect(summary).toMatchObject({ jobId: "edgar", runs: 4, failed: 1, unknown: 1, medianMinutes: 25, lastFailure: { startedAt: "2026-12-02T10:00:00.000Z", error: "HTTP 503" } });
    expect(summary.strip).toEqual(["done", "error", "done", null]);
    expect(summary.recent.map((run) => run.startedAt)).toEqual(["2026-12-03T10:00:00.000Z", "2026-12-02T10:00:00.000Z"]);
  });

  it("gives the tab the period's totals and one job's runs, and reads the files again after a run is added", () => {
    const now = Date.parse("2026-12-05T12:00:00.000Z");
    appendRunHistory(runsDir(), ended("edgar", "2026-10-01T10:00:00.000Z", 10, "done"));
    appendRunHistory(runsDir(), ended("edgar", "2026-12-04T10:00:00.000Z", 10, "done"));
    appendRunHistory(runsDir(), ended("schwab", "2026-12-04T11:00:00.000Z", 10, "killed"));
    const view = runHistoryView(runsDir(), 30, now);
    expect(view).toMatchObject({ days: 30, since: "2026-11-05T12:00:00.000Z", firstRun: "2026-12-04T10:00:00.000Z", runs: 2, failed: 1, unknown: 0 });
    expect(view.jobs.map((job) => [job.jobId, job.recent.length])).toEqual([["edgar", 0], ["schwab", 0]]);
    appendRunHistory(runsDir(), ended("edgar", "2026-12-05T10:00:00.000Z", 10, "error"));
    expect(runHistoryView(runsDir(), 30, now).runs).toBe(3);
    expect(jobRunHistory(runsDir(), "edgar", 30, 60, now).map((run) => run.status)).toEqual(["error", "done"]);
    expect(jobRunHistory(runsDir(), "nothing", 30, 60, now)).toEqual([]);
  });
});

describe("reading the runs before the history back from their logs", () => {
  it("takes a job's last run's result from the state, the rest from the log's name and last write, and leaves the running job alone", () => {
    const write = (name: string, at: number) => { writeFileSync(path.join(runsDir(), name), "$ npx tsx x\n"); utimesSync(path.join(runsDir(), name), at / 1000, at / 1000); };
    const first = Date.parse("2026-11-20T10:00:00.000Z");
    write(`${first}-edgar-fetch-daily.log`, first + 5 * 60_000);
    write(`${first + 86_400_000}-edgar-fetch-daily.log`, first + 86_400_000 + 60_000);
    write(`${first + 2 * 86_400_000}-schwab-fetch-daily.log`, first + 2 * 86_400_000);
    write("13f.log", first);
    const last = { runId: `${first + 86_400_000}-edgar-fetch-daily`, jobId: "edgar-fetch-daily", trigger: "cron" as const, startedAt: new Date(first + 86_400_000).toISOString(), endedAt: new Date(first + 86_400_000 + 60_000).toISOString(), status: "error", exitCode: 1, error: "HTTP 503" };
    const state = { current: { runId: `${first + 2 * 86_400_000}-schwab-fetch-daily` }, lastRuns: { "edgar-fetch-daily": last } };
    const { rows, skipped } = runsFromLogs(runsDir(), state);
    expect(skipped).toBe(1);
    expect(rows).toEqual([
      { v: 1, runId: `${first}-edgar-fetch-daily`, jobId: "edgar-fetch-daily", trigger: null, startedAt: "2026-11-20T10:00:00.000Z", endedAt: "2026-11-20T10:05:00.000Z", status: null, exitCode: null, error: null, source: "log" },
      { v: 1, runId: last.runId, jobId: "edgar-fetch-daily", trigger: "cron", startedAt: last.startedAt, endedAt: last.endedAt, status: "error", exitCode: 1, error: "HTTP 503", source: "scheduler" },
    ]);
    expect(appendReadBackRuns(runsDir(), rows).map((file) => path.basename(file))).toEqual(["2026-11.jsonl"]);
    // a second pass finds them in the history
    expect(runsFromLogs(runsDir(), state)).toEqual({ rows: [], skipped: 3 });
  });
});
