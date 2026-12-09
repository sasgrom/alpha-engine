import { describe, expect, it } from "vitest";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskBankCapital, type DeskSectorSets } from "../../contracts/desk-company";
import { bankCapital, bankFigures } from "../../src/desk/sector-sets-fixture";
import { companySectorSet, sectorFigures, type SectorFactsSpec } from "./sector-facts";

const SPEC: SectorFactsSpec = {
  anchor: { flow: "netIncome", balance: "assets" },
  concepts: [
    { key: "netIncome", kind: "flow", tags: ["NetIncomeLoss", "ProfitLoss"] },
    { key: "expense", kind: "flow", tags: ["NoninterestExpense"] },
    { key: "assets", kind: "balance", tags: ["Assets"] },
    { key: "allowance", kind: "balance", tags: ["AllowanceNew", "AllowanceOld"] },
    { key: "chargeOffs", kind: "flow", agree: true, tags: ["WriteOffNew", "WriteOffOld"] },
    { key: "nonaccrual", kind: "balance", agree: true, tags: ["NonaccrualNew", "NonaccrualOld"] },
  ],
};

type Row = { start?: string; end: string; val: number; filed: string; form?: string };
/** Facts as companyfacts gives them; a row with no form of its own comes from an annual report. */
const usd = (rows: Row[]) => ({ units: { USD: rows.map((row) => ({ form: "10-K", ...row })) } });
const document = (gaap: Record<string, { units: Record<string, Row[]> }>) => ({ facts: { "us-gaap": gaap } });

/** A calendar-year company with two fiscal years and three quarters of the next. */
function company() {
  return document({
    NetIncomeLoss: usd([
      { start: "2024-01-01", end: "2024-12-31", val: 100, filed: "2025-02-20" },
      // the next 10-K repeats the year, restated: the first filing stands
      { start: "2024-01-01", end: "2024-12-31", val: 90, filed: "2026-02-20" },
      { start: "2025-01-01", end: "2025-12-31", val: 120, filed: "2026-02-20" },
      { start: "2025-01-01", end: "2025-03-31", val: 25, filed: "2025-05-01" },
      { start: "2025-01-01", end: "2025-09-30", val: 80, filed: "2025-11-01" },
      { start: "2025-07-01", end: "2025-09-30", val: 30, filed: "2025-11-01" },
      { start: "2026-01-01", end: "2026-06-30", val: 70, filed: "2026-08-01" },
      { start: "2026-01-01", end: "2026-09-30", val: 110, filed: "2026-11-01" },
      { start: "2026-07-01", end: "2026-09-30", val: 40, filed: "2026-11-01" },
    ]),
    NoninterestExpense: usd([
      { start: "2024-01-01", end: "2024-12-31", val: 60, filed: "2025-02-20" },
      { start: "2025-01-01", end: "2025-12-31", val: 64, filed: "2026-02-20" },
      // the year to date is filed, the same span a year earlier is not: no last four quarters for this line
      { start: "2026-01-01", end: "2026-09-30", val: 50, filed: "2026-11-01" },
    ]),
    Assets: usd([
      { end: "2023-12-31", val: 1000, filed: "2024-02-20" },
      { end: "2024-12-31", val: 1100, filed: "2025-02-20" },
      { end: "2025-03-31", val: 1120, filed: "2025-05-01" },
      { end: "2025-06-30", val: 1140, filed: "2025-08-01" },
      { end: "2025-09-30", val: 1160, filed: "2025-11-01" },
      { end: "2025-12-31", val: 1200, filed: "2026-02-20" },
      { end: "2026-03-31", val: 1210, filed: "2026-05-01" },
      { end: "2026-06-30", val: 1220, filed: "2026-08-01" },
      { end: "2026-09-30", val: 1260, filed: "2026-11-01" },
    ]),
    // the allowance changed its element with the 2025 filings, and no quarter of 2025 gives it
    AllowanceOld: usd([{ end: "2023-12-31", val: 10, filed: "2024-02-20" }, { end: "2024-12-31", val: 12, filed: "2025-02-20" }]),
    AllowanceNew: usd([{ end: "2025-12-31", val: 16, filed: "2026-02-20" }, { end: "2026-09-30", val: 18, filed: "2026-11-01" }]),
  });
}

