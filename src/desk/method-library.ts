/**
 * The method library (strategy plan of 2026-12-08, stage 3 part C): every method the desk runs on a company's own
 * statements and price, each with what it reads, where the rule was read, our reading where it departs, the record of
 * the rule and where it shows on the desk.
 *
 * Nothing here restates a card's rule. The rows, the rules and their hovers come from the modules that draw the cards
 * (company-profile.ts, economics.ts, quality.ts, rule-sets.ts, reference-screens.ts, sector-sets.ts), read over a
 * statements file that holds no figure (SKELETON): a card whose rule changes has a changed entry here, and the library
 * cannot say another rule than the card runs. The portfolio rules are the Portfolio page's own (portfolio-rules.ts),
 * taken whole: its sentences and its links.
 *
 * Written here and nowhere else: each group's own sentences, the links of the sources, and the entries of the card
 * "What the price assumes" (priced-in.ts keeps its definitions in its header). Every link is one the research of
 * 2026-12-08 read (notes "Evidence based investing strategies" on D:, files accounting_quality_scores.md,
 * gaps_business_economics_definitions.md, gaps_price_implied_expectations_definitions.md, gaps_investor_book_rules.md,
 * practitioner_stock_screens.md, gaps_sector_bank_ratios.md, gaps_sector_financial_firms.md); a source the notes hold
 * no link for is named without one.
 */
import { DESK_COMPANY_SCHEMA_VERSION, DESK_PROFILE_FLAGS, DESK_QUALITY_PARTS, DESK_REFERENCE_SCREENS, DESK_SECTOR_SETS, type DeskCompanyStatements, type DeskSectorSetKey } from "@contracts/desk-company";
import { FACTOR_META } from "../../api/services/factor-meta";
import { FLAG_ABOUT, FLAG_LABEL, QUALITY_ABOUT, QUALITY_LABEL } from "./company-profile";
import { economicsView } from "./economics";
import { magicMeasures } from "./magic-formula";
import { PORTFOLIO_RULES, PORTFOLIO_RULES_ABOUT } from "./portfolio-rules";
import { qualityView } from "./quality";
import { REFERENCE_SCREENS } from "./reference-screens";
import { AAII_NOTE, ruleSetsView, type RuleSetKey } from "./rule-sets";
import { sectorSetView } from "./sector-sets";

export interface MethodEntry {
  key: string;
  name: string;
  /** The source's threshold or question, where the method has one. */
  rule?: string;
  /** How the figure is read. */
  about: string;
  /** A heading inside the group (the card's own sections). */
  section?: string;
  /** Opens the entry elsewhere on the desk (the factor wiki's definitions). */
  to?: string;
}

export interface MethodLink {
  label: string;
  href: string;
}

/** Which of our own tests rides along with the group, read from the profile file like the cards do. */
export type MethodTest = "flags" | "tilt";

export interface MethodGroup {
  key: string;
  title: string;
  /** The book, paper or rule the group comes from. */
  source: string;
  about: string;
  /** Our reading where it departs from the source. */
  reading?: string;
  /** What of the source is not read from data. */
  unread?: string;
  /** The record of the rule as published, or that the sources claim none. */
  record: string;
  test?: MethodTest;
  links: MethodLink[];
  /** Where the method shows on the desk. */
  shown: Array<{ label: string; to?: string }>;
  /** The headings of the entries' columns: the name, the source's rule, how it is read. */
  columns: { name: string; rule?: string; about?: string };
  entries: MethodEntry[];
}

const quarter = (end: string, fq: number) => ({ end, fy: 2026, fq, form: "10-Q", filed: end });
/** A statements file with four reported quarters and no figure but one: enough for every card module to list its lines. */
const SKELETON: DeskCompanyStatements = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: 0, ticker: "", name: "", standard: "", standardGeneratedAt: "", builtAt: "",
  quarters: [quarter("2025-12-31", 1), quarter("2026-03-31", 2), quarter("2026-06-30", 3), quarter("2026-09-30", 4)],
  statements: { income: [], balance: [], cashflow: [] },
  years: [],
  annual: { income: [], balance: [], cashflow: [] },
  trailing: { income: [{ code: "revenue", cells: [null, null, null, { value: 1 }] }], balance: [], cashflow: [] },
};

