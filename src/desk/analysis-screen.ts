/**
 * The company page's cards read at one close for every company we hold: the Screener's analysis columns (strategy
 * plan of 2026-12-08, stage 3). One row a company, each figure by the module that draws its card, so the Screener
 * and the company page cannot read a rule two ways:
 *   - red flags and the quality score: the lab's rule qf1 as the desk file carries it (company-profile.ts);
 *   - Buffett's rules: quality.ts, at the latest fiscal year;
 *   - return on equity, return on invested capital, operating margin, cash conversion: economics.ts, at its last
 *     period (the last four quarters);
 *   - today's profit held for ever as a share of the market value: priced-in.ts, at the 5% equity premium;
 *   - Greenblatt's measures and rank: magic-formula.ts; Graham's count, the growth rate, the P/E over it and
 *     Piotroski's score: rule-sets.ts.
 * A figure a card does not form (finance and real estate on the economics and price cards) is null, and so is every
 * figure that sets the price against four quarters holding a business since distributed (distributed.ts).
 * Descriptions, not signals. The builder is scripts/build-desk-analysis.mts.
 */
import type { DeskAnalysisRow, DeskCompanyStatements, DeskDistributed, DeskProfileRow } from "@contracts/desk-company";
import { DESK_PROFILE_FLAGS } from "@contracts/desk-company";
import { flagState } from "./company-profile";
import { economicsView, isFinancialCompany, statementReader } from "./economics";
import { isRanked, type MagicMeasures, type MagicRank } from "./magic-formula";
import { PRICED_IN_PREMIUMS, pricedInView } from "./priced-in";
import { qualityView } from "./quality";
import { ruleSetsQuarter, ruleSetsView, type RuleLine, type RuleSet, type RuleSetKey } from "./rule-sets";

/** The equity premium of the Screener's column: the middle one of the card's three. */
export const ANALYSIS_PREMIUM = 0.05;

export interface AnalysisMarket {
  sector: string | null;
  /** The company's industry, which tells a fee business of the Financials or Real Estate sector from a bank or a trust; absent, the sector decides. */
  industry?: string | null;
  marketValue: number | null;
  close: number | null;
  /** Diluted earnings per share of the last four quarters and the P/E on them, as the page header shows them. */
  eps: number | null;
  pe: number | null;
  dividendsLastYear: number | null;
  magic: MagicMeasures | MagicRank | null;
  treasury: { value: number; date: string } | null;
  cpi: number | null;
  /** The mark of the company's row in the Screener's file; null without one. */
  distributed: DeskDistributed | null;
}

const verdicts = (lines: RuleLine[]) => {
  const judged = lines.filter((line) => !line.why && (line.state === "pass" || line.state === "fail" || line.state === "near"));
  return { passed: judged.filter((line) => line.state === "pass").length, read: judged.length };
};

/** One company's row; `data` is its statements file (null without one), `profile` its row of the profile file. */
export function analysisRow(cik: number, data: DeskCompanyStatements | null, profile: DeskProfileRow | null, market: AnalysisMarket): DeskAnalysisRow {
  const magic = market.magic;
  const row: DeskAnalysisRow = {
    cik, asOf: null, distributed: market.distributed,
    flags: profile ? { raised: DESK_PROFILE_FLAGS.filter((flag) => flagState(profile, flag) === "raised"), read: DESK_PROFILE_FLAGS.filter((flag) => flagState(profile, flag) !== "none") } : null,
    quality: profile?.quality ? { score: profile.quality.score, place: profile.quality.place, of: profile.quality.of } : null,
    buffett: null, roe: null, roic: null, operatingMargin: null, cashConversion: null, priceToBook: null, steadyShare: null,
    // the multiple needs only the enterprise value and the operating income, both above zero: a company without a rank can have it
    enterpriseMultiple: magic && !magic.excluded && magic.ebit !== null && magic.ebit > 0 && magic.enterpriseValue !== null && magic.enterpriseValue > 0 ? magic.enterpriseValue / magic.ebit : null,
    returnOnCapital: isRanked(magic) ? magic.returnOnCapital : null,
    magicRank: isRanked(magic) ? magic.rank : null,
    graham: null, growth: null, peg: null, fScore: null,
  };
  if (!data) return row;
  const financial = isFinancialCompany(market.sector, market.industry);

  if (data.years.length) {
    const buffett = qualityView(data);
    if (buffett.ruled > 0) row.buffett = { passed: buffett.passedLatest, ruled: buffett.ruled, stacked: buffett.stacked };
  }

  const economics = economicsView(data);
  const latest = (key: string): number | null => {
    for (const group of economics.groups) { const found = group.rows.find((entry) => entry.key === key); if (found) return found.cells.at(-1)?.value ?? null; }
    return null;
  };
  row.roe = latest("roe");
  if (!financial) {
    row.roic = latest("roic");
    row.operatingMargin = latest("operatingMargin");
    row.cashConversion = latest("conversion");
    const priced = pricedInView(data, { marketValue: market.marketValue, treasury: market.treasury, cpi: market.cpi, distributed: market.distributed });
    row.steadyShare = priced.columns[PRICED_IN_PREMIUMS.indexOf(ANALYSIS_PREMIUM as typeof PRICED_IN_PREMIUMS[number])]?.steadyShare ?? null;
  }

  const quarter = ruleSetsQuarter(data);
  const sets = ruleSetsView(data, { sector: market.sector, industry: market.industry, marketValue: market.marketValue, close: market.close, eps: market.eps, pe: market.pe, dividendsLastYear: market.dividendsLastYear, magic, distributed: market.distributed });
  if (quarter === null || !sets) return row;
  row.asOf = sets.asOf;
  const equity = statementReader(data).inputs(quarter).now.equity;
  // a balance sheet older than the distribution is that of the company before it
  const stale = market.distributed !== null && market.distributed.date > sets.asOf;
  if (!stale && equity !== null && equity > 0 && market.marketValue !== null && market.marketValue > 0) row.priceToBook = market.marketValue / equity;
  const set = (key: RuleSetKey): RuleSet => sets.sets.find((entry) => entry.key === key)!;
  const line = (key: RuleSetKey, name: string) => set(key).lines.find((entry) => entry.key === name);
  const graham = verdicts(set("graham").lines);
  if (graham.read > 0) row.graham = graham;
  const growth = line("lynch", "growth");
  row.growth = growth && !growth.why ? growth.value : null;
  const peg = line("lynch", "peg");
  row.peg = peg && !peg.why ? peg.value : null;
  const fScore = verdicts(set("piotroski").lines);
  if (fScore.read > 0) row.fScore = fScore;
  return row;
}
