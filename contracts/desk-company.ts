/**
 * Per-company files behind the desk Company page, built from the research standards (never read from the research
 * database at request time): scripts/build-desk-company.mts writes them, api/services/desk-company-files.ts reads them.
 */
export const DESK_COMPANY_SCHEMA_VERSION = 2;

export type DeskStatementName = "income" | "balance" | "cashflow";
export type DeskStatementKind = "flow" | "instant" | "shares" | "perShare";

export interface DeskStatementQuarter {
  /** Fiscal period end, YYYY-MM-DD. */
  end: string;
  fy: number | null;
  fq: number | null;
  /** The company's own report of this quarter: form and filing date; null when the quarter is known only as a comparison figure. */
  form: string | null;
  filed: string | null;
}

/** One reported value: what the company first filed, where it came from, and the latest figure when a later filing changed it. */
export interface DeskStatementCell {
  /** As first reported. */
  value: number;
  /** Filing date of that first report. */
  filed: string;
  /**
   * The XBRL tag the value was read from, or "derived" for a value computed from other lines. "face:…" is debt added
   * from the borrowings lines the balance sheet prints; "tie:ebt" is the company's own pre-tax figure filed under
   * another tag, read where it less tax expense gives the period's income after tax.
   */
  source: string;
  /** The latest filed value and its date, only when it differs from the first report. */
  restated?: { value: number; filed: string };
  /**
   * Set when a share count or per-share figure is out of scale against the company's other share figures (a units
   * slip in the filing, or a figure derived from one). The page names it instead of showing it as a figure, and it
   * enters no fiscal-year or trailing-year figure.
   */
  suspect?: true;
  /**
   * A units slip repaired: the filing gave `asFiled`, a share count in thousands or millions or a per-share figure a
   * hundred or a thousand times off, and `value` is `asFiled` × 10^`power`, the figure the quarter's own figures (its
   * other share counts, net income / earnings per share), the line's neighbouring quarters or a later filing of the
   * same figure agree on. Only one power of ten may fit.
   */
  slip?: { asFiled: number; power: number };
  /**
   * Share counts and per-share figures only, and only when a split came after the filing the figure is from: today's
   * share basis / that filing's. The page multiplies a share count by it and divides a per-share figure by it, so a
   * line reads on one basis; the hover gives the figure as filed.
   */
  factor?: number;
  /**
   * Set on a total debt the standard added up from the debt due within a year alone: the quarter has no debt due after
   * a year in the standard, either because the company has none (Teradyne, Lululemon) or because it files it under a
   * tag the standard does not read (Air Products, Chevron, T-Mobile). The page names it instead of showing it, and the
   * Screener reads no debt from it. Not set where the standard read the filing's balance sheet line by line: the
   * statement then prints no other borrowings line. Absent in a file built before 2026-12-08.
   */
  partial?: true;
}

export interface DeskStatementRow {
  code: string;
  label: string;
  kind: DeskStatementKind;
  /** One cell per quarter of `quarters`, in the same order; null where the company reported nothing. */
  cells: Array<DeskStatementCell | null>;
}

/**
 * A figure for four consecutive quarters (a fiscal year, or the year ending at a quarter): flows are summed, weighted
 * share counts averaged by days, per-share lines summed on one share basis.
 */
export interface DeskStatementSum {
  /** From the figures known when the period's last quarter was first reported. */
  value: number;
  /** The same from the latest filed figures, only when it differs. */
  restated?: number;
  /**
   * Set only when one of the four figures was first filed after the period's own report (a year restated for a
   * spin-off, for example): the date all four were known, and the figures are as known on that date.
   */
  filed?: string;
  /** Per-share lines: true when the figure is net income to common stockholders / the average share count, not a sum of the quarters' figures. */
  ratio?: true;
  /**
   * Share counts and per-share figures only, and only when a split came after the filing the figure is from: today's
   * share basis / that filing's. The page multiplies a share count by it and divides a per-share figure by it, so a
   * line reads on one basis; the hover gives the figure as filed.
   */
  factor?: number;
}

/** One line's sums; lines that are amounts at a date (the balance sheet) are not here: their quarter-end cell is the figure. */
export interface DeskStatementSumRow {
  code: string;
  cells: Array<DeskStatementSum | null>;
}

export interface DeskStatementYear {
  /** Fiscal year end, YYYY-MM-DD. */
  end: string;
  fy: number | null;
  /** Filing date of the annual report. */
  filed: string | null;
  /** Column of the year's last quarter in `quarters`. */
  quarter: number;
}

export interface DeskCompanyStatements {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  cik: number;
  ticker: string;
  name: string;
  /** The standard fundamentals version the file was built from, and that build's own date. */
  standard: string;
  standardGeneratedAt: string;
  builtAt: string;
  /** Oldest first. */
  quarters: DeskStatementQuarter[];
  statements: Record<DeskStatementName, DeskStatementRow[]>;
  /** Fiscal years that end inside `quarters` with an annual report, oldest first. */
  years: DeskStatementYear[];
  /** One cell per entry of `years`. */
  annual: Record<DeskStatementName, DeskStatementSumRow[]>;
  /** The year ending at each quarter: one cell per entry of `quarters`. */
  trailing: Record<DeskStatementName, DeskStatementSumRow[]>;
  /**
   * Quarter ends with no debt figure whose balance sheet the standard read and found no borrowings line on, in a
   * filing that reports no borrowings amount in its notes either. The standard writes no zero for them; the Business
   * economics card counts no debt there and says so. Absent when there is none, and in a file built before the
   * standard's statement-line rule for debt (2026-12-08).
   */
  noBorrowings?: string[];
  /**
   * Quarter ends with no debt figure because it waits: the quarter's filing is not in SEC's data sets yet and the tags
   * did not give the last statement's total, so the standard serves none until the filing's balance sheet is read.
   * Absent when there is none.
   */
  debtWaits?: string[];
}

export interface DeskCompanyIndex {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  standard: string;
  standardGeneratedAt: string;
  /** The guidance standard version, and the last session of the standard prices, the other files were built from. */
  guidanceVersion: string;
  pricesAsOf: string | null;
  builtAt: string;
  /** sha256 over the built company files, in CIK order. */
  contentHash: string;
  /** The 13F standard's build and last quarter, and the insider standard's build and last filing date, behind the holders and insiders files. */
  holdersVersion: string | null;
  holdersPeriod: string | null;
  insidersVersion: string | null;
  insidersAsOf: string | null;
  /** The last filing date of the release calendar behind the filings files. */
  filingsAsOf: string | null;
  companies: Array<{ cik: number; ticker: string; quarters: number; lastQuarter: string | null; rows: number; guidancePeriods: number; actions: boolean; holders: boolean; insiderTrades: number; filings: number }>;
}

/**
 * The measures of the guidance view. Revenue and earnings per share are compared with the reported figures; the others
 * are shown as guided. A measure is written in dollars, dollars a share, or as a share ("share": 0.25 = 25%; margins,
 * the tax rate and revenue growth).
 */
export type DeskGuidanceMetric =
  | "revenue" | "eps" | "revenue_growth" | "gross_margin" | "operating_margin" | "operating_income" | "operating_expenses"
  | "net_income" | "ebitda" | "tax_rate" | "operating_cash_flow" | "free_cash_flow" | "capex";

export const DESK_GUIDANCE_METRICS: Record<DeskGuidanceMetric, { label: string; unit: "usd" | "usd_per_share" | "share"; basis: boolean }> = {
  revenue: { label: "Revenue", unit: "usd", basis: false },
  eps: { label: "EPS", unit: "usd_per_share", basis: true },
  revenue_growth: { label: "Revenue growth", unit: "share", basis: true },
  gross_margin: { label: "Gross margin", unit: "share", basis: true },
  operating_margin: { label: "Operating margin", unit: "share", basis: true },
  operating_income: { label: "Operating income", unit: "usd", basis: true },
  operating_expenses: { label: "Operating expenses", unit: "usd", basis: true },
  net_income: { label: "Net income", unit: "usd", basis: true },
  ebitda: { label: "EBITDA", unit: "usd", basis: false },
  tax_rate: { label: "Tax rate", unit: "share", basis: true },
  operating_cash_flow: { label: "Operating cash flow", unit: "usd", basis: false },
  free_cash_flow: { label: "Free cash flow", unit: "usd", basis: false },
  capex: { label: "Capital spending", unit: "usd", basis: false },
};

