import { describe, expect, it } from "vitest";
import type { DeskGuidanceChange, DeskGuidanceMarket } from "@contracts/desk-company";
import { RECENT_GUIDANCE_DAYS, joinGuidanceMarkets, recentOf } from "./desk-guidance-market";

const change = (cik: number, ticker: string, issued: string): DeskGuidanceChange => ({
  cik, ticker, metric: "revenue", basis: "unclear", kind: "FY", periodEnd: "2026-12-31", fy: 2026, fq: null, issued, what: "raised",
  before: { low: null, high: null, mid: 100 }, now: { low: null, high: null, mid: 102 }, change: 0.02, quote: null, accession: null,
});
const file = (over: Partial<DeskGuidanceMarket>): DeskGuidanceMarket => ({
  schemaVersion: 2, guidanceVersion: "g3.test", standard: "v3.3", asOf: "2026-12-03", builtAt: "2026-12-04T10:00:00Z", companies: 2,
  changes: [], records: [], habit: { revenue: { compared: 0, above: 0, median: null }, eps: { compared: 0, above: 0, median: null } }, ...over,
});

describe("guidance across both lists", () => {
  it("reads the registry file and the Russell file as one, recomputing the habit from both files' differences", () => {
    const sp = file({
      changes: [change(1, "AAA", "2026-12-01")], records: [{ cik: 1, ticker: "AAA", metric: "revenue", compared: 4, above: 3, median: 0.01 }],
      habit: { revenue: { compared: 3, above: 2, median: 0.01 }, eps: { compared: 0, above: 0, median: null } }, misses: { revenue: [[1, 0.01], [1, 0.02], [1, -0.01]], eps: [] },
    });
    const russell = file({
      standard: "r1000.v3.3", asOf: "2026-12-04", companies: 3,
      // a company the registry file already lists is taken from there
      changes: [change(2, "BBB", "2026-12-04"), change(1, "AAA", "2026-11-01")], records: [{ cik: 2, ticker: "BBB", metric: "eps", compared: 5, above: 1, median: -0.03 }],
      habit: { revenue: { compared: 1, above: 0, median: -0.05 }, eps: { compared: 1, above: 1, median: 0.04 } }, misses: { revenue: [[2, -0.05], [1, 0.3]], eps: [[2, 0.04]] },
    });
    const joined = joinGuidanceMarkets([sp, russell])!;
    // the day both files read to
    expect(joined).toMatchObject({ standard: "v3.3 and r1000.v3.3", asOf: "2026-12-03", companies: 5, guidanceVersion: "g3.test" });
    expect(joined.changes.map((row) => [row.ticker, row.issued])).toEqual([["BBB", "2026-12-04"], ["AAA", "2026-12-01"]]);
    expect(joined.records.map((row) => row.ticker)).toEqual(["AAA", "BBB"]);
    // -0.05, -0.01, 0.01, 0.02 (AAA's difference in the Russell file is not counted again): two above, median 0
    expect(joined.habit).toEqual({ revenue: { compared: 4, above: 2, median: 0 }, eps: { compared: 1, above: 1, median: 0.04 } });
  });

  it("keeps the registry file's habit when a file has no differences, and passes a single file through", () => {
    const sp = file({ habit: { revenue: { compared: 9, above: 6, median: 0.02 }, eps: { compared: 0, above: 0, median: null } } });
    expect(joinGuidanceMarkets([sp, file({ misses: { revenue: [[3, 0.1]], eps: [] } })])!.habit.revenue).toEqual({ compared: 9, above: 6, median: 0.02 });
    expect(joinGuidanceMarkets([sp, null])).toBe(sp);
    expect(joinGuidanceMarkets([null, null])).toBeNull();
  });
});

describe("the recent guidance changes for the Today page", () => {
  it("keeps the changes issued in the last two weeks to the file's day", () => {
    const market = file({ asOf: "2026-12-03", changes: [change(1, "A", "2026-12-03"), change(2, "B", "2026-11-19"), change(3, "C", "2026-11-18")] });
    expect(RECENT_GUIDANCE_DAYS).toBe(14);
    expect(recentOf(market, RECENT_GUIDANCE_DAYS)).toEqual({ asOf: "2026-12-03", changes: [change(1, "A", "2026-12-03"), change(2, "B", "2026-11-19")] });
  });
});

describe("the releases read, across both lists", () => {
  it("takes a company's newest release read from the first file that names it, and keeps the recent ones for Today", () => {
    const sp = file({ read: [[1, "2026-12-03", 1], [2, "2026-11-01", 0]] });
    const russell = file({ asOf: "2026-12-04", read: [[2, "2026-12-04", 1], [3, "2026-12-04", 0]] });
    const joined = joinGuidanceMarkets([sp, russell])!;
    expect(joined.read).toEqual([[1, "2026-12-03", 1], [2, "2026-11-01", 0], [3, "2026-12-04", 0]]);
    expect(recentOf(joined, RECENT_GUIDANCE_DAYS).read).toEqual([[1, "2026-12-03", 1], [3, "2026-12-04", 0]]);
    expect(joinGuidanceMarkets([file({}), file({})])!.read).toBeUndefined();
  });
});
