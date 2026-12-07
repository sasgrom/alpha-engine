// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "../../desk-test-harness";
import { beyondTwo, moveOf, signedT } from "../../macro-reaction";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const table = () => desk!.host.querySelector("[data-macro-reactions]");
const rows = () => [...desk!.host.querySelectorAll("[data-macro-reactions] tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent ?? ""));
const tickers = () => [...desk!.host.querySelectorAll("[data-macro-reactions] tbody tr .desk-ticker")].map((item) => item.textContent);
const counts = () => [...desk!.host.querySelectorAll("[data-macro-reaction-counts] .desk-kpi")].map((kpi) => `${kpi.querySelector(".desk-kpi-label")?.textContent}: ${kpi.querySelector(".desk-kpi-value")?.textContent}`);
const press = async (label: string) => {
  const button = [...desk!.host.querySelectorAll("button")].find((item) => item.textContent?.trim() === label);
  expect(button, label).toBeTruthy();
  await act(async () => { (button as HTMLElement).click(); });
};
const open = async () => {
  desk = await mountDesk("admin", "/desk/research/macro", "Measured share reaction");
  await waitUntil(() => !!table());
};

describe("the measured share reactions on the desk Macro page", () => {
  it("counts the reactions beyond two errors and ranks only those, the deepest fall first", async () => {
    await open();
    expect(desk!.calls).toContain("desk.macroReactions");
    // three S&P 500 companies; the one company no list names is not counted
    expect(counts()).toEqual(["10-year yield +50 bp: 2 of 3", "Oil +10%: 2 of 3", "Dollar +2.5%: 2 of 3", "High-yield spread +50 bp: 2 of 3"]);
    const text = desk!.host.textContent ?? "";
    expect(text).toContain("the 728 sessions with every series' own figure, Nov 21, 2023 to Nov 25, 2026");
    expect(text).toContain("of 217 beyond two errors in both windows (all companies), 151 kept the sign");
    expect(text).toContain("no earlier window: the spread's archive starts in December 2023");
    // Apple: -0.04 a point of yield is -2.0% for half a point; Nvidia +3.0%; Microsoft's -0.5% is inside two errors
    expect(tickers()).toEqual(["AAPL", "NVDA"]);
    // company, sector, yield, oil (-0.05 x ln 1.1), dollar, spread, the yield three years before, market slope, sessions
    expect(rows()[0].slice(2)).toEqual(["−2.0%", "−0.5%", "+0.2%", "−1.5%", "−3.0%", "1.10", "728"]);
    expect(rows()[1].slice(2)).toEqual(["+3.0%", "+0.2%", "+1.5%", "−4.0%", "+1.5%", "1.10", "728"]);
    expect(text).toContain("2 of 2 beyond two errors");
  });

  it("states the market's own reaction, and reads it without the spread beside the three years before", async () => {
    await open();
    const stats = [...desk!.host.querySelectorAll("[data-macro-market] .desk-stat")].map((item) => item.textContent);
    // SPY: -0.036 a point of yield is -1.8% for half a point; read without the spread +0.0093 a point, +0.0037 before
    expect(stats).toEqual([
      "10-year yield +50 bpbeyond two errors (t −5.1) · read without the spread: +0.5% (t +1.0), three years before +0.2% (t +0.5)−1.8%",
      "Oil +10%inside two errors (t −1.6) · read without the spread: −0.3% (t −1.7), three years before +0.3% (t +1.5)−0.2%",
      "Dollar +2.5%beyond two errors (t −2.1) · read without the spread: −3.1% (t −4.4), three years before −4.4% (t −9.3)−1.0%",
      "High-yield spread +50 bpbeyond two errors (t −13.0)−4.7%",
    ]);
    expect(desk!.host.querySelector('[data-macro-market] [data-channel="oil"] strong')!.className).toBe("desk-muted");
    expect(desk!.host.textContent).toContain("The market itself · SPY's move on such a day, with the other three series held fixed, over the same 728 sessions");
  });

  it("shows each share's whole move on request: its move beyond the market plus the market's part", async () => {
    await open();
    await press("With the market");
    // Apple -0.04 + 1.1 x -0.036 = -0.0796 a point (t -5.1); Microsoft -0.0496 (t -2.8); Nvidia +0.0204 (t +0.5) is inside
    expect(counts()).toEqual(["10-year yield +50 bp: 2 of 3", "Oil +10%: 2 of 3", "Dollar +2.5%: 1 of 3", "High-yield spread +50 bp: 3 of 3"]);
    expect(tickers()).toEqual(["AAPL", "MSFT"]);
    // company, sector, yield, oil, dollar, spread, market slope, sessions: the three years before are read beyond the market only
    expect(rows()[0].slice(2)).toEqual(["−4.0%", "−0.7%", "−0.9%", "−6.7%", "1.10", "728"]);
    expect(rows()[1].slice(2)).toEqual(["−2.5%", "−1.2%", "−3.1%", "−4.7%", "1.10", "728"]);
    expect([...desk!.host.querySelectorAll("[data-macro-reactions] thead th")].map((cell) => cell.textContent)).toEqual(["Company", "Sector", "10-year yield +50 bp", "Oil +10%", "Dollar +2.5%", "High-yield spread +50 bp", "Market slope", "Sessions"]);
    expect(desk!.host.querySelector("[data-macro-reactions] thead th:nth-child(3)")!.getAttribute("title")).toBe("The share's whole move, the market's part included, for 10-year yield +50 bp, in a straight line from the daily slope");
    expect(desk!.host.textContent).toContain("shares whose whole move on such a day is beyond two errors");
    await press("Beyond the market");
    expect(tickers()).toEqual(["AAPL", "NVDA"]);
    expect(rows()[0].slice(2)).toEqual(["−2.0%", "−0.5%", "+0.2%", "−1.5%", "−3.0%", "1.10", "728"]);
  });

  it("greys a reaction inside two errors and gives its t on hover", async () => {
    await open();
    const cells = [...desk!.host.querySelectorAll("[data-macro-reactions] tbody tr")][0].querySelectorAll("td");
    expect(cells[2].getAttribute("title")).toBe("Beyond two errors: t −3.1");
    expect(cells[2].querySelector("span")?.className).toBe("desk-num desk-down");
    // Apple's dollar slope of 0.1 has a t of 0.5
    expect(cells[4].getAttribute("title")).toBe("Inside two errors: t +0.5");
    expect(cells[4].querySelector("span")?.className).toBe("desk-num desk-muted");
  });

  it("ranks by another series and the other way round", async () => {
    await open();
    await press("Oil +10%");
    // Microsoft -0.10 x ln 1.1 = -1.0%, Apple -0.5%; Nvidia's +0.2% is inside two errors
    expect(tickers()).toEqual(["MSFT", "AAPL"]);
    expect(rows()[0][3]).toBe("−1.0%");
    expect([...desk!.host.querySelectorAll("[data-macro-reactions] thead th")].map((cell) => cell.textContent)[6]).toBe("Oil, three years before");
    await press("Rises most");
    expect(tickers()).toEqual(["AAPL", "MSFT"]);
    await press("High-yield spread +50 bp");
    // the spread has no earlier window
    expect(tickers()).toEqual(["AAPL", "NVDA"]);
    expect(rows()[0][6]).toBe("—");
  });

  it("lists every company on request and finds one by its ticker", async () => {
    await open();
    await press("Show all 3 companies");
    expect(tickers()).toEqual(["AAPL", "MSFT", "NVDA"]);
    expect(desk!.host.textContent).toContain("3 companies");
    const input = desk!.host.querySelector('input[aria-label="Find a company\'s measured reaction by ticker"]') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "ms");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(tickers()).toEqual(["MSFT"]);
    expect(desk!.host.textContent).toContain("1 found");
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "zz");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(table()).toBeNull();
    expect(desk!.host.textContent).toContain("No company of this list starts with “zz”.");
  });
});

describe("the reading of one reaction", () => {
  it("takes a t of two as the bar and names the round moves", () => {
    expect(beyondTwo({ b: 0.1, t: 2 })).toBe(true);
    expect(beyondTwo({ b: 0.1, t: -1.99 })).toBe(false);
    expect(beyondTwo({ b: 0.1, t: null })).toBe(false);
    expect(beyondTwo(undefined)).toBe(false);
    expect((["rates", "oil", "usd", "credit"] as const).map(moveOf)).toEqual(["+50 bp", "+10%", "+2.5%", "+50 bp"]);
    expect([signedT(-3.14), signedT(0.46), signedT(null)]).toEqual(["−3.1", "+0.5", "—"]);
  });
});
