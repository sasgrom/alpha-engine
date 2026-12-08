/**
 * Published investors' rule sets on a company's own statements (strategy plan of 2026-12-08, stage 1 part 5), beside
 * Buffett's rules: Graham's list for the enterprising investor, Lynch's price-to-growth checks, Greenblatt's magic
 * formula, Piotroski's F-score, the measures Fundsmith publishes for its portfolio, Dorsey's ten-minute test and
 * Fisher's fifteen points. Descriptions: none of these has a record above the index since 2010 (each set gives its
 * record), and the lab has run no test of them.
 *
 * Every rule was read at a source before it was written here (research report "Evidence based investing strategies"
 * and its notes gaps_investor_book_rules.md, practitioner_stock_screens.md, accounting_quality_scores.md,
 * great_investors_processes.md). The books were read in faithful reproductions, not at their own pages:
 *   - Graham, "The Intelligent Investor", chapter 15, as GrahamValue reproduces the list (GuruFocus, 2012);
 *   - Lynch, "One Up on Wall Street" (1989): the price-to-growth sentences (tradingcenter.org) and the final checklist
 *     (ValueWalk, 2017);
 *   - Greenblatt: see magic-formula.ts;
 *   - Piotroski, "Value Investing: The Use of Historical Financial Statement Information to Separate Winners from
 *     Losers" (2000): the nine signals as the paper defines them;
 *   - Fundsmith's letter to shareholders for 2025: the look-through table of its portfolio against the S&P 500 outside
 *     finance. The letter prints the measures' names, not their formulas ("as defined by Bloomberg");
 *   - Dorsey, "The Five Rules for Successful Stock Investing" (2004): the questions of its chapter "The 10-Minute Test"
 *     (Wiley's table of contents);
 *   - Fisher, "Common Stocks and Uncommon Profits" (1958): the fifteen points as Novel Investor prints them.
 * A line passes or fails only where its source gives a number; every other line is a reading without a verdict.
 *
 * Our reading of the statements, said on the card:
 *   - a "year" is four quarters ending at the last reported quarter, and the same four quarters of earlier years;
 *     figures are as first reported;
 *   - "earnings" are diluted earnings per share on today's share basis (a split since is undone by the statements'
 *     factor); where the statements have no per-share figure at both ends of a comparison, net income stands in;
 *   - the growth rate is the compound growth of those earnings over five years (four or three where the statements
 *     hold no more): Lynch's "long-term growth rate" is his own judgement of the company, which no file holds;
 *   - Graham's debt test is read on all debt (GrahamValue: "debt"); AAII's screen reads long-term debt. His price
 *     test is read on equity less goodwill and intangibles ("net tangible assets"); AAII reads book value. His
 *     earnings test names the year 1966: read as five years before, as AAII does;
 *   - Piotroski's "did not issue common equity" is read as Chen and Zimmermann's replication reads it: the shares
 *     outstanding, on one share basis, did not increase over the year;
 *   - Fundsmith's return on capital employed is read as operating income over total assets less current liabilities;
 *     the fund's own figure is Bloomberg's, whose formula the letter does not print;
 *   - operating income is the filed line, else pre-tax income plus interest expense; cash is cash, equivalents and
 *     current investments plus non-current marketable securities; debt is the standard's whole total (economics.ts).
 */
import type { DeskCompanyStatements, DeskDistributed, DeskStatementSumRow } from "@contracts/desk-company";
import { distributedSinceBalance, distributedWhy } from "./distributed";
import { isFinancialCompany, statementReader, type StatementInputs } from "./economics";
import { fmtCompact, fmtNum } from "./format";
import { MAGIC_HELD, isRanked, type MagicMeasures, type MagicRank } from "./magic-formula";

export type RuleState = "pass" | "near" | "fail" | "none";

export interface RuleLine {
  key: string;
  /** What the line asks. */
  label: string;
  /** The source's threshold or question, in its words where it has them. */
  rule: string;
  /** The company's figure as the card writes it. */
  reading: string;
  /** The figure itself; null when not read or when the reading is not one number. */
  value: number | null;
  /** "none" for a reading without a verdict, and for a line not read. */
  state: RuleState;
  /** How the figure was read: the label's hover. */
  about: string;
  /** Why there is no figure; only then. */
  why?: string;
}

export type RuleSetKey = "graham" | "lynch" | "greenblatt" | "piotroski" | "fundsmith" | "dorsey" | "fisher";

export interface RuleSet {
  key: RuleSetKey;
  investor: string;
  /** The book or paper, and its year. */
  source: string;
  /** What the set is, in a sentence. */
  about: string;
  lines: RuleLine[];
  /** The count in the set's corner; null where the set has no line with a number, or was not formed. */
  score: string | null;
  /** The published record since the rule was printed, and whose figures they are. */
  record: string;
  /** Set when the set is not formed for this company: why. */
  skipped?: string;
  /** What of the source is not read from data. */
  unread?: string;
  /** Fisher only: the fifteen points in full, each with the key of the line that reads it, if any. */
  points?: Array<{ n: number; text: string; line?: string }>;
}

export interface RuleSetsMarket {
  sector: string | null;
  /** The company's industry (economics.ts, `isFinancialCompany`); absent, the sector decides who is financial. */
  industry?: string | null;
  marketValue: number | null;
  close: number | null;
  /** Diluted earnings per share of the last four quarters and the close over them (the page header's figures); `pe` is null for a loss. */
  eps: number | null;
  pe: number | null;
  /** Dividends paid over the last year, dollars a share (the Screener's file, from the price actions); null when not known. */
  dividendsLastYear: number | null;
  /** The company's place in Greenblatt's formula among the companies we hold; null while the Screener's file is on its way. */
  magic: MagicMeasures | MagicRank | null;
  /** The Screener file's mark of a distribution since the four quarters began: the lines that set the price against them are not read. */
  distributed?: DeskDistributed | null;
}

export interface RuleSetsView {
  /** End of the last four quarters the sets are read at. */
  asOf: string;
  /** Years of statements behind the sets: the last four quarters and the same quarters of earlier years. */
  years: number;
  sets: RuleSet[];
}

/** Fundsmith's letter for 2025: its portfolio, then the S&P 500 outside finance (weighted means; interest cover the median). */
export const FUNDSMITH_2025 = {
  roce: [0.31, 0.17], grossMargin: [0.62, 0.45], operatingMargin: [0.28, 0.18], cashConversion: [0.94, 0.89], interestCover: [29, 9],
} as const;

