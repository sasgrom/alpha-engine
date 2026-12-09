// @vitest-environment jsdom
import { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, FAILURES, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// the reader keeps three lots (desk-test-harness HOLDINGS): Apple 10 bought Feb 2, 2026 for $800, Apple 5 typed before a
// 4-for-1 split (20 today, no cost), Microsoft 30 bought May 1, 2024 for $3,600 with a distribution since; every close 100

let desk: MountedDesk | null = null;
beforeAll(() => { DESK_DATA.holdings = true; });
afterAll(() => { DESK_DATA.holdings = false; });
afterEach(() => {
  desk?.unmount();
  desk = null;
  delete FAILURES["desk.holdingAdd"];
});

const squeeze = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();
const kpis = (selector: string) => [...desk!.host.querySelectorAll(`${selector} .desk-kpi`)].map((tile) => [squeeze(tile.querySelector(".desk-kpi-label")?.textContent), squeeze(tile.querySelector(".desk-kpi-value")?.textContent), squeeze(tile.querySelector(".desk-kpi-note")?.textContent)]);
const table = (name: string) => [...desk!.host.querySelectorAll(`table[data-${name}] tbody tr`)].map((row) => [...row.querySelectorAll("td")].map((cell) => squeeze(cell.textContent)));
const pressed = (label: string) => desk!.host.querySelector(`[aria-label='${label}'] [aria-pressed=true]`)?.textContent;
const input = (label: string) => desk!.host.querySelector(`form [aria-label='${label}']`) as HTMLInputElement;
const type = (label: string, value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(label), value);
  input(label).dispatchEvent(new Event("input", { bubbles: true }));
});
const click = (button: Element | null | undefined) => act(() => { (button as HTMLButtonElement).click(); });
const button = (text: string, within: ParentNode = desk!.host) => [...within.querySelectorAll("button")].find((node) => node.textContent === text);

