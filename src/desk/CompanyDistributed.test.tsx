// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one marks Apple in the Screener's file.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, SNAPSHOT, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { economicsStatements } from "./economics-fixture";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// DESK_DATA.distributed: the Screener's file says Apple's price was adjusted by 1.25 on 3 August 2026, a fifth of its
// value handed to its shareholders, inside the four quarters to September 2026.
const WHY = "20% of the company's value went to its shareholders by Aug 3, 2026 (a spin-off or a special distribution), and the last four quarters reach back before it";

describe("a company that has distributed a business, on the Screener and on its own page", () => {
  let desk: MountedDesk | null = null;
  const company = (ticker: string) => SNAPSHOT.companies.find((row) => row.ticker === ticker)!;
  const kept = { ...company("AAPL") };
  beforeAll(() => {
    DESK_DATA.distributed = true;
    Object.assign(company("AAPL"), { marketCap: 4000, close: 40 });
  });
  afterAll(() => {
    DESK_DATA.distributed = false;
    Object.assign(company("AAPL"), kept);
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.statements = null;
  });

  const headers = () => [...desk!.host.querySelectorAll("thead th")].map((cell) => cell.textContent?.trim());
  const rowOf = (ticker: string) => [...desk!.host.querySelectorAll("tbody tr")].find((row) => row.querySelector(".desk-ticker")?.textContent?.startsWith(ticker)) as HTMLTableRowElement;
  const cells = (ticker: string) => Object.fromEntries([...rowOf(ticker).querySelectorAll("td")].map((cell, index) => [headers()[index], cell.textContent?.trim()]));
  const card = (title: string) => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === title)!;

  it("shows no P/E on the Screener and marks the quarter", async () => {
    desk = await mountDesk("user", "/desk/screener?view=fundamentals", "3 of 3 companies");
    await waitUntil(() => (rowOf("AAPL").textContent ?? "").includes("Sep 2026"));
    // earnings per share are what the statements say; the price is not set against them
    expect(cells("AAPL")).toMatchObject({ "P/E": "—", EPS: "5.00", Quarter: "Sep 2026 †" });
    expect(rowOf("AAPL").querySelector(`[title="No P/E: ${WHY}"]`)).toBeTruthy();
    expect(rowOf("AAPL").querySelector("[data-distributed]")!.getAttribute("title")).toBe("20% of the company's value went to its shareholders by Aug 3, 2026: no figure sets the price against these four quarters");
    // a company without the mark is as before
    expect(cells("NVDA").Quarter).toBe("Oct 2026");
  });

  it("leaves the analysis columns set against the price blank and says why under the table", async () => {
    desk = await mountDesk("user", "/desk/screener?view=analysis", "3 of 3 companies");
    await waitUntil(() => (rowOf("AAPL").textContent ?? "").includes("7 of 8"));
    expect(cells("AAPL")).toMatchObject({ "Profit / price": "—", "EV / EBIT": "—", "Ret. on capital": "—", "Magic rank": "—", "P/E to growth": "—", Graham: "3 of 6", ROE: "142%", "F-score": "9 of 9", Quarter: "Sep 2026 †" });
    expect(desk.host.querySelector("[data-analysis-note]")!.textContent).toContain("† beside a quarter: the company has distributed a tenth of its value or more");
  });

  it("says so in the company page's head, and forms neither the P/E nor the cards set against the price", async () => {
    DESK_DATA.statements = economicsStatements();
    desk = await mountDesk("admin", "/desk/company/AAPL", "What the price assumes");
    await waitUntil(() => desk!.host.querySelector("[data-distributed]") !== null && !!card("What the price assumes")?.querySelector("[data-priced-unread]"));
    const badge = desk.host.querySelector("[data-distributed]")!;
    expect(badge.textContent?.trim()).toBe("Distributed 20% of its value Aug 3, 2026");
    expect(badge.getAttribute("title")).toContain("20% of the company's value went to its shareholders by Aug 3, 2026");
    expect(badge.getAttribute("title")).toContain("are not formed until four quarters end after that day");
    expect(desk.host.querySelector(`[title="No P/E: ${WHY}"]`)).toBeTruthy();
    expect(card("What the price assumes").querySelector("[data-priced-unread]")!.textContent).toBe(`Not read for this company: ${WHY}.`);
    // the rule sets: Graham's line and Lynch's two lines on the P/E and Greenblatt's three lines are not read and say why
    // in their hover; Graham's current ratio is read.
    // The fixture's balance sheet (December 2025) is older than the day, so the two lines read at it are not read either.
    await waitUntil(() => (card("Investors' rule sets")?.textContent ?? "").includes("Graham"));
    const sets = card("Investors' rule sets");
    expect(sets.querySelectorAll(`[title="Not read: ${WHY}"]`)).toHaveLength(6);
    expect(sets.querySelectorAll("[title$='after the last balance sheet']")).toHaveLength(2);
    expect(sets.textContent).toContain("4 of the 5 read pass");
    expect(sets.textContent).toContain("1.60×");
  });
});
