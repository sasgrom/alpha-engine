import { describe, expect, it } from "vitest";
import type { ListReturns } from "../../worker/lib/list-returns";
import { listRisk, listSeries, MONTH_SESSIONS, riskCarriers, riskOf, RISK_MIN_SESSIONS } from "./list-risk";

const day = (index: number) => new Date(Date.UTC(2024, 0, 1 + index)).toISOString().slice(0, 10);
const days = (count: number) => Array.from({ length: count }, (_, index) => day(index));

/** Daily returns between -2% and +2%, the same for the same seed. */
function noise(seed: number, count: number): number[] {
  let state = seed;
  return Array.from({ length: count }, () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return (state / 2_147_483_648 - 0.5) * 0.04;
  });
}

function file(rows: Record<number, Array<number | null>>, spy: number[]): ListReturns {
  return {
    sessions: days(spy.length), spy: Float64Array.from(spy),
    rows: new Map(Object.entries(rows).map(([cik, row]) => [Number(cik), Float32Array.from(row, (value) => value ?? Number.NaN)])),
  };
}

const WIDTH = 300;
const A = noise(1, WIDTH);
const B = noise(2, WIDTH);
const C = noise(3, WIDTH);
const SPY = noise(4, WIDTH);

describe("a list's daily return", () => {
  it("is the weighted mean of its holdings", () => {
    const series = listSeries([{ cik: 1, weight: 0.6 }, { cik: 2, weight: 0.4 }], file({ 1: A, 2: B }, SPY));
    expect(series.invested).toBeCloseTo(1, 12);
    expect(series.returns[0]).toBeCloseTo(0.6 * A[0]! + 0.4 * B[0]!, 8);
    expect(series.returns[120]).toBeCloseTo(0.6 * A[120]! + 0.4 * B[120]!, 8);
  });

  it("does not move with its cash", () => {
    const series = listSeries([{ cik: 1, weight: 0.1 }, { cik: 2, weight: 0.1 }], file({ 1: A, 2: B }, SPY));
    expect(series.invested).toBeCloseTo(0.2, 12);
    expect(series.returns[5]).toBeCloseTo(0.1 * A[5]! + 0.1 * B[5]!, 8);
  });

  it("lets the rest of the list stand in for a holding without a return that session", () => {
    const late = B.map((value, at) => (at < 100 ? null : value));
    const series = listSeries([{ cik: 1, weight: 0.75 }, { cik: 2, weight: 0.25 }], file({ 1: A, 2: late }, SPY));
    expect(series.returns[10]).toBeCloseTo(A[10]!, 8);
    expect(series.present[10]).toBeCloseTo(0.75, 12);
    expect(series.returns[150]).toBeCloseTo(0.75 * A[150]! + 0.25 * B[150]!, 8);
  });

  it("reads no session on which less than half the invested weight has a return", () => {
    const late = A.map((value, at) => (at < 100 ? null : value));
    const series = listSeries([{ cik: 1, weight: 0.6 }, { cik: 2, weight: 0.3 }, { cik: 9, weight: 0.1 }], file({ 1: late, 2: B }, SPY));
    expect(Number.isNaN(series.returns[10])).toBe(true);
    expect(series.returns[150]).toBeCloseTo((0.6 * A[150]! + 0.3 * B[150]!) / 0.9, 8);
    // exactly half priced is read
    const half = listSeries([{ cik: 1, weight: 0.5 }, { cik: 2, weight: 0.5 }], file({ 1: late, 2: B }, SPY));
    expect(half.returns[10]).toBeCloseTo(B[10]!, 8);
  });

  it("has no return when nothing is invested", () => {
    expect(Number.isNaN(listSeries([], file({ 1: A }, SPY)).returns[0])).toBe(true);
  });
});

describe("the risk figures of a return series", () => {
  it("states the volatility a year, the worst day, the worst month and the largest fall with its dates", () => {
    // 30 quiet sessions, a fall of 10% a day for two sessions from the high of session 29, then quiet again
    const values = Array.from({ length: 60 }, (_, at) => (at === 30 || at === 31 ? -0.1 : at === 40 ? 0.05 : 0.001));
    const risk = riskOf(values, days(60));
    expect(risk.worstDay).toEqual({ value: -0.1, date: day(30) });
    expect(risk.fall.high).toBe(day(29));
    expect(risk.fall.low).toBe(day(31));
    expect(risk.fall.value).toBeCloseTo(0.9 * 0.9 - 1, 10);
    expect(risk.worstMonth.to >= day(31)).toBe(true);
    expect(risk.worstMonth.value).toBeLessThan(-0.15);
    const from = Number(risk.worstMonth.from.slice(-2));
    const to = Number(risk.worstMonth.to.slice(-2)) + (risk.worstMonth.to.slice(5, 7) === "02" ? 31 : 0);
    expect(to - from).toBe(MONTH_SESSIONS - 1);
    const mean = values.reduce((sum, value) => sum + value, 0) / 60;
    const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / 59;
    expect(risk.volatility).toBeCloseTo(Math.sqrt(variance * 252), 12);
  });

  it("names no high when the fall starts with the window", () => {
    const values = Array.from({ length: 30 }, (_, at) => (at < 3 ? -0.05 : 0.0001));
    const risk = riskOf(values, days(30));
    expect(risk.fall.high).toBeNull();
    expect(risk.fall.low).toBe(day(2));
    expect(risk.fall.value).toBeCloseTo(0.95 ** 3 - 1, 10);
  });

  it("states a fall of zero for a series that only rises", () => {
    expect(riskOf(Array.from({ length: 30 }, () => 0.001), days(30)).fall.value).toBe(0);
  });
});

