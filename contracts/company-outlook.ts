/**
 * The company outlook file (design: docs/desk/COMPANY_OUTLOOK.md): every thesis of a company's file with its reading
 * through time and its test at this company. Built by the lab (src/outlook/build_outlook.py) into
 * D:/research/alpha-engine/outlook/o1/<TICKER>.json; scripts/build-desk-outlook.mts checks it and copies it to
 * worker/.runs/desk-outlook/<cik>.json; the desk serves it to the owner only (desk.companyOutlook).
 */
export const COMPANY_OUTLOOK_SCHEMA_VERSION = 1;

export const OUTLOOK_STAGES = ["world", "business", "results", "market"] as const;
export type OutlookStage = (typeof OUTLOOK_STAGES)[number];
/** For the next report (+1), against it (-1), or neither (0), by the thesis's stated direction. */
export type OutlookSign = -1 | 0 | 1;
export type OutlookStatus = "tested" | "reading" | "todo" | "context" | "at report";

/** One observation of a thesis: what was known on `at` about the quarter ending `end`. */
export interface OutlookEntry {
  /** The fiscal quarter the observation speaks to (its report was still ahead on `at`). */
  end: string;
  /** The day the observation was public. */
  at: string;
  value: number | null;
  sign: OutlookSign;
  /** Its place among the company's earlier values (0..1); null where the kind does not use one or history is short. */
  pct: number | null;
  sentence: string;
  /** The stretch it measures was still running on `at`. */
  provisional?: boolean;
  /** A running reading inside a stretch; only the stretch's last reading counts for the record. */
  interim?: boolean;
  /** Nothing is known yet for this quarter. */
  pending?: boolean;
}

/** The test of a thesis at this company: its observations against one outcome of the same report. */
export interface OutlookRecord {
  target: string;
  targetLabel: string;
  n: number;
  /** Spearman rank correlation; null with too few reports or no variation. */
  rho: number | null;
  /** The control: the same observations moved in time (or dealt at random); `asGood` is the share at least as strong. */
  control: { kind: string; shifts: number; asGood: number } | null;
  verdict: string;
  words?: string;
}

export interface OutlookItem { at: string; title: string; url: string; publisher: string; direction: string | null; unconfirmed: boolean }

export interface OutlookThesis {
  id: string;
  stage: OutlookStage;
  family: string;
  title: string;
  /** The reason: the company's own words (source "10-K" or "release") or our own thesis (source "own"). */
  why: string;
  source: string;
  measuredBy: string;
  /** What it speaks to: "figure", "surprise", "reaction", "before" (the price before the report). */
  speaksTo: string[];
  direction: 1 | -1;
  /** What is missing and what has to be done to get it; null when nothing is. */
  todo: string | null;
  status: OutlookStatus;
  history: OutlookEntry[];
  /** The reading for the quarter now open; null for a thesis with no data. */
  reading: OutlookEntry | null;
  records: OutlookRecord[];
  facts: string[];
  items: OutlookItem[];
  events?: { at: string; items: string[]; accession: string }[];
  /** 1 for the first theses; 2 for a thesis written after the first tests to correct an earlier one. */
  round?: number;
  /** The thesis this one corrects. */
  corrects?: string | null;
  /** The entries of the Research ledger this thesis re-examines at company level. */
  ledger?: string[];
}

/** A tested signal of the Research ledger, re-examined: what the broad test asked, what it could not see, the question
 * asked of one company instead, and the company theses that ask it. */
export interface OutlookLedgerEntry { id: string; title: string; broad: string; blind: string; corrected: string; theses: string[] }

/** One published quarter with the outcomes the theses are tested against. */
export interface OutlookReport {
  end: string;
  /** First publication, Eastern time. */
  pub: string;
  /** The reaction session. */
  R: string | null;
  revenue: number | null;
  revQoq: number | null;
  revYoy: number | null;
  gm: number | null;
  guidedRevenue: number | null;
  /** Revenue against the guided midpoint. */
  landing: number | null;
  /** The next quarter's guided revenue against this quarter's. */
  guidedGrowth: number | null;
  estimate: number | null;
  reported: number | null;
  reportedFrom: string | null;
  /** (Reported less estimated EPS) over the price before the report. */
  surprise: number | null;
  /** The report session's total return less the S&P 500 fund's. */
  reaction: number | null;
  /** The same, over the stretch from the previous report to the day before this one. */
  before: number | null;
  gmChg?: number | null;
  absReaction?: number | null;
  /** The first segment's share of revenue and its growth on the year, from the release's segment lines. */
  dcShare?: number | null;
  dcYoy?: number | null;
  /** The Client segment's revenue growth on the year, where the release prints that line. */
  clientYoy?: number | null;
  /** The move the options priced for the report (straddle over the close), and the move made against it. */
  impliedMove?: number | null;
  moveRatio?: number | null;
}

/** How a set of the engine's forecasts did (lab engine_note.score). The miss is the mean squared gap between the
 * forecast and what happened: a coin scores 0.25, lower is better. */
export interface OutlookForecastScore {
  n: number;
  rose?: number;
  roseShare?: number;
  /** Forecasts away from exactly one half, and how many of them pointed the way the stock went. */
  pointed?: number;
  right?: number;
  rightShare?: number | null;
  miss?: number;
  missCoin?: number;
  /** The miss of always saying the training stretch's share of rises. */
  missBase?: number;
  base?: number;
  /** Forecasts ten points or more away from one half, and how many went that way. */
  lean?: { n: number; right: number };
}

