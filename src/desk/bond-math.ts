/**
 * Bond arithmetic for the bonds view's calculator: a fixed-coupon bond bought on a coupon date (no accrued interest),
 * a whole number of coupon periods to maturity, and the face repaid at maturity. Yields are annual rates compounded
 * at the coupon frequency (US Treasuries and most US corporates pay twice a year), as fractions (0.05 = 5%).
 */
export type CouponFrequency = 1 | 2;

export interface BondTerms {
  /** Annual coupon rate, as a fraction of face. */
  coupon: number;
  /** Years to maturity; rounded to whole coupon periods. */
  years: number;
  frequency: CouponFrequency;
  face: number;
}

const periodsOf = (terms: BondTerms) => Math.max(1, Math.round(terms.years * terms.frequency));

/** The price of the bond at a yield to maturity. */
export function bondPrice(terms: BondTerms, ytm: number): number {
  const n = periodsOf(terms), f = terms.frequency, rate = ytm / f, payment = (terms.coupon * terms.face) / f;
  if (Math.abs(rate) < 1e-12) return payment * n + terms.face;
  const discount = (1 + rate) ** -n;
  return (payment * (1 - discount)) / rate + terms.face * discount;
}

/**
 * The yield to maturity at which the bond's price equals `price`: bisection between a yield just above -100% a period
 * and 1,000% a year. Null when no yield in that range gives the price (a price at or below zero, or above every
 * payment summed when yields would have to fall below -100%).
 */
export function bondYield(terms: BondTerms, price: number): number | null {
  if (!(price > 0)) return null;
  let low = -0.99 * terms.frequency, high = 10;
  if (bondPrice(terms, low) < price || bondPrice(terms, high) > price) return null;
  for (let step = 0; step < 200; step++) {
    const mid = (low + high) / 2;
    if (bondPrice(terms, mid) > price) low = mid;
    else high = mid;
    if (high - low < 1e-12) break;
  }
  return (low + high) / 2;
}

export interface BondRisk {
  price: number;
  /** The annual coupon over the price. */
  currentYield: number;
  /** The weighted average time of the payments in years, weighted by their present values. */
  macaulay: number;
  /** The price's fall, as a share of the price, for a one-point (0.01) rise of the yield, to first order. */
  modified: number;
  /** The second-order term, in years squared. */
  convexity: number;
  /** The price change, as a share of the price, when the yield moves by `shift`, repriced exactly. */
  move: (shift: number) => number;
}

/** Price, current yield, durations and convexity of the bond at a yield. */
export function bondRisk(terms: BondTerms, ytm: number): BondRisk {
  const n = periodsOf(terms), f = terms.frequency, rate = ytm / f, payment = (terms.coupon * terms.face) / f;
  let price = 0, timeWeighted = 0, convexWeighted = 0;
  for (let k = 1; k <= n; k++) {
    const cash = payment + (k === n ? terms.face : 0);
    const present = cash / (1 + rate) ** k;
    price += present;
    timeWeighted += (k / f) * present;
    convexWeighted += ((k * (k + 1)) / f ** 2) * present;
  }
  const macaulay = timeWeighted / price;
  return {
    price,
    currentYield: (terms.coupon * terms.face) / price,
    macaulay,
    modified: macaulay / (1 + rate),
    convexity: convexWeighted / (price * (1 + rate) ** 2),
    move: (shift: number) => bondPrice(terms, ytm + shift) / price - 1,
  };
}
