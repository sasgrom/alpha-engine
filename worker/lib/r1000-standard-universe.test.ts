import { describe, expect, it } from "vitest";
import { selectR1000StandardCompanies, selectR1000StandardPilot, selectR1000StandardStage } from "./r1000-standard-universe";

const entity = (cik: number, ticker: string, extra: Record<string, unknown> = {}) => ({ cik, ticker, name: ticker, priceSource: "schwab-yahoo", inSp500Panel: false, first: "2010-01-01", last: "2026-11-27", ...extra });

describe("Russell standard-fundamentals universe", () => {
  it("keeps priced companies outside the published standard, sorted, and rejects duplicates", () => {
    const result = selectR1000StandardCompanies([
      entity(3, "C"), entity(1, "A"), entity(2, "B"), entity(4, "D", { priceSource: null }), { ticker: "NOCIK", priceSource: "yahoo" },
    ], new Set([1]));
    expect(result.map(row => row.cik)).toEqual([2, 3]);
    expect(() => selectR1000StandardCompanies([entity(2, "B"), entity(2, "B")], new Set())).toThrow("Duplicate priced Russell CIK");
  });

  it("selects a reproducible 20-company pilot with the required names and a former S&P member", () => {
    const companies = Array.from({ length: 30 }, (_, index) => entity(index + 1, `T${index + 1}`));
    companies.push(entity(100, "LNG"), entity(101, "MSTR"), entity(102, "ROKU"), entity(103, "FORMER", { inSp500Panel: true }));
    const pilot = selectR1000StandardPilot(companies);
    expect(pilot).toHaveLength(20);
    expect(new Set(pilot.map(row => row.cik)).size).toBe(20);
    expect(pilot.map(row => row.ticker)).toEqual(expect.arrayContaining(["LNG", "MSTR", "ROKU", "FORMER"]));
    expect(selectR1000StandardPilot([...companies].reverse())).toEqual(pilot);
    expect(selectR1000StandardStage([...companies].reverse(), true)).toEqual([...companies].sort((a, b) => a.cik - b.cik));
    expect(selectR1000StandardStage(companies, false)).toEqual(pilot);
  });
});
