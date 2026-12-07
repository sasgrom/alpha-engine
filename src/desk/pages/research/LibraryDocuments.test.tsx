// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { FACTOR_META } from "../../../../api/services/factor-meta";
import { mountDesk, waitUntil, type MountedDesk } from "../../desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("desk Library documents", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("renders the complete handbook with typeset formulas and no raw TeX delimiters", async () => {
    desk = await mountDesk("admin", "/desk/research/library/volatility-handbook", "Volatility before direction.");
    expect(desk.host.querySelectorAll(".desk-handbook-section")).toHaveLength(8);
    expect(desk.host.querySelectorAll('[role="math"]').length).toBeGreaterThan(5);
    expect(desk.host.querySelector(".desk-formula sub")).not.toBeNull();
    expect(desk.host.textContent).not.toContain("\\(");
    expect(desk.host.textContent).toContain("62.32%");
    expect(desk.host.textContent).toContain("−4.46 bps / month");
    expect(desk.host.querySelector('a[href="#expected-move"]')).not.toBeNull();
    expect(desk.host.querySelector(".desk-devnotes")).not.toBeNull();
  });

  it("searches the factor registry and links each entry to its anchor and the evidence ledger", async () => {
    desk = await mountDesk("admin", "/desk/research/library/factors", "Factor wiki");
    expect(desk.host.querySelectorAll(".desk-factor-entry")).toHaveLength(FACTOR_META.length);
    expect(desk.host.querySelector('a[href="#accruals"]')).not.toBeNull();
    expect(desk.host.querySelector('a[href="/desk/research"]')).not.toBeNull();
    // the research record's measurement beside a definition: across members and inside sectors
    const measured = desk.host.querySelector('[data-measured="earningsYield"]')!.textContent;
    expect(measured).toContain("84 month ends from Oct 31, 2019 to Sep 30, 2026: +0.016 (t +0.96)");
    expect(measured).toContain("Inside sectors, each member ranked among its own sector's members on the measure and on the return: +0.007 (t +0.53).");
    expect(measured).toContain("Measured as net income TTM / market cap.");
    expect(measured).not.toContain("members a month have a value");
    expect(measured).not.toContain("The literature expects");
    expect(desk.host.querySelector('[data-measured="peRatio"]')!.textContent).toContain("Measured as earnings yield");
    // an entry of the second test: its coverage, and the sign fixed before the run
    const piotroski = desk.host.querySelector('[data-measured="fScore"]')!.textContent;
    expect(piotroski).toContain("84 month ends from Oct 31, 2019 to Sep 30, 2026: −0.012 (t −1.12). About 233 members a month have a value.");
    expect(piotroski).toContain("on the measure and on the return: −0.006 (t −0.58).");
    expect(piotroski).toContain("The literature expects a positive relation; the sign was written down before the measurement ran.");
    expect(desk.host.querySelector('[data-measured="netDebtToEbitda"]')!.textContent).toContain("The literature expects a negative relation");
    expect(desk.host.querySelectorAll("[data-inside-sectors]")).toHaveLength(FACTOR_META.length);
    expect(desk.host.textContent).not.toContain("Not measured on its own.");
    expect(desk.host.querySelector('[data-measured="grossProfitability"] a[href="/desk/research#quality"]')).not.toBeNull();
    const note = desk.host.querySelector("[data-measured-note]")!.textContent;
    expect(note).toContain("factor tests (Nov 16, 2026 and Dec 6, 2026) ranked the members by 73 public measures each month.");
    expect(note).toContain("2 reached a t of 2 in size from October 2019, where chance alone gives about 3.7. Ranked inside sectors, none of the 73 did.");

    const input = desk.host.querySelector<HTMLInputElement>('input[type="search"]')!;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setValue.call(input, "Piotroski");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await waitUntil(() => desk!.host.querySelectorAll(".desk-factor-entry").length === 1);
    expect(desk.host.querySelector("#fScore")).not.toBeNull();
    expect(desk.host.querySelector("#accruals")).toBeNull();
  });

  it("redirects the classic handbook route", async () => {
    desk = await mountDesk("admin", "/analytics/methodology", "Volatility before direction.", true);
    expect(desk.host.querySelectorAll(".desk-handbook-section")).toHaveLength(8);
  });

  it("opens both Library cards in the desk", async () => {
    desk = await mountDesk("admin", "/desk/research/library", "Research · methods, full records and tools");
    expect(desk.host.querySelector('a[href="/desk/research/library/volatility-handbook"]')).not.toBeNull();
    expect(desk.host.querySelector('a[href="/desk/research/library/factors"]')).not.toBeNull();
    expect(desk.host.querySelector('a[href="/analytics/methodology"]')).toBeNull();
    expect(desk.host.querySelector('a[href="/wiki"]')).toBeNull();
  });
});
