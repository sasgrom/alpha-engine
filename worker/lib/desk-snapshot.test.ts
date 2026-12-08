import { describe, expect, it } from "vitest";
import {
  withLiveClose, withOwnRealized, sessionsBehind,
  addDays,
  addMonths,
  buildDeskSnapshot,
  closeOnOrBefore,
  computeSectors,
  deskIndexViews,
  indexTags,
  dividendYield,
  earningsDrift,
  earningsReaction,
  insiderSummary,
  momentum12m1,
  normalizeTicker,
  projectNextEarnings,
  reportSession,
  resolveSession,
  schwabFundamentals,
  seriesMetrics,
  shortInterestSummary,
  meanDollarVolume,
  spliceCloses,
  type Close,
} from "./desk-snapshot";
import { yangZhangVolatility } from "./volatility";
import type { DeskCompany } from "../../contracts/desk-snapshot";

/** Weekday closes from `start` to `end` inclusive, priced by a function of the running index. */
function weekdays(start: string, end: string, price: (index: number) => number): Close[] {
  const out: Close[] = [];
  for (let date = start, index = 0; date <= end; date = addDays(date, 1)) {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    if (day === 0 || day === 6) continue;
    out.push({ date, close: price(index) });
    index++;
  }
  return out;
}

describe("desk snapshot dates", () => {
  it("shifts months with the day clamped to the month end", () => {
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonths("2024-03-31", -1)).toBe("2024-02-29");
    expect(addMonths("2026-01-15", -1)).toBe("2025-12-15");
    expect(addMonths("2026-11-10", -12)).toBe("2025-11-10");
    expect(addMonths("2026-11-10", 2)).toBe("2027-01-10");
  });
});

describe("meanDollarVolume", () => {
  it("averages close times volume over the last 63 spliced sessions, and needs 21", () => {
    const day = (index: number) => new Date(Date.UTC(2026, 7, 1) + index * 86_400_000).toISOString().slice(0, 10);
    // 70 Stooq sessions at $10 and 1,000 shares, then Schwab bars after the last Stooq date at $20 and 2,000 shares
    const rows = [
      ...Array.from({ length: 70 }, (_, index) => ({ date: day(index), close: 10, source: "stooq", volume: 1000 })),
      // a Schwab bar on a Stooq day is not used, nor a session without volume
      { date: day(69), close: 99, source: "schwab", volume: 99_999 },
      ...Array.from({ length: 3 }, (_, index) => ({ date: day(70 + index), close: 20, source: "schwab", volume: 2000 })),
      { date: day(73), close: 20, source: "schwab", volume: null },
    ];
    // the last 63: 60 Stooq sessions at $10,000 and 3 Schwab ones at $40,000
    expect(meanDollarVolume(rows)).toBe(Math.round((60 * 10_000 + 3 * 40_000) / 63));
    expect(meanDollarVolume(rows.slice(0, 20))).toBeNull();
    expect(meanDollarVolume(rows.slice(0, 21))).toBe(10_000);
  });
});

