import { describe, expect, it } from "vitest";
import { chainReading, constantMaturity, expirationReading, ivRank, realized21, samePrice, type ExpirationReading } from "./option-reading";
import type { SchwabOptionRow } from "./schwab-normalize";

const reading = (days: number, atmIv: number | null, skew: number | null = null): ExpirationReading => ({ expiration: `d${days}`, t: days / 365, atmIv, put25: null, call25: null, skew, straddle: null });

describe("the option standard's reading of a chain", () => {
  it("takes the at-the-money volatility at the parity forward and the 25-delta skew between the bracketing deltas", () => {
    const contract = (strike: number, right: "call" | "put", bid: number, ask: number, iv: number, delta: number) => ({ expiration: "2026-12-18", strike, right, bid, ask, iv, delta, vega: 0.2 });
    const row = expirationReading("2026-11-18", "2026-12-18", [
      contract(90, "call", 10.9, 11.1, 0.3, 0.8), contract(90, "put", 0.9, 1.1, 0.3, -0.2),
      contract(100, "call", 3.9, 4.1, 0.25, 0.5), contract(100, "put", 3.9, 4.1, 0.25, -0.5),
      contract(110, "call", 0.9, 1.1, 0.28, 0.3), contract(110, "put", 10.9, 11.1, 0.28, -0.7),
      contract(120, "call", 0.2, 0.3, 0.3, 0.2),
    ]);
    // call and put mids equal at 100: the forward is 100, where the volatility is 25%
    expect(row.atmIv).toBeCloseTo(0.25, 12);
    expect(row.straddle).toBeCloseTo(0.08, 12);
    // calls: 0.30 at delta 0.2 and 0.28 at 0.3 → 0.29 at 0.25; puts: −0.2 is the nearest below and −0.5 above → interpolated
    expect(row.call25).toBeCloseTo(0.29, 12);
    expect(row.put25).toBeCloseTo(0.3 + (0.25 - 0.3) * ((-0.25 + 0.2) / (-0.5 + 0.2)), 12);
    expect(row.t).toBeCloseTo(30 / 365, 12);
  });

  it("leaves out a contract quoted off a zero bid, even when its delta brackets 25", () => {
    const contract = (strike: number, right: "call" | "put", bid: number, ask: number, iv: number, delta: number) => ({ expiration: "2027-01-15", strike, right, bid, ask, iv, delta, vega: 0.3 });
    const row = expirationReading("2026-12-04", "2027-01-15", [
      contract(50, "call", 1.1, 2.2, 0.32, 0.45), contract(50, "put", 1.3, 1.9, 0.3, -0.55),
      contract(55, "call", 0.15, 0.3, 0.27, 0.11),
      // the evening quote of a far call: no bid, a model volatility of 112%, its delta out of order
      contract(80, "call", 0, 2.15, 1.12, 0.13),
    ]);
    expect(row.call25).toBeCloseTo(0.27 + (0.32 - 0.27) * ((0.25 - 0.11) / (0.45 - 0.11)), 12);
  });

  it("reads the 25-delta skew only from quotes that pin the volatility within two points", () => {
    const contract = (strike: number, right: "call" | "put", bid: number, ask: number, iv: number, delta: number, vega = 0.2) => ({ expiration: "2027-01-15", strike, right, bid, ask, iv, delta, vega });
    const firm = [
      contract(100, "call", 3.9, 4.1, 0.25, 0.5), contract(100, "put", 3.9, 4.1, 0.25, -0.5),
      contract(110, "call", 1.0, 1.2, 0.28, 0.3), contract(120, "call", 0.3, 0.4, 0.3, 0.2),
      contract(90, "put", 1.0, 1.2, 0.33, -0.3), contract(80, "put", 0.3, 0.4, 0.36, -0.2),
    ];
    const row = expirationReading("2026-12-04", "2027-01-15", firm);
    expect(row.call25).toBeCloseTo(0.29, 12);
    expect(row.put25).toBeCloseTo(0.345, 12);
    expect(row.skew).toBeCloseTo(0.055, 12);
    // a call between the deltas quoted 0.50 / 1.70: half the spread over its vega leaves three points open, so it is not read
    const wide = expirationReading("2026-12-04", "2027-01-15", [...firm, contract(115, "call", 0.5, 1.7, 0.45, 0.26)]);
    expect(wide.call25).toBeCloseTo(0.29, 12);
    // the same quote on a vega of 0.4 holds the volatility within a point and a half: it is the lower bracket now
    const held = expirationReading("2026-12-04", "2027-01-15", [...firm, contract(115, "call", 0.5, 1.7, 0.45, 0.26, 0.4)]);
    expect(held.call25).toBeCloseTo(0.3 + (0.45 - 0.3) * ((0.25 - 0.2) / (0.26 - 0.2)), 12);
    // no vega (Schwab gives none for a contract it cannot price): nothing on that side holds a skew
    const bare = expirationReading("2026-12-04", "2027-01-15", firm.map((item) => (item.right === "put" ? { ...item, vega: null } : item)));
    expect(bare.put25).toBeNull();
    expect(bare.skew).toBeNull();
    // the at-the-money volatility does not depend on it
    expect(bare.atmIv).toBeCloseTo(0.25, 12);
  });

  it("interpolates 30, 60 and 91 days in total variance, and takes the nearest expiration only within ten days", () => {
    const result = constantMaturity([reading(20, 0.3, 0.02), reading(40, 0.2, 0.04), reading(52, 0.22)]);
    // σ²T halfway between 0.09 × 20 and 0.04 × 40 days, over 30 days
    expect(result.iv30).toBeCloseTo(Math.sqrt((0.09 * 20 + (0.04 * 40 - 0.09 * 20) * 0.5) / 30), 12);
    // 52 days is within ten of 60; 91 is 39 days beyond the last expiration
    expect(result.iv60).toBe(0.22);
    expect(result.iv91).toBeNull();
    expect(result.termSlope).toBeNull();
    expect(result.skew30).toBeCloseTo(0.03, 12);
  });

  it("gives no reading when the options give no parity price", () => {
    const call: SchwabOptionRow = {
      symbol: "AAPL  261218C00100000", osiId: "AAPL  261218C00100000", underlying: "AAPL", expiration: "2026-12-18", dte: 30, strike: 100, putCall: "CALL",
      bid: 4, ask: 4.2, last: null, mark: null, spread: 0.2, volume: null, openInterest: 10, iv: 0.25, delta: 0.5, gamma: null, theta: null, vega: null, rho: null,
      underlyingPrice: 100, delayed: false, sourceHash: "x", sourceStatus: "SUCCESS",
    };
    expect(chainReading([call], "2026-11-19T00:15:00.000Z", "2026-11-18")).toBeNull();
  });

  it("checks the parity price against the session's close, within 20%", () => {
    expect(samePrice(100, 115)).toBe(true);
    expect(samePrice(100, 130)).toBe(false);
    expect(samePrice(100, null)).toBe(false);
  });

  it("annualizes the last 21 daily returns ending on the session, without taking out the mean", () => {
    const series = Array.from({ length: 23 }, (_, index) => ({ date: `2026-10-${String(index + 1).padStart(2, "0")}`, close: 100 * Math.exp(0.01 * index) }));
    expect(realized21(series, "2026-10-23")).toBeCloseTo(Math.sqrt(252) * 0.01, 12);
    expect(realized21(series, "2026-10-22")).toBeCloseTo(Math.sqrt(252) * 0.01, 12);
    // too few returns, and a session without a close
    expect(realized21(series, "2026-10-21")).toBeNull();
    expect(realized21(series, "2026-10-24")).toBeNull();
  });

  it("places a reading between the year's lowest and highest", () => {
    expect(ivRank([0.1, 0.2, 0.3], 0.25)).toEqual({ rank: expect.closeTo(0.75, 12), percentile: 2 / 3, low: 0.1, high: 0.3 });
    expect(ivRank([0.2, 0.2], 0.2).rank).toBeNull();
  });
});
