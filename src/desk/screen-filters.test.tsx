import { describe, expect, it } from "vitest";
import { canonicalSearch, filterParam, formatBound, parseBound, parseFilters, passes, readSavedScreens, SAVED_SCREENS_KEY, saveScreen } from "./screen-filters";

describe("the Screener's range filters", () => {
  it("reads the address's filters, drops malformed ones and keeps the last of a repeated figure", () => {
    expect(parseFilters(["pe::20", "revenueGrowth:0.1:", "bad", "x:y:", "pe:5:15", "beta::"])).toEqual([
      { key: "revenueGrowth", min: 0.1, max: null },
      { key: "pe", min: 5, max: 15 },
      { key: "beta", min: null, max: null },
    ]);
    expect(filterParam({ key: "pe", min: null, max: 20 })).toBe("pe::20");
  });

  it("keeps a figure within the bounds, ends included, and leaves out a missing figure once a bound is set", () => {
    expect(passes({ key: "pe", min: 5, max: 20 }, 20)).toBe(true);
    expect(passes({ key: "pe", min: 5, max: 20 }, 20.01)).toBe(false);
    expect(passes({ key: "pe", min: null, max: 20 }, null)).toBe(false);
    expect(passes({ key: "pe", min: null, max: null }, null)).toBe(true);
  });

  it("types percentages as percent, amounts with a suffix, and says when a bound is not a number", () => {
    expect(parseBound("pct", "12")).toBeCloseTo(0.12, 12);
    expect(parseBound("pct", "−5%")).toBeCloseTo(-0.05, 12);
    expect(parseBound("usd", "2.5B")).toBe(2.5e9);
    expect(parseBound("usd", "$500m")).toBe(5e8);
    expect(parseBound("usd", "1,000,000")).toBe(1e6);
    expect(parseBound("num", "")).toBeNull();
    expect(parseBound("num", "abc")).toBeUndefined();
    expect(parseBound("usd", "5X")).toBeUndefined();
    expect(formatBound("pct", 0.125)).toBe("12.5");
    expect(formatBound("usd", 2.5e9)).toBe("2.5B");
    expect(formatBound("num", null)).toBe("");
  });

  it("saves a screen by name, replacing one of the same name, and reads an unreadable store as empty", () => {
    const list = saveScreen(saveScreen([], { name: "Value", search: "f=pe::15" }), { name: " Cheap ", search: "f=pe::10" });
    expect(list).toEqual([{ name: "Cheap", search: "f=pe::10" }, { name: "Value", search: "f=pe::15" }]);
    expect(saveScreen(list, { name: "Value", search: "f=pe::12" }).find((screen) => screen.name === "Value")?.search).toBe("f=pe::12");
    expect(readSavedScreens({ getItem: () => "not json" })).toEqual([]);
    expect(readSavedScreens({ getItem: (key) => (key === SAVED_SCREENS_KEY ? JSON.stringify([{ name: "A", search: "x=1" }, { name: 3 }]) : null) })).toEqual([{ name: "A", search: "x=1" }]);
    expect(canonicalSearch(new URLSearchParams("view=fundamentals&f=pe::15"))).toBe(canonicalSearch(new URLSearchParams("f=pe::15&view=fundamentals")));
  });
});
