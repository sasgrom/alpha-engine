/**
 * The forecast script of one company on the desk (lab src/engine2/figures/forecast_scripts.py, set-up ib2, files under
 * <figures>/desk/<build>/): the estimate of the next quarter's revenue, net income and EPS, and everything behind it:
 * - the start: the company's guidance times its usual landing, another statement of the quarter or of the year
 *   (section 13 of the set-up), or the record of its own earlier quarters;
 * - the calls: what each group of inputs adds (outside measures of the business, other companies' reports of the same
 *   quarter, insiders, short sales, funds, the share's own move), each at the weight it has earned on this company;
 * - the company's own record: how close the earlier estimates came to the reported figures.
 * Revenue is counted as log growth over the year-ago quarter as it stood on the day of the estimate, so that the miss
 * of the growth is the miss of the dollar figure; the margin as net income to common over revenue; the surprise as
 * (reported EPS - consensus) / price.
 * Schema 2 (set-up ib2 as amended after its first run): revenue held against the dollar figure, a landing in dollars,
 * the stated midpoint as the start before four landings, no margin where net income is not a share of revenue.
 * Section 13 of the set-up adds, without a new schema: the start kinds of a statement of the quarter's growth, of the
 * year's revenue and of the year's growth, `live.statements`, and the count `stated` on a record.
 * Section 15 adds, again without a new schema: the margin's start kinds of a statement of EPS (the quarter's, the
 * fiscal year's at its last quarter, the quarter's on the company's own basis) and `live.earnings`.
 * Section 15.3 puts share counts on one share basis: a count stands on the basis of the day it was first filed and is
 * brought, by the price standards' split index, to the basis of the day a statement of EPS was given, and for the
 * script's own EPS to the basis of the day of the estimate (`sharesFiled`, `live.splitIndex`).
 * Section 17 adds, again without a new schema, two more figures as shares of revenue: the gross margin and the
 * operating margin (`live.grossMargin`, `live.operatingMargin`, gross profit and operating income in dollars, their
 * histories `gm` and `om`), each started from what the company says of it where a class of its statements is in use.
 */
export const DESK_FORECAST_SCRIPT_SCHEMA_VERSION = 2;

export type ForecastCallKey = "measures" | "peers" | "sector" | "insiders" | "short" | "funds" | "share";
/** trained: at least 8 earlier calls whose own record stands apart from chance; on trial: shown, without weight. */
export type ForecastBasis = "trained" | "on trial";
export type ForecastStage = "in the quarter" | "quarter over, not reported" | "reported, figures awaited";
/** guidance: the midpoint times the usual landing; guidance alone: the stated midpoint, before four landings.
 * quarter growth, year, year growth: the figure another statement of the company gives for the quarter (its stated
 * growth; its year's revenue or growth less the quarters reported), times its usual landing; with "alone", as stated.
 * eps, year eps, own eps (the margin only): the net income a statement of EPS gives for the quarter, as a share of the
 * revenue the script starts from, with its usual landing; with "alone", as stated.
 * quarter before (section 20): without a statement in use and without the company's own record, the quarter before's
 * own figure carried on (its growth over its year-ago quarter; its margin). pooled record (section 19): the record's
 * model fit on every company's quarters; judged and not in use, so no estimate starts from it. */
export type ForecastStartKind =
  | "guidance" | "guidance alone"
  | "quarter growth" | "quarter growth alone"
  | "year" | "year alone"
  | "year growth" | "year growth alone"
  | "eps" | "eps alone"
  | "year eps" | "year eps alone"
  | "own eps" | "own eps alone"
  | ForecastStatedStart
  | "record"
  | "quarter before"
  | "pooled record";

/** The gross and operating margin's start kinds made from what the company says of them (set-up ib2, section 17): the
 * margin a statement gives for the quarter with its usual landing; with "alone", as stated. "own": on the company's
 * own basis; "year": the year's figure less its three quarters reported; "income": operating income in dollars. */
export type ForecastStatedStart =
  | "gross margin" | "gross margin alone" | "year gross margin" | "year gross margin alone" | "own gross margin" | "own gross margin alone"
  | "operating margin" | "operating margin alone" | "operating income" | "operating income alone"
  | "year operating margin" | "year operating margin alone" | "year operating income" | "year operating income alone"
  | "own operating margin" | "own operating margin alone" | "own operating income" | "own operating income alone";

