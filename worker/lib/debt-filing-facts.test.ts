import { describe, expect, it } from "vitest";
import { filingDebt, filingFacts, filingMaturities, instanceDocument, memberLabel, type FilingFact } from "./debt-filing-facts";

/** A cut of Gilead's 10-K for 2025 (gild-20251231_htm.xml): its maturity table is tagged for the senior notes only. */
const GILEAD = `<?xml version="1.0" encoding="utf-8"?>
<xbrl xmlns="http://www.xbrl.org/2003/instance" xmlns:us-gaap="http://fasb.org/us-gaap/2025" xmlns:xbrldi="http://xbrl.org/2006/xbrldi" xmlns:iso4217="http://www.xbrl.org/2003/iso4217" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<context id="c-1"><entity><identifier scheme="http://www.sec.gov/CIK">0000882095</identifier></entity><period><instant>2025-12-31</instant></period></context>
<context id="c-668"><entity><identifier scheme="http://www.sec.gov/CIK">0000882095</identifier><segment><xbrldi:explicitMember dimension="us-gaap:LongtermDebtTypeAxis">us-gaap:SeniorNotesMember</xbrldi:explicitMember></segment></entity><period><instant>2025-12-31</instant></period></context>
<context id="c-9"><entity><identifier scheme="http://www.sec.gov/CIK">0000882095</identifier></entity><period><startDate>2025-01-01</startDate><endDate>2025-12-31</endDate></period></context>
<unit id="usd"><measure>iso4217:USD</measure></unit>
<us-gaap:LongTermDebt contextRef="c-1" unitRef="usd" decimals="-6">24937000000</us-gaap:LongTermDebt>
<us-gaap:LongTermDebtCurrent contextRef="c-1" unitRef="usd" decimals="-6">2807000000</us-gaap:LongTermDebtCurrent>
<us-gaap:LongTermDebtNoncurrent contextRef="c-1" unitRef="usd" decimals="-6">22129000000</us-gaap:LongTermDebtNoncurrent>
<us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths contextRef="c-668" unitRef="usd" decimals="-6">2750000000</us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths>
<us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo contextRef="c-668" unitRef="usd" decimals="-6">2000000000</us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo>
<us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree contextRef="c-668" unitRef="usd" decimals="-6">0</us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree>
<us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFour contextRef="c-668" unitRef="usd" decimals="-6">750000000</us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFour>
<us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFive contextRef="c-668" unitRef="usd" decimals="-6">1000000000</us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFive>
<us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive contextRef="c-668" unitRef="usd" decimals="-6">17500000000</us-gaap:LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive>
<us-gaap:RepaymentsOfDebt contextRef="c-9" unitRef="usd" decimals="-6">1000000000</us-gaap:RepaymentsOfDebt>
<us-gaap:DebtInstrumentFaceAmount contextRef="c-1" unitRef="usd" xsi:nil="true"/>
<us-gaap:ScheduleOfMaturitiesOfLongTermDebtTableTextBlock contextRef="c-9">&lt;table&gt;&lt;/table&gt;</us-gaap:ScheduleOfMaturitiesOfLongTermDebtTableTextBlock>
</xbrl>`;

const fact = (element: string, value: number, dims: [string, string][] = [], instant = "2025-12-31"): FilingFact => ({ element, instant, dims, value });
const TABLE = [
  "LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths",
  "LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo",
  "LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree",
  "LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFour",
  "LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFive",
  "LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive",
];
const table = (values: number[], member: string, axis = "us-gaap:LongtermDebtTypeAxis") => values.map((value, index) => fact(TABLE[index], value, [[axis, member]]));

