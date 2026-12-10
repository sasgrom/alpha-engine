import type { DeskForecastScript, ForecastCall, ForecastCallKey, ForecastCallRecord, ForecastLive } from "@contracts/desk-forecast-script";

/** A made-up forecast script for the tests: none of these figures comes from a company or a real series. */
const call = (key: ForecastCallKey, over: Partial<ForecastCall> = {}): ForecastCall => ({
  key, reading: null, companies: null, value: null, weight: 0, weightQuarters: 0, evidence: null, fitQuarters: 0, basis: "on trial", moves: null, waiting: [], ...over,
});
const NO_CALLS: Record<ForecastCallKey, ForecastCallRecord | null> = { measures: null, peers: null, sector: null, insiders: null, short: null, funds: null, share: null };

export const FORECAST_SCRIPT: DeskForecastScript = {
  schemaVersion: 2, setup: "ib2", asOf: "2026-12-10", builtAt: "2026-12-10T10:30:00+00:00", cik: 320193, ticker: "AAPL", book: "PC makers",
  sector: "Information Technology", industry: "Technology Hardware", quarters: 64, firstQuarter: "2010-12-25", lastQuarter: "2026-09-26",
  measures: [
    { key: "pc", label: "Personal computers shipped worldwide, the quarter's first count", source: "IDC and Gartner press releases", acts: "revenue", why: "The units its customers buy.", form: "log", lagDays: 11, alone: { quarters: 30, skill: 0.12, closer: 0.6 }, effect: 0.41, usual: 0.01, reading: null, known: { have: 0, of: 1, unit: "count" } },
    { key: "y10", label: "Ten-year Treasury yield, the quarter's average", source: "FRED DGS10", acts: "earnings", why: "What its cash earns.", form: "diff", lagDays: 1, alone: null, effect: 0.02, usual: 0.1, reading: -0.25, known: { have: 43, of: 62, unit: "days" } },
  ],
  leftOut: [{ label: "Phones activated by carriers", why: "It is published after the company has reported." }],
  money: [
    { key: "insiders", reading: -2, detail: { buyers: 0, sellers: 2, since: "2026-10-30" }, history: 60 },
    { key: "short", reading: 0.42, detail: { sessions: 60, through: "2026-12-04" }, history: 33 },
    { key: "funds", reading: null, detail: null, history: 50 },
    { key: "share", reading: -0.031, detail: { since: "2026-10-30", through: "2026-12-04" }, history: 62 },
  ],
  live: {
    target: { start: "2026-09-27", end: "2026-12-26", report: "2027-01-29", reportBasis: "history", asOf: "2026-12-10", released: null, stage: "in the quarter" },
    guidance: { mid: 120e9, low: 118e9, high: 122e9, givenOn: "2026-10-30", yearAgo: 100e9, growth: 0.1823, landing: 0.02, landings: 30, value: 122.42e9 },
    previous: { end: "2026-09-26", growth: 0.08, margin: 0.25, revenue: 114.5e9 },
    revenue: {
      record: 0.09, start: 0.2023, startKind: "guidance", estimate: 0.2223, yearAgo: 100e9, value: 124.9e9, apart: 0.0317, farFromAnalysts: false,
      calls: [
        call("measures", { fitQuarters: 40, weightQuarters: 20, evidence: 1.1, waiting: ["pc"] }),
        call("peers", { reading: 0.03, companies: 4, value: 0.025, weight: 0.8, weightQuarters: 24, evidence: 3.1, fitQuarters: 44, basis: "trained", moves: 0.02 }),
        call("sector", { fitQuarters: 44, weightQuarters: 24, evidence: 0.6 }),
        call("insiders", { reading: -2, value: -0.004, weightQuarters: 5, fitQuarters: 25 }),
        call("short", { reading: 0.42, value: 0.006, weightQuarters: 13, evidence: 0.4, fitQuarters: 33 }),
        call("funds", { weightQuarters: 30, evidence: -0.2, fitQuarters: 50 }),
        call("share", { reading: -0.031, value: -0.002, weight: 0, weightQuarters: 42, evidence: 2.2, fitQuarters: 62, basis: "trained", moves: 0 }),
      ],
    },
    margin: {
      record: 0.26, start: 0.26, startKind: "record", estimate: 0.255, yearAgo: 0.24, unstable: 0,
      calls: [call("measures", { value: -0.005, weight: 1, weightQuarters: 30, evidence: 2.6, fitQuarters: 50, basis: "trained", moves: -0.005 }), call("peers"), call("sector"), call("insiders"), call("short"), call("funds"), call("share")],
    },
    surprise: {
      record: 0.0004, start: 0.0004, startKind: "record", estimate: 0.0005, eps: 2.6, proven: true, close: 200,
      calls: [call("measures"), call("peers", { reading: 0.0002, companies: 4, value: 0.0001, weight: 1, weightQuarters: 20, evidence: 2.4, fitQuarters: 40, basis: "trained", moves: 0.0001 }), call("sector"), call("insiders"), call("short"), call("funds"), call("share")],
    },
    netIncome: 31.85e9, eps: 2.07, shares: 15.4e9,
    analysts: { quarterEnd: "2026-12-31", eps: 2.5, analysts: 30, revenue: 121e9, revenueAnalysts: 28 },
  },
  history: {
    rev: {
      record: { quarters: 44, from: "2015-12-26", guided: 30, missRecord: 0.06, missStart: 0.03, missScript: 0.025, medianRecord: 0.045, medianScript: 0.018, capped: 1, skill: 0.5833, differing: 40, closer: 0.75, called: 22, callCloser: 0.64, callSkill: 0.12, verdict: "closer than the record" },
      atStart: null, atQuarterEnd: null, calls: { ...NO_CALLS, peers: { quarters: 20, weight: 0.7, closer: 0.65, skill: 0.1 } },
      past: [
        { end: "2026-06-27", reported: "2026-07-31", actual: 0.1, record: 0.05, start: 0.09, startKind: "guidance alone", estimate: 0.095, revenue: 95.04e9, revenueEstimate: 94.57e9, revenueStart: 94.1e9, revenueRecord: 90.41e9 },
        { end: "2026-09-26", reported: "2026-10-30", actual: 0.08, record: 0.09, start: 0.07, startKind: "guidance", estimate: 0.085, revenue: 114.5e9, revenueEstimate: 115.08e9, revenueStart: 113.36e9, revenueRecord: 115.65e9 },
      ],
    },
    mar: {
      record: { quarters: 44, from: "2015-12-26", guided: 0, missRecord: 0.012, missStart: 0.012, missScript: 0.011, medianRecord: 0.009, medianScript: 0.008, capped: 0, skill: 0.0833, differing: 20, closer: 0.55, called: 20, callCloser: 0.55, callSkill: 0.09, verdict: "closer than the record" },
      atStart: null, atQuarterEnd: null, calls: NO_CALLS,
      past: [{ end: "2026-09-26", reported: "2026-10-30", actual: 0.25, record: 0.24, start: 0.24, startKind: "record", estimate: 0.245 }],
    },
  },
  net: { quarters: 44, missRecord: 0.013, missScript: 0.012, skill: 0.0769, differing: 30, closer: 0.52 },
  consensus: {
    record: { releases: 50, from: "2014-06-28", above: 0.8, missConsensus: 0.0006, missRecord: 0.0005, missScript: 0.0005, closerThanConsensus: 0.6, recordCloserThanConsensus: 0.58 },
    calls: NO_CALLS,
    past: [
      { end: "2026-06-27", reported: "2026-07-31", analysts: 1.4, actual: 1.5, script: 1.46 },
      { end: "2026-09-26", reported: "2026-10-30", analysts: 1.6, actual: 1.64, script: 1.7 },
    ],
  },
};

