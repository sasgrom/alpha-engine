// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "../../desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const cells = (row: Element) => [...row.querySelectorAll("td, th")].map((cell) => cell.textContent);
const rows = (table: string) => [...desk!.host.querySelectorAll(`[${table}] tbody tr`)].map(cells);
const kpis = (block: string) => [...desk!.host.querySelectorAll(`[${block}] .desk-kpi`)].map((kpi) => `${kpi.querySelector(".desk-kpi-label")?.textContent}: ${kpi.querySelector(".desk-kpi-value")?.textContent} (${kpi.querySelector(".desk-kpi-note")?.textContent})`);

describe("the forward record of the outlook's forecast", () => {
  it("counts the forecasts and scores the landed reports in the rule's three units", async () => {
    desk = await mountDesk("admin", "/desk/research/forward-record", "How the forecasts did");
    await waitUntil(() => !!desk!.host.querySelector("[data-forward-units]"));
    expect(desk.calls).toContain("desk.outlookForward");
    expect(desk.host.querySelector("h1")?.textContent).toBe("Forward record");
    expect([...desk.host.querySelectorAll(".desk-subnav a")].map((link) => link.textContent).at(-1)).toBe("Forward record");
    expect(desk.host.textContent).toContain("Built Dec 18, 2026; prices to Dec 18.");
    // 7,939 lines less 1,871 repeats are the forecasts on record; 162 a report behind and 9 before the rule are kept out
    expect(kpis("data-forward-counts")).toEqual([
      "Forecasts on record: 6,068 (17 days from Dec 2 · 467 companies)",
      "Reports landed: 12 (96 forecasts behind them)",
      "Still open: 455 (companies · 5,801 forecasts waiting for a report)",
      "Kept out: 171 (162 a report behind · 9 before the rule)",
      "Standing: Too early to read (next reading Mar 1, 2027)",
    ]);
    const units = rows("data-forward-units");
    // reports, rose, right way, miss, a coin, the base, leans right, the two bands, shuffles as good
    expect(units[0].slice(1)).toEqual(["12", "58%", "58%", "0.2431", "0.2500", "0.2502", "3 of 5", "42%", "75%", "31%"]);
    expect(units[1][0]).toBe("A forecast a week · the record's headline: each report counts once");
    expect(units[1].slice(1)).toEqual(["12", "58%", "54%", "0.2468", "0.2500", "0.2502", "2.5 of 4.5", "46%", "79%", "41%"]);
    expect(units[2].slice(1)).toEqual(["11", "55%", "55%", "0.2489", "0.2500", "0.2511", "2 of 4", "36%", "73%", "47%"]);
    // the report after next has no landed report: no row
    expect(units).toHaveLength(3);
  });

  it("shows the followed account against holding, with its chart", async () => {
    desk = await mountDesk("admin", "/desk/research/forward-record", "How the forecasts did");
    await waitUntil(() => !!desk!.host.querySelector("[data-forward-account]"));
    expect(kpis("data-forward-account")).toEqual([
      "Followed: $1.0112 (Dec 7 to Dec 18)", "Held: $1.0147 (464 companies)", "In the stock: 56% (318 changes of position)", "Shuffles as good: 64% (of 500)",
    ]);
    expect(desk.host.querySelector("[data-forward-account-chart]")).not.toBeNull();
  });

  it("lists the forecasts by size, the reports due and the reports landed", async () => {
    desk = await mountDesk("admin", "/desk/research/forward-record", "How the forecasts did");
    await waitUntil(() => !!desk!.host.querySelector("[data-forward-landed]"));
    expect(rows("data-forward-bins")).toEqual([["Below 0.4", "4", "2.5", "40%"], ["0.4 to 0.5", "6", "3", "50%"], ["0.5 to 0.6", "7", "4", "63%"], ["Above 0.6", "5", "2.5", "80%"]]);
    expect(rows("data-forward-level")).toEqual([["December 2026", "12", "51%", "58%"]]);
    expect(rows("data-forward-due")).toEqual([["AAPL", "Tue, Dec 22", "announced", "61%", "Dec 18"], ["NVDA", "Wed, Dec 23", "by its habit", "35%", "Dec 18"]]);
    expect(desk.host.querySelector("[data-forward-due] a")?.getAttribute("href")).toBe("/desk/company/AAPL/outlook");
    // a forecast above one half that rose and one below that rose; one below that fell; no line on the eve is a dash
    expect(rows("data-forward-landed")).toEqual([
      ["MSFT", "Dec 16", "60%", "58%", "+4.1%", "right way"],
      ["ORCL", "Dec 14", "40%", "—", "+2.9%", "wrong way"],
      ["ADBE", "Dec 10", "25%", "26%", "−7.3%", "right way"],
    ]);
  });

  it("says what is kept out of the record and when the record is read", async () => {
    desk = await mountDesk("admin", "/desk/research/forward-record", "How the forecasts did");
    await waitUntil(() => !!desk!.host.querySelector("[data-forward-apart]"));
    const apart = [...desk.host.querySelectorAll("[data-forward-apart] li")].map((item) => item.textContent ?? "");
    expect(apart[0]).toContain("162 forecasts a report behind.");
    expect(apart[0]).not.toContain("Of those that have landed");
    expect(apart[1]).toContain("9 forecasts before the rule.");
    expect(apart[1]).toContain("Of those that have landed, 5 of 7 reports went the forecast's way.");
    expect(apart[2]).toContain("1,871 repeats.");
    expect(apart).toHaveLength(3);
    expect(rows("data-forward-readings")).toEqual([["Mar 1, 2027", "not yet"], ["Jun 1, 2027", "not yet"], ["Sep 1, 2027", "not yet"], ["Dec 1, 2027", "not yet"]]);
    expect(desk.host.querySelector("[data-forward-codes]")?.textContent).toContain("before 2026-12-07 (1,398, Dec 2 to Dec 6) · 1153d3b (4,670, Dec 7 to Dec 18)");
  });
  it("scores the first week's S&P 500 set on its own beside all companies", async () => {
    desk = await mountDesk("admin", "/desk/research/forward-record", "How the forecasts did");
    await waitUntil(() => !!desk!.host.querySelector("[data-forward-set]"));
    const buttons = [...desk.host.querySelectorAll("[data-forward-set] button")];
    expect(buttons.map((button) => [button.textContent, button.getAttribute("aria-pressed")])).toEqual([["All companies · 467", "true"], ["The first week's S&P 500 · 2", "false"]]);
    (buttons[1] as HTMLButtonElement).click();
    await waitUntil(() => kpis("data-forward-counts")[0]?.includes("2 companies") ?? false);
    expect(kpis("data-forward-counts")[0]).toBe("Forecasts on record: 30 (17 days from Dec 2 · 2 companies)");
    expect(rows("data-forward-units")[0].slice(1, 4)).toEqual(["1", "100%", "100%"]);
    // the lists keep to the set's companies
    expect(rows("data-forward-due").map((row) => row[0])).toEqual(["AAPL"]);
    expect(rows("data-forward-landed").map((row) => row[0])).toEqual(["MSFT"]);
  });
});
