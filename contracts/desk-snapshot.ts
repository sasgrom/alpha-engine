/**
 * Desk snapshot: one precomputed file that feeds the new desk view (market map, screener, today page).
 * Built locally by scripts/build-desk-snapshot.mts from stored daily closes, the Schwab fundamentals and quotes
 * captured for the S&P 500 and the research companies, the Schwab option features and the stored earnings events.
 * Served by the desk.snapshot procedure; never part of an automatic production push.
 * Optional fields were added after the first release: a reader treats an absent one as null (no version bump).
 */
export const DESK_SNAPSHOT_SCHEMA_VERSION = 1;

/** Return periods, all measured to the latest close: one session, then calendar look-backs. */
export const DESK_PERIODS = ["d1", "w1", "m1", "m3", "ytd", "y1"] as const;
export type DeskPeriod = (typeof DESK_PERIODS)[number];
export type DeskReturns = Record<DeskPeriod, number | null>;

export const DESK_PERIOD_LABELS: Record<DeskPeriod, string> = {
  d1: "1D",
  w1: "1W",
  m1: "1M",
  m3: "3M",
  ytd: "YTD",
  y1: "1Y",
};

/** One expiry bucket of the option features (straddle-implied move until that expiry). */
export interface DeskOptionBucket {
  bucket: string;
  days: number;
  atmIv: number | null;
  expectedMovePct: number | null;
  skew25: number | null;
  putCallOiRatio: number | null;
}

export interface DeskOptions {
  capturedAt: string;
  /** The company's own volatility over the 20 sessions to the evening capture's (the rule of `vol20`). */
  rv20: number | null;
  ivRvSpread: number | null;
  buckets: DeskOptionBucket[];
}

/** Latest stored short-interest reading and the change in shares short from the reading before it. */
export interface DeskShortInterest {
  date: string;
  shares: number | null;
  pctFloat: number | null;
  /** Shares short / the company's share count known at that date, all classes (FINRA file, since 2026-11-26). */
  pctShares?: number | null;
  daysToCover: number | null;
  changePct: number | null;
}

export interface DeskInsiderSummary {
  /** Open-market purchases (code P) outside 10b5-1 plans. */
  buys: number;
  buyers: number;
  buyUsd: number;
  lastBuy: string | null;
  /** Open-market sales (code S), plans included. */
  sells: number;
  sellUsd: number;
}

export type DeskSectorSource = "sp400" | "yahoo" | "sic";

/**
 * An index list the desk filters companies by. The owner, 2026-12-05 and 2026-12-08: a list is a filter, never the
 * boundary of a build or a view; every company we hold is shown unless a filter is chosen.
 */
export type DeskIndex = "sp500" | "r1000";
export type DeskIndexFilter = "all" | DeskIndex;
export const DESK_INDEXES: readonly DeskIndex[] = ["sp500", "r1000"];

/** The source of an index's members in a snapshot. */
export interface DeskIndexSource {
  /** What the membership was read from. */
  source: string;
  /** The date the list stands at (the fund report's date for the Russell 1000; the cache's day for the S&P 500). */
  asOf: string | null;
  members: number;
}

/** When a report comes out, New York time: before the open (to 9:30), during the session, or after the close. */
export type DeskReportSession = "before" | "during" | "after";

/**
 * Analysts' consensus from the nightly Yahoo look-up (job yahoo-estimates-daily, the S&P 500 companies). Yahoo keeps
 * the reported EPS and the consensus on one basis, the figure the release headlines, so the surprise compares like
 * with like. Checks against our own report dates and SEC times: worker/lib/yahoo-consensus.ts.
 */
export interface DeskConsensus {
  /** The UTC day of the look-up. */
  asOf: string;
  /** The latest report, when it is the one in `lastEarnings` (within three days): its EPS and the consensus before it. */
  last: { reported: string; quarterEnd: string; eps: number; consensus: number } | null;
  /** The quarter reported next: the EPS consensus, its range and analysts, where it stood 90 days earlier, and revenue. */
  next: {
    quarterEnd: string;
    eps: number;
    epsLow: number | null;
    epsHigh: number | null;
    analysts: number | null;
    eps90dAgo: number | null;
    revenue: number | null;
    revenueAnalysts: number | null;
  } | null;
}

