/**
 * A company's debt coming due, from the maturity table of its latest 10-K (rule rf1): the principal it repays in the
 * next twelve months, in each of years two to five and after year five, as the company tagged them in its SEC
 * companyfacts. Pure: the builder reads the files.
 *
 * - Three families of us-gaap elements, read in this order, the first that has a value at the table's date taken whole:
 *   long-term debt (LongTermDebtMaturitiesRepaymentsOfPrincipal...), the rolling variant (...InNextRolling...,
 *   ...InRolling...), and long-term debt with capital (finance) leases (LongTermDebtAndCapitalLeaseObligations...).
 * - Only 10-K and 10-KT filings and their amendments; each date's figure from the filing that first reported it.
 * - The table counts only when it is for the balance sheet of the company's latest 10-K (the newest date of total
 *   assets filed in a 10-K): a company that stopped tagging the table has none, not an old one.
 * - A year the company did not tag stays empty (unknown), never zero.
 */
import type { DeskDebtMaturities } from "../../contracts/desk-company";

export const DEBT_MATURITY_RULE = "rf1";

export interface DebtMaturityFamily {
  id: "debt" | "rolling" | "withLeases";
  /** Next twelve months, years two to five, after year five. */
  elements: [string, string, string, string, string, string];
}

export const DEBT_MATURITY_FAMILIES: DebtMaturityFamily[] = [
  {
    id: "debt",
    elements: [
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths",
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInYearTwo",
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInYearThree",
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFour",
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInYearFive",
      "LongTermDebtMaturitiesRepaymentsOfPrincipalAfterYearFive",
    ],
  },
  {
    id: "rolling",
    elements: [
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInNextRollingTwelveMonths",
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInRollingYearTwo",
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInRollingYearThree",
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInRollingYearFour",
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInRollingYearFive",
      "LongTermDebtMaturitiesRepaymentsOfPrincipalInRollingAfterYearFive",
    ],
  },
  {
    id: "withLeases",
    elements: [
      "LongTermDebtAndCapitalLeaseObligationsRepaymentsOfPrincipalInNextTwelveMonths",
      "LongTermDebtAndCapitalLeaseObligationsMaturitiesRepaymentsOfPrincipalInYearTwo",
      "LongTermDebtAndCapitalLeaseObligationsMaturitiesRepaymentsOfPrincipalInYearThree",
      "LongTermDebtAndCapitalLeaseObligationsMaturitiesRepaymentsOfPrincipalInYearFour",
      "LongTermDebtAndCapitalLeaseObligationsMaturitiesRepaymentsOfPrincipalInYearFive",
      "LongTermDebtAndCapitalLeaseObligationsMaturitiesRepaymentsOfPrincipalAfterYearFive",
    ],
  },
];

/** The annual reports read: 10-K and 10-KT and their amendments. */
const ANNUAL = /^(10-K|10-KT)(\/A)?$/;

export type DebtMaturities = DeskDebtMaturities;

type Row = { start?: unknown; end?: unknown; val?: unknown; filed?: unknown; form?: unknown };
type Gaap = Record<string, { units?: Record<string, unknown> }>;

/** Each date's value of an instant element in annual reports, from its earliest filing. */
function annualInstants(gaap: Gaap, element: string): Map<string, { value: number; filed: string }> {
  const out = new Map<string, { value: number; filed: string }>();
  const rows = gaap[element]?.units?.USD;
  if (!Array.isArray(rows)) return out;
  for (const row of rows as Row[]) {
    if (typeof row.end !== "string" || typeof row.filed !== "string" || typeof row.val !== "number" || !Number.isFinite(row.val)) continue;
    if (typeof row.form !== "string" || !ANNUAL.test(row.form) || typeof row.start === "string") continue;
    const known = out.get(row.end);
    if (!known || row.filed < known.filed) out.set(row.end, { value: row.val, filed: row.filed });
  }
  return out;
}

