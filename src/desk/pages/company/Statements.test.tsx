import { describe, expect, it } from "vitest";
import type { DeskCompanyStatements } from "@contracts/desk-company";
import { statementView, tagProvenance } from "./Statements";

const quarters = [
  { end: "2025-03-31", fy: 2025, fq: 1, form: "10-Q", filed: "2025-05-01" },
  { end: "2025-06-30", fy: 2025, fq: 2, form: "10-Q", filed: "2025-08-01" },
];

function data(rows: DeskCompanyStatements["statements"]["income"]): DeskCompanyStatements {
  return {
    schemaVersion: 2, cik: 1, ticker: "T", name: "T Corp", standard: "v-test", standardGeneratedAt: "", builtAt: "",
    quarters, statements: { income: rows, balance: [], cashflow: [] }, years: [], annual: { income: [], balance: [], cashflow: [] }, trailing: { income: [], balance: [], cashflow: [] },
  } as DeskCompanyStatements;
}

describe("the statements view of repaired and named figures", () => {
  it("shows a repaired units slip corrected, with the figure as filed on hover", () => {
    const view = statementView(data([
      { code: "eps", label: "EPS", kind: "perShare", cells: [{ value: 0.07, filed: "2025-05-01", source: "EarningsPerShareBasic", slip: { asFiled: 70, power: -3 } }, null] },
    ]), "income", "quarterly");
    const cell = view.rows[0].cells[0]!;
    expect(cell.value).toBe(0.07);
    expect(cell.mark).toBe("slip");
    expect(cell.title).toMatch(/^Filed as 70\.00, a thousand times too large: a units slip/);
  });

  it("names a parent's round share count, a per-share figure filed as income, and the rest", () => {
    const view = statementView(data([
      { code: "sharesBasic", label: "Shares", kind: "instant", cells: [{ value: 1000, filed: "2025-05-01", source: "CommonStockSharesOutstanding", suspect: true }, null] },
      { code: "netIncComStock", label: "Net income to common", kind: "flow", cells: [{ value: -0.81, filed: "2025-05-01", source: "NetIncomeLossAvailableToCommonStockholdersBasic", suspect: true }, null] },
      { code: "eps", label: "EPS", kind: "perShare", cells: [null, { value: -0.92, filed: "2025-08-01", source: "EarningsPerShareBasic", suspect: true }] },
    ]), "income", "quarterly");
    const [shares, common, eps] = view.rows.map((row) => row.cells.find((cell) => cell)!);
    expect(shares.value).toBeNull();
    expect(shares.title).toMatch(/^A count of 1,000 shares .*wholly owned by a parent, or a shell/);
    expect(common.title).toMatch(/a per-share figure filed as net income to common stockholders/);
    expect(eps.title).toMatch(/no power of ten settles it: the figures of two companies in one filing/);
  });

  it("names a total debt that is the debt due within a year alone, in the quarters and the years", () => {
    const rows = [
      { code: "debtCurrent", label: "Debt due within a year", kind: "instant" as const, cells: [{ value: 9e8, filed: "2025-05-01", source: "LongTermDebtCurrent" }, { value: 1e9, filed: "2025-08-01", source: "LongTermDebtCurrent" }] },
      { code: "debt", label: "Total debt", kind: "instant" as const, cells: [{ value: 9e8, filed: "2025-05-01", source: "derived", partial: true as const }, { value: 1.8e10, filed: "2025-08-01", source: "DebtLongtermAndShorttermCombinedAmount" }] },
    ];
    const built = { ...data([]), statements: { income: [], balance: rows, cashflow: [] } };
    for (const period of ["quarterly", "trailing"] as const) {
      const [first, second] = statementView(built, "balance", period).rows[1].cells;
      expect(first!.value).toBeNull();
      expect(first!.title).toMatch(/^The standard adds this total from the debt due within a year alone \(900\.0M\), with no debt due after a year read for the quarter: the company has none, or files it under a tag the standard does not read\. It is left out\.$/);
      expect(second!.value).toBe(1.8e10);
    }
  });

  it("says that a newest quarter's total debt waits for the filing's statement", () => {
    const rows = [
      { code: "debt", label: "Total debt", kind: "instant" as const, cells: [{ value: 9.4e9, filed: "2025-05-01", source: "face:Borrowings" }, null] },
      { code: "equity", label: "Equity", kind: "instant" as const, cells: [{ value: 5e9, filed: "2025-05-01", source: "StockholdersEquity" }, null] },
    ];
    const built = { ...data([]), statements: { income: [], balance: rows, cashflow: [] }, debtWaits: ["2025-06-30"] };
    const [debt, equity] = statementView(built, "balance", "quarterly").rows;
    expect(debt.cells[0]!.value).toBe(9.4e9);
    expect(debt.cells[0]!.title).toMatch(/added from the borrowings lines the balance sheet prints/);
    expect(debt.cells[1]).toMatchObject({ value: null, mark: "suspect" });
    expect(debt.cells[1]!.title).toMatch(/^Not shown yet\. The filing's balance sheet lines are not in SEC's data sets/);
    // another line's gap stays a gap, and so does the debt of a quarter that does not wait
    expect(equity.cells[1]).toBeNull();
    expect(statementView({ ...built, debtWaits: [] }, "balance", "quarterly").rows[0].cells[1]).toBeNull();
  });

  it("names a pre-tax figure read under another tag as the company's own, not as a computed one", () => {
    const rows = [
      { code: "ebt", label: "Pre-tax income", kind: "flow" as const, cells: [{ value: 6.0e9, filed: "2025-05-01", source: "tie:ebt" }, { value: 5.8e9, filed: "2025-08-01", source: "IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest" }] },
      { code: "ebit", label: "EBIT", kind: "flow" as const, cells: [{ value: 6.2e9, filed: "2025-05-01", source: "derived" }, null] },
    ];
    const [ebt, ebit] = statementView(data(rows), "income", "quarterly").rows;
    expect(ebt.cells[0]!.title).toBe("First reported in the filing of May 1, 2025 · the company's own figure, filed under another XBRL tag: it less tax expense is the period's income after tax");
    expect(ebt.cells[1]!.title).toMatch(/XBRL tag IncomeLossFromContinuingOperationsBeforeIncomeTaxes/);
    expect(ebit.cells[0]!.title).toMatch(/computed from other reported lines/);
  });

  it("names a line read under the company's own XBRL tag, alone or in a sum", () => {
    expect(tagProvenance("custom:IncomeLossFromContinuingOperationsBeforeIncomeTaxes"))
      .toBe("the line the statement prints, under the company's own XBRL tag IncomeLossFromContinuingOperationsBeforeIncomeTaxes");
    expect(tagProvenance("DepreciationNonproduction+custom:AmortizationOfIntangibles"))
      .toBe("the lines the statement prints, under XBRL tags DepreciationNonproduction + AmortizationOfIntangibles (the company's own)");
    expect(tagProvenance("-custom:PlantAndEquipmentExpendituresUtility-custom:PlantAndEquipmentExpendituresNonUtility"))
      .toBe("the lines the statement prints, under the company's own XBRL tags −PlantAndEquipmentExpendituresUtility − PlantAndEquipmentExpendituresNonUtility");
    // standard tags read as before
    expect(tagProvenance("-PaymentsToAcquirePropertyPlantAndEquipment")).toBe("XBRL tag -PaymentsToAcquirePropertyPlantAndEquipment");
    expect(tagProvenance("Depreciation+AmortizationOfIntangibleAssets")).toBe("XBRL tag Depreciation+AmortizationOfIntangibleAssets");
  });
});
