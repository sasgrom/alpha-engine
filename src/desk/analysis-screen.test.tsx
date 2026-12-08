import { describe, expect, it } from "vitest";
import type { DeskCompanyStatements } from "@contracts/desk-company";
import { ANALYSIS_PREMIUM, analysisRow, type AnalysisMarket } from "./analysis-screen";
import { COMPANY_PROFILES } from "./company-profile-fixture";
import { economicsStatements } from "./economics-fixture";
import type { MagicMeasures, MagicRank } from "./magic-formula";
import { qualityView } from "./quality";

// The fixture's company (economics-fixture.ts), fiscal 2025: revenue 1,500, operating income 300, pre-tax income 290
// with 58 of tax (20%), net income 232, free cash flow 190; equity 1,000 -> 1,050, debt 500, cash 150 with 50 of
// current and 100 of marketable non-current investments (140, 50 and 100 a year before). Net income five years
// before: 152. The market: 100 shares at $40 (market value 4,000), earnings of $2.32 a share, $0.80 of dividends,
// the 10-year Treasury at 5.5%.
const MARKET: AnalysisMarket = {
  sector: "Information Technology", marketValue: 4000, close: 40, eps: 2.32, pe: 40 / 2.32, dividendsLastYear: 0.8, magic: null,
  treasury: { value: 5.5, date: "2026-12-04" }, cpi: 337.476, distributed: null,
};
const profile = (cik: number) => COMPANY_PROFILES.companies.find((row) => row.cik === cik)!;
const row = (market: Partial<AnalysisMarket> = {}, cik = 320193) => analysisRow(cik, economicsStatements(), profile(cik), { ...MARKET, ...market });

const MEASURES: MagicMeasures = { ebit: 300, ebitFiled: true, enterpriseValue: 4200, capital: null, earningsYield: 300 / 4200, returnOnCapital: null, why: "no capital figure", excluded: false };
const RANKED: MagicRank = { ...MEASURES, capital: 600, returnOnCapital: 0.5, why: null, yieldRank: 3, capitalRank: 5, rank: 2, of: 697 };

