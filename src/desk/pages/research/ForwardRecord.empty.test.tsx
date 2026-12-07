// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "../../desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
beforeEach(() => {
  DESK_DATA.forwardEmpty = true;
});
afterEach(() => {
  desk?.unmount();
  desk = null;
  DESK_DATA.forwardEmpty = false;
});

describe("the forward record before a report has landed", () => {
  it("shows the counts, the reports due and no figure", async () => {
    desk = await mountDesk("admin", "/desk/research/forward-record", "How the forecasts did");
    await waitUntil(() => !!desk!.host.querySelector("[data-forward-empty]"));
    const kpis = [...desk.host.querySelectorAll("[data-forward-counts] .desk-kpi")].map((kpi) => `${kpi.querySelector(".desk-kpi-label")?.textContent}: ${kpi.querySelector(".desk-kpi-value")?.textContent}`);
    expect(kpis).toEqual(["Forecasts on record: 1,398", "Reports landed: 0", "Still open: 414", "Kept out: 159", "Standing: Too early to read"]);
    expect(desk.host.querySelector("[data-forward-empty]")?.textContent).toBe("No report has landed since the rule was written. The first are due: AAPL Dec 22, NVDA Dec 23.");
    expect(desk.host.querySelector("[data-forward-units]")).toBeNull();
    expect(desk.host.querySelector("[data-forward-account-empty]")?.textContent).toContain("It has no day yet.");
    expect(desk.host.querySelector("[data-forward-account-chart]")).toBeNull();
    expect(desk.host.querySelector("[data-forward-bins]")).toBeNull();
    expect(desk.host.querySelector("[data-forward-landed]")).toBeNull();
    expect(desk.host.textContent).toContain("150 forecasts a report behind.");
  });
});
