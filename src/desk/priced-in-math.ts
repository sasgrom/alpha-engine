/**
 * The arithmetic of price-implied expectations (Rappaport and Mauboussin, "Expectations Investing", revised edition
 * 2021; the authors' online tutorial 8 and its spreadsheet, read at expectationsinvesting.com on 2026-12-08). Nothing
 * here knows a company: src/desk/priced-in.ts reads the drivers from the statements and asks these functions.
 *
 * The authors' steps, as their spreadsheet computes them:
 *   sales of year t = sales of year t-1 x (1 + growth);
 *   operating profit = sales x operating margin; NOPAT = operating profit x (1 - cash tax rate);
 *   investment = the year's added sales x (fixed-capital rate + working-capital rate);
 *   free cash flow = NOPAT - investment, discounted at the cost of capital;
 *   residual value after t years = NOPAT of year t x (1 + inflation) / (cost of capital - inflation), discounted t years;
 *   shareholder value = the discounted cash flows + the residual value + non-operating assets - debt.
 * With inflation 0 the residual value is the plain perpetuity NOPAT / cost of capital of the authors' 1997 and 2014
 * papers ("no value creation after the period"), and a forecast of 0 years is the steady-state value.
 * The test repeats the authors' Domino's case: $285 a share after one year, the $418 price after eight.
 */

export interface PriceDrivers {
  /** Sales of the last year: the base the forecast grows from. */
  sales: number;
  /** Sales growth a year. */
  growth: number;
  /** Operating profit over sales. */
  margin: number;
  /** Cash taxes over operating profit. */
  taxRate: number;
  /** Fixed capital invested for each dollar of added sales. */
  fixedRate: number;
  /** Working capital invested for each dollar of added sales. */
  workingRate: number;
}

export interface PriceClaims {
  /** Cash and securities the operations do not need. */
  nonOperating: number;
  debt: number;
}

/** The longest forecast the authors' spreadsheet reports; past it the answer is "more than 25". */
export const LONGEST_FORECAST = 25;

/** Shareholder value when the drivers hold for `years` years and no value is created after them. */
export function shareholderValue(drivers: PriceDrivers, years: number, cost: number, claims: PriceClaims, inflation = 0): number {
  const keep = drivers.margin * (1 - drivers.taxRate), invest = drivers.fixedRate + drivers.workingRate;
  let sales = drivers.sales, cashFlows = 0;
  for (let year = 1; year <= years; year++) {
    const next = sales * (1 + drivers.growth);
    cashFlows += (next * keep - (next - sales) * invest) / (1 + cost) ** year;
    sales = next;
  }
  const residual = (sales * keep * (1 + inflation)) / (cost - inflation) / (1 + cost) ** years;
  return cashFlows + residual + claims.nonOperating - claims.debt;
}

export type ImpliedYears =
  /** The steady-state value alone reaches the market value. */
  | { kind: "none" }
  /**
   * Where the value reaches the market value, between two whole years in proportion (the authors read Domino's
   * $417.7 at eight years against a $418 price as eight years: 8.01 here).
   */
  | { kind: "years"; years: number }
  /** The value rises with the years and has not reached the market value after the longest forecast. */
  | { kind: "beyond" }
  /** More years add no value at these drivers: no forecast reaches the market value. */
  | { kind: "never" };

/** The market-implied forecast period: how long the drivers must hold for the value to reach the market value. */
export function impliedYears(drivers: PriceDrivers, cost: number, claims: PriceClaims, marketValue: number, inflation = 0): ImpliedYears {
  let before = shareholderValue(drivers, 0, cost, claims, inflation);
  if (before >= marketValue) return { kind: "none" };
  for (let years = 1; years <= LONGEST_FORECAST; years++) {
    const value = shareholderValue(drivers, years, cost, claims, inflation);
    if (value >= marketValue) return { kind: "years", years: years - 1 + (marketValue - before) / (value - before) };
    if (value <= before) return { kind: "never" };
    before = value;
  }
  return { kind: "beyond" };
}

/**
 * True when a dollar of added sales is worth more than the capital it takes, so the value rises with growth. In the
 * steps above every year's sales carry the weight [margin after tax - investment rate x cost / (1 + cost)] and the last
 * year's [margin after tax x (1 + cost) / cost - investment rate]: both are positive exactly when this holds.
 */
export function growthAddsValue(drivers: Omit<PriceDrivers, "growth" | "sales">, cost: number): boolean {
  return (drivers.margin * (1 - drivers.taxRate) * (1 + cost)) / cost > drivers.fixedRate + drivers.workingRate;
}

/** The growth a year that the search covers: a market value outside it is named, not solved. */
export const GROWTH_RANGE: readonly [number, number] = [-0.5, 1];
const [LOWEST_GROWTH, HIGHEST_GROWTH] = GROWTH_RANGE;

/**
 * The sales growth that, held for `years` years with the other drivers, gives the market value. Null when added
 * sales add no value at these drivers (no growth explains a price then), or when no growth between -50% and +100% a
 * year reaches the market value.
 */
export function impliedGrowth(drivers: Omit<PriceDrivers, "growth">, years: number, cost: number, claims: PriceClaims, marketValue: number, inflation = 0): number | null {
  if (!growthAddsValue(drivers, cost)) return null;
  const gap = (growth: number) => shareholderValue({ ...drivers, growth }, years, cost, claims, inflation) - marketValue;
  let low = LOWEST_GROWTH, high = HIGHEST_GROWTH;
  if (!(gap(low) < 0 && gap(high) > 0)) return null;
  // the value rises with growth (growthAddsValue), so the root is the only one
  for (let step = 0; step < 60; step++) {
    const middle = (low + high) / 2;
    if (gap(middle) < 0) low = middle; else high = middle;
  }
  return (low + high) / 2;
}
