/**
 * A list of companies read as one portfolio (the Portfolio page): its weights, how concentrated it is, its sectors
 * against a comparison list, the red flags it holds, its estimated credit and its move with the four macro series. Descriptions of a list at
 * today's prices: nothing here is a forecast or a signal, and no figure is formed from a figure that is absent.
 *
 * Weights follow the owner's rule for every simulated account (2026-11-30; the lab's harness.py): each company at its
 * size (market value), no company above 10% of the whole, the excess spread over the rest in proportion. A list too
 * short for the cap (fewer than ten companies) leaves part of the whole uninvested: that part is cash, as in the
 * harness, where it earns the bill rate.
 */
import { DESK_MACRO_CHANNELS, DESK_PROFILE_FLAGS, type DeskAnalysisRow, type DeskDebtSummaryRow, type DeskMacroChannel, type DeskMacroReactionRow, type DeskProfileFlag } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { scaledReaction } from "./macro-reaction";

export const PORTFOLIO_CAP = 0.1;
export const PORTFOLIO_WEIGHTINGS = ["capped", "size", "equal", "typed"] as const;
export type PortfolioWeighting = typeof PORTFOLIO_WEIGHTINGS[number];

export interface PortfolioLine {
  company: DeskCompany;
  weight: number;
}

export interface Portfolio {
  lines: PortfolioLine[];
  /** The part of the whole the 10% cap leaves uninvested; 0 under every other weighting. */
  cash: number;
  /** Companies of the list that could not be weighted (no market value on record under size weights). */
  left: DeskCompany[];
}

/**
 * Shares of a whole with none above the cap: a share above it is cut to the cap and the excess spread over the shares
 * below it in proportion, until none is above. With no share left below the cap the excess stays out (cash).
 */
export function capWeights(values: number[], cap = PORTFOLIO_CAP): number[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (!(total > 0)) return values.map(() => 0);
  const weights = values.map((value) => value / total);
  for (let round = 0; round < 100; round++) {
    const over = weights.map((weight) => weight > cap + 1e-12);
    if (!over.some(Boolean)) break;
    const excess = weights.reduce((sum, weight, index) => sum + (over[index] ? weight - cap : 0), 0);
    const free = weights.map((weight, index) => !over[index] && weight < cap);
    const room = weights.reduce((sum, weight, index) => sum + (free[index] ? weight : 0), 0);
    for (let index = 0; index < weights.length; index++) {
      if (over[index]) weights[index] = cap;
      else if (free[index] && room > 0) weights[index] += (excess * weights[index]) / room;
    }
    if (!(room > 0)) break;
  }
  return weights;
}

/**
 * The list weighed. "capped" and "size" need a market value above zero (a company without one is `left`); "typed"
 * takes the reader's own amounts in their proportions and falls back to equal shares where no amount is given at all.
 */
export function weigh(companies: DeskCompany[], weighting: PortfolioWeighting, typed?: Map<number, number>): Portfolio {
  const unique = [...new Map(companies.map((company) => [company.cik, company])).values()];
  if (weighting === "equal" || (weighting === "typed" && !typed?.size)) {
    return { lines: sorted(unique.map((company) => ({ company, weight: 1 / unique.length }))), cash: 0, left: [] };
  }
  const amount = (company: DeskCompany) => (weighting === "typed" ? typed?.get(company.cik) ?? null : company.marketCap);
  const held = unique.filter((company) => (amount(company) ?? 0) > 0);
  const left = unique.filter((company) => !((amount(company) ?? 0) > 0));
  const amounts = held.map((company) => amount(company)!);
  const total = amounts.reduce((sum, value) => sum + value, 0);
  const weights = weighting === "capped" ? capWeights(amounts) : amounts.map((value) => value / total);
  const lines = sorted(held.map((company, index) => ({ company, weight: weights[index] })));
  const out = weighting === "capped" && lines.length ? 1 - lines.reduce((sum, line) => sum + line.weight, 0) : 0;
  return { lines, cash: out > 1e-9 ? out : 0, left };
}

