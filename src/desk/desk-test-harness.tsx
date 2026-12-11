/**
 * Test harness of the desk view (imported only by the desk's *.test.tsx files): a fixture snapshot, a tRPC fetch
 * mock that answers batched requests procedure by procedure, and a mount helper. Each test file gets its own query
 * cache because vitest isolates modules per file — keep one role per file.
 */
import { auctionsFixture } from "./auctions-fixture";
import { bondsFixture } from "./bonds-fixture";
import { debtFixture, type DebtAlternate } from "./debt-fixture";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { TRPCProvider } from "@/providers/trpc";
import type { DeskAnalysis, DeskListReturns, DeskMacroReactions, DeskScreenCompany } from "@contracts/desk-company";
import type { DeskCompany, DeskSnapshot } from "@contracts/desk-snapshot";
import type { DeskIntradayMarket, DeskIntradayResponse, DeskIntradaySeries } from "@contracts/intraday";
import type { PortfolioHoldings } from "@contracts/portfolio-holdings";
import { SECTOR_NAME_BY_FUND } from "@contracts/intraday";
import { companyProfile, profileFileTests } from "../../worker/lib/company-profile";
import { packListReturns } from "../../worker/lib/list-returns";
import { companyMacroReaction } from "../../worker/lib/macro-reactions";
import { companyDebt, debtSummary } from "../../worker/lib/debt-refinancing";
import { COMPANY_PROFILES } from "./company-profile-fixture";
import DeskApp from "./DeskApp";
import { ENGINE_COMPANY, ENGINE_INDEX } from "./engine/engine-fixtures";
import { COMPANY_OUTLOOK } from "./outlook-fixture";
import { OUTLOOK_FORWARD } from "./outlook-forward-fixture";
import { CANDIDATES_COMPANY, CANDIDATES_SUMMARY } from "./candidates-fixture";
import { FORECAST_SCRIPT, FORECAST_SCRIPT_ALONE, FORECAST_SCRIPT_APART, FORECAST_SCRIPT_BEYOND, FORECAST_SCRIPT_CARRIED, FORECAST_SCRIPT_EARNED, FORECAST_SCRIPT_LINES, FORECAST_SCRIPT_RESTATED, FORECAST_SCRIPT_SAID, FORECAST_SCRIPT_YOUNG } from "./forecast-script-fixture";
import { FLOWS_ACCUMULATION, FLOWS_COMPANY, FLOWS_FUND, FLOWS_OVERVIEW, FLOWS_TRADING, FLOWS_TRADING_COMPANY } from "./flows/flows-fixtures";
import { SHORT_INTEREST_MARKET } from "./short-interest-fixture";

const returns = (d1: number) => ({ d1, w1: d1 * 2, m1: d1 * 3, m3: d1 * 4, ytd: d1 * 5, y1: d1 * 6 });

function row(ticker: string, name: string, cik: number, marketCap: number, d1: number): DeskCompany {
  return {
    ticker, registryTicker: ticker, cik, name, sector: "Information Technology", industry: null, indexes: ["sp500", "r1000"], research: true, close: 100, lastDate: "2026-11-10", returns: returns(d1),
    high52: 120, low52: 80, ma50: 99, ma200: 90, vol20: 0.3, marketCap, pe: 30, beta: 1.1, dividendYield: 0.004, epsTtm: 3, lastEarnings: "2026-11-05",
    lastEarningsReaction: 0.031, lastEarningsReactionSessions: 2, nextEarnings: "2026-11-18", nextEarningsBasis: "history", options: null, spark: [98, 99, 100],
    lastEarningsDrift: 0.012, lastEarningsDriftSessions: 3, momentum12m1: 0.4, shortInterest: null, insiders: null,
  };
}

export const SNAPSHOT: DeskSnapshot = {
  schemaVersion: 1,
  generatedAt: "2026-11-11T00:00:00.000Z",
  codeVersion: "test",
  session: "2026-11-10",
  previousSession: "2026-11-09",
  inputs: { priceRows: 0, priceSeries: 3, latestPriceDate: "2026-11-10", schwabQuoteDates: [], fundamentals: 3, quotes: 3, optionTickers: 0, optionsGeneratedAt: null, earningsEvents: 0, companiesWithoutPrices: [] },
  benchmark: { ticker: "SPY", close: 749.92, lastDate: "2026-11-10", returns: returns(-0.0037), spark: [740, 745, 749.92] },
  breadth: { measured: 3, advancers: 2, decliners: 1, unchanged: 0, medianChange: 0.01, newHighs: 1, newLows: 0, aboveMa50: 3, withMa50: 3, aboveMa200: 3, withMa200: 3 },
  sectors: [{ name: "Information Technology", companies: 3, marketCap: 1.3e13, returns: returns(0.004), advancers: 2, decliners: 1 }],
  companies: [
    {
      ...row("AAPL", "Apple Inc.", 320193, 5.1e12, 0.012),
      consensus: {
        asOf: "2026-11-10",
        last: { reported: "2026-11-05", quarterEnd: "2026-09-30", eps: 1.85, consensus: 1.71 },
        next: { quarterEnd: "2026-12-31", eps: 2.4, epsLow: 2.2, epsHigh: 2.6, analysts: 30, eps90dAgo: 2.3, revenue: 1.3e11, revenueAnalysts: 28 },
      },
      shortInterest: { date: "2026-10-15", shares: 131_600_000, pctFloat: null, daysToCover: 3.7, changePct: null },
      insiders: { buys: 2, buyers: 2, buyUsd: 469_274, lastBuy: "2026-11-02", sells: 1, sellUsd: 824_000 },
      options: {
        capturedAt: "2026-11-11T12:01:44.691Z",
        rv20: 0.267,
        ivRvSpread: 0.049,
        buckets: [
          { bucket: "1-7D", days: 5, atmIv: 0.282, expectedMovePct: 0.033, skew25: 0.02, putCallOiRatio: 0.6 },
          { bucket: "8-30D", days: 16, atmIv: 0.24, expectedMovePct: 0.05, skew25: 0.024, putCallOiRatio: 0.53 },
          { bucket: "31-90D", days: 43, atmIv: 0.225, expectedMovePct: 0.077, skew25: 0.03, putCallOiRatio: 0.7 },
        ],
      },
    },
    { ...row("NVDA", "Nvidia", 1045810, 4.3e12, -0.0547), nextEarnings: "2026-11-19", nextEarningsBasis: "announced", nextEarningsSession: { session: "after", basis: "announced" } },
    row("MSFT", "Microsoft", 789019, 3.9e12, 0.02),
  ],
};

const INTRADAY_TIMES = ["2026-11-13T14:40:00Z", "2026-11-13T14:45:00Z", "2026-11-13T14:50:00Z"];
const path = (values: number[]) => values.map((value, index) => ({ time: INTRADAY_TIMES[index], value }));
function series(previousClose: number, closes: number[], delayed: boolean | null): DeskIntradaySeries {
  let turnover = 0, volume = 0;
  const bars = closes.map((close, index) => {
    turnover += close * 1000;
    volume += 1000;
    return { end: INTRADAY_TIMES[index], o: close - 0.1, h: close + 0.5, l: close - 0.5, c: close, v: 1000, vwap: turnover / volume };
  });
  return { bars, previousClose, vwap: bars.at(-1)?.vwap ?? null, openGap: bars.length ? bars[0].o / previousClose - 1 : null, delayed, splitAdjusted: false };
}

export const INTRADAY_COMPANY: DeskIntradayResponse = {
  schemaVersion: 1, ticker: "AAPL", cik: 320193, name: "Apple Inc.", sector: "Information Technology", sectorFund: "XLK", requestedSessions: 1,
  status: "ok", session: "2026-11-13", asOf: "2026-11-13T14:50:00Z", marketOpen: false, delayed: true,
  sessions: [{
    date: "2026-11-13", company: series(354.88, [359.88, 360.25, 360.5], true), spy: series(757.12, [756.86, 757.1, 757.2], false), sector: series(173.77, [170.28, 170.5, 170.6], false),
    markers: [
      { time: "2026-11-13T15:05:00.000Z", date: "2026-11-13", kind: "release", label: "Earnings release", accessionNo: "0000320193-26-000100", sourceUrl: "https://www.sec.gov/Archives/edgar/data/320193/000032019326000100", precision: "second" },
      { time: null, date: "2026-11-13", kind: "8-K", label: "8-K · filing date only", accessionNo: "0000320193-26-000101", sourceUrl: "https://www.sec.gov/Archives/edgar/data/320193/000032019326000101", precision: "day" },
    ],
  }],
};

const MARKET_SECTORS = Object.entries(SECTOR_NAME_BY_FUND).map(([ticker, name]) => ({ ticker, name, points: path([0, ticker === "XLK" ? 0.01 : 0.001, ticker === "XLK" ? 0.02 : 0.002]), change: ticker === "XLK" ? 0.02 : 0.002 }));
export const INTRADAY_MARKET: DeskIntradayMarket = {
  schemaVersion: 1, generatedAt: "2026-11-13T14:50:01Z", session: "2026-11-13", asOf: "2026-11-13T14:50:00Z", marketOpen: false, delayed: true, status: "ok",
  coverage: { expected: 3, measured: 3 },
  breadth: [{ time: INTRADAY_TIMES[0], above: 2, measured: 3, share: 2 / 3 }, { time: INTRADAY_TIMES[1], above: 2, measured: 3, share: 2 / 3 }, { time: INTRADAY_TIMES[2], above: 2, measured: 3, share: 2 / 3 }],
  spy: { points: path([0, 0.001, 0.002]), change: 0.002 },
  equalWeight: { points: path([0, 0.002, 0.003]), change: 0.003 },
  sectors: MARKET_SECTORS,
  movers: [{ ticker: "AAPL", name: "Apple Inc.", points: path([0, 0.01, 0.02]), change: 0.02 }, { ticker: "NVDA", name: "Nvidia", points: path([0, -0.01, -0.02]), change: -0.02 }],
  paths: {
    AAPL: path([0, 0.01, 0.02]), NVDA: path([0, -0.01, -0.02]), MSFT: path([0, 0.005, 0.015]), SPY: path([0, 0.001, 0.002]),
    ...Object.fromEntries(MARKET_SECTORS.map(row => [row.ticker, row.points])),
  },
};

const evidence = (value: number | null) => ({ value, periodEnd: "2026-09-26", quality: value === null ? "missing" : "available", stale: false });

/** Minimal copies of the classic report files the research tools read. */
/** Report files the harness serves; a test may put its own file under a name before mounting. */
export const REPORTS: Record<string, unknown> = {
  "daily-operations.json": {
    generatedAt: "2026-11-12T00:00:00.000Z",
    date: "2026-11-12",
    status: "ok",
    scheduler: { status: "ok", heartbeatAt: "2026-11-12T00:00:00.000Z", currentJobId: null, queuedJobs: 0, nextRunAt: null, enabledJobs: 1 },
    schwab: { status: "ok", tickersExpected: 50, tickersCompleted: 50, tickersCapturedToday: 50, manifestErrors: 0, latestCapture: "2026-11-12T00:00:00.000Z" },
    summary: { checksOk: 1, checksWarning: 0, checksError: 0, checksPending: 0, jobsDoneToday: 1, jobsFailedToday: 0, jobsEnabled: 1 },
    checks: [],
    jobs: [],
  },
  "weekly-coverage.json": {
    generatedAt: "2026-11-10T05:53:29.933Z", baselineGeneratedAt: "2026-11-03T05:50:00.000Z", status: "ready",
    summary: { tables: 3, tablesPresent: 2, tablesMissing: 1, tablesWithRowIncrease: 1, tablesWithRowDecrease: 0, tablesWithHashDrift: 1, rows: 84_825, baselineRows: 84_789, deltaRows: 36 },
    tables: [
      { table: "companies", present: true, baselinePresent: true, rows: 496, baselineRows: 496, deltaRows: 0, hashChanged: false, maxDate: null },
      { table: "signals", present: true, baselinePresent: true, rows: 84_329, baselineRows: 84_293, deltaRows: 36, hashChanged: true, maxDate: "2026-11-10" },
      { table: "option_chains", present: false, baselinePresent: false, rows: null, baselineRows: null, deltaRows: null, hashChanged: false, maxDate: null },
    ],
  },
  "data-health.json": {
    generatedAt: "2026-11-12T00:00:00.000Z",
    status: "complete",
    health: "degraded",
    summary: { checks: 10, findings: 23, info: 8, review: 4, quarantine: 11 },
  },
  "company-exposures.json": {
    generatedAt: "2026-11-11T11:18:47.607Z",
    coverage: { companies: 1, debt: 1 },
    companies: [{ cik: 320193, ticker: "AAPL", name: "Apple Inc.", sector: "Information Technology", debt: evidence(78_114_000_000), debtToOperatingIncome: evidence(0.494), cashToDebt: evidence(0.4) }],
  },
  "macro-scenarios.json": {
    generatedAt: "2026-11-11T20:13:38.854Z",
    scenarios: [{ channel: "rates", shock: 0.01, baseline: { seriesId: "DGS10", value: 4.84, scenarioValue: 5.84, unit: "Percent", observationPeriod: "2026-11-05" }, impacts: [{ ticker: "AAPL", status: "computable", metrics: [] }, { ticker: "NVDA", status: "historical_only", metrics: [] }] }],
  },
};

