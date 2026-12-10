// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("desk view for a member", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("colors the market map by the last report's move, without the option readings", async () => {
    desk = await mountDesk("user", "/desk/markets", "Market map");
    const select = desk.host.querySelector("select[aria-label='Color by']") as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toEqual(["return", "reaction"]);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "reaction");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(desk.host.querySelector("[aria-label^='Color scale from a 10% fall']")).not.toBeNull();
    expect(desk.calls).not.toContain("desk.optionMarket");
  });

  it("hides the owner's pages and finds companies from Ctrl+K", async () => {
    desk = await mountDesk("user");
    const host = desk.host;
    // a member has no research section and never sees build notes, but the fund flows are open to everyone
    expect([...host.querySelectorAll(".desk-nav a")].map((link) => link.textContent)).toEqual(["Today", "Markets", "Bonds", "News", "Screener", "Flows", "Watchlist", "Portfolio"]);
    expect(host.querySelector(".desk-devnotes")).toBeNull();
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
    });
    const input = host.querySelector<HTMLInputElement>("[cmdk-input]");
    expect(input).not.toBeNull();
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setValue.call(input, "micro");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await waitUntil(() => (host.querySelector("[cmdk-item]")?.textContent ?? "").includes("MSFT"), 3000);
    expect([...host.querySelectorAll("[cmdk-group-heading]")].map((heading) => heading.textContent)).toContain("Companies");
    // owner instruments are not offered to members
    act(() => {
      setValue.call(input, "database");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(host.textContent).not.toContain("Database browser");
    // the factor wiki's definitions are everyone's; the research record's results are not offered to a member
    act(() => {
      setValue.call(input, "accruals");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await waitUntil(() => [...host.querySelectorAll("[cmdk-group-heading]")].some((heading) => heading.textContent === "Definitions"), 3000);
    expect(host.textContent).toContain("Accruals (NI−CFO)/Assets");
    act(() => {
      setValue.call(input, "13F");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect([...host.querySelectorAll("[cmdk-group-heading]")].map((heading) => heading.textContent)).not.toContain("Measured");
  });

  it("shows a member the filed statements and the splits and dividends, but not the guidance reading", async () => {
    desk = await mountDesk("user", "/desk/company/AAPL", "Splits and dividends");
    await waitUntil(() => desk!.host.textContent?.includes("Dividends, last 12 months") ?? false);
    expect(desk.host.textContent).toContain("Financial statements");
    // guidance is the owner's and the reviewers' research: no card, and no request for it
    expect(desk.host.textContent).not.toContain("Guidance and what was reported");
    expect(desk.calls).not.toContain("desk.companyGuidance");
    // the release reading's candidates wait for the owner's review: no section, and no request for them
    expect(desk.host.textContent).not.toContain("Release reading: candidates for review");
    expect(desk.calls).not.toContain("desk.companyCandidates");
    // the forecast script is the owner's: no card, and no request for it
    expect(desk.host.textContent).not.toContain("Forecast script");
    expect(desk.calls).not.toContain("desk.companyForecastScript");
    // what the options priced for the reports is option data: no request for it
    expect(desk.calls).not.toContain("desk.companyEarningsMoves");
    expect(desk.host.textContent).not.toContain("Against what the options priced");
    // nor for the implied-volatility history
    expect(desk.calls).not.toContain("desk.companyOptionHistory");
    expect(desk.host.textContent).not.toContain("Implied volatility");
    // the earnings history is closes and filing times: a member sees it
    await waitUntil(() => desk!.host.textContent?.includes("Reports measured") ?? false);
    expect(desk.calls).toContain("desk.companyEarningsHistory");
    // without the analysts' consensus, which the server leaves out for a member
    expect(desk.host.textContent).not.toContain("Beat the consensus");
  });

  it("sends a member who opens the guidance record to the Today page, without asking the server for it", async () => {
    desk = await mountDesk("user", "/desk/research/guidance");
    expect(desk.host.querySelector("[data-guidance-changes]")).toBeNull();
    expect(desk.host.textContent).not.toContain("Changes of guidance");
    expect(desk.calls).not.toContain("desk.guidanceMarket");
  });

  it("opens the fund-flow page for a member, without the owner's build notes", async () => {
    desk = await mountDesk("user", "/desk/flows?view=reading", "Most bought");
    expect(desk.calls).toContain("desk.flowsOverview");
    expect(desk.host.textContent).toContain("In Q2 2026, 3 funds bought");
    expect(desk.host.querySelector(".desk-devnotes")).toBeNull();
    // the research record is the owner's and the NDA reviewers'
    expect(desk.host.textContent).not.toContain("Institutional accumulation (13F)");
  });
});
