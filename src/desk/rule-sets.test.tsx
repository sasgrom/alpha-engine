import { describe, expect, it } from "vitest";
import { economicsStatements, type EconomicsFixture } from "./economics-fixture";
import type { MagicMeasures, MagicRank } from "./magic-formula";
import { FISHER_POINTS, ruleSetsView, type RuleLine, type RuleSetKey, type RuleSetsMarket, type RuleSetsView } from "./rule-sets";

// The fixture's company (economics-fixture.ts): six years to December 2025, the last one with revenue 1,500, cost of
// revenue 850, operating income 300, net income 232, cash flow from operations 320, free cash flow 190; total assets
// 2,500, equity 1,050, debt 500, cash 150 with 50 of current and 100 of marketable non-current investments, goodwill
// 300, intangibles 100, current assets 800, current liabilities 500. Net income five years before: 152.
// The market: 100 shares at $40 (market value 4,000), earnings of $2.32 a share (P/E 17.24), $0.80 of dividends.
const MARKET: RuleSetsMarket = { sector: "Information Technology", marketValue: 4000, close: 40, eps: 2.32, pe: 40 / 2.32, dividendsLastYear: 0.8, magic: null };
const view = (over: EconomicsFixture = {}, market: Partial<RuleSetsMarket> = {}): RuleSetsView => ruleSetsView(economicsStatements(over), { ...MARKET, ...market })!;
const set = (shown: RuleSetsView, key: RuleSetKey) => shown.sets.find((entry) => entry.key === key)!;
const line = (shown: RuleSetsView, key: RuleSetKey, name: string): RuleLine => set(shown, key).lines.find((entry) => entry.key === name)!;
/** A line as the card shows it: its verdict and reading, or why it was not read. */
const said = (entry: RuleLine) => (entry.why ? `not read: ${entry.why}` : `${entry.state}: ${entry.reading}`);
const lines = (shown: RuleSetsView, key: RuleSetKey) => Object.fromEntries(set(shown, key).lines.map((entry) => [entry.key, said(entry)]));
const years = (value: number, last: number | null) => [value, value, value, value, value, last];

describe("the rule sets' frame", () => {
  it("reads seven sets at the last four quarters with figures, and none without statements", () => {
    const shown = view();
    expect(shown.sets.map((entry) => entry.key)).toEqual(["graham", "lynch", "greenblatt", "piotroski", "fundsmith", "dorsey", "fisher"]);
    expect([shown.asOf, shown.years]).toEqual(["2025-12-31", 6]);
    // a newest quarter without its figures is passed over
    expect(view({ quarters: 25 }).asOf).toBe("2025-12-31");
    expect(ruleSetsView({ ...economicsStatements(), quarters: [] }, MARKET)).toBeNull();
    // every set carries its record, and every line the reading behind it
    expect(shown.sets.every((entry) => entry.record.length > 0 && entry.lines.every((row) => row.about.length > 0 && row.rule.length > 0))).toBe(true);
  });
});

