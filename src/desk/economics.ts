/**
 * Business economics of a company from its own statements (strategy plan of 2026-12-08, stage 1 part 3): published
 * measurements, each fiscal year and the last four quarters, from the desk's statements file. Measurement only: the
 * sources make no return claim for any of these and the lab has run no test of them.
 *
 * Every formula is one read at its source (research notes "Evidence based investing strategies":
 * statement_analysis_procedures.md, gaps_business_economics_definitions.md):
 *   - return on equity and its three parts: the CFA Institute curriculum's ratio set (net income over average equity
 *     = net margin x asset turnover x leverage, balances averaged over the year);
 *   - return on invested capital: Damodaran, EBIT(1 - t) over book equity + book debt - cash, the capital taken at
 *     the START of the year and the tax rate the year's effective one ("Return on Capital, Return on Invested Capital
 *     and Return on Equity", 2007: "effective or marginal"; his own tables use the effective rate), shown with and
 *     without goodwill and intangibles as Mauboussin and Callahan do ("Calculating Return on Invested Capital", 2014),
 *     and before tax as margin x turnover (Nissim and Penman 2001; Palepu and Healy);
 *   - incremental return: Mauboussin and Callahan's ROIIC, the change in after-tax operating income over the capital
 *     added one year earlier, on a three-year window;
 *   - reinvestment rate and the growth it supports: Damodaran, (net capital spending + change in non-cash working
 *     capital) / EBIT(1 - t), growth = reinvestment rate x return on capital; non-cash working capital = (current
 *     assets - cash) - (current liabilities - short-term interest-bearing debt);
 *   - cash conversion: free cash flow over net income (Fundsmith's annual letters: "Free Cash Flow per Share with Net
 *     Income per Share");
 *   - owner earnings: Buffett's 1986 letter, reported earnings + depreciation and amortization - the capital spending
 *     the business needs to hold its position. That last figure "must be a guess" (Buffett); here ALL capital spending
 *     is counted, so the figure is a floor, and the row says so;
 *   - days of inventory, receivables and payables and the cash conversion cycle: the CFA curriculum's ratio set, 365
 *     days, purchases = cost of revenue + the year's change in inventory (the inventory identity; the curriculum's
 *     own wording was read second-hand only).
 * Our reading of the statements, said on the card:
 *   - figures are as first reported (the statements' first cells), so a year reads as it was known then;
 *   - "operating income" is the filed line; a company that prints none gets pre-tax income + interest expense;
 *   - the tax rate is the year's own: tax expense over pre-tax income (EFFECTIVE_TAX below);
 *   - cash is cash and equivalents + current investments + non-current investments filed as marketable securities
 *     (Damodaran: "Cash and Marketable Securities"); other long-term investments stay in the capital. The lab's net
 *     operating assets (measures.py, Hirshleifer's definition) take off cash and short-term investments only, so the
 *     two capitals differ for a company that holds long-dated securities (Apple);
 *   - the company's own equity: the standard carries no balance of the non-controlling interests;
 *   - no figure is formed from a line the statements do not carry. A company with no debt figure gets no invested
 *     capital: "no borrowings" and "borrowings under a line the standard does not read" cannot be told apart from the
 *     tags. One case is told apart: a balance sheet the standard read line by line that prints no borrowings line, in
 *     a filing whose notes report none (the statements' `noBorrowings`). No debt is counted there, and the card says so.
 * Financial companies are left out, as in the sources (Damodaran and Nissim-Penman both set financial firms aside);
 * `isFinancialCompany` says who counts as one.
 */
import type { DeskCompanyStatements, DeskStatementName } from "@contracts/desk-company";
import { fmtCompact, fmtNum } from "./format";

/**
 * Industries of the Financials and Real Estate sectors that sell a service for a fee and borrow only to finance
 * themselves (GICS sub-industry names, as the desk snapshot carries them): payment networks and processors,
 * exchanges with data and rating firms, insurance brokers, real estate services.
 */
const FEE_INDUSTRIES = new Set(["Transaction & Payment Processing Services", "Financial Exchanges & Data", "Insurance Brokers", "Real Estate Services"]);

