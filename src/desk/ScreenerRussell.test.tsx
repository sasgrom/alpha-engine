// @vitest-environment jsdom
import { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
// the snapshot then carries the Russell companies outside the S&P 500 (LAMR, FHN)
beforeAll(() => { DESK_DATA.russellFollowed = true; });
afterAll(() => { DESK_DATA.russellFollowed = false; });
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const tickers = () => [...desk!.host.querySelectorAll("tbody .desk-ticker")].map((cell) => cell.textContent?.replace("Research", ""));
const press = async (label: string) => {
  const button = [...desk!.host.querySelectorAll("[aria-label='Companies'] button")].find((item) => item.textContent === label);
  expect(button).toBeTruthy();
  await act(async () => { (button as HTMLElement).click(); });
};

describe("the Screener across the S&P 500 and the rest of the Russell 1000", () => {
  it("screens the S&P 500 by default, the other Russell members or both on request, with the list's own sectors", async () => {
    desk = await mountDesk("user", "/desk/screener", "3 of 3 companies");
    expect(desk.host.textContent).toContain("S&P 500 · close of");
    await press("Other Russell 1000");
    await waitUntil(() => desk!.host.textContent?.includes("2 of 2 companies") ?? false);
    expect(tickers()).toEqual(["LAMR", "FHN"]);
    expect(desk.host.textContent).toContain("Russell 1000 outside the S&P 500 · close of");
    const sectors = [...(desk.host.querySelector("select[aria-label='Sector']") as HTMLSelectElement).options].map((option) => option.value);
    expect(sectors.slice(1).sort()).toEqual(["Financials", "Real Estate"]);
    await press("Both");
    await waitUntil(() => desk!.host.textContent?.includes("5 of 5 companies") ?? false);
    expect(desk.host.textContent).toContain("S&P 500 and Russell 1000 · close of");
  });

  it("keeps the list in the address, and says the Russell companies have no dollar volume yet", async () => {
    desk = await mountDesk("user", "/desk/screener?companies=others&view=fundamentals", "2 of 2 companies");
    expect(desk.host.querySelector("[aria-label='Companies'] [aria-pressed=true]")?.textContent).toBe("Other Russell 1000");
    expect(desk.host.textContent).toContain("the Russell companies outside the S&P 500 have none yet (no standard prices)");
  });
});