/** One statement of guidance for a period, as a release gave it; amounts in dollars (or dollars per share, or a share). */
export interface DeskGuidanceUpdate {
  /** First session the release could be acted on. */
  issued: string;
  low: number | null;
  high: number | null;
  mid: number;
  /** The release's own words for the figure (the statement the midpoint is from), at most 180 characters. */
  quote?: string;
  /** The SEC accession of the filing that carried the release. */
  accession?: string;
  /** Guidance g3: the readers of the release that found the figure (Claude Haiku "haiku", the local GPU reader "local"). */
  readers?: string[];
  /**
   * Per-share figures given before a split: the figures as the release stated them, and the split's ratio (new shares
   * for an old one, the product of every split up to the period's later figures: 4 for a 4-for-1 split, 0.2 for a
   * 1-for-5 reverse split). `low`, `high` and `mid` are then those figures divided by the ratio: on the share basis of
   * the reported figure, or of the period's latest statement while it is not reported. Since 2026-12-06.
   */
  asStated?: { low: number | null; high: number | null; mid: number };
  splitRatio?: number;
  /**
   * The earlier figures this release itself names for the same guidance ("up from between $1.21 and $1.25",
   * "previously $6.75 to $7.15", or a table row that repeats the earlier range), on the same basis as `low`/`high`.
   * `read` is true when they are the figures of the update before this one (the change is then the company's own
   * statement), false when the release names other figures than the desk last read: a changed definition, or a
   * release in between that was not read. Since 2026-12-06.
   */
  earlier?: { low: number | null; high: number | null; mid: number; read: boolean };
}

/** not_compared: a measure other than revenue and earnings per share, shown as guided. */
export type DeskGuidanceNote = "not_reported_yet" | "adjusted_basis" | "not_in_standard" | "other_meaning" | "not_compared";

/** What a company said about one period and one measure, release after release, and what it then reported. */
export interface DeskGuidancePeriod {
  metric: DeskGuidanceMetric;
  /** "unclear" also for the measures whose basis label is noise (revenue, EBITDA, cash flows, capital spending): one series. */
  basis: "gaap" | "non_gaap" | "unclear";
  kind: "Q" | "FY";
  /** Fiscal period end, YYYY-MM-DD (the company's own quarter end where the standard fundamentals have it). */
  periodEnd: string;
  fy: number | null;
  fq: number | null;
  /** Oldest first; a release that repeated the previous figures is counted in `reaffirmed`, not listed. */
  updates: DeskGuidanceUpdate[];
  reaffirmed: number;
  /**
   * The figure as first reported: from the standard fundamentals ("quarter", or "four_quarters" for a fiscal year's
   * revenue and for the other measures the filed statements hold: GAAP margins, income, operating expenses and tax
   * rate, and the cash measures; a ratio is that of the sums), a fiscal year's GAAP earnings per share from the 10-K as first filed ("annual_report", SEC companyfacts),
   * or, for adjusted earnings per share, the figure the earnings release itself printed ("release"; `filed`
   * is then the release's first session). `reader` says who read the release's figure: its reconciliation table
   * ("table": only figures a later release repeated, or from that same row) or, for a quarter the table reader did
   * not read, Claude Haiku's reading of the release ("haiku", the figures standard f1).
   */
  actual: { value: number; filed: string; how: "quarter" | "four_quarters" | "annual_report" | "release"; reader?: "table" | "haiku" } | null;
  /** Why there is nothing to compare with, when `actual` is null. */
  note: DeskGuidanceNote | null;
  /**
   * Releases whose figure for a fiscal year's revenue was left out: below a third of the company's last four reported
   * quarters as known then (a quarter's figure read as the year's, a segment, a run-rate target). Since 2026-12-05.
   * Since 2026-12-06 also a fiscal year's EBITDA that is a part of it: below 15% of the last four quarters' operating
   * income plus D&A, or below half and stated as an increment, a benefit, savings, a run-rate or a quarter's EBITDA.
   */
  offScale?: number;
}

export interface DeskCompanyGuidance {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  cik: number;
  ticker: string;
  /** The guidance standard and the standard fundamentals the file was built from. */
  guidanceVersion: string;
  standard: string;
  /** The versions of the adjusted-earnings readings the file carries figures from ("a8 + f1 20261205T045156Z"). */
  adjustedVersion?: string;
  builtAt: string;
  /** Newest period first. */
  periods: DeskGuidancePeriod[];
}

/** One change of a company's guidance for a period: what a release said, against what stood before it. */
export interface DeskGuidanceChange {
  cik: number;
  ticker: string;
  metric: DeskGuidanceMetric;
  basis: "gaap" | "non_gaap" | "unclear";
  kind: "Q" | "FY";
  periodEnd: string;
  fy: number | null;
  fq: number | null;
  /** First session the release could be acted on. */
  issued: string;
  /** "first": the first figures given for the period; "range": the midpoint stayed and the range moved. */
  what: "first" | "raised" | "cut" | "range";
  before: { low: number | null; high: number | null; mid: number } | null;
  now: { low: number | null; high: number | null; mid: number };
  /**
   * (now.mid - before.mid) / |before.mid|; for a measure written as a share (margins, the tax rate, revenue growth) the
   * difference now.mid - before.mid in points (0.01 = one point). Null for a first statement.
   */
  change: number | null;
  /** The release's own words for the figure, where the statement behind it is known. */
  quote: string | null;
  /** The SEC accession of the filing that carried the release, where the guidance file has it. */
  accession?: string | null;
  /**
   * The release itself names the earlier figures: "same" when they are the ones the desk held (the change is the
   * company's own statement), "other" when they are not; `before` is then the release's own and `held` what the desk
   * last read for the period (null when it had read none). Since 2026-12-06.
   */
  named?: "same" | "other";
  held?: { low: number | null; high: number | null; mid: number } | null;
  /** The earlier per-share figures were stated before a split and are shown divided by this ratio (DeskGuidanceUpdate.splitRatio). */
  splitRatio?: number;
}

/** How a company's reported figures fell against its own last guidance, over the periods of its guidance file. */
export interface DeskGuidanceRecord {
  cik: number;
  ticker: string;
  metric: "revenue" | "eps";
  /** Periods with a reported figure to compare, how many of them came in above the guided midpoint, and the median of (reported - midpoint) / |midpoint|. */
  compared: number;
  above: number;
  median: number;
  /** The same for quarters and for fiscal years apart, each where that kind has at least four periods to compare (files built from 5 December 2026). */
  byKind?: Partial<Record<DeskGuidancePeriod["kind"], { compared: number; above: number; median: number }>>;
}

/** One difference behind the habit: [cik, (reported - midpoint) / |midpoint| rounded to 1e-4, the period's kind (files built from 5 December 2026)]. */
export type DeskGuidanceMiss = [cik: number, miss: number, kind?: DeskGuidancePeriod["kind"]];

/**
 * The newest earnings release the guidance standard read of a company: [cik, the first session it could be acted on,
 * 1 when it gave guidance figures the desk reads, else 0]. Tells a release read without a change from one not read.
 */
export type DeskGuidanceRead = [cik: number, day: string, guided: 0 | 1];

/** Guidance across companies, for the research page: the changes of the last year and each company's record. */
export interface DeskGuidanceMarket {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  guidanceVersion: string;
  standard: string;
  /** The last day a release of the guidance standard could be acted on: the year of changes ends there. */
  asOf: string;
  builtAt: string;
  /** Companies with guidance in the standard. */
  companies: number;
  /** Changes of the 365 days to `asOf`, newest first. */
  changes: DeskGuidanceChange[];
  /** Companies with at least four comparable periods of a measure. */
  records: DeskGuidanceRecord[];
  /** All companies together, periods ending in the three years to `asOf`. */
  habit: Record<"revenue" | "eps", { compared: number; above: number; median: number | null }>;
  /** The differences behind `habit`, so a page can read them for any list of companies and either kind of period. */
  misses?: Record<"revenue" | "eps", DeskGuidanceMiss[]>;
  /** Each company's newest earnings release the standard read, by cik (files built from 10 December 2026). */
  read?: DeskGuidanceRead[];
}

/**
 * One earnings release: the stock's first reaction against the move its options priced on the eve. The priced move
 * is the at-the-money straddle of the first expiry on or after the reaction's last close (interpolated between the
 * strikes either side of the price), over the price, both as quoted at the eve's close (Schwab's chains, captured each evening since 11 November 2026 for the S&P 500 and since
 * 31 October for the research companies).
 */
export interface DeskEarningsMove {
  accession: string;
  /** The release's Eastern date, and its session by the time the SEC accepted the filing. */
  date: string;
  session: "before" | "during" | "after";
  /** The close the reaction runs from (the options' quotes are of that close) and the close it runs to. */
  eve: string;
  end: string;
  /** end close / eve close - 1, on split-adjusted closes. */
  move: number;
  priced: number;
  expiry: string;
  /** Calendar days from the eve to the expiry: the straddle also prices the ordinary days until then. */
  days: number;
  /** The quoted strike nearest the price. */
  strike: number;
  /** The price the options imply at the eve's close (put-call parity), as traded then. */
  spot: number;
}

export interface DeskEarningsMovesSummary {
  reports: number;
  /** Reports whose move was larger than the priced move, either way. */
  above: number;
  /** Median of |move| / priced. */
  medianRatio: number | null;
}