/**
 * Who these measurements leave out as a financial company. Damodaran ("Valuing Financial Service Firms", 2009, p. 2)
 * names four kinds "from the perspective of how they make their money": banks (the interest spread), insurance
 * companies (premiums and the income of their investments), investment banks and investment firms; for them debt
 * is "more akin to raw material than to a source of capital" (p. 5). Real estate trusts are left out with them.
 *
 * Our reading, said on the card: the paper names no payment network, exchange, data or rating firm, insurance
 * broker or real estate services firm, and such a company sells a service and borrows to finance itself, so it is
 * read (35 companies on 2026-12-08, Visa, Mastercard, S&P Global and CBRE among them). His own industry tables
 * (January 2026) print no return on capital for the group that holds the payment networks and the exchanges, and
 * do print one for insurance, where the brokers sit, and for real estate services. A company of the two sectors
 * whose industry is another, or not known, stays out.
 */
export function isFinancialCompany(sector: string | null, industry: string | null | undefined): boolean {
  return (sector === "Financials" || sector === "Real Estate") && !(industry && FEE_INDUSTRIES.has(industry));
}

/** A company of the Financials or Real Estate sector that is read all the same: the card says by whose reading. */
export function isFeeBusiness(sector: string | null, industry: string | null | undefined): boolean {
  return (sector === "Financials" || sector === "Real Estate") && !isFinancialCompany(sector, industry);
}

export const ECONOMICS_FINANCIAL_NOTE =
  "Not formed for banks, insurers, brokers, lenders, investment firms and real estate trusts: the sources of these measurements set financial companies aside, because debt is their raw material and not their financing.";

/** The card's sentence under the figures of a company the two sectors hold but the measurements fit. */
export const economicsFeeNote = (sector: string) =>
  `Our reading: the company sits in the ${sector} sector but sells a service and borrows to finance itself, so it is read. Damodaran names banks, insurance companies, investment banks and investment firms as the financial firms these measurements do not fit; his own industry tables print no return on capital for the group that holds the payment networks and the exchanges. What the company owes clients for funds it holds is not counted as debt.`;

export type EconomicsUnit = "pct" | "times" | "days" | "usd";

export interface EconomicsCell {
  value: number | null;
  /** Why there is no figure, in the card's words; only when `value` is null. */
  why?: string;
}

export interface EconomicsRow {
  key: string;
  label: string;
  /** The formula and where it is published: the row label's hover text. */
  about: string;
  unit: EconomicsUnit;
  /** A factor of the row above it (the three parts of the return on equity; margin, turnover and tax of the return on capital). */
  part: boolean;
  /** A negative figure is a loss or a shrinking (shown in the down colour); false where a negative is only a direction. */
  signed: boolean;
  cells: EconomicsCell[];
}

export interface EconomicsGroup {
  key: string;
  title: string;
  rows: EconomicsRow[];
}

export interface EconomicsPeriod {
  /** Period end, YYYY-MM-DD. */
  end: string;
  fy: number | null;
  /** True for the last four quarters when they do not end a fiscal year. */
  trailing: boolean;
  /** Column of the period's last quarter in the statements' `quarters`. */
  quarter: number;
}

export interface EconomicsView {
  periods: EconomicsPeriod[];
  groups: EconomicsGroup[];
  /** Where operating income came from over the periods shown. */
  operating: "filed" | "derived" | "mixed" | "none";
  /** Periods (their ends) whose balance sheet has no debt figure the standard reads whole. */
  noDebt: string[];
  /** Periods (their ends) whose balance sheet prints no borrowings line: no debt is counted there. */
  noBorrowings: string[];
  /** Periods (their ends) whose debt figure waits for the filing's balance sheet lines (the statements' `debtWaits`). */
  debtWaits: string[];
  /** Fiscal years with a return on invested capital, and their median: how steady the return has been. */
  steady: { years: number; median: number } | null;
}

/**
 * A figure as the card writes it. A ratio on a base near zero runs to thousands of percent and says only that the base
 * is near zero, so past 1,000% (999 days) the cell says "over" and its hover gives the figure.
 */
export function economicsText(unit: EconomicsUnit, value: number | null): string {
  if (value === null) return "—";
  if (unit === "pct") return Math.abs(value) >= 10 ? (value > 0 ? "over 1,000%" : "under −1,000%") : `${fmtNum(value * 100, Math.abs(value) >= 1 ? 0 : 1)}%`;
  if (unit === "times") return `${fmtNum(value, Math.abs(value) >= 100 ? 0 : 2)}×`;
  if (unit === "days") return Math.abs(value) > 999 ? (value > 0 ? "over 999" : "under −999") : fmtNum(value, 0);
  return `${value < 0 ? "−" : ""}$${fmtCompact(Math.abs(value))}`;
}