describe("spliceCloses", () => {
  it("keeps the Stooq history and adds Schwab bars only after the last Stooq date", () => {
    const series = spliceCloses([
      { date: "2026-11-05", close: 100, source: "stooq" },
      { date: "2026-11-06", close: 101, source: "stooq" },
      { date: "2026-11-06", close: 102.5, source: "schwab" },
      { date: "2026-11-09", close: 103, source: "schwab" },
      { date: "2026-11-04", close: 99, source: "stooq" },
      { date: "2026-11-10", close: null, source: "schwab" },
      { date: "2026-11-03", close: 0, source: "stooq" },
      { date: "2026-11-02", close: 98, source: "schwab-hist" },
    ]);
    expect(series).toEqual([
      { date: "2026-11-04", close: 99 },
      { date: "2026-11-05", close: 100 },
      { date: "2026-11-06", close: 101 },
      { date: "2026-11-09", close: 103 },
    ]);
    expect(closeOnOrBefore(series, "2026-11-08")).toEqual({ date: "2026-11-06", close: 101 });
    expect(closeOnOrBefore(series, "2026-11-01")).toBeNull();
  });

  it("carries each day's bar from the row whose close it keeps", () => {
    const series = spliceCloses([
      { date: "2026-11-05", open: 99, high: 101, low: 98, close: 100, source: "stooq" },
      { date: "2026-11-06", open: 100, high: 102, low: 99.5, close: 101, source: "stooq" },
      { date: "2026-11-06", open: 101, high: 103, low: 100, close: 102.5, source: "schwab" },
      { date: "2026-11-09", open: 102, high: 104, low: 101, close: 103, source: "schwab" },
    ]);
    expect(series).toEqual([
      { date: "2026-11-05", open: 99, high: 101, low: 98, close: 100 },
      { date: "2026-11-06", open: 100, high: 102, low: 99.5, close: 101 },
      { date: "2026-11-09", open: 102, high: 104, low: 101, close: 103 },
    ]);
  });
});

describe("seriesMetrics", () => {
  const steady = weekdays("2025-01-01", "2026-11-10", (index) => 100 * 1.001 ** index);

  it("measures returns to the session close with calendar look-backs", () => {
    const metrics = seriesMetrics(steady, "2026-11-10", "2026-11-09")!;
    const at = (date: string) => closeOnOrBefore(steady, date)!.close;
    const last = steady.at(-1)!.close;
    expect(metrics.lastDate).toBe("2026-11-10");
    expect(metrics.returns.d1).toBeCloseTo(0.001, 12);
    expect(metrics.returns.w1).toBeCloseTo(last / at("2026-11-03") - 1, 12);
    expect(metrics.returns.m1).toBeCloseTo(last / at("2026-10-10") - 1, 12);
    expect(metrics.returns.ytd).toBeCloseTo(last / at("2025-12-31") - 1, 12);
    expect(metrics.returns.y1).toBeCloseTo(last / at("2025-11-10") - 1, 12);
    // a steadily rising series: the session close is the 52-week high; closes without bars give no volatility
    expect(metrics.high52).toBe(last);
    expect(metrics.fullYear).toBe(true);
    expect(metrics.vol20).toBeNull();
    expect(metrics.ma50).toBeCloseTo(steady.slice(-50).reduce((sum, point) => sum + point.close, 0) / 50, 9);
    expect(metrics.spark).toHaveLength(63);
  });

  it("gives a series behind the session its close but no returns", () => {
    const behind = steady.filter((point) => point.date <= "2026-11-06");
    const metrics = seriesMetrics(behind, "2026-11-10", "2026-11-09")!;
    expect(metrics.lastDate).toBe("2026-11-06");
    expect(Object.values(metrics.returns).every((value) => value === null)).toBe(true);
  });

  it("drops a look-back whose base is far from its anchor and a one-session move across a missing session", () => {
    const young = weekdays("2026-10-20", "2026-11-10", (index) => 50 + index);
    const gap = young.filter((point) => point.date !== "2026-11-09");
    const metrics = seriesMetrics(gap, "2026-11-10", "2026-11-09")!;
    expect(metrics.returns.d1).toBeNull();
    expect(metrics.returns.w1).not.toBeNull();
    expect(metrics.returns.m3).toBeNull();
    expect(metrics.fullYear).toBe(false);
    expect(metrics.ma200).toBeNull();
  });

  it("reads the volatility of the last 20 sessions' bars (Yang-Zhang, worker/lib/volatility.ts)", () => {
    const bars = weekdays("2026-09-01", "2026-11-10", (index) => (index % 2 ? 101 : 100)).map((point) => ({ ...point, open: point.close, high: point.close * 1.01, low: point.close * 0.99 }));
    const metrics = seriesMetrics(bars, "2026-11-10", "2026-11-09")!;
    expect(metrics.vol20).toBe(yangZhangVolatility(bars));
    expect(metrics.vol20).toBeGreaterThan(0);
    // the session's live close has no bar yet: the figure stands on the 20 sessions to the previous bar
    const live = seriesMetrics([...bars, { date: "2026-11-11", close: 120 }], "2026-11-11", "2026-11-10")!;
    expect(live.vol20).toBe(metrics.vol20);
  });
});

