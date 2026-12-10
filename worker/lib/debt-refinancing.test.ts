import { describe, expect, it } from "vitest";
import type { BondMeasure } from "../../contracts/desk-bonds";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskScreenCompany } from "../../contracts/desk-company";
import { companyDebt, debtRefinancing, debtSummary, speculative, syntheticRating } from "./debt-refinancing";
import type { DebtMaturities } from "./debt-maturities";

const measure = (id: string, value: number): BondMeasure => ({ id, label: id, unit: "pct", frequency: "daily", source: "FRED", now: { date: "2026-12-08", value }, prior: null, yearAgo: null, rank: null, history: [] });
const YIELDS = new Map([["BAMLC0A1CAAAEY", 5.64], ["BAMLC0A3CAEY", 5.78], ["BAMLC0A4CBBBEY", 6.19], ["BAMLH0A3HYCEY", 18.37]].map(([id, value]) => [id as string, measure(id as string, value as number)]));
const screen = (figures: Partial<DeskScreenCompany>): DeskScreenCompany => ({
  cik: 1, ticker: "T", periodEnd: "2026-09-30", filed: "2026-11-01", revenue: null, revenueYearAgo: null, netIncome: null, freeCashFlow: null, epsDiluted: null, epsHow: null, dollarVolume: null, ...figures,
});
const TABLE: DebtMaturities = { end: "2025-12-31", filed: "2026-02-20", family: "debt", due: [8.65e9, 8.95e9, 6.91e9, 6.92e9, 7.02e9, 106.22e9], total: 144.67e9 };
const company = (sector = "Communication Services", marketCap: number | null = 2e11) => ({ cik: 1, ticker: "T", sector, marketCap });

describe("Damodaran's synthetic rating (January 2026)", () => {
  it("places a coverage in its band, each band from its lower bound up", () => {
    expect(syntheticRating(8.5, "large")).toBe("Aaa/AAA");
    expect(syntheticRating(3, "large")).toBe("A3/A-");
    expect(syntheticRating(2.99, "large")).toBe("Baa2/BBB");
    expect(syntheticRating(0.2, "large")).toBe("C2/C");
    expect(syntheticRating(-4, "large")).toBe("D2/D");
    expect(syntheticRating(12.49, "small")).toBe("Aa2/AA");
    expect(syntheticRating(3, "small")).toBe("Ba2/BB");
    expect(speculative("Baa2/BBB")).toBe(false);
    expect(speculative("Ba1/BB+")).toBe(true);
  });
});

