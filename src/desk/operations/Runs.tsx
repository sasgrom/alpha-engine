/**
 * The Runs tab: what the scheduler is doing now, what waits, the last run of every job with its last 30 days (runs,
 * failures, the usual length, the newest results as marks; worker/lib/operations-history.ts), each job's earlier runs
 * on demand, and a run's log. The log follows a running job and stops asking when the job has ended or the page is hidden.
 */
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { trpc } from "@/providers/trpc";
import { Card, Segmented, StatusLabel } from "../components";
import { fmtDateTime, readable } from "../format";
import { took, type ConsoleJob, type ConsoleState } from "./console-data";

type Shown = "all" | "failed" | "today";
type RunStatus = "done" | "error" | "killed" | null;
const HISTORY_DAYS = 30;

const resultWord = (status: RunStatus) => (status === "done" ? "done" : status === "killed" ? "stopped" : status === "error" ? "failed" : "result not kept");
const whyWord = (trigger: string | null) => (trigger === "cron" ? "schedule" : trigger === "dependency" ? "follows" : trigger === "manual" ? "by hand" : "—");
const minutesText = (minutes: number | null) => (minutes === null ? "—" : minutes < 1.5 ? `${Math.round(minutes * 60)} s` : minutes < 90 ? `${Math.round(minutes)} min` : `${(minutes / 60).toFixed(1)} h`);

/** The newest runs' results as marks, newest on the left: a tall red bar a failure, a short green one a success, a hollow one a run whose result was not kept. */
export function RunStrip({ strip }: { strip: RunStatus[] }) {
  const label = `Newest ${strip.length} runs, newest first: ${strip.map(resultWord).join(", ")}`;
  return (
    <svg width={strip.length * 6} height={14} role="img" aria-label={label} style={{ verticalAlign: "middle", flex: "none" }}>
      <title>{label}</title>
      {strip.map((status, index) => {
        const failed = status === "error" || status === "killed";
        return status === null
          ? <rect key={index} x={index * 6 + 0.5} y={6.5} width={3} height={7} rx={1} fill="none" stroke="var(--d-muted)" strokeWidth={1} />
          : <rect key={index} x={index * 6} y={failed ? 0 : 6} width={4} height={failed ? 14 : 8} rx={1} fill={failed ? "var(--d-critical)" : "var(--d-good)"} />;
      })}
    </svg>
  );
}

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return <>{took(since, null, now)}</>;
}

export function LogViewer({ jobId, name, running, enabled, onClose, run }: { jobId: string; name: string; running: boolean; enabled: boolean; onClose: () => void; run?: { runId: string; startedAt: string } }) {
  const log = trpc.workersLocal.operationLog.useQuery({ jobId, lines: 300, ...(run ? { runId: run.runId } : {}) }, { enabled, refetchInterval: running && !run ? 3000 : false, refetchOnWindowFocus: false });
  const lines = log.data?.lines ?? [];
  // an earlier run's log opens above the table it was asked from, so it is brought into view
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { if (run) top.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }, [run]);
  return (
    <Card className="desk-span-12" title={`Log of ${name}`} subtitle={run ? `The run started ${fmtDateTime(run.startedAt)}, newest lines at the bottom` : running ? "Following the running job" : "The last run, newest lines at the bottom"} action={<button type="button" className="desk-icon-button" aria-label="Close the log" onClick={onClose}><X size={16} aria-hidden="true" /></button>}>
      <div ref={top} />
      {!enabled ? (
        <div className="desk-empty">Logs are read through the local worker console, which is off on this server.</div>
      ) : log.isLoading ? (
        <div className="desk-empty">Reading the log…</div>
      ) : log.error ? (
        <div className="desk-empty">The log could not be read: {log.error.message}</div>
      ) : lines.filter(Boolean).length ? (
        <pre className="desk-ops-log" aria-label={`Log of ${name}`}>{lines.join("\n")}</pre>
      ) : (
        <div className="desk-empty">This run wrote no log, or its log is no longer kept.</div>
      )}
    </Card>
  );
}