/** What desk.opsHealth answers (no alerts unless a test sets some). */
export const OPS_HEALTH: { alerts: { level: "error" | "warning"; code: string; text: string }[] } = { alerts: [] };
/** The Security page: no second factor yet, this browser and one other sign-in. */
export const SECURITY = {
  secondFactor: { enabled: false, enabledAt: null as string | null, recoveryCodesLeft: 0 },
  sessions: [
    { id: 7, createdAt: "2026-11-24T10:00:00.000Z", lastSeenAt: "2026-11-24T12:00:00.000Z", ip: "local", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/142.0 Safari/537.36", current: true },
    { id: 5, createdAt: "2026-11-20T08:00:00.000Z", lastSeenAt: "2026-11-23T09:00:00.000Z", ip: "100.82.217.81", userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1", current: false },
  ],
};

/** The Operations page's sign-in attempts card. */
export const SECURITY_EVENTS = {
  checkedAt: "2026-11-24T12:00:00.000Z", lastHour: { login_failed: 12 }, lastDay: { login_failed: 12, refused: 3, login: 1 }, failedSignInsLastHour: 12, spike: true,
  events: [
    { at: "2026-11-24T11:59:00.000Z", kind: "login_failed", ip: "203.0.113.9", detail: "name of 5 characters" },
    { at: "2026-11-24T11:40:00.000Z", kind: "refused", ip: "203.0.113.9", path: "/api/worker/ingest", detail: "machine route through the proxy" },
    { at: "2026-11-24T10:00:00.000Z", kind: "login", ip: "local", detail: "user 1" },
  ],
};

/** Whether the server offers sign-up (closed in production unless the owner opened it); a test may close it. */
export const SIGNUP = { open: true };

/** The Operations page's sources table: one current source, one late, one whose refresh failed. */
export const SOURCES = [
  { id: "insiders", label: "Insider forms (3, 4, 5)", newest: "2026-11-13", what: "newest form in the standard", arrives: "nightly 03:35, gated refresh", maxAgeDays: 5, run: { status: "failed", endedAt: "2026-11-24T11:50:00.000Z", error: "Regression check refused the load" }, detail: "i1.1.20261116", ageDays: 11, state: "failed", coverage: { covered: 498, of: 500, what: "with insider trades" } },
  { id: "short-interest", label: "Short interest (FINRA)", newest: "2026-10-15", what: "newest settlement", arrives: "twice a month", maxAgeDays: 30, run: null, detail: null, ageDays: 40, state: "late" },
  { id: "filings", label: "SEC filings (10-K, 10-Q, 8-K)", newest: "2026-11-23", what: "newest filing on the desk", arrives: "nightly 02:00, then the desk files", maxAgeDays: 4, run: { status: "done", endedAt: "2026-11-24T10:06:42.000Z", error: null }, detail: null, ageDays: 1, state: "current" },
];

/** desk.bonds: the made-up bonds view (src/desk/bonds-fixture.ts), built once. */
const BONDS = bondsFixture();
/** desk.auctions: the made-up Treasury auctions card (src/desk/auctions-fixture.ts), built once. */
const AUCTIONS = auctionsFixture();
/** The forecast script served: the full made-up script, one without a target quarter, the stated midpoint as the start,
 * an unguided company far from the analysts whose net income is not a share of its revenue, an unguided company
 * whose last report restated its own year-ago quarter, one that starts from the year it has stated, one too young
 * for a record of its own that starts from its stated year, one whose margin starts from the EPS it stated, or one
 * with its gross and operating margin (section 17). */
type ForecastState = "full" | "noTarget" | "alone" | "apart" | "restated" | "said" | "young" | "earned" | "lines" | "carried" | "beyond";
const FORECAST_STATES: Record<ForecastState, object> = {
  full: FORECAST_SCRIPT, noTarget: { ...FORECAST_SCRIPT, live: null }, alone: FORECAST_SCRIPT_ALONE, apart: FORECAST_SCRIPT_APART, restated: FORECAST_SCRIPT_RESTATED,
  said: FORECAST_SCRIPT_SAID, young: FORECAST_SCRIPT_YOUNG, earned: FORECAST_SCRIPT_EARNED, lines: FORECAST_SCRIPT_LINES, carried: FORECAST_SCRIPT_CARRIED,
  beyond: FORECAST_SCRIPT_BEYOND,
};

export const DESK_DATA = { empty: false, unread: 0, noStatements: false, noAnalysis: false, distributed: false, russellFollowed: false, guidanceKinds: false, guidanceNamed: false, noHolders: false, holdersWithoutShare: false, forwardEmpty: false, outlookUnfiled: false, statements: null as object | null, bankIndustry: null as string | null, sectorSet: null as object | null, holdings: false, debtAlternate: false as DebtAlternate, forecast: "full" as ForecastState };
/**
 * desk.holdings when DESK_DATA.holdings is set: two Apple lots (one typed before a 4-for-1 split, without a cost) and a
 * Microsoft lot bought more than a year before the fixture's day. Every fixture company closes at 100.
 */
export const HOLDINGS: PortfolioHoldings = {
  today: "2026-11-10",
  holdings: [
    { id: 11, cik: 320193, ticker: "AAPL", account: "Taxable", shares: 10, sharesOn: "2026-11-01", sharesNow: 10, costTotal: 800, acquiredOn: "2026-02-02", note: "first buy", splitsSince: [], distributionsSince: [], actionsThrough: "2026-11-10", dividendsLastYear: 1.04, updatedAt: "2026-11-01T00:00:00.000Z" },
    { id: 12, cik: 320193, ticker: "AAPL", account: "IRA", shares: 5, sharesOn: "2020-08-01", sharesNow: 20, costTotal: null, acquiredOn: null, note: null, splitsSince: [{ date: "2020-08-31", ratio: 4 }], distributionsSince: [], actionsThrough: "2026-11-10", dividendsLastYear: 1.04, updatedAt: "2020-08-01T00:00:00.000Z" },
    { id: 13, cik: 789019, ticker: "MSFT", account: "Taxable", shares: 30, sharesOn: "2026-11-01", sharesNow: 30, costTotal: 3600, acquiredOn: "2024-05-01", note: null, splitsSince: [], distributionsSince: [{ date: "2026-11-05", factor: 1.02 }], actionsThrough: "2026-11-10", dividendsLastYear: 3.32, updatedAt: "2026-11-01T00:00:00.000Z" },
  ],
};
/** The forward record as it stood on its first days: forecasts on record, no report landed, no account yet. */
const FORWARD_EMPTY: typeof OUTLOOK_FORWARD = {
  ...OUTLOOK_FORWARD, today: "2026-12-06", pricesTo: "2026-12-04",
  counts: { lines: 2335, otherRule: 0, repeats: 937, noPrices: 0, noBase: 0, behind: 150, beforeRule: 9, eligible: 1239, resolved: 0, open: 1239, targetsResolved: 0, companiesOpen: 414 },
  units: { first: { targets: 0, lines: 0, control: null }, weekly: { targets: 0, lines: 0, control: null }, eve: { targets: 0, lines: 0, control: null } },
  level: [], account: null, resolved: [],
};
/** Russell 1000 companies outside the S&P 500 (snapshot "others") when DESK_DATA.russellFollowed is set; LAMR is followed. */
const RUSSELL_OTHERS = [{ ...row("LAMR", "Lamar Advertising", 1090425, 1.2e10, -0.004), indexes: ["r1000" as const], sector: "Real Estate", dollarVolume: 1.5e8 }, { ...row("FHN", "First Horizon", 36966, 1.1e10, 0.002), indexes: ["r1000" as const], sector: "Financials" }];
/** Procedures that answer with an error until removed, as the server would: { "auth.login": { code: "UNAUTHORIZED", httpStatus: 401, message: "..." } }. */
export const FAILURES: Record<string, { code: string; httpStatus: number; message: string }> = {};
/** The local worker console as the server reports it: its switch, and the scheduler's state and job switches. */
export const OPS_CONSOLE = { enabled: true };
const OPS_RUN = (jobId: string, over: Record<string, unknown> = {}) => ({ runId: `r-${jobId}`, jobId, status: "done", trigger: "cron", startedAt: "2026-11-12T00:45:00.000Z", endedAt: "2026-11-12T00:52:00.000Z", exitCode: 0, logFile: "x.log", error: null, ...over });
const OPS_STATE = {
  schemaVersion: 1, schedulerStartedAt: "2026-11-11T08:00:00.000Z", heartbeatAt: "2026-11-12T00:59:45.000Z",
  current: OPS_RUN("edgar-fetch-daily", { status: "running", endedAt: null, exitCode: null, startedAt: "2026-11-12T00:55:00.000Z" }),
  queue: [{ jobId: "edgar-exhibits-daily", trigger: "cron" }],
  nextRuns: { "schwab-fetch-daily": "2026-11-13T00:45:00.000Z", "facts-fetch-daily": "2026-11-12T11:00:00.000Z" },
  configuredCrons: {}, commandOffset: 0,
  lastRuns: {
    "schwab-fetch-daily": OPS_RUN("schwab-fetch-daily"),
    "schwab-snapshot": OPS_RUN("schwab-snapshot", { trigger: "dependency", startedAt: "2026-11-12T00:52:10.000Z", endedAt: "2026-11-12T00:52:40.000Z" }),
    "facts-fetch-daily": OPS_RUN("facts-fetch-daily", { status: "error", exitCode: 1, error: "The local web server on port 3000 did not answer", startedAt: "2026-11-11T11:00:00.000Z", endedAt: "2026-11-11T11:00:20.000Z" }),
    "edgar-fetch-daily": OPS_RUN("edgar-fetch-daily", { status: "running", endedAt: null, exitCode: null, startedAt: "2026-11-12T00:55:00.000Z" }),
  },
};

// the Runs tab's last 30 days (worker/lib/operations-history.ts)
const OPS_HISTORY = {
  days: 30, since: "2026-10-13T00:00:00.000Z", firstRun: "2026-10-20T11:00:00.000Z", runs: 44, failed: 2, unknown: 30,
  jobs: [
    { jobId: "facts-fetch-daily", runs: 30, failed: 2, unknown: 25, medianMinutes: 0.4, lastFailure: { startedAt: "2026-11-11T11:00:00.000Z", error: "The local web server on port 3000 did not answer" }, strip: ["error", "done", "error", null, null], recent: [] },
    { jobId: "schwab-fetch-daily", runs: 14, failed: 0, unknown: 5, medianMinutes: 95, lastFailure: null, strip: ["done", "done", null], recent: [] },
  ],
};
const OPS_JOB_RUNS = [
  { runId: "1762858800000-facts-fetch-daily", trigger: "cron", startedAt: "2026-11-11T11:00:00.000Z", endedAt: "2026-11-11T11:00:20.000Z", status: "error", exitCode: 1, error: "The local web server on port 3000 did not answer", source: "scheduler" },
  { runId: "1762772400000-facts-fetch-daily", trigger: null, startedAt: "2026-11-10T11:00:00.000Z", endedAt: "2026-11-10T11:00:25.000Z", status: null, exitCode: null, error: null, source: "log" },
];

const CONTACTS = [
  { id: 2, username: "member", name: "Member One", role: "user", lastSignInAt: "2026-11-12", unread: 2, lastMsgAt: "2026-11-13T10:00:00", lastActivityAt: "2026-11-13T11:00:00" },
  { id: 3, username: "admin2", name: "Admin Two", role: "admin", lastSignInAt: "2026-11-12", unread: 0, lastMsgAt: "2026-11-12T10:00:00", lastActivityAt: "2026-11-12T11:00:00" },
  { id: 4, username: "other", name: "Other Account", role: "user", lastSignInAt: null, unread: 0, lastMsgAt: null, lastActivityAt: null },
];
const THREAD = [
  { id: 11, authorId: 2, recipientId: 1, body: "Could we review the filing?", createdAt: "2026-11-13T10:00:00", readAt: null },
  { id: 12, authorId: 1, recipientId: 2, body: "I will open it now.", createdAt: "2026-11-13T10:01:00", readAt: null },
];
const MANUALS = [
  { id: "engine-manual-en", title: "Engine Manual (EN)", bundledAt: "2026-11-13" },
  { id: "engine-manual-ru", title: "Engine Manual (RU)", bundledAt: "2026-11-13" },
  { id: "llm-context", title: "LLM Context", bundledAt: "2026-11-13" },
];

const COMPANY_STATEMENTS = {
  schemaVersion: 2, cik: 320193, ticker: "AAPL", name: "Apple Inc.", standard: "v3.1", standardGeneratedAt: "2026-11-13T11:58:15.693Z", builtAt: "2026-11-22T00:00:00.000Z",
  quarters: [
    { end: "2026-06-27", fy: 2026, fq: 3, form: "10-Q", filed: "2026-07-31" },
    { end: "2026-09-26", fy: 2026, fq: 4, form: "10-K", filed: "2026-11-03" },
  ],
  statements: {
    income: [
      { code: "revenue", label: "Revenue", kind: "flow", cells: [{ value: 94_036_000_000, filed: "2026-07-31", source: "Revenues", restated: { value: 94_100_000_000, filed: "2026-11-03" } }, { value: 114_477_000_000, filed: "2026-11-03", source: "Revenues" }] },
      { code: "epsDil", label: "Diluted earnings per share", kind: "perShare", cells: [null, { value: 1.85, filed: "2026-11-03", source: "derived" }] },
      { code: "eps", label: "Earnings per basic share", kind: "perShare", cells: [{ value: 7.6, filed: "2026-07-31", source: "EarningsPerShareBasic", factor: 4 }, { value: 1.86, filed: "2026-11-03", source: "EarningsPerShareBasic" }] },
      { code: "shareswaDil", label: "Weighted average diluted shares", kind: "shares", cells: [{ value: 14_800, filed: "2026-07-31", source: "WeightedAverageNumberOfDilutedSharesOutstanding", suspect: true }, { value: 14_750_000_000, filed: "2026-11-03", source: "WeightedAverageNumberOfDilutedSharesOutstanding" }] },
    ],
    balance: [{ code: "totalAssets", label: "Total assets", kind: "instant", cells: [null, { value: 359_241_000_000, filed: "2026-11-03", source: "Assets" }] }],
    cashflow: [],
  },
  years: [{ end: "2026-09-26", fy: 2026, filed: "2026-11-03", quarter: 1 }],
  annual: {
    income: [{ code: "revenue", cells: [{ value: 478_834_000_000, restated: 479_000_000_000 }] }, { code: "epsDil", cells: [{ value: 8.31, ratio: true }] }],
    balance: [], cashflow: [],
  },
  trailing: {
    income: [{ code: "revenue", cells: [{ value: 466_823_000_000 }, { value: 478_834_000_000, restated: 479_000_000_000 }] }, { code: "epsDil", cells: [null, { value: 8.31, ratio: true }] }],
    balance: [], cashflow: [],
  },
};

const COMPANY_GUIDANCE = {
  schemaVersion: 2, cik: 320193, ticker: "AAPL", guidanceVersion: "g1.2.20261122", standard: "v3.1", builtAt: "2026-11-22T00:00:00.000Z",
  periods: [
    { metric: "revenue", basis: "unclear", kind: "Q", periodEnd: "2026-12-26", fy: null, fq: null, updates: [{ issued: "2026-10-30", low: 120e9, high: 126e9, mid: 123e9 }], reaffirmed: 0, actual: null, note: "not_reported_yet" },
    { metric: "revenue", basis: "unclear", kind: "Q", periodEnd: "2026-09-26", fy: 2026, fq: 4, updates: [{ issued: "2026-07-31", low: 108e9, high: 112e9, mid: 110e9 }], reaffirmed: 0, actual: { value: 114_477_000_000, filed: "2026-11-03", how: "quarter" }, note: null },
    { metric: "revenue", basis: "unclear", kind: "FY", periodEnd: "2025-09-27", fy: 2025, fq: null, updates: [{ issued: "2025-01-30", low: null, high: null, mid: 400e9 }, { issued: "2025-07-31", low: null, high: null, mid: 410e9, accession: "0000320193-25-000070", quote: "We now expect revenue of about $410 billion for the year" }], reaffirmed: 1, actual: { value: 405e9, filed: "2025-10-31", how: "four_quarters" }, note: null, offScale: 1 },
    { metric: "eps", basis: "non_gaap", kind: "Q", periodEnd: "2026-09-26", fy: 2026, fq: 4, updates: [{ issued: "2026-07-31", low: 1.7, high: 1.8, mid: 1.75 }], reaffirmed: 0, actual: null, note: "adjusted_basis" },
    { metric: "eps", basis: "non_gaap", kind: "Q", periodEnd: "2026-06-27", fy: 2026, fq: 3, updates: [{ issued: "2026-05-01", low: 1.45, high: 1.55, mid: 1.5 }], reaffirmed: 0, actual: { value: 1.62, filed: "2026-07-31", how: "release", reader: "haiku" }, note: null },
    // a year guided before a 4-for-1 split, then by a release that names other earlier figures than the first gave
    { metric: "eps", basis: "non_gaap", kind: "FY", periodEnd: "2025-09-27", fy: 2025, fq: null, updates: [{ issued: "2024-10-31", low: 1.22, high: 1.24, mid: 1.23, asStated: { low: 4.88, high: 4.96, mid: 4.92 }, splitRatio: 4 }, { issued: "2025-01-30", low: 1.25, high: 1.26, mid: 1.255, earlier: { low: 1.2, high: 1.22, mid: 1.21, read: false } }], reaffirmed: 0, actual: null, note: "adjusted_basis" },
    // other measures: a GAAP margin against the filed figure (in points), a measure of unclear basis as guided
    { metric: "gross_margin", basis: "gaap", kind: "Q", periodEnd: "2026-12-26", fy: null, fq: null, updates: [{ issued: "2026-10-30", low: 0.47, high: 0.48, mid: 0.475, quote: "gross margin to be between 47 and 48 percent" }], reaffirmed: 0, actual: null, note: "not_reported_yet" },
    { metric: "gross_margin", basis: "gaap", kind: "Q", periodEnd: "2026-09-26", fy: 2026, fq: 4, updates: [{ issued: "2026-07-31", low: 0.46, high: 0.47, mid: 0.465 }], reaffirmed: 0, actual: { value: 0.4723, filed: "2026-11-03", how: "quarter" }, note: null },
    { metric: "tax_rate", basis: "unclear", kind: "Q", periodEnd: "2026-12-26", fy: null, fq: null, updates: [{ issued: "2026-10-30", low: null, high: null, mid: 0.175 }], reaffirmed: 0, actual: null, note: "not_reported_yet" },
  ],
};
const COMPANY_ACTIONS = {
  schemaVersion: 2, cik: 320193, ticker: "AAPL", pricesAsOf: "2026-11-20", lastClose: 342.845, builtAt: "2026-11-22T00:00:00.000Z",
  splits: [{ date: "2020-08-31", ratio: 4 }, { date: "2014-06-09", ratio: 7 }], distributions: [],
  dividends: [{ date: "2026-11-12", amount: 0.27 }, { date: "2026-08-10", amount: 0.27 }, { date: "2026-05-11", amount: 0.27 }, { date: "2026-02-09", amount: 0.26 }],
  dividendsLastYear: 1.07,
};
// eleven closes: up to a high, a fall of a fifth, a partial recovery
const PRICE_HISTORY = {
  source: "test",
  bars: [100, 102, 104, 110, 99, 88, 90, 92, 91, 95, 96.8].map((close, index) => ({ date: `2026-11-${String(index + 2).padStart(2, "0")}`, close, volume: 1_000_000 })),
};
const COMPANY_FILINGS = {
  schemaVersion: 2, cik: 320193, ticker: "AAPL", asOf: "2026-11-05", builtAt: "2026-11-22T00:00:00.000Z",
  filings: [
    { accession: "0000320193-26-000101", form: "10-K", filed: "2026-11-03", acceptedEt: "2026-11-03T06:01:00", period: "2026-09-26", items: [], earnings: false, primaryDoc: "aapl-20260926.htm", exhibits: [] },
    { accession: "0000320193-26-000099", form: "8-K", filed: "2026-10-29", acceptedEt: "2026-10-29T16:30:12", period: "2026-10-29", items: ["2.02", "9.01"], earnings: true, primaryDoc: "aapl-8k.htm", exhibits: ["000032019326000099.ex-a8kex991.htm", "000032019326000099.ex-slides.htm"] },
    { accession: "0000320193-26-000080", form: "8-K", filed: "2026-09-10", acceptedEt: null, period: "2026-09-09", items: ["5.02", "7.77"], earnings: false, primaryDoc: null, exhibits: [] },
    ...Array.from({ length: 11 }, (_, index) => ({ accession: `0000320193-25-0000${String(40 - index).padStart(2, "0")}`, form: "10-Q", filed: `2025-${String(12 - index).padStart(2, "0")}-01`, acceptedEt: null, period: `2025-${String(12 - index).padStart(2, "0")}-01`, items: [], earnings: false, primaryDoc: "q.htm", exhibits: [] })),
  ],
};
const COMPANY_HOLDERS = {
  schemaVersion: 2, cik: 320193, ticker: "AAPL", version: "k16.5", builtAt: "2026-11-22T00:00:00.000Z",
  quarters: [
    { period: "2026-03-31", knownAt: "2026-06-02", holders: 264, fundsFiled: 303, fundsInBook: 303, valueUsd: 2.025e12, shareOfStock: 0.5444, entries: 7, exits: 3, continuing: 284, breadthChange: 0.0141, sharesBought: 173e6, sharesSold: 107e6, top10Share: 0.5725 },
    { period: "2026-06-30", knownAt: "2026-08-31", holders: 270, fundsFiled: 307, fundsInBook: 307, valueUsd: 2.425e12, shareOfStock: 0.5747, entries: 6, exits: 5, continuing: 294, breadthChange: 0.0034, sharesBought: 309.2e6, sharesSold: 124.3e6, top10Share: 0.5548 },
  ],
};
/** The Screener's fundamentals: Apple with every figure, Nvidia with a loss, Microsoft without a row (Schwab's figures stand in). */
const SCREEN = {
  schemaVersion: 2, standard: "v3.2", pricesAsOf: "2026-11-20", builtAt: "2026-11-23T00:00:00.000Z",
  companies: [
    { cik: 320193, ticker: "AAPL", periodEnd: "2026-09-26", filed: "2026-11-03", revenue: 400e9, revenueYearAgo: 320e9, netIncome: 100e9, freeCashFlow: 80e9, epsDiluted: 5, epsHow: "year", dollarVolume: 14.6e9, debt: 78.11e9, cash: 29.94e9, operatingIncome: 158.1e9, interestExpense: 3e9, ebit: null, currentAssets: 148e9, currentLiabilities: 166e9, netFixedAssets: 50e9, shortInvestments: 19e9, dividendsLastYear: 1.07, dividendsAsOf: "2026-11-20" },
    { cik: 1045810, ticker: "NVDA", periodEnd: "2026-10-25", filed: "2026-11-18", revenue: 200e9, revenueYearAgo: null, netIncome: -10e9, freeCashFlow: null, epsDiluted: -2, epsHow: "last_shares", dollarVolume: 33.3e9, debt: 8.46e9, cash: 10.6e9, operatingIncome: -10e9, interestExpense: null, ebit: null, currentAssets: 80e9, currentLiabilities: 20e9, netFixedAssets: 10e9, shortInvestments: null, dividendsLastYear: 0, dividendsAsOf: "2026-11-20" },
  ],
};

/** The debt and refinancing file (rule rf1) of the snapshot's companies, from the Screener's rows above. */
const DEBT = debtFixture(SCREEN.companies as DeskScreenCompany[], SNAPSHOT.companies);

/** DESK_DATA.distributed: Apple handed a fifth of its value to its shareholders in August 2026, inside its four quarters. */
const DISTRIBUTED = { date: "2026-08-03", factor: 1.25 };
const distributedRow = <T extends { cik: number }>(row: T): T => (row.cik === 320193 ? { ...row, distributed: DISTRIBUTED } : row);

/**
 * The Screener's analysis file: Apple read whole, Nvidia with a loss and two warning signs, Microsoft without a row.
 * Seven reference screens (Graham's and Piotroski's without a member), and their records over three logged closes.
 */
export const ANALYSIS: DeskAnalysis = {
  schemaVersion: 2, builtAt: "2026-11-21T02:00:00.000Z", session: "2026-11-20", provisional: false, pricesAsOf: null, treasury: { value: 4.5, date: "2026-11-19" }, read: 2,
  companies: [
    {
      cik: 320193, asOf: "2026-09-26", distributed: null, flags: { raised: [], read: ["mscore", "dnoa", "issuance", "assetGrowth", "vol"] }, quality: { score: 0.667, place: 28, of: 161 },
      buffett: { passed: 7, ruled: 8, stacked: { passed: 3, of: 3 } }, roe: 1.4226, roic: 0.52, operatingMargin: 0.33, cashConversion: 1.03, priceToBook: 44.8, steadyShare: 0.27,
      enterpriseMultiple: 31.9, returnOnCapital: 2.82, magicRank: 1, graham: { passed: 3, read: 7 }, growth: 0.098, peg: 3.98, fScore: { passed: 9, read: 9 },
    },
    {
      cik: 1045810, asOf: "2026-10-25", distributed: null, flags: { raised: ["mscore", "assetGrowth"], read: ["mscore", "dnoa", "assetGrowth"] }, quality: null,
      buffett: { passed: 1, ruled: 6, stacked: { passed: 0, of: 2 } }, roe: -0.12, roic: null, operatingMargin: -0.05, cashConversion: null, priceToBook: 14.6, steadyShare: -0.1,
      enterpriseMultiple: null, returnOnCapital: -0.14, magicRank: 2, graham: { passed: 1, read: 6 }, growth: null, peg: null, fScore: { passed: 4, read: 7 },
    },
  ],
  screens: [
    { key: "magic", eligible: 2, members: [320193, 1045810] }, { key: "acquirers", eligible: 1, members: [320193] }, { key: "piotroski", eligible: 0, members: [] },
    { key: "graham", eligible: 1, members: [] }, { key: "lynch", eligible: 1, members: [] }, { key: "buffett", eligible: 1, members: [320193] }, { key: "avoid", eligible: 2, members: [1045810] },
  ],
  bookToMarketCut: 0.71, avoidTest: COMPANY_PROFILES.tests.two,
  record: {
    from: "2026-11-18", to: "2026-11-20", sessions: 3, equalWeight: 0.012, valueWeight: 0.02, jumps: 0,
    screens: [
      { key: "magic", screen: 0.031, formations: 1, empty: 0 }, { key: "acquirers", screen: 0.04, formations: 1, empty: 0 }, { key: "piotroski", screen: 0, formations: 1, empty: 1 },
      { key: "graham", screen: 0, formations: 1, empty: 1 }, { key: "lynch", screen: 0, formations: 1, empty: 1 }, { key: "buffett", screen: 0.04, formations: 1, empty: 0 }, { key: "avoid", screen: -0.025, formations: 1, empty: 0 },
    ],
  },
};

/** Guidance across companies: a raise and a cut inside 90 days, a misread "raise", a first figure, an older change. */
const GUIDANCE_CHANGE = { cik: 320193, ticker: "AAPL", metric: "revenue", basis: "unclear", kind: "FY", periodEnd: "2026-12-26", fy: 2026, fq: null, issued: "2026-11-05", what: "raised", before: { low: 400e9, high: 410e9, mid: 405e9 }, now: { low: 410e9, high: 420e9, mid: 415e9 }, change: 0.0247, quote: "We now expect revenue of $410 billion to $420 billion", accession: "0000320193-26-000099" };
const GUIDANCE_MARKET = {
  schemaVersion: 2, guidanceVersion: "g1.2.20261122", standard: "v3.2", asOf: "2026-11-10", builtAt: "2026-11-23T00:00:00.000Z", companies: 349,
  changes: [
    GUIDANCE_CHANGE,
    { ...GUIDANCE_CHANGE, cik: 1045810, ticker: "NVDA", metric: "eps", basis: "non_gaap", issued: "2026-11-04", what: "cut", before: { low: 4.9, high: 5.1, mid: 5 }, now: { low: 4.4, high: 4.6, mid: 4.5 }, change: -0.1, quote: "Adjusted EPS is now expected between $4.40 and $4.60", accession: "0001045810-26-000050" },
    { ...GUIDANCE_CHANGE, cik: 789019, ticker: "MSFT", issued: "2026-10-28", before: { low: null, high: null, mid: 25e6 }, now: { low: null, high: null, mid: 6.661e9 }, change: 265.44, quote: "reducing our full year revenue guidance at the midpoint to $6.661 billion", accession: null },
    { ...GUIDANCE_CHANGE, cik: 789019, ticker: "MSFT", metric: "eps", basis: "gaap", kind: "Q", periodEnd: "2026-12-31", fq: 2, issued: "2026-10-28", what: "first", before: null, now: { low: 3.1, high: 3.2, mid: 3.15 }, change: null, quote: "second-quarter diluted EPS of $3.10 to $3.20", accession: null },
    { ...GUIDANCE_CHANGE, issued: "2026-05-02", before: { low: 390e9, high: 400e9, mid: 395e9 }, now: { low: 400e9, high: 410e9, mid: 405e9 }, change: 0.0253, quote: "revenue of $400 billion to $410 billion" },
    // the other measures: a margin in points, and a Russell company's capital spending
    { ...GUIDANCE_CHANGE, metric: "gross_margin", basis: "non_gaap", issued: "2026-11-03", before: { low: 0.46, high: 0.47, mid: 0.465 }, now: { low: 0.47, high: 0.48, mid: 0.475 }, change: 0.01, quote: "gross margin of 47% to 48%", accession: null },
    { ...GUIDANCE_CHANGE, cik: 1090425, ticker: "LAMR", metric: "capex", issued: "2026-11-02", before: { low: null, high: null, mid: 1.1e9 }, now: { low: null, high: null, mid: 1.2e9 }, change: 0.0909, quote: "capital expenditures of about $1.2 billion", accession: null },
  ],
  records: [
    { cik: 320193, ticker: "AAPL", metric: "revenue", compared: 16, above: 14, median: 0.021 },
    { cik: 1045810, ticker: "NVDA", metric: "revenue", compared: 12, above: 12, median: 0.034 },
    { cik: 789019, ticker: "MSFT", metric: "revenue", compared: 8, above: 3, median: -0.004 },
    { cik: 320193, ticker: "AAPL", metric: "eps", compared: 6, above: 5, median: 0.05 },
  ],
  habit: { revenue: { compared: 1064, above: 903, median: 0.015 }, eps: { compared: 977, above: 802, median: 0.045 } },
};
/** The same file as built from 5 December 2026 (DESK_DATA.guidanceKinds): quarters and fiscal years told apart. */
const GUIDANCE_MARKET_KINDS = {
  ...GUIDANCE_MARKET,
  records: [
    { ...GUIDANCE_MARKET.records[0], byKind: { Q: { compared: 12, above: 11, median: 0.025 }, FY: { compared: 4, above: 3, median: 0.01 } } },
    { ...GUIDANCE_MARKET.records[1], byKind: { Q: { compared: 12, above: 12, median: 0.034 } } },
    { ...GUIDANCE_MARKET.records[2], byKind: {} },
    { ...GUIDANCE_MARKET.records[3], byKind: { Q: { compared: 6, above: 5, median: 0.05 } } },
  ],
  misses: {
    revenue: [[320193, 0.02, "Q"], [320193, 0.03, "Q"], [320193, -0.01, "FY"], [1045810, 0.04, "Q"], [789019, -0.02, "FY"]],
    eps: [[320193, 0.05, "Q"], [1045810, -0.01, "Q"], [789019, 0.02, "FY"]],
  },
};
/**
 * The same file as built from 6 December 2026 (DESK_DATA.guidanceNamed): changes whose earlier figures the release
 * names itself (the ones held, or others), and per-share figures from before a split.
 */
const GUIDANCE_NAMED_EPS = { ...GUIDANCE_CHANGE, metric: "eps", basis: "non_gaap", accession: null };
const GUIDANCE_MARKET_NAMED = {
  ...GUIDANCE_MARKET,
  changes: [
    // a large raise the release accounts for itself
    { ...GUIDANCE_NAMED_EPS, issued: "2026-11-06", before: { low: 1.6, high: 1.7, mid: 1.65 }, now: { low: 3, high: 3.1, mid: 3.05 }, change: 0.8485, named: "same", quote: "adjusted EPS of $3.00 to $3.10 versus prior guidance of $1.60 to $1.70" },
    // the release names other earlier figures than the release before it gave
    { ...GUIDANCE_NAMED_EPS, cik: 1045810, ticker: "NVDA", issued: "2026-11-05", what: "cut", before: { low: 0.82, high: 0.88, mid: 0.85 }, now: { low: 0.6, high: 0.65, mid: 0.625 }, change: -0.2647, named: "other", held: { low: 2.1, high: 2.3, mid: 2.2 }, quote: "between $0.60 and $0.65, down from between $0.82 and $0.88" },
    // guidance from before a 4-for-1 split
    { ...GUIDANCE_NAMED_EPS, cik: 789019, ticker: "MSFT", issued: "2026-11-04", before: { low: 1.22, high: 1.24, mid: 1.23 }, now: { low: 1.25, high: 1.26, mid: 1.255 }, change: 0.0203, splitRatio: 4, quote: "non-GAAP net income per share of $1.25 to $1.26" },
    // a large change the release does not account for
    { ...GUIDANCE_NAMED_EPS, cik: 789019, ticker: "MSFT", basis: "gaap", issued: "2026-11-04", before: { low: 1, high: 1.1, mid: 1.05 }, now: { low: 2, high: 2.2, mid: 2.1 }, change: 1, quote: "diluted EPS of $2.00 to $2.20" },
  ],
};

/** AAPL's report of Nov 5 against the straddle of the Nov 4 close; NVDA's coming report of Nov 19 priced from the Nov 10 chain. */
const AAPL_MOVE = { accession: "0000320193-26-000099", date: "2026-11-05", session: "after", eve: "2026-11-05", end: "2026-11-06", move: 0.031, priced: 0.05, expiry: "2026-11-06", days: 1, strike: 100, spot: 100.2 };
const EARNINGS_MOVES = {
  schemaVersion: 2, builtAt: "2026-11-11T02:00:00.000Z", chainsFrom: "2026-10-30",
  companies: [{ cik: 320193, ticker: "AAPL", summary: { reports: 1, above: 0, medianRatio: 0.62 }, latest: AAPL_MOVE }],
  all: { reports: 1, above: 0, medianRatio: 0.62 },
  upcoming: [{ cik: 1045810, ticker: "NVDA", report: "2026-11-19", session: "after", asOf: "2026-11-10", expiry: "2026-11-20", days: 10, priced: 0.091, spot: 180 }],
};
const COMPANY_EARNINGS_MOVES = {
  schemaVersion: 2, cik: 320193, ticker: "AAPL", builtAt: "2026-11-11T02:00:00.000Z",
  summary: { reports: 2, above: 1, medianRatio: 0.86 },
  moves: [AAPL_MOVE, { ...AAPL_MOVE, accession: "0000320193-26-000070", date: "2026-07-30", eve: "2026-07-30", end: "2026-07-31", move: -0.06, priced: 0.054, expiry: "2026-07-31" }],
  upcoming: null,
};

/** AAPL's last three reports: a fall after the close in July and its move to the November report, then the running one. */
const AAPL_REACTION = { accession: "0000320193-26-000099", date: "2026-11-05", session: "after", timed: true, start: "2026-11-05", end: "2026-11-06", reaction: 0.031, market: 0.004, driftEnd: "2026-11-10", drift: 0.012, driftMarket: 0.002, driftSessions: 2, driftComplete: false, season: "2026-09-30" };
// the analysts' consensus of two reports: Yahoo's on the release's adjusted EPS, and Alpha Vantage's own pair (the release printed another figure)
const COMPANY_EARNINGS_HISTORY = {
  schemaVersion: 2, cik: 320193, ticker: "AAPL", builtAt: "2026-11-11T02:00:00.000Z",
  summary: {
    reports: 3, since: "2026-04-30", medianAbs: 0.031, rose: 2, medianExcess: 0.027, afterRise: { reports: 1, median: 0.15 }, afterFall: { reports: 1, median: 0.096 },
    consensus: { reports: 2, beat: 1, missed: 1, afterBeat: { reports: 1, median: 0.031 }, afterMiss: { reports: 1, median: -0.0735 } },
  },
  reactions: [
    { ...AAPL_REACTION, consensus: { reported: 1.85, consensus: 1.7712, source: "yahoo", basis: "adjusted", releaseEps: null, otherConsensus: 1.74 } },
    { ...AAPL_REACTION, accession: "0000320193-26-000070", date: "2026-07-30", start: "2026-07-30", end: "2026-07-31", reaction: -0.0735, market: 0.0072, driftEnd: "2026-11-05", drift: 0.096, driftMarket: 0, driftSessions: 68, driftComplete: true, season: "2026-06-30", consensus: { reported: 1.41, consensus: 1.44, source: "alpha_vantage", basis: null, releaseEps: 1.57, otherConsensus: null } },
    { ...AAPL_REACTION, accession: "0000320193-26-000040", date: "2026-04-30", session: null, timed: false, start: "2026-04-29", end: "2026-05-01", reaction: 0.0324, market: 0.0028, driftEnd: "2026-07-30", drift: 0.19, driftMarket: 0.04, driftSessions: 61, driftComplete: true, season: "2026-03-31" },
  ],
};
/**
 * desk.listReturns: 260 sessions of made-up daily figures (0.0001 of a log return each). Apple, Microsoft and Nvidia
 * have every session, Lamar is listed on the 41st and First Horizon is not in the file.
 */
export const LIST_RETURNS: DeskListReturns = (() => {
  const sessions = Array.from({ length: 260 }, (_, index) => new Date(Date.UTC(2025, 11, 1 + index)).toISOString().slice(0, 10));
  const wave = (index: number, own: number, size: number) => Math.round(size * Math.sin((index + 1) * own) + 60 * Math.sin(index * 0.31));
  const rows: Array<[number, Array<number | null>]> = [
    [320193, sessions.map((_, at) => wave(at, 0.7, 90))],
    [789019, sessions.map((_, at) => wave(at, 1.3, 80))],
    [1045810, sessions.map((_, at) => wave(at, 2.1, 240))],
    [1090425, sessions.map((_, at) => (at < 40 ? null : wave(at, 2.9, 110)))],
  ];
  return {
    schemaVersion: 2, builtAt: "2026-12-08T21:00:00.000Z", measuredAt: "2026-12-08T21:05:51Z", setup: "lr2", source: "D:/research/alpha-engine/engine/list-returns/20261208T210551Z",
    window: { from: sessions[0]!, to: sessions.at(-1)!, sessions: sessions.length }, unit: 0.0001, sessions,
    spy: sessions.map((_, at) => Math.round(70 * Math.sin(at * 0.31))),
    ciks: rows.map(([cik]) => cik), packed: packListReturns(rows.map(([, row]) => row), sessions.length),
  };
})();
/**
 * desk.macroReactions: the three S&P 500 companies, the two Russell ones (DESK_DATA.russellFollowed) and one company no
 * list names. Slopes are per percentage point of yield or spread and per log change of oil or the dollar.
 */
const macroRow = (cik: number, rates: [number, number], oil: [number, number], usd: [number, number], credit: [number, number], earlierRates: [number, number] | null) => {
  const pair = ([b, t]: [number, number]) => ({ b, t });
  // the whole move: the reaction plus the market slope (1.1) times the market's own reaction (MACRO_REACTIONS.market)
  const whole = { rates: pair([rates[0] + 1.1 * -0.036, rates[1] - 2]), oil: pair([oil[0] + 1.1 * -0.023, oil[1] - 0.5]), usd: pair([usd[0] + 1.1 * -0.41, usd[1] - 1]), credit: pair([credit[0] + 1.1 * -0.094, credit[1] - 6]) };
  return { cik, n: 728, market: 1.1, r2: 0.42, rates: pair(rates), oil: pair(oil), usd: pair(usd), credit: pair(credit), earlier: earlierRates ? { n: 724, rates: pair(earlierRates), oil: pair([0.01, 0.4]), usd: pair([-0.2, -1.1]) } : null, whole };
};
export const MACRO_REACTIONS: DeskMacroReactions = {
  schemaVersion: 2, builtAt: "2026-12-07T03:00:00.000Z", measuredAt: "2026-12-07T02:37:51.000Z", setup: "m1", source: "D:/research/alpha-engine/macro/reactions/20261207T023751Z",
  window: { from: "2023-11-21", to: "2026-11-25", sessions: 728 }, earlier: { from: "2020-11-18", to: "2023-11-20", sessions: 724 },
  series: { rates: { id: "DGS10", last: "2026-11-27" }, oil: { id: "DCOILWTICO", last: "2026-11-30" }, usd: { id: "DTWEXBGS", last: "2026-11-27" }, credit: { id: "BAMLH0A0HYM2", last: "2026-11-30" } },
  counts: { rates: { fitted: 1181, beyond2: 582, chance: 59.1 }, oil: { fitted: 1181, beyond2: 241, chance: 59.1 }, usd: { fitted: 1181, beyond2: 103, chance: 59.1 }, credit: { fitted: 1181, beyond2: 421, chance: 59.1 } },
  stability: { rates: { bothBeyond2: 217, sameSign: 151 }, oil: { bothBeyond2: 97, sameSign: 91 }, usd: { bothBeyond2: 34, sameSign: 31 } },
  market: {
    n: 728, r2: 0.46, rates: { b: -0.036, t: -5.1 }, oil: { b: -0.023, t: -1.6 }, usd: { b: -0.41, t: -2.1 }, credit: { b: -0.094, t: -13 },
    withoutCredit: { n: 738, rates: { b: 0.0093, t: 1 }, oil: { b: -0.034, t: -1.7 }, usd: { b: -1.26, t: -4.4 } },
    earlier: { n: 724, rates: { b: 0.0037, t: 0.5 }, oil: { b: 0.029, t: 1.5 }, usd: { b: -1.78, t: -9.3 } },
  },
  companies: [
    macroRow(36966, [0.05, 3.2], [0.03, 1.1], [-0.4, -2.2], [-0.02, -1.5], null),
    macroRow(320193, [-0.04, -3.1], [-0.05, -2.4], [0.1, 0.5], [-0.03, -2.6], [-0.06, -4]),
    macroRow(789019, [-0.01, -0.8], [-0.1, -4], [-0.8, -3], [0.01, 0.9], [-0.02, -1.2]),
    macroRow(999999, [-0.3, -9], [0.4, 9], [-2, -9], [-0.2, -9], null),
    macroRow(1045810, [0.06, 2.5], [0.02, 0.6], [0.6, 2.1], [-0.08, -5], [0.03, 2.2]),
    macroRow(1090425, [-0.1, -6], [0.01, 0.3], [0.05, 0.2], [-0.01, -0.4], [-0.12, -5]),
  ],
};
const seasonRow = (sector: string, reports: number, medianAbs: number, drifts = 0) => ({ sector, reports, medianReaction: 0.004, medianAbs, rose: Math.round(reports * 0.55), medianExcess: 0.002, drifts, medianDriftExcess: drifts ? 0.011 : null });
const EARNINGS_SEASONS = {
  schemaVersion: 2, builtAt: "2026-11-11T02:00:00.000Z", latestClose: "2026-11-10", companies: { all: 1170, sp500: 499, r1000: 1004 },
  seasons: [
    { season: "2026-09-30", first: "2026-10-01", last: "2026-11-10", groups: {
      all: [seasonRow("All sectors", 900, 0.041, 50), seasonRow("Information Technology", 140, 0.068, 5)],
      sp500: [seasonRow("All sectors", 400, 0.038, 20), seasonRow("Information Technology", 60, 0.061)],
      r1000: [seasonRow("All sectors", 850, 0.04, 45), seasonRow("Information Technology", 130, 0.066, 5)],
    } },
    { season: "2026-06-30", first: "2026-07-01", last: "2026-09-30", groups: {
      all: [seasonRow("All sectors", 1200, 0.04, 1180), seasonRow("Information Technology", 170, 0.04, 168)],
      sp500: [seasonRow("All sectors", 500, 0.037, 495), seasonRow("Information Technology", 70, 0.048, 69)],
      r1000: [seasonRow("All sectors", 1150, 0.039, 1130), seasonRow("Information Technology", 160, 0.05, 158)],
    } },
  ],
};

/** desk.analystLag (set-up al1): three sectors, one meeting the bar, one with a clear lead, one without; made-up figures. */
const lagCorrelation = (mean: number | null, t: number | null, quarters = 76, releases = 2000) => ({ mean, t, quarters, releases });
const lagProfile = (peak: number, band: [number, number] | null) => ({
  profile: Array.from({ length: 13 }, (_, at) => ({ k: at - 4, rho: at - 4 === 7 ? null : Number((0.5 - 0.08 * Math.abs(at - 4 - peak)).toFixed(3)), pairs: 70 })),
  lead: peak, band,
});
const lagSeries = (quarters: string[]) => quarters.map((quarter, at) => ({ quarter, price12: 0.05 * Math.sin(at), consensusGrowth: 0.002 * Math.cos(at), reportedGrowth: 0.0021 * Math.cos(at), medianSue: 0.0005, releases: 60 }));
const LAG_QUARTERS = ["2025-Q1", "2025-Q2", "2025-Q3", "2025-Q4", "2026-Q1", "2026-Q2", "2026-Q3", "2026-Q4"];
const ANALYST_LAG = {
  schemaVersion: 2, setUp: "al1", measuredAt: "2026-12-11T21:20:00+00:00", builtAt: "2026-12-11T21:24:00.000Z", window: ["2006-01-01", "2026-11-30"],
  bar: { mean: 0.05, t: 2.8 }, companies: 417, releases: 29925, all: { mean: 0.0353, t: 4.51, quarters: 810 },
  sectors: [
    { sector: "Information Technology", companies: 62, releases: 4195, pass: false, inTime: { rho: 0.14, quarters: 77 },
      test: { x63: lagCorrelation(0.022, 1.23), x126: lagCorrelation(0.0166, 1.01), x252: lagCorrelation(-0.0133, -0.72), beyondHabit: lagCorrelation(-0.0184, -1.15) },
      lead: { consensus: lagProfile(2, [1, 2]), reported: lagProfile(2, [1, 3]) }, series: lagSeries(LAG_QUARTERS),
      industries: [
        { industry: "Semiconductors", companies: 14, releases: 984, test: { x63: lagCorrelation(0.05, 1.5), x126: lagCorrelation(0.0902, 2.45), x252: lagCorrelation(0.02, 0.5), beyondHabit: lagCorrelation(0.07, 2.1) } },
        { industry: "Semiconductor Materials & Equipment", companies: 4, releases: 251, test: { x63: lagCorrelation(-0.5, null, 2), x126: lagCorrelation(-0.6, null, 2), x252: lagCorrelation(-0.4, null, 2), beyondHabit: lagCorrelation(-0.6, null, 2) } },
      ] },
    { sector: "Industrials", companies: 68, releases: 4946, pass: true, inTime: { rho: -0.07, quarters: 76 },
      test: { x63: lagCorrelation(0.0939, 5.41), x126: lagCorrelation(0.0955, 5.78), x252: lagCorrelation(0.1109, 6.19), beyondHabit: lagCorrelation(0.0654, 4.21) },
      lead: { consensus: lagProfile(3, [2, 4]), reported: lagProfile(2, [2, 4]) }, series: lagSeries(LAG_QUARTERS), industries: [] },
    { sector: "Utilities", companies: 28, releases: 2218, pass: false, inTime: { rho: -0.08, quarters: 76 },
      test: { x63: lagCorrelation(0.0301, 1.35), x126: lagCorrelation(-0.0131, -0.6), x252: lagCorrelation(-0.0198, -0.74), beyondHabit: lagCorrelation(-0.0199, -0.91) },
      lead: { consensus: lagProfile(3, [-3, 3]), reported: lagProfile(3, [-4, 8]) }, series: lagSeries(LAG_QUARTERS), industries: [] },
  ],
};

/** AAPL's implied volatility: DoltHub's readings to Nov 6, then the evening chains; the latest a little below the middle of its year. */
const OPTION_LATEST = { session: "2026-11-10", iv30: 0.24, iv60: 0.232, iv91: 0.228, skew30: 0.024, termSlope: -0.012, rv21: 0.267, putCallOiRatio: 0.53, rank: 0.4, percentile: 0.45, low: 0.15, high: 0.375, window: 210, iv30Before: 0.228 };
const COMPANY_OPTION_HISTORY = {
  schemaVersion: 2, cik: 320193, ticker: "AAPL", builtAt: "2026-11-11T02:00:00.000Z", standard: { build: "o1.20261114", through: "2026-11-06" }, schwabFrom: "2026-11-09",
  sessions: ["2025-11-14", "2026-02-13", "2026-05-15", "2026-08-14", "2026-11-06", "2026-11-09", "2026-11-10"],
  iv30: [0.2, 0.375, 0.15, 0.22, 0.228, 0.236, 0.24],
  iv91: [null, null, null, null, null, 0.23, 0.228],
  skew30: [0.02, 0.05, 0.01, 0.02, 0.022, 0.023, 0.024],
  rv21: [0.18, 0.41, 0.13, 0.2, 0.25, 0.26, 0.267],
  latest: OPTION_LATEST,
};
const OPTION_MARKET = {
  schemaVersion: 2, builtAt: "2026-11-11T02:00:00.000Z", session: "2026-11-10", standard: { build: "o1.20261114", through: "2026-11-06" },
  companies: [
    { cik: 320193, ticker: "AAPL", latest: OPTION_LATEST },
    { cik: 1045810, ticker: "NVDA", latest: { ...OPTION_LATEST, iv30: 0.52, iv60: 0.5, iv91: 0.48, rv21: 0.41, rank: 0.9, percentile: 0.95, low: 0.3, high: 0.55 } },
  ],
};

/** An option chain of two expirations; the December one has strikes from 250 to 450, the price is 349.48. */
const optionQuote = (bid: number, delta: number) => ({ bid, ask: bid + 0.4, last: bid + 0.1, volume: 120, openInterest: 3400, iv: 0.266, delta });
function optionChain(expiration?: string, capture?: string) {
  const expirations = [{ date: "2026-11-27", dte: 3, contracts: 2 }, { date: "2026-12-18", dte: 24, contracts: 10 }];
  const shown = expiration === "2026-11-27" ? "2026-11-27" : "2026-12-18";
  const strikes = shown === "2026-11-27"
    ? [{ strike: 350, call: optionQuote(3.1, 0.48), put: optionQuote(3.6, -0.52) }]
    : [250, 345, 350, 355, 450].map((strike) => ({ strike, call: strike === 450 ? null : optionQuote(Math.max(0.5, 356 - strike), strike < 350 ? 0.63 : 0.45), put: optionQuote(Math.max(0.4, strike - 345), strike > 350 ? -0.6 : -0.37) }));
  // two evenings: the earlier one priced the share lower
  const captures = ["2026-11-24T00:47:45.258Z", "2026-11-21T00:46:10.000Z"];
  const capturedAt = capture && captures.includes(capture) ? capture : captures[0];
  return { ticker: "AAPL", capturedAt, captures, underlyingPrice: capturedAt === captures[0] ? 349.48 : 340.1, delayed: false, expirations, expiration: shown, strikes };
}

/** A director's two purchases at AAPL filed on one day, for the Watchlist's alerts. */
const WATCH_BUYS = [
  { cik: 320193, ticker: "AAPL", date: "2026-11-04", filed: "2026-11-06", owner: "LEVINSON ARTHUR D", more: 0, role: "Director", code: "P", shares: 1000, price: 250, valueUsd: 250_000, plan: false, ownerCik: 1214128 },
  { cik: 320193, ticker: "AAPL", date: "2026-11-03", filed: "2026-11-06", owner: "LEVINSON ARTHUR D", more: 0, role: "Director", code: "P", shares: 500, price: 250, valueUsd: 125_000, plan: false, ownerCik: 1214128 },
];
const INSIDER_MARKET = {
  schemaVersion: 2, version: "i-test", asOf: "2026-11-13", builtAt: "2026-11-23T00:00:00Z", companies: 500, days: 90,
  totals: { bought: 12_400_000, sold: 2_100_000_000, buyers: 14, sellers: 610, buyingCompanies: 9, sellingCompanies: 302, soldUnderPlan: 1_470_000_000 },
  purchases: [
    { cik: 1045810, ticker: "NVDA", date: "2026-11-02", filed: "2026-11-04", accession: "0000050863-26-000195", owner: "TAN LIP BU", more: 0, role: "Chief Executive Officer", shares: 150_000, price: 64.73, valueUsd: 9_709_500 },
    { cik: 320193, ticker: "AAPL", date: "2026-10-20", filed: "2026-10-22", accession: "0001596532-26-000260", owner: "LEVINSON ARTHUR D", more: 1, role: "Director", shares: 1000, price: 250, valueUsd: 250_000 },
  ],
  windows: [{ cik: 789019, ticker: "MSFT", start: "2026-08-10", end: "2026-08-12", insiders: 3, valueUsd: 1_500_000, roles: ["Chief Executive Officer", "Director"] }],
  netBuyers: [{ cik: 1045810, ticker: "NVDA", bought: 9_709_500, sold: 0, buyers: 1, sellers: 0, soldUnderPlan: 0 }],
  netSellers: [{ cik: 320193, ticker: "AAPL", bought: 250_000, sold: 126_000_000, buyers: 1, sellers: 11, soldUnderPlan: 126_000_000 }],
};

const COMPANY_INSIDERS = {
  schemaVersion: 2, cik: 320193, ticker: "AAPL", version: "i1.1.20261116", asOf: "2026-11-13", builtAt: "2026-11-22T00:00:00.000Z",
  trades: [
    { date: "2026-10-01", filed: "2026-10-03", owner: "COOK TIMOTHY D", more: 0, role: "Chief Executive Officer", code: "S", shares: 100_000, price: 250, valueUsd: 25_000_000, plan: true, ownerCik: 1214156 },
    { date: "2026-10-01", filed: "2026-10-03", owner: "COOK TIMOTHY D", more: 0, role: "Chief Executive Officer", code: "F", shares: 50_000, price: 250, valueUsd: 12_500_000, plan: false, ownerCik: 1214156 },
    { date: "2026-08-10", filed: "2026-08-12", owner: "LEVINSON ARTHUR D", more: 1, role: "Director", code: "P", shares: 2_000, price: 230, valueUsd: 460_000, plan: false },
    { date: "2026-05-04", filed: "2026-05-05", owner: "SEQUOIA CAPITAL FUND", more: 0, role: "10% owner", code: "S", shares: 10_000, price: 900, valueUsd: null, plan: false },
    ...Array.from({ length: 9 }, (_, index) => ({ date: `2026-03-${String(20 - index).padStart(2, "0")}`, filed: "2026-03-21", owner: "MAESTRI LUCA", more: 0, role: "Chief Financial Officer", code: "A", shares: 1_000 + index, price: null, valueUsd: null, plan: false })),
  ],
  tradeCount: 13, marketCount: 3,
  quarters: [
    ...["2022-03-31", "2022-06-30", "2022-09-30", "2022-12-31", "2023-03-31", "2023-06-30", "2023-09-30", "2023-12-31", "2024-03-31", "2024-06-30", "2024-09-30", "2024-12-31", "2025-03-31", "2025-06-30", "2025-09-30", "2025-12-31", "2026-03-31"]
      .map((quarter) => ({ quarter, bought: 0, sold: 0, buyers: 0, sellers: 0 })),
    { quarter: "2026-06-30", bought: 0, sold: 9_000_000, buyers: 0, sellers: 1 },
    { quarter: "2026-09-30", bought: 460_000, sold: 0, buyers: 1, sellers: 0 },
    { quarter: "2026-12-31", bought: 0, sold: 25_000_000, buyers: 0, sellers: 1 },
  ],
  year: { bought: 460_000, sold: 34_000_000, buyers: 1, sellers: 2, soldUnderPlan: 25_000_000 },
};

/** Tim Cook's record: Apple's CEO and a director elsewhere (a Form 3 without trades). */
const INSIDER_PERSON = {
  schemaVersion: 2, ownerCik: 1214156, name: "COOK TIMOTHY D", names: ["COOK TIM"], version: "i1.1.20261116", since: "2020-11-22", asOf: "2026-11-13", builtAt: "2026-11-22T00:00:00.000Z",
  companies: [
    { cik: 320193, ticker: "AAPL", roles: ["Chief Executive Officer"], first: "2020-11-25", last: "2026-10-03", trades: 2, bought: 0, sold: 25_000_000 },
    { cik: 320187, ticker: "NKE", roles: ["Director"], first: "2021-01-04", last: "2021-01-04", trades: 0, bought: 0, sold: 0 },
  ],
  trades: COMPANY_INSIDERS.trades.slice(0, 2).map((trade) => ({ ...trade, cik: 320193, ticker: "AAPL" })),
  tradeCount: 2, marketCount: 1,
};

const NEWS_STORY = (id: string, over: Record<string, unknown> = {}) => ({
  id, title: `Apple raises its dividend ${id}`, url: `https://www.globenewswire.com/${id}`, publisher: "GlobeNewswire", feed: "globenewswire-public",
  publishedAt: "2026-11-25T14:00:00.000Z", firstSeenAt: "2026-11-25T14:01:00.000Z",
  sources: [{ publisher: "Benzinga", feed: "benzinga", url: `https://www.benzinga.com/${id}`, firstSeenAt: "2026-11-25T14:20:00.000Z" }], copies: 1,
  companies: [{ cik: 320193, ticker: "AAPL", name: "Apple Inc.", ties: ["subject", "tagged"], registry: true }, { cik: 77, ticker: "PRIV", name: "Private Co", ties: ["mentioned"], registry: false }],
  secItems: [], reading: { subject: "Apple", eventType: "capital_return", direction: "positive", novelty: "new", fact: "Apple lifts its quarterly dividend by 4%." }, ...over,
});
export const NEWS_STORIES = [
  NEWS_STORY("a"),
  NEWS_STORY("b", { title: "Why tech stocks fell today", publisher: "Yahoo Finance", feed: "yahoo-headlines", copies: 0, sources: [], publishedAt: "2026-11-21T10:00:00.000Z", firstSeenAt: "2026-11-25T09:00:00.000Z",
    companies: [{ cik: 320193, ticker: "AAPL", name: "Apple Inc.", ties: ["asked"], registry: true }], reading: { subject: "-", eventType: "stock_move_recap", direction: "negative", novelty: "followup", fact: "Tech stocks fell on rate worries." } }),
];
const BRIEF_SOURCE = { id: "a", title: "Apple raises its dividend", publisher: "GlobeNewswire", url: "https://example.com/a", at: "2026-11-25T13:00:00.000Z" };
export const NEWS_BRIEF = {
  schemaVersion: 1, kind: "update", cik: 320193, ticker: "AAPL", name: "Apple", edition: "2026-11-25", from: "2026-11-24T21:00:00.000Z", to: "2026-11-25T17:00:00.000Z", generatedAt: "2026-11-25T17:00:00.000Z",
  topLine: { text: "Apple raises its quarterly dividend by 4%.", checked: true, changedAt: "2026-11-25T13:45:00.000Z" },
  points: [
    { thread: "a", title: "Dividend raised", text: "Apple lifts its quarterly dividend by 4%.", sources: [BRIEF_SOURCE], since: "2026-11-25T13:00:00.000Z", continues: false, checked: true },
    { thread: "c", title: "Apple faces a supplier probe in Europe", text: "", sources: [{ ...BRIEF_SOURCE, id: "c", title: "Apple faces a supplier probe in Europe", publisher: "Nasdaq" }], since: "2026-11-25T12:00:00.000Z", continues: false, checked: false, problems: ["number 7 not in the sources"] },
  ],
  updates: [{ at: "2026-11-25T17:00:00.000Z", thread: "a", title: "Dividend raised", text: "The board set the record date for December 8.", sources: [{ ...BRIEF_SOURCE, id: "d" }], continues: true, checked: true }],
  price: "Closed at $271.49 on Nov 25, +0.4% on the day.",
  counts: { stories: 40, picked: 4, given: 4, skipped: { old: 20, "not about it": 10, noise: 2, commentary: 3, "follow-up": 1, unread: 0 }, unread: 0 },
  others: [{ ...BRIEF_SOURCE, id: "e", title: "Apple schedules its annual meeting" }], inputs: ["a", "c", "d", "e"],
  model: "gemma4:12b", modelDigest: "x", ollamaVersion: "0.40.18", promptVersion: "test",
};
export const BRIEF_LINES = [
  { cik: 320193, ticker: "AAPL", name: "Apple", edition: "2026-11-25", topLine: "Apple raises its quarterly dividend by 4%.", checked: true, points: 2, updates: 1, changedAt: "2026-11-25T17:00:00.000Z", lastUpdate: { at: "2026-11-25T17:00:00.000Z", text: "The board set the record date for December 8." } },
  { cik: 789019, ticker: "MSFT", name: "Microsoft", edition: "2026-11-25", topLine: "No news of note since the close.", checked: true, points: 0, updates: 0, changedAt: "2026-11-25T13:45:00.000Z", lastUpdate: null },
];
const stripReading = (stories: typeof NEWS_STORIES, owner: boolean) => (owner ? stories : stories.map((story) => ({ ...story, reading: null })));

function answer(procedure: string, role: string, input?: unknown): unknown {
  const owner = role === "admin";
  switch (procedure) {
    case "desk.sourceFreshness": return { checkedAt: "2026-11-24T12:00:00.000Z", sources: SOURCES };
    case "desk.opsHealth": return { checkedAt: "2026-11-12T20:00:00.000Z", heartbeatAt: "2026-11-12T20:00:00.000Z", alerts: OPS_HEALTH.alerts };
    case "auth.me": return { id: 1, username: "owner", name: "Ada Owner", role };
    case "auth.captcha": return { id: "sum-1", svg: '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><text x="10" y="26">3 + 4</text></svg>' };
    case "auth.security": return SECURITY;
    case "auth.secondFactorBegin": return { secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP", uri: "otpauth://totp/Alpha%20Engine:ada?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=Alpha%20Engine" };
    case "auth.secondFactorEnable": return { recoveryCodes: ["aaaaa-bbbbb", "ccccc-ddddd"] };
    case "auth.secondFactorDisable": return { ok: true };
    case "auth.revokeSession": return { ok: true };
    case "auth.revokeOtherSessions": return { ended: 1 };
    case "desk.securityEvents": return SECURITY_EVENTS;
    case "auth.signupOpen": return { open: SIGNUP.open };
    case "auth.login": case "auth.signup": return { ok: true, role, name: "Ada Owner" };
    case "reviewer.status": return { isReviewer: false, ndaAccepted: false, ndaVersion: null, ndaTextHash: null, firstIpBound: false, tours: [] };
    // DESK_DATA.bankIndustry names First Horizon's industry (the snapshot's own rows carry none)
    case "desk.snapshot": return DESK_DATA.russellFollowed ? { ...SNAPSHOT, others: RUSSELL_OTHERS.map((company) => (company.ticker === "FHN" ? { ...company, industry: DESK_DATA.bankIndustry } : company)) } : SNAPSHOT;
    case "desk.intraday": return DESK_DATA.empty ? null : INTRADAY_COMPANY;
    case "desk.intradayMarket": return DESK_DATA.empty ? null : INTRADAY_MARKET;
    case "messages.unreadCount": return { count: DESK_DATA.unread };
    case "messages.contacts": return DESK_DATA.empty ? [] : CONTACTS.filter((contact) => owner || contact.id !== 4).map((contact) => owner ? contact : { id: contact.id, username: contact.username, name: contact.name, unread: contact.unread, lastMsgAt: contact.lastMsgAt });
    case "messages.list": return { withUserId: 2, rows: DESK_DATA.empty ? [] : THREAD };
    case "messages.send": return { ok: true, id: 101 };
    case "messages.markRead": return { ok: true };
    case "activity.track": return { ok: true };
    case "universe.list": return DESK_DATA.russellFollowed
      ? { rows: [{ cik: 320193, ticker: "AAPL", name: "Apple Inc." }, { cik: 1090425, ticker: "LAMR", name: "Lamar Advertising" }], total: 2 }
      : { rows: [{ cik: 320193, ticker: "AAPL", name: "Apple Inc." }], total: 1 };
    case "dashboard.latestFilings": return [];
    case "dashboard.macro": return [
      { seriesId: "DGS10", label: "10Y Treasury yield", unit: "pct", frequency: "daily", date: "2026-11-05", value: 4.12, previous: { date: "2026-11-04", value: 4.1 }, trend: [["2026-11-03", 4.05], ["2026-11-04", 4.1], ["2026-11-05", 4.12]], release: { name: "H.15 Selected Interest Rates", next: "2026-11-09", period: null, fit: { matched: 480, periods: 482 } } },
      { seriesId: "UNRATE", label: "Unemployment rate", unit: "pct", frequency: "monthly", date: "2026-10-01", value: 4.4, previous: null, trend: [], release: { name: "Employment Situation", next: null, period: null, fit: { matched: 24, periods: 24 } } },
      { seriesId: "CPIAUCSL", label: "CPI index (YoY shown)", unit: "index", frequency: "monthly", date: "2026-10-01", value: 331.5, previous: null, yoy: { date: "2026-10-01", value: 0.031 }, previousYoy: { date: "2026-09-01", value: 0.03 }, trend: [["2026-09-01", 0.03], ["2026-10-01", 0.031]], release: { name: "Consumer Price Index", next: "2026-12-10", period: "2026-11-01", fit: { matched: 24, periods: 24 } } },
    ];
    case "dashboard.sectorFlowsDetailed": return { rows: [{ sector: "Information Technology", deltaUsd: 12e9, curUsd: 900e9, deltaShares: 1e6, curShares: 9e9, deltaWeightPp: 0.42 }], guard: null };
    case "universe.add": case "universe.remove": return { ok: true };
    case "desk.holdings": return DESK_DATA.holdings ? HOLDINGS : { today: HOLDINGS.today, holdings: [] };
    case "desk.holdingAdd": case "desk.holdingUpdate": case "desk.holdingRemove": return { id: 14 };
    case "desk.flowsOverview": return FLOWS_OVERVIEW;
    case "desk.flowsAccumulation": return FLOWS_ACCUMULATION;
    case "desk.shortInterestMarket": return SHORT_INTEREST_MARKET;
    case "desk.flowsFund": return FLOWS_FUND;
    case "desk.flowsCompany": return DESK_DATA.empty || DESK_DATA.noStatements ? null : FLOWS_COMPANY;
    case "desk.flowsTrading": return FLOWS_TRADING;
    case "desk.flowsTradingCompany": return DESK_DATA.empty ? null : FLOWS_TRADING_COMPANY;
    case "desk.flowsPoliticians": return { schemaVersion: 1, builtAt: "2026-11-26T05:00:00Z", source: "trades-resolution-test.jsonl", quarters: { "2026-06-30": [{ member: "Nancy Pelosi", chamber: "house", seat: "CA-11", cik: 1045810, bought: [1000001, 5000000], sold: [0, 0], trades: 2, owners: ["spouse"], firstTrade: "2026-05-02", lastTrade: "2026-05-20", lastFiled: "2026-06-12", maxLagDays: 41 }] } };
    case "desk.flowsActivists": return { schemaVersion: 1, builtAt: "2026-11-26T04:00:00Z", quarters: { "2026-06-30": [{ filer: "Trian Fund Management, L.P.", key: "trian", cik: 93410, percent: 6.2, previous: null, shares: 1e8, kind: "new", filed: "2026-05-20", filings: 1, how: "cusip" }] } };
    case "desk.flowsInsiders": return { schemaVersion: 1, builtAt: "2026-11-26T03:00:00Z", insiderBuild: "i1.1.test", quarters: { "2026-06-30": [{ person: 1214156, name: "Huang Jen Hsun", title: "President and CEO", cik: 1045810, bought: 0, sold: 1.2e9, lines: 40 }] } };
    // a test may put its own statements file in DESK_DATA.statements (the business economics card needs years of them)
    case "desk.companyStatements": return DESK_DATA.empty || DESK_DATA.noStatements ? null : DESK_DATA.statements ?? COMPANY_STATEMENTS;
    case "desk.companyGuidance": return DESK_DATA.empty || DESK_DATA.noStatements || !owner ? null : COMPANY_GUIDANCE;
    case "prices.history": return DESK_DATA.empty ? null : PRICE_HISTORY;
    // a Russell company outside the S&P 500 has Yahoo's corporate actions instead of the standard prices
    case "desk.companyActions": return DESK_DATA.empty || DESK_DATA.noStatements ? null : (input as { cik?: number } | undefined)?.cik === 1090425
      ? { ...COMPANY_ACTIONS, cik: 1090425, ticker: "LAMR", splits: [], distributions: [{ date: "2021-03-01", factor: 1.5 }], source: "yahoo" } : COMPANY_ACTIONS;
    case "desk.companyFilings": return DESK_DATA.empty || DESK_DATA.noStatements ? null : COMPANY_FILINGS;
    case "desk.companyDocument": return DESK_DATA.empty ? null : { accession: "0000320193-26-000099", file: "000032019326000099.ex-a8kex991.htm", paragraphs: ["Apple reports fourth quarter results", "Revenue | $114.5 billion"], truncated: false };
    case "desk.companyHolders":
      if (DESK_DATA.empty || DESK_DATA.noStatements || DESK_DATA.noHolders) return null;
      // a former S&P 500 member: the 13F standard has its holders but no share count
      return DESK_DATA.holdersWithoutShare ? { ...COMPANY_HOLDERS, quarters: COMPANY_HOLDERS.quarters.map((quarter) => ({ ...quarter, shareOfStock: null, shareNote: "No share count filed within 400 days of the quarter: the latest known then is of the quarter to 2009-12-31 (often a company with several share classes that stopped filing a total)." })) } : COMPANY_HOLDERS;
    case "desk.news": return DESK_DATA.empty ? { builtAt: null, hours: 24, total: 0, matching: 0, read: 0, copies: 0, stories: [], events: [], publishers: [], companies: [], readings: owner } : {
      builtAt: "2026-11-25T14:30:00.000Z", hours: 24, total: 40, matching: 2, read: 2, copies: 1, stories: stripReading(NEWS_STORIES, owner),
      events: owner ? [{ event: "capital_return", stories: 1 }, { event: "stock_move_recap", stories: 1 }] : [],
      publishers: [{ publisher: "GlobeNewswire", stories: 1 }, { publisher: "Yahoo Finance", stories: 1 }],
      companies: [{ cik: 320193, ticker: "AAPL", name: "Apple Inc.", stories: 2, positive: owner ? 1 : 0, negative: 0 }], readings: owner,
    };
    case "desk.companyNews": return DESK_DATA.empty || DESK_DATA.noStatements ? null : { schemaVersion: 1, cik: 320193, builtAt: "2026-11-25T14:30:00.000Z", days: ["2026-11-25"], stories: stripReading(NEWS_STORIES, owner) };
    // the briefs are the model's writing: the owner only here (the server also serves NDA reviewers)
    case "desk.companyBrief": return owner && !DESK_DATA.empty && !DESK_DATA.noStatements ? NEWS_BRIEF : null;
    case "desk.briefs": return owner ? (DESK_DATA.empty ? [] : BRIEF_LINES) : null;
    case "workersLocal.enabled": return { enabled: OPS_CONSOLE.enabled };
    case "workersLocal.operations": return { config: { "stocktwits-hourly": { enabled: false, cron: "30 * * * *" } }, state: OPS_STATE };
    case "workersLocal.setOperation": case "workersLocal.killOperation": return { ok: true };
    case "workersLocal.runOperation": return { id: "1-schwab-snapshot", chain: ["schwab-fetch-daily", "schwab-snapshot"] };
    case "workersLocal.operationLog": return (input as { runId?: string } | undefined)?.runId ? { lines: ["[facts] 3000 did not answer", "[facts] stopped"] } : { lines: ["[edgar] 412 of 503 companies", "[edgar] waiting 0.2 s"] };
    case "workersLocal.operationHistory": return OPS_HISTORY;
    case "workersLocal.operationRuns": return { runs: (input as { jobId?: string } | undefined)?.jobId === "facts-fetch-daily" ? OPS_JOB_RUNS : [] };
    case "desk.insiderMarket": return DESK_DATA.empty ? null : INSIDER_MARKET;
    case "desk.watchInsiderBuys": return DESK_DATA.empty ? [] : WATCH_BUYS.filter((row) => ((input as { ciks?: number[] } | undefined)?.ciks ?? []).includes(row.cik));
    case "desk.screen": return DESK_DATA.empty ? null : DESK_DATA.distributed ? { ...SCREEN, companies: SCREEN.companies.map(distributedRow) } : SCREEN;
    case "desk.companySectorSet": return DESK_DATA.sectorSet;
    case "desk.analysis":
      if (DESK_DATA.empty || DESK_DATA.noAnalysis) return null;
      // the builder's row of a marked company: every figure set against the price is null
      return DESK_DATA.distributed ? { ...ANALYSIS, companies: ANALYSIS.companies.map((row) => (row.cik === 320193 ? { ...row, distributed: DISTRIBUTED, steadyShare: null, enterpriseMultiple: null, returnOnCapital: null, magicRank: null, graham: { passed: 3, read: 6 }, peg: null } : row)) } : ANALYSIS;
    case "desk.companyScreen": return DESK_DATA.empty ? null : SCREEN.companies.map((row) => (DESK_DATA.distributed ? distributedRow(row) : row)).find((row) => row.cik === (input as { cik?: number } | undefined)?.cik) ?? null;
    case "desk.companyOptionChain": return DESK_DATA.empty || !owner ? null : optionChain((input as { expiration?: string } | undefined)?.expiration, (input as { capture?: string } | undefined)?.capture);
    case "desk.guidanceMarket": return DESK_DATA.empty || !owner ? null : DESK_DATA.guidanceNamed ? GUIDANCE_MARKET_NAMED : DESK_DATA.guidanceKinds ? GUIDANCE_MARKET_KINDS : GUIDANCE_MARKET;
    case "desk.guidanceRecent": return DESK_DATA.empty || !owner ? null : { asOf: GUIDANCE_MARKET.asOf, changes: GUIDANCE_MARKET.changes.filter((row) => row.issued >= "2026-10-27") };
    case "desk.earningsMoves": return DESK_DATA.empty || !owner ? null : EARNINGS_MOVES;
    case "desk.companyEarningsMoves": {
      const cik = (input as { cik?: number })?.cik;
      if (DESK_DATA.empty || !owner) return null;
      if (cik === 320193) return COMPANY_EARNINGS_MOVES;
      return cik === 1045810 ? { ...COMPANY_EARNINGS_MOVES, cik, ticker: "NVDA", summary: { reports: 0, above: 0, medianRatio: null }, moves: [], upcoming: EARNINGS_MOVES.upcoming[0] } : null;
    }
    // the server leaves each report's consensus out for a member (api/services/desk-company-files.ts earningsHistoryFor)
    case "desk.companyEarningsHistory": return DESK_DATA.empty || DESK_DATA.noStatements || (input as { cik?: number })?.cik !== 320193 ? null
      : owner ? COMPANY_EARNINGS_HISTORY : { ...COMPANY_EARNINGS_HISTORY, summary: { ...COMPANY_EARNINGS_HISTORY.summary, consensus: null }, reactions: COMPANY_EARNINGS_HISTORY.reactions.map((reaction) => ({ ...reaction, consensus: null })) };
    case "desk.earningsSeasons": return DESK_DATA.empty ? null : EARNINGS_SEASONS;
    case "desk.analystLag": return DESK_DATA.empty ? null : ANALYST_LAG;
    case "desk.macroReactions": return DESK_DATA.empty ? null : MACRO_REACTIONS;
    case "desk.bonds": return DESK_DATA.empty ? null : BONDS;
    case "desk.auctions": return DESK_DATA.empty ? null : AUCTIONS;
    case "desk.companyDebt": return DESK_DATA.empty || DESK_DATA.noStatements ? null : companyDebt(DESK_DATA.debtAlternate ? debtFixture(SCREEN.companies as DeskScreenCompany[], SNAPSHOT.companies, DESK_DATA.debtAlternate) : DEBT, (input as { cik?: number })?.cik ?? 0);
    case "desk.debtSummary": return DESK_DATA.empty ? null : debtSummary(DEBT);
    case "desk.listReturns": return DESK_DATA.empty ? null : LIST_RETURNS;
    case "desk.companyMacroReaction": return DESK_DATA.empty || DESK_DATA.noStatements ? null : companyMacroReaction(MACRO_REACTIONS, (input as { cik?: number })?.cik ?? 0);
    case "desk.companyProfile": return DESK_DATA.empty || DESK_DATA.noStatements ? null : companyProfile(COMPANY_PROFILES, (input as { cik?: number })?.cik ?? 0);
    case "desk.profileTests": return DESK_DATA.empty || DESK_DATA.noStatements ? null : profileFileTests(COMPANY_PROFILES);
    case "desk.companyOptionHistory": return DESK_DATA.empty || !owner || (input as { cik?: number })?.cik !== 320193 ? null : COMPANY_OPTION_HISTORY;
    case "desk.optionMarket": return DESK_DATA.empty || !owner ? null : OPTION_MARKET;
    case "desk.companyInsiders": return DESK_DATA.empty || DESK_DATA.noStatements ? null : COMPANY_INSIDERS;
    case "desk.insiderPerson": return (input as { ownerCik?: number } | undefined)?.ownerCik === 1214156 ? INSIDER_PERSON : null;
    // DESK_DATA.outlookUnfiled: the last report is published and its 10-Q is not filed yet (revenue as the release printed it)
    case "desk.companyOutlook": return !owner ? null : DESK_DATA.outlookUnfiled ? { ...COMPANY_OUTLOOK, reports: COMPANY_OUTLOOK.reports.map((report, index, all) => (index === all.length - 1 ? { ...report, unfiled: true, revenueFrom: "release" as const } : report)) } : COMPANY_OUTLOOK;
    case "desk.outlookCompanies": return owner ? [COMPANY_OUTLOOK.cik] : [];
    // the score of the forward record: twelve reports landed, or (DESK_DATA.forwardEmpty) the record of its first days
    case "desk.outlookForward": return !owner || DESK_DATA.empty ? null : DESK_DATA.forwardEmpty ? FORWARD_EMPTY : OUTLOOK_FORWARD;
    case "desk.candidatesSummary": return owner && !DESK_DATA.empty ? CANDIDATES_SUMMARY : null;
    case "desk.companyCandidates": return owner && !DESK_DATA.empty && !DESK_DATA.noStatements ? CANDIDATES_COMPANY : null;
    case "desk.companyForecastScript": return owner && !DESK_DATA.empty && !DESK_DATA.noStatements ? FORECAST_STATES[DESK_DATA.forecast] : null;
    case "desk.engineIndex": return ENGINE_INDEX;
    case "desk.engineCompany": return ENGINE_COMPANY;
    case "admin.usersList": return DESK_DATA.empty ? [] : [
      { id: 1, username: "owner", name: "Ada Owner", role: "admin", universeSize: 50, lastSignInAt: "2026-11-13", createdAt: "2026-01-01" },
      { id: 2, username: "member", name: "Member One", role: "user", universeSize: 3, lastSignInAt: "2026-11-12", createdAt: "2026-02-01" },
    ];
    case "admin.userSummary": return { user: { id: 2, username: "member", name: "Member One", role: "user", createdAt: "2026-02-01", lastSignInAt: "2026-11-12" }, universeSize: 3, universeActive: 2, messagesSent: 8, jobsLaunched: 2, activity: { logins7d: 4, pages24h: 17, totalEvents: 120, lastLoginAt: "2026-11-12", lastSeenAt: "2026-11-13" } };
    case "admin.userActivity": return [{ id: 1, type: "page", path: "/desk", createdAt: "2026-11-13T10:00:00" }];
    case "admin.reviewerList": return DESK_DATA.empty ? [] : [{ userId: 5, username: "reviewer", name: "Review Reader", ndaAccepted: true, acceptedAt: "2026-11-04T12:00:00", firstIpBound: true, universeSize: 50, tours: [{ track: "geography", currentStep: 2, status: "completed" }, { track: "technical", currentStep: 0, status: "not_started" }] }];
    case "admin.manuals": return DESK_DATA.empty ? [] : MANUALS;
    case "admin.manualContent": return { id: "engine-manual-en", title: "Engine Manual (EN)", source: "disk", updatedAt: "2026-11-13", content: "# Manual heading\n\nA **bold** statement with [evidence](https://www.sec.gov/).\n\n| Field | Value |\n|---|---|\n| Prices | 2,000 |\n\n```ts\nconst answer = 42;\n```\n\n## Restarting the scheduler\n\nOnly when no job runs." };
    case "admin.recentJobs": return DESK_DATA.empty ? [] : [{ id: 55, type: "prices", status: "done", params: "{}", message: "done", createdAt: "2026-11-13T09:00:00", finishedAt: "2026-11-13T09:01:00", startedBy: 1, startedByName: "Ada Owner" }];
    case "admin.jobLog": return { lines: [{ id: 1, ts: "2026-11-13T09:01:00", level: "info", message: "Price load finished" }], truncated: false };
    case "admin.factorIc": return DESK_DATA.empty ? [] : [{ factor: "assetGrowth", horizon: 63, quarter: "2026Q1", spearman: 0.12, n: 10 }];
    case "workersMonitor.intake": return DESK_DATA.empty ? { perSource: [], recent: [], keys: [] } : {
      perSource: [{ source: "stocktwits", rows_total: 12, liveRows: 10, backfillRows: 2, lastEventTs: "2026-11-13T10:00:00", lastIngestedAt: "2026-11-13T10:01:00" }],
      keys: [{ id: 1, label: "home", revokedAt: null, lastUsedAt: "2026-11-13T10:01:00", createdAt: "2026-01-01" }],
      recent: [{ cik: 320193, ticker: "AAPL", source: "edgar", signalType: "tone", eventTs: "2026-11-13T10:00:00", ingestedAt: "2026-11-13T10:01:00", score: 0.2, magnitude: 12, src: "live", note: "Full worker note evidence.", payloadKey: "llm:model:edgar:320193:0000320193-26-000001" }],
    };
    case "admin.createUser": return { ok: true, id: 99 };
    case "admin.createReviewer": return { ok: true, userId: 99 };
    case "admin.deleteUser": case "admin.resetPassword": case "admin.setUserRole": return { ok: true };
    case "admin.resetReviewerFirstIp": case "admin.resetReviewerNda": case "admin.resetReviewerTour": return { ok: true };
    default: return null;
  }
}

/**
 * Polls in short act() slices: React flushes the work queued inside an async act (a lazy page resolving, query
 * results) only when that act ends, so one long act around a wait would hold the page back until it times out.
 */
export async function waitUntil(condition: () => boolean, timeout = 4000): Promise<void> {
  const started = Date.now();
  while (!condition()) {
    if (Date.now() - started > timeout) throw new Error(`Condition not met within ${timeout} ms`);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 25));
    });
  }
}

