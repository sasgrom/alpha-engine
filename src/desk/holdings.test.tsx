import { describe, expect, it } from "vitest";
import type { PortfolioHolding } from "@contracts/portfolio-holdings";
import { SNAPSHOT } from "./desk-test-harness";
import { EMPTY_LOT_FORM, formFromLot, heldValues, holdingTotals, longTermFrom, lotFromForm, readAmount, readLots } from "./holdings";

const byCik = new Map(SNAPSHOT.companies.map((company) => [company.cik, company]));
const holding = (over: Partial<PortfolioHolding>): PortfolioHolding => ({
  id: 1, cik: 320193, ticker: "AAPL", account: "", shares: 10, sharesOn: "2026-11-01", sharesNow: 10, costTotal: 800, acquiredOn: "2025-11-10", note: null,
  splitsSince: [], distributionsSince: [], actionsThrough: "2026-11-10", dividendsLastYear: 1, updatedAt: "2026-11-01T00:00:00.000Z", ...over,
});

describe("the holding period", () => {
  it("turns long-term the day after the first anniversary", () => {
    expect(longTermFrom("2025-03-15")).toBe("2026-03-16");
    expect(longTermFrom("2025-12-31")).toBe("2027-01-01");
    // February 29: the anniversary is February 28
    expect(longTermFrom("2024-02-29")).toBe("2025-03-01");
  });
});

describe("the reader's lots at the latest prices", () => {
  // every company of the fixture closed at 100
  const lots = readLots([
    holding({}),
    holding({ id: 2, shares: 5, sharesNow: 20, costTotal: null, acquiredOn: "2026-06-01", splitsSince: [{ date: "2026-11-05", ratio: 4 }] }),
    holding({ id: 3, cik: 1045810, ticker: "NVDA", shares: 3, sharesNow: 3, costTotal: 600, acquiredOn: null, dividendsLastYear: null, actionsThrough: null }),
    holding({ id: 4, cik: 999, ticker: "GONE", shares: 1, sharesNow: 1, costTotal: 50 }),
  ], byCik, "2026-11-10");

  it("values each lot by its shares of today and reads its gain over the cost", () => {
    expect(lots.map((lot) => [lot.value, lot.gain, lot.gainShare, lot.costPerShare])).toEqual([[1000, 200, 0.25, 80], [2000, null, null, null], [300, -300, -0.5, 200], [null, null, null, 50]]);
    expect(lots.map((lot) => [lot.longTerm, lot.longTermFrom])).toEqual([[false, "2026-11-11"], [false, "2027-06-02"], [null, null], [false, "2026-11-11"]]);
    expect(lots.map((lot) => lot.dividends)).toEqual([10, 20, null, 1]);
  });

  it("weighs a company by the value of all its lots", () => {
    expect([...heldValues(lots)]).toEqual([[320193, 3000], [1045810, 300]]);
  });

  it("reads the gain over the lots with a cost and a price only", () => {
    expect(holdingTotals(lots)).toEqual({ lots: 4, companies: 3, value: 3300, unpriced: 1, cost: 1400, costedValue: 1300, costed: 2, gain: -100, gainShare: -100 / 1400, dividends: 31, dividendLots: 3 });
  });
});

describe("the lot form", () => {
  it("reads amounts with dollar signs and thousands commas", () => {
    expect(readAmount(" $1,250.50 ")).toBe(1250.5);
    expect(readAmount("")).toBeNull();
    expect(Number.isNaN(readAmount("12a"))).toBe(true);
  });

  it("turns the form into a lot of a company we hold", () => {
    expect(lotFromForm({ ...EMPTY_LOT_FORM, ticker: "msft", shares: "1,000", cost: "$420,000", acquiredOn: "2026-01-02", account: " IRA ", note: "" }, SNAPSHOT.companies, "2026-11-10"))
      .toEqual({ cik: 789019, ticker: "MSFT", account: "IRA", shares: 1000, costTotal: 420000, acquiredOn: "2026-01-02", note: null });
  });

  it("says what is wrong with it", () => {
    expect(lotFromForm({ ...EMPTY_LOT_FORM, ticker: "ZZZZ", shares: "1" }, SNAPSHOT.companies, "2026-11-10")).toBe("ZZZZ is not among the companies we hold.");
    expect(lotFromForm({ ...EMPTY_LOT_FORM, ticker: "AAPL", shares: "0" }, SNAPSHOT.companies, "2026-11-10")).toBe("Type the shares, a number above zero.");
    expect(lotFromForm({ ...EMPTY_LOT_FORM, ticker: "AAPL", shares: "1", cost: "lots" }, SNAPSHOT.companies, "2026-11-10")).toBe("Type the cost as dollars, or leave it empty.");
    expect(lotFromForm({ ...EMPTY_LOT_FORM, ticker: "AAPL", shares: "1", acquiredOn: "2026-11-11" }, SNAPSHOT.companies, "2026-11-10")).toBe("The day bought is after today.");
  });

  it("fills the form from a lot as it was typed", () => {
    expect(formFromLot(holding({ shares: 5, sharesNow: 20, costTotal: 1234.5, note: "core" }))).toEqual({ ticker: "AAPL", shares: "5", cost: "1234.50", acquiredOn: "2025-11-10", account: "", note: "core" });
  });
});
