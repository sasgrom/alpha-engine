/**
 * The first reaction to an earnings release against the move the options priced on the eve (contracts DeskEarningsMove).
 * Pure functions; scripts/build-earnings-moves.mts reads the inputs and writes the desk files.
 */
import type { DeskEarningsMove, DeskEarningsMovesSummary } from "../../contracts/desk-company";
import type { SchwabOptionRow } from "./schwab-normalize";

const DAY_MS = 86_400_000;
/** An expiry further than this past the reaction's last close prices too many ordinary days to speak about the release. */
export const MAX_EXPIRY_GAP_DAYS = 10;

const eastern = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "2026-12-03 16:10" in Eastern time for an ISO instant. */
export function easternStamp(iso: string): string {
  const parts = Object.fromEntries(eastern.formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

/**
 * The Eastern day of a chain capture made in the evening (from 16:00 Eastern on), else null.
 *
 * The vendor values a chain when it is fetched: a contract's volatility and delta are worked out from the quotes the
 * file holds against the stock's price and the days to expiry of that moment. The fetch runs each weekday evening and
 * again every morning, weekends included; a later run writes a chain where the day's folder holds none (Sundays,
 * Mondays, the morning after a missed evening). Such a file holds the last close's bids and asks to the cent, so a
 * straddle read from them is that close's (captureSession), but its volatilities are valued again:
 * - Sunday against Friday evening (2026-11-15, 11-29, 12-06): AMD 5,999 of 5,999 and Hormel 345 of 345 quoted
 *   contracts carry the same bid and ask, none the same volatility; near the money 8 to 30 days out it differs by 3.7
 *   and 5.5 points (AMD) and 1.0 to 1.2 (Hormel) at the median: the same prices over two days fewer;
 * - Monday morning against Friday evening (2026-12-07, 171 S&P 500 companies): the at-the-money volatility 8 to 30 days
 *   out differs by 3.4 points at the median, a tenth of them by 6.3 and more, with the stock 0.6% away before the open.
 * A reader of the vendor's volatility or delta reads only a session's own evening capture: this day must be a session,
 * and the chain's newest quote of that day (chainQuoteDay).
 */
export function eveningCaptureDay(capturedAt: string): string | null {
  const stamp = easternStamp(capturedAt);
  return stamp.slice(11) >= "16:00" ? stamp.slice(0, 10) : null;
}

/** The Eastern day of the newest quote in a raw Schwab chain (its contracts' quoteTimeInLong), null when it holds none. */
export function chainQuoteDay(raw: string): string | null {
  let newest = 0;
  for (const match of raw.matchAll(/"quoteTimeInLong"\s*:\s*(\d+)/g)) { const time = Number(match[1]); if (time > newest) newest = time; }
  return newest > 0 ? easternStamp(new Date(newest).toISOString()).slice(0, 10) : null;
}

/** The release's session by the SEC's acceptance time (Eastern, as the calendar stores it). */
export function releaseSession(acceptedEt: string): "before" | "during" | "after" {
  const time = acceptedEt.slice(11, 16);
  return time < "09:30" ? "before" : time >= "16:00" ? "after" : "during";
}

/**
 * The session whose closing quotes a chain capture holds: a capture after 16:00 Eastern holds that day's close, one
 * before 09:30 the close of the session before; a capture during the session holds no close (null). A day without a
 * session (a holiday) falls back to the last session before it.
 */
export function captureSession(capturedAt: string, sessions: string[]): string | null {
  const stamp = easternStamp(capturedAt);
  const day = stamp.slice(0, 10), time = stamp.slice(11);
  if (time >= "09:30" && time < "16:00") return null;
  // the last session on or before the day (after the close) or strictly before it (before the open); ascending list
  let found: string | null = null;
  for (const session of sessions) {
    if (time >= "16:00" ? session <= day : session < day) found = session;
    else break;
  }
  return found;
}

const mid = (row: SchwabOptionRow): number | null =>
  row.bid !== null && row.ask !== null && row.bid > 0 && row.ask >= row.bid ? (row.bid + row.ask) / 2 : null;

/**
 * The at-the-money straddle of the first expiry on or after `end`. The price is read from the options themselves (put-call
 * parity at the strike where call and put are closest: price = strike + call - put), not from the chain's underlying
 * quote: a chain captured in the evening carries the after-hours price, which after a release made that afternoon is
 * already the reaction. The straddle is interpolated between the quoted strikes either side of that price (both with a
 * two-sided quote on the call and the put), else taken at the nearest quoted strike when it is within 2.5% of it.
 * Null when no expiry lies within MAX_EXPIRY_GAP_DAYS of `end` or no strike has both quotes.
 */
export function eventStraddle(rows: SchwabOptionRow[], end: string): { expiry: string; strike: number; call: number; put: number; spot: number; priced: number } | null {
  const expiries = [...new Set(rows.map((row) => row.expiration))].filter((date) => date >= end).sort();
  const expiry = expiries[0];
  if (!expiry || (Date.parse(`${expiry}T00:00:00Z`) - Date.parse(`${end}T00:00:00Z`)) / DAY_MS > MAX_EXPIRY_GAP_DAYS) return null;
  const sides = new Map<number, { call?: number; put?: number }>();
  for (const row of rows) {
    if (row.expiration !== expiry) continue;
    const price = mid(row);
    if (price === null) continue;
    const held = sides.get(row.strike) ?? {};
    if (row.putCall === "CALL") held.call = price;
    else held.put = price;
    sides.set(row.strike, held);
  }
  const quoted = [...sides].filter(([, held]) => held.call !== undefined && held.put !== undefined).map(([strike, held]) => ({ strike, call: held.call!, put: held.put! }));
  if (!quoted.length) return null;
  const parity = quoted.reduce((best, item) => (Math.abs(item.call - item.put) < Math.abs(best.call - best.put) ? item : best));
  const spot = parity.strike + parity.call - parity.put;
  if (!(spot > 0)) return null;
  const nearest = quoted.reduce((best, item) => (Math.abs(item.strike - spot) < Math.abs(best.strike - spot) ? item : best));
  const below = quoted.filter((item) => item.strike <= spot).reduce<typeof quoted[number] | null>((best, item) => (!best || item.strike > best.strike ? item : best), null);
  const above = quoted.filter((item) => item.strike >= spot).reduce<typeof quoted[number] | null>((best, item) => (!best || item.strike < best.strike ? item : best), null);
  let straddle: number;
  if (below && above && below.strike !== above.strike && (above.strike - below.strike) / spot <= 0.1) {
    const weight = (above.strike - spot) / (above.strike - below.strike);
    straddle = weight * (below.call + below.put) + (1 - weight) * (above.call + above.put);
  } else if (Math.abs(nearest.strike - spot) / spot <= 0.025) straddle = nearest.call + nearest.put;
  else return null;
  return { expiry, strike: nearest.strike, call: nearest.call, put: nearest.put, spot: Math.round(spot * 100) / 100, priced: straddle / spot };
}

const median = (values: number[]): number | null => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

export function summarizeMoves(moves: DeskEarningsMove[]): DeskEarningsMovesSummary {
  const ratios = moves.map((move) => Math.abs(move.move) / move.priced);
  const value = median(ratios);
  return { reports: moves.length, above: ratios.filter((ratio) => ratio > 1).length, medianRatio: value === null ? null : Math.round(value * 1000) / 1000 };
}
