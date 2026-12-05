import { describe, expect, it } from "vitest";
import type { DeskShortInterestFile } from "../../worker/lib/finra-short-interest";
import { shortInterestMarketFrom } from "./desk-short-interest-market";

const settlements = ["2026-11-13", "2026-10-30", "2026-10-15", "2026-09-30", "2026-09-15", "2026-08-29", "2026-08-15"];
const file = (companies: DeskShortInterestFile["companies"]): DeskShortInterestFile => ({ schemaVersion: 1, source: "s", asOf: "2026-11-13", settlements, builtAt: "2026-11-24T06:30:00Z", ambiguous: [], companies });
const point = (date: string, shares: number, shareOfShares: number | null = shares / 1000) => ({ date, shares, averageDailyVolume: 20, daysToCover: shares / 20, shareOfShares });

describe("every company's short interest for the Ownership page", () => {
  it("lines each company's readings up on the settlements, oldest first", () => {
    const market = shortInterestMarketFrom([
      file({ "1": settlements.map((date, index) => point(date, 100 - index * 10)) }),
      // the Russell file adds a company the registry file does not list, and does not override one it does
      file({ "1": [point("2026-11-13", 999)], "2": [point("2026-11-13", 30, null), point("2026-10-30", 20)] }),
    ])!;
    expect(market.settlements).toEqual([...settlements].reverse());
    const [first, second] = market.companies;
    expect(first).toMatchObject({ cik: 1, date: "2026-11-13", shares: 100, shareOfShares: 0.1, daysToCover: 5, averageDailyVolume: 20 });
    expect(first.share).toEqual([0.04, 0.05, 0.06, 0.07, 0.08, 0.09, 0.1]);
    expect(second).toMatchObject({ cik: 2, shares: 30, shareOfShares: null });
    expect(second.share).toEqual([null, null, null, null, null, 0.02, null]);
  });

  it("is null without the registry file", () => {
    expect(shortInterestMarketFrom([null, file({})])).toBeNull();
  });
});
