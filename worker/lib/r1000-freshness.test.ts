import { describe, expect, it } from "vitest";
import { r1000CompanyFactsPeriod, r1000CompareSchwabBars, r1000DeterministicSample, r1000LastCandle, r1000LatestFiling, r1000PanelCloseMatches, r1000ReusablePanelFreshness } from "./r1000-freshness";

const filing = (accessionNo: string, filingDate: string, acceptedEt: string | null = null) => ({ accessionNo, form: "8-K", filingDate, acceptedEt, eventTs: filingDate });

describe("Russell freshness checks", () => {
  it("selects the latest in-scope filing by date, acceptance and accession", () => {
    expect(r1000LatestFiling([filing("b", "2026-01-01", "2026-01-01T12:00:00"), filing("a", "2026-01-01", "2026-01-01T13:00:00"), filing("old", "2018-01-01")])?.accessionNo).toBe("a");
    expect(r1000LatestFiling([])).toBeNull();
  });

  it("reads the newest nested companyfacts period", () => {
    const payload = {
      facts: {
        usGaap: {
          Revenue: { units: { USD: [{ end: "2026-06-30" }, { end: "2026-09-30" }] } },
          Cash: { units: { USD: [{ end: "2025-12-31" }] } },
        },
      },
    };
    expect(r1000CompanyFactsPeriod(payload)).toBe("2026-09-30");
    expect(r1000CompanyFactsPeriod({})).toBeNull();
  });

  it("samples deterministically by CIK without duplicates", () => {
    const rows = [3, 1, 2, 4].map(cik => ({ cik }));
    expect(r1000DeterministicSample(rows, 2, 35)).toEqual(r1000DeterministicSample([...rows].reverse(), 2, 35));
    expect(new Set(r1000DeterministicSample(rows, 3, 35).map(row => row.cik)).size).toBe(3);
  });

  it("reads the last candle date and preserves a zero close only when present", () => {
    expect(r1000LastCandle({ candles: [{ datetime: Date.UTC(2026, 10, 27), close: 12.5 }] })).toEqual({ date: "2026-11-27", close: 12.5 });
    expect(r1000LastCandle({ candles: [] })).toBeNull();
  });

  it("resumes only an unchanged passing panel benchmark", () => {
    const previous = { panel: "D:/panel/one", date: "2026-11-27", benchmark: { date: "2026-11-27", close: 100 }, pass: true };
    expect(r1000ReusablePanelFreshness(previous, "D:/panel/one", "2026-11-27")).toBe(true);
    expect(r1000ReusablePanelFreshness(previous, "D:/panel/two", "2026-11-27")).toBe(false);
    expect(r1000ReusablePanelFreshness(previous, "D:/panel/one", "2026-11-28")).toBe(false);
    expect(r1000ReusablePanelFreshness({ ...previous, pass: false }, "D:/panel/one", "2026-11-27")).toBe(false);
  });

  it("allows a later-dated capture to replace only the provisional latest bar", () => {
    const cached = { candles: [{ datetime: Date.UTC(2026, 10, 26), open: 55, high: 58, low: 54, close: 56, volume: 70 }, { datetime: Date.UTC(2026, 10, 27), open: 57, high: 58, low: 56, close: 57.835, volume: 78_000_000 }] };
    const fresh = { candles: [{ ...cached.candles[0] }, { ...cached.candles[1], close: 57.4, volume: 78_046_065 }] };
    const result = r1000CompareSchwabBars(cached, fresh, "2026-11-28T00:45:51.537Z", "2026-11-28T22:09:38.115Z");
    expect(result).toMatchObject({ pass: true, status: "provisional bar replaced", provisionalBarReplaced: true, cachedNewYorkDate: "2026-11-27", freshNewYorkDate: "2026-11-28" });
    expect(result.differences.map(row => [row.date, row.field, row.cachedValue, row.freshValue])).toEqual([["2026-11-27", "close", 57.835, 57.4], ["2026-11-27", "volume", 78_000_000, 78_046_065]]);
  });

  it("rejects older OHLCV changes and a same-day provisional replacement", () => {
    const cached = { candles: [{ datetime: Date.UTC(2026, 10, 26), open: 55, high: 58, low: 54, close: 56, volume: 70 }, { datetime: Date.UTC(2026, 10, 27), open: 57, high: 58, low: 56, close: 57.835, volume: 78_000_000 }] };
    const fresh = { candles: [{ ...cached.candles[0], close: 55 }, { ...cached.candles[1], close: 57.4 }] };
    const older = r1000CompareSchwabBars(cached, fresh, "2026-11-28T00:45:51.537Z", "2026-11-28T22:09:38.115Z");
    expect(older.pass).toBe(false);
    expect(older.olderDifferences).toContainEqual({ date: "2026-11-26", field: "close", cachedValue: 56, freshValue: 55 });
    const sameDay = r1000CompareSchwabBars(cached, { candles: [{ ...cached.candles[0] }, { ...cached.candles[1], close: 57.4 }] }, "2026-11-28T00:45:51.537Z", "2026-11-28T01:00:00Z");
    expect(sameDay).toMatchObject({ pass: false, provisionalBarReplaced: false, status: "failed" });
  });

  it("requires cached capture provenance even when every candle agrees", () => {
    const payload = { candles: [{ datetime: Date.UTC(2026, 10, 27), open: 57, high: 58, low: 56, close: 57.4, volume: 78_046_065 }] };
    expect(r1000CompareSchwabBars(payload, payload, null, "2026-11-28T22:09:38.115Z")).toMatchObject({ pass: false, captureProvenancePass: false });
    expect(r1000CompareSchwabBars(payload, payload, "2026-11-28T00:45:51.537Z", "2026-11-28T22:09:38.115Z")).toMatchObject({ pass: true, captureProvenancePass: true, status: "unchanged" });
  });

  it("compares actual panel closes with an explicit 0.1% tolerance", () => {
    expect(r1000PanelCloseMatches(100 * 1.001, 100).pass).toBe(true);
    expect(r1000PanelCloseMatches(100 * 1.001, 100).relativeDifference).toBeCloseTo(0.001, 15);
    expect(r1000PanelCloseMatches(100.1001, 100)?.pass).toBe(false);
    expect(r1000PanelCloseMatches(null, 100).pass).toBe(false);
  });
});
