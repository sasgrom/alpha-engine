// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "../../desk-test-harness";
import { methodLibrary } from "../../method-library";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// the owner's mounts; the member's are in Methods.none.test.tsx (the desk keeps a query's answer between mounts)

const LEDE = "Every published method read on a company's own statements and price";
const text = (host: HTMLElement, selector: string) => host.querySelector(selector)?.textContent ?? "";
const type = (input: HTMLInputElement, value: string) => {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setValue.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

describe("the method library page", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("shows every method with its lines, the levels of the day and what our tests found", async () => {
    desk = await mountDesk("admin", "/desk/research/library/methods", LEDE);
    const host = desk.host;
    const all = methodLibrary();
    expect(text(host, "h1")).toBe("Method library");
    expect([...host.querySelectorAll("[data-method]")].map((node) => node.getAttribute("data-method"))).toEqual(all.map((group) => group.key));
    expect([...host.querySelectorAll(".desk-method-index a")].map((node) => node.getAttribute("href"))).toEqual(all.map((group) => `#${group.key}`));
    expect(host.querySelectorAll("tr[data-entry]")).toHaveLength(all.reduce((sum, group) => sum + group.entries.length, 0));
    // the red flags' levels and tests come from the profile file, in the card's own words
    await waitUntil(() => host.querySelector('[data-our-test="flags"] details') !== null);
    expect(desk.calls).toContain("desk.profileTests");
    expect(text(host, 'tr[data-entry="flag-mscore"] [data-rule]')).toBe("raised above −1.78");
    expect(text(host, 'tr[data-entry="flag-dnoa"] [data-rule]')).toBe("raised in the highest tenth of 882 companies, from +21.4%");
    expect(text(host, 'tr[data-entry="flag-mscore"] [data-test]')).toBe("S&P 500 +0.02 · Russell 1000 +0.06no use shown");
    const flags = text(host, '[data-our-test="flags"]');
    expect(flags).toContain("Tested on our data, November 2019 to December 2026, in the owner's $10M portfolio rule: each index without the members a sign flags");
    expect(flags).toContain("Flagged by two or more statement signs:");
    expect(flags).toContain("The levels in the table are those of Dec 4, 2026.");
    expect(host.querySelectorAll("[data-test-detail]")).toHaveLength(6);
    expect(text(host, '[data-test-detail="mscore"]')).toContain("S&P 500: without the flagged members");
    // the quality score's test
    expect(text(host, '[data-our-test="tilt"]')).toContain("holding each sector's higher-scored half made");
    // a group without a test of ours has no such block, and says what stands behind it
    expect(host.querySelector('[data-method="business-economics"] [data-our-test]')).toBeNull();
    expect(text(host, '[data-method="business-economics"] [data-record]')).toContain("no test of ours stands behind them");
    // business economics keeps the card's headings
    expect([...host.querySelectorAll('[data-method="business-economics"] tr.desk-method-section')].map((node) => node.textContent)).toEqual([
      "Return on equity, and where it comes from", "Return on the capital in the business", "Reinvestment and growth", "Cash", "Working capital, in days",
    ]);
    // AAII's figures carry the note on how they were made; a record that quotes none does not
    expect(host.querySelector('[data-method="graham"] [data-aaii]')).not.toBeNull();
    expect(host.querySelector('[data-method="fundsmith"] [data-aaii]')).toBeNull();
    // a card's phrase stands as a line of its own here
    expect(text(host, '[data-method="fundsmith"] .desk-method-source')).toBe("The measures of its yearly letter (figures of the letter for 2025)");
    // what a source asks that the data cannot answer
    expect(text(host, '[data-method="lynch"] [data-unread]')).toContain("The share of the stock that institutions hold");
    expect(text(host, '[data-method="lynch"] [data-unread]')).toContain("the Insiders card on the company page");
    // sources open outside, the desk's own places inside
    expect(host.querySelector('[data-method="piotroski"] [data-sources] a[target="_blank"]')).not.toBeNull();
    expect(host.querySelector('[data-method="red-flags"] [data-shown] a[href="/desk/screener?ref=avoid"]')).not.toBeNull();
    expect(host.querySelector('tr[data-entry="screen-magic"] a[href="/desk/screener?ref=magic"]')).not.toBeNull();
    expect(host.querySelector('tr[data-entry="factor-accruals"] a[href="/desk/research/library/factors#accruals"]')).not.toBeNull();
    // the owner reads what the page does not do
    await waitUntil(() => host.querySelector(".desk-devnotes") !== null);
    expect(text(host, ".desk-devnotes")).toContain("The library holds what a company card or a reference screen runs.");
  });

  it("is reached from the Library, and searched by a measure, a rule or an author", async () => {
    desk = await mountDesk("admin", "/desk/research/library", "Research · methods, full records and tools");
    expect(desk.host.querySelector('a[href="/desk/research/library/methods"]')).not.toBeNull();
    desk.unmount();
    desk = await mountDesk("admin", "/desk/research/library/methods", LEDE);
    const host = desk.host;
    const total = methodLibrary().reduce((sum, group) => sum + group.entries.length, 0);
    expect(text(host, ".desk-factor-search > span:last-child")).toBe(`${total} of ${total} entries`);
    const input = host.querySelector<HTMLInputElement>(".desk-factor-search input")!;
    type(input, "owner earnings");
    expect([...host.querySelectorAll("[data-method]")].map((node) => node.getAttribute("data-method"))).toEqual(["business-economics", "reference-screens"]);
    expect([...host.querySelectorAll("tr[data-entry]")].map((node) => node.getAttribute("data-entry"))).toEqual(["economics-ownerEarnings", "screen-buffett"]);
    expect(text(host, ".desk-factor-search > span:last-child")).toBe(`2 of ${total} entries`);
    type(input, "nothing-matches-this");
    expect(host.querySelector("[data-method]")).toBeNull();
    expect(text(host, ".desk-empty")).toContain("No method matches “nothing-matches-this”.");
  });

  it("opens at a line's anchor and marks it", async () => {
    desk = await mountDesk("admin", "/desk/research/library/methods#piotroski-margin", LEDE);
    expect(desk.host.querySelector("#piotroski-margin")!.className).toBe("is-target");
    expect(desk.host.querySelectorAll(".is-target")).toHaveLength(1);
  });
});

describe("the method library in the one search", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("finds a method from anywhere on the desk and opens the library at it", async () => {
    desk = await mountDesk("admin");
    const host = desk.host;
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
    });
    type(host.querySelector<HTMLInputElement>("[cmdk-input]")!, "piotroski");
    await waitUntil(() => [...host.querySelectorAll("[cmdk-group-heading]")].some((heading) => heading.textContent === "Methods"), 3000);
    const item = [...host.querySelectorAll("[cmdk-item]")].find((node) => node.textContent?.includes("Piotroski's F-score"));
    expect(item?.textContent).toContain("Method library");
    await act(async () => { (item as HTMLElement).click(); });
    await waitUntil(() => host.querySelector("#piotroski") !== null, 3000);
    expect(host.querySelector("#piotroski")!.className).toContain("is-target");
  });
});
