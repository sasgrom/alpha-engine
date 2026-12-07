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
  /** The day the thesis was written, where that was after the probability engine's first run: until the first
   * quarter that opens after it, the thesis is a candidate and does not vote in the forecast. */
  writtenAt?: string | null;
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
  /**
   * How the guided revenue was given: the level the company printed, or its growth guide read on the revenue of
   * the same quarter a year earlier or of the quarter before (lab growth_guide.py). Absent in files built before
   * 2026-12-07.
   */
  guidedBasis?: "level" | "year" | "quarter" | null;
  /** Revenue against the guided midpoint. */
  landing: number | null;
  /** The next quarter's guided revenue against this quarter's. */
  guidedGrowth: number | null;
  /** The analysts' consensus for the reported figure beside it: both on one basis (design record section 15). */
  estimate: number | null;
  reported: number | null;
  reportedFrom: string | null;
  /** The source of the consensus: one whose own reported figure is the one shown here ("yahoo", "alpha vantage"). */
  estimateFrom?: string | null;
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
  /** The move the options priced for the report (the at-the-money straddle of the first expiry after it, over the
   * close before it; from the option history, and after its end from the archived evening chains), and the move made
   * against it. */
  impliedMove?: number | null;
  moveRatio?: number | null;
  /** The report's own part of that straddle (rule c5, 2026-12-07): the straddle less the ordinary days to its expiry,
   * each at the price the next expiry puts on a day; and the move made against it. Absent where no next expiry prices
   * a day or nothing is left, and in files built before rule c5. Shown, read by no thesis. */
  pricedOwn?: number | null;
  ownRatio?: number | null;
  /** A published report whose 10-Q or 10-K the standard fundamentals do not hold yet (it comes from the release
   * calendar's nightly addendum). Its row has no figure of its own but the revenue its release printed
   * (`revenueFrom` "release"); the theses that read the statements have no reading until the report is filed. */
  unfiled?: boolean;
  revenueFrom?: "release";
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
  opening: { at: string; p: number; p2: number | null; iv: number | null; ivSource: string | null; scale: number | null; bands: number[] | null; close: number; voters: number; readings?: number } | null;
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
  /** The bar: whether the voter's record is stronger than chance gives. `asStrong` is the share of its own time
   * shifts whose skill is as large as its own; it is over the bar at 5% or less, with at least eight quarters of
   * votes. The bar is information: every voter votes (unless `settings.gate` says the bar decides, as in rule n4).
   * Absent in files built before the bar. */
  passes?: boolean;
  asStrong?: number;
  /** A thesis written after the engine's first run: counted and shown, it votes from the first quarter that opens
   * after `written`. Until then `push` is zero and `wouldPush` is what its vote would do beside the others. */
  candidate?: boolean;
  written?: string;
  wouldPush?: number;
}

/** One bell tried over the test cases: how often the close after the report fell inside its half band and its
 * 8-in-10 band (`plain`: the same bell without the engine's lean), and how far the two are from one half and 8 in 10. */
export interface OutlookForecastBell { bell: string; words: string; cases: number; inner: number; outer: number; plainInner: number; plainOuter: number; gap: number; chosen: boolean }

/** The probability engine of the outlook (lab src/outlook/engine_note.py; the rule is fixed before its first run):
 * every signal's vote brought to one number, the chance that the stock closes higher after the next report. */
