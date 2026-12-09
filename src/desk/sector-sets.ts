/**
 * The sector sets (strategy plan of 2026-12-08, stage 2): the measures of the companies the measurements of an
 * ordinary business do not fit, each line as its regulator defines it. Measurement only: no return claim is made for
 * any line and the lab has run no test of them.
 *
 * - **Figures** come from the company's own XBRL facts (SEC companyfacts, rule s1: worker/lib/sector-facts.ts reads
 *   each concept below by its chain of us-gaap elements, each period from its first report; a figure the company
 *   gave only later, as a comparative, is not read). The page forms every line here.
 * - **A line is not formed from a figure the company's facts do not give.** No zero stands in for an absent line: a
 *   bank whose facts give no recoveries total has no net loss rate. SEC's facts carry only figures filed without a
 *   breakdown and under a standard element, so a total a company files by segment or under its own element is absent.
 * - **Averages** are the mean of the balance sheets the company filed from the period's start to its end (the
 *   year-ends and the quarter-ends between them): the FDIC's method ("beginning-of-period amount plus end-of-period
 *   amount plus any interim periods, divided by the total number of periods"). The Federal Reserve's report averages
 *   the quarters' own average balances, which SEC's facts do not carry.
 * - Every definition was read at its source (research notes "Evidence based investing strategies":
 *   gaps_sector_bank_ratios.md, gaps_sector_financial_firms.md, statement_analysis_procedures.md section 9); where
 *   our line departs from the source's, the line says so.
 *
 * Banks (BANK): the Federal Reserve's Bank Holding Company Performance Report describes the consolidated holding
 * company, which is what a 10-K describes; the FFIEC's Uniform Bank Performance Report and the FDIC's Quarterly
 * Banking Profile define the same ratios for the insured banks. The regulatory capital ratios are not in SEC's facts
 * (filings break them down by entity): they are read from the holding company's own FR Y-9C (rule rc1:
 * worker/lib/fry9c.ts), at each period's end, as the Federal Reserve's files hold them now.
 * Insurers and real estate trusts have no set yet: a combined ratio needs each company's own underwriting expense
 * lines, and funds from operations are not in any filer's XBRL (gaps_sector_insurers_reits.md).
 */
import type { DeskBankCapitalCompany, DeskBankCapitalQuarter, DeskSectorCompany, DeskSectorPeriod, DeskSectorSetKey } from "@contracts/desk-company";
import type { EconomicsCell, EconomicsUnit } from "./economics";

export const SECTOR_SETS_RULE = "s1";

/** The sectors that hold a company some set reads: the company page asks for a set only there. */
export const SECTOR_SET_SECTORS: ReadonlySet<string> = new Set(["Financials"]);

export interface SectorConcept {
  key: string;
  /** A flow runs over the period; a balance stands at its end. */
  kind: "flow" | "balance";
  /** The line in the card's words, for the reason an empty cell gives. */
  label: string;
  /** The us-gaap elements the line has been filed by; the first that gives a period is read. */
  tags: readonly string[];
  /** The elements are names for one total: where a period's first report gives two that stand apart, neither is read. */
  agree?: boolean;
}

/** A company's figures in one period, as a line reads them: each throws the reason when the facts do not give the figure. */
interface At {
  flow(key: string): number;
  balance(key: string): number;
  average(key: string): number;
  /** The same reads, null where the facts do not give the figure (for a line with a second way to its figure). */
  maybe(kind: "flow" | "balance" | "average", key: string): number | null;
  /** A regulatory capital ratio of the FR Y-9C at the period's end. */
  capital(key: CapitalKey): number;
}

/** The ratios of the FR Y-9C a line can read. */
export type CapitalKey = Exclude<keyof DeskBankCapitalQuarter, "end" | "rssd" | "assets" | "communityLeverage">;

