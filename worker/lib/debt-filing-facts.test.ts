import { describe, expect, it } from "vitest";
import { filingDebt, filingFacts, filingMaturities, filingMaturityDates, instanceDocument, maturityYear, memberLabel, nameMaturity, noteMaturities, noteRepeats, spelledYears, type FilingFact } from "./debt-filing-facts";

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

/** Notes tagged one by one, as BlackRock's 10-K for 2025 writes them: a fact over several lines, a maturity date per note. */
const NOTES = `<?xml version="1.0" encoding="utf-8"?>
<xbrl xmlns="http://www.xbrl.org/2003/instance" xmlns:us-gaap="http://fasb.org/us-gaap/2025" xmlns:xbrldi="http://xbrl.org/2006/xbrldi" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<context id="C_a"><entity><identifier scheme="http://www.sec.gov/CIK">0002012383</identifier><segment>
  <xbrldi:explicitMember dimension="us-gaap:DebtInstrumentAxis">blk:A3.20NotesDue2027Member</xbrldi:explicitMember>
</segment></entity><period><startDate>2025-01-01</startDate><endDate>2025-12-31</endDate></period></context>
<context id="C_b"><entity><identifier scheme="http://www.sec.gov/CIK">0002012383</identifier><segment>
  <xbrldi:explicitMember dimension="us-gaap:DebtInstrumentAxis">blk:A1.25NotesDue2025Member</xbrldi:explicitMember>
  <xbrldi:explicitMember dimension="us-gaap:LongtermDebtTypeAxis">us-gaap:SeniorNotesMember</xbrldi:explicitMember>
</segment></entity><period><instant>2025-12-31</instant></period></context>
<context id="C_c"><entity><identifier scheme="http://www.sec.gov/CIK">0002012383</identifier><segment>
  <xbrldi:explicitMember dimension="srt:ProductOrServiceAxis">blk:RevenueMember</xbrldi:explicitMember>
</segment></entity><period><instant>2025-12-31</instant></period></context>
    <us-gaap:DebtInstrumentMaturityDate
      contextRef="C_a"
      id="F_1">2027-03-15</us-gaap:DebtInstrumentMaturityDate>
    <us-gaap:DebtInstrumentMaturityDate contextRef="C_b" id="F_2">2025-05-30</us-gaap:DebtInstrumentMaturityDate>
    <us-gaap:DebtInstrumentMaturityDate contextRef="C_c" id="F_3">2030-01-01</us-gaap:DebtInstrumentMaturityDate>
    <us-gaap:DebtInstrumentMaturityDate contextRef="C_a" xsi:nil="true"/>
</xbrl>`;

