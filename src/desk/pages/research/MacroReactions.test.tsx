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
