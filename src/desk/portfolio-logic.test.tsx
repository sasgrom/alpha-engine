import { describe, expect, it } from "vitest";
import type { DeskAnalysisRow, DeskMacroReactionRow } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";
import {
  NO_SECTOR, activeShare, capWeights, concentration, flaggedWeight, flagsHeld, investedShare, macroStress, ofTheWhole, parseHoldings, sectorSplit, weigh, weightedMean,
} from "./portfolio";
import { PORTFOLIO_RULES } from "./portfolio-rules";

// named apart from the page's test (PortfolioPage.test.tsx): two names that differ by case are one file on Windows

const co = (ticker: string, cik: number, marketCap: number | null, sector: string | null = "Information Technology", more: Partial<DeskCompany> = {}) =>
  ({ ticker, registryTicker: ticker, cik, name: ticker, sector, marketCap, dividendYield: null, ...more }) as DeskCompany;
const weights = (lines: { company: DeskCompany; weight: number }[]) => Object.fromEntries(lines.map((line) => [line.company.ticker, Number(line.weight.toFixed(4))]));
const close = (values: number[], digits = 4) => values.map((value) => Number(value.toFixed(digits)));

const A = co("AAA", 1, 50), B = co("BBB", 2, 30, "Energy"), C = co("CCC", 3, 20, null), D = co("DDD", 4, null, "Energy");

describe("the 10% cap of the owner's rule", () => {
  it("cuts a share above the cap and spreads the excess over the rest in proportion", () => {
    expect(close(capWeights([50, 30, 20], 0.4))).toEqual([0.4, 0.36, 0.24]);
  });

  it("repeats until no share is above the cap", () => {
    // 60% is cut to 30%; the 25% it lifts above the cap is cut in the next round
    const capped = capWeights([60, 25, 10, 5], 0.3);
    expect(close(capped)).toEqual([0.3, 0.3, 0.2667, 0.1333]);
    expect(capped.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1, 12);
  });

  it("leaves the excess out when no share is below the cap: a list too short for it", () => {
    expect(close(capWeights([1, 1, 1]))).toEqual([0.1, 0.1, 0.1]);
  });

  it("gives no weight where there is no value at all", () => {
    expect(capWeights([0, 0])).toEqual([0, 0]);
  });
});

describe("a list weighed", () => {
  it("holds each company at its size under the cap, the rest of a short list in cash", () => {
    const portfolio = weigh([A, B, C], "capped");
    expect(weights(portfolio.lines)).toEqual({ AAA: 0.1, BBB: 0.1, CCC: 0.1 });
    expect(portfolio.cash).toBeCloseTo(0.7, 12);
    expect(investedShare(portfolio)).toBeCloseTo(0.3, 12);
  });

  it("holds each company at its size, largest first, and leaves out one without a market value", () => {
    const portfolio = weigh([C, D, A, B], "size");
    expect(portfolio.lines.map((line) => line.company.ticker)).toEqual(["AAA", "BBB", "CCC"]);
    expect(weights(portfolio.lines)).toEqual({ AAA: 0.5, BBB: 0.3, CCC: 0.2 });
    expect(portfolio.cash).toBe(0);
    expect(portfolio.left.map((company) => company.ticker)).toEqual(["DDD"]);
  });

  it("gives equal shares to every company, with or without a market value, and counts a company once", () => {
    const portfolio = weigh([A, B, C, D, A], "equal");
    expect(weights(portfolio.lines)).toEqual({ AAA: 0.25, BBB: 0.25, CCC: 0.25, DDD: 0.25 });
    expect(portfolio.left).toEqual([]);
  });

  it("takes the reader's own amounts in their proportions", () => {
    const portfolio = weigh([A, B, D], "typed", new Map([[1, 10], [4, 30]]));
    expect(weights(portfolio.lines)).toEqual({ DDD: 0.75, AAA: 0.25 });
    expect(portfolio.left.map((company) => company.ticker)).toEqual(["BBB"]);
    // no amount typed at all: equal shares
    expect(weights(weigh([A, B], "typed").lines)).toEqual({ AAA: 0.5, BBB: 0.5 });
  });

  it("holds nothing, and no cash, for an empty list", () => {
    for (const weighting of ["capped", "size", "equal", "typed"] as const) expect(weigh([], weighting)).toEqual({ lines: [], cash: 0, left: [] });
  });
});

