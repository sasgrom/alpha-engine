/**
 * What the price assumes (strategy plan of 2026-12-08, stage 1 part 4): Rappaport and Mauboussin's price-implied
 * expectations read on the company's own statements. A description of the price: no forecast is made, the sources
 * claim no return for these readings and the lab has run no test of them.
 *
 * Each definition was read at the authors' own source (research note "Evidence based investing strategies",
 * gaps_price_implied_expectations_definitions.md; the arithmetic is in priced-in-math.ts):
 *   - the split of a price ("What Does a Price-Earnings Multiple Mean?", Mauboussin and Callahan 2014): value = the
 *     steady-state value + future value creation; steady state = operating profit after tax / cost of capital, plus
 *     excess cash, less debt;
 *   - the market-implied forecast period (online tutorial 8): the years the drivers must hold for the value to reach
 *     the price. The value after the period is the plain perpetuity of the authors' 1997 and 2014 papers, the one
 *     their published ranges were measured with (the 2021 tutorial lets the profit rise with inflation, which
 *     shortens every period);
 *   - the drivers (tutorials 2 to 7), each from the last five years of statements as the authors' sheets do:
 *       sales growth: compound, first year to last;
 *       operating margin: the last four quarters' (the Base Rate Book: "start with last year's operating margin");
 *       cash tax rate: the "simplified approach", the book rate, tax expense over pre-tax income of the five years
 *         (else of the last four quarters; where neither gives a rate between 0 and 100%, the federal rate of 21%);
 *       fixed-capital rate: (capital spending + acquisitions less disposals - depreciation and amortization) of the
 *         five years over the sales added in them (tutorial 5's sheet subtracts all depreciation and amortization);
 *       working-capital rate: the rise in working capital over the sales added, working capital = 2% of sales as
 *         required cash + current assets other than cash and investments - current liabilities other than debt
 *         (tutorial 4's sheet leaves out cash, short-term investments and the current part of debt);
 *   - the cost of capital (tutorial 7): the 10-year Treasury yield + beta x an equity premium for the equity ("a
 *     market risk premium in the 4 to 6 percent range": the card reads all three of PRICED_IN_PREMIUMS), the
 *     company's own interest rate after tax for the debt, weighted by the market value of the equity and the debt on
 *     the balance sheet;
 *   - non-operating assets: cash and securities above the required 2% of sales (the 2014 paper's "beyond what the
 *     company needs"; tutorial 8 counts all of Domino's cash, which counts the required part twice);
 *   - base rates of sales growth: "The Base Rate Book" (Mauboussin, Callahan and Majd, Credit Suisse 2016), the
 *     1,000 largest global companies 1950-2015, growth after inflation, by sales of the year before in 2015 dollars.
 * Our reading, said on the card:
 *   - operating profit is the filed operating income (else pre-tax income + interest expense) of the last four
 *     quarters, charges and all: the authors capitalize a "normalized" profit, which is a judgment. The card shows
 *     beside it the split at the median margin of the record's years, which one year's charge does not move;
 *   - the authors add back the amortization of acquired intangibles; the statements do not carry it apart, so an
 *     acquirer's margin is lower here than theirs;
 *   - a company whose interest expense or debt a year before is not in the statements pays the Treasury yield on its
 *     debt here: the least it can pay;
 *   - leases, pensions, preferred stock, options and the non-controlling interests' share are not taken off the value;
 *   - beta is 1 for every company: the equity is priced at the market's own rate. The authors' Domino's case does the
 *     same (1.0, where the Value Line page they print shows 0.55). The desk's own beta (Welch's, lab set-up be1) is
 *     tested for the next year only, and the price stands for ten years or more: on 2026-12-08 it is still negative
 *     for 75 of 1,186 companies. So the readings do not tell a riskier business from a safer one;
 * Banks, insurers and real estate trusts are left out, as on the business economics card.
 */