describe("a maturity table from the notes tagged one by one (rule rf3)", () => {
  it("reads a note's maturity date only where DebtInstrumentAxis is the context's one dimension", () => {
    expect(filingMaturityDates(NOTES)).toEqual([{ member: "blk:A3.20NotesDue2027Member", date: "2027-03-15" }]);
  });

  it("reads the span a member's name gives", () => {
    const end = "2026-05-31";
    expect(nameMaturity("lly:NotesDue2027Member", end)).toEqual({ from: "2027-01-01", to: "2027-12-31" });
    expect(nameMaturity("lly:NotesDue20312040Member", end)).toEqual({ from: "2031-01-01", to: "2040-12-31" });
    expect(nameMaturity("gis:NotesDueFiscal2027Member", end)).toEqual({ from: "2027-05-31", to: "2027-05-31" });
    expect(nameMaturity("emn:A1.875notesdueNovember2026Member", end)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(nameMaturity("ingr:SeniorNotes3.20PercentDueOctober12026Member", end)).toEqual({ from: "2026-10-01", to: "2026-10-01" });
    expect(nameMaturity("ingr:SeniorNotes2.2PercentDue1june2030Member", end)).toEqual({ from: "2030-06-01", to: "2030-06-01" });
    expect(nameMaturity("keys:SeniorNotes2034Member", end)).toEqual({ from: "2034-01-01", to: "2034-12-31" });
    expect(nameMaturity("lly:August2025IssuanceDateDebtMember", end)).toBeNull();
    expect(nameMaturity("us-gaap:SeniorNotesMember", end)).toBeNull();
  });

  it("reads years and days spelled out in words", () => {
    const end = "2025-12-31";
    expect(spelledYears("FourPointSixZeroPercentNotesDueTwoThousandTwentySeven")).toBe("FourPointSixZeroPercentNotesDue2027");
    expect(spelledYears("ThreePointTwentyFivePercentSeniorNotesDueTwoThousandThirty")).toBe("ThreePointTwentyFivePercentSeniorNotesDue2030");
    expect(nameMaturity("blk:ThreePointTwoZeroPercentNotesDueTwoThousandTwentySevenMember", end)).toEqual({ from: "2027-01-01", to: "2027-12-31" });
    expect(nameMaturity("dlr:FourPointFourFiveZeroPercentNotesDueTwentyTwentyEightMember", end)).toEqual({ from: "2028-01-01", to: "2028-12-31" });
    expect(nameMaturity("el:FivePointOneFiveZeroPercentSeniorNotesDueMayTwentyFiftyThreeMember", end)).toEqual({ from: "2053-05-01", to: "2053-05-31" });
    expect(nameMaturity("oge:TermLoanDueMayTwentyFourTwoThousandTwentySevenMember", end)).toEqual({ from: "2027-05-24", to: "2027-05-24" });
    expect(nameMaturity("pri:TwoPointEightZeroPercentageSeniorNotesDueNovemberNineteenTwoThousandThirtyOneMember", end)).toEqual({ from: "2031-11-19", to: "2031-11-19" });
    expect(nameMaturity("x:NotesDueTwoThousandAndNineteenMember", end)).toEqual({ from: "2019-01-01", to: "2019-12-31" });
    // a year ahead of the notes may be the year they were issued, and a tranche named by its month of issue settles nothing
    expect(nameMaturity("wday:TwoThousandAndTwentySevenSeniorNotesMember", end)).toBeNull();
    expect(nameMaturity("blk:UnsecuredDebtJulyTwoThousandTwentyFourNotesMember", end)).toBeNull();
  });

  it("finds a note tagged under two members, one naming its month", () => {
    const members = ["blk:FourPointSixZeroPercentNotesDueJulyTwoThousandTwentySevenMember", "blk:FourPointSixZeroPercentNotesDueTwoThousandTwentySevenMember", "blk:ThreePointTwoZeroPercentNotesDueTwoThousandTwentySevenMember", "x:NotesDueMarch2030Member", "x:NotesDueSeptember2030Member", "x:NotesDue2030Member"];
    expect([...noteRepeats(members)]).toEqual([["blk:FourPointSixZeroPercentNotesDueJulyTwoThousandTwentySevenMember", "blk:FourPointSixZeroPercentNotesDueTwoThousandTwentySevenMember"]]);
  });

  it("puts a date in the year of the table it falls in", () => {
    expect(maturityYear("2025-12-31", "2025-12-31")).toBeNull();
    expect(maturityYear("2025-12-31", "2026-12-31")).toBe(0);
    expect(maturityYear("2025-12-31", "2027-01-01")).toBe(1);
    expect(maturityYear("2025-12-31", "2030-12-31")).toBe(4);
    expect(maturityYear("2025-12-31", "2031-01-01")).toBe(5);
  });

  it("builds the table of a filing that tags no table, from Eli Lilly's notes", () => {
    const note = (member: string, value: number) => fact("DebtInstrumentCarryingAmount", value, [["us-gaap:DebtInstrumentAxis", `lly:${member}`]]);
    const facts = [
      fact("LongTermDebt", 41e9),
      note("NotesDue2025Member", 0), note("NotesDue2026Member", 1.632e9), note("NotesDue2027Member", 2.516e9), note("NotesDue2028Member", 3.256e9),
      note("NotesDue2029Member", 3.077e9), note("NotesDue2030Member", 2.132e9), note("NotesDue20312040Member", 11.582e9), note("NotesDue20412050Member", 4.543e9),
      fact("LongTermDebt", 6.75e9, [["us-gaap:DebtInstrumentAxis", "lly:August2025IssuanceDateDebtMember"]]),
    ];
    const result = noteMaturities(facts, [], "2025-12-31", "2026-02-12", null);
    expect(result).toEqual({
      end: "2025-12-31", filed: "2026-02-12", family: "debt", due: [1.632e9, 2.516e9, 3.256e9, 3.077e9, 2.132e9, 16.125e9], total: 28.738e9, source: "notes",
      scope: {
        // the notes due 2025 matured before the balance sheet: left out, at zero
        label: "7 notes", axis: "us-gaap:DebtInstrumentAxis", debtAtEnd: 41e9,
        members: ["lly:NotesDue2026Member", "lly:NotesDue2027Member", "lly:NotesDue2028Member", "lly:NotesDue2029Member", "lly:NotesDue2030Member", "lly:NotesDue20312040Member", "lly:NotesDue20412050Member"],
      },
    });
  });

  it("refuses notes that do not settle their year, hold too little or too much of the debt, or meet no known debt", () => {
    const note = (member: string, value: number, instant = "2025-12-31") => fact("DebtInstrumentFaceAmount", value, [["us-gaap:DebtInstrumentAxis", `x:${member}`]], instant);
    // a fiscal year to May: a note due in calendar 2027 straddles years one and two
    expect(noteMaturities([fact("LongTermDebt", 1e9, [], "2026-05-31"), note("NotesDue2027Member", 1e9, "2026-05-31")], [], "2026-05-31", "2026-07-01", null)).toBe("none of the 1 notes it tags one by one carries a maturity that settles its year");
    // ... while its tagged maturity date settles it
    expect(typeof noteMaturities([fact("LongTermDebt", 1e9, [], "2026-05-31"), note("NotesDue2027Member", 1e9, "2026-05-31")], [{ member: "x:NotesDue2027Member", date: "2027-03-01" }], "2026-05-31", "2026-07-01", null)).toBe("object");
    expect(noteMaturities([fact("LongTermDebt", 10e9), note("NotesDue2028Member", 1e9)], [], "2025-12-31", "2026-02-01", null)).toBe("its notes tagged one by one put 1.00B in years against debt of 10.00B");
    expect(noteMaturities([note("NotesDue2028Member", 1e9)], [], "2025-12-31", "2026-02-01", null)).toBe("its notes tagged one by one put 1.00B in years, with the debt unknown");
    // a note tagged twice under names that do not show it lifts the notes above the debt
    expect(noteMaturities([note("NotesDue2027Member", 0.8e9), note("SeniorNotesDue2027Member", 0.8e9)], [], "2025-12-31", "2026-02-01", 1.5e9)).toBe("its notes tagged one by one put 1.60B in years against debt of 1.50B");
    expect(noteMaturities([note("NotesDue2028Member", 1e9)], [], "2025-12-31", "2026-02-01", 1.1e9)).toMatchObject({ due: [0, 0, 1e9, 0, 0, 0], scope: { label: "1 note", debtAtEnd: 1.1e9 } });
    expect(noteMaturities([fact("LongTermDebt", 1e9)], [], "2025-12-31", "2026-02-01", null)).toBe("it tags no notes one by one");
    // a note redeemed before the balance sheet keeps its face amount as issued: its carrying amount of zero counts (ONEOK)
    const redeemed = [note("A5.85NotesPayableDue2026Member", 0.6e9), fact("DebtInstrumentCarryingAmount", 0, [["us-gaap:DebtInstrumentAxis", "x:A5.85NotesPayableDue2026Member"]]), note("A4.25NotesPayableDue2027Member", 1.25e9)];
    expect(noteMaturities(redeemed, [], "2025-12-31", "2026-02-01", 1.3e9)).toMatchObject({ due: [0, 1.25e9, 0, 0, 0, 0], total: 1.25e9 });
  });

  it("counts a note tagged under two members once, with the amount outstanding and the tagged maturity (BlackRock)", () => {
    const axis = (member: string): [string, string][] => [["us-gaap:DebtInstrumentAxis", `blk:${member}`]];
    const facts = [
      fact("DebtInstrumentFaceAmount", 0.8e9, axis("FourPointSixZeroPercentNotesDueJulyTwoThousandTwentySevenMember")),
      fact("DebtInstrumentFaceAmount", 0.8e9, axis("FourPointSixZeroPercentNotesDueTwoThousandTwentySevenMember")),
      fact("LongTermDebt", 0.798e9, axis("FourPointSixZeroPercentNotesDueTwoThousandTwentySevenMember")),
      fact("LongTermDebt", 0.699e9, axis("ThreePointTwoZeroPercentNotesDueTwoThousandTwentySevenMember")),
      fact("LongTermDebt", 0.995e9, axis("ThreePointTwoFivePercentNotesDueTwoThousandTwentyNineMember")),
    ];
    const dates = [{ member: "blk:FourPointSixZeroPercentNotesDueJulyTwoThousandTwentySevenMember", date: "2027-07-26" }];
    expect(noteMaturities(facts, dates, "2025-12-31", "2026-02-25", 2.5e9)).toMatchObject({
      due: [0, 1.497e9, 0, 0.995e9, 0, 0], total: 2.492e9,
      scope: { label: "3 notes", members: ["blk:FourPointSixZeroPercentNotesDueTwoThousandTwentySevenMember", "blk:ThreePointTwoFivePercentNotesDueTwoThousandTwentyNineMember", "blk:ThreePointTwoZeroPercentNotesDueTwoThousandTwentySevenMember"] },
    });
    // without a tagged date the month the other name gives settles the year, which the calendar year alone does not
    const june = [fact("LongTermDebt", 1e9, axis("NotesDue2028Member"), "2026-06-30"), fact("DebtInstrumentFaceAmount", 1e9, axis("NotesDueAugust2028Member"), "2026-06-30")];
    expect(noteMaturities(june, [], "2026-06-30", "2026-07-30", 1e9)).toMatchObject({ due: [0, 0, 1e9, 0, 0, 0], scope: { label: "1 note" } });
  });
});
