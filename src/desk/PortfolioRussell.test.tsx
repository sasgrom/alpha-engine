// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one follows a second company.
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { unpackListReturns } from "../../worker/lib/list-returns";
import { DESK_DATA, LIST_RETURNS, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { fmtPct } from "./format";
import { listRisk } from "./list-risk";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the Portfolio page with a Russell 1000 company outside the S&P 500 followed", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
  });

  const squeeze = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();
  const table = (name: string) => [...desk!.host.querySelectorAll(`table[data-${name}] tbody tr`)].map((row) => [...row.querySelectorAll("td")].map((cell) => squeeze(cell.textContent)));

  it("sets the watchlist beside the index the reader chose, sector by sector, and names what it does not hold", async () => {
    desk = await mountDesk("admin", "/desk/portfolio?weights=size&index=sp500", "Portfolio rules");
    await waitUntil(() => (desk!.host.textContent ?? "").includes("7 of 8") && Boolean(desk!.host.querySelector("table[data-risk]")));
    expect(desk.host.querySelector("[aria-label='Index'] [aria-pressed=true]")?.textContent).toBe("S&P 500 · 3");
    // Apple $5.1T and Lamar $12B at their sizes; Lamar is not in the S&P 500
    expect(table("holdings").map((row) => [...row.slice(1, 6), row[7]])).toEqual([
      ["AAPLApple Inc.", "Information Technology", "99.77%", "10.00%", "+89.77", "$5.10T"],
      ["LAMRLamar Advertising", "Real Estate", "0.23%", "—", "+0.23", "$12.00B"],
    ]);
    expect([...desk.host.querySelectorAll("table[data-holdings] thead th")].map((cell) => cell.textContent)).toContain("S&P 500");
    // Lamar is listed on the 41st of the 260 sessions on file: before it Apple stands in for it
    const apple = 5.1e12 / (5.1e12 + 1.2e10);
    const comparison = [320193, 1045810, 789019].map((cik) => ({ cik, weight: 0.1 }));
    const risk = listRisk([{ cik: 320193, weight: apple }, { cik: 1090425, weight: 1 - apple }], comparison, unpackListReturns(LIST_RETURNS))!;
    const pct = (value: number) => fmtPct(value, 1, false);
    expect(table("sectors")).toEqual([
      ["Information Technology", "", "99.8%", "30.0%", "+69.8 pts", pct(risk.shares.get(320193)!)],
      ["Real Estate", "", "0.2%", "0.0%", "+0.2 pts", pct(risk.shares.get(1090425)!)],
      ["Cash", "", "0.0%", "70.0%", "−70.0 pts", "—"],
    ]);
    expect([...desk.host.querySelectorAll("table[data-risk] thead th")].map((cell) => cell.textContent)).toEqual(["Measure", "This list", "S&P 500", "SPY"]);
    expect(table("risk")[0]).toEqual(["Volatility a year", pct(risk.list.volatility), pct(risk.comparison.volatility), pct(risk.market.volatility)]);
    expect(table("risk")[2]![0]).toBe("Apart from the S&P 500 a year");
    expect(table("holdings").map((row) => row[6])).toEqual([fmtPct(risk.shares.get(320193)!, 2, false), fmtPct(risk.shares.get(1090425)!, 2, false)]);
    expect(risk.sessions).toBe(260);
    expect(risk.priced.list).toBeCloseTo((40 * apple + 220) / 260, 10);
    // at a quarter of a percent of the weight the stand-in is not worth a line
    expect(desk.host.querySelector("[data-risk-read]")).toBeNull();
    expect(squeeze(desk.host.querySelector("[data-missing]")?.textContent)).toBe("Largest of the S&P 500 not held: NVDA 10.0%, MSFT 10.0%.");
    // Lamar has no row in the analysis file: it is read for no sign
    expect(table("flags")[0].slice(0, 3)).toEqual(["Earnings manipulation score", "0.0%", "100%"]);
    // the owner's build notes say what the page lacks
    expect(desk.host.querySelector(".desk-devnotes")?.textContent).toContain("Your holdings (since 9 December 2026) are typed lot by lot");
    // at equal shares Lamar is half the list: for 40 of the 260 sessions only half the weight had a return
    await act(async () => {
      ([...desk!.host.querySelectorAll("[aria-label='Weights'] button")].find((node) => node.textContent === "Equal") as HTMLButtonElement).click();
    });
    await waitUntil(() => Boolean(desk!.host.querySelector("[data-risk-read]")));
    expect(squeeze(desk.host.querySelector("[data-risk-read]")?.textContent))
      .toBe("On average 92.3% of the list's weight had a return: a holding counts on the sessions it was priced, and on the others the rest of the list stands in.");
    expect(desk.host.querySelector("[data-risk-sessions]")).toBeNull();
  });
});
