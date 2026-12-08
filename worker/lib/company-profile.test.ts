import { describe, expect, it } from "vitest";
import { COMPANY_PROFILE_MIN_COMPANIES, companyProfile, deskCompanyProfiles, profileTests, type LabAvoidTest, type LabCompanyProfiles, type LabProfileTests, type LabTiltTest } from "./company-profile";

/** A lab file of 1,000 companies, written from the highest cik down so the desk file has to sort them; every second one is a bank. */
function lab(over: Partial<LabCompanyProfiles> = {}): LabCompanyProfiles {
  const companies = Array.from({ length: COMPANY_PROFILE_MIN_COMPANIES }, (_, index) => {
    const cik = 2000 - index;
    const bank = index % 2 === 1;
    const none = { value: null, flagged: null, place: null };
    return {
      cik, sector: bank ? "Financials" : "Industrials", financial: bank, quarterEnd: "2026-09-30",
      flags: {
        mscore: bank ? none : { value: -2.41, flagged: false, place: null }, dnoa: bank ? none : { value: 0.31, flagged: true, place: 0.95 },
        issuance: { value: -0.012, flagged: false, place: 0.4 }, assetGrowth: bank ? none : { value: 0.08, flagged: false, place: 0.55 }, vol: { value: 0.27, flagged: false, place: 0.3 },
      },
      mParts: bank ? null : { dsri: 1.02, gmi: 0.99, aqi: 1.01, sgi: 1.08, depi: 1, sgai: 0.97, tata: -0.03, lvgi: 1.01 },
      noa: bank ? null : 0.6,
      quality: bank ? null : { score: 0.62, of: 177, place: 40, parts: { cbop: { value: 0.21, rank: 0.8 }, nsi: { value: -0.012, rank: 0.6 }, dnoa: { value: 0.31, rank: 0.1 }, ebitdaEv: { value: 0.08, rank: 0.7 }, vol: { value: 0.27, rank: 0.9 } } },
      qualityMissing: bank ? ["cbop", "dnoa", "ebitdaEv"] : [],
      history: [
        { day: "2019-11-19", quarterEnd: "2019-09-30", mscore: bank ? null : -2.6, flags: [], read: bank ? ["issuance", "vol"] : ["mscore", "dnoa", "issuance", "assetGrowth", "vol"], score: bank ? null : 0.55 },
        { day: "2026-12-04", quarterEnd: "2026-09-30", mscore: bank ? null : -2.41, flags: bank ? [] : ["dnoa"], read: bank ? ["issuance", "vol"] : ["mscore", "dnoa", "issuance", "assetGrowth", "vol"], score: bank ? null : 0.62 },
      ],
    };
  });
  return {
    schemaVersion: 1, rule: "qf1", builtAt: "2026-12-08T11:11:00Z", asOf: "2026-12-04", days: ["2019-11-19", "2026-12-04"], mFlag: -1.78,
    cuts: { mscore: { read: 500, flagged: 28 }, dnoa: { read: 500, flagged: 50, cut: 0.2145 }, issuance: { read: 1000, flagged: 100, cut: 0.0489 }, assetGrowth: { read: 500, flagged: 50, cut: 0.3924 }, vol: { read: 1000, flagged: 100, cut: 0.722 } },
    scored: 500, checks: { failures: [] }, companies, ...over,
  };
}

const filter = (cagr: number, excess: number, share: number, pays = false) => ({
  pace: "quarterly", cagr, againstIndex: { excessPerYear: excess, t: 0.34 }, controls: 200, controlShare: share, flaggedOnly: { cagr: 0.1271 }, readMembers: { cagr: 0.1592 },
  flaggedAgainstRead: { excessPerYear: -0.0099, t: -0.19 }, meanFlagged: 33.5, meanRead: 339.2, meanWeightLeftOut: 0.154, pays,
});
function avoid(universe: string, over: Partial<LabAvoidTest> = {}): LabAvoidTest {
  const names = ["mscore", "dnoa", "issuance", "assetGrowth", "two", "vol"];
  return {
    setup: "a1", universe, lastSession: "2026-12-04", index: { quarterly: { cagr: 0.1496 }, monthly: { cagr: 0.152 } },
    filters: Object.fromEntries(names.map((name) => [name, { ...filter(0.1552, 0.0041, 0.045, name === "assetGrowth" && universe === "sp500"), pace: name === "vol" ? "monthly" : "quarterly" }])), ...over,
  };
}
function tiltOf(universe: string, over: Partial<LabTiltTest> = {}): LabTiltTest {
  const account = { cagr: 0.131, againstIndex: { excessPerYear: -0.0181, t: -0.88 }, trackingError: 0.056, controls: 200, controlShare: 0.92, pays: false };
  return { setup: "q1", universe, lastSession: "2026-12-04", index: { cagr: 0.1496 }, accounts: { band: { ...account, cagr: 0.1293 }, half: account }, ...over };
}
const tests = (over: Partial<LabProfileTests> = {}): LabProfileTests => ({ avoid: { sp500: avoid("sp500"), r1000: avoid("r1000") }, tilt: { sp500: tiltOf("sp500"), r1000: tiltOf("r1000") }, ...over });
const build = (file: LabCompanyProfiles, results: LabProfileTests = tests()) => deskCompanyProfiles(file, results, "D:/research/alpha-engine/engine/profile/20261208T111100Z", "2026-12-08T12:00:00.000Z");