describe("a company's sector figures from its SEC companyfacts", () => {
  it("reads the fiscal years as first filed and the last four quarters from the year, the new year to date and the same span a year earlier", () => {
    const out = sectorFigures(company(), SPEC)!;
    expect(out.periods).toEqual([
      { start: "2024-01-01", end: "2024-12-31", trailing: false, filed: "2025-02-20" },
      { start: "2025-01-01", end: "2025-12-31", trailing: false, filed: "2026-02-20" },
      { start: "2025-10-01", end: "2026-09-30", trailing: true, filed: "2026-11-01" },
    ]);
    // 120 + 110 - 80
    expect(out.figures.netIncome).toEqual([100, 120, 150]);
    expect(out.figures.expense).toEqual([60, 64, null]);
    expect(out.figures.assets).toEqual([1100, 1200, 1260]);
    expect(out.tags).toEqual({ netIncome: ["NetIncomeLoss"], expense: ["NoninterestExpense"], assets: ["Assets"], allowance: ["AllowanceNew", "AllowanceOld"], chargeOffs: [], nonaccrual: [] });
    expect(out.apart).toEqual({});
  });

  it("averages the balance sheets filed from a period's start to its end, or its start and end alone where a quarter between gives no figure", () => {
    const out = sectorFigures(company(), SPEC)!;
    // 2024 has no quarter on file: the two year-ends; 2025 and the last four quarters have every quarter
    expect(out.averages.assets).toEqual([(1000 + 1100) / 2, (1100 + 1120 + 1140 + 1160 + 1200) / 5, (1160 + 1200 + 1210 + 1220 + 1260) / 5]);
    // the allowance: an element of the chain at each date; the quarters of 2025 give none, so the year's two ends; no balance a year before the last quarter
    expect(out.figures.allowance).toEqual([12, 16, 18]);
    expect(out.averages.allowance).toEqual([11, 14, null]);
  });

  it("takes a fiscal year from the first element of the chain that gives it", () => {
    const facts = company().facts["us-gaap"];
    const out = sectorFigures(document({ ...facts, NetIncomeLoss: usd(facts.NetIncomeLoss.units.USD.filter((row) => row.end > "2025-01-01")), ProfitLoss: usd([
      { start: "2024-01-01", end: "2024-12-31", val: 101, filed: "2025-02-20" },
      { start: "2025-01-01", end: "2025-12-31", val: 121, filed: "2026-02-20" },
    ]) }), SPEC)!;
    expect(out.figures.netIncome).toEqual([101, 120, 150]);
    expect(out.tags.netIncome).toEqual(["NetIncomeLoss", "ProfitLoss"]);
  });

  it("reads a period from its first report: a figure given only later, as a comparative, is not read", () => {
    const facts = company().facts["us-gaap"];
    const out = sectorFigures(document({
      ...facts,
      // the element adopted with the 2025 report, which repeats the end of 2024 as a comparative on another basis
      AllowanceNew: usd([...facts.AllowanceNew.units.USD, { end: "2024-12-31", val: 99, filed: "2026-02-20" }]),
      NoninterestExpense: usd([
        // 2024 given only with the next year's report; 2025 in an amendment 23 days after the report
        { start: "2024-01-01", end: "2024-12-31", val: 60, filed: "2026-02-20" },
        { start: "2025-01-01", end: "2025-12-31", val: 64, filed: "2026-03-15" },
      ]),
    }), SPEC)!;
    // the element first filed with the 2024 report stands, at the period's end and in the average
    expect(out.figures.allowance).toEqual([12, 16, 18]);
    expect(out.averages.allowance).toEqual([11, 14, null]);
    expect(out.figures.expense).toEqual([null, 64, null]);
    // a later report that restates net income does not move the day the year was first reported
    expect(out.periods[0].filed).toBe("2025-02-20");
    // an amendment later than the window is a later report
    const slow = sectorFigures(document({ ...facts, NoninterestExpense: usd([{ start: "2025-01-01", end: "2025-12-31", val: 64, filed: "2026-03-23" }]) }), SPEC)!;
    expect(slow.figures.expense).toEqual([null, null, null]);
  });

  it("reads only the company's own periodic reports", () => {
    const facts = company().facts["us-gaap"];
    // the same day as its annual report the registrant files an 8-K with another company's statements under the same elements
    const out = sectorFigures(document({
      ...facts,
      NetIncomeLoss: usd([{ start: "2025-01-01", end: "2025-12-31", val: 790, filed: "2026-02-20", form: "8-K" }, ...facts.NetIncomeLoss.units.USD]),
      Assets: usd([{ end: "2025-12-31", val: 6000, filed: "2026-02-20", form: "8-K" }, ...facts.Assets.units.USD]),
      NoninterestExpense: usd([...facts.NoninterestExpense.units.USD.slice(0, 1), { start: "2025-01-01", end: "2025-12-31", val: 300, filed: "2026-02-20", form: "8-K" }]),
    }), SPEC)!;
    expect([out.figures.netIncome[1], out.figures.assets[1], out.figures.expense[1]]).toEqual([120, 1200, null]);
    // an amended annual report and a quarterly report are the company's own
    const own = sectorFigures(document({ ...facts, NoninterestExpense: usd([{ start: "2025-01-01", end: "2025-12-31", val: 64, filed: "2026-03-01", form: "10-K/A" }]) }), SPEC)!;
    expect(own.figures.expense[1]).toBe(64);
    expect(sectorFigures(document({ NetIncomeLoss: usd([{ start: "2025-01-01", end: "2025-12-31", val: 5, filed: "2026-02-20", form: "S-1" }]) }), SPEC)).toBeNull();
  });

  it("reads no figure where a report gives a total under two elements that stand apart", () => {
    const facts = company().facts["us-gaap"];
    const out = sectorFigures(document({
      ...facts,
      // 2024: one element; 2025: the two stand apart (a total and a part of it); the last four quarters: the two agree within 2%
      WriteOffNew: usd([
        { start: "2025-01-01", end: "2025-12-31", val: 3, filed: "2026-02-20" },
        { start: "2025-01-01", end: "2025-09-30", val: 30, filed: "2025-11-01" },
        { start: "2026-01-01", end: "2026-09-30", val: 40, filed: "2026-11-01" },
      ]),
      WriteOffOld: usd([
        { start: "2024-01-01", end: "2024-12-31", val: 50, filed: "2025-02-20" },
        { start: "2025-01-01", end: "2025-12-31", val: 38, filed: "2026-02-20" },
      ]),
      NonaccrualNew: usd([{ end: "2025-12-31", val: 100, filed: "2026-02-20" }, { end: "2026-09-30", val: 260, filed: "2026-11-01" }]),
      NonaccrualOld: usd([{ end: "2024-12-31", val: 90, filed: "2025-02-20" }, { end: "2025-12-31", val: 101, filed: "2026-02-20" }, { end: "2026-09-30", val: 32, filed: "2026-11-01" }]),
    }), SPEC)!;
    // the last four quarters need the fiscal year, whose two figures stand apart
    expect(out.figures.chargeOffs).toEqual([50, null, null]);
    expect(out.figures.nonaccrual).toEqual([90, 100, null]);
    expect(out.apart).toEqual({ chargeOffs: [1, 2], nonaccrual: [2] });
    // no average over a date with two figures
    expect(out.averages.nonaccrual).toEqual([null, 95, null]);
    // the same facts under elements that need not agree: the first of the chain is read
    const ordered = sectorFigures(document({ ...facts, AllowanceNew: usd([{ end: "2025-12-31", val: 16, filed: "2026-02-20" }]), AllowanceOld: usd([{ end: "2025-12-31", val: 99, filed: "2026-02-20" }]) }), SPEC)!;
    expect([ordered.figures.allowance[1], ordered.apart]).toEqual([16, {}]);
  });

  it("dates a period by the earliest filing of any element of the anchor", () => {
    const facts = company().facts["us-gaap"];
    // net income of the company first tagged a year late; the group's net income was in the first report
    const out = sectorFigures(document({
      ...facts,
      NetIncomeLoss: usd(facts.NetIncomeLoss.units.USD.filter((row) => !(row.end === "2024-12-31" && row.filed === "2025-02-20"))),
      ProfitLoss: usd([{ start: "2024-01-01", end: "2024-12-31", val: 101, filed: "2025-02-20" }]),
    }), SPEC)!;
    expect(out.periods[0]).toEqual({ start: "2024-01-01", end: "2024-12-31", trailing: false, filed: "2025-02-20" });
    expect(out.figures.netIncome).toEqual([101, 120, 150]);
    expect(out.figures.expense[0]).toBe(60);
  });

  it("shows no last four quarters when the fiscal year is the newest filing, and keeps the last ten years", () => {
    const years = Array.from({ length: 12 }, (_, index) => 2014 + index);
    const out = sectorFigures(document({
      NetIncomeLoss: usd(years.map((year) => ({ start: `${year}-01-01`, end: `${year}-12-31`, val: year, filed: `${year + 1}-02-20` }))),
      Assets: usd(years.map((year) => ({ end: `${year}-12-31`, val: 10 * year, filed: `${year + 1}-02-20` }))),
    }), SPEC)!;
    expect(out.periods.map((period) => period.end.slice(0, 4))).toEqual(years.slice(-10).map(String));
    expect(out.periods.every((period) => !period.trailing)).toBe(true);
    expect(out.figures.expense).toEqual(Array(10).fill(null));
    expect(out.averages.assets[0]).toBe((10 * 2015 + 10 * 2016) / 2);
  });

  it("gives nothing for a document without a fiscal year of the anchor", () => {
    expect(sectorFigures(null, SPEC)).toBeNull();
    expect(sectorFigures({ facts: { "ifrs-full": {} } }, SPEC)).toBeNull();
    expect(sectorFigures(document({ NetIncomeLoss: usd([{ start: "2026-01-01", end: "2026-03-31", val: 5, filed: "2026-05-01" }]) }), SPEC)).toBeNull();
  });
});

