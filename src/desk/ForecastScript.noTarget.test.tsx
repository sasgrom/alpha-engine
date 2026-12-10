// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the forecast script of a company without a target quarter", () => {
  let desk: MountedDesk | null = null;
  // the query cache is the file's, so this state has a file of its own
  beforeAll(() => { DESK_DATA.forecast = "noTarget"; });
  afterAll(() => { DESK_DATA.forecast = "full"; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("says which quarters the standard lacks instead of an estimate", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-script]") !== null);
    expect(desk.host.querySelector("[data-forecast-script]")!.textContent).toBe(
      "No target quarter: the standard fundamentals lack the newest quarter or the year-ago quarter of the next one (64 quarters to Sep 26, 2026).",
    );
    expect(desk.host.querySelector("[data-forecast-tiles]")).toBeNull();
    // no figure to choose without an estimate
    expect([...desk.host.querySelectorAll("#forecast-script button")].map((button) => button.textContent)).not.toContain("Net margin");
  });
});
