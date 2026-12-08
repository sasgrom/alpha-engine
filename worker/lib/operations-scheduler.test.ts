import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { OPERATION_JOBS, OPERATION_JOB_MAP } from "../../contracts/operations";
import {
  OPERATIONS_ROOT,
  aboutToRun,
  acquireSchedulerLock,
  appendOperationCommand,
  blankOperationsState,
  cronParts,
  defaultOperationConfig,
  dependenciesReady,
  loadOperationConfig,
  loadOperationsState,
  nextCronRun,
  operationChain,
  queueDueOperations,
  recoverOperationsState,
  releaseSchedulerLock,
  repositoryRoot,
  saveOperationConfig,
  saveOperationsState,
  succeededLocally,
  validateCron,
  validateOperationRegistry,
  type OperationsState,
} from "./operations-scheduler";

const dirs: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync(path.join(tmpdir(), "alpha-operations-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }); });

describe("operations registry", () => {
  it("has valid unique jobs, cron and acyclic dependencies", () => {
    expect(validateOperationRegistry()).toEqual([]);
    expect(OPERATION_JOBS.length).toBeGreaterThanOrEqual(30);
  });

  it("registers data health after the daily data jobs", () => {
    expect(OPERATION_JOB_MAP["data-health"].dependsOn).toEqual(["research-series", "schwab-daily-bars", "edgar-exhibits-daily", "schwab-feature-lab"]);
    expect(OPERATION_JOB_MAP["data-health"].defaultEnabled).toBe(true);
  });

  it("schedules the gated standard-price refresh on Sunday without dependencies", () => {
    const job = OPERATION_JOB_MAP["std-prices-refresh"];
    expect(job.cron).toBe("0 2 * * 0");
    expect(job.dependsOn).toEqual([]);
    expect(job.requirements).toEqual(["network", "driveD"]);
    expect(job.command).toBe("npx tsx ../alpha-engine-lab/src/prices/std-prices-refresh.mts");
    expect(job.destination).toContain("no production write");
    expect(nextCronRun(job.cron!, new Date(2026, 10, 14, 3, 0))).toEqual(new Date(2026, 10, 15, 2, 0));
  });

  it("gives the fund books and their flows a larger Node heap, passed through tsx", () => {
    const books = OPERATION_JOBS.find((job) => job.id === "fund-books")!;
    expect(books.args).toEqual(["tsx", "--max-old-space-size=12288", "scripts/build-fund-books.mts"]);
    expect(books.command).toBe("npx tsx --max-old-space-size=12288 scripts/build-fund-books.mts");
  });

  it("points every executable job at a real script", () => {
    for (const job of OPERATION_JOBS) {
      // Node's own flags (a larger heap) come before the script
      if (job.executable === "npx") expect(existsSync(path.join(OPERATIONS_ROOT, job.args.slice(1).find((arg) => !arg.startsWith("--"))!)), job.id).toBe(true);
      if (job.executable === "npm") expect(job.args).toEqual(["run", "build"]);
    }
  });

  it("keeps production apply, GDELT and unfinished streaming out of executable automation", () => {
    for (const id of ["signals-production-push", "facts-production-push", "gdelt-frozen", "schwab-selective-stream"]) {
      expect(OPERATION_JOB_MAP[id].executable).toBeNull();
      expect(OPERATION_JOB_MAP[id].defaultEnabled).toBe(false);
    }
    expect(OPERATION_JOB_MAP["mysql-backup-restore"]).toMatchObject({ mode: "manual", defaultEnabled: false, cron: null });
    expect(OPERATION_JOB_MAP["mysql-backup-restore"].command).toContain("--full --source-env DATABASE_URL");
    expect(OPERATION_JOB_MAP["mysql-backup-restore"].command).not.toContain("--apply");
    // the paused GPU lanes of the old tone and cohort pipelines left the registry on 2026-11-24: they cannot be queued
    expect(OPERATION_JOB_MAP["edgar-tone-nightly"]).toBeUndefined();
    expect(OPERATION_JOB_MAP["expectations-extract"]).toBeUndefined();
    // a job that needs the local model stays off unless the owner switches it on: the news reader (2026-11-25, "run
    // gemma as scheduled job") and the news briefs (2026-11-25, "go ahead" on the brief plan)
    expect(OPERATION_JOBS.filter((job) => job.requirements.includes("gpu") && job.defaultEnabled).map((job) => job.id)).toEqual(["news-extract", "news-briefs"]);
  });

  it("orders every parent before its child in a run chain", () => {
    const chain = operationChain("ui-production-build");
    const positions = new Map(chain.map((job, index) => [job.id, index]));
    for (const job of chain) for (const parent of job.dependsOn) expect(positions.get(parent)!).toBeLessThan(positions.get(job.id)!);
    expect(chain.at(-1)?.id).toBe("ui-production-build");
  });
});

describe("operations config and dependency state", () => {
  it("round-trips owner schedule edits and preserves safe defaults", () => {
    const file = path.join(tempDir(), "config.json");
    const config = defaultOperationConfig();
    config["schwab-fetch-daily"] = { enabled: false, cron: "15 4 * * *" };
    saveOperationConfig(config, file);
    const loaded = loadOperationConfig(file);
    expect(loaded["schwab-fetch-daily"]).toEqual({ enabled: false, cron: "15 4 * * *" });
    expect(loaded["gdelt-frozen"]).toEqual({ enabled: false, cron: null });
  });

  it("rejects an invalid cron before writing", () => {
    const file = path.join(tempDir(), "config.json");
    const config = defaultOperationConfig();
    config["schwab-fetch-daily"].cron = "not a cron";
    expect(() => saveOperationConfig(config, file)).toThrow();
    expect(existsSync(file)).toBe(false);
  });

  it("runs a child only after all parents are fresh, successful and newer than the previous child", () => {
    const job = OPERATION_JOB_MAP["ui-production-build"];
    const now = Date.parse("2026-10-31T12:00:00Z");
    const state = { lastRuns: {} } as OperationsState;
    expect(dependenciesReady(job, state, now)).toBe(false);
    for (const [index, parent] of job.dependsOn.entries()) {
      state.lastRuns[parent] = { runId: parent, jobId: parent, status: "done", trigger: "cron", startedAt: "2026-10-31T10:00:00Z", endedAt: `2026-10-31T1${index}:00:00Z`, exitCode: 0, logFile: "", error: null };
    }
    expect(dependenciesReady(job, state, now)).toBe(true);
    state.lastRuns[job.id] = { ...state.lastRuns[job.dependsOn[0]], jobId: job.id, endedAt: "2026-10-31T11:30:00Z" };
    expect(dependenciesReady(job, state, now)).toBe(false);
    state.lastRuns[job.dependsOn[0]].status = "error";
    expect(dependenciesReady(job, state, now)).toBe(false);
  });

  it("holds a child while one of its parents is itself about to run in this round", () => {
    const scenarios = OPERATION_JOB_MAP["macro-scenarios"];
    const atlas = OPERATION_JOB_MAP["macro-transmission-atlas"];
    const run = (jobId: string, endedAt: string, status: "done" | "error" = "done") => ({ runId: jobId, jobId, status, trigger: "cron" as const, startedAt: endedAt, endedAt, exitCode: status === "done" ? 0 : 1, logFile: "", error: null });
    const state = { lastRuns: {} } as OperationsState;
    const ran = (jobId: string, endedAt: string, status: "done" | "error" = "done") => { state.lastRuns[jobId] = run(jobId, endedAt, status); };
    // the recorded order of 2026-12-06: the scenarios ran before the day's atlas
    ran("research-series", "2026-12-06T12:26:00Z");
    ran("company-exposure-evidence", "2026-12-06T16:42:00Z");
    ran("macro-manifest-qa", "2026-12-06T18:22:00Z");
    ran("pilot-exposure-evidence", "2026-12-06T18:43:00Z");
    ran("macro-event-study", "2026-12-06T19:41:00Z");
    ran("macro-scenarios", "2026-12-06T19:41:30Z");
    ran("macro-transmission-atlas", "2026-12-06T19:59:00Z");
    // the next day the quick parents have finished; the atlas waits for the event study, which follows the QA
    ran("research-series", "2026-12-07T12:55:00Z");
    ran("company-exposure-evidence", "2026-12-07T13:53:00Z");
    ran("macro-manifest-qa", "2026-12-07T15:34:00Z");
    ran("pilot-exposure-evidence", "2026-12-07T15:34:40Z");
    let now = Date.parse("2026-12-07T15:35:00Z");
    expect(aboutToRun(atlas, state, now)).toBe(true);
    expect(aboutToRun(OPERATION_JOB_MAP["company-exposure-evidence"], state, now)).toBe(false);
    // yesterday's atlas finished after yesterday's scenarios: before 2026-12-07 that alone let the scenarios start here
    expect(dependenciesReady(scenarios, state, now)).toBe(false);
    // a parent that is switched off will not run, so nobody waits for it
    expect(dependenciesReady(scenarios, state, now, (id) => id !== "macro-transmission-atlas")).toBe(true);
    ran("macro-event-study", "2026-12-07T16:09:00Z");
    now = Date.parse("2026-12-07T16:09:05Z");
    expect(dependenciesReady(atlas, state, now)).toBe(true);
    expect(dependenciesReady(scenarios, state, now)).toBe(false);
    ran("macro-transmission-atlas", "2026-12-07T16:19:00Z");
    now = Date.parse("2026-12-07T16:19:05Z");
    expect(aboutToRun(atlas, state, now)).toBe(false);
    expect(dependenciesReady(scenarios, state, now)).toBe(true);
    // once the scenarios have run after the atlas, the next day they wait for it by the first rule alone
    ran("macro-scenarios", "2026-12-07T16:20:00Z");
    ran("macro-manifest-qa", "2026-12-08T15:34:00Z");
    ran("pilot-exposure-evidence", "2026-12-08T15:34:40Z");
    ran("company-exposure-evidence", "2026-12-08T13:53:00Z");
    expect(dependenciesReady(scenarios, state, Date.parse("2026-12-08T15:35:00Z"))).toBe(false);
  });

  it("does not wait for a parent whose own parent failed: that parent will not run", () => {
    const atlas = OPERATION_JOB_MAP["macro-transmission-atlas"];
    const run = (jobId: string, endedAt: string, status: "done" | "error" = "done") => ({ runId: jobId, jobId, status, trigger: "cron" as const, startedAt: endedAt, endedAt, exitCode: status === "done" ? 0 : 1, logFile: "", error: null });
    const state = { lastRuns: {
      "macro-event-study": run("macro-event-study", "2026-12-07T15:36:00Z", "error"),
      "macro-manifest-qa": run("macro-manifest-qa", "2026-12-07T15:34:00Z"),
      "research-series": run("research-series", "2026-12-07T12:55:00Z"),
      "macro-transmission-atlas": run("macro-transmission-atlas", "2026-12-06T19:59:00Z"),
    } } as unknown as OperationsState;
    const now = Date.parse("2026-12-07T15:37:00Z");
    expect(aboutToRun(atlas, state, now)).toBe(false);
    // and a parent older than the freshness window starts nothing
    state.lastRuns["macro-event-study"] = run("macro-event-study", "2026-12-07T15:36:00Z");
    state.lastRuns["research-series"] = run("research-series", "2026-12-05T12:00:00Z");
    state.lastRuns["macro-transmission-atlas"] = run("macro-transmission-atlas", "2026-12-04T19:59:00Z");
    expect(aboutToRun(atlas, state, now)).toBe(false);
  });

  it("persists the command offset so offline UI requests run once, not again after restart", () => {
    const file = path.join(tempDir(), "state.json");
    const state = loadOperationsState(file);
    expect(state.commandOffset).toBe(0);
    state.commandOffset = 123;
    saveOperationsState(state, file);
    expect(loadOperationsState(file).commandOffset).toBe(123);
  });

  it("appends structured UI commands without exposing arbitrary shell text", () => {
    const file = path.join(tempDir(), "commands.jsonl");
    appendOperationCommand({ id: "1", action: "run", jobId: "schwab-fetch-daily", requestedAt: "2026-10-31T12:00:00Z" }, file);
    expect(JSON.parse(readFileSync(file, "utf8"))).toEqual({ id: "1", action: "run", jobId: "schwab-fetch-daily", requestedAt: "2026-10-31T12:00:00Z" });
  });

  it("lets dependents run when the parent's own work succeeded but its production push failed", () => {
    const job = OPERATION_JOB_MAP["schwab-snapshot"];
    const now = Date.parse("2026-11-12T12:10:00Z");
    const parent = { runId: "p", jobId: "schwab-fetch-daily", status: "error" as const, trigger: "cron" as const, startedAt: "2026-11-12T12:00:00Z", endedAt: "2026-11-12T12:03:37Z", exitCode: 0, logFile: "", error: "Operational push failed: HTTP 200 answered with text/html instead of JSON" };
    const state = { lastRuns: { "schwab-fetch-daily": parent } } as unknown as OperationsState;
    // before 2026-11-12 a failed push blocked the options chain (no localStatus recorded)
    expect(succeededLocally(parent)).toBe(false);
    expect(dependenciesReady(job, state, now)).toBe(false);
    state.lastRuns["schwab-fetch-daily"] = { ...parent, localStatus: "done", push: { status: "failed", at: "2026-11-12T12:03:37Z", error: parent.error } };
    expect(succeededLocally(state.lastRuns["schwab-fetch-daily"])).toBe(true);
    expect(dependenciesReady(job, state, now)).toBe(true);
    // a job whose own work failed still stops its dependents
    state.lastRuns["schwab-fetch-daily"] = { ...parent, exitCode: 1, localStatus: "error", error: "Process exited with code 1" };
    expect(dependenciesReady(job, state, now)).toBe(false);
  });
});

describe("schedules", () => {
  it("runs the market lanes after each weekday close and again as a morning catch-up, Tuesday to Saturday", () => {
    expect(cronParts(OPERATION_JOB_MAP["schwab-fetch-sp500"].cron!)).toEqual(["10 16 * * 1-5", "30 4 * * 2-6"]);
    expect(cronParts(OPERATION_JOB_MAP["schwab-fetch-daily"].cron!)).toEqual(["45 16 * * 1-5", "0 4 * * 2-6"]);
    const sp500 = OPERATION_JOB_MAP["schwab-fetch-sp500"].cron!;
    // local wall-clock times (the scheduler runs in the machine's time zone)
    expect(nextCronRun(sp500, new Date(2026, 10, 12, 19, 47))).toEqual(new Date(2026, 10, 13, 4, 30)); // Thursday evening -> Friday catch-up
    expect(nextCronRun(sp500, new Date(2026, 10, 13, 5, 0))).toEqual(new Date(2026, 10, 13, 16, 10)); // Friday morning -> Friday after the close
    expect(nextCronRun(sp500, new Date(2026, 10, 13, 17, 0))).toEqual(new Date(2026, 10, 14, 4, 30)); // Friday evening -> Saturday catch-up
    // no Saturday evening run, and no Sunday or Monday catch-up (no evening run shares their UTC date): Monday after the close
    expect(nextCronRun(sp500, new Date(2026, 10, 14, 5, 0))).toEqual(new Date(2026, 10, 16, 16, 10));
    expect(nextCronRun(sp500, new Date(2026, 10, 16, 17, 0))).toEqual(new Date(2026, 10, 17, 4, 30)); // Monday evening -> Tuesday catch-up
  });

  it("coalesces five-minute intraday slots while another job holds the execution lane", () => {
    const job = OPERATION_JOB_MAP["schwab-intraday"], config = defaultOperationConfig();
    const state = loadOperationsState(path.join(tempDir(), "state.json"));
    state.current = { runId: "context", jobId: "schwab-context-hourly", status: "running", trigger: "cron", startedAt: "2026-11-13T15:09:00Z", endedAt: null, exitCode: null, logFile: "", error: null };
    for (const minutes of [0, 5, 10, 15]) {
      const now = new Date(Date.parse("2026-11-13T15:10:00Z") + minutes * 60_000);
      if (minutes === 0) state.nextRuns[job.id] = now.toISOString();
      queueDueOperations(state, config, now, [job]);
      expect(state.current.jobId).toBe("schwab-context-hourly");
      expect(state.queue).toEqual([{ jobId: job.id, trigger: "cron" }]);
      expect(state.nextRuns[job.id]).toBe(nextCronRun(job.cron!, now)?.toISOString());
      expect(Date.parse(state.nextRuns[job.id]!)).toBeGreaterThan(now.getTime());
    }
    expect(state.queue.shift()).toEqual({ jobId: job.id, trigger: "cron" });
    state.current = null;
    const later = new Date("2026-11-13T15:30:00Z");
    queueDueOperations(state, config, later, [job]);
    queueDueOperations(state, config, later, [job]);
    expect(state.queue).toEqual([{ jobId: job.id, trigger: "cron" }]);
    expect(state.nextRuns[job.id]).toBe(nextCronRun(job.cron!, later)?.toISOString());
  });

  it("validates every part of a schedule", () => {
    expect(() => validateCron("10 16 * * 1-5; 30 4 * * *")).not.toThrow();
    expect(() => validateCron("10 16 * * 1-5; not a cron")).toThrow();
    expect(() => validateCron(" ; ")).toThrow();
    const file = path.join(tempDir(), "config.json");
    const config = defaultOperationConfig();
    config["schwab-fetch-sp500"].cron = "0 17 * * 1-5; 0 5 * * *";
    saveOperationConfig(config, file);
    expect(loadOperationConfig(file)["schwab-fetch-sp500"].cron).toBe("0 17 * * 1-5; 0 5 * * *");
  });
});

describe("repository root", () => {
  it("is two folders above the module from source, and the working folder when bundled into dist/", () => {
    expect(repositoryRoot(path.join(OPERATIONS_ROOT, "worker", "lib"), "C:/elsewhere")).toBe(OPERATIONS_ROOT);
    // dist/boot.js: two folders above dist/ is not the repository (2026-11-03: a stray config was written there)
    expect(repositoryRoot(path.join(OPERATIONS_ROOT, "dist"), OPERATIONS_ROOT)).toBe(OPERATIONS_ROOT);
  });
});

describe("one scheduler at a time", () => {
  const files = () => {
    const dir = tempDir();
    return { file: path.join(dir, "scheduler.lock"), stateFile: path.join(dir, "state.json") };
  };
  const beat = (stateFile: string, at: number) => writeFileSync(stateFile, JSON.stringify({ schemaVersion: 1, heartbeatAt: new Date(at).toISOString() }));
  const now = Date.parse("2026-11-12T20:00:00Z");

  it("takes a free lock and lets a second start leave while the first is alive and beating", () => {
    const { file, stateFile } = files();
    expect(acquireSchedulerLock({ file, stateFile, now, pid: 100, settleMs: 0 })).toMatchObject({ acquired: true, reason: "free" });
    beat(stateFile, now - 20_000);
    expect(acquireSchedulerLock({ file, stateFile, now, pid: 200, settleMs: 0, alive: (pid) => pid === 100 })).toEqual({ acquired: false, holder: 100, reason: "running" });
    expect(acquireSchedulerLock({ file, stateFile, now, pid: 100, settleMs: 0 })).toMatchObject({ acquired: true, reason: "own" });
  });

  it("takes over the lock of a stopped scheduler, and of one silent for ten minutes", () => {
    const { file, stateFile } = files();
    acquireSchedulerLock({ file, stateFile, now, pid: 100, settleMs: 0 });
    beat(stateFile, now - 20_000);
    expect(acquireSchedulerLock({ file, stateFile, now, pid: 200, settleMs: 0, alive: () => false })).toMatchObject({ acquired: true, holder: 100, reason: "taken over from a stopped scheduler" });
    beat(stateFile, now - 11 * 60_000);
    expect(acquireSchedulerLock({ file, stateFile, now, pid: 300, settleMs: 0, alive: () => true })).toMatchObject({ acquired: true, holder: 200, reason: "taken over from a silent scheduler" });
    expect(JSON.parse(readFileSync(file, "utf8")).pid).toBe(300);
  });

  it("respects a scheduler from before the lock that is still beating", () => {
    const { file, stateFile } = files();
    beat(stateFile, now - 30_000);
    expect(acquireSchedulerLock({ file, stateFile, now, pid: 100, settleMs: 0 })).toEqual({ acquired: false, reason: "a scheduler without a lock file is running" });
    beat(stateFile, now - 5 * 60_000);
    expect(acquireSchedulerLock({ file, stateFile, now, pid: 100, settleMs: 0 })).toMatchObject({ acquired: true });
  });

  it("releases only its own lock", () => {
    const { file, stateFile } = files();
    acquireSchedulerLock({ file, stateFile, now, pid: 100, settleMs: 0 });
    releaseSchedulerLock(file, 200);
    expect(existsSync(file)).toBe(true);
    releaseSchedulerLock(file, 100);
    expect(existsSync(file)).toBe(false);
  });
});


describe("Russell insider desk delivery", () => {
  it("publishes through the Russell pointer and suppresses only the unused Russell market file", () => {
    const refresh = OPERATION_JOB_MAP["r1000-insiders-refresh"];
    expect(refresh.command).toBe("npx tsx ../alpha-engine-lab/src/insiders/r1000-insiders-refresh.mts");
    expect(refresh.notes).toContain("Zero lost filings");
    const desk = OPERATION_JOB_MAP["desk-company-r1000"];
    expect(desk.dependsOn).toContain("r1000-insiders-refresh");
    expect(desk.command).toContain("--insiders-pointer D:/research/alpha-engine/insiders/r1000/current.json");
    expect(desk.command).toContain("--no-insider-market");
    expect(desk.command).not.toContain("--no-insiders");
    expect(OPERATION_JOB_MAP["desk-company-statements"].command).not.toContain("--no-insider-market");
  });
});

describe("Russell daily prices in the evening chain", () => {
  // weekday evening minute of a job's first cron entry
  const minute = (id: string) => {
    const [m, h] = OPERATION_JOB_MAP[id].cron!.split(";")[0].trim().split(/\s+/);
    return Number(h) * 60 + Number(m);
  };

  it("fetches the Russell prices before the fetch that releases schwab-daily-bars, without making it a parent", () => {
    // the queue runs one job at a time in order: a Russell fetch queued after the research-50 fetch reached the desk a
    // session late (2026-11-30)
    expect(minute("schwab-fetch-r1000")).toBeGreaterThan(minute("schwab-fetch-sp500"));
    expect(minute("schwab-fetch-r1000")).toBeLessThan(minute("schwab-fetch-daily"));
    expect(OPERATION_JOB_MAP["schwab-daily-bars"].dependsOn).toEqual(["schwab-fetch-sp500", "schwab-fetch-daily"]);
  });
});

describe("a lost state file", () => {
  const run = (jobId: string, startedAt: string, endedAt: string, status: "done" | "error" | null, source: "scheduler" | "log" = "scheduler") =>
    ({ v: 1 as const, runId: `${Date.parse(startedAt)}-${jobId}`, jobId, trigger: "cron" as const, startedAt, endedAt, status, exitCode: status === "done" ? 0 : 1, error: null, source });
  const command = (jobId: string, requestedAt: string) => `${JSON.stringify({ id: `${Date.parse(requestedAt)}-${jobId}`, action: "run", jobId, requestedAt })}\n`;

  it("rebuilds each job's last run from the run history and reads only the commands not yet handled", () => {
    const history = [
      run("news-extract", "2026-12-07T23:35:18.000Z", "2026-12-07T23:38:23.000Z", "done"),
      run("news-extract", "2026-12-07T23:04:01.000Z", "2026-12-07T23:07:08.000Z", "done"),
      run("stocktwits-hourly", "2026-12-07T22:30:00.000Z", "2026-12-07T22:34:00.000Z", "error"),
      run("desk-news", "2026-11-20T10:00:00.000Z", "2026-11-20T10:00:10.000Z", null, "log"),
    ];
    // the first was handled long before the newest run ended; the second came within its last minute and is read again
    const commands = command("std-guidance-g3-refresh", "2026-12-07T22:42:36.000Z") + command("schwab-fetch-daily", "2026-12-07T23:37:50.000Z");
    const config = defaultOperationConfig();
    const { state, restored, skippedCommands } = recoverOperationsState(history, commands, config, "runs");
    expect(restored).toBe(2);
    expect(state.lastRuns["news-extract"]).toMatchObject({ endedAt: "2026-12-07T23:38:23.000Z", status: "done", localStatus: "done", logFile: path.join("runs", `${Date.parse("2026-12-07T23:35:18.000Z")}-news-extract.log`) });
    expect(state.lastRuns["stocktwits-hourly"].status).toBe("error");
    expect(state.lastRuns["desk-news"]).toBeUndefined();
    // an unchanged schedule: a run missed while the computer was down is made up from the last run
    expect(state.configuredCrons["news-extract"]).toBe(config["news-extract"].cron);
    expect(skippedCommands).toBe(1);
    expect(state.commandOffset).toBe(Buffer.byteLength(command("std-guidance-g3-refresh", "2026-12-07T22:42:36.000Z")));
    expect(state.queue).toEqual([]);
    expect(blankOperationsState(state)).toBe(false);
  });

  it("reads the whole commands file when there is no history (a first start)", () => {
    const { state, restored, skippedCommands } = recoverOperationsState([], command("schwab-fetch-daily", "2026-12-07T22:42:36.000Z"), defaultOperationConfig());
    expect([restored, skippedCommands, state.commandOffset]).toEqual([0, 0, 0]);
    expect(blankOperationsState(state)).toBe(true);
  });

  it("saves the rebuilt state so that it reads back", () => {
    const file = path.join(tempDir(), "state.json");
    const { state } = recoverOperationsState([run("news-extract", "2026-12-07T23:35:18.000Z", "2026-12-07T23:38:23.000Z", "done")], "", defaultOperationConfig());
    saveOperationsState(state, file);
    expect(loadOperationsState(file).lastRuns["news-extract"].endedAt).toBe("2026-12-07T23:38:23.000Z");
    expect(blankOperationsState(loadOperationsState(path.join(tempDir(), "missing.json")))).toBe(true);
  });
});