describe("the reader's holdings on the Portfolio page", () => {
  it("opens on the holdings, weighed by their value, with each lot's cost, gain and holding period", async () => {
    desk = await mountDesk("user", "/desk/portfolio", "Portfolio rules");
    await waitUntil(() => Boolean(desk!.host.querySelector("table[data-held]")) && Boolean(desk!.host.querySelector("[data-portfolio-kpis]")));
    expect((desk.host.querySelector('select[aria-label="List"]') as HTMLSelectElement).value).toBe("held");
    expect(pressed("Weights")).toBe("As held");
    expect(squeeze(desk.host.querySelector("[data-weighting-about]")?.textContent)).toBe("Each company at the value of your lots: the shares on today's basis times the latest price.");
    // $1,000 + $2,000 of Apple, $3,000 of Microsoft; the gain over the two lots with a cost: $4,000 against $4,400
    expect(kpis("[data-held-kpis]")).toEqual([
      ["Value", "$6,000.00", "3 lots of 2 companies"],
      ["Cost", "$4,400.00", "of the 2 lots with a cost"],
      ["Gain", "−$400.00", "−9.1% on the cost · before tax"],
      ["Dividends, a year", "$130.80", "paid over the last 365 days on today's shares"],
    ]);
    expect(table("held").map((row) => row.slice(0, 11))).toEqual([
      ["AAPLApple Inc.first buy", "Taxable", "Feb 2, 2026", "10", "$80.00", "$100.00", "$1,000.00", "+$200.00", "+25.0%", "Short-term to Feb 3, 2027", "$10.40"],
      ["AAPLApple Inc.", "IRA", "—", "20 s", "—", "$100.00", "$2,000.00", "—", "—", "—", "$20.80"],
      ["MSFTMicrosoft", "Taxable", "May 1, 2024", "30", "$120.00", "$100.00", "$3,000.00", "−$600.00", "−16.7%", "Long-term", "$99.60"],
    ]);
    expect([...desk.host.querySelectorAll("[data-held-notes] li")].map((item) => squeeze(item.textContent))).toEqual([
      "AAPL: 5 shares typed on Aug 1, 2020, 20 after the 4-for-1 split of Aug 31, 2020.",
      "MSFT: a spin-off or special distribution on Nov 5, 2026, after you typed the lot. What it paid is not in the lot: add a spun-off company as its own lot.",
    ]);
    // the list read as one portfolio: Apple and Microsoft at half each
    expect(table("holdings").map((row) => [row[1], row[3]])).toEqual([["AAPLApple Inc.", "50.00%"], ["MSFTMicrosoft", "50.00%"]]);
  });

  it("adds a lot from the form, changes one and removes one, each by the account's own procedures", async () => {
    desk = await mountDesk("user", "/desk/portfolio", "Portfolio rules");
    await waitUntil(() => Boolean(desk!.host.querySelector("table[data-held]")));
    type("Ticker", "nvda");
    type("Shares", "1,500");
    type("Cost", "$150,000");
    type("Day bought", "2025-01-15");
    type("Account", " Roth ");
    click(button("Add the lot"));
    await waitUntil(() => desk!.posted.some((call) => call.procedure === "desk.holdingAdd"));
    expect(desk.posted.find((call) => call.procedure === "desk.holdingAdd")?.input).toEqual({ cik: 1045810, ticker: "NVDA", account: "Roth", shares: 1500, costTotal: 150000, acquiredOn: "2025-01-15", note: null });
    await waitUntil(() => input("Ticker").value === "");

    // Edit fills the form with the lot as typed; saving sends its id
    click(button("Edit", desk.host.querySelector("[data-lot='12']")!));
    expect([input("Ticker").value, input("Shares").value, input("Cost").value, input("Account").value]).toEqual(["AAPL", "5", "", "IRA"]);
    expect(squeeze(desk.host.querySelector(".desk-portfolio-held-hint")?.textContent)).toContain("on today's basis they are 20");
    type("Cost", "2,500");
    click(button("Save the lot"));
    await waitUntil(() => desk!.posted.some((call) => call.procedure === "desk.holdingUpdate"));
    expect(desk.posted.find((call) => call.procedure === "desk.holdingUpdate")?.input).toEqual({ id: 12, cik: 320193, ticker: "AAPL", account: "IRA", shares: 5, costTotal: 2500, acquiredOn: null, note: null });

    // Remove asks once more before the lot leaves the holdings
    await waitUntil(() => Boolean(button("Remove", desk!.host.querySelector("[data-lot='13']")!)));
    click(button("Remove", desk.host.querySelector("[data-lot='13']")!));
    expect(desk.posted.some((call) => call.procedure === "desk.holdingRemove")).toBe(false);
    click(button("Remove the lot", desk.host.querySelector("[data-lot='13']")!));
    await waitUntil(() => desk!.posted.some((call) => call.procedure === "desk.holdingRemove"));
    expect(desk.posted.find((call) => call.procedure === "desk.holdingRemove")?.input).toEqual({ id: 13 });
  });

  it("says what is wrong with a lot before sending it, and shows the server's refusal", async () => {
    desk = await mountDesk("user", "/desk/portfolio", "Portfolio rules");
    await waitUntil(() => Boolean(desk!.host.querySelector("table[data-held]")));
    type("Ticker", "ZZZZ");
    type("Shares", "3");
    click(button("Add the lot"));
    expect(desk.host.querySelector(".desk-portfolio-held [role=alert]")?.textContent).toBe("ZZZZ is not among the companies we hold.");
    expect(desk.posted.some((call) => call.procedure === "desk.holdingAdd")).toBe(false);
    FAILURES["desk.holdingAdd"] = { code: "FORBIDDEN", httpStatus: 403, message: "Reviewer access is read-only" };
    type("Ticker", "MSFT");
    click(button("Add the lot"));
    await waitUntil(() => desk!.host.querySelector(".desk-portfolio-held [role=alert]")?.textContent === "Reviewer access is read-only");
  });

  it("keeps the watchlist one choice away", async () => {
    desk = await mountDesk("user", "/desk/portfolio?list=watch", "Portfolio rules");
    await waitUntil(() => Boolean(desk!.host.querySelector("[data-portfolio-kpis]")));
    expect((desk.host.querySelector('select[aria-label="List"]') as HTMLSelectElement).value).toBe("watch");
    expect(desk.host.querySelector("table[data-held]")).toBeNull();
    expect([...desk.host.querySelectorAll('select[aria-label="List"] optgroup[label="Your lists"] option')].map((option) => option.textContent)).toEqual(["Your holdings", "Watchlist", "A list you type"]);
  });
});
