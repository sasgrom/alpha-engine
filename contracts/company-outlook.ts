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

export interface OutlookStrips {
  /** Week dates, oldest first; the last is the build day. */
  weeks: string[];
  /** Per family: the mean sign of its theses for the quarter then open (-1..1); null where nothing was known. */
  families: { family: string; label: string; values: (number | null)[]; theses: number }[];
}

export type OutlookCallKey = "A" | "B" | "C";

/** The walk-forward record of one call: every past report called in order by the rule, scored by the Brier score
 * (the mean squared gap between the call and what happened; lower is better) against the company's plain rate. */
export interface OutlookCallRecord {
  reports: number;
  brier?: number | null;
  brierStart?: number | null;
  /** The stock's call only: the score of the scenarios before any vote. */
  brierScenarios?: number | null;
  /** 1 less the engine's score over the plain rate's: above zero is better than the plain rate. */
  skill?: number | null;
  /** Past calls that stood ten points or more away from the plain rate, and how many of them leaned the right way. */
  moved?: { n: number; right: number };
  /** The share of time shifts of the theses' readings that score at least as well. */
  control?: { asGood: number | null; moves: number };
}

/** One call of the probability engine for the report ahead (lab src/outlook/engine_call.py). */
export interface OutlookCall {
  key: OutlookCallKey;
  label: string;
  /** The engine's probability; null where the call cannot be made yet. */
  p: number | null;
  /** The company's own rate over its earlier reports, (ups + 1) / (reports + 2). */
  start: number | null;
  /** The stock's call only: what the scenarios give before any vote; null where they cannot be built. */
  chain: number | null;
  /** The votes behind the call, largest first, in log-odds; one vote a family. */
  families: { family: string; label: string; vote: number; theses: { id: string; reading: 1 | -1; vote: number }[] }[];
  record: OutlookCallRecord;
  /** How often the outcome came in the earlier reports that carry it. */
  earlier: { ups: number; of: number };
}

/** A results scenario for the report ahead: its odds from the calls, and how the stock did on the day in the company's
 * earlier reports of that kind. */
export interface OutlookScenario { key: string; label: string; odds: number; ups: number; of: number }

/** The pooling rule judged on many companies with the generic thesis list, each company with its own record
 * (lab src/outlook/engine_breadth.py). */
export interface OutlookCallBreadth {
  ranAt: string;
  companies: number;
  calls: Partial<Record<OutlookCallKey, { companies: number; reports: number; brier?: number; brierPlain?: number; skill?: number; companiesBetter?: number; companiesWorse?: number; signTest?: number | null; verdict: string }>>;
}

export interface OutlookCallBlock {
  /** The rule's version; a rule is committed before its first run. */
  rule: string;
  /** The median of the company's revenue landings against its guided midpoint: what "usual" means in the first call. */
  usualLanding: number | null;
  calls: OutlookCall[];
  scenarios: OutlookScenario[];
  /** The calls the rule made before each past report, with what happened (1 yes, 0 no). */
  past: ({ end: string; pub: string } & Partial<Record<OutlookCallKey, { p: number; start: number; y: 0 | 1 | null }>>)[];
  settings: { minPrior: number; minRecord: number; shrink: number; minScenario: number; moved: number };
  /** The rule's test on the research companies. */
  breadth?: OutlookCallBreadth | null;
  /** The same rule and conditions on the other companies that have EPS consensus (none of them in the first test). */
  breadthOthers?: OutlookCallBreadth | null;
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
  /** The probability engine's calls for the report ahead; absent in files built before it existed. */
  call?: OutlookCallBlock | null;
  strips: OutlookStrips;
  ahead: { date: string; kind: string; label: string; projected: boolean }[];
  families: { family: string; label: string }[];
  notes: string[];
}
