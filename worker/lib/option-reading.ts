/**
 * One constant-maturity reading of a company's option chain: the at-the-money implied volatility at 30, 60 and 91 days,
 * the 25-delta skew at 30 days and the term slope, read the way the option standard o1 reads them
 * (docs/engine/STANDARD_OPTIONS.md; the lab's src/options/option-core.mts and option-source.mts, ported here so the
 * desk can carry the standard's series forward from the nightly Schwab chains without the lab):
 *
 * - expirations under seven days are left out;
 * - per expiration, the forward F = K + C − P at the strike where the call and put mids are closest, and the ATM
 *   volatility interpolated linearly in ln(K) between the strikes either side of F (call and put IV averaged);
 * - 25-delta put and call IV interpolated between the bracketing deltas, never extrapolated;
 * - a contract's IV counts only with a two-sided quote (bid above zero): the evening chains of thin companies carry
 *   zero bids whose model volatility runs to 100% and more, and such a contract out of delta order once turned a 25-delta
 *   skew into −56 points (FITB, 4 December 2026). The standard's own rows did not apply this (desk reading r3);
 * - a contract is read for the 25-delta skew only when its quote pins its volatility within two points: half the
 *   spread over the contract's vega (desk reading r4, 2026-12-06). A closing quote of 1.70 / 3.30 on a vega of 0.21
 *   leaves the volatility open by almost four points either way, more than the skew it is to measure: under r3 the
 *   reading of 76 of 459 companies moved by more than three points from one evening to the next at the median
 *   (Hormel 6.4, reading −11.3). Where the quotes do not hold a skew there is none;
 * - 30, 60 and 91 days interpolated in total variance σ²T between the bracketing expirations, else the nearest within
 *   ten days. (The lab code compares years with 10 there, so o1's DoltHub iv60/iv91 run flat from expirations up to
 *   six weeks out; here the limit is ten days, as the standard's document says. Schwab chains bracket all three.)
 *
 * The price comes from the options (put-call parity, worker/lib/dolthub-features.ts impliedSpot); a reading whose parity
 * price is more than 20% from the session's close is refused (samePrice): a ticker that names another company.
 */
import { impliedSpot } from "./dolthub-features";
import type { SchwabOptionRow } from "./schwab-normalize";

export interface ExpirationReading {
  expiration: string;
  t: number;
  atmIv: number | null;
  put25: number | null;
  call25: number | null;
  skew: number | null;
  straddle: number | null;
}

export interface ChainReading {
  spot: number;
  iv30: number | null;
  iv60: number | null;
  iv91: number | null;
  skew30: number | null;
  termSlope: number | null;
  contracts: number;
  expirations: number;
  putCallOiRatio: number | null;
}

/** A reading of DoltHub's chain for a session between the option standard and the Schwab chains (scripts/build-option-bridge.mts). */
export interface BridgeReading { session: string; snapshot: string; reading: ChainReading; rv21: number | null }
export interface OptionBridge { rule: "r4"; builtAt: string; export: string; exportManifestSha256: string; from: string; through: string; companies: Record<string, BridgeReading[]> }

interface Contract { expiration: string; strike: number; right: "call" | "put"; bid: number | null; ask: number | null; iv: number | null; delta: number | null; vega: number | null }

/** A skew contract's quote pins its volatility within this many points: half the spread over the vega (Schwab's vega is per point). */
export const SKEW_PINNED = 2;

const DAY = 86_400_000;
const daysBetween = (from: string, to: string) => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY;

function mid(contract: Contract): number | null {
  return contract.bid !== null && contract.ask !== null && contract.bid > 0 && contract.ask >= contract.bid ? (contract.bid + contract.ask) / 2 : null;
}

/** A contract's implied volatility, when its quote is two-sided: Schwab's evening chains price thin contracts off a zero bid. */
function sideIv(contract: Contract): number | null {
  return contract.iv !== null && contract.iv > 0 && contract.iv < 5 && contract.bid !== null && contract.bid > 0 && contract.ask !== null && contract.ask >= contract.bid ? contract.iv : null;
}