/** How AAII's screen figures in the records were made: the card's foot note. */
export const AAII_NOTE = "AAII's screens are its own readings of each method, tracked at equal weight with monthly rebalancing, on price change alone and without costs. The figures are compounded from its printed yearly gains for 2011–2025, when the S&P 500 price index gained 12.1% a year.";

export const RULE_SET_RECORDS: Record<RuleSetKey, string> = {
  graham: "AAII's revised screen of this list: 7.3% a year in 2011–2025; the index 12.1%.",
  lynch: "AAII's Lynch screen: 2.2% a year in 2011–2025; the index 12.1%.",
  greenblatt: "The book (2010 edition): 23.8% a year in 1988–2009 against 9.5% for the S&P 500, on the best 30 of the largest 3,500 companies; 19.7% on the largest 1,000. Outside it: the best tenth less the worst tenth, value-weighted, 1.3% a month in 1987–2009 and 0.0% in 2010–2021 (Kreft, 2022). AAII's screen: 1.3% a year in 2011–2025; the index 12.1%.",
  piotroski: "The paper: among the cheapest fifth of companies by book-to-market, high scores beat low scores by 23% a year in 1976–1996, and “differentiation is weak among the largest firms”. Replicated value-weighted, 1967–2016: 0.29% a month, t 1.11 (Hou, Xue and Zhang, 2020). AAII's high-score screen: 0.7% a year in 2011–2025; the index 12.1%.",
  fundsmith: "The fund (T class, euros, after fees): 13.6% a year from November 2011 to the end of 2025 against 13.1% for the MSCI World index; behind the index in each year from 2021 to 2025.",
  dorsey: "No record of this test was found. Morningstar's wide-moat index is another rule: its analysts' moat ratings and fair values.",
  fisher: "The points have no record of their own. AAII's screen named after Fisher: 2.6% a year in 2011–2025; the index 12.1%.",
};

export const FISHER_POINTS: string[] = [
  "Does the company have products or services with sufficient market potential to make possible a sizable increase in sales for at least several years?",
  "Does the management have a determination to continue to develop products or processes that will still further increase total sales potentials when the growth potentials of currently attractive product lines have largely been exploited?",
  "How effective are the company's research and development efforts in relation to its size?",
  "Does the company have an above-average sales organization?",
  "Does the company have a worthwhile profit margin?",
  "What is the company doing to maintain or improve profit margins?",
  "Does the company have outstanding labor and personnel relations?",
  "Does the company have outstanding executive relations?",
  "Does the company have depth to its management?",
  "How good are the company's cost analysis and accounting controls?",
  "Are there other aspects of the business, somewhat peculiar to the industry involved, which will give the investor important clues as to how outstanding the company may be in relation to its competition?",
  "Does the company have a short-range or long-range outlook in regard to profits?",
  "In the foreseeable future will the growth of the company require sufficient equity financing so that the larger number of shares then outstanding will largely cancel the existing stockholders' benefit from this anticipated growth?",
  "Does the management talk freely to investors about its affairs when things are going well but “clam up” when troubles and disappointments occur?",
  "Does the company have a management of unquestionable integrity?",
];

const WHY = {
  lines: "the statements do not give every line of this figure",
  year: "the statements do not hold the same quarter a year before",
  years: (n: number) => `the statements hold fewer than ${n} years`,
  operating: "the statements give no operating income, and no pre-tax income with interest expense",
  debt: "the statements give no debt figure the standard reads whole",
  market: "no market value",
  loss: "a loss over the last four quarters",
};

const pct = (value: number, digits = 1) => `${fmtNum(value * 100, digits)}%`;
const times = (value: number, digits = 2) => `${fmtNum(value, digits)}×`;
const dollars = (value: number) => `${value < 0 ? "−" : ""}$${fmtNum(Math.abs(value), 2)}`;
const amount = (value: number) => `${value < 0 ? "−" : ""}$${fmtCompact(Math.abs(value))}`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** A ratio against a base the rule gives in percent: past ten times the base it is written in times. */
const against = (value: number) => (value >= 10 ? `${fmtNum(value, 0)} times` : pct(value, 0));
/** Two figures side by side, with one more digit where they would otherwise read the same. */
const pair = (now: number, before: number, show: (value: number, digits: number) => string, digits: number) =>
  (show(now, digits) === show(before, digits) && now !== before ? `${show(now, digits + 1)} after ${show(before, digits + 1)}` : `${show(now, digits)} after ${show(before, digits)}`);
/** A small change a year, with enough digits to show it. */
const change = (value: number) => pct(Math.abs(value), Math.abs(value) < 0.0005 ? 3 : Math.abs(value) < 0.001 ? 2 : 1);

const read = (key: string, label: string, rule: string, about: string, reading: string, value: number | null, state: RuleState = "none"): RuleLine => ({ key, label, rule, reading, value, state, about });
const unread = (key: string, label: string, rule: string, about: string, why: string): RuleLine => ({ key, label, rule, reading: "—", value: null, state: "none", about, why });

/** The lines with a verdict, counted. */
function tally(lines: RuleLine[]): { passed: number; of: number } {
  const judged = lines.filter((line) => line.state === "pass" || line.state === "fail" || line.state === "near");
  return { passed: judged.filter((line) => line.state === "pass").length, of: judged.length };
}

interface Context {
  market: RuleSetsMarket;
  /** The distribution that keeps the price from being set against the four quarters, and whether the last balance sheet is older than it. */
  left: DeskDistributed | null;
  leftSinceBalance: boolean;
  /** The last four quarters, then the same quarters one, two ... years before (at most ten). */
  years: StatementInputs[];
  /** Earnings per share on today's share basis, by the same index as `years`. */
  eps: Array<number | null>;
  /** A flow line the cards' reader does not carry, by the same index. */
  flow: (code: string, k: number) => number | null;
  /** Weighted diluted shares and shares outstanding on today's share basis, and long-term debt, by the same index. */
  dilutedShares: (k: number) => number | null;
  sharesOut: (k: number) => number | null;
  longDebt: (k: number) => number | null;
}

const LONGEST = 10;

/** The statements' column the sets are read at: the latest quarter that ends four quarters of figures (a newest quarter without them is passed over); null without one. */
export function ruleSetsQuarter(data: DeskCompanyStatements): number | null {
  const newest = data.quarters.length - 1;
  if (newest < 0) return null;
  const reader = statementReader(data);
  let last = newest;
  const filled = (q: number) => { const x = reader.inputs(q); return x.revenue !== null || x.netinc !== null; };
  while (last > newest - 4 && last >= 0 && !filled(last)) last--;
  return last < 0 || last <= newest - 4 ? null : last;
}

