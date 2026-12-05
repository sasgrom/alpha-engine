// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act } from "react";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { FLOWS_ACCUMULATION } from "./flows/flows-fixtures";
import { accumulationRows, FOUR_QUARTERS, rankAccumulation } from "./pages/research/OwnershipAccumulation";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const byTicker = (period: string) => new Map(accumulationRows(FLOWS_ACCUMULATION, period).map((row) => [row.ticker, row]));

describe("the accumulation ranking's figures", () => {
  it("measures a quarter's change in shares apart for the index-like books and the active funds", () => {
    const rows = byTicker("2026-06-30");
    const nvda = rows.get("NVDA")!;
    // 1.6T held after 40B bought net; the index-like books hold 0.65T after 5B
    expect(nvda.all).toBeCloseTo(40 / 1560, 12);
    expect(nvda.index).toBeCloseTo(5 / 645, 12);
    expect(nvda.active).toBeCloseTo(35 / 915, 12);
    expect([nvda.held, nvda.net, nvda.buyers, nvda.sellers, nvda.opened, nvda.closed, nvda.since]).toEqual([1.6e12, 40e9, 2, 1, 0, 0, 0.3]);
    expect(nvda.mechanical).toBeNull();
    // the index-like books doubled their Exxon shares: flagged as an issue or an index change
    expect(rows.get("XOM")!.mechanical).toBeCloseTo(1, 12);
    expect(rows.get("XOM")!.active).toBeCloseTo(-140 / 440, 12);
    // first held at the end of March: a young listing
    expect(rows.get("NEWCO")!.newSince).toBe("2026-03-31");
    expect(rows.get("NVDA")!.newSince).toBeNull();
  });

  it("adds dollars and fund counts over four quarters and chains the changes in shares", () => {
    const nvda = byTicker(FOUR_QUARTERS).get("NVDA")!;
    expect(nvda.net).toBe(70e9);
    expect(nvda.active).toBeCloseTo((1 + 24 / 876) * (1 + 35 / 915) - 1, 12);
    expect([nvda.buyers, nvda.sellers, nvda.opened]).toEqual([4, 2, 1]);
    // a company held only in the later quarter counts that quarter alone
    expect(byTicker(FOUR_QUARTERS).get("AAPL")!.active).toBeCloseTo(-20 / 820, 12);
  });

  it("ranks either side above a size floor, within a sector, with missing figures last", () => {
    const rows = accumulationRows(FLOWS_ACCUMULATION, "2026-06-30");
    expect(rankAccumulation(rows, { sort: "active", side: "up", sector: "", minHeld: 1e9 }).map((row) => row.ticker)).toEqual(["NEWCO", "NVDA", "AAPL", "XOM"]);
    expect(rankAccumulation(rows, { sort: "active", side: "down", sector: "", minHeld: 1e10 }).map((row) => row.ticker)).toEqual(["XOM", "AAPL", "NVDA"]);
    expect(rankAccumulation(rows, { sort: "net", side: "up", sector: "Information Technology", minHeld: 0 }).map((row) => row.ticker)).toEqual(["NVDA", "AAPL"]);
    expect(rankAccumulation(rows, { sort: "active", side: "down", sector: "", minHeld: 0, mechanical: false }).map((row) => row.ticker)).toEqual(["AAPL", "NVDA", "NEWCO"]);
    // NEWCO had no start holding in its first quarter: no change to rank on
    const first = accumulationRows(FLOWS_ACCUMULATION, "2026-03-31");
    expect(rankAccumulation(first, { sort: "active", side: "up", sector: "", minHeld: 0 }).map((row) => row.ticker)).toEqual(["NVDA", "NEWCO"]);
  });
});

describe("the Ownership page's accumulation ranking", () => {
  it("lists the companies the active funds added to most, with the notes that explain an outsized move", async () => {
    desk = await mountDesk("admin", "/desk/research/ownership", "Institutional accumulation");
    await waitUntil(() => desk!.host.querySelector("[data-accumulation] tbody tr") !== null);
    const table = () => desk!.host.querySelector("[data-accumulation]")!;
    const tickers = () => [...table().querySelectorAll("tbody tr .desk-ticker")].map((node) => node.textContent);
    // Exxon's index-like books doubled their shares: left out, and said so
    expect(tickers()).toEqual(["NEWCO", "NVDA", "AAPL"]);
    expect(desk.host.querySelector("[data-accumulation-left-out]")!.textContent).toContain("1 company is left out: its index-like books changed their shares by 20% or more in a quarter.");
    const text = table().textContent ?? "";
    expect(text).toContain("first held Q1 2026");
    // Nvidia: +$40.00B net, active funds +3.8%, index-like books +0.8%, 2 buying and 1 selling
    expect(text).toContain("+$40.00B+3.8%+0.8%2 · 1");
    // a company on the desk links to its page; one outside it does not
    expect(table().querySelector('a[href="/desk/company/NVDA"]')).not.toBeNull();
    expect(table().querySelector('a[href="/desk/company/NEWCO"]')).toBeNull();
    const show = [...desk.host.querySelectorAll("button")].find((button) => button.textContent === "Show them") as HTMLButtonElement;
    await act(async () => show.click());
    expect(tickers()).toEqual(["NEWCO", "NVDA", "AAPL", "XOM"]);
    expect(table().textContent).toContain("index books +100% in a quarter: shares issued or an index change");
    // the reduced side puts Exxon first
    const reduced = [...desk.host.querySelectorAll('[aria-label="Side"] button')].find((button) => button.textContent === "Reduced most") as HTMLButtonElement;
    await act(async () => reduced.click());
    expect(tickers()[0]).toBe("XOM");
    expect(desk.calls).toContain("desk.flowsAccumulation");
  });
});
