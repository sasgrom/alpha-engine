import { describe, expect, it } from "vitest";
import { companyMacroReaction, deskMacroReactions, MACRO_REACTION_MOVES, MACRO_REACTIONS_MIN_COMPANIES, macroReactionFor, type LabMacroReactions } from "./macro-reactions";

const count = { fitted: 1000, beyond2: 400, chance: 50 };
/** A lab file of 1,000 companies, written from the highest cik down so the desk file has to sort them. */
function lab(over: Partial<LabMacroReactions> = {}): LabMacroReactions {
  const companies = Array.from({ length: MACRO_REACTIONS_MIN_COMPANIES }, (_, index) => {
    const cik = 2000 - index;
    return {
      cik, ticker: `T${cik}`, n: 728, market: 1.05, r2: 0.4,
      rates: { b: -0.04, t: -3.1 }, oil: { b: 0.02, t: 0.7 }, usd: { b: -0.3, t: -1.2, leadT: 0.4 }, credit: { b: -0.02, t: -2.4 },
      earlier: index % 2 ? { n: 724, market: 1, r2: 0.3, rates: { b: -0.05, t: -2.2 }, oil: { b: 0.01, t: 0.2 }, usd: { b: 0.1, t: 0.3 } } : null,
      whole: { rates: { b: -0.078, t: -4.4 }, oil: { b: -0.004, t: -0.1 }, usd: { b: -0.73, t: -2.6 }, credit: { b: -0.12, t: -9.8 } },
    };
  });
  return {
    schemaVersion: 1, setup: "m1", builtAt: "2026-12-07T02:37:51Z",
    window: { from: "2023-11-21", to: "2026-11-25", sessions: 728 }, earlier: { from: "2020-11-18", to: "2023-11-20", sessions: 724 },
    series: { rates: { id: "DGS10", last: "2026-11-27" }, oil: { id: "DCOILWTICO", last: "2026-11-30" }, usd: { id: "DTWEXBGS", last: "2026-11-27" }, credit: { id: "BAMLH0A0HYM2", last: "2026-11-30" } },
    counts: {
      rates: count, oil: count, usd: count, credit: count,
      earlier: { rates: { ...count, bothBeyond2: 217, sameSign: 151 }, oil: { ...count, bothBeyond2: 97, sameSign: 91 }, usd: { ...count, bothBeyond2: 34, sameSign: 31 } },
    } as LabMacroReactions["counts"],
    checks: { failures: [] },
    marketOwn: {
      n: 728, r2: 0.4621, rates: { b: -0.035979, t: -5.13 }, oil: { b: -0.022634, t: -1.6 }, usd: { b: -0.409358, t: -2.11, leadT: -2.79 } as { b: number; t: number }, credit: { b: -0.094679, t: -12.96 },
      withoutCredit: { n: 738, rates: { b: 0.009331, t: 0.98 }, oil: { b: -0.033885, t: -1.67 }, usd: { b: -1.256538, t: -4.35 } },
      earlier: { n: 724, rates: { b: 0.003719, t: 0.51 }, oil: { b: 0.029068, t: 1.48 }, usd: { b: -1.780186, t: -9.27 } },
    },
    companies,
    ...over,
  };
}
const build = (file: LabMacroReactions) => deskMacroReactions(file, "D:/research/alpha-engine/macro/reactions/20261207T023751Z", "2026-12-07T03:00:00.000Z");

