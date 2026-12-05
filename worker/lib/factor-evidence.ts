/**
 * The factor wiki's measured evidence: each definition joined to the research record's measurement of the same
 * measure (the lab's fable1 factor test, `src/research/fable1/factor_test.py`): the monthly rank correlation of the
 * measure with the next month's return across the S&P 500 members, by era. Only a measure the lab computed the same
 * way is joined; the ratios the wiki states as price over a figure were measured as the figure over price and say so.
 */

/** One era of the lab's output: rank correlation (Spearman), its t across months, and the months counted. */
export interface LabIcEra {
  ic: number;
  t: number;
  months: number;
}

export interface FactorEvidenceEra extends LabIcEra {
  /** The lab's label, e.g. "clean 2019Q4-2026"; a star marks an era of today's members only. */
  label: string;
  /** Members as they were on each month end (true), or today's members by the date they joined (false). */
  pointInTime: boolean;
}

export interface FactorEvidenceEntry {
  /** The lab's column. */
  feature: string;
  /** What the lab computed, in words. */
  measure: string;
  /** The wiki's ratio is the inverse of the measure (P/E against earnings yield). */
  inverse: boolean;
  eras: FactorEvidenceEra[];
}

export interface FactorEvidenceFile {
  schemaVersion: 1;
  source: string;
  sourceSha256: string;
  sourceModified: string;
  script: string;
  /** The decision month ends of the point-in-time era, and the number of measures tested together. */
  firstMonth: string;
  lastMonth: string;
  measures: number;
  /** Public measures (single figures, composites, models; the foresight ceiling left out) whose point-in-time t
   * reached 2 in size, and how many chance alone would give at 5%. */
  passing: number;
  chance: number;
  factors: Record<string, FactorEvidenceEntry>;
}

/** The wiki entries the lab measured, by the wiki's key. */
export const FACTOR_EVIDENCE_MAP: Record<string, { feature: string; measure: string; inverse?: boolean }> = {
  accruals: { feature: "f_accruals", measure: "(net income TTM − operating cash flow TTM) / total assets at the period end" },
  grossProfitability: { feature: "f_gpa", measure: "gross profit TTM / total assets" },
  assetGrowth: { feature: "f_assetGrowth", measure: "the log of total assets over total assets a year earlier (the same order as the ratio − 1)" },
  momentum122: { feature: "mom12_1", measure: "total return from the month end twelve months before to the month end one month before" },
  high52: { feature: "hi52", measure: "the close over the highest close of the last 252 sessions, less 1 (total-return closes)" },
  earningsYield: { feature: "f_ep", measure: "net income TTM / market cap" },
  peRatio: { feature: "f_ep", measure: "earnings yield, net income TTM / market cap: a high yield is a low P/E", inverse: true },
  bookToMarket: { feature: "f_bp", measure: "shareholders' equity / market cap" },
  fcfYield: { feature: "f_fcfp", measure: "free cash flow TTM / market cap" },
  salesYield: { feature: "f_sp", measure: "revenue TTM / market cap" },
  ocfYield: { feature: "f_cfp", measure: "operating cash flow TTM / market cap" },
  evEbitda: { feature: "f_ebitdaEv", measure: "EBITDA TTM / (market cap + debt − cash): a high figure is a low EV/EBITDA", inverse: true },
  evEbit: { feature: "f_ebitEv", measure: "EBIT TTM / (market cap + debt − cash): a high figure is a low EV/EBIT", inverse: true },
  buybackYield: { feature: "f_buybackYield", measure: "repurchases of common stock TTM / market cap: one part of the wiki's yield (the change in shares and the dividends are measured apart)" },
};

/** The research record's families (src/desk/evidence.ts) that speak of a wiki entry, by the wiki's key. */
export const FACTOR_FAMILIES: Record<string, string[]> = {
  accruals: ["fundamentals"],
  grossProfitability: ["quality", "fundamentals"],
  assetGrowth: ["fundamentals"],
  buybackYield: ["fundamentals"],
  momentum122: ["momentum"],
  high52: ["momentum"],
  sue: ["consensus"],
  earningsYield: ["fundamentals"],
  peRatio: ["fundamentals"],
  bookToMarket: ["quality", "fundamentals"],
  fcfYield: ["fundamentals"],
  salesYield: ["fundamentals"],
  ocfYield: ["fundamentals"],
  evEbitda: ["fundamentals"],
  evEbit: ["fundamentals"],
};

/** The lab's readings that use the future (the engine fed the real next quarter): not counted among the measures. */
const FORESIGHT = new Set(["predF"]);

/** The point-in-time era of the lab's output (members as they were, with former members). */
export const POINT_IN_TIME_ERA = "clean 2019Q4-2026";

/**
 * Joins the lab's per-measure results to the wiki's keys. Throws when a mapped measure is missing from the source or
 * lacks the point-in-time era: the file would then not be the one the map was written against.
 */
export function buildFactorEvidence(
  ic: Record<string, Record<string, LabIcEra>>,
  meta: Pick<FactorEvidenceFile, "source" | "sourceSha256" | "sourceModified" | "script" | "firstMonth" | "lastMonth">,
): FactorEvidenceFile {
  const factors: Record<string, FactorEvidenceEntry> = {};
  for (const [key, entry] of Object.entries(FACTOR_EVIDENCE_MAP)) {
    const eras = ic[entry.feature];
    if (!eras?.[POINT_IN_TIME_ERA]) throw new Error(`${entry.feature} (${key}) has no ${POINT_IN_TIME_ERA} result in ${meta.source}`);
    factors[key] = {
      feature: entry.feature,
      measure: entry.measure,
      inverse: entry.inverse ?? false,
      eras: Object.entries(eras).map(([label, era]) => ({ label, pointInTime: !label.includes("*"), ic: era.ic, t: era.t, months: era.months })),
    };
  }
  // the foresight ceiling (fed the real next quarter) is no public measure: it is left out of the count
  const tested = Object.entries(ic).filter(([name]) => !FORESIGHT.has(name)).map(([, eras]) => eras);
  const measures = tested.length;
  const passing = tested.filter((eras) => Math.abs(eras[POINT_IN_TIME_ERA]?.t ?? 0) >= 2).length;
  return { schemaVersion: 1, ...meta, measures, passing, chance: Math.round(measures * 0.05 * 10) / 10, factors };
}