export interface SectorLine {
  key: string;
  label: string;
  /** The formula and where it is defined: the row label's hover text, and the method library's entry. */
  about: string;
  unit: EconomicsUnit;
  /** A negative figure is a loss (shown in the down colour). */
  signed?: boolean;
  /** Reported by some companies only: the card leaves the row out where no period has a figure. */
  optional?: boolean;
  read: (at: At) => number;
}

export interface SectorSet {
  key: DeskSectorSetKey;
  /** The card's title and the line under it, and the company in a sentence ("a bank"). */
  title: string;
  subtitle: string;
  noun: string;
  /** Whose definitions the lines follow. */
  source: string;
  about: string;
  /** Our reading where it departs from the source's. */
  reading: string;
  /** What the definitions' own sources say of the lines as a guide to returns. */
  record: string;
  /** What the company's facts cannot answer. */
  unread: string;
  /** The industries read by this set (GICS sub-industry names and Yahoo's, as the desk snapshot carries them). */
  industries: ReadonlySet<string>;
  /** Who the set reads, for the method library. */
  who: string;
  /** The card's sentence for a company of another industry that the set reads by its own statements. */
  byStatements: string;
  /** The flow whose annual durations are the fiscal years, and the balance whose dates are the balance sheets. */
  anchor: { flow: string; balance: string };
  concepts: readonly SectorConcept[];
  /** A group read from another source than SEC's facts says so (`from`): the card shows it only where that source is built. */
  groups: ReadonlyArray<{ key: string; title: string; from?: "fry9c"; lines: readonly SectorLine[] }>;
}

class Unread extends Error {}

const over = (top: number, base: number, what: string): number => {
  if (!(base > 0)) throw new Unread(`${what} not above zero`);
  return top / base;
};

const BHCPR = "The Federal Reserve's Bank Holding Company Performance Report";
const Y9C = "the holding company's FR Y-9C, Schedule HC-R, Part I (\"Regulatory Capital Components and Ratios\")";
/** The day the revised capital rules' ratios start for every holding company (2014 for the advanced approaches companies). */
export const REVISED_CAPITAL_FROM = "2015-03-31";

const UBPR = "The FFIEC's Uniform Bank Performance Report";
const FDIC = "The FDIC's Quarterly Banking Profile";

/** Net income of the company's own shareholders: the filed line, or the whole group's net income less the non-controlling interests' share where the company files those two. */
const netIncome = (at: At): number => at.maybe("flow", "netIncome") ?? at.flow("groupIncome") - at.flow("minorityIncome");
/** How far the two readings of a provision may stand apart and still be one figure. */
export const PROVISION_APART = 0.02;
/**
 * The period's provision: the filed provision line, or net interest income less net interest income after the
 * provision. Where the facts give both and they disagree, neither is shown: either can be the wrong one (Raymond
 * James, fiscal 2023: $292 million filed against $132 million between the two net interest lines; PNC's two stood
 * up to 10% apart until 2019), and nothing in the facts says which.
 */
const provision = (at: At): number => {
  const filed = at.maybe("flow", "provision");
  const after = at.maybe("flow", "netInterestAfterProvision"), before = at.maybe("flow", "netInterestIncome");
  const stated = after === null || before === null ? null : before - after;
  if (filed === null && stated === null) throw new Unread("the company's SEC facts give no provision for credit losses for the period");
  if (filed !== null && stated !== null && Math.abs(filed - stated) > PROVISION_APART * Math.max(Math.abs(filed), Math.abs(stated))) {
    throw new Unread("the company's SEC facts give two different provisions for the period, the filed line and net interest income less net interest income after the provision");
  }
  return filed ?? stated!;
};
/** Loans charged off less recoveries: the facts have to give both totals. */
const netLosses = (at: At): number => at.flow("chargeOffs") - at.flow("recoveries");
const NO_LOANS = "the company's SEC facts give no total of loans";
/** Loans after the allowance: the balance sheet's line, or loans before the allowance less the allowance. */
const netLoans = (at: At): number => {
  const filed = at.maybe("balance", "netLoans");
  if (filed !== null) return filed;
  const gross = at.maybe("balance", "loans");
  if (gross === null) throw new Unread(`${NO_LOANS} at the period's end`);
  return gross - at.balance("allowance");
};
/**
 * Loans before the allowance: the balance sheet's loans after the allowance plus the allowance, else the filed
 * total. The balance sheet's line comes first because the filed total before the allowance is, for some companies,
 * a part of the loans (JPMorgan: $1,300 billion of $1,348 billion at the end of 2024; Texas Capital's two totals
 * stand a quarter apart).
 */
