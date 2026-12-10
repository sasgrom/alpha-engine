// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { forecastMoney, forecastPoints } from "./pages/company/ForecastScript";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cells = (row: Element) => [...row.children].map((cell) => cell.textContent);
const rows = (desk: MountedDesk, selector: string) => [...desk.host.querySelectorAll(`${selector} tbody tr`)];
const pick = (desk: MountedDesk, label: string) => {
  const button = [...desk.host.querySelectorAll("#forecast-script button")].find((node) => node.textContent === label);
  if (!button) throw new Error(`no button ${label}`);
  act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
};

describe("the forecast script", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("writes amounts and points with their signs", () => {
    expect([forecastMoney(124.9e9), forecastMoney(-3.2e8), forecastMoney(45.3e6), forecastMoney(950), forecastMoney(null)]).toEqual(["$124.90B", "−$320M", "$45.3M", "$950", "—"]);
    expect([forecastPoints(0.127), forecastPoints(-0.004), forecastPoints(0.0001), forecastPoints(null)]).toEqual(["+12.7 pts", "−0.4 pts", "0.0 pts", "—"]);
  });

  it("gives the next quarter's figures beside the analysts' and builds revenue from the guidance and the weighted calls", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    expect(desk.calls).toContain("desk.companyForecastScript");
    const tiles = [...desk.host.querySelectorAll("[data-forecast-tiles] > *")].map((tile) => tile.textContent ?? "");
    expect(tiles).toHaveLength(4);
    expect(tiles[0]).toContain("Dec 26, 2026");
    expect(tiles[0]).toContain("In the quarter: read from what is public so far; report expected about Jan 29, 2027");
    expect(tiles[1]).toContain("$124.90B");
    expect(tiles[1]).toContain("+24.9% on the year-ago quarter");
    expect(tiles[1]).toContain("Analysts: $121.00B (28)");
    expect(tiles[2]).toContain("$31.85B");
    expect(tiles[2]).toContain("25.5% of revenue");
    expect(tiles[3]).toContain("$2.07");
    expect(tiles[3]).toContain("Analysts, on their own basis: $2.50 (30); the script on that basis $2.60");

    const build = rows(desk, '[data-forecast-build="revenue"]');
    // the start is the stated guidance moved by where this company has usually landed against it, in dollars
    expect(build[0].getAttribute("data-forecast-start")).toBe("guidance");
    expect(cells(build[0]).slice(1)).toEqual([
      "$120.00B given Oct 30, 2026; usual landing +2.0% over 30 earlier quarters: $122.42B", "—", "—", "+22.4%", "statedthe landing is trained",
    ]);
    // close to the analysts' figure: nothing is said about a gap
    expect(desk.host.querySelector("[data-forecast-apart]")).toBeNull();
    expect(build.slice(1, 8).map((row) => row.getAttribute("data-forecast-call"))).toEqual(["measures", "peers", "sector", "insiders", "short", "funds", "share"]);
    // a call that waits for its measure, a trained call, and calls on trial for each of the two reasons
    expect(cells(build[1]).slice(1)).toEqual(["Waiting for: Personal computers shipped worldwide, the quarter's first count", "—", "—", "—", "on trialt 1.1 on 20 calls: not apart from chance"]);
    expect(cells(build[2]).slice(1)).toEqual(["+3.0 pts at the median of 4 reports", "+2.5 pts", "0.80", "+2.0 pts", "trainedt 3.1 on 24 earlier calls"]);
    expect(cells(build[3]).slice(1)).toEqual(["Fewer than 5 reports of this quarter so far", "—", "—", "—", "on trialt 0.6 on 24 calls: not apart from chance"]);
    expect(cells(build[4]).slice(1)).toEqual(["0 buying, 2 selling since Oct 30, 2026", "−0.4 pts", "—", "—", "on trial5 of 8 earlier calls"]);
    expect(cells(build[5]).slice(1)).toEqual(["42.0% of the volume, to Dec 4, 2026", "+0.6 pts", "—", "—", "on trialt 0.4 on 13 calls: not apart from chance"]);
    expect(cells(build[6]).slice(1)).toEqual(["No reading", "—", "—", "—", "on trialt −0.2 on 30 calls: not apart from chance"]);
    // trained, yet the joint fit left it nothing beside the peers' call: weight 0 is said, and the row is muted
    expect(cells(build[7]).slice(1)).toEqual(["−3.1% against the market since Oct 30, 2026, to Dec 4, 2026", "−0.2 pts", "0.00", "0.0 pts", "trainedt 2.2 on 42 earlier calls"]);
    expect([build[2].className, build[7].className]).toEqual(["", "desk-ink-2"]);
    expect(cells(build[8])).toEqual(["Estimate", "+24.9% on the year-ago quarter: $124.90B", "+24.9%", ""]);
  });

  it("lists the outside measures with what is published so far, and the company's own record", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-measures]") !== null);
    expect(desk.host.querySelector("#forecast-script")!.textContent).toContain("Outside measures of this business: PC makers");
    const measures = rows(desk, "[data-forecast-measures]").map((row) => cells(row).slice(1));
    expect(measures).toEqual([
      ["revenue", "IDC and Gartner press releases", "11 days", "not yet published", "—", "skill +12%, closer in 60% of 30 quarters"],
      // a rate is read as a difference in points, never as growth
      ["earnings", "FRED DGS10", "the next day", "43 of 62 days", "−0.25 points", "fewer than 20 earlier quarters"],
    ]);
    expect(desk.host.querySelector("[data-forecast-left-out]")!.textContent).toBe("Left out: Phones activated by carriers. It is published after the company has reported.");
    expect(desk.host.querySelector('[data-forecast-record="revenue"]')!.textContent).toBe(
      "44 quarters since Dec 26, 2015: the record missed the reported revenue by 6.0% on average, the start by 3.0%, the script by 2.5%; half of the script's misses were within 1.8%. 1 quarter landed beyond the most a quarter counts (0.40 in log, about a half more or a third less: a merger, a spin-off or the like). The script was closer than the record in 75% of the 40 quarters where they differ. In a word: closer than the record.",
    );
    // newest first, in dollars; "g" marks a start taken from the guidance, with or without a usual landing
    const past = rows(desk, '[data-forecast-past="revenue"]');
    expect(past.map(cells)).toEqual([
      ["Sep 26, 2026", "Oct 30, 2026", "$115.65B", "$113.36B g", "$115.08B", "$114.50B", "0.5%"],
      ["Jun 27, 2026", "Jul 31, 2026", "$90.41B", "$94.10B g", "$94.57B", "$95.04B", "0.5%"],
    ]);
    expect(past.map((row) => row.children[3].getAttribute("title"))).toEqual(["Guidance times the usual landing", "The guidance midpoint as stated"]);
    // the letter is spelled out under the table, and only the letters the table shows
    expect(desk.host.querySelector("[data-forecast-marks]")!.textContent).toBe("g: the start was the company's guidance of the quarter.");
  });

  it("builds the margin from the record and carries it to net income", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    pick(desk, "Net margin");
    const build = rows(desk, '[data-forecast-build="margin"]');
    expect(build[0].getAttribute("data-forecast-start")).toBe("record");
    expect(cells(build[0])).toEqual([
      "Start: the company's own recordFitted on its earlier quarters: its margin on the margin of the quarter before and of the year-ago quarter",
      // what the fit reads: the newest reported quarter's margin and the year-ago quarter's
      "The quarter before, to Sep 26, 2026: 25.0% of revenue; the year-ago quarter: 24.0%", "—", "—", "26.0%", "trained",
    ]);
    // the measures' call says what it is made from: every measure of the book that has a reading
    expect(cells(build[1]).slice(1)).toEqual(["Ten-year Treasury yield, the quarter's average −0.25 points", "−0.5 pts", "1.00", "−0.5 pts", "trainedt 2.6 on 30 earlier calls"]);
    expect(cells(build[2]).slice(1)).toEqual(["Fewer than 2 reports of this quarter so far", "—", "—", "—", "on trial0 of 8 earlier calls"]);
    expect(cells(build[8])).toEqual(["Estimate", "25.5% of revenue: net income $31.85B", "25.5%", ""]);
    expect(desk.host.querySelector('[data-forecast-record="margin"]')!.textContent).toBe(
      "44 quarters since Dec 26, 2015: the record missed by 1.2 pts on average, the script by 1.1 pts; half of the script's misses were within 0.8 pts. The script was closer than the record in 55% of the 20 quarters where they differ. In a word: closer than the record. Net income, as the margin estimate on the revenue estimate, missed by 1.2 pts of revenue (the record: 1.3 pts).",
    );
    expect(rows(desk, '[data-forecast-past="margin"]').map(cells)).toEqual([["Sep 26, 2026", "Oct 30, 2026", "24.0%", "24.0%", "24.5%", "25.0%", "0.5 pts"]]);
  });

  it("sets the EPS against the analysts in dollars a share, with the record that lets the script move their figure", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    pick(desk, "EPS against the analysts");
    const build = rows(desk, '[data-forecast-build="surprise"]');
    expect(cells(build[0]).slice(2)).toEqual(["—", "—", "+$0.08", "trained"]);
    // the EPS call reads each measure's change from the quarter before, which the page does not carry: the names alone
    expect(cells(build[1])[1]).toBe("The change from the quarter before in: Ten-year Treasury yield, the quarter's average");
    expect(cells(build[2]).slice(1)).toEqual(["+$0.04 at the median of 4 reports", "+$0.02", "1.00", "+$0.02", "trainedt 2.4 on 20 earlier calls"]);
    expect(cells(build[8])).toEqual(["Estimate", "+$0.10 to the analysts' $2.50: $2.60", "+$0.10", ""]);
    // the measures of the business belong to revenue and the margin
    expect(desk.host.querySelector("[data-forecast-measures]")).toBeNull();
    expect(desk.host.querySelector('[data-forecast-record="surprise"]')!.textContent).toBe(
      "50 releases since Jun 28, 2014, 80% of them above the consensus. The consensus missed by 0.06% of the price on average, the script by 0.05% of the price. The script was closer than the consensus in 60% of the releases.",
    );
    expect(rows(desk, '[data-forecast-past="surprise"]').map(cells)).toEqual([
      ["Sep 26, 2026", "Oct 30, 2026", "$1.60", "$1.70", "$1.64", "analysts"],
      ["Jun 27, 2026", "Jul 31, 2026", "$1.40", "$1.46", "$1.50", "script"],
    ]);
  });
});
