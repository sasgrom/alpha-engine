/**
 * The outcome of a production build run in a child process (scripts/build.mts).
 *
 * Node 23 and later on Windows can abort a process while it shuts down, after all its work is done: a V8 background
 * thread wakes the event loop after libuv closed it ("Assertion failed: !(handle->flags & UV_HANDLE_CLOSING), file
 * src\win\async.c"; nodejs/node#56645, no fixed release as of 2026-12; Node 20 and 22 are not affected). The process
 * then exits with STATUS_STACK_BUFFER_OVERRUN (3221226505) or, through cmd, with 9 or 134. It hit `vite build` on
 * the scheduler's nightly rebuild.
 *
 * A build therefore counts by what it wrote, not by how its process ended: the child writes a stamp with its run id
 * and every output file once all of them are written. Exit 0 with the stamp is a success; one of the abort codes
 * with a complete stamp of this run is a success after a teardown abort; anything else is a failure.
 */
export const TEARDOWN_ABORT_CODES = new Set([3221226505, 134, 9]);

export interface BuildStamp {
  runId: string;
  finishedAt: string;
  outputs: { path: string; bytes: number }[];
}

export type BuildOutcome = { ok: true; teardownAbort: boolean } | { ok: false; reason: string };

/** `outputs` gives each stamped file's size on disk now (null when missing). */
export function buildOutcome(exitCode: number | null, runId: string, stamp: BuildStamp | null, sizeOnDisk: (path: string) => number | null): BuildOutcome {
  const complete = Boolean(stamp && stamp.runId === runId && stamp.outputs.length > 0
    && stamp.outputs.every((output) => output.bytes > 0 && sizeOnDisk(output.path) === output.bytes));
  if (exitCode === 0) return complete ? { ok: true, teardownAbort: false } : { ok: false, reason: "the build exited 0 without a complete stamp of this run" };
  if (exitCode !== null && TEARDOWN_ABORT_CODES.has(exitCode) && complete) return { ok: true, teardownAbort: true };
  return { ok: false, reason: `the build exited with ${exitCode}${complete ? "" : " before its outputs were complete"}` };
}
