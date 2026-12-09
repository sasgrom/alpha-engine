import { describe, expect, it } from "vitest";
import { buildDeskBonds, curveLines, DESK_BONDS_SERIES, difference, measureOf, monthsBefore, mortgageGap, slopeSummary, twelveMonthSum, valueOnOrBefore, weeklyLast } from "./desk-bonds";
import type { MacroVintageRow } from "./desk-macro";

const p = (date: string, value: number) => ({ date, value });

describe("bonds view arithmetic (rule bd1)", () => {
  it("steps back calendar months, keeping the day where the month has it", () => {
    expect(monthsBefore("2026-12-08", 1)).toBe("2026-11-08");
    expect(monthsBefore("2026-03-31", 1)).toBe("2026-02-28");
    expect(monthsBefore("2024-03-31", 1)).toBe("2024-02-29");
    expect(monthsBefore("2026-01-15", 12)).toBe("2025-01-15");
    expect(monthsBefore("2026-01-15", 13)).toBe("2024-12-15");
  });

  it("reads the last value on or before a day, within ten days only", () => {
    const periods = [p("2026-01-02", 1), p("2026-01-05", 2), p("2026-01-30", 3)];
    expect(valueOnOrBefore(periods, "2026-01-06")).toEqual(p("2026-01-05", 2));
    expect(valueOnOrBefore(periods, "2026-01-28")).toBeNull();
    expect(valueOnOrBefore(periods, "2026-01-01")).toBeNull();
  });

  it("takes differences on shared days and the mortgage gap over the seven days ending on the survey's date", () => {
    expect(difference([p("2026-01-02", 5), p("2026-01-05", 6)], [p("2026-01-05", 4)])).toEqual([p("2026-01-05", 2)]);
    const tenYear = [p("2026-01-01", 9), p("2026-01-02", 4), p("2026-01-05", 4.2), p("2026-01-08", 4.4)];
    // 2026-01-08's week runs from 2026-01-02: 4, 4.2 and 4.4 average 4.2; 2026-01-01 is outside it
    expect(mortgageGap([p("2026-01-08", 6.3), p("2025-12-01", 7)].slice(0, 1), tenYear)).toEqual([p("2026-01-08", 2.1)]);
    expect(mortgageGap([p("2025-11-20", 7)], tenYear)).toEqual([]);
  });

  it("sums twelve consecutive months only", () => {
    const months = Array.from({ length: 13 }, (_, index) => p(monthsBefore("2026-12-01", 12 - index), -100));
    expect(twelveMonthSum(months)).toEqual([p("2026-11-01", -1200), p("2026-12-01", -1200)]);
    expect(twelveMonthSum(months.filter((_, index) => index !== 5))).toEqual([]);
  });

  it("keeps the last value of each week", () => {
    expect(weeklyLast([p("2026-12-01", 1), p("2026-12-04", 2), p("2026-12-07", 3), p("2026-12-08", 4)])).toEqual([p("2026-12-04", 2), p("2026-12-08", 4)]);
  });

  it("ranks a daily measure against its own days and reads a quarterly one against the quarter before and a year before", () => {
    const daily = measureOf({ id: "X", label: "x", unit: "pct", frequency: "daily", source: "s" }, [p("2025-12-08", 1), p("2026-11-06", 2), p("2026-12-04", 4), p("2026-12-08", 3)]);
    expect(daily.now).toEqual(p("2026-12-08", 3));
    expect(daily.prior).toEqual(p("2026-11-06", 2));
    expect(daily.yearAgo).toEqual(p("2025-12-08", 1));
    expect(daily.rank).toEqual({ share: 0.5, from: "2025-12-08", count: 4 });
    expect(daily.history).toEqual([["2025-12-08", 1], ["2026-11-06", 2], ["2026-12-04", 4], ["2026-12-08", 3]]);
    const quarterly = measureOf({ id: "Q", label: "q", unit: "pct", frequency: "quarterly", source: "s" }, [p("2025-07-01", 1), p("2026-04-01", 2), p("2026-07-01", 3)]);
    expect([quarterly.prior, quarterly.yearAgo, quarterly.rank]).toEqual([p("2026-04-01", 2), p("2025-07-01", 1), null]);
  });

  it("measures the slope's inverted share and the run it is in", () => {
    expect(slopeSummary("T10Y2Y", [p("2026-01-01", 0.2), p("2026-01-02", -0.1), p("2026-01-05", 0), p("2026-01-06", 0.3)])).toEqual({ id: "T10Y2Y", invertedShare: 0.25, from: "2026-01-01", run: { sign: "positive", from: "2026-01-05", sessions: 2 } });
    expect(slopeSummary("T10Y3M", [p("2026-01-01", 0.2), p("2026-01-02", -0.1)]).run).toEqual({ sign: "inverted", from: "2026-01-02", sessions: 1 });
  });

  it("draws the curve on its newest day with every tenor, and a month and a year before", () => {
    const one = [p("2025-12-01", 4), p("2026-10-30", 3.9), p("2026-11-02", 3.85), p("2026-12-01", 3.8), p("2026-12-02", 3.7)];
    const two = [p("2025-12-01", 4.1), p("2026-10-30", 4), p("2026-11-02", 3.95), p("2026-12-01", 3.9)];
    expect(curveLines([one, two])).toEqual([
      { label: "today", date: "2026-12-01", yields: [3.8, 3.9] },
      { label: "a month ago", date: "2026-10-30", yields: [3.9, 4] },
      { label: "a year ago", date: "2025-12-01", yields: [4, 4.1] },
    ]);
    // no complete day within ten days before the target: no line
    expect(curveLines([[p("2025-11-01", 4), p("2026-12-01", 3.8)]]).map((line) => line.label)).toEqual(["today"]);
  });

  it("builds the file from vintage rows, each period's newest publication in force", () => {
    const row = (observationPeriod: string, value: number, availableAt: string, supersededAt: string | null = null): MacroVintageRow => ({ observationPeriod, value, availableAt, supersededAt });
    const rowsBySeries = new Map<string, MacroVintageRow[]>(DESK_BONDS_SERIES.map(({ seriesId }) => [seriesId, [row("2026-12-01", 4, "2026-12-02T00:00:00Z")]]));
    rowsBySeries.set("DGS10", [row("2026-12-01", 4.1, "2026-12-02T00:00:00Z", "2026-12-03T00:00:00Z"), row("2026-12-01", 4.2, "2026-12-03T00:00:00Z")]);
    rowsBySeries.set("A091RC1Q027SBEA", [row("2026-07-01", 1200, "2026-10-30T00:00:00Z")]);
    rowsBySeries.set("FDEFX", [row("2026-07-01", 1000, "2026-10-30T00:00:00Z")]);
    const file = buildDeskBonds({ rowsBySeries, archives: [], builtAt: "2026-12-09T00:00:00Z" });
    const byId = new Map(file.measures.map((measure) => [measure.id, measure]));
    expect(byId.get("DGS10")!.now).toEqual(p("2026-12-01", 4.2));
    expect(byId.get("BAA_SPREAD")!.now).toEqual(p("2026-12-01", -0.2));
    expect(byId.get("INTEREST_VS_DEFENSE")!.now).toEqual(p("2026-07-01", 1.2));
    expect(byId.get("FYFSD")!.now).toEqual(p("2026-12-01", 0.004));
    expect(byId.get("DEFICIT_12M")!.now).toBeNull();
    expect(file.curve.lines[0]).toMatchObject({ label: "today", date: "2026-12-01" });
    expect(file.curve.lines[0].yields[8]).toBe(4.2);
  });
});
