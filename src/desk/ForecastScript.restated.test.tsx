// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the forecast script after the company has shown another perimeter", () => {
  let desk: MountedDesk | null = null;
  // the query cache is the file's, so this state has a file of its own
  beforeAll(() => { DESK_DATA.forecast = "restated"; });
  afterAll(() => { DESK_DATA.forecast = "full"; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("takes the record's growth on the year-ago revenue as the last report restated it, and says so", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    const start = desk.host.querySelector('[data-forecast-build="revenue"] tbody tr')!;
    expect(start.getAttribute("data-forecast-start")).toBe("record");
    expect(start.hasAttribute("data-forecast-restated")).toBe(true);
    expect([...start.children].map((cell) => cell.textContent)).toEqual([
      "Start: the company's own recordFitted on its earlier quarters: its growth on the growth of the quarter before",
      "The quarter before, to Sep 26, 2026: +8.3% on its year-ago quarter. The last report restated its own year-ago quarter by −50.0%: another perimeter or measure. The record's growth, +5.1%, is taken on this quarter's year-ago revenue restated the same way: $50.00B, where $100.00B was filed",
      // the growth is like for like: against the year-ago quarter as filed it would read as a fall by half
      "—", "—", "+5.1%",
      "trained",
    ]);
    // the measures' call names the measure it is made from with its reading; on trial, it adds nothing
    const measures = desk.host.querySelector('[data-forecast-call="measures"]')!;
    expect([...measures.children].slice(1).map((cell) => cell.textContent)).toEqual([
      "Personal computers shipped worldwide, the quarter's first count +5.0%", "+1.2 pts", "—", "—", "on trialt 1.1 on 20 calls: not apart from chance",
    ]);
    const estimate = desk.host.querySelector("[data-forecast-estimate]")!;
    expect(estimate.textContent).toContain("+7.3% on the year-ago quarter as restated ($50.00B): $53.63B");
    expect(estimate.lastElementChild!.previousElementSibling!.textContent).toBe("+7.3%");
    const tiles = [...desk.host.querySelectorAll("[data-forecast-tiles] > *")].map((tile) => tile.textContent ?? "");
    expect(tiles[1]).toContain("$53.63B");
    expect(tiles[1]).toContain("+7.3% on the year-ago quarter as restated");
    expect(tiles[1]).toContain("Analysts: $54.00B (28)");
    expect(desk.host.querySelector("[data-forecast-apart]")).toBeNull();
  });
});
