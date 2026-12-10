// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, " ").trim() ?? "";

/** The alternate debt file (src/desk/debt-fixture.ts): Microsoft's table from its notes (rule rf3), Nvidia without debt. */
describe("debt and refinancing: a table from the notes, and no debt", () => {
  let desk: MountedDesk | null = null;
  beforeAll(() => { DESK_DATA.debtAlternate = "notes"; });
  afterAll(() => { DESK_DATA.debtAlternate = false; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("builds the table from the notes a 10-K tags one by one, and says which were left out", async () => {
    desk = await mountDesk("admin", "/desk/company/MSFT", "Debt and refinancing");
    const host = desk.host;
    await waitUntil(() => !!host.querySelector("[data-debt-due]"));
    expect(text(host.querySelector("[data-debt-due] h3"))).toBe("Principal due, from the 10-K of Jun 30, 2026 · 5 notes");
    const years = [...host.querySelectorAll("[data-debt-due] li")].map((row) => [text(row.querySelector(".desk-debt-year")), text(row.querySelector(".desk-debt-value"))]);
    expect(years).toEqual([["to Jun 2027", "$3.00B"], ["to Jun 2028", "$1.50B"], ["to Jun 2029", "$2.50B"], ["to Jun 2030", "$4.00B"], ["to Jun 2031", "$0"], ["after Jun 2031", "$20.00B"]]);
    expect(text(host.querySelector("[data-debt-due] p"))).toMatch(/^Filed Jul 30, 2026 · its notes one by one, as the company tagged them; \$31\.00B in all\./);
    expect(text(host.querySelector("[data-debt-scope]"))).toBe("The 10-K tags no maturity table, so each note stands in the year it matures: its tagged maturity date, else the date or year its name gives (\"Notes due 2027\"); the notes so placed hold $31.00B of $40.00B of debt at Jun 30, 2026; a note whose tags do not settle its year is left out.");
  }, 15_000);

  it("says a company without debt has nothing coming due", async () => {
    desk = await mountDesk("admin", "/desk/company/NVDA", "Debt and refinancing");
    const host = desk.host;
    await waitUntil(() => !!host.querySelector("[data-debt-none]"));
    expect(text(host.querySelector("[data-debt-none]"))).toBe("No debt at Oct 25, 2026, the last quarter reported: nothing comes due and there is nothing to refinance.");
    expect(host.querySelector("[data-debt-due-none]")).toBeNull();
    expect(host.querySelector(".desk-debt-figures")).toBeNull();
  }, 15_000);
});