export interface MountedDesk {
  host: HTMLDivElement;
  calls: string[];
  /** The inputs of the mutations the page sent, in order. */
  posted: Array<{ procedure: string; input: unknown }>;
  /** The inputs of the queries the page asked, in order. */
  queried: Array<{ procedure: string; input: unknown }>;
  unmount: () => void;
}

/** A signed-out visitor: `auth.me` answers 401, as the server does without a session. */
export const SIGNED_OUT = { code: "UNAUTHORIZED", httpStatus: 401, message: "Please login (10001)" };

export async function mountDesk(role: "admin" | "user", path = "/desk", ready = "companies we hold closed higher", application = false): Promise<MountedDesk> {
  // load the lazy pages up front so the test waits on data, not on the module loader
  await Promise.all([
    import("./pages/Today"), import("./pages/Watchlist"), import("./pages/Portfolio"), import("./pages/research/Signals"), import("./pages/research/Earnings"),
    import("./pages/research/Volatility"), import("./pages/research/Macro"), import("./pages/research/Ownership"), import("./pages/research/Library"),
    import("./flows/FlowsPage"), import("./pages/Messages"), import("./pages/Admin"), import("./pages/Operations"), import("./pages/Bonds"),
  ]);
  const Application = application ? (await import("@/App")).default : null;
  // every mount starts from every company: the desk-wide index filter is kept in the browser between pages
  try { globalThis.localStorage?.removeItem("alpha-desk-index"); } catch { /* no store */ }
  // jsdom has neither; the palette (cmdk) needs both to mount
  Element.prototype.scrollIntoView = () => {};
  if (typeof globalThis.ResizeObserver === "undefined") {
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  }
  const calls: string[] = [];
  const posted: Array<{ procedure: string; input: unknown }> = [];
  const queried: Array<{ procedure: string; input: unknown }> = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), "http://localhost");
    if (url.pathname.startsWith("/reports/")) {
      const name = url.pathname.replace("/reports/", "");
      calls.push(`report:${name}`);
      return { ok: name in REPORTS, status: name in REPORTS ? 200 : 404, json: async () => REPORTS[name] } as Response;
    }
    const procedures = decodeURIComponent(url.pathname.replace("/api/trpc/", "")).split(",");
    calls.push(...procedures);
    // a query's inputs travel in the address, one entry per procedure of the batch
    let inputs: Record<string, { json?: unknown }> = {};
    try { inputs = JSON.parse(url.searchParams.get("input") ?? "{}") as typeof inputs; } catch { /* no input in the address */ }
    if (!init?.body) procedures.forEach((procedure, index) => queried.push({ procedure, input: inputs[index]?.json }));
    // a mutation carries its inputs in the body
    if (typeof init?.body === "string") {
      try {
        const body = JSON.parse(init.body) as typeof inputs;
        procedures.forEach((procedure, index) => posted.push({ procedure, input: body[index]?.json }));
      } catch { /* not JSON */ }
    }
    const failed = procedures.map((procedure) => FAILURES[procedure]);
    const allFailed = failed.every(Boolean);
    return {
      ok: !allFailed, status: allFailed ? failed[0]!.httpStatus : failed.some(Boolean) ? 207 : 200,
      json: async () => procedures.map((procedure, index) => failed[index]
        ? { error: { json: { message: failed[index]!.message, code: -32000, data: { code: failed[index]!.code, httpStatus: failed[index]!.httpStatus, path: procedure } } } }
        : { result: { data: { json: answer(procedure, role, inputs[index]?.json) } } }),
    } as Response;
  };
  const host = document.createElement("div");
  document.body.appendChild(host);
  let root: ReturnType<typeof createRoot> | null = null;
  act(() => {
    root = createRoot(host);
    root.render(
      <TRPCProvider>
        <MemoryRouter initialEntries={[path]}>
          {Application ? <Application /> : <Routes><Route path="/desk/*" element={<DeskApp />} /></Routes>}
        </MemoryRouter>
      </TRPCProvider>,
    );
  });
  await waitUntil(() => (host.textContent ?? "").includes(ready), 8000);
  return {
    host,
    calls,
    posted,
    queried,
    unmount: () => {
      act(() => root?.unmount());
      host.remove();
      globalThis.fetch = originalFetch;
    },
  };
}