/** One company's releases with a measured move, newest first, and its coming report as the latest chain prices it. */
export interface DeskCompanyEarningsMoves {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  cik: number;
  ticker: string;
  builtAt: string;
  summary: DeskEarningsMovesSummary;
  moves: DeskEarningsMove[];
  upcoming: DeskEarningsPriced | null;
}

/** Every company's latest measured release and its record, for the Earnings page. */
export interface DeskEarningsMovesMarket {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  builtAt: string;
  /** The first session the chains can price, per archive. */
  chainsFrom: string | null;
  companies: Array<{ cik: number; ticker: string; summary: DeskEarningsMovesSummary; latest: DeskEarningsMove }>;
  /** All companies together. */
  all: DeskEarningsMovesSummary;
  /**
   * The reports of the next 30 days: the straddle of the first expiry on or after the report's reaction would end,
   * as the latest evening chain prices it. It also prices every ordinary day until the expiry (`days`).
   */
  upcoming: DeskEarningsPriced[];
}

export interface DeskEarningsPriced {
  cik: number;
  ticker: string;
  /** The report date the desk expects, and the session it comes in when known. */
  report: string;
  session: "before" | "during" | "after" | null;
  /** The close the chain's quotes are of. */
  asOf: string;
  expiry: string;
  days: number;
  priced: number;
  spot: number;
}

/**
 * One earnings release's first reaction and what followed until the next report (scripts/build-earnings-history.mts,
 * worker/lib/earnings-history.ts). Closes are the stored daily closes (Stooq history, Schwab bars after it); the market
 * is SPY over the same closes.
 */
export interface DeskEarningsReaction {
  accession: string;
  /** The release's Eastern date (the SEC's acceptance), and its session (worker/lib/desk-snapshot.ts reportSession); null when not known. */
  date: string;
  session: "before" | "during" | "after" | null;
  /** True when the window runs from the last close before the release to the first close after it; false: the two sessions around the report day. */
  timed: boolean;
  /** The closes the reaction runs from and to. */
  start: string;
  end: string;
  reaction: number;
  /** SPY over the same closes; null when a close is missing. */
  market: number | null;
  /** From the reaction's last close to `driftEnd`: the eve of the next report, or the latest close while that report is ahead. */
  driftEnd: string | null;
  drift: number | null;
  driftMarket: number | null;
  driftSessions: number | null;
  /** True when the drift runs to the next report's eve; false for the latest report (still running). */
  driftComplete: boolean;
  /** The earnings season: the last calendar quarter end before the release ("2026-09-30" for a release in October). */
  season: string;
  /**
   * The analysts' consensus before the report and the reported EPS it is set against (the owner and NDA-accepted
   * reviewers only: the desk router leaves it out for other readers); null or absent when no source holds the report.
   */
  consensus?: DeskEarningsConsensus | null;
}

/**
 * A report's consensus EPS and the reported EPS, on one definition (rule consensus_pair, docs/desk/COMPANY_OUTLOOK.md
 * section 15): a source's consensus is on the release's basis where the source's own reported figure equals one the
 * release printed (its adjusted EPS, else its GAAP EPS) within a cent; Yahoo is asked first, then Alpha Vantage. Where
 * neither source holds a figure the release printed, the pair is one source's own two figures (Alpha Vantage's, else
 * Yahoo's): a difference inside one source is on that source's basis (another definition, or a later split).
 */
export interface DeskEarningsConsensus {
  reported: number;
  consensus: number;
  source: "yahoo" | "alpha_vantage";
  /** The release printed `reported` as its adjusted or its GAAP EPS; null: the source's own pair. */
  basis: "adjusted" | "gaap" | null;
  /** For a source's own pair: the EPS the release printed (adjusted, else GAAP), null when we hold none. */
  releaseEps: number | null;
  /** The other source's consensus where both held the release's figure and the two consensus figures are more than two cents apart. */
  otherConsensus: number | null;
}

export interface DeskEarningsHistorySummary {
  reports: number;
  /** The first report with a reaction. */
  since: string | null;
  /** Median of |reaction|: the company's usual move on a report. */
  medianAbs: number | null;
  rose: number;
  /** Median of reaction − market. */
  medianExcess: number | null;
  /** Median drift against the market to the next report's eve, after a reaction up and after one down (complete drifts only). */
  afterRise: { reports: number; median: number | null };
  afterFall: { reports: number; median: number | null };
  /**
   * The reports with a consensus: how many beat it and missed it (a difference of half a cent or more), and the median
   * first reaction after each (the owner and NDA-accepted reviewers only, like the reactions' consensus).
   */
  consensus?: {
    reports: number;
    beat: number;
    missed: number;
    afterBeat: { reports: number; median: number | null };
    afterMiss: { reports: number; median: number | null };
  } | null;
}

/** One company's earnings releases with their reactions, newest first. */
export interface DeskCompanyEarningsHistory {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  cik: number;
  ticker: string;
  builtAt: string;
  summary: DeskEarningsHistorySummary;
  reactions: DeskEarningsReaction[];
}

/** A group's reports of one season (all of a sector's companies, or all companies). */
export interface DeskEarningsSeasonRow {
  sector: string;
  reports: number;
  medianReaction: number | null;
  medianAbs: number | null;
  rose: number;
  medianExcess: number | null;
  /** Drifts that reached the next report's eve, and their median against the market. */
  drifts: number;
  medianDriftExcess: number | null;
}

/**
 * The lists the seasons are read over (since 2026-12-08 the index lists, which are filters over every company we hold:
 * "r1000" = the Russell 1000's members, the S&P 500 ones included). A file built before then holds "others" (the
 * Russell 1000 members outside the S&P 500) in place of "r1000".
 */
export type DeskEarningsGroup = "all" | "sp500" | "r1000";

export interface DeskEarningsSeason {
  /** The quarter end the season reports on, and the first and last report day in it. */
  season: string;
  first: string;
  last: string;
  /** Per list: every company, the S&P 500's members, the Russell 1000's; "All sectors" first, then each sector. */
  groups: Record<"all" | "sp500", DeskEarningsSeasonRow[]> & Partial<Record<"r1000" | "others", DeskEarningsSeasonRow[]>>;
}

/** Every season's reactions by sector, newest season first, for the Earnings page. */
export interface DeskEarningsSeasons {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  builtAt: string;
  /** The latest close the reactions and drifts read. */
  latestClose: string;
  /** Companies with a measured release, per list (`all` and `r1000` since 2026-12-08; `others` before it). */
  companies: { sp500: number; all?: number; r1000?: number; others?: number };
  seasons: DeskEarningsSeason[];
}

/** A mean over calendar quarters of a within-quarter rank correlation, its t across quarters, and what it counted. */
export interface DeskAnalystLagCorrelation {
  mean: number | null;
  t: number | null;
  quarters: number;
  releases: number;
}

/** L2 of set-up al1: the move before a report against the report's surprise, over three windows and beyond the habit. */
export interface DeskAnalystLagTest {
  x63: DeskAnalystLagCorrelation;
  x126: DeskAnalystLagCorrelation;
  x252: DeskAnalystLagCorrelation;
  beyondHabit: DeskAnalystLagCorrelation;
}

/** L1 of set-up al1: how far, in quarters, the sector's twelve-month move leads a growth series. */
export interface DeskAnalystLagLead {
  /** Rank correlation of the move k quarters before with the growth (k > 0: the price first), and the quarters it used. */
  profile: Array<{ k: number; rho: number | null; pairs: number }>;
  lead: number | null;
  /** 5th and 95th percentile of the lead over the block-bootstrap draws. */
  band: [number, number] | null;
}

export interface DeskAnalystLagQuarter {
  /** "2026-Q3": the calendar quarter of the reports' first sessions. */
  quarter: string;
  /** The sector's median twelve-month total return to the quarter's last session. */
  price12: number | null;
  /** Medians of the year-on-year change of the consensus and of the reported EPS, over the year-ago report's price. */
  consensusGrowth: number | null;
  reportedGrowth: number | null;
  medianSue: number | null;
  releases: number;
}

export interface DeskAnalystLagIndustry {
  industry: string;
  companies: number;
  releases: number;
  test: DeskAnalystLagTest;
}

export interface DeskAnalystLagSector {
  sector: string;
  companies: number;
  releases: number;
  test: DeskAnalystLagTest;
  /** Whether the six-month window meets the pre-registered bar (mean and t). */
  pass: boolean;
  /** Per quarter, the median surprise against the median six-month move: rank correlation across quarters. */
  inTime: { rho: number | null; quarters: number };
  lead: { consensus: DeskAnalystLagLead; reported: DeskAnalystLagLead };
  series: DeskAnalystLagQuarter[];
  industries: DeskAnalystLagIndustry[];
}

/**
 * Set-up al1, analysts and the price by sector (lab docs/findings-analyst-lag-2026-12-11.md; scripts/build-analyst-lag.mts):
 * whether the six-month move before a report predicts its surprise against the consensus inside each sector, and how
 * many quarters the price leads the consensus and the reported figure. For the Earnings page.
 */
