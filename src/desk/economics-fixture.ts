/**
 * Fixture of a company's statements for the business economics tests only: a made-up company (none of these figures is
 * a real company's) with six fiscal years of round figures, calendar years 2020 to 2025, so that every figure of the
 * card can be worked out by hand. The year's sums and balances sit at each year's last quarter; `at` sets any other
 * quarter (the last four quarters to March 2026, for example).
 */
import type { DeskCompanyStatements, DeskStatementCell, DeskStatementName } from "@contracts/desk-company";

type Lines = Record<string, Array<number | null>>;
type Quarter = Partial<Record<DeskStatementName, Record<string, number | null>>>;

export interface EconomicsFixture {
  /** Lines by fiscal year, replacing the fixture's own; a line of nulls is a line the statements do not carry. */
  income?: Lines;
  cashflow?: Lines;
  balance?: Lines;
  /** The XBRL tag a balance line was read from. */
  sources?: Record<string, string>;
  /** Balance lines read only in part, by the fiscal years (0 = 2020) where they are. */
  partial?: Record<string, number[]>;
  /** Quarters in all: 24 ends the statements at the sixth fiscal year, 25 adds the quarter to March 2026. */
  quarters?: number;
  /** Figures at single quarters (column → statement → line): sums of the four quarters to it, or the balance at it. */
  at?: Record<number, Quarter>;
  /** Quarter ends replacing the calendar ones, by column. */
  ends?: Record<number, string>;
  /** Quarter ends whose balance sheet prints no borrowings line. */
  noBorrowings?: string[];
  /** Quarter ends whose debt figure waits for the filing's balance sheet lines. */
  debtWaits?: string[];
}

const INCOME: Lines = {
  revenue: [1000, 1100, 1200, 1300, 1400, 1500], costRev: [600, 650, 700, 750, 800, 850], opinc: [200, 220, 240, 260, 280, 300],
  ebt: [190, 210, 230, 250, 270, 290], taxExp: [38, 42, 46, 50, 54, 58], netinc: [152, 168, 184, 200, 216, 232],
};
const CASHFLOW: Lines = { ncfo: [220, 240, 260, 280, 300, 320], capex: [-80, -90, -100, -110, -120, -130], depamor: [60, 65, 70, 75, 80, 85], freeCashFlow: [140, 150, 160, 170, 180, 190] };
const BALANCE: Lines = {
  totalAssets: [2000, 2100, 2200, 2300, 2400, 2500], equity: [800, 850, 900, 950, 1000, 1050], debt: [500, 500, 500, 500, 500, 500], debtCurrent: [50, 50, 50, 50, 50, 50],
  cashAndEq: [100, 110, 120, 130, 140, 150], investmentsCurrent: [50, 50, 50, 50, 50, 50], investmentsNonCurrent: [100, 100, 100, 100, 100, 100],
  goodwill: [300, 300, 300, 300, 300, 300], intangibles: [100, 100, 100, 100, 100, 100],
  assetsCurrent: [600, 640, 680, 720, 760, 800], liabilitiesCurrent: [400, 420, 440, 460, 480, 500],
  acctRec: [150, 160, 170, 180, 190, 200], inventory: [200, 210, 220, 230, 240, 250], acctPay: [120, 126, 132, 138, 144, 150],
};
const SOURCES: Record<string, string> = { investmentsNonCurrent: "MarketableSecuritiesNoncurrent", acctPay: "AccountsPayableCurrent" };
const QUARTER_ENDS = ["03-31", "06-30", "09-30", "12-31"];

