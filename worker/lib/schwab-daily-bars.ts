import type { PriceBar } from "../../api/services/prices";

export interface SchwabBarPlan {
  insert: PriceBar[];
  enrich: { date: string; patch: Partial<Pick<PriceBar, "open" | "high" | "low" | "volume">> }[];
  /** Recent bars of the same Schwab source whose values the later fetch finalised (see SchwabCorrectionWindow). */
  corrections: { date: string; before: Pick<PriceBar, "open" | "high" | "low" | "close" | "volume">; after: Pick<PriceBar, "open" | "high" | "low" | "close" | "volume"> }[];
  unchanged: number;
  closeConflicts: { date: string; stored: number | null; candidate: number | null }[];
  fieldDifferences: { date: string; field: "open" | "high" | "low" | "volume"; stored: number; candidate: number }[];
}

/**
 * A Schwab daily candle fetched soon after the close can still carry a provisional close and volume (the closing
 * auction and late prints settle later): on 2026-11-13 three of 513 closes moved by 0.01-0.04% the next morning and
 * 509 series changed open/high/low/volume. Inside this window a later fetch of the SAME source replaces the stored
 * bar, as long as the close moved by at most `maxCloseMove` and no older close moved (a history-wide adjustment is a
 * basis change, never a correction); anything older or larger stays a conflict.
 */
export interface SchwabCorrectionWindow {
  /** the first date that may be corrected (the job uses the fifth newest candle of the series) */
  from: string;
  /** largest relative close move accepted as a correction */
  maxCloseMove: number;
}

const same = (a: number | null, b: number | null) => (a === null || b === null ? a === b : Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)));
const pick = (bar: PriceBar) => ({ open: bar.open, high: bar.high, low: bar.low, close: bar.close, volume: bar.volume });

/**
 * What to write for one series: new dates are inserted; a stored bar keeps its values. A missing open/high/low/volume
 * is filled when the close agrees; a different close is a conflict and a different non-missing field is listed,
 * both left as stored (the same rule as officialBarEnrichment). With a correction window, a recent bar whose close
 * moved by a small amount takes the later fetch's values instead (a correction, not a conflict).
 */
/**
 * accepted: reviewed close corrections of one series, date -> the official close a second source confirmed (the
 * --accept-close option of worker/schwab-daily-bars.mts). A stored close that differs is replaced only when the
 * candidate's close equals that confirmed value; any other difference stays a conflict.
 */
export function planSchwabBars(stored: PriceBar[], candidates: PriceBar[], window: SchwabCorrectionWindow | null = null, accepted: ReadonlyMap<string, number> = new Map()): SchwabBarPlan {
  const byDate = new Map(stored.map((bar) => [bar.date, bar]));
  const plan: SchwabBarPlan = { insert: [], enrich: [], corrections: [], unchanged: 0, closeConflicts: [], fieldDifferences: [] };
  // a history-wide adjustment (split, spin-off, special dividend) also moves older closes: then nothing is a correction
  const olderMoved = window !== null && candidates.some((candidate) => candidate.date < window.from && byDate.has(candidate.date) && !same(byDate.get(candidate.date)!.close, candidate.close));
  for (const candidate of candidates) {
    const before = byDate.get(candidate.date);
    if (!before) { plan.insert.push(candidate); continue; }
    const recent = window !== null && !olderMoved && candidate.date >= window.from;
    const differs = (["open", "high", "low", "close", "volume"] as const).some((field) => before[field] !== null && candidate[field] !== null && !same(before[field], candidate[field]));
    if (recent && differs && before.close !== null && candidate.close !== null && before.close > 0 && Math.abs(candidate.close / before.close - 1) <= window!.maxCloseMove) {
      plan.corrections.push({ date: candidate.date, before: pick(before), after: pick(candidate) });
      continue;
    }
    const confirmed = accepted.get(candidate.date);
    if (differs && confirmed !== undefined && candidate.close !== null && same(candidate.close, confirmed)) {
      plan.corrections.push({ date: candidate.date, before: pick(before), after: pick(candidate) });
      continue;
    }
    if (!same(before.close, candidate.close)) { plan.closeConflicts.push({ date: candidate.date, stored: before.close, candidate: candidate.close }); continue; }
    const patch: SchwabBarPlan["enrich"][number]["patch"] = {};
    for (const field of ["open", "high", "low", "volume"] as const) {
      const was = before[field], now = candidate[field];
      if (was === null && now !== null) patch[field] = now;
      else if (was !== null && now !== null && !same(was, now)) plan.fieldDifferences.push({ date: candidate.date, field, stored: was, candidate: now });
    }
    if (Object.keys(patch).length) plan.enrich.push({ date: candidate.date, patch });
    else plan.unchanged++;
  }
  return plan;
}