export interface DeskAnalystLag {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  setUp: "al1";
  /** When the lab measured, and when the desk file was written. */
  measuredAt: string;
  builtAt: string;
  /** First and last report session read. */
  window: [string, string];
  /** The pre-registered bar of the six-month window. */
  bar: { mean: number; t: number };
  companies: number;
  releases: number;
  /** Every sector-quarter's six-month correlation together, for reference. */
  all: { mean: number | null; t: number | null; quarters: number };
  sectors: DeskAnalystLagSector[];
}

/**
 * A company's implied volatility at its latest session (scripts/build-option-history.mts): the option standard o1's
 * constant-maturity reading (docs/engine/STANDARD_OPTIONS.md), carried past the standard's last session with the same
 * reading of the nightly Schwab chains (worker/lib/option-reading.ts). Annualized fractions.
 */
export interface DeskOptionLatest {
  session: string;
  /** At-the-money implied volatility at 30, 60 and 91 days. */
  iv30: number;
  iv60: number | null;
  iv91: number | null;
  /** 25-delta put minus call implied volatility at 30 days. */
  skew30: number | null;
  /** iv91 − iv30. */
  termSlope: number | null;
  /** Realized volatility of the last 21 daily returns. */
  rv21: number | null;
  putCallOiRatio: number | null;
  /** Where iv30 stands in the year before: (iv30 − low) / (high − low), and the share of the year's readings below it. */
  rank: number | null;
  percentile: number | null;
  low: number | null;
  high: number | null;
  /** Readings in that year (the older years have about three a week). */
  window: number;
  /** iv30 five readings earlier. */
  iv30Before: number | null;
}

/** A company's implied volatility by session since 2019, oldest first (option-history/<cik>.json). */
export interface DeskOptionHistory {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  cik: number;
  ticker: string;
  builtAt: string;
  /** The option standard read and its last session; later sessions come from the nightly chains. */
  standard: { build: string; through: string };
  /** First session read from Schwab's chains; the sessions before it are DoltHub's (vendor IV, about three a week before 2025). */
  schwabFrom: string | null;
  /**
   * Sessions after the standard's DoltHub rows and before Schwab's chains read from DoltHub's chains the desk's way
   * (scripts/build-option-bridge.mts; for the S&P 500, 29 October to 10 November 2026); absent or null without any.
   */
  bridge?: { from: string; through: string; sessions: number } | null;
  sessions: string[];
  iv30: Array<number | null>;
  /** Only from Schwab's chains: DoltHub's chains reach about six weeks out, too short for 91 days. */
  iv91: Array<number | null>;
  skew30: Array<number | null>;
  rv21: Array<number | null>;
  latest: DeskOptionLatest | null;
}

/** Every covered company's latest reading, for the Volatility page (option-market.json). */
export interface DeskOptionMarket {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  builtAt: string;
  session: string;
  standard: { build: string; through: string };
  companies: Array<{ cik: number; ticker: string; latest: DeskOptionLatest }>;
}

/**
 * Every company's FINRA short interest over the settlements the desk keeps (about a year), for the Ownership page
 * (api/services/desk-short-interest-market.ts). The share of shares is shares short over the share count known at
 * the settlement, put on its basis across splits, all classes; null where that count is unknown, the company lists
 * several common classes, or a split's date is not known (worker/lib/finra-short-interest.ts `countOnBasis`).
 */
export interface DeskShortInterestMarket {
  /** Newest settlement read, and when the files were built. */
  asOf: string;
  builtAt: string;
  /** Settlement dates, oldest first. */
  settlements: string[];
  companies: Array<{
    cik: number;
    /** The latest reading's settlement, shares short, share of shares, days to cover and average daily volume. */
    date: string;
    shares: number;
    shareOfShares: number | null;
    daysToCover: number | null;
    averageDailyVolume: number | null;
    /** Share of shares short at each settlement of `settlements`, each on its own settlement's share basis. */
    share: (number | null)[];
  }>;
}

/** Splits, dividends and other distributions from the standard prices, in as-traded amounts. */
export interface DeskCompanyActions {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  cik: number;
  ticker: string;
  /** Last session in the standard prices and its as-traded close. */
  pricesAsOf: string;
  lastClose: number;
  /** Newest first. A split of 4 means four shares for one; below 1 is a reverse split. */
  splits: Array<{ date: string; ratio: number }>;
  /** Spin-offs and special distributions, as the factor the price was adjusted by. Newest first. */
  distributions: Array<{ date: string; factor: number }>;
  /** Cash dividends by ex-date, in dollars per share as paid then. Newest first. */
  dividends: Array<{ date: string; amount: number }>;
  /**
   * Cash dividends of the 365 days up to `pricesAsOf`, a share of today: one paid before a later split or distribution
   * divided by its ratio (as paid in a file built before 2026-12-06). Without the payments in `largeDividendsLastYear`.
   */
  dividendsLastYear: number;
  /**
   * Payments of the same 365 days larger than a tenth of the close before their ex-date (special or liquidating
   * distributions), a share of today; absent when there were none. Since 2026-12-06.
   */
  largeDividendsLastYear?: number;
  builtAt: string;
  /**
   * Absent: the standard prices. "yahoo": Yahoo's corporate actions, for a company without standard prices (the Russell
   * companies outside the S&P 500); `pricesAsOf` and `lastClose` are then Yahoo's last session.
   */
  source?: "yahoo";
}

/** One quarter of the 13F standard for a company: the funds read, as known a set time after the quarter. */
export interface DeskHoldersQuarter {
  /** Quarter end, YYYY-MM-DD. */
  period: string;
  /** The day the reports counted here were all on file. */
  knownAt: string;
  /** Funds holding the company, of `fundsFiled` funds whose report for the quarter was on file by then (`fundsInBook` filed in the end). */
  holders: number;
  fundsFiled: number;
  fundsInBook: number;
  valueUsd: number;
  /** Shares held by those funds / shares outstanding; null where the standard marks the figure as unusable. */
  shareOfStock: number | null;
  /**
   * Why `shareOfStock` is null, or (13F standard k16.12 on) what it divides by when that is not the cover count: the
   * weighted-average basic shares. Files built before 2026-12-05 have none.
   */
  shareNote?: string | null;
  /** Among funds that reported both this quarter and the one before: new holders, full exits, and (entries - exits) / those funds. */
  entries: number | null;
  exits: number | null;
  continuing: number | null;
  breadthChange: number | null;
  /** Shares bought and sold over the quarter, on today's share basis. */
  sharesBought: number | null;
  sharesSold: number | null;
  /** The ten largest holders' part of the value held. */
  top10Share: number | null;
}

export interface DeskCompanyHolders {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  cik: number;
  ticker: string;
  /** The 13F standard's build. */
  version: string;
  builtAt: string;
  /** Oldest first. */
  quarters: DeskHoldersQuarter[];
}

/** One filed line of a Form 4 or 5: a transaction in the company's stock by an officer, director or large holder. */
export interface DeskInsiderTrade {
  /** Transaction date and the filing's date. */
  date: string;
  filed: string;
  /** The reporting person as filed, and how many others reported the same line jointly. */
  owner: string;
  more: number;
  /** Officer title, "Director" or "10% owner". */
  role: string | null;
  /** SEC transaction code: P purchase, S sale, A grant, M exercise, F tax withholding, G gift ... */
  code: string;
  shares: number | null;
  price: number | null;
  /** shares x price as filed; null without a price, or when the standard flags the price as out of line. */
  valueUsd: number | null;
  /** Reported under a Rule 10b5-1 trading plan. */
  plan: boolean;
  /** The SEC's CIK of the person named (their record: DeskInsiderPerson); absent in files built before 2026-12-05. */
  ownerCik?: number | null;
}

/** Open-market purchases and sales (codes P and S) of one calendar quarter, in dollars, with the number of insiders on each side. */
export interface DeskInsiderQuarter {
  /** Quarter end, YYYY-MM-DD. */
  quarter: string;
  bought: number;
  sold: number;
  buyers: number;
  sellers: number;
}

export interface DeskCompanyInsiders {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  cik: number;
  ticker: string;
  /** The insider standard's build, and the last filing date it holds for any company. */
  version: string;
  asOf: string;
  builtAt: string;
  /**
   * Stock transactions of the last three years, newest first: the open-market purchases and sales (codes P and S, at
   * most 300) and the newest other lines (grants, exercises, tax withholding, gifts; at most 150).
   */
  trades: DeskInsiderTrade[];
  /** How many such lines the three years hold in all, and how many of them are open-market purchases and sales. */
  tradeCount: number;
  marketCount: number;
  /** The last 20 calendar quarters, oldest first. */
  quarters: DeskInsiderQuarter[];
  /** Open-market purchases and sales of the 365 days to `asOf`. */
  year: { bought: number; sold: number; buyers: number; sellers: number; soldUnderPlan: number };
}