describe("the desk's file of measured share reactions", () => {
  it("keeps every company's figures, sorted by company, with the counts and the measurement's own time", () => {
    const file = build(lab());
    expect(file.schemaVersion).toBe(2);
    expect(file.setup).toBe("m1");
    expect(file.measuredAt).toBe("2026-12-07T02:37:51Z");
    expect(file.builtAt).toBe("2026-12-07T03:00:00.000Z");
    expect(file.companies).toHaveLength(1000);
    expect(file.companies.slice(0, 2).map((row) => row.cik)).toEqual([1001, 1002]);
    // the ticker and the lead term's t stay in the lab; the desk names companies by its own lists
    expect(file.companies[0]).toEqual({
      cik: 1001, n: 728, market: 1.05, r2: 0.4, rates: { b: -0.04, t: -3.1 }, oil: { b: 0.02, t: 0.7 }, usd: { b: -0.3, t: -1.2 }, credit: { b: -0.02, t: -2.4 },
      earlier: { n: 724, rates: { b: -0.05, t: -2.2 }, oil: { b: 0.01, t: 0.2 }, usd: { b: 0.1, t: 0.3 } },
      whole: { rates: { b: -0.078, t: -4.4 }, oil: { b: -0.004, t: -0.1 }, usd: { b: -0.73, t: -2.6 }, credit: { b: -0.12, t: -9.8 } },
    });
    expect(file.companies[1].earlier).toBeNull();
    // the market itself: SPY on the four series alone, the same window without the spread, and the three years before
    expect(file.market).toEqual({
      n: 728, r2: 0.4621, rates: { b: -0.035979, t: -5.13 }, oil: { b: -0.022634, t: -1.6 }, usd: { b: -0.409358, t: -2.11 }, credit: { b: -0.094679, t: -12.96 },
      withoutCredit: { n: 738, rates: { b: 0.009331, t: 0.98 }, oil: { b: -0.033885, t: -1.67 }, usd: { b: -1.256538, t: -4.35 } },
      earlier: { n: 724, rates: { b: 0.003719, t: 0.51 }, oil: { b: 0.029068, t: 1.48 }, usd: { b: -1.780186, t: -9.27 } },
    });
    expect(file.counts.rates).toEqual({ fitted: 1000, beyond2: 400, chance: 50 });
    expect(file.stability).toEqual({ rates: { bothBeyond2: 217, sameSign: 151 }, oil: { bothBeyond2: 97, sameSign: 91 }, usd: { bothBeyond2: 34, sameSign: 31 } });
    expect(file.series.usd).toEqual({ id: "DTWEXBGS", last: "2026-11-27" });
    expect(file.window).toEqual({ from: "2023-11-21", to: "2026-11-25", sessions: 728 });
  });

  it("refuses a file of another set-up, with failed checks or with too few companies", () => {
    expect(() => build(lab({ setup: "m2" }))).toThrow(/set-up m2 .* is not m1/);
    expect(() => build(lab({ schemaVersion: 2 }))).toThrow(/is not m1/);
    expect(() => build(lab({ checks: { failures: ["XOM: oil reaction 0.01 (t 0.4), expected above 0 with t of 2 or more"] } }))).toThrow(/checks failed: XOM/);
    expect(() => build(lab({ companies: lab().companies.slice(0, 999) }))).toThrow(/999 companies, fewer than 1000/);
  });

  it("refuses a repeated company and a figure that is not a number", () => {
    const repeated = lab();
    repeated.companies[5] = { ...repeated.companies[5], cik: repeated.companies[4].cik };
    expect(() => build(repeated)).toThrow(/company 1996 is missing or repeated/);
    const broken = lab();
    broken.companies[3] = { ...broken.companies[3], oil: { b: Number.NaN, t: 1 } };
    expect(() => build(broken)).toThrow(/company 1997 oil is not a figure/);
    const earlier = lab();
    earlier.companies[1] = { ...earlier.companies[1], earlier: { n: 724, rates: { b: 0.1, t: Number.POSITIVE_INFINITY }, oil: { b: 0, t: 0 }, usd: { b: 0, t: 0 } } };
    expect(() => build(earlier)).toThrow(/company 1999 earlier rates is not a figure/);
  });

  it("refuses a file without a series, a count, a stability count or a window", () => {
    const file = lab();
    expect(() => build({ ...file, series: { ...file.series, credit: { id: "BAMLH0A0HYM2", last: "" } } })).toThrow(/no series for credit/);
    expect(() => build({ ...file, counts: { ...file.counts, oil: undefined } as unknown as LabMacroReactions["counts"] })).toThrow(/no count for oil/);
    expect(() => build({ ...file, counts: { ...file.counts, earlier: { ...file.counts.earlier, usd: { ...count, bothBeyond2: 3, sameSign: 4 } } } as LabMacroReactions["counts"] })).toThrow(/no stability count for usd/);
    expect(() => build({ ...file, window: { from: "2026-11-25", to: "2023-11-21", sessions: 728 } })).toThrow(/the window is not a window/);
    expect(() => build({ ...file, earlier: { from: "2020-11-18", to: "2023-11-20", sessions: 0 } })).toThrow(/the earlier window is not a window/);
  });

  it("refuses a file measured by the older code: no reading of the market itself, or a company without its whole move", () => {
    expect(() => build(lab({ marketOwn: undefined }))).toThrow(/no reading of the market itself/);
    const market = lab().marketOwn!;
    expect(() => build(lab({ marketOwn: { ...market, withoutCredit: { ...market.withoutCredit, n: 0 } } }))).toThrow(/the market without the spread has no regression/);
    expect(() => build(lab({ marketOwn: { ...market, credit: { b: Number.NaN, t: 1 } } }))).toThrow(/the market credit is not a figure/);
    // the three years before may hold too few sessions for the market as for a company
    expect(build(lab({ marketOwn: { ...market, earlier: null } })).market.earlier).toBeNull();
    const bare = lab();
    bare.companies[2] = { ...bare.companies[2], whole: undefined };
    expect(() => build(bare)).toThrow(/company 1998 whole rates is not a figure/);
  });
});

describe("one company's reading", () => {
  it("is its row with the windows, and nothing for a company without a row or before the file is built", () => {
    const file = build(lab());
    const found = companyMacroReaction(file, 1500)!;
    expect(found.row.cik).toBe(1500);
    expect(found.row.rates).toEqual({ b: -0.04, t: -3.1 });
    expect(found).toMatchObject({ measuredAt: "2026-12-07T02:37:51Z", window: { to: "2026-11-25", sessions: 728 }, earlier: { from: "2020-11-18" } });
    expect(found.row.whole.credit).toEqual({ b: -0.12, t: -9.8 });
    expect(found.market.rates).toEqual({ b: -0.035979, t: -5.13 });
    expect(companyMacroReaction(file, 999)).toBeNull();
    expect(companyMacroReaction(null, 1500)).toBeNull();
  });
});

describe("a measured reaction stated for a round move", () => {
  it("scales a yield or spread slope by percentage points and an oil or dollar slope by the log of the move", () => {
    // -0.04 per percentage point of the 10-year yield: half a point is -2%
    expect(macroReactionFor("rates", -0.04, MACRO_REACTION_MOVES.rates)).toBeCloseTo(-0.02, 12);
    expect(macroReactionFor("credit", -0.08, 0.01)).toBeCloseTo(-0.08, 12);
    // 0.3166 per log change of oil (Exxon in the first measurement): +10% is 0.3166 x ln 1.1 = +3.02%
    expect(macroReactionFor("oil", 0.3166, MACRO_REACTION_MOVES.oil)).toBeCloseTo(0.030175, 5);
    expect(macroReactionFor("usd", -3.54, MACRO_REACTION_MOVES.usd)).toBeCloseTo(-3.54 * Math.log(1.025), 12);
    expect(MACRO_REACTION_MOVES).toEqual({ rates: 0.005, oil: 0.1, usd: 0.025, credit: 0.005 });
  });
});
