// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { DeskAnalystLagLead } from "@contracts/desk-company";
import { mountDesk, waitUntil, type MountedDesk } from "../../desk-test-harness";
import { correlationText, leadIsClear, leadText, quarterEnd } from "./AnalystLag";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const rows = (selector: string) => [...desk!.host.querySelectorAll(`${selector} tbody tr`)].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent ?? ""));
const lead = (k: number | null, band: [number, number] | null): DeskAnalystLagLead => ({ profile: Array.from({ length: 13 }, (_, at) => ({ k: at - 4, rho: 0.1, pairs: 70 })), lead: k, band });

describe("analysts and the price, by sector, on the Earnings page", () => {
  it("ranks the sectors by the six-month figure, marks the bar and states each lead", async () => {
    desk = await mountDesk("admin", "/desk/research/earnings", "Analysts and the price, by sector");
    await waitUntil(() => !!desk!.host.querySelector("[data-analyst-lag]"));
    expect(desk!.calls).toContain("desk.analystLag");
    const table = rows("[data-analyst-lag]");
    expect(table.map((row) => row[0])).toEqual(["Industrials", "Information Technology", "Utilities"]);
    // sector, companies, reports, six months, bar, three months, twelve months, beyond the habit, the two leads
    expect(table[0]).toEqual(["Industrials", "68", "4,946", "0.096 · t 5.8", "✓ meets it", "0.094 · t 5.4", "0.111 · t 6.2", "0.065 · t 4.2", "3 quarters (2 to 4)", "2 quarters (2 to 4)"]);
    expect(table[1].slice(3, 5)).toEqual(["0.017 · t 1.0", "not met"]);
    expect(table[1].slice(8)).toEqual(["2 quarters (1 to 2)", "2 quarters (1 to 3)"]);
    // Utilities' bands span most of the lags: no clear lead
    expect(table[2].slice(8)).toEqual(["no clear lead", "no clear lead"]);
    const text = desk!.host.textContent ?? "";
    expect(text).toContain("1 of 3 sectors meet it: Industrials.");
    expect(text).toContain("All sectors together: 0.035 (t 4.5)");
    expect(text).toContain("417 companies, 29,925 reports from Jan 1, 2006 to Nov 30, 2026");
    // the first sector is open: no industry of it yet
    expect(desk!.host.querySelector("[data-analyst-lag-detail]")!.getAttribute("data-analyst-lag-detail")).toBe("Industrials");
    expect(text).toContain("No industry of this sector has four companies with consensus history yet.");
  });

  it("opens a sector's industries, and shows no figure over too few quarters", async () => {
    desk = await mountDesk("admin", "/desk/research/earnings", "Analysts and the price, by sector");
    await waitUntil(() => !!desk!.host.querySelector("[data-analyst-lag]"));
    const button = [...desk!.host.querySelectorAll("[data-analyst-lag] button")].find((item) => item.textContent === "Information Technology");
    await act(async () => { (button as HTMLElement).click(); });
    expect(desk!.host.querySelector("[data-analyst-lag-detail]")!.getAttribute("data-analyst-lag-detail")).toBe("Information Technology");
    expect(rows("[data-analyst-lag-industries]")).toEqual([
      ["Semiconductors", "14", "984", "0.090 · t 2.5", "0.070 · t 2.1", "76"],
      ["Semiconductor Materials & Equipment", "4", "251", "too few quarters", "—", "2"],
    ]);
  });

  it("states figures, leads and quarters as the page shows them", () => {
    expect(correlationText({ mean: 0.1211, t: 6.37, quarters: 76, releases: 2850 })).toBe("0.121 · t 6.4");
    expect(correlationText({ mean: null, t: null, quarters: 0, releases: 0 })).toBe("—");
    expect(leadText(lead(1, [1, 1]))).toBe("1 quarter");
    expect(leadText(lead(-1, [-4, 5]))).toBe("-1 quarter (-4 to 5)");
    expect(leadText(lead(null, null))).toBe("no clear lead");
    expect(leadIsClear(lead(2, [1, 5]))).toBe(true);
    expect(leadIsClear(lead(1, [0, 6]))).toBe(false);
    expect(leadIsClear(lead(2, null))).toBe(false);
    expect(quarterEnd("2026-Q1")).toBe("2026-03-31");
    expect(quarterEnd("2025-Q2")).toBe("2025-06-30");
  });
});