import type { DeskCompanyStatements, DeskDistributed } from "@contracts/desk-company";
import { distributedWhy } from "./distributed";
import { statementReader, workingCapital, type StatementBalance, type StatementInputs } from "./economics";
import { GROWTH_RANGE, growthAddsValue, impliedGrowth, impliedYears, shareholderValue, type ImpliedYears, type PriceClaims, type PriceDrivers } from "./priced-in-math";

/** The equity premiums over the Treasury yield that the card reads: the authors' "4 to 6 percent range" and its middle. */
export const PRICED_IN_PREMIUMS = [0.04, 0.05, 0.06] as const;
/** Cash the operations need, as a share of sales (tutorial 4's sheet). */
export const REQUIRED_CASH = 0.02;
/** The record's length in years, and the shortest record read. */
export const RECORD_YEARS = 5;
const SHORTEST_RECORD = 3;
/** The horizons of the growth reading, in years. */
export const GROWTH_HORIZONS = [5, 10] as const;
/** The federal corporate income tax rate since 2018: it stands in where the statements give no book rate. */
export const FEDERAL_TAX_RATE = 0.21;
/** CPIAUCSL, mean of the twelve months of 2015 (FRED, as published on 2026-12-08): the base of the Base Rate Book's dollars. */
export const CPI_2015 = 237.002;

/**
 * The Base Rate Book, exhibit 4: sales growth a year after inflation by sales of the year before (millions of 2015
 * dollars): the median and the standard deviation over five and over ten years, in percent.
 */
export const SALES_BASE_RATES: Array<{ upTo: number; label: string; five: [number, number]; ten: [number, number] }> = [
  { upTo: 325, label: "under $325m", five: [11.2, 21.8], ten: [9.8, 12.0] },
  { upTo: 700, label: "$325m to $700m", five: [7.3, 10.8], ten: [6.7, 7.0] },
  { upTo: 1250, label: "$700m to $1.25bn", five: [6.4, 10.5], ten: [5.7, 7.0] },
  { upTo: 2000, label: "$1.25bn to $2bn", five: [5.7, 10.1], ten: [5.1, 6.6] },
  { upTo: 3000, label: "$2bn to $3bn", five: [5.1, 8.9], ten: [4.5, 6.0] },
  { upTo: 4500, label: "$3bn to $4.5bn", five: [4.7, 8.5], ten: [4.1, 5.7] },
  { upTo: 7000, label: "$4.5bn to $7bn", five: [4.1, 8.7], ten: [3.7, 6.0] },
  { upTo: 12000, label: "$7bn to $12bn", five: [3.5, 8.3], ten: [3.2, 6.0] },
  { upTo: 25000, label: "$12bn to $25bn", five: [2.9, 8.9], ten: [2.7, 6.1] },
  // the book's top class is everything over $25bn; it prints the companies over $50bn again on their own
  { upTo: 50000, label: "over $25bn", five: [2.0, 8.6], ten: [1.8, 6.1] },
  { upTo: Infinity, label: "over $50bn", five: [1.5, 8.3], ten: [1.1, 5.8] },
];

/** The book's class for a company's sales (dollars of today), taken to 2015 dollars by the CPI. */
export function salesBaseRate(sales: number, cpi: number): NonNullable<PricedInView["baseRate"]> {
  const sales2015 = (sales * CPI_2015) / cpi, row = SALES_BASE_RATES.find((rate) => sales2015 / 1e6 < rate.upTo)!;
  return { label: row.label, five: row.five, ten: row.ten, sales2015 };
}

export interface PricedInMarket {
  /** Market value of the equity, dollars. */
  marketValue: number | null;
  /** The 10-year Treasury yield in percent, and its day. */
  treasury: { value: number; date: string } | null;
  /** The newest CPI index (CPIAUCSL), for the base rates' 2015 dollars. */
  cpi: number | null;
  /** The Screener file's mark of a distribution since the four quarters began: the view is not formed then. */
  distributed?: DeskDistributed | null;
}

