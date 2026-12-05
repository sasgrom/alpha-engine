/**
 * The release reading's two candidates beside what the desk uses today, for the owner's review (lab
 * src/engine/release_read/desk_candidates.py, files under <release-read>/desk/<build>/):
 * - r1, the reported figures: what each earnings release printed for revenue, GAAP diluted EPS, adjusted EPS and net
 *   income, with the company's 10-Q/10-K figure, the release-table parser's figure and the adjusted EPS the desk shows
 *   today (reader a8);
 * - g2, the guidance read by Claude Haiku 5.5, paired with the published guidance standard g1.2 (the local reader).
 * Nothing on the desk uses either candidate; these files only show them.
 */
export const DESK_CANDIDATES_SCHEMA_VERSION = 1;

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
  /** g2 only: company, segment or other. */
  scope?: string | null;
}

/** same: metric, period and values agree; relabelled: period and values agree under another metric or basis label. */
export type CandidatePairMatch = "same" | "relabelled" | "g2" | "g12";

export interface CandidatePair {
  match: CandidatePairMatch;
  g2: CandidateGuidanceRow | null;
  g12: CandidateGuidanceRow | null;
}

export interface CandidateRelease {
  accession: string;
  acceptedEt: string;
  fiscalPeriodEnd: string;
  /** Whether Claude Haiku read it: "no" for a release after the run; "no text" when the filing had no exhibit text. */
  read: "yes" | "no" | "no text" | "error";
  earnings: boolean | null;
  /** Whether the local reader of g1.2 read it (the S&P releases only). */
  g12Read: boolean;
  figures: CandidateFigure[];
  pairs: CandidatePair[];
  /** Rows of the filing outside the guidance view (not forward, duplicate or flagged). */
  g2Outside: number;
  g12Outside: number;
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
  read: number;
  noText: number;
  /** r1's revenue, GAAP EPS and net income figures with a reference, those it equals and those it differs from. */
  checked: number;
  confirmed: number;
  differs: number;
  adjusted: number;
  adjustedCompared: number;
  adjustedSame: number;
  /** Core guidance rows of each reader on the releases both read, those without a partner in the other reader, and
   * g2's core rows on the releases g1.2 never read. */
  core2: number;
  core12: number;
  coreOnly2: number;
  coreOnly12: number;
  coreUnpaired2: number;
}

/** Each side's rows by its own measure: 2 = g2, 12 = g1.2; same and relabelled rows are paired, only rows are not. */
export interface CandidatesGuidanceTotals {
  rows2?: number;
  rows12?: number;
  same2?: number;
  same12?: number;
  relabelled2?: number;
  relabelled12?: number;
  only2?: number;
  only12?: number;
}

export interface DeskCandidatesSummary {
  schemaVersion: number;
  build: string;
  builtAt: string;
  builds: {
    r1: { dir: string; build: string };
    g2: { dir: string; version: string };
    g12: { dir: string; version: string };
    a8: { dir: string; version: string };
  };
  reading: {
    run: string;
    model: string;
    queued: number;
    read: Partial<Record<"sp500" | "r1000", number>>;
    noText: Partial<Record<"sp500" | "r1000", number>>;
    usd: number;
    usdPerFiling: Record<"sp500" | "r1000", number>;
    byYear: Record<string, Partial<Record<"sp500" | "r1000", number>>>;
    /** Earnings filings a year, the mean of 2023-2025, and what reading them would cost at the run's price. */
    perYear: Record<"sp500" | "r1000", number>;
    perYearUsd: number;
    /** S&P releases in the published g1.2 that came after the run. */
    notReadYet: { sp500: number; months: string[] };
  };
  r1: {
    byMetric: Record<CandidateMetric, Partial<Record<CandidateFigureStatus, number>>>;
    /** "<index>|<metric>|<era>": quarter figures with a reference. */
    byEra: Record<string, { checked?: number; confirmed?: number; close?: number; differs?: number }>;
    /** S&P quarters: r1's adjusted EPS against the desk's (a8). */
    adjustedVsDesk: { compared?: number; same?: number; differ?: number; r1Only?: number; a8Only?: number };
    /** r1's adjusted EPS against Alpha Vantage's reported EPS on the release day's share basis (figures_av_check.py). */
    alphaVantage: { companies: number; compared: number; agree: number; compared2020: number; agree2020: number } | null;
  };
  g2: { core: CandidatesGuidanceTotals; other: CandidatesGuidanceTotals; scope: Record<string, number> };
  companies: CandidatesCompanyLine[];
}