/** The quote holds the contract's volatility within SKEW_PINNED points either way. */
function pinned(contract: Contract): boolean {
  return contract.bid !== null && contract.ask !== null && contract.vega !== null && contract.vega > 0 && (contract.ask - contract.bid) / 2 / contract.vega <= SKEW_PINNED;
}

function forward(contracts: Contract[]): { forward: number; straddle: number } | null {
  const byStrike = new Map<number, { call?: number; put?: number }>();
  for (const contract of contracts) {
    const price = mid(contract);
    if (price === null || !(contract.strike > 0)) continue;
    const row = byStrike.get(contract.strike) ?? {};
    row[contract.right] = price;
    byStrike.set(contract.strike, row);
  }
  let best: { gap: number; forward: number; straddle: number } | null = null;
  for (const [strike, pair] of byStrike) {
    if (pair.call === undefined || pair.put === undefined) continue;
    const gap = Math.abs(pair.call - pair.put), value = strike + pair.call - pair.put;
    if (value <= 0) continue;
    if (!best || gap < best.gap) best = { gap, forward: value, straddle: pair.call + pair.put };
  }
  return best;
}

function bracket<T>(points: { value: T; score: number }[], target: number): { lower?: { value: T; score: number }; upper?: { value: T; score: number } } {
  const sorted = [...points].sort((a, b) => a.score - b.score);
  return { lower: sorted.filter((point) => point.score <= target).at(-1), upper: sorted.find((point) => point.score >= target) };
}

/** Interpolated at `target` years: linearly, or in total variance; the nearest within ten days when one side is missing. */
function interpolate(points: { t: number; value: number | null }[], target: number, variance = false): number | null {
  const usable = points.filter((point) => point.value !== null && point.t > 0).map((point) => ({ t: point.t, value: point.value! })).sort((a, b) => a.t - b.t);
  if (!usable.length) return null;
  const lower = usable.filter((point) => point.t <= target).at(-1), upper = usable.find((point) => point.t >= target);
  if (lower && upper) {
    if (lower.t === upper.t) return lower.value;
    const weight = (target - lower.t) / (upper.t - lower.t);
    if (!variance) return lower.value + (upper.value - lower.value) * weight;
    const first = lower.value ** 2 * lower.t, second = upper.value ** 2 * upper.t, total = first + (second - first) * weight;
    return total > 0 ? Math.sqrt(total / target) : null;
  }
  const nearest = lower ?? upper!;
  return Math.abs(nearest.t - target) * 365 <= 10 ? nearest.value : null;
}

function delta25(contracts: Contract[], right: "call" | "put"): number | null {
  const target = right === "call" ? 0.25 : -0.25;
  const { lower, upper } = bracket(contracts.filter((contract) => contract.right === right && contract.delta !== null && sideIv(contract) !== null && pinned(contract)).map((contract) => ({ value: contract, score: contract.delta! })), target);
  if (!lower || !upper) return null;
  if (lower.score === upper.score) return sideIv(lower.value);
  const first = sideIv(lower.value), second = sideIv(upper.value);
  if (first === null || second === null) return null;
  return first + (second - first) * ((target - lower.score) / (upper.score - lower.score));
}

export function expirationReading(quoteSession: string, expiration: string, contracts: Contract[]): ExpirationReading {
  const t = Math.max(daysBetween(quoteSession, expiration) / 365, 1e-9);
  const points: { value: number; score: number }[] = [];
  for (const strike of [...new Set(contracts.map((contract) => contract.strike))].sort((a, b) => a - b)) {
    const values = contracts.filter((contract) => contract.strike === strike).map(sideIv).filter((value): value is number => value !== null);
    if (values.length) points.push({ value: values.reduce((sum, value) => sum + value, 0) / values.length, score: Math.log(strike) });
  }
  const atm = forward(contracts);
  let atmIv: number | null = null;
  if (atm && points.length) {
    const { lower, upper } = bracket(points, Math.log(atm.forward));
    if (lower && upper) atmIv = lower.value + (upper.value - lower.value) * (lower.score === upper.score ? 0 : (Math.log(atm.forward) - lower.score) / (upper.score - lower.score));
  }
  const put25 = delta25(contracts, "put"), call25 = delta25(contracts, "call");
  return { expiration, t, atmIv, put25, call25, skew: put25 !== null && call25 !== null ? put25 - call25 : null, straddle: atm ? atm.straddle / atm.forward : null };
}

