import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { sha256Text } from "../../worker/lib/schwab-normalize";
import { readDeskOptionChain } from "./desk-option-chain";

const contract = (strike: number, over: Record<string, unknown> = {}) => ({ symbol: `X ${strike}`, strikePrice: strike, bid: 2.1, ask: 2.2, last: 2.15, totalVolume: 100, openInterest: 500, volatility: 29, delta: 0.5, ...over });
const raw = (over: Record<string, unknown> = {}) => JSON.stringify({
  symbol: "AAPL", status: "SUCCESS", isDelayed: false, isChainTruncated: false, underlyingPrice: 344.9,
  callExpDateMap: {
    "2026-11-25:2": { "345.0": [contract(345)] },
    "2026-12-18:25": { "340.0": [contract(340, { delta: 0.62 })], "345.0": [contract(345, { volatility: 1208.9 })] },
  },
  putExpDateMap: { "2026-12-18:25": { "345.0": [contract(345, { delta: -0.48, bid: 5.5, ask: 5.7 })], "350.0": [contract(350, { delta: -0.6 })] } },
  ...over,
});

const roots: string[] = [];
function archive(entries: Array<{ ticker: string; capturedAt: string; text: string; status?: string; sourceHash?: string }>): string {
  const root = mkdtempSync(path.join(os.tmpdir(), "desk-option-chain-"));
  roots.push(root);
  mkdirSync(path.join(root, "chains"));
  const tickers = entries.map((entry, index) => {
    const file = `chains/${entry.ticker}-${index}.json`;
    writeFileSync(path.join(root, file), entry.text);
    return { ticker: entry.ticker, status: entry.status ?? "complete", capturedAt: entry.capturedAt, sourceHash: entry.sourceHash ?? sha256Text(entry.text), file };
  });
  writeFileSync(path.join(root, "manifest.json"), JSON.stringify({ schemaVersion: 1, tickers }));
  return root;
}
afterAll(() => { for (const root of roots) rmSync(root, { recursive: true, force: true }); });