/** qg: the quarter's growth; yd: the fiscal year's revenue in dollars; yg: the fiscal year's growth. */
export type ForecastStatementKind = "qg" | "yd" | "yg";

/** What else the company says of the quarter's revenue (set-up ib2, section 13), and the figure it gives. */
export interface ForecastStatement {
  kind: ForecastStatementKind;
  /** Whose landings it is read with: "qg", or the year's kind with "last" (the year's last quarter) or "earlier". */
  place: string;
  /** The place with "landed" (a usual landing) or "stated" (before four landings). */
  class: string;
  /** The start of the quarter: its class is in use and no guidance of the quarter in dollars stands before it. */
  inUse: boolean;
  /** Whether statements of this class start a quarter at all (the judgement of section 13.2): a year with several
   * quarters left was no closer than the record, but for the year in dollars before a company's fourth landing. */
  classInUse?: boolean;
  /** As stated: growth as a fraction, a year in dollars. */
  mid: number;
  low: number | null;
  high: number | null;
  givenOn: string;
  /** Dollars: the quarter's revenue the statement gives, before any landing. */
  fig: number;
  /** `fig` as log growth over the year-ago quarter as it stood on the day. */
  growth: number | null;
  /** The median of the company's earlier landings of the place (log of the reported revenue over the figure); none
   * before 4. */
  landing: number | null;
  landings: number;
  /** Dollars: the figure times its usual landing, or the figure itself before 4 landings; none when the company is
   * not read in the place. */
  value: number | null;
  /** How many earlier figures of the place landed beyond 0.40 where they outnumber those within: the company's
   * statements speak of another measure than its filed revenue, and are not read. */
  refused?: number;
  /** The quarter's growth: the base it is counted on (the year-ago quarter, or the quarter before), that base in
   * dollars, and what the last report restated its own year-ago quarter by (log) where the base takes it. */
  base?: "ago" | "before";
  baseValue?: number;
  carry?: number | null;
  /** A year: how many quarters of the fiscal year come after this one (0 at its last quarter), the year's revenue as
   * stated (for a growth: the year before times one plus the growth), the revenue of its quarters already reported,
   * and the revenue a year earlier of this quarter and of those after it (what is left is shared as they were). */
  after?: number;
  year?: number;
  reported?: number;
  shared?: number;
  /** The year's growth: the revenue of the fiscal year before. */
  prior?: number;
}

/** eq: the quarter's EPS on the GAAP basis; ey: the fiscal year's EPS on the GAAP basis, read at the year's last
 * quarter; ea: the quarter's EPS on another basis (the company's own measure). */
export type ForecastEarningKind = "eq" | "ey" | "ea";

/** What the company says of its EPS for the quarter (set-up ib2, section 15), and the net income it gives. */
export interface ForecastEarning {
  kind: ForecastEarningKind;
  /** The kind with "landed" (a usual landing) or "stated" (before four landings). */
  class: string;
  /** The margin's start: its class is in use and no statement before it in the order eq, ey, ea is. */
  inUse: boolean;
  /** Whether statements of this class start a margin at all (the judgement of section 15.1): the company's own
   * measure before four landings was no closer than the record. */
  classInUse: boolean;
  /** Dollars per share: the EPS the release states (the middle where it states the kind more than once). */
  eps: number;
  /** The statement nearest to it: its midpoint and range. */
  mid: number;
  low: number | null;
  high: number | null;
  givenOn: string;
  /** Diluted shares the EPS is taken on: the count of the newest reported quarter (`countOf`, its end), or for a year
   * the mean of the counts of its three quarters reported; each count on the share basis of the day the statement
   * was given. */
  shares: number;
  /** The same count as filed, where a split between its report and the statement moved it (absent otherwise). */
  sharesFiled?: number;
  countOf?: string;
  /** Section 23: true where a count is implied by its quarter's net income to common over its diluted EPS (the
   * standard holds no count of that quarter); for a year, where any of the three is. Absent otherwise. */
  countImplied?: boolean;
  /** A year, dollars: its net income as stated (the EPS on the shares) and that of its three quarters reported. */
  year?: number;
  reported?: number;
  /** Dollars: the quarter's net income to common the statement gives, before any landing. */
  fig: number;
  /** Dollars: the revenue the script starts from on the day; the figure is held as a share of it (`margin`). */
  revenue: number;
  margin: number;
  /** Points of revenue: the median of the company's earlier landings of the kind (the reported margin less the
   * figure's); none before 4. */
  landing: number | null;
  landings: number;
  /** The margin with its usual landing, or as stated before 4 landings; none when the company is not read in the
   * kind. */
  value: number | null;
  /** How many earlier figures of the kind landed beyond 0.25 of revenue where they outnumber those within: the
   * company's statements do not speak of its reported net income, and are not read. */
  refused?: number;
}

