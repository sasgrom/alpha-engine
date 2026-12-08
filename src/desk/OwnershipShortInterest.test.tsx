// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { mountDesk, SNAPSHOT, waitUntil, type MountedDesk } from "./desk-test-harness";
import { indexReadings, shortRows, sortShortRows } from "./pages/research/OwnershipShortInterest";
import { SHORT_INTEREST_MARKET } from "./short-interest-fixture";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

describe("short interest across the index", () => {
  const rows = shortRows(SHORT_INTEREST_MARKET, SNAPSHOT, "sp500");
  const byTicker = new Map(rows.map((row) => [row.company.ticker, row]));

  it("takes the desk's companies only and measures changes in the share of shares", () => {
    expect([...byTicker.keys()].sort()).toEqual(["AAPL", "MSFT", "NVDA"]);
    // Nvidia: 1.5% now, 1.2% two weeks before, 1.0% six settlements before
    expect(byTicker.get("NVDA")!.change1).toBeCloseTo(0.25, 12);
    expect(byTicker.get("NVDA")!.change6).toBeCloseTo(0.5, 12);
    expect(byTicker.get("AAPL")!.change6).toBeCloseTo(-0.3, 12);
    // Microsoft's last listing is not the latest settlement: no change is computed from it
    expect(byTicker.get("MSFT")!.change1).toBeNull();
    expect(byTicker.get("NVDA")!.series).toHaveLength(7);
    // the index filter keeps a list's members only
    const sp500Only = { ...SNAPSHOT, companies: SNAPSHOT.companies.map((company) => ({ ...company, indexes: ["sp500" as const] })) };
    expect(shortRows(SHORT_INTEREST_MARKET, sp500Only, "r1000")).toHaveLength(0);
    expect(shortRows(SHORT_INTEREST_MARKET, sp500Only, "all")).toHaveLength(3);
  });

  it("sorts by the chosen figure with the companies without it last", () => {
    expect(sortShortRows(rows, "share", "").map((row) => row.company.ticker)).toEqual(["NVDA", "AAPL", "MSFT"]);
    expect(sortShortRows(rows, "fall", "").map((row) => row.company.ticker)).toEqual(["AAPL", "NVDA", "MSFT"]);
    expect(sortShortRows(rows, "days", "Energy")).toEqual([]);
  });

  it("reads the median company and where the most shorted tenth begins at each settlement", () => {
    const readings = indexReadings(SHORT_INTEREST_MARKET, new Set([320193, 1045810, 789019]));
    expect(readings[0]).toEqual({ date: "2026-08-14", median: 0.01, topTenth: 0.01, companies: 2 });
    expect(readings.at(-1)!.median).toBeCloseTo(0.011, 12);
    expect(readings.at(-1)!.topTenth).toBeCloseTo(0.007 + 0.008 * 0.9, 12);
  });

  it("shows the index's year and every company on the Ownership page", async () => {
    desk = await mountDesk("admin", "/desk/research/ownership", "Short interest by company");
    await waitUntil(() => desk!.host.querySelector("[data-short-table] tbody tr") !== null);
    const table = desk.host.querySelector("[data-short-table]")!;
    const tickers = () => [...table.querySelectorAll("tbody tr .desk-ticker")].map((node) => node.textContent);
    expect(tickers()).toEqual(["NVDA", "AAPL", "MSFT"]);
    // Nvidia: 360M short, 1.5% of shares, 1.4 days, +25% in two weeks, +50% in three months
    expect(table.textContent).toContain("360.0M1.5%1.4+25%+50%");
    expect(table.textContent).toContain("last listed Oct 30, 2026");
    const index = desk.host.querySelector("[data-short-index]")!.textContent ?? "";
    expect(index).toContain("Median now 1.10% · 1.00% on Aug 14, 2026");
    expect(index).toContain("10% or more of their shares short 0 of 2");
    const fell = [...desk.host.querySelectorAll('[aria-label="Sort by"] button')].find((button) => button.textContent === "Fell most, 3 months") as HTMLButtonElement;
    await act(async () => fell.click());
    expect(tickers()).toEqual(["AAPL", "NVDA", "MSFT"]);
    expect(desk.calls).toContain("desk.shortInterestMarket");
  });
});