function context(data: DeskCompanyStatements, market: RuleSetsMarket): { context: Context; asOf: string } | null {
  const last = ruleSetsQuarter(data);
  if (last === null) return null;
  const reader = statementReader(data);
  const columns: number[] = [last];
  for (let k = 0; k < LONGEST; k++) { const before = reader.yearBefore(columns[k]); if (before === null) break; columns.push(before); }
  const sums = new Map<string, DeskStatementSumRow>();
  for (const statement of ["income", "cashflow"] as const) for (const row of data.trailing[statement] ?? []) sums.set(row.code, row);
  const cells = new Map(data.statements.balance.map((row) => [row.code, row]));
  const sum = (code: string, k: number) => (k < columns.length ? sums.get(code)?.cells[columns[k]] ?? null : null);
  const cell = (code: string, k: number) => (k < columns.length ? cells.get(code)?.cells[columns[k]] ?? null : null);
  const years = columns.map((q) => reader.inputs(q));
  return {
    asOf: data.quarters[last].end,
    context: {
      market, years,
      left: market.distributed ?? null, leftSinceBalance: !!market.distributed && market.distributed.date > data.quarters[last].end,
      eps: columns.map((_, k) => { const s = sum("epsDil", k); return s ? s.value / (s.factor ?? 1) : null; }),
      flow: (code, k) => sum(code, k)?.value ?? null,
      dilutedShares: (k) => { const s = sum("shareswaDil", k); return s ? s.value * (s.factor ?? 1) : null; },
      sharesOut: (k) => { const c = cell("sharesBasic", k); return c && !c.suspect ? c.value * (c.factor ?? 1) : null; },
      // a balance sheet that prints no borrowings line has no long-term debt
      longDebt: (k) => (k >= years.length ? null : cell("debtNonCurrent", k)?.value ?? (years[k].now.debtNone ? 0 : null)),
    },
  };
}

interface EarningsRecord {
  /** Compound growth a year; null when either end is a loss. */
  rate: number | null;
  years: number;
  /** What was compared: earnings per share on one share basis, or net income. */
  basis: "earnings per share" | "net income";
  now: number;
  then: number;
}

/** Earnings now against `back` years before, on one basis: per share where both ends have it, else net income. */
function earningsAgainst(c: Context, back: number): EarningsRecord | null {
  if (back >= c.years.length) return null;
  const ends = c.eps[0] !== null && c.eps[back] !== null ? { now: c.eps[0], then: c.eps[back]!, basis: "earnings per share" as const }
    : c.years[0].netinc !== null && c.years[back].netinc !== null ? { now: c.years[0].netinc, then: c.years[back].netinc!, basis: "net income" as const } : null;
  if (!ends) return null;
  return { ...ends, years: back, rate: ends.now > 0 && ends.then > 0 ? (ends.now / ends.then) ** (1 / back) - 1 : null };
}

/** The growth rate of the sets: over five years, or four or three where the statements hold no more. */
function earningsGrowth(c: Context): EarningsRecord | null {
  for (const back of [5, 4, 3]) { const found = earningsAgainst(c, back); if (found) return found; }
  return null;
}

const netCash = (x: StatementInputs): number | null => (x.now.cash === null || x.now.debt === null ? null : x.now.cash + x.now.securities - x.now.debt);

// ---- Graham ----------------------------------------------------------------------------------------------------------

function graham(c: Context): RuleSet {
  const x = c.years[0], m = c.market, lines: RuleLine[] = [];
  const P = { label: "Price to earnings", rule: "under 10: the list is for such issues", about: "The close over the diluted earnings per share of the last four quarters, on today's share basis." };
  lines.push(c.left ? unread("pe", P.label, P.rule, P.about, distributedWhy(c.left))
    : m.pe !== null ? read("pe", P.label, P.rule, P.about, fmtNum(m.pe, 1), m.pe, m.pe < 10 ? "pass" : "fail")
    : m.eps !== null && m.eps <= 0 ? read("pe", P.label, P.rule, P.about, "a loss", null, "fail") : unread("pe", P.label, P.rule, P.about, "no earnings per share over the last four quarters"));

  const A = { label: "Current assets", rule: "at least 1½ times current liabilities", about: "Current assets over current liabilities at the last balance sheet." };
  const current = x.now.assetsCurrent, owed = x.now.liabilitiesCurrent;
  lines.push(current === null || owed === null || !(owed > 0) ? unread("current", A.label, A.rule, A.about, "the balance sheet gives no current assets and current liabilities")
    : read("current", A.label, A.rule, A.about, times(current / owed), current / owed, current / owed >= 1.5 ? "pass" : "fail"));

  const B = { label: "Debt", rule: "not more than 110% of net current assets", about: "All debt over current assets less current liabilities (GrahamValue's wording: “debt”). AAII's screen of the list reads long-term debt alone. A company without debt passes." };
  const debt = x.now.debt;
  if (debt === null) lines.push(unread("debt", B.label, B.rule, B.about, x.now.debtWaits ? "the debt figure waits for the newest filing's balance sheet lines" : WHY.debt));
  else if (debt === 0) lines.push(read("debt", B.label, B.rule, B.about, "no debt", 0, "pass"));
  else if (current === null || owed === null) lines.push(unread("debt", B.label, B.rule, B.about, "the balance sheet gives no current assets and current liabilities"));
  else if (!(current - owed > 0)) lines.push(read("debt", B.label, B.rule, B.about, "no net current assets", null, "fail"));
  else lines.push(read("debt", B.label, B.rule, B.about, against(debt / (current - owed)), debt / (current - owed), debt / (current - owed) <= 1.1 ? "pass" : "fail"));

  const S = { label: "Earnings stability", rule: "no deficit in the last five years", about: "Net income of the last four quarters and of the same four quarters in each of the four years before." };
  const five = c.years.slice(0, 5).map((year) => year.netinc);
  if (five.length < 5) lines.push(unread("stability", S.label, S.rule, S.about, WHY.years(5)));
  else if (five.some((value) => value === null)) lines.push(unread("stability", S.label, S.rule, S.about, "the statements give no net income for one of the five years"));
  else { const deficits = five.filter((value) => value! <= 0).length; lines.push(read("stability", S.label, S.rule, S.about, deficits ? `${plural(deficits, "deficit")} in five years` : "a profit in each of five years", deficits, deficits ? "fail" : "pass")); }

  const D = { label: "Dividend record", rule: "some current dividend", about: "Cash dividends a share over the last year, from the price record." };
  lines.push(m.dividendsLastYear === null ? unread("dividend", D.label, D.rule, D.about, "no dividend record for this company")
    : m.dividendsLastYear > 0 ? read("dividend", D.label, D.rule, D.about, `${dollars(m.dividendsLastYear)} a share over the last year`, m.dividendsLastYear, "pass")
    : read("dividend", D.label, D.rule, D.about, "none over the last year", 0, "fail"));

  const G = { label: "Earnings growth", rule: "last year's earnings more than those of five years before", about: "The book names the year 1966: read as five years before, as AAII does. Diluted earnings per share on today's share basis; net income where the statements have no per-share figure at both ends." };
  const grown = earningsAgainst(c, 5);
  lines.push(!grown ? unread("growth", G.label, G.rule, G.about, c.years.length <= 5 ? WHY.years(6) : "the statements give no earnings at both ends of the five years")
    : read("growth", G.label, G.rule, G.about, grown.basis === "net income" ? `${amount(grown.now)} against ${amount(grown.then)} (net income)` : `${dollars(grown.now)} a share against ${dollars(grown.then)}`, grown.now - grown.then, grown.now > grown.then ? "pass" : "fail"));

  const T = { label: "Price", rule: "less than 120% of net tangible assets", about: "The market value over shareholders' equity less goodwill and other intangibles, at the last balance sheet. AAII's screen of the list reads price to book value at most 1.2." };
  const tangible = x.now.equity === null ? null : x.now.equity - (x.now.goodwill ?? 0) - (x.now.intangibles ?? 0);
  if (c.left && c.leftSinceBalance) lines.push(unread("price", T.label, T.rule, T.about, distributedSinceBalance(c.left)));
  else if (m.marketValue === null || !(m.marketValue > 0)) lines.push(unread("price", T.label, T.rule, T.about, WHY.market));
  else if (tangible === null) lines.push(unread("price", T.label, T.rule, T.about, "the balance sheet gives no shareholders' equity"));
  else if (!(tangible > 0)) lines.push(read("price", T.label, T.rule, T.about, "no net tangible assets", null, "fail"));
  else lines.push(read("price", T.label, T.rule, T.about, against(m.marketValue / tangible), m.marketValue / tangible, m.marketValue / tangible < 1.2 ? "pass" : "fail"));

  const { passed, of } = tally(lines);
  return {
    key: "graham", investor: "Graham", source: "“The Intelligent Investor”, the list for the enterprising investor",
    about: "Five tests for issues selling under ten times earnings, as GrahamValue reproduces chapter 15 of the book.",
    lines, score: of ? `${passed} of ${of === lines.length ? of : `the ${of} read`} pass` : null, record: RULE_SET_RECORDS.graham,
  };
}

