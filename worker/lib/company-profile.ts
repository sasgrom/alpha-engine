/**
 * The desk's file of red flags and quality profiles, made from the lab's readings (alpha-engine-lab
 * src/engine2/portfolio/company_profile.py, rule qf1) and the lab's own tests of them (set-ups a1 and q1). The lab's
 * files are checked, not trusted: a file of another rule, with failed checks, too few companies or a figure that is
 * not a number is refused, so the desk keeps the file it has.
 */
import {
  DESK_COMPANY_SCHEMA_VERSION, DESK_MSCORE_PARTS, DESK_PROFILE_FLAGS, DESK_QUALITY_PARTS,
  type DeskCompanyProfile, type DeskCompanyProfiles, type DeskProfileFlag, type DeskProfileFlagReading, type DeskProfileFlagTest,
  type DeskProfileHistoryRow, type DeskProfileQuality, type DeskProfileRow, type DeskProfileTests, type DeskProfileTiltTest, type DeskProfileUniverse, type DeskQualityPart,
} from "../../contracts/desk-company";

export const COMPANY_PROFILE_RULE = "qf1";
export const COMPANY_PROFILE_FLAG_SETUP = "a1";
export const COMPANY_PROFILE_TILT_SETUP = "q1";
/** Fewer companies read than this is a broken build (the registry holds about 1,200). */
export const COMPANY_PROFILE_MIN_COMPANIES = 1000;
/** The first month of both tests (the lab's START). */
export const COMPANY_PROFILE_TESTS_FROM = "2019-11";

type LabFlag = { value: number | null; flagged: boolean | null; place: number | null };

export interface LabCompanyProfiles {
  schemaVersion: number;
  rule: string;
  builtAt: string;
  asOf: string;
  days: string[];
  mFlag: number;
  cuts: Record<string, { read: number; flagged: number; cut?: number | null }>;
  scored: number;
  checks: { failures: string[] };
  companies: Array<{
    cik: number; sector: string | null; financial: boolean; quarterEnd: string;
    flags: Record<string, LabFlag>;
    mParts: Record<string, number | null> | null;
    quality: { score: number; of: number; place: number; parts: Record<string, { value: number; rank: number }> } | null;
    qualityMissing?: string[];
    history: Array<{ day: string; quarterEnd: string; mscore: number | null; flags: string[]; read: string[]; score: number | null }>;
  }>;
}

type LabRelative = { excessPerYear: number; t: number };

/** The lab's test of the flags (avoid_filters.py, one file per universe). */
export interface LabAvoidTest {
  setup: string;
  universe: string;
  lastSession: string;
  index: Record<string, { cagr: number }>;
  filters: Record<string, {
    pace: string; cagr: number; againstIndex: LabRelative; controls: number; controlShare: number | null;
    flaggedOnly: { cagr: number }; readMembers: { cagr: number }; flaggedAgainstRead: LabRelative;
    meanFlagged: number; meanRead: number; meanWeightLeftOut: number; pays: boolean;
  }>;
}

/** The lab's test of the quality score (quality_tilt.py, one file per universe). */
export interface LabTiltTest {
  setup: string;
  universe: string;
  lastSession: string;
  index: { cagr: number };
  accounts: Record<string, { cagr: number; againstIndex: LabRelative; trackingError: number; controls: number; controlShare: number | null; pays: boolean }>;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const UNIVERSES: readonly DeskProfileUniverse[] = ["sp500", "r1000"];

function figure(value: unknown, where: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`Company profile: ${where} is not a figure`);
  return value;
}

function figureOrNull(value: unknown, where: string): number | null {
  return value === null || value === undefined ? null : figure(value, where);
}

function flagReading(value: LabFlag | undefined, where: string): DeskProfileFlagReading {
  if (!value || !(value.flagged === null || typeof value.flagged === "boolean")) throw new Error(`Company profile: ${where} has no reading`);
  const read = figureOrNull(value.value, where);
  if ((read === null) !== (value.flagged === null)) throw new Error(`Company profile: ${where} is flagged without a value or valued without a flag`);
  return { value: read, flagged: value.flagged, place: figureOrNull(value.place, `${where} place`) };
}

function quality(value: LabCompanyProfiles["companies"][number]["quality"], where: string): DeskProfileQuality | null {
  if (!value) return null;
  const score = figure(value.score, `${where} score`);
  if (score <= 0 || score > 1 || !Number.isInteger(value.of) || !Number.isInteger(value.place) || value.place < 1 || value.place > value.of) throw new Error(`Company profile: ${where} has no place in its sector`);
  const parts = Object.fromEntries(DESK_QUALITY_PARTS.map((part) => {
    const found = value.parts?.[part];
    const rank = figure(found?.rank, `${where} ${part} rank`);
    if (rank <= 0 || rank > 1) throw new Error(`Company profile: ${where} ${part} rank is outside 0 to 1`);
    return [part, { value: figure(found?.value, `${where} ${part}`), rank }];
  })) as DeskProfileQuality["parts"];
  return { score, place: value.place, of: value.of, parts };
}

