import { describe, expect, it } from "vitest";
import { namedEarlierRange, quoteNumbers, repeatsRange } from "./guidance-earlier";

describe("the numbers a guidance statement writes", () => {
  it("reads signs as written and leaves footnote marks out", () => {
    expect(quoteNumbers("Adjusted EPS (2) | $(1.05) | $ | (0.65) | 12%").map((item) => item.value)).toEqual([-1.05, -0.65, 12]);
    expect(quoteNumbers("GAAP EPS estimate | $3.05 – $3.35 | $5.35 – $5.85").map((item) => item.value)).toEqual([3.05, 3.35, 5.35, 5.85]);
    expect(quoteNumbers("in the range of negative $3.66 to negative $3.50").map((item) => item.value)).toEqual([-3.66, -3.5]);
    expect(quoteNumbers("EPS - GAAP | $.98 - $1.22").map((item) => item.value)).toEqual([0.98, 1.22]);
    expect(quoteNumbers("net sales of $7,075 - $7,135 for 4Q26").map((item) => item.value)).toEqual([7075, 7135]);
  });
});

describe("the earlier range a statement names", () => {
  const cases: Array<[string, [number, number], [number, number] | null]> = [
    // the releases' own words, 2026
    ["Diluted Earnings per share – between $0.60 and $0.65,down from between $0.82 and $0.88.", [0.6, 0.65], [0.82, 0.88]],
    ["Net income between $0.02 and $0.10 per share, updated from $0.23 and $0.33 per share, primarily driven by a first quarter impairment charge.", [0.02, 0.1], [0.23, 0.33]],
    ["Diluted (loss) earnings per share | $ | (3.25) | $ | (2.85) | Previously $6.75 to $7.15", [-3.25, -2.85], [6.75, 7.15]],
    ["Non-GAAP diluted loss per share | $ | (1.20) | $ | (0.85) | Previously $(0.65) to $(0.30)", [-1.2, -0.85], [-0.65, -0.3]],
    ["The Company now expects adjusted EPS of $3.00 to $3.10 versus prior guidance of $1.60 to $1.70, of which approximately $0.96 is attributed to the benefit of tariff refunds", [3, 3.1], [1.6, 1.7]],
    ["Adjusted diluted earnings per share is expected to range from $0.10 to $0.11, compared with the prior outlook of $0.03 to $0.05.", [0.1, 0.11], [0.03, 0.05]],
    ["the Company is updating its estimates of GAAP net income from a range of $26 million to $44 million to a range of $73 million to $83 million and GAAP diluted earnings per share from a range of $1.03 to $1.74 to a range of $2.89 to $3.29", [2.89, 3.29], [1.03, 1.74]],
    ["the Company is updating its estimates of GAAP net income from a range of $26 million to $44 million to a range of $73 million to $83 million and GAAP diluted earnings per share from a range of $1.03 to $1.74 to a range of $2.89 to $3.29", [73, 83], [26, 44]],
    ["The Company is also increasing its previously announced 2026 net income guidance range from $0.20-$0.50 per share to $0.40-$0.60 per share.", [0.4, 0.6], [0.2, 0.5]],
    ["Adjusted Earnings Per Share (3) – between $1.26 and $1.30 up from between $1.21 and $1.25.", [1.26, 1.3], [1.21, 1.25]],
    ["Adjusted earnings per share guidance has been updated to a range of $21.00 to $21.50 compared to the prior range of $23.00 to $24.00.", [21, 21.5], [23, 24]],
    ["AbbVie is raising its adjusted diluted EPS guidance for the full year 2026 from $13.96 - $14.16 to $14.08 - $14.28, which includes an unfavorable impact of $0.41 per share", [14.08, 14.28], [13.96, 14.16]],
    ["For 2026, GE Vernova now expects revenue of $44-$45 billion, up from $41-$42 billion,", [44, 45], [41, 42]],
    // not earlier guidance
    ["Diluted loss per share is expected to range from $1.24 to $1.25.", [-1.25, -1.24], null],
    ["GAAP diluted EPS is expected to range from $0.22 to $0.26 for the quarter and $4.22 to $4.32 for the year", [4.22, 4.32], null],
    ["Adjusted EPS of $4.00 to $4.15, up 12% to 17% from $3.56", [4, 4.15], null],
    ["Total revenues are expected to grow from 18% to 20% in constant currency and are expected to grow from 19% to 21% in USD.", [18, 20], null],
    ["Non-GAAP Net Income per share (4)(5) | $0.11 - $0.13 | $0.50 - $0.54 |", [0.5, 0.54], null],
    ["GAAP EPS estimate | $3.05 – $3.35 | $5.35 – $5.85", [3.05, 3.35], null],
    // another measure's earlier range stands before this figure
    ["revenue of $5.0 to $5.2 billion, up from $4.9 to $5.1 billion, and EPS of $2.00 to $2.10", [2, 2.1], null],
    // two measures share one "versus prior guidance of": which earlier range is whose is not in the words
    ["The company now expects full-year 2026 EPS of $4.54 to $4.57 on a GAAP basis and adjusted EPS of $5.36 to $5.39, versus prior guidance of $4.29 to $4.39 on a GAAP basis and adjusted EPS of $5.00 to $5.10.", [5.36, 5.39], null],
    ["The company now expects full-year 2026 EPS of $4.54 to $4.57 on a GAAP basis and adjusted EPS of $5.36 to $5.39, versus prior guidance of $4.29 to $4.39 on a GAAP basis and adjusted EPS of $5.00 to $5.10.", [4.54, 4.57], null],
    // one measure's earlier range after another measure's figures is its own
    ["revenue of $5.0 to $5.2 billion and EPS of $2.00 to $2.10, up from $1.90 to $2.00", [2, 2.1], [1.9, 2]],
    // an earlier range more than ten times away is another line's figures
    ["$625 Million $640 Million TO +8% YoY +17% YoY (Prior $5.15 to $5.35)", [625, 640], null],
    // a loss in words: the signs are not in the figures
    ["Diluted Loss Per Share is now expected to range from $0.01 to $0.05 versus the prior expectation of breakeven to a loss per share of $0.04.", [-0.05, -0.01], null],
    ["earnings per share of $0.10 to $0.20, up from a loss of $0.15 to $0.05", [0.1, 0.2], null],
  ];
  for (const [quote, now, expected] of cases) {
    it(`${expected ? "reads" : "leaves"} "${quote.slice(0, 70)}" for ${now.join(" to ")}`, () => {
      expect(namedEarlierRange(quote, { low: now[0], high: now[1] })).toEqual(expected ? { low: expected[0], high: expected[1] } : null);
    });
  }

  it("counts percentages for a measure written in percent", () => {
    expect(namedEarlierRange("adjusted operating margin of 39% to 40%, up from 38% to 39%", { low: 39, high: 40 }, true)).toEqual({ low: 38, high: 39 });
    expect(namedEarlierRange("adjusted operating margin of 39% to 40%, up from 38% to 39%", { low: 39, high: 40 })).toBeNull();
  });
});

