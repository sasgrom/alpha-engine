import { describe, expect, it } from "vitest";
import { economicsStatements, type EconomicsFixture } from "./economics-fixture";
import { CPI_2015, pricedInView, salesBaseRate, type PricedInMarket } from "./priced-in";
import { shareholderValue } from "./priced-in-math";

// The fixture's company (economics-fixture.ts), fiscal 2020 to 2025, worked by hand:
//   sales 1,000 -> 1,500, operating income 300 in 2025 (margin 20%), tax 250 on 1,250 of pre-tax income in 2021-25 (20%);
//   capital spending less depreciation in 2021-25: 25 + 30 + 35 + 40 + 45 = 175 on 500 of added sales (35%);
//   working capital: current assets 600 -> 800 less cash and current investments 150 -> 200, less current liabilities
//   400 -> 500 without the 50 of current debt: 100 -> 150; with 2% of sales as required cash 120 -> 180 (12%);
//   cash 150 + 50 current investments + 100 marketable securities = 300, 30 of it required; debt 500.
const MARKET: PricedInMarket = { marketValue: 4000, treasury: { value: 5.5, date: "2026-12-04" }, cpi: 337.476 };
const view = (over: EconomicsFixture = {}, market: Partial<PricedInMarket> = {}) => pricedInView(economicsStatements(over), { ...MARKET, ...market });