/**
 * The interest on finance leases of the fiscal year that ends at the company's latest 10-K balance sheet (the lease
 * note's FinanceLeaseInterestExpense, a year of 350 to 380 days, from its first 10-K filing); null where not tagged.
 * Interest expense holds it under ASC 842, while the balance sheet's borrowings lines leave the lease liabilities out.
 */
export function financeLeaseInterest(document: unknown): { end: string; value: number } | null {
  const gaap = (document as { facts?: { "us-gaap"?: Gaap } } | null)?.facts?.["us-gaap"];
  if (!gaap) return null;
  const latest = [...annualInstants(gaap, "Assets").keys()].sort().at(-1);
  const rows = gaap.FinanceLeaseInterestExpense?.units?.USD;
  if (!latest || !Array.isArray(rows)) return null;
  let found: { value: number; filed: string } | null = null;
  for (const row of rows as Row[]) {
    if (row.end !== latest || typeof row.start !== "string" || typeof row.filed !== "string" || typeof row.val !== "number" || !Number.isFinite(row.val)) continue;
    if (typeof row.form !== "string" || !ANNUAL.test(row.form)) continue;
    const days = (Date.parse(latest) - Date.parse(row.start)) / 86_400_000;
    if (days < 350 || days > 380) continue;
    if (!found || row.filed < found.filed) found = { value: row.val, filed: row.filed };
  }
  return found ? { end: latest, value: found.value } : null;
}

/**
 * The company's latest 10-K: the newest balance sheet date filed in an annual report and the filing that first reported
 * it (its accession, for the filing's own XBRL). Null without one.
 */
export function latestAnnualFiling(document: unknown): { end: string; accession: string; filed: string; form: string } | null {
  const rows = (document as { facts?: { "us-gaap"?: Gaap } } | null)?.facts?.["us-gaap"]?.Assets?.units?.USD;
  if (!Array.isArray(rows)) return null;
  let found: { end: string; accession: string; filed: string; form: string } | null = null;
  for (const row of rows as (Row & { accn?: unknown })[]) {
    if (typeof row.end !== "string" || typeof row.filed !== "string" || typeof row.accn !== "string" || typeof row.form !== "string") continue;
    if (!ANNUAL.test(row.form) || typeof row.start === "string") continue;
    if (!found || row.end > found.end || (row.end === found.end && row.filed < found.filed)) found = { end: row.end, accession: row.accn, filed: row.filed, form: row.form };
  }
  return found;
}

/** The maturity table of the company's latest 10-K, or why there is none. */
export function debtMaturities(document: unknown): DebtMaturities | string {
  const gaap = (document as { facts?: { "us-gaap"?: Gaap } } | null)?.facts?.["us-gaap"];
  if (!gaap) return "no US GAAP facts in the company's SEC file";
  const assets = annualInstants(gaap, "Assets");
  if (!assets.size) return "no balance sheet filed in a 10-K";
  const latest = [...assets.keys()].sort().at(-1)!;
  let newest: string | null = null;
  for (const family of DEBT_MATURITY_FAMILIES) {
    const tables = family.elements.map((element) => annualInstants(gaap, element));
    const dates = new Set(tables.flatMap((table) => [...table.keys()]));
    for (const date of dates) if (!newest || date > newest) newest = date;
    if (!dates.has(latest)) continue;
    const due = tables.map((table) => table.get(latest)?.value ?? null) as DebtMaturities["due"];
    const filed = tables.map((table) => table.get(latest)?.filed).filter((day): day is string => !!day).sort()[0];
    return { end: latest, filed, family: family.id, due, total: due.reduce<number>((sum, value) => sum + (value ?? 0), 0), source: "companyfacts", scope: null };
  }
  return newest ? `the latest 10-K (balance sheet of ${latest}) tags no maturity table; the newest is of ${newest}` : "no maturity table of long-term debt in any 10-K";
}
