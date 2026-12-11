import { describe, expect, it } from "vitest";
import { ANALYST_LAG_MIN_COMPANIES, ANALYST_LAG_MIN_SECTORS, deskAnalystLag, type LabAnalystLag } from "./analyst-lag";

const correlation = (mean: number | null, t: number | null) => ({ mean, t, quarters: 76, releases: 2000 });
const profile = { profile: [-1, 0, 1, 2, 3].map((k) => ({ k, rho: k === 2 ? 0.6 : 0.2, pairs: 70 })), lead: 2, band: [1, 3] as [number, number], draws: 1000 };
/** A lab study of eleven sectors; the first meets the bar. */
function lab(over: Partial<LabAnalystLag> = {}): LabAnalystLag {
  return {
    setUp: "al1", builtAt: "2026-12-11T21:20:00+00:00", window: ["2006-01-01", "2026-11-30"], primary: "x126", pass: { mean: 0.05, t: 2.8 },
    all: { mean: 0.035, t: 4.5, quarters: 810 }, companies: 417, releases: 29925,
    sectors: Array.from({ length: 11 }, (_, at) => ({
      sector: `Sector ${at}`, companies: 40, releases: 2800,
      l2: { x63: correlation(0.1, 5), x126: { ...correlation(at ? 0.01 : 0.12, at ? 0.5 : 6.4), pass: at === 0 }, x252: correlation(null, null), beyondHabit: correlation(0.09, 5) },
      inTime: { rho: 0.3, quarters: 76 },
      l1: { consensus: profile, reported: { ...profile, lead: null, band: null } },
      series: [{ quarter: "2026-Q3", price12: 0.1, consensusGrowth: 0.002, reportedGrowth: null, medianSue: 0.0004, releases: 60 }],
      industries: [{ industry: "Restaurants", companies: 5, releases: 378, l2: { x63: correlation(0.2, 3), x126: correlation(0.23, 3.97), x252: correlation(0.1, 1), beyondHabit: correlation(0.2, 3) } }],
    })),
    ...over,
  };
}

describe("the desk file of set-up al1", () => {
  it("keeps every figure and decides the bar from them", () => {
    const desk = deskAnalystLag(lab(), "2026-12-11T21:24:00.000Z");
    expect(desk.setUp).toBe("al1");
    expect(desk.measuredAt).toBe("2026-12-11T21:20:00+00:00");
    expect(desk.sectors.filter((sector) => sector.pass).map((sector) => sector.sector)).toEqual(["Sector 0"]);
    expect(desk.sectors[0].test.x126).toEqual({ mean: 0.12, t: 6.4, quarters: 76, releases: 2000 });
    expect(desk.sectors[0].lead.reported).toEqual({ profile: profile.profile, lead: null, band: null });
    expect(desk.sectors[0].industries[0].test.x126.mean).toBe(0.23);
    expect(desk.sectors[0].series[0]).toEqual({ quarter: "2026-Q3", price12: 0.1, consensusGrowth: 0.002, reportedGrowth: null, medianSue: 0.0004, releases: 60 });
  });

  it("refuses another set-up, too few companies or sectors, and a figure that is not one", () => {
    expect(() => deskAnalystLag(lab({ setUp: "c1" }), "now")).toThrow("set-up c1 is not al1");
    expect(() => deskAnalystLag(lab({ companies: ANALYST_LAG_MIN_COMPANIES - 1 }), "now")).toThrow("fewer than");
    expect(() => deskAnalystLag(lab({ sectors: lab().sectors.slice(0, ANALYST_LAG_MIN_SECTORS - 1) }), "now")).toThrow("sectors, fewer than");
    const broken = lab();
    broken.sectors[3].l2.x63 = correlation(Number.NaN, 1);
    expect(() => deskAnalystLag(broken, "now")).toThrow("Sector 3 three months is not a figure");
    const repeated = lab();
    repeated.sectors[1].sector = "Sector 0";
    expect(() => deskAnalystLag(repeated, "now")).toThrow("missing or repeated");
  });

  it("refuses a pass mark that does not follow from the figures, and a lead outside the measured lags", () => {
    const marked = lab();
    marked.sectors[2].l2.x126.pass = true;
    expect(() => deskAnalystLag(marked, "now")).toThrow("pass mark does not follow");
    const outside = lab();
    outside.sectors[0].l1.consensus = { ...profile, lead: 7 };
    expect(() => deskAnalystLag(outside, "now")).toThrow("leads by a lag it did not measure");
    const quarter = lab();
    quarter.sectors[0].series[0].quarter = "2026-09";
    expect(() => deskAnalystLag(quarter, "now")).toThrow("is not a figure");
  });
});