/** Largest weight first; at one weight (equal shares, or several companies at the cap) the larger company first. */
const sorted = (lines: PortfolioLine[]) => lines.sort((a, b) => b.weight - a.weight || (b.company.marketCap ?? 0) - (a.company.marketCap ?? 0) || a.company.ticker.localeCompare(b.company.ticker));

const plain = (ticker: string) => ticker.toUpperCase().replace(/[.\-/ ]/g, "");

/** A company by a ticker as a reader types it: either of its tickers, in any case, with or without a class separator. */
export function tickerIndex(companies: DeskCompany[]): (ticker: string) => DeskCompany | undefined {
  const byTicker = new Map<string, DeskCompany>();
  for (const company of companies) {
    for (const ticker of [company.ticker, company.registryTicker]) if (ticker && !byTicker.has(plain(ticker))) byTicker.set(plain(ticker), company);
  }
  return (ticker) => byTicker.get(plain(ticker));
}

/**
 * The reader's typed list: tickers, each with an optional amount (dollars held or a weight; only the proportions
 * count). Entries stand on their own lines or are separated by commas or semicolons; tickers without amounts may also
 * stand in a row with spaces between them. A line "JPM, 10" is a ticker and its amount. A ticker typed twice has its
 * amounts added. `amounts` is true when every company found has one.
 */
export function parseHoldings(text: string, companies: DeskCompany[]): { held: { company: DeskCompany; amount: number | null }[]; unknown: string[]; amounts: boolean } {
  const find = tickerIndex(companies);
  // a ticker and its amount: "JPM 10", "JPM, 10", "JPM: $1,250.50", "JPM = 12%"
  const pair = /^\s*([A-Za-z][A-Za-z.\-/]*)\s*[\s,:=]\s*\$?\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*%?\s*$/;
  const entries: { ticker: string; amount: number | null }[] = [];
  const unknown: string[] = [];
  const amountOf = (digits: string) => {
    const value = Number(digits.replaceAll(",", ""));
    return Number.isFinite(value) && value > 0 ? value : null;
  };
  for (const line of text.split(/\r?\n/)) {
    const whole = pair.exec(line);
    if (whole) {
      entries.push({ ticker: whole[1], amount: amountOf(whole[2]) });
      continue;
    }
    for (const part of line.split(/[,;]/)) {
      const one = pair.exec(part);
      if (one) {
        entries.push({ ticker: one[1], amount: amountOf(one[2]) });
        continue;
      }
      for (const word of part.split(/\s+/).filter(Boolean)) {
        if (/^[A-Za-z][A-Za-z.\-/]*$/.test(word)) entries.push({ ticker: word, amount: null });
        else unknown.push(word);
      }
    }
  }
  const found = new Map<number, { company: DeskCompany; amount: number | null }>();
  for (const entry of entries) {
    const company = find(entry.ticker);
    if (!company) {
      if (!unknown.includes(entry.ticker.toUpperCase())) unknown.push(entry.ticker.toUpperCase());
      continue;
    }
    const before = found.get(company.cik);
    found.set(company.cik, { company, amount: before ? (before.amount === null || entry.amount === null ? before.amount ?? entry.amount : before.amount + entry.amount) : entry.amount });
  }
  const held = [...found.values()];
  return { held, unknown, amounts: held.length > 0 && held.every((row) => row.amount !== null) };
}

export interface Concentration {
  names: number;
  largest: PortfolioLine | null;
  five: number;
  ten: number;
  /** One over the sum of the squared weights of the invested part, taken as a whole: the number of equal holdings that would be as concentrated. */
  effective: number | null;
}

export function concentration(portfolio: Portfolio): Concentration {
  const lines = portfolio.lines;
  const invested = lines.reduce((sum, line) => sum + line.weight, 0);
  const squares = lines.reduce((sum, line) => sum + (line.weight / invested) ** 2, 0);
  const top = (count: number) => lines.slice(0, count).reduce((sum, line) => sum + line.weight, 0);
  return { names: lines.length, largest: lines[0] ?? null, five: top(5), ten: top(10), effective: invested > 0 && squares > 0 ? 1 / squares : null };
}

