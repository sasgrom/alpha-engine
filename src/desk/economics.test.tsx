import { describe, expect, it } from "vitest";
import { ECONOMICS_WITH_LAST_QUARTERS, economicsStatements, type EconomicsFixture } from "./economics-fixture";
import { economicsExact, economicsText, economicsView, isFeeBusiness, isFinancialCompany, type EconomicsCell } from "./economics";

// The fixture's company, fiscal 2021 (column 1) worked by hand:
//   equity 800 → 850, assets 2,000 → 2,100, revenue 1,100, operating income 220, pre-tax 210, tax 42 (20%), net income 168;
//   capital at the start = 800 + 500 debt − 150 cash and current investments − 100 marketable securities = 1,050.
const view = (over: EconomicsFixture = {}) => economicsView(economicsStatements(over));
const rowOf = (over: EconomicsFixture, key: string) => view(over).groups.flatMap((group) => group.rows).find((row) => row.key === key)!;
const cell = (key: string, column: number, over: EconomicsFixture = {}): EconomicsCell => rowOf(over, key).cells[column];
const value = (key: string, column: number, over: EconomicsFixture = {}) => cell(key, column, over).value!;
const none = (count: number) => Array.from({ length: count }, () => null);

describe("the business economics of a company's statements", () => {
  it("has a period a fiscal year, and the last four quarters when they do not end one", () => {
    expect(view().periods.map((period) => [period.end, period.fy, period.trailing])).toEqual([
      ["2020-12-31", 2020, false], ["2021-12-31", 2021, false], ["2022-12-31", 2022, false], ["2023-12-31", 2023, false], ["2024-12-31", 2024, false], ["2025-12-31", 2025, false],
    ]);
    expect(view(ECONOMICS_WITH_LAST_QUARTERS).periods.at(-1)).toEqual({ end: "2026-03-31", fy: null, trailing: true, quarter: 24 });
    expect(view().groups.map((group) => [group.key, group.rows.map((row) => row.key)])).toEqual([
      ["equity", ["roe", "netMargin", "assetTurnover", "leverage"]],
      ["capital", ["roic", "roicTangible", "roicBeforeTax", "operatingMargin", "capitalTurnover", "taxRate", "incremental"]],
      ["growth", ["reinvestment", "supported", "revenueGrowth"]],
      ["cash", ["conversion", "capexCover", "ownerEarnings"]],
      ["days", ["inventoryDays", "receivableDays", "payableDays", "cycle"]],
    ]);
  });

  it("reads the return on equity on average equity, equal to its three parts multiplied", () => {
    expect(value("roe", 1)).toBeCloseTo(168 / 825, 10);
    expect(value("netMargin", 1)).toBeCloseTo(168 / 1100, 10);
    expect(value("assetTurnover", 1)).toBeCloseTo(1100 / 2050, 10);
    expect(value("leverage", 1)).toBeCloseTo(2050 / 825, 10);
    expect(value("netMargin", 1) * value("assetTurnover", 1) * value("leverage", 1)).toBeCloseTo(value("roe", 1), 10);
    // the first year has no year before it: the margin needs none, the averages do
    expect(value("netMargin", 0)).toBeCloseTo(0.152, 10);
    expect(cell("roe", 0)).toEqual({ value: null, why: "the statements do not hold the same quarter a year before" });
    expect(cell("roe", 1, { balance: { equity: [-100, -50, 900, 950, 1000, 1050] } }).why).toBe("shareholders' equity is not above zero");
  });

  it("reads the return on invested capital after tax on the capital at the start of the year", () => {
    expect(value("roic", 1)).toBeCloseTo(176 / 1050, 10);                     // 220 x (1 - 20%) over 1,050
    expect(value("roicTangible", 1)).toBeCloseTo(176 / 650, 10);              // less 300 goodwill and 100 intangibles
    expect(value("roicBeforeTax", 1)).toBeCloseTo(220 / 1050, 10);
    expect(value("operatingMargin", 1)).toBeCloseTo(0.2, 10);
    expect(value("capitalTurnover", 1)).toBeCloseTo(1100 / 1050, 10);
    expect(value("taxRate", 1)).toBeCloseTo(0.2, 10);
    expect(value("operatingMargin", 1) * value("capitalTurnover", 1) * (1 - value("taxRate", 1))).toBeCloseTo(value("roic", 1), 10);
    // the last four quarters: the capital of a year before the last quarter
    expect(value("roic", 6, ECONOMICS_WITH_LAST_QUARTERS)).toBeCloseTo(248 / 1218, 10);
    expect(value("roe", 6, ECONOMICS_WITH_LAST_QUARTERS)).toBeCloseTo(240 / 1040, 10);
    expect(value("revenueGrowth", 6, ECONOMICS_WITH_LAST_QUARTERS)).toBeCloseTo(1540 / 1420 - 1, 10);
  });

  it("takes marketable securities off the capital and leaves other long-term investments in it", () => {
    expect(value("roic", 1, { sources: { investmentsNonCurrent: "EquityMethodInvestments" } })).toBeCloseTo(176 / 1150, 10);
    expect(value("roic", 1, { balance: { investmentsCurrent: none(6) } })).toBeCloseTo(176 / 1100, 10);    // no current investments line: none to take off
  });

  it("forms no capital from a balance sheet without a whole debt figure, and names the periods", () => {
    const missing = { balance: { debt: none(6) } };
    expect(cell("roic", 1, missing)).toEqual({ value: null, why: "the statements give no debt figure the standard reads whole" });
    expect(cell("capitalTurnover", 1, missing).why).toBe("the statements give no debt figure the standard reads whole");
    expect(view(missing).noDebt).toHaveLength(6);
    expect(view(missing).steady).toBeNull();
    // a total that is the short-term part alone is not a debt figure: fiscal 2021 starts from that balance sheet
    const partial = { partial: { debt: [0] } };
    expect(cell("roicBeforeTax", 1, partial).why).toBe("the statements give no debt figure the standard reads whole");
    expect(value("roic", 2, partial)).toBeCloseTo(192 / 1090, 10);
    expect(view(partial).noDebt).toEqual(["2020-12-31"]);
    expect(view().noDebt).toEqual([]);
  });

  it("counts no debt where the balance sheet prints no borrowings line", () => {
    // no debt figure in any year; the balance sheets of 2020 and 2021 were read and print no borrowings line
    const read = { balance: { debt: none(6) }, noBorrowings: ["2020-12-31", "2021-12-31"] };
    // fiscal 2021 starts from the 2020 balance sheet: equity 800 + no debt - cash 150 - securities 100
    expect(value("roic", 1, read)).toBeCloseTo(176 / 550, 10);
    expect(value("roic", 2, read)).toBeCloseTo(192 / 590, 10);
    expect(cell("roic", 3, read).why).toBe("the statements give no debt figure the standard reads whole");
    expect(view(read).noBorrowings).toEqual(["2020-12-31", "2021-12-31"]);
    expect(view(read).noDebt).toEqual(["2022-12-31", "2023-12-31", "2024-12-31", "2025-12-31"]);
    // a debt figure of the standard stands over the reading
    expect(value("roic", 1, { noBorrowings: ["2020-12-31"] })).toBeCloseTo(176 / 1050, 10);
    expect(view().noBorrowings).toEqual([]);
  });

  it("names a debt figure that waits for the filing's statement apart from one the standard cannot read", () => {
    // the newest year's debt is not served yet: its filing is not in the data sets and the tags were not confirmed
    const waiting = { balance: { debt: [500, 500, 500, 500, 500, null] }, debtWaits: ["2025-12-31"] };
    expect(view(waiting).debtWaits).toEqual(["2025-12-31"]);
    expect(view(waiting).noDebt).toEqual([]);
    // the same gap without the standard's marker is a balance sheet with no whole debt figure
    expect(view({ balance: { debt: [500, 500, 500, 500, 500, null] } }).noDebt).toEqual(["2025-12-31"]);
    // a figure the standard serves stands over a stale marker
    expect(view({ debtWaits: ["2025-12-31"] }).debtWaits).toEqual([]);
  });

  it("keeps the return before tax where the year has no tax rate of its own", () => {
    const cases: Array<Record<string, Array<number | null>>> = [{ ebt: [190, -10, 230, 250, 270, 290] }, { taxExp: [38, -5, 46, 50, 54, 58] }, { taxExp: [38, 400, 46, 50, 54, 58] }, { ebt: none(6) }];
    for (const income of cases) {
      expect(cell("taxRate", 1, { income })).toEqual({ value: null, why: "no tax rate: a pre-tax loss, or a tax expense outside 0 to 100% of pre-tax income" });
      expect(cell("roic", 1, { income }).why).toBe("no tax rate: a pre-tax loss, or a tax expense outside 0 to 100% of pre-tax income");
      expect(value("roicBeforeTax", 1, { income })).toBeCloseTo(220 / 1050, 10);
    }
  });

  it("stands pre-tax income plus interest in for an operating line the company does not file, and says which it read", () => {
    expect(view().operating).toBe("filed");
    const derived = { income: { opinc: none(6), ebit: [195, 215, 235, 255, 275, 295] } };
    expect(view(derived).operating).toBe("derived");
    expect(value("operatingMargin", 1, derived)).toBeCloseTo(215 / 1100, 10);
    expect(view({ income: { opinc: [200, null, 240, 260, 280, 300], ebit: [195, 215, 235, 255, 275, 295] } }).operating).toBe("mixed");
    const absent = { income: { opinc: none(6) } };
    expect(view(absent).operating).toBe("none");
    expect(cell("operatingMargin", 1, absent).why).toBe("the statements give no operating income, and no pre-tax income with interest expense");
    expect(cell("roicBeforeTax", 1, absent).why).toBe("the statements give no operating income, and no pre-tax income with interest expense");
  });

  it("gives no return on a capital that is not above zero", () => {
    const cashRich = { balance: { cashAndEq: [1400, 110, 120, 130, 140, 150] } };                           // 800 + 500 - 1,450 - 100
    expect(cell("roic", 1, cashRich).why).toBe("the capital in the business is not above zero");
    expect(cell("roicTangible", 1, { balance: { goodwill: [1000, 300, 300, 300, 300, 300] } }).why).toBe("the capital without goodwill and intangibles is not above zero");
    expect(cell("roicTangible", 1, { balance: { goodwill: none(6), intangibles: none(6) } }).why).toBe("the balance sheet shows no goodwill and no intangibles");
  });

  it("reads the incremental return on a three-year window, only when capital was added", () => {
    expect(value("incremental", 4)).toBeCloseTo((224 - 176) / (1170 - 1050), 10);                           // fiscal 2024 against 2021
    expect(value("incremental", 5)).toBeCloseTo((240 - 192) / (1210 - 1090), 10);
    expect(cell("incremental", 2).why).toBe("the statements do not reach three years back");
    expect(cell("incremental", 3).why).toBe("three years before: the statements do not hold the same quarter a year before");
    expect(cell("incremental", 4, { balance: { equity: [800, 850, 900, 800, 1000, 1050] } }).why).toBe("no capital was added over the three years");
    expect(cell("incremental", 6, ECONOMICS_WITH_LAST_QUARTERS).why).toBe("three years before: the statements give no operating income, and no pre-tax income with interest expense");
  });

  it("reads the reinvestment rate, the growth it supports and the growth of revenue", () => {
    // capital spending 90 - depreciation 65, + working capital 110 against 100 a year before, over 176
    expect(value("reinvestment", 1)).toBeCloseTo(35 / 176, 10);
    expect(value("supported", 1)).toBeCloseTo(35 / 1050, 10);
    expect(value("revenueGrowth", 1)).toBeCloseTo(0.1, 10);
    expect(cell("reinvestment", 1, { income: { opinc: [200, -20, 240, 260, 280, 300] } }).why).toBe("no operating profit after tax to reinvest");
    expect(cell("reinvestment", 1, { cashflow: { depamor: none(6) } }).why).toBe("the statements do not give every line of this figure");
    expect(cell("supported", 1, { balance: { debt: none(6) } }).why).toBe("the statements give no debt figure the standard reads whole");
  });

  it("reads cash conversion, capital spending against depreciation and owner earnings as a floor", () => {
    expect(value("conversion", 1)).toBeCloseTo(150 / 168, 10);
    expect(value("capexCover", 1)).toBeCloseTo(90 / 65, 10);
    expect(value("ownerEarnings", 1)).toBe(168 + 65 - 90);
    const loss = { income: { netinc: [152, -20, 184, 200, 216, 232] } };
    expect(cell("conversion", 1, loss)).toEqual({ value: null, why: "a loss" });
    expect(value("ownerEarnings", 1, loss)).toBe(-20 + 65 - 90);
    expect(cell("ownerEarnings", 1, { cashflow: { depamor: none(6) } }).why).toBe("the statements do not give every line of this figure");
  });

  it("reads the days of inventory, receivables and payables and the cycle between them", () => {
    expect(value("inventoryDays", 1)).toBeCloseTo(365 * 205 / 650, 10);
    expect(value("receivableDays", 1)).toBeCloseTo(365 * 155 / 1100, 10);
    expect(value("payableDays", 1)).toBeCloseTo(365 * 123 / 660, 10);                                       // purchases = 650 + inventory 210 - 200
    expect(value("cycle", 1)).toBeCloseTo(365 * 205 / 650 + 365 * 155 / 1100 - 365 * 123 / 660, 10);
  });

  it("reads payables only from a trade payables line, and no cycle without an inventory line", () => {
    const mixed = { sources: { acctPay: "AccountsPayableAndAccruedLiabilitiesCurrent" } };
    expect(cell("payableDays", 1, mixed)).toEqual({ value: null, why: "the balance sheet gives payables only together with accrued liabilities" });
    expect(cell("cycle", 1, mixed).why).toBe("the balance sheet gives payables only together with accrued liabilities");
    const services = { balance: { inventory: none(6) } };
    expect(value("payableDays", 1, services)).toBeCloseTo(365 * 123 / 650, 10);                             // purchases = the cost of revenue alone
    expect(cell("cycle", 1, services).why).toBe("the balance sheet has no inventory line");
  });

  it("compares a year only with the same quarter a year before", () => {
    // fiscal 2020 ended a month early: fiscal 2021 has no balance sheet a year before it
    const moved = { ends: { 3: "2020-11-30" } };
    expect(cell("roe", 1, moved).why).toBe("the statements do not hold the same quarter a year before");
    expect(cell("roic", 1, moved).why).toBe("the statements do not hold the same quarter a year before");
    expect(cell("revenueGrowth", 1, moved).why).toBe("the statements do not hold the same quarter a year before");
    expect(value("roe", 2, moved)).toBeCloseTo(184 / 875, 10);
  });

  it("gives the median return on invested capital of the fiscal years, from three years on", () => {
    expect(view().steady!.years).toBe(5);
    expect(view().steady!.median).toBeCloseTo(208 / 1130, 10);                                               // fiscal 2023, the middle of five
    expect(view(ECONOMICS_WITH_LAST_QUARTERS).steady!.years).toBe(5);                                       // the last four quarters are not a fiscal year
    expect(view({ balance: { debt: [500, 500, 500, null, null, null] } }).steady!.years).toBe(3);
    expect(view({ balance: { debt: [500, 500, null, null, null, null] } }).steady).toBeNull();
  });

  it("marks the factor rows and the rows where a negative figure is a loss", () => {
    const rows = view().groups.flatMap((group) => group.rows);
    expect(rows.filter((row) => row.part).map((row) => row.key)).toEqual(["netMargin", "assetTurnover", "leverage", "operatingMargin", "capitalTurnover", "taxRate"]);
    expect(rows.filter((row) => !row.signed).map((row) => row.key)).toEqual(["assetTurnover", "leverage", "capitalTurnover", "taxRate", "reinvestment", "supported", "capexCover", "inventoryDays", "receivableDays", "payableDays", "cycle"]);
  });
});

