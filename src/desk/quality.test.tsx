import { describe, expect, it } from "vitest";
import type { DeskCompanyStatements } from "@contracts/desk-company";
import { qualityView } from "./quality";

// a made-up company over four years (none of these figures is a real company's)
const sums = (values: Array<number | null>) => values.map((value) => (value === null ? null : { value }));
const cells = (values: Array<number | null>) => values.map((value) => (value === null ? null : { value, filed: "2026-01-01", source: "x" }));
function statements(over: Partial<Record<string, Array<number | null>>> = {}): DeskCompanyStatements {
  const income = { revenue: [100, 110, 120, 130], grossProfit: [50, 55, 60, 70], sga: [10, 12, 30, 15], opinc: [30, 32, 20, 40], intexp: [3, 6, 3, null], netinc: [20, 25, -5, 30], ...over };
  const cashflow = { capex: [-4, -10, -8, -20], buybacks: [-10, -10, 0, -20], ...over };
  const balance = { totalLiabilities: [80, 80, 90, 100], equity: [50, 40, 30, 20], debtNonCurrent: [40, 120, 40, 60], ...over };
  return {
    schemaVersion: 1 as never, cik: 1, ticker: "T", name: "T", standard: "v", standardGeneratedAt: "", builtAt: "",
    quarters: [], trailing: { income: [], balance: [], cashflow: [] },
    years: [0, 1, 2, 3].map((i) => ({ end: `202${i}-12-31`, fy: 2020 + i, filed: null, quarter: i })),
    annual: { income: Object.entries(income).map(([code, v]) => ({ code, cells: sums(v as Array<number | null>) })), balance: [],
      cashflow: Object.entries(cashflow).map(([code, v]) => ({ code, cells: sums(v as Array<number | null>) })) },
    statements: { income: [], cashflow: [], balance: Object.entries(balance).map(([code, v]) => ({ code, label: code, kind: "instant" as never, cells: cells(v as Array<number | null>) })) },
  } as DeskCompanyStatements;
}

describe("Buffett's quality rules on a company's statements", () => {
  const view = qualityView(statements());
  const rule = (key: string) => view.rules.find((r) => r.key === key)!;

  it("reads each year's margins and overhead against their thresholds", () => {
    expect(rule("gross").cells.map((c) => c.state)).toEqual(["pass", "pass", "pass", "pass"]);           // 50% ... 54%
    expect(rule("net").cells.map((c) => c.state)).toEqual(["pass", "pass", "fail", "pass"]);             // 20%, 23%, a loss, 23%
    expect(rule("sga").cells.map((c) => c.state)).toEqual(["pass", "pass", "fail", "pass"]);             // 30 of 60 is not under 30%
  });

  it("adds the buybacks on record to equity, counts loss years as failures, and grades capital spending in three", () => {
    expect(rule("debt").cells[3].value).toBeCloseTo(100 / (20 + 40));                                    // 40 bought back over the years
    expect(rule("longDebt").cells.map((c) => c.state)).toEqual(["pass", "fail", "fail", "pass"]);       // 2 years, 4.8 years, a loss, 2 years
    expect(rule("capex").cells.map((c) => c.state)).toEqual(["pass", "near", "fail", "fail"]);          // 20%, 40%, a loss, 67%
  });

  it("marks interest as missing where not reported, and the earnings window as a whole", () => {
    expect(rule("interest").cells.map((c) => c.state)).toEqual(["pass", "fail", "fail", "none"]);       // 10%, 19%, exactly 15% (not under), not reported
    expect(rule("earnings").latest).toBe("none");                                                        // four years: too few to judge ten
  });

  it("leaves long-term debt unknown where the statements carry no figure, never as zero debt", () => {
    const bank = qualityView(statements({ debtNonCurrent: [null, null, null, null] }));
    expect(bank.rules.find((r) => r.key === "longDebt")!.cells.map((c) => c.state)).toEqual(["none", "none", "none", "none"]);
    expect(bank.stacked.of).toBe(2);
  });

  it("counts the latest year's passes and the three stacked rules", () => {
    expect([view.passedLatest, view.ruled]).toEqual([4, 6]);                                           // gross, net, long-term debt, overhead; interest and the window unknown
    expect(view.stacked).toEqual({ passed: 3, of: 3 });
  });
});
