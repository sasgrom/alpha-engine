import { describe, expect, it } from "vitest";
import { COMPANY_OUTLOOK } from "./outlook-fixture";
import { addDays, asOfFloor, bellAt, bellFromLevels, bellOf, daysFrom, forecastOn, forecastOutcome, forecastQuarterOn, leanOf, normalQuantile, oddsFactor, pastCalls, pct0, pushWords, quarterOpenOn, quarterRange, readingOn, runs, stageCounts, strongestVerdict, zoomRange } from "./outlook-logic";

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

  it("counts days and steps a date", () => {
    expect(daysFrom("2026-11-10", "2027-01-28")).toBe(79);
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("finds the standard normal quantile", () => {
    expect(normalQuantile(0.5)).toBeCloseTo(0, 9);
    expect(normalQuantile(0.975)).toBeCloseTo(1.959964, 5);
    expect(normalQuantile(0.62)).toBeCloseTo(0.305481, 5);
    expect(normalQuantile(0.01)).toBeCloseTo(-2.326348, 5);
    expect(normalQuantile(0.3)).toBeCloseTo(-normalQuantile(0.7), 9);
  });

  it("draws the bell: the options' width, leaning so that the engine's share lies above the anchor's close", () => {
    // 21.8% over 44 days is an implied volatility of 62.8% a year (the company page's rule)
    const iv = 0.218 / Math.sqrt(44 / 365);
    const even = bellAt(0.5, iv, 44, 44);
    expect(even.middle).toBeCloseTo(0, 9);
    expect(Math.log(1 + even.outer[1])).toBeCloseTo(1.2816 * 0.218, 6);
    expect(Math.log(1 + even.inner[0])).toBeCloseTo(-0.6745 * 0.218, 6);
    // at 62% the middle moves up by 0.3055 widths: about +7% (the example given to the owner)
    const leaning = bellAt(0.62, iv, 44, 44);
    expect(Math.log(1 + leaning.middle)).toBeCloseTo(0.305481 * 0.218, 5);
    expect(leaning.middle).toBeGreaterThan(0.068);
    expect(leaning.middle).toBeLessThan(0.07);
    // the bands keep their width and move with the middle
    expect(Math.log(1 + leaning.outer[1]) - Math.log(1 + leaning.outer[0])).toBeCloseTo(2 * 1.2816 * 0.218, 6);
    // on the way: the width grows with the square root of the days, the lean in proportion to them
    const half = bellAt(0.62, iv, 11, 44);
    expect(Math.log(1 + half.middle)).toBeCloseTo((0.305481 * 0.218) / 4, 5);
    expect(Math.log(1 + half.outer[1]) - Math.log(1 + half.middle)).toBeCloseTo(1.2816 * 0.218 * 0.5, 5);
    // at the anchor the bell is a point
    expect(bellAt(0.62, iv, 0, 44)).toEqual({ middle: 0, inner: [0, 0], outer: [0, 0] });
  });

  it("draws a two-sided bell from its five levels, each growing with the square root of the days gone", () => {
    // levels in widths of a yardstick of 40% a year; 80 days out the width is 0.4 * sqrt(80 / 365) = 0.1873
    const levels = [-0.9, -0.4, 0.16, 0.7, 1.6];
    const bell = bellFromLevels(levels, 0.4, 80);
    const sd = 0.4 * Math.sqrt(80 / 365);
    expect(Math.log(1 + bell.middle)).toBeCloseTo(0.16 * sd, 9);
    expect(Math.log(1 + bell.outer[0])).toBeCloseTo(-0.9 * sd, 9);
    expect(Math.log(1 + bell.outer[1])).toBeCloseTo(1.6 * sd, 9);
    expect(bell.inner[0]).toBeCloseTo(-0.0722, 4);
    expect(bell.inner[1]).toBeCloseTo(0.1401, 4);
    // it reaches further up than down: the company's rises have been larger than its falls
    expect(bell.outer[1]).toBeGreaterThan(-bell.outer[0]);
    // a quarter of the days: half the width on every level
    expect(Math.log(1 + bellFromLevels(levels, 0.4, 20).outer[1])).toBeCloseTo((1.6 * sd) / 2, 9);
    expect(bellFromLevels(levels, 0.4, 0)).toEqual({ middle: 0, inner: [0, 0], outer: [0, 0] });
    // a forecast's bell: its own levels where the file carries them, else the options' width leaning by the number
    expect(bellOf({ p: 0.57, iv: 0.3, scale: 0.4, bands: levels }, 80, 80)).toEqual(bell);
    expect(bellOf({ p: 0.57, iv: 0.3, scale: null, bands: null }, 80, 80)).toEqual(bellAt(0.57, 0.3, 80, 80));
    expect(bellOf({ p: 0.57, iv: null }, 80, 80)).toBeNull();
  });

  it("reads the engine's number as it stood on a day, and what followed it", () => {
    const forecast = COMPANY_OUTLOOK.forecast!;
    expect(forecastOn(forecast, "2026-07-30")).toBeNull();                              // before the first forecast
    expect(forecastOn(forecast, "2026-08-01")).toMatchObject({ index: 0, date: "2026-07-31", p: 0.62, quarter: "2026-09-26", close: 200 });
    expect(forecastOn(forecast, "2026-10-28")).toMatchObject({ index: 2, date: "2026-10-27", p: 0.58 });
    expect(forecastOn(forecast, "2027-01-01")).toMatchObject({ index: 6, p: 0.57, quarter: "2026-12-26" });
    expect(forecastQuarterOn(forecast, "2026-10-28")?.target).toBe("2026-10-30");
    expect(forecastQuarterOn(forecast, "2026-07-01")).toBeNull();
    // from the close of Oct 27 (212) to the close after the report (216 on Oct 30): +1.9%, inside the half band of a
    // three-day bell
    const followed = forecastOutcome(forecast, "2026-10-27")!;
    expect(followed.target).toBe("2026-10-30");
    expect(followed.change).toBeCloseTo(216 / 212 - 1, 9);
    expect([followed.rose, followed.inInner, followed.inOuter]).toEqual([true, true, true]);
    // from the opening (200): +8% is 0.39 widths of a 91-day bell on a 40% yardstick, between its levels -0.35 and
    // +0.75: inside the half band
    const whole = forecastOutcome(forecast, "2026-07-31")!;
    expect(whole.change).toBeCloseTo(0.08, 9);
    expect([whole.inInner, whole.inOuter]).toEqual([true, true]);
    // the open quarter has no outcome yet
    expect(forecastOutcome(forecast, "2026-11-03")).toBeNull();
    expect(asOfFloor(COMPANY_OUTLOOK)).toBe("2026-07-31");
    expect(asOfFloor({ ...COMPANY_OUTLOOK, forecast: null })).toBe("2026-07-30");
  });

  it("words a push and a probability", () => {
    expect(oddsFactor(0)).toBe(1);
    expect(oddsFactor(Math.log(1.5))).toBeCloseTo(1.5, 10);
    expect(pct0(0.375)).toBe("38%");
    expect(pushWords(Math.log(1.61))).toBe("raises the odds 1.61 times");
    expect(pushWords(-0.25)).toBe("lowers the odds 1.28 times");
    expect(pushWords(0.004)).toBeNull();
  });

  it("gives each zoom its stretch, always running to the edge past the forecast's target", () => {
    const at = { today: "2026-11-10", edge: "2027-02-06", first: "2024-06-03", quarterOpen: "2026-10-30" };
    expect(zoomRange("quarter", at)).toEqual({ from: "2026-10-23", to: "2027-02-06" });
    expect(zoomRange("ytd", at)).toEqual({ from: "2026-01-01", to: "2027-02-06" });
    expect(zoomRange("1y", at)).toEqual({ from: "2025-11-10", to: "2027-02-06" });
    // no price before the first day: three years and "all" start there
    expect(zoomRange("3y", at)).toEqual({ from: "2024-06-03", to: "2027-02-06" });
    expect(zoomRange("all", at)).toEqual({ from: "2024-06-03", to: "2027-02-06" });
    expect(quarterRange(COMPANY_OUTLOOK.forecast!.quarters[0])).toEqual({ from: "2026-07-24", to: "2026-11-13" });
  });

  it("joins equal neighbours into runs", () => {
    expect(runs([1, 1, 2, 2, 2, null, 1], 0, 6)).toEqual([[0, 1, 1], [2, 4, 2], [5, 5, null], [6, 6, 1]]);
    expect(runs([1, 1, 2, 2, 2, null, 1], 1, 3)).toEqual([[1, 1, 1], [2, 3, 2]]);
    expect(runs([], 0, 5)).toEqual([]);
  });
});