/** The 30-, 60- and 91-day readings of a session's expirations (seven days out or more). */
export function constantMaturity(readings: ExpirationReading[]): Pick<ChainReading, "iv30" | "iv60" | "iv91" | "skew30" | "termSlope"> {
  const iv = (days: number) => interpolate(readings.map((row) => ({ t: row.t, value: row.atmIv })), days / 365, true);
  const iv30 = iv(30), iv60 = iv(60), iv91 = iv(91);
  return { iv30, iv60, iv91, skew30: interpolate(readings.map((row) => ({ t: row.t, value: row.skew })), 30 / 365), termSlope: iv30 !== null && iv91 !== null ? iv91 - iv30 : null };
}

/**
 * The reading of one normalized Schwab chain for its quote session; null when the options give no parity price. The
 * identity check against the session's close is `samePrice`, kept apart so a cached reading can be checked again.
 */
export function chainReading(rows: SchwabOptionRow[], capturedAt: string, quoteSession: string): ChainReading | null {
  const contracts: Contract[] = rows.map((row) => ({ expiration: row.expiration, strike: row.strike, right: row.putCall === "CALL" ? "call" : "put", bid: row.bid, ask: row.ask, iv: row.iv, delta: row.delta, vega: row.vega }));
  const tradeDate = capturedAt.slice(0, 10);
  const parity = impliedSpot(contracts.map((contract) => ({
    date: tradeDate, act_symbol: "", expiration: contract.expiration, strike: String(contract.strike), call_put: contract.right,
    bid: String(contract.bid ?? ""), ask: String(contract.ask ?? ""), vol: "", delta: "", gamma: "", theta: "", vega: "", rho: "",
  })));
  if (!parity) return null;
  const byExpiration = new Map<string, Contract[]>();
  for (const contract of contracts) byExpiration.set(contract.expiration, [...(byExpiration.get(contract.expiration) ?? []), contract]);
  const readings = [...byExpiration].filter(([expiration]) => daysBetween(quoteSession, expiration) >= 7).sort(([a], [b]) => a.localeCompare(b)).map(([expiration, list]) => expirationReading(quoteSession, expiration, list));
  const callOi = rows.filter((row) => row.putCall === "CALL").reduce((sum, row) => sum + (row.openInterest ?? 0), 0);
  const putOi = rows.filter((row) => row.putCall === "PUT").reduce((sum, row) => sum + (row.openInterest ?? 0), 0);
  return { spot: parity.price, ...constantMaturity(readings), contracts: rows.length, expirations: byExpiration.size, putCallOiRatio: callOi > 0 ? putOi / callOi : null };
}

/** The options' parity price within 20% of the session's close: the chain is the company's (o1's identity guard). */
export function samePrice(spot: number, close: number | null): boolean {
  return close !== null && close > 0 && Math.abs(spot / close - 1) <= 0.2;
}

/** Annualized volatility of the last 21 daily log returns through `session` (o1's rv21: no mean taken out); null when short. */
export function realized21(series: { date: string; close: number }[], session: string): number | null {
  let end = -1;
  for (let index = series.length - 1; index >= 0; index--) if (series[index].date <= session) { end = index; break; }
  if (end < 21 || series[end].date !== session) return null;
  let sum = 0;
  for (let index = end - 20; index <= end; index++) sum += Math.log(series[index].close / series[index - 1].close) ** 2;
  return Math.sqrt((252 * sum) / 21);
}

/** Where `value` stands in a window: rank between its low and high, and the share of the window's readings below it. */
export function ivRank(window: number[], value: number): { rank: number | null; percentile: number; low: number; high: number } {
  const low = Math.min(...window), high = Math.max(...window);
  return { rank: high > low ? (value - low) / (high - low) : null, percentile: window.filter((item) => item < value).length / window.length, low, high };
}
