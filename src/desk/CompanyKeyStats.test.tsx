// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The value and hover text of one line of the Key statistics card. */
function stat(desk: MountedDesk, label: string): { value: string; title: string | null; grey: boolean } {
  const line = [...desk.host.querySelectorAll(".desk-stat")].find((element) => element.querySelector("span")?.textContent === label);
  if (!line) throw new Error(`no statistic ${label}`);
  const value = line.querySelector("strong")!;
  return { value: value.textContent ?? "", title: line.getAttribute("title"), grey: Boolean(value.querySelector(".desk-muted")) };
}

describe("desk company key statistics", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("shows the filings' earnings per share and the P/E on them, as the Screener does", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Key statistics");
    await waitUntil(() => stat(desk!, "P/E ratio").value === "20.0");
    // the fixture's close is 100 and the filings' diluted earnings of the four quarters $5
    expect(stat(desk, "Earnings per share (last four quarters)")).toEqual({ value: "$5.00", title: "Diluted, the four quarters to Sep 26, 2026, on today's share basis", grey: false });
    expect(stat(desk, "Dividend yield (last 12 months)").value).toBe("0.40%");
    expect(stat(desk, "Beta (against SPY, three years, the newest weighing most)").value).toBe("1.10");
    expect(stat(desk, "Market value").title).toBe("Schwab's figure");
    expect(desk.calls).toContain("desk.companyScreen");
  });

  it("gives a loss no P/E, and Schwab's figures stand in grey where the filings have none", async () => {
    desk = await mountDesk("admin", "/desk/company/NVDA", "Key statistics");
    await waitUntil(() => stat(desk!, "Earnings per share (last four quarters)").value === "−$2.00");
    expect(stat(desk, "P/E ratio")).toEqual({ value: "—", title: "A loss over the last four quarters", grey: false });
    desk.unmount();
    desk = await mountDesk("admin", "/desk/company/MSFT", "Key statistics");
    await waitUntil(() => stat(desk!, "P/E ratio").value === "30.0");
    expect(stat(desk, "P/E ratio")).toMatchObject({ grey: true, title: "Schwab's figure: the filings data has no per-share figure for this company" });
    expect(stat(desk, "Earnings per share (last four quarters)")).toMatchObject({ value: "$3.00", grey: true });
  });
});
