/**
 * Buy and sell volume estimated from intraday bars (owner, 2026-11-28: "idealy would be to have both flows of buy and
 * sell"). Every share bought is also sold, so "buying" here means volume that traded on an up-tick, the standard
 * reading of who was in a hurry. It is an estimate; only trade-by-trade data with quotes would give the real split.
 *
 * Measured on 17,009 stock-days (lab src/research/flows/agreement.py and agreement5m.py): a split from one daily bar only
 * restates the day's move, so these functions need bars of 5 minutes or less. One-minute bars are used where they
 * exist (Schwab keeps about 34 sessions), 5-minute bars before that (about 180 sessions); `method` says which.
 *
 * Bars are Schwab pricehistory candles of the regular session (needExtendedHoursData=false), saved weekly by
 * worker/schwab-minute-history.mts under D:/research/alpha-engine/schwab-minute/<date>/{1m,5m}/<SYMBOL>.json.
 */

export interface Candle { open: number; high: number; low: number; close: number; volume: number; datetime: number }

export interface SessionSplit {
  /** Dollars traded on up-moves and on down-moves (bar volume × bar close). */
  buy: number;
  sell: number;
  /** Bars used and the bar size in minutes. */
  bars: number;
  minutes: 1 | 5;
}

/** New York trading date of a regular-session bar: 09:30–16:00 ET never crosses midnight at UTC−5 or UTC−4. */
export function sessionDate(ms: number): string {
  return new Date(ms - 5 * 3_600_000).toISOString().slice(0, 10);
}

/** Union of several saves of one symbol's candles; a later save wins on the same bar time. */
export function mergeCandles(saves: Candle[][]): Candle[] {
  const byTime = new Map<number, Candle>();
  for (const save of saves) for (const candle of save) if (isCandle(candle)) byTime.set(candle.datetime, candle);
  return [...byTime.values()].sort((a, b) => a.datetime - b.datetime);
}

function isCandle(candle: Candle): boolean {
  return Number.isFinite(candle?.datetime) && Number.isFinite(candle.close) && candle.close > 0 && Number.isFinite(candle.volume) && candle.volume >= 0;
}

/**
 * Tick rule per bar: the bar's volume counts as buying when its close is above the previous bar's close, selling when
 * below, and keeps the previous side when unchanged. The first bar of a session compares with the previous session's
 * last close, so the overnight gap signs it. A series' very first bar has no side and is left out.
 */
export function splitBySession(candles: Candle[], minutes: 1 | 5): Map<string, SessionSplit> {
  const out = new Map<string, SessionSplit>();
  let previousClose: number | null = null, side = 0;
  for (const candle of candles) {
    if (previousClose !== null) {
      const move = candle.close - previousClose;
      if (move > 0) side = 1; else if (move < 0) side = -1;
      if (side !== 0) {
        const date = sessionDate(candle.datetime);
        const entry = out.get(date) ?? { buy: 0, sell: 0, bars: 0, minutes };
        const dollars = candle.volume * candle.close;
        if (side > 0) entry.buy += dollars; else entry.sell += dollars;
        entry.bars++;
        out.set(date, entry);
      }
    }
    previousClose = candle.close;
  }
  return out;
}

/** One series per symbol: 1-minute sessions where the 1-minute bars cover the session, 5-minute sessions otherwise. */
export function combineSplits(oneMinute: Map<string, SessionSplit>, fiveMinute: Map<string, SessionSplit>): Map<string, SessionSplit> {
  const out = new Map(fiveMinute);
  // a 1-minute session counts only when it has most of a full day (390 bars; a half day has 210)
  for (const [date, split] of oneMinute) if (split.bars >= 150) out.set(date, split);
  return new Map([...out].sort(([a], [b]) => (a < b ? -1 : 1)));
}

/**
 * Net buying of one company or a group over a week's sessions: buy and sell dollars summed over the members and the
 * sessions, then (buy − sell) / (buy + sell). A member counts only when it has bars on at least half of the week's
 * sessions, so a week at the edge of the saved history is not read from one day; null when no member qualifies.
 */
export function groupNet(members: (SessionSplit | null)[][], index: number[]): number | null {
  let buy = 0, sell = 0, counted = 0;
  for (const series of members) {
    const days = index.map((i) => series[i]).filter((split): split is SessionSplit => Boolean(split));
    if (days.length * 2 < index.length) continue;
    for (const split of days) { buy += split.buy; sell += split.sell; }
    counted++;
  }
  return counted ? netShare({ buy, sell }) : null;
}

/** Net buying as a share of the dollars traded, −1..+1; null without volume. */
export function netShare(split: Pick<SessionSplit, "buy" | "sell"> | null | undefined): number | null {
  if (!split) return null;
  const total = split.buy + split.sell;
  return total > 0 ? (split.buy - split.sell) / total : null;
}