describe("a company's sector set as the desk serves it", () => {
  const sets: DeskSectorSets = { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, rule: "s1", builtAt: "2026-12-09T20:00:00.000Z", source: "SEC companyfacts", companies: [bankFigures()], unread: [] };
  const capital: DeskBankCapital = {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, rule: "rc1", builtAt: "2026-12-09T23:00:00.000Z", source: "the FR Y-9C files",
    files: [{ end: "2026-09-30", file: "BHCF20260930.ZIP", sha256: "0".repeat(64), from: "nic" }],
    companies: [bankCapital()], unread: [{ cik: 1, ticker: "XYZ", why: "it files no holding company report" }],
  };

  it("joins the company's FR Y-9C reports, or the reason it has none, to its figures", () => {
    const served = companySectorSet(sets, 36966, capital)!;
    expect([served.rule, served.company.ticker, served.capital?.rule, served.capital?.through, served.capital?.company?.rssd, served.capital?.why]).toEqual(["s1", "FHN", "rc1", "2026-09-30", 1000001, null]);
    const other = companySectorSet({ ...sets, companies: [{ ...bankFigures(), cik: 1, ticker: "XYZ" }] }, 1, capital)!;
    expect([other.capital?.company, other.capital?.why]).toEqual([null, "it files no holding company report"]);
    const notRead = companySectorSet({ ...sets, companies: [{ ...bankFigures(), cik: 2, ticker: "NEW" }] }, 2, capital)!;
    expect(notRead.capital?.why).toBe("the company was not read when the capital file was built");
    // no capital file: no capital; no set reads the company: nothing
    expect(companySectorSet(sets, 36966)!.capital).toBeNull();
    expect(companySectorSet(sets, 99, capital)).toBeNull();
    expect(companySectorSet(null, 36966, capital)).toBeNull();
  });
});
