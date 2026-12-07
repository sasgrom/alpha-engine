/**
 * The desk's file of measured share reactions to rates, oil, the dollar and credit spreads, made from the lab's
 * measurement (alpha-engine-lab src/research/macro/macro_reaction.py, set-up m1). The lab's file is checked, not
 * trusted: a file of another set-up, with failed checks, too few companies or a figure that is not a number is refused,
 * so the desk keeps the file it has.
 */
import { DESK_COMPANY_SCHEMA_VERSION, DESK_MACRO_CHANNELS, type DeskCompanyMacroReaction, type DeskMacroChannel, type DeskMacroMarket, type DeskMacroReaction, type DeskMacroReactionRow, type DeskMacroReactions, type DeskMacroThree } from "../../contracts/desk-company";

export const MACRO_REACTIONS_SETUP = "m1";
/** Fewer fitted companies than this is a broken measurement (the panel prices about 1,200). */
export const MACRO_REACTIONS_MIN_COMPANIES = 1000;

type LabReaction = { b: number; t: number | null };
type LabWindow = { from: string; to: string; sessions: number };
type LabCount = { fitted: number; beyond2: number; chance: number };
type LabThree = { n: number; rates: LabReaction; oil: LabReaction; usd: LabReaction };

export interface LabMacroReactions {
  schemaVersion: number;
  setup: string;
  builtAt: string;
  window: LabWindow;
  earlier: LabWindow;
  series: Record<string, { id: string; last: string }>;
  counts: Record<string, LabCount> & { earlier: Record<string, LabCount & { bothBeyond2: number; sameSign: number }> };
  checks: { failures: string[] };
  /** SPY on the four series alone (the lab's addendum of 2026-12-07); a file without it is of the older code. */
  marketOwn?: LabThree & { r2: number; credit: LabReaction; withoutCredit: LabThree; earlier: LabThree | null };
  companies: Array<{
    cik: number; n: number; market: number; r2: number;
    rates: LabReaction; oil: LabReaction; usd: LabReaction & { leadT?: number }; credit: LabReaction;
    earlier: LabThree | null;
    /** The regression without the market term, on the same sessions. */
    whole?: { rates: LabReaction; oil: LabReaction; usd: LabReaction; credit: LabReaction };
  }>;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function reaction(value: LabReaction | undefined, where: string): DeskMacroReaction {
  if (!value || !Number.isFinite(value.b) || !(value.t === null || Number.isFinite(value.t))) throw new Error(`Macro reactions: ${where} is not a figure`);
  return { b: value.b, t: value.t };
}

function span(value: LabWindow | undefined, where: string): LabWindow {
  if (!value || !DAY.test(value.from) || !DAY.test(value.to) || value.from > value.to || !Number.isInteger(value.sessions) || value.sessions <= 0) throw new Error(`Macro reactions: ${where} is not a window`);
  return { from: value.from, to: value.to, sessions: value.sessions };
}

function three(value: LabThree | null | undefined, where: string): DeskMacroThree {
  if (!value || !Number.isInteger(value.n) || value.n <= 0) throw new Error(`Macro reactions: ${where} has no regression`);
  return { n: value.n, rates: reaction(value.rates, `${where} rates`), oil: reaction(value.oil, `${where} oil`), usd: reaction(value.usd, `${where} dollar`) };
}

function marketOwn(value: LabMacroReactions["marketOwn"]): DeskMacroMarket {
  if (!value) throw new Error("Macro reactions: the file holds no reading of the market itself (measured by older code)");
  if (!Number.isFinite(value.r2)) throw new Error("Macro reactions: the market itself has no regression");
  return {
    ...three(value, "the market"), r2: value.r2, credit: reaction(value.credit, "the market credit"),
    withoutCredit: three(value.withoutCredit, "the market without the spread"), earlier: value.earlier ? three(value.earlier, "the market earlier") : null,
  };
}

/** The desk file from the lab's measurement; throws on any defect. `source` is the lab folder, kept for the record. */
export function deskMacroReactions(lab: LabMacroReactions, source: string, builtAt: string): DeskMacroReactions {
  if (lab.schemaVersion !== 1 || lab.setup !== MACRO_REACTIONS_SETUP) throw new Error(`Macro reactions: set-up ${String(lab.setup)} (schema ${String(lab.schemaVersion)}) is not ${MACRO_REACTIONS_SETUP}`);
  if (lab.checks?.failures?.length) throw new Error(`Macro reactions: the measurement's checks failed: ${lab.checks.failures.join("; ")}`);
  if (!Array.isArray(lab.companies) || lab.companies.length < MACRO_REACTIONS_MIN_COMPANIES) throw new Error(`Macro reactions: ${lab.companies?.length ?? 0} companies, fewer than ${MACRO_REACTIONS_MIN_COMPANIES}`);
  const seen = new Set<number>();
  const companies: DeskMacroReactionRow[] = lab.companies.map((row) => {
    const where = `company ${String(row.cik)}`;
    if (!Number.isInteger(row.cik) || row.cik <= 0 || seen.has(row.cik)) throw new Error(`Macro reactions: ${where} is missing or repeated`);
    seen.add(row.cik);
    if (!Number.isInteger(row.n) || row.n <= 0 || !Number.isFinite(row.market) || !Number.isFinite(row.r2)) throw new Error(`Macro reactions: ${where} has no regression`);
    return {
      cik: row.cik, n: row.n, market: row.market, r2: row.r2,
      rates: reaction(row.rates, `${where} rates`), oil: reaction(row.oil, `${where} oil`), usd: reaction(row.usd, `${where} dollar`), credit: reaction(row.credit, `${where} credit`),
      earlier: row.earlier
        ? { n: row.earlier.n, rates: reaction(row.earlier.rates, `${where} earlier rates`), oil: reaction(row.earlier.oil, `${where} earlier oil`), usd: reaction(row.earlier.usd, `${where} earlier dollar`) }
        : null,
      whole: {
        rates: reaction(row.whole?.rates, `${where} whole rates`), oil: reaction(row.whole?.oil, `${where} whole oil`),
        usd: reaction(row.whole?.usd, `${where} whole dollar`), credit: reaction(row.whole?.credit, `${where} whole credit`),
      },
    };
  });
  const each = <T,>(pick: (channel: DeskMacroChannel) => T) => Object.fromEntries(DESK_MACRO_CHANNELS.map((channel) => [channel, pick(channel)])) as Record<DeskMacroChannel, T>;
  const count = (channel: DeskMacroChannel) => {
    const value = lab.counts?.[channel];
    if (!value || ![value.fitted, value.beyond2, value.chance].every(Number.isFinite)) throw new Error(`Macro reactions: no count for ${channel}`);
    return { fitted: value.fitted, beyond2: value.beyond2, chance: value.chance };
  };
  const series = (channel: DeskMacroChannel) => {
    const value = lab.series?.[channel];
    if (!value?.id || !DAY.test(value.last ?? "")) throw new Error(`Macro reactions: no series for ${channel}`);
    return { id: value.id, last: value.last };
  };
  const held = (channel: "rates" | "oil" | "usd") => {
    const value = lab.counts?.earlier?.[channel];
    if (!value || !Number.isInteger(value.bothBeyond2) || !Number.isInteger(value.sameSign) || value.sameSign > value.bothBeyond2) throw new Error(`Macro reactions: no stability count for ${channel}`);
    return { bothBeyond2: value.bothBeyond2, sameSign: value.sameSign };
  };
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, builtAt, measuredAt: lab.builtAt, setup: lab.setup, source,
    window: span(lab.window, "the window"), earlier: span(lab.earlier, "the earlier window"),
    series: each(series), counts: each(count), stability: { rates: held("rates"), oil: held("oil"), usd: held("usd") },
    market: marketOwn(lab.marketOwn),
    companies: companies.sort((a, b) => a.cik - b.cik),
  };
}

/** One company's row of the desk file with the windows it was read over; null when the company has no reading. */
export function companyMacroReaction(file: DeskMacroReactions | null, cik: number): DeskCompanyMacroReaction | null {
  const row = file?.companies.find((item) => item.cik === cik);
  return file && row ? { measuredAt: file.measuredAt, window: file.window, earlier: file.earlier, row, market: file.market } : null;
}

/** The moves the Macro page states the reactions for: the scenario view's smallest round shocks. */
export const MACRO_REACTION_MOVES: Record<DeskMacroChannel, number> = { rates: 0.005, oil: 0.1, usd: 0.025, credit: 0.005 };

/**
 * A reaction scaled in a straight line to a move given as the scenario view gives it (0.005 = 50 basis points of yield
 * or spread; 0.1 = +10% of oil or the dollar). Yield and spread slopes are per percentage point; oil and the dollar
 * were measured on log changes.
 */
export function macroReactionFor(channel: DeskMacroChannel, slope: number, move: number): number {
  return channel === "rates" || channel === "credit" ? slope * move * 100 : slope * Math.log(1 + move);
}
