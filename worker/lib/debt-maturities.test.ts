import { describe, expect, it } from "vitest";
import { debtMaturities, financeLeaseInterest } from "./debt-maturities";

type Fact = { start?: string; end: string; val: number; form: string; filed: string };
const doc = (facts: Record<string, Fact[]>) => ({ facts: { "us-gaap": Object.fromEntries(Object.entries(facts).map(([name, rows]) => [name, { units: { USD: rows } }])) } });
const k = (end: string, val: number, filed: string, form = "10-K"): Fact => ({ end, val, form, filed });
const ASSETS = [k("2024-12-31", 100, "2025-02-20"), k("2025-12-31", 110, "2026-02-20")];
const DEBT = "LongTermDebtMaturitiesRepaymentsOfPrincipal";

describe("the maturity table of the latest 10-K (rule rf1)", () => {
  it("reads the six years at the latest 10-K balance sheet, each from its first filing, an untagged year left empty", () => {
    const result = debtMaturities(doc({
      Assets: ASSETS,
      [`${DEBT}InNextTwelveMonths`]: [k("2024-12-31", 5, "2025-02-20"), k("2025-12-31", 7, "2026-02-20"), k("2025-12-31", 8, "2027-02-20")],
      [`${DEBT}InYearTwo`]: [k("2025-12-31", 6, "2026-02-20")],
      [`${DEBT}InYearThree`]: [k("2025-12-31", 0, "2026-02-20")],
      [`${DEBT}InYearFour`]: [k("2025-12-31", 4, "2026-02-20")],
      [`${DEBT}InYearFive`]: [k("2025-12-31", 3, "2026-02-20")],
    }));
    expect(result).toEqual({ end: "2025-12-31", filed: "2026-02-20", family: "debt", due: [7, 6, 0, 4, 3, null], total: 20, source: "companyfacts", scope: null });
  });

  it("takes the rolling and the finance-lease families in that order, never mixed", () => {
    const rolling = debtMaturities(doc({
      Assets: ASSETS,
      [`${DEBT}InNextRollingTwelveMonths`]: [k("2025-12-31", 2, "2026-02-20")],
      [`${DEBT}InRollingYearTwo`]: [k("2025-12-31", 3, "2026-02-20")],
      LongTermDebtAndCapitalLeaseObligationsRepaymentsOfPrincipalInNextTwelveMonths: [k("2025-12-31", 9, "2026-02-20")],
    }));
    expect(rolling).toMatchObject({ family: "rolling", due: [2, 3, null, null, null, null], total: 5 });
    const leases = debtMaturities(doc({
      Assets: ASSETS,
      LongTermDebtAndCapitalLeaseObligationsRepaymentsOfPrincipalInNextTwelveMonths: [k("2025-12-31", 9, "2026-02-20")],
      LongTermDebtAndCapitalLeaseObligationsMaturitiesRepaymentsOfPrincipalAfterYearFive: [k("2025-12-31", 40, "2026-02-20")],
    }));
    expect(leases).toMatchObject({ family: "withLeases", due: [9, null, null, null, null, 40], total: 49 });
  });

  it("reads 10-K and 10-KT filings only and refuses a table that is not of the latest 10-K", () => {
    expect(debtMaturities(doc({
      Assets: [...ASSETS, k("2026-09-30", 120, "2026-11-01", "10-Q")],
      [`${DEBT}InNextTwelveMonths`]: [k("2025-12-31", 7, "2026-02-20"), k("2026-09-30", 1, "2026-11-01", "10-Q")],
    }))).toMatchObject({ end: "2025-12-31", due: [7, null, null, null, null, null] });
    expect(debtMaturities(doc({ Assets: ASSETS, [`${DEBT}InNextTwelveMonths`]: [k("2019-12-31", 7, "2020-02-20")] })))
      .toBe("the latest 10-K (balance sheet of 2025-12-31) tags no maturity table; the newest is of 2019-12-31");
    expect(debtMaturities(doc({ Assets: ASSETS }))).toBe("no maturity table of long-term debt in any 10-K");
    expect(debtMaturities(doc({ Assets: [k("2025-12-31", 1, "2026-02-20", "10-Q")] }))).toBe("no balance sheet filed in a 10-K");
    expect(debtMaturities({ facts: {} })).toBe("no US GAAP facts in the company's SEC file");
  });

  it("reads the latest 10-K year's interest on finance leases, a year long, from its first filing", () => {
    expect(financeLeaseInterest(doc({
      Assets: ASSETS,
      FinanceLeaseInterestExpense: [
        { start: "2025-10-01", end: "2025-12-31", val: 1, form: "10-K", filed: "2026-02-20" },
        { start: "2025-01-01", end: "2025-12-31", val: 4, form: "10-K", filed: "2026-02-20" },
        { start: "2025-01-01", end: "2025-12-31", val: 5, form: "10-K/A", filed: "2026-05-01" },
        { start: "2024-01-01", end: "2024-12-31", val: 3, form: "10-K", filed: "2025-02-20" },
      ],
    }))).toEqual({ end: "2025-12-31", value: 4 });
    expect(financeLeaseInterest(doc({ Assets: ASSETS }))).toBeNull();
  });
});
