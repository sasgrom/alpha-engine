/**
 * A company's debt and what refinancing it would cost today (rule rf1), from four inputs the desk already builds: the
 * maturity table of its latest 10-K (worker/lib/debt-maturities.ts), its last four quarters in the Screener's file
 * (debt, interest expense, operating income), its market value, and today's corporate yields by rating (the bonds
 * view's file).
 *
 * - Rate paid: interest expense of the last four quarters over the debt at the last quarter's end.
 * - Interest coverage: operating income (or, without that line, pre-tax income plus interest expense) of the last
 *   four quarters over interest expense, the measure of Damodaran's synthetic rating ("Interest Coverage Ratio = EBIT /
 *   Interest Expenses").
 * - Estimated rating: Damodaran's table of January 2026 (pages.stern.nyu.edu/~adamodar, ratings.xls, the sheet "Start
 *   here Ratings sheet"): the large non-financial firms' cut-offs at a market value of $5 billion or more, the smaller
 *   and riskier firms' below it ("Small: <$5 billion"). Each band from its lower bound up to the next band's. Not formed
 *   for financial companies: his financial-firm table reads long-term interest only, which the statements do not split.
 *   Nor for real estate companies: their operating income is after the depreciation of their properties, so coverage
 *   by EBIT places a landlord with steady rents among the defaulted (Ventas at 0.35, a C).
 * - Today's yield for the rating: the ICE BofA US corporate index of the rating's letter grade (AAA, AA, A, BBB, BB, B,
 *   CCC and lower), its effective yield on the bonds file's day.
 * - Refinancing: the principal due in the 10-K's first two years, repaid with new debt at today's yield instead of the
 *   rate paid now; the added interest a year, and its share of the four quarters' operating income. Not formed where
 *   the rate paid stands above today's yield of the estimated rating: then the interest expense holds more than the
 *   interest on borrowings (finance leases, whose liabilities the debt leaves out; fees; deposits) or the market rates
 *   the company below its coverage, and the difference would show a saving that is not there.
 * - A complete table whose total stands more than a quarter above or below the last quarter's debt is marked (debt
 *   repaid, raised or moved since the 10-K); a table with untagged years only when its total stands more than a
 *   quarter above.
 */
import type { BondMeasure, DeskBonds } from "../../contracts/desk-bonds";
import { DEBT_RATING_BANDS, type DebtRatingClass, type DeskCompanyDebt, type DeskDebtCompany, type DeskDebtRefinancing, type DeskDebtSummary, type DeskScreenCompany } from "../../contracts/desk-company";
import type { DebtMaturities } from "./debt-maturities";

export const DEBT_REFINANCING_RULE = "rf1";
/** Damodaran's line between the two non-financial tables: a market value of $5 billion. */
export const LARGE_FIRM_VALUE = 5e9;
/** A maturity table this far above or below the last quarter's debt is marked. */
export const TABLE_APART = 0.25;

/** The ICE BofA index of each class's letter grade, and its effective yield series. */
export const RATING_INDEX: Record<DebtRatingClass, { grade: string; seriesId: string }> = (() => {
  const grade = (name: string, seriesId: string) => ({ grade: name, seriesId });
  const aaa = grade("AAA", "BAMLC0A1CAAAEY"), aa = grade("AA", "BAMLC0A2CAAEY"), a = grade("A", "BAMLC0A3CAEY"), bbb = grade("BBB", "BAMLC0A4CBBBEY");
  const bb = grade("BB", "BAMLH0A1HYBBEY"), b = grade("B", "BAMLH0A2HYBEY"), ccc = grade("CCC and lower", "BAMLH0A3HYCEY");
  return { "Aaa/AAA": aaa, "Aa2/AA": aa, "A1/A+": a, "A2/A": a, "A3/A-": a, "Baa2/BBB": bbb, "Ba1/BB+": bb, "Ba2/BB": bb, "B1/B+": b, "B2/B": b, "B3/B-": b, "Caa/CCC": ccc, "Ca2/CC": ccc, "C2/C": ccc, "D2/D": ccc };
})();

/** The class a coverage falls in. */
export function syntheticRating(coverage: number, table: "large" | "small"): DebtRatingClass {
  return DEBT_RATING_BANDS[table].find(([floor]) => coverage >= floor)![1];
}

/** Below BBB: the speculative grades. */
export const speculative = (rating: DebtRatingClass) => !["Aaa/AAA", "Aa2/AA", "A1/A+", "A2/A", "A3/A-", "Baa2/BBB"].includes(rating);

const round = (value: number, places = 6) => Math.round(value * 10 ** places) / 10 ** places;

