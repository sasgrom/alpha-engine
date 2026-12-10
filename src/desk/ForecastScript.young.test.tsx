// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the forecast script of a company too young for a record of its own", () => {
  let desk: MountedDesk | null = null;
  // the query cache is the file's, so this state has a file of its own
  beforeAll(() => { DESK_DATA.forecast = "young"; });
  afterAll(() => { DESK_DATA.forecast = "full"; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("starts from the year it stated, shared among the quarters left, as stated before four landings", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    const start = desk.host.querySelector('[data-forecast-build="revenue"] tbody tr')!;
    expect(start.getAttribute("data-forecast-start")).toBe("year alone");
    expect([...start.children].map((cell) => cell.textContent)).toEqual([
      "Start: the revenue the company stated for the yearThe figure it gives for the quarter, as stated",
      "$440.00B for the year, given Oct 30, 2026; 2 of its quarters reported: $200.00B; $240.00B left for 2 quarters, this one's share as a year earlier: $121.00B; 2 of the 4 earlier landings a usual landing needs",
      "—", "—", "+21.0%",
      "stated",
    ]);
    const tiles = [...desk.host.querySelectorAll("[data-forecast-tiles] > *")].map((tile) => tile.textContent ?? "");
    expect(tiles[1]).toContain("$121.00B");
    expect(tiles[1]).toContain("+21.0% on the year-ago quarter");
    // the year's growth with a quarter of the year still to come is never the start, and the page says so
    expect(desk.host.querySelector('[data-forecast-statement="yg"]')!.textContent).toBe(
      "+10.0% for the year, given Oct 30, 2026: $440.00B on the $400.00B of the year before; 2 of its quarters reported: $200.00B; $240.00B left for 2 quarters, this one's share as a year earlier: $121.00B; 2 of the 4 earlier landings a usual landing needs. Not the start: a year's stated growth with several quarters left has been no closer than the record.",
    );
  });

  it("shows how far its estimates landed, though it has no record of its own yet", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector('[data-forecast-past="revenue"]') !== null);
    expect(desk.host.querySelector('[data-forecast-record="revenue"]')!.textContent).toBe(
      "No record of its own yet: that needs 20 earlier quarters of this company. Its last 2 estimates started from what the company said and missed the reported revenue by 2.0% on average.",
    );
    const past = [...desk.host.querySelectorAll('[data-forecast-past="revenue"] tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent));
    // newest first; no record's figure, and "s" marks a start taken from a statement
    expect(past).toEqual([
      ["Sep 26, 2026", "Oct 30, 2026", "—", "$117.99B s", "$117.99B", "$114.50B", "3.0%"],
      ["Jun 27, 2026", "Jul 31, 2026", "—", "$94.10B s", "$94.10B", "$95.04B", "1.0%"],
    ]);
  });
});