describe("what the price assumes, from a company's statements", () => {
  it("reads the record of five years as the authors' sheets do", () => {
    const { record, sales, operating, afterTax, taxRate, taxRateFrom, normalMargin, claims, asOf, why } = view();
    expect(why).toBeNull();
    expect([asOf, sales, operating, afterTax, taxRate, taxRateFrom]).toEqual(["2025-12-31", 1500, 300, 240, 0.2, "record"]);
    expect(normalMargin).toBeCloseTo(0.2, 12);
    expect(record).toMatchObject({ years: 5, from: "2020-12-31", margin: 0.2, acquisitions: false });
    expect(record!.growth).toBeCloseTo(1.5 ** 0.2 - 1, 12);
    expect(record!.fixedRate).toBeCloseTo(0.35, 12);
    expect(record!.workingRate).toBeCloseTo(0.12, 12);
    expect(claims).toEqual({ debt: 500, debtAt: "2025-12-31", debtNone: false, cash: 300, required: 30, nonOperating: 270 });
  });

  it("counts businesses bought, less businesses sold, as fixed capital", () => {
    // 2023: 60 paid for a business; 2025: 10 received for one sold
    const bought = view({ cashflow: { businessAcqDisposals: [null, null, null, -60, null, 10] } }).record!;
    expect(bought.acquisitions).toBe(true);
    expect(bought.fixedRate).toBeCloseTo((175 + 60 - 10) / 500, 12);
  });

  it("prices the equity at the Treasury yield and each premium of the authors' range, the debt at its own interest", () => {
    // equity 5.5% + 4%, 5% and 6%; no interest line: the debt at the Treasury yield, after 20% tax
    const plain = view();
    expect(plain.capital).toEqual({ treasury: 0.055, treasuryDate: "2026-12-04", costDebt: 0.055, debtRateOwn: false, debtWeight: 500 / 4500 });
    expect(plain.columns.map((column) => column.premium)).toEqual([0.04, 0.05, 0.06]);
    plain.columns.forEach((column, i) => {
      expect(column.costEquity).toBeCloseTo(0.055 + [0.04, 0.05, 0.06][i], 12);
      expect(column.cost).toBeCloseTo((4000 * column.costEquity + 500 * 0.055 * 0.8) / 4500, 12);
    });
    // 30 of interest on 500 of debt at both ends of the year: 6%
    const own = view({ income: { intexp: [30, 30, 30, 30, 30, 30] } });
    expect(own.capital).toMatchObject({ costDebt: 0.06, debtRateOwn: true });
    expect(own.columns[1].cost).toBeCloseTo((4000 * 0.105 + 500 * 0.06 * 0.8) / 4500, 12);
  });

  it("splits the market value at each cost of capital", () => {
    const { columns } = view(), cost = columns[1].cost;
    // today's profit after tax for ever, plus the cash not needed, less the debt
    expect(columns[1].steady).toBeCloseTo(240 / cost + 270 - 500, 9);
    expect(columns[1].steadyShare).toBeCloseTo((240 / cost - 230) / 4000, 12);
    expect(columns[0].steady).toBeGreaterThan(columns[1].steady);
    // the record's drivers reach the market value between two whole years, and the growth readings give it back
    const drivers = { sales: 1500, growth: 1.5 ** 0.2 - 1, margin: 0.2, taxRate: 0.2, fixedRate: 0.35, workingRate: 0.12 }, claims = { nonOperating: 270, debt: 500 };
    const period = columns[1].years!;
    expect(period.kind).toBe("years");
    if (period.kind === "years") {
      // about twelve years: 2,236 of steady-state value, and each year of the record adds some 150, a little less every year
      expect(Math.floor(period.years)).toBe(12);
      expect(shareholderValue(drivers, 12, cost, claims)).toBeLessThan(4000);
      expect(shareholderValue(drivers, 13, cost, claims)).toBeGreaterThanOrEqual(4000);
    }
    const needed = (column: number) => columns[column].growth as number[];
    needed(1).forEach((growth, i) => expect(shareholderValue({ ...drivers, growth }, [5, 10][i], cost, claims)).toBeCloseTo(4000, 6));
    expect(needed(1)[0]).toBeGreaterThan(needed(1)[1]);
    // a dearer capital leaves less of the price to today's profit and asks more of the years to come
    expect(needed(2)[1]).toBeGreaterThan(needed(1)[1]);
    expect(columns.every((column) => column.growthAddsValue)).toBe(true);
  });

  it("names the side of a price no growth in the range reaches", () => {
    // a market value of 4 million against 1,500 of sales: not even doubling every year for ten years reaches it
    expect(view({}, { marketValue: 4e6 }).columns[1].growth).toEqual(["above", "above"]);
    expect(view({}, { marketValue: 4e6 }).columns[1].years).toEqual({ kind: "beyond" });
    // a market value under the cash left after the debt: sales halving every year still leave more than the price
    const rich = view({ balance: { cashAndEq: [5000, 5000, 5000, 5000, 5000, 5000] } }, { marketValue: 4000 });
    expect(rich.claims!.nonOperating).toBe(5120);
    expect(rich.columns[1].growth).toEqual(["below", "below"]);
    expect(rich.columns[1].years).toEqual({ kind: "none" });
  });

  it("says why a record gives no drivers, and still splits the price", () => {
    const flat = view({ income: { revenue: [1500, 1400, 1300, 1200, 1100, 1000] } });
    expect(flat.why).toBeNull();
    expect(flat.recordWhy).toBe("sales did not grow over the record, so the capital a dollar of added sales takes cannot be read from it");
    expect(flat.record).toMatchObject({ fixedRate: null, workingRate: null });
    expect(flat.columns[1].years).toBeNull();
    expect(flat.columns[1].growth).toEqual([null, null]);
    expect(flat.columns[1].steady).toBeCloseTo((300 * 0.8) / flat.columns[1].cost + (300 - 20) - 500, 9);
    // a line missing early in the five years: the record is the years after it, three at the least
    const shorter = view({ cashflow: { capex: [-80, -90, null, -110, -120, -130] } });
    expect(shorter.recordWhy).toBeNull();
    expect(shorter.record).toMatchObject({ years: 3, from: "2022-12-31" });
    expect(shorter.record!.fixedRate).toBeCloseTo((35 + 40 + 45) / 300, 12);
    expect(shorter.taxRate).toBeCloseTo((50 + 54 + 58) / (250 + 270 + 290), 12);
    // missing in the last three years: no whole record, and the longest one names the line
    const missing = view({ cashflow: { depamor: [60, 65, 70, 75, null, 85] } });
    expect(missing.record).toMatchObject({ years: 5, from: "2020-12-31", fixedRate: null });
    expect(missing.recordWhy).toBe("the statements do not give capital spending and depreciation for every year of the record");
    expect(view({ balance: { assetsCurrent: [600, 640, 680, 720, 760, null] } }).recordWhy).toBe("the balance sheets do not give the working capital at both ends of the record");
    expect(view({ balance: { assetsCurrent: [null, 640, 680, 720, 760, 800] } }).record).toMatchObject({ years: 4, from: "2021-12-31" });
    // two years of statements: no record, the last year's own tax rate, no median margin
    const short = view({ quarters: 8 });
    expect(short.recordWhy).toBe("the statements do not reach 3 years back");
    expect(short.record).toBeNull();
    expect([short.taxRateFrom, short.normalMargin]).toEqual(["year", null]);
    expect(short.afterTax).toBeCloseTo(220 * (1 - 42 / 210), 12);
    expect(short.columns[1].steadyNormalShare).toBeNull();
    // four years are read as four, and a record starts where the statements first give sales
    expect(view({ quarters: 20 }).record).toMatchObject({ years: 4, from: "2020-12-31" });
    const later = view({ income: { revenue: [null, 1100, 1200, 1300, 1400, 1500] } }).record!;
    expect(later).toMatchObject({ years: 4, from: "2021-12-31" });
    expect(later.growth).toBeCloseTo((1500 / 1100) ** 0.25 - 1, 12);
    // capital spending less depreciation of 2022-25 on the 400 of sales added in them
    expect(later.fixedRate).toBeCloseTo((30 + 35 + 40 + 45) / 400, 12);
  });

  it("reads a year with a charge beside the record's median margin, and nothing forward from a loss", () => {
    // 2025 with a charge: an operating loss of 50; the five years' margins are 20% four times and -3.3%
    const charged = view({ income: { opinc: [200, 220, 240, 260, 280, -50] } });
    expect(charged.why).toBeNull();
    expect(charged.recordWhy).toBe("the last four quarters show an operating loss, so there is no profit for the record to carry forward");
    expect(charged.normalMargin).toBeCloseTo(0.2, 12);
    const column = charged.columns[1];
    expect(column.steady).toBeCloseTo((-50 * 0.8) / column.cost + 270 - 500, 9);
    expect(column.steadyNormalShare).toBeCloseTo((240 / column.cost + 270 - 500) / 4000, 12);
    expect([column.years, column.growth, column.growthAddsValue]).toEqual([null, [null, null], null]);
    // without a charge the two splits are the same
    expect(view().columns[1].steadyNormalShare).toBeCloseTo(view().columns[1].steadyShare, 12);
  });

  it("passes over a newest quarter that has no sales line yet", () => {
    // the quarter to March 2026 is in the statements without its sums
    const waiting = view({ quarters: 25 });
    expect(waiting.asOf).toBe("2025-12-31");
    expect(waiting.sales).toBe(1500);
    expect(waiting.record).toMatchObject({ years: 5, from: "2020-12-31" });
    expect(view({ income: { revenue: [1000, 1100, 1200, 1300, 1400, null] } }).why).toBe("the statements give no sales for four quarters in a row in the last year");
  });

  it("takes the latest whole debt figure when the newest quarter's waits, and none when the balance sheet prints none", () => {
    const waiting = view({ quarters: 25, at: { 24: { income: { revenue: 1520, opinc: 304, ebt: 294, taxExp: 59 }, balance: { cashAndEq: 150, investmentsCurrent: 50, assetsCurrent: 800, liabilitiesCurrent: 500 } } }, debtWaits: ["2026-03-31"] });
    expect(waiting.why).toBeNull();
    expect(waiting.asOf).toBe("2026-03-31");
    expect(waiting.claims).toMatchObject({ debt: 500, debtAt: "2025-12-31" });
    const none = view({ balance: { debt: [500, 500, 500, 500, 500, null] }, noBorrowings: ["2025-12-31"] });
    expect(none.claims).toMatchObject({ debt: 0, debtAt: "2025-12-31", debtNone: true });
    expect(none.capital!.debtWeight).toBe(0);
    expect(none.columns[1].cost).toBeCloseTo(0.105, 12);
    expect(view({ balance: { debt: [null, null, null, null, null, null] } }).why).toBe("the statements give no debt figure the standard reads whole in the last two years");
  });

  it("says why nothing is read", () => {
    expect(view({}, { marketValue: null }).why).toBe("the desk holds no market value for the company");
    expect(view({}, { treasury: null }).why).toBe("the 10-year Treasury yield is not loaded");
    expect(view({ income: { opinc: [null, null, null, null, null, null] } }).why).toBe("the statements give no operating income, and no pre-tax income with interest expense");
  });

  it("takes the federal rate where the statements give no book rate", () => {
    // pre-tax losses in every year: neither the record nor the last year gives a rate
    const losses = view({ income: { ebt: [-190, -210, -230, -250, -270, -290] } });
    expect([losses.taxRate, losses.taxRateFrom]).toEqual([0.21, "federal"]);
    expect(losses.afterTax).toBeCloseTo(300 * 0.79, 12);
    // a record with a loss year that the other years outweigh is read whole: 250 - 50 of tax on 1,250 - 500 of income
    const mixed = view({ income: { ebt: [190, 210, 230, -250, 270, 290], taxExp: [38, 42, 46, -50, 54, 58] } });
    expect(mixed.taxRateFrom).toBe("record");
    expect(mixed.taxRate).toBeCloseTo(150 / 750, 12);
    // a record that gives none, with a last year that does
    const turned = view({ income: { ebt: [-190, -210, -230, -250, -270, 290] } });
    expect([turned.taxRateFrom, turned.taxRate]).toEqual(["year", 58 / 290]);
  });

  it("finds the Base Rate Book's class in 2015 dollars", () => {
    // $10bn of sales today is $7.02bn of 2015: the class from $7bn, not the one from $4.5bn that $9.9bn falls in
    expect(salesBaseRate(10e9, 337.476)).toMatchObject({ label: "$7bn to $12bn", five: [3.5, 8.3], ten: [3.2, 6.0] });
    expect(salesBaseRate(10e9, 337.476).sales2015).toBeCloseTo((10e9 * CPI_2015) / 337.476, 3);
    expect(salesBaseRate(9.9e9, 337.476).label).toBe("$4.5bn to $7bn");
    expect(salesBaseRate(40e9, 337.476).label).toBe("over $25bn");
    expect(salesBaseRate(400e9, 337.476).label).toBe("over $50bn");
    expect(view().baseRate!.label).toBe("under $325m");
    expect(view({}, { cpi: null }).baseRate).toBeNull();
  });
});

describe("what the price assumes for a company that has distributed a business", () => {
  it("is not formed while the four quarters hold what left", () => {
    const shown = view({}, { distributed: { date: "2025-08-04", factor: 1.25 } });
    expect(shown.why).toBe("20% of the company's value went to its shareholders by Aug 4, 2025 (a spin-off or a special distribution), and the last four quarters reach back before it");
    expect([shown.asOf, shown.marketValue, shown.sales, shown.columns.length]).toEqual(["2025-12-31", 4000, 1500, 0]);
    expect(view({}, { distributed: null }).why).toBeNull();
  });
});
