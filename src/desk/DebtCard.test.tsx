// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, " ").trim() ?? "";
const cell = (host: Element, id: string) => text(host.querySelector(`[data-debt=${id}] td.num`));

describe("debt and refinancing (rules rf1, rf2 and rf3)", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("shows the company's maturities, rate paid, estimated rating and the cost of refinancing two years", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Debt and refinancing");
    const host = desk.host;
    await waitUntil(() => !!host.querySelector("[data-debt-due]"));
    expect(desk.calls).toContain("desk.companyDebt");
    const years = [...host.querySelectorAll("[data-debt-due] li")].map((row) => [text(row.querySelector(".desk-debt-year")), text(row.querySelector(".desk-debt-value"))]);
    expect(years).toEqual([["to Sep 2027", "$9.99B"], ["to Sep 2028", "$9.30B"], ["to Sep 2029", "$5.17B"], ["to Sep 2030", "$4.96B"], ["to Sep 2031", "$3.75B"], ["after Sep 2031", "$45.51B"]]);
    expect(host.querySelectorAll("[data-debt-due] .desk-debt-bar.is-refinanced")).toHaveLength(2);
    expect(cell(host, "rate-paid")).toBe("3.84%");
    expect(cell(host, "coverage")).toBe("52.70×");
    expect(cell(host, "rating")).toBe("AAA");
    expect(text(host.querySelector("[data-debt=rating] .desk-debt-how"))).toBe("Damodaran's large firms (market value $5B or more): 8.50× and above");
    expect(cell(host, "yield")).toBe("5.03%");
    expect(cell(host, "due-two")).toBe("$19.29B");
    expect(cell(host, "added")).toBe("+$230M");
    expect(cell(host, "share")).toBe("0.1%");
    expect(text(host.querySelector("[data-debt-score]"))).toBe("Estimated rating: AAA · refinancing two years: +$230M a year, 0.1% of operating income");
    expect(text(host.querySelector("[data-debt-lease]"))).toMatch(/^Interest expense includes interest on finance leases: \$400M in the fiscal year to Sep 26, 2026 \(10-K\)\./);
    expect(host.querySelector("[data-debt-apart]")).toBeNull();
    expect(text(host.querySelector("[data-debt-note]"))).toMatch(/^Rules rf2 and rf3\./);
    expect(host.querySelector("[data-debt-scope]")).toBeNull();
  }, 15_000);

  it("reads the table the 10-K tags only for its senior notes, and says so", async () => {
    desk = await mountDesk("admin", "/desk/company/MSFT", "Debt and refinancing");
    const host = desk.host;
    await waitUntil(() => !!host.querySelector("[data-debt-due]"));
    expect(text(host.querySelector("[data-debt-due] h3"))).toBe("Principal due, from the 10-K of Jun 30, 2026 · senior notes");
    const years = [...host.querySelectorAll("[data-debt-due] li")].map((row) => text(row.querySelector(".desk-debt-value")));
    expect(years).toEqual(["$3.00B", "$2.50B", "$0", "$4.00B", "$1.50B", "$27.00B"]);
    expect(text(host.querySelector("[data-debt-scope]"))).toBe("The 10-K tags its table only for senior notes: $38.00B of $40.00B of debt at Jun 30, 2026; read from the filing's own XBRL, as SEC's companyfacts leave such tables out.");
  }, 15_000);

  it("says why a company has no table and no rating", async () => {
    desk = await mountDesk("admin", "/desk/company/NVDA", "Debt and refinancing");
    const host = desk.host;
    await waitUntil(() => !!host.querySelector("[data-debt-due-none]"));
    expect(text(host.querySelector("[data-debt-due-none] p"))).toBe("No maturity table: the latest 10-K (balance sheet of 2026-01-25) tags no maturity table; the newest is of 2019-01-27.");
    expect(cell(host, "rating")).toBe("not formed");
    expect(text(host.querySelector("[data-debt=rating] .desk-debt-how"))).toBe("the standard fundamentals hold no interest expense for all of the last four quarters");
    expect(host.querySelector("[data-debt-score]")).toBeNull();
  }, 15_000);

  it("adds the estimated rating and the refinancing burden to the Screener's analysis view", async () => {
    desk = await mountDesk("admin", "/desk/screener?view=analysis", "Est. rating");
    const host = desk.host;
    const rowOf = (ticker: string) => [...host.querySelectorAll("tbody tr")].find((row) => row.querySelector(".desk-ticker")?.textContent?.startsWith(ticker));
    await waitUntil(() => text(rowOf("AAPL")).includes("AAA"));
    expect(desk.calls).toContain("desk.debtSummary");
    const headers = [...host.querySelectorAll("thead th")].map((th) => text(th));
    expect(headers).toEqual(expect.arrayContaining(["Est. rating", "Refinancing"]));
    const ratingAt = headers.indexOf("Est. rating");
    const row = rowOf("AAPL")!;
    expect(text(row.children[ratingAt])).toBe("AAA");
    expect(text(row.children[ratingAt + 1])).toBe("0.1%");
  }, 15_000);

  it("weighs a list by estimated grade on the Portfolio page", async () => {
    desk = await mountDesk("admin", "/desk/portfolio?list=all", "Estimated credit");
    const host = desk.host;
    await waitUntil(() => !!host.querySelector("[data-credit]"));
    const grades = [...host.querySelectorAll("[data-credit] tbody tr")].map((row) => row.getAttribute("data-grade"));
    expect(grades).toEqual(["AAA", "AA", "A", "BBB", "BB", "B", "CCC and lower", "finance", "unread"]);
    expect(text(host.querySelector("[data-credit-strain]"))).toMatch(/^Below BBB: 0\.0% of the weight with a rating/);
    expect(text(host.querySelector("[data-holding=AAPL]"))).toContain("AAA");
  }, 15_000);
});
