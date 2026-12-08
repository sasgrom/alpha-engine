import { describe, expect, it } from "vitest";
import { OPERATION_JOB_MAP } from "../../contracts/operations";
import "../../../alpha-engine-lab/src/fundamentals/company-build-policy.test.mts";
import "../../../alpha-engine-lab/src/fundamentals/statement-selection.test.mts";
import "../../../alpha-engine-lab/src/fundamentals/r1000-source-gaps.test.mts";
import "../../../alpha-engine-lab/src/fundamentals/r1000-refresh-lib.test.mts";

describe("Russell standard refresh registration", () => {
  it("runs by default (accepted, nightly since 2026-11-30) and leaves the S&P refresh unchanged", () => {
    const job = OPERATION_JOB_MAP["std-fundamentals-r1000-refresh"];
    expect(job).toBeDefined();
    expect(job.defaultEnabled).toBe(true);
    expect(job.dependsOn).toEqual(["facts-fetch-r1000"]);
    expect(job.command).toBe("npx tsx ../alpha-engine-lab/src/fundamentals/std-fundamentals-refresh.mts --r1000");
    expect(OPERATION_JOB_MAP["std-fundamentals-refresh"].command).toBe("npx tsx ../alpha-engine-lab/src/fundamentals/std-fundamentals-refresh.mts");
  });
});