describe("resolveSession", () => {
  it("takes the latest date at least half of the series reached and the calendar date before it", () => {
    const lastDates = ["2026-11-10", "2026-11-10", "2026-11-09", "2026-11-11", "2026-11-06"];
    expect(resolveSession(lastDates, ["2026-11-06", "2026-11-09", "2026-11-10"])).toEqual({ session: "2026-11-10", previousSession: "2026-11-09" });
    expect(resolveSession([], [])).toBeNull();
  });
});

describe("earnings", () => {
  const series = weekdays("2026-10-01", "2026-11-10", (index) => 100 + index);

  it("measures the reaction from the close before the report to the session after it", () => {
    const before = closeOnOrBefore(series, "2026-10-28")!.close;
    const after = closeOnOrBefore(series, "2026-10-30")!.close;
    expect(earningsReaction(series, "2026-10-29")).toEqual({ reaction: after / before - 1, sessions: 2, timed: false, start: closeOnOrBefore(series, "2026-10-28")!.date, end: "2026-10-30" });
    const onDay = closeOnOrBefore(series, "2026-11-10")!.close;
    expect(earningsReaction(series, "2026-11-10")).toEqual({ reaction: onDay / closeOnOrBefore(series, "2026-11-09")!.close - 1, sessions: 1, timed: false, start: closeOnOrBefore(series, "2026-11-09")!.date, end: "2026-11-10" });
    expect(earningsReaction(series, "2026-09-01")).toBeNull();
  });

  it("measures a timed reaction from the last close before the release to the first close after it", () => {
    const close = (date: string) => series.find((point) => point.date === date)!.close;
    // after the close on Thursday 10-29: Thursday's close to Friday's
    expect(earningsReaction(series, "2026-10-29", "after")).toEqual({ reaction: close("2026-10-30") / close("2026-10-29") - 1, sessions: 1, timed: true, start: "2026-10-29", end: "2026-10-30" });
    // before the open on Thursday 10-29: Wednesday's close to Thursday's
    expect(earningsReaction(series, "2026-10-29", "before")).toEqual({ reaction: close("2026-10-29") / close("2026-10-28") - 1, sessions: 1, timed: true, start: "2026-10-28", end: "2026-10-29" });
    // during the session, or after the close with no later close yet: the untimed window
    expect(earningsReaction(series, "2026-10-29", "during")).toMatchObject({ sessions: 2, timed: false });
    expect(earningsReaction(series, "2026-11-10", "after")).toMatchObject({ sessions: 1, timed: false, end: "2026-11-10" });
  });

  it("times a report by the SEC's acceptance and Yahoo's time, the earlier one deciding", () => {
    // the filing alone: before the open, after the close; during the session is not a timed release
    expect(reportSession("2026-10-29T07:02:11", null)).toBe("before");
    expect(reportSession("2026-10-29T16:05:00", null)).toBe("after");
    expect(reportSession("2026-10-29T11:30:00", null)).toBeNull();
    // Yahoo's time counts when it is not later than the filing's (the release went out before the 8-K)
    expect(reportSession("2026-10-29T16:05:00", "before")).toBe("before");
    expect(reportSession("2026-10-29T11:30:00", "before")).toBe("before");
    expect(reportSession("2026-10-29T16:20:00", "after")).toBe("after");
    // a Yahoo time later than the filing is wrong: the filing decides
    expect(reportSession("2026-10-29T07:02:11", "after")).toBe("before");
    // no filing time: Yahoo's alone
    expect(reportSession(null, "after")).toBe("after");
    expect(reportSession(null, null)).toBeNull();
  });

  it("projects from the same quarter a year earlier, else 13 weeks on, and drops a projection already passed", () => {
    // reports on Thursdays: the Q4 report a year ago came 13 weeks + 1 day after Q3
    const history = ["2025-10-30", "2026-01-29", "2026-04-30", "2026-07-30", "2026-10-29"];
    expect(projectNextEarnings(history, "2026-10-29", "2026-11-10")).toEqual({ date: "2027-01-28", basis: "history" });
    expect(projectNextEarnings([], "2026-10-29", "2026-11-10")).toEqual({ date: "2027-01-28", basis: "cadence" });
    expect(projectNextEarnings([], "2026-08-05", "2026-11-10")).toBeNull();
    expect(projectNextEarnings([], null, "2026-11-10")).toBeNull();
  });
});

