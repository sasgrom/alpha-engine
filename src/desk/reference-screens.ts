/**
 * The Screener's reference screens (strategy plan of 2026-12-08, stage 3; rule r1, docs/engine/REFERENCE_SCREENS.md):
 * published screens formed over the companies we hold from the analysis rows (analysis-screen.ts), so a screen's
 * members are read by the same modules as the company page's cards. Reference displays: every one of these rules has
 * a published record that failed after 2010 or a test of ours that did not confirm it, and none is a signal. Each
 * screen's own record runs from its first logged close (worker/lib/reference-screen-record.ts). A company whose four
 * quarters hold a business it has since distributed has no figure set against the price (distributed.ts), so it is in
 * none of the screens that need one.
 *
 * The rules, with the source of each (research notes practitioner_stock_screens.md, gaps_investor_book_rules.md,
 * accounting_quality_scores.md; lab set-ups a1 and b1):
 *   - magic: Greenblatt's formula, the best 30 places of the two ranks added (magic-formula.ts);
 *   - acquirers: Carlisle's Acquirer's Multiple, the 30 lowest enterprise values over operating earnings, companies
 *     without an operating profit not ranked. Read at the author's site (acquirersmultiple.com, 2026-12-08): enterprise
 *     value = market cap + preferred equity + minority interests + total debt - cash and equivalents; operating
 *     earnings = revenue - (cost of goods sold + selling, general and administrative + depreciation and amortization),
 *     built from the top of the income statement down; each screen names 30 stocks; his screens left out financial
 *     companies and utilities until February 2022. Our reading: operating income as the company files it (else
 *     pre-tax income plus interest), the enterprise value without preferred equity and minority interests (the
 *     statements do not carry them), and finance, utilities and real estate trusts left out as for the magic formula;
 *   - piotroski: the paper's sample is the fifth of companies with the highest book-to-market, its high scores 8 or 9;
 *     a company counts only with all nine signals read;
 *   - graham: every one of the seven conditions of the enterprising investor's list passes;
 *   - lynch: a P/E of half the growth rate or less (his "very positive"), and nothing else: AAII's Lynch screen, whose
 *     record the banner gives, adds six conditions (no financial companies, growth under 50% a year among them);
 *   - buffett: the three rules the lab's test b1 stacked, at the latest fiscal year, outside the four sectors the rules
 *     were not written for;
 *   - avoid: raised by two or more of the four statement warning signs, among companies read by at least two (the
 *     lab's test a1, account "two").
 */
import type { DeskAnalysisRow, DeskProfileFlag, DeskReferenceScreen, DeskReferenceScreenKey } from "@contracts/desk-company";
import { DESK_REFERENCE_SCREENS } from "@contracts/desk-company";
import { MAGIC_HELD } from "./magic-formula";
import { LESS_MEANINGFUL_SECTORS } from "./quality";
import { RULE_SET_RECORDS } from "./rule-sets";

/** The four statement signs of the lab's "two or more" account: the volatility sign is a price reading and stands apart. */
export const STATEMENT_SIGNS: DeskProfileFlag[] = ["mscore", "dnoa", "issuance", "assetGrowth"];
export const ACQUIRERS_HELD = 30;
export const LYNCH_VERY_POSITIVE = 0.5;
export const PIOTROSKI_HIGH = 8;

export interface ReferenceScreenInfo {
  name: string;
  /** The rule in one sentence, as the Screener writes it. */
  rule: string;
  /** Where our reading departs from the source; null where it does not. */
  reading: string | null;
  /** The published record of the rule, or our own test of it; null where the file carries the test (the avoid list). */
  published: string | null;
}

