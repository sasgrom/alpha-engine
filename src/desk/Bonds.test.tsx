// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, " ").trim() ?? "";

describe("the bonds view", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("shows the curve on three days, the slopes, breakevens, credit by rating and federal finances", async () => {
    desk = await mountDesk("admin", "/desk/bonds", "Treasury yield curve");
    const host = desk.host;
    await waitUntil(() => !!host.querySelector("[data-curve-table]"));
    expect(desk.calls).toContain("desk.bonds");
    expect([...host.querySelectorAll("nav a")].map((link) => link.textContent)).toContain("Bonds");
    const curveRows = [...host.querySelectorAll("[data-curve-table] tbody tr")].map((row) => text(row.querySelector("td")));
    expect(curveRows).toEqual(["Dec 8, 2026", "Nov 6, 2026", "Dec 8, 2025", "Change since a month before", "Change since a year before"]);
    expect(host.querySelectorAll("[data-curve-table] thead th")).toHaveLength(12);
    expect(host.querySelectorAll("svg [data-curve]")).toHaveLength(3);
    expect([...host.querySelectorAll("[data-slope]")].map((node) => node.getAttribute("data-slope"))).toEqual(["T10Y2Y", "T10Y3M"]);
    expect(text(host.querySelector("[data-slope=T10Y3M]"))).toMatch(/^10-year less 3-month: Below zero since .+ \(\d[\d,]* days\); below zero on 100% of the days since Jan 2, 2024\.$/);
    expect([...host.querySelectorAll("[data-breakevens] tbody tr")].map((row) => text(row.querySelector("td")))).toEqual(["5 years", "10 years", "30 years"]);
    expect(host.querySelectorAll("[data-rating-yields] tbody tr")).toHaveLength(9);
    expect(text(host.querySelector("[data-rating=BAMLH0A3HYCEY] td"))).toBe("CCC and below");
    const deficit = host.querySelector("[data-bond-measure=DEFICIT_12M]");
    expect(text(deficit?.querySelector("td:nth-child(3)"))).toBe("Oct 2026");
    expect(text(deficit?.querySelector("td:nth-child(2)"))).toMatch(/^−\$[\d,]+ bn$/);
    expect(text(host.querySelector("[data-bond-measure=A091RC1Q027SBEA] td:nth-child(3)"))).toBe("Q3 2026");
    expect(text(host.querySelector("[data-bond-measure=FYFSD] td:nth-child(3)"))).toBe("FY 2026");
    expect(text(host.querySelector("[data-bond-measure=MORTGAGE30US] .desk-bonds-rank"))).toMatch(/^above \d+% of weeks since 2024$/);
    expect(text(host)).toContain("Rule bd1.");
  }, 15_000);

  it("sets each series' latest Treasury auction against the auctions before it and charts the picked series", async () => {
    desk = await mountDesk("user", "/desk/bonds", "Treasury auctions");
    const host = desk.host;
    await waitUntil(() => !!host.querySelector("[data-auctions] tbody tr"));
    expect([...host.querySelectorAll("[data-auctions] tbody tr")].map((row) => row.getAttribute("data-auction"))).toEqual(["Bill:13-Week", "Note:10-Year", "Bond:30-Year", "FRN:2-Year"]);
    const cells = (id: string) => [...host.querySelectorAll(`[data-auction="${id}"] td`)];
    const ten = cells("Note:10-Year");
    expect(text(ten[0])).toBe("10-year note reopening");
    expect(text(ten[1])).toBe("Dec 8, 2026");
    expect([...ten[2].querySelectorAll("span")].map(text)).toEqual(["4.000%", "−0.040"]);
    expect([...ten[3].querySelectorAll("span")].map(text)).toEqual(["2.65", "+0.09"]);
    expect(text(ten[4])).toBe("64.0%+2.2 pt");
    expect(text(ten[5])).toBe("14.0%±0.0 pt");
    expect(text(ten[6])).toBe("$42.0 bn");
    expect(text(cells("FRN:2-Year")[2].querySelector("span"))).toBe("0.100%");
    // every 13-week bill reopens a 26-week one: no tag on bills
    expect(text(cells("Bill:13-Week")[0])).toBe("13-week bill");
    expect(host.querySelector("[data-auction=\"Note:10-Year\"]")?.className).toBe("is-picked");
    expect(host.querySelector("[data-auction-charts]")?.getAttribute("data-auction-charts")).toBe("Note:10-Year");
    expect(text(host.querySelector("[data-auctions-announced]"))).toBe("Announced, not yet held: Dec 10, 2026 29-year 11-month bond (reopening), $22.0 bn");
    await act(async () => {
      (host.querySelector("[data-auction=\"Bond:30-Year\"] button") as HTMLButtonElement).click();
    });
    await waitUntil(() => host.querySelector("[data-auction-charts]")?.getAttribute("data-auction-charts") === "Bond:30-Year");
    expect(text(host.querySelector("[data-auction-charts] h3"))).toBe("30-year bond: bid-to-cover at each auction since 2024");
    const recent = [...host.querySelectorAll("[data-auction-recent] tbody tr")].map((row) => [...row.querySelectorAll("td")].map(text));
    expect(recent).toHaveLength(8);
    expect(recent[0]).toEqual(["Nov 12, 2026", "30-Year", "4.050%", "2.55", "62.0%", "13.0%"]);
    expect(recent[1]).toEqual(["Oct 12, 2026", "29-Year 11-Month, reopening", "4.020%", expect.any(String), expect.any(String), expect.any(String)]);
    expect(host.querySelector("[data-auction=\"Bond:30-Year\"] button")?.getAttribute("aria-pressed")).toBe("true");
    expect(text(host)).toContain("Rule ta1.");
  }, 15_000);

  it("prices the calculator's bond at par on its coupon and finds the yield of a price typed in", async () => {
    desk = await mountDesk("user", "/desk/bonds", "Bond calculator");
    const host = desk.host;
    await waitUntil(() => !!host.querySelector("[data-bond-results]"));
    const result = (label: string) => text([...host.querySelectorAll("[data-bond-results] > div")].find((node) => node.querySelector("span")?.textContent === label)?.querySelector("strong"));
    const coupon = (host.querySelector("input[name=coupon]") as HTMLInputElement).value;
    expect(result("Yield to maturity")).toBe(`${Number(coupon).toFixed(3)}%`);
    expect(result("Price")).toBe("$1,000.00");
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      const coupons = host.querySelector("input[name=coupon]") as HTMLInputElement;
      setValue.call(coupons, "5");
      coupons.dispatchEvent(new Event("input", { bubbles: true }));
      const years = host.querySelector("input[name=years]") as HTMLInputElement;
      setValue.call(years, "5");
      years.dispatchEvent(new Event("input", { bubbles: true }));
      const price = host.querySelector("input[name=price]") as HTMLInputElement;
      setValue.call(price, "900");
      price.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => {
      [...host.querySelectorAll("button")].find((button) => button.textContent === "Once a year")!.click();
    });
    await waitUntil(() => result("Yield to maturity") === "7.470%");
    expect(result("Current yield")).toBe("5.556%");
    await act(async () => {
      [...host.querySelectorAll("button")].find((button) => button.textContent === "Price from yield")!.click();
    });
    await act(async () => {
      const ytm = host.querySelector("input[name=ytm]") as HTMLInputElement;
      setValue.call(ytm, "6");
      ytm.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await waitUntil(() => result("Price") === "$957.88");
  }, 15_000);
});
