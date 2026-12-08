/**
 * The forward record of the Company Outlook's version 1 forecast, scored by rule f1 (lab
 * docs/forward-score-f1-2026-12-06.md, written before any line was scored; lab src/outlook/forward_score.py).
 *
 * Every evening the universe build writes one line per company: the chance that the stock closes higher after the
 * company's next report than it closed that day. The score resolves each line once that report has landed and counts
 * it in three units of a company's report (its first line, a line a week, the line of the eve). The figures fill in
 * night by night; they are read as a verdict only on the fixed reading dates.
 */

export const OUTLOOK_FORWARD_SCHEMA_VERSION = 1;

/** The share of shuffles of the forecasts among companies that did as well as the forecasts as made. */
export interface OutlookForwardControl {
  draws: number;
  asGood: number;
  median?: number;
  shuffledLines?: number;
}

/** The record of one unit. A company's report counts once (`targets`); `lines` are the forecasts behind it. The miss
 * is the mean squared gap between the forecast and what happened: a coin scores 0.25, lower is better; `missBase` is
 * the miss of always saying the share of the company's training cases that rose. */
export interface OutlookForwardMeasure {
  targets: number;
  lines: number;
  roseShare?: number | null;
  meanP?: number | null;
  /** Reports whose forecast was not one half, and those of them that went the forecast's way. */
  pointed?: number;
  right?: number;
  rightShare?: number | null;
  miss?: number | null;
  missCoin?: number;
  missBase?: number | null;
  /** Forecasts at least ten points from one half. */
  lean?: { targets: number; right: number };
  /** The share of outcomes inside the band meant to hold one in two, and inside the band meant to hold eight in ten. */
  bands?: { targets: number; inInner: number; inOuter: number };
  bins?: { p: string; lines: number; targets: number; roseShare: number }[];
  control?: OutlookForwardControl | null;
}

export interface OutlookForwardAccount {
  from: string;
  to: string;
  sleeves: number;
  /** The value of one unit of money: following the forecast, and holding the same companies from the same closes. */
  followed: number;
  holding: number;
  inStock: number | null;
  changes: number;
  control: OutlookForwardControl;
  series: { date: string; followed: number; holding: number }[];
}

export interface OutlookForwardScore {
  schemaVersion: number;
  /** The scoring rule (f1) and the document that states it. */
  rule: string;
  setUp: string;
  /** The forecast rule whose lines are scored (n5). */
  forecastRule: string;
  today: string;
  builtAt: string;
  /** The lab commit of the scoring code. */
  code: string | null;
  record: { from: string | null; to: string | null; days: number; companies: number; codes: { code: string; from: string; to: string; lines: number }[] };
  pricesTo: string | null;
  counts: {
    lines: number; otherRule: number; repeats: number; noPrices: number; noBase: number; behind: number; beforeRule: number;
    eligible: number; resolved: number; open: number; targetsResolved: number; companiesOpen: number;
  };
  units: { first: OutlookForwardMeasure; weekly: OutlookForwardMeasure; eve: OutlookForwardMeasure };
  /** The same for the report after next (`p2`). */
  second: { first: OutlookForwardMeasure; weekly: OutlookForwardMeasure };
  /** Lines kept out of the record, scored on their own: built a report behind, and landed before the rule was written. */
  apart: { behind: OutlookForwardMeasure; beforeRule: OutlookForwardMeasure };
  level: { month: string; targets: number; meanP: number; roseShare: number }[];
  account: OutlookForwardAccount | null;
  /** Forecasts whose report is expected within ten days. */
  due: { ticker: string; cik: number; target: string; basis: string | null; p: number; priceDay: string }[];
  /** The newest reports that landed: the first forecast, the eve's, and the change from the first forecast's close. */
  resolved: { ticker: string; cik: number; report: string; session: string; firstDay: string; firstP: number; eveP: number | null; change: number; rose: boolean; lines: number }[];
  /** A reading's verdict over all companies, and over the first week's set (`verdictFirstWeek`). */
  readings: { date: string; due: boolean; read?: boolean; verdict?: string; verdictFirstWeek?: string; builtOn?: string }[];
  standing: string;
  /** Companies whose prices or calendar could not be read at this build. */
  unread: { cik: number; error: string }[];
  /** The same score over the first week's set (absent before 2026-12-08). */
  firstWeek?: OutlookForwardSet;
}

/** The score over the companies whose lines the record held in its first week (2026-12-02 to 2026-12-07: the S&P 500
 * set it began with). Since 2026-12-08 every company of the desk's registry joins the record (lab rule u1, the index
 * lists only filters); the set-up's note of that day reports each measure over all companies and over this set, so the
 * set stays readable on its own. */
export interface OutlookForwardSet {
  set: string;
  companies: number;
  ciks: number[];
  record: OutlookForwardScore["record"];
  counts: OutlookForwardScore["counts"];
  units: OutlookForwardScore["units"];
  second: OutlookForwardScore["second"];
  apart: OutlookForwardScore["apart"];
  level: OutlookForwardScore["level"];
  account: OutlookForwardAccount | null;
  standing: string;
}
