// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { SAVED_SCREENS_KEY } from "./screen-filters";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
beforeEach(() => localStorage.removeItem(SAVED_SCREENS_KEY));
afterEach(() => {
  desk?.unmount();
  desk = null;
  localStorage.removeItem(SAVED_SCREENS_KEY);
});

const tickers = () => [...desk!.host.querySelectorAll("tbody tr .desk-ticker")].map((node) => node.textContent?.replace("Research", "").trim());
const type = (input: HTMLInputElement, value: string) => {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
};
const choose = (select: HTMLSelectElement, value: string) => {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
};

describe("the Screener's range filters and saved screens", () => {
  it("applies a filter from the address, the ends included, and sorts as the address says", async () => {
    desk = await mountDesk("user", "/desk/screener?f=d1:0:&sort=d1", "2 of 3 companies");
    // the 1D move of AAPL +1.2% and MSFT +2.0% pass; NVDA −5.5% does not; sorted by the move, lowest first
    expect(tickers()).toEqual(["AAPL", "MSFT"]);
    const chip = desk.host.querySelector('[data-filter="d1"]')!;
    expect((chip.querySelector('input[aria-label="1D from"]') as HTMLInputElement).value).toBe("0");
  });

  it("adds a filter, takes a typed bound on Enter, and saves and deletes the screen in this browser", async () => {
    desk = await mountDesk("user", "/desk/screener", "3 of 3 companies");
    choose(desk.host.querySelector('select[aria-label="Add a filter"]') as HTMLSelectElement, "d1");
    await waitUntil(() => desk!.host.querySelector('[data-filter="d1"]') !== null);
    type(desk.host.querySelector('input[aria-label="1D to"]') as HTMLInputElement, "1.5");
    await waitUntil(() => desk!.host.textContent?.includes("2 of 3 companies") ?? false);
    expect(tickers().sort()).toEqual(["AAPL", "NVDA"]);
    // a bound that is not a number is marked and not applied
    type(desk.host.querySelector('input[aria-label="1D from"]') as HTMLInputElement, "abc");
    expect(desk.host.querySelector('input[aria-label="1D from"]')!.getAttribute("aria-invalid")).toBe("true");
    expect(desk.host.textContent).toContain("2 of 3 companies");

    const save = [...desk.host.querySelectorAll("button")].find((node) => node.textContent === "Save screen")!;
    await act(async () => { (save as HTMLElement).click(); });
    type(desk.host.querySelector('input[aria-label="Name of the screen"]') as HTMLInputElement, "Quiet days");
    expect(JSON.parse(localStorage.getItem(SAVED_SCREENS_KEY)!)).toEqual([{ name: "Quiet days", search: "f=d1%3A%3A0.015" }]);
    await waitUntil(() => (desk!.host.querySelector('select[aria-label="Saved screens"]') as HTMLSelectElement).value === "Quiet days");
    const remove = [...desk.host.querySelectorAll("button")].find((node) => node.textContent === "Delete “Quiet days”")!;
    await act(async () => { (remove as HTMLElement).click(); });
    expect(JSON.parse(localStorage.getItem(SAVED_SCREENS_KEY)!)).toEqual([]);
  });
});