/** One company's debt and refinancing entry. */
export function debtRefinancing(params: {
  company: { cik: number; ticker: string; sector: string | null; marketCap: number | null };
  screen: DeskScreenCompany | null;
  maturities: DebtMaturities | string;
  yields: Map<string, BondMeasure>;
  /** The latest 10-K year's interest on finance leases, where tagged (financeLeaseInterest). */
  leaseInterest?: { end: string; value: number } | null;
}): DeskDebtCompany {
  const { company, screen, maturities } = params;
  const table = typeof maturities === "string" ? null : maturities;
  const debt = screen?.debt ?? null;
  const interest = screen?.interestExpense ?? null;
  const ebit = screen?.operatingIncome ?? screen?.ebit ?? null;
  const ebitFrom = screen?.operatingIncome != null ? "operatingIncome" : screen?.ebit != null ? "pretaxPlusInterest" : null;
  const ratePaid = debt && debt > 0 && interest != null && interest > 0 ? round(interest / debt) : null;
  const financial = company.sector === "Financials";
  const realEstate = company.sector === "Real Estate";
  let rating: DeskDebtCompany["rating"] = null;
  let ratingWhy: string | null = null;
  if (financial) ratingWhy = "a financial company's interest expense includes what it pays on deposits, policies and funding; Damodaran's financial-firm table reads long-term interest only, which the statements do not split";
  else if (realEstate) ratingWhy = "a real estate company's operating income is after the depreciation of its properties, which interest coverage by EBIT, the measure of Damodaran's table, does not allow for";
  else if (!debt || debt <= 0) ratingWhy = "the standard fundamentals hold no debt at the last quarter";
  else if (interest == null || interest <= 0) ratingWhy = "the standard fundamentals hold no interest expense for all of the last four quarters";
  else if (ebit == null) ratingWhy = "the standard fundamentals hold neither operating income nor pre-tax income for all of the last four quarters";
  else if (company.marketCap == null) ratingWhy = "no market value to choose Damodaran's table";
  else {
    const coverage = round(ebit / interest, 4);
    const size = company.marketCap >= LARGE_FIRM_VALUE ? "large" : "small";
    const grade = syntheticRating(coverage, size);
    const index = RATING_INDEX[grade];
    const measure = params.yields.get(index.seriesId);
    rating = { coverage, table: size, rating: grade, speculative: speculative(grade), grade: index.grade, seriesId: index.seriesId, yield: measure?.now ? { date: measure.now.date, value: round(measure.now.value / 100) } : null };
  }
  let refinance: DeskDebtCompany["refinance"] = null;
  let refinanceWhy: string | null = null;
  if (!table) refinanceWhy = typeof maturities === "string" ? maturities : null;
  else if (table.due[0] === null || table.due[1] === null) refinanceWhy = "the 10-K's table does not tag both of its first two years";
  else if (!rating) refinanceWhy = ratingWhy;
  else if (!rating.yield) refinanceWhy = `no effective yield of the ICE BofA ${rating.grade} index in the bonds file`;
  else if (ratePaid === null) refinanceWhy = "no rate paid (interest expense over debt)";
  else if (ratePaid > rating.yield.value) refinanceWhy = `the rate paid (${(ratePaid * 100).toFixed(2)}%) stands above today's ${(rating.yield.value * 100).toFixed(2)}% of its estimated rating: the interest expense holds more than the interest on its borrowings (finance leases, fees, deposits) or the market rates it below its coverage`;
  else {
    const amount = table.due[0] + table.due[1];
    const added = round(amount * (rating.yield.value - ratePaid), 0);
    refinance = { amount, added, share: ebit != null && ebit > 0 ? round(added / ebit) : null };
  }
  const complete = table ? table.due.every((value) => value !== null) : false;
  const apart = table && debt && debt > 0 ? (complete ? Math.abs(table.total / debt - 1) : table.total / debt - 1) > TABLE_APART : false;
  return {
    cik: company.cik,
    ticker: company.ticker,
    maturities: table,
    maturitiesWhy: typeof maturities === "string" ? maturities : null,
    tableApart: apart,
    debt,
    debtEnd: screen?.periodEnd ?? null,
    interestExpense: interest,
    ebit,
    ebitFrom,
    ratePaid,
    leaseInterest: params.leaseInterest ?? null,
    rating,
    ratingWhy: rating ? null : ratingWhy,
    refinance,
    refinanceWhy: refinance ? null : refinanceWhy,
  };
}

/** The bonds file's effective yields by rating, keyed by series. */
export function ratingYields(bonds: DeskBonds | null): Map<string, BondMeasure> {
  const ids = new Set(Object.values(RATING_INDEX).map((index) => index.seriesId));
  return new Map((bonds?.measures ?? []).filter((measure) => ids.has(measure.id)).map((measure) => [measure.id, measure]));
}

/** One company's debt card; null without the file or without the company in it. */
export function companyDebt(file: DeskDebtRefinancing | null, cik: number): DeskCompanyDebt | null {
  const company = file?.companies.find((entry) => entry.cik === cik);
  return file && company ? { rule: file.rule, builtAt: file.builtAt, yieldsBuiltAt: file.yieldsBuiltAt, company } : null;
}

/** The Screener's and the Portfolio's debt columns of every company; null without the file. */
export function debtSummary(file: DeskDebtRefinancing | null): DeskDebtSummary | null {
  if (!file) return null;
  const days = file.companies.flatMap((entry) => (entry.rating?.yield ? [entry.rating.yield.date] : [])).sort();
  return {
    rule: file.rule,
    builtAt: file.builtAt,
    yieldsOn: days.at(-1) ?? null,
    companies: file.companies.map((entry) => ({
      cik: entry.cik,
      rating: entry.rating?.rating ?? null,
      grade: entry.rating?.grade ?? null,
      speculative: entry.rating?.speculative ?? null,
      coverage: entry.rating?.coverage ?? null,
      added: entry.refinance?.added ?? null,
      share: entry.refinance?.share ?? null,
    })),
  };
}
