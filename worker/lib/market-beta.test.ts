import { describe, expect, it } from "vitest";
import { BETA_MIN_RETURNS, BETA_RECENT, BETA_SESSIONS, marketBeta, marketBetas } from "./market-beta";

const SESSIONS = BETA_SESSIONS;
const market = Array.from({ length: SESSIONS }, (_, index) => 0.01 * Math.sin(0.37 * index) + 0.002 * Math.cos(1.3 * index));
const times = (slope: number) => market.map((value) => slope * value);

describe("market beta (Welch's slope-winsorised beta with age decay, lab set-up be1)", () => {
  it("reads the slope of a company that moves with the market", () => {
    expect(marketBeta(times(1.5), market)).toBe(1.5);
    expect(marketBeta(times(-0.4), market)).toBe(-0.4);
    expect(marketBeta(market, market)).toBe(1);
  });

  it("gives the figure the lab's own functions give for the same returns", () => {
    // beta_estimators.py: slope(winsorised(y, x), x, decay_weights(756)) = 1.296969518579396, and with five sessions
    // without a return 1.3012541165189961; the plain slope of the last 252 sessions is 1.72 (one day of +90%)
    const x = market.slice();
    const y = x.map((value, index) => 1.3 * value + 0.02 * Math.sin(2.1 * index) + 0.0005 * (((index * 7) % 5) - 2));
    y[700] = 0.9;
    y[650] = -0.5;
    x[600] = 0;
    expect(marketBeta(y, x)).toBe(1.297);
    for (const index of [10, 300, 301, 302, 740]) y[index] = Number.NaN;
    expect(marketBeta(y, x)).toBe(1.301);
  });

  it("bounds a day's return between -2 and +4 times the market's return of the day", () => {
    const base = times(1.2);
    const up = market.findLastIndex((value) => value > 0.005);
    const down = market.findLastIndex((value) => value < -0.005);
    const cases: Array<[number, number, number]> = [
      [up, 0.5, 4 * market[up]], // far above the band on a day the market rose
      [up, -0.5, -2 * market[up]], // far below it
      [down, 0.5, -2 * market[down]], // on a day the market fell the band is turned over
      [down, -0.5, 4 * market[down]],
    ];
    for (const [index, wild, bound] of cases) {
      const moved = base.slice();
      moved[index] = wild;
      const bounded = base.slice();
      bounded[index] = bound;
      expect(marketBeta(moved, market)).toBe(marketBeta(bounded, market));
      expect(marketBeta(moved, market)).not.toBe(1.2);
    }
  });

  it("counts a return as 0 on a day the market does not move", () => {
    const still = market.slice();
    still[SESSIONS - 3] = 0;
    const base = still.map((value) => 1.2 * value);
    const moved = base.slice();
    moved[SESSIONS - 3] = 0.3;
    expect(marketBeta(moved, still)).toBe(marketBeta(base, still));
  });

  it("weighs the newest sessions most", () => {
    const changed = market.map((value, index) => (index < SESSIONS - BETA_RECENT ? 2 : 1) * value);
    const beta = marketBeta(changed, market)!;
    expect(beta).toBeGreaterThan(1);
    expect(beta).toBeLessThan(1.25);
  });

  it("gives no beta with fewer than 200 returns in the newest 252 sessions", () => {
    const company = times(1.1);
    const missing = BETA_RECENT - BETA_MIN_RETURNS;
    const enough = company.map((value, index) => (index >= SESSIONS - missing ? Number.NaN : value));
    expect(marketBeta(enough, market)).toBe(1.1);
    const short = company.map((value, index) => (index >= SESSIONS - missing - 1 ? Number.NaN : value));
    expect(marketBeta(short, market)).toBeNull();
    // a listing of the last 200 sessions has one; an older record does not replace recent returns
    expect(marketBeta(company.map((value, index) => (index < SESSIONS - BETA_MIN_RETURNS ? Number.NaN : value)), market)).toBe(1.1);
    expect(marketBeta(company.map((value, index) => (index >= SESSIONS - 100 ? Number.NaN : value)), market)).toBeNull();
    expect(marketBeta(company, market.map(() => 0))).toBeNull();
    expect(() => marketBeta(company.slice(1), market)).toThrow("sessions");
  });

  it("reads every company of the returns file that has a beta", () => {
    const sessions = market.map((_, index) => `s${index}`);
    const file = {
      sessions,
      spy: Float64Array.from(market),
      rows: new Map([
        [1, Float32Array.from(times(0.8))],
        [2, Float32Array.from(times(1.6).map((value, index) => (index < SESSIONS - 60 ? Number.NaN : value)))],
      ]),
    };
    const read = marketBetas(file);
    expect(read.to).toBe(`s${SESSIONS - 1}`);
    expect([...read.betas]).toEqual([[1, 0.8]]);
    expect(() => marketBetas({ sessions: [], spy: new Float64Array(0), rows: new Map() })).toThrow("no session");
  });
});