export interface OutlookForecast {
  rule: string;
  split: { quarters: number; train: number; test: number; trainFrom: string; trainTo: string; testFrom: string; trainRose: number; cases: number; testCases: number };
  /** The bell the page draws: the one of the rule's bells whose bands held closest to what they claim over the test
   * cases. "options": the options' width, the same on both sides, leaning by the engine's number. "own-options" and
   * "own-own": two sides, each as large as the company's own rises and falls have been (`rises` and `falls`: the
   * quarters of each behind it), measured against the day's yardstick: the options' width, or the stock's own
   * volatility over the last 63 sessions. */
  bell: { kind: string; words: string; yard: string; rises: number | null; falls: number | null };
  /** The forecast with everything known today, from the last close to the projected close after the next report.
   * `scale` is the day's yardstick by the year and `sd` the bell's width to the target; `bands` are the bell's five
   * levels (10%, 25%, 50%, 75%, 90%) in widths, for a two-sided bell (null for the options' bell, whose levels follow
   * from `p`); `middle`, `inner` and `outer` are the same as returns against the last close. */
  now: {
    at: string; priceDay: string; close: number; target: string; targetBasis: string; days: number;
    p: number; p2: number | null; iv: number | null; ivSource: string | null; scale: number | null; sd: number | null; bands: number[] | null;
    middle: number | null; inner: [number, number] | null; outer: [number, number] | null;
    /** The signals that vote in the number, of those with a reading today, and what the number would be with only
     * the signals over the bar voting. */
    voters: number; readings?: number; pWithBar?: number | null;
    families: { family: string; push: number; voting: number }[];
  } | null;
  quarters: OutlookForecastQuarter[];
  /** Every session of the test quarters and of the open one, by column: the forecast, the second reach (the report
   * after next), the options' width of the day (`iv`), the yardstick of the bell drawn (`scale`) and, for a two-sided
   * bell, its five levels in widths (`bands`), the close on today's share basis, and per family the push of its
   * voters (log-odds) and how many of them voted. */
  series: { dates: string[]; quarter: string[]; p: number[]; p2: (number | null)[]; iv: (number | null)[]; scale: (number | null)[]; bands: number[][] | null; close: number[]; push: Record<string, number[]>; voting: Record<string, number[]> };
  voters: OutlookForecastVoter[];
  /** The counts in force in each forecast quarter, per voter: [e+, e-, quarters of falls, quarters of rises]; and
   * the voters that were over the bar in it. */
  counts: { end: string; from: string; overBar?: string[]; voters: Record<string, [number, number, number, number]> }[];
  record: OutlookForecastRecord & {
    /** The same for the report after next. */
    reach2: OutlookForecastRecord;
    /** The same without the fundamentals engine's vote. */
    withoutFundamentals?: OutlookForecastRecord;
    /** The same with the bar used as a gate: only the voters over it voting. */
    withBar?: OutlookForecastRecord;
    /** What the record would be with every candidate voting from the start. */
    withCandidates?: OutlookForecastRecord & { voters: string[] };
    /** Each candidate alone voting beside the others: the weekly record. */
    candidates?: { id: string; written: string; weekly: OutlookForecastScore }[];
    /** The bell drawn: the share of the test cases whose close after the report fell inside its half band and its
     * 8-in-10 band; the `plain` pair is the same bell without the lean. */
    bands: { cases: number; fromOptions: number; inner: number | null; outer: number | null; plainInner: number | null; plainOuter: number | null };
    /** Every bell the rule tries, over the same test cases. */
    bells: OutlookForecastBell[];
  };
  families: string[];
  settings: { p0: number; step: number; trainShare: number; minCommon: number; lean: number; inner: number; outer: number; staleIv: number; levels?: number[]; minSide?: number; bar?: number; minRecord?: number; gate?: boolean };
}

/** What analysts expect for the quarter not yet reported, as Yahoo's newest saved look-up holds it (lab
 * outlook_lib.yahoo_trend): the consensus EPS and revenue with their spread and the number of analysts, the EPS
 * consensus as it stood 7 to 90 days before, and how many analysts moved their estimate up and down in 30 days. */
export interface OutlookConsensus {
  at: string; source: string;
  eps: number; epsLow: number | null; epsHigh: number | null; analysts: number | null;
  eps7: number | null; eps30: number | null; eps60: number | null; eps90: number | null; up30: number | null; down30: number | null;
  revenue: number | null; revenueLow: number | null; revenueHigh: number | null; revenueAnalysts: number | null;
}

/** One figure of the report forecast (lab src/outlook/report_forecast.py; the rule is fixed before its run): whether
 * the report lands further above what is expected than the company's usual, and the same as a bell in the figure's
 * own units. The landing of revenue is revenue over the guided midpoint less one; of EPS, reported less consensus
 * over the price. "Usual" is the median of the last `prior` landings. */
export interface OutlookReportFigure {
  key: "revenue" | "eps";
  /** Reports that have the figure, and those of them with an outcome (a usual to set the landing against). */
  held: number;
  quarters: number;
  /** The signals' vote on a landing above the usual, where the company has enough quarters for one. */
  vote: { split: { quarters: number; train: number; test: number; testFrom: string; trainAbove: number }; record: OutlookForecastRecord } | null;
  noVote: string | null;
  /** The bell without a lean, on every report that had one, each built from the reports before it: how many landings
   * fell inside the half band and inside the 8-in-10 band. */
  bands: { reports: number; inner: number; outer: number };
  /** On the test quarters: the bell leaning by the vote at the quarter's opening, beside the bell without it. */
  testBands: { reports: number; inner: number; outer: number; plainInner: number; plainOuter: number } | null;
  /** The report ahead. `base` is what is expected (the guided midpoint; the consensus EPS); `usualFigure` the figure
   * at the usual landing; `p` the vote's number and `share` the share of the last landings above their middle; the
   * bell leans by the vote only where `leans` (its record is ahead of a coin). `levels` are the bell's five levels
   * (10, 25, 50, 75, 90%) as deviations from the usual landing; `middle`, `inner` and `outer` the same in the
   * figure's units (null where `base` is not held). */
  now: {
    end: string; base: number | null; baseFrom: string | null; usual: number | null; usualFigure: number | null;
    p: number | null; share: number | null; levels: number[] | null; bell: "own" | "even" | null; leans: boolean;
    middle: number | null; inner: [number, number] | null; outer: [number, number] | null; price: number | null;
    voting: number; families: { family: string; push: number; voting: number }[];
  };
  /** The last reports with an outcome: what was expected, what came, the landing against its usual (`gap` and
   * `usualGap` in the figure's units), the vote's number at the quarter's opening, and where the landing fell
   * against the bell without a lean. */
  past: { end: string; pub: string; base: number | null; actual: number | null; landing: number | null; usual: number | null; gap: number | null; usualGap: number | null; above: boolean; p: number | null; inInner: boolean | null; inOuter: boolean | null }[];
}
export interface OutlookReportForecast { rule: string; prior: number; minPrior: number; minQuarters: number; figures: OutlookReportFigure[] }