/** The exact figure behind a cell that says "over": null when the cell already shows it. */
export function economicsExact(unit: EconomicsUnit, value: number | null): string | null {
  if (value === null) return null;
  if (unit === "pct" && Math.abs(value) >= 10) return `${fmtNum(value * 100, 0)}%`;
  if (unit === "days" && Math.abs(value) > 999) return `${fmtNum(value, 0)} days`;
  return null;
}

const DAYS = 365;
/** Payables lines that are trade payables alone: the CFA ratio is on those, and a line that adds accrued liabilities is several times larger (Coca-Cola's quarterly balance sheets). */
const TRADE_PAYABLES = new Set(["AccountsPayableCurrent", "AccountsPayableTradeCurrent"]);
/** Non-current investments filed as marketable securities: "cash" in Damodaran's sense. Other long-term investments (stakes in affiliates) stay in the capital. */
const MARKETABLE = new Set(["MarketableSecuritiesNoncurrent", "AvailableForSaleSecuritiesDebtSecuritiesNoncurrent", "AvailableForSaleSecuritiesNoncurrent"]);
const none = (why: string): EconomicsCell => ({ value: null, why });
const some = (value: number): EconomicsCell => ({ value });
const known = (...values: Array<number | null>): boolean => values.every((value) => value !== null);

/** One period's inputs: sums of the four quarters ending at `q`, balances at `q` and a year before. */
export interface StatementInputs {
  revenue: number | null; costRev: number | null; netinc: number | null; ebt: number | null; taxExp: number | null;
  operating: number | null; operatingFiled: boolean;
  /** Interest expense, and proceeds from businesses sold less payments for businesses bought (negative: net cash out). */
  intexp: number | null; acquisitions: number | null;
  ncfo: number | null; capex: number | null; depamor: number | null; freeCashFlow: number | null;
  now: StatementBalance; before: StatementBalance | null;
}
type Inputs = StatementInputs;

export interface StatementBalance {
  totalAssets: number | null; equity: number | null; debt: number | null; debtPartial: boolean; debtCurrent: number | null;
  /** The balance sheet prints no borrowings line and the filing reports none: `debt` is 0 by that reading. */
  debtNone: boolean;
  /** No debt figure yet: the newest filing's borrowings lines are not read, and the tags are not served there. */
  debtWaits: boolean;
  cash: number | null; securities: number; goodwill: number | null; intangibles: number | null;
  assetsCurrent: number | null; liabilitiesCurrent: number | null; acctRec: number | null; inventory: number | null;
  /** Trade payables; null also where the balance sheet gives them only together with accrued liabilities (`payablesMixed`). */
  acctPay: number | null; payablesMixed: boolean;
}
type Balance = StatementBalance;