describe("after the report, momentum, short interest and insiders", () => {
  const series = weekdays("2025-06-02", "2026-11-10", (index) => 100 + index);

  it("measures the drift from the close that ends the reaction window", () => {
    const start = closeOnOrBefore(series, "2026-10-30")!.close;
    const last = series.at(-1)!.close;
    expect(earningsDrift(series, "2026-10-29")).toEqual({ drift: last / start - 1, sessions: 7 });
    // a timed window that ends on the report day itself (a release before the open) starts the drift there
    expect(earningsDrift(series, "2026-10-29", "2026-10-29")).toEqual({ drift: last / closeOnOrBefore(series, "2026-10-29")!.close - 1, sessions: 8 });
    // the report day is the last or the second-to-last stored session: no drift yet
    expect(earningsDrift(series, "2026-11-10")).toBeNull();
    expect(earningsDrift(series, "2026-11-09")).toBeNull();
  });

  it("reads momentum from a year ago to a month ago", () => {
    const value = momentum12m1(series, "2026-11-10")!;
    expect(value).toBeCloseTo(closeOnOrBefore(series, "2026-10-10")!.close / closeOnOrBefore(series, "2025-11-10")!.close - 1, 12);
    expect(momentum12m1(series.filter((point) => point.date >= "2026-01-01"), "2026-11-10")).toBeNull();
  });

  it("summarises short interest with the change from the reading before", () => {
    expect(
      shortInterestSummary([
        { date: "2026-10-15", shares: 110, pctFloat: 0.011, daysToCover: 2.2 },
        { date: "2026-09-30", shares: 100, pctFloat: 0.01, daysToCover: 2 },
        { date: "2026-10-15", shares: 110, pctFloat: 0.011, daysToCover: 2.2 },
      ]),
    ).toEqual({ date: "2026-10-15", shares: 110, pctFloat: 0.011, daysToCover: 2.2, changePct: 110 / 100 - 1 });
    expect(shortInterestSummary([])).toBeNull();
  });

  it("counts open-market purchases outside trading plans and all open-market sales", () => {
    const rows = [
      { date: "2026-11-02", code: "P", insider: "Tan Lip Bu", shares: 100, price: 60, plan: false },
      { date: "2026-10-20", code: "P", insider: "TAN LIP BU", shares: 50, price: 62, plan: false },
      { date: "2026-10-21", code: "P", insider: "Other Person", shares: 10, price: 61, plan: true },
      { date: "2026-10-22", code: "S", insider: "Seller", shares: 5, price: 61, plan: true },
      { date: "2026-10-23", code: "A", insider: "Grant", shares: 500, price: 0, plan: false },
      { date: "2026-07-01", code: "P", insider: "Too Old", shares: 900, price: 60, plan: false },
    ];
    expect(insiderSummary(rows, "2026-08-12")).toEqual({ buys: 2, buyers: 1, buyUsd: 100 * 60 + 50 * 62, lastBuy: "2026-11-02", sells: 1, sellUsd: 305 });
    expect(insiderSummary(rows, "2027-01-01")).toBeNull();
  });
});

