import { describe, expect, it } from "vitest";
import { buildDeskCompanyActions, buildDeskCompanyGuidance, fiscalYearEpsFromFacts, lastYearDividends, isGuidanceRow, mergeAdjustedActuals, type GuidanceStatementRow, type StandardCompanyDoc } from "./desk-company";

const quarter = (end: string, start: string, fy: number, fq: number, filed: string, form = "10-Q") => ({ end, start, fy, fq, filed, form });
const doc: StandardCompanyDoc = {
  schemaVersion: 2, cik: 7, ticker: "GUID", name: "Guiding Corp",
  quarters: [
    quarter("2025-03-31", "2025-01-01", 2025, 1, "2025-05-01"),
    quarter("2025-06-30", "2025-04-01", 2025, 2, "2025-08-01"),
    quarter("2025-09-30", "2025-07-01", 2025, 3, "2025-11-01"),
    quarter("2025-12-31", "2025-10-01", 2025, 4, "2026-02-10", "10-K"),
    quarter("2026-03-31", "2026-01-01", 2026, 1, "2026-05-01"),
  ],
  sources: ["t:Revenues", "t:EarningsPerShareDiluted"],
  fields: {
    revenue: [[0, [["2025-05-01", 100e6, 0]]], [1, [["2025-08-01", 110e6, 0]]], [2, [["2025-11-01", 120e6, 0]]], [3, [["2026-02-10", 130e6, 0], ["2026-05-01", 131e6, 0]]], [4, [["2026-05-01", 140e6, 0]]]],
    epsDil: [[4, [["2026-05-01", 1.1, 1]]]],
  },
};
const row = (over: Partial<GuidanceStatementRow>): GuidanceStatementRow => ({
  cik: 7, availableFrom: "2026-02-11", acceptedEt: "2026-02-10T16:05:00", metric: "revenue", basis: "unclear", periodKind: "Q", periodEnd: "2026-03-31",
  timing: "forward", duplicateOf: null, flags: [], low: 130, high: 136, mid: 133, unit: "usd_millions", ...over,
});
const build = (rows: GuidanceStatementRow[]) => buildDeskCompanyGuidance({ doc, rows, guidanceVersion: "g-test", standard: "v-test", builtAt: "2026-11-22T00:00:00Z" });

