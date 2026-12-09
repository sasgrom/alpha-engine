/**
 * Fixture of a bank's sector figures for the sector set tests only: a made-up company (none of these figures is a
 * real company's) with one fiscal year and the last four quarters, in round figures, so that every line of the card
 * can be worked out by hand. The fiscal year reads every line by its first way (the filed total); the last four
 * quarters read the provision and the loans by their second way. Its FR Y-9C reports are made up too.
 */
import type { DeskBankCapitalCompany, DeskBankCapitalQuarter, DeskCompanySectorSet, DeskSectorCompany } from "@contracts/desk-company";

type Lines = Record<string, Array<number | null>>;

const FIGURES: Lines = {
  fiscalYear: [100, 120], netIncome: [100, 120],
  netInterestIncome: [30, 33], noninterestIncome: [20, 22], noninterestExpense: [25, 27.5],
  // the last four quarters file no provision line: net interest income less net interest income after the provision
  provision: [5, null], netInterestAfterProvision: [null, 27], pretax: [130, 150],
  chargeOffs: [8, 9], recoveries: [2, 3],
  assets: [1000, 1100], equity: [100, 110], deposits: [800, 850],
  // the year files loans before the allowance, the latest quarter loans after it
  loans: [600, null], netLoans: [null, 640], allowance: [12, 13],
  nonaccrual: [6, 6.5], pastDue90: [1, null],
};
const AVERAGES: Lines = { assets: [950, 1050], equity: [95, 105], loans: [580, null], netLoans: [null, 620], allowance: [11, 12.5] };

/** A bank's figures; `figures` and `averages` replace whole lines (a line left out of both is one the facts do not give). */
export function bankFigures(over: { figures?: Lines; averages?: Lines; apart?: Record<string, number[]>; scale?: number } = {}): DeskSectorCompany {
  const scale = over.scale ?? 1;
  const lines = (base: Lines, replaced: Lines | undefined) =>
    Object.fromEntries(Object.entries({ ...base, ...replaced }).map(([key, values]) => [key, values.map((value) => (value === null ? null : value * scale))]));
  return {
    cik: 36966, ticker: "FHN", set: "bank",
    periods: [
      { start: "2025-01-01", end: "2025-12-31", trailing: false, filed: "2026-02-20" },
      { start: "2025-10-01", end: "2026-09-30", trailing: true, filed: "2026-11-03" },
    ],
    figures: lines(FIGURES, over.figures),
    averages: lines(AVERAGES, over.averages),
    apart: over.apart ?? {},
    tags: { assets: ["Assets"] },
  };
}

const QUARTER: Omit<DeskBankCapitalQuarter, "end"> = {
  rssd: 1000001, assets: 1000, cet1: 0.105, cet1Advanced: null, tier1: 0.115, total: 0.13, leverage: 0.09, supplementaryLeverage: null, communityLeverage: false,
};

/** The bank's FR Y-9C reports: the fiscal year's end and the latest quarter's, each quarter replaceable. */
export function bankCapital(over: Partial<Record<string, Partial<DeskBankCapitalQuarter>>> = {}): DeskBankCapitalCompany {
  const ends = ["2025-09-30", "2025-12-31", "2026-03-31", "2026-06-30", "2026-09-30"];
  return {
    cik: 36966, ticker: "FHN", name: "FIXTURE BANK HOLDING COMPANY", rssd: 1000001, linkedBy: "taxNumber",
    quarters: ends.map((end, index) => ({ ...QUARTER, end, cet1: 0.105 + index * 0.001, ...over[end] })),
    apart: [],
  };
}

/** The same bank as the desk serves it (desk.companySectorSet). */
export const bankSectorSet = (company: DeskSectorCompany = bankFigures(), capital: DeskBankCapitalCompany | null = bankCapital()): DeskCompanySectorSet => ({
  rule: "s1", builtAt: "2026-12-08T20:00:00.000Z", source: "SEC companyfacts (each company's own XBRL facts, the nightly cache)", company,
  capital: {
    rule: "rc1", builtAt: "2026-12-09T23:00:00.000Z", through: "2026-09-30",
    source: "the Federal Reserve's FR Y-9C bulk files: the Chicago Fed's copy to 2020-12-31, the National Information Center's from 2021-03-31 to 2026-09-30",
    company: capital, why: capital ? null : "no FR Y-9C report from 2013-03-31 to 2026-09-30 carries the company's tax number (12-3456789): it files no holding company report with the Federal Reserve",
  },
});