/** A job's runs over the last days, newest first, each with its log. */
function JobRuns({ jobId, onLog }: { jobId: string; onLog: (run: { runId: string; startedAt: string }) => void }) {
  const runs = trpc.workersLocal.operationRuns.useQuery({ jobId, days: HISTORY_DAYS }, { staleTime: 60_000, refetchOnWindowFocus: false });
  if (runs.isLoading) return <div className="desk-empty" style={{ padding: 12 }}>Reading the runs…</div>;
  if (runs.error) return <div className="desk-empty" style={{ padding: 12 }}>The runs could not be read: {runs.error.message}</div>;
  const list = runs.data?.runs ?? [];
  if (!list.length) return <div className="desk-empty" style={{ padding: 12 }}>No run in the last {HISTORY_DAYS} days.</div>;
  return (
    <table className="desk-table" style={{ fontSize: 12, margin: "4px 0 8px" }} aria-label="Runs of the job">
      <thead>
        <tr><th>Started</th><th>Why</th><th className="num">Took</th><th>Result</th><th /></tr>
      </thead>
      <tbody>
        {list.map((run) => (
          <tr key={run.runId} data-run={run.runId} style={{ cursor: "default" }}>
            <td className="desk-ink-2">{fmtDateTime(run.startedAt)}</td>
            <td className="desk-ink-2">{whyWord(run.trigger)}</td>
            <td className="num desk-ink-2">{took(run.startedAt, run.endedAt)}</td>
            <td>
              {run.status === null
                ? <span className="desk-muted" title="A run from before 2026-12-05, read back from its log file; the scheduler kept only each job's last result">result not kept</span>
                : <StatusLabel status={run.status} label={resultWord(run.status)} />}
              {run.exitCode !== null && run.exitCode !== 0 && <span className="desk-muted"> · exit {run.exitCode}</span>}
              {run.error && <span className="desk-muted" style={{ display: "block", whiteSpace: "normal", maxWidth: 560 }}>{readable(run.error).slice(0, 200)}</span>}
            </td>
            <td style={{ textAlign: "right" }}><button type="button" className="desk-button" onClick={() => onLog({ runId: run.runId, startedAt: run.startedAt })}>Log</button></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Runs({ rows, state, canAct, logJob, openLog }: { rows: ConsoleJob[]; state: ConsoleState | undefined; canAct: boolean; logJob: string | null; openLog: (jobId: string | null) => void }) {
  const [shown, setShown] = useState<Shown>("all");
  const byId = useMemo(() => new Map(rows.map((row) => [row.job.id, row])), [rows]);
  const today = new Date().toISOString().slice(0, 10);
  const runs = useMemo(() => rows
    .filter((row) => row.last)
    .filter((row) => (shown === "failed" ? row.last!.status === "error" || row.last!.status === "killed" : shown === "today" ? (row.last!.endedAt ?? row.last!.startedAt).slice(0, 10) === today : true))
    .sort((a, b) => b.last!.startedAt.localeCompare(a.last!.startedAt)), [rows, shown, today]);
  const current = state?.current ?? null;
  const history = trpc.workersLocal.operationHistory.useQuery({ days: HISTORY_DAYS }, { enabled: canAct, staleTime: 60_000, refetchOnWindowFocus: false });
  const summaries = useMemo(() => new Map((history.data?.jobs ?? []).map((job) => [job.jobId, job])), [history.data]);
  const [opened, setOpened] = useState<string | null>(null);
  const [earlier, setEarlier] = useState<{ jobId: string; runId: string; startedAt: string } | null>(null);
  const showLog = (jobId: string | null) => { setEarlier(null); openLog(jobId); };
  const logRow = logJob ? byId.get(logJob) : undefined;
  const earlierRow = earlier ? byId.get(earlier.jobId) : undefined;
  const totals = history.data;

  return (
    <div className="desk-grid">
      <Card className="desk-span-12" title="Now" subtitle={state?.heartbeatAt ? `Scheduler heartbeat ${fmtDateTime(state.heartbeatAt)} · started ${fmtDateTime(state.schedulerStartedAt)}` : "No scheduler state"}>
        {current ? (
          <div className="desk-list-row">
            <span style={{ display: "grid", gap: 3 }}>
              <span style={{ fontWeight: 560 }}>{byId.get(current.jobId)?.job.name ?? current.jobId}</span>
              <span className="desk-ink-2" style={{ fontSize: 12.5 }}>started {fmtDateTime(current.startedAt)} · {current.trigger === "cron" ? "on its schedule" : current.trigger === "dependency" ? "after the job before it" : "by hand"} · running for <Elapsed since={current.startedAt} /></span>
            </span>
            <button type="button" className="desk-button" onClick={() => showLog(current.jobId)}>Follow the log</button>
          </div>
        ) : (
          <div className="desk-empty">Nothing is running.</div>
        )}
        {(state?.queue.length ?? 0) > 0 && (
          <p className="desk-ink-2" style={{ fontSize: 12.5, margin: "10px 0 0" }}>
            <strong style={{ fontWeight: 620 }}>Waiting, in this order:</strong> {state!.queue.map((entry) => byId.get(entry.jobId)?.job.name ?? entry.jobId).join(" → ")}
          </p>
        )}
      </Card>

      {earlier
        ? <LogViewer key={earlier.runId} jobId={earlier.jobId} name={earlierRow?.job.name ?? earlier.jobId} running={false} enabled={canAct} run={earlier} onClose={() => setEarlier(null)} />
        : logJob && <LogViewer jobId={logJob} name={logRow?.job.name ?? logJob} running={!!logRow?.running} enabled={canAct} onClose={() => openLog(null)} />}

      <Card
        className="desk-span-12"
        flush
        title="Last run of each job"
        subtitle={totals
          ? `Newest first · last ${totals.days} days: ${totals.runs.toLocaleString("en-US")} runs, ${totals.failed} failed or stopped${totals.unknown ? `, ${totals.unknown.toLocaleString("en-US")} from before 2026-12-05 without their result` : ""}`
          : "Newest first"}
        action={<Segmented<Shown> label="Runs shown" options={[{ value: "all", label: "All" }, { value: "today", label: "Today" }, { value: "failed", label: "Failed" }]} value={shown} onChange={setShown} />}>
        {runs.length ? (
          <div className="desk-table-wrap">
            <table className="desk-table" style={{ fontSize: 12.5 }}>
              <thead>
                <tr><th>Job</th><th>Started</th><th>Why</th><th className="num">Took</th><th>Result</th><th>Last {HISTORY_DAYS} days</th><th className="num" title="The median length of the job's runs in the period">Usual</th><th /></tr>
              </thead>
              <tbody>
                {runs.map((row) => {
                  const summary = summaries.get(row.job.id);
                  return (
                  <Fragment key={row.job.id}>
                  <tr style={{ cursor: "default" }} data-job={row.job.id}>
                    <td>
                      <span style={{ fontWeight: 560 }}>{row.job.name}</span>
                      {row.last!.error && <span className="desk-muted" style={{ display: "block", whiteSpace: "normal", maxWidth: 520 }}>{readable(row.last!.error).slice(0, 200)}</span>}
                    </td>
                    <td className="desk-ink-2">{fmtDateTime(row.last!.startedAt)}</td>
                    <td className="desk-ink-2">{row.last!.trigger === "cron" ? "schedule" : row.last!.trigger === "dependency" ? "follows" : "by hand"}</td>
                    <td className="num desk-ink-2">{row.running ? <Elapsed since={row.last!.startedAt} /> : took(row.last!.startedAt, row.last!.endedAt)}</td>
                    <td>{row.running ? <StatusLabel status="pending" label="running" /> : <StatusLabel status={row.last!.status} label={row.last!.status === "done" ? "done" : row.last!.status === "killed" ? "stopped" : row.last!.status} />}{row.last!.exitCode !== null && row.last!.exitCode !== 0 && <span className="desk-muted"> · exit {row.last!.exitCode}</span>}</td>
                    <td className="desk-ink-2" style={{ whiteSpace: "nowrap" }}>
                      {summary ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                          <RunStrip strip={summary.strip} />
                          <span>{summary.runs} {summary.runs === 1 ? "run" : "runs"}{summary.failed ? <> · <strong style={{ fontWeight: 620 }}>{summary.failed} failed</strong></> : ""}</span>
                        </span>
                      ) : history.isLoading ? "…" : "—"}
                    </td>
                    <td className="num desk-ink-2">{summary ? minutesText(summary.medianMinutes) : "—"}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {canAct && <button type="button" className="desk-button" aria-expanded={opened === row.job.id} onClick={() => setOpened(opened === row.job.id ? null : row.job.id)}>{opened === row.job.id ? "Hide runs" : "Runs"}</button>}{" "}
                      <button type="button" className="desk-button" onClick={() => showLog(row.job.id)}>Log</button>
                    </td>
                  </tr>
                  {opened === row.job.id && (
                    <tr className="desk-ops-runs" style={{ cursor: "default" }}>
                      <td colSpan={8} style={{ paddingLeft: 24 }}>
                        <JobRuns jobId={row.job.id} onLog={(run) => setEarlier({ jobId: row.job.id, ...run })} />
                      </td>
                    </tr>
                  )}
                  </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="desk-empty" style={{ padding: 20 }}>{shown === "failed" ? "No job's last run failed." : shown === "today" ? "No job has run today." : "No run is recorded yet."}</div>
        )}
      </Card>
    </div>
  );
}
