import { describe, expect, it } from "vitest";
import { buildDeskCompanyActionsFromYahoo, checkedYahooActions, roundSplitRatio, splitsAgainstShareCounts, splitsInDistributions, withContradictedSplitsAsDistributions, yahooEventIsSplit, type YahooChartActions } from "./desk-company";

// a session's open in New York, as Yahoo times its events (14:30 UTC in winter, 13:30 UTC in summer)
const at = (day: string) => Date.parse(`${day}T14:30:00Z`) / 1000;
const chart = (params: { days: string[]; closes: Array<number | null>; splits?: Array<[string, number, number]>; dividends?: Array<[string, number]> }): YahooChartActions => ({
  chart: {
    result: [{
      timestamp: params.days.map(at),
      indicators: { quote: [{ close: params.closes }] },
      events: {
        splits: Object.fromEntries((params.splits ?? []).map(([day, numerator, denominator]) => [String(at(day)), { date: at(day), numerator, denominator }])),
        dividends: Object.fromEntries((params.dividends ?? []).map(([day, amount]) => [String(at(day)), { date: at(day), amount }])),
      },
    }],
  },
});

describe("Yahoo's corporate actions for the companies without standard prices", () => {
  it("tells a split (two whole numbers up to 50) from a distribution Yahoo lists among its splits", () => {
    expect(yahooEventIsSplit(3, 2)).toBe(true);
    expect(yahooEventIsSplit(1, 8)).toBe(true);
    expect(yahooEventIsSplit(11, 10)).toBe(true);
    expect(yahooEventIsSplit(1.398, 1)).toBe(false);
    expect(yahooEventIsSplit(103, 100)).toBe(false);
    expect(yahooEventIsSplit(1000, 2052)).toBe(false);
  });

  it("turns Yahoo's dividends back into amounts as paid with every later split and distribution", () => {
    const out = buildDeskCompanyActionsFromYahoo({
      cik: 9, ticker: "YHOO", builtAt: "2026-12-05T00:00:00Z",
      chart: chart({
        days: ["2019-06-03", "2020-01-02", "2026-11-25", "2026-11-27"],
        closes: [10, 11, 74.9000015258789, 75.9000015258789],
        // a 2-for-1 split in 2021 and a spin-off that halved the price in 2023
        splits: [["2021-06-01", 2, 1], ["2023-03-01", 1.5, 1], ["1998-05-01", 3, 2]],
        dividends: [["2019-06-03", 0.1], ["2026-02-20", 0.25], ["2026-11-25", 0.26]],
      }),
    })!;
    expect(out).toMatchObject({ source: "yahoo", pricesAsOf: "2026-11-27", lastClose: 75.9 });
    expect(out.splits).toEqual([{ date: "2021-06-01", ratio: 2 }]);
    expect(out.distributions).toEqual([{ date: "2023-03-01", factor: 1.5 }]);
    // 0.1 on today's basis was 0.1 x 2 x 1.5 = 0.3 as paid in 2019
    expect(out.dividends).toEqual([{ date: "2026-11-25", amount: 0.26 }, { date: "2026-02-20", amount: 0.25 }, { date: "2019-06-03", amount: 0.3 }]);
    expect(out.dividendsLastYear).toBe(0.51);
  });

  it("adds up the last year's dividends on today's share basis, also when a split turns out to be none", () => {
    const out = buildDeskCompanyActionsFromYahoo({
      cik: 9, ticker: "YHOO", builtAt: "",
      chart: chart({ days: ["2026-01-02", "2026-11-27"], closes: [20, 10], splits: [["2026-06-01", 2, 1]], dividends: [["2026-02-20", 0.25], ["2026-08-20", 0.26]] }),
    })!;
    // paid $0.50 before the split and $0.26 after it: $0.51 a share of today
    expect(out.dividends.map((dividend) => dividend.amount)).toEqual([0.26, 0.5]);
    expect(out.dividendsLastYear).toBe(0.51);
    // the filed share counts contradict the split (a spin-off Yahoo lists as one): a distribution divides the earlier
    // dividends by its factor as a split does, so the sum stays
    const checked = withContradictedSplitsAsDistributions(out, [{ date: "2026-06-01", ratio: 2, verdict: "contradicted", counted: [] }]);
    expect(checked.splits).toEqual([]);
    expect(checked.distributions).toEqual([{ date: "2026-06-01", factor: 2 }]);
    expect(checked.dividendsLastYear).toBe(0.51);
  });

  it("keeps a payment larger than a tenth of the close before it out of the last year's dividends", () => {
    // Yahoo's closes and dividends both on today's basis: $3 against a close of 0.95 the session before
    const out = buildDeskCompanyActionsFromYahoo({
      cik: 9, ticker: "YHOO", builtAt: "",
      chart: chart({ days: ["2026-01-02", "2026-06-01", "2026-06-02", "2026-11-27"], closes: [2, 0.95, 0.6, 0.7], dividends: [["2026-01-02", 0.05], ["2026-06-02", 3]] }),
    })!;
    expect(out).toMatchObject({ dividendsLastYear: 0.05, largeDividendsLastYear: 3 });
  });

  it("takes the last session with a close and returns nothing without one", () => {
    const out = buildDeskCompanyActionsFromYahoo({ cik: 9, ticker: "YHOO", builtAt: "", chart: chart({ days: ["2026-11-25", "2026-11-26"], closes: [12, null] }) })!;
    expect(out).toMatchObject({ pricesAsOf: "2026-11-25", lastClose: 12, splits: [], dividends: [], dividendsLastYear: 0 });
    expect(buildDeskCompanyActionsFromYahoo({ cik: 9, ticker: "YHOO", builtAt: "", chart: { chart: { result: null } } })).toBeNull();
  });
});

