import { describe, expect, it } from "vitest";
import type { DeskCompanyStatements, DeskStatementCell, DeskStatementSum } from "../../contracts/desk-company";
import { buildDeskScreenCompany, markPartialDebt, quartersAwaitingDebt, quartersWithoutBorrowings, type StandardPriceRow } from "./desk-company";

const ENDS = ["2024-12-31", "2025-03-31", "2025-06-30", "2025-09-30", "2025-12-31", "2026-03-31", "2026-06-30", "2026-09-30"];
const cell = (value: number | null, over: Partial<DeskStatementCell> = {}): DeskStatementCell | null => (value === null ? null : { value, filed: "2026-10-30", source: "t:Tag", ...over });
const sum = (value: number | null, over: Partial<DeskStatementSum> = {}): DeskStatementSum | null => (value === null ? null : { value, ...over });

/** Eight quarters; `lines` gives the quarterly cells, `years` the trailing-year cells, per line code. */
function statements(over: { quarterly?: Record<string, Array<DeskStatementCell | null>>; balance?: Record<string, Array<DeskStatementCell | null>>; years?: Record<string, Array<DeskStatementSum | null>>; cashflow?: Record<string, Array<DeskStatementSum | null>>; unfiledLast?: boolean } = {}): DeskCompanyStatements {
  const row = (code: string, cells: Array<DeskStatementCell | null>) => ({ code, label: code, kind: "flow" as const, cells });
  const sums = (table: Record<string, Array<DeskStatementSum | null>> = {}) => Object.entries(table).map(([code, cells]) => ({ code, cells }));
  return {
    schemaVersion: 2, cik: 5, ticker: "SCRN", name: "Screen Co", standard: "v-test", standardGeneratedAt: "", builtAt: "",
    quarters: ENDS.map((end, index) => ({ end, fy: 2025, fq: 1, form: "10-Q", filed: over.unfiledLast && index === ENDS.length - 1 ? null : `filed-${end}` })),
    statements: { income: Object.entries(over.quarterly ?? {}).map(([code, cells]) => row(code, cells)), balance: Object.entries(over.balance ?? {}).map(([code, cells]) => ({ ...row(code, cells), kind: "instant" as const })), cashflow: [] },
    years: [], annual: { income: [], balance: [], cashflow: [] },
    trailing: { income: sums(over.years), balance: [], cashflow: sums(over.cashflow) },
  };
}
const eight = <T,>(last: T, yearAgo: T | null = null): Array<T | null> => [null, null, null, yearAgo, null, null, null, last];
const steady = [100, 100, 100, 100, 110, 110, 110, 110].map((value) => cell(value));
const prices = (sessions: number, close = 50, volume = 2_000_000): StandardPriceRow[] => Array.from({ length: sessions }, (_, index) => ({ date: `d${index}`, close: String(close), dividend: "", splitRatio: "", distribution: "", volume: String(volume) }));