describe("Graham's list for the enterprising investor", () => {
  it("judges the six tests and the price-to-earnings condition", () => {
    const shown = view();
    expect(lines(shown, "graham")).toEqual({
      pe: "fail: 17.2",
      // 800 / 500
      current: "pass: 1.60×",
      // 500 of debt over 800 - 500
      debt: "fail: 167%",
      stability: "pass: a profit in each of five years",
      dividend: "pass: $0.80 a share over the last year",
      // no per-share figure in the statements: net income stands in
      growth: "pass: $232 against $152 (net income)",
      // 4,000 over 1,050 - 300 - 100
      price: "fail: 615%",
    });
    expect(set(shown, "graham").score).toBe("4 of 7 pass");
  });

  it("names a deficit, a missing dividend, a loss and a balance sheet with nothing to measure against", () => {
    expect(said(line(view({ income: { netinc: [152, 168, -10, 200, 216, 232] } }), "graham", "stability"))).toBe("fail: 1 deficit in five years");
    expect(said(line(view({}, { dividendsLastYear: 0 }), "graham", "dividend"))).toBe("fail: none over the last year");
    expect(said(line(view({}, { dividendsLastYear: null }), "graham", "dividend"))).toBe("not read: no dividend record for this company");
    expect(said(line(view({}, { eps: -1, pe: null }), "graham", "pe"))).toBe("fail: a loss");
    expect(said(line(view({}, { eps: null, pe: null }), "graham", "pe"))).toBe("not read: no earnings per share over the last four quarters");
    expect(said(line(view({}, { pe: 9.9 }), "graham", "pe"))).toBe("pass: 9.9");
    const short = view({ balance: { liabilitiesCurrent: years(400, 900) } });
    expect([said(line(short, "graham", "current")), said(line(short, "graham", "debt"))]).toEqual(["fail: 0.89×", "fail: no net current assets"]);
    expect(said(line(view({ balance: { goodwill: years(300, 1000) } }), "graham", "price"))).toBe("fail: no net tangible assets");
    // past ten times the base a ratio is written in times
    expect(said(line(view({}, { marketValue: 40_000 }), "graham", "price"))).toBe("fail: 62 times");
    expect(said(line(view({}, { marketValue: 700 }), "graham", "price"))).toBe("pass: 108%");
  });

  it("passes a company without debt, and waits where the debt figure does", () => {
    const none = view({ balance: { debt: years(500, null) }, noBorrowings: ["2025-12-31"] });
    expect(said(line(none, "graham", "debt"))).toBe("pass: no debt");
    const waits = view({ balance: { debt: years(500, null) }, debtWaits: ["2025-12-31"] });
    expect(said(line(waits, "graham", "debt"))).toBe("not read: the debt figure waits for the newest filing's balance sheet lines");
    expect(said(line(view({ balance: { debt: years(500, null) } }), "graham", "debt"))).toBe("not read: the statements give no debt figure the standard reads whole");
  });

  it("does not judge five years from a shorter record, and counts only the lines read", () => {
    const shown = view({ quarters: 16 });
    expect(said(line(shown, "graham", "stability"))).toBe("not read: the statements hold fewer than 5 years");
    expect(said(line(shown, "graham", "growth"))).toBe("not read: the statements hold fewer than 6 years");
    expect(set(shown, "graham").score).toBe("2 of the 5 read pass");
  });

  it("compares earnings per share on today's share basis: a split since is undone", () => {
    const data = economicsStatements({ income: { epsDil: [15.2, 16.8, 18.4, 2, 2.16, 2.32] } });
    // a ten-for-one split after the third year's report
    const row = data.trailing.income.find((entry) => entry.code === "epsDil")!;
    for (const quarter of [3, 7, 11]) row.cells[quarter]!.factor = 10;
    const shown = ruleSetsView(data, MARKET)!;
    expect(said(line(shown, "graham", "growth"))).toBe("pass: $2.32 a share against $1.52");
    expect(said(line(shown, "lynch", "growth"))).toBe("none: 8.8% a year over 5 years");
  });
});