/** The statements as the cards read them: a period's sums and balances by the column of its last quarter. */
export function statementReader(data: DeskCompanyStatements) {
  const sums = new Map<string, DeskCompanyStatements["trailing"][DeskStatementName][number]>();
  for (const statement of ["income", "cashflow"] as const) for (const row of data.trailing[statement] ?? []) sums.set(row.code, row);
  const cells = new Map(data.statements.balance.map((row) => [row.code, row]));
  const flow = (code: string, q: number) => sums.get(code)?.cells[q]?.value ?? null;
  const cell = (code: string, q: number) => (q < 0 ? null : cells.get(code)?.cells[q] ?? null);
  const instant = (code: string, q: number) => cell(code, q)?.value ?? null;
  const dayOf = (q: number) => Date.parse(`${data.quarters[q].end}T00:00:00Z`) / 86_400_000;
  const noBorrowings = new Set(data.noBorrowings ?? []), debtWaits = new Set(data.debtWaits ?? []);
  /** The same fiscal quarter a year before, when the statements hold it four columns back. */
  const yearBefore = (q: number) => (q >= 4 && Math.abs(dayOf(q) - dayOf(q - 4) - DAYS) <= 16 ? q - 4 : null);

  function balance(q: number): Balance {
    const cashAndEq = instant("cashAndEq", q), held = cell("investmentsNonCurrent", q), payable = cell("acctPay", q);
    const debtNone = cell("debt", q) === null && noBorrowings.has(data.quarters[q].end);
    return {
      totalAssets: instant("totalAssets", q), equity: instant("equity", q),
      debt: debtNone ? 0 : cell("debt", q)?.partial ? null : instant("debt", q), debtPartial: cell("debt", q)?.partial === true, debtCurrent: instant("debtCurrent", q), debtNone,
      debtWaits: cell("debt", q) === null && debtWaits.has(data.quarters[q].end),
      // a balance sheet with cash and no current investments line has none to take off
      cash: cashAndEq === null ? null : cashAndEq + (instant("investmentsCurrent", q) ?? 0),
      securities: held && MARKETABLE.has(held.source) ? held.value : 0,
      goodwill: instant("goodwill", q), intangibles: instant("intangibles", q),
      assetsCurrent: instant("assetsCurrent", q), liabilitiesCurrent: instant("liabilitiesCurrent", q),
      acctRec: instant("acctRec", q), inventory: instant("inventory", q),
      acctPay: payable && TRADE_PAYABLES.has(payable.source) ? payable.value : null, payablesMixed: payable !== null && !TRADE_PAYABLES.has(payable.source),
    };
  }

  function inputs(q: number): Inputs {
    const filed = flow("opinc", q), before = yearBefore(q);
    return {
      revenue: flow("revenue", q), costRev: flow("costRev", q), netinc: flow("netinc", q), ebt: flow("ebt", q), taxExp: flow("taxExp", q),
      operating: filed ?? flow("ebit", q), operatingFiled: filed !== null,
      intexp: flow("intexp", q), acquisitions: flow("businessAcqDisposals", q),
      ncfo: flow("ncfo", q), capex: flow("capex", q), depamor: flow("depamor", q), freeCashFlow: flow("freeCashFlow", q),
      now: balance(q), before: before === null ? null : balance(before),
    };
  }
  return { inputs, yearBefore };
}

/** Equity + debt - cash and marketable securities (Damodaran's invested capital). */
function investedCapital(b: Balance | null): number | null {
  return b && known(b.equity, b.debt, b.cash) ? b.equity! + b.debt! - b.cash! - b.securities : null;
}

/** Current assets other than cash and investments, less current liabilities other than debt (Damodaran's non-cash working capital). */
export function workingCapital(b: Balance | null): number | null {
  return b && known(b.assetsCurrent, b.liabilitiesCurrent, b.cash) ? b.assetsCurrent! - b.cash! - (b.liabilitiesCurrent! - (b.debtCurrent ?? 0)) : null;
}

/** The year's own tax rate: tax expense over pre-tax income; none for a pre-tax loss or a rate outside 0..100%. */
function taxRate(x: Inputs): number | null {
  if (!known(x.ebt, x.taxExp) || x.ebt! <= 0) return null;
  const rate = x.taxExp! / x.ebt!;
  return rate >= 0 && rate <= 1 ? rate : null;
}

function afterTax(x: Inputs): number | null {
  const rate = taxRate(x);
  return x.operating === null || rate === null ? null : x.operating * (1 - rate);
}

const mean = (a: number | null, b: number | null) => (a === null || b === null ? null : (a + b) / 2);

const PARTS = new Set(["netMargin", "assetTurnover", "leverage", "operatingMargin", "capitalTurnover", "taxRate"]);
const SIGNED = new Set(["roe", "netMargin", "roic", "roicTangible", "roicBeforeTax", "operatingMargin", "incremental", "revenueGrowth", "conversion", "ownerEarnings"]);

const WHY = {
  year: "the statements do not hold the same quarter a year before",
  operating: "the statements give no operating income, and no pre-tax income with interest expense",
  tax: "no tax rate: a pre-tax loss, or a tax expense outside 0 to 100% of pre-tax income",
  debt: "the statements give no debt figure the standard reads whole",
  capital: "the capital in the business is not above zero",
  lines: "the statements do not give every line of this figure",
  loss: "a loss",
  equity: "shareholders' equity is not above zero",
};