// ---- Lynch -----------------------------------------------------------------------------------------------------------

function lynch(c: Context): RuleSet {
  const x = c.years[0], m = c.market, lines: RuleLine[] = [];
  const growth = earningsGrowth(c);
  const span = growth ? `over ${growth.years} years${growth.basis === "net income" ? ", net income" : ""}` : "";
  const HOW = "The growth rate here is the compound growth of diluted earnings per share on today's share basis over five years (four or three where the statements hold no more; net income where they have no per-share figure). Lynch's “long-term growth rate” is his own judgement of the company.";
  const noGrowth = !growth ? (c.years.length <= 3 ? WHY.years(4) : "the statements give no earnings at both ends of the record") : growth.rate === null ? (growth.now <= 0 ? WHY.loss : "a loss at the start of the record") : null;

  const G = { label: "Price to earnings against growth", rule: "half the growth rate is very positive, twice is very negative", about: `The P/E over the growth rate in percent. ${HOW}` };
  if (c.left) lines.push(unread("peg", G.label, G.rule, G.about, distributedWhy(c.left)));
  else if (m.pe === null) lines.push(unread("peg", G.label, G.rule, G.about, m.eps !== null && m.eps <= 0 ? WHY.loss : "no earnings per share over the last four quarters"));
  else if (noGrowth) lines.push(unread("peg", G.label, G.rule, G.about, noGrowth));
  else if (!(growth!.rate! > 0)) lines.push(read("peg", G.label, G.rule, G.about, `earnings fell ${pct(-growth!.rate!)} a year ${span}`, null, "fail"));
  else { const ratio = m.pe / (growth!.rate! * 100); lines.push(read("peg", G.label, G.rule, G.about, `${times(ratio)} (P/E ${fmtNum(m.pe, 1)}, growth ${pct(growth!.rate!)})`, ratio, ratio <= 0.5 ? "pass" : ratio >= 2 ? "fail" : "none")); }

  const Y = { label: "Growth and dividend yield over P/E", rule: "under 1 is poor, 1.5 is okay, 2 or better is wanted", about: `The growth rate plus the dividend yield, both in percent, over the P/E. The yield is the last year's dividends over the close. ${HOW}` };
  const dividendYield = m.dividendsLastYear !== null && m.close !== null && m.close > 0 ? m.dividendsLastYear / m.close : null;
  if (c.left) lines.push(unread("yield", Y.label, Y.rule, Y.about, distributedWhy(c.left)));
  else if (m.pe === null) lines.push(unread("yield", Y.label, Y.rule, Y.about, m.eps !== null && m.eps <= 0 ? WHY.loss : "no earnings per share over the last four quarters"));
  else if (noGrowth) lines.push(unread("yield", Y.label, Y.rule, Y.about, noGrowth));
  else if (dividendYield === null) lines.push(unread("yield", Y.label, Y.rule, Y.about, "no dividend record for this company"));
  else { const ratio = (growth!.rate! + dividendYield) * 100 / m.pe; lines.push(read("yield", Y.label, Y.rule, Y.about, `${fmtNum(ratio, 2)} (growth ${pct(growth!.rate!)}, yield ${pct(dividendYield)})`, ratio, ratio >= 2 ? "pass" : ratio < 1 ? "fail" : "near")); }

  const F = { label: "Earnings growth", rule: "his favourites grow 20 to 25% a year; he is wary above 25%", about: `${HOW} The range is the one he gives for fast growers; slow growers and stalwarts are other kinds of company he also buys.` };
  lines.push(noGrowth ? unread("growth", F.label, F.rule, F.about, noGrowth)
    : read("growth", F.label, F.rule, F.about, `${pct(growth!.rate!)} a year ${span}`, growth!.rate!, growth!.rate! >= 0.2 && growth!.rate! <= 0.25 ? "pass" : growth!.rate! > 0.25 ? "near" : "none"));

  const C = { label: "Net cash a share", rule: "“the floor on the stock”", about: "Cash, equivalents and marketable securities less all debt, a share, against the close." };
  const cash = netCash(x);
  if (c.left && c.leftSinceBalance) lines.push(unread("cash", C.label, C.rule, C.about, distributedSinceBalance(c.left)));
  else if (cash === null) lines.push(unread("cash", C.label, C.rule, C.about, x.now.debt === null ? WHY.debt : "the statements give no cash figure"));
  else if (m.marketValue === null || !(m.marketValue > 0) || m.close === null) lines.push(unread("cash", C.label, C.rule, C.about, WHY.market));
  else { const share = cash / m.marketValue; lines.push(read("cash", C.label, C.rule, C.about, cash > 0 ? `${dollars(share * m.close)} a share, ${pct(share)} of the price` : `none: debt exceeds cash by ${dollars(-share * m.close)} a share`, share)); }

  const B = { label: "Balance sheet", rule: "strong or weak: the debt-to-equity ratio", about: "All debt over shareholders' equity at the last balance sheet. The checklist gives no number." };
  if (x.now.debt === null) lines.push(unread("balance", B.label, B.rule, B.about, x.now.debtWaits ? "the debt figure waits for the newest filing's balance sheet lines" : WHY.debt));
  else if (x.now.equity === null) lines.push(unread("balance", B.label, B.rule, B.about, "the balance sheet gives no shareholders' equity"));
  else lines.push(x.now.debt === 0 ? read("balance", B.label, B.rule, B.about, "no debt", 0) : x.now.equity > 0 ? read("balance", B.label, B.rule, B.about, `debt ${times(x.now.debt / x.now.equity)} equity`, x.now.debt / x.now.equity) : read("balance", B.label, B.rule, B.about, "equity is not above zero", null));

  const R = { label: "Buying back its own shares", rule: "a positive sign", about: "Cash paid to repurchase shares over the last four quarters, from the cash flow statement." };
  const bought = c.flow("buybacks", 0);
  lines.push(bought === null ? unread("buyback", R.label, R.rule, R.about, "the statements give no repurchase line")
    : Math.abs(bought) > 0 ? read("buyback", R.label, R.rule, R.about, `${amount(Math.abs(bought))} over the last four quarters`, Math.abs(bought), "pass") : read("buyback", R.label, R.rule, R.about, "none over the last four quarters", 0));

  const peg = lines.find((line) => line.key === "peg")!;
  return {
    key: "lynch", investor: "Lynch", source: "“One Up on Wall Street” (1989)",
    about: "His two price-to-growth checks and the lines of his final checklist that statements can answer.",
    lines, score: peg.value !== null ? `P/E ${times(peg.value)} the growth rate` : null, record: RULE_SET_RECORDS.lynch,
    unread: "Not read: the share of the stock that institutions hold (“the lower, the better”: the 13F record here covers the managers we follow, not every institution) and insiders' buying (the Insiders card on this page).",
  };
}

