/**
 * The reader's own holdings on the Portfolio page (DDL 035, owner's decision of 2026-12-09: "add the holdings table").
 * One lot a row: the shares as the reader's broker shows them on the day they were typed, the cost, the day bought.
 * Splits of the standard prices after the day the shares were typed are applied when a lot is read, so a lot stays on
 * today's share basis without being edited.
 */
export const HOLDING_ACCOUNT_MAX = 64;
export const HOLDING_NOTE_MAX = 255;
/** Open lots one account may keep. */
export const HOLDINGS_MAX = 1000;
/** The largest share count and cost a lot accepts (the columns' precision leaves room above both). */
export const HOLDING_SHARES_MAX = 1e12;
export const HOLDING_COST_MAX = 1e14;

export interface HoldingInput {
  cik: number;
  ticker: string;
  /** The reader's name for the account the lot is held in ("" = none given). */
  account: string;
  /** As the broker shows them today; fractions allowed. */
  shares: number;
  /** Dollars paid for the whole lot, commissions included as the broker counts them; null = not given. */
  costTotal: number | null;
  /** The day bought (YYYY-MM-DD); null = not given. */
  acquiredOn: string | null;
  note: string | null;
}

export interface PortfolioHolding extends HoldingInput {
  id: number;
  /** The New York date the shares were typed on. */
  sharesOn: string;
  /** Splits of the standard prices after `sharesOn`, oldest first: a ratio of 4 is four shares for one. */
  splitsSince: Array<{ date: string; ratio: number }>;
  /** The shares on today's basis: `shares` times every ratio of `splitsSince`. */
  sharesNow: number;
  /**
   * Spin-offs and special distributions after `sharesOn` (the factor the price was adjusted by): what they paid is
   * not in this lot; the reader adds a spun-off company as its own lot.
   */
  distributionsSince: Array<{ date: string; factor: number }>;
  /** The last session of the company's actions file; null when the desk has no actions file for it (no split read). */
  actionsThrough: string | null;
  /** Cash dividends of the 365 days to `actionsThrough`, for one share of today; null without an actions file. */
  dividendsLastYear: number | null;
  updatedAt: string;
}

export interface PortfolioHoldings {
  holdings: PortfolioHolding[];
  /** The New York date the server read the lots on. */
  today: string;
}
