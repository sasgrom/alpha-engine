/**
 * How a list of companies at today's weights moved over the last three years (the Portfolio page's Risk card): its
 * volatility, how far it went apart from a comparison list and from SPY, its worst day, month and fall, and the
 * share of its moves that each holding carried. Read from the file of past daily returns (set-up lr2); a description
 * of the past at weights held every day, not a forecast, and no return of the list is stated: today's weights favour
 * the companies that have risen.
 *
 * Rules
 * - The list's return on a session is the weighted mean of its holdings' returns, times the invested share (cash
 *   does not move). A holding without a return that session (not yet listed, not priced that day, or not in the
 *   file) is left out of the mean, so the rest of the list stands in for it.
 * - A session is read when at least half of the invested weight has a return, in the list and in the comparison
 *   list; the three columns (list, comparison, SPY) are read over the same sessions. Fewer than 250 such sessions
 *   give no reading.
 * - A year has 252 sessions; a month is 21 sessions.
 */
import type { ListReturns } from "../../worker/lib/list-returns";

export const RISK_MIN_SESSIONS = 250;
export const RISK_MIN_PRICED = 0.5;
export const SESSIONS_A_YEAR = 252;
export const MONTH_SESSIONS = 21;

export interface Weighted {
  cik: number;
  weight: number;
}

export interface ListSeries {
  /** The list's return on each session of the window; NaN where less than half the invested weight has a return. */
  returns: Float64Array;
  /** The invested weight with a return on each session (the divisor of that session's mean). */
  present: Float64Array;
  invested: number;
}

/** The list's daily return over the file's sessions, by the rules above. */
export function listSeries(lines: Weighted[], file: ListReturns): ListSeries {
  const width = file.sessions.length;
  const sum = new Float64Array(width);
  const present = new Float64Array(width);
  let invested = 0;
  for (const line of lines) {
    if (!(line.weight > 0)) continue;
    invested += line.weight;
    const row = file.rows.get(line.cik);
    if (!row) continue;
    for (let at = 0; at < width; at += 1) {
      const value = row[at]!;
      if (value === value) {
        sum[at] += line.weight * value;
        present[at] += line.weight;
      }
    }
  }
  const returns = new Float64Array(width);
  for (let at = 0; at < width; at += 1) {
    returns[at] = invested > 0 && present[at]! >= RISK_MIN_PRICED * invested - 1e-12 ? (Math.min(invested, 1) * sum[at]!) / present[at]! : Number.NaN;
  }
  return { returns, present, invested: Math.min(invested, 1) };
}

export interface Risk {
  /** The standard deviation of the daily return, times the square root of 252. */
  volatility: number;
  worstDay: { value: number; date: string };
  /** The worst 21 sessions in a row, compounded. */
  worstMonth: { value: number; from: string; to: string };
  /** The largest fall from a high; `high` is the session of the high, null when it is the window's start. */
  fall: { value: number; high: string | null; low: string };
}

const deviation = (values: number[]) => {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1));
};

/** The risk figures of a daily return series over its sessions (at least a month of them). */
export function riskOf(values: number[], dates: string[]): Risk {
  let worstDay = { value: Infinity, date: dates[0]! };
  let level = 1;
  let high = 1;
  let highAt: string | null = null;
  let fall = { value: 0, high: null as string | null, low: dates[0]! };
  const levels = [1];
  values.forEach((value, at) => {
    if (value < worstDay.value) worstDay = { value, date: dates[at]! };
    level *= 1 + value;
    levels.push(level);
    if (level > high) {
      high = level;
      highAt = dates[at]!;
    }
    const down = level / high - 1;
    if (down < fall.value) fall = { value: down, high: highAt, low: dates[at]! };
  });
  let worstMonth = { value: Infinity, from: dates[0]!, to: dates[0]! };
  for (let at = MONTH_SESSIONS; at < levels.length; at += 1) {
    const value = levels[at]! / levels[at - MONTH_SESSIONS]! - 1;
    if (value < worstMonth.value) worstMonth = { value, from: dates[at - MONTH_SESSIONS]!, to: dates[at - 1]! };
  }
  return { volatility: deviation(values) * Math.sqrt(SESSIONS_A_YEAR), worstDay, worstMonth, fall };
}

