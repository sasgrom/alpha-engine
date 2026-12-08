/**
 * Fixture of a bank's sector figures for the sector set tests only: a made-up company (none of these figures is a
 * real company's) with one fiscal year and the last four quarters, in round figures, so that every line of the card
 * can be worked out by hand. The fiscal year reads every line by its first way (the filed total); the last four
 * quarters read the provision and the loans by their second way.
 */
import type { DeskCompanySectorSet, DeskSectorCompany } from "@contracts/desk-company";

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

/** The same bank as the desk serves it (desk.companySectorSet). */
export const bankSectorSet = (company: DeskSectorCompany = bankFigures()): DeskCompanySectorSet => ({
  rule: "s1", builtAt: "2026-12-08T20:00:00.000Z", source: "SEC companyfacts (each company's own XBRL facts, the nightly cache)", company,
});