describe("who the measurements leave out as a financial company", () => {
  it("leaves out the Financials and Real Estate sectors, but for the industries that sell a service for a fee", () => {
    for (const industry of ["Regional Banks", "Property & Casualty Insurance", "Investment Banking & Brokerage", "Asset Management & Custody Banks", "Consumer Finance", "Credit Services", "Mortgage REITs"]) {
      expect([industry, isFinancialCompany("Financials", industry), isFeeBusiness("Financials", industry)]).toEqual([industry, true, false]);
    }
    for (const industry of ["Transaction & Payment Processing Services", "Financial Exchanges & Data", "Insurance Brokers"]) {
      expect([industry, isFinancialCompany("Financials", industry), isFeeBusiness("Financials", industry)]).toEqual([industry, false, true]);
    }
    expect([isFinancialCompany("Real Estate", "Retail REITs"), isFinancialCompany("Real Estate", "Real Estate - Development"), isFinancialCompany("Real Estate", "Real Estate Services")]).toEqual([true, true, false]);
    expect(isFeeBusiness("Real Estate", "Real Estate Services")).toBe(true);
  });

  it("keeps a company of the two sectors out while its industry is not known, and reads every other sector", () => {
    expect([isFinancialCompany("Financials", null), isFinancialCompany("Real Estate", undefined), isFinancialCompany("Financials", "")]).toEqual([true, true, true]);
    expect([isFinancialCompany("Information Technology", null), isFinancialCompany("Utilities", "Electric Utilities"), isFinancialCompany(null, null)]).toEqual([false, false, false]);
    // an industry's name alone decides nothing outside the two sectors
    expect([isFinancialCompany("Industrials", "Insurance Brokers"), isFeeBusiness("Industrials", "Insurance Brokers")]).toEqual([false, false]);
  });
});

