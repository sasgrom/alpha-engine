/**
 * The desk's bonds view (rule bd1, scripts/build-desk-bonds.mts): the Treasury curve today, a month and a year ago,
 * its slopes, real yields and the market's inflation expectations, the mortgage rate's gap over the 10-year,
 * corporate yields and spreads, and the federal government's deficit, debt and interest, all read from the FRED
 * archive's normalized vintage files (each period's value as it stands now).
 */
import { DESK_COMPANY_SCHEMA_VERSION } from "./desk-company";

/** The desk-company files' version: the file sits beside them and is read through the same reader. */
export const DESK_BONDS_SCHEMA_VERSION = DESK_COMPANY_SCHEMA_VERSION;
export const BONDS_RULE = "bd1";

/** A value and the period it is for. */
export interface BondDated {
  date: string;
  value: number;
}

export type BondFrequency = "daily" | "weekly" | "monthly" | "quarterly" | "annual";
/**
 * pct: percent, as FRED gives it (4.15 = 4.15%); points: a difference of two percents, in percentage points;
 * usdBn: billions of dollars; ratio: a plain ratio (1.2 = 1.2 times).
 */
export type BondUnit = "pct" | "points" | "usdBn" | "ratio";

export interface BondMeasure {
  id: string;
  label: string;
  unit: BondUnit;
  frequency: BondFrequency;
  /** The FRED series, or how the measure is computed from them. */
  source: string;
  now: BondDated | null;
  /** A daily or weekly measure: its value a month before `now`; a monthly, quarterly or annual one: the period before. */
  prior: BondDated | null;
  /** The value a year before `now`. */
  yearAgo: BondDated | null;
  /** Daily and weekly measures: the share of the held observations below `now`, over `from`..`now` (`count` observations). */
  rank: { share: number; from: string; count: number } | null;
  /** A daily measure: the last value of each week; any other: every period. From the archive's first period (2000 at the earliest). */
  history: Array<[string, number]>;
}

export interface BondCurveLine {
  label: "today" | "a month ago" | "a year ago";
  date: string;
  /** One per tenor, in the order of `tenors`; null when the tenor has no value on that day. */
  yields: Array<number | null>;
}

export interface BondSlopeRun {
  /** The slope's sign on the newest day, and since when it has held without a break. */
  sign: "inverted" | "positive";
  from: string;
  sessions: number;
}

export interface DeskBonds {
  schemaVersion: typeof DESK_BONDS_SCHEMA_VERSION;
  rule: typeof BONDS_RULE;
  builtAt: string;
  /** The FRED manifests read and when each was written. */
  archives: { manifest: string; generatedAt: string }[];
  curve: {
    tenors: { key: string; years: number; seriesId: string }[];
    lines: BondCurveLine[];
  };
  /** The 10-year less 2-year and 10-year less 3-month slopes: the share of days below zero since `from`, and the current run. */
  slopes: { id: string; invertedShare: number; from: string; run: BondSlopeRun | null }[];
  measures: BondMeasure[];
}