describe("the Screener's analysis row", () => {
  it("reads the cards' figures at the last four quarters", () => {
    const shown = row();
    expect(shown.asOf).toBe("2025-12-31");
    expect(shown.roe).toBeCloseTo(232 / 1025, 12);                   // on the average of 1,000 and 1,050 of equity
    // 300 after 20% tax, over the capital a year before: 1,000 + 500 - 140 - 50 - 100
    expect(shown.roic).toBeCloseTo(240 / 1210, 12);
    expect(shown.operatingMargin).toBeCloseTo(0.2, 12);
    expect(shown.cashConversion).toBeCloseTo(190 / 232, 12);
    expect(shown.priceToBook).toBeCloseTo(4000 / 1050, 12);
    // Graham: the current ratio, the stability, the dividend and the growth pass; the P/E, the debt and the price fail
    expect(shown.graham).toEqual({ passed: 4, read: 7 });
    expect(shown.growth).toBeCloseTo((232 / 152) ** 0.2 - 1, 12);
    expect(shown.peg).toBeCloseTo(40 / 2.32 / (((232 / 152) ** 0.2 - 1) * 100), 12);
    // the fixture carries no long-term debt line and no share count: seven of Piotroski's nine signals are read
    expect(shown.fScore).toEqual({ passed: 7, read: 7 });
  });

  it("takes today's profit held for ever at the middle premium of the card", () => {
    expect(ANALYSIS_PREMIUM).toBe(0.05);
    // equity at 5.5% + 5%, the debt at the Treasury yield after 20% tax; 240 for ever plus 270 of spare cash less 500 of debt
    const cost = (4000 * 0.105 + 500 * 0.055 * 0.8) / 4500;
    expect(row().steadyShare).toBeCloseTo((240 / cost - 230) / 4000, 12);
    expect(row({ treasury: null }).steadyShare).toBeNull();
    expect(row({ marketValue: null }).steadyShare).toBeNull();
  });

  it("carries the warning signs and the quality score as the profile file gives them", () => {
    expect(row().flags).toEqual({ raised: [], read: ["mscore", "dnoa", "issuance", "assetGrowth", "vol"] });
    expect(row().quality).toEqual({ score: 0.6733, place: 28, of: 161 });
    expect(row({}, 1045810).flags!.raised).toEqual(["mscore", "dnoa", "assetGrowth"]);
    // Microsoft's fixture prints no depreciation line: no manipulation score, no volatility reading, no quality score
    const microsoft = row({}, 789019);
    expect(microsoft.flags).toEqual({ raised: [], read: ["dnoa", "issuance", "assetGrowth"] });
    expect(microsoft.quality).toBeNull();
    expect(analysisRow(1, economicsStatements(), null, MARKET).flags).toBeNull();
  });

  it("leaves the capital and price figures of a financial company unread, and keeps its return on equity", () => {
    const bank = row({ sector: "Financials" });
    expect([bank.roic, bank.operatingMargin, bank.cashConversion, bank.steadyShare]).toEqual([null, null, null, null]);
    expect(bank.roe).toBeCloseTo(232 / 1025, 12);
    expect(bank.priceToBook).toBeCloseTo(4000 / 1050, 12);
    expect(row({ sector: "Real Estate" }).roic).toBeNull();
    expect(row({ sector: "Financials", industry: "Regional Banks" }).roic).toBeNull();
  });

  it("reads a fee business of the two sectors like any other company", () => {
    const plain = row();
    for (const [sector, industry] of [["Financials", "Transaction & Payment Processing Services"], ["Financials", "Financial Exchanges & Data"], ["Financials", "Insurance Brokers"], ["Real Estate", "Real Estate Services"]]) {
      const fee = row({ sector, industry });
      expect([industry, fee.roic, fee.operatingMargin, fee.cashConversion, fee.steadyShare]).toEqual([industry, plain.roic, plain.operatingMargin, plain.cashConversion, plain.steadyShare]);
    }
    expect(plain.roic).not.toBeNull();
  });

  it("gives the multiple to every company with an operating profit and the rank only to the ranked", () => {
    expect([row().enterpriseMultiple, row().returnOnCapital, row().magicRank]).toEqual([null, null, null]);
    const unranked = row({ magic: MEASURES });
    expect([unranked.enterpriseMultiple, unranked.returnOnCapital, unranked.magicRank]).toEqual([14, null, null]);
    const ranked = row({ magic: RANKED });
    expect([ranked.enterpriseMultiple, ranked.returnOnCapital, ranked.magicRank]).toEqual([14, 0.5, 2]);
    expect(row({ magic: { ...MEASURES, ebit: -10 } }).enterpriseMultiple).toBeNull();
    expect(row({ magic: { ...MEASURES, enterpriseValue: -50 } }).enterpriseMultiple).toBeNull();
    expect(row({ magic: { ...MEASURES, excluded: true } }).enterpriseMultiple).toBeNull();
  });

  it("does not form a ratio on a price, a book value or a growth rate that is not there", () => {
    expect(row({ marketValue: null }).priceToBook).toBeNull();
    const deficit = analysisRow(1, economicsStatements({ balance: { equity: [800, 850, 900, 950, 1000, -20] } }), null, MARKET);
    expect(deficit.priceToBook).toBeNull();
    const loss = row({ eps: -1, pe: null });
    expect(loss.peg).toBeNull();
    expect(loss.growth).toBeCloseTo((232 / 152) ** 0.2 - 1, 12);
  });

  it("forms no figure that sets the price against four quarters holding a business since distributed", () => {
    // a fifth of the value left in August 2025, before the balance sheet of December
    const inside = { date: "2025-08-04", factor: 1.25 };
    const marked = row({ distributed: inside, magic: null });
    expect(marked.distributed).toEqual(inside);
    expect([marked.steadyShare, marked.peg]).toEqual([null, null]);
    // Graham's P/E is not read: six lines are left, so the company cannot pass all seven
    expect(marked.graham).toEqual({ passed: 4, read: 6 });
    // the balance sheet is the company's own after the day: the price to book stands, and so do the statement figures
    expect(marked.priceToBook).toBeCloseTo(4000 / 1050, 12);
    expect(marked.roe).toBeCloseTo(232 / 1025, 12);
    expect(marked.fScore).toEqual({ passed: 7, read: 7 });
    expect(marked.growth).toBeCloseTo((232 / 152) ** 0.2 - 1, 12);
    // after the last balance sheet: that balance sheet is the company before the day
    const after = row({ distributed: { date: "2026-01-15", factor: 6.665 } });
    expect(after.priceToBook).toBeNull();
    // Graham's price against net tangible assets is not read either
    expect(after.graham).toEqual({ passed: 4, read: 5 });
  });

  it("keeps a company without statements to what the other files say", () => {
    const bare = analysisRow(320193, null, profile(320193), { ...MARKET, magic: RANKED });
    expect(bare).toMatchObject({ asOf: null, buffett: null, roe: null, roic: null, priceToBook: null, steadyShare: null, graham: null, growth: null, peg: null, fScore: null });
    expect([bare.flags!.read.length, bare.quality!.place, bare.enterpriseMultiple, bare.magicRank]).toEqual([5, 28, 14, 2]);
  });
});