describe("desk company guidance", () => {
  it("joins a quarter's guidance to the figure the company first reported, in dollars", () => {
    const [period] = build([row({})]).periods;
    expect(period).toMatchObject({ metric: "revenue", kind: "Q", periodEnd: "2026-03-31", fy: 2026, fq: 1, reaffirmed: 0, note: null });
    expect(period.updates).toEqual([{ issued: "2026-02-11", low: 130e6, high: 136e6, mid: 133e6 }]);
    expect(period.actual).toEqual({ value: 140e6, filed: "2026-05-01", how: "quarter" });
  });

  it("keeps the filing each figure came from, so a page can open the release", () => {
    const year = { periodKind: "FY", periodEnd: "2026-12-31" };
    const [period] = build([
      row({ ...year, low: 500, high: 520, mid: 510, accessionNo: "0000000007-26-000001" }),
      row({ ...year, availableFrom: "2026-05-02", acceptedEt: "2026-05-01T16:05:00", low: 520, high: 540, mid: 530, accessionNo: "0000000007-26-000002" }),
    ]).periods;
    expect(period.updates.map((update) => [update.issued, update.accession])).toEqual([["2026-02-11", "0000000007-26-000001"], ["2026-05-02", "0000000007-26-000002"]]);
  });

  it("keeps the changes release after release and counts unchanged repeats", () => {
    const [period] = build([
      row({ periodKind: "FY", periodEnd: "2025-12-29", availableFrom: "2025-02-11", acceptedEt: "2025-02-10T16:05:00", low: 440, high: 460, mid: 450 }),
      row({ periodKind: "FY", periodEnd: "2025-12-31", availableFrom: "2025-05-02", acceptedEt: "2025-05-01T16:05:00", low: 440, high: 460, mid: 450 }),
      row({ periodKind: "FY", periodEnd: "2025-12-31", availableFrom: "2025-08-02", acceptedEt: "2025-08-01T16:05:00", low: 455, high: 465, mid: 460 }),
    ]).periods;
    // the first row's period end is two days off the company's own year end: the same period
    expect(period.periodEnd).toBe("2025-12-31");
    expect(period.updates.map((update) => [update.issued, update.mid])).toEqual([["2025-02-11", 450e6], ["2025-08-02", 460e6]]);
    expect(period.reaffirmed).toBe(1);
    // a fiscal year's revenue is the four quarters as first reported: the later restatement of Q4 is not used
    expect(period.actual).toEqual({ value: 460e6, filed: "2026-02-10", how: "four_quarters" });
  });

  it("leaves out a year's revenue below a third of the last four reported quarters, and reads spending in parentheses as spending", () => {
    const year = { periodKind: "FY", periodEnd: "2026-12-31" };
    // on 2026-02-11 the last four quarters reported come to 460 million: a quarter's 140 million is not the year's
    const [period] = build([
      row({ ...year, low: 138, high: 142, mid: 140, quote: "For the first quarter, revenue of $138 million to $142 million" }),
      row({ ...year, availableFrom: "2026-05-02", acceptedEt: "2026-05-01T16:05:00", low: 500, high: 520, mid: 510 }),
    ]).periods;
    expect(period.updates.map((update) => [update.issued, update.mid])).toEqual([["2026-05-02", 510e6]]);
    expect(period.offScale).toBe(1);
    // a quarter is not checked, and a figure at the floor's height stays
    expect(build([row({ low: 10, high: 12, mid: 11 })]).periods[0].offScale).toBeUndefined();
    expect(build([row({ ...year, low: 150, high: 160, mid: 155 })]).periods[0].updates).toHaveLength(1);
    // "Capital expenditures | (480) - (420)": the same 420 to 480 million as in the text, so the release is one figure
    const [capex] = build([
      row({ ...year, metric: "capex", low: -480, high: -420, mid: -450 }),
      row({ ...year, metric: "capex", low: 420, high: 480, mid: 450 }),
    ]).periods;
    expect(capex.updates).toEqual([{ issued: "2026-02-11", low: 420e6, high: 480e6, mid: 450e6 }]);
  });

  it("leaves out a year's EBITDA that is a part of it: far below the last four quarters, or below half and said to be an increment, a benefit or a quarter's", () => {
    // operating income 20 million and D&A 5 million a quarter: 100 million over the four quarters reported by 2026-02-11
    const withEbitda: StandardCompanyDoc = {
      ...doc,
      fields: {
        ...doc.fields,
        opinc: [0, 1, 2, 3].map((index): [number, Array<[string, number, number]>] => [index, [[doc.quarters[index].filed!, 20e6, 0]]]),
        depamor: [0, 1, 2, 3].map((index): [number, Array<[string, number, number]>] => [index, [[doc.quarters[index].filed!, -5e6, 0]]]),
      },
    };
    const ebitda = (mid: number, quote: string) => buildDeskCompanyGuidance({
      doc: withEbitda, guidanceVersion: "g-test", standard: "v-test", builtAt: "2026-11-22T00:00:00Z",
      rows: [row({ metric: "ebitda", periodKind: "FY", periodEnd: "2026-12-31", low: mid, high: mid, mid, quote })],
    }).periods;
    // a segment's EBITDA in a table, 12% of the year
    expect(ebitda(12, "Sustainability Growth Operating EBITDA | $12")).toHaveLength(0);
    // an increment, and a quarter's figure read as the year's
    expect(ebitda(40, "the projects will contribute incremental run-rate adjusted EBITDA of about $40 million")).toHaveLength(0);
    expect(ebitda(25, "RXO expects first-quarter 2026 adjusted EBITDA to be between $20 million and $30 million.")).toHaveLength(0);
    // the year's own figure after a real fall stays, and so does a guided loss and a year a quarter's guidance implies
    expect(ebitda(40, "Adjusted EBITDA is now expected to be in the range of $38 million to $42 million.")[0].updates).toHaveLength(1);
    // a benefit the rest of the sentence speaks of is not the figure's
    expect(ebitda(40, "The Company updated its 2026 adjusted EBITDA outlook to $38-42 million, and it updated its adjusted EPS guidance to $2.15-$2.35 to reflect currency pressures and the second quarter tax planning benefit.")[0].updates).toHaveLength(1);
    expect(ebitda(-30, "we will aim to manage our 2026 Adjusted EBITDA losses to approximately $30 million")[0].updates).toHaveLength(1);
    expect(ebitda(120, "Our fourth-quarter Adjusted EBITDA guidance implies full-year 2026 Adjusted EBITDA of $120 million")[0].updates).toHaveLength(1);
  });

  it("leaves out a year's statement whose period the release names as another day: a quarter's column of the table", () => {
    const year = { periodKind: "FY", periodEnd: "2026-12-31", metric: "ebitda" };
    // Entegris: "Adjusted EBITDA | $220 - $236 |" for the quarter ending June 27, 2026, read as the year's
    expect(build([row({ ...year, low: 220, high: 236, mid: 228, periodText: "June 27, 2026" })]).periods).toHaveLength(0);
    expect(build([row({ ...year, low: 900, high: 940, mid: 920, periodText: "December 31, 2026" })]).periods[0].updates).toHaveLength(1);
    expect(build([row({ ...year, low: 900, high: 940, mid: 920, periodText: "fiscal 2026" })]).periods[0].updates).toHaveLength(1);
  });

  it("takes the range from the statement the midpoint is from, not from the figure the release says it replaces", () => {
    const eps = { metric: "eps", basis: "non_gaap", unit: "usd_per_share", periodKind: "FY", periodEnd: "2026-12-31", high: null };
    // "at least $9.50" in the headline and in the outlook, "up from at least $9.00" beside it
    const [period] = build([row({ ...eps, low: 9.5, mid: 9.5 }), row({ ...eps, low: 9.5, mid: 9.5 }), row({ ...eps, low: 9, mid: 9 })]).periods;
    expect(period.updates).toEqual([{ issued: "2026-02-11", low: 9.5, high: null, mid: 9.5 }]);
  });

  it("keeps the release's own words with an update: those of the statement the figure is from", () => {
    const eps = { metric: "eps", basis: "non_gaap", unit: "usd_per_share", periodKind: "FY", periodEnd: "2026-12-31" };
    const [period] = build([
      row({ ...eps, low: null, high: null, mid: 2.1, quote: "midpoint of $2.10 per share, an 8% increase" }),
      // the statement of the range is preferred to a bare figure, extra spaces are closed
      row({ ...eps, low: 2.06, high: 2.14, mid: 2.1, quote: "Provides 2027 earnings forecast   range of $2.06 to $2.14 per share" }),
      // another figure of the same release is not this figure's words
      row({ ...eps, low: null, high: null, mid: 2, quote: "up from $2.00" }),
      // a later release repeats the figures in other words: counted as a repeat, the first words stay
      row({ ...eps, low: 2.06, high: 2.14, mid: 2.1, availableFrom: "2026-03-20", acceptedEt: "2026-03-19T16:05:00", quote: "reaffirms $2.06 to $2.14" }),
    ]).periods;
    expect(period.updates).toEqual([{ issued: "2026-02-11", low: 2.06, high: 2.14, mid: 2.1, quote: "Provides 2027 earnings forecast range of $2.06 to $2.14 per share" }]);
    expect(period.reaffirmed).toBe(1);
    // without a range statement, the first in the release; long words are cut at 180 characters
    expect(build([row({ ...eps, low: 9.5, high: null, mid: 9.5, quote: "at least $9.50" }), row({ ...eps, low: 9.5, high: null, mid: 9.5, quote: "Raises guidance to 'at least $9.50'" })]).periods[0].updates[0].quote).toBe("at least $9.50");
    expect(build([row({ quote: "x".repeat(400) })]).periods[0].updates[0].quote).toHaveLength(180);
    // two measures a little apart: the figure shown is between them, the words are those of the nearer (the first on a tie)
    const between = build([row({ low: 2698, high: 2718, mid: 2708, quote: "GAAP revenue 2,698 to 2,718" }), row({ low: 2667, high: 2687, mid: 2677, quote: "Adjusted revenue 2,667 to 2,687" })]).periods[0].updates[0];
    expect(between).toMatchObject({ mid: 2692.5e6, quote: "GAAP revenue 2,698 to 2,718" });
  });

  it("treats revenue as one series whatever basis the release was labelled with, and earnings per share by basis", () => {
    const out = build([
      row({ basis: "gaap" }),
      row({ basis: "non_gaap", availableFrom: "2026-03-02", acceptedEt: "2026-03-01T08:00:00", low: 134, high: 138, mid: 136 }),
      row({ metric: "eps", unit: "usd_per_share", basis: "gaap", low: 1, high: 1.2, mid: 1.1 }),
      row({ metric: "eps", unit: "usd_per_share", basis: "non_gaap", low: 1.3, high: 1.5, mid: 1.4 }),
    ]);
    const revenue = out.periods.filter((period) => period.metric === "revenue");
    expect(revenue).toHaveLength(1);
    expect(revenue[0].updates).toHaveLength(2);
    const eps = out.periods.filter((period) => period.metric === "eps");
    expect(eps.map((period) => [period.basis, period.actual?.value ?? period.note])).toEqual([["gaap", 1.1], ["non_gaap", "adjusted_basis"]]);
  });

  it("sets adjusted guidance against the adjusted figure the release printed, when one was verified", () => {
    const adjusted = [{ kind: "Q" as const, periodEnd: "2026-03-29", value: 1.46, released: "2026-05-01" }, { kind: "FY" as const, periodEnd: "2026-03-31", value: 9, released: "2026-05-01" }];
    const rows = [
      row({ metric: "eps", unit: "usd_per_share", basis: "non_gaap", low: 1.3, high: 1.5, mid: 1.4 }),
      row({ metric: "eps", unit: "usd_per_share", basis: "gaap", low: 1, high: 1.2, mid: 1.1 }),
    ];
    const out = buildDeskCompanyGuidance({ doc, rows, guidanceVersion: "g-test", standard: "v-test", builtAt: "", adjusted, adjustedVersion: "a-test" });
    const byBasis = new Map(out.periods.map((period) => [period.basis, period]));
    // the release's period end is two days off the company's quarter end: the same quarter; the yearly figure is not a quarter's
    expect(byBasis.get("non_gaap")).toMatchObject({ actual: { value: 1.46, filed: "2026-05-01", how: "release" }, note: null });
    // GAAP guidance keeps the filed figure
    expect(byBasis.get("gaap")!.actual).toMatchObject({ value: 1.1, how: "quarter" });
    expect(out.adjustedVersion).toBe("a-test");
    // a figure printed before the guidance was given is not its outcome, and a figure far from the guidance is another measure
    const early = buildDeskCompanyGuidance({ doc, rows, guidanceVersion: "g-test", standard: "v-test", builtAt: "", adjusted: [{ ...adjusted[0], released: "2026-02-11" }], adjustedVersion: "a-test" });
    expect(early.periods.find((period) => period.basis === "non_gaap")).toMatchObject({ actual: null, note: "adjusted_basis" });
    expect(early.adjustedVersion).toBeUndefined();
    const far = buildDeskCompanyGuidance({ doc, rows, guidanceVersion: "g-test", standard: "v-test", builtAt: "", adjusted: [{ ...adjusted[0], value: 3.2 }] });
    expect(far.periods.find((period) => period.basis === "non_gaap")).toMatchObject({ actual: null, note: "other_meaning" });
  });

  it("takes a quarter's adjusted figure from the table reader first and from Haiku's reading only where the table reader read none", () => {
    const table = [{ kind: "Q" as const, periodEnd: "2026-03-29", value: 1.46, released: "2026-05-01" }, { kind: "FY" as const, periodEnd: "2025-12-31", value: 5.1, released: "2026-02-05" }];
    const haiku = [
      { kind: "Q" as const, periodEnd: "2026-03-28", value: 1.47, released: "2026-05-01" },
      { kind: "Q" as const, periodEnd: "2025-12-27", value: 1.31, released: "2026-02-05" },
      { kind: "Q" as const, periodEnd: "2025-09-27", value: Number.NaN, released: "2025-10-30" },
    ];
    expect(mergeAdjustedActuals(table, haiku)).toEqual([
      { ...table[0], reader: "table" },
      { ...table[1], reader: "table" },
      { ...haiku[1], reader: "haiku" },
    ]);
    expect(mergeAdjustedActuals(undefined, haiku.slice(0, 1))).toEqual([{ ...haiku[0], reader: "haiku" }]);
    expect(mergeAdjustedActuals(undefined, undefined)).toEqual([]);
  });

  it("compares the other measures the filed statements hold: GAAP margins and the cash measures, a year from its four quarters", () => {
    const flows = (values: number[]) => values.map((value, index) => [index, [[doc.quarters[index].filed, value, 0]]] as [number, Array<[string, number, number]>]);
    const withFlows: StandardCompanyDoc = {
      ...doc,
      fields: {
        ...doc.fields,
        revenue: flows([100e6, 110e6, 120e6, 130e6, 140e6]),
        grossProfit: flows([40e6, 44e6, 48e6, 52e6, 57.4e6]),
        capex: flows([-5e6, -6e6, -7e6, -8e6, -9e6]),
        taxExp: flows([2e6, 2e6, 2e6, 2e6, 3e6]),
        ebt: flows([10e6, 10e6, 10e6, 10e6, -4e6]),
      },
    };
    const rows = [
      row({ metric: "gross_margin", unit: "percent", basis: "gaap", low: 40, high: 41, mid: 40.5 }),                                  // Q1 2026: 41.0%
      row({ metric: "gross_margin", unit: "percent", basis: "non_gaap", low: 42, high: 43, mid: 42.5 }),
      row({ metric: "capex", unit: "usd_millions", periodKind: "FY", periodEnd: "2025-12-31", availableFrom: "2025-02-13", low: 25, high: 27, mid: 26 }),  // 5+6+7+8 = 26
      row({ metric: "tax_rate", unit: "percent", basis: "gaap", low: 20, high: 21, mid: 20.5 }),                                       // a pre-tax loss
      row({ metric: "operating_margin", unit: "percent", basis: "gaap", low: 30, high: 31, mid: 30.5 }),                                // no operating income filed
      row({ metric: "ebitda", unit: "usd_millions", low: 30, high: 31, mid: 30.5 }),
    ];
    const out = buildDeskCompanyGuidance({ doc: withFlows, rows, guidanceVersion: "g-test", standard: "v-test", builtAt: "" });
    const at = (metric: string, basis?: string) => out.periods.find((period) => period.metric === metric && (!basis || period.basis === basis))!;
    expect(at("gross_margin", "gaap").actual).toEqual({ value: 0.41, filed: "2026-05-01", how: "quarter" });
    expect(at("gross_margin", "non_gaap")).toMatchObject({ actual: null, note: "adjusted_basis" });
    expect(at("capex")).toMatchObject({ actual: { value: 26e6, filed: "2026-02-10", how: "four_quarters" }, note: null });
    expect(at("tax_rate")).toMatchObject({ actual: null, note: "not_in_standard" });
    expect(at("operating_margin")).toMatchObject({ actual: null, note: "not_in_standard" });
    expect(at("ebitda")).toMatchObject({ actual: null, note: "not_compared" });
    // a margin more than ten points from the guidance is another measure
    const far = buildDeskCompanyGuidance({ doc: withFlows, rows: [row({ metric: "gross_margin", unit: "percent", basis: "gaap", low: 55, high: 56, mid: 55.5 })], guidanceVersion: "g-test", standard: "v-test", builtAt: "" });
    expect(far.periods[0]).toMatchObject({ actual: null, note: "other_meaning" });
    const near = buildDeskCompanyGuidance({ doc: withFlows, rows: [row({ metric: "gross_margin", unit: "percent", basis: "gaap", low: 49, high: 50, mid: 49.5 })], guidanceVersion: "g-test", standard: "v-test", builtAt: "" });
    expect(near.periods[0].actual?.value).toBeCloseTo(0.41, 12);
  });

  it("reads a fiscal year's GAAP EPS from companyfacts as first filed, by the period's dates", () => {
    const fact = (start: string, end: string, val: number, filed: string, form = "10-K") => ({ start, end, val, filed, form, fy: 2099, fp: "FY" });
    const facts = { facts: { "us-gaap": {
      EarningsPerShareDiluted: { units: { "USD/shares": [
        fact("2025-01-01", "2025-12-31", 4.5, "2026-02-10"),
        fact("2025-01-01", "2025-12-31", 2.25, "2027-02-10"),             // a later 10-K's comparative after a 2:1 split
        fact("2025-10-01", "2025-12-31", 1.2, "2026-02-10"),              // the fourth quarter, not the year
        fact("2024-01-01", "2024-12-31", 4, "2025-02-12"),
        { start: "2023-01-01", end: "2023-12-31", val: null, filed: "2024-02-12" },
      ] } },
      EarningsPerShareBasicAndDiluted: { units: { "USD/shares": [fact("2025-01-01", "2025-12-31", 9, "2026-02-10")] } },
    } } };
    expect(fiscalYearEpsFromFacts(facts)).toEqual([
      { start: "2025-01-01", end: "2025-12-31", value: 4.5, filed: "2026-02-10", form: "10-K" },
      { start: "2024-01-01", end: "2024-12-31", value: 4, filed: "2025-02-12", form: "10-K" },
    ]);
    // a company that files only the combined tag
    expect(fiscalYearEpsFromFacts({ facts: { "us-gaap": { EarningsPerShareBasicAndDiluted: facts.facts["us-gaap"].EarningsPerShareBasicAndDiluted } } })[0].value).toBe(9);
    expect(fiscalYearEpsFromFacts(null)).toEqual([]);
    const rows = [row({ metric: "eps", unit: "usd_per_share", basis: "gaap", periodKind: "FY", periodEnd: "2025-12-31", availableFrom: "2025-02-13", acceptedEt: "2025-02-12T16:05:00", low: 4.2, high: 4.4, mid: 4.3 })];
    const out = buildDeskCompanyGuidance({ doc, rows, guidanceVersion: "g-test", standard: "v-test", builtAt: "", fiscalYearEps: fiscalYearEpsFromFacts(facts) });
    expect(out.periods[0]).toMatchObject({ kind: "FY", actual: { value: 4.5, filed: "2026-02-10", how: "annual_report" }, note: null });
    expect(buildDeskCompanyGuidance({ doc, rows, guidanceVersion: "g-test", standard: "v-test", builtAt: "" }).periods[0]).toMatchObject({ actual: null, note: "not_in_standard" });
  });

  it("says who read the adjusted figure and names the readings the file draws on", () => {
    const rows = [row({ metric: "eps", unit: "usd_per_share", basis: "non_gaap", low: 1.3, high: 1.5, mid: 1.4 })];
    const adjusted = mergeAdjustedActuals(undefined, [{ kind: "Q", periodEnd: "2026-03-28", value: 1.47, released: "2026-05-01" }]);
    const out = buildDeskCompanyGuidance({ doc, rows, guidanceVersion: "g-test", standard: "v-test", builtAt: "", adjusted, adjustedVersion: "a-test", haikuVersion: "f1-test" });
    expect(out.periods[0]).toMatchObject({ actual: { value: 1.47, how: "release", reader: "haiku" }, note: null });
    expect(out.adjustedVersion).toBe("f1-test");
    const both = buildDeskCompanyGuidance({ doc, rows, guidanceVersion: "g-test", standard: "v-test", builtAt: "", adjusted: mergeAdjustedActuals([{ kind: "Q", periodEnd: "2026-03-29", value: 1.46, released: "2026-05-01" }], []), adjustedVersion: "a-test", haikuVersion: "f1-test" });
    expect(both.periods[0].actual).toMatchObject({ value: 1.46, reader: "table" });
    expect(both.adjustedVersion).toBe("a-test");
  });

  it("says why there is nothing to compare with", () => {
    const out = build([
      row({ periodEnd: "2026-06-30", low: 150, high: 160, mid: 155 }),                         // the quarter is not reported yet
      row({ periodEnd: "2026-03-31", low: 20, high: 30, mid: 25 }),                            // a segment's revenue, not the company's
    ]);
    expect(out.periods.map((period) => [period.periodEnd, period.note])).toEqual([["2026-06-30", "not_reported_yet"], ["2026-03-31", "other_meaning"]]);
    expect(out.periods.every((period) => period.actual === null)).toBe(true);
  });

  it("uses only the guidance view and skips rows of one release that disagree", () => {
    expect(isGuidanceRow(row({ timing: "reported" }))).toBe(false);
    expect(isGuidanceRow(row({ duplicateOf: "abc" }))).toBe(false);
    expect(isGuidanceRow(row({ flags: ["metric_conflict"] }))).toBe(false);
    expect(isGuidanceRow(row({ flags: ["window_cut_off"] }))).toBe(true);
    // g3: a statement only the GPU reader found in a release the release reading also read is not in the view
    expect(isGuidanceRow(row({ flags: ["local_only"] }))).toBe(false);
    expect(isGuidanceRow(row({ flags: ["readers_disagree"] }))).toBe(true);
    expect(build([row({ timing: "reported" }), row({ unit: "percent" }), row({ mid: 133 }), row({ mid: 190, low: 180, high: 200 })]).periods).toEqual([]);
  });

  it("shows the other measures as guided: amounts in dollars, margins and rates as shares, by basis where it matters", () => {
    const year = { periodKind: "FY", periodEnd: "2026-12-31" };
    const periods = build([
      // capital spending is one series whatever the label, read in billions or millions
      row({ ...year, metric: "capex", basis: "gaap", unit: "usd_billions", low: 1.3, high: 1.5, mid: 1.4 }),
      row({ ...year, metric: "capex", basis: "non_gaap", unit: "usd_millions", availableFrom: "2026-05-02", acceptedEt: "2026-05-01T16:05:00", low: 1500, high: 1600, mid: 1550 }),
      // a margin in percent: the GAAP and the adjusted margin are two series
      row({ ...year, metric: "operating_margin", basis: "gaap", unit: "percent", low: 14.85, high: 15.45, mid: 15.15 }),
      row({ ...year, metric: "operating_margin", basis: "non_gaap", unit: "percent", low: 17, high: 18, mid: 17.5 }),
      // basis points are a change, not a level; a zero margin is a misreading; flat growth is a figure
      row({ ...year, metric: "gross_margin", basis: "gaap", unit: "basis_points", low: -40, high: -30, mid: -35 }),
      row({ ...year, metric: "gross_margin", basis: "non_gaap", unit: "percent", low: null, high: null, mid: 0 }),
      row({ ...year, metric: "revenue_growth", basis: "gaap", unit: "percent", low: null, high: null, mid: 0 }),
      // a tax rate stated twice in one release more than a point apart is two things: neither is kept
      row({ ...year, metric: "tax_rate", basis: "gaap", unit: "percent", low: null, high: null, mid: 21 }),
      row({ ...year, metric: "tax_rate", basis: "gaap", unit: "percent", low: null, high: null, mid: 24 }),
      // measures outside the view stay out
      row({ ...year, metric: "shares", basis: "unclear", unit: "count", mid: 1000 }),
    ]).periods;
    expect(periods.map((period) => [period.metric, period.basis])).toEqual([
      ["capex", "unclear"], ["operating_margin", "gaap"], ["operating_margin", "non_gaap"], ["revenue_growth", "gaap"],
    ]);
    const [capex, gaap, adjusted, growth] = periods;
    expect(capex.updates.map((update) => [update.issued, update.mid])).toEqual([["2026-02-11", 1.4e9], ["2026-05-02", 1.55e9]]);
    expect([gaap.updates[0].low, gaap.updates[0].high, gaap.updates[0].mid].map((value) => Math.round(value! * 1e6) / 1e6)).toEqual([0.1485, 0.1545, 0.1515]);
    expect(adjusted.updates[0].mid).toBeCloseTo(0.175, 12);
    expect(growth.updates[0].mid).toBe(0);
    // the year is not reported yet; growth has no filed figure on its definition and is shown as guided
    expect(periods.map((period) => [period.metric, period.note])).toEqual([["capex", "not_reported_yet"], ["operating_margin", "not_reported_yet"], ["operating_margin", "not_reported_yet"], ["revenue_growth", "not_compared"]]);
    expect(periods.every((period) => period.actual === null)).toBe(true);
  });

  it("keeps who found each figure: the readers of the statements that give it", () => {
    const [both] = build([row({ readers: ["local", "haiku"] }), row({ readers: ["haiku"], quote: "Revenue of $130 to $136 million" })]).periods;
    expect(both.updates[0].readers).toEqual(["haiku", "local"]);
    const [one] = build([row({ readers: ["haiku"] })]).periods;
    expect(one.updates[0].readers).toEqual(["haiku"]);
    // g1.2's rows carry no readers, and the figure none
    expect(build([row({})]).periods[0].updates[0]).not.toHaveProperty("readers");
  });

  describe("per-share guidance across a split", () => {
    const year = { metric: "eps", unit: "usd_per_share", basis: "non_gaap", periodKind: "FY", periodEnd: "2026-12-31" } as const;
    const june = { availableFrom: "2026-06-04", acceptedEt: "2026-06-03T16:05:00" }, august = { availableFrom: "2026-08-28", acceptedEt: "2026-08-27T16:05:00" };
    const withSplits = (rows: GuidanceStatementRow[], splits: Array<{ date: string; ratio: number }>) =>
      buildDeskCompanyGuidance({ doc, rows, guidanceVersion: "g-test", standard: "v-test", builtAt: "2026-11-22T00:00:00Z", splits });

    it("puts the figures given before a split on the share basis of the latest release, and keeps them as stated", () => {
      const [period] = withSplits([
        row({ ...year, ...june, low: 4.88, high: 4.96, mid: 4.92 }),
        row({ ...year, ...august, low: 1.25, high: 1.26, mid: 1.255 }),
      ], [{ date: "2026-07-02", ratio: 4 }]).periods;
      expect(period.updates).toEqual([
        { issued: "2026-06-04", low: 1.22, high: 1.24, mid: 1.23, asStated: { low: 4.88, high: 4.96, mid: 4.92 }, splitRatio: 4 },
        { issued: "2026-08-28", low: 1.25, high: 1.26, mid: 1.255 },
      ]);
      expect(period.reaffirmed).toBe(0);
    });

    it("reads a reverse split the same way, from a ratio stored to six places", () => {
      const [period] = withSplits([
        row({ ...year, ...june, low: 1.4, high: 1.5, mid: 1.45 }),
        row({ ...year, ...august, low: 4.35, high: 4.65, mid: 4.5 }),
      ], [{ date: "2026-06-24", ratio: 0.333333 }]).periods;
      expect(period.updates.map((update) => [update.low, update.high, update.mid, update.splitRatio ?? null])).toEqual([[4.2, 4.5, 4.35, 1 / 3], [4.35, 4.65, 4.5, null]]);
    });

    it("counts the same guidance given again on the new share basis as reaffirmed, not as a change", () => {
      const [period] = withSplits([
        row({ ...year, ...june, low: 0.8, high: 0.83, mid: 0.815 }),
        row({ ...year, ...august, low: 4, high: 4.15, mid: 4.075 }),
      ], [{ date: "2026-07-15", ratio: 0.2 }]).periods;
      expect(period.updates).toEqual([{ issued: "2026-06-04", low: 4, high: 4.15, mid: 4.075, asStated: { low: 0.8, high: 0.83, mid: 0.815 }, splitRatio: 0.2 }]);
      expect(period.reaffirmed).toBe(1);
      // without the split between them, equal figures were a repeat already; with it, unequal figures as stated are the repeat
      const [same] = withSplits([
        row({ ...year, ...june, low: 4, high: 4.15, mid: 4.075 }),
        row({ ...year, ...august, low: 4, high: 4.15, mid: 4.075 }),
      ], [{ date: "2026-07-15", ratio: 0.2 }]).periods;
      expect(same.updates.map((update) => update.mid)).toEqual([20.375, 4.075]);
    });

    it("stops at the share basis of the reported figure: a split after the report changes nothing", () => {
      const quarterly = { metric: "eps", unit: "usd_per_share", basis: "gaap" } as const;
      const [period] = withSplits([row({ ...quarterly, low: 1, high: 1.2, mid: 1.1 })], [{ date: "2026-06-01", ratio: 2 }]).periods;
      expect(period.actual).toEqual({ value: 1.1, filed: "2026-05-01", how: "quarter" });
      expect(period.updates).toEqual([{ issued: "2026-02-11", low: 1, high: 1.2, mid: 1.1 }]);
      // a split before the report: the guidance of February stands on the old shares
      const [before] = withSplits([row({ ...quarterly, low: 2, high: 2.4, mid: 2.2 })], [{ date: "2026-04-01", ratio: 2 }]).periods;
      expect(before.updates[0]).toMatchObject({ low: 1, high: 1.2, mid: 1.1, asStated: { low: 2, high: 2.4, mid: 2.2 }, splitRatio: 2 });
      expect(before.actual).toEqual({ value: 1.1, filed: "2026-05-01", how: "quarter" });
    });

    it("leaves the other measures and a company without splits alone", () => {
      const revenue = withSplits([row({ periodKind: "FY", periodEnd: "2026-12-31", ...june, low: 500, high: 520, mid: 510 })], [{ date: "2026-07-02", ratio: 4 }]).periods[0];
      expect(revenue.updates[0]).toEqual({ issued: "2026-06-04", low: 500e6, high: 520e6, mid: 510e6 });
      expect(build([row({ ...year, ...june, low: 4.88, high: 4.96, mid: 4.92 })]).periods[0].updates[0]).not.toHaveProperty("asStated");
    });
  });

  describe("the earlier figures a release names", () => {
    const year = { metric: "eps", unit: "usd_per_share", basis: "non_gaap", periodKind: "FY", periodEnd: "2026-12-31" } as const;
    const first = { availableFrom: "2026-02-11", acceptedEt: "2026-02-10T16:05:00" }, second = { availableFrom: "2026-05-02", acceptedEt: "2026-05-01T16:05:00" };

    it("marks a change the release's own words confirm: the earlier figures are the ones the desk held", () => {
      const [period] = build([
        row({ ...year, ...first, low: 1.21, high: 1.25, mid: 1.23 }),
        row({ ...year, ...second, low: 1.26, high: 1.3, mid: 1.28, quote: "Adjusted Earnings Per Share – between $1.26 and $1.30 up from between $1.21 and $1.25." }),
      ]).periods;
      expect(period.updates[0]).not.toHaveProperty("earlier");
      expect(period.updates[1].earlier).toEqual({ low: 1.21, high: 1.25, mid: 1.23, read: true });
    });

    it("keeps the release's own earlier figures where they are not the ones the desk held", () => {
      const [period] = build([
        row({ ...year, ...first, low: 2.1, high: 2.3, mid: 2.2 }),
        row({ ...year, ...second, low: 0.6, high: 0.65, mid: 0.625, quote: "Diluted Earnings per share – between $0.60 and $0.65, down from between $0.82 and $0.88." }),
      ]).periods;
      expect(period.updates[1].earlier).toEqual({ low: 0.82, high: 0.88, mid: 0.85, read: false });
      // the first figures for a period can name earlier ones too (a release the desk did not read)
      const [alone] = build([row({ ...year, ...second, low: 0.6, high: 0.65, mid: 0.625, quote: "Diluted Earnings per share – between $0.60 and $0.65, down from between $0.82 and $0.88." })]).periods;
      expect(alone.updates[0].earlier).toEqual({ low: 0.82, high: 0.88, mid: 0.85, read: false });
    });

    it("reads amounts in the statement's unit and a table row holding both ranges", () => {
      const revenue = { periodKind: "FY", periodEnd: "2026-12-31" } as const;
      const [amount] = build([
        row({ ...revenue, ...first, low: 410, high: 420, mid: 415 }),
        row({ ...revenue, ...second, low: 440, high: 450, mid: 445, quote: "For 2026, the company now expects revenue of $440-$450 million, up from $410-$420 million," }),
      ]).periods;
      expect(amount.updates[1].earlier).toEqual({ low: 410e6, high: 420e6, mid: 415e6, read: true });
      const [table] = build([
        row({ ...year, ...first, low: 3.05, high: 3.35, mid: 3.2 }),
        row({ ...year, ...second, low: 5.35, high: 5.85, mid: 5.6, quote: "Adjusted EPS estimate | $3.05 – $3.35 | $5.35 – $5.85" }),
      ]).periods;
      expect(table.updates[1].earlier).toEqual({ low: 3.05, high: 3.35, mid: 3.2, read: true });
    });

    it("takes the figures held where the words hold them, whatever range a shared cue stands before", () => {
      const quote = "The company now expects full-year 2026 EPS of $4.54 to $4.57 on a GAAP basis and adjusted EPS of $5.36 to $5.39, versus prior guidance of $4.29 to $4.39 on a GAAP basis and adjusted EPS of $5.00 to $5.10.";
      const periods = build([
        row({ ...year, ...first, low: 5, high: 5.1, mid: 5.05 }),
        row({ ...year, ...second, low: 5.36, high: 5.39, mid: 5.375, quote }),
        row({ ...year, basis: "gaap", ...first, low: 4.29, high: 4.39, mid: 4.34 }),
        row({ ...year, basis: "gaap", ...second, low: 4.54, high: 4.57, mid: 4.555, quote }),
      ]).periods;
      expect(periods.map((period) => [period.basis, period.updates[1].earlier])).toEqual([
        ["gaap", { low: 4.29, high: 4.39, mid: 4.34, read: true }],
        ["non_gaap", { low: 5, high: 5.1, mid: 5.05, read: true }],
      ]);
      // without the earlier release the words do not say which range is whose: nothing is named
      const [alone] = build([row({ ...year, ...second, low: 5.36, high: 5.39, mid: 5.375, quote })]).periods;
      expect(alone.updates[0]).not.toHaveProperty("earlier");
    });

    it("finds the held figures across a split, as the earlier release wrote them or on the new share basis", () => {
      const splits = [{ date: "2026-03-16", ratio: 2 }];
      const quote = (earlier: string) => `Adjusted EPS of $1.30 to $1.40, up from ${earlier}.`;
      for (const earlier of ["$2.40 to $2.60", "$1.20 to $1.30"]) {
        const [period] = buildDeskCompanyGuidance({
          doc, guidanceVersion: "g-test", standard: "v-test", builtAt: "2026-11-22T00:00:00Z", splits,
          rows: [row({ ...year, ...first, low: 2.4, high: 2.6, mid: 2.5 }), row({ ...year, ...second, low: 1.3, high: 1.4, mid: 1.35, quote: quote(earlier) })],
        }).periods;
        expect(period.updates[1].earlier).toEqual({ low: 1.2, high: 1.3, mid: 1.25, read: true });
      }
    });
  });
});

