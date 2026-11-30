import { describe, expect, it } from "vitest";
import type {} from "../../../alpha-engine-lab/src/fundamentals/r1000-sql-audit.mts";
import "../../../alpha-engine-lab/src/fundamentals/standard-basis-audit.test.mts";
import { evaluateStandardExpression, latestStandardVersion, standardNumbersEqual, standardPlausibleFiling, standardTtmAt } from "./r1000-standard-audit";

describe("Russell standard SQL audit primitives", () => {
  it("selects only the latest version available on the requested day", () => {
    const versions = [["2024-01-01", 1], ["2024-02-01", 2], ["2024-03-01", 3]] as [string, number][];
    expect(latestStandardVersion(versions, "2024-02-01")).toEqual(["2024-02-01", 2]);
    expect(latestStandardVersion(versions, "2024-01-31")).toEqual(["2024-01-01", 1]);
    expect(latestStandardVersion(versions, "2023-12-31")).toBeNull();
  });

  it("evaluates signed expressions without supplying missing parts", () => {
    expect(evaluateStandardExpression([{ name: "A", sign: 1 }, { name: "B", sign: -1 }], name => name === "A" ? 10 : 3)).toBe(7);
    expect(evaluateStandardExpression([{ name: "A", sign: 1 }, { name: "B", sign: -1 }], () => null)).toBeNull();
  });

  it("matches the builder's integer and significant-digit rounding", () => {
    expect(standardNumbersEqual(139538593, 139538593.406)).toBe(true);
    expect(standardNumbersEqual(1e9, 1e9 + 0.4)).toBe(true);
    expect(standardNumbersEqual(1e9, 1e9 + 1)).toBe(false);
    expect(standardNumbersEqual(NaN, 1)).toBe(false);
  });

  it("rejects a comparative from an unrelated filing period", () => {
    expect(standardPlausibleFiling("2022-12-31", "2022-12-31")).toBe(true);
    expect(standardPlausibleFiling("2022-12-31", "2022-09-30")).toBe(false);
    expect(standardPlausibleFiling("2023-12-30", "2022-12-31")).toBe(true);
    expect(standardPlausibleFiling(undefined, "2022-09-30")).toBe(true);
  });

  it("requires four contiguous quarters spanning a fiscal year", () => {
    const quarters = [
      { start: "2024-01-01", end: "2024-03-31" }, { start: "2024-04-01", end: "2024-06-30" },
      { start: "2024-07-01", end: "2024-09-30" }, { start: "2024-10-01", end: "2024-12-31" },
    ];
    const versions = new Map(quarters.map((_, index) => [index, [["2025-01-01", index + 1]] as [string, number][]]));
    expect(standardTtmAt(quarters, versions, 3, "2025-02-01")).toBe(10);
    expect(standardTtmAt(quarters, versions, 3, "2024-12-31")).toBeNull();
    expect(standardTtmAt(quarters, new Map([...versions].filter(([index]) => index !== 2)), 3, "2025-02-01")).toBeNull();
  });
});