function flagNames(values: unknown, where: string): DeskProfileFlag[] {
  if (!Array.isArray(values) || values.some((name) => !(DESK_PROFILE_FLAGS as readonly string[]).includes(name as string))) throw new Error(`Company profile: ${where} names an unknown flag`);
  return values as DeskProfileFlag[];
}

function partNames(values: unknown, where: string): DeskQualityPart[] {
  if (!Array.isArray(values) || values.some((name) => !(DESK_QUALITY_PARTS as readonly string[]).includes(name as string))) throw new Error(`Company profile: ${where} names an unknown quality reading`);
  return values as DeskQualityPart[];
}

function flagTest(lab: LabAvoidTest, universe: DeskProfileUniverse, name: string): DeskProfileFlagTest {
  const where = `test ${COMPANY_PROFILE_FLAG_SETUP} ${universe} ${name}`;
  const row = lab.filters?.[name];
  const index = row ? lab.index?.[row.pace] : undefined;
  if (!row || !index) throw new Error(`Company profile: ${where} is missing`);
  if (!Number.isInteger(row.controls) || row.controls <= 0 || typeof row.pays !== "boolean") throw new Error(`Company profile: ${where} has no controls`);
  return {
    universe, to: lab.lastSession, cagr: figure(row.cagr, where), indexCagr: figure(index.cagr, `${where} index`),
    excessPerYear: figure(row.againstIndex?.excessPerYear, where), t: figure(row.againstIndex?.t, where),
    controls: row.controls, controlShare: figure(row.controlShare, `${where} controls`),
    flaggedCagr: figure(row.flaggedOnly?.cagr, where), readCagr: figure(row.readMembers?.cagr, where),
    flaggedExcessPerYear: figure(row.flaggedAgainstRead?.excessPerYear, where), flaggedT: figure(row.flaggedAgainstRead?.t, where),
    meanFlagged: figure(row.meanFlagged, where), meanRead: figure(row.meanRead, where), meanWeightLeftOut: figure(row.meanWeightLeftOut, where), pays: row.pays,
  };
}

function tiltTest(lab: LabTiltTest, universe: DeskProfileUniverse, account: "band" | "half"): DeskProfileTiltTest {
  const where = `test ${COMPANY_PROFILE_TILT_SETUP} ${universe} ${account}`;
  const row = lab.accounts?.[account];
  if (!row || !Number.isInteger(row.controls) || row.controls <= 0 || typeof row.pays !== "boolean") throw new Error(`Company profile: ${where} is missing`);
  return {
    universe, account, to: lab.lastSession, cagr: figure(row.cagr, where), indexCagr: figure(lab.index?.cagr, `${where} index`),
    excessPerYear: figure(row.againstIndex?.excessPerYear, where), t: figure(row.againstIndex?.t, where), trackingError: figure(row.trackingError, where),
    controls: row.controls, controlShare: figure(row.controlShare, `${where} controls`), pays: row.pays,
  };
}

export interface LabProfileTests {
  avoid: Partial<Record<DeskProfileUniverse, LabAvoidTest>>;
  tilt: Partial<Record<DeskProfileUniverse, LabTiltTest>>;
}

/** The tests' results the cards quote; every universe's file must be of the expected set-up and name its universe. */
export function profileTests(lab: LabProfileTests): DeskCompanyProfiles["tests"] {
  for (const universe of UNIVERSES) {
    const avoid = lab.avoid[universe];
    const tilt = lab.tilt[universe];
    if (!avoid || avoid.setup !== COMPANY_PROFILE_FLAG_SETUP || (avoid.universe ?? "sp500") !== universe || !DAY.test(avoid.lastSession ?? "")) throw new Error(`Company profile: no ${COMPANY_PROFILE_FLAG_SETUP} test of ${universe}`);
    if (!tilt || tilt.setup !== COMPANY_PROFILE_TILT_SETUP || tilt.universe !== universe || !DAY.test(tilt.lastSession ?? "")) throw new Error(`Company profile: no ${COMPANY_PROFILE_TILT_SETUP} test of ${universe}`);
  }
  const each = (name: string) => UNIVERSES.map((universe) => flagTest(lab.avoid[universe]!, universe, name));
  return {
    from: COMPANY_PROFILE_TESTS_FROM,
    flags: Object.fromEntries(DESK_PROFILE_FLAGS.map((flag) => [flag, each(flag)])) as Record<DeskProfileFlag, DeskProfileFlagTest[]>,
    two: each("two"),
    tilt: UNIVERSES.flatMap((universe) => (["band", "half"] as const).map((account) => tiltTest(lab.tilt[universe]!, universe, account))),
  };
}

