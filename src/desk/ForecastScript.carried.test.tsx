// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the forecast script of a company with no record of its own that says nothing of the quarter", () => {
  let desk: MountedDesk | null = null;
  // the query cache is the file's, so this state has a file of its own
  beforeAll(() => { DESK_DATA.forecast = "carried"; });
  afterAll(() => { DESK_DATA.forecast = "full"; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("carries the quarter before's growth on, and names it", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    const start = desk.host.querySelector('[data-forecast-build="revenue"] tbody tr')!;
    expect(start.getAttribute("data-forecast-start")).toBe("quarter before");
    expect([...start.children].map((cell) => cell.textContent)).toEqual([
      "Start: the quarter before, carried onNo record of the company's own: that needs 20 earlier quarters holding the figures it reads",
      "The quarter before, to Sep 26, 2026: +8.3% on its year-ago quarter, taken for this quarter's growth. The figure a reader would write down; where both stand, a company's own record is only a little closer than it.",
      "—", "—", "+8.3%",
      "carried on",
    ]);
  });

  it("shows how far the carried estimates landed, marked as carried", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector('[data-forecast-past="revenue"]') !== null);
    expect(desk.host.querySelector('[data-forecast-record="revenue"]')!.textContent).toBe(
      "No record of its own yet: that needs 20 earlier quarters of this company. Its last 2 estimates started from the quarter before carried on and missed the reported revenue by 2.5% on average.",
    );
    const past = [...desk.host.querySelectorAll('[data-forecast-past="revenue"] tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent));
    expect(past.map((row) => row[3])).toEqual(["$116.82B c", "$92.23B c"]);
    expect(desk.host.textContent).toContain("c: no record of the company's own yet, the start was the quarter before's figure carried on");
  });
});
