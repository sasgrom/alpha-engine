// @vitest-environment jsdom
import { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the forecast script where it cannot be taken at its word", () => {
  let desk: MountedDesk | null = null;
  // the query cache is the file's, so this state has a file of its own
  beforeAll(() => { DESK_DATA.forecast = "apart"; });
  afterAll(() => { DESK_DATA.forecast = "full"; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("says what a wide gap to the analysts' figure usually is, and that an unguided quarter cannot know it", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    expect(desk.host.querySelector("[data-forecast-apart]")!.textContent).toBe(
      "Far from the analystsThe script's revenue stands 36% below the analysts' figure. A gap this wide usually comes from a merger, a spin-off or another measure of revenue, none of which the script can know: it reads the company's own earlier quarters, and the company has said nothing of this quarter that the script reads.",
    );
    expect(desk.host.querySelector('[data-forecast-build="revenue"] tbody tr')!.getAttribute("data-forecast-start")).toBe("record");
  });

  it("gives no margin, net income or EPS where net income is not a share of the revenue", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    const tiles = [...desk.host.querySelectorAll("[data-forecast-tiles] > *")].map((tile) => tile.textContent ?? "");
    expect(tiles[2]).toBe("Net income to common—No estimate: net income stood above the revenue itself in 3 of the last 8 quarters");
    expect(tiles[3]).toContain("Diluted EPS, as reported—");
    const button = [...desk.host.querySelectorAll("#forecast-script button")].find((node) => node.textContent === "Net margin")!;
    act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(desk.host.querySelector('[data-forecast-build="margin"]')).toBeNull();
    expect(desk.host.querySelector("[data-forecast-unstable]")!.textContent).toBe(
      "No margin estimate: net income stood above the revenue itself in 3 of this company's last 8 reported quarters, so it is not a share of its revenue. The script gives no margin, net income or EPS until 8 quarters pass without one.",
    );
  });
});