// ---- Greenblatt ------------------------------------------------------------------------------------------------------

function greenblatt(c: Context): RuleSet {
  const magic = c.market.magic;
  const base = { key: "greenblatt" as const, investor: "Greenblatt", source: "“The Little Book That Beats the Market” (2005): the magic formula", record: RULE_SET_RECORDS.greenblatt,
    about: "Two ranks added, among the companies we hold outside finance, real estate and utilities: how cheap the company is and how much it earns on its tangible capital." };
  if (!magic) return { ...base, lines: [], score: null, skipped: "The ranks are on their way." };
  if (magic.excluded) return { ...base, lines: [], score: null, skipped: `Not formed for this company: ${magic.why}.` };
  const E = { label: "Earnings yield", rule: "EBIT over enterprise value, ranked", about: `EBIT is the operating income of the last four quarters${magic.ebit !== null && !magic.ebitFiled ? " (pre-tax income plus interest expense: the company files no operating income)" : ""}. Enterprise value is the market value plus debt less cash and current investments.` };
  const K = { label: "Return on capital", rule: "EBIT over net working capital plus net fixed assets, ranked", about: "The same EBIT over current assets less current liabilities plus net property, plant and equipment, at the last balance sheet. No cash is taken out of the working capital." };
  const S = { label: "The two ranks added", rule: `the formula holds the best 20 to ${MAGIC_HELD}`, about: "The place of the sum of the two ranks among the companies ranked. The book's finer definitions (excess cash, preferred stock) were not read at the source." };
  if (!isRanked(magic)) {
    const why = magic.why ?? WHY.lines;
    return { ...base, score: null, lines: [
      magic.earningsYield !== null ? read("yield", E.label, E.rule, E.about, pct(magic.earningsYield), magic.earningsYield) : unread("yield", E.label, E.rule, E.about, why),
      magic.returnOnCapital !== null ? read("capital", K.label, K.rule, K.about, pct(magic.returnOnCapital, 0), magic.returnOnCapital) : unread("capital", K.label, K.rule, K.about, why),
      unread("rank", S.label, S.rule, S.about, why),
    ] };
  }
  const of = fmtNum(magic.of, 0);
  return { ...base, score: `rank ${fmtNum(magic.rank, 0)} of ${of}`, lines: [
    read("yield", E.label, E.rule, E.about, `${pct(magic.earningsYield!)} · rank ${fmtNum(magic.yieldRank, 0)} of ${of}`, magic.earningsYield),
    read("capital", K.label, K.rule, K.about, `${pct(magic.returnOnCapital!, 0)} · rank ${fmtNum(magic.capitalRank, 0)} of ${of}`, magic.returnOnCapital),
    read("rank", S.label, S.rule, S.about, `rank ${fmtNum(magic.rank, 0)} of ${of}`, magic.rank, magic.rank <= MAGIC_HELD ? "pass" : "fail"),
  ] };
}

// ---- Piotroski -------------------------------------------------------------------------------------------------------