/** How a view's values are written: "pct" is a fraction shown as a percentage, "rate" is already in percent,
 * "number" is shown as it is with one decimal, "count" is a whole number. */
export type OutlookTopicUnit = "pct" | "rate" | "number" | "count";
export interface OutlookTopicLine { kind: "line"; title: string; unit: OutlookTopicUnit; series: { label: string; points: [string, number][] }[]; marks?: { date: string; label: string }[]; reference?: { value: number; label: string }; note?: string | null }
export interface OutlookTopicBars { kind: "bars"; title: string; unit: OutlookTopicUnit; points: [string, number][]; note?: string | null }
export interface OutlookTopicOdds { kind: "odds"; title: string; rows: { label: string; p: number }[]; note?: string | null }
export interface OutlookTopicList { kind: "list"; title: string; items: { at: string; text: string; tag?: string | null; url?: string | null }[]; note?: string | null }
/** `limit` is the value at which a cell takes the full colour; a row may carry its own where the rows of one table differ in size. */
export interface OutlookTopicHeat { kind: "heat"; title: string; unit: OutlookTopicUnit; columns: string[]; rows: { label: string; cells: (number | null)[]; limit?: number }[]; limit: number; note?: string | null }
export interface OutlookTopicFacts { kind: "facts"; title: string; rows: { label: string; value: string; note?: string | null }[]; note?: string | null }
/** A plain table of written cells: a cell a column in every row. */
export interface OutlookTopicTable { kind: "table"; title: string; columns: string[]; rows: { label: string; cells: string[] }[]; note?: string | null }
/** One view of the data behind a topic (a family of signals), as it stands on the build day (lab src/outlook/topics.py). */
export type OutlookTopicView = OutlookTopicLine | OutlookTopicBars | OutlookTopicOdds | OutlookTopicList | OutlookTopicHeat | OutlookTopicFacts | OutlookTopicTable;

/** One run of the engine on the report's figures (lab src/outlook/expected_engine.py; the rule is fixed before its
 * run): A the whole report known in advance (the ceiling), B revenue, gross profit and the multiple known in advance,
 * C the same three from what was public before the day, D the forecast's own signals with those three added. */
export interface OutlookExpectedRun extends OutlookForecastRecord { key: "A" | "B" | "C" | "D"; words: string; voters: number; of: number }
/** Expected fundamentals: the engine's runs on them, today's reading from the three that were knowable, and the
 * expected figures with the ratios and values that follow (`views`, displays only). */
export interface OutlookExpected {
  rule?: string;
  split?: { quarters: number; train: number; test: number; testFrom: string; cases: number; testCases: number };
  /** Quarters whose revenue the company had guided before the quarter opened, in all and among the test quarters. */
  counts?: { guidedQuarters: number; guidedTest: number };
  runs?: OutlookExpectedRun[];
  /** Run C today: the number from the three expected-figure readings alone, and each reading with its record. */
  now?: {
    at: string; end: string; p: number;
    voters: { id: string; label: string; vote: number | null; ePlus: number; eMinus: number; fell: number; rose: number; skill: number; score?: number | null; value?: number | null; push?: number | null; sentence?: string }[];
    expected: { midpoint: number | null; usual: number | null; revenue: number | null; margin: number | null; grossProfit: number | null };
  } | null;
  views?: OutlookTopicView[];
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
    /** The quarter's guide of a narrower measure, where the company guides one in place of its whole revenue
     * (subscription revenue, fee revenue), under the release reading's own name of it. Shown; nothing reads it. */
    guidedOther?: { name: string; value: number } | null;
    /** The consensus EPS for the quarter ahead, and everything the look-up holds beside it. */
    consensusEps: number | null;
    consensus?: OutlookConsensus | null;
    beats: { above: number; of: number };
    options: string | null;
  };
  reports: OutlookReport[];
  theses: OutlookThesis[];
  /** The probability engine's forecast; null where the company has too few quarters for the rule. */
  forecast?: OutlookForecast | null;
  /** The forecast of the report's own figures; null where no figure has a report with an outcome. */
  reportForecast?: OutlookReportForecast | null;
  /** The engine on expected fundamentals, and the expected figures themselves; null where neither can be made. */
  expected?: OutlookExpected | null;
  /** Per family of signals: views of the data its signals read, for the topic's "why". A display; nothing here votes. */
  topics?: Record<string, { views: OutlookTopicView[] }>;
  ahead: { date: string; kind: string; label: string; projected: boolean }[];
  families: { family: string; label: string }[];
  notes: string[];
}