describe("the desk's option chain", () => {
  it("reads the newest complete capture, lists its expirations and pairs calls with puts by strike", () => {
    const root = archive([
      { ticker: "AAPL", capturedAt: "2026-11-20T21:45:00.000Z", text: raw({ underlyingPrice: 300 }) },
      { ticker: "AAPL", capturedAt: "2026-11-23T21:45:00.000Z", text: raw() },
      // a later capture that failed is not the latest chain
      { ticker: "AAPL", capturedAt: "2026-11-24T21:45:00.000Z", text: raw({ underlyingPrice: 1 }), status: "partial" },
    ]);
    const chain = readDeskOptionChain({ ticker: "AAPL" }, root)!;
    expect(chain).toMatchObject({ ticker: "AAPL", capturedAt: "2026-11-23T21:45:00.000Z", underlyingPrice: 344.9, delayed: false });
    expect(chain.expirations).toEqual([{ date: "2026-11-25", dte: 2, contracts: 1 }, { date: "2026-12-18", dte: 25, contracts: 4 }]);
    // the first expiration at least a week out
    expect(chain.expiration).toBe("2026-12-18");
    expect(chain.strikes.map((row) => [row.strike, row.call?.delta ?? null, row.put?.delta ?? null])).toEqual([[340, 0.62, null], [345, 0.5, -0.48], [350, null, -0.6]]);
    expect(chain.strikes[1].put).toEqual({ bid: 5.5, ask: 5.7, last: 2.15, volume: 100, openInterest: 500, iv: 0.29, delta: -0.48 });
    // 1,209% is no volatility
    expect(chain.strikes[1].call?.iv).toBeNull();
    expect(readDeskOptionChain({ ticker: "AAPL", expiration: "2026-11-25" }, root)!.strikes.map((row) => row.strike)).toEqual([345]);
    // an expiration the capture does not have falls back to the default
    expect(readDeskOptionChain({ ticker: "AAPL", expiration: "2027-01-15" }, root)!.expiration).toBe("2026-12-18");
    expect(readDeskOptionChain({ ticker: "MSFT" }, root)).toBeNull();
    // the complete captures, newest first; an earlier one by its time; an unknown time gives the newest
    expect(chain.captures).toEqual(["2026-11-23T21:45:00.000Z", "2026-11-20T21:45:00.000Z"]);
    expect(readDeskOptionChain({ ticker: "AAPL", capture: "2026-11-20T21:45:00.000Z" }, root)).toMatchObject({ capturedAt: "2026-11-20T21:45:00.000Z", underlyingPrice: 300 });
    expect(readDeskOptionChain({ ticker: "AAPL", capture: "2026-11-24T21:45:00.000Z" }, root)!.capturedAt).toBe("2026-11-23T21:45:00.000Z");
  });

  it("neither opens nor lists a morning or weekend fetch: the vendor values a chain when it is fetched", () => {
    const root = archive([
      { ticker: "AAPL", capturedAt: "2026-11-21T00:46:10.000Z", text: raw() },                              // Friday 19:46 in New York
      { ticker: "AAPL", capturedAt: "2026-11-22T12:00:00.000Z", text: raw({ underlyingPrice: 1 }) },        // Sunday 07:00
      { ticker: "AAPL", capturedAt: "2026-11-23T12:00:00.000Z", text: raw({ underlyingPrice: 2 }) },        // Monday 07:00, before the open
    ]);
    const chain = readDeskOptionChain({ ticker: "AAPL" }, root)!;
    expect(chain).toMatchObject({ capturedAt: "2026-11-21T00:46:10.000Z", underlyingPrice: 344.9 });
    expect(chain.captures).toEqual(["2026-11-21T00:46:10.000Z"]);
    expect(readDeskOptionChain({ ticker: "AAPL", capture: "2026-11-23T12:00:00.000Z" }, root)!.capturedAt).toBe("2026-11-21T00:46:10.000Z");
    expect(readDeskOptionChain({ ticker: "MMM" }, archive([{ ticker: "MMM", capturedAt: "2026-11-23T12:00:00.000Z", text: raw() }]))).toBeNull();
  });

  it("opens the latest evening whose quotes are of that day: a holiday evening holds the session before's", () => {
    const quoted = (iso: string, price: number) => raw({ underlyingPrice: price, callExpDateMap: { "2026-12-18:25": { "345.0": [contract(345, { quoteTimeInLong: Date.parse(iso) })] } } });
    const root = archive([
      { ticker: "AAPL", capturedAt: "2026-11-26T00:45:00.000Z", text: quoted("2026-11-25T21:00:00Z", 340) },  // Wednesday evening, Wednesday's quotes
      { ticker: "AAPL", capturedAt: "2026-11-27T00:45:00.000Z", text: quoted("2026-11-25T21:00:00Z", 341) },  // Thanksgiving evening, still Wednesday's
    ]);
    expect(readDeskOptionChain({ ticker: "AAPL" }, root)).toMatchObject({ capturedAt: "2026-11-26T00:45:00.000Z", underlyingPrice: 340 });
    // asked for by its time it is shown; and a share with no quote of its own day on any recent evening shows the latest
    expect(readDeskOptionChain({ ticker: "AAPL", capture: "2026-11-27T00:45:00.000Z" }, root)).toMatchObject({ capturedAt: "2026-11-27T00:45:00.000Z", underlyingPrice: 341 });
    const stale = archive([
      { ticker: "AES", capturedAt: "2026-12-04T00:11:00.000Z", text: quoted("2026-12-02T14:03:00Z", 15) },
      { ticker: "AES", capturedAt: "2026-12-05T00:11:00.000Z", text: quoted("2026-12-02T14:03:00Z", 15.1) },
    ]);
    expect(readDeskOptionChain({ ticker: "AES" }, stale)).toMatchObject({ capturedAt: "2026-12-05T00:11:00.000Z", underlyingPrice: 15.1 });
  });

  it("asks the research archive first, then the rest of the S&P 500's", () => {
    const research = archive([{ ticker: "AAPL", capturedAt: "2026-11-23T21:45:00.000Z", text: raw() }]);
    const sp500 = archive([
      { ticker: "AAPL", capturedAt: "2026-11-24T21:45:00.000Z", text: raw({ underlyingPrice: 300 }) },
      { ticker: "MMM", capturedAt: "2026-11-24T21:45:00.000Z", text: raw({ underlyingPrice: 120 }) },
    ]);
    expect(readDeskOptionChain({ ticker: "AAPL" }, [research, sp500])!.capturedAt).toBe("2026-11-23T21:45:00.000Z");
    expect(readDeskOptionChain({ ticker: "MMM" }, [research, sp500])).toMatchObject({ ticker: "MMM", capturedAt: "2026-11-24T21:45:00.000Z", underlyingPrice: 120 });
    expect(readDeskOptionChain({ ticker: "MSFT" }, [research, sp500])).toBeNull();
  });

  it("refuses a chain that does not match the collector's hash, a file outside the archive, and a missing archive", () => {
    const changed = archive([{ ticker: "AAPL", capturedAt: "2026-11-23T21:45:00.000Z", text: raw(), sourceHash: "0".repeat(64) }]);
    expect(() => readDeskOptionChain({ ticker: "AAPL" }, changed)).toThrow("does not match the hash");
    const outside = archive([{ ticker: "AAPL", capturedAt: "2026-11-23T21:45:00.000Z", text: raw() }]);
    writeFileSync(path.join(outside, "manifest.json"), JSON.stringify({ schemaVersion: 1, tickers: [{ ticker: "AAPL", status: "complete", capturedAt: "2026-11-23T21:45:00.000Z", sourceHash: "x", file: "../token.json" }] }));
    expect(() => readDeskOptionChain({ ticker: "AAPL" }, outside)).toThrow("outside the option archive");
    expect(() => readDeskOptionChain({ ticker: "AAPL" }, path.join(os.tmpdir(), "no-such-option-archive"))).toThrow("Is the data drive connected?");
  });
});
