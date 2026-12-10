// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the forecast script of a company in its first guided quarters", () => {
  let desk: MountedDesk | null = null;
  // the query cache is the file's, so this state has a file of its own
  beforeAll(() => { DESK_DATA.forecast = "alone"; });
  afterAll(() => { DESK_DATA.forecast = "full"; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("starts from the stated midpoint and says how many landings a usual landing still needs", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    const start = desk.host.querySelector('[data-forecast-build="revenue"] tbody tr')!;
    expect(start.getAttribute("data-forecast-start")).toBe("guidance alone");
    expect([...start.children].map((cell) => cell.textContent)).toEqual([
      "Start: the company's guidanceIts midpoint as stated",
      "$120.00B given Oct 30, 2026; 2 of the 4 earlier landings a usual landing needs",
      "—", "—", "+20.0%",
      // a stated figure: nothing of it is trained yet
      "stated",
    ]);
    expect(desk.host.querySelector("[data-forecast-estimate]")!.textContent).toContain("+22.4% on the year-ago quarter: $122.42B");
  });
});
