// @vitest-environment jsdom
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { ForecastStatement } from "@contracts/desk-forecast-script";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { statementSays } from "./pages/company/ForecastScript";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const statement = (over: Partial<ForecastStatement>): ForecastStatement => ({
  kind: "qg", place: "qg", class: "qg:stated", inUse: true, mid: 0.065, low: 0.06, high: 0.07, givenOn: "2026-10-30", fig: 106.5e9, growth: 0.063, landing: null, landings: 0, value: 106.5e9, ...over,
});

describe("the forecast script of a company that has stated its year", () => {
  let desk: MountedDesk | null = null;
  // the query cache is the file's, so this state has a file of its own
  beforeAll(() => { DESK_DATA.forecast = "said"; });
  afterAll(() => { DESK_DATA.forecast = "full"; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("says what a statement gives for the quarter: a growth on its base, a year less what is reported of it", () => {
    expect(statementSays(statement({ base: "ago", baseValue: 100e9 }))).toBe("+6.0% to +7.0% over the year-ago quarter ($100.00B), given Oct 30, 2026: $106.50B");
    // a base the last report restated, and growth on the quarter before
    expect(statementSays(statement({ base: "ago", baseValue: 50e9, carry: -0.6931, low: null, high: null, fig: 53.25e9 }))).toBe(
      "+6.5% over the year-ago quarter as the last report restated it ($50.00B), given Oct 30, 2026: $53.25B",
    );
    expect(statementSays(statement({ base: "before", baseValue: 114.5e9, mid: -0.175, low: null, high: null, fig: 94.46e9 }))).toBe("−17.5% over the quarter before ($114.50B), given Oct 30, 2026: $94.46B");
    // the year's last quarter: what is left of the year is the quarter
    const year = { kind: "yd" as const, place: "yd:last", mid: 430e9, low: 428e9, high: 432e9, year: 430e9, reported: 312e9, shared: 100e9, fig: 118e9, after: 0 };
    expect(statementSays(statement(year))).toBe("$428.00B to $432.00B for the year, given Oct 30, 2026; its three quarters reported: $312.00B; left for this quarter: $118.00B");
    // an earlier quarter: what is left is shared among the quarters left as a year earlier
    expect(statementSays(statement({ ...year, place: "yd:earlier", low: null, high: null, mid: 440e9, year: 440e9, reported: 200e9, shared: 198.35e9, fig: 121e9, after: 1 }))).toBe(
      "$440.00B for the year, given Oct 30, 2026; 2 of its quarters reported: $200.00B; $240.00B left for 2 quarters, this one's share as a year earlier: $121.00B",
    );
    expect(statementSays(statement({ ...year, kind: "yg", place: "yg:earlier", mid: 0.1, low: null, high: null, year: 440e9, prior: 400e9, reported: 0, shared: 400e9, fig: 110e9, after: 3 }))).toBe(
      "+10.0% for the year, given Oct 30, 2026: $440.00B on the $400.00B of the year before; none of its quarters reported yet; $440.00B left for 4 quarters, this one's share as a year earlier: $110.00B",
    );
  });

  it("starts from the year the company stated, less the quarters reported, moved by its usual landing", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    const start = desk.host.querySelector('[data-forecast-build="revenue"] tbody tr')!;
    expect(start.getAttribute("data-forecast-start")).toBe("year");
    expect([...start.children].map((cell) => cell.textContent)).toEqual([
      "Start: the revenue the company stated for the yearThe figure it gives for the quarter, moved by where this company has usually landed against it",
      "$428.00B to $432.00B for the year, given Oct 30, 2026; its three quarters reported: $312.00B; left for this quarter: $118.00B; usual landing +1.0% over 9 earlier quarters: $119.19B",
      "—", "—", "+19.2%",
      "statedthe landing is trained",
    ]);
    expect(desk.host.querySelector("[data-forecast-estimate]")!.textContent).toContain("+21.6% on the year-ago quarter: $121.59B");
    // the year's growth gives the same quarter: shown with its figure, and why it is not the start
    const also = [...desk.host.querySelectorAll("[data-forecast-statement]")];
    expect(also.map((node) => node.getAttribute("data-forecast-statement"))).toEqual(["yg"]);
    expect(also[0].textContent).toBe(
      "+7.0% to +8.0% for the year, given Oct 30, 2026: $430.00B on the $400.00B of the year before; its three quarters reported: $312.00B; left for this quarter: $118.00B; usual landing +1.2% over 9 earlier quarters: $119.42B. Not the start: a more direct statement is.",
    );
  });

  it("gives the start a miss of its own in the record, and marks the past quarters that started from a statement", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector('[data-forecast-past="revenue"]') !== null);
    // no quarter started from guidance in dollars, six from another statement: the start's miss is still said
    expect(desk.host.querySelector('[data-forecast-record="revenue"]')!.textContent).toContain("the record missed the reported revenue by 6.0% on average, the start by 3.0%, the script by 2.5%");
    const past = [...desk.host.querySelectorAll('[data-forecast-past="revenue"] tbody tr')];
    expect(past.map((row) => row.children[3].textContent)).toEqual(["$113.36B s", "$90.41B"]);
    expect(past.map((row) => row.children[3].getAttribute("title"))).toEqual(["The growth stated for the quarter, as stated", "The record"]);
    expect(desk.host.querySelector("[data-forecast-marks]")!.textContent).toBe("s: the start was another statement of the company's (the quarter's growth, or the year less its quarters reported).");
  });
});
