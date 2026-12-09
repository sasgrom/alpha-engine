import { describe, expect, it } from "vitest";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskCompanyActions } from "@contracts/desk-company";
import type { PortfolioHoldingRow } from "@db/schema";
import { checkHolding, holdingView, isCalendarDay, lotActions } from "./portfolio-holdings";

const lot = { cik: 320193, ticker: " aapl ", account: " Taxable ", shares: 100.1234567, costTotal: 15000.555, acquiredOn: "2024-05-01", note: "  first buy " };

const actions: DeskCompanyActions = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION,
  cik: 320193,
  ticker: "AAPL",
  pricesAsOf: "2026-12-08",
  lastClose: 250,
  // newest first, as the builder writes them
  splits: [{ date: "2026-11-20", ratio: 4 }, { date: "2020-08-31", ratio: 4 }],
  distributions: [{ date: "2026-10-01", factor: 1.05 }, { date: "2019-01-02", factor: 1.1 }],
  dividends: [],
  dividendsLastYear: 1.04,
  builtAt: "2026-12-08T22:00:00.000Z",
};

describe("a lot of the reader's holdings", () => {
  it("is stored with the ticker in capitals, shares to six decimals and the cost to cents", () => {
    expect(checkHolding(lot, "2026-12-09")).toEqual({ cik: 320193, ticker: "AAPL", account: "Taxable", shares: 100.123457, costTotal: 15000.56, acquiredOn: "2024-05-01", note: "first buy" });
  });

  it("refuses what it cannot store and says why", () => {
    expect(checkHolding({ ...lot, shares: 0 }, "2026-12-09")).toBe("The shares must be a number above zero.");
    expect(checkHolding({ ...lot, shares: Number.NaN }, "2026-12-09")).toBe("The shares must be a number above zero.");
    expect(checkHolding({ ...lot, costTotal: -1 }, "2026-12-09")).toBe("The cost must be a number of dollars, zero or above.");
    expect(checkHolding({ ...lot, acquiredOn: "2026-12-10" }, "2026-12-09")).toBe("The day bought is after today.");
    expect(checkHolding({ ...lot, acquiredOn: "2025-02-29" }, "2026-12-09")).toBe("The day bought is not a date (YYYY-MM-DD).");
    expect(checkHolding({ ...lot, account: "x".repeat(65) }, "2026-12-09")).toBe("The account name is longer than 64 characters.");
    expect(checkHolding({ ...lot, note: "x".repeat(256) }, "2026-12-09")).toBe("The note is longer than 255 characters.");
    expect(checkHolding({ ...lot, ticker: "  " }, "2026-12-09")).toBe("The ticker is missing or too long.");
  });

  it("keeps an empty cost, day and note as not given", () => {
    expect(checkHolding({ ...lot, costTotal: null, acquiredOn: " ", note: " " }, "2026-12-09")).toMatchObject({ costTotal: null, acquiredOn: null, note: null });
  });

  it("knows a calendar day", () => {
    expect(isCalendarDay("2024-02-29")).toBe(true);
    expect(isCalendarDay("2023-02-29")).toBe(false);
    expect(isCalendarDay("2024-2-9")).toBe(false);
  });
});

describe("the split record of a lot", () => {
  it("applies every split after the day the shares were typed, not one on that day", () => {
    const read = lotActions(10, "2020-08-31", actions);
    expect(read.splitsSince).toEqual([{ date: "2026-11-20", ratio: 4 }]);
    expect(read.sharesNow).toBe(40);
    expect(read.distributionsSince).toEqual([{ date: "2026-10-01", factor: 1.05 }]);
    expect(read.actionsThrough).toBe("2026-12-08");
    expect(read.dividendsLastYear).toBe(1.04);
  });

  it("applies the splits oldest first and a reverse split as a fraction", () => {
    const reverse = { ...actions, splits: [{ date: "2026-06-29", ratio: 0.5 }, { date: "2021-01-04", ratio: 3 }] };
    const read = lotActions(7, "2020-01-01", reverse);
    expect(read.splitsSince.map((split) => split.date)).toEqual(["2021-01-04", "2026-06-29"]);
    expect(read.sharesNow).toBe(10.5);
  });

  it("shows the shares as typed when the desk has no actions file", () => {
    expect(lotActions(12.5, "2026-12-09", null)).toEqual({ splitsSince: [], sharesNow: 12.5, distributionsSince: [], actionsThrough: null, dividendsLastYear: null });
  });

  it("reads a stored row with its decimals as numbers", () => {
    const row = {
      id: 7, userId: 1, cik: 320193, ticker: "AAPL", account: "", shares: 25, sharesOn: "2026-11-01", costTotal: 4000, acquiredOn: null, note: null,
      createdAt: new Date("2026-11-01T15:00:00Z"), updatedAt: new Date("2026-11-01T15:00:00Z"), removedAt: null,
    } as PortfolioHoldingRow;
    expect(holdingView(row, actions)).toMatchObject({ id: 7, shares: 25, sharesNow: 100, costTotal: 4000, sharesOn: "2026-11-01", updatedAt: "2026-11-01T15:00:00.000Z" });
  });
});
