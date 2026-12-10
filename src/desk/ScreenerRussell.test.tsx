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
// the index filter's segments carry their counts ("S&P 500 · 3"): a segment is named by its start
const press = async (label: string) => {
  const button = [...desk!.host.querySelectorAll("[aria-label='Index'] button")].find((item) => item.textContent?.startsWith(`${label} ·`));
  expect(button).toBeTruthy();
  await act(async () => { (button as HTMLElement).click(); });
};

describe("the Screener over every company we hold, with the index lists as filters", () => {
  it("screens every company we hold by default and an index's members on request, with the list's own sectors", async () => {
    desk = await mountDesk("user", "/desk/screener", "5 of 5 companies");
    expect(desk.host.textContent).toContain("All companies · close of");
    // the set-up sits behind the title's (i): a click holds it open, Escape or a click elsewhere closes it
    const info = desk.host.querySelector(".desk-page-head .desk-page-info")!;
    expect(info.querySelector("[role='tooltip']")?.textContent).toMatch(/^All companies · close of .*Filter and sort every company we hold/);
    expect(desk.host.querySelector(".desk-page-head .desk-lede")).toBeNull();
    const button = info.querySelector("button")!;
    expect(button.getAttribute("aria-label")).toBe("About the Screener page");
    await act(async () => { button.click(); });
    expect(info.classList.contains("is-open")).toBe(true);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    await act(async () => { button.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(info.classList.contains("is-open")).toBe(false);
    // closed under a resting pointer, the note stays closed until the pointer leaves
    expect(info.classList.contains("is-dismissed")).toBe(true);
    await act(async () => { button.click(); });
    expect(info.className).toBe("desk-page-info is-open");
    await act(async () => { button.click(); });
    expect(info.className).toBe("desk-page-info is-dismissed");
    await act(async () => { button.click(); });
    await act(async () => { document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    expect(info.classList.contains("is-open")).toBe(false);
    expect([...desk.host.querySelectorAll("[aria-label='Index'] button")].map((button) => button.textContent)).toEqual(["All companies · 5", "S&P 500 · 3", "Russell 1000 · 5"]);
    await press("S&P 500");
    await waitUntil(() => desk!.host.textContent?.includes("3 of 3 companies") ?? false);
    expect(tickers()).not.toContain("LAMR");
    expect(desk.host.textContent).toContain("S&P 500 · close of");
    const sectors = [...(desk.host.querySelector("select[aria-label='Sector']") as HTMLSelectElement).options].map((option) => option.value);
    expect(sectors.slice(1)).toEqual(["Information Technology"]);
    await press("Russell 1000");
    await waitUntil(() => desk!.host.textContent?.includes("5 of 5 companies") ?? false);
    expect(desk.host.textContent).toContain("Russell 1000 · close of");
    // the choice is kept for the next page
    expect(globalThis.localStorage.getItem("alpha-desk-index")).toBe("r1000");
  });

  it("keeps the list in the address, and takes the Russell companies' dollar volume from the stored closes", async () => {
    desk = await mountDesk("user", "/desk/screener?index=r1000&view=fundamentals", "5 of 5 companies");
    expect(desk.host.querySelector("[aria-label='Index'] [aria-pressed=true]")?.textContent).toBe("Russell 1000 · 5");
    expect(desk.host.textContent).toContain("from the stored daily closes and volumes");
    // LAMR has no standard prices: its volume is the snapshot's; FHN has none
    const headers = [...desk.host.querySelectorAll("thead th")].map((cell) => cell.textContent?.trim() ?? "");
    const column = headers.findIndex((text) => text.startsWith("Volume"));
    expect(column).toBeGreaterThan(-1);
    const volume = (ticker: string) => [...desk!.host.querySelectorAll("tbody tr")].find((row) => row.querySelector(".desk-ticker")?.textContent?.startsWith(ticker))!.querySelectorAll("td")[column].textContent;
    expect(volume("LAMR")).toBe("$150M");
    expect(volume("FHN")).toBe("—");
  });
});