/** One equity premium, the cost of capital it gives, and what the price assumes at it. */
export interface PricedInColumn {
  premium: number;
  costEquity: number;
  cost: number;
  /** Operating profit after tax held for ever, plus the cash the operations do not need, less debt. */
  steady: number;
  /** The steady-state value over the market value. */
  steadyShare: number;
  /** The same share with the sales earning the record's median margin; null without one (`normalMargin`). */
  steadyNormalShare: number | null;
  /** How long the five years' record must go on; null when the record gives no drivers. */
  years: ImpliedYears | null;
  /**
   * The sales growth the price needs over each of GROWTH_HORIZONS: "above" or "below" where it lies outside
   * GROWTH_RANGE, null where no growth explains the price (`growthAddsValue` false) or the record gives no drivers.
   */
  growth: Array<number | "above" | "below" | null>;
  /** False when added sales take more capital than they are worth at this cost. */
  growthAddsValue: boolean | null;
}

export interface PricedInView {
  /** Why nothing can be read, in the card's words; null when the card has its figures. */
  why: string | null;
  /** End of the last four quarters read. */
  asOf: string | null;
  marketValue: number | null;
  /** The last four quarters' sales, operating profit and the profit after tax at the record's tax rate. */
  sales: number | null;
  operating: number | null;
  operatingFiled: boolean;
  afterTax: number | null;
  /** The tax rate, and where it is from: the record's years together, the last four quarters, or the federal rate standing in. */
  taxRate: number | null;
  taxRateFrom: "record" | "year" | "federal" | null;
  /** The median of the operating margins of the record's years (three at the least): a year's charge does not move it. */
  normalMargin: number | null;
  /** The record: its length in years and what it gives. Rates are null where the record cannot give them (`recordWhy`). */
  record: { years: number; from: string; growth: number | null; margin: number; fixedRate: number | null; workingRate: number | null; acquisitions: boolean } | null;
  recordWhy: string | null;
  claims: { debt: number; debtAt: string; debtNone: boolean; cash: number; required: number; nonOperating: number } | null;
  capital: {
    treasury: number; treasuryDate: string;
    /** The debt's rate before tax, and whether it is the company's own interest over its debt or the Treasury yield standing in. */
    costDebt: number; debtRateOwn: boolean; debtWeight: number;
  } | null;
  columns: PricedInColumn[];
  /** The Base Rate Book's class for the company's sales in 2015 dollars. */
  baseRate: { label: string; five: [number, number]; ten: [number, number]; sales2015: number } | null;
}

const WHY = {
  market: "the desk holds no market value for the company",
  treasury: "the 10-year Treasury yield is not loaded",
  statements: "the statements hold no quarter",
  sales: "the statements give no sales for four quarters in a row in the last year",
  operating: "the statements give no operating income, and no pre-tax income with interest expense",
  debt: "the statements give no debt figure the standard reads whole in the last two years",
  cash: "the balance sheet gives no cash figure",
};

const empty = (why: string, over: Partial<PricedInView> = {}): PricedInView => ({
  why, asOf: null, marketValue: null, sales: null, operating: null, operatingFiled: false, afterTax: null, taxRate: null, taxRateFrom: null, normalMargin: null,
  record: null, recordWhy: null, claims: null, capital: null, columns: [], baseRate: null, ...over,
});

const whole = (b: StatementBalance) => b.debt !== null;
const bookRate = (pretax: number | null, tax: number | null) => (pretax !== null && tax !== null && pretax > 0 && tax / pretax >= 0 && tax / pretax <= 1 ? tax / pretax : null);
const median = (values: number[]) => { const sorted = [...values].sort((a, b) => a - b), half = sorted.length >> 1; return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2; };

