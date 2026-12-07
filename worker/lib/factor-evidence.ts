/**
 * The factor wiki's measured evidence: each definition joined to the research record's measurement of the same
 * measure (the lab's fable1 factor test, `src/research/fable1/factor_test.py`): the monthly rank correlation of the
 * measure with the next month's return across the S&P 500 members, by era. Only a measure the lab computed the same
 * way is joined; the ratios the wiki states as price over a figure were measured as the figure over price and say so.
 *
 * A second test (`factor_wiki_test.py`, set-up w1, pre-registered) measured the eight entries the first never
 * computed (Piotroski, Altman, Beneish, SUE, implied growth, value to price, the P/E against its own history, net debt
 * to EBITDA) from the standard fundamentals point in time, and every measure of both tests inside sectors: each
 * member ranked among its own sector's members, on the measure and on the return.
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
  /** The same eras with each member ranked among its sector's members on the measure and on the return. */
  insideSectors?: FactorEvidenceEra[];
  /** Members with a value in a typical month of the point-in-time era (the second test's measures: not every member has one). */
  names?: number;
  /** The sign the literature expects, fixed before the second test ran. */
  expected?: 1 | -1;
}

/** The second test's source and its counts inside sectors. */
export interface FactorEvidenceWiki {
  source: string;
  sourceSha256: string;
  sourceModified: string;
  script: string;
  setup: string;
  /** The measures ranked inside sectors (both tests', the foresight ceiling left out) and those whose t reached 2 in size. */
  insideSectors: { measures: number; passing: number; chance: number };
}

export interface FactorEvidenceFile {
  schemaVersion: 2;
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
  /** The second test (the eight entries, and every measure inside sectors); null when only the first was read. */
  wiki: FactorEvidenceWiki | null;
  factors: Record<string, FactorEvidenceEntry>;
}

/** The second test's output (factor_wiki_test.json). */
export interface LabWikiTest {
  setup: string;
  ic: Record<string, Record<string, LabIcEra>>;
  icInsideSectors: Record<string, Record<string, LabIcEra>>;
  namesAMonth: Record<string, number>;
  expectedSign: Record<string, number>;
}

/** The wiki entries the lab measured, by the wiki's key. */
export const FACTOR_EVIDENCE_MAP: Record<string, { feature: string; measure: string; inverse?: boolean; test?: "wiki" }> = {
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
  // the second test (set-up w1): the registry's own formulas on the standard fundamentals, point in time
  sue: { feature: "sue", test: "wiki", measure: "the latest quarter's diluted EPS less the same quarter's a year before, over the deviation of the last eight such differences (at least six), all on one share basis" },
  fScore: { feature: "fScore", test: "wiki", measure: "Piotroski's nine checks on trailing-year figures against the year before, counted only where all nine can be answered; no banks or insurers" },
  altmanZ: { feature: "altmanZ", test: "wiki", measure: "1.2 × working capital / assets + 1.4 × retained earnings / assets + 3.3 × pre-tax income TTM / assets + 0.6 × market cap / total liabilities + revenue TTM / assets; no banks or insurers" },
  beneishM: { feature: "beneishM", test: "wiki", measure: "the eight-index score on trailing-year figures against the year before, only where every index has its inputs; no banks or insurers" },
  impliedGrowth: { feature: "impliedGrowth", test: "wiki", measure: "the growth that makes ten years of discounted free cash flow equal the market cap, at a discount rate of 4% + beta × 5%; positive free cash flow only, no banks or insurers" },
  vpRatio: { feature: "vpRatio", test: "wiki", measure: "residual-income value (book equity, the return on equity fading over ten years to the cost of equity) / market cap; where equity is near zero the formula runs away (0.8% of company-months)" },
  peZ: { feature: "peZ", test: "wiki", measure: "the P/E less its own mean over the 60 month ends before, in their deviations (at least 24 month ends with a P/E; positive earnings only)" },
  netDebtToEbitda: { feature: "netDebtToEbitda", test: "wiki", measure: "(debt − cash) / (operating income TTM + depreciation and amortization TTM); positive EBITDA only, no banks or insurers" },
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
  wiki?: { test: LabWikiTest; meta: Pick<FactorEvidenceWiki, "source" | "sourceSha256" | "sourceModified" | "script"> },
): FactorEvidenceFile {
  const erasOf = (eras: Record<string, LabIcEra>) => Object.entries(eras).map(([label, era]) => ({ label, pointInTime: !label.includes("*"), ic: era.ic, t: era.t, months: era.months }));
  const factors: Record<string, FactorEvidenceEntry> = {};
  for (const [key, entry] of Object.entries(FACTOR_EVIDENCE_MAP)) {
    // without the second test its eight entries stay unmeasured
    if (entry.test === "wiki" && !wiki) continue;
    const from = entry.test === "wiki" ? wiki!.meta.source : meta.source;
    const eras = (entry.test === "wiki" ? wiki!.test.ic : ic)[entry.feature];
    if (!eras?.[POINT_IN_TIME_ERA]) throw new Error(`${entry.feature} (${key}) has no ${POINT_IN_TIME_ERA} result in ${from}`);
    factors[key] = { feature: entry.feature, measure: entry.measure, inverse: entry.inverse ?? false, eras: erasOf(eras) };
    if (!wiki) continue;
    const inside = wiki.test.icInsideSectors[entry.feature];
    if (!inside?.[POINT_IN_TIME_ERA]) throw new Error(`${entry.feature} (${key}) has no ${POINT_IN_TIME_ERA} result inside sectors in ${wiki.meta.source}`);
    factors[key].insideSectors = erasOf(inside);
    if (entry.test === "wiki") {
      const sign = wiki.test.expectedSign[entry.feature];
      if (sign !== 1 && sign !== -1) throw new Error(`${entry.feature} (${key}) has no expected sign in ${wiki.meta.source}`);
      factors[key].expected = sign;
      factors[key].names = wiki.test.namesAMonth[entry.feature];
    }
  }
  // the foresight ceiling (fed the real next quarter) is no public measure: it is left out of the counts
  const count = (block: Record<string, Record<string, LabIcEra>>) => {
    const tested = Object.entries(block).filter(([name]) => !FORESIGHT.has(name)).map(([, eras]) => eras);
    return { measures: tested.length, passing: tested.filter((eras) => Math.abs(eras[POINT_IN_TIME_ERA]?.t ?? 0) >= 2).length };
  };
  const chanceOf = (measures: number) => Math.round(measures * 0.05 * 10) / 10;
  const across = count({ ...ic, ...(wiki?.test.ic ?? {}) });
  const inside = wiki ? count(wiki.test.icInsideSectors) : null;
  return {
    schemaVersion: 2, ...meta, ...across, chance: chanceOf(across.measures),
    wiki: wiki && inside ? { ...wiki.meta, setup: wiki.test.setup, insideSectors: { ...inside, chance: chanceOf(inside.measures) } } : null,
    factors,
  };
}
