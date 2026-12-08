/**
 * Greenblatt's magic formula over the companies we hold (strategy plan of 2026-12-08, stage 1 part 5), from the
 * Screener's file and the market values of the snapshot. A description: the lab has run no test of it, and its
 * published record since 2010 is nil (the card gives it).
 *
 * The rule as published ("The Little Book That Beats the Market"; read in the Wikipedia summary of the book and in
 * Kreft's replication, Erasmus thesis 2022; research note practitioner_stock_screens.md, section 1): leave out
 * utilities, financial companies and foreign companies; rank every other company on the earnings yield, EBIT over
 * enterprise value, and on the return on capital, EBIT over net working capital plus net fixed assets; add the two
 * ranks; hold the 20 to 30 best.
 *
 * Our reading, said on the card:
 *   - EBIT is the operating income the company files for its last four quarters; a company that files none gets
 *     pre-tax income plus interest expense, as on the other cards;
 *   - enterprise value = market value of the equity + debt − cash and current investments (Kreft: "market value of
 *     equity + net interest-bearing debt"); preferred stock and outside interests are not added: the book's own
 *     treatment was not read at the source;
 *   - net working capital is current assets less current liabilities as the balance sheet prints them, and net fixed
 *     assets its net property, plant and equipment; whether the book takes excess cash out of the working capital was
 *     not read at the source either, so none is taken out;
 *   - real estate trusts are left out with the financial companies: they were financial companies when the book was
 *     written;
 *   - a company whose enterprise value or tangible capital is not above zero has no ratio and no rank;
 *   - a company whose four quarters hold a business it has since distributed has neither (distributed.ts).
 */
import type { DeskScreenCompany } from "@contracts/desk-company";
import { distributedWhy } from "./distributed";

export const MAGIC_EXCLUDED_SECTORS = new Set(["Financials", "Utilities", "Real Estate"]);
/** The formula holds the 20 to 30 best combined ranks. */
export const MAGIC_HELD = 30;

export interface MagicCompany {
  cik: number;
  sector: string | null;
  marketValue: number | null;
}

export interface MagicMeasures {
  /** EBIT of the last four quarters, and whether it is the filed operating income (else pre-tax income + interest). */
  ebit: number | null;
  ebitFiled: boolean;
  enterpriseValue: number | null;
  /** Net working capital + net fixed assets. */
  capital: number | null;
  earningsYield: number | null;
  returnOnCapital: number | null;
  /** Why the company has no rank, in the card's words; null when it is ranked. */
  why: string | null;
  /** The company's sector is one the formula leaves out. */
  excluded: boolean;
}

export interface MagicRank extends MagicMeasures {
  /** 1 = the highest; companies with equal figures share a rank. */
  yieldRank: number;
  capitalRank: number;
  /** The place of the two ranks added, 1 = the lowest sum. */
  rank: number;
  /** Companies ranked. */
  of: number;
}

const WHY = {
  sector: "the formula leaves out financial companies, real estate trusts and utilities",
  statements: "no figures from the company's statements",
  market: "no market value",
  operating: "the statements give no operating income, and no pre-tax income with interest expense",
  debt: "the statements give no debt figure the standard reads whole",
  cash: "the statements give no cash figure",
  working: "the balance sheet gives no current assets and current liabilities",
  fixed: "the balance sheet gives no property, plant and equipment line",
  value: "the enterprise value is not above zero: cash and investments exceed the market value and the debt",
  capital: "the tangible capital is not above zero: current liabilities exceed the current assets and the plant",
};

const blank = (why: string, over: Partial<MagicMeasures> = {}): MagicMeasures =>
  ({ ebit: null, ebitFiled: false, enterpriseValue: null, capital: null, earningsYield: null, returnOnCapital: null, why, excluded: false, ...over });

/** One company's two measures, or the reason it has none. */
export function magicMeasures(row: DeskScreenCompany | null | undefined, company: MagicCompany): MagicMeasures {
  if (company.sector !== null && MAGIC_EXCLUDED_SECTORS.has(company.sector)) return blank(WHY.sector, { excluded: true });
  if (!row) return blank(WHY.statements);
  const filed = row.operatingIncome ?? null, ebit = filed ?? row.ebit ?? null, shown = { ebit, ebitFiled: filed !== null };
  if (row.distributed) return blank(distributedWhy(row.distributed), shown);
  if (ebit === null) return blank(WHY.operating);
  if (company.marketValue === null || !(company.marketValue > 0)) return blank(WHY.market, shown);
  const debt = row.debt ?? null, cash = row.cash ?? null;
  if (debt === null) return blank(WHY.debt, shown);
  if (cash === null) return blank(WHY.cash, shown);
  const enterpriseValue = company.marketValue + debt - cash - (row.shortInvestments ?? 0);
  const currentAssets = row.currentAssets ?? null, currentLiabilities = row.currentLiabilities ?? null, fixed = row.netFixedAssets ?? null;
  if (currentAssets === null || currentLiabilities === null) return blank(WHY.working, { ...shown, enterpriseValue });
  if (fixed === null) return blank(WHY.fixed, { ...shown, enterpriseValue });
  const capital = currentAssets - currentLiabilities + fixed, both = { ...shown, enterpriseValue, capital };
  if (!(enterpriseValue > 0)) return blank(WHY.value, both);
  if (!(capital > 0)) return blank(WHY.capital, both);
  return { ...both, earningsYield: ebit / enterpriseValue, returnOnCapital: ebit / capital, why: null, excluded: false };
}

/** The formula over a list of companies: each company's measures, and its ranks where it has both. */
export function magicFormula(rows: DeskScreenCompany[], companies: MagicCompany[]): Map<number, MagicMeasures | MagicRank> {
  const byCik = new Map(rows.map((row) => [row.cik, row]));
  const measured = companies.map((company) => ({ cik: company.cik, measures: magicMeasures(byCik.get(company.cik), company) }));
  const ranked = measured.filter((entry) => entry.measures.why === null);
  /** 1 + the number of companies with a strictly better figure. */
  const place = (values: number[], better: (a: number, b: number) => boolean) => values.map((value) => 1 + values.filter((other) => better(other, value)).length);
  const higher = (a: number, b: number) => a > b, lower = (a: number, b: number) => a < b;
  const yieldRanks = place(ranked.map((entry) => entry.measures.earningsYield!), higher);
  const capitalRanks = place(ranked.map((entry) => entry.measures.returnOnCapital!), higher);
  const ranks = place(yieldRanks.map((rank, index) => rank + capitalRanks[index]), lower);
  const out = new Map<number, MagicMeasures | MagicRank>(measured.map((entry) => [entry.cik, entry.measures]));
  ranked.forEach((entry, index) => out.set(entry.cik, { ...entry.measures, yieldRank: yieldRanks[index], capitalRank: capitalRanks[index], rank: ranks[index], of: ranked.length }));
  return out;
}

export const isRanked = (entry: MagicMeasures | MagicRank | null | undefined): entry is MagicRank => !!entry && "rank" in entry;
