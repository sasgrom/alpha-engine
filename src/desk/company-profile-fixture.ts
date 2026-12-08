/**
 * Fixture of the desk's red flags and quality profiles (desk.companyProfile), for tests only: made-up figures in the
 * shape scripts/build-company-profile.mts writes. Apple is clear and scored, Nvidia has three signs raised, Microsoft
 * prints no depreciation line (no score, no quality score), First Horizon is a bank.
 */
import type { DeskCompanyProfiles, DeskProfileFlag, DeskProfileFlagTest, DeskProfileHistoryRow, DeskProfileRow, DeskProfileTiltTest } from "@contracts/desk-company";

const ALL: DeskProfileFlag[] = ["mscore", "dnoa", "issuance", "assetGrowth", "vol"];
const flagTest = (universe: "sp500" | "r1000", excessPerYear: number, controlShare: number, flaggedCagr: number, readCagr: number, pays = false): DeskProfileFlagTest => ({
  universe, to: "2026-12-04", cagr: 0.15 + excessPerYear, indexCagr: universe === "sp500" ? 0.1496 : 0.1451, excessPerYear, t: 0.3, controls: 200, controlShare,
  flaggedCagr, readCagr, flaggedExcessPerYear: flaggedCagr - readCagr, flaggedT: -0.4, meanFlagged: 33.5, meanRead: 339.2, meanWeightLeftOut: 0.154, pays,
});
const tilt = (universe: "sp500" | "r1000", account: "band" | "half", excessPerYear: number, controlShare: number): DeskProfileTiltTest => ({
  universe, account, to: "2026-12-04", cagr: 0.13, indexCagr: universe === "sp500" ? 0.1496 : 0.1451, excessPerYear, t: -0.8, trackingError: 0.056, controls: 200, controlShare, pays: false,
});
const history = (rows: Array<[string, string, number | null, DeskProfileFlag[], DeskProfileFlag[], number | null]>): DeskProfileHistoryRow[] =>
  rows.map(([day, quarterEnd, mscore, flags, read, score]) => ({ day, quarterEnd, mscore, flags, read, score }));
const reading = (value: number | null, flagged: boolean | null, place: number | null) => ({ value, flagged, place });

const APPLE: DeskProfileRow = {
  cik: 320193, sector: "Information Technology", financial: false, quarterEnd: "2026-09-26",
  flags: { mscore: reading(-2.5158, false, null), dnoa: reading(0.0495, false, 0.678), issuance: reading(-0.016448, false, 0.3832), assetGrowth: reading(0.1261, false, 0.7204), vol: reading(0.2492, false, 0.152) },
  mParts: { dsri: 0.9574, gmi: 0.9615, aqi: 0.9824, sgi: 1.1506, depi: 0.9278, sgai: 0.9375, tata: -0.0319, lvgi: 0.8668 },
  quality: { score: 0.6733, place: 28, of: 161, parts: { cbop: { value: 0.5373, rank: 0.9441 }, nsi: { value: -0.016448, rank: 0.646 }, dnoa: { value: 0.0495, rank: 0.4037 }, ebitdaEv: { value: 0.03396, rank: 0.3789 }, vol: { value: 0.2492, rank: 0.9938 } } },
  qualityMissing: [],
  history: history([["2019-11-19", "2019-09-28", -2.814, [], ALL, 0.7962], ["2023-02-17", "2022-12-31", -2.61, ["dnoa"], ALL, 0.61], ["2026-12-04", "2026-09-26", -2.5158, [], ALL, 0.6733]]),
};
const NVIDIA: DeskProfileRow = {
  cik: 1045810, sector: "Information Technology", financial: false, quarterEnd: "2026-07-26",
  flags: { mscore: reading(-0.3979, true, null), dnoa: reading(1.3365, true, 0.9943), issuance: reading(-0.008265, false, 0.4679), assetGrowth: reading(1.2756, true, 0.9808), vol: reading(0.5285, false, 0.7556) },
  mParts: { dsri: 1.2366, gmi: 0.9354, aqi: 1.624, sgi: 1.8338, depi: 0.9803, sgai: 0.6852, tata: 0.1827, lvgi: 1.0123 },
  quality: { score: 0.564, place: 62, of: 161, parts: { cbop: { value: 0.5702, rank: 0.9627 }, nsi: { value: -0.008265, rank: 0.5714 }, dnoa: { value: 1.3365, rank: 0.0124 }, ebitdaEv: { value: 0.05997, rank: 0.6273 }, vol: { value: 0.5285, rank: 0.646 } } },
  qualityMissing: [],
  history: history([["2019-11-19", "2019-10-27", -3.097, [], ALL, 0.5434], ["2026-12-04", "2026-07-26", -0.3979, ["mscore", "dnoa", "assetGrowth"], ALL, 0.564]]),
};
const MICROSOFT: DeskProfileRow = {
  cik: 789019, sector: "Information Technology", financial: false, quarterEnd: "2026-09-30",
  flags: { mscore: reading(null, null, null), dnoa: reading(0.0815, false, 0.72), issuance: reading(-0.0066, false, 0.47), assetGrowth: reading(0.0885, false, 0.6), vol: reading(null, null, null) },
  mParts: { dsri: 1.04, gmi: 0.98, aqi: 1.02, sgi: 1.11, depi: null, sgai: 0.95, tata: -0.067, lvgi: 0.95 },
  quality: null, qualityMissing: ["cbop", "ebitdaEv"],
  history: history([["2026-12-04", "2026-09-30", null, [], ["dnoa", "issuance", "assetGrowth"], null]]),
};
const FIRST_HORIZON: DeskProfileRow = {
  cik: 36966, sector: "Financials", financial: true, quarterEnd: "2026-09-30",
  flags: { mscore: reading(null, null, null), dnoa: reading(null, null, null), issuance: reading(0.0611, true, 0.93), assetGrowth: reading(null, null, null), vol: reading(0.31, false, 0.4) },
  mParts: null, quality: null, qualityMissing: ["cbop", "dnoa", "ebitdaEv"],
  history: history([["2026-12-04", "2026-09-30", null, ["issuance"], ["issuance", "vol"], null]]),
};