describe("desk company splits and dividends", () => {
  const price = (date: string, close: string, dividend = "", splitRatio = "", distribution = "") => ({ date, close, dividend, splitRatio, distribution });

  it("lists splits, distributions and dividends newest first and sums the last year's dividends", () => {
    const out = buildDeskCompanyActions({
      cik: 7, ticker: "GUID", builtAt: "2026-11-22T00:00:00Z",
      rows: [price("2014-06-09", "90", "", "7.0"), price("2021-08-02", "100", "", "0.125"), price("2024-04-02", "150", "", "", "1.253"), price("2025-11-10", "200", "0.26"),
        price("2026-02-09", "210", "0.26"), price("2026-05-11", "220", "0.27"), price("2026-08-10", "230", "0.27"), price("2026-11-12", "240", "0.27"), price("2026-11-20", "250")],
    })!;
    expect(out).toMatchObject({ pricesAsOf: "2026-11-20", lastClose: 250, dividendsLastYear: 1.07 });
    expect(out.splits).toEqual([{ date: "2021-08-02", ratio: 0.125 }, { date: "2014-06-09", ratio: 7 }]);
    expect(out.distributions).toEqual([{ date: "2024-04-02", factor: 1.253 }]);
    expect(out.dividends.map((dividend) => dividend.date)).toEqual(["2026-11-12", "2026-08-10", "2026-05-11", "2026-02-09", "2025-11-10"]);
  });

  it("adds up the last year's dividends on today's share basis across a split", () => {
    // $0.50 a quarter, then a 2-for-1 split, then $0.26 a quarter: four quarters of today's share pay 0.25 + 0.25 + 0.26 + 0.26
    const out = buildDeskCompanyActions({
      cik: 7, ticker: "GUID", builtAt: "",
      rows: [price("2025-12-01", "200", "0.5"), price("2026-03-02", "210", "0.5"), price("2026-04-01", "105", "", "2"), price("2026-06-01", "110", "0.26"), price("2026-09-01", "115", "0.26"), price("2026-11-20", "120")],
    })!;
    expect(out.dividendsLastYear).toBe(1.02);
    expect(out.dividends.map((dividend) => dividend.amount)).toEqual([0.26, 0.26, 0.5, 0.5]);
    expect(out).not.toHaveProperty("largeDividendsLastYear");
    expect(lastYearDividends([{ date: "2026-01-01", amount: 1, previousClose: 50 }], [{ date: "2026-02-01", ratio: 0.5 }])).toEqual({ dividendsLastYear: 2 });
  });

  it("divides the earlier dividends by a later spin-off's factor, and keeps special and liquidating payments apart", () => {
    // $0.18 a quarter; a spin-off left the price at 1/6.665 of what it was (Corteva, October 2026)
    const spin = buildDeskCompanyActions({
      cik: 7, ticker: "GUID", builtAt: "",
      rows: [price("2025-11-28", "430", "0.18"), price("2026-03-02", "440", "0.18"), price("2026-06-01", "450", "0.18"), price("2026-10-01", "67", "", "", "6.665"), price("2026-11-16", "66", "0.18"), price("2026-11-20", "68")],
    })!;
    expect(spin.dividendsLastYear).toBe(0.26102);
    // a $13.60 special at a price of 240 stays a dividend; $3 at a close of 0.95 and $1 at 1.10 are liquidating payments
    const out = buildDeskCompanyActions({
      cik: 7, ticker: "GUID", builtAt: "",
      rows: [price("2025-12-30", "240"), price("2026-01-02", "236", "13.6"), price("2026-06-01", "0.95"), price("2026-06-02", "0.6", "3"), price("2026-09-01", "1.10"), price("2026-09-02", "0.7", "1"), price("2026-11-20", "0.7")],
    })!;
    expect(out).toMatchObject({ dividendsLastYear: 13.6, largeDividendsLastYear: 4 });
    // a dividend on the first row has no close before it and counts as a dividend
    expect(lastYearDividends([{ date: "2026-01-02", amount: 5, previousClose: 0 }], [])).toEqual({ dividendsLastYear: 5 });
  });

  it("keeps ten years of dividends and returns nothing without prices", () => {
    const out = buildDeskCompanyActions({ cik: 7, ticker: "GUID", builtAt: "", rows: [price("2010-01-05", "10", "0.5"), price("2026-11-20", "250")] })!;
    expect(out.dividends).toEqual([]);
    expect(out.dividendsLastYear).toBe(0);
    expect(buildDeskCompanyActions({ cik: 7, ticker: "GUID", builtAt: "", rows: [] })).toBeNull();
  });
});
