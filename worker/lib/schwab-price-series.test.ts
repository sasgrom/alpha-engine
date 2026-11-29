import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { schwabFetchPriceSeries, schwabPriceSeries, schwabSymbol } from "./schwab-price-series";
import { SECTOR_ETF_TICKERS } from "./stooq-price-load";

describe("Schwab price-series universe", () => {
  it("covers every registry company with a price series, SPY and the sector funds without predecessors", () => {
    const series = schwabPriceSeries(),
      tickers = new Set(series.map(row => row.ticker));
    expect(series).toHaveLength(516);
    expect(tickers.size).toBe(series.length);
    expect(tickers.has("RIVN")).toBe(true);
    expect(tickers.has("ENLT")).toBe(true);
    expect(tickers.has("XOM_PRE")).toBe(false);
    expect(tickers.has("SPY")).toBe(true);
    for (const ticker of SECTOR_ETF_TICKERS)
      expect(tickers.has(ticker)).toBe(true);
    for (const row of series) expect(Number.isInteger(row.priceKey)).toBe(true);
  });

  it("uses an explicit Russell universe without SPY or sector-fund additions", () => {
    const series = schwabPriceSeries(
      [
        "edgar-universe-r1000-new.json",
        "edgar-universe-r1000-former-listed.json",
      ],
      false
    );
    expect(series).toHaveLength(736);
    expect(new Set(series.map(row => row.ticker)).size).toBe(736);
    expect(series.some(row => row.ticker === "SPY")).toBe(false);
    for (const ticker of SECTOR_ETF_TICKERS)
      expect(series.some(row => row.ticker === ticker)).toBe(false);
  });

  it("uses the provider's class-share symbol without changing the registry ticker", () => {
    expect(schwabSymbol("BRK.B")).toBe("BRK/B");
    expect(schwabSymbol("BF-B")).toBe("BF/B");
  });

  it("keeps the fetch default and scopes the r1000 fetch without market funds", () => {
    expect(schwabFetchPriceSeries("research-universe-50.json", false)).toHaveLength(516);
    const series = schwabFetchPriceSeries("research-universe-r1000-current.json", true);
    const universe = JSON.parse(readFileSync("worker/research-universe-r1000-current.json", "utf8"));
    const expectedTickers = new Set(universe.flatMap((row: any) => row.tickers?.length ? row.tickers : [row.ticker]));
    expect(series).toHaveLength(expectedTickers.size);
    expect(series).toHaveLength(716);
    expect(series.filter(row => row.priceKey === 1336917).map(row => row.ticker).sort()).toEqual(["UA", "UAA"]);
    expect(series.find(row => row.priceKey === 66570)?.ticker).toBe("MSA");
    expect(series.some(row => row.ticker === "SPY")).toBe(false);
    for (const ticker of SECTOR_ETF_TICKERS) expect(series.some(row => row.ticker === ticker)).toBe(false);
  });
});