export interface BasisChange {
  /** new candle ÷ stored close on every re-based date: the factor the stored history before firstNewBasisDate needs */
  ratio: number;
  /** the first session on the new basis: the first date whose stored close agrees, else the first new date */
  firstNewBasisDate: string;
  /** stored dates whose close moved by the ratio */
  dates: number;
}

/**
 * Schwab re-bases a series' whole history after a split (and after some spin-offs and special dividends): every stored
 * close before one date differs from the new candle by one factor, and from that date on they agree. Three such dates
 * at least, so that a one-day correction stays a conflict; mixed factors or a moved date after an agreeing one are no
 * basis change either (they stay conflicts, as before). Nor is one cash amount taken off every moved close: that is a
 * distribution (distributionShift), even when the stock moved so little that the amount also reads as one factor
 * (Costco's $30 on closes of 1,046 to 1,098 in the window of 2026-12-04: every ratio within 0.2%; read as a split, the
 * whole history was re-based by 0.97257).
 */
export function basisChange(stored: PriceBar[], candidates: PriceBar[]): BasisChange | null {
  const byDate = new Map(stored.map((bar) => [bar.date, bar]));
  const pairs = candidates
    .filter((bar) => bar.close && byDate.get(bar.date)?.close)
    .map((bar) => ({ date: bar.date, ratio: bar.close! / byDate.get(bar.date)!.close!, amount: byDate.get(bar.date)!.close! - bar.close!, same: same(bar.close, byDate.get(bar.date)!.close) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const moved = pairs.filter((pair) => !pair.same);
  if (moved.length < 3) return null;
  if (moved.every((pair) => Math.abs(pair.amount - moved[0].amount) <= 0.01)) return null;
  const ratio = [...moved.map((pair) => pair.ratio)].sort((a, b) => a - b)[Math.floor(moved.length / 2)];
  if (Math.abs(Math.log(ratio)) < Math.log(1.01) || moved.some((pair) => Math.abs(Math.log(pair.ratio / ratio)) > 0.002)) return null;
  const lastMoved = moved.at(-1)!.date;
  if (pairs.some((pair) => pair.same && pair.date < lastMoved)) return null;
  // the first session on the new basis: an agreeing stored date, else the first new date, else (an adjustment Schwab
  // applied with no new session yet) the day after the last re-based date
  const dayAfter = new Date(Date.parse(`${lastMoved}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const firstNewBasisDate = pairs.find((pair) => pair.same && pair.date > lastMoved)?.date
    ?? candidates.map((bar) => bar.date).filter((date) => date > lastMoved && !byDate.has(date)).sort()[0]
    ?? dayAfter;
  return { ratio, firstNewBasisDate, dates: moved.length };
}

/**
 * Where a Schwab bar is stored. The app merges sources with Schwab winning on its dates, so a raw Schwab bar on a date
 * the dividend-adjusted Stooq history already covers would put a false step into that history. Such bars go to
 * "schwab-hist" (kept for reconciliation and for linking the two sources); only dates after the series' last
 * Stooq bar go to "schwab".
 */
export function splitAtStooqEnd<T extends { date: string }>(bars: T[], lastStooqDate: string | null): { history: T[]; current: T[] } {
  if (!lastStooqDate) return { history: [], current: bars };
  return { history: bars.filter((bar) => bar.date <= lastStooqDate), current: bars.filter((bar) => bar.date > lastStooqDate) };
}

/** Sessions of the calendar (dates of a benchmark series) between a series' first and last date that the series lacks. */
export function missingSessions(dates: string[], calendar: string[], from: string): string[] {
  const own = new Set(dates);
  const first = [...dates].sort()[0];
  const last = [...dates].sort().at(-1);
  if (!first || !last) return [];
  const start = first > from ? first : from;
  return [...new Set(calendar)].sort().filter((date) => date >= start && date <= last && !own.has(date));
}

export interface DistributionShift {
  /** stored close minus new candle on every shifted date: the cash amount Schwab took off the history */
  amount: number;
  /** the first session not shifted (Schwab may leave the last session before the ex-date unshifted, so the ex-date can be one session later) */
  exDate: string;
  /** the last shifted session */
  lastShifted: string;
  /** stored dates whose close moved by the amount */
  dates: number;
}

/**
 * Schwab takes a special cash distribution off the history before its ex-date by subtracting the amount from every
 * close (Costco, $30 ex 2026-11-24: every close lower by exactly 30.00). The stored closes are the prices that traded
 * and stay as they are. A shift is recognised only when every moved close moved by the same amount (within a cent),
 * at least three dates, none agreeing before the last moved one, and the ex-date known (an agreeing or new session
 * after the last moved date). Mixed amounts stay conflicts.
 */
export function distributionShift(stored: PriceBar[], candidates: PriceBar[]): DistributionShift | null {
  const byDate = new Map(stored.map((bar) => [bar.date, bar]));
  const pairs = candidates
    .filter((bar) => bar.close && byDate.get(bar.date)?.close)
    .map((bar) => ({ date: bar.date, amount: byDate.get(bar.date)!.close! - bar.close!, same: same(bar.close, byDate.get(bar.date)!.close) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const moved = pairs.filter((pair) => !pair.same);
  if (moved.length < 3) return null;
  const amount = moved[0].amount;
  if (Math.abs(amount) < 0.01 || moved.some((pair) => Math.abs(pair.amount - amount) > 0.01)) return null;
  const lastMoved = moved.at(-1)!.date;
  if (pairs.some((pair) => pair.same && pair.date < lastMoved)) return null;
  const exDate = pairs.find((pair) => pair.same && pair.date > lastMoved)?.date
    ?? candidates.map((bar) => bar.date).filter((date) => date > lastMoved && !byDate.has(date)).sort()[0];
  if (!exDate) return null;
  return { amount: Math.round(amount * 100) / 100, exDate, lastShifted: lastMoved, dates: moved.length };
}

/**
 * Whether a shift is the distribution Schwab's own quote declares: the same cash amount, and an ex-date after the last
 * shifted session and at most four days after the first unshifted one. Schwab left the last session before Costco's
 * ex-date unshifted (2026-11-23 traded and kept at 1,097.91; ex-date 2026-11-24, previous close quoted 1,067.91).
 */
export function declaredDistribution(shift: DistributionShift, quote: { divExDate?: string | null; divPayAmount?: number | null; divAmount?: number | null } | null): boolean {
  const exDate = quote?.divExDate ? String(quote.divExDate).slice(0, 10) : null;
  if (!exDate || !exDateFits(shift, exDate)) return false;
  return [quote!.divPayAmount, quote!.divAmount].some((value) => typeof value === "number" && Math.abs(value - shift.amount) <= 0.01);
}

/** An ex-date after the last shifted session and at most four days after the first unshifted one. */
function exDateFits(shift: DistributionShift, exDate: string): boolean {
  const latest = new Date(Date.parse(`${shift.exDate}T00:00:00Z`) + 4 * 86_400_000).toISOString().slice(0, 10);
  return exDate > shift.lastShifted && exDate <= latest;
}

/** A special distribution reviewed against a second source (worker/accepted-distributions.json). */
export interface AcceptedDistribution {
  ticker: string;
  exDate: string;
  amount: number;
  evidence: string;
  acceptedAt: string;
}

/**
 * Whether a shift is a distribution already reviewed: the quote can declare only the regular dividend when a special
 * one shares its ex-date (RLI: $0.18 regular and $3.00 special, both ex 2026-11-30; the quote names $0.18), so a
 * reviewer confirms the special one from a second source and lists it. Same ticker, the same amount within a cent,
 * the same ex-date window as declaredDistribution.
 */
export function acceptedDistribution(ticker: string, shift: DistributionShift, accepted: readonly AcceptedDistribution[]): AcceptedDistribution | null {
  return accepted.find((entry) => entry.ticker === ticker && Math.abs(entry.amount - shift.amount) <= 0.01 && exDateFits(shift, entry.exDate)) ?? null;
}