describe("the maturity table from a 10-K's own XBRL (rule rf2)", () => {
  it("picks the instance of a filing", () => {
    expect(instanceDocument([{ name: "gild-20251231.htm", size: 9 }, { name: "gild-20251231_htm.xml", size: 3 }, { name: "gild-20251231_lab.xml", size: 8 }, { name: "FilingSummary.xml", size: 5 }])).toBe("gild-20251231_htm.xml");
    expect(instanceDocument([{ name: "abc-20101231.xml", size: 7 }, { name: "abc-20101231_pre.xml", size: 9 }, { name: "R2.xml", size: 1 }])).toBe("abc-20101231.xml");
    expect(instanceDocument([{ name: "report.htm", size: 1 }])).toBeNull();
  });

  it("reads instants in dollars with their dimensions, and leaves out durations, nil facts and text", () => {
    const facts = filingFacts(GILEAD);
    expect(facts.find((item) => item.element === "LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive")).toEqual(fact("LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive", 17.5e9, [["us-gaap:LongtermDebtTypeAxis", "us-gaap:SeniorNotesMember"]]));
    expect(facts.map((item) => item.element)).not.toContain("DebtInstrumentFaceAmount");
    expect(facts).toHaveLength(9);
    expect(filingDebt(facts, "2025-12-31")).toBe(24.937e9);
    expect(() => filingFacts("<html></html>")).toThrow("not an XBRL instance");
  });

  it("takes Gilead's table of its senior notes, checked against its debt", () => {
    const result = filingMaturities(filingFacts(GILEAD), "2025-12-31", "2026-02-24", null);
    expect(result).toEqual({
      end: "2025-12-31", filed: "2026-02-24", family: "debt", due: [2.75e9, 2e9, 0, 0.75e9, 1e9, 17.5e9], total: 24e9, source: "filing",
      scope: { label: "Senior notes", axis: "us-gaap:LongtermDebtTypeAxis", members: ["us-gaap:SeniorNotesMember"], debtAtEnd: 24.937e9 },
    });
  });

  it("adds up the kinds of debt of one axis", () => {
    const facts = [fact("LongTermDebt", 10e9), ...table([1e9, 1e9, 1e9, 1e9, 1e9, 1e9], "us-gaap:SecuredDebtMember"), ...table([0, 1e9, 0, 1e9, 0, 2e9], "us-gaap:UnsecuredDebtMember")];
    const result = filingMaturities(facts, "2025-12-31", "2026-02-24", null);
    expect(typeof result === "string" ? result : [result.due, result.scope?.label]).toEqual([[1e9, 2e9, 1e9, 2e9, 1e9, 3e9], "Secured debt and unsecured debt"]);
  });

  it("refuses a table of other debt, a part too small and any table without a known debt", () => {
    // the debt of consolidated funds, five times the company's own
    expect(filingMaturities([fact("LongTermDebt", 2.6e9), ...table([2e9, 2e9, 2e9, 2e9, 2e9, 4.7e9], "ben:ConsolidatedInvestmentProductsMember", "dei:LegalEntityAxis")], "2025-12-31", "2026-02-24", null))
      .toBe("the latest 10-K (balance sheet of 2025-12-31) tags its maturity table only for parts that do not fit its debt: consolidated investment products summing to 14.70B against debt of 2.60B");
    // the ABS notes alone
    expect(filingMaturities([fact("LongTermDebt", 86e9), ...table([0.6e9, 1e9, 0.4e9, 0, 0, 0], "tmus:ABSNotesMember")], "2025-12-31", "2026-02-24", null)).toMatch(/only for parts that do not fit its debt: ABS notes summing to 2\.00B against debt of 86\.00B$/);
    // nothing to check the table against
    expect(filingMaturities(table([1e9, 1e9, 1e9, 1e9, 1e9, 1e9], "us-gaap:SeniorNotesMember"), "2025-12-31", "2026-02-24", null)).toMatch(/senior notes summing to 6\.00B with the debt unknown$/);
    // the latest quarter's debt stands in for the filing's
    expect(typeof filingMaturities(table([1e9, 1e9, 1e9, 1e9, 1e9, 1e9], "us-gaap:SeniorNotesMember"), "2025-12-31", "2026-02-24", 6.5e9)).toBe("object");
    expect(filingMaturities([fact("LongTermDebt", 5e9)], "2025-12-31", "2026-02-24", null)).toBe("the latest 10-K (balance sheet of 2025-12-31) tags no maturity table, in companyfacts or in its own filing");
  });

  it("words a member", () => {
    expect(memberLabel("us-gaap:SeniorNotesMember")).toBe("Senior notes");
    expect(memberLabel("dlr:DigitalRealtyTrustLPMember")).toBe("Digital realty trust LP");
    expect(memberLabel("itt:A2025CreditAgreementTermLoanMember")).toBe("A2025 credit agreement term loan");
  });
});