describe("the desk's file of red flags and quality profiles", () => {
  it("keeps every company's readings, sorted by company, with the counts, the build's own time and the tests' results", () => {
    const file = build(lab());
    expect(file.schemaVersion).toBe(2);
    expect(file.rule).toBe("qf1");
    expect(file.measuredAt).toBe("2026-12-08T11:11:00Z");
    expect(file.asOf).toBe("2026-12-04");
    expect(file.companies).toHaveLength(1000);
    expect(file.companies.slice(0, 2).map((row) => row.cik)).toEqual([1001, 1002]);
    // a bank: issuance and volatility only, no score parts, no quality, the unformed readings named
    expect(file.companies[0].flags.mscore).toEqual({ value: null, flagged: null, place: null });
    expect(file.companies[0].flags.issuance).toEqual({ value: -0.012, flagged: false, place: 0.4 });
    expect(file.companies[0].quality).toBeNull();
    expect(file.companies[0].qualityMissing).toEqual(["cbop", "dnoa", "ebitdaEv"]);
    // a company outside finance; the lab's net operating assets level is not carried
    expect(file.companies[1].flags.dnoa).toEqual({ value: 0.31, flagged: true, place: 0.95 });
    expect(file.companies[1].mParts).toEqual({ dsri: 1.02, gmi: 0.99, aqi: 1.01, sgi: 1.08, depi: 1, sgai: 0.97, tata: -0.03, lvgi: 1.01 });
    expect(file.companies[1].quality).toEqual({ score: 0.62, place: 40, of: 177, parts: { cbop: { value: 0.21, rank: 0.8 }, nsi: { value: -0.012, rank: 0.6 }, dnoa: { value: 0.31, rank: 0.1 }, ebitdaEv: { value: 0.08, rank: 0.7 }, vol: { value: 0.27, rank: 0.9 } } });
    expect(file.companies[1].history[1]).toEqual({ day: "2026-12-04", quarterEnd: "2026-09-30", mscore: -2.41, flags: ["dnoa"], read: ["mscore", "dnoa", "issuance", "assetGrowth", "vol"], score: 0.62 });
    expect("noa" in file.companies[1]).toBe(false);
    expect(file.cuts.mscore).toEqual({ read: 500, flagged: 28, cut: null });
    expect(file.cuts.dnoa).toEqual({ read: 500, flagged: 50, cut: 0.2145 });
    // the tests: one row per universe and flag, the monthly flag against the monthly index
    expect(file.tests.from).toBe("2019-11");
    expect(file.tests.flags.assetGrowth.map((test) => [test.universe, test.pays, test.indexCagr])).toEqual([["sp500", true, 0.1496], ["r1000", false, 0.1496]]);
    expect(file.tests.flags.vol[0].indexCagr).toBe(0.152);
    expect(file.tests.flags.assetGrowth[0]).toEqual({
      universe: "sp500", to: "2026-12-04", cagr: 0.1552, indexCagr: 0.1496, excessPerYear: 0.0041, t: 0.34, controls: 200, controlShare: 0.045,
      flaggedCagr: 0.1271, readCagr: 0.1592, flaggedExcessPerYear: -0.0099, flaggedT: -0.19, meanFlagged: 33.5, meanRead: 339.2, meanWeightLeftOut: 0.154, pays: true,
    });
    expect(file.tests.two).toHaveLength(2);
    expect(file.tests.tilt.map((test) => `${test.universe} ${test.account}`)).toEqual(["sp500 band", "sp500 half", "r1000 band", "r1000 half"]);
    expect(file.tests.tilt[1]).toEqual({ universe: "sp500", account: "half", to: "2026-12-04", cagr: 0.131, indexCagr: 0.1496, excessPerYear: -0.0181, t: -0.88, trackingError: 0.056, controls: 200, controlShare: 0.92, pays: false });
  });

  it("refuses a file of another rule, with failed checks, with too few companies or with days that do not end at the reading's session", () => {
    expect(() => build(lab({ rule: "qf2" }))).toThrow("rule qf2 (schema 1) is not qf1");
    expect(() => build(lab({ schemaVersion: 2 }))).toThrow("is not qf1");
    expect(() => build(lab({ checks: { failures: ["vol flags 0.120 of the companies it reads"] } }))).toThrow("checks failed: vol flags 0.120");
    expect(() => build(lab({ companies: lab().companies.slice(0, 999) }))).toThrow("999 companies, fewer than 1000");
    expect(() => build(lab({ days: ["2019-11-19", "2026-11-19"] }))).toThrow("the days do not end at the reading's session");
  });

  it("refuses a figure that is not a number, a flag without its value, a repeated company and an unknown name", () => {
    const broken = (change: (row: LabCompanyProfiles["companies"][number]) => void) => {
      const file = lab();
      change(file.companies[0]);
      return () => build(file);
    };
    expect(broken((row) => { row.flags.dnoa = { value: Number.NaN, flagged: true, place: 0.9 }; })).toThrow("company 2000 dnoa is not a figure");
    expect(broken((row) => { row.flags.dnoa = { value: null, flagged: true, place: null }; })).toThrow("company 2000 dnoa is flagged without a value");
    expect(broken((row) => { row.cik = 1999; })).toThrow("company 1999 is missing or repeated");
    expect(broken((row) => { row.quality!.parts.cbop.rank = 1.2; })).toThrow("company 2000 cbop rank is outside 0 to 1");
    expect(broken((row) => { row.quality!.place = 178; })).toThrow("company 2000 has no place in its sector");
    expect(broken((row) => { row.history[0].flags = ["putcall"]; })).toThrow("company 2000 history names an unknown flag");
    expect(broken((row) => { row.qualityMissing = ["roe"]; })).toThrow("company 2000 names an unknown quality reading");
    expect(broken((row) => { row.quarterEnd = "2026-09"; })).toThrow("company 2000 has no quarter");
    expect(() => build(lab({ cuts: { ...lab().cuts, vol: { read: 10, flagged: 11 } } }))).toThrow("no counts for vol");
  });

  it("refuses when a test is missing, is of another set-up or lacks a flag the page shows", () => {
    expect(() => build(lab(), tests({ avoid: { sp500: avoid("sp500") } }))).toThrow("no a1 test of r1000");
    expect(() => build(lab(), tests({ avoid: { sp500: avoid("sp500", { setup: "a2" }), r1000: avoid("r1000") } }))).toThrow("no a1 test of sp500");
    expect(() => build(lab(), tests({ tilt: { sp500: tiltOf("sp500"), r1000: tiltOf("sp500") } }))).toThrow("no q1 test of r1000");
    const noVol = avoid("r1000");
    delete noVol.filters.vol;
    expect(() => profileTests(tests({ avoid: { sp500: avoid("sp500"), r1000: noVol } }))).toThrow("test a1 r1000 vol is missing");
    const noControls = tiltOf("sp500");
    noControls.accounts.half.controlShare = null;
    expect(() => profileTests(tests({ tilt: { sp500: noControls, r1000: tiltOf("r1000") } }))).toThrow("test q1 sp500 half controls is not a figure");
  });

  it("gives one company its row with what it is read against, and nothing for a company it does not hold", () => {
    const file = build(lab());
    const found = companyProfile(file, 1002)!;
    expect(found.row.cik).toBe(1002);
    expect(found.asOf).toBe("2026-12-04");
    expect(found.cuts.dnoa.cut).toBe(0.2145);
    expect(found.tests.tilt).toHaveLength(4);
    expect("companies" in found).toBe(false);
    expect(companyProfile(file, 5)).toBeNull();
    expect(companyProfile(null, 1002)).toBeNull();
  });
});