describe("Yahoo's splits against the filed share counts", () => {
  const count = (end: string, filed: string, shares: number, restated?: { shares: number; filed: string }) => ({ end, filed, shares, ...(restated ? { restated } : {}) });

  it("agrees when the count steps by the ratio across the split", () => {
    const lines = [[count("2017-09-30", "2017-10-30", 86.6e6), count("2017-12-31", "2018-02-15", 85.9e6)], [count("2017-09-30", "2017-10-30", 86.6e6), count("2017-12-31", "2018-02-15", 174e6)]];
    expect(splitsAgainstShareCounts([{ date: "2017-12-04", ratio: 2 }], lines)).toEqual([{ date: "2017-12-04", ratio: 2, counted: [0.9919, 2.0092], verdict: "agrees" }]);
  });

  it("takes a restatement by the ratio as the split even when shares were issued in between", () => {
    // a 1-for-5 reverse split after a fourfold issuance: the step says 0.77, the restated December count says 0.2
    const lines = [[count("2025-12-31", "2026-02-25", 168_070_129, { shares: 33_614_025, filed: "2026-08-05" }), count("2026-03-31", "2026-05-06", 168_054_570), count("2026-06-30", "2026-08-05", 129_527_433)]];
    expect(splitsAgainstShareCounts([{ date: "2026-07-07", ratio: 0.2 }], lines)[0].verdict).toBe("agrees");
  });

  it("calls a split contradicted when the counts did not move and none were restated, and moves it to the distributions", () => {
    // the November count was filed after the split, so the step runs from August to February
    const lines = [[count("2020-08-31", "2020-10-09", 51.54e6), count("2020-11-30", "2021-01-28", 51.6e6), count("2021-02-28", "2021-04-08", 51.85e6)], [count("2020-08-31", "2020-10-09", 50.89e6), count("2021-02-28", "2021-04-08", 51.145e6)]];
    const checks = splitsAgainstShareCounts([{ date: "2020-12-01", ratio: 2 }, { date: "2004-03-01", ratio: 2 }], lines);
    expect(checks).toEqual([{ date: "2020-12-01", ratio: 2, counted: [1.006, 1.005], verdict: "contradicted" }]);
    const actions = { schemaVersion: 1 as never, cik: 9, ticker: "SNX", pricesAsOf: "2026-11-27", lastClose: 225, splits: [{ date: "2020-12-01", ratio: 2 }, { date: "2004-03-01", ratio: 2 }], distributions: [{ date: "2022-01-03", factor: 1.1 }], dividends: [], dividendsLastYear: 0, builtAt: "", source: "yahoo" as const };
    const out = withContradictedSplitsAsDistributions(actions, checks);
    expect(out.splits).toEqual([{ date: "2004-03-01", ratio: 2 }]);
    expect(out.distributions).toEqual([{ date: "2022-01-03", factor: 1.1 }, { date: "2020-12-01", factor: 2 }]);
    expect(withContradictedSplitsAsDistributions(actions, [])).toBe(actions);
  });

  it("checks a split against every filed count of the document, also one older than the forty quarters a page shows", () => {
    // 48 quarters from 2014; Yahoo's 2-for-1 of 2014-08 sits before the newest forty, and the counts never moved
    const ends = Array.from({ length: 48 }, (_, index) => new Date(Date.UTC(2014, 3 + 3 * index, 0)).toISOString().slice(0, 10));
    const filedOf = (end: string) => new Date(Date.parse(end) + 40 * 86_400_000).toISOString().slice(0, 10);
    const doc = {
      schemaVersion: 2, cik: 9, ticker: "CIK9", name: "Nine", sources: ["us-gaap:CommonStockSharesOutstanding"],
      quarters: ends.map((end, index) => ({ end, start: new Date(Date.parse(end) - 89 * 86_400_000).toISOString().slice(0, 10), filed: filedOf(end), form: index % 4 === 3 ? "10-K" : "10-Q", fy: 2014 + Math.floor(index / 4), fq: (index % 4) + 1 })),
      fields: { sharesBasic: ends.map((end, index): [number, Array<[string, number, number]>] => [index, [[filedOf(end), 50e6, 0]]]) },
    };
    const fields = [{ code: "sharesBasic", statement: "balance", kind: "instant", unit: "shares", meaning: "Shares outstanding at the quarter end" }];
    const out = checkedYahooActions({ doc, fields, chart: chart({ days: ["2014-01-02", "2026-11-27"], closes: [10, 20], splits: [["2014-08-04", 2, 1]] }), ticker: "NINE", builtAt: "2026-12-05T00:00:00Z" })!;
    expect(out.checks).toEqual([{ date: "2014-08-04", ratio: 2, counted: [1], verdict: "contradicted" }]);
    expect(out.actions.splits).toEqual([]);
    expect(out.actions.distributions).toEqual([{ date: "2014-08-04", factor: 2 }]);
  });

  it("finds a whole-number split inside a distribution whose day the counts were restated by that ratio", () => {
    // Colfax: a 1-for-3 reverse split on the day it spun off ESAB, which Yahoo lists as one factor of 0.581
    const lines = [[count("2021-10-01", "2021-11-04", 154.8e6), count("2021-12-31", "2022-02-22", 156_249_234, { shares: 52_083_078, filed: "2022-05-10" }), count("2022-04-01", "2022-05-10", 54e6)]];
    const actions = { schemaVersion: 1 as never, cik: 1420800, ticker: "ENOV", pricesAsOf: "2026-11-27", lastClose: 40, splits: [], distributions: [{ date: "2022-04-05", factor: 0.581 }, { date: "2008-05-01", factor: 0.9 }], dividends: [], dividendsLastYear: 0, builtAt: "", source: "yahoo" as const };
    const out = splitsInDistributions(actions, lines);
    expect(out.actions.splits).toEqual([{ date: "2022-04-05", ratio: 0.333333 }]);
    expect(out.actions.distributions).toEqual([{ date: "2022-04-05", factor: 1.743 }, { date: "2008-05-01", factor: 0.9 }]);
    expect(out.checks).toEqual([{ date: "2022-04-05", ratio: 0.333333, counted: [0.3333], verdict: "agrees" }]);
    // a rest within 2% of none is no distribution; restatements that disagree, or none, leave the distribution as it is
    expect(splitsInDistributions({ ...actions, distributions: [{ date: "2022-04-05", factor: 0.3355 }] }, lines).actions.distributions).toEqual([]);
    const twoRatios = [[...lines[0]], [count("2021-12-31", "2022-02-24", 160e6, { shares: 80e6, filed: "2022-05-10" })]];
    expect(splitsInDistributions(actions, twoRatios).actions).toBe(actions);
    expect(splitsInDistributions(actions, [[count("2021-12-31", "2022-02-24", 160e6), count("2022-04-01", "2022-05-10", 54e6)]]).actions).toBe(actions);
    expect([3, 0.3333, 0.335, 1.5, 1, 60, 1 / 2.05, 0.495].map(roundSplitRatio)).toEqual([3, 1 / 3, 1 / 3, null, null, null, null, 0.5]);
  });

  it("names moves that are neither, and leaves a split without bracketing counts unchecked", () => {
    const lines = [[count("2023-06-30", "2023-08-01", 100e6), count("2023-09-30", "2023-11-01", 13e6)]];
    expect(splitsAgainstShareCounts([{ date: "2023-08-24", ratio: 0.1 }], lines)[0].verdict).toBe("differs");
    expect(splitsAgainstShareCounts([{ date: "2015-08-24", ratio: 0.1 }], lines)[0].verdict).toBe("unchecked");
  });
});