/** Days of insider purchases the Watchlist's alerts take, counted back from each company's insider file day. */
export const WATCH_INSIDER_DAYS = 30;

/** An open-market purchase outside a trading plan at a followed company, for the Watchlist's alerts (desk.watchInsiderBuys). */
export interface DeskWatchInsiderBuy extends DeskInsiderTrade {
  cik: number;
  ticker: string;
}

/** One open-market purchase with a usable dollar value, for the view across companies. */
export interface DeskInsiderMarketTrade {
  cik: number;
  ticker: string;
  date: string;
  filed: string;
  /** The Form 4's accession number, for the link to the SEC's copy. */
  accession: string;
  owner: string;
  more: number;
  role: string | null;
  shares: number | null;
  price: number | null;
  valueUsd: number;
  /** The SEC's CIK of the person named; absent in files built before 2026-12-05. */
  ownerCik?: number | null;
}

/** One company in a person's insider record. */
export interface DeskInsiderPersonCompany {
  cik: number;
  ticker: string;
  /** Roles as filed (officer title, "Director", "10% owner"), the newest first. */
  roles: string[];
  /** First and last filing date of the loaded years that names the person at the company. */
  first: string;
  last: string;
  /** Stock transactions, and the open-market purchases and sales in dollars (lines the standard flags left out). */
  trades: number;
  bought: number;
  sold: number;
}

/**
 * One person's insider record (insiders/persons/<ownerCik>.json): every company of the desk where they filed Forms 3,
 * 4 or 5 in the loaded years, their roles, and their stock transactions, by the company files' rules (original
 * reports, each trade once, no derivative lines). A line filed jointly counts for every person who signed it.
 */
export interface DeskInsiderPerson {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  ownerCik: number;
  /** The name on the newest filing, and every other spelling filed. */
  name: string;
  names: string[];
  version: string;
  /** The loaded filings run from `since` to `asOf`. */
  since: string;
  asOf: string;
  builtAt: string;
  /** The newest filing first. */
  companies: DeskInsiderPersonCompany[];
  /** Newest first: the open-market purchases and sales (at most 300) and the newest other lines (at most 150). */
  trades: Array<DeskInsiderTrade & { cik: number; ticker: string }>;
  tradeCount: number;
  marketCount: number;
}

/** Several insiders of one company buying in the open market within a few days of each other. */
export interface DeskInsiderWindow {
  cik: number;
  ticker: string;
  /** First and last purchase date of the window. */
  start: string;
  end: string;
  insiders: number;
  valueUsd: number;
  /** The distinct roles among the buyers ("Chief Executive Officer", "Director"), at most four. */
  roles: string[];
}

/** One company's open-market purchases and sales in the recent period, in dollars. */
export interface DeskInsiderCompanyNet {
  cik: number;
  ticker: string;
  bought: number;
  sold: number;
  buyers: number;
  sellers: number;
  /** Dollars sold under Rule 10b5-1 trading plans. */
  soldUnderPlan: number;
}

/**
 * Insider trading across all companies of the insider standard, for the Ownership page: the same lines and rules as
 * the company files (original reports, each trade once, no derivative lines, no flagged dollar values).
 */
export interface DeskInsiderMarket {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  version: string;
  /** The last filing date the standard holds for any company: every window ends there. */
  asOf: string;
  builtAt: string;
  companies: number;
  /** Length of the recent period in days. */
  days: number;
  /** Open-market purchases and sales (codes P and S) of the recent period. */
  totals: { bought: number; sold: number; buyers: number; sellers: number; buyingCompanies: number; sellingCompanies: number; soldUnderPlan: number };
  /** Open-market purchases of twice the recent period, newest first (at most 60). */
  purchases: DeskInsiderMarketTrade[];
  /** Windows of ten days with two or more buying insiders, from the last year, newest first (at most 40). */
  windows: DeskInsiderWindow[];
  /** The companies with the most dollars bought less sold in the recent period, and the most sold less bought (ten each). */
  netBuyers: DeskInsiderCompanyNet[];
  netSellers: DeskInsiderCompanyNet[];
}

/**
 * One company's figures for the Screener, from the standard fundamentals and the standard prices: the four quarters
 * ending at its last reported quarter, in the latest filed figures.
 */
export interface DeskScreenCompany {
  cik: number;
  ticker: string;
  /** End of the last quarter the company has reported, and the day that report was filed. */
  periodEnd: string;
  filed: string | null;
  /** Revenue of the four quarters, in dollars, and of the four quarters before them; null where one of the four is missing. */
  revenue: number | null;
  revenueYearAgo: number | null;
  /** Net income to common stockholders (net income where the standard has no such line) and free cash flow of the four quarters. */
  netIncome: number | null;
  freeCashFlow: number | null;
  /** Diluted earnings per share of the four quarters, on today's share basis. */
  epsDiluted: number | null;
  /**
   * How it was computed: "year" as on the company page (net income to common / the year's average diluted shares, or
   * the four quarters' figures added up); "last_shares" where the standard lacks a quarter's share count (the fourth
   * quarter of a year with a split): the four quarters' net income to common / the last quarter's diluted shares.
   */
  epsHow: "year" | "last_shares" | null;
  /** Mean of close x volume over the last 63 sessions of the standard prices (about three months), in dollars a day. */
  dollarVolume: number | null;
  /**
   * Cash dividends a share with ex-dates in the twelve months to `dividendsAsOf` (the last session of the company's
   * actions: standard prices, or Yahoo's actions for the Russell companies outside the S&P 500), on today's share basis;
   * null for a company without an actions file. Absent in a file built before 2026-12-06.
   */
  dividendsLastYear?: number | null;
  dividendsAsOf?: string | null;
  /**
   * The balance sheet of the last reported quarter: total debt and cash and cash equivalents, in dollars, as the
   * standard holds them (its latest figure for that quarter); null where the standard has none. Operating income and
   * interest expense of the four quarters, in dollars; null where one of the four is missing (banks and insurers have
   * no operating income in the standard). Absent in a file built before 2026-12-08.
   */
  debt?: number | null;
  cash?: number | null;
  operatingIncome?: number | null;
  interestExpense?: number | null;
  /**
   * What Greenblatt's two measures need beyond the lines above (the company page's rule sets): pre-tax income plus
   * interest expense of the four quarters, the stand-in where the company files no operating income; and the last
   * reported quarter's current assets, current liabilities, net property, plant and equipment and current investments,
   * in dollars, at the standard's latest figure. Null where the standard has none. Absent in a file built before the
   * rule sets (2026-12-08).
   */
  ebit?: number | null;
  currentAssets?: number | null;
  currentLiabilities?: number | null;
  netFixedAssets?: number | null;
  shortInvestments?: number | null;
  /**
   * Present when the price was adjusted by DESK_DISTRIBUTION_FACTOR or more for distributions (spin-offs, special
   * distributions) dated after the first of the four quarters ended: those quarters, as first reported, still hold
   * what left, so the pages form no figure that sets today's price against them (src/desk/distributed.ts). Since
   * 2026-12-08.
   */
  distributed?: DeskDistributed;
}

/** Distributions since the first of a company's last four quarters ended: the newest one's day and the product of their factors. */
export interface DeskDistributed {
  date: string;
  factor: number;
}
/** A price adjusted by this much or more for distributions marks the company: a tenth, or 9% of its value gone. */
export const DESK_DISTRIBUTION_FACTOR = 1.1;

/** The Screener's fundamentals for all companies. */
export interface DeskScreen {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  /** The standard fundamentals version and the last session of the standard prices behind the figures. */
  standard: string;
  pricesAsOf: string | null;
  builtAt: string;
  companies: DeskScreenCompany[];
}

/** One periodic or current report of the company, from the engine's release calendar. */
export interface DeskCompanyFiling {
  accession: string;
  /** 10-K, 10-Q, 8-K and their amendments. */
  form: string;
  filed: string;
  /** Acceptance by the SEC, Eastern time, when known. */
  acceptedEt: string | null;
  /** The period a 10-K or 10-Q reports on; for an 8-K, the date of the event. */
  period: string | null;
  /** 8-K item numbers ("2.02", "9.01"). */
  items: string[];
  /** The 8-K carries the quarter's earnings release. */
  earnings: boolean;
  /** The filing's main document, for the link to the SEC's copy. */
  primaryDoc: string | null;
  /** Cached exhibits of an earnings release that the page can show as text, largest first. */
  exhibits: string[];
}

export interface DeskCompanyFilings {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  cik: number;
  ticker: string;
  /** The last filing date held for any company (release calendar, then the nightly SEC cache): nothing after it is listed. */
  asOf: string;
  builtAt: string;
  /** Newest first, the last five years. */
  filings: DeskCompanyFiling[];
}