export interface DeskCompany {
  /** The traded common share (the ticker its stored prices were fetched under). */
  ticker: string;
  /** The ticker in the company registry, which classic pages look up (differs for a few share classes). */
  registryTicker: string;
  cik: number;
  name: string;
  /** GICS sector; "Other" for research companies outside the S&P 500 classification. */
  sector: string;
  industry: string | null;
  /**
   * Where the sector of a Russell 1000 company outside the S&P 500 (`others`) comes from: "sp400" = GICS from the
   * S&P 400 list (industry = GICS sub-industry); "yahoo" = Yahoo's profile mapped to GICS (industry = Yahoo's);
   * "sic" = the SEC industry code mapped to GICS (no industry). Absent for the S&P 500 and research companies (GICS).
   */
  sectorSource?: DeskSectorSource;
  /**
   * The index lists the company is a member of (since 2026-12-08): the S&P 500 from the cached constituents table, the
   * Russell 1000 from the newest quarter of the iShares Russell 1000 fund's N-PORT holdings. Empty for a company we
   * hold that is in neither (a former Russell member still listed, a research company). Absent in older snapshots.
   */
  indexes?: DeskIndex[];
  /** One of the research companies (full filings, events and option features). */
  research: boolean;
  /** Latest stored close and its date (equals the snapshot session unless the series is behind). */
  close: number;
  lastDate: string;
  /**
   * True when the shares have not traded for seven sessions or more: the company has left trading (a closed merger, a
   * delisting). It keeps its last close, that close's date and its history; no next report is projected. Absent
   * otherwise.
   */
  leftTrading?: boolean;
  returns: DeskReturns;
  /** 52-week closing range of the stored series. */
  high52: number | null;
  low52: number | null;
  ma50: number | null;
  ma200: number | null;
  /**
   * Since 2026-12-08 Yang and Zhang's volatility of the last 20 sessions' bars, annualized (worker/lib/volatility.ts;
   * lab set-up vo1): overnight, open-to-close and range moves of each day; during a session it stands on the 20
   * sessions to the previous bar; null where one of the 20 bars is broken. Before: the sample deviation of the last
   * 20 daily log returns of the close.
   */
  vol20: number | null;
  /**
   * Mean dollars traded a day over the last 63 stored sessions (close times volume: Stooq history, Schwab bars after
   * it); null with fewer than 21. The Screener's figure for a company without standard prices (the Russell companies
   * outside the S&P 500). Absent in a snapshot built before 2026-12-05.
   */
  dollarVolume?: number | null;
  /** From the Schwab fundamentals captured with the latest quotes (USD). The pages prefer the filings' earnings per share. */
  marketCap: number | null;
  pe: number | null;
  /**
   * The desk's own. Since 2026-12-08 Welch's slope-winsorised beta with age decay (worker/lib/market-beta.ts; lab
   * set-up be1): the slope of the daily total returns on SPY's over up to 756 sessions to `inputs.betaAsOf`, each
   * day's return bounded between -2 and +4 times SPY's and the newest sessions weighing most (half-life about 90
   * sessions); null with fewer than 200 returns in the newest 252 sessions. From 2026-12-06 to 2026-12-08 it was the
   * plain slope over one year of closes.
   */
  beta: number | null;
  /**
   * Since 2026-12-06 the desk's own, as a fraction: the cash dividends a share with ex-dates in the last twelve months
   * (on today's share basis, from the company's actions file) over the close; null for a company without one.
   */
  dividendYield: number | null;
  epsTtm: number | null;
  /** Latest earnings report date: stored 8-K events for research companies, else Schwab's last earnings date. */
  lastEarnings: string | null;
  /**
   * The first reaction. Timed (the release's session known from the SEC's acceptance time of its 8-K and Yahoo's
   * release time, worker/lib/desk-snapshot.ts reportSession): from the last close before the release to the first close
   * after it. Otherwise the close before the report day to the close of the session after it (1 when only the report
   * day exists).
   */
  lastEarningsReaction: number | null;
  lastEarningsReactionSessions: 1 | 2 | null;
  lastEarningsReactionTimed?: boolean;
  /** The session the last report came in (reportSession); null when not known. */
  lastEarningsSession?: DeskReportSession | null;
  /**
   * Next report date: the company's announced date where Yahoo holds one ("announced"), else projected from the same
   * quarter last year + 52 weeks ("history") or the last report + 13 weeks ("cadence").
   */
  nextEarnings: string | null;
  nextEarningsBasis: "announced" | "history" | "cadence" | null;
  /** The next report's session: announced with the date, else the habit of the last reports when they agree. */
  nextEarningsSession?: { session: DeskReportSession; basis: "announced" | "habit" } | null;
  consensus?: DeskConsensus | null;
  /** Return from the close that ends the reaction window (timed or not) to the latest close, and the sessions it spans. */
  lastEarningsDrift?: number | null;
  lastEarningsDriftSessions?: number | null;
  /** Return from the close a year ago to the close a month ago (the classic 12-minus-1 momentum reading). */
  momentum12m1?: number | null;
  shortInterest?: DeskShortInterest | null;
  /** Form 4 activity of the last 90 days (companies whose Form 4 filings are collected). */
  insiders?: DeskInsiderSummary | null;
  options: DeskOptions | null;
  /** Up to 63 latest closes (about three months), oldest first. */
  spark: number[];
}