const loans = (at: At): number => {
  const net = at.maybe("balance", "netLoans"), allowance = at.maybe("balance", "allowance");
  if (net !== null && allowance !== null) return net + allowance;
  const filed = at.maybe("balance", "loans");
  if (filed !== null) return filed;
  if (net === null) throw new Unread(`${NO_LOANS} at the period's end`);
  return net + at.balance("allowance");
};
const averageLoans = (at: At): number => {
  const net = at.maybe("average", "netLoans"), allowance = at.maybe("average", "allowance");
  if (net !== null && allowance !== null) return net + allowance;
  const filed = at.maybe("average", "loans");
  if (filed !== null) return filed;
  if (net === null) throw new Unread(`${NO_LOANS} at the period's start and its end`);
  return net + at.average("allowance");
};

const BANK: SectorSet = {
  key: "bank",
  title: "Bank measures",
  subtitle: "The regulators' ratios for a bank holding company, each fiscal year and the last four quarters, from the company's own filings as first reported",
  noun: "a bank",
  source: "The bank regulators' ratio definitions: the Federal Reserve's Bank Holding Company Performance Report, the FFIEC's Uniform Bank Performance Report and the FDIC's Quarterly Banking Profile; the regulatory capital ratios as each holding company reports them on its FR Y-9C",
  about: "The ratios the regulators print for every bank holding company, formed from the company's own statements: what it earns on its assets, what its lending loses, and how it is funded; and its regulatory capital ratios as it reports them to the Federal Reserve. Each fiscal year and the last four quarters, as first reported (the capital ratios as the Federal Reserve holds them now).",
  reading: "The regulators form these ratios from the reports banks file with them; here each line is formed from the company's filings with the SEC. Balances are averaged over the balance sheets filed in the period (the FDIC's method), not over the quarters' own daily averages; net interest income carries no tax-equivalent adjustment; a period is read from its first report, so a figure the company gave only later, as a comparative, is not read; loans before the allowance are the balance sheet's loans plus the allowance; a line is left empty where the company's SEC facts do not give one of its figures, or give two that stand apart. The regulatory capital ratios are not formed: they are the ratios the holding company reports on its FR Y-9C for the quarter that ends on the period's last day, as the Federal Reserve's files hold them now, so an amendment the company filed later replaces the first report; the report is linked to the company by its tax number and checked on total assets.",
  record: "Measurements, not signals: the regulators publish these ratios to describe a bank and to set it beside its peers, and claim no return for them. No test of ours stands behind any line.",
  unread: "Not read: the margin on earning assets (average earning assets are not filed as a line), and the regulatory capital of a company that files no FR Y-9C (a parent of an industrial bank is not a holding company under the Federal Reserve).",
  industries: new Set(["Diversified Banks", "Regional Banks", "Banks - Regional"]),
  who: "Read for the companies of the bank industries and for every other company of the Financials sector whose deposits fund half its assets or more at the last fiscal year's end (custody banks, card banks and brokers that own a bank).",
  byStatements: "The company's industry is not a bank's, and it is read as a bank by its own statements: deposits fund half its assets or more.",
  anchor: { flow: "fiscalYear", balance: "assets" },
  concepts: [
    // the fiscal years are those of net income, of the company or of the whole group
    { key: "fiscalYear", kind: "flow", label: "net income", tags: ["NetIncomeLoss", "ProfitLoss"] },
    { key: "netIncome", kind: "flow", label: "net income", tags: ["NetIncomeLoss"] },
    { key: "groupIncome", kind: "flow", label: "net income", tags: ["ProfitLoss"] },
    { key: "minorityIncome", kind: "flow", label: "share of net income of the non-controlling interests", tags: ["NetIncomeLossAttributableToNoncontrollingInterest"] },
    { key: "netInterestIncome", kind: "flow", label: "net interest income", tags: ["InterestIncomeExpenseNet"] },
    { key: "noninterestIncome", kind: "flow", label: "noninterest income", tags: ["NoninterestIncome"] },
    { key: "noninterestExpense", kind: "flow", label: "noninterest expense", tags: ["NoninterestExpense"] },
    { key: "provision", kind: "flow", label: "provision for credit losses", tags: ["ProvisionForLoanLeaseAndOtherLosses", "ProvisionForLoanAndLeaseLosses"] },
    { key: "netInterestAfterProvision", kind: "flow", label: "net interest income after the provision", tags: ["InterestIncomeExpenseAfterProvisionForLoanLoss"] },
    { key: "pretax", kind: "flow", label: "pre-tax income", tags: ["IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest", "IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments"] },
    { key: "chargeOffs", kind: "flow", label: "total of loans charged off", agree: true, tags: ["FinancingReceivableExcludingAccruedInterestAllowanceForCreditLossWriteoff", "FinancingReceivableAllowanceForCreditLossesWriteOffs", "AllowanceForLoanAndLeaseLossesWriteOffs"] },
    { key: "recoveries", kind: "flow", label: "total of recoveries", agree: true, tags: ["FinancingReceivableExcludingAccruedInterestAllowanceForCreditLossRecovery", "FinancingReceivableAllowanceForCreditLossesRecovery", "AllowanceForLoanAndLeaseLossRecoveryOfBadDebts"] },
    { key: "assets", kind: "balance", label: "total assets", tags: ["Assets"] },
    { key: "equity", kind: "balance", label: "shareholders' equity", tags: ["StockholdersEquity"] },
    { key: "deposits", kind: "balance", label: "total deposits", tags: ["Deposits"] },
    { key: "loans", kind: "balance", label: "total of loans before the allowance", agree: true, tags: ["FinancingReceivableExcludingAccruedInterestBeforeAllowanceForCreditLoss", "LoansAndLeasesReceivableNetOfDeferredIncome", "LoansAndLeasesReceivableGrossCarryingAmount"] },
    { key: "netLoans", kind: "balance", label: "total of loans after the allowance", agree: true, tags: ["FinancingReceivableExcludingAccruedInterestAfterAllowanceForCreditLoss", "LoansAndLeasesReceivableNetReportedAmount", "NotesReceivableNet"] },
    // the balance sheet's own allowance on loans first: the other two can carry the reserve for unfunded commitments (Bank of America to 2019, Regions in 2023)
    { key: "allowance", kind: "balance", label: "allowance for credit losses on loans", tags: ["LoansAndLeasesReceivableAllowance", "FinancingReceivableAllowanceForCreditLossExcludingAccruedInterest", "FinancingReceivableAllowanceForCreditLosses"] },
    { key: "nonaccrual", kind: "balance", label: "total of nonaccrual loans", agree: true, tags: ["FinancingReceivableExcludingAccruedInterestNonaccrual", "FinancingReceivableRecordedInvestmentNonaccrualStatus"] },
    { key: "pastDue90", kind: "balance", label: "total of loans 90 days or more past due and still accruing", agree: true, tags: ["FinancingReceivableExcludingAccruedInterest90DaysOrMorePastDueStillAccruing", "FinancingReceivableRecordedInvestment90DaysPastDueAndStillAccruing"] },
  ],
  groups: [
    {
      key: "earnings", title: "Earnings, as a share of average assets",
      lines: [
        { key: "netInterest", label: "Net interest income", unit: "pct", signed: true,
          about: `Net interest income over average assets. ${BHCPR}: "Net interest income on a taxable equivalent basis divided by average assets." Our reading: no tax-equivalent adjustment is made, because it is not filed as a line.`,
          read: (at) => over(at.flow("netInterestIncome"), at.average("assets"), "average assets") },
        { key: "noninterestIncome", label: "Noninterest income", unit: "pct",
          about: `Noninterest income over average assets. ${BHCPR}: "Total non-interest income divided by average assets."`,
          read: (at) => over(at.flow("noninterestIncome"), at.average("assets"), "average assets") },
        { key: "noninterestExpense", label: "Noninterest expense", unit: "pct",
          about: `Noninterest expense over average assets. ${BHCPR}, under "Overhead Expense": "The sum of salaries and employee benefits, expense on premises and fixed assets (net of rental income), amortization expense of intangible assets, and other non-interest expenses (i.e., total non-interest expense) divided by average assets."`,
          read: (at) => over(at.flow("noninterestExpense"), at.average("assets"), "average assets") },
        { key: "provision", label: "Provision for credit losses", unit: "pct",
          about: `The provision for credit losses over average assets. ${BHCPR}: "The provision for credit losses divided by average assets." Our reading: the filed provision line, or net interest income less net interest income after the provision where the company files those two; no figure where the facts give both and they stand more than 2% apart.`,
          read: (at) => over(provision(at), at.average("assets"), "average assets") },
        { key: "returnOnAssets", label: "Net income (return on assets)", unit: "pct", signed: true,
          about: `Net income over average assets. ${BHCPR}: "The amount of net income after applicable taxes, minority interest, extraordinary items, and adjustments divided by average assets." ${FDIC} calls the same ratio "The basic yardstick of bank profitability."`,
          read: (at) => over(netIncome(at), at.average("assets"), "average assets") },
      ],
    },
    {
      key: "returns", title: "Return and efficiency",
      lines: [
        { key: "returnOnEquity", label: "Return on equity", unit: "pct", signed: true,
          about: `Net income over average shareholders' equity. ${BHCPR}: "Net income divided by average equity capital." The equity includes preferred shares where the company has them. Damodaran ("Valuing Financial Service Firms", 2009) names the return on equity "the companion variable" of a financial firm's price to book.`,
          read: (at) => over(netIncome(at), at.average("equity"), "average equity") },
        { key: "efficiency", label: "Efficiency ratio", unit: "pct",
          about: `Noninterest expense over net interest income plus noninterest income; lower is more efficient. ${BHCPR}, under "Overhead Expense / Net Interest Income Plus Non-Interest Income": "The sum of salaries and employee benefits, expense on premises and fixed assets (net of rental income), goodwill impairment losses, amortization expense and impairment losses for other intangible assets, and other non-interest expense divided by the sum of net interest income and non-interest income." ${FDIC} takes the amortization of intangible assets off the expense, so its figure reads a little lower; a bank's own efficiency ratio may differ again.`,
          read: (at) => over(at.flow("noninterestExpense"), at.flow("netInterestIncome") + at.flow("noninterestIncome"), "net interest income plus noninterest income") },
      ],
    },
    {
      key: "credit", title: "Credit",
      lines: [
        { key: "netLossRate", label: "Net loss rate", unit: "pct",
          about: `Loans charged off less recoveries, over average loans. ${BHCPR}: "Gross losses on loans and leases minus recoveries divided by (four-point) average loans and leases, net of unearned income."`,
          read: (at) => over(netLosses(at), averageLoans(at), "average loans") },
        { key: "lossCoverage", label: "Earnings coverage of net losses", unit: "times",
          about: `Pre-tax income plus the provision, over net losses. ${BHCPR}: "Income before taxes, minority interest, and extraordinary items plus the provision for losses on loans and leases [...] divided by net credit losses on loans and leases." No figure where recoveries are as large as the losses.`,
          read: (at) => over(at.flow("pretax") + provision(at), netLosses(at), "net losses") },
        { key: "allowanceToLoans", label: "Allowance to loans", unit: "pct",
          about: `The allowance for credit losses on loans over loans before the allowance. ${BHCPR}: "Allowance for credit losses on loans and leases divided by total loans and leases, net of unearned income."`,
          read: (at) => over(at.balance("allowance"), loans(at), "loans") },
        { key: "nonaccrualToLoans", label: "Nonaccrual loans to loans", unit: "pct",
          about: "Loans in nonaccrual status over loans before the allowance: the larger part of the regulators' noncurrent loans, and the part more companies file as one total.",
          read: (at) => over(at.balance("nonaccrual"), loans(at), "loans") },
        { key: "noncurrentToLoans", label: "Noncurrent loans to loans", unit: "pct",
          about: `Loans 90 days or more past due and still accruing plus nonaccrual loans, over loans before the allowance. ${BHCPR}: "The sum of loans and leases on which interest or principal is due and unpaid for 90 days or more and loans and leases in nonaccrual status divided by loans and leases, net of unearned income."`,
          read: (at) => over(at.balance("pastDue90") + at.balance("nonaccrual"), loans(at), "loans") },
        { key: "allowanceToNonaccrual", label: "Allowance to nonaccrual loans", unit: "times",
          about: `The allowance for credit losses on loans over nonaccrual loans. ${UBPR}: "Allowance for credit losses on loans and lease losses divided by the aggregate amount of nonaccrual loans and leases."`,
          read: (at) => over(at.balance("allowance"), at.balance("nonaccrual"), "nonaccrual loans") },
      ],
    },
    {
      key: "funding", title: "Funding",
      lines: [
        { key: "loansToDeposits", label: "Net loans to deposits", unit: "pct",
          about: `Loans after the allowance over total deposits. ${BHCPR}: "Loans and lease financing receivables, net of unearned income and allowance for losses divided by total deposits."`,
          read: (at) => over(netLoans(at), at.balance("deposits"), "deposits") },
        { key: "loansToAssets", label: "Net loans to assets", unit: "pct",
          about: `Loans after the allowance over total assets. ${UBPR}: "Loans and lease-financing receivables net of unearned income and the allowance for possible loan and lease financing receivable losses divided by total assets."`,
          read: (at) => over(netLoans(at), at.balance("assets"), "total assets") },
      ],
    },
    {
      key: "capital", title: "Regulatory capital at the period's end (FR Y-9C)", from: "fry9c",
      lines: [
        { key: "cet1", label: "Common equity tier 1 ratio", unit: "pct",
          about: `Common equity tier 1 capital over risk-weighted assets under the standardized approach, as reported on ${Y9C}: the "Common equity tier 1 capital ratio", column A (item BHCAP793). Reported from 2015 (2014 for the advanced approaches companies). The capital rule's minimum, before the buffers: "A common equity tier 1 capital ratio of 4.5 percent" (12 CFR 217.10).`,
          read: (at) => at.capital("cet1") },
        { key: "cet1Advanced", label: "Common equity tier 1 ratio, advanced approaches", unit: "pct", optional: true,
          about: `The same capital over risk-weighted assets under the advanced approaches: column B of the report's line, for "Advanced approaches holding companies that exit parallel run only" (item BHCWP793). The row is shown for the companies that report it.`,
          read: (at) => at.capital("cet1Advanced") },
        { key: "tier1", label: "Tier 1 capital ratio", unit: "pct",
          about: `Tier 1 capital over risk-weighted assets under the standardized approach, as reported on ${Y9C}: the "Tier 1 capital ratio", column A (item BHCA7206; to 2014 the old rules' ratio, BHCK7206). The rule's minimum: "A tier 1 capital ratio of 6 percent" (12 CFR 217.10).`,
          read: (at) => at.capital("tier1") },
        { key: "total", label: "Total capital ratio", unit: "pct",
          about: `Total capital over risk-weighted assets under the standardized approach, as reported on ${Y9C}: the "Total capital ratio", column A (item BHCA7205; to 2014 BHCK7205). The rule's minimum: "A total capital ratio of 8 percent" (12 CFR 217.10).`,
          read: (at) => at.capital("total") },
        { key: "leverage", label: "Tier 1 leverage ratio", unit: "pct",
          about: `Tier 1 capital over the total assets for the leverage ratio, as reported on ${Y9C}: "Leverage ratio (item 26 divided by item 30)" (item BHCA7204; to 2014 BHCK7204). A company under the community bank leverage ratio framework reports it too. The rule's minimum: "A leverage ratio of 4 percent" (12 CFR 217.10).`,
          read: (at) => at.capital("leverage") },
        { key: "supplementaryLeverage", label: "Supplementary leverage ratio", unit: "pct", optional: true,
          about: `Tier 1 capital over total leverage exposure, which takes in exposures off the balance sheet: "Advanced approaches holding companies and holding companies subject to category III capital standards only: Supplementary leverage ratio" (${Y9C}, item BHCAH036, from September 2016). The rule's minimum is 3 percent (12 CFR 217.10); the global systemically important holding companies keep a leverage buffer above it (12 CFR 217.11). The row is shown for the companies that report it.`,
          read: (at) => at.capital("supplementaryLeverage") },
      ],
    },
  ],
};