describe("Lynch's checks", () => {
  it("sets the price-to-earnings ratio against the growth rate, with and without the dividend", () => {
    // net income 152 to 232 in five years: 8.825% a year; P/E 17.24
    const shown = view();
    expect(lines(shown, "lynch")).toEqual({
      peg: "none: 1.95× (P/E 17.2, growth 8.8%)",
      // (8.825 + 2.0) / 17.24
      yield: "fail: 0.63 (growth 8.8%, yield 2.0%)",
      growth: "none: 8.8% a year over 5 years, net income",
      // 150 + 50 + 100 of cash and securities against 500 of debt, over 100 shares
      cash: "none: none: debt exceeds cash by $2.00 a share",
      balance: "none: debt 0.48× equity",
      buyback: "not read: the statements give no repurchase line",
    });
    expect(set(shown, "lynch").score).toBe("P/E 1.95× the growth rate");
    expect(set(shown, "lynch").unread).toContain("institutions");
  });

  it("passes at half the growth rate and fails at twice; with the dividend, 2 passes and under 1 fails", () => {
    const cheap = view({}, { pe: 4 });
    expect([said(line(cheap, "lynch", "peg")), said(line(cheap, "lynch", "yield"))]).toEqual(["pass: 0.45× (P/E 4.0, growth 8.8%)", "pass: 2.71 (growth 8.8%, yield 2.0%)"]);
    const dear = view({}, { pe: 30 });
    expect([said(line(dear, "lynch", "peg")), said(line(dear, "lynch", "yield"))]).toEqual(["fail: 3.40× (P/E 30.0, growth 8.8%)", "fail: 0.36 (growth 8.8%, yield 2.0%)"]);
    // between 1 and 2: "1.5 is okay"
    expect(said(line(view({}, { pe: 7 }), "lynch", "yield"))).toBe("near: 1.55 (growth 8.8%, yield 2.0%)");
    expect(said(line(view({}, { dividendsLastYear: null }), "lynch", "yield"))).toBe("not read: no dividend record for this company");
  });

  it("marks his favourite range of growth, is wary above it, and says when earnings fell or were a loss", () => {
    expect(said(line(view({ income: { netinc: [80, 168, 184, 200, 216, 232] } }), "lynch", "growth"))).toBe("pass: 23.7% a year over 5 years, net income");
    expect(said(line(view({ income: { netinc: [50, 168, 184, 200, 216, 232] } }), "lynch", "growth"))).toBe("near: 35.9% a year over 5 years, net income");
    const fell = view({ income: { netinc: [300, 168, 184, 200, 216, 232] } });
    expect([said(line(fell, "lynch", "peg")), said(line(fell, "lynch", "growth"))]).toEqual(["fail: earnings fell 5.0% a year over 5 years, net income", "none: −5.0% a year over 5 years, net income"]);
    const loss = view({ income: { netinc: [152, 168, 184, 200, 216, -10] } }, { eps: -0.1, pe: null });
    expect([said(line(loss, "lynch", "peg")), said(line(loss, "lynch", "growth"))]).toEqual(["not read: a loss over the last four quarters", "not read: a loss over the last four quarters"]);
    expect(said(line(view({ income: { netinc: [-5, 168, 184, 200, 216, 232] } }), "lynch", "growth"))).toBe("not read: a loss at the start of the record");
    // four years of statements: the growth of three years
    expect(said(line(view({ quarters: 16 }), "lynch", "growth"))).toBe("none: 9.6% a year over 3 years, net income");
    expect(said(line(view({ quarters: 12 }), "lynch", "growth"))).toBe("not read: the statements hold fewer than 4 years");
  });

  it("reads net cash a share as the floor, and a repurchase as his positive sign", () => {
    // debt of 100: 300 of cash and securities less 100, over 100 shares at $40
    expect(said(line(view({ balance: { debt: years(500, 100) } }), "lynch", "cash"))).toBe("none: $2.00 a share, 5.0% of the price");
    expect(said(line(view({ cashflow: { buybacks: years(0, -90) } }), "lynch", "buyback"))).toBe("pass: $90 over the last four quarters");
    expect(said(line(view({ cashflow: { buybacks: years(0, 0) } }), "lynch", "buyback"))).toBe("none: none over the last four quarters");
  });
});

