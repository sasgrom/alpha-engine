// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, SNAPSHOT, waitUntil, type MountedDesk } from "../desk-test-harness";
import { sectorPlaces } from "./Screener";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const headers = () => [...desk!.host.querySelectorAll("thead th")].map((cell) => cell.textContent?.trim());
const rowOf = (ticker: string) => [...desk!.host.querySelectorAll("tbody tr")].find((row) => row.querySelector(".desk-ticker")?.textContent?.startsWith(ticker)) as HTMLTableRowElement;
const cells = (ticker: string) => Object.fromEntries([...rowOf(ticker).querySelectorAll("td")].map((cell, index) => [headers()[index], cell.textContent?.trim()]));
const click = async (element: Element | undefined | null) => {
  expect(element).toBeTruthy();
  await act(async () => { (element as HTMLElement).click(); });
};
const button = (label: string) => [...desk!.host.querySelectorAll("button")].find((item) => item.textContent?.trim().startsWith(label));

describe("the desk Screener", () => {
  it("opens on the performance columns and keeps the fundamentals for the other view", async () => {
    desk = await mountDesk("user", "/desk/screener", "3 of 3 companies");
    expect(headers()).toEqual(["Company", "Sector", "Price", "1D", "1W", "1M", "YTD", "1Y", "12−1M", "Market value", "Beta", "Volatility", "52-week range", "3 months", "Next report"]);
    expect(desk.host.querySelector("[aria-label='Columns'] [aria-pressed=true]")?.textContent).toBe("Performance");
  });

  it("shows the fundamentals from the filings data: earnings per share, P/E on them, growth, margins and volume", async () => {
    desk = await mountDesk("user", "/desk/screener?view=fundamentals", "3 of 3 companies");
    await waitUntil(() => (rowOf("AAPL").textContent ?? "").includes("Sep 2026"));
    expect(headers()).toEqual(["Company", "Sector", "Price", "Market value", "P/E", "EPS", "Revenue", "Growth", "Net margin", "FCF margin", "Debt / OI", "Yield", "Volume", "Quarter"]);
    // price 100 over 5.00 a share; 400 against 320 billion; 100 and 80 of 400 billion
    expect(cells("AAPL")).toMatchObject({ "P/E": "20.0", EPS: "5.00", Revenue: "$400B", Growth: "+25.0%", "Net margin": "25.0%", "FCF margin": "20.0%", "Debt / OI": "0.5×", Volume: "$14.60B", Quarter: "Sep 2026" });
    // a loss has no P/E, and nothing is computed from a figure the file does not have
    expect(cells("NVDA")).toMatchObject({ "P/E": "—", EPS: "−2.00", Growth: "—", "Net margin": "−5.0%", "FCF margin": "—", "Debt / OI": "—", Quarter: "Oct 2026" });
    expect(rowOf("NVDA").querySelector("[title^='Net income of the four quarters']")).toBeTruthy();
    // no row in the file: Schwab's per-share figures stand in, marked
    expect(cells("MSFT")).toMatchObject({ "P/E": "30.0", EPS: "3.00", Revenue: "—", Quarter: "—" });
    expect(rowOf("MSFT").querySelectorAll("[title^='Schwab']")).toHaveLength(2);
    expect(desk.host.textContent).toContain("standard fundamentals v3.2");
  });

  it("sorts by a fundamentals column and goes back to the market value when the view no longer shows it", async () => {
    desk = await mountDesk("user", "/desk/screener?view=fundamentals", "3 of 3 companies");
    await waitUntil(() => (rowOf("AAPL").textContent ?? "").includes("Sep 2026"));
    const order = () => [...desk!.host.querySelectorAll("tbody .desk-ticker")].map((cell) => cell.textContent?.replace("Research", ""));
    await click(button("EPS"));
    // highest first, Schwab's stand-in figure among them
    expect(order()).toEqual(["AAPL", "MSFT", "NVDA"]);
    await click(button("Performance"));
    await waitUntil(() => headers().includes("Beta"));
    expect(order()).toEqual(["AAPL", "NVDA", "MSFT"]);
  });

  it("shows each figure's place in its sector and sorts a ranked column by that place", async () => {
    desk = await mountDesk("user", "/desk/screener", "3 of 3 companies");
    expect(desk.host.querySelector(".desk-sector-place")).toBeNull();
    await click(button("Place in sector"));
    await waitUntil(() => desk!.host.querySelector(".desk-sector-place") !== null);
    const place = (ticker: string, column: string) => {
      const cell = [...rowOf(ticker).querySelectorAll("td")][headers().indexOf(column)];
      return cell.querySelector(".desk-sector-place")?.getAttribute("title") ?? null;
    };
    // the three are one sector: the largest is above all the others, the smallest above none; the price has no place
    expect(place("AAPL", "Market value")).toBe("Higher than 100% of Information Technology (3 companies with this figure)");
    expect(place("MSFT", "Market value")).toBe("Higher than 0% of Information Technology (3 companies with this figure)");
    expect(place("AAPL", "Price")).toBeNull();
    // equal figures share the middle
    expect(place("NVDA", "Beta")).toBe("Higher than 50% of Information Technology (3 companies with this figure)");
    expect(desk.host.textContent).toContain("its place in the company's sector");
  });
});

describe("places in the sector", () => {
  const base = SNAPSHOT.companies[0];
  const company = (cik: number, sector: string, marketCap: number | null) => ({ ...base, cik, ticker: `T${cik}`, sector, marketCap, screen: null, analysis: null, credit: null });

  it("ranks within each sector only, gives ties the middle, and leaves out a figure nobody else in the sector has", () => {
    const places = sectorPlaces([
      company(1, "Energy", 10), company(2, "Energy", 30), company(3, "Energy", 20), company(4, "Energy", 20), company(5, "Energy", null),
      company(6, "Utilities", 5), company(7, "Utilities", 1),
      company(8, "Materials", 99),
    ]).get("marketCap")!;
    expect([1, 2, 3, 4].map((cik) => places.get(cik)?.pct)).toEqual([0, 100, 50, 50]);
    expect(places.get(2)?.of).toBe(4);
    // a small utility is still its sector's highest; no figure, or a sector of one, has no place
    expect(places.get(6)?.pct).toBe(100);
    expect(places.has(5)).toBe(false);
    expect(places.has(8)).toBe(false);
    expect(sectorPlaces([company(1, "Energy", 10)]).has("close")).toBe(false);
  });
});