/** Why a capital ratio is empty in a report that exists. */
function capitalWhy(key: CapitalKey, quarter: DeskBankCapitalQuarter): string {
  const riskBased = key !== "leverage" && key !== "supplementaryLeverage";
  if (riskBased && quarter.communityLeverage) return "the company had the community bank leverage ratio framework in effect, under which no risk-based ratio is reported";
  if (key === "cet1" && quarter.end < REVISED_CAPITAL_FROM) return "the report has carried the common equity tier 1 ratio from 2015 (2014 for the advanced approaches companies)";
  if (key === "cet1Advanced") return "reported only by the companies that use the advanced approaches";
  if (key === "supplementaryLeverage") return "reported only by the largest holding companies (the advanced approaches companies and those of category III), from September 2016";
  return "the company's FR Y-9C gives no figure for the line";
}

export const SECTOR_SETS: Record<DeskSectorSetKey, SectorSet> = { bank: BANK };

/** The set a company's industry is read by; null for an industry no set is written for. */
export function sectorSetOf(industry: string | null | undefined): DeskSectorSetKey | null {
  if (!industry) return null;
  for (const set of Object.values(SECTOR_SETS)) if (set.industries.has(industry)) return set.key;
  return null;
}

/** The share of its assets a company must fund with deposits to be read as a bank whatever its industry. */
export const DEPOSIT_FUNDED = 0.5;