/** Gross margin: gq the quarter's (GAAP), gy the fiscal year's (GAAP, read at its last quarter), ga the quarter's on
 * another basis. Operating margin: oq the quarter's margin (GAAP), oi the quarter's operating income in dollars
 * (GAAP), oy and oz the year's margin and operating income (GAAP, at its last quarter), oa and ob the quarter's margin
 * and operating income on another basis. A change in points (section 18): gc and gd the quarter's gross margin
 * against its base quarter (GAAP; another basis), gx and ge the year's against the year before (at its last quarter);
 * oc, od, ox and oe the same of the operating margin. */
export type ForecastStatedKind =
  | "gq" | "gy" | "ga" | "oq" | "oi" | "oy" | "oz" | "oa" | "ob"
  | "gc" | "gx" | "gd" | "ge" | "oc" | "ox" | "od" | "oe";

/** What the company says of the quarter's gross or operating margin (set-up ib2, section 17), and the margin it gives. */
export interface ForecastStated {
  kind: ForecastStatedKind;
  /** The kind with "landed" (a usual landing) or "stated" (before four landings). */
  class: string;
  /** The figure's start: its class is in use and no statement before it in the order of the kinds is. */
  inUse: boolean;
  /** Whether statements of this class start a figure at all (the judgement of section 17). */
  classInUse: boolean;
  /** As stated: a margin as a fraction, operating income in dollars. */
  mid: number;
  low: number | null;
  high: number | null;
  givenOn: string;
  /** Dollars: the revenue the script starts from on the day; operating income is held as a share of it. */
  revenue: number;
  /** The quarter's margin the statement gives, before any landing. */
  margin: number;
  /** Operating income in dollars (oi, ob): the stated figure read. */
  dollars?: number;
  /** A year: its line (the stated margin times the year's revenue, or the stated operating income), the line of its
   * three quarters reported, and the year's revenue (the three quarters' and the revenue the script starts from). */
  year?: number;
  reported?: number;
  yearRevenue?: number;
  /** A change in points (section 18), as a fraction of revenue: the change read, the base it stands on ("ago" the
   * year-ago quarter, "before" the quarter before, "year" the year before), the base's last quarter end and its
   * margin as first reported. */
  change?: number;
  base?: "ago" | "before" | "year";
  baseEnd?: string;
  baseMargin?: number;
  /** Points of revenue: the median of the company's earlier landings of the kind (the reported margin less the
   * statement's); none before 4. */
  landing: number | null;
  landings: number;
  /** The margin with its usual landing, or as stated before 4 landings; none when the company is not read in the kind. */
  value: number | null;
  /** How many earlier figures of the kind landed beyond 0.25 of revenue where they outnumber those within. */
  refused?: number;
}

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
  /** Section 19: the record's model fit on every company's quarters (shown, starts nothing); absent in builds before it. */
  pooled?: number | null;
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

/** The quarter before the target: what the record reads of it. */
export interface ForecastPrevious {
  end: string;
  growth: number | null;
  margin: number | null;
  revenue: number;
  /** Where its figures come from: its filing in the standard fundamentals, or, while that filing is awaited, its
   * release (set-up ib2, section 16.2). Builds before section 16 do not hold the field: their figures are filed. */
  from?: "filing" | "release";
  /** With `from` "release": when the release was accepted (ET), the period end it names, net income to common (the
   * release's net income less the quarter before's gap to it) and diluted EPS, and whether the growth inherited the
   * restatement of the quarter before. */
  published?: string;
  releasePeriodEnd?: string;
  netIncome?: number | null;
  eps?: number | null;
  inherited?: boolean;
  /** Its gross and operating margin as first filed (section 17); none from a release, which holds neither line. */
  grossMargin?: number | null;
  operatingMargin?: number | null;
}

/** The gross or operating margin of the quarter (set-up ib2, section 17). `unstable`: how many of the last 8 reported
 * quarters had the line above the revenue itself, either way, where that stops the figure (two or more since section
 * 21; any one before), else 0. `beyond`: how many, whether or not it stops the figure; none in a build before section
 * 21. Such a quarter is not read as an input of the record (section 21). */
