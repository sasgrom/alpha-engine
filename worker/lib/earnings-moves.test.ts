import { describe, expect, it } from "vitest";
import type { DeskEarningsMove } from "../../contracts/desk-company";
import { captureSession, chainQuoteDay, eveningCaptureDay, eventStraddle, releaseSession, summarizeMoves } from "./earnings-moves";
import type { SchwabOptionRow } from "./schwab-normalize";

const option = (expiration: string, strike: number, putCall: "CALL" | "PUT", bid: number | null, ask: number | null): SchwabOptionRow => ({
  symbol: "X", osiId: "X", underlying: "X", expiration, dte: 1, strike, putCall, bid, ask, last: null, mark: null, spread: null, volume: null, openInterest: null,
  iv: null, delta: null, gamma: null, theta: null, vega: null, rho: null, underlyingPrice: 90, delayed: false, sourceHash: "h", sourceStatus: "SUCCESS",
});
/** A chain priced around 100 at the close: calls and puts in step with parity (call - put = 100 - strike). */
const pair = (expiration: string, strike: number, timeValue: number): SchwabOptionRow[] => [
  option(expiration, strike, "CALL", Math.max(0, 100 - strike) + timeValue - 0.05, Math.max(0, 100 - strike) + timeValue + 0.05),
  option(expiration, strike, "PUT", Math.max(0, strike - 100) + timeValue - 0.05, Math.max(0, strike - 100) + timeValue + 0.05),
];

describe("earnings moves against the priced move", () => {
  it("dates a release's session by the SEC's acceptance time", () => {
    expect(releaseSession("2026-11-19T06:55:00")).toBe("before");
    expect(releaseSession("2026-11-19T11:02:00")).toBe("during");
    expect(releaseSession("2026-11-19T16:05:12")).toBe("after");
  });

  it("reads which close a chain capture holds from its time in New York", () => {
    const sessions = ["2026-11-25", "2026-11-26", "2026-11-28", "2026-12-01"];
    // 16:10 Pacific is 19:10 Eastern: that day's close
    expect(captureSession("2026-11-26T00:10:00Z", sessions)).toBe("2026-11-25");
    // 07:30 Eastern, before the open: the session before
    expect(captureSession("2026-12-01T12:30:00Z", sessions)).toBe("2026-11-28");
    // during the session: no close
    expect(captureSession("2026-12-01T17:00:00Z", sessions)).toBeNull();
    // Thanksgiving evening: the last session before it
    expect(captureSession("2026-11-28T00:10:00Z", sessions)).toBe("2026-11-26");
  });

  it("knows an evening capture and its day, in summer and winter time", () => {
    expect(eveningCaptureDay("2026-12-08T00:45:00Z")).toBe("2026-12-07");    // 19:45 Eastern: the evening fetch
    expect(eveningCaptureDay("2026-12-07T21:00:00Z")).toBe("2026-12-07");    // 16:00 Eastern
    expect(eveningCaptureDay("2026-12-07T20:59:00Z")).toBeNull();            // during the session
    expect(eveningCaptureDay("2026-12-07T12:00:00Z")).toBeNull();            // 07:00 Eastern: the morning fetch
    expect(eveningCaptureDay("2026-07-06T20:00:00Z")).toBe("2026-07-06");    // 16:00 Eastern in summer
    expect(eveningCaptureDay("2026-07-07T03:59:00Z")).toBe("2026-07-06");    // 23:59 Eastern
    expect(eveningCaptureDay("2026-07-07T04:00:00Z")).toBeNull();            // midnight Eastern: the next day
  });

  it("reads the day of a chain's newest quote from the raw file", () => {
    // Friday 16:15 Eastern, and one contract stamped Monday 06:30: a morning's fetch
    const friday = Date.parse("2026-12-04T21:15:00Z"), monday = Date.parse("2026-12-07T11:30:00Z");
    const raw = (times: number[]) => JSON.stringify({ callExpDateMap: { "2026-12-18:14": { "100.0": times.map((quoteTimeInLong) => ({ bid: 1, ask: 1.2, quoteTimeInLong })) } } });
    expect(chainQuoteDay(raw([friday, friday - 60_000]))).toBe("2026-12-04");
    expect(chainQuoteDay(raw([friday, monday]))).toBe("2026-12-07");
    expect(chainQuoteDay(raw([]))).toBeNull();
    expect(chainQuoteDay(JSON.stringify({ callExpDateMap: { "2026-12-18:14": { "100.0": [{ bid: 1, quoteTimeInLong: 0 }] } } }))).toBeNull();
  });

  it("prices the straddle at the options' own price, not the evening quote of the stock", () => {
    // the chain's underlying quote says 90 (after hours, after the release); the options say 100
    const rows = [...pair("2026-11-20", 95, 3), ...pair("2026-11-20", 100, 4), ...pair("2026-11-20", 105, 3), ...pair("2026-12-18", 100, 9)];
    const straddle = eventStraddle(rows, "2026-11-20")!;
    expect(straddle).toMatchObject({ expiry: "2026-11-20", strike: 100, spot: 100 });
    expect(straddle.priced).toBeCloseTo(0.08, 6);
  });

  it("interpolates between the strikes either side of the price, and leaves out crossed quotes", () => {
    const shifted = (rows: SchwabOptionRow[], by: number) => rows.map((row) => ({ ...row, bid: row.bid! + (row.putCall === "CALL" ? by : 0), ask: row.ask! + (row.putCall === "CALL" ? by : 0) }));
    // a price of 102.5: every call is worth 2.5 more; the straddle is 6 + 3.5 at strike 100 and 5 + 7.5 at 105
    const rows = shifted([...pair("2026-11-20", 100, 3.5), ...pair("2026-11-20", 105, 2.5)], 2.5);
    const crossed = option("2026-11-20", 102.5, "CALL", 6, 2);
    const straddle = eventStraddle([...rows, crossed, option("2026-11-20", 102.5, "PUT", 3, 3.2)], "2026-11-20")!;
    expect(straddle.spot).toBe(102.5);
    // halfway between the two strikes
    expect(straddle.priced).toBeCloseTo((0.5 * (6 + 3.5) + 0.5 * (5 + 7.5)) / 102.5, 6);
  });

  it("gives no figure when the first expiry is too far past the reaction or the price has no quoted strike near it", () => {
    expect(eventStraddle(pair("2026-12-18", 100, 9), "2026-11-20")).toBeNull();
    expect(eventStraddle([...pair("2026-11-20", 100, 4).slice(0, 1)], "2026-11-20")).toBeNull();
  });

  it("counts the moves larger than priced and the median of their ratio", () => {
    const move = (value: number, priced: number) => ({ move: value, priced }) as DeskEarningsMove;
    expect(summarizeMoves([move(-0.12, 0.08), move(0.02, 0.08), move(0.04, 0.05)])).toEqual({ reports: 3, above: 1, medianRatio: 0.8 });
    expect(summarizeMoves([])).toEqual({ reports: 0, above: 0, medianRatio: null });
  });
});
