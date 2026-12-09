import { describe, expect, it } from "vitest";
import { bondPrice, bondRisk, bondYield, type BondTerms } from "./bond-math";

const fiveYear: BondTerms = { coupon: 0.05, years: 5, frequency: 1, face: 1000 };

describe("bond arithmetic", () => {
  it("prices a bond at par when its yield equals its coupon, under either frequency", () => {
    expect(bondPrice(fiveYear, 0.05)).toBeCloseTo(1000, 9);
    expect(bondPrice({ ...fiveYear, frequency: 2 }, 0.05)).toBeCloseTo(1000, 9);
    expect(bondPrice(fiveYear, 0)).toBeCloseTo(1250, 9);
  });

  it("finds the yield of a 5-year 5% annual bond at $900 and at $1,100", () => {
    expect(bondYield(fiveYear, 900)! * 100).toBeCloseTo(7.47, 2);
    expect(bondYield(fiveYear, 1100)! * 100).toBeCloseTo(2.83, 2);
    expect(bondPrice(fiveYear, bondYield(fiveYear, 900)!)).toBeCloseTo(900, 6);
    expect(bondYield(fiveYear, 0)).toBeNull();
  });

  it("loses 4.2% on a 5-year and 13.76% on a 30-year par bond when yields rise from 5% to 6%", () => {
    expect(bondRisk(fiveYear, 0.05).move(0.01) * 100).toBeCloseTo(-4.21, 2);
    expect(bondRisk({ ...fiveYear, years: 30 }, 0.05).move(0.01) * 100).toBeCloseTo(-13.76, 2);
  });

  it("gives a zero-coupon bond a Macaulay duration equal to its maturity and agrees with the duration-convexity approximation", () => {
    const zero = bondRisk({ coupon: 0, years: 10, frequency: 2, face: 100 }, 0.04);
    expect(zero.macaulay).toBeCloseTo(10, 9);
    expect(zero.modified).toBeCloseTo(10 / 1.02, 9);
    const par = bondRisk(fiveYear, 0.05);
    expect(par.currentYield).toBeCloseTo(0.05, 9);
    const shift = 0.001;
    expect(par.move(shift)).toBeCloseTo(-par.modified * shift + 0.5 * par.convexity * shift ** 2, 6);
  });
});
