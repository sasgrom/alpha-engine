// @vitest-environment jsdom
import { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { ForecastLine, ForecastStated } from "@contracts/desk-forecast-script";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { FORECAST_SCRIPT, FORECAST_SCRIPT_LINES } from "./forecast-script-fixture";
import { figureOptions, lineNote, statedSays, withoutLine } from "./pages/company/ForecastScript";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const said = (over: Partial<ForecastStated>): ForecastStated => ({
  kind: "gq", class: "gq:landed", inUse: true, classInUse: true, mid: 0.475, low: 0.47, high: 0.48, givenOn: "2026-10-30", revenue: 122.42e9, margin: 0.475,
  landing: -0.003, landings: 8, value: 0.472, ...over,
});
const cells = (row: Element) => [...row.children].map((cell) => cell.textContent);
const pick = (desk: MountedDesk, label: string) => {
  const button = [...desk.host.querySelectorAll("#forecast-script button")].find((node) => node.textContent === label);
  if (!button) throw new Error(`no button ${label}`);
  act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
};
const tile = (desk: MountedDesk, label: string) => {
  const node = [...desk.host.querySelectorAll("[data-forecast-tiles] .desk-kpi")].find((item) => item.querySelector(".desk-kpi-label")?.textContent === label);
  return [".desk-kpi-value", ".desk-kpi-delta", ".desk-kpi-note"].map((part) => node?.querySelector(part)?.textContent ?? null);
};

describe("the forecast script's gross and operating margin (set-up ib2, section 17)", () => {
  let desk: MountedDesk | null = null;
  // the query cache is the file's, so this state has a file of its own
  beforeAll(() => { DESK_DATA.forecast = "lines"; });
  afterAll(() => { DESK_DATA.forecast = "full"; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("says what a statement of the gross or operating margin gives for the quarter", () => {
    expect(statedSays(said({}))).toBe("47.0% to 48.0% of revenue, given Oct 30, 2026");
    // a release that states the kind more than once is read at the middle of what it states
    expect(statedSays(said({ margin: 0.471 }))).toBe("47.0% to 48.0% of revenue, given Oct 30, 2026, read at 47.1%, the middle of what the release states");
    // operating income in dollars, as a share of the revenue the estimate starts from
    expect(statedSays(said({ kind: "oi", mid: 40e9, low: 39e9, high: 41e9, dollars: 40e9, margin: 0.32674 }))).toBe(
      "$39.00B to $41.00B of operating income, given Oct 30, 2026: 32.7% of the $122.42B the revenue estimate starts from",
    );
    expect(statedSays(said({ kind: "ob", mid: 40e9, low: null, high: null, dollars: 40e9, margin: 0.32674 }))).toBe(
      "$40.00B of operating income on the company's own basis, given Oct 30, 2026: 32.7% of the $122.42B the revenue estimate starts from",
    );
    // a year at its last quarter: the year's line less what its three quarters reported
    const year = { mid: 0.3, low: null, high: null, year: 135e9, reported: 100e9, yearRevenue: 450e9, margin: 0.2859 };
    expect(statedSays(said({ kind: "oy", ...year }))).toBe(
      "30.0% of the year's revenue, given Oct 30, 2026: operating income $135.00B on $450.00B of revenue (its three quarters reported and the $122.42B the revenue estimate starts from); its three quarters reported $100.00B; left for this quarter: $35.00B, 28.6% of that start",
    );
    expect(statedSays(said({ kind: "oz", ...year, mid: 135e9, low: 130e9, high: 140e9 }))).toBe(
      "$130.00B to $140.00B of operating income for the year, given Oct 30, 2026; its three quarters reported $100.00B; left for this quarter: $35.00B, 28.6% of the $122.42B the revenue estimate starts from",
    );
    // a change in points on the base quarter it names, or on the year before (section 18)
    const ago = { kind: "gc" as const, mid: 0.0065, low: 0.004, high: 0.009, change: 0.0065, base: "ago" as const, baseEnd: "2025-09-27", baseMargin: 0.46, margin: 0.4665 };
    expect(statedSays(said(ago))).toBe("+0.4 pts to +0.9 pts of gross margin against the year-ago quarter's 46.0% (ended Sep 27, 2025), given Oct 30, 2026: 46.7% of revenue");
    expect(statedSays(said({ ...ago, kind: "od", mid: -0.005, low: null, high: null, change: -0.005, base: "before", margin: 0.455 }))).toBe(
      "−0.5 pts of operating margin on the company's own basis against the quarter before's 46.0% (ended Sep 27, 2025), given Oct 30, 2026: 45.5% of revenue",
    );
    // a release that states the change more than once is read at the middle of what it states
    expect(statedSays(said({ ...ago, mid: 0.006, low: null, high: null, change: 0.008 }))).toBe(
      "+0.6 pts of gross margin against the year-ago quarter's 46.0% (ended Sep 27, 2025), given Oct 30, 2026, read at +0.8 pts, the middle of what the release states: 46.7% of revenue",
    );
    expect(statedSays(said({ kind: "ox", ...year, mid: 0.01, change: 0.01, base: "year", baseEnd: "2025-09-27", baseMargin: 0.29 }))).toBe(
      "+1.0 pts of operating margin for the year against the year before's 29.0%, given Oct 30, 2026: operating income $135.00B on $450.00B of revenue (its three quarters reported and the $122.42B the revenue estimate starts from); its three quarters reported $100.00B; left for this quarter: $35.00B, 28.6% of that start",
    );
  });

  it("says why a line has no estimate, and offers the two margins only from a build that holds them", () => {
    const live = FORECAST_SCRIPT_LINES.live!;
    const gross = live.grossMargin as ForecastLine;
    expect(lineNote(FORECAST_SCRIPT_LINES, live, "gross")).toBe("Year-ago quarter: 46.0%");
    expect(lineNote(FORECAST_SCRIPT_LINES, { ...live, grossMargin: { ...gross, estimate: null, unstable: 2 } }, "gross")).toBe(
      "No estimate: gross profit stood beyond the revenue itself in 2 of the last 8 quarters",
    );
    // the quarter before is known from its release, which holds neither line
    const released = { ...live, previous: { ...live.previous, from: "release" as const, grossMargin: null }, grossMargin: { ...gross, record: null, start: null, startKind: null, estimate: null, statements: [] } };
    expect(withoutLine(FORECAST_SCRIPT_LINES, released, "gross")).toBe(false);
    expect(lineNote(FORECAST_SCRIPT_LINES, released, "gross")).toBe("No estimate: the quarter before is known from its release, which gives no such line");
    // a company whose standard holds no operating income
    const none = { ...live, previous: { ...live.previous, operatingMargin: null }, operatingMargin: { ...(live.operatingMargin as ForecastLine), record: null, start: null, startKind: null, estimate: null, yearAgo: null, statements: [] } };
    const bare = { ...FORECAST_SCRIPT_LINES, history: { ...FORECAST_SCRIPT_LINES.history, om: { ...FORECAST_SCRIPT_LINES.history.om!, record: null, past: [] } } };
    expect(withoutLine(bare, none, "operating")).toBe(true);
    expect(lineNote(bare, none, "operating")).toBe("The standard holds no operating income of this company");
    expect(figureOptions(live).map((option) => option.label)).toEqual(["Revenue", "Gross margin", "Operating margin", "Net margin", "EPS against the analysts"]);
    expect(figureOptions(FORECAST_SCRIPT.live!).map((option) => option.label)).toEqual(["Revenue", "Net margin", "EPS against the analysts"]);
  });

  it("shows gross profit and operating income in dollars beside net income", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-tiles]") !== null);
    expect(desk.host.querySelector("[data-forecast-tiles]")!.className).toBe("desk-kpis");
    expect(tile(desk, "Gross profit")).toEqual(["$58.70B", "47.0% of revenue", "Year-ago quarter: 46.0%"]);
    expect(tile(desk, "Operating income")).toEqual(["$39.72B", "31.8% of revenue", "Year-ago quarter: 30.0%"]);
  });

  it("starts the gross margin from the margin the company stated, moved by its usual landing, and carries it to gross profit", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    pick(desk, "Gross margin");
    const build = [...desk.host.querySelectorAll('[data-forecast-build="gross"] tbody tr')];
    expect(build[0].getAttribute("data-forecast-start")).toBe("gross margin");
    expect(cells(build[0])).toEqual([
      "Start: the gross margin the company stated for the quarterThe margin it gives for the quarter, moved by where this company has usually landed against it",
      "47.0% to 48.0% of revenue, given Oct 30, 2026; usual landing −0.3 pts over 8 earlier quarters: 47.2% of revenue",
      "—", "—", "47.2%",
      "statedthe landing is trained",
    ]);
    expect(cells(build[8])).toEqual(["Estimate", "47.0% of revenue: gross profit $58.70B", "47.0%", ""]);
    expect(desk.host.querySelector('[data-forecast-record="gross"]')!.textContent).toBe(
      "40 quarters since Sep 24, 2016: the record missed by 1.1 pts on average, the start by 0.8 pts, the script by 0.8 pts; half of the script's misses were within 0.6 pts. The script was closer than the record in 60% of the 30 quarters where they differ. In a word: closer than the record. Gross profit, as the margin estimate on the revenue estimate, missed by 0.8 pts of revenue (the record: 1.1 pts).",
    );
    const past = [...desk.host.querySelectorAll('[data-forecast-past="gross"] tbody tr')];
    expect(past.map(cells)).toEqual([
      ["Sep 26, 2026", "Oct 30, 2026", "46.0%", "46.8% s", "46.8%", "47.2%", "0.4 pts"],
      ["Jun 27, 2026", "Jul 31, 2026", "46.0%", "46.0%", "46.0%", "46.5%", "0.5 pts"],
    ]);
    expect(past[0].children[3].getAttribute("title")).toBe("The gross margin the company stated for the quarter, with the usual landing");
    expect(desk.host.querySelector("[data-forecast-marks]")!.textContent).toBe(
      "s: the start was what the company stated of its gross margin (the quarter's, the year's less what its quarters reported, or the quarter's on its own basis).",
    );
  });

  it("shows what the company said of its operating income beside the record's start, and why it is not the start", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    pick(desk, "Operating margin");
    const build = [...desk.host.querySelectorAll('[data-forecast-build="operating"] tbody tr')];
    expect(build[0].getAttribute("data-forecast-start")).toBe("record");
    expect(cells(build[8])).toEqual(["Estimate", "31.8% of revenue: operating income $39.72B", "31.8%", ""]);
    const also = [...desk.host.querySelectorAll("[data-forecast-stated-kind]")];
    expect(also.map((node) => node.getAttribute("data-forecast-stated-kind"))).toEqual(["ob"]);
    expect(also[0].textContent).toBe(
      "$40.00B of operating income on the company's own basis, given Oct 30, 2026: 32.7% of the $122.42B the revenue estimate starts from; 1 of the 4 earlier landings a usual landing needs. Not the start: statements of this kind have not passed the judgement of the set-up (section 17).",
    );
    expect(desk.host.querySelector('[data-forecast-record="operating"]')!.textContent).toContain(
      "Operating income, as the margin estimate on the revenue estimate, missed by 1.1 pts of revenue (the record: 1.2 pts).",
    );
  });
});