/**
 * A financial company outside the bank industries that is a bank by its own statements: it files net interest
 * income and noninterest expense, and deposits fund half its assets or more at the last fiscal year's end (the
 * custody banks, the card banks and the brokers that own a bank: 11 companies on 2026-12-08). Our rule of
 * membership; the lines are the same.
 */
export function isDepositFunded(company: Pick<DeskSectorCompany, "periods" | "figures">): boolean {
  const year = company.periods.map((period) => period.trailing).lastIndexOf(false);
  if (year < 0) return false;
  const of = (key: string) => company.figures[key]?.[year] ?? null;
  const deposits = of("deposits"), assets = of("assets");
  return of("netInterestIncome") !== null && of("noninterestExpense") !== null && deposits !== null && assets !== null && assets > 0 && deposits / assets >= DEPOSIT_FUNDED;
}

export interface SectorRow {
  key: string;
  label: string;
  about: string;
  unit: EconomicsUnit;
  signed: boolean;
  optional: boolean;
  cells: EconomicsCell[];
}

export interface SectorView {
  set: SectorSet;
  periods: DeskSectorPeriod[];
  groups: Array<{ key: string; title: string; from: "fry9c" | null; rows: SectorRow[] }>;
}

/**
 * A company's sector set: every line of the set in every period, a figure or the reason there is none. `capital` is
 * the company's FR Y-9C reports and the last quarter our files hold; its `company` is null where no report is linked
 * to the company (undefined: not asked, for the method library).
 */