export interface ListRisk {
  /** The sessions read, of the file's window. */
  from: string;
  to: string;
  sessions: number;
  window: number;
  list: Risk;
  comparison: Risk;
  market: Risk;
  /** How far apart two daily returns went: the standard deviation of their difference, a year (tracking error). */
  apart: { comparison: number; market: number; comparisonMarket: number };
  /** The share of the invested weight that had a return, on average over the sessions read. */
  priced: { list: number; comparison: number };
  /** Holdings of the list with no return in the window at all. */
  unread: number[];
  /**
   * Each holding's share of the list's variance over the sessions read: the sum over sessions of its weighted
   * return times the list's deviation from its mean, over the list's summed squared deviations. The shares of all
   * holdings add to one.
   */
  shares: Map<number, number>;
}

/** The risk reading of a list beside a comparison list and SPY; null when fewer than 250 sessions can be read. */
export function listRisk(list: Weighted[], comparison: Weighted[], file: ListReturns): ListRisk | null {
  const own = listSeries(list, file);
  const other = listSeries(comparison, file);
  const read: number[] = [];
  for (let at = 0; at < file.sessions.length; at += 1) {
    if (own.returns[at] === own.returns[at] && other.returns[at] === other.returns[at]) read.push(at);
  }
  if (read.length < RISK_MIN_SESSIONS) return null;
  const dates = read.map((at) => file.sessions[at]!);
  const pick = (series: ArrayLike<number>) => read.map((at) => series[at]!);
  const mine = pick(own.returns);
  const theirs = pick(other.returns);
  const market = pick(file.spy);
  const apart = (a: number[], b: number[]) => deviation(a.map((value, at) => value - b[at]!)) * Math.sqrt(SESSIONS_A_YEAR);
  const mean = mine.reduce((sum, value) => sum + value, 0) / mine.length;
  const squares = mine.reduce((sum, value) => sum + (value - mean) ** 2, 0);
  const shares = new Map<number, number>();
  const unread: number[] = [];
  for (const line of list) {
    if (!(line.weight > 0)) continue;
    const row = file.rows.get(line.cik);
    if (!row || !read.some((at) => row[at] === row[at])) {
      unread.push(line.cik);
      continue;
    }
    if (!(squares > 0)) continue;
    let carried = 0;
    read.forEach((at, index) => {
      const value = row[at]!;
      if (value === value) carried += ((own.invested * line.weight * value) / own.present[at]!) * (mine[index]! - mean);
    });
    shares.set(line.cik, (shares.get(line.cik) ?? 0) + carried / squares);
  }
  const pricedShare = (series: ListSeries) => (series.invested > 0 ? read.reduce((sum, at) => sum + series.present[at]!, 0) / read.length / series.invested : 0);
  return {
    from: dates[0]!, to: dates.at(-1)!, sessions: read.length, window: file.sessions.length,
    list: riskOf(mine, dates), comparison: riskOf(theirs, dates), market: riskOf(market, dates),
    apart: { comparison: apart(mine, theirs), market: apart(mine, market), comparisonMarket: apart(theirs, market) },
    priced: { list: pricedShare(own), comparison: pricedShare(other) },
    unread, shares,
  };
}

/** The holdings that carry the most of the list's variance, largest first, with the count that carries half of it. */
export function riskCarriers(shares: Map<number, number>): { order: Array<{ cik: number; share: number }>; half: number | null } {
  const order = [...shares].map(([cik, share]) => ({ cik, share })).sort((a, b) => b.share - a.share);
  let sum = 0;
  let half: number | null = null;
  order.some((item, index) => {
    sum += item.share;
    if (sum >= 0.5) half = index + 1;
    return half !== null;
  });
  return { order, half };
}
