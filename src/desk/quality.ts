/**
 * Buffett's quality rules on a company's own statements (owner, 2026-12-02): the eight tests of "Warren Buffett and
 * the Interpretation of Financial Statements" (Buffett and Clark) as a video summarized them, each year by year from
 * the desk's statements file. Figures are as first reported (the statements' first cells), so a year reads as it was
 * known then. Two changes from the book's wording, both said on the card:
 *   - the ten-year earnings rule is read on net income, not EPS: the statements keep per-share figures as each year
 *     reported them, so a split (Apple 4-for-1 in 2020) would read as a collapse;
 *   - the adjusted debt-to-equity adds back the buybacks of the years on record (at most ten), not all treasury stock.
 * The rules were written for businesses outside finance, energy, utilities and real estate.
 */
import type { DeskCompanyStatements, DeskStatementName } from "@contracts/desk-company";

export type QualityState = "pass" | "near" | "fail" | "none";

export interface QualityCell {
  value: number | null;
  state: QualityState;
}

export interface QualityRule {
  key: string;
  label: string;
  rule: string;
  /** How a value is written: a share of 1, a ratio, or years. */
  unit: "pct" | "ratio" | "years" | "usd";
  cells: QualityCell[];
  /** The latest year's state (for the ten-year earnings rule: the whole window's). */
  latest: QualityState;
}

export interface QualityView {
  years: { end: string; fy: number | null }[];
  rules: QualityRule[];
  passedLatest: number;
  ruled: number;
  /** The three the video stacked: net margin, long-term debt against earnings, overhead against gross profit. */
  stacked: { passed: number; of: number };
  earningsYears: number;
}

export const LESS_MEANINGFUL_SECTORS = new Set(["Financials", "Energy", "Utilities", "Real Estate"]);

function annual(data: DeskCompanyStatements, statement: DeskStatementName, code: string): Array<number | null> {
  const row = data.annual[statement]?.find((r) => r.code === code);
  return data.years.map((_, i) => row?.cells[i]?.value ?? null);
}

function yearEnd(data: DeskCompanyStatements, code: string): Array<number | null> {
  const row = data.statements.balance?.find((r) => r.code === code);
  return data.years.map((year) => row?.cells[year.quarter]?.value ?? null);
}

const ratio = (a: number | null, b: number | null) => (a === null || b === null || b === 0 ? null : a / b);

function judged(values: Array<number | null>, test: (value: number, i: number) => QualityState, unusable?: (i: number) => boolean): QualityCell[] {
  return values.map((value, i) => (unusable?.(i) ? { value: null, state: "fail" as const } : value === null ? { value: null, state: "none" as const } : { value, state: test(value, i) }));
}

export function qualityView(data: DeskCompanyStatements): QualityView {
  const revenue = annual(data, "income", "revenue"), gross = annual(data, "income", "grossProfit"), sga = annual(data, "income", "sga");
  const opinc = annual(data, "income", "opinc"), interest = annual(data, "income", "intexp"), netinc = annual(data, "income", "netinc");
  const capex = annual(data, "cashflow", "capex"), buybacks = annual(data, "cashflow", "buybacks");
  const liabilities = yearEnd(data, "totalLiabilities"), equity = yearEnd(data, "equity"), longDebt = yearEnd(data, "debtNonCurrent");
  const bought = buybacks.map((_, i) => buybacks.slice(0, i + 1).reduce<number>((sum, value) => sum + Math.abs(value ?? 0), 0));
  const loss = (i: number) => netinc[i] !== null && (netinc[i] as number) <= 0;

  const rules: Omit<QualityRule, "latest">[] = [
    { key: "gross", label: "Gross margin", rule: "40% or more", unit: "pct", cells: judged(revenue.map((r, i) => ratio(gross[i], r)), (v) => (v >= 0.4 ? "pass" : "fail")) },
    { key: "earnings", label: "Net income, ten years", rule: "a profit in 9 of 10 years, higher at the end", unit: "usd", cells: judged(netinc, (v) => (v > 0 ? "pass" : "fail")) },
    { key: "net", label: "Net margin", rule: "20% or more", unit: "pct", cells: judged(revenue.map((r, i) => ratio(netinc[i], r)), (v) => (v >= 0.2 ? "pass" : "fail")) },
    { key: "debt", label: "Debt to equity, adjusted", rule: "under 0.8 (liabilities over equity plus buybacks)", unit: "ratio",
      cells: judged(liabilities.map((l, i) => (l === null || equity[i] === null || (equity[i] as number) + bought[i] <= 0 ? null : l / ((equity[i] as number) + bought[i]))), (v) => (v < 0.8 ? "pass" : "fail")) },
    { key: "interest", label: "Interest against operating income", rule: "under 15%", unit: "pct",
      cells: judged(opinc.map((o, i) => (o === null || interest[i] === null ? null : o <= 0 ? -1 : (interest[i] as number) / o)), (v) => (v >= 0 && v < 0.15 ? "pass" : "fail")) },
    { key: "longDebt", label: "Long-term debt in years of earnings", rule: "4 years or less", unit: "years",
      // a year without a long-term debt figure is not known (banks do not report one), never zero debt
      cells: judged(longDebt.map((d, i) => (netinc[i] === null || d === null ? null : d / (netinc[i] as number))), (v) => (v <= 4 ? "pass" : "fail"), (i) => loss(i) && longDebt[i] !== null) },
    { key: "capex", label: "Capital spending against earnings", rule: "25% or less (50% is still good)", unit: "pct",
      cells: judged(capex.map((c, i) => (c === null || netinc[i] === null ? null : Math.abs(c) / (netinc[i] as number))), (v) => (v <= 0.25 ? "pass" : v <= 0.5 ? "near" : "fail"), loss) },
    { key: "sga", label: "Overhead (SG&A) against gross profit", rule: "under 30%", unit: "pct", cells: judged(sga.map((s, i) => ratio(s, gross[i])), (v) => (v < 0.3 ? "pass" : "fail")) },
  ];

  const known = netinc.filter((v): v is number => v !== null);
  const earningsState: QualityState = known.length < 5 ? "none"
    : known.filter((v) => v > 0).length >= Math.ceil(known.length * 0.9) && known[known.length - 1] > known[0] ? "pass" : "fail";
  const withLatest: QualityRule[] = rules.map((rule) => ({ ...rule, latest: rule.key === "earnings" ? earningsState : rule.cells.at(-1)?.state ?? "none" }));
  const ruled = withLatest.filter((rule) => rule.latest !== "none");
  const stackedKeys = ["net", "longDebt", "sga"];
  const stacked = withLatest.filter((rule) => stackedKeys.includes(rule.key) && rule.latest !== "none");
  return {
    years: data.years.map((year) => ({ end: year.end, fy: year.fy })),
    rules: withLatest,
    passedLatest: ruled.filter((rule) => rule.latest === "pass").length,
    ruled: ruled.length,
    stacked: { passed: stacked.filter((rule) => rule.latest === "pass").length, of: stacked.length },
    earningsYears: known.length,
  };
}