// a made-up company with fiscal years only (the shape of quality.test.tsx): the latest year has revenue 130, gross
// profit 70, overhead 15, net income 30 and 60 of long-term debt
const sums = (values: Array<number | null>) => values.map((value) => (value === null ? null : { value }));
function annualOnly(over: Record<string, Array<number | null>> = {}): DeskCompanyStatements {
  const income: Record<string, Array<number | null>> = { revenue: [100, 110, 120, 130], grossProfit: [50, 55, 60, 70], sga: [10, 12, 30, 15], opinc: [30, 32, 20, 40], netinc: [20, 25, -5, 30], ...over };
  const balance: Record<string, Array<number | null>> = { totalLiabilities: [80, 80, 90, 100], equity: [50, 40, 30, 20], debtNonCurrent: [40, 120, 40, 60] };
  return {
    schemaVersion: 2, cik: 1, ticker: "T", name: "T", standard: "v", standardGeneratedAt: "", builtAt: "",
    // one column a fiscal year, and no sums of four quarters: only the annual figures can be read
    quarters: [0, 1, 2, 3].map((i) => ({ end: `202${i}-12-31`, fy: 2020 + i, fq: 4, form: "10-K", filed: `202${i + 1}-02-15` })),
    trailing: { income: [], balance: [], cashflow: [] },
    years: [0, 1, 2, 3].map((i) => ({ end: `202${i}-12-31`, fy: 2020 + i, filed: null, quarter: i })),
    annual: { income: Object.entries(income).map(([code, values]) => ({ code, cells: sums(values) })), balance: [], cashflow: [] },
    statements: { income: [], cashflow: [], balance: Object.entries(balance).map(([code, values]) => ({ code, label: code, kind: "instant" as const, cells: values.map((value) => (value === null ? null : { value, filed: "2026-01-01", source: "x" })) })) },
  } as DeskCompanyStatements;
}

describe("Buffett's rules in the analysis row", () => {
  it("counts the rules passed at the latest fiscal year and the three the lab's test stacked", () => {
    const data = annualOnly(), view = qualityView(data);
    const shown = analysisRow(1, data, null, MARKET);
    // 23% net margin, 60 of long-term debt against 30 of earnings (two years), 15 of overhead on 70 of gross profit (21%)
    expect(shown.buffett!.stacked).toEqual({ passed: 3, of: 3 });
    expect(shown.buffett).toEqual({ passed: view.passedLatest, ruled: view.ruled, stacked: view.stacked });
    expect(shown.buffett!.ruled).toBeGreaterThanOrEqual(shown.buffett!.passed);
    // no sums of four quarters: the cards of the last four quarters read nothing
    expect([shown.roe, shown.roic, shown.growth, shown.peg]).toEqual([null, null, null, null]);
  });

  it("counts a failed rule, and reads no rule where the statements hold no fiscal year", () => {
    // overhead of 30 on 70 of gross profit is not under 30%
    expect(analysisRow(1, annualOnly({ sga: [10, 12, 30, 30] }), null, MARKET).buffett!.stacked).toEqual({ passed: 2, of: 3 });
    expect(analysisRow(1, { ...annualOnly(), years: [] }, null, MARKET).buffett).toBeNull();
  });
});