const HXZ: MethodLink = { label: "Hou, Xue and Zhang (2020), the measures as replicated", href: "https://theinvestmentcapm.com/uploads/1/2/2/6/122679606/houxuezhang2020rfs.pdf" };
const AAII: MethodLink = { label: "AAII, stock screens' performance", href: "https://www.aaii.com/stock-screens/performance" };
const COMPANY_PAGE = { label: "Every company page" };
const ANALYSIS = { label: "Screener, Analysis columns", to: "/desk/screener?view=analysis" };

const RULE_SET_LINKS: Record<RuleSetKey, MethodLink[]> = {
  graham: [{ label: "GrahamValue, the list of chapter 15 (GuruFocus, 2012)", href: "https://www.gurufocus.com/news/199602/how-to-build-a-complete-benjamin-graham-portfolio" }, AAII],
  lynch: [
    { label: "Lynch's price-to-growth sentences (tradingcenter.org)", href: "https://tradingcenter.org/index.php/trade/equities/138-stock-market-formula" },
    { label: "Lynch's final checklist (ValueWalk, 2017)", href: "https://www.valuewalk.com/peter-lynch-final-checklist/" }, AAII,
  ],
  greenblatt: [
    { label: "Magic formula investing (Wikipedia's summary of the book)", href: "https://en.wikipedia.org/wiki/Magic_formula_investing" },
    { label: "Kreft (2022), a replication", href: "https://thesis.eur.nl/pub/65582/MasterThesis_MartijnKreft_474788.pdf" }, AAII,
  ],
  piotroski: [{ label: "Piotroski (2000)", href: "https://tevgeniou.github.io/EquityRiskFactors/bibliography/ValueInvestingReview.pdf" }, HXZ, AAII],
  fundsmith: [{ label: "Fundsmith, letter to shareholders for 2025", href: "https://www.fundsmith.eu/media/wddli1yq/2025-annual-letter-to-sicav-shareholders.pdf" }],
  dorsey: [{ label: "Dorsey (2004), the book's table of contents (Wiley)", href: "https://content.e-bookshelf.de/media/reading/L-584241-2c3be8905f.pdf" }],
  fisher: [{ label: "Fisher's fifteen points (Novel Investor)", href: "https://novelinvestor.com/philip-fishers-15-points/" }, AAII],
};

const RULE_SET_NOUN: Record<RuleSetKey, string> = {
  graham: "list for the enterprising investor", lynch: "price-to-growth checks", greenblatt: "magic formula", piotroski: "F-score",
  fundsmith: "measures", dorsey: "ten-minute test", fisher: "fifteen points",
};

const RULE_SET_SHOWN: Partial<Record<RuleSetKey, Array<{ label: string; to?: string }>>> = {
  graham: [COMPANY_PAGE, ANALYSIS, { label: "Reference screen: Graham's list", to: "/desk/screener?ref=graham" }],
  lynch: [COMPANY_PAGE, ANALYSIS, { label: "Reference screen: P/E at half the growth rate", to: "/desk/screener?ref=lynch" }],
  greenblatt: [COMPANY_PAGE, ANALYSIS, { label: "Reference screen: magic formula", to: "/desk/screener?ref=magic" }],
  piotroski: [COMPANY_PAGE, ANALYSIS, { label: "Reference screen: high F-score", to: "/desk/screener?ref=piotroski" }],
};

function ruleSetGroups(): MethodGroup[] {
  const market = { sector: null, marketValue: null, close: null, eps: null, pe: null, dividendsLastYear: null, magic: magicMeasures(null, { cik: 0, sector: null, marketValue: null }) };
  return (ruleSetsView(SKELETON, market)?.sets ?? []).map((set) => ({
    key: set.key,
    title: `${set.investor}'s ${RULE_SET_NOUN[set.key]}`,
    source: set.source,
    about: set.about,
    // the card's sentence points at its own page
    unread: set.unread?.replaceAll("on this page", "on the company page"),
    record: set.record,
    links: RULE_SET_LINKS[set.key],
    shown: RULE_SET_SHOWN[set.key] ?? [COMPANY_PAGE],
    columns: { name: "Line", rule: "The source's rule", about: "How it is read" },
    entries: set.lines.map((line) => ({ key: `${set.key}-${line.key}`, name: line.label, rule: line.rule, about: line.about })),
  }));
}

