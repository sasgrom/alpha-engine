/**
 * The forecast script of one company on the desk (lab src/engine2/figures/forecast_scripts.py, set-up ib2, files under
 * <figures>/desk/<build>/): the estimate of the next quarter's revenue, net income and EPS, and everything behind it:
 * - the start: the company's guidance times its usual landing, or the record of its own earlier quarters;
 * - the calls: what each group of inputs adds (outside measures of the business, other companies' reports of the same
 *   quarter, insiders, short sales, funds, the share's own move), each at the weight it has earned on this company;
 * - the company's own record: how close the earlier estimates came to the reported figures.
 * Revenue is counted as log growth over the year-ago quarter as it stood on the day of the estimate, so that the miss
 * of the growth is the miss of the dollar figure; the margin as net income to common over revenue; the surprise as
 * (reported EPS - consensus) / price.
 * Schema 2 (set-up ib2 as amended after its first run): revenue held against the dollar figure, a landing in dollars,
 * the stated midpoint as the start before four landings, no margin where net income is not a share of revenue.
 */
export const DESK_FORECAST_SCRIPT_SCHEMA_VERSION = 2;

export type ForecastCallKey = "measures" | "peers" | "sector" | "insiders" | "short" | "funds" | "share";
/** trained: at least 8 earlier calls whose own record stands apart from chance; on trial: shown, without weight. */
export type ForecastBasis = "trained" | "on trial";
export type ForecastStage = "in the quarter" | "quarter over, not reported" | "reported, figures awaited";
/** guidance: the midpoint times the usual landing; guidance alone: the stated midpoint, before four landings. */
export type ForecastStartKind = "guidance" | "guidance alone" | "record";

export interface ForecastCall {
  key: ForecastCallKey;
  /** The input's reading; none for the book, whose measures carry their own readings. */
  reading: number | null;
  /** Peers and sector: how many companies' reports of the quarter the reading stands on. */
  companies: number | null;
  /** What the inputs add to the record at full strength, in the figure's own unit; none when no call can be made. */
  value: number | null;
  weight: number | null;
  /** Earlier calls of this kind on this company. */
  weightQuarters: number;
  /** t of the call's own record (what the start missed on the call); none before 8 earlier calls. */
  evidence: number | null;
  /** Earlier quarters that hold the inputs, for the fit of the call. */
  fitQuarters: number;
  basis: ForecastBasis;
  /** weight x value: what the call adds to the estimate. */
  moves: number | null;
  /** The book's measures not yet published for the quarter. */
  waiting: string[];
}

export interface ForecastFigure {
  /** The figure on the company's own earlier figures. */
  record: number | null;
  start: number | null;
  startKind: ForecastStartKind | null;
  calls: ForecastCall[];
  /** start + the weighted calls. */
  estimate: number | null;
}

export interface ForecastGuidance {
  /** Dollars. */
  mid: number;
  low: number | null;
  high: number | null;
  givenOn: string;
  yearAgo: number;
  /** The midpoint as log growth over the year-ago quarter. */
  growth: number | null;
  /** The median of the company's earlier landings (log of the reported revenue over the midpoint); none before 4. */
  landing: number | null;
  landings: number;
  /** Dollars: the midpoint times the usual landing, or the midpoint itself before 4 landings. */
  value: number;
}

export interface ForecastAnalysts {
  quarterEnd: string | null;
  eps: number | null;
  analysts: number | null;
  revenue: number | null;
  revenueAnalysts: number | null;
}

export interface ForecastLive {
  target: {
    start: string;
    end: string;
    report: string | null;
    reportBasis: string | null;
    /** The estimate reads what was public before this day: today, or the day of the quarter's release. */
    asOf: string;
    /** The release's publication (ET) when the quarter is out and its filing has not reached the standard. */
    released: string | null;
    stage: ForecastStage;
  };
  guidance: ForecastGuidance | null;
  previous: { end: string; growth: number | null; margin: number | null; revenue: number };
  revenue: ForecastFigure & {
    yearAgo: number | null;
    /** Log: what the last report restated its own year-ago quarter by, where the record's growth is taken on this
     * quarter's year-ago revenue restated the same way (another perimeter or measure since); none when the base is
     * taken as filed. Builds before amendment 12 of the set-up do not hold the two fields. */
    carry?: number | null;
    /** Dollars: `yearAgo` restated by `carry`. */
    yearAgoRestated?: number | null;
    value: number | null;
    /** Log of the script's revenue over the analysts' figure; none without one. */
    apart: number | null;
    /** More than 0.25 apart: a merger, a spin-off or another measure of revenue is likely. */
    farFromAnalysts: boolean;
  };
  /** `unstable`: how many of the last 8 reported quarters had net income above the revenue itself; any such quarter
   * and the company has no margin, net income or EPS estimate. */
  margin: ForecastFigure & { yearAgo: number | null; unstable: number };
  /** The EPS surprise against the consensus; `eps` is the consensus moved by it, given only where the company's own
   * record supports it (`proven`). */
  surprise: ForecastFigure & { eps: number | null; proven: boolean; close: number | null };
  netIncome: number | null;
  /** Reported (GAAP) basis: the net income estimate over the newest reported share count. */
  eps: number | null;
  shares: number | null;
  /** The analysts' consensus for the same quarter (the desk's daily reading); none when theirs is another quarter. */
  analysts: ForecastAnalysts | null;
}