export const COMPANY_PROFILES: DeskCompanyProfiles = {
  schemaVersion: 2, builtAt: "2026-12-08T12:00:00.000Z", measuredAt: "2026-12-08T11:11:00Z", rule: "qf1", source: "D:/research/alpha-engine/engine/profile/20261208T111100Z",
  asOf: "2026-12-04", days: ["2019-11-19", "2023-02-17", "2026-12-04"], mFlag: -1.78,
  cuts: { mscore: { read: 513, flagged: 28, cut: null }, dnoa: { read: 882, flagged: 88, cut: 0.2145 }, issuance: { read: 1122, flagged: 112, cut: 0.048905 }, assetGrowth: { read: 887, flagged: 88, cut: 0.3924 }, vol: { read: 1125, flagged: 112, cut: 0.722 } },
  scored: 793,
  tests: {
    from: "2019-11",
    flags: {
      mscore: [flagTest("sp500", 0.0002, 0.295, 0.1695, 0.1777), flagTest("r1000", 0.0006, 0.21, 0.1574, 0.1748)],
      dnoa: [flagTest("sp500", -0.002, 0.42, 0.145, 0.1589), flagTest("r1000", -0.0001, 0.265, 0.1195, 0.1551)],
      issuance: [flagTest("sp500", 0.0026, 0.275, 0.0984, 0.1496), flagTest("r1000", 0.0005, 0.435, 0.1112, 0.1461)],
      assetGrowth: [flagTest("sp500", 0.0041, 0.045, 0.1271, 0.1592, true), flagTest("r1000", 0.0027, 0.115, 0.107, 0.1555)],
      vol: [flagTest("sp500", -0.0162, 0.96, 0.289, 0.1519), flagTest("r1000", -0.011, 0.9, 0.24, 0.146)],
    },
    two: [flagTest("sp500", -0.0004, 0.28, 0.1485, 0.1592), flagTest("r1000", 0.0019, 0.15, 0.109, 0.1555)],
    tilt: [tilt("sp500", "band", -0.0196, 0.725), tilt("sp500", "half", -0.0181, 0.92), tilt("r1000", "band", -0.0135, 0.58), tilt("r1000", "half", -0.0161, 0.875)],
  },
  companies: [FIRST_HORIZON, APPLE, MICROSOFT, NVIDIA],
};