/** One line of the newest filings across companies (the Today page's feed). */
export interface DeskLatestFiling {
  cik: number;
  ticker: string;
  accession: string;
  form: string;
  filed: string;
  /** New York wall clock of the SEC's acceptance; null where the source does not give it. */
  acceptedEt: string | null;
  earnings: boolean;
}

/** The filings of the last days across all companies, newest first. */
export interface DeskLatestFilings {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  /** The newest filing date held for any company. */
  asOf: string;
  /** How many days back from asOf the list reaches. */
  days: number;
  builtAt: string;
  filings: DeskLatestFiling[];
}

/** A cached release exhibit as plain text. */
export interface DeskDocumentText {
  accession: string;
  file: string;
  /** Paragraphs in reading order; table rows are one paragraph each, cells set apart by " | ". */
  paragraphs: string[];
  /** True when the document was longer than the page shows. */
  truncated: boolean;
}

/** The four series of the Macro page's measured share reactions, in the scenario view's order. */
export const DESK_MACRO_CHANNELS = ["rates", "oil", "usd", "credit"] as const;
export type DeskMacroChannel = (typeof DESK_MACRO_CHANNELS)[number];

/**
 * One series' measured reaction of a share: the slope of its daily total return on the day's change of the series,
 * with SPY's return and the other series in the same regression. Rates and credit: return per percentage point of the
 * 10-year yield or the high-yield spread. Oil and the dollar: return per unit of the log change (an elasticity).
 */
export interface DeskMacroReaction {
  b: number;
  /** The slope over its Newey-West error; null when the error is zero. */
  t: number | null;
}

export interface DeskMacroReactionRow {
  cik: number;
  /** Sessions in the regression. */
  n: number;
  /** The slope on SPY's return in the same regression, and the regression's R squared. */
  market: number;
  r2: number;
  rates: DeskMacroReaction;
  oil: DeskMacroReaction;
  usd: DeskMacroReaction;
  credit: DeskMacroReaction;
  /** The same reading over the three years before (no credit term: the spread's archive starts later); null under 250 sessions. */
  earlier: { n: number; rates: DeskMacroReaction; oil: DeskMacroReaction; usd: DeskMacroReaction } | null;
  /**
   * The share's whole move with each series: the same regression without the market term, on the same sessions, so
   * the market's own part is in it (for a company with every session it is the reaction plus the market slope times
   * the market's own reaction).
   */
  whole: Record<DeskMacroChannel, DeskMacroReaction>;
}

/** Three series read without the spread term. */
export interface DeskMacroThree {
  n: number;
  rates: DeskMacroReaction;
  oil: DeskMacroReaction;
  usd: DeskMacroReaction;
}

/**
 * The market's own reaction: SPY's daily total return on the four series alone, over the sessions the shares are read
 * on. `withoutCredit` is the same window read without the spread term and `earlier` the three years before, which have
 * no spread: the two compare on the same three series.
 */
export interface DeskMacroMarket extends Record<DeskMacroChannel, DeskMacroReaction> {
  n: number;
  r2: number;
  withoutCredit: DeskMacroThree;
  earlier: DeskMacroThree | null;
}

/**
 * Measured share reactions to rates, oil, the dollar and credit spreads (scripts/build-macro-reactions.mts from the
 * lab's set-up m1, src/research/macro/macro_reaction.py): a description of how each share moved with the series beyond
 * the market's own move, not a forecast.
 */
export interface DeskMacroReactions {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  builtAt: string;
  /** When the lab measured, its set-up and the folder of its file. */
  measuredAt: string;
  setup: string;
  source: string;
  /** The sessions the regressions read (those with every series' own figure), and the three years before. */
  window: { from: string; to: string; sessions: number };
  earlier: { from: string; to: string; sessions: number };
  /** Each series' FRED id and its last observation day. */
  series: Record<DeskMacroChannel, { id: string; last: string }>;
  /** Per series: companies fitted, how many reactions lie beyond two errors, and the 5% that chance gives. */
  counts: Record<DeskMacroChannel, { fitted: number; beyond2: number; chance: number }>;
  /** Companies beyond two errors in both windows, and how many of them kept the sign. */
  stability: Record<Exclude<DeskMacroChannel, "credit">, { bothBeyond2: number; sameSign: number }>;
  market: DeskMacroMarket;
  companies: DeskMacroReactionRow[];
}

/** One company's measured reactions with the windows they were read over (desk.companyMacroReaction). */
export interface DeskCompanyMacroReaction {
  measuredAt: string;
  window: { from: string; to: string; sessions: number };
  earlier: { from: string; to: string; sessions: number };
  row: DeskMacroReactionRow;
  market: DeskMacroMarket;
}

/** The red flags a company page reads, in the order shown (lab set-up a1; src/engine2/portfolio/measures.py). */
export const DESK_PROFILE_FLAGS = ["mscore", "dnoa", "issuance", "assetGrowth", "vol"] as const;
export type DeskProfileFlag = typeof DESK_PROFILE_FLAGS[number];
/** The five readings of the quality score, in the order shown (lab set-up q1). */
export const DESK_QUALITY_PARTS = ["cbop", "nsi", "dnoa", "ebitdaEv", "vol"] as const;
export type DeskQualityPart = typeof DESK_QUALITY_PARTS[number];
/** The eight indices of Beneish's score. */
export const DESK_MSCORE_PARTS = ["dsri", "gmi", "aqi", "sgi", "depi", "sgai", "tata", "lvgi"] as const;
export type DeskMscorePart = typeof DESK_MSCORE_PARTS[number];
export type DeskProfileUniverse = "sp500" | "r1000";

/** One flag's reading: null where the company's statements or prices do not give it. */
export interface DeskProfileFlagReading {
  value: number | null;
  flagged: boolean | null;
  /** The share of the companies read with a lower value (0 to 1); null for the score, which has a fixed level. */
  place: number | null;
}

export interface DeskProfileQuality {
  /** The mean of the five ranks inside the sector, 1 best. */
  score: number;
  /** The company's place by score among the `of` companies of its sector with all five readings (1 = best). */
  place: number;
  of: number;
  parts: Record<DeskQualityPart, { value: number; rank: number }>;
}

/** A company's readings on one of the tests' quarterly days. */
export interface DeskProfileHistoryRow {
  day: string;
  quarterEnd: string;
  mscore: number | null;
  /** The flags raised that day, and the flags that could be read. */
  flags: DeskProfileFlag[];
  read: DeskProfileFlag[];
  score: number | null;
}

export interface DeskProfileRow {
  cik: number;
  sector: string | null;
  /** A company of the Financials or Real Estate sector: the statement flags other than issuance and the quality score do not apply. */
  financial: boolean;
  /** The latest quarter the readings rest on. */
  quarterEnd: string;
  flags: Record<DeskProfileFlag, DeskProfileFlagReading>;
  /** The eight indices behind the score; null where none could be formed. */
  mParts: Partial<Record<DeskMscorePart, number | null>> | null;
  quality: DeskProfileQuality | null;
  /** For a company without a score: the readings that could not be formed (empty when its sector has too few scored). */
  qualityMissing: DeskQualityPart[];
  history: DeskProfileHistoryRow[];
}

/** What leaving a flag's companies out of an index did on our data (lab set-up a1, one row per universe). */
export interface DeskProfileFlagTest {
  universe: DeskProfileUniverse;
  to: string;
  /** The account without the flagged members against its index: return per year, the difference per year and its t. */
  cagr: number;
  indexCagr: number;
  excessPerYear: number;
  t: number;
  /** Random exclusions of the same count per sector, and the share of them that ended at or above the account. */
  controls: number;
  controlShare: number;
  /** The flagged members alone against the members read. */
  flaggedCagr: number;
  readCagr: number;
  flaggedExcessPerYear: number;
  flaggedT: number;
  meanFlagged: number;
  meanRead: number;
  meanWeightLeftOut: number;
  pays: boolean;
}

/** What holding the higher-scored companies inside each sector did on our data (lab set-up q1). */
export interface DeskProfileTiltTest {
  universe: DeskProfileUniverse;
  account: "band" | "half";
  to: string;
  cagr: number;
  indexCagr: number;
  excessPerYear: number;
  t: number;
  trackingError: number;
  controls: number;
  controlShare: number;
  pays: boolean;
}

/**
 * Red flags and quality profile of every company we hold (scripts/build-company-profile.mts from the lab's rule qf1,
 * src/engine2/portfolio/company_profile.py): the readings of the lab tests a1 and q1 by the same code, ranked among
 * every company of the registry. A description, not a forecast; the tests' own results ride along.
 */
export interface DeskCompanyProfiles {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  builtAt: string;
  /** When the lab read, its rule and the folder of its file. */
  measuredAt: string;
  rule: string;
  source: string;
  /** The session the readings are taken at, and the earlier days of each company's history. */
  asOf: string;
  days: string[];
  /** Beneish's fixed flag level. */
  mFlag: number;
  /** Per flag: companies read, companies flagged and the lowest flagged value (null for the score's fixed level). */
  cuts: Record<DeskProfileFlag, { read: number; flagged: number; cut: number | null }>;
  /** Companies with a quality score. */
  scored: number;
  tests: { from: string; flags: Record<DeskProfileFlag, DeskProfileFlagTest[]>; two: DeskProfileFlagTest[]; tilt: DeskProfileTiltTest[] };
  companies: DeskProfileRow[];
}

