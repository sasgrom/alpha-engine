// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, " ").trim() ?? "";

/** The alternate debt file "text" (src/desk/debt-fixture.ts): Microsoft's table read from its debt note (rule rf4). */
describe("debt and refinancing: a table read from the text of the debt note", () => {
  let desk: MountedDesk | null = null;
  beforeAll(() => { DESK_DATA.debtAlternate = "text"; });
  afterAll(() => { DESK_DATA.debtAlternate = false; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("names the reading, the model and the check", async () => {
    desk = await mountDesk("admin", "/desk/company/MSFT", "Debt and refinancing");
    const host = desk.host;
    await waitUntil(() => !!host.querySelector("[data-debt-due]"));
    expect(text(host.querySelector("[data-debt-due] h3"))).toBe("Principal due, from the 10-K of Jun 30, 2026 · read from its debt note");
    const years = [...host.querySelectorAll("[data-debt-due] li")].map((row) => text(row.querySelector(".desk-debt-value")));
    expect(years).toEqual(["$2.00B", "$3.50B", "$0", "$4.00B", "$2.50B", "$27.00B"]);
    expect(text(host.querySelector("[data-debt-due] p"))).toMatch(/^Filed Jul 30, 2026 · read from the text of its debt note; \$39\.00B in all\./);
    expect(text(host.querySelector("[data-debt-scope]"))).toBe("The 10-K prints its maturity table without tagging it, so Claude Haiku 5.5 read the table from the text, and code checked every figure against the line it quoted; the table holds $39.00B against debt of $40.00B at Jun 30, 2026.");
    expect(text(host.querySelector("[data-debt-note]"))).toMatch(/^Rules rf2 to rf4\./);
  }, 15_000);
});
