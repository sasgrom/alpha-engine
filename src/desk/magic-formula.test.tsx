import { describe, expect, it } from "vitest";
import type { DeskScreenCompany } from "@contracts/desk-company";
import { isRanked, magicFormula, magicMeasures, type MagicRank } from "./magic-formula";

const row = (cik: number, over: Partial<DeskScreenCompany>): DeskScreenCompany =>
  ({ cik, ticker: `T${cik}`, periodEnd: "2026-09-30", filed: "2026-11-01", revenue: null, revenueYearAgo: null, netIncome: null, freeCashFlow: null, epsDiluted: null, epsHow: null, dollarVolume: null, ...over });
const company = (cik: number, marketValue: number | null = 1000, sector: string | null = "Industrials") => ({ cik, sector, marketValue });
/** Operating income 100, debt 300, cash 80 and 20 of current investments; current assets 500 less liabilities 300, plant 300. */
const WHOLE = { operatingIncome: 100, debt: 300, cash: 80, shortInvestments: 20, currentAssets: 500, currentLiabilities: 300, netFixedAssets: 300 };

describe("Greenblatt's two measures", () => {
  it("reads the earnings yield on the enterprise value and the return on working and fixed capital", () => {
    // enterprise value 1,000 + 300 - 80 - 20 = 1,200; capital 500 - 300 + 300 = 500
    expect(magicMeasures(row(1, WHOLE), company(1))).toEqual({ ebit: 100, ebitFiled: true, enterpriseValue: 1200, capital: 500, earningsYield: 100 / 1200, returnOnCapital: 0.2, why: null, excluded: false });
  });

  it("takes pre-tax income plus interest where no operating income is filed, and no current investments where there is no line", () => {
    const read = magicMeasures(row(1, { ...WHOLE, operatingIncome: null, ebit: 90, shortInvestments: null }), company(1));
    expect(read).toMatchObject({ ebit: 90, ebitFiled: false, enterpriseValue: 1220, earningsYield: 90 / 1220, returnOnCapital: 0.18 });
  });

  it("leaves out finance, real estate and utilities, and names every missing line", () => {
    for (const sector of ["Financials", "Real Estate", "Utilities"]) expect(magicMeasures(row(1, WHOLE), company(1, 1000, sector))).toMatchObject({ excluded: true, earningsYield: null, why: "the formula leaves out financial companies, real estate trusts and utilities" });
    const why = (over: Partial<DeskScreenCompany>, value: number | null = 1000) => magicMeasures(row(1, { ...WHOLE, ...over }), company(1, value)).why;
    expect(magicMeasures(null, company(1)).why).toBe("no figures from the company's statements");
    expect(why({ operatingIncome: null })).toBe("the statements give no operating income, and no pre-tax income with interest expense");
    expect(why({}, null)).toBe("no market value");
    expect(why({ debt: null })).toBe("the statements give no debt figure the standard reads whole");
    expect(why({ cash: null })).toBe("the statements give no cash figure");
    expect(why({ currentAssets: null })).toBe("the balance sheet gives no current assets and current liabilities");
    expect(why({ netFixedAssets: null })).toBe("the balance sheet gives no property, plant and equipment line");
    // a file built before the fields were added reads as a missing line, never as zero
    expect(magicMeasures(row(1, { operatingIncome: 100, debt: 300, cash: 80 }), company(1)).why).toBe("the balance sheet gives no current assets and current liabilities");
  });

  it("gives no ratio where the enterprise value or the tangible capital is not above zero", () => {
    // cash above the market value and the debt
    expect(magicMeasures(row(1, { ...WHOLE, cash: 1400 }), company(1))).toMatchObject({ enterpriseValue: -120, earningsYield: null, why: "the enterprise value is not above zero: cash and investments exceed the market value and the debt" });
    // current liabilities above the current assets and the plant
    expect(magicMeasures(row(1, { ...WHOLE, currentLiabilities: 900 }), company(1))).toMatchObject({ capital: -100, returnOnCapital: null, why: "the tangible capital is not above zero: current liabilities exceed the current assets and the plant" });
  });
});

describe("the magic formula's ranks", () => {
  it("ranks each measure from the highest, adds the two ranks and places the sums", () => {
    // earnings yields 100/1,200, 200/1,200, 60/1,200 and 150/1,200; returns on capital 20%, 10%, 30% and 30%
    const rows = [
      row(1, WHOLE),
      row(2, { ...WHOLE, operatingIncome: 200, netFixedAssets: 1800 }),
      row(3, { ...WHOLE, operatingIncome: 60, currentAssets: 300, netFixedAssets: 200 }),
      row(4, { ...WHOLE, operatingIncome: 150 }),
      row(5, WHOLE),
      row(6, { ...WHOLE, cash: null }),
    ];
    const ranks = magicFormula(rows, [company(1), company(2), company(3), company(4), company(5, 1000, "Financials"), company(6), company(7)]);
    const of = (cik: number) => { const entry = ranks.get(cik) as MagicRank; return [entry.yieldRank, entry.capitalRank, entry.rank, entry.of]; };
    // company 4: second on the yield and first on the return (shared with company 3), the lowest sum
    expect(of(4)).toEqual([2, 1, 1, 4]);
    expect(of(2)).toEqual([1, 4, 2, 4]);
    expect(of(1)).toEqual([3, 3, 4, 4]);
    // company 3: the sum of company 2, 4 + 1: they share the second place, and company 1 is fourth
    expect(of(3)).toEqual([4, 1, 2, 4]);
    // the left-out sector, the missing line and the company without a row are not ranked and do not count
    expect([5, 6, 7].map((cik) => isRanked(ranks.get(cik)))).toEqual([false, false, false]);
    expect(ranks.get(5)!.excluded).toBe(true);
    expect(ranks.get(7)!.why).toBe("no figures from the company's statements");
  });
});

describe("Greenblatt's measures for a company that has distributed a business", () => {
  it("gives neither measure and no rank while the four quarters hold what left, and ranks the others without it", () => {
    const left = { date: "2026-10-01", factor: 6.665 };
    const marked = magicMeasures(row(1, { ...WHOLE, distributed: left }), company(1));
    expect(marked).toMatchObject({ ebit: 100, ebitFiled: true, enterpriseValue: null, earningsYield: null, returnOnCapital: null, excluded: false });
    expect(marked.why).toBe("85% of the company's value went to its shareholders by Oct 1, 2026 (a spin-off or a special distribution), and the last four quarters reach back before it");
    // the cheapest company by far, were it ranked: the two others take the places
    const ranks = magicFormula(
      [row(1, { ...WHOLE, operatingIncome: 900, distributed: left }), row(2, WHOLE), row(3, { ...WHOLE, operatingIncome: 50 })],
      [company(1), company(2), company(3)],
    );
    expect(isRanked(ranks.get(1))).toBe(false);
    expect([(ranks.get(2) as MagicRank).rank, (ranks.get(3) as MagicRank).rank, (ranks.get(2) as MagicRank).of]).toEqual([1, 2, 2]);
  });
});