/** One company's row with what it is read against (desk.companyProfile). */
export interface DeskCompanyProfile extends Omit<DeskCompanyProfiles, "schemaVersion" | "builtAt" | "source" | "companies" | "days"> {
  row: DeskProfileRow;
}

/** What every company is read against, and the tests' results, without a company (desk.profileTests: the method library). */
export type DeskProfileTests = Omit<DeskCompanyProfile, "row">;

/** The Screener's reference screens, in the order shown (src/desk/reference-screens.ts; docs/engine/REFERENCE_SCREENS.md). */
export const DESK_REFERENCE_SCREENS = ["magic", "acquirers", "piotroski", "graham", "lynch", "buffett", "avoid"] as const;
export type DeskReferenceScreenKey = typeof DESK_REFERENCE_SCREENS[number];

/**
 * One company's analysis figures for the Screener: the company page's cards read at one close, each by the module
 * that draws the card (src/desk/analysis-screen.ts). A figure a card does not form is null here.
 */
export interface DeskAnalysisRow {
  cik: number;
  /** End of the four quarters the statement figures are read at; null without statements. */
  asOf: string | null;
  /** The Screener file's mark of a distribution since the four quarters began: the figures that set the price against them are null then. */
  distributed: DeskDistributed | null;
  /** Red flags raised and read (company-profile.json, lab rule qf1); null for a company without a profile. */
  flags: { raised: DeskProfileFlag[]; read: DeskProfileFlag[] } | null;
  /** The quality score (the mean of five ranks inside the sector, 1 best) and its place in the sector; null without one. */
  quality: { score: number; place: number; of: number } | null;
  /** Buffett's rules at the latest fiscal year: those that pass of those with a verdict, and the three the test stacked. */
  buffett: { passed: number; ruled: number; stacked: { passed: number; of: number } } | null;
  /** Business economics over the last four quarters (economics.ts); all but the return on equity null for finance and real estate. */
  roe: number | null;
  roic: number | null;
  operatingMargin: number | null;
  cashConversion: number | null;
  /** The market value over shareholders' equity at the last balance sheet; null where equity is not above zero. */
  priceToBook: number | null;
  /** Today's profit held for ever as a share of the market value, at the 5% equity premium (priced-in.ts). */
  steadyShare: number | null;
  /** Enterprise value over the operating income of the last four quarters, both above zero; null for a sector Greenblatt's formula leaves out. */
  enterpriseMultiple: number | null;
  /** Greenblatt's return on capital and the place of the two ranks added (magic-formula.ts); null without a rank. */
  returnOnCapital: number | null;
  magicRank: number | null;
  /** The lines of Graham's list with a verdict, and those that pass (rule-sets.ts). */
  graham: { passed: number; read: number } | null;
  /** The sets' growth rate (compound earnings growth over five years, or four or three) and the P/E over it. */
  growth: number | null;
  peg: number | null;
  /** Piotroski's signals read and passed. */
  fScore: { passed: number; read: number } | null;
}

/** A reference screen's members at the file's close. */
export interface DeskReferenceScreen {
  key: DeskReferenceScreenKey;
  /** Companies the rule could be read for, and those that pass it (CIKs, in the screen's own order where it has one). */
  eligible: number;
  members: number[];
}

/** A reference screen's record from its first logged close (worker/lib/reference-screen-record.ts). */
export interface DeskReferenceScreenRecord {
  key: DeskReferenceScreenKey;
  /** Compound return of the screen's members at equal weight, formed monthly, dividends included, no costs; null before two closes. */
  screen: number | null;
  /** Months (formations) in the record, and those in which the screen had no member. */
  formations: number;
  empty: number;
}

/**
 * The Screener's analysis file (scripts/build-desk-analysis.mts): every company we hold read by the company page's
 * own modules at one close, the reference screens' members at that close, and their records from the first logged
 * close. Descriptions: no figure here is a signal.
 */
export interface DeskAnalysis {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  builtAt: string;
  /** The session whose prices the price-dependent figures rest on, and whether they were live prices of an open session. */
  session: string;
  provisional: boolean;
  /** The moment the live prices are as of; null for a session's official closes. */
  pricesAsOf: string | null;
  /** The 10-year Treasury yield (percent) behind `steadyShare`, and its day. */
  treasury: { value: number; date: string } | null;
  /** Companies with statements read, of the companies we hold. */
  read: number;
  companies: DeskAnalysisRow[];
  screens: DeskReferenceScreen[];
  /** The lowest book-to-market among the fifth of companies Piotroski's screen is read in. */
  bookToMarketCut: number | null;
  /** The lab's test of leaving out the companies flagged by two or more statement signs (set-up a1), one row an index. */
  avoidTest: DeskProfileFlagTest[];
  /** The records: the first close logged, the last, and each screen against every company we hold. Null before the first log. */
  record: {
    from: string;
    to: string;
    sessions: number;
    /** Every company we hold with a price, at equal weight and at market-value weight, by the same method. */
    equalWeight: number | null;
    valueWeight: number | null;
    screens: DeskReferenceScreenRecord[];
    /** Holding-period moves beyond -45% or +80% with no split or distribution on record: each wants a look. */
    jumps: number;
  } | null;
}

/**
 * The sector sets (strategy plan of 2026-12-08, stage 2): the measures of the companies the measurements of an
 * ordinary business do not fit (banks so far). The figures come from the company's own XBRL facts (SEC companyfacts,
 * rule s1: worker/lib/sector-facts.ts); the lines are formed on the page (src/desk/sector-sets.ts).
 */
export const DESK_SECTOR_SETS = ["bank"] as const;
export type DeskSectorSetKey = (typeof DESK_SECTOR_SETS)[number];

export interface DeskSectorPeriod {
  /** First and last day of the period, YYYY-MM-DD. */
  start: string;
  end: string;
  /** True for the last four quarters, shown when a quarter is filed after the last fiscal year. */
  trailing: boolean;
  /** The day the period was first reported: the earliest filing of its net income. */
  filed: string;
}

export interface DeskSectorCompany {
  cik: number;
  ticker: string;
  set: DeskSectorSetKey;
  /** Fiscal years, oldest first, then the last four quarters when they end after the last fiscal year. */
  periods: DeskSectorPeriod[];
  /** A concept's figure in each period, from the period's first report: a flow over the period, a balance at its end; null where no element of the concept's chain gives it there. */
  figures: Record<string, Array<number | null>>;
  /** A balance's average over each period: the mean of the balance sheets the company filed from the period's start to its end. */
  averages: Record<string, Array<number | null>>;
  /**
   * Concepts with two figures in a period (the period's index): the first report gives the line under two elements
   * that stand apart, so neither is read.
   */
  apart: Record<string, number[]>;
  /** The us-gaap elements each concept was read from. */
  tags: Record<string, string[]>;
}

export interface DeskSectorSets {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  rule: string;
  builtAt: string;
  source: string;
  companies: DeskSectorCompany[];
  /** Companies of a set's industries that could not be read, each with the reason. */
  unread: Array<{ cik: number; ticker: string; set: DeskSectorSetKey; why: string }>;
}

/**
 * A holding company's regulatory capital at one quarter's end, from its FR Y-9C (rule rc1: worker/lib/fry9c.ts), as
 * the Federal Reserve's public files hold it now: amendments the company filed later are included.
 */
export interface DeskBankCapitalQuarter {
  /** The quarter's last day, YYYY-MM-DD. */
  end: string;
  /** The Federal Reserve's id (RSSD) of the holding company that filed the report. */
  rssd: number;
  /** Total assets (item BHCK2170), dollars. */
  assets: number;
  /** The ratios as fractions (the report's percent over 100); null where the report gives no figure. */
  cet1: number | null;
  /** The common equity tier 1 ratio under the advanced approaches (column B), for the companies that use them. */
  cet1Advanced: number | null;
  tier1: number | null;
  total: number | null;
  leverage: number | null;
  supplementaryLeverage: number | null;
  /** The company had the community bank leverage ratio framework in effect (2020 on): it reports no risk-based ratio. */
  communityLeverage: boolean;
}

export interface DeskBankCapitalCompany {
  cik: number;
  ticker: string;
  /** The filer's legal name and id in its latest report. */
  name: string;
  rssd: number;
  /** How the filer was linked to the company: its tax number in some quarter, or its legal name (SEC gives no tax number, or no report carries it). */
  linkedBy: "taxNumber" | "name";
  /** Every quarter with a report, oldest first. */
  quarters: DeskBankCapitalQuarter[];
  /**
   * Quarter ends whose report is not read: its total assets stand more than 2% from the company's own balance sheet on
   * the same day, so the filer was not then the company as it reports itself.
   */
  apart: string[];
}