const LIVE = FORECAST_SCRIPT.live as ForecastLive;

/** The same company in its first guided quarters: the stated midpoint is the start, no usual landing yet. */
export const FORECAST_SCRIPT_ALONE: DeskForecastScript = {
  ...FORECAST_SCRIPT,
  live: {
    ...LIVE,
    guidance: { ...(LIVE.guidance as NonNullable<ForecastLive["guidance"]>), landing: null, landings: 2, value: 120e9 },
    revenue: { ...LIVE.revenue, start: 0.1823, startKind: "guidance alone", estimate: 0.2023, value: 122.42e9, apart: 0.0117 },
  },
};

/** The same company without guidance after half of it left: the last report restated its own year-ago quarter by a
 * half, and the record's growth is taken on this quarter's year-ago revenue restated the same way. The count of
 * computers shipped is out by now, so the measures' call has its reading (still on trial). */
export const FORECAST_SCRIPT_RESTATED: DeskForecastScript = {
  ...FORECAST_SCRIPT,
  measures: FORECAST_SCRIPT.measures.map((measure) => (measure.key === "pc" ? { ...measure, reading: 0.0488, known: { have: 1, of: 1, unit: "count" as const } } : measure)),
  live: {
    ...LIVE,
    guidance: null,
    revenue: {
      ...LIVE.revenue, record: -0.6431, start: -0.6431, startKind: "record", estimate: -0.6231, carry: -0.6931, yearAgoRestated: 50e9, value: 53.63e9, apart: -0.0069,
      calls: LIVE.revenue.calls.map((item) => (item.key === "measures" ? call("measures", { value: 0.012, fitQuarters: 40, weightQuarters: 20, evidence: 1.1 }) : item)),
    },
    analysts: { quarterEnd: "2026-12-31", eps: 2.5, analysts: 30, revenue: 54e9, revenueAnalysts: 28 },
  },
};

/** The same company without guidance, far from the analysts' figure, and with net income above its revenue in 3 quarters. */
export const FORECAST_SCRIPT_APART: DeskForecastScript = {
  ...FORECAST_SCRIPT,
  live: {
    ...LIVE,
    guidance: null,
    revenue: { ...LIVE.revenue, start: 0.09, startKind: "record", estimate: 0.11, value: 111.63e9, calls: LIVE.revenue.calls, apart: -0.4447, farFromAnalysts: true },
    margin: { record: null, start: null, startKind: null, estimate: null, calls: [], yearAgo: 0.24, unstable: 3 },
    netIncome: null, eps: null,
    analysts: { quarterEnd: "2026-12-31", eps: 2.5, analysts: 30, revenue: 174.15e9, revenueAnalysts: 28 },
  },
};