const FINANCIAL_FIRMS: MethodLink = { label: "Damodaran (2009), Valuing Financial Service Firms", href: "https://pages.stern.nyu.edu/~adamodar/pdfiles/papers/finfirm09.pdf" };

const SECTOR_SET_LINKS: Record<DeskSectorSetKey, MethodLink[]> = {
  bank: [
    { label: "Federal Reserve, A User's Guide for the Bank Holding Company Performance Report (March 2026)", href: "https://www.federalreserve.gov/publications/files/2026-03-UGBHCPR.pdf" },
    { label: "FFIEC, Uniform Bank Performance Report User's Guide, Summary Ratios (November 2026)", href: "https://cdr.ffiec.gov/CDRDownload/CDR/UserGuide/v191/FFIEC%20UBPR%20User%20Guide%20Summary%20Ratios--Page%201_2026-11-18.PDF" },
    { label: "FDIC, Quarterly Banking Profile, Notes to Users (third quarter 2026)", href: "https://www.fdic.gov/quarterly-banking-profile/qbp-notes-users-third-quarter-2026.pdf" },
    { label: "Federal Reserve, FR Y-9C: the report form and its instructions", href: "https://www.federalreserve.gov/apps/reportingforms/Report/Index/FR_Y-9C" },
    { label: "12 CFR 217.10, minimum capital requirements (eCFR)", href: "https://www.ecfr.gov/current/title-12/chapter-II/subchapter-A/part-217/subpart-B/section-217.10" },
    FINANCIAL_FIRMS,
  ],
};

/** The sector sets: each line of a set as its card lists it, read over a company whose facts give nothing. */
function sectorSetGroups(): MethodGroup[] {
  return DESK_SECTOR_SETS.map((key) => {
    const { set, groups } = sectorSetView({ set: key, periods: [], figures: {}, averages: {} });
    return {
      key: `sector-${key}`,
      title: set.title,
      source: set.source,
      about: `${set.about} ${set.who}`,
      reading: set.reading,
      unread: set.unread,
      record: set.record,
      links: SECTOR_SET_LINKS[key],
      shown: [{ label: `The company page of ${set.noun}` }],
      columns: { name: "Measure", about: "How it is read, and the regulator's definition" },
      entries: groups.flatMap((group) => group.rows.map((row) => ({ key: `sector-${key}-${row.key}`, name: row.label, about: row.about, section: group.title }))),
    };
  });
}

