import { describe, expect, it } from "vitest";
import { mappingAgreement, readYahooAssetProfile, safeProfileTicker, yahooGicsSector, yahooProfileTargets } from "./yahoo-sector-profiles";

const answer = (sector: string, industry: string) => ({ quoteSummary: { result: [{ assetProfile: { sector, industry, city: "Houston" } }], error: null } });

describe("Yahoo sector profiles", () => {
  it("reads Yahoo's own words and nothing named like a GICS field", () => {
    const profile = readYahooAssetProfile(answer("Energy", "Oil & Gas Midstream"));
    expect(profile).toEqual({ yahooSector: "Energy", yahooIndustry: "Oil & Gas Midstream" });
    // the collector spreads the profile over a target that carries the registry's GICS sector: it must survive
    const target = { ticker: "IP", gicsSector: "Materials" };
    expect({ ...target, ...readYahooAssetProfile(answer("Consumer Cyclical", "Packaging & Containers")) }.gicsSector).toBe("Materials");
  });

  it("refuses an error envelope, a missing industry and an unknown sector", () => {
    expect(() => readYahooAssetProfile({ quoteSummary: { result: null, error: { code: "Not Found" } } })).toThrow(/Not Found/);
    expect(() => readYahooAssetProfile(answer("Energy", ""))).toThrow(/Missing or unmapped/);
    expect(() => readYahooAssetProfile(answer("Conglomerates", "Conglomerates"))).toThrow(/Missing or unmapped/);
  });

  it("maps by sector, and by industry where GICS files the industry elsewhere", () => {
    expect(yahooGicsSector({ yahooSector: "Technology", yahooIndustry: "Semiconductors" })).toEqual({ sector: "Information Technology", rule: "sector" });
    expect(yahooGicsSector({ yahooSector: "Consumer Cyclical", yahooIndustry: "Packaging & Containers" })).toEqual({ sector: "Materials", rule: "industry" });
    expect(yahooGicsSector({ yahooSector: "Real Estate", yahooIndustry: "REIT - Mortgage" })).toEqual({ sector: "Financials", rule: "industry" });
    expect(yahooGicsSector({ yahooSector: "Real Estate", yahooIndustry: "REIT - Industrial" })).toEqual({ sector: "Real Estate", rule: "sector" });
    expect(yahooGicsSector({ yahooSector: "Consumer Defensive", yahooIndustry: "Education & Training Services" }).sector).toBe("Consumer Discretionary");
  });

  it("measures agreement against the known GICS sector and tallies each industry rule", () => {
    const result = mappingAgreement([
      { ticker: "AAPL", gicsSector: "Information Technology", profile: { yahooSector: "Technology", yahooIndustry: "Consumer Electronics" } },
      { ticker: "BALL", gicsSector: "Materials", profile: { yahooSector: "Consumer Cyclical", yahooIndustry: "Packaging & Containers" } },
      { ticker: "ADP", gicsSector: "Industrials", profile: { yahooSector: "Technology", yahooIndustry: "Software - Application" } },
    ]);
    expect(result).toMatchObject({ eligible: 3, agree: 2, disagree: 1 });
    expect(result.agreement).toBeCloseTo(2 / 3);
    expect(result.disagreements).toEqual([{ ticker: "ADP", gicsSector: "Industrials", mappedSector: "Information Technology", yahooSector: "Technology", yahooIndustry: "Software - Application", rule: "sector" }]);
    expect(result.rules["Packaging & Containers"]).toEqual({ confirmed: ["BALL"], contradicted: [] });
    expect(result.rules["REIT - Mortgage"]).toEqual({ confirmed: [], contradicted: [] });
  });

  it("asks each S&P ticker once and the other Russell companies by every share class", () => {
    const targets = yahooProfileTargets(
      [{ cik: 1, ticker: "AAPL", sector: "Information Technology" }],
      [{ cik: 1, ticker: "AAPL", name: "Apple" }, { cik: 2, ticker: "UHAL", tickers: ["UHAL", "UHAL-B"], name: "U-Haul" }],
    );
    expect(targets.map((row) => [row.ticker, row.scope, row.gicsSector])).toEqual([["AAPL", "sp500", "Information Technology"], ["UHAL", "r1000-other", null], ["UHAL-B", "r1000-other", null]]);
  });

  it("keeps ticker file names inside the folder", () => {
    expect(safeProfileTicker("BRK-B")).toBe("BRK-B");
    expect(safeProfileTicker("A/B")).toBe("A_B");
    expect(() => safeProfileTicker("..")).toThrow(/Unsafe/);
  });
});