describe("Schwab inputs", () => {
  it("reads market cap, P/E, earnings per share and the last earnings date; not Schwab's beta or yield", () => {
    const instrument = { instruments: [{ fundamental: { marketCap: 5.2e11, peRatio: 50.6, beta: 0.19, dividendYield: 2.4821, epsTTM: 5.81 } }] };
    const quote = { "BRK/B": { fundamental: { lastEarningsDate: "2026-11-02T00:00:00Z", divYield: 0 } } };
    expect(schwabFundamentals(instrument, quote)).toEqual({ marketCap: 5.2e11, pe: 50.6, epsTtm: 5.81, lastEarnings: "2026-11-02" });
    expect(schwabFundamentals({ instruments: [{ fundamental: { marketCap: 0, peRatio: -3 } }] }, null)).toMatchObject({ marketCap: null, pe: null, lastEarnings: null });
    expect(normalizeTicker("BRK/B")).toBe(normalizeTicker("BRK-B"));
  });
});

describe("option features and the company's own realized volatility", () => {
  // 30 sessions from 2026-10-26; the close alternates +2% and -1%
  const days: string[] = [];
  for (let day = new Date("2026-10-26T00:00:00Z"); days.length < 30; day.setUTCDate(day.getUTCDate() + 1)) if (day.getUTCDay() % 6) days.push(day.toISOString().slice(0, 10));
  const closes = days.map((date, index) => {
    const close = 100 * 1.02 ** Math.ceil(index / 2) * 0.99 ** Math.floor(index / 2);
    return { date, open: close / 1.004, high: close * 1.01, low: close / 1.015, close };
  });
  const options = { capturedAt: "2026-12-05T01:21:37.831Z", rv20: null, ivRvSpread: null, buckets: [{ bucket: "1-7D", days: 4, atmIv: 0.5, expectedMovePct: 0.05, skew25: null, putCallOiRatio: null }] };

  it("takes the desk's volatility of the 20 sessions that end on the evening capture's session", () => {
    expect(days.at(-1)).toBe("2026-12-04");
    const expected = yangZhangVolatility(closes)!;
    expect(expected).toBeGreaterThan(0);
    const read = withOwnRealized(options, closes)!;
    expect(read.rv20).toBeCloseTo(expected, 5);
    expect(read.ivRvSpread).toBeCloseTo(0.5 - expected, 5);
    // a provisional close of a later session is not part of it
    expect(withOwnRealized(options, [...closes, { date: "2026-12-07", close: 50 }])!.rv20).toBe(read.rv20);
  });

  it("keeps the features' own figure where the closes do not reach the session, or are too few", () => {
    const held = { ...options, rv20: 0.31, ivRvSpread: 0.19 };
    expect(withOwnRealized(held, closes.slice(0, -1))).toBe(held);
    expect(withOwnRealized(held, closes.slice(-20))).toBe(held);
    // the session's close without its bar
    expect(withOwnRealized(held, [...closes.slice(0, -1), { date: "2026-12-04", close: 120 }])).toBe(held);
    expect(withOwnRealized({ ...held, capturedAt: "2026-12-07T12:55:28.360Z" }, closes)!.rv20).toBe(0.31);
    expect(withOwnRealized(null, closes)).toBeNull();
  });
});