describe("a company's debt and refinancing (rule rf1)", () => {
  it("forms the rate paid, the rating, its yield and the added interest of two years refinanced", () => {
    const result = debtRefinancing({ company: company(), screen: screen({ debt: 159.63e9, interestExpense: 7.466e9, operatingIncome: 23.58e9 }), maturities: TABLE, yields: YIELDS });
    expect(result.ratePaid).toBe(0.046771);
    expect(result.rating).toEqual({ coverage: 3.1583, table: "large", rating: "A3/A-", speculative: false, grade: "A", seriesId: "BAMLC0A3CAEY", yield: { date: "2026-12-08", value: 0.0578 } });
    // 17.6bn x (5.78% - 4.6771%)
    expect(result.refinance).toEqual({ amount: 17.6e9, added: 194_110_400, share: 0.008232 });
    expect(result.tableApart).toBe(false);
    expect(result.ebitFrom).toBe("operatingIncome");
  });

  it("uses pre-tax income plus interest where the standard has no operating income, and the small firms' table below $5 billion", () => {
    const result = debtRefinancing({ company: company("Industrials", 4e9), screen: screen({ debt: 1e9, interestExpense: 0.05e9, ebit: 0.2e9 }), maturities: TABLE, yields: YIELDS });
    expect(result.ebitFrom).toBe("pretaxPlusInterest");
    expect(result.rating).toMatchObject({ coverage: 4, table: "small", rating: "Baa2/BBB" });
  });

  it("forms no rating for financial and real estate companies and says why", () => {
    for (const sector of ["Financials", "Real Estate"]) {
      const result = debtRefinancing({ company: company(sector), screen: screen({ debt: 10e9, interestExpense: 0.5e9, operatingIncome: 1e9 }), maturities: TABLE, yields: YIELDS });
      expect(result.rating).toBeNull();
      expect(result.ratingWhy).toMatch(sector === "Financials" ? /^a financial company's interest expense/ : /^a real estate company's operating income is after the depreciation/);
      expect(result.refinanceWhy).toBe(result.ratingWhy);
      expect(result.ratePaid).toBe(0.05);
    }
  });

  it("forms no refinancing where the rate paid stands above the rating's yield, or the table lacks its first two years", () => {
    const above = debtRefinancing({ company: company(), screen: screen({ debt: 35.48e9, interestExpense: 3.223e9, operatingIncome: 163.19e9 }), maturities: TABLE, yields: YIELDS });
    expect(above.rating?.rating).toBe("Aaa/AAA");
    expect(above.refinance).toBeNull();
    expect(above.refinanceWhy).toMatch(/^the rate paid \(9\.08%\) stands above today's 5\.64% of its estimated rating/);
    const partial = debtRefinancing({ company: company(), screen: screen({ debt: 159.63e9, interestExpense: 7.466e9, operatingIncome: 23.58e9 }), maturities: { ...TABLE, due: [8.65e9, null, 1, 1, 1, 1] }, yields: YIELDS });
    expect(partial.refinanceWhy).toBe("the 10-K's table does not tag both of its first two years");
    const none = debtRefinancing({ company: company(), screen: null, maturities: "no maturity table of long-term debt in any 10-K", yields: YIELDS });
    expect(none).toMatchObject({ maturities: null, maturitiesWhy: "no maturity table of long-term debt in any 10-K", refinanceWhy: "no maturity table of long-term debt in any 10-K", ratingWhy: "the standard fundamentals hold no debt at the last quarter" });
  });

  it("marks a complete table a quarter apart from the debt either way, a partial one only above", () => {
    const base = { company: company(), yields: YIELDS, screen: screen({ debt: 100e9, interestExpense: 4e9, operatingIncome: 20e9 }) };
    expect(debtRefinancing({ ...base, maturities: { ...TABLE, total: 70e9 } }).tableApart).toBe(true);
    expect(debtRefinancing({ ...base, maturities: { ...TABLE, total: 80e9 } }).tableApart).toBe(false);
    expect(debtRefinancing({ ...base, maturities: { ...TABLE, due: [1, 1, 1, 1, 1, null], total: 40e9 } }).tableApart).toBe(false);
    expect(debtRefinancing({ ...base, maturities: { ...TABLE, due: [1, 1, 1, 1, 1, null], total: 130e9 } }).tableApart).toBe(true);
  });

  it("serves one company's card and the columns of all", () => {
    const entry = debtRefinancing({ company: company(), screen: screen({ debt: 159.63e9, interestExpense: 7.466e9, operatingIncome: 23.58e9 }), maturities: TABLE, yields: YIELDS });
    const file = { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, rule: "rf1", builtAt: "2026-12-09T15:00:00Z", source: "test", yieldsBuiltAt: "2026-12-09T14:00:00Z", companies: [entry] };
    expect(companyDebt(file, 1)?.company.ticker).toBe("T");
    expect(companyDebt(file, 2)).toBeNull();
    expect(companyDebt(null, 1)).toBeNull();
    expect(debtSummary(file)).toEqual({ rule: "rf1", builtAt: "2026-12-09T15:00:00Z", yieldsOn: "2026-12-08", companies: [{ cik: 1, rating: "A3/A-", grade: "A", speculative: false, coverage: 3.1583, added: 194_110_400, share: 0.008232 }] });
  });
});