export function economicsView(data: DeskCompanyStatements): EconomicsView {
  const last = data.quarters.length - 1;
  const periods: EconomicsPeriod[] = data.years.map((year) => ({ end: year.end, fy: year.fy, trailing: false, quarter: year.quarter }));
  if (last >= 0 && !periods.some((period) => period.quarter === last)) periods.push({ end: data.quarters[last].end, fy: null, trailing: true, quarter: last });
  const read = statementReader(data);
  const all = periods.map((period) => read.inputs(period.quarter));
  /** The same reading one, two ... fiscal years before a period (its own quarter column moved back). */
  const earlier = (period: EconomicsPeriod, years: number) => {
    let q: number | null = period.quarter;
    for (let k = 0; k < years && q !== null; k++) q = read.yearBefore(q);
    return q === null ? null : read.inputs(q);
  };

  const row = (key: string, label: string, unit: EconomicsUnit, about: string, f: (x: Inputs, period: EconomicsPeriod) => EconomicsCell): EconomicsRow =>
    ({ key, label, unit, about, part: PARTS.has(key), signed: SIGNED.has(key), cells: all.map((x, i) => f(x, periods[i])) });

  const capitalAtStart = (x: Inputs): EconomicsCell => {
    if (!x.before) return none(WHY.year);
    if (x.before.debt === null) return none(WHY.debt);
    const capital = investedCapital(x.before);
    return capital === null ? none(WHY.lines) : some(capital);
  };
  const operatingAfterTax = (x: Inputs): EconomicsCell => (x.operating === null ? none(WHY.operating) : taxRate(x) === null ? none(WHY.tax) : some(afterTax(x)!));
  const returnOn = (x: Inputs, without: boolean): EconomicsCell => {
    const profit = operatingAfterTax(x), capital = capitalAtStart(x);
    if (profit.value === null) return profit;
    if (capital.value === null) return capital;
    let base = capital.value;
    if (without) {
      const acquired = (x.before!.goodwill ?? 0) + (x.before!.intangibles ?? 0);
      if (x.before!.goodwill === null && x.before!.intangibles === null) return none("the balance sheet shows no goodwill and no intangibles");
      base -= acquired;
    }
    return base > 0 ? some(profit.value / base) : none(without ? "the capital without goodwill and intangibles is not above zero" : WHY.capital);
  };
  const reinvestment = (x: Inputs): EconomicsCell => {
    const profit = operatingAfterTax(x);
    if (profit.value === null) return profit;
    if (profit.value <= 0) return none("no operating profit after tax to reinvest");
    if (!x.before) return none(WHY.year);
    const working = workingCapital(x.now), workingBefore = workingCapital(x.before);
    if (!known(x.capex, x.depamor, working, workingBefore)) return none(WHY.lines);
    return some((Math.abs(x.capex!) - x.depamor! + (working! - workingBefore!)) / profit.value);
  };

  const groups: EconomicsGroup[] = [
    { key: "equity", title: "Return on equity, and where it comes from", rows: [
      row("roe", "Return on equity", "pct", "Net income over the average of shareholders' equity at the start and the end of the year (CFA Institute curriculum). Equal to the three lines below multiplied.",
        (x) => { const equity = mean(x.now.equity, x.before?.equity ?? null); return !x.before ? none(WHY.year) : !known(x.netinc, equity) ? none(WHY.lines) : equity! > 0 ? some(x.netinc! / equity!) : none(WHY.equity); }),
      row("netMargin", "Net margin", "pct", "Net income over revenue.",
        (x) => (known(x.netinc, x.revenue) && x.revenue! > 0 ? some(x.netinc! / x.revenue!) : none(WHY.lines))),
      row("assetTurnover", "Asset turnover", "times", "Revenue over average total assets: the dollars of revenue a dollar of assets brings in a year.",
        (x) => { const assets = mean(x.now.totalAssets, x.before?.totalAssets ?? null); return !x.before ? none(WHY.year) : known(x.revenue, assets) && assets! > 0 ? some(x.revenue! / assets!) : none(WHY.lines); }),
      row("leverage", "Leverage", "times", "Average total assets over average shareholders' equity: the assets each dollar of equity carries.",
        (x) => { const assets = mean(x.now.totalAssets, x.before?.totalAssets ?? null), equity = mean(x.now.equity, x.before?.equity ?? null);
          return !x.before ? none(WHY.year) : !known(assets, equity) ? none(WHY.lines) : equity! > 0 ? some(assets! / equity!) : none(WHY.equity); }),
    ] },
    { key: "capital", title: "Return on the capital in the business", rows: [
      row("roic", "Return on invested capital", "pct", "Operating income after tax over the capital in the business at the start of the year: equity + debt − cash and marketable securities (Damodaran's return on capital, 2007). Equal to the return before tax × (1 − the tax rate).",
        (x) => returnOn(x, false)),
      row("roicTangible", "The same without goodwill and intangibles", "pct", "The same operating income over the capital less goodwill and other intangibles: the return of the operations themselves, apart from what was paid for acquisitions (Mauboussin and Callahan, 2014).",
        (x) => returnOn(x, true)),
      row("roicBeforeTax", "Return before tax", "pct", "Operating income over the capital in the business at the start of the year. Equal to the operating margin × the capital turnover (the split of Nissim and Penman, 2001).",
        (x) => { const capital = capitalAtStart(x); return x.operating === null ? none(WHY.operating) : capital.value === null ? capital : capital.value > 0 ? some(x.operating / capital.value) : none(WHY.capital); }),
      row("operatingMargin", "Operating margin", "pct", "Operating income over revenue.",
        (x) => (x.operating === null ? none(WHY.operating) : known(x.revenue) && x.revenue! > 0 ? some(x.operating / x.revenue!) : none(WHY.lines))),
      row("capitalTurnover", "Capital turnover", "times", "Revenue over the capital in the business at the start of the year: the dollars of revenue a dollar of capital brings in a year.",
        (x) => { const capital = capitalAtStart(x); return capital.value === null ? capital : !known(x.revenue) ? none(WHY.lines) : capital.value > 0 ? some(x.revenue! / capital.value) : none(WHY.capital); }),
      row("taxRate", "Tax rate", "pct", "The year's own rate: income tax expense over pre-tax income (the rate Damodaran's own tables use).",
        (x) => { const rate = taxRate(x); return rate === null ? none(WHY.tax) : some(rate); }),
      row("incremental", "Return on the capital added, three years", "pct", "The rise in operating income after tax over three years, over the capital added in the three years ending one year earlier (Mauboussin and Callahan's incremental return, which they read on three- or five-year windows because one year is noisy).",
        (x, period) => {
          const then = earlier(period, 3);
          if (!then) return none("the statements do not reach three years back");
          const profit = operatingAfterTax(x), profitThen = operatingAfterTax(then);
          if (profit.value === null) return profit;
          if (profitThen.value === null) return none(`three years before: ${profitThen.why}`);
          // the capital at the end of the year before this one, and at the end of the year before the first of the three
          const capital = capitalAtStart(x), capitalThen = capitalAtStart(then);
          if (capital.value === null) return capital;
          if (capitalThen.value === null) return none(`three years before: ${capitalThen.why}`);
          const added = capital.value - capitalThen.value;
          return added > 0 ? some((profit.value - profitThen.value) / added) : none("no capital was added over the three years");
        }),
    ] },
    { key: "growth", title: "Reinvestment and growth", rows: [
      row("reinvestment", "Reinvestment rate", "pct", "Capital spending less depreciation and amortization, plus the year's change in working capital other than cash and debt, over operating income after tax (Damodaran).",
        reinvestment),
      row("supported", "Growth it supports", "pct", "The reinvestment rate times the return on invested capital: the growth in operating income this year's reinvestment supports if it earns the same return (Damodaran).",
        (x) => { const rate = reinvestment(x), earned = returnOn(x, false); return rate.value === null ? rate : earned.value === null ? earned : some(rate.value * earned.value); }),
      row("revenueGrowth", "Revenue growth", "pct", "Revenue against the year before.",
        (x, period) => { const before = earlier(period, 1); return !before ? none(WHY.year) : known(x.revenue, before.revenue) && before.revenue! > 0 ? some(x.revenue! / before.revenue! - 1) : none(WHY.lines); }),
    ] },
    { key: "cash", title: "Cash", rows: [
      row("conversion", "Cash conversion", "pct", "Free cash flow (cash from operations less capital spending) over net income: how much of the reported profit arrived as cash (the measure Fundsmith publishes for its holdings).",
        (x) => (!known(x.freeCashFlow, x.netinc) ? none(WHY.lines) : x.netinc! > 0 ? some(x.freeCashFlow! / x.netinc!) : none(WHY.loss))),
      row("capexCover", "Capital spending over depreciation", "times", "Capital spending over depreciation and amortization: above 1, the business spends more on its assets than it writes off.",
        (x) => (known(x.capex, x.depamor) && x.depamor! > 0 ? some(Math.abs(x.capex!) / x.depamor!) : none(WHY.lines))),
      row("ownerEarnings", "Owner earnings, at the least", "usd", "Net income + depreciation and amortization − capital spending (Buffett, 1986 letter). Buffett subtracts only the spending that keeps the business where it is, a figure that \"must be a guess\"; all capital spending is subtracted here, so the true figure is this or more.",
        (x) => (known(x.netinc, x.depamor, x.capex) ? some(x.netinc! + x.depamor! - Math.abs(x.capex!)) : none(WHY.lines))),
    ] },
    { key: "days", title: "Working capital, in days", rows: [
      row("inventoryDays", "Days of inventory", "days", "Average inventory over the cost of revenue, in days (CFA Institute curriculum).",
        (x) => { const inventory = mean(x.now.inventory, x.before?.inventory ?? null); return !x.before ? none(WHY.year) : known(inventory, x.costRev) && x.costRev! > 0 ? some(DAYS * inventory! / x.costRev!) : none(WHY.lines); }),
      row("receivableDays", "Days of receivables", "days", "Average receivables over revenue, in days.",
        (x) => { const receivables = mean(x.now.acctRec, x.before?.acctRec ?? null); return !x.before ? none(WHY.year) : known(receivables, x.revenue) && x.revenue! > 0 ? some(DAYS * receivables! / x.revenue!) : none(WHY.lines); }),
      row("payableDays", "Days of payables", "days", "Average payables over the year's purchases (cost of revenue + the change in inventory; the cost of revenue alone where there is no inventory line), in days.",
        (x) => payableDays(x)),
      row("cycle", "Cash conversion cycle", "days", "Days of inventory + days of receivables − days of payables: the days between paying suppliers and being paid by customers. A negative figure means customers pay first.",
        (x) => {
          if (!x.before) return none(WHY.year);
          const inventory = mean(x.now.inventory, x.before.inventory), receivables = mean(x.now.acctRec, x.before.acctRec), payables = payableDays(x);
          if (payables.value === null) return payables;
          if (!known(inventory, receivables, x.costRev, x.revenue) || x.costRev! <= 0 || x.revenue! <= 0) return none(inventory === null ? "the balance sheet has no inventory line" : WHY.lines);
          return some(DAYS * inventory! / x.costRev! + DAYS * receivables! / x.revenue! - payables.value);
        }),
    ] },
  ];

  const sources = all.filter((x) => x.operating !== null).map((x) => x.operatingFiled);
  const returns = groups[1].rows[0].cells.filter((cell, i) => !periods[i].trailing && cell.value !== null).map((cell) => cell.value as number).sort((a, b) => a - b);
  return {
    periods, groups,
    steady: returns.length < 3 ? null : { years: returns.length, median: returns.length % 2 ? returns[(returns.length - 1) / 2] : (returns[returns.length / 2 - 1] + returns[returns.length / 2]) / 2 },
    operating: sources.length === 0 ? "none" : sources.every(Boolean) ? "filed" : sources.some(Boolean) ? "mixed" : "derived",
    noDebt: periods.filter((_, i) => all[i].now.debt === null && !all[i].now.debtWaits).map((period) => period.end),
    noBorrowings: periods.filter((_, i) => all[i].now.debtNone).map((period) => period.end),
    debtWaits: periods.filter((_, i) => all[i].now.debtWaits).map((period) => period.end),
  };
}

function payableDays(x: Inputs): EconomicsCell {
  if (!x.before) return none(WHY.year);
  const payables = mean(x.now.acctPay, x.before.acctPay);
  if (payables === null && (x.now.payablesMixed || x.before.payablesMixed)) return none("the balance sheet gives payables only together with accrued liabilities");
  if (!known(payables, x.costRev)) return none(WHY.lines);
  const purchases = x.costRev! + (known(x.now.inventory, x.before.inventory) ? x.now.inventory! - x.before.inventory! : 0);
  return purchases > 0 ? some(DAYS * payables! / purchases) : none(WHY.lines);
}
