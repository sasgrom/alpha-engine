/**
 * The desk's file of set-up al1, analysts and the price by sector, made from the lab's study (alpha-engine-lab
 * src/engine2/consensus/analyst_lag.py; docs/findings-analyst-lag-2026-12-11.md). The lab's file is checked, not
 * trusted: another set-up, too few companies or sectors, or a figure that is not a number is refused, so the desk keeps
 * the file it has.
 */
import { DESK_COMPANY_SCHEMA_VERSION, type DeskAnalystLag, type DeskAnalystLagCorrelation, type DeskAnalystLagLead, type DeskAnalystLagQuarter, type DeskAnalystLagSector, type DeskAnalystLagTest } from "../../contracts/desk-company";

export const ANALYST_LAG_SETUP = "al1";
/** Fewer companies or sectors than these is a broken study (the S&P archive alone holds about 420 companies in 11 sectors). */
export const ANALYST_LAG_MIN_COMPANIES = 300;
export const ANALYST_LAG_MIN_SECTORS = 10;

type LabCorrelation = { mean: number | null; t: number | null; quarters: number; releases: number };
type LabTest = Record<"x63" | "x126" | "x252" | "beyondHabit", LabCorrelation>;
type LabLead = { profile: Array<{ k: number; rho: number | null; pairs: number }>; lead: number | null; band: [number, number] | null; draws: number };