describe("a typed list", () => {
  const all = [A, B, C, co("BRK.B", 5, 10), co("GOOG", 6, 10, "Communication Services", { registryTicker: "GOOGL" })];
  const read = (text: string) => {
    const parsed = parseHoldings(text, all);
    return { held: parsed.held.map((row) => [row.company.ticker, row.amount]), unknown: parsed.unknown, amounts: parsed.amounts };
  };

  it("reads tickers on lines, in rows and between commas", () => {
    expect(read("aaa\nBBB, ccc; brk-b\nGOOGL AAA")).toEqual({ held: [["AAA", null], ["BBB", null], ["CCC", null], ["BRK.B", null], ["GOOG", null]], unknown: [], amounts: false });
  });

  it("reads an amount beside a ticker in the usual forms", () => {
    expect(read("AAA 40\nBBB, 35.5\nCCC: $1,250.50\nBRK/B = 12%")).toEqual({ held: [["AAA", 40], ["BBB", 35.5], ["CCC", 1250.5], ["BRK.B", 12]], unknown: [], amounts: true });
    expect(read("AAA 40, BBB 60")).toEqual({ held: [["AAA", 40], ["BBB", 60]], unknown: [], amounts: true });
  });

  it("adds the amounts of a ticker typed twice and says which entries it does not know", () => {
    expect(read("AAA 10\nAAA 15\nZZZ 5\nBBB\n12345")).toEqual({ held: [["AAA", 25], ["BBB", null]], unknown: ["12345", "ZZZ"], amounts: false });
  });

  it("reads nothing from an empty text", () => {
    expect(read(" \n")).toEqual({ held: [], unknown: [], amounts: false });
  });
});

