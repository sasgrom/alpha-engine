/**
 * The release reading on the desk (lab src/engine/release_read/desk_candidates.py, files under
 * <release-read>/desk/<build>/), per earnings release of every company:
 * - the reported figures: what the release printed for revenue, GAAP diluted EPS, adjusted EPS and net income, with
 *   the company's 10-Q/10-K figure, the release-table parser's figure and the adjusted EPS the desk shows (reader a8).
 *   The merged figures f1 take the release figure first and the filed figure when it arrives;
 * - the guidance of the standard g3, which joins the two readers of the releases (Claude Haiku 5.5 and the local
 *   GPU reader): each row with the readers that found it.
 */
export const DESK_CANDIDATES_SCHEMA_VERSION = 2;

export type CandidateFigureStatus = "confirmed" | "restated" | "close" | "unit slip" | "sign slip" | "differs" | "unchecked";
export type CandidateMetric = "revenue" | "eps_diluted" | "eps_adjusted" | "net_income";

export interface CandidateFigure {
  metric: CandidateMetric;
  /** In dollars, or dollars per share. */
  value: number;
  periodKind: "quarter" | "year" | "ytd" | "unknown";
  period: string;
  label: string;
  quote: string;
  status: CandidateFigureStatus;
  flags: string[];
  /** The company's 10-Q/10-K figure: the first version filed on or after the release and the latest; for a year
   * figure, the sum of the year's quarters. */
  filed?: { value: number; filedOn?: string; latest?: number; latestOn?: string; derived?: boolean; yearSum?: boolean };
  /** The release-table parser's reading of the same filing (K12.1 for the S&P, K28 for the Russell). */
  parser?: { source: string; value: number };
  /** Adjusted EPS only: the figure the desk shows today (reader a8) and its grade. */
  desk?: { value: number; grade: string };
}

/**
 * Who found a guidance row: both readers; one of them while the other read the release and did not find it; or one of
 * them in a release the other never read (the local reader read only the S&P 500 releases to 2026-11).
 */
export type GuidanceFoundBy = "both" | "haiku" | "local" | "haiku-sole" | "local-sole";

export interface CandidateGuidanceRow {
  metric: string;
  basis: "gaap" | "non_gaap" | "unclear";
  periodText: string;
  periodKind: string;
  periodFy: number | null;
  periodPart: number | null;
  low: number | null;
  high: number | null;
  point: number | null;
  unit: string;
  quote: string;
  /** Revenue and its growth, EPS, margins, operating and net income, EBITDA, capex, cash flow, tax rate. */
  core: boolean;
  /** Company, segment or other (Claude Haiku's reading; none for the local reader's rows). */
  scope?: string | null;
  foundBy: GuidanceFoundBy;
  /** In g3's guidance view; false for the rows only the local reader found, which g3 leaves out. */
  inView: boolean;
}

export interface CandidateRelease {
  accession: string;
  acceptedEt: string;
  fiscalPeriodEnd: string;
  /** Whether Claude Haiku read it: "no" for a release not read yet; "no text" when the filing had no exhibit text. */
  read: "yes" | "no" | "no text" | "error";
  earnings: boolean | null;
  /** Whether the local reader read it. */
  localRead: boolean;
  figures: CandidateFigure[];
  /** g3's forward rows of the release: the guidance view and the rows only the local reader found. */
  guidance: CandidateGuidanceRow[];
  /** g3's other rows of the release (not forward, duplicate or flagged). */
  outside: number;
}

export interface DeskCandidatesCompany {
  schemaVersion: number;
  cik: number;
  ticker: string;
  index: "sp500" | "r1000";
  build: string;
  /** Newest first. */
  releases: CandidateRelease[];
}

export interface CandidatesCompanyLine {
  cik: number;
  ticker: string;
  index: "sp500" | "r1000";
  releases: number;
  /** Releases Claude Haiku read, the local reader read, and those without exhibit text. */
  read: number;
  localRead: number;
  noText: number;
  /** The reported revenue, GAAP EPS and net income figures with a reference, those it equals and those it differs from. */
  checked: number;
  confirmed: number;
  differs: number;
  adjusted: number;
  adjustedCompared: number;
  adjustedSame: number;
  /** Core guidance: rows in g3's view, found by both readers, by Claude Haiku only while the local reader read the
   * release, by the local reader only (left out of the view), and in the view from releases one reader never read. */
  core: number;
  coreBoth: number;
  coreHaiku: number;
  coreLocal: number;
  coreSole: number;
}

/** g3's forward rows by who found them; inView counts the rows in the guidance view. */
export type CandidatesGuidanceTotals = Partial<Record<GuidanceFoundBy | "inView", number>>;

export interface DeskCandidatesSummary {
  schemaVersion: number;
  build: string;
  builtAt: string;
  builds: {
    figures: { dir: string; build: string };
    g3: { dir: string; version: string };
    a8: { dir: string; version: string };
  };
  reading: {
    runs: string[];
    model: string;
    queued: Partial<Record<"sp500" | "r1000", number>>;
    read: Partial<Record<"sp500" | "r1000", number>>;
    noText: Partial<Record<"sp500" | "r1000", number>>;
    usd: number;
    usdPerFiling: Record<"sp500" | "r1000", number>;
    byYear: Record<string, Partial<Record<"sp500" | "r1000", number>>>;
    /** Earnings filings a year, the mean of 2023-2025, and what reading them costs at the runs' price. */
    perYear: Record<"sp500" | "r1000", number>;
    perYearUsd: number;
  };
  figures: {
    byMetric: Record<CandidateMetric, Partial<Record<CandidateFigureStatus, number>>>;
    /** "<index>|<metric>|<era>": quarter figures with a reference. */
    byEra: Record<string, { checked?: number; confirmed?: number; close?: number; differs?: number }>;
    /** S&P quarters: the release's adjusted EPS against the desk's (a8). */
    adjustedVsDesk: { compared?: number; same?: number; differ?: number; r1Only?: number; a8Only?: number };
    /** The release's adjusted EPS against Alpha Vantage's reported EPS on the release day's share basis. */
    alphaVantage: { companies: number; compared: number; agree: number; compared2020: number; agree2020: number } | null;
    /** The merged figures f1: company-quarters with the release's figure and the filed one, the release's only (mostly
     * before XBRL, 2003-2009) or the filed one only (no release read, or the release did not print it). */
    merged: {
      dir: string;
      quarters: number;
      companies: number;
      byMetric: Record<CandidateMetric, { "release+filed": number; release: number; filed: number }>;
    } | null;
  };
  guidance: { core: CandidatesGuidanceTotals; other: CandidatesGuidanceTotals; scope: Record<string, number> };
  companies: CandidatesCompanyLine[];
}