export function sectorSetView(
  company: Pick<DeskSectorCompany, "set" | "periods" | "figures" | "averages"> & Partial<Pick<DeskSectorCompany, "apart">>,
  capital?: { company: DeskBankCapitalCompany | null; through: string } | null,
): SectorView {
  const set = SECTOR_SETS[company.set];
  const filer = capital?.company ?? null;
  const reports = new Map((filer?.quarters ?? []).map((quarter) => [quarter.end, quarter]));
  const capitalAt = (index: number, key: CapitalKey): number => {
    const end = company.periods[index].end;
    if (!capital || !filer?.quarters.length) throw new Unread("no FR Y-9C of the company was read");
    const quarter = reports.get(end);
    if (!quarter) {
      const first = filer.quarters[0].end, last = filer.quarters.at(-1)!.end;
      if (filer.apart.includes(end)) throw new Unread(`the total assets of the FR Y-9C at the quarter's end stand more than 2% from the company's own: the filer was not then the company as it reports itself`);
      if (end > capital.through) throw new Unread(`the FR Y-9C files of the quarter are not in our folder yet (the latest are of ${capital.through})`);
      if (end > last) throw new Unread(`the company has filed no FR Y-9C since its report of ${last}`);
      if (end < first) throw new Unread(`the company's first FR Y-9C in our files is of ${first}`);
      throw new Unread("the company filed no FR Y-9C for the quarter that ends on the period's last day");
    }
    const value = quarter[key];
    if (value === null) throw new Unread(capitalWhy(key, quarter));
    return value;
  };
  const label = (key: string) => {
    const concept = set.concepts.find((entry) => entry.key === key);
    if (!concept) throw new Error(`Sector set ${set.key}: a line reads the concept ${key}, which the set does not list`);
    return concept.label;
  };
  const at = (index: number): At => {
    const maybe: At["maybe"] = (kind, key) => {
      label(key);
      return (kind === "average" ? company.averages[key] : company.figures[key])?.[index] ?? null;
    };
    const need = (kind: "flow" | "balance" | "average", key: string): number => {
      const value = maybe(kind, key);
      if (value === null && kind !== "average" && company.apart?.[key]?.includes(index)) throw new Unread(`the company's SEC facts give two different figures for the ${label(key)} ${kind === "balance" ? "at the period's end" : "for the period"}`);
      if (value === null) throw new Unread(`the company's SEC facts give no ${label(key)} ${kind === "average" ? "at the period's start and its end" : kind === "balance" ? "at the period's end" : "for the period"}`);
      return value;
    };
    return { flow: (key) => need("flow", key), balance: (key) => need("balance", key), average: (key) => need("average", key), maybe, capital: (key) => capitalAt(index, key) };
  };
  return {
    set,
    periods: company.periods,
    groups: set.groups.map((group) => ({
      key: group.key,
      title: group.title,
      from: group.from ?? null,
      rows: group.lines.map((line) => ({
        key: line.key, label: line.label, about: line.about, unit: line.unit, signed: line.signed ?? false, optional: line.optional ?? false,
        cells: company.periods.map((_period, index): EconomicsCell => {
          try {
            const value = line.read(at(index));
            return Number.isFinite(value) ? { value } : { value: null, why: "the figure cannot be formed" };
          } catch (error) {
            if (error instanceof Unread) return { value: null, why: error.message };
            throw error;
          }
        }),
      })),
    })),
  };
}

/** The latest period's figure of a line; null where the set has no such line or the period no figure. */
export function sectorLatest(view: SectorView, key: string): number | null {
  for (const group of view.groups) {
    const row = group.rows.find((entry) => entry.key === key);
    if (row) return row.cells.at(-1)?.value ?? null;
  }
  return null;
}