describe("Greenblatt's formula on the card", () => {
  const measures: MagicMeasures = { ebit: 300, ebitFiled: true, enterpriseValue: 4300, capital: 900, earningsYield: 300 / 4300, returnOnCapital: 1 / 3, why: null, excluded: false };
  it("shows the two measures with their ranks, and passes inside the best thirty", () => {
    const ranked: MagicRank = { ...measures, yieldRank: 210, capitalRank: 40, rank: 31, of: 812 };
    const shown = view({}, { magic: ranked });
    expect(lines(shown, "greenblatt")).toEqual({ yield: "none: 7.0% · rank 210 of 812", capital: "none: 33% · rank 40 of 812", rank: "fail: rank 31 of 812" });
    expect(set(shown, "greenblatt").score).toBe("rank 31 of 812");
    expect(said(line(view({}, { magic: { ...ranked, rank: 30 } }), "greenblatt", "rank"))).toBe("pass: rank 30 of 812");
    // the stand-in for a missing operating income is named in the hover
    expect(line(view({}, { magic: { ...ranked, ebitFiled: false } }), "greenblatt", "yield").about).toContain("pre-tax income plus interest expense");
  });

  it("says why a company has no rank, and forms no set for a left-out sector or before the ranks arrive", () => {
    const why = "the tangible capital is not above zero: current liabilities exceed the current assets and the plant";
    const shown = view({}, { magic: { ...measures, capital: -100, returnOnCapital: null, earningsYield: null, why } });
    expect(lines(shown, "greenblatt")).toEqual({ yield: `not read: ${why}`, capital: `not read: ${why}`, rank: `not read: ${why}` });
    expect(set(shown, "greenblatt").score).toBeNull();
    const excluded = set(view({}, { magic: { ...measures, earningsYield: null, returnOnCapital: null, excluded: true, why: "the formula leaves out financial companies, real estate trusts and utilities" } }), "greenblatt");
    expect([excluded.lines.length, excluded.skipped]).toEqual([0, "Not formed for this company: the formula leaves out financial companies, real estate trusts and utilities."]);
    expect(set(view(), "greenblatt").skipped).toBe("The ranks are on their way.");
  });
});

describe("Piotroski's F-score", () => {
  /** Long-term debt of 450 in every year, and 100 shares outstanding. */
  const WHOLE: EconomicsFixture = { balance: { debtNonCurrent: years(450, 450), sharesBasic: years(100, 100) } };
  it("counts the nine signals of the year against the year before", () => {
    const shown = view(WHOLE);
    expect(lines(shown, "piotroski")).toEqual({
      // 232 over the 2,400 of assets a year before; 216 over 2,300 the year before that
      roa: "pass: 9.7%",
      cfo: "pass: 13.3%",
      roaChange: "pass: 9.7% after 9.4%",
      accrual: "pass: 13.3% against 9.7%",
      // 450 over the average of 2,500 and 2,400, after 450 over the average of 2,400 and 2,300
      lever: "pass: 18.4% after 19.1%",
      liquid: "pass: 1.60× after 1.58×",
      offer: "pass: shares unchanged",
      // (1,500 - 850) / 1,500 after (1,400 - 800) / 1,400: no gross profit line, revenue less cost of revenue
      margin: "pass: 43.3% after 42.9%",
      turn: "pass: 0.63× after 0.61×",
    });
    expect(set(shown, "piotroski").score).toBe("9 of 9: high");
  });

  it("fails each signal on its own terms", () => {
    const weak = view({ ...WHOLE, cashflow: { ncfo: years(220, 200) }, balance: { debtNonCurrent: years(450, 480), sharesBasic: years(100, 101), assetsCurrent: years(600, 500) }, income: { costRev: years(600, 900) } });
    expect(lines(weak, "piotroski")).toMatchObject({
      accrual: "fail: 8.3% against 9.7%", lever: "fail: 19.6% after 19.1%", liquid: "fail: 1.00× after 1.25×", offer: "fail: shares up 1.0%", margin: "fail: 40.0% after 57.1%",
    });
    expect(set(weak, "piotroski").score).toBe("4 of 9");
    expect(said(line(view({ ...WHOLE, income: { netinc: years(152, -20) } }), "piotroski", "roa"))).toBe("fail: −0.8%");
  });

  it("reads the share count on one basis, and no long-term debt where the balance sheet prints no borrowings", () => {
    const data = economicsStatements(WHOLE);
    // a ten-for-one split after the fifth year's report: 10 shares then are 100 today
    const shares = data.statements.balance.find((row) => row.code === "sharesBasic")!;
    shares.cells[19] = { ...shares.cells[19]!, value: 10, factor: 10 };
    expect(said(line(ruleSetsView(data, MARKET)!, "piotroski", "offer"))).toBe("pass: shares unchanged");
    // no borrowings line in either year: leverage did not fall
    const none = view({ balance: { sharesBasic: years(100, 100), debt: [500, 500, 500, 500, null, null] }, noBorrowings: ["2024-12-31", "2025-12-31"] });
    expect(said(line(none, "piotroski", "lever"))).toBe("fail: 0.0% after 0.0%");
  });

  it("counts only the signals read, and calls no score high or low then", () => {
    const shown = view();
    expect([said(line(shown, "piotroski", "lever")), said(line(shown, "piotroski", "offer"))]).toEqual(["not read: the statements give no long-term debt line for both years", "not read: the statements give no shares outstanding for both years"]);
    expect(set(shown, "piotroski").score).toBe("7 of the 7 signals read");
    // two years of statements: nothing to set the year before against
    expect(said(line(view({ quarters: 8 }), "piotroski", "roaChange"))).toBe("not read: the statements hold fewer than 3 years");
  });
});

