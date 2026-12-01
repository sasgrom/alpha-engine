import { describe, expect, it } from "vitest";
import { COMPANY_OUTLOOK } from "./outlook-fixture";
import { daysFrom, leanOf, pastCalls, quarterOpenOn, readingOn, stageCounts, strongestVerdict, weekOf } from "./outlook-logic";

const thesis = (id: string) => COMPANY_OUTLOOK.theses.find((row) => row.id === id)!;

describe("company outlook logic", () => {
  it("finds the quarter whose report was still ahead on a day", () => {
    expect(quarterOpenOn(COMPANY_OUTLOOK, "2026-11-10")).toEqual({ end: "2026-12-26", report: null });
    expect(quarterOpenOn(COMPANY_OUTLOOK, "2026-10-27").end).toBe("2026-09-26");
    // on the report day itself the report is out (it came after the close): the next quarter is open
    expect(quarterOpenOn(COMPANY_OUTLOOK, "2026-10-29").end).toBe("2026-12-26");
    expect(quarterOpenOn(COMPANY_OUTLOOK, "2026-07-01").end).toBe("2026-06-27");
  });

  it("reads a thesis as of a day: only what was public by then, for the quarter then open", () => {
    expect(readingOn(thesis("W1"), "2026-12-26", "2026-11-10")?.sign).toBe(1);
    expect(readingOn(thesis("W1"), "2026-12-26", "2026-10-31")).toBeNull();          // not public until November 1
    expect(readingOn(thesis("W1"), "2026-09-26", "2026-10-27")?.sentence).toContain("fell 3%");
    expect(readingOn(thesis("W1"), "2026-09-26", "2026-08-01")).toBeNull();
    expect(readingOn(thesis("W6"), "2026-12-26", "2026-11-10")).toBeNull();
  });

  it("names the lean, and counts each stage", () => {
    expect(leanOf(thesis("W6"), null)).toBe("todo");
    expect(leanOf(thesis("W1"), null)).toBe("none");
    expect(leanOf(thesis("B2"), thesis("B2").reading)).toBe("against");
    const today = stageCounts(COMPANY_OUTLOOK, "2026-12-26", "2026-11-10");
    expect(today.world).toEqual({ for: 1, against: 0, neutral: 0, todo: 1, none: 0 });
    expect(today.business.against).toBe(1);
    expect(today.market.neutral).toBe(1);
    expect(today.results).toEqual({ for: 0, against: 0, neutral: 0, todo: 0, none: 0 });
    const earlier = stageCounts(COMPANY_OUTLOOK, "2026-09-26", "2026-10-27");
    expect(earlier.world).toEqual({ for: 0, against: 1, neutral: 0, todo: 1, none: 0 });
    expect(earlier.market.none).toBe(1);                                              // news was not collected yet
  });

  it("sets the reading before each report beside what followed", () => {
    const calls = pastCalls(thesis("W1"), COMPANY_OUTLOOK.reports);
    expect(calls.map((call) => call.sign)).toEqual([1, -1]);
    expect(calls.map((call) => call.outcome)).toEqual([0.08, 0.08]);
    expect(pastCalls(thesis("M9"), COMPANY_OUTLOOK.reports).every((call) => call.sign === null && call.outcome === null)).toBe(true);
  });

  it("names a thesis by its strongest record", () => {
    const record = (verdict: string) => ({ target: "x", targetLabel: "x", n: 20, rho: 0.1, control: null, verdict });
    expect(strongestVerdict({ ...thesis("W1"), records: [record("not beyond the control"), record("leaned the stated way")] })).toBe("leaned the stated way");
    expect(strongestVerdict({ ...thesis("W1"), records: [record("leaned the stated way"), record("held"), record("too few reports")] })).toBe("held");
    expect(strongestVerdict(thesis("M9"))).toBe("no record yet");
  });

  it("maps a day to its week and counts days", () => {
    const weeks = COMPANY_OUTLOOK.strips.weeks;
    expect(weekOf(weeks, "2026-10-19")).toBe(-1);
    expect(weekOf(weeks, "2026-10-30")).toBe(1);
    expect(weekOf(weeks, "2026-11-10")).toBe(3);
    expect(daysFrom("2026-11-10", "2027-01-28")).toBe(79);
  });
});
