import { describe, expect, it } from "vitest";
import { COMPANY_OUTLOOK } from "../../src/desk/outlook-fixture";
import { outlookDefects } from "./desk-outlook";

const copy = () => structuredClone(COMPANY_OUTLOOK);

describe("checks of a company outlook file", () => {
  it("passes a sound file", () => {
    expect(outlookDefects(COMPANY_OUTLOOK)).toEqual([]);
  });

  it("refuses an observation dated after the report it speaks to", () => {
    const file = copy();
    file.theses[0].history[1].at = "2026-10-30";      // the quarter to 2026-09-26 was reported on 2026-10-29
    expect(outlookDefects(file)).toEqual(["thesis W1: an observation of 2026-10-30 for the quarter reported 2026-10-29"]);
  });

  it("refuses a to-do without its words, a repeated thesis, an unknown stage and another schema", () => {
    const file = copy();
    file.theses[1].todo = null;
    file.theses[2].id = "W1";
    (file.theses[3] as { stage: string }).stage = "elsewhere";
    file.schemaVersion = 2;
    // the renamed thesis (B2) also leaves the forecast with a voter and counts that are no longer theses of the file
    expect(outlookDefects(file)).toEqual(["schema 2", "thesis W6: to do without saying what", "thesis W1 twice", "thesis M9: stage elsewhere",
      "forecast: voter B2 is not a thesis of the file", "forecast: counts for B2, which is not a thesis of the file"]);
  });

  it("refuses a forecast whose series is ragged, out of order, impossible or dated inside the training stretch", () => {
    const file = copy();
    const series = file.forecast!.series;
    series.push.customers.pop();
    series.p[1] = 1;                                   // every count is smoothed: the engine never says 100%
    [series.dates[2], series.dates[3]] = [series.dates[3], series.dates[2]];
    file.forecast!.split.testFrom = "2026-08-01";      // the first forecast is of 2026-07-31
    file.forecast!.split.train = 23;
    expect(outlookDefects(file)).toEqual([
      "forecast: a column of the series is not as long as its dates", "forecast: the series is not in time order", "forecast: a probability outside 0 to 1 in the series",
      "forecast: a forecast dated inside the training stretch", "forecast: training and test quarters do not add up",
    ]);
  });

  it("refuses a voter with an impossible record, a quarter that knows its outcome too early, and bands out of order", () => {
    const file = copy();
    const forecast = file.forecast!;
    forecast.voters[0].ePlus = 0;
    forecast.voters[0].k = 0.5;
    forecast.voters[2].push = 0.1;                     // M9 does not vote
    forecast.voters[1].tested = { votes: 3, right: 4 };
    forecast.quarters[1].rose = true;                  // the open quarter has no outcome yet
    forecast.quarters[0].target = forecast.quarters[0].last;
    forecast.now!.inner = [0.04, 0.13];                // the middle is +3.0%
    forecast.now!.target = "2026-11-10";
    forecast.record.weekly.right = 90;
    forecast.record.reach2.weekly.lean = { n: 3, right: 4 };
    forecast.record.bands.outer = 1.2;
    expect(outlookDefects(file)).toEqual([
      "forecast: voter W1 has an error rate outside 0 to 1", "forecast: voter W1 has a k below one", "forecast: voter B2 was right more often than it voted", "forecast: voter M9 pushes without a vote",
      "forecast: candidate M9 pushes the number before its quarter",
      "forecast: the quarter to 2026-09-26 does not run from its opening to its target", "forecast: the quarter to 2026-12-26 is open and has an outcome",
      "forecast: today's target is not ahead of the last close", "forecast: today's bands are out of order",
      "forecast, weekly: more right forecasts than forecasts", "forecast, second reach, weekly: more right leans than leans", "forecast: a band's share outside 0 to 1",
    ]);
  });

  it("refuses a bell whose levels are out of order, a bell drawn that is not the one chosen, and a candidate that pushes the number", () => {
    const file = copy();
    const forecast = file.forecast!;
    forecast.series.bands![3] = [-0.8, 0.2, -0.35, 0.75, 1.5];
    forecast.record.bells[0].chosen = true;             // two bells marked as drawn
    forecast.record.bells[1].outer = 1.4;
    forecast.voters[2].push = 0.2;                      // M9 is a candidate, under the bar, and it has no vote
    forecast.voters[1].asStrong = 1.3;
    forecast.now!.readings = 1;                         // two signals vote
    forecast.counts[0].overBar = ["Q7"];
    forecast.record.candidates![0].id = "Z1";
    forecast.record.candidates![0].weekly.right = 99;
    expect(outlookDefects(file)).toEqual([
      "forecast: a bell's levels are not five in rising order", "forecast: the bell drawn is not the one bell marked as chosen", "forecast: a bell's share outside 0 to 1",
      "forecast: voter B2 has a share of time shifts outside 0 to 1",
      "forecast: voter M9 pushes without a vote", "forecast: candidate M9 pushes the number before its quarter",
      "forecast: more signals vote today than have a reading",
      "forecast: Q7 is over the bar in the quarter to 2026-09-26 and is not a voter",
      "forecast: candidate Z1 is not a voter", "forecast, candidate Z1: more right forecasts than forecasts",
    ]);
    // the options' bell carries no levels; a two-sided bell must
    const plain = copy();
    plain.forecast!.series.bands = null;
    expect(outlookDefects(plain)).toEqual(["forecast: the bell drawn and the series' levels do not agree"]);
  });

  it("lets a voter under the bar push the number, unless the file says the bar decides who votes", () => {
    const file = copy();
    expect(file.forecast!.voters[1]).toMatchObject({ id: "B2", passes: false, push: 0.07 });
    expect(outlookDefects(file)).toEqual([]);
    file.forecast!.settings.gate = true;
    expect(outlookDefects(file)).toEqual(["forecast: voter B2 pushes the number from under the bar"]);
  });

  it("refuses a topic's view whose dates run backwards, whose odds are no odds, or whose table is ragged", () => {
    const file = copy();
    const views = file.topics!.customers.views;
    if (views[0].kind === "line") views[0].series[0].points.reverse();
    if (views[1].kind === "bars") views[1].points[1][0] = "2026-11-06";
    if (views[2].kind === "odds") views[2].rows[0].p = 1.2;
    if (views[3].kind === "list") views[3].items[0].text = "";
    if (views[4].kind === "heat") { views[4].rows[1].cells.pop(); views[4].rows[1].limit = 0; }
    file.topics!.weather = { views: [] };
    expect(outlookDefects(file)).toEqual([
      "topic customers, Customers' capital spending on a year earlier: a line's dates do not run forward", "topic customers, Net buying by day: the bars' dates do not run forward",
      "topic customers, The Fed's decision of 2026-12-09: odds outside 0 to 1", "topic customers, The newest messages: an item without its day or its text",
      "topic customers, Funds in and out: a row is not as long as the columns", "topic customers, Funds in and out: a colour scale is not above zero",
      "topic weather: not a family of the file",
    ]);
  });

  it("refuses a report forecast whose bell is out of order, whose bands held too much, or that leans by a vote not made", () => {
    const file = copy();
    const [revenue, eps] = file.reportForecast!.figures;
    revenue.now.levels = [-0.01, -0.02, 0, 0.01, 0.02];
    revenue.now.inner = [126e9, 125e9];
    revenue.bands = { reports: 4, inner: 2, outer: 5 };
    revenue.now.leans = true;
    revenue.noVote = null;
    eps.now.p = 1.4;
    eps.vote!.record.control.asGood = 2;
    eps.past.reverse();
    expect(outlookDefects(file)).toEqual([
      "report forecast, revenue: the bell's levels do not rise", "report forecast, revenue: the bell's bands are out of order", "report forecast, revenue: the bands held more reports than had a bell",
      "report forecast, revenue: no vote, and no reason given", "report forecast, revenue: the bell leans by a vote that was not made",
      "report forecast, eps: a share outside 0 to 1", "report forecast, eps: a control share outside 0 to 1", "report forecast, eps: the past reports are out of order",
    ]);
    // a file built before the report forecast has none, and passes
    const before = copy();
    delete before.reportForecast;
    expect(outlookDefects(before)).toEqual([]);
  });

  it("refuses expected fundamentals whose run has no sound record, whose number is no share, or whose table is ragged", () => {
    const file = copy();
    const expected = file.expected!;
    expected.runs![0].control.asGood = 1.5;
    expected.now!.p = -0.1;
    const table = expected.views![0];
    if (table.kind === "table") table.rows[1].cells.pop();
    delete expected.rule;
    expect(outlookDefects(file)).toEqual([
      "expected fundamentals, run A: a control share outside 0 to 1", "expected fundamentals: today's number is outside 0 to 1", "expected fundamentals: runs without their rule",
      "expected fundamentals, What is expected, and the ratios that follow at today's price: a row is not as long as the columns",
    ]);
    // views alone (a company with too few quarters for the runs) pass
    const views = copy();
    views.expected = { views: views.expected!.views };
    expect(outlookDefects(views)).toEqual([]);
  });

  it("passes a file without a forecast: a company with too few quarters for the engine", () => {
    const file = copy();
    file.forecast = null;
    expect(outlookDefects(file)).toEqual([]);
  });
});