function build(): MethodGroup[] {
  const economics = economicsView(SKELETON);
  const buffett = qualityView(SKELETON);
  return [
    {
      key: "red-flags",
      title: "Red flags",
      source: "Five published warning signs (lab rule qf1)",
      about: "Read nightly for every company we hold from the standard fundamentals and the prices as traded. The manipulation score is raised above its fixed level and needs all eight of its indices; each other sign is raised in the highest tenth of the companies it reads. Companies of the Financials and Real Estate sectors are read for share issuance and volatility only.",
      record: "The published studies still find these signs in large companies, where the worst tenth does the damage. Our own test of each sign is below.",
      test: "flags",
      links: [
        { label: "Beneish, Lee and Nichols (2013), the manipulation score", href: "https://bpb-us-w2.wpmucdn.com/sites.udel.edu/dist/a/855/files/2020/07/Earnings-Manipulation-and-Expected-Returns.pdf" },
        { label: "Hirshleifer, Hou, Teoh and Zhang (2004), net operating assets", href: "https://ideas.repec.org/a/eee/jaecon/v38y2004ip297-331.html" },
        { label: "Pontiff and Woodgate (2008), share issuance", href: "https://econpapers.repec.org/RePEc:bla:jfinan:v:63:y:2008:i:2:p:921-945" },
        { label: "Cooper, Gulen and Schill (2008), asset growth", href: "https://econpapers.repec.org/RePEc:bla:jfinan:v:63:y:2008:i:4:p:1609-1651" },
        { label: "Baker, Bradley and Wurgler (2011), volatility", href: "http://people.stern.nyu.edu/jwurgler/papers/faj-benchmarks.pdf" },
        HXZ,
      ],
      shown: [COMPANY_PAGE, ANALYSIS, { label: "Reference screen: avoid list", to: "/desk/screener?ref=avoid" }],
      columns: { name: "Sign", rule: "Raised", about: "What it reads" },
      entries: DESK_PROFILE_FLAGS.map((flag) => ({ key: `flag-${flag}`, name: FLAG_LABEL[flag], about: FLAG_ABOUT[flag] })),
    },
    {
      key: "quality-profile",
      title: "Quality profile",
      source: "Five quality readings and their mean (lab rule qf1)",
      about: "Each reading is ranked among the companies of the same sector; the score is the mean of the five ranks, set before any test. Formed for companies outside finance and real estate whose statements carry the lines the readings need.",
      record: "Among profitability measures, cash-based operating profitability is the strongest in the value-weighted replication: 0.63% a month between the highest and the lowest tenth, t 3.57, in 1967–2016 (Hou, Xue and Zhang 2020). Our own test of the score is below.",
      test: "tilt",
      links: [
        { label: "Ball, Gerakos, Linnainmaa and Nikolaev (2016), cash-based operating profitability", href: "https://ideas.repec.org/a/eee/jfinec/v121y2016i1p28-45.html" },
        { label: "Gray and Vogel (2012), valuation measures", href: "https://alphaarchitect.com/wp-content/uploads/2022/11/AAJPMFall12AnalyzingValuationMeasures.pdf" },
        HXZ,
      ],
      shown: [COMPANY_PAGE, ANALYSIS],
      columns: { name: "Reading", about: "What it reads" },
      entries: DESK_QUALITY_PARTS.map((part) => ({ key: `quality-${part}`, name: QUALITY_LABEL[part], about: QUALITY_ABOUT[part] })),
    },
    {
      key: "business-economics",
      title: "Business economics",
      source: "The CFA Institute curriculum's ratio set, Damodaran, Mauboussin and Callahan, Nissim and Penman, Buffett's 1986 letter",
      about: "Published measurements of a business from its own statements, for each fiscal year and the last four quarters, as first reported. Financial companies are left out, as in the sources: banks, insurers, brokers, lenders, investment firms and real estate trusts.",
      reading: "Operating income is the filed line, else pre-tax income plus interest expense. The tax rate is the year's own. Cash is cash and equivalents, current investments and long-term marketable securities. No figure is formed from a line the statements do not carry. A company of the Financials or Real Estate sector that sells a service for a fee and borrows to finance itself is read (payment networks and processors, exchanges with data and rating firms, insurance brokers, real estate services): Damodaran names banks, insurance companies, investment banks and investment firms as the financial firms, and his own industry tables print no return on capital for the group that holds the payment networks and the exchanges.",
      record: "Measurement only: the sources claim no return for these figures, and no test of ours stands behind them.",
      links: [
        { label: "Damodaran (2007), return on capital, on invested capital and on equity", href: "https://pages.stern.nyu.edu/~adamodar/pdfiles/papers/returnmeasures.pdf" },
        { label: "Mauboussin and Callahan (2014), Calculating Return on Invested Capital", href: "https://www.shareholderforum.com/returns/Library/20140604_Mauboussin-Callahan.pdf" },
        { label: "Nissim and Penman (2001), ratio analysis", href: "https://business.columbia.edu/sites/default/files-efs/pubfiles/1063/nissimpenmanratio.pdf" },
        { label: "CFA Institute, financial analysis techniques", href: "https://www.cfainstitute.org/insights/professional-learning/refresher-readings/2026/financial-analysis-techniques" },
        { label: "Buffett, letter of 1986 (owner earnings)", href: "https://www.berkshirehathaway.com/letters/1986.html" },
        FINANCIAL_FIRMS,
      ],
      shown: [COMPANY_PAGE, ANALYSIS],
      columns: { name: "Measure", about: "How it is read" },
      entries: economics.groups.flatMap((group) => group.rows.map((row) => ({ key: `economics-${row.key}`, name: row.label, about: row.about, section: group.title }))),
    },
    {
      key: "price-assumes",
      title: "What the price assumes",
      source: "Rappaport and Mauboussin, price-implied expectations (“Expectations Investing”, its online tutorials; Mauboussin and Callahan 2014)",
      about: "The market value read backwards on the company's own statements: how much of it today's profit covers if it is held for ever, and what the company's own record must do to fill the rest. No forecast is made.",
      reading: "Every company is priced as risky as the market (beta 1), at equity premiums of 4, 5 and 6%. After the forecast years the profit is held level for ever, as in the authors' 1997 and 2014 papers. Operating profit is the filed figure of the last four quarters, charges and all, with the split at the record's median margin beside it. Financial companies are left out, as on the business economics card.",
      record: "A description of the price: the sources claim no return for these readings, and no test of ours stands behind them. The arithmetic repeats the authors' Domino's case.",
      links: [
        { label: "Expectations Investing, the online tutorials", href: "https://www.expectationsinvesting.com/tutorials" },
        { label: "Mauboussin and Callahan (2014), What Does a Price-Earnings Multiple Mean? (a copy)", href: "https://strawman.com/member/uploads/objects/a9/41159492407c5bf57c2e67861056bed2decf7d.pdf" },
        { label: "Mauboussin, Callahan and Majd (2016), The Base Rate Book (a copy)", href: "https://josephnoko.com/wp-content/uploads/2024/04/The-Base-Rate-Book-Michael-Mauboussin.pdf" },
      ],
      shown: [COMPANY_PAGE, { label: "Screener, Analysis: profit against the price", to: "/desk/screener?view=analysis" }],
      columns: { name: "Reading", about: "How it is read" },
      entries: [
        { key: "priced-steady", name: "Today's profit held for ever", about: "The operating profit of the last four quarters after tax over the cost of capital, plus cash and securities above 2% of sales, less debt: the steady-state value, as a share of the market value. The rest of the price is value still to be created." },
        { key: "priced-period", name: "Market-implied forecast period", about: "The years the record's drivers must hold for the value to reach the price, the profit level for ever after them; read between whole years, at most 25." },
        { key: "priced-growth", name: "Sales growth the price needs", about: "The compound sales growth over five and ten years that fills the rest of the price at the record's margin and capital rates, beside the base rates of sales growth after inflation of the 1,000 largest global companies of 1950 to 2015, by size." },
        { key: "priced-drivers", name: "The record's drivers", about: "From the longest record of five down to three years whose lines are all there: compound sales growth; the last four quarters' operating margin; tax expense over pre-tax income; capital spending and acquisitions less depreciation and amortization, over the sales added; the rise in working capital over the sales added." },
        { key: "priced-cost", name: "Cost of capital", about: "The 10-year Treasury yield plus the equity premium for the equity, the company's own interest rate after tax for the debt (the Treasury yield where the statements give none), weighted by the market value of the equity and the debt on the balance sheet." },
      ],
    },
    {
      key: "buffett",
      title: "Buffett's rules",
      source: "“Warren Buffett and the Interpretation of Financial Statements” (Buffett and Clark), as a video summarized it",
      about: "Eight tests read year by year on the company's own statements, as first reported. The rules were written for businesses outside finance, energy, utilities and real estate.",
      reading: "The ten-year earnings rule is read on net income, not earnings per share: the statements keep per-share figures as each year reported them, so a split would read as a collapse. The adjusted debt-to-equity adds back the buybacks of the years on record, not all treasury stock.",
      record: REFERENCE_SCREENS.buffett.published ?? "",
      links: [],
      shown: [COMPANY_PAGE, ANALYSIS, { label: "Reference screen: three rules stacked", to: "/desk/screener?ref=buffett" }],
      columns: { name: "Rule", rule: "Passes at" },
      entries: buffett.rules.map((rule) => ({ key: `buffett-${rule.key}`, name: rule.label, rule: rule.rule, about: "" })),
    },
    ...ruleSetGroups(),
    ...sectorSetGroups(),
    {
      key: "reference-screens",
      title: "Reference screens",
      source: "Rule r1, fixed on 2026-12-08 before the first close was logged (docs/engine/REFERENCE_SCREENS.md)",
      about: "Seven published screens formed over every company we hold by the cards' own modules, at one close. Each keeps its own record from the first logged close: one line a session, written the evening of the close and never rewritten; members held at equal weight and formed monthly; beside every company we hold at equal and market-value weight.",
      record: "The record of each rule as published is in its line. The screens' own records are descriptions from here on, never tests: no costs, one holding method for rules with different holding periods, and far too short until twelve monthly formations.",
      links: [
        { label: "Carlisle, the Acquirer's Multiple (the author's site)", href: "https://acquirersmultiple.com/acquirers-multiple/" },
        { label: "Carlisle, the book's exhibits and simulation details", href: "https://acquirersmultiple.com/wp-content/uploads/2019/06/The-Acquirers-Multiple-Exhibits-and-Simulation-Details.pdf" },
        AAII,
      ],
      shown: [{ label: "Screener, Reference screen", to: "/desk/screener?ref=magic" }],
      columns: { name: "Screen", rule: "Rule and our reading", about: "Record of the rule as published" },
      entries: DESK_REFERENCE_SCREENS.map((key) => {
        const info = REFERENCE_SCREENS[key];
        return { key: `screen-${key}`, name: info.name, rule: `${info.rule}${info.reading ? ` ${info.reading}` : ""}`, about: info.published ?? "Our test a1 of the companies flagged by two or more statement signs: see the red flags above.", to: `/desk/screener?ref=${key}` };
      }),
    },
    {
      key: "portfolio-rules",
      title: "Portfolio rules",
      source: "The portfolio literature as read on 2026-12-08, beside our own accounts and tests (src/desk/portfolio-rules.ts)",
      about: `${PORTFOLIO_RULES_ABOUT} Our simulated accounts follow the owner's rule of 30 November 2026: $10M at size weights with no company above 10%, set back to them each quarter, cash at the Treasury bill rate.`,
      record: "The research found no method with a verified record of beating size weights on return among large US shares after 2015 without a style tilt. What the sources measured is lower volatility, smaller falls, lower turnover and lower tax.",
      links: PORTFOLIO_RULES.flatMap((rule) => rule.links),
      shown: [{ label: "Portfolio", to: "/desk/portfolio" }],
      columns: { name: "Rule", rule: "What the source measured", about: "Our accounts and tests" },
      entries: PORTFOLIO_RULES.map((rule) => ({ key: `portfolio-${rule.key}`, name: rule.rule, rule: rule.evidence, about: rule.ours })),
    },
    {
      key: "factor-definitions",
      title: "Factor definitions",
      source: "The factor registry: the factor wiki's entries",
      about: "The ratios and scores of the factor registry, each with its formula, its academic source and, for the research audience, what our factor tests measured.",
      record: "No signal is claimed for any of them. What our factor tests measured stands beside each entry of the factor wiki, for the research audience.",
      links: [],
      shown: [{ label: "Factor wiki", to: "/desk/research/library/factors" }],
      columns: { name: "Factor", about: "What it is" },
      entries: FACTOR_META.map((factor) => ({ key: `factor-${factor.key}`, name: factor.name, about: factor.shortHint, to: `/desk/research/library/factors#${factor.key}` })),
    },
  ];
}

let groups: MethodGroup[] | null = null;
/** Every group of the library, in the order of the page. */
export function methodLibrary(): MethodGroup[] {
  return (groups ??= build());
}

/** The note under the rule sets' records: how AAII's figures were made. */
export const METHOD_AAII_NOTE = AAII_NOTE;

/**
 * What a query finds. A group whose title and source hold every word is kept whole; else the entries that hold every
 * word (with the group's title); else the group whole when one of its sentences holds the query as written (a long
 * sentence holds most single words, so the words alone would find every group).
 */
export function findMethods(all: MethodGroup[], query: string): MethodGroup[] {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return all;
  const phrase = words.join(" ");
  const has = (text: string) => { const lower = text.toLocaleLowerCase(); return words.every((word) => lower.includes(word)); };
  return all.flatMap((group) => {
    if (has(`${group.title} ${group.source}`)) return [group];
    const entries = group.entries.filter((entry) => has([group.title, entry.name, entry.rule ?? "", entry.about, entry.section ?? ""].join(" ")));
    if (entries.length) return [{ ...group, entries }];
    return [group.about, group.reading ?? "", group.record, group.unread ?? ""].some((text) => text.toLocaleLowerCase().includes(phrase)) ? [group] : [];
  });
}
