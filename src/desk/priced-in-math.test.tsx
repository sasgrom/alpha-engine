import { describe, expect, it } from "vitest";
import { growthAddsValue, impliedGrowth, impliedYears, shareholderValue, type PriceClaims, type PriceDrivers } from "./priced-in-math";

// The authors' own case (online tutorial 8 and its spreadsheet, September 2020), in millions of dollars: Domino's
// Pizza, 2019 sales 3,618.8, growth 7%, margin 17.5%, cash tax rate 16.5%, fixed-capital rate 15%, working-capital
// rate 10%, cost of capital 5.357%, inflation 1.6%, cash and securities 391.9, debt 4,170, 39.35 million shares, $418.
const DOMINOS: PriceDrivers = { sales: 3618.8, growth: 0.07, margin: 0.175, taxRate: 0.165, fixedRate: 0.15, workingRate: 0.1 };
const CLAIMS: PriceClaims = { nonOperating: 391.9, debt: 4170 };
const COST = 0.05357, INFLATION = 0.016, SHARES = 39.35, PRICE = 418;
const perShare = (years: number, inflation = INFLATION) => shareholderValue(DOMINOS, years, COST, CLAIMS, inflation) / SHARES;

describe("the arithmetic of price-implied expectations", () => {
  it("repeats the authors' Domino's case: $285 a share after one year, the price after eight", () => {
    // year one by hand: sales 3,872.1, NOPAT 565.8, investment 63.3, cash flow 502.5 (476.9 today), residual 15,301 (14,523 today)
    expect(perShare(1)).toBeCloseTo(285.18, 1);
    expect(perShare(7)).toBeLessThan(PRICE);
    expect(perShare(8)).toBeCloseTo(417.7, 1);
    // the authors read eight years: the price is reached a hundredth of a year into the ninth
    const period = impliedYears(DOMINOS, COST, CLAIMS, PRICE * SHARES, INFLATION);
    expect(period.kind === "years" && period.years).toBeCloseTo(8.01, 2);
  });

  it("is the steady-state value at no years, and the plain perpetuity without inflation", () => {
    const nopat = 3618.8 * 0.175 * (1 - 0.165);
    expect(shareholderValue(DOMINOS, 0, COST, CLAIMS)).toBeCloseTo(nopat / COST + 391.9 - 4170, 6);
    expect(shareholderValue(DOMINOS, 0, COST, CLAIMS, INFLATION)).toBeCloseTo((nopat * 1.016) / (COST - 0.016) + 391.9 - 4170, 6);
    // one year, by hand, without inflation
    const sales = 3618.8 * 1.07, profit = sales * 0.175 * 0.835, invested = (sales - 3618.8) * 0.25;
    expect(shareholderValue(DOMINOS, 1, COST, CLAIMS)).toBeCloseTo((profit - invested) / 1.05357 + profit / COST / 1.05357 + 391.9 - 4170, 6);
  });

  it("reads the forecast period at its ends", () => {
    const steady = shareholderValue(DOMINOS, 0, COST, CLAIMS);
    expect(impliedYears(DOMINOS, COST, CLAIMS, steady - 1)).toEqual({ kind: "none" });
    const soon = impliedYears(DOMINOS, COST, CLAIMS, steady + 1);
    expect(soon.kind === "years" && soon.years > 0 && soon.years < 0.01).toBe(true);
    const whole = impliedYears(DOMINOS, COST, CLAIMS, shareholderValue(DOMINOS, 12, COST, CLAIMS));
    expect(whole.kind === "years" && whole.years).toBeCloseTo(12, 9);
    expect(impliedYears(DOMINOS, COST, CLAIMS, shareholderValue(DOMINOS, 25, COST, CLAIMS) + 1)).toEqual({ kind: "beyond" });
    // sales that do not grow add nothing with the years; nor do sales that take more capital than they are worth
    expect(impliedYears({ ...DOMINOS, growth: 0 }, COST, CLAIMS, steady + 1)).toEqual({ kind: "never" });
    expect(impliedYears({ ...DOMINOS, fixedRate: 3 }, COST, CLAIMS, steady + 1)).toEqual({ kind: "never" });
  });

  it("finds the growth a market value needs, and only where growth adds value", () => {
    const { growth: _, ...rest } = DOMINOS;
    for (const growth of [-0.08, 0, 0.07, 0.22]) {
      const value = shareholderValue({ ...rest, growth }, 10, COST, CLAIMS);
      expect(impliedGrowth(rest, 10, COST, CLAIMS, value)).toBeCloseTo(growth, 8);
    }
    // a dollar of added sales keeps 14.6 cents a year for ever: worth 2.87 dollars at 5.357%, more than the 25 cents it takes
    expect(growthAddsValue(rest, COST)).toBe(true);
    expect(growthAddsValue({ ...rest, fixedRate: 2.9 }, COST)).toBe(false);
    expect(impliedGrowth({ ...rest, fixedRate: 2.9 }, 10, COST, CLAIMS, 20_000)).toBeNull();
    // a market value no growth up to 100% a year reaches
    expect(impliedGrowth(rest, 10, COST, CLAIMS, 1e12)).toBeNull();
  });

  it("gives a value that rises with growth exactly when growth adds value", () => {
    const { growth: _, ...rest } = DOMINOS;
    for (const fixedRate of [0.15, 1.5, 2.7, 2.9, 4]) {
      const drivers = { ...rest, fixedRate }, low = shareholderValue({ ...drivers, growth: 0.02 }, 12, COST, CLAIMS), high = shareholderValue({ ...drivers, growth: 0.03 }, 12, COST, CLAIMS);
      expect(high > low).toBe(growthAddsValue(drivers, COST));
    }
  });
});
