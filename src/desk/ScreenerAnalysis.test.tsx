// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const headers = () => [...desk!.host.querySelectorAll("thead th")].map((cell) => cell.textContent?.trim());
const rowOf = (ticker: string) => [...desk!.host.querySelectorAll("tbody tr")].find((row) => row.querySelector(".desk-ticker")?.textContent?.startsWith(ticker)) as HTMLTableRowElement;
const cells = (ticker: string) => Object.fromEntries([...rowOf(ticker).querySelectorAll("td")].map((cell, index) => [headers()[index], cell.textContent?.trim()]));
const tickers = () => [...desk!.host.querySelectorAll("tbody tr .desk-ticker")].map((node) => node.textContent?.replace("Research", "").trim());
const choose = (select: HTMLSelectElement, value: string) => {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
};
const text = (selector: string) => desk!.host.querySelector(selector)?.textContent?.replace(/\s+/g, " ").trim() ?? null;
const references = () => desk!.host.querySelector('select[aria-label="Reference screens"]') as HTMLSelectElement;
const banner = () => desk!.host.querySelector(".desk-screen-reference");

describe("the Screener's analysis view", () => {
  it("shows the company page's cards as columns, read at one close", async () => {
    desk = await mountDesk("user", "/desk/screener?view=analysis", "3 of 3 companies");
    await waitUntil(() => (rowOf("AAPL").textContent ?? "").includes("7 of 8"));
    expect(headers()).toEqual([
      "Company", "Sector", "Price", "Market value", "Red flags", "Quality", "Buffett", "ROE", "ROIC", "Op. margin", "Cash conv.", "P/B", "Profit / price",
      "EV / EBIT", "Ret. on capital", "Magic rank", "F-score", "Graham", "EPS growth", "P/E to growth", "Est. rating", "Refinancing", "Quarter",
    ]);
    expect(desk.host.querySelector("[aria-label='Columns'] [aria-pressed=true]")?.textContent).toBe("Analysis");
    // the fixture's row of Apple: no sign raised of the five read, a quality score of 0.667, seven of Buffett's eight rules;
    // a rate of 100% and more is written whole, as on the cards
    expect(cells("AAPL")).toMatchObject({
      "Red flags": "0", Quality: "67", Buffett: "7 of 8", ROE: "142%", ROIC: "52.0%", "Op. margin": "33.0%", "Cash conv.": "103%", "P/B": "44.8", "Profit / price": "27.0%",
      "EV / EBIT": "31.9×", "Ret. on capital": "282%", "Magic rank": "1", "F-score": "9 of 9", Graham: "3 of 7", "EPS growth": "9.8%", "P/E to growth": "3.98×", Quarter: "Sep 2026",
    });
    expect(rowOf("AAPL").querySelector("[title='28th of 161 in the sector']")).toBeTruthy();
    expect(rowOf("AAPL").querySelector("[title^='The three stacked'][title$='3 of 3']")).toBeTruthy();
    // Nvidia: two of the three signs read are raised, and what a card does not form stays blank
    expect(cells("NVDA")).toMatchObject({
      "Red flags": "2 of 3", Quality: "—", Buffett: "1 of 6", ROE: "−12.0%", ROIC: "—", "Op. margin": "−5.0%", "Cash conv.": "—", "P/B": "14.6", "Profit / price": "−10.0%",
      "EV / EBIT": "—", "Ret. on capital": "−14.0%", "Magic rank": "2", "F-score": "4 of 7", Graham: "1 of 6", "EPS growth": "—", "P/E to growth": "—",
    });
    expect(rowOf("NVDA").querySelector("[title='Raised: earnings manipulation score, asset growth · 3 of 5 read']")).toBeTruthy();
    expect(rowOf("NVDA").querySelector("[title='2 of 9 not read']")?.textContent).toBe("4 of 7");
    // a company the analysis file has no row for
    expect(cells("MSFT")).toMatchObject({ "Red flags": "—", Quality: "—", Buffett: "—", ROE: "—", "Magic rank": "—", "F-score": "—", Graham: "—" });
    const note = text("[data-analysis-note]")!;
    expect(note).toContain("at the close of Friday, November 20, 2026, with the 10-year Treasury yield at 4.50% (Nov 19, 2026)");
    expect(note).toContain("Descriptions, not signals");
  });

  it("sorts and filters by an analysis column", async () => {
    desk = await mountDesk("user", "/desk/screener?view=analysis&sort=magicRank", "3 of 3 companies");
    await waitUntil(() => (rowOf("AAPL").textContent ?? "").includes("7 of 8"));
    // rank 1, rank 2, then the company without a rank
    expect(tickers()).toEqual(["AAPL", "NVDA", "MSFT"]);
    desk.unmount();
    // a return on equity above zero: Apple's 142%; Nvidia's is negative and Microsoft has none
    desk = await mountDesk("user", "/desk/screener?view=analysis&f=roe:0:", "1 of 3 companies");
    expect(tickers()).toEqual(["AAPL"]);
  });
});