describe("the Screener's fundamentals", () => {
  it("reads the four quarters ending at the last reported quarter, in the latest filed figures and on today's share basis", () => {
    const out = buildDeskScreenCompany({
      statements: statements({
        quarterly: { revenue: steady },
        years: {
          revenue: eight(sum(440), sum(400)),
          // restated since: the latest figure counts
          netIncComStock: eight(sum(80, { restated: 88 })),
          netinc: eight(sum(90)),
          // a two-for-one split after the report: half per share today
          epsDil: eight(sum(8.8, { ratio: true, factor: 2 })),
        },
        cashflow: { freeCashFlow: eight(sum(66)) },
      }),
      prices: prices(80),
      actions: { schemaVersion: 2 as never, cik: 5, ticker: "SCRN", pricesAsOf: "2026-11-20", lastClose: 50, splits: [], distributions: [], dividends: [], dividendsLastYear: 1.04, builtAt: "" },
    })!;
    expect(out).toEqual({ cik: 5, ticker: "SCRN", periodEnd: "2026-09-30", filed: "filed-2026-09-30", revenue: 440, revenueYearAgo: 400, netIncome: 88, freeCashFlow: 66, epsDiluted: 4.4, epsHow: "year", dollarVolume: 100_000_000, dividendsLastYear: 1.04, dividendsAsOf: "2026-11-20", debt: null, cash: null, operatingIncome: null, interestExpense: null, ebit: null, currentAssets: null, currentLiabilities: null, netFixedAssets: null, shortInvestments: null });
  });

  it("falls back to the last quarter's diluted shares where the year has no per-share figure, and says so", () => {
    const shares = eight(cell(1_000, { factor: 10 }));
    const out = buildDeskScreenCompany({ statements: statements({ quarterly: { revenue: steady, shareswaDil: shares }, years: { revenue: eight(sum(440)), netinc: eight(sum(50_000)) } }), prices: null })!;
    // net income / (1,000 shares as filed x 10 for the split since)
    expect(out).toMatchObject({ netIncome: 50_000, epsDiluted: 5, epsHow: "last_shares", dollarVolume: null, revenueYearAgo: null, dividendsLastYear: null, dividendsAsOf: null });
    // a share count marked out of scale gives no figure
    const marked = buildDeskScreenCompany({ statements: statements({ quarterly: { shareswaDil: eight(cell(1_000, { suspect: true })) }, years: { netinc: eight(sum(50_000)) } }), prices: null })!;
    expect(marked).toMatchObject({ epsDiluted: null, epsHow: null });
  });

  it("reads the last reported quarter's debt and cash at their latest figures, and the four quarters' operating income and interest expense", () => {
    const out = buildDeskScreenCompany({
      statements: statements({
        balance: { debt: eight(cell(500, { restated: { value: 520, filed: "2026-11-30" } })), cashAndEq: eight(cell(80, { suspect: true })) },
        years: { revenue: eight(sum(440)), opinc: eight(sum(120)), intexp: eight(sum(25)) },
      }),
      prices: null,
    })!;
    // the restated debt counts; a cell marked out of scale gives no figure
    expect(out).toMatchObject({ debt: 520, cash: null, operatingIncome: 120, interestExpense: 25 });
    // a year with a missing quarter has no trailing figure: nothing is read for it
    expect(buildDeskScreenCompany({ statements: statements({ years: { revenue: eight(sum(440)) } }), prices: null })).toMatchObject({ debt: null, operatingIncome: null, interestExpense: null });
  });

  it("reads what the magic formula needs: pre-tax income plus interest of the four quarters and the last balance sheet's working and fixed capital", () => {
    const out = buildDeskScreenCompany({
      statements: statements({
        balance: {
          assetsCurrent: eight(cell(900, { restated: { value: 910, filed: "2026-11-30" } })), liabilitiesCurrent: eight(cell(600)),
          ppeq: eight(cell(400)), investmentsCurrent: eight(cell(70, { suspect: true })),
        },
        years: { revenue: eight(sum(440)), ebit: eight(sum(130, { restated: 128 })) },
      }),
      prices: null,
    })!;
    // the latest filed figures count; a cell marked out of scale gives none; no operating income is made up from the stand-in
    expect(out).toMatchObject({ operatingIncome: null, ebit: 128, currentAssets: 910, currentLiabilities: 600, netFixedAssets: 400, shortInvestments: null });
  });

  it("gives no debt when the standard added it up from the debt due within a year alone", () => {
    const debt = (balance: Record<string, Array<DeskStatementCell | null>>) => {
      const built = statements({ balance, years: { revenue: eight(sum(440)) } });
      markPartialDebt(built.statements.balance);
      return buildDeskScreenCompany({ statements: built, prices: null })!.debt;
    };
    // the long-term debt sits under a tag the standard does not read: the total is only the short part
    expect(debt({ debtCurrent: eight(cell(40)), debt: eight(cell(40, { source: "derived" })) })).toBeNull();
    // both parts read, or the total filed as one figure: it counts
    expect(debt({ debtCurrent: eight(cell(40)), debtNonCurrent: eight(cell(460)), debt: eight(cell(500, { source: "derived" })) })).toBe(500);
    expect(debt({ debtCurrent: eight(cell(40)), debt: eight(cell(500)) })).toBe(500);
  });

  it("keeps a total of the short part alone when the filing's balance sheet was read line by line", () => {
    const built = statements({ balance: { debtCurrent: eight(cell(40)), debt: ENDS.map(() => cell(40, { source: "derived" })) }, years: { revenue: eight(sum(440)) } });
    // the statement of the last quarter's filing was read and prints no other borrowings line; the others were not read
    markPartialDebt(built.statements.balance, (column, filed) => column === 7 && filed === "2026-10-30");
    expect(built.statements.balance.find((row) => row.code === "debt")!.cells.map((one) => one?.partial === true)).toEqual([true, true, true, true, true, true, true, false]);
    expect(buildDeskScreenCompany({ statements: built, prices: null })!.debt).toBe(40);
  });

  it("names the quarters whose balance sheet prints no borrowings line, and counts no debt there", () => {
    const built = statements({ balance: { debt: [...Array(5).fill(cell(300)), null, null, null] }, years: { revenue: eight(sum(440)) } });
    const face = (end: string, status: string, offStatement?: number, quarter = end) => ({ end, filed: `filed-${quarter}`, status, ...(offStatement === undefined ? {} : { offStatement }) });
    const none = quartersWithoutBorrowings(built.quarters, built.statements.balance, [
      face("2025-12-31", "no line", 0),      // the standard holds a debt figure for this quarter: it stands
      face("2026-03-31", "no line", 2),      // the notes report borrowings: not known
      face("2026-06-30", "unlisted line"),   // the statement prints a line the standard does not read
      face("2026-09-28", "no line", 0, "2026-09-30"),      // the filing's own date, two days before the quarter's
    ]);
    expect(none).toEqual(["2026-09-30"]);
    expect(buildDeskScreenCompany({ statements: built, prices: null })!.debt).toBeNull();
    expect(buildDeskScreenCompany({ statements: { ...built, noBorrowings: none }, prices: null })!.debt).toBe(0);
    // a filing of another day is another reading
    expect(quartersWithoutBorrowings(built.quarters, built.statements.balance, [{ end: "2026-09-30", filed: "2026-12-01", status: "no line", offStatement: 0 }])).toEqual([]);
  });

  it("names the quarters whose debt waits for the filing's balance sheet lines", () => {
    const built = statements({ balance: { debt: [...Array(6).fill(cell(300)), null, null] }, years: { revenue: eight(sum(440)) } });
    const waits = (end: string, withheld?: string[]) => ({ end, filed: `filed-${end}`, status: "not carried over", ...(withheld ? { withheld } : {}) });
    expect(quartersAwaitingDebt(built.quarters, built.statements.balance, [
      waits("2026-03-31", ["debt"]),            // the standard holds a debt figure for this quarter (a later statement gave it)
      waits("2026-06-30", ["debtCurrent"]),     // only the part due within a year waits: the gap in the total is not explained by it
      waits("2026-09-30", ["debtCurrent", "debt"]),
    ])).toEqual(["2026-09-30"]);
    expect(quartersAwaitingDebt(built.quarters, built.statements.balance, [])).toEqual([]);
  });

  it("withholds a year's revenue when one quarter is above three times each of the others", () => {
    // the fourth quarter holds the whole year's figure
    const slip = [100, 100, 100, 100, 110, 440, 112, 114].map((value) => cell(value));
    const out = buildDeskScreenCompany({ statements: statements({ quarterly: { revenue: slip }, years: { revenue: eight(sum(776), sum(400)), netinc: eight(sum(40)) } }), prices: null })!;
    expect(out).toMatchObject({ revenue: null, revenueYearAgo: 400, netIncome: 40 });
    // fast growth is no slip: the last quarter is not three times the one before it
    const boom = [100, 100, 100, 100, 100, 150, 300, 500].map((value) => cell(value));
    expect(buildDeskScreenCompany({ statements: statements({ quarterly: { revenue: boom }, years: { revenue: eight(sum(1050), sum(400)) } }), prices: null })!.revenue).toBe(1050);
  });

  it("steps back to the last quarter with a report of its own, needs a month of sessions for the volume, and gives nothing without a report", () => {
    const out = buildDeskScreenCompany({ statements: statements({ unfiledLast: true, years: { revenue: [null, null, null, null, null, null, sum(430), sum(440)] } }), prices: prices(20) })!;
    expect(out).toMatchObject({ periodEnd: "2026-06-30", revenue: 430, dollarVolume: null });
    const none = statements();
    none.quarters = none.quarters.map((quarter) => ({ ...quarter, filed: null }));
    expect(buildDeskScreenCompany({ statements: none, prices: null })).toBeNull();
  });
});

