/**
 * The reader's own holdings read at the latest prices (the Portfolio page's "Your holdings"; the lots are kept by
 * api/services/portfolio-holdings.ts, DDL 035). A lot's value is its shares on today's basis times the company's latest
 * price in the snapshot; its gain is that value less what the lot cost, where a cost was given. Descriptions at the
 * latest prices: nothing here is advice or a tax figure.
 */
import type { DeskCompany } from "@contracts/desk-snapshot";
import type { HoldingInput, PortfolioHolding } from "@contracts/portfolio-holdings";
import { tickerIndex } from "./portfolio";

export interface LotReading {
  holding: PortfolioHolding;
  /** The company in the snapshot; null when the snapshot does not hold it (the lot has no price). */
  company: DeskCompany | null;
  price: number | null;
  value: number | null;
  /** What the lot cost a share of today's basis. */
  costPerShare: number | null;
  gain: number | null;
  /** The gain as a share of the cost; null without a cost above zero. */
  gainShare: number | null;
  /** The first day a sale is long-term by the IRS's count; null without the day bought. */
  longTermFrom: string | null;
  longTerm: boolean | null;
  /** The last 365 days' cash dividends at the lot's shares of today; null without an actions file. */
  dividends: number | null;
}

/**
 * The first day a sale of a lot bought on `acquiredOn` is long-term: held more than one year, counted from the day
 * after the purchase (IRS Publication 544), so the day after the first anniversary. A purchase on February 29 has its
 * anniversary on February 28.
 */
export function longTermFrom(acquiredOn: string): string {
  const [year, month, day] = acquiredOn.split("-").map(Number);
  const anniversary = new Date(Date.UTC(year + 1, month - 1, day));
  if (anniversary.getUTCMonth() !== month - 1) anniversary.setUTCDate(0);
  anniversary.setUTCDate(anniversary.getUTCDate() + 1);
  return anniversary.toISOString().slice(0, 10);
}

export function readLot(holding: PortfolioHolding, company: DeskCompany | null, today: string): LotReading {
  const price = company && Number.isFinite(company.close) && company.close > 0 ? company.close : null;
  const value = price === null ? null : holding.sharesNow * price;
  const cost = holding.costTotal;
  const gain = value === null || cost === null ? null : value - cost;
  const from = holding.acquiredOn ? longTermFrom(holding.acquiredOn) : null;
  return {
    holding,
    company,
    price,
    value,
    costPerShare: cost === null || !(holding.sharesNow > 0) ? null : cost / holding.sharesNow,
    gain,
    gainShare: gain === null || !(cost! > 0) ? null : gain / cost!,
    longTermFrom: from,
    longTerm: from === null ? null : today >= from,
    dividends: holding.dividendsLastYear === null ? null : holding.sharesNow * holding.dividendsLastYear,
  };
}

export function readLots(holdings: PortfolioHolding[], byCik: Map<number, DeskCompany>, today: string): LotReading[] {
  return holdings.map((holding) => readLot(holding, byCik.get(holding.cik) ?? null, today));
}

/** Each company's value in the lots that have a price: the amounts the list "Your holdings" is weighed by. */
export function heldValues(lots: LotReading[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const lot of lots) if (lot.value !== null) out.set(lot.holding.cik, (out.get(lot.holding.cik) ?? 0) + lot.value);
  return out;
}

export interface HoldingTotals {
  lots: number;
  companies: number;
  /** Value of the lots with a price; `unpriced` lots are not in it. */
  value: number;
  unpriced: number;
  /** Cost and value of the lots with both: the gain is read over these only. */
  cost: number;
  costedValue: number;
  costed: number;
  gain: number | null;
  gainShare: number | null;
  /** The last year's dividends over the lots with an actions file, and how many lots that is. */
  dividends: number;
  dividendLots: number;
}

export function holdingTotals(lots: LotReading[]): HoldingTotals {
  let value = 0, unpriced = 0, cost = 0, costedValue = 0, costed = 0, dividends = 0, dividendLots = 0;
  for (const lot of lots) {
    if (lot.value === null) unpriced++;
    else value += lot.value;
    if (lot.value !== null && lot.holding.costTotal !== null) {
      cost += lot.holding.costTotal;
      costedValue += lot.value;
      costed++;
    }
    if (lot.dividends !== null) {
      dividends += lot.dividends;
      dividendLots++;
    }
  }
  const gain = costed ? costedValue - cost : null;
  return {
    lots: lots.length, companies: new Set(lots.map((lot) => lot.holding.cik)).size, value, unpriced, cost, costedValue, costed,
    gain, gainShare: gain === null || !(cost > 0) ? null : gain / cost, dividends, dividendLots,
  };
}

export interface LotForm {
  ticker: string;
  shares: string;
  cost: string;
  acquiredOn: string;
  account: string;
  note: string;
}

export const EMPTY_LOT_FORM: LotForm = { ticker: "", shares: "", cost: "", acquiredOn: "", account: "", note: "" };

/** "1,250.50", "$1,250.50" or " 1250.5 " → 1250.5; anything else → NaN. Empty → null. */
export function readAmount(text: string): number | null {
  const plain = text.trim().replace(/^\$\s*/, "").replaceAll(",", "");
  if (!plain) return null;
  return /^\d+(\.\d+)?$|^\.\d+$/.test(plain) ? Number(plain) : Number.NaN;
}

/** The form as a lot to send, or what is wrong with it. The server checks the lot again. */
export function lotFromForm(form: LotForm, companies: DeskCompany[], today: string): HoldingInput | string {
  const company = tickerIndex(companies)(form.ticker.trim());
  if (!form.ticker.trim()) return "Type the ticker.";
  if (!company) return `${form.ticker.trim().toUpperCase()} is not among the companies we hold.`;
  const shares = readAmount(form.shares);
  if (shares === null || !(shares > 0)) return "Type the shares, a number above zero.";
  const cost = readAmount(form.cost);
  if (cost !== null && !Number.isFinite(cost)) return "Type the cost as dollars, or leave it empty.";
  const acquiredOn = form.acquiredOn.trim() || null;
  if (acquiredOn !== null && !/^\d{4}-\d{2}-\d{2}$/.test(acquiredOn)) return "Type the day bought as a date, or leave it empty.";
  if (acquiredOn !== null && acquiredOn > today) return "The day bought is after today.";
  return { cik: company.cik, ticker: company.ticker, account: form.account.trim(), shares, costTotal: cost, acquiredOn, note: form.note.trim() || null };
}

export function formFromLot(holding: PortfolioHolding): LotForm {
  return {
    ticker: holding.ticker,
    shares: String(holding.shares),
    cost: holding.costTotal === null ? "" : holding.costTotal.toFixed(2),
    acquiredOn: holding.acquiredOn ?? "",
    account: holding.account,
    note: holding.note ?? "",
  };
}
