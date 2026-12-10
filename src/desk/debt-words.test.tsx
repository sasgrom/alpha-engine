import { describe, expect, it } from "vitest";
import { burdenText, dollars, maturityLabels, ratingBand, ratingLetters, signedDollars } from "./debt";

describe("the words of the debt figures", () => {
  it("names a maturity table's years by calendar year or by the twelve months to each anniversary", () => {
    expect(maturityLabels("2025-12-31")).toEqual(["2026", "2027", "2028", "2029", "2030", "2031 and later"]);
    expect(maturityLabels("2025-12-27")).toEqual(["2026", "2027", "2028", "2029", "2030", "2031 and later"]);
    expect(maturityLabels("2026-01-02")).toEqual(["2026", "2027", "2028", "2029", "2030", "2031 and later"]);
    expect(maturityLabels("2026-06-30")).toEqual(["to Jun 2027", "to Jun 2028", "to Jun 2029", "to Jun 2030", "to Jun 2031", "after Jun 2031"]);
  });

  it("finds a coverage's band and its neighbours", () => {
    expect(ratingBand(3.16, "large")).toEqual({ rating: "A3/A-", from: 3, to: 4.25, above: "A2/A", below: "Baa2/BBB" });
    expect(ratingBand(50, "large")).toEqual({ rating: "Aaa/AAA", from: 8.5, to: null, above: null, below: "Aa2/AA" });
    expect(ratingBand(-1, "small")).toEqual({ rating: "D2/D", from: null, to: 0.5, above: "C2/C", below: null });
    expect(ratingLetters("A3/A-")).toBe("A−");
    expect(ratingLetters("Caa/CCC")).toBe("CCC");
  });

  it("writes dollars with a sign and a burden on a base near zero", () => {
    expect(signedDollars(194_112_800)).toBe("+$194M");
    expect(signedDollars(-318_542_250)).toBe("−$319M");
    expect(signedDollars(0)).toBe("$0");
    expect(dollars(0)).toBe("$0");
    expect(dollars(1.82e9)).toBe("$1.82B");
    expect(burdenText(0.008232)).toBe("0.8%");
    expect(burdenText(26.8)).toBe("over 1,000%");
  });
});
