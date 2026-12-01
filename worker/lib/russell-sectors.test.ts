import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { namesAgree, readRussellSectors, russellSectorRows, type ProfileEvidence } from "./russell-sectors";
import type { IndexListRow } from "./wikipedia-constituents";

const list = (rows: IndexListRow[]) => new Map(rows.map((row) => [row.symbol.replace(/\./g, "-"), row]));
const profile = (ticker: string, yahooSector: string, yahooIndustry: string): [string, ProfileEvidence] => [ticker, { ticker, sha256: `h-${ticker}`, yahooSector, yahooIndustry }];

describe("Russell sectors", () => {
  const universe = [
    { cik: 3570, ticker: "LNG", tickers: ["LNG"], name: "Cheniere Energy, Inc." },
    { cik: 1043604, ticker: "AGNC", tickers: ["AGNC"], name: "AGNC Investment Corp." },
    { cik: 4457, ticker: "UHAL", tickers: ["UHAL", "UHAL-B"], name: "U-Haul Holding Co /NV/" },
    { cik: 9, ticker: "ZZZ", tickers: ["ZZZ"], name: "Reused Ticker Inc" },
    { cik: 10, ticker: "NIQ", tickers: ["NIQ"], name: "NIQ Global Intelligence plc" },
    { cik: 320193, ticker: "AAPL", tickers: ["AAPL"], name: "Apple Inc." },
  ];
  const sp400 = list([
    { symbol: "AGNC", security: "AGNC Investment", gicsSector: "Financials", gicsSubIndustry: "Mortgage REITs" },
    { symbol: "ZZZ", security: "Zeta Widgets", gicsSector: "Industrials", gicsSubIndustry: "Machinery" },
  ]);
  const profiles = new Map([
    profile("LNG", "Energy", "Oil & Gas Midstream"),
    profile("AGNC", "Real Estate", "REIT - Mortgage"),
    profile("UHAL", "Industrials", "Rental & Leasing Services"),
    profile("UHAL-B", "Consumer Cyclical", "Auto Parts"),
    profile("ZZZ", "Technology", "Software - Application"),
  ]);
  const rows = russellSectorRows(universe, new Set([320193]), sp400, profiles);
  const byTicker = new Map(rows.map((row) => [row.ticker, row]));

  it("takes GICS from the S&P 400 list first, then Yahoo's mapped sector, and leaves out the S&P 500", () => {
    expect(rows.map((row) => row.ticker)).toEqual(["AGNC", "LNG", "NIQ", "UHAL", "ZZZ"]);
    expect(byTicker.get("AGNC")).toMatchObject({ sector: "Financials", industry: "Mortgage REITs", source: "sp400", review: [] });
    expect(byTicker.get("LNG")).toMatchObject({ sector: "Energy", industry: "Oil & Gas Midstream", source: "yahoo", review: [] });
    expect(byTicker.get("LNG")!.yahoo).toMatchObject({ ticker: "LNG", sha256: "h-LNG", mappedSector: "Energy", rule: "sector" });
  });

  it("does not use a list entry whose name belongs to another company", () => {
    expect(byTicker.get("ZZZ")).toMatchObject({ sector: "Information Technology", source: "yahoo" });
    expect(byTicker.get("ZZZ")!.sp400).toMatchObject({ namesAgree: false });
    expect(byTicker.get("ZZZ")!.review[0]).toMatch(/is "Zeta Widgets", not "Reused Ticker Inc"/);
  });

  it("uses the listed share's profile when classes disagree and says so", () => {
    expect(byTicker.get("UHAL")).toMatchObject({ sector: "Industrials", industry: "Rental & Leasing Services", source: "yahoo" });
    expect(byTicker.get("UHAL")!.review[0]).toMatch(/share classes map to different sectors \(UHAL Industrials, UHAL-B Consumer Discretionary\)/);
  });

  it("leaves a company without either source empty, for the desk's fallback", () => {
    expect(byTicker.get("NIQ")).toMatchObject({ sector: null, industry: null, source: null, review: ["no S&P 400 entry and no Yahoo profile"] });
  });

  it("compares names by their significant words", () => {
    expect(namesAgree("Alcoa", "Alcoa Corp")).toBe(true);
    expect(namesAgree("H&R Block", "H&R BLOCK INC")).toBe(true);
    expect(namesAgree("Molson Coors Beverage Company", "MOLSON COORS BEVERAGE CO")).toBe(true);
    // the same letters spaced differently (the S&P 400 list against SEC names, 2026-12-01)
    expect(namesAgree("EXL Service", "ExlService Holdings, Inc.")).toBe(true);
    expect(namesAgree("SiriusXM", "SIRIUS XM HOLDINGS INC.")).toBe(true);
    expect(namesAgree("VF Corporation", "V F CORP")).toBe(true);
    expect(namesAgree("Zeta Widgets", "Reused Ticker Inc")).toBe(false);
    expect(namesAgree("Inc", "Corp")).toBe(false);
  });
});

describe("the published pointer", () => {
  let dir = "";
  afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

  const publishFile = (rows: unknown[]) => {
    dir = mkdtempSync(path.join(os.tmpdir(), "russell-sectors-"));
    const sectorsFile = path.join(dir, "sectors.json");
    const body = JSON.stringify({ schemaVersion: 1, rows });
    writeFileSync(sectorsFile, body);
    const pointer = path.join(dir, "current.json");
    writeFileSync(pointer, JSON.stringify({ schemaVersion: 1, updatedAt: "2026-12-01T00:00:00Z", build: dir, sectorsFile, sha256: createHash("sha256").update(body).digest("hex"), companies: rows.length }));
    return { pointer, sectorsFile };
  };

  it("reads the sectors by cik and skips companies without one", () => {
    const { pointer } = publishFile([
      { cik: 3570, sector: "Energy", industry: "Oil & Gas Midstream", source: "yahoo" },
      { cik: 10, sector: null, industry: null, source: null },
    ]);
    expect([...readRussellSectors(pointer)!]).toEqual([[3570, { sector: "Energy", industry: "Oil & Gas Midstream", source: "yahoo" }]]);
  });

  it("is null before any publication and throws when the published file changed", () => {
    expect(readRussellSectors(path.join(os.tmpdir(), "no-such-russell-pointer.json"))).toBeNull();
    const { pointer, sectorsFile } = publishFile([{ cik: 3570, sector: "Energy", industry: null, source: "yahoo" }]);
    writeFileSync(sectorsFile, JSON.stringify({ schemaVersion: 1, rows: [{ cik: 3570, sector: "Utilities", industry: null, source: "yahoo" }] }));
    expect(() => readRussellSectors(pointer)).toThrow(/changed after publication/);
  });
});