/** The regulatory capital of the holding companies we hold (worker/.runs/desk-company/bank-capital.json). */
export interface DeskBankCapital {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  rule: string;
  builtAt: string;
  source: string;
  /** Each quarter read, oldest first: its file, the file's SHA-256 and which publisher's copy it is. */
  files: Array<{ end: string; file: string; sha256: string; from: "chicago-fed" | "nic" }>;
  companies: DeskBankCapitalCompany[];
  /** Companies of the bank set no report could be linked to, each with the reason. */
  unread: Array<{ cik: number; ticker: string; why: string }>;
}

/** Damodaran's synthetic rating classes (Moody's/S&P), highest first. */
export type DebtRatingClass = "Aaa/AAA" | "Aa2/AA" | "A1/A+" | "A2/A" | "A3/A-" | "Baa2/BBB" | "Ba1/BB+" | "Ba2/BB" | "B1/B+" | "B2/B" | "B3/B-" | "Caa/CCC" | "Ca2/CC" | "C2/C" | "D2/D";

/**
 * Damodaran's bands of interest coverage (EBIT / interest expense), highest first: [lower bound, class], each up to the
 * next band's bound. January 2026, copied from his ratings.xls ("Start here Ratings sheet"): the large non-financial
 * firms' table at a market value of $5 billion or more, the smaller and riskier firms' below it.
 */
export const DEBT_RATING_BANDS: Record<"large" | "small", Array<[number, DebtRatingClass]>> = {
  large: [[8.5, "Aaa/AAA"], [6.5, "Aa2/AA"], [5.5, "A1/A+"], [4.25, "A2/A"], [3, "A3/A-"], [2.5, "Baa2/BBB"], [2.25, "Ba1/BB+"], [2, "Ba2/BB"], [1.75, "B1/B+"], [1.5, "B2/B"], [1.25, "B3/B-"], [0.8, "Caa/CCC"], [0.65, "Ca2/CC"], [0.2, "C2/C"], [-Infinity, "D2/D"]],
  small: [[12.5, "Aaa/AAA"], [9.5, "Aa2/AA"], [7.5, "A1/A+"], [6, "A2/A"], [4.5, "A3/A-"], [4, "Baa2/BBB"], [3.5, "Ba1/BB+"], [3, "Ba2/BB"], [2.5, "B1/B+"], [2, "B2/B"], [1.5, "B3/B-"], [1.25, "Caa/CCC"], [0.8, "Ca2/CC"], [0.5, "C2/C"], [-Infinity, "D2/D"]],
};

/** The maturity table of a company's latest 10-K (rule rf1, worker/lib/debt-maturities.ts). */
export interface DeskDebtMaturities {
  /** The balance sheet date of the 10-K whose table this is, and the day that table was first filed. */
  end: string;
  filed: string;
  /** The family of elements read: long-term debt, its rolling variant, or long-term debt with finance leases. */
  family: "debt" | "rolling" | "withLeases";
  /** Principal due, in dollars: the next twelve months, years two, three, four and five, after year five; null where not tagged. */
  due: [number | null, number | null, number | null, number | null, number | null, number | null];
  /** The sum of the years tagged. */
  total: number;
  /**
   * Where the table was read (rule rf2): SEC's companyfacts (a table for the whole company), or the 10-K's own XBRL,
   * where the company tags it only for part of its debt or by part of the group (absent in files before rf2 = companyfacts);
   * "notes" (rule rf3): built from the notes the 10-K tags one by one, each in the year it matures; "text" (rule rf4):
   * read by a language model from the text of the 10-K's debt notes, every figure checked against its quoted line.
   */
  source?: "companyfacts" | "filing" | "notes" | "text";
  /** For a table from the filing: what it covers, in words ("Senior notes", "12 notes"), the axis and members read, and the debt at the table's date. */
  scope?: { label: string; axis: string; members: string[]; debtAtEnd: number | null } | null;
  /** The registrant whose 10-K this is, when not the company's own: a predecessor merged into it (ExxonMobil's CIK 34088). */
  registrant?: { cik: number; name: string } | null;
  /** For a table read from the text (rule rf4): the model, and whether it read the printed schedule or the list of notes. */
  reader?: { model: string; kind: "schedule" | "notes" } | null;
}

/** One company's debt and the cost of refinancing it at today's yields (rule rf1, worker/lib/debt-refinancing.ts). */
export interface DeskDebtCompany {
  cik: number;
  ticker: string;
  maturities: DeskDebtMaturities | null;
  maturitiesWhy: string | null;
  /** The table's total stands more than a quarter above or below the last quarter's debt. */
  tableApart: boolean;
  /** Total debt at the last reported quarter's end (`debtEnd`), interest expense and EBIT of the four quarters, in dollars. */
  debt: number | null;
  debtEnd: string | null;
  interestExpense: number | null;
  ebit: number | null;
  /** Operating income, or pre-tax income plus interest expense where the standard has no operating income. */
  ebitFrom: "operatingIncome" | "pretaxPlusInterest" | null;
  /** Interest expense over debt, a fraction. */
  ratePaid: number | null;
  /** The latest 10-K year's interest on finance leases (part of interest expense, while debt leaves the leases out), where tagged. */
  leaseInterest: { end: string; value: number } | null;
  /**
   * Damodaran's synthetic rating from interest coverage (EBIT over interest expense), its table (a market value of $5
   * billion or more: large), the ICE BofA index of its letter grade and that index's effective yield (a fraction).
   */
  rating: { coverage: number; table: "large" | "small"; rating: DebtRatingClass; speculative: boolean; grade: string; seriesId: string; yield: { date: string; value: number } | null } | null;
  ratingWhy: string | null;
  /** The first two years' principal refinanced at today's yield: the amount, the added interest a year (negative: saved), its share of EBIT. */
  refinance: { amount: number; added: number; share: number | null } | null;
  refinanceWhy: string | null;
}

/** The debt and refinancing file of every company we hold. */
export interface DeskDebtRefinancing {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  rule: string;
  builtAt: string;
  source: string;
  /** The bonds file's build the yields come from. */
  yieldsBuiltAt: string;
  companies: DeskDebtCompany[];
}

/** One company's debt card (desk.companyDebt): its entry and the builds it comes from. */
export interface DeskCompanyDebt {
  rule: string;
  builtAt: string;
  yieldsBuiltAt: string;
  company: DeskDebtCompany;
}

/** One company's debt columns of the Screener and the Portfolio (desk.debtSummary). */
export interface DeskDebtSummaryRow {
  cik: number;
  /** The estimated rating's class (Damodaran's "A3/A-"), its letter grade and whether it is below BBB; null where none is formed. */
  rating: DebtRatingClass | null;
  grade: string | null;
  speculative: boolean | null;
  coverage: number | null;
  /** The refinancing's added interest a year in dollars and its share of operating income; null where none is formed. */
  added: number | null;
  share: number | null;
}

/** The debt columns of every company we hold (desk.debtSummary). */
export interface DeskDebtSummary {
  rule: string;
  builtAt: string;
  /** The day of the effective yields the refinancing reads (the newest of them). */
  yieldsOn: string | null;
  companies: DeskDebtSummaryRow[];
}

/** One company's figures with the rule and the build they come from (desk.companySectorSet). */
export interface DeskCompanySectorSet {
  rule: string;
  builtAt: string;
  source: string;
  company: DeskSectorCompany;
  /**
   * The company's regulatory capital (rule rc1); null when the capital file is not built. `company` is null when no
   * report is linked to the company, and `why` then says why.
   */
  capital: { rule: string; builtAt: string; source: string; through: string; company: DeskBankCapitalCompany | null; why: string | null } | null;
}

/**
 * Daily total returns of every priced company over three years, for the Portfolio page's risk reading
 * (worker/.runs/desk-company/list-returns.json, made from the lab's set-up lr2,
 * src/research/portfolio/list_returns.py). Past returns as the panel holds them: nothing filled in or estimated.
 */
export interface DeskListReturns {
  schemaVersion: typeof DESK_COMPANY_SCHEMA_VERSION;
  builtAt: string;
  /** When the lab wrote the returns, its set-up and the folder of its file. */
  measuredAt: string;
  setup: string;
  source: string;
  window: { from: string; to: string; sessions: number };
  /** One unit of a stored figure; a figure x is a day's return of exp(x * unit) - 1. */
  unit: number;
  /** The window's sessions, oldest first. */
  sessions: string[];
  /** SPY's figure on each session. */
  spy: number[];
  /** The companies, in the order of their rows in `packed`. */
  ciks: number[];
  /**
   * base64 of little-endian 16-bit integers: one row of `sessions.length` figures per company; -32768 marks a
   * session without a return (not yet listed, or not priced that day). Every company has a return in the last 21
   * sessions.
   */
  packed: string;
}