describe("a statement that repeats the earlier range", () => {
  it("finds both earlier figures beside the statement's own", () => {
    expect(repeatsRange("GAAP EPS estimate | $3.05 – $3.35 | $5.35 – $5.85", { low: 5.35, high: 5.85 }, { low: 3.05, high: 3.35 })).toBe(true);
    expect(repeatsRange("Net income available to common stockholders per share - diluted | $ 0.59 | $ 0.79 | $ 0.08 | $ 0.22", { low: 0.59, high: 0.79 }, { low: 0.08, high: 0.22 })).toBe(true);
    expect(repeatsRange("Non-GAAP diluted loss per share | $ | (1.20) | $ | (0.85) | Previously $(0.65) to $(0.30)", { low: -0.65, high: -0.3 }, { low: -1.2, high: -0.85 })).toBe(true);
  });

  it("needs both figures, written as figures, and other than the statement's own", () => {
    expect(repeatsRange("GAAP EPS estimate | $3.05 – $3.35", { low: 5.35, high: 5.85 }, { low: 3.05, high: 3.35 })).toBe(false);
    expect(repeatsRange("Adjusted EPS 1 | $1.00 to $1.50 | 3", { low: 1, high: 3 }, { low: 1, high: 1.5 })).toBe(false);
    expect(repeatsRange("Adjusted EPS 2 | $1.45 to $1.79", { low: 2, high: 3 }, { low: 1.45, high: 1.79 })).toBe(false);
    expect(repeatsRange("EPS of $2.38 | $2.38", { low: 2.38, high: 2.38 }, { low: 1.45, high: 1.79 })).toBe(false);
  });
});
