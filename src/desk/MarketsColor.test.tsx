// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { CHART_PALETTE, VOLATILITY_HUES } from "./charts/color";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { mapMeasure } from "./pages/Markets";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const choose = async (select: HTMLSelectElement, value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
};
const clickText = async (label: string) => {
  const button = [...desk!.host.querySelectorAll("button")].find((item) => item.textContent?.trim() === label)!;
  await act(async () => { button.click(); });
};
const tickers = () => [...desk!.host.querySelectorAll("tbody tr .desk-ticker")].map((node) => node.textContent);

describe("the market map colored by a reading other than the return", () => {
  it("reads implied against realized volatility in points and leaves a company without a chain grey", () => {
    const light = CHART_PALETTE.light;
    const options = new Map([[1, { session: "2026-12-04", iv30: 0.52, iv60: null, iv91: null, skew30: null, termSlope: null, rv21: 0.41, putCallOiRatio: null, rank: 0.9, percentile: 0.95, low: 0.3, high: 0.55, window: 210, iv30Before: null }]]);
    const { measure } = mapMeasure("richness", light, VOLATILITY_HUES.light, options);
    const company = (cik: number) => ({ cik } as never);
    expect(measure.value(company(1))).toBeCloseTo(0.11, 6);
    expect(measure.format(measure.value(company(1)))).toBe("+11.0 pt");
    expect(measure.value(company(2))).toBeNull();
    expect(measure.color(null)).toBe(light.mid);
    // fifteen points or more above is the scale's end
    expect(measure.color(0.2)).toBe(measure.color(0.15));
    const rank = mapMeasure("rank", light, VOLATILITY_HUES.light, options).measure;
    expect(rank.format(rank.value(company(1)))).toBe("95th");
    expect(rank.color(0.5)).toBe(light.mid);
  });

  it("offers the option readings to the owner, asks for the chains only when one is chosen, and sorts the table by it", async () => {
    desk = await mountDesk("admin", "/desk/markets", "Market map");
    const select = desk.host.querySelector("select[aria-label='Color by']") as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toEqual(["return", "reaction", "richness", "rank"]);
    expect(desk.calls).not.toContain("desk.optionMarket");
    await clickText("Table");
    await choose(select, "rank");
    await waitUntil(() => desk!.host.textContent?.includes("95th") ?? false);
    expect(desk.calls).toContain("desk.optionMarket");
    expect(desk.host.querySelector("thead")!.textContent).toContain("Implied volatility's place in its year");
    // the highest place first; a company without a reading last
    expect(tickers()[0]).toBe("NVDA");
    expect(tickers()[1]).toBe("AAPL");
    expect(desk.host.textContent).toContain("no reading");
    expect(desk.host.querySelector("[aria-label^='Color scale from the year']")).not.toBeNull();
  });
});