describe("aggregates and assembly", () => {
  const company = (ticker: string, sector: string, marketCap: number | null, d1: number | null): DeskCompany =>
    ({ ticker, sector, marketCap, returns: { d1, w1: null, m1: null, m3: null, ytd: null, y1: null } }) as DeskCompany;

  it("weights sector returns by market cap and leaves out members without one", () => {
    const sectors = computeSectors([company("A", "Tech", 300, 0.02), company("B", "Tech", 100, -0.02), company("C", "Tech", null, 0.5), company("D", "Energy", 50, 0.01)]);
    expect(sectors.map((sector) => sector.name)).toEqual(["Tech", "Energy"]);
    expect(sectors[0].returns.d1).toBeCloseTo(0.01, 12);
    expect(sectors[0]).toMatchObject({ companies: 3, marketCap: 400, advancers: 2, decliners: 1 });
  });

  it("tags each company with the index lists it is a member of, and reads breadth and sectors per list over every company", () => {
    const members = { sp500: new Set([1, 2]), r1000: new Set([2, 3]) };
    expect(indexTags(1, members)).toEqual(["sp500"]);
    expect(indexTags(2, members)).toEqual(["sp500", "r1000"]);
    expect(indexTags(4, members)).toEqual([]);
    const tagged = (ticker: string, sector: string, marketCap: number, d1: number, cik: number) =>
      ({ ...company(ticker, sector, marketCap, d1), cik, close: 10, high52: 10, low52: 5, ma50: null, ma200: 9, indexes: indexTags(cik, members) }) as DeskCompany;
    const views = deskIndexViews([tagged("A", "Tech", 300, 0.02, 1), tagged("B", "Tech", 100, -0.01, 2), tagged("C", "Energy", 50, 0.03, 3), tagged("D", "Energy", 20, 0.01, 4)], new Set(["A", "C"]));
    expect([views.all.companies, views.sp500.companies, views.r1000.companies]).toEqual([4, 2, 2]);
    expect(views.all.breadth).toMatchObject({ measured: 4, advancers: 3, decliners: 1, newHighs: 2, aboveMa200: 4 });
    expect(views.sp500.sectors.map((sector) => sector.name)).toEqual(["Tech"]);
    expect(views.r1000.sectors.map((sector) => [sector.name, sector.companies])).toEqual([["Tech", 1], ["Energy", 1]]);
    // a company in neither list (a former member still listed) counts only among every company
    expect(views.r1000.breadth).toMatchObject({ measured: 2, advancers: 1, decliners: 1, newHighs: 1 });
  });

  it("builds a snapshot at the session most series reached", () => {
    const up = weekdays("2025-06-02", "2026-11-10", (index) => 10 + index * 0.01);
    const down = weekdays("2025-06-02", "2026-11-10", (index) => 500 - index * 0.1);
    const behind = up.filter((point) => point.date <= "2026-11-06");
    const snapshot = buildDeskSnapshot({
      generatedAt: "2026-11-11T00:00:00.000Z",
      codeVersion: "test",
      companies: [
        { cik: 1, ticker: "UP", registryTicker: "UP-PA", name: "Up Inc", sector: "Tech", industry: null, research: true },
        { cik: 2, ticker: "DN", registryTicker: "DN", name: "Down Co", sector: "Energy", industry: "Oil & Gas Midstream", sectorSource: "yahoo", research: false },
        { cik: 3, ticker: "OLD", registryTicker: "OLD", name: "Behind Corp", sector: null, industry: null, research: true },
        { cik: 4, ticker: "NONE", registryTicker: "NONE", name: "No Prices", sector: "Tech", industry: null, research: false },
      ],
      closes: new Map([[1, up], [2, down], [3, behind]]),
      benchmark: { ticker: "SPY", closes: up },
      fundamentals: new Map([["UP", { marketCap: 2e9, pe: 20, epsTtm: 1, lastEarnings: "2026-10-29" }], ["DN", { marketCap: 1e9, pe: null, epsTtm: null, lastEarnings: null }]]),
      dividends: new Map([[1, 0.5], [2, 0]]),
      betas: new Map([[1, 1.234], [4, 0.9]]),
      options: new Map(),
      events: new Map([[1, ["2025-10-30", "2026-01-29", "2026-04-30", "2026-07-30"]]]),
      inputs: { priceRows: 0, schwabQuoteDates: [], fundamentals: 2, quotes: 2, optionTickers: 0, optionsGeneratedAt: null, earningsEvents: 4 },
    });
    expect(snapshot.session).toBe("2026-11-10");
    expect(snapshot.previousSession).toBe("2026-11-09");
    expect(snapshot.companies.map((row) => row.ticker)).toEqual(["UP", "DN", "OLD"]);
    expect(snapshot.inputs.companiesWithoutPrices).toEqual(["NONE"]);
    const up1 = snapshot.companies[0];
    expect(up1.registryTicker).toBe("UP-PA");
    expect(up1.lastEarnings).toBe("2026-10-29");
    expect(up1.nextEarnings).toBe("2027-01-28");
    expect(up1.nextEarningsBasis).toBe("history");
    expect(snapshot.companies[2]).toMatchObject({ sector: "Other", lastDate: "2026-11-06" });
    expect(snapshot.companies[2].returns.d1).toBeNull();
    // a Russell company's sector source travels with it; registry companies carry none
    expect(snapshot.companies[1]).toMatchObject({ sector: "Energy", industry: "Oil & Gas Midstream", sectorSource: "yahoo" });
    expect("sectorSource" in up1).toBe(false);
    expect(snapshot.breadth).toMatchObject({ measured: 2, advancers: 1, decliners: 1, newHighs: 1, newLows: 1 });
    expect(snapshot.benchmark?.returns.d1).toBeGreaterThan(0);
    expect(snapshot.live).toBeNull();
    // the desk's own beta and yield: the beta is the one measured for the company (worker/lib/market-beta.ts), and a
    // company without one has none; a company without dividends figures has no yield
    expect(up1.beta).toBe(1.234);
    expect(snapshot.companies[1].beta).toBeNull();
    expect(up1.dividendYield).toBeCloseTo(0.5 / up1.close, 6);
    expect(snapshot.companies[1].dividendYield).toBe(0);
    expect(snapshot.companies[2].dividendYield).toBeNull();
  });

  it("reads the dividend yield from the year's dividends a share and the close", () => {
    expect(dividendYield(2, 100)).toBe(0.02);
    expect(dividendYield(undefined, 100)).toBeNull();
    expect(dividendYield(1, 0)).toBeNull();
  });

  it("adds the session's live price after the last stored close, never over a stored close", () => {
    const series = [{ date: "2026-11-11", close: 100 }, { date: "2026-11-12", close: 101 }];
    expect(withLiveClose(series, "2026-11-13", 103)).toEqual([...series, { date: "2026-11-13", close: 103 }]);
    expect(withLiveClose(series, "2026-11-12", 103)).toBe(series); // the official close of the session wins
    expect(withLiveClose(series, "2026-11-13", null)).toBe(series);
    expect(withLiveClose(series, "2026-11-13", 0)).toBe(series);
    expect(withLiveClose([], "2026-11-13", 103)).toEqual([]);
  });

  it("takes a live price only when its last trade is of the session", () => {
    const series = [{ date: "2026-11-11", close: 100 }, { date: "2026-11-12", close: 101 }];
    // a share that left the market answers with its last price, traded days ago
    expect(withLiveClose(series, "2026-11-13", 101, "2026-11-12")).toBe(series);
    expect(withLiveClose(series, "2026-11-13", 103, "2026-11-13")).toEqual([...series, { date: "2026-11-13", close: 103 }]);
    // a quote that does not tell its trade's day is taken as before
    expect(withLiveClose(series, "2026-11-13", 103, null)).toEqual([...series, { date: "2026-11-13", close: 103 }]);
  });

  it("measures the live session against the previous close and says it is live", () => {
    const up = weekdays("2025-06-02", "2026-11-12", (index) => 10 + index * 0.01);
    const down = weekdays("2025-06-02", "2026-11-12", (index) => 500 - index * 0.1);
    const live = { session: "2026-11-13", asOf: "2026-11-13T18:39:58.000Z", capturedAt: "2026-11-13T18:40:05.000Z", quotes: 2 };
    const lastUp = up.at(-1)!.close, lastDown = down.at(-1)!.close;
    const snapshot = buildDeskSnapshot({
      generatedAt: "2026-11-13T18:40:20.000Z",
      codeVersion: "test",
      companies: [
        { cik: 1, ticker: "UP", registryTicker: "UP", name: "Up Inc", sector: "Tech", industry: null, research: false },
        { cik: 2, ticker: "DN", registryTicker: "DN", name: "Down Co", sector: "Energy", industry: null, research: false },
      ],
      closes: new Map([[1, withLiveClose(up, live.session, lastUp * 1.02)], [2, withLiveClose(down, live.session, lastDown * 0.99)]]),
      benchmark: { ticker: "SPY", closes: withLiveClose(up, live.session, lastUp * 1.01) },
      fundamentals: new Map(),
      options: new Map(),
      events: new Map(),
      inputs: { priceRows: 0, schwabQuoteDates: [], fundamentals: 0, quotes: 0, optionTickers: 0, optionsGeneratedAt: null, earningsEvents: 0 },
      live,
    });
    expect(snapshot).toMatchObject({ session: "2026-11-13", previousSession: "2026-11-12", live });
    expect(snapshot.companies.find((row) => row.ticker === "UP")!.returns.d1).toBeCloseTo(0.02, 10);
    expect(snapshot.companies.find((row) => row.ticker === "DN")!.returns.d1).toBeCloseTo(-0.01, 10);
    expect(snapshot.benchmark?.returns.d1).toBeCloseTo(0.01, 10);
    expect(snapshot.breadth).toMatchObject({ advancers: 1, decliners: 1 });
  });

  it("marks a company that has not traded for seven sessions as having left trading and projects no report for it", () => {
    const market = weekdays("2025-06-02", "2026-11-13", (index) => 10 + index * 0.01);
    const sessions = market.map((point) => point.date);
    const company = (cik: number, ticker: string) => ({ cik, ticker, registryTicker: ticker, name: ticker, sector: "Tech", industry: null, research: false });
    const reports = ["2025-08-05", "2025-11-04", "2026-02-03", "2026-05-05", "2026-08-04", "2026-11-03"];
    const snapshot = buildDeskSnapshot({
      generatedAt: "2026-11-13T22:00:00.000Z",
      codeVersion: "test",
      companies: [company(1, "LIVE"), company(2, "LIVE2"), company(3, "GONE"), company(4, "HALT")],
      // GONE's last close is seven sessions before the market's last, HALT's six
      closes: new Map([[1, market], [2, market], [3, market.slice(0, -7)], [4, market.slice(0, -6)]]),
      benchmark: { ticker: "SPY", closes: market },
      fundamentals: new Map(),
      options: new Map(),
      // each reported on 2026-11-03, while all three still traded
      events: new Map([[1, reports], [3, reports], [4, reports]]),
      inputs: { priceRows: 0, schwabQuoteDates: [], fundamentals: 0, quotes: 0, optionTickers: 0, optionsGeneratedAt: null, earningsEvents: 0 },
    });
    const row = (ticker: string) => snapshot.companies.find((item) => item.ticker === ticker)!;
    expect(sessionsBehind(sessions, sessions.at(-8)!, sessions.at(-1)!)).toBe(7);
    expect(row("GONE")).toMatchObject({ leftTrading: true, lastDate: sessions.at(-8), nextEarnings: null, nextEarningsBasis: null });
    expect(row("GONE").returns.d1).toBeNull();
    expect(row("HALT").leftTrading).toBeUndefined();
    expect(row("HALT").nextEarnings).not.toBeNull();
    expect(row("LIVE").leftTrading).toBeUndefined();
    expect(row("LIVE").nextEarnings).not.toBeNull();
  });
});
