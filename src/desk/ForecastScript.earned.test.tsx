// @vitest-environment jsdom
import { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { ForecastEarning } from "@contracts/desk-forecast-script";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { FORECAST_SCRIPT_EARNED } from "./forecast-script-fixture";
import { earningSays, epsCount } from "./pages/company/ForecastScript";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const earning = (over: Partial<ForecastEarning>): ForecastEarning => ({
  kind: "eq", class: "eq:landed", inUse: true, classInUse: true, eps: 2.62, mid: 2.62, low: 2.45, high: 2.79, givenOn: "2026-10-22", shares: 921e6, countOf: "2026-09-30",
  fig: 2.413e9, revenue: 6.25e9, margin: 0.3861, landing: 0.026, landings: 8, value: 0.4121, ...over,
});
const cells = (row: Element) => [...row.children].map((cell) => cell.textContent);
const pick = (desk: MountedDesk, label: string) => {
  const button = [...desk.host.querySelectorAll("#forecast-script button")].find((node) => node.textContent === label);
  if (!button) throw new Error(`no button ${label}`);
  act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
};

describe("the forecast script of a company that has stated its EPS", () => {
  let desk: MountedDesk | null = null;
  // the query cache is the file's, so this state has a file of its own
  beforeAll(() => { DESK_DATA.forecast = "earned"; });
  afterAll(() => { DESK_DATA.forecast = "full"; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("says what a statement of EPS gives for the quarter: the EPS on its share count, as a share of the revenue estimate's start", () => {
    expect(earningSays(earning({}))).toBe(
      "$2.45 to $2.79 a share, given Oct 22, 2026, on the 921.0M diluted shares of the quarter to Sep 30, 2026: $2.41B, 38.6% of the $6.25B the revenue estimate starts from",
    );
    // the company's own measure, stated as one figure, on a count above a billion
    expect(earningSays(earning({ kind: "ea", eps: 1.9, mid: 1.9, low: null, high: null, shares: 2.87e9, fig: 5.453e9, revenue: 16e9, margin: 0.3408 }))).toBe(
      "$1.90 a share on the company's own basis, given Oct 22, 2026, on the 2.87B diluted shares of the quarter to Sep 30, 2026: $5.45B, 34.1% of the $16.00B the revenue estimate starts from",
    );
    // a release that states the kind more than once is read at the middle of what it states
    expect(earningSays(earning({ eps: 1.88, mid: 1.9, low: 1.87, high: 1.93, fig: 1.731e9, margin: 0.277 }))).toBe(
      "$1.88, the middle of what the release states, a share, given Oct 22, 2026, on the 921.0M diluted shares of the quarter to Sep 30, 2026: $1.73B, 27.7% of the $6.25B the revenue estimate starts from",
    );
    // a year at its last quarter: what the year gives on the mean count, less what its three quarters reported earned
    const year = { kind: "ey" as const, eps: 3.3, mid: 3.3, low: 3.25, high: 3.35, givenOn: "2026-10-29", shares: 827.9e6, countOf: undefined, year: 2.732e9, reported: 2.105e9, fig: 627e6, revenue: 4.667e9, margin: 0.1344 };
    expect(earningSays(earning(year))).toBe(
      "$3.25 to $3.35 a share for the year, given Oct 29, 2026, on 827.9M diluted shares (the mean of its three quarters reported): $2.73B; those quarters earned $2.10B; left for this quarter: $627M, 13.4% of the $4.67B the revenue estimate starts from",
    );
    // a loss
    expect(earningSays(earning({ eps: -0.23, mid: -0.23, low: -0.36, high: -0.1, shares: 28.9e6, fig: -6.6e6, revenue: 268.7e6, margin: -0.0246 }))).toBe(
      "−$0.36 to −$0.10 a share, given Oct 22, 2026, on the 28.9M diluted shares of the quarter to Sep 30, 2026: −$6.6M, −2.5% of the $269M the revenue estimate starts from",
    );
  });

  it("says where a split came between a share count's report and the statement", () => {
    // the count was filed before a 10:1 split, the statement given after it
    expect(earningSays(earning({ shares: 9.21e9, sharesFiled: 921e6, eps: 0.262, mid: 0.262, low: 0.245, high: 0.279 }))).toBe(
      "$0.25 to $0.28 a share, given Oct 22, 2026, on the 9.21B diluted shares of the quarter to Sep 30, 2026 (921.0M as filed, brought to the share basis of the day the statement was given): $2.41B, 38.6% of the $6.25B the revenue estimate starts from",
    );
    // a year with a 1:2 reverse split inside it: each of the three counts on the statement's basis
    const year = { kind: "ey" as const, eps: 21.9, mid: 21.9, low: null, high: null, shares: 319e6, sharesFiled: 425.4e6, countOf: undefined, year: 6.986e9, reported: 6.2e9, fig: 786e6, revenue: 5.2e9, margin: 0.1512 };
    expect(earningSays(earning(year))).toBe(
      "$21.90 a share for the year, given Oct 22, 2026, on 319.0M diluted shares (the mean of its three quarters reported, each on the share basis of the day the statement was given; 425.4M as filed): $6.99B; those quarters earned $6.20B; left for this quarter: $786M, 15.1% of the $5.20B the revenue estimate starts from",
    );
  });

  it("says where a share count is implied by its quarter's net income and EPS", () => {
    expect(earningSays(earning({ countImplied: true }))).toBe(
      "$2.45 to $2.79 a share, given Oct 22, 2026, on the 921.0M diluted shares its net income and EPS imply for the quarter to Sep 30, 2026: $2.41B, 38.6% of the $6.25B the revenue estimate starts from",
    );
    const year = { kind: "ey" as const, eps: 21.9, mid: 21.9, low: null, high: null, shares: 319e6, countOf: undefined, countImplied: true, year: 6.986e9, reported: 6.2e9, fig: 786e6, revenue: 5.2e9, margin: 0.1512 };
    expect(earningSays(earning(year))).toBe(
      "$21.90 a share for the year, given Oct 22, 2026, on 319.0M diluted shares (the mean of its three quarters reported, a count implied by net income and EPS where the standard holds none): $6.99B; those quarters earned $6.20B; left for this quarter: $786M, 15.1% of the $5.20B the revenue estimate starts from",
    );
  });

  it("says which share count the EPS estimate stands on", async () => {
    const live = FORECAST_SCRIPT_EARNED.live!;
    expect(epsCount(live)).toBe("On 15.40B shares: the count of the quarter to Sep 26, 2026");
    // a split since the count's report, and a count older than the quarter last reported
    expect(epsCount({ ...live, shares: 94.41e6, sharesFiled: 9.441e6, sharesOf: "2019-12-29" })).toBe(
      "On 94.4M shares: the count of the quarter to Dec 29, 2019 (9.4M as filed, before a split since); the standard holds no later count",
    );
    // section 23: the standard holds no count of the quarter, its net income and EPS imply one
    expect(epsCount({ ...live, shares: 202.5e6, sharesOf: "2026-06-28", sharesImplied: true, previous: { ...live.previous, end: "2026-06-28" } })).toBe(
      "On 202.5M shares: the count implied by the net income and EPS of the quarter to Jun 28, 2026, of which the standard holds no count",
    );
    // a build that does not name the count's quarter, and a company without an EPS estimate
    expect(epsCount({ ...live, sharesOf: undefined })).toBeNull();
    expect(epsCount({ ...live, eps: null })).toBeNull();
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-tiles]") !== null);
    const tile = [...desk.host.querySelectorAll("[data-forecast-tiles] .desk-kpi")].find((node) => node.querySelector(".desk-kpi-label")?.textContent === "Diluted EPS, as reported");
    expect(tile?.querySelector(".desk-kpi-value")?.textContent).toBe("$2.08");
    expect(tile?.querySelector(".desk-kpi-delta")?.textContent).toBe("On 15.40B shares: the count of the quarter to Sep 26, 2026");
  });

  it("starts the margin from the EPS the company stated, moved by its usual landing, and carries it to net income", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    pick(desk, "Net margin");
    const build = [...desk.host.querySelectorAll('[data-forecast-build="margin"] tbody tr')];
    expect(build[0].getAttribute("data-forecast-start")).toBe("eps");
    expect(cells(build[0])).toEqual([
      "Start: the EPS the company stated for the quarterThe net income it gives, as a share of the revenue estimate's start, moved by where this company has usually landed against it",
      "$2.00 to $2.10 a share, given Oct 30, 2026, on the 15.40B diluted shares of the quarter to Sep 26, 2026: $31.57B, 25.8% of the $122.42B the revenue estimate starts from; usual landing +0.4 pts over 8 earlier quarters: 26.2% of revenue",
      "—", "—", "26.2%",
      "statedthe landing is trained",
    ]);
    expect(cells(build[8])).toEqual(["Estimate", "25.7% of revenue: net income $32.09B", "25.7%", ""]);
    // the EPS on the company's own basis is shown with what it gives, and why it is not the start
    const also = [...desk.host.querySelectorAll("[data-forecast-earning]")];
    expect(also.map((node) => node.getAttribute("data-forecast-earning"))).toEqual(["ea"]);
    expect(also[0].textContent).toBe(
      "$2.20 a share on the company's own basis, given Oct 30, 2026, on the 15.40B diluted shares of the quarter to Sep 26, 2026: $33.88B, 27.7% of the $122.42B the revenue estimate starts from; 2 of the 4 earlier landings a usual landing needs. Not the start: the company's own measure, before four landings say what it leaves out, has been no closer than the record.",
    );
  });

  it("gives the start a miss of its own in the margin's record, and marks the past quarters that started from a statement of EPS", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    pick(desk, "Net margin");
    expect(desk.host.querySelector('[data-forecast-record="margin"]')!.textContent).toContain("the record missed by 1.2 pts on average, the start by 0.9 pts, the script by 0.8 pts; half of the script's misses were within 0.6 pts.");
    const past = [...desk.host.querySelectorAll('[data-forecast-past="margin"] tbody tr')];
    expect(past.map(cells)).toEqual([
      ["Sep 26, 2026", "Oct 30, 2026", "24.0%", "25.2% s", "24.7%", "25.0%", "0.3 pts"],
      ["Jun 27, 2026", "Jul 31, 2026", "24.0%", "24.0%", "23.8%", "23.0%", "0.8 pts"],
    ]);
    expect(past.map((row) => row.children[3].getAttribute("title"))).toEqual(["The EPS stated for the quarter on the share count, with the usual landing", "The record"]);
    expect(desk.host.querySelector("[data-forecast-marks]")!.textContent).toBe(
      "s: the start was the EPS the company stated (the quarter's, the year's less what its quarters reported earned, or the quarter's on its own basis).",
    );
  });

  it("leaves revenue as it was: the guidance is its start", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    expect(desk.host.querySelector('[data-forecast-build="revenue"] tbody tr')!.getAttribute("data-forecast-start")).toBe("guidance");
    // nothing of the EPS is said on the revenue's tab
    expect(desk.host.querySelector("[data-forecast-earnings]")).toBeNull();
  });
});
