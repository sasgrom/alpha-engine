// @vitest-environment jsdom
import { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import type { DeskGuidancePeriod } from "@contracts/desk-company";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { againstGuidance, guidanceHabit } from "./pages/company/Guidance";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
beforeAll(() => { DESK_DATA.guidanceKinds = true; });
afterAll(() => { DESK_DATA.guidanceKinds = false; });
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const records = () => [...desk!.host.querySelectorAll("[data-guidance-records] tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent?.trim()));
const press = async (group: string, label: string) => {
  const button = [...desk!.host.querySelectorAll(`[aria-label='${group}'] button`)].find((item) => item.textContent?.trim() === label);
  expect(button).toBeTruthy();
  await act(async () => { (button as HTMLElement).click(); });
};

describe("the guidance record, quarters and fiscal years apart", () => {
  it("gives the habit of each kind beside the whole and reads the record on one kind at a time", async () => {
    desk = await mountDesk("admin", "/desk/research/guidance", "Record against their own guidance");
    await waitUntil(() => records().length > 0);
    const text = desk.host.textContent ?? "";
    // revenue of the S&P companies: five differences, three above; the quarters all above, the fiscal years none
    expect(text).toContain("Revenue reported above the midpoint60%");
    expect(text).toContain("3 of 5 periods of three years · median +2.0% against the midpoint · quarters 100% of 3, fiscal years 0% of 2");
    expect(records().map((row) => row[0])).toEqual(["NVDA", "AAPL", "MSFT"]);
    await press("Periods of the record", "Quarters");
    expect(records()).toEqual([["NVDA", "12", "12", "100%", "+3.4%"], ["AAPL", "12", "11", "92%", "+2.5%"]]);
    expect(desk.host.querySelector("[data-guidance-records] thead")!.textContent).toContain("Quarters compared");
    // a company needs four fiscal years of its own: MSFT and NVDA have none
    await press("Periods of the record", "Fiscal years");
    expect(records()).toEqual([["AAPL", "4", "3", "75%", "+1.0%"]]);
    expect(desk.host.textContent).toContain("companies with at least four fiscal years to compare");
  });
});

describe("a company's own habit", () => {
  const period = (kind: "Q" | "FY", periodEnd: string, value: number): DeskGuidancePeriod => ({
    metric: "revenue", basis: "unclear", kind, periodEnd, fy: 2026, fq: kind === "Q" ? 1 : null, reaffirmed: 0, note: null,
    updates: [{ issued: "2026-01-01", low: null, high: null, mid: 100 }], actual: { value, filed: periodEnd, how: "quarter" },
  });

  it("says how the quarters and the fiscal years fell apart when it has both", () => {
    const quarters = [period("Q", "2026-03-31", 103), period("Q", "2025-12-31", 101), period("Q", "2025-09-30", 102), period("Q", "2025-06-30", 99)];
    expect(guidanceHabit(quarters)).toBe("Reported above its own guided midpoint in 3 of 4 periods; the median difference was +1.5%.");
    expect(guidanceHabit([...quarters, period("FY", "2025-12-31", 98), period("FY", "2024-12-31", 100.4)])).toBe(
      "Reported above its own guided midpoint in 4 of 6 periods; the median difference was +0.7%. Quarters: 3 of 4 above; fiscal years: 1 of 2.",
    );
  });

  it("reads a smaller loss than guided as above the guidance, and a margin in points", () => {
    const loss: DeskGuidancePeriod = { ...period("Q", "2026-03-31", -0.4), metric: "eps", basis: "gaap", updates: [{ issued: "2026-01-01", low: -0.55, high: -0.45, mid: -0.5 }] };
    expect(againstGuidance(loss)).toEqual({ miss: expect.closeTo(0.2, 12), place: "above the range" });
    const margin: DeskGuidancePeriod = { ...period("Q", "2026-03-31", 0.472), metric: "gross_margin", basis: "gaap", updates: [{ issued: "2026-01-01", low: 0.46, high: 0.47, mid: 0.465 }] };
    expect(againstGuidance(margin)).toEqual({ miss: expect.closeTo(0.007, 12), place: "above the range" });
    const margins = [0.472, 0.468, 0.461, 0.47].map((value, index) => ({ ...margin, periodEnd: `2025-0${index + 3}-30`, actual: { value, filed: "2026-01-01", how: "quarter" as const } }));
    expect(guidanceHabit(margins)).toBe("Reported above its own guided midpoint in 3 of 4 periods; the median difference was +0.4 pt.");
  });
});