/** The desk file from the lab's readings and tests; throws on any defect. `source` is the lab folder, kept for the record. */
export function deskCompanyProfiles(lab: LabCompanyProfiles, tests: LabProfileTests, source: string, builtAt: string): DeskCompanyProfiles {
  if (lab.schemaVersion !== 1 || lab.rule !== COMPANY_PROFILE_RULE) throw new Error(`Company profile: rule ${String(lab.rule)} (schema ${String(lab.schemaVersion)}) is not ${COMPANY_PROFILE_RULE}`);
  if (lab.checks?.failures?.length) throw new Error(`Company profile: the build's checks failed: ${lab.checks.failures.join("; ")}`);
  if (!Array.isArray(lab.companies) || lab.companies.length < COMPANY_PROFILE_MIN_COMPANIES) throw new Error(`Company profile: ${lab.companies?.length ?? 0} companies, fewer than ${COMPANY_PROFILE_MIN_COMPANIES}`);
  if (!DAY.test(lab.asOf ?? "") || !Array.isArray(lab.days) || lab.days.some((day) => !DAY.test(day)) || lab.days.at(-1) !== lab.asOf) throw new Error("Company profile: the days do not end at the reading's session");
  const seen = new Set<number>();
  const companies: DeskProfileRow[] = lab.companies.map((row) => {
    const where = `company ${String(row.cik)}`;
    if (!Number.isInteger(row.cik) || row.cik <= 0 || seen.has(row.cik)) throw new Error(`Company profile: ${where} is missing or repeated`);
    seen.add(row.cik);
    if (!DAY.test(row.quarterEnd ?? "") || typeof row.financial !== "boolean") throw new Error(`Company profile: ${where} has no quarter`);
    const history: DeskProfileHistoryRow[] = (row.history ?? []).map((item) => {
      if (!DAY.test(item.day ?? "") || !DAY.test(item.quarterEnd ?? "")) throw new Error(`Company profile: ${where} has a history row without a day`);
      return {
        day: item.day, quarterEnd: item.quarterEnd, mscore: figureOrNull(item.mscore, `${where} history score`),
        flags: flagNames(item.flags, `${where} history`), read: flagNames(item.read, `${where} history`), score: figureOrNull(item.score, `${where} history quality`),
      };
    });
    return {
      cik: row.cik, sector: row.sector ?? null, financial: row.financial, quarterEnd: row.quarterEnd,
      flags: Object.fromEntries(DESK_PROFILE_FLAGS.map((flag) => [flag, flagReading(row.flags?.[flag], `${where} ${flag}`)])) as DeskProfileRow["flags"],
      mParts: row.mParts ? Object.fromEntries(DESK_MSCORE_PARTS.map((part) => [part, figureOrNull(row.mParts?.[part], `${where} ${part}`)])) : null,
      quality: quality(row.quality, where), qualityMissing: partNames(row.qualityMissing ?? [], where), history,
    };
  });
  const cuts = Object.fromEntries(DESK_PROFILE_FLAGS.map((flag) => {
    const value = lab.cuts?.[flag];
    if (!value || !Number.isInteger(value.read) || !Number.isInteger(value.flagged) || value.flagged > value.read) throw new Error(`Company profile: no counts for ${flag}`);
    return [flag, { read: value.read, flagged: value.flagged, cut: figureOrNull(value.cut, `${flag} cut`) }];
  })) as DeskCompanyProfiles["cuts"];
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, builtAt, measuredAt: lab.builtAt, rule: lab.rule, source, asOf: lab.asOf, days: lab.days,
    mFlag: figure(lab.mFlag, "the score's flag level"), cuts, scored: figure(lab.scored, "the scored count"), tests: profileTests(tests),
    companies: companies.sort((a, b) => a.cik - b.cik),
  };
}

/** The file's levels and its tests' results, for a page that shows no company. */
export function profileFileTests(file: DeskCompanyProfiles | null): DeskProfileTests | null {
  return file ? { measuredAt: file.measuredAt, rule: file.rule, asOf: file.asOf, mFlag: file.mFlag, cuts: file.cuts, scored: file.scored, tests: file.tests } : null;
}

/** One company's row of the desk file with what it is read against; null when the company has no reading. */
export function companyProfile(file: DeskCompanyProfiles | null, cik: number): DeskCompanyProfile | null {
  const row = file?.companies.find((item) => item.cik === cik);
  if (!file || !row) return null;
  return { measuredAt: file.measuredAt, rule: file.rule, asOf: file.asOf, mFlag: file.mFlag, cuts: file.cuts, scored: file.scored, tests: file.tests, row };
}