export interface LabAnalystLag {
  setUp: string;
  builtAt: string;
  window: [string, string];
  primary: string;
  pass: { mean: number; t: number };
  all: { mean: number | null; t: number | null; quarters: number };
  companies: number;
  releases: number;
  sectors: Array<{
    sector: string; companies: number; releases: number;
    l2: LabTest & { x126: LabCorrelation & { pass: boolean } };
    inTime: { rho: number | null; quarters: number };
    l1: { consensus: LabLead; reported: LabLead };
    series: DeskAnalystLagQuarter[];
    industries: Array<{ industry: string; companies: number; releases: number; l2: LabTest }>;
  }>;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const QUARTER = /^\d{4}-Q[1-4]$/;
const count = (value: unknown) => Number.isInteger(value) && (value as number) >= 0;
const figure = (value: unknown) => value === null || (typeof value === "number" && Number.isFinite(value));

function correlation(value: LabCorrelation | undefined, where: string): DeskAnalystLagCorrelation {
  if (!value || !figure(value.mean) || !figure(value.t) || !count(value.quarters) || !count(value.releases)) throw new Error(`Analyst lag: ${where} is not a figure`);
  if (value.mean !== null && Math.abs(value.mean) > 1) throw new Error(`Analyst lag: ${where} is not a correlation`);
  return { mean: value.mean, t: value.t, quarters: value.quarters, releases: value.releases };
}

function test(value: LabTest | undefined, where: string): DeskAnalystLagTest {
  return {
    x63: correlation(value?.x63, `${where} three months`), x126: correlation(value?.x126, `${where} six months`),
    x252: correlation(value?.x252, `${where} twelve months`), beyondHabit: correlation(value?.beyondHabit, `${where} beyond the habit`),
  };
}

function lead(value: LabLead | undefined, where: string): DeskAnalystLagLead {
  if (!value || !Array.isArray(value.profile) || !value.profile.length) throw new Error(`Analyst lag: ${where} has no lead profile`);
  const profile = value.profile.map((point) => {
    if (!Number.isInteger(point.k) || !figure(point.rho) || !count(point.pairs) || (point.rho !== null && Math.abs(point.rho) > 1)) throw new Error(`Analyst lag: ${where} lag ${String(point.k)} is not a figure`);
    return { k: point.k, rho: point.rho, pairs: point.pairs };
  });
  const lags = new Set(profile.map((point) => point.k));
  if (value.lead !== null && !lags.has(value.lead)) throw new Error(`Analyst lag: ${where} leads by a lag it did not measure`);
  if (value.band !== null && !(Array.isArray(value.band) && value.band.length === 2 && value.band.every((k) => lags.has(k)) && value.band[0] <= value.band[1])) throw new Error(`Analyst lag: ${where} has no band`);
  return { profile, lead: value.lead, band: value.band };
}

function quarter(value: DeskAnalystLagQuarter, where: string): DeskAnalystLagQuarter {
  if (!QUARTER.test(value.quarter ?? "") || !count(value.releases) || ![value.price12, value.consensusGrowth, value.reportedGrowth, value.medianSue].every(figure)) throw new Error(`Analyst lag: ${where} ${String(value.quarter)} is not a figure`);
  return { quarter: value.quarter, price12: value.price12, consensusGrowth: value.consensusGrowth, reportedGrowth: value.reportedGrowth, medianSue: value.medianSue, releases: value.releases };
}

/** The desk file from the lab's study; throws on any defect. */
export function deskAnalystLag(lab: LabAnalystLag, builtAt: string): DeskAnalystLag {
  if (lab.setUp !== ANALYST_LAG_SETUP || lab.primary !== "x126") throw new Error(`Analyst lag: set-up ${String(lab.setUp)} is not ${ANALYST_LAG_SETUP}`);
  if (!Array.isArray(lab.window) || !lab.window.every((day) => DAY.test(day)) || lab.window[0] > lab.window[1]) throw new Error("Analyst lag: the window is not two days");
  if (!count(lab.companies) || lab.companies < ANALYST_LAG_MIN_COMPANIES || !count(lab.releases)) throw new Error(`Analyst lag: ${String(lab.companies)} companies, fewer than ${ANALYST_LAG_MIN_COMPANIES}`);
  if (!Array.isArray(lab.sectors) || lab.sectors.length < ANALYST_LAG_MIN_SECTORS) throw new Error(`Analyst lag: ${lab.sectors?.length ?? 0} sectors, fewer than ${ANALYST_LAG_MIN_SECTORS}`);
  if (!Number.isFinite(lab.pass?.mean) || !Number.isFinite(lab.pass?.t)) throw new Error("Analyst lag: no bar");
  const seen = new Set<string>();
  const sectors: DeskAnalystLagSector[] = lab.sectors.map((row) => {
    const where = `sector ${String(row.sector)}`;
    if (!row.sector || seen.has(row.sector) || !count(row.companies) || !count(row.releases)) throw new Error(`Analyst lag: ${where} is missing or repeated`);
    seen.add(row.sector);
    const measured = test(row.l2, where);
    const six = measured.x126;
    const pass = six.mean !== null && six.t !== null && six.mean >= lab.pass.mean && six.t >= lab.pass.t;
    if (pass !== Boolean(row.l2.x126.pass)) throw new Error(`Analyst lag: ${where}'s pass mark does not follow from its figures`);
    if (!figure(row.inTime?.rho) || !count(row.inTime?.quarters)) throw new Error(`Analyst lag: ${where} has no reading in time`);
    return {
      sector: row.sector, companies: row.companies, releases: row.releases, test: measured, pass,
      inTime: { rho: row.inTime.rho, quarters: row.inTime.quarters },
      lead: { consensus: lead(row.l1?.consensus, `${where} consensus`), reported: lead(row.l1?.reported, `${where} reported`) },
      series: (row.series ?? []).map((point) => quarter(point, where)),
      industries: (row.industries ?? []).map((industry) => {
        if (!industry.industry || !count(industry.companies) || !count(industry.releases)) throw new Error(`Analyst lag: an industry of ${where} is missing`);
        return { industry: industry.industry, companies: industry.companies, releases: industry.releases, test: test(industry.l2, `${where} ${industry.industry}`) };
      }),
    };
  });
  if (!figure(lab.all?.mean) || !figure(lab.all?.t) || !count(lab.all?.quarters)) throw new Error("Analyst lag: no figure for all sectors");
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, setUp: ANALYST_LAG_SETUP, measuredAt: lab.builtAt, builtAt,
    window: [lab.window[0], lab.window[1]], bar: { mean: lab.pass.mean, t: lab.pass.t },
    companies: lab.companies, releases: lab.releases, all: { mean: lab.all.mean, t: lab.all.t, quarters: lab.all.quarters },
    sectors,
  };
}