export function economicsStatements(over: EconomicsFixture = {}): DeskCompanyStatements {
  const count = over.quarters ?? 24;
  const quarters = Array.from({ length: count }, (_, q) => {
    const year = 2020 + Math.floor(q / 4), fq = (q % 4) + 1;
    return { end: over.ends?.[q] ?? `${year}-${QUARTER_ENDS[fq - 1]}`, fy: year, fq, form: fq === 4 ? "10-K" : "10-Q", filed: `${fq === 4 ? year + 1 : year}-${fq === 4 ? "02" : QUARTER_ENDS[fq % 4].slice(0, 2)}-15` };
  });
  const sources = { ...SOURCES, ...over.sources };
  /** A line's figure at each quarter: the year's figure at its last quarter, then the single quarters of `at`. */
  const spread = (statement: DeskStatementName, code: string, years: Array<number | null>) =>
    quarters.map((_, q) => {
      const single = over.at?.[q]?.[statement];
      return single && code in single ? single[code] : q % 4 === 3 ? years[Math.floor(q / 4)] ?? null : null;
    });
  const lines = (statement: DeskStatementName, own: Lines, replaced: Lines | undefined) => {
    const all: Lines = { ...own, ...replaced };
    for (const single of Object.values(over.at ?? {})) for (const code of Object.keys(single[statement] ?? {})) all[code] ??= [];
    return Object.entries(all).map(([code, years]) => ({ code, values: spread(statement, code, years) }));
  };
  const sums = (statement: DeskStatementName, own: Lines, replaced: Lines | undefined) =>
    lines(statement, own, replaced).map(({ code, values }) => ({ code, cells: values.map((value) => (value === null ? null : { value })) }));
  const balance = lines("balance", BALANCE, over.balance).map(({ code, values }) => ({
    code, label: code, kind: "instant" as const,
    cells: values.map((value, q): DeskStatementCell | null => (value === null ? null : {
      value, filed: quarters[q].filed, source: sources[code] ?? "x", ...(q % 4 === 3 && over.partial?.[code]?.includes(Math.floor(q / 4)) ? { partial: true as const } : {}),
    })),
  }));
  return {
    schemaVersion: 2, cik: 320193, ticker: "AAPL", name: "Apple Inc.", standard: "v3.3", standardGeneratedAt: "2026-12-01T00:00:00.000Z", builtAt: "2026-12-08T00:00:00.000Z",
    quarters,
    statements: { income: [], balance, cashflow: [] },
    years: Array.from({ length: Math.floor(count / 4) }, (_, year) => ({ end: quarters[year * 4 + 3].end, fy: 2020 + year, filed: quarters[year * 4 + 3].filed, quarter: year * 4 + 3 })),
    annual: { income: [], balance: [], cashflow: [] },
    trailing: { income: sums("income", INCOME, over.income), balance: [], cashflow: sums("cashflow", CASHFLOW, over.cashflow) },
    ...(over.noBorrowings ? { noBorrowings: over.noBorrowings } : {}),
    ...(over.debtWaits ? { debtWaits: over.debtWaits } : {}),
  } as DeskCompanyStatements;
}

/** The fixture with the quarter to March 2026 after its sixth fiscal year: the card's "last four quarters" column. */
export const ECONOMICS_WITH_LAST_QUARTERS: EconomicsFixture = {
  quarters: 25,
  at: {
    20: { income: { revenue: 1420 }, balance: { totalAssets: 2420, equity: 1010, debt: 500, debtCurrent: 50, cashAndEq: 142, investmentsCurrent: 50, investmentsNonCurrent: 100, goodwill: 300, intangibles: 100, assetsCurrent: 770, liabilitiesCurrent: 485, acctRec: 192, inventory: 242, acctPay: 146 } },
    24: {
      income: { revenue: 1540, costRev: 870, opinc: 310, ebt: 300, taxExp: 60, netinc: 240 },
      cashflow: { ncfo: 333, capex: -135, depamor: 87, freeCashFlow: 198 },
      balance: { totalAssets: 2530, equity: 1070, debt: 500, debtCurrent: 50, cashAndEq: 155, investmentsCurrent: 50, investmentsNonCurrent: 100, goodwill: 300, intangibles: 100, assetsCurrent: 810, liabilitiesCurrent: 505, acctRec: 204, inventory: 254, acctPay: 152 },
    },
  },
};
