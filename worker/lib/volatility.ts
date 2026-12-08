/**
 * The desk's volatility of a share: Yang and Zhang's estimator ("Drift-Independent Volatility Estimation Based on
 * High, Low, Open, and Close Prices", Journal of Business 2000) over the last 20 sessions' daily bars.
 *
 * The rule is the one the lab tested (alpha-engine-lab src/research/analytics/volatility_estimators.py, set-up vo1,
 * findings of 2026-12-08): on 237 non-overlapping months from 2007 its loss against the variance a company showed
 * over the next 21 sessions (QLIKE) was 23.8% below that of the sample deviation of 20 daily closes the desk used
 * before, and lower in 210 of the 237 months. A change of the rule is a new set-up there first.
 *
 *   - the overnight move o = ln(open / the close before), the day's move c = ln(close / open), and the
 *     Rogers-Satchell term rs = ln(high / close) ln(high / open) + ln(low / close) ln(low / open);
 *   - the daily variance = the sample variance of o + k x the sample variance of c + (1 - k) x the mean of rs, with
 *     k = 0.34 / (1.34 + (n + 1) / (n - 1)) and n = 20; annualized by 252 sessions;
 *   - a bar counts when high >= the larger of open and close, low <= the smaller, low > 0 and the four prices are not
 *     all equal; any of the 20 that does not count leaves no figure;
 *   - a close without a bar at the end of the series (the session's live price) is not a session yet: the figure
 *     stands on the 20 sessions to the last bar.
 *
 * The lab read the bars on the total-return basis. The desk's stored bars are Stooq's history (adjusted for splits
 * and dividends) and Schwab's bars after it (adjusted for splits only), so a dividend going ex in Schwab's part counts
 * in the overnight move, as it counted in the close-to-close figure before.
 *
 * Pure: no Node APIs.
 */
export const VOLATILITY_SETUP = "vo1";
export const VOLATILITY_SESSIONS = 20;
export const SESSIONS_A_YEAR = 252;

export interface PriceBar {
  date: string;
  close: number;
  open?: number | null;
  high?: number | null;
  low?: number | null;
}

/** A bar the estimator can read. */
export function barCounts(bar: PriceBar): boolean {
  const { open, high, low, close } = bar;
  if (typeof open !== "number" || typeof high !== "number" || typeof low !== "number") return false;
  if (![open, high, low, close].every(Number.isFinite)) return false;
  if (!(low > 0) || high < Math.max(open, close) || low > Math.min(open, close)) return false;
  return !(open === high && high === low && low === close);
}

function sampleVariance(values: number[]): number {
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1);
}

/**
 * The annualized Yang-Zhang volatility of the last VOLATILITY_SESSIONS sessions of the series (any order is not
 * accepted: oldest first), ending at the last session on or before `through` when given. Null with too few
 * sessions, a bar that does not count, or no close before the first of them.
 */
export function yangZhangVolatility(series: PriceBar[], through?: string): number | null {
  let end = series.length - 1;
  if (through !== undefined) while (end >= 0 && series[end].date > through) end--;
  // a trailing close without a bar is the session's live price
  while (end >= 0 && series[end].open == null && series[end].high == null && series[end].low == null) end--;
  const n = VOLATILITY_SESSIONS;
  const start = end - n + 1;
  if (start < 1) return null;
  const before = series[start - 1].close;
  if (!(before > 0) || !Number.isFinite(before)) return null;
  const overnight: number[] = [];
  const day: number[] = [];
  let rogersSatchell = 0;
  let previous = before;
  for (let index = start; index <= end; index++) {
    const bar = series[index];
    if (!barCounts(bar)) return null;
    const open = bar.open!, high = bar.high!, low = bar.low!, close = bar.close;
    overnight.push(Math.log(open / previous));
    day.push(Math.log(close / open));
    rogersSatchell += Math.log(high / close) * Math.log(high / open) + Math.log(low / close) * Math.log(low / open);
    previous = close;
  }
  const k = 0.34 / (1.34 + (n + 1) / (n - 1));
  const variance = sampleVariance(overnight) + k * sampleVariance(day) + (1 - k) * (rogersSatchell / n);
  return variance > 0 ? Math.sqrt(variance * SESSIONS_A_YEAR) : null;
}