describe("the Screener's reference screens", () => {
  it("lists the seven screens with their member counts and opens one on the analysis columns", async () => {
    desk = await mountDesk("user", "/desk/screener", "3 of 3 companies");
    await waitUntil(() => references().textContent?.includes("Magic formula (2)") ?? false);
    expect([...references().options].map((option) => option.textContent)).toEqual([
      "Reference screens…", "Magic formula (2)", "Acquirer's Multiple (1)", "High F-score among the cheapest fifth (0)", "Graham's enterprising list (0)",
      "P/E at half the growth rate (0)", "Buffett's three rules stacked (1)", "Avoid list: two or more warning signs (1)",
    ]);
    expect(banner()).toBeNull();
    choose(references(), "avoid");
    await waitUntil(() => desk!.host.textContent?.includes("1 of 3 companies") ?? false);
    expect(tickers()).toEqual(["NVDA"]);
    expect(desk.host.querySelector("[aria-label='Columns'] [aria-pressed=true]")?.textContent).toBe("Analysis");
    expect(banner()!.textContent).toContain("Avoid list: two or more warning signs");
    expect(banner()!.textContent).toContain("1 of the 2 companies the rule can be read for, at the close of Friday, November 20, 2026");
    // leaving the screen brings every company back and keeps the columns
    choose(references(), "");
    await waitUntil(() => desk!.host.textContent?.includes("3 of 3 companies") ?? false);
    expect(banner()).toBeNull();
    expect(desk.host.querySelector("[aria-label='Columns'] [aria-pressed=true]")?.textContent).toBe("Analysis");
  });

  it("writes the rule, the record of the rule and the screen's own record from its first logged close", async () => {
    desk = await mountDesk("user", "/desk/screener?view=analysis&ref=magic", "2 of 3 companies");
    expect(tickers().sort()).toEqual(["AAPL", "NVDA"]);
    expect(text("[data-reference-rule]")).toContain("Greenblatt: the best 30 places of the two ranks added");
    expect(text("[data-reference-published]")).toMatch(/^Record of the rule\. /);
    const record = text("[data-reference-record]")!;
    expect(record).toContain("From here on. From the close of Nov 18, 2026 to Nov 20, 2026 (3 closes; formed monthly at equal weight, dividends included, no costs)");
    expect(record).toContain("the screen +3.1%, every company we hold at equal weight +1.2% and at market-value weight +2.0%.");
    expect(record).toContain("far too short to say anything");
    expect(banner()!.textContent).toContain("A reference display, not a signal");
  });

  it("carries our own test for the avoid list and the fifth's cut for Piotroski's screen", async () => {
    desk = await mountDesk("user", "/desk/screener?view=analysis&ref=avoid", "1 of 3 companies");
    expect(text("[data-reference-published]")).toContain("Our test a1 (the owner's $10M account without the flagged members, from November 2019)");
    expect(text("[data-reference-record]")).toContain("the screen −2.5%");
    desk.unmount();
    desk = await mountDesk("user", "/desk/screener?view=analysis&ref=piotroski", "0 of 3 companies");
    expect(text("[data-reference-rule]")).toContain("The fifth starts at a book-to-market of 0.71.");
    // a screen no company has passed has held nothing: no return is written for it
    const record = text("[data-reference-record]")!;
    expect(record).toContain("no company has passed the screen at its one formation, so it has held nothing; every company we hold at equal weight +1.2% and at market-value weight +2.0%.");
    expect(record).not.toContain("the screen +0.0%");
    expect(tickers()).toEqual([]);
  });

  it("ignores a screen the address names that does not exist", async () => {
    desk = await mountDesk("user", "/desk/screener?ref=momentum", "3 of 3 companies");
    expect(banner()).toBeNull();
    expect(references().value).toBe("");
  });
});