export const NO_SECTOR = "No sector on record";

export interface SectorRow {
  sector: string;
  weight: number;
  against: number;
}

/** Each sector's share of the list and of the comparison list, the list's largest first; cash is in neither. */
export function sectorSplit(portfolio: Portfolio, against: Portfolio): SectorRow[] {
  const sum = (lines: PortfolioLine[]) => {
    const out = new Map<string, number>();
    for (const line of lines) out.set(line.company.sector ?? NO_SECTOR, (out.get(line.company.sector ?? NO_SECTOR) ?? 0) + line.weight);
    return out;
  };
  const mine = sum(portfolio.lines), theirs = sum(against.lines);
  return [...new Set([...mine.keys(), ...theirs.keys()])]
    .map((sector) => ({ sector, weight: mine.get(sector) ?? 0, against: theirs.get(sector) ?? 0 }))
    .sort((a, b) => b.weight - a.weight || b.against - a.against || a.sector.localeCompare(b.sector));
}

/**
 * Active share (Cremers and Petajisto): half the sum of the absolute differences between the list's weights and the
 * comparison list's, cash counted as a holding the comparison list does not have. 0 = the same list at the same
 * weights, 1 = nothing in common.
 */
export function activeShare(portfolio: Portfolio, against: Portfolio): number {
  const theirs = new Map(against.lines.map((line) => [line.company.cik, line.weight]));
  const mine = new Map(portfolio.lines.map((line) => [line.company.cik, line.weight]));
  let sum = Math.abs(portfolio.cash - against.cash);
  for (const cik of new Set([...mine.keys(), ...theirs.keys()])) sum += Math.abs((mine.get(cik) ?? 0) - (theirs.get(cik) ?? 0));
  return sum / 2;
}

export interface FlagHeld {
  flag: DeskProfileFlag;
  /** Weight of the list in companies with the flag raised, and in companies the flag is read for. */
  raised: number;
  read: number;
  holders: PortfolioLine[];
}

/** The red flags of the company pages (lab rule qf1, the Screener's analysis file), by the weight that holds them. */
export function flagsHeld(portfolio: Portfolio, rows: Map<number, DeskAnalysisRow>): FlagHeld[] {
  return DESK_PROFILE_FLAGS.map((flag) => {
    const holders = portfolio.lines.filter((line) => rows.get(line.company.cik)?.flags?.raised.includes(flag));
    const read = portfolio.lines.filter((line) => rows.get(line.company.cik)?.flags?.read.includes(flag));
    return { flag, raised: holders.reduce((sum, line) => sum + line.weight, 0), read: read.reduce((sum, line) => sum + line.weight, 0), holders };
  });
}

/** Weight of the list in companies with at least one flag raised, and the weight any flag is read for. */
export function flaggedWeight(portfolio: Portfolio, rows: Map<number, DeskAnalysisRow>): { raised: number; read: number } {
  let raised = 0, read = 0;
  for (const line of portfolio.lines) {
    const flags = rows.get(line.company.cik)?.flags;
    if (!flags?.read.length) continue;
    read += line.weight;
    if (flags.raised.length) raised += line.weight;
  }
  return { raised, read };
}

/** The letter grades of the estimated ratings (rule rf1), highest first, and the rows of the holdings without one. */
export const CREDIT_GRADES = ["AAA", "AA", "A", "BBB", "BB", "B", "CCC and lower"] as const;
export const CREDIT_NOT_RATED = { finance: "Financials and real estate", unread: "No rating formed" } as const;
/** A refinancing that adds more than this share of operating income a year is counted as heavy. */
export const HEAVY_REFINANCING = 0.05;

export interface CreditRow {
  key: string;
  label: string;
  weight: number;
  against: number;
}

/**
 * The weight of the list and of the comparison list in each letter grade of the estimated rating, then in financial and
 * real estate companies (no rating is formed for them) and in the other companies without one. Cash is not a row.
 */