describe("what a portfolio holds", () => {
  const twelve = Array.from({ length: 12 }, (_, index) => co(`T${index}`, 100 + index, 10));

  it("counts its companies and how concentrated it is", () => {
    const even = concentration(weigh(twelve, "size"));
    expect(even.names).toBe(12);
    expect(even.effective).toBeCloseTo(12, 9);
    expect(even.five).toBeCloseTo(5 / 12, 9);
    expect(even.ten).toBeCloseTo(10 / 12, 9);
    const uneven = concentration(weigh([A, B, C], "size"));
    expect(uneven.largest?.company.ticker).toBe("AAA");
    // 1 / (0.5² + 0.3² + 0.2²)
    expect(uneven.effective).toBeCloseTo(1 / 0.38, 9);
    // cash does not make the invested part less concentrated: three equal holdings stay three
    expect(concentration(weigh([A, B, C], "capped")).effective).toBeCloseTo(3, 9);
    expect(concentration(weigh([], "size"))).toEqual({ names: 0, largest: null, five: 0, ten: 0, effective: null });
  });

  it("splits its weight by sector beside the comparison list's", () => {
    const rows = sectorSplit(weigh([A, C], "equal"), weigh([A, B, C], "size"));
    expect(rows).toEqual([
      { sector: "Information Technology", weight: 0.5, against: 0.5 },
      { sector: NO_SECTOR, weight: 0.5, against: 0.2 },
      { sector: "Energy", weight: 0, against: 0.3 },
    ]);
  });

  it("measures the active share against the comparison list, cash counted", () => {
    const index = weigh([A, B, C], "size");
    expect(activeShare(index, index)).toBe(0);
    expect(activeShare(weigh([co("XXX", 9, 5)], "size"), index)).toBe(1);
    // AAA alone against 50/30/20: half the sum of 0.5 + 0.3 + 0.2
    expect(activeShare(weigh([A], "size"), index)).toBeCloseTo(0.5, 12);
    // the capped short list: 10% each and 70% cash against 50/30/20: half of 0.4 + 0.2 + 0.1 + 0.7
    expect(activeShare(weigh([A, B, C], "capped"), index)).toBeCloseTo(0.7, 12);
  });

  it("weighs the red flags it holds", () => {
    const analysed = (cik: number, flags: DeskAnalysisRow["flags"]): [number, DeskAnalysisRow] => [cik, { cik, flags } as Partial<DeskAnalysisRow> as DeskAnalysisRow];
    const rows = new Map([analysed(1, { raised: ["mscore", "vol"], read: ["mscore", "dnoa", "vol"] }), analysed(2, { raised: [], read: ["mscore", "vol"] }), analysed(3, null)]);
    const portfolio = weigh([A, B, C], "size");
    const held = flagsHeld(portfolio, rows);
    expect(held.map((row) => [row.flag, Number(row.raised.toFixed(2)), Number(row.read.toFixed(2)), row.holders.map((line) => line.company.ticker)])).toEqual([
      ["mscore", 0.5, 0.8, ["AAA"]], ["dnoa", 0, 0.5, []], ["issuance", 0, 0, []], ["assetGrowth", 0, 0, []], ["vol", 0.5, 0.8, ["AAA"]],
    ]);
    const flagged = flaggedWeight(portfolio, rows);
    expect(flagged.raised).toBeCloseTo(0.5, 12);
    expect(flagged.read).toBeCloseTo(0.8, 12);
  });

  it("means a figure over the holdings that have it, and takes it for the whole with cash at zero", () => {
    const withYield = [co("AAA", 1, 50, "x", { dividendYield: 0.02 }), co("BBB", 2, 30, "x", { dividendYield: 0.04 }), co("CCC", 3, 20, "x")];
    const mean = weightedMean(weigh(withYield, "size"), (company) => company.dividendYield);
    expect(mean.value).toBeCloseTo((0.5 * 0.02 + 0.3 * 0.04) / 0.8, 12);
    expect(mean.read).toBeCloseTo(0.8, 12);
    // the capped short list: the same mean over two of three equal holdings, for the 30% that is invested
    const whole = ofTheWhole(weigh(withYield, "capped"), (company) => company.dividendYield);
    expect(whole.value).toBeCloseTo(0.03 * 0.3, 12);
    expect(whole.read).toBeCloseTo(2 / 3, 12);
    expect(weightedMean(weigh([C], "size"), (company) => company.dividendYield)).toEqual({ value: null, read: 0 });
  });

  it("moves with the four series as its companies did, over the holdings measured", () => {
    const pair = (b: number) => ({ b, t: 3 });
    const reaction = (cik: number, rates: number, oil: number) => ({ cik, whole: { rates: pair(rates), oil: pair(oil), usd: pair(0), credit: pair(-0.1) } }) as DeskMacroReactionRow;
    const reactions = new Map([[1, reaction(1, -0.04, 0.2)], [2, reaction(2, 0.02, -0.1)]]);
    const stress = macroStress(weigh([A, B, C], "size"), reactions);
    // +50 bp of yield: slope × 0.5; AAA 50% at −2.0%, BBB 30% at +1.0%, CCC not measured
    expect(stress.rates.value).toBeCloseTo((0.5 * -0.02 + 0.3 * 0.01) / 0.8, 12);
    expect(stress.rates.read).toBeCloseTo(0.8, 12);
    // +10% of oil: slope × ln(1.1)
    expect(stress.oil.value).toBeCloseTo(((0.5 * 0.2 - 0.3 * 0.1) / 0.8) * Math.log(1.1), 12);
    expect(stress.usd.value).toBeCloseTo(0, 12);
    // +50 bp of spread, the same slope for both
    expect(stress.credit.value).toBeCloseTo(-0.05, 12);
    // cash does not move: the capped short list is 30% invested
    expect(macroStress(weigh([A, B, C], "capped"), reactions).credit.value).toBeCloseTo(-0.05 * 0.3, 12);
    expect(macroStress(weigh([C], "size"), reactions).rates).toEqual({ value: null, read: 0 });
  });
});

describe("the portfolio rules", () => {
  it("gives every rule its evidence, a source to open and what our own accounts and tests say", () => {
    expect(PORTFOLIO_RULES.map((rule) => rule.key)).toEqual([
      "index-weights", "no-estimated-means", "one-score", "bands", "sell-by-the-model", "bills-when-volatile", "tax-losses", "no-puts-no-stops", "other-weightings",
    ]);
    for (const rule of PORTFOLIO_RULES) {
      expect([rule.key, rule.rule.length > 10, /\.$/.test(rule.evidence), /\.$/.test(rule.ours), rule.links.length > 0]).toEqual([rule.key, true, true, true, true]);
      expect(rule.links.every((link) => /^https:\/\/\S+$/.test(link.href) && link.label.length > 0)).toBe(true);
    }
    // no link twice: the method library lists them as one group's sources
    const links = PORTFOLIO_RULES.flatMap((rule) => rule.links.map((link) => link.href));
    expect(new Set(links).size).toBe(links.length);
    // a rule without a test of ours says so
    expect(PORTFOLIO_RULES.filter((rule) => /no test of ours\.$/i.test(rule.ours)).map((rule) => rule.key)).toEqual(["no-estimated-means", "bands", "sell-by-the-model", "no-puts-no-stops", "other-weightings"]);
  });
});