function piotroski(c: Context): RuleSet {
  const [now, before, earlier] = c.years as Array<StatementInputs | undefined>;
  const lines: RuleLine[] = [];
  const signal = (key: string, label: string, rule: string, about: string, good: boolean | null, reading: string, value: number | null, why: string) =>
    lines.push(good === null ? unread(key, label, rule, about, why) : read(key, label, rule, about, reading, value, good ? "pass" : "fail"));
  const assetsStart = before?.now.totalAssets ?? null, assetsBefore = earlier?.now.totalAssets ?? null;
  const over = (a: number | null | undefined, b: number | null) => (a === null || a === undefined || b === null || !(b > 0) ? null : a / b);
  const why1 = before ? WHY.lines : WHY.year, why2 = earlier ? WHY.lines : WHY.years(3);

  const roa = over(now?.netinc, assetsStart), roaBefore = over(before?.netinc, assetsBefore), cfo = over(now?.ncfo, assetsStart);
  signal("roa", "Return on assets", "above zero", "Net income of the last four quarters over total assets a year before.", roa === null ? null : roa > 0, roa === null ? "" : pct(roa), roa, why1);
  signal("cfo", "Cash flow from operations", "above zero", "Cash flow from operations of the last four quarters over total assets a year before.", cfo === null ? null : cfo > 0, cfo === null ? "" : pct(cfo), cfo, why1);
  signal("roaChange", "Change in return on assets", "up on the year before", "The return on assets less the same a year before.", roa === null || roaBefore === null ? null : roa > roaBefore,
    roa === null || roaBefore === null ? "" : pair(roa, roaBefore, pct, 1), roa === null || roaBefore === null ? null : roa - roaBefore, why2);
  signal("accrual", "Accruals", "cash flow from operations above net income", "The paper's test: cash flow from operations over assets above the return on assets.", roa === null || cfo === null ? null : cfo > roa,
    roa === null || cfo === null ? "" : `${pct(cfo)} against ${pct(roa)}`, roa === null || cfo === null ? null : cfo - roa, why1);

  const mean = (a: number | null | undefined, b: number | null | undefined) => (a === null || a === undefined || b === null || b === undefined ? null : (a + b) / 2);
  const lever = over(c.longDebt(0), mean(now?.now.totalAssets, assetsStart)), leverBefore = over(c.longDebt(1), mean(assetsStart, assetsBefore));
  signal("lever", "Leverage", "long-term debt over assets fell", "Debt due after a year over the average of total assets at the start and the end of the year, against the same a year before.",
    lever === null || leverBefore === null ? null : lever < leverBefore, lever === null || leverBefore === null ? "" : pair(lever, leverBefore, pct, 1), lever === null || leverBefore === null ? null : lever - leverBefore,
    earlier ? "the statements give no long-term debt line for both years" : WHY.years(3));
  const liquid = over(now?.now.assetsCurrent, now?.now.liabilitiesCurrent ?? null), liquidBefore = over(before?.now.assetsCurrent, before?.now.liabilitiesCurrent ?? null);
  signal("liquid", "Liquidity", "the current ratio rose", "Current assets over current liabilities at the last balance sheet, against a year before.",
    liquid === null || liquidBefore === null ? null : liquid > liquidBefore, liquid === null || liquidBefore === null ? "" : pair(liquid, liquidBefore, times, 2), liquid === null || liquidBefore === null ? null : liquid - liquidBefore,
    before ? "the balance sheet gives no current assets and current liabilities" : WHY.year);
  const shares = c.sharesOut(0), sharesBefore = c.sharesOut(1);
  signal("offer", "Equity issued", "no common equity issued in the year", "Read as Chen and Zimmermann's replication reads it: the shares outstanding, on today's share basis, did not increase over the year. Hou, Xue and Zhang read the cash raised from stock sales instead.",
    shares === null || sharesBefore === null || !(sharesBefore > 0) ? null : shares <= sharesBefore,
    shares === null || sharesBefore === null || !(sharesBefore > 0) ? "" : `shares ${shares > sharesBefore ? "up" : shares < sharesBefore ? "down" : "unchanged"}${shares === sharesBefore ? "" : ` ${change(shares / sharesBefore - 1)}`}`,
    shares === null || sharesBefore === null || !(sharesBefore > 0) ? null : shares / sharesBefore - 1, before ? "the statements give no shares outstanding for both years" : WHY.year);
  const gross = (x: StatementInputs | undefined, k: number) => (!x || x.revenue === null || !(x.revenue > 0) ? null : c.flow("grossProfit", k) !== null ? c.flow("grossProfit", k)! / x.revenue : x.costRev !== null ? (x.revenue - x.costRev) / x.revenue : null);
  const margin = gross(now, 0), marginBefore = gross(before, 1);
  signal("margin", "Gross margin", "up on the year before", "Gross profit over revenue (revenue less cost of revenue where no gross profit is filed), against a year before.",
    margin === null || marginBefore === null ? null : margin > marginBefore, margin === null || marginBefore === null ? "" : pair(margin, marginBefore, pct, 1), margin === null || marginBefore === null ? null : margin - marginBefore,
    before ? "the statements give no gross profit and no cost of revenue" : WHY.year);
  const turn = over(now?.revenue, assetsStart), turnBefore = over(before?.revenue, assetsBefore);
  signal("turn", "Asset turnover", "up on the year before", "Revenue over total assets at the start of the year, against the same a year before.",
    turn === null || turnBefore === null ? null : turn > turnBefore, turn === null || turnBefore === null ? "" : pair(turn, turnBefore, times, 2), turn === null || turnBefore === null ? null : turn - turnBefore, why2);

  const { passed, of } = tally(lines);
  return {
    key: "piotroski", investor: "Piotroski", source: "“Value Investing: The Use of Historical Financial Statement Information…” (2000): the F-score",
    about: "Nine yes-or-no signals of the last year against the year before; the paper calls 8 or 9 a high score and 0 or 1 a low one.",
    lines, score: of === 0 ? null : of === 9 ? `${passed} of 9${passed >= 8 ? ": high" : passed <= 1 ? ": low" : ""}` : `${passed} of the ${of} signals read`, record: RULE_SET_RECORDS.piotroski,
  };
}

// ---- Fundsmith -------------------------------------------------------------------------------------------------------