describe("Fundsmith's measures", () => {
  it("sets the company beside the fund's portfolio and the index", () => {
    const shown = view({ income: { intexp: years(10, 10) } });
    expect(lines(shown, "fundsmith")).toEqual({
      // 300 over 2,500 - 500: under the index's 17%
      roce: "fail: 15%",
      gross: "fail: 43%",
      // between the index's 18% and the fund's 28%
      operating: "near: 20%",
      // 190 over 232
      conversion: "fail: 82%",
      // 300 over 10: above the fund's 29 times
      cover: "pass: 30×",
    });
    expect(set(shown, "fundsmith").lines.map((entry) => entry.rule)).toEqual(["fund 31% · index 17%", "fund 62% · index 45%", "fund 28% · index 18%", "fund 94% · index 89%", "fund 29× · index 9×"]);
    expect(set(shown, "fundsmith").score).toBe("1 of 5 at or above the fund's portfolio");
    expect(line(shown, "fundsmith", "roce").about).toContain("Our reading");
  });

  it("reads no cover without an interest line and no conversion from a loss, and forms no set for a financial company", () => {
    expect(said(line(view(), "fundsmith", "cover"))).toBe("not read: the statements give no interest expense line");
    expect(said(line(view({ income: { netinc: years(152, -20) } }), "fundsmith", "conversion"))).toBe("not read: a loss over the last four quarters");
    for (const sector of ["Financials", "Real Estate"]) {
      const skipped = set(view({}, { sector }), "fundsmith");
      expect([skipped.lines.length, skipped.score, skipped.skipped]).toEqual([0, null, "Not formed for this company: the fund sets financial companies aside, and its comparison is with the S&P 500 outside finance."]);
    }
    // a payment network sits in the Financials sector and is read (economics.ts, isFinancialCompany)
    const fee = set(view({}, { sector: "Financials", industry: "Transaction & Payment Processing Services" }), "fundsmith");
    expect([fee.skipped, fee.lines.map((entry) => entry.key)]).toEqual([undefined, set(view(), "fundsmith").lines.map((entry) => entry.key)]);
    expect(set(view({}, { sector: "Financials", industry: "Regional Banks" }), "fundsmith").lines).toEqual([]);
  });
});