export interface DeskSector {
  name: string;
  companies: number;
  marketCap: number;
  /** Market-cap weighted mean of the members' returns (members without a cap or a return are left out). */
  returns: DeskReturns;
  advancers: number;
  decliners: number;
}

export interface DeskBreadth {
  measured: number;
  advancers: number;
  decliners: number;
  unchanged: number;
  medianChange: number | null;
  /** Latest close is the highest (lowest) close of the 52-week window. */
  newHighs: number;
  newLows: number;
  aboveMa50: number;
  withMa50: number;
  aboveMa200: number;
  withMa200: number;
}

export interface DeskBenchmark {
  ticker: string;
  close: number;
  lastDate: string;
  returns: DeskReturns;
  spark: number[];
}

export interface DeskSnapshotInputs {
  priceRows: number;
  priceSeries: number;
  latestPriceDate: string | null;
  schwabQuoteDates: string[];
  fundamentals: number;
  quotes: number;
  optionTickers: number;
  optionsGeneratedAt: string | null;
  earningsEvents: number;
  companiesWithoutPrices: string[];
  /** Registry rows of index members that disagree with the GICS snapshot ("BAC stored as MER-PK"); empty when clean. */
  registryIssues?: string[];
  /** Companies with a Yahoo look-up of the last four days, and the newest look-up's day. */
  consensusLookups?: number;
  consensusAsOf?: string | null;
  /**
   * The last session of the daily returns the betas are measured on (the returns file is rebuilt weekly, after the
   * Russell panel); null when the file was not readable, and then no company has a beta. Absent before 2026-12-08.
   */
  betaAsOf?: string | null;
  /** Companies of the snapshot with a beta (both lists). */
  betas?: number;
}

/** During a session: the intraday prices (every five minutes) used as the session's provisional closes. */
export interface DeskLive {
  session: string;
  /** The latest regular-session trade among the quotes: the prices are "as of" this moment. */
  asOf: string;
  capturedAt: string;
  /** Series that received a live price. */
  quotes: number;
}

export interface DeskSnapshot {
  schemaVersion: typeof DESK_SNAPSHOT_SCHEMA_VERSION;
  generatedAt: string;
  codeVersion: string;
  /** Latest session that at least half of the series have reached. */
  session: string;
  previousSession: string | null;
  /** Present while the session's prices are live (provisional); null or absent once the official closes are stored. */
  live?: DeskLive | null;
  inputs: DeskSnapshotInputs;
  benchmark: DeskBenchmark | null;
  breadth: DeskBreadth;
  sectors: DeskSector[];
  companies: DeskCompany[];
  /**
   * The Russell 1000 companies outside the S&P 500 list (since 2026-12-01; members and former members still listed),
   * built from the Russell standards. Since 2026-12-08 every view reads both lists and filters them by `indexes`
   * (`views` for breadth and sectors). Absent in older snapshots.
   */
  others?: DeskCompany[];
  /**
   * Breadth and sectors for each index filter over every company we hold (`companies` and `others`; since
   * 2026-12-08). The top-level `breadth` and `sectors` stay those of `companies` for older readers.
   */
  views?: Record<DeskIndexFilter, DeskIndexView>;
  indexSources?: Record<DeskIndex, DeskIndexSource>;
}

/** The market view of one index filter. */
export interface DeskIndexView {
  companies: number;
  breadth: DeskBreadth;
  sectors: DeskSector[];
}