export const REFERENCE_SCREENS: Record<DeskReferenceScreenKey, ReferenceScreenInfo> = {
  magic: {
    name: "Magic formula",
    rule: `Greenblatt: the best ${MAGIC_HELD} places of the two ranks added, earnings yield and return on tangible capital, among the companies we hold outside finance, real estate and utilities.`,
    reading: "The book's rule was read in a summary and a 2022 replication: excess cash is not taken out of the working capital.",
    published: RULE_SET_RECORDS.greenblatt,
  },
  acquirers: {
    name: "Acquirer's Multiple",
    rule: `Carlisle: the ${ACQUIRERS_HELD} lowest enterprise values over operating earnings, among the same companies with an operating profit.`,
    reading: "Carlisle builds operating earnings from revenue down (less cost of goods sold, selling and administrative costs, depreciation and amortization) and adds preferred equity and minority interests to the enterprise value; here it is the operating income the company files, else pre-tax income plus interest expense, over market value plus debt less cash and current investments. His screens left out financial companies and utilities until February 2022; here they stay out, with real estate trusts.",
    published: "The author's own simulation (30 stocks of $1 billion and more, equal weight, monthly, 1973 to early 2017): 17.9% a year against 10.2% for the S&P 500 with dividends. A study of four such formulas in 1963–2022 (Schwartz and Hanauer, read in Quantpedia's summary) finds that all “show performance decay” after 2000.",
  },
  piotroski: {
    name: "High F-score among the cheapest fifth",
    rule: `Piotroski: among the fifth of companies with the highest book-to-market, those scoring ${PIOTROSKI_HIGH} or 9 of the nine signals.`,
    reading: "Book-to-market is shareholders' equity at the last balance sheet over the market value; a company counts only with all nine signals read.",
    published: RULE_SET_RECORDS.piotroski,
  },
  graham: {
    name: "Graham's enterprising list",
    rule: "Graham: every one of the seven conditions of the list for the enterprising investor passes.",
    reading: "The debt test is read on all debt and the price test on equity less goodwill and intangibles; AAII's screen reads long-term debt and book value.",
    published: RULE_SET_RECORDS.graham,
  },
  lynch: {
    name: "P/E at half the growth rate",
    rule: "Lynch: a P/E of half the growth rate or less, his “very positive”.",
    reading: "The growth rate is the compound growth of diluted earnings per share over five years (four or three where the statements hold no more); Lynch means his own judgement of the company. AAII's screen, whose record this is, adds six conditions, among them growth under 50% a year and no financial companies: a growth rate from earnings near zero makes the ratio small.",
    published: RULE_SET_RECORDS.lynch,
  },
  buffett: {
    name: "Buffett's three rules stacked",
    rule: "Net margin of 20% or more, long-term debt within four years of earnings and overhead under 30% of gross profit at the latest fiscal year, outside finance, energy, utilities and real estate.",
    reading: null,
    published: "Our test b1 (the owner's $10M account among S&P 500 members, November 2019 to November 2026): ahead of the index without the four sectors by 1.5 points a year (t 1.11), and ahead of its own sector's index in 2 of 7 sectors: a lean to technology, not stock picking.",
  },
  avoid: {
    name: "Avoid list: two or more warning signs",
    rule: "Raised by two or more of the four statement warning signs (manipulation score, growth in net operating assets, net share issuance, asset growth), among companies read by at least two.",
    reading: null,
    published: null,
  },
};

const ascending = (value: (row: DeskAnalysisRow) => number) => (a: DeskAnalysisRow, b: DeskAnalysisRow) => value(a) - value(b) || a.cik - b.cik;

/**
 * Every screen's members among `rows`. `sectors` gives each company's sector (the three Buffett rules are read
 * outside four of them). Also the lowest book-to-market of the fifth Piotroski's screen is read in.
 */
export function referenceScreens(rows: DeskAnalysisRow[], sectors: Map<number, string | null>): { screens: DeskReferenceScreen[]; bookToMarketCut: number | null } {
  const pick = (eligible: DeskAnalysisRow[], passes: (row: DeskAnalysisRow) => boolean, order?: (a: DeskAnalysisRow, b: DeskAnalysisRow) => number) => {
    const members = eligible.filter(passes);
    return { eligible: eligible.length, members: (order ? members.sort(order) : members).map((row) => row.cik) };
  };

  const ranked = rows.filter((row) => row.magicRank !== null);
  const magic = pick(ranked, (row) => row.magicRank! <= MAGIC_HELD, ascending((row) => row.magicRank!));

  // the 30 lowest multiples; companies level with the thirtieth are all kept
  const multiples = rows.filter((row) => row.enterpriseMultiple !== null).sort(ascending((row) => row.enterpriseMultiple!));
  const last = multiples[Math.min(ACQUIRERS_HELD, multiples.length) - 1]?.enterpriseMultiple ?? null;
  const acquirers = pick(multiples, (row) => last !== null && row.enterpriseMultiple! <= last);

  // book-to-market is the inverse of the price to book: the cheapest fifth has the lowest price to book
  const priced = rows.filter((row) => row.priceToBook !== null).sort(ascending((row) => row.priceToBook!));
  const fifth = priced.slice(0, Math.floor(priced.length / 5));
  const bookToMarketCut = fifth.length ? 1 / fifth.at(-1)!.priceToBook! : null;
  const piotroski = pick(fifth.filter((row) => row.fScore?.read === 9), (row) => row.fScore!.passed >= PIOTROSKI_HIGH, (a, b) => b.fScore!.passed - a.fScore!.passed || a.priceToBook! - b.priceToBook! || a.cik - b.cik);

  const graham = pick(rows.filter((row) => row.graham?.read === 7), (row) => row.graham!.passed === 7);
  const lynch = pick(rows.filter((row) => row.peg !== null), (row) => row.peg! <= LYNCH_VERY_POSITIVE, ascending((row) => row.peg!));
  const buffett = pick(rows.filter((row) => row.buffett?.stacked.of === 3 && !LESS_MEANINGFUL_SECTORS.has(sectors.get(row.cik) ?? "")), (row) => row.buffett!.stacked.passed === 3);

  const signs = (list: DeskProfileFlag[]) => STATEMENT_SIGNS.filter((flag) => list.includes(flag)).length;
  const avoid = pick(rows.filter((row) => row.flags !== null && signs(row.flags.read) >= 2), (row) => signs(row.flags!.raised) >= 2, (a, b) => signs(b.flags!.raised) - signs(a.flags!.raised) || a.cik - b.cik);

  const found: Record<DeskReferenceScreenKey, { eligible: number; members: number[] }> = { magic, acquirers, piotroski, graham, lynch, buffett, avoid };
  return { screens: DESK_REFERENCE_SCREENS.map((key) => ({ key, ...found[key] })), bookToMarketCut };
}