describe("Dorsey's ten-minute test", () => {
  it("answers the questions the statements can, year by year", () => {
    const shown = view({ income: { shareswaDil: [110, 108, 106, 104, 102, 100] } });
    expect(lines(shown, "dorsey")).toEqual({
      operating: "pass: in 6 of 6 years",
      cashFlow: "none: above zero in 6 of 6 years",
      // 232 over the average of 1,050 and 1,000; five years have a year before them
      roe: "pass: above 10% in 5 of 5 years · now 23% · assets 2.4× equity",
      growth: "none: net income rose in 5 of 5 years",
      balance: "none: debt 0.48× equity",
      free: "none: above zero in 6 of 6 years · now 13% of revenue",
      other: "not read: the statements here do not tell those lines apart",
      // 110 to 100 in five years
      shares: "none: down 1.9% a year over 5 years",
    });
    expect(set(shown, "dorsey").score).toBe("return on equity above 10% in 5 of 5 years");
  });

  it("fails the return on equity when one year is under 10%, and skips a year without equity", () => {
    const weak = view({ income: { netinc: [152, 168, 184, 50, 216, 232] } });
    expect(said(line(weak, "dorsey", "roe"))).toBe("fail: above 10% in 4 of 5 years · now 23% · assets 2.4× equity");
    expect(said(line(weak, "dorsey", "growth"))).toBe("none: net income rose in 4 of 5 years");
    // equity under zero at the last balance sheet: that year has no return, and no leverage is read
    const bought = view({ balance: { equity: [800, 850, 900, 950, 1000, -2100] } });
    expect(said(line(bought, "dorsey", "roe"))).toBe("pass: above 10% in 4 of 4 years");
    expect(said(line(bought, "dorsey", "balance"))).toBe("none: equity is not above zero");
    expect(said(line(view({ income: { opinc: years(-5, -5), ebt: years(null as never, null) } }), "dorsey", "operating"))).toBe("fail: in 0 of 6 years");
  });
});

describe("Fisher's fifteen points", () => {
  it("lists the fifteen points and reads the four that statements bear on", () => {
    const shown = view({ income: { rnd: years(100, 150), shareswaDil: [100, 100, 100, 100, 100, 105] } });
    expect(lines(shown, "fisher")).toEqual({
      research: "none: 10.0% of revenue, $150",
      margin: "none: 20.0%",
      // 300 / 1,500 now and 200 / 1,000 five years before
      marginChange: "none: 20.0% after 20.0% 5 years before",
      shares: "none: shares up 1.0% a year over 5 years",
    });
    const fisher = set(shown, "fisher");
    expect([fisher.points!.length, fisher.score]).toEqual([FISHER_POINTS.length, null]);
    expect(FISHER_POINTS.length).toBe(15);
    expect(fisher.points!.filter((point) => point.line).map((point) => [point.n, point.line])).toEqual([[3, "research"], [5, "margin"], [6, "marginChange"], [13, "shares"]]);
    expect(said(line(view(), "fisher", "research"))).toBe("not read: the statements give no research and development line");
  });
});

describe("the rule sets of a company that has distributed a business", () => {
  const why = "20% of the company's value went to its shareholders by Aug 4, 2025 (a spin-off or a special distribution), and the last four quarters reach back before it";

  it("reads no line that sets the price against the four quarters", () => {
    // August 2025: before the balance sheet of December, inside the four quarters
    const shown = view({}, { distributed: { date: "2025-08-04", factor: 1.25 } });
    expect(said(line(shown, "graham", "pe"))).toBe(`not read: ${why}`);
    expect(said(line(shown, "lynch", "peg"))).toBe(`not read: ${why}`);
    expect(said(line(shown, "lynch", "yield"))).toBe(`not read: ${why}`);
    // the balance sheet is the company's own after the day: the lines read at it stand
    expect(said(line(shown, "graham", "price"))).toBe("fail: 615%");
    expect(line(shown, "lynch", "cash").why).toBeUndefined();
    expect(said(line(shown, "graham", "current"))).toBe("pass: 1.60×");
    expect(set(shown, "graham").score).toBe("4 of the 6 read pass");
  });

  it("reads no line at a balance sheet older than the distribution", () => {
    const shown = view({}, { distributed: { date: "2026-01-15", factor: 6.665 } });
    const since = "85% of the company's value went to its shareholders by Jan 15, 2026 (a spin-off or a special distribution), after the last balance sheet";
    expect(said(line(shown, "graham", "price"))).toBe(`not read: ${since}`);
    expect(said(line(shown, "lynch", "cash"))).toBe(`not read: ${since}`);
    expect(said(line(shown, "graham", "pe"))).toMatch(/^not read: 85% of the company's value/);
  });

  it("reads every line of a company without the mark", () => {
    expect(said(line(view({}, { distributed: null }), "graham", "pe"))).toBe("fail: 17.2");
  });
});