function fundsmith(c: Context): RuleSet {
  const base = { key: "fundsmith" as const, investor: "Fundsmith", source: "the measures of its yearly letter (figures of the letter for 2025)", record: RULE_SET_RECORDS.fundsmith,
    about: "The five measures the fund prints for its portfolio each year, with its portfolio's figure and that of the S&P 500 outside finance. The letter gives no thresholds." };
  if (isFinancialCompany(c.market.sector, c.market.industry)) return { ...base, lines: [], score: null, skipped: "Not formed for this company: the fund sets financial companies aside, and its comparison is with the S&P 500 outside finance." };
  const x = c.years[0], lines: RuleLine[] = [];
  const beside = (key: string, label: string, figures: readonly [number, number], show: (value: number) => string, about: string, value: number | null, why: string) =>
    lines.push(value === null ? unread(key, label, `fund ${show(figures[0])} · index ${show(figures[1])}`, about, why)
      : read(key, label, `fund ${show(figures[0])} · index ${show(figures[1])}`, about, show(value), value, value >= figures[0] ? "pass" : value >= figures[1] ? "near" : "fail"));
  const whole = (value: number) => pct(value, 0), cover = (value: number) => `${fmtNum(value, 0)}×`;
  const employed = x.now.totalAssets === null || x.now.liabilitiesCurrent === null ? null : x.now.totalAssets - x.now.liabilitiesCurrent;
  beside("roce", "Return on capital employed", FUNDSMITH_2025.roce, whole, "Our reading: operating income of the last four quarters over total assets less current liabilities at their end. The fund's figure is Bloomberg's, whose formula the letter does not print.",
    x.operating === null || employed === null || !(employed > 0) ? null : x.operating / employed, x.operating === null ? WHY.operating : employed === null ? "the balance sheet gives no total assets and current liabilities" : "the capital employed is not above zero");
  const grossProfit = c.flow("grossProfit", 0) ?? (x.revenue !== null && x.costRev !== null ? x.revenue - x.costRev : null);
  beside("gross", "Gross margin", FUNDSMITH_2025.grossMargin, whole, "Gross profit over revenue, the last four quarters (revenue less cost of revenue where no gross profit is filed).",
    grossProfit === null || x.revenue === null || !(x.revenue > 0) ? null : grossProfit / x.revenue, "the statements give no gross profit and no cost of revenue");
  beside("operating", "Operating margin", FUNDSMITH_2025.operatingMargin, whole, "Operating income over revenue, the last four quarters.",
    x.operating === null || x.revenue === null || !(x.revenue > 0) ? null : x.operating / x.revenue, x.operating === null ? WHY.operating : WHY.lines);
  beside("conversion", "Cash conversion", FUNDSMITH_2025.cashConversion, whole, "Free cash flow over net income, the last four quarters (the letter: “compares Free Cash Flow per Share with Net Income per Share”).",
    x.freeCashFlow === null || x.netinc === null || !(x.netinc > 0) ? null : x.freeCashFlow / x.netinc, x.netinc !== null && x.netinc <= 0 ? WHY.loss : "the statements give no free cash flow");
  beside("cover", "Interest cover", FUNDSMITH_2025.interestCover, cover, "Operating income over interest expense, the last four quarters. The letter's two figures are medians.",
    x.operating === null || x.intexp === null || !(x.intexp > 0) ? null : x.operating / x.intexp, x.operating === null ? WHY.operating : "the statements give no interest expense line");
  const { passed, of } = tally(lines);
  return { ...base, lines, score: of ? `${passed} of ${of} at or above the fund's portfolio` : null };
}

// ---- Dorsey ----------------------------------------------------------------------------------------------------------

function dorsey(c: Context): RuleSet {
  const lines: RuleLine[] = [], n = c.years.length, x = c.years[0];
  /** "in 9 of 10 years": the years with a figure, and those where it holds. */
  const count = (values: Array<number | null>, holds: (value: number) => boolean) => { const known = values.filter((value): value is number => value !== null); return { known: known.length, held: known.filter(holds).length }; };
  const inYears = (held: number, known: number) => `in ${held} of ${plural(known, "year")}`;

  const O = { label: "Has the company ever made an operating profit?", rule: "yes", about: "Operating income of the last four quarters and of the same four quarters of earlier years." };
  const operating = count(c.years.map((year) => year.operating), (value) => value > 0);
  lines.push(operating.known === 0 ? unread("operating", O.label, O.rule, O.about, WHY.operating) : read("operating", O.label, O.rule, O.about, inYears(operating.held, operating.known), operating.held, operating.held > 0 ? "pass" : "fail"));

  const F = { label: "Does the company generate consistent cash flow from operations?", rule: "no number in the book", about: "Years with a cash flow from operations above zero." };
  const cashFlow = count(c.years.map((year) => year.ncfo), (value) => value > 0);
  lines.push(cashFlow.known === 0 ? unread("cashFlow", F.label, F.rule, F.about, "the statements give no cash flow from operations") : read("cashFlow", F.label, F.rule, F.about, `above zero ${inYears(cashFlow.held, cashFlow.known)}`, cashFlow.held));

  const E = { label: "Are returns on equity consistently above 10%, with reasonable leverage?", rule: "above 10% in every year", about: "Net income over the average of shareholders' equity at the start and the end of the year, as on the Business economics card; then total assets over equity at the last balance sheet. A year with equity not above zero has no return." };
  const returns = c.years.map((year) => { const equity = year.before && year.now.equity !== null && year.before.equity !== null ? (year.now.equity + year.before.equity) / 2 : null; return year.netinc === null || equity === null || !(equity > 0) ? null : year.netinc / equity; });
  const roe = count(returns, (value) => value > 0.1);
  const leverage = x.now.totalAssets !== null && x.now.equity !== null && x.now.equity > 0 ? x.now.totalAssets / x.now.equity : null;
  lines.push(roe.known === 0 ? unread("roe", E.label, E.rule, E.about, n < 2 ? WHY.year : "shareholders' equity is not above zero, or the statements give no net income")
    : read("roe", E.label, E.rule, E.about, `above 10% ${inYears(roe.held, roe.known)}${returns[0] !== null ? ` · now ${pct(returns[0], 0)}` : ""}${leverage !== null ? ` · assets ${times(leverage, 1)} equity` : ""}`, roe.held, roe.held === roe.known ? "pass" : "fail"));

  const G = { label: "Is earnings growth consistent or erratic?", rule: "no number in the book", about: "Years in which net income was above the year before." };
  const rises = c.years.slice(0, -1).map((year, k) => (year.netinc === null || c.years[k + 1].netinc === null ? null : year.netinc - c.years[k + 1].netinc!));
  const rose = count(rises, (value) => value > 0);
  lines.push(rose.known === 0 ? unread("growth", G.label, G.rule, G.about, n < 2 ? WHY.year : "the statements give no net income for two years running") : read("growth", G.label, G.rule, G.about, `net income rose ${inYears(rose.held, rose.known)}`, rose.held));

  const B = { label: "How clean is the balance sheet?", rule: "no number in the book", about: "Our reading: all debt over shareholders' equity at the last balance sheet." };
  if (x.now.debt === null) lines.push(unread("balance", B.label, B.rule, B.about, x.now.debtWaits ? "the debt figure waits for the newest filing's balance sheet lines" : WHY.debt));
  else if (x.now.equity === null) lines.push(unread("balance", B.label, B.rule, B.about, "the balance sheet gives no shareholders' equity"));
  else lines.push(x.now.debt === 0 ? read("balance", B.label, B.rule, B.about, "no debt", 0) : x.now.equity > 0 ? read("balance", B.label, B.rule, B.about, `debt ${times(x.now.debt / x.now.equity)} equity`, x.now.debt / x.now.equity) : read("balance", B.label, B.rule, B.about, "equity is not above zero", null));

  const C = { label: "Does the firm generate free cash flow?", rule: "no number in the book", about: "Years with a free cash flow above zero (cash flow from operations less capital spending), and the last four quarters' as a share of revenue." };
  const free = count(c.years.map((year) => year.freeCashFlow), (value) => value > 0);
  lines.push(free.known === 0 ? unread("free", C.label, C.rule, C.about, "the statements give no free cash flow")
    : read("free", C.label, C.rule, C.about, `above zero ${inYears(free.held, free.known)}${x.freeCashFlow !== null && x.revenue !== null && x.revenue > 0 ? ` · now ${pct(x.freeCashFlow / x.revenue, 0)} of revenue` : ""}`, free.held));

  lines.push(unread("other", "How much “other” is there?", "no number in the book", "The book asks about one-time charges and the lines a company files as “other”.", "the statements here do not tell those lines apart"));

  const S = { label: "Has the number of shares outstanding increased markedly over the past several years?", rule: "no number in the book", about: "The weighted diluted share count of the last four quarters against the same five years before (fewer where the statements hold no more), on today's share basis: the change a year." };
  let back = Math.min(5, n - 1);
  while (back >= 1 && (c.dilutedShares(back) === null || !(c.dilutedShares(back)! > 0))) back--;
  const sharesNow = c.dilutedShares(0);
  if (sharesNow === null || back < 1) lines.push(unread("shares", S.label, S.rule, S.about, n < 2 ? WHY.year : "the statements give no diluted share count at both ends"));
  else { const rate = (sharesNow / c.dilutedShares(back)!) ** (1 / back) - 1; lines.push(read("shares", S.label, S.rule, S.about, `${rate > 0 ? "up" : rate < 0 ? "down" : "unchanged"}${rate === 0 ? "" : ` ${change(rate)} a year`} over ${plural(back, "year")}`, rate)); }

  return {
    key: "dorsey", investor: "Dorsey", source: "“The Five Rules for Successful Stock Investing” (2004): the ten-minute test",
    about: "The eight questions of the chapter. One carries a number: the return on equity.",
    lines, score: roe.known ? `return on equity above 10% ${inYears(roe.held, roe.known)}` : null, record: RULE_SET_RECORDS.dorsey,
  };
}

