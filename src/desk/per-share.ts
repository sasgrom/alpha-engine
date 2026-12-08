import type { DeskScreenCompany } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";

/**
 * Earnings per share and P/E as the desk shows them (the Screener and the company page): diluted earnings per share
 * of the last four reported quarters from the standard fundamentals (the Screener's file), on today's share basis, and
 * the last close over them. Where the filings data has no per-share figure for a company (several share classes, a
 * changed registrant), Schwab's figure stands in and the pages show it grey.
 */
export type PerShareRow = Pick<DeskCompany, "close" | "pe" | "epsTtm"> & { screen: DeskScreenCompany | null };

export const FROM_SCHWAB = "Schwab's figure: the filings data has no per-share figure for this company";

export const ownEps = (row: PerShareRow): number | null => row.screen?.epsDiluted ?? null;
// Schwab divides the traded class's price by another class's earnings for a few companies (Berkshire's B share over
// the A share's earnings: a "P/E" of 0.01). A P/E below 1 is no P/E, and neither figure stands in then.
export const schwabEps = (row: PerShareRow): number | null => (row.pe !== null && row.pe < 1 ? null : row.epsTtm);
export const schwabPe = (row: PerShareRow): number | null => (row.pe !== null && row.pe < 1 ? null : row.pe);
export const eps = (row: PerShareRow): number | null => ownEps(row) ?? schwabEps(row);
/**
 * The close over the filings' earnings per share (none for a loss); Schwab's P/E where the filings have no figure.
 * None for a company marked in the Screener's file: its four quarters hold a business since distributed (distributed.ts).
 */
export const pe = (row: PerShareRow): number | null => {
  if (row.screen?.distributed) return null;
  const own = ownEps(row);
  if (own !== null) return own > 0 && row.close > 0 ? row.close / own : null;
  return schwabPe(row);
};