export interface ForecastRecord {
  quarters: number;
  from: string;
  /** Quarters whose start was the company's guidance. */
  guided: number;
  /** Mean absolute miss of the record, the start and the script (revenue: log of reported over estimated revenue,
   * a quarter counted at most 0.40; margin: points of revenue, at most 0.25). */
  missRecord: number;
  missStart: number;
  missScript: number;
  medianRecord: number;
  medianScript: number;
  /** Quarters whose miss was beyond the most a quarter counts. */
  capped: number;
  /** 1 less the script's summed miss over the record's. */
  skill: number | null;
  /** Quarters where the script differs from the record, and the share of them where it was closer. */
  differing: number;
  closer: number | null;
  /** Quarters where a call moved the estimate off the start, the share closer than the start, and the skill. */
  called: number;
  callCloser: number | null;
  callSkill: number | null;
}

export interface ForecastCallRecord {
  quarters: number;
  weight: number;
  closer: number;
  skill: number | null;
}

export interface ForecastPast {
  end: string;
  reported: string;
  actual: number | null;
  record: number | null;
  start: number | null;
  startKind: string | null;
  estimate: number | null;
  /** Revenue only, dollars: the first reported figure and the script's, the start's and the record's estimate of it. */
  revenue?: number;
  revenueEstimate?: number;
  revenueStart?: number | null;
  revenueRecord?: number | null;
}

export interface ForecastHistory {
  record: (ForecastRecord & { verdict: string }) | null;
  atStart: ForecastRecord | null;
  atQuarterEnd: ForecastRecord | null;
  calls: Record<ForecastCallKey, ForecastCallRecord | null>;
  past: ForecastPast[];
}

export interface ForecastMeasure {
  key: string;
  label: string;
  source: string;
  acts: "revenue" | "earnings";
  why: string;
  /** How the reading is counted against a year earlier: log growth, or a difference in points (rates and spreads). */
  form?: "log" | "diff";
  /** Days from the end of a period to the day the measure is first usable (median). */
  lagDays: number | null;
  /** The measure alone on top of the record, on this company. */
  alone: { quarters: number; skill: number | null; closer: number } | null;
  /** Fitted effect of the measure on the figure it acts on, and its usual reading. */
  effect: number | null;
  usual: number | null;
  /** Its growth for the target quarter as known so far. */
  reading: number | null;
  known: { have: number; of: number; unit: "months" | "days" | "count" } | null;
}

export interface ForecastMoney {
  key: "insiders" | "short" | "funds" | "share";
  reading: number | null;
  detail: Record<string, string | number | null> | null;
  /** Earlier quarters that hold a reading. */
  history: number;
}

export interface ForecastConsensusRecord {
  releases: number;
  from: string;
  /** Share of releases above the consensus. */
  above: number;
  missConsensus: number;
  missRecord: number;
  missScript: number;
  closerThanConsensus: number;
  recordCloserThanConsensus: number;
}

export interface DeskForecastScript {
  schemaVersion: number;
  setup: string;
  asOf: string;
  builtAt: string;
  cik: number;
  ticker: string;
  /** The kind of business whose outside measures the company takes; none outside the books. */
  book: string | null;
  sector: string | null;
  industry: string | null;
  /** Reported quarters the script stands on. */
  quarters: number;
  firstQuarter: string | null;
  lastQuarter: string | null;
  measures: ForecastMeasure[];
  leftOut: { label: string; why: string }[];
  money: ForecastMoney[];
  /** None when the standard lacks the quarters a target needs. */
  live: ForecastLive | null;
  history: { rev: ForecastHistory; mar: ForecastHistory };
  /** Net income: the miss in points of the quarter's revenue. */
  net: { quarters: number; missRecord: number; missScript: number; skill: number | null; differing: number; closer: number | null } | null;
  consensus: {
    record: ForecastConsensusRecord | null;
    calls: Record<ForecastCallKey, ForecastCallRecord | null>;
    /** EPS in dollars on the analysts' basis. */
    past: { end: string; reported: string; analysts: number | null; actual: number | null; script: number | null }[];
  };
}
