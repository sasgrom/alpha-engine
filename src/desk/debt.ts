/**
 * The words and bands of the debt and refinancing figures (rule rf1; the figures: worker/lib/debt-maturities.ts and
 * worker/lib/debt-refinancing.ts), shared by the company page's card, the Screener and the Portfolio page.
 */
import { DEBT_RATING_BANDS, type DebtRatingClass } from "@contracts/desk-company";
import { fmtCap } from "./format";

/** "A3/A-" → "A−": S&P's letters of Damodaran's class, with a true minus. */
export const ratingLetters = (rating: DebtRatingClass) => rating.split("/")[1].replace("-", "−");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The six years of a maturity table read from its balance sheet date: calendar years where the balance sheet closes a
 * calendar year (a 52- or 53-week year ending between Dec 20 and Jan 10 included), else the twelve months to each
 * anniversary ("to Jun 2027").
 */
export function maturityLabels(end: string): string[] {
  const year = Number(end.slice(0, 4)), month = Number(end.slice(5, 7)), day = Number(end.slice(8, 10));
  const first = month === 12 && day >= 20 ? year + 1 : month === 1 && day <= 10 ? year : null;
  if (first !== null) return [0, 1, 2, 3, 4].map((offset) => String(first + offset)).concat(`${first + 5} and later`);
  const name = MONTHS[month - 1];
  return [1, 2, 3, 4, 5].map((offset) => `to ${name} ${year + offset}`).concat(`after ${name} ${year + 5}`);
}

/** The band a coverage falls in, with the bound of the class above (null at the top) and its own lower bound (null at the bottom). */
export function ratingBand(coverage: number, table: "large" | "small"): { rating: DebtRatingClass; from: number | null; to: number | null; above: DebtRatingClass | null; below: DebtRatingClass | null } {
  const bands = DEBT_RATING_BANDS[table];
  const index = bands.findIndex(([floor]) => coverage >= floor);
  const [floor, rating] = bands[index];
  return {
    rating,
    from: Number.isFinite(floor) ? floor : null,
    to: index > 0 ? bands[index - 1][0] : null,
    above: index > 0 ? bands[index - 1][1] : null,
    below: index < bands.length - 1 ? bands[index + 1][1] : null,
  };
}

/** Dollars with a sign: "+$194M", "−$319M", "$0". */
export function signedDollars(value: number): string {
  if (value === 0) return "$0";
  return `${value < 0 ? "−" : "+"}${fmtCap(Math.abs(value))}`;
}

/** Dollars where zero is a figure, not a blank: "$0", "$1.82B". */
export const dollars = (value: number) => (value === 0 ? "$0" : fmtCap(value));

/** A share of operating income as the columns write it: one decimal, "over 1,000%" on a base near zero. */
export function burdenText(share: number): string {
  if (Math.abs(share) >= 10) return share > 0 ? "over 1,000%" : "below −1,000%";
  const text = Math.abs(share * 100).toFixed(1);
  return `${share < 0 && Number(text) !== 0 ? "−" : ""}${text}%`;
}