// ---- Fisher ----------------------------------------------------------------------------------------------------------

function fisher(c: Context): RuleSet {
  const x = c.years[0], n = c.years.length, lines: RuleLine[] = [];
  const NONE = "a question for judgement: the figure is ours";
  const R = { label: "Point 3: research in relation to size", rule: NONE, about: "Research and development expense over revenue, the last four quarters. The point asks how effective the research is, which no figure says." };
  const research = c.flow("rnd", 0);
  lines.push(research === null || x.revenue === null || !(x.revenue > 0) ? unread("research", R.label, R.rule, R.about, "the statements give no research and development line")
    : read("research", R.label, R.rule, R.about, `${pct(research / x.revenue)} of revenue, ${amount(research)}`, research / x.revenue));
  const margin = (year: StatementInputs | undefined) => (!year || year.operating === null || year.revenue === null || !(year.revenue > 0) ? null : year.operating / year.revenue);
  const M = { label: "Point 5: a worthwhile profit margin", rule: NONE, about: "Operating income over revenue, the last four quarters." };
  lines.push(margin(x) === null ? unread("margin", M.label, M.rule, M.about, x.operating === null ? WHY.operating : WHY.lines) : read("margin", M.label, M.rule, M.about, pct(margin(x)!), margin(x)));
  const K = { label: "Point 6: margins maintained or improved", rule: NONE, about: "The operating margin of the last four quarters against the same five years before (fewer where the statements hold no more), in points of revenue." };
  let back = Math.min(5, n - 1);
  while (back >= 1 && margin(c.years[back]) === null) back--;
  lines.push(margin(x) === null || back < 1 ? unread("marginChange", K.label, K.rule, K.about, n < 2 ? WHY.year : "the statements give no operating margin at both ends")
    : read("marginChange", K.label, K.rule, K.about, `${pct(margin(x)!)} after ${pct(margin(c.years[back])!)} ${plural(back, "year")} before`, margin(x)! - margin(c.years[back])!));
  const D = { label: "Point 13: growth without more shares", rule: NONE, about: "The weighted diluted share count of the last four quarters against the same five years before (fewer where the statements hold no more), on today's share basis: the change a year." };
  let span = Math.min(5, n - 1);
  while (span >= 1 && (c.dilutedShares(span) === null || !(c.dilutedShares(span)! > 0))) span--;
  const sharesNow = c.dilutedShares(0);
  if (sharesNow === null || span < 1) lines.push(unread("shares", D.label, D.rule, D.about, n < 2 ? WHY.year : "the statements give no diluted share count at both ends"));
  else { const rate = (sharesNow / c.dilutedShares(span)!) ** (1 / span) - 1; lines.push(read("shares", D.label, D.rule, D.about, `shares ${rate > 0 ? "up" : rate < 0 ? "down" : "unchanged"}${rate === 0 ? "" : ` ${change(rate)} a year`} over ${plural(span, "year")}`, rate)); }
  const READ: Record<number, string> = { 3: "research", 5: "margin", 6: "marginChange", 13: "shares" };
  return {
    key: "fisher", investor: "Fisher", source: "“Common Stocks and Uncommon Profits” (1958): the fifteen points",
    about: "Fifteen questions for judgement. Four have a figure in the statements that bears on them; the figures are ours, not the book's.",
    lines, score: null, record: RULE_SET_RECORDS.fisher,
    points: FISHER_POINTS.map((text, index) => ({ n: index + 1, text, ...(READ[index + 1] ? { line: READ[index + 1] } : {}) })),
  };
}

/** The seven sets for one company; null when its statements hold no four quarters of figures. */
export function ruleSetsView(data: DeskCompanyStatements, market: RuleSetsMarket): RuleSetsView | null {
  const found = context(data, market);
  if (!found) return null;
  const c = found.context;
  return { asOf: found.asOf, years: c.years.length, sets: [graham(c), lynch(c), greenblatt(c), piotroski(c), fundsmith(c), dorsey(c), fisher(c)] };
}