describe("a business economics figure as the card writes it", () => {
  it("writes percents, multiples, days and dollars", () => {
    expect(economicsText("pct", 0.16762)).toBe("16.8%");
    expect(economicsText("pct", 1.4712)).toBe("147%");
    expect(economicsText("pct", -0.037)).toBe("−3.7%");
    expect(economicsText("pct", -0.0004)).toBe("0.0%");
    expect(economicsText("times", 2.4848)).toBe("2.48×");
    expect(economicsText("times", 235.4)).toBe("235×");
    expect(economicsText("days", 98.52)).toBe("99");
    expect(economicsText("days", -61.7)).toBe("−62");
    expect(economicsText("usd", 143e9)).toBe("$143.0B");
    expect(economicsText("usd", -2.6e9)).toBe("−$2.6B");
    expect(economicsText("pct", null)).toBe("—");
  });

  it("says only 'over' for a ratio on a base near zero, and keeps the figure for the hover", () => {
    expect(economicsText("pct", 59.73)).toBe("over 1,000%");
    expect(economicsText("pct", -12)).toBe("under −1,000%");
    expect(economicsText("days", 198_560)).toBe("over 999");
    expect(economicsText("days", -1200)).toBe("under −999");
    expect(economicsExact("pct", 59.73)).toBe("5,973%");
    expect(economicsExact("days", 198_560)).toBe("198,560 days");
    expect(economicsExact("pct", 9.99)).toBeNull();
    expect(economicsExact("times", 5000)).toBeNull();
    expect(economicsExact("pct", null)).toBeNull();
  });
});
