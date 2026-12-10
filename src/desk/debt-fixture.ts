/**
 * A made-up debt and refinancing file for the desk's tests, built by the real code (worker/lib/debt-maturities.ts and
 * worker/lib/debt-refinancing.ts) from invented SEC facts, the test Screener's rows and the bonds fixture's yields.
 * Apple: a whole maturity table and a refinancing figure; Nvidia: no interest expense, a table last tagged years ago;
 * Microsoft: no table in companyfacts, the 10-K's own table for its senior notes (rule rf2); every other company: no
 * SEC file. The alternate files: Microsoft's notes one by one instead (rule rf3, "notes") or a reading of its debt
 * note's text (rule rf4, "text"), and Nvidia without debt.
 */
import { DESK_COMPANY_SCHEMA_VERSION, type DeskDebtRefinancing, type DeskScreenCompany } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { filingMaturities, noteMaturities, type FilingFact, type NoteMaturityDate } from "../../worker/lib/debt-filing-facts";
import { debtMaturities, financeLeaseInterest, latestAnnualFiling } from "../../worker/lib/debt-maturities";
import { textMaturities, type DebtTextReading } from "../../worker/lib/debt-text-read";
import { DEBT_REFINANCING_RULE, debtRefinancing, ratingYields } from "../../worker/lib/debt-refinancing";
import { bondsFixture } from "./bonds-fixture";

const instant = (end: string, val: number, filed: string) => ({ end, val, form: "10-K", filed });
const element = (...rows: ReturnType<typeof instant>[]) => ({ units: { USD: rows } });

/** Invented companyfacts documents by CIK. */
const FACTS: Record<number, unknown> = {
  320193: {
    facts: {
      "us-gaap": {
        Assets: element(instant("2025-09-27", 359e9, "2025-10-31"), instant("2026-09-26", 372e9, "2026-10-30")),
        LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths: element(instant("2026-09-26", 9.99e9, "2026-10-30")),
        LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo: element(instant("2026-09-26", 9.3e9, "2026-10-30")),
        LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree: element(instant("2026-09-26", 5.17e9, "2026-10-30")),
        LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFour: element(instant("2026-09-26", 4.96e9, "2026-10-30")),
        LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFive: element(instant("2026-09-26", 3.75e9, "2026-10-30")),
        LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive: element(instant("2026-09-26", 45.51e9, "2026-10-30")),
        FinanceLeaseInterestExpense: { units: { USD: [{ start: "2025-09-28", end: "2026-09-26", val: 0.4e9, form: "10-K", filed: "2026-10-30" }] } },
      },
    },
  },
  789019: {
    facts: {
      "us-gaap": {
        Assets: { units: { USD: [{ end: "2026-06-30", val: 620e9, form: "10-K", filed: "2026-07-30", accn: "0000950170-26-000001" }] } },
      },
    },
  },
  1045810: {
    facts: {
      "us-gaap": {
        Assets: element(instant("2026-01-25", 160e9, "2026-02-26")),
        LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths: element(instant("2019-01-27", 1e9, "2019-02-21")),
      },
    },
  },
};

/** Invented facts of the 10-Ks' own XBRL by CIK (worker/debt-filings-fetch.mts stores them). */
const senior = (element: string, value: number): FilingFact => ({ element, instant: "2026-06-30", dims: [["us-gaap:LongtermDebtTypeAxis", "us-gaap:SeniorNotesMember"]], value });
const FILINGS: Record<number, FilingFact[]> = {
  789019: [
    { element: "LongTermDebt", instant: "2026-06-30", dims: [], value: 40e9 },
    senior("LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths", 3e9),
    senior("LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo", 2.5e9),
    senior("LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree", 0),
    senior("LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFour", 4e9),
    senior("LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFive", 1.5e9),
    senior("LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive", 27e9),
  ],
};

/**
 * Microsoft's notes one by one, for the alternate file (rule rf3): a note due February 2027 (year one), a term loan
 * with a tagged maturity date in March 2028 (year two), a note due August 2028 (year three), notes due in fiscal 2030
 * (year four, the fiscal year ending June 30, 2030) and notes due 2040 to 2050 (after year five); a note due in
 * calendar 2028 straddles years two and three and commercial paper names no year: both are left out.
 */
const note = (member: string, value: number, element = "DebtInstrumentCarryingAmount"): FilingFact => ({ element, instant: "2026-06-30", dims: [["us-gaap:DebtInstrumentAxis", `msft:${member}`]], value });
const NOTES: FilingFact[] = [
  { element: "LongTermDebt", instant: "2026-06-30", dims: [], value: 40e9 },
  note("NotesDueFebruary2027Member", 3e9),
  note("TermLoanMember", 1.5e9, "DebtInstrumentFaceAmount"),
  note("NotesDueAugust2028Member", 2.5e9),
  note("NotesDueFiscal2030Member", 4e9),
  note("NotesDue20402050Member", 20e9),
  note("SeniorNotesDue2028Member", 1e9),
  note("CommercialPaperMember", 0.5e9),
];
const NOTE_DATES: NoteMaturityDate[] = [{ member: "msft:TermLoanMember", date: "2028-03-15" }];

/** Microsoft's debt note as a model read it (rule rf4): its printed schedule, $39.0 billion of its $40 billion. */
const READING: DebtTextReading = {
  ticker: "MSFT", accession: "0000950170-26-000001", filed: "2026-07-30", end: "2026-06-30", kind: "schedule",
  due: [2e9, 3.5e9, 0, 4e9, 2.5e9, 27e9], total: 39e9, debtAtEnd: 40e9, placed: 6, comment: "", round: "test", version: "debt-read-test", model: "claude-haiku-5-5",
};

export type DebtAlternate = false | "notes" | "text";

function maturitiesOf(cik: number, debt: number | null, alternate: DebtAlternate) {
  const document = FACTS[cik];
  if (!document) return "no file of the company in the SEC companyfacts cache";
  const table = debtMaturities(document);
  const filing = typeof table === "string" ? latestAnnualFiling(document) : null;
  if (filing && cik === 789019 && alternate === "notes") return noteMaturities(NOTES, NOTE_DATES, filing.end, filing.filed, debt);
  if (filing && cik === 789019 && alternate === "text") return textMaturities(READING, filing, debt);
  return filing && FILINGS[cik] ? filingMaturities(FILINGS[cik], filing.end, filing.filed, debt) : table;
}

export function debtFixture(screen: DeskScreenCompany[], companies: DeskCompany[], alternate: DebtAlternate = false): DeskDebtRefinancing {
  const bonds = bondsFixture();
  const yields = ratingYields(bonds);
  const rows = new Map(screen.map((row) => [row.cik, alternate && row.cik === 1045810 ? { ...row, debt: 0 } : row]));
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION,
    rule: DEBT_REFINANCING_RULE,
    builtAt: "2026-12-09T15:00:00.000Z",
    source: "test",
    yieldsBuiltAt: bonds.builtAt,
    companies: companies.map((company) => debtRefinancing({
      company: { cik: company.cik, ticker: company.ticker, sector: company.sector, marketCap: company.marketCap },
      screen: rows.get(company.cik) ?? null,
      maturities: maturitiesOf(company.cik, rows.get(company.cik)?.debt ?? null, alternate),
      yields,
      leaseInterest: FACTS[company.cik] ? financeLeaseInterest(FACTS[company.cik]) : null,
    })),
  };
}