export function pricedInView(data: DeskCompanyStatements, market: PricedInMarket): PricedInView {
  const newest = data.quarters.length - 1;
  if (newest < 0) return empty(WHY.statements);
  const read = statementReader(data);
  // the latest quarter that ends four quarters of sales: a newest quarter without its sales line is passed over
  let last = newest;
  while (last > newest - 4 && last >= 0 && !((read.inputs(last).revenue ?? 0) > 0)) last--;
  if (market.marketValue === null || !(market.marketValue > 0)) return empty(WHY.market, { marketValue: market.marketValue });
  if (last < 0 || last <= newest - 4) return empty(WHY.sales, { marketValue: market.marketValue });
  const now = read.inputs(last), sales = now.revenue!, asOf = data.quarters[last].end;
  const base = { asOf, marketValue: market.marketValue, sales };
  // today's profit would be that of a company that is no longer whole
  if (market.distributed) return empty(distributedWhy(market.distributed), base);
  if (now.operating === null) return empty(WHY.operating, base);

  // ---- the record: the same quarter one to five years back ----
  const columns: number[] = [last];
  for (let k = 0; k < RECORD_YEARS; k++) { const before = read.yearBefore(columns[k]); if (before === null) break; columns.push(before); }
  const yearly = columns.map((q) => read.inputs(q));
  /** A record of `k` years has sales where it starts; it is whole when every line the drivers need is there too. */
  const starts = (k: number) => (yearly[k].revenue ?? 0) > 0;
  const complete = (k: number) => starts(k) && yearly.slice(0, k).every((x) => x.capex !== null && x.depamor !== null) && workingCapital(now.now) !== null && workingCapital(yearly[k].now) !== null;
  const lengths = Array.from({ length: Math.max(0, columns.length - SHORTEST_RECORD) }, (_, i) => columns.length - 1 - i);
  // the longest whole record; without one, the longest that has sales (the card then names the missing line)
  const years = lengths.find(complete) ?? lengths.find(starts) ?? 0;
  const start = years >= SHORTEST_RECORD ? yearly[years] : null;
  /** The years of the record, newest first: each a sum of four quarters; `start` is only where they begin. */
  const window = start ? yearly.slice(0, years) : [now];
  const sum = (pick: (x: StatementInputs) => number | null): number | null => {
    let total = 0;
    for (const x of window) { const value = pick(x); if (value === null) return null; total += value; }
    return total;
  };

  const pooled = start ? bookRate(sum((x) => x.ebt), sum((x) => x.taxExp)) : null, lastYear = bookRate(now.ebt, now.taxExp);
  const taxRate = pooled ?? lastYear ?? FEDERAL_TAX_RATE, taxRateFrom = pooled !== null ? "record" as const : lastYear !== null ? "year" as const : "federal" as const;
  const afterTax = now.operating * (1 - taxRate), margin = now.operating / sales;
  const margins = window.flatMap((x) => (x.operating !== null && (x.revenue ?? 0) > 0 ? [x.operating / x.revenue!] : []));
  const normalMargin = start && margins.length >= SHORTEST_RECORD ? median(margins) : null;
  const shown = { ...base, operating: now.operating, operatingFiled: now.operatingFiled, afterTax, taxRate, taxRateFrom, normalMargin };

  // ---- what stands before and beside the equity ----
  let debtAt = last;
  while (debtAt > last - 8 && debtAt >= 0 && !whole(read.inputs(debtAt).now)) debtAt--;
  if (debtAt < 0 || debtAt <= last - 8) return empty(WHY.debt, shown);
  const owed = read.inputs(debtAt).now;
  if (now.now.cash === null) return empty(WHY.cash, shown);
  const cash = now.now.cash + now.now.securities, required = REQUIRED_CASH * sales;
  const claims: PriceClaims = { nonOperating: Math.max(0, cash - required), debt: owed.debt! };
  const claimsShown = { debt: owed.debt!, debtAt: data.quarters[debtAt].end, debtNone: owed.debtNone, cash, required, nonOperating: claims.nonOperating };

  // ---- the record's drivers ----
  let record: PricedInView["record"] = null, recordWhy: string | null = null, drivers: PriceDrivers | null = null;
  if (!start) recordWhy = `the statements do not reach ${SHORTEST_RECORD} years back`;
  else {
    const added = sales - start.revenue!, grew = added > 0, growth = (sales / start.revenue!) ** (1 / years) - 1;
    const spending = sum((x) => (x.capex === null ? null : Math.abs(x.capex))), written = sum((x) => x.depamor);
    // a year whose cash flow statement shows no purchase or sale of a business counts none
    const bought = window.reduce((total, x) => total - (x.acquisitions ?? 0), 0), acquisitions = window.some((x) => x.acquisitions !== null);
    const working = workingCapital(now.now), workingStart = workingCapital(start.now);
    const fixedRate = grew && spending !== null && written !== null ? (spending + bought - written) / added : null;
    const workingRate = grew && working !== null && workingStart !== null ? (working + REQUIRED_CASH * sales - (workingStart + REQUIRED_CASH * start.revenue!)) / added : null;
    record = { years, from: data.quarters[columns[years]].end, growth, margin, fixedRate, workingRate, acquisitions };
    if (now.operating <= 0) recordWhy = "the last four quarters show an operating loss, so there is no profit for the record to carry forward";
    else if (!grew) recordWhy = "sales did not grow over the record, so the capital a dollar of added sales takes cannot be read from it";
    else if (fixedRate === null) recordWhy = "the statements do not give capital spending and depreciation for every year of the record";
    else if (workingRate === null) recordWhy = "the balance sheets do not give the working capital at both ends of the record";
    else drivers = { sales, growth, margin, taxRate, fixedRate, workingRate };
  }

  // ---- the cost of capital ----
  const partial = { ...shown, record, recordWhy, claims: claimsShown };
  if (market.treasury === null) return empty(WHY.treasury, partial);
  const treasury = market.treasury.value / 100;
  const debtBefore = now.before?.debt ?? null;
  const paid = now.intexp !== null && debtBefore !== null && owed.debt! > 0 && debtBefore > 0 ? Math.abs(now.intexp) / ((owed.debt! + debtBefore) / 2) : null;
  const debtRateOwn = paid !== null && paid > 0 && paid <= 0.25, costDebt = debtRateOwn ? paid! : treasury;
  const debtWeight = owed.debt! / (owed.debt! + market.marketValue);
  const capital = { treasury, treasuryDate: market.treasury.date, costDebt, debtRateOwn, debtWeight };

  const flat = { sales, growth: 0, taxRate, fixedRate: 0, workingRate: 0 };
  const out: PricedInColumn[] = PRICED_IN_PREMIUMS.map((premium) => {
    const costEquity = treasury + premium, rate = (1 - debtWeight) * costEquity + debtWeight * costDebt * (1 - taxRate);
    const steady = shareholderValue({ ...flat, margin }, 0, rate, claims);
    const rest = drivers && { sales, margin, taxRate, fixedRate: drivers.fixedRate, workingRate: drivers.workingRate };
    return {
      premium, costEquity, cost: rate, steady, steadyShare: steady / market.marketValue!,
      steadyNormalShare: normalMargin === null ? null : shareholderValue({ ...flat, margin: normalMargin }, 0, rate, claims) / market.marketValue!,
      years: drivers ? impliedYears(drivers, rate, claims, market.marketValue!) : null,
      growth: GROWTH_HORIZONS.map((horizon) => {
        if (!rest) return null;
        const found = impliedGrowth(rest, horizon, rate, claims, market.marketValue!);
        if (found !== null || !growthAddsValue(rest, rate)) return found;
        // the value rises with growth: a price the lowest growth already reaches needs less, any other needs more
        return shareholderValue({ ...rest, growth: GROWTH_RANGE[0] }, horizon, rate, claims) >= market.marketValue! ? "below" : "above";
      }),
      growthAddsValue: rest ? growthAddsValue(rest, rate) : null,
    };
  });

  return { why: null, ...partial, capital, columns: out, baseRate: market.cpi !== null && market.cpi > 0 ? salesBaseRate(sales, market.cpi) : null };
}