export interface OutlookForecastRecord {
  /** One forecast per test quarter, made at its opening point (the first session after the report before). */
  opening: OutlookForecastScore;
  /** Every case of the test quarters (the opening point and every fifth session), each quarter weighing one. */
  weekly: OutlookForecastScore;
  /** The same walk with all votes moved together in time: the share of such shifts that do at least as well. */
  control: { shifts: number; asGood: number | null; median?: number };
  /** The record in words, by the rule's own wording. */
  standing: string;
}

/** One quarter the engine forecast: its stretch, the forecast at its opening point, and what followed. */
export interface OutlookForecastQuarter {
  end: string;
  /** The opening point: the first session after the day the report before was published. */
  open: string;
  /** The last session before the quarter's own report. */
  last: string;
  /** The session whose close answers the forecast (projected for the open quarter). */
  target: string;
  /** A test quarter (the open quarter is not one: it has no outcome yet). */
  test: boolean;
  opening: { at: string; p: number; p2: number | null; iv: number | null; ivSource: string | null; close: number; voters: number } | null;
  /** Whether the close after the report was above the opening point's close, and by how much. */
  rose: boolean | null;
  change: number | null;
  /** Where that close fell against the opening bell. */
  inInner?: boolean;
  inOuter?: boolean;
  target2?: string;
  rose2?: boolean;
}

/** One voter of the engine with the counts in force: e+ is the share of the falls before which it said up, e- the
 * share of the rises before which it said down (the owner's note), over `fell` and `rose` quarters of weight. */
export interface OutlookForecastVoter {
  id: string;
  family: string;
  vote: -1 | 0 | 1;
  ePlus: number;
  eMinus: number;
  fell: number;
  rose: number;
  /** 1 - e+ - e-: above zero the record backs the voter's own statement, below zero it runs against it. */
  skill: number;
  /** What the vote does to the forecast now, in log-odds (already divided by k). */
  push: number;
  /** 1 + the squared dependence on the other voters voting now: a copy of another voter counts half. */
  k: number;
  /** Over the test cases in which it voted: how often its push pointed the way the stock went. */
  tested: { votes: number; right: number };
}

/** The probability engine of the outlook (lab src/outlook/engine_note.py; the rule is fixed before its first run):
 * every signal's vote brought to one number, the chance that the stock closes higher after the next report. */
export interface OutlookForecast {
  rule: string;
  split: { quarters: number; train: number; test: number; trainFrom: string; trainTo: string; testFrom: string; trainRose: number; cases: number; testCases: number };
  /** The forecast with everything known today, from the last close to the projected close after the next report. The
   * bell's width `sd` is the options' own; `middle`, `inner` and `outer` are returns against the last close. */
  now: {
    at: string; priceDay: string; close: number; target: string; targetBasis: string; days: number;
    p: number; p2: number | null; iv: number | null; ivSource: string | null; sd: number | null;
    middle: number | null; inner: [number, number] | null; outer: [number, number] | null;
    voters: number; families: { family: string; push: number; voting: number }[];
  } | null;
  quarters: OutlookForecastQuarter[];
  /** Every session of the test quarters and of the open one, by column: the forecast, the second reach (the report
   * after next), the volatility behind the bell, the close on today's share basis, and per family the push of its
   * voters (log-odds) and how many of them voted. */
  series: { dates: string[]; quarter: string[]; p: number[]; p2: (number | null)[]; iv: (number | null)[]; close: number[]; push: Record<string, number[]>; voting: Record<string, number[]> };
  voters: OutlookForecastVoter[];
  /** The counts in force in each forecast quarter, per voter: [e+, e-, quarters of falls, quarters of rises]. */
  counts: { end: string; from: string; voters: Record<string, [number, number, number, number]> }[];
  record: OutlookForecastRecord & {
    /** The same for the report after next. */
    reach2: OutlookForecastRecord;
    /** The same without the fundamentals engine's vote. */
    withoutFundamentals?: OutlookForecastRecord;
    /** The share of the test cases whose close after the report fell inside the half band and the 8-in-10 band; the
     * `plain` pair is the same bell without the lean. */
    bands: { cases: number; fromOptions: number; inner: number | null; outer: number | null; plainInner: number | null; plainOuter: number | null };
  };
  families: string[];
  settings: { p0: number; step: number; trainShare: number; minCommon: number; lean: number; inner: number; outer: number; staleIv: number };
}

export interface CompanyOutlook {
  schemaVersion: number;
  cik: number;
  ticker: string;
  name: string;
  builtAt: string;
  /** The build day; each reading carries its own date. */
  asOf: string;
  /** The day the theses were written (before any test). */
  written: string;
  /** The day the corrected theses of round two were written (before their tests). */
  written2?: string | null;
  /** Segment revenue of each quarter, read from the release and checked to add up to reported revenue. */
  segmentSeries?: { end: string; values: Record<string, number> }[];
  ledger?: OutlookLedgerEntry[];
  sources: Record<string, { label: string; accession: string }>;
  segments: { name: string; share2025: number; shareLastQuarter: number }[];
  notHeld: { what: string; toDo: string }[];
  period: {
    quarterEnd: string;
    nextReport: string | null;
    nextReportBasis: string | null;
    lastReport: string;
    guidedRevenue: number | null;
    guidedMargin: number | null;
    consensusEps: number | null;
    beats: { above: number; of: number };
    options: string | null;
  };
  reports: OutlookReport[];
  theses: OutlookThesis[];
  /** The probability engine's forecast; null where the company has too few quarters for the rule. */
  forecast?: OutlookForecast | null;
  ahead: { date: string; kind: string; label: string; projected: boolean }[];
  families: { family: string; label: string }[];
  notes: string[];
}
