/**
 * A made-up debt and refinancing file for the desk's tests, built by the real code (worker/lib/debt-maturities.ts and
 * worker/lib/debt-refinancing.ts) from invented SEC facts, the test Screener's rows and the bonds fixture's yields.
 * Apple: a whole maturity table and a refinancing figure; Nvidia: no interest expense, a table last tagged years ago;
 * every other company: no SEC file.
 */
import { DESK_COMPANY_SCHEMA_VERSION, type DeskDebtRefinancing, type DeskScreenCompany } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { debtMaturities, financeLeaseInterest } from "../../worker/lib/debt-maturities";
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
  1045810: {
    facts: {
      "us-gaap": {
        Assets: element(instant("2026-01-25", 160e9, "2026-02-26")),
        LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths: element(instant("2019-01-27", 1e9, "2019-02-21")),
      },
    },
  },
};

export function debtFixture(screen: DeskScreenCompany[], companies: DeskCompany[]): DeskDebtRefinancing {
  const bonds = bondsFixture();
  const yields = ratingYields(bonds);
  const rows = new Map(screen.map((row) => [row.cik, row]));
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION,
    rule: DEBT_REFINANCING_RULE,
    builtAt: "2026-12-09T15:00:00.000Z",
    source: "test",
    yieldsBuiltAt: bonds.builtAt,
    companies: companies.map((company) => debtRefinancing({
      company: { cik: company.cik, ticker: company.ticker, sector: company.sector, marketCap: company.marketCap },
      screen: rows.get(company.cik) ?? null,
      maturities: FACTS[company.cik] ? debtMaturities(FACTS[company.cik]) : "no file of the company in the SEC companyfacts cache",
      yields,
      leaseInterest: FACTS[company.cik] ? financeLeaseInterest(FACTS[company.cik]) : null,
    })),
  };
}
