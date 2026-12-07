import { describe, expect, it } from "vitest";
import { COMPANY_OUTLOOK } from "./outlook-fixture";
import { momentText, unitText } from "./pages/company/TopicViews";
import { addDays, asOfFloor, bandWords, barTally, barWords, bellAt, bellFromLevels, bellOf, daysFrom, expectedWords, forecastOn, forecastOutcome, forecastQuarterOn, figureText, guidedFact, guidedNote, landingWords, leanOf, reportBar, normalQuantile, oddsFactor, pastCalls, pct0, pushWords, quarterOpenOn, quarterRange, readingOn, runs, stageCounts, topicRows, strongestVerdict, voterStanding, zoomRange } from "./outlook-logic";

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

  it("says where a voter stands in the number and against the bar", () => {
    const voter = { id: "X1", family: "price", vote: 1 as const, ePlus: 0.3, eMinus: 0.4, fell: 12, rose: 14, skill: 0.3, push: 0.24, k: 1.2, tested: { votes: 20, right: 13 }, passes: true, asStrong: 0.02 };
    // over the bar and voting with its statement
    expect(voterStanding(voter)).toEqual({ push: "raises the odds 1.27 times", note: null, kind: null, quiet: false });
    expect(barWords(voter)).toEqual({ side: "over", note: "2% of its time shifts as strong" });
    // over the bar, and the stock more often went the other way: said for a push of 5% on the odds or more
    expect(voterStanding({ ...voter, vote: -1, push: 0.24 })).toEqual({ push: "raises the odds 1.27 times", note: "the stock went the other way", kind: "other-way", quiet: false });
    expect(voterStanding({ ...voter, vote: -1, push: 0.03 }).note).toBeNull();
    // under the bar it votes all the same: the bar is information
    expect(voterStanding({ ...voter, passes: false, asStrong: 0.44 })).toEqual({ push: "raises the odds 1.27 times", note: null, kind: null, quiet: false });
    // only where the bar decides who votes is a voter under it kept out: its counts stay, it moves nothing
    expect(voterStanding({ ...voter, passes: false, asStrong: 0.44, push: 0 }, true)).toEqual({ push: "—", note: "under the bar", kind: "under", quiet: true });
    expect(barWords({ ...voter, passes: false, asStrong: 0.44 })).toEqual({ side: "under", note: "44% of its time shifts as strong" });
    // a record too short to pass, however clean
    expect(barWords({ ...voter, passes: false, asStrong: 0.01, fell: 3, rose: 2.4 })).toEqual({ side: "under", note: "a record of 5 quarters: too short" });
    expect(barWords({ ...voter, passes: false, asStrong: 0.2, fell: 0.6, rose: 0.6 })?.note).toBe("a record of 1 quarter: too short");
    // no reading today
    expect(voterStanding({ ...voter, vote: 0, push: 0 })).toEqual({ push: "—", note: null, kind: null, quiet: true });
    // a candidate: what its vote would do, once it votes
    expect(voterStanding({ ...voter, push: 0, candidate: true, written: "2026-12-02", wouldPush: -0.13 })).toEqual({ push: "candidate", note: "written Dec 2; voting, it would lower the odds 1.14 times", kind: "candidate", quiet: true });
    expect(voterStanding({ ...voter, push: 0, candidate: true, written: "2026-12-02", wouldPush: 0 }).note).toBe("written Dec 2; voting, it would move nothing");
    // a file built before the bar says nothing about it
    expect(barWords({ ...voter, passes: undefined, asStrong: undefined })).toBeNull();
    // in how many test quarters each voter was over the bar; the open quarter is not counted
    expect(barTally(COMPANY_OUTLOOK.forecast!)).toEqual({ voters: [{ id: "W1", quarters: 1 }], nobody: 0, of: 1 });
    const none = structuredClone(COMPANY_OUTLOOK.forecast!);
    none.counts[0].overBar = [];
    expect(barTally(none)).toEqual({ voters: [], nobody: 1, of: 1 });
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

  it("writes a view's values in their unit and a moment with its hour where there is one", () => {
    expect(unitText(0.6, "pct")).toBe("60%");
    expect(unitText(0.045, "pct")).toBe("4.5%");
    expect(unitText(-0.021, "pct")).toBe("-2.1%");
    expect(unitText(0, "pct")).toBe("0%");
    expect(unitText(4.927, "rate")).toBe("4.93%");
    expect(unitText(25.36, "number")).toBe("25.4");
    expect(unitText(-0.058, "number")).toBe("-0.06");
    expect(unitText(8.957, "number")).toBe("8.96");
    expect(unitText(0, "number")).toBe("0");
    expect(unitText(1234.5, "number")).toBe("1235");
    expect(unitText(6, "count")).toBe("6");
    expect(unitText(-5, "count")).toBe("-5");
    expect(momentText("2026-12-02T03:20:44Z")).toBe("Dec 2, 03:20 UTC");
    expect(momentText("2026-12-02")).toBe("Dec 2, 2026");
  });

  it("gives every topic that has a signal a row in the timeline, the engine's families first", () => {
    // customers and guidance have a vote on record; the news signal has none yet, and its why must still open
    expect(topicRows(COMPANY_OUTLOOK)).toEqual(["customers", "guidance", "news"]);
    // a topic without any signal gets no row; without a forecast the page's own order is kept
    const bare = { ...COMPANY_OUTLOOK, forecast: null, families: [...COMPANY_OUTLOOK.families, { family: "weather", label: "Weather" }] };
    expect(topicRows(bare)).toEqual(["customers", "guidance", "news"]);
  });

  it("writes the report forecast's figures, a landing in words, and the bell as places on a bar", () => {
    expect(figureText("revenue", 17.72e9)).toBe("$17.72B");
    expect(figureText("revenue", 812e6)).toBe("$812M");
    expect(figureText("eps", 3.0078)).toBe("$3.01");
    expect(figureText("eps", -0.051)).toBe("-$0.05");
    expect(figureText("eps", null)).toBe("—");
    expect(landingWords("revenue", 17e9, 17.72e9)).toBe("4.2% above");
    expect(landingWords("revenue", 17e9, 16.83e9)).toBe("1.0% below");
    expect(landingWords("revenue", 17e9, 17.001e9)).toBe("in line with");
    expect(landingWords("eps", 2.93, 3.0078)).toBe("8 cents above");
    expect(landingWords("eps", 2.93, 2.92)).toBe("1 cent below");
    expect(landingWords("eps", 2.93, 2.932)).toBe("in line with");
    expect(landingWords("eps", null, 3)).toBeNull();
    // how the guided revenue was given: a printed level, or a growth guide on the base it names
    expect(guidedNote("level")).toBe("the company's midpoint");
    expect(guidedNote("quarter")).toBe("the company's growth guide, on the quarter before");
    expect(guidedNote("year")).toBe("the company's growth guide, on the year before");
    expect(guidedNote(undefined)).toBe("the company's midpoint");
    // the open quarter's guide: whole revenue, else the narrower measure under its own name, else none
    expect(guidedFact({ guidedRevenue: 13e9, guidedMargin: 54.6, guidedOther: null })).toEqual({ label: "Guided revenue", value: 13e9, note: "gross margin about 55%" });
    expect(guidedFact({ guidedRevenue: 13e9, guidedMargin: null })).toEqual({ label: "Guided revenue", value: 13e9, note: "the company's midpoint" });
    expect(guidedFact({ guidedRevenue: null, guidedMargin: null, guidedOther: { name: "Subscription revenue", value: 2.6e9 } }))
      .toEqual({ label: "Guided subscription revenue", value: 2.6e9, note: "the measure the company guides, not its whole revenue" });
    expect(guidedFact({ guidedRevenue: null, guidedMargin: null, guidedOther: { name: "ARR", value: 2e9 } }).label).toBe("Guided ARR");
    expect(guidedFact({ guidedRevenue: null, guidedMargin: null, guidedOther: null })).toEqual({ label: "Guided revenue", value: null, note: "none held for this quarter" });
    const now = COMPANY_OUTLOOK.reportForecast!.figures[0].now;
    const bar = reportBar(now)!;
    // the marks keep their order on the bar, and the guided midpoint lies below the 8-in-10 band's lower end
    expect(bar.base!).toBeLessThan(bar.outer[0]);
    expect([bar.outer[0], bar.inner[0], bar.middle, bar.inner[1], bar.outer[1]]).toEqual([...[bar.outer[0], bar.inner[0], bar.middle, bar.inner[1], bar.outer[1]]].sort((a, b) => a - b));
    expect(bar.base!).toBeGreaterThan(0);
    expect(bar.outer[1]).toBeLessThan(100);
    expect(reportBar({ ...now, inner: null })).toBeNull();
    expect(bandWords({ inInner: true, inOuter: true })).toBe("inside the half band");
    expect(bandWords({ inInner: false, inOuter: true })).toBe("inside the 8-in-10 band");
    expect(bandWords({ inInner: false, inOuter: false })).toBe("outside both bands");
    expect(bandWords({ inInner: null, inOuter: null })).toBe("no bell yet");
  });

  it("reads the runs on the report's figures as the rule says they are to be read", () => {
    const runs = COMPANY_OUTLOOK.expected!.runs!;
    const stand = (changes: Record<string, string>) => runs.map((run) => ({ ...run, standing: changes[run.key] ?? run.standing }));
    const ahead = "ahead of a coin, beyond what time shifts give", coin = "no better than a coin so far";
    // the ceiling fails and the knowable three pass: a candidate result, said as such
    expect(expectedWords(runs, "AAPL")).toEqual([
      "With the whole report known in advance the engine is not ahead of a coin at AAPL: read this way, the report's figures do not tell the stock's direction through the report.",
      "The three figures that can be expected are ahead of a coin on their own, beyond their time shifts. With the ceiling itself failing, that is a candidate result, to be confirmed by the reports ahead."]);
    expect(expectedWords(stand({ A: ahead }), "AAPL")[1]).toBe("The three figures that can be expected keep part of that: they are worth adding as signals, as candidates.");
    expect(expectedWords(stand({ B: ahead, C: coin }), "AAPL")[1]).toContain("the value is in the gap between the real figure and the expectation");
    expect(expectedWords(stand({ C: coin }), "AAPL")[1]).toBe("The three figures that can be expected do not tell it either, known or expected.");
    expect(expectedWords(stand({ A: ahead, C: coin }), "AAPL")[0]).toContain("the report's figures do tell the stock's direction");
    expect(expectedWords([], "AAPL")).toEqual([]);
  });

  it("joins equal neighbours into runs", () => {
    expect(runs([1, 1, 2, 2, 2, null, 1], 0, 6)).toEqual([[0, 1, 1], [2, 4, 2], [5, 5, null], [6, 6, 1]]);
    expect(runs([1, 1, 2, 2, 2, null, 1], 1, 3)).toEqual([[1, 1, 1], [2, 3, 2]]);
    expect(runs([], 0, 5)).toEqual([]);
  });
});