export function creditSplit(portfolio: Portfolio, against: Portfolio, credit: Map<number, DeskDebtSummaryRow>): CreditRow[] {
  const keyOf = (company: DeskCompany) => {
    const grade = credit.get(company.cik)?.grade;
    if (grade) return grade;
    return company.sector === "Financials" || company.sector === "Real Estate" ? "finance" : "unread";
  };
  const sum = (list: Portfolio) => {
    const out = new Map<string, number>();
    for (const line of list.lines) out.set(keyOf(line.company), (out.get(keyOf(line.company)) ?? 0) + line.weight);
    return out;
  };
  const mine = sum(portfolio), theirs = sum(against);
  return [...CREDIT_GRADES.map((grade) => ({ key: grade, label: grade })), { key: "finance", label: CREDIT_NOT_RATED.finance }, { key: "unread", label: CREDIT_NOT_RATED.unread }]
    .map((row) => ({ ...row, weight: mine.get(row.key) ?? 0, against: theirs.get(row.key) ?? 0 }));
}

/** The weight in companies with an estimated rating below BBB, and in those whose refinancing adds more than HEAVY_REFINANCING of operating income; each with the weight read. */
export function creditStrain(portfolio: Portfolio, credit: Map<number, DeskDebtSummaryRow>): { speculative: number; rated: number; heavy: number; refinancingRead: number } {
  let speculative = 0, rated = 0, heavy = 0, refinancingRead = 0;
  for (const line of portfolio.lines) {
    const row = credit.get(line.company.cik);
    if (row?.speculative != null) {
      rated += line.weight;
      if (row.speculative) speculative += line.weight;
    }
    if (row?.share != null) {
      refinancingRead += line.weight;
      if (row.share > HEAVY_REFINANCING) heavy += line.weight;
    }
  }
  return { speculative, rated, heavy, refinancingRead };
}

/** The part of the whole that is in companies: 1 less the cash. */
export const investedShare = (portfolio: Portfolio) => portfolio.lines.reduce((sum, line) => sum + line.weight, 0);

export interface Mean {
  /** Null when no holding has the figure. */
  value: number | null;
  /** The share of the invested part the figure was read for. */
  read: number;
}

/** A weighted mean over the holdings that have the figure, with the share of the invested part it was read for. */
export function weightedMean(portfolio: Portfolio, figure: (company: DeskCompany) => number | null | undefined): Mean {
  let read = 0, sum = 0;
  for (const line of portfolio.lines) {
    const value = figure(line.company);
    if (value === null || value === undefined || !Number.isFinite(value)) continue;
    read += line.weight;
    sum += line.weight * value;
  }
  const invested = investedShare(portfolio);
  return { value: read > 0 ? sum / read : null, read: invested > 0 ? read / invested : 0 };
}

/**
 * A figure of the whole portfolio from its holdings' figures: the weighted mean over the holdings read, taken for the
 * whole invested part, with cash counted as zero (cash has no beta and does not move with the series).
 */
export function ofTheWhole(portfolio: Portfolio, figure: (company: DeskCompany) => number | null | undefined): Mean {
  const mean = weightedMean(portfolio, figure);
  return { value: mean.value === null ? null : mean.value * investedShare(portfolio), read: mean.read };
}

/**
 * The portfolio's move with each series (set-up m1): the weighted mean of its companies' whole moves for the series'
 * round move, the market's own part included, over the holdings that have a measurement, taken for the whole invested
 * part; cash does not move. A description of how these shares moved on such days over three years, in a straight line
 * from daily slopes.
 */
export function macroStress(portfolio: Portfolio, reactions: Map<number, DeskMacroReactionRow>): Record<DeskMacroChannel, Mean> {
  const out = {} as Record<DeskMacroChannel, Mean>;
  for (const channel of DESK_MACRO_CHANNELS) {
    out[channel] = ofTheWhole(portfolio, (company) => {
      const reaction = reactions.get(company.cik)?.whole?.[channel];
      return reaction ? scaledReaction(channel, reaction) : null;
    });
  }
  return out;
}
