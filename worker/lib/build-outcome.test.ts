import { describe, expect, it } from "vitest";
import { buildOutcome, type BuildStamp } from "./build-outcome";

const stamp: BuildStamp = { runId: "run-1", finishedAt: "2026-12-03T07:00:00Z", outputs: [{ path: "dist/public/index.html", bytes: 900 }, { path: "dist/boot.js", bytes: 6_000_000 }] };
const disk = (sizes: Record<string, number>) => (path: string) => sizes[path] ?? null;
const written = disk({ "dist/public/index.html": 900, "dist/boot.js": 6_000_000 });

describe("the outcome of a production build", () => {
  it("is a success on exit 0 with this run's complete stamp", () => {
    expect(buildOutcome(0, "run-1", stamp, written)).toEqual({ ok: true, teardownAbort: false });
  });

  it("is a success after Node's Windows teardown abort only when every output of this run is written", () => {
    expect(buildOutcome(3221226505, "run-1", stamp, written)).toEqual({ ok: true, teardownAbort: true });
    expect(buildOutcome(9, "run-1", stamp, written)).toEqual({ ok: true, teardownAbort: true });
    expect(buildOutcome(3221226505, "run-1", null, written).ok).toBe(false);                          // aborted mid-build: no stamp
    expect(buildOutcome(3221226505, "run-0", stamp, written).ok).toBe(false);                         // an earlier run's stamp
    expect(buildOutcome(3221226505, "run-1", stamp, disk({ "dist/public/index.html": 900 })).ok).toBe(false);   // the server bundle is missing
    expect(buildOutcome(3221226505, "run-1", stamp, disk({ "dist/public/index.html": 900, "dist/boot.js": 12 })).ok).toBe(false); // changed since
  });

  it("is a failure on any other exit, and on exit 0 without the stamp", () => {
    expect(buildOutcome(1, "run-1", stamp, written)).toEqual({ ok: false, reason: "the build exited with 1" });
    expect(buildOutcome(0, "run-1", null, written).ok).toBe(false);
    expect(buildOutcome(null, "run-1", stamp, written).ok).toBe(false);
  });
});