describe("a list's risk reading", () => {
  const returns = file({ 1: A, 2: B, 3: C, 4: SPY }, SPY);

  it("gives every holding a share of the list's variance, and the shares add to one", () => {
    const list = [{ cik: 1, weight: 0.5 }, { cik: 2, weight: 0.3 }, { cik: 3, weight: 0.2 }];
    const risk = listRisk(list, [{ cik: 4, weight: 1 }], returns)!;
    expect(risk.sessions).toBe(WIDTH);
    expect(risk.window).toBe(WIDTH);
    expect(risk.from).toBe(day(0));
    expect(risk.to).toBe(day(WIDTH - 1));
    expect([...risk.shares.values()].reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 6);
    // independent returns of one size: the shares go with the squared weights (25 : 9 : 4), about
    expect(risk.shares.get(1)!).toBeGreaterThan(risk.shares.get(2)!);
    expect(risk.shares.get(2)!).toBeGreaterThan(risk.shares.get(3)!);
    expect(risk.shares.get(1)!).toBeGreaterThan(0.5);
    expect(risk.priced).toEqual({ list: 1, comparison: 1 });
    expect(risk.unread).toEqual([]);
  });

  it("is not apart from a comparison list that is the same list, nor from SPY when the list is SPY", () => {
    const list = [{ cik: 1, weight: 0.5 }, { cik: 2, weight: 0.5 }];
    const same = listRisk(list, list, returns)!;
    expect(same.apart.comparison).toBe(0);
    expect(same.list.volatility).toBe(same.comparison.volatility);
    const spy = listRisk([{ cik: 4, weight: 1 }], list, returns)!;
    expect(spy.apart.market).toBeCloseTo(0, 6);
    expect(spy.list.volatility).toBeCloseTo(spy.market.volatility, 6);
    expect(spy.apart.comparison).toBeCloseTo(spy.apart.comparisonMarket, 6);
  });

  it("halves the volatility of a list half in cash", () => {
    const whole = listRisk([{ cik: 1, weight: 1 }], [{ cik: 4, weight: 1 }], returns)!;
    const half = listRisk([{ cik: 1, weight: 0.5 }], [{ cik: 4, weight: 1 }], returns)!;
    expect(half.list.volatility).toBeCloseTo(whole.list.volatility / 2, 8);
    expect([...half.shares.values()].reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 6);
  });

  it("names the holdings with no return, states the weight priced, and still adds the shares to one", () => {
    const late = B.map((value, at) => (at < 30 ? null : value));
    const short = file({ 1: A, 2: late, 4: SPY }, SPY);
    const risk = listRisk([{ cik: 1, weight: 0.6 }, { cik: 2, weight: 0.3 }, { cik: 9, weight: 0.1 }], [{ cik: 4, weight: 1 }], short)!;
    expect(risk.unread).toEqual([9]);
    expect(risk.sessions).toBe(WIDTH);
    expect(risk.priced.list).toBeCloseTo((30 * 0.6 + 270 * 0.9) / 300, 10);
    expect([...risk.shares.values()].reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 6);
    expect(risk.shares.has(9)).toBe(false);
  });

  it("reads only the sessions both lists have, and nothing below 250 of them", () => {
    const late = A.map((value, at) => (at < 40 ? null : value));
    const risk = listRisk([{ cik: 1, weight: 1 }], [{ cik: 4, weight: 1 }], file({ 1: late, 4: SPY }, SPY))!;
    expect(risk.sessions).toBe(WIDTH - 40);
    expect(risk.from).toBe(day(40));
    const later = A.map((value, at) => (at <= WIDTH - RISK_MIN_SESSIONS ? null : value));
    expect(listRisk([{ cik: 1, weight: 1 }], [{ cik: 4, weight: 1 }], file({ 1: later, 4: SPY }, SPY))).toBeNull();
    expect(listRisk([], [{ cik: 4, weight: 1 }], returns)).toBeNull();
    expect(listRisk([{ cik: 1, weight: 1 }], [], returns)).toBeNull();
  });
});

describe("the holdings that carry the risk", () => {
  it("orders them and counts how many carry half of it", () => {
    const carriers = riskCarriers(new Map([[1, 0.2], [2, 0.35], [3, 0.05], [4, 0.4]]));
    expect(carriers.order.map((item) => item.cik)).toEqual([4, 2, 1, 3]);
    expect(carriers.half).toBe(2);
    expect(riskCarriers(new Map()).half).toBeNull();
  });
});
