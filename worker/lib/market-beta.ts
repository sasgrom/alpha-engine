/**
 * The desk's market beta: Welch's slope-winsorised beta with age decay (I. Welch, "Simply Better Market Betas",
 * 2022), read from the file of daily total returns of every priced company (worker/lib/list-returns.ts).
 *
 * The rule is the one the lab tested (alpha-engine-lab src/research/analytics/beta_estimators.py, set-up be1,
 * findings of 2026-12-08): on 19 non-overlapping years from 2007 its mean squared error against the slope a company
 * showed over the next year was 16.6% below that of the plain one-year slope the desk used before, and lower on 16 of
 * the 19. A change of the rule is a new set-up there first.
 *
 *   - each daily return of the company is bounded to the band between -2 and +4 times SPY's return of the day (on a
 *     day SPY does not move it counts as 0);
 *   - the slope of those returns on SPY's, with a constant, by weighted least squares over the file's last 756
 *     sessions; a session's weight is exp(-(2/256) x its age in sessions): a half-life of about 90 sessions;
 *   - a company has a beta with at least 200 returns in the newest 252 sessions (the companies the test read).
 *
 * Pure: no Node APIs.
 */
import type { ListReturns } from "./list-returns";

export const BETA_SETUP = "be1";
/** A day's return is bounded between these multiples of the market's return of the day. */
export const BETA_BAND: readonly [number, number] = [-2, 4];
/** The rate a session's weight falls with each session of age. */
export const BETA_DECAY = 2 / 256;
/** Sessions the slope reads at most. */
export const BETA_SESSIONS = 756;
/** A company needs BETA_MIN_RETURNS returns in the newest BETA_RECENT sessions. */
export const BETA_RECENT = 252;
export const BETA_MIN_RETURNS = 200;

/**
 * The beta of one company from its daily returns and the market's on the same sessions, the newest last (a session
 * without a return is NaN). Null with too few recent returns or a market that does not move.
 */
export function marketBeta(company: ArrayLike<number>, market: ArrayLike<number>): number | null {
  const sessions = market.length;
  if (company.length !== sessions) throw new Error(`A company's returns cover ${company.length} sessions, the market's ${sessions}`);
  const paired = (index: number) => Number.isFinite(company[index]) && Number.isFinite(market[index]);
  let recent = 0;
  for (let index = Math.max(0, sessions - BETA_RECENT); index < sessions; index++) if (paired(index)) recent++;
  if (recent < BETA_MIN_RETURNS) return null;
  const from = Math.max(0, sessions - BETA_SESSIONS);
  const bounded = (index: number) => {
    const low = Math.min(BETA_BAND[0] * market[index], BETA_BAND[1] * market[index]);
    const high = Math.max(BETA_BAND[0] * market[index], BETA_BAND[1] * market[index]);
    return Math.min(high, Math.max(low, company[index]));
  };
  let weights = 0;
  let marketSum = 0;
  let companySum = 0;
  for (let index = from; index < sessions; index++) {
    if (!paired(index)) continue;
    const weight = Math.exp(-BETA_DECAY * (sessions - 1 - index));
    weights += weight;
    marketSum += weight * market[index];
    companySum += weight * bounded(index);
  }
  const marketMean = marketSum / weights;
  const companyMean = companySum / weights;
  let covariance = 0;
  let variance = 0;
  for (let index = from; index < sessions; index++) {
    if (!paired(index)) continue;
    const weight = Math.exp(-BETA_DECAY * (sessions - 1 - index));
    covariance += weight * (market[index] - marketMean) * (bounded(index) - companyMean);
    variance += weight * (market[index] - marketMean) ** 2;
  }
  return variance > 0 ? Math.round((covariance / variance) * 1000) / 1000 : null;
}

export interface MarketBetas {
  /** The last session of the returns the betas are measured on. */
  to: string;
  betas: Map<number, number>;
}

/** The beta of every company of the returns file that has one, by cik. */
export function marketBetas(file: ListReturns): MarketBetas {
  const to = file.sessions.at(-1);
  if (!to) throw new Error("The returns file holds no session");
  const betas = new Map<number, number>();
  for (const [cik, row] of file.rows) {
    const beta = marketBeta(row, file.spy);
    if (beta !== null) betas.set(cik, beta);
  }
  return { to, betas };
}