export type ForecastLine = ForecastFigure & { yearAgo: number | null; unstable: number; beyond?: number; statements: ForecastStated[] };

/** Gross profit or operating income in dollars on the eve: the margin estimate on the revenue estimate, the miss in
 * points of the quarter's revenue (section 17). */
export interface ForecastLineRecord {
  quarters: number;
  missRecord: number;
  missScript: number;
  medianRecord: number;
  medianScript: number;
  skill: number | null;
  differing: number;
  closer: number | null;
}

export interface ForecastLive {
  target: {
    start: string;
    end: string;
    report: string | null;
    reportBasis: string | null;
    /** The day of the estimate: today, or the day of the quarter's release while its figures are awaited. The estimate
     * of a release day reads what was public before it; since set-up ib2 section 16 the estimate of today also reads
     * what was usable on the day itself. */
    asOf: string;
    /** The release's publication (ET) when the quarter is out and its filing has not reached the standard. */
    released: string | null;
    stage: ForecastStage;
  };
  guidance: ForecastGuidance | null;
  /** In the order they are the start after the quarter in dollars. Builds before section 13 do not hold the field. */
  statements?: ForecastStatement[];
  /** What the company says of the quarter's EPS, in the order it is the margin's start. Builds before section 15 do
   * not hold the field. */
  earnings?: ForecastEarning[];
  previous: ForecastPrevious;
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
  /** `unstable`: how many of the last 8 reported quarters had net income above the revenue itself, where that stops
   * the margin, net income and EPS (two or more since set-up ib2 section 21; any one before), else 0. `beyond`: how
   * many, whether or not it stops them; none in a build before section 21. */
  margin: ForecastFigure & { yearAgo: number | null; unstable: number; beyond?: number };
  /** The EPS surprise against the consensus; `eps` is the consensus moved by it, given only where the company's own
   * record supports it (`proven`). */
  surprise: ForecastFigure & { eps: number | null; proven: boolean; close: number | null };
  netIncome: number | null;
  /** Reported (GAAP) basis: the net income estimate over the newest reported share count, the count on the share
   * basis of the day of the estimate. */
  eps: number | null;
  shares: number | null;
  /** The end of the quarter the count is of: the newest quarter for which the standard holds a share count, which
   * for a few companies is years old. Then the newest count as filed, where a split since its report moved it; and
   * the cumulative split ratio of the day of the estimate (none without a price file). Builds before section 15.3
   * hold none of the three. */
  sharesOf?: string | null;
  sharesFiled?: number | null;
  splitIndex?: number | null;
  /** Section 23: the count is implied by that quarter's net income to common over its diluted EPS, the standard
   * holding no count of it. Builds before section 23 hold none. */
  sharesImplied?: boolean;
  /** Section 17: the gross and the operating margin, and gross profit and operating income in dollars (the margin's
   * estimate on the revenue's). Builds before section 17 hold none of the four. */
  grossMargin?: ForecastLine;
  operatingMargin?: ForecastLine;
  grossProfit?: number | null;
  operatingIncome?: number | null;
  /** The analysts' consensus for the same quarter (the desk's daily reading); none when theirs is another quarter. */
  analysts: ForecastAnalysts | null;
}

export interface ForecastRecord {
  quarters: number;
  from: string;
  /** Quarters whose start was the company's guidance. */
  guided: number;
  /** Quarters whose start was another statement of the company's (revenue: section 13; the margin: a statement of
   * EPS, section 15); absent in builds before section 13. */
  stated?: number;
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
  /** gm and om: the gross and operating margin (section 17); builds before it do not hold them. */
  history: { rev: ForecastHistory; mar: ForecastHistory; gm?: ForecastHistory; om?: ForecastHistory };
  /** Net income: the miss in points of the quarter's revenue. */
  net: { quarters: number; missRecord: number; missScript: number; skill: number | null; differing: number; closer: number | null } | null;
  /** Gross profit and operating income in dollars (section 17); builds before it do not hold them. */
  grossProfit?: ForecastLineRecord | null;
  operatingIncome?: ForecastLineRecord | null;
  consensus: {
    record: ForecastConsensusRecord | null;
    calls: Record<ForecastCallKey, ForecastCallRecord | null>;
    /** EPS in dollars on the analysts' basis. */
    past: { end: string; reported: string; analysts: number | null; actual: number | null; script: number | null }[];
  };
}