describe("the Screener's mark of a distribution inside the four quarters", () => {
  // the four quarters end on 31 December 2025, 31 March, 30 June and 30 September 2026
  const actions = (distributions: Array<{ date: string; factor: number }>) => ({ schemaVersion: 2 as never, cik: 5, ticker: "SCRN", pricesAsOf: "2026-11-20", lastClose: 50, splits: [], distributions, dividends: [], dividendsLastYear: 0, builtAt: "" });
  const built = (distributions: Array<{ date: string; factor: number }>) => buildDeskScreenCompany({ statements: statements({ years: { revenue: eight(sum(440)) } }), prices: null, actions: actions(distributions) })!;

  it("marks a price adjusted by a tenth or more after the first of the four quarters ended", () => {
    // a spin-off in July 2026: three of the four quarters, as first reported, still hold the business
    expect(built([{ date: "2026-07-07", factor: 1.243 }]).distributed).toEqual({ date: "2026-07-07", factor: 1.243 });
    // after the last reported quarter: all four hold it
    expect(built([{ date: "2026-10-01", factor: 6.665 }]).distributed).toEqual({ date: "2026-10-01", factor: 6.665 });
    // exactly a tenth
    expect(built([{ date: "2026-02-10", factor: 1.1 }]).distributed).toEqual({ date: "2026-02-10", factor: 1.1 });
  });

  it("leaves a company unmarked when every one of the four quarters ended after the day, or when little left", () => {
    // November 2025: the quarter to December was first reported without the business
    expect("distributed" in built([{ date: "2025-11-03", factor: 2.39 }])).toBe(false);
    expect("distributed" in built([{ date: "2025-12-31", factor: 2.39 }])).toBe(false);
    // a stock dividend of 5%, and one of 1% each quarter
    expect("distributed" in built([{ date: "2026-07-07", factor: 1.05 }])).toBe(false);
    expect("distributed" in built([{ date: "2026-02-10", factor: 1.008 }, { date: "2026-05-13", factor: 1.01 }, { date: "2026-08-11", factor: 1.012 }, { date: "2026-11-03", factor: 1.01 }])).toBe(false);
    expect("distributed" in built([])).toBe(false);
    expect("distributed" in buildDeskScreenCompany({ statements: statements({ years: { revenue: eight(sum(440)) } }), prices: null })!).toBe(false);
  });

  it("multiplies the factors of several distributions and names the newest day", () => {
    expect(built([{ date: "2026-08-04", factor: 1.08 }, { date: "2026-03-02", factor: 1.06 }, { date: "2025-10-30", factor: 1.5 }]).distributed).toEqual({ date: "2026-08-04", factor: 1.1448 });
  });
});
