/**
 * Fund flows: what the tracked 13F filers bought and sold each quarter, where the money went, what happened to
 * it afterwards, and how funds and companies connect. Built locally by scripts/build-fund-flows.mts into
 * worker/.runs/desk-flows/ (overview.json, fund/<cik>.json, company/<cik>.json) and read by the desk.
 *
 * What a 13F can and cannot say, and how every number here is made:
 * - A filing is a quarter-end snapshot of holdings, public up to 45 days later. Nothing inside a quarter is seen.
 * - A position is the sum of all rows a filing states for a security (a filer lists one security once per manager
 *   and voting arrangement). Options and bonds in the filings are not holdings of shares and are kept apart.
 * - A flow is the change in shares between two quarter ends, corrected for stock splits, valued at the later
 *   quarter-end price. It is trading, not price drift. Only funds that filed both quarters are counted.
 * - Rotation between sectors is an ESTIMATE: each fund's sales are paired with the same fund's purchases of the
 *   quarter in proportion; the unpaired remainder enters from or leaves to "outside the covered stocks".
 * - Returns use stored total-return closes at quarter ends. "Paper" returns hold a quarter-end book for one
 *   quarter; trade outcomes follow the dollars bought and sold from the quarter end (the fund's own view) and
 *   from the filing deadline 45 days later (what a reader of the filings could have followed).
 */
export const FUND_FLOWS_SCHEMA_VERSION = 1;
export const FLOW_OUTSIDE = "Outside";

export interface FlowLink {
  from: string;
  to: string;
  usd: number;
}

export interface FlowSectorRow {
  sector: string;
  bought: number;
  sold: number;
  net: number;
  held: number;
}

export interface FlowCompanyRow {
  cik: number;
  ticker: string;
  net: number;
  bought: number;
  sold: number;
  buyers: number;
  sellers: number;
  opened: number;
  closed: number;
}

export interface FlowFundRow {
  cik: number;
  net: number;
  bought: number;
  sold: number;
}

/** Value-weighted total return of the dollars bought and of the dollars sold in a quarter, over a horizon. */
export interface FlowOutcome {
  bought: number | null;
  sold: number | null;
  /** bought − sold: positive when the money went the right way. */
  spread: number | null;
}

export interface FlowQuarter {
  /** Quarter-end date of the later filing; flows run from `previous` to it. */
  quarter: string;
  previous: string;
  funds: number;
  fundsLeftOut: number;
  /** Funds left out because their book changed far beyond what the market explains (a reporting change). */
  reportingChanges: string[];
  bought: number;
  sold: number;
  net: number;
  held: number;
  sectors: FlowSectorRow[];
  rotation: FlowLink[];
  topBought: FlowCompanyRow[];
  topSold: FlowCompanyRow[];
  topBuyers: FlowFundRow[];
  topSellers: FlowFundRow[];
  /**
   * Every company the counted funds hold this quarter: [cik, net flow, value held, total return of the stock from
   * this quarter end to the latest close].
   */
  companyFlows: [cik: number, net: number, held: number, since: number | null][];
  /** Every counted fund: [cik, bought, sold]. */
  fundFlows: [number, number, number][];
  /** Split corrections applied in this pair of quarters ("NVDA ×10"). */
  splits: string[];
  /**
   * Companies most of whose holders appear in this quarter at once: a listing, a spin-off or a share exchange, not
   * purchases. They are left out of this quarter's flows and counted from the next.
   */
  listed: string[];
  /**
   * Where every fund that reported this quarter stands in the hall: `[fund CIK, home sector, sector, stake, …]`.
   * Sectors are indexes into `FundFlowsOverview.sectorNames` (−1: no home); a stake is per mille of the fund's book.
   * Home is the sector of its biggest sizable net purchase of the quarter (1.5% of its book or more), else where it
   * leans most against all funds (3 points or more), else its largest holding; it visits up to three other sectors
   * where it bought 1.5% of its book or leans 5 points or more (worker/lib/fund-flows.ts `fundPlace`).
   */
  places: number[][];
  /**
   * How each fund's book did in the quarter: `[fund CIK, return]`, the return of its book as reported at the previous
   * quarter end, held through this quarter (its trades inside the quarter are not seen), for every fund with both
   * reports. Against `allFundsReturn` it tells the quarter's winners from its losers in the hall.
   */
  fundReturns: [cik: number, paperReturn: number][];
  /** What followed, from the quarter end: over the next quarter, the next four, and to the latest close. */
  next1: FlowOutcome;
  next4: FlowOutcome;
  toDate: FlowOutcome;
  /** The same over one quarter, started at the filing deadline (45 days after the quarter end). */
  followed: FlowOutcome;
  /** Paper return of the quarter: all tracked funds' previous book held through this quarter, and SPY. */
  allFundsReturn: number | null;
  benchmarkReturn: number | null;
  /** CPI index level of the quarter-end month (or the latest published before it). */
  cpi: number | null;
}

export type FundCategory = "index" | "manager" | "quant" | "hedge" | "pension" | "bank";

export const FUND_CATEGORY_LABEL: Record<FundCategory, string> = {
  index: "Index giants",
  manager: "Asset managers",
  quant: "Quant and trading firms",
  hedge: "Hedge funds and activists",
  pension: "Pensions and sovereign funds",
  bank: "Banks, insurers and wealth platforms",
};

export interface FlowFundDirectoryRow {
  cik: number;
  name: string;
  category: FundCategory;
  tags: string[];
  /** Quarter of the fund's latest report; older than the overview's latest when the filer stopped or was replaced. */
  latestQuarter: string;
  /** Value of the covered stocks at that quarter, and the whole 13F book. */
  tracked: number;
  book: number | null;
  positions: number;
  top10Share: number | null;
  /** Median share of the book traded per quarter (the smaller of bought and sold over the average book). */
  turnover: number | null;
  quarters: number;
  /** Latest quarter's net flow. */
  net: number | null;
  /** Growth of one dollar in the fund's reported books since its first quarter here, and the same for all funds. */
  growth: number | null;
  growthAllFunds: number | null;
  /** Average spread (bought − sold) of its trades over the following four quarters. */
  tradeSpread4: number | null;
  /**
   * Date of the filer's first electronic SEC filing (EDGAR's records begin in 1993-1996), the hall's measure of the
   * firm's age. Optional: files built before it have none.
   */
  firstFiled?: string | null;
}

export interface FlowCompanyDirectoryRow {
  cik: number;
  ticker: string;
  name: string;
  sector: string;
  /** Latest quarter: value held, number of holders and net flow. */
  held: number;
  holders: number;
  net: number;
  /**
   * The US state of the company's business address (two letters) from its SEC record, today's address; null when
   * the address is abroad or not stated. Optional: files built before it have none.
   */
  hq?: string | null;
}

export interface FundFlowsOverview {
  schemaVersion: typeof FUND_FLOWS_SCHEMA_VERSION;
  generatedAt: string;
  codeVersion: string;
  /** The fund books the flows were built from (contracts/fund-books.ts) and the number of filings behind them. */
  books: { generatedAt: string; codeVersion: string; filings: number };
  /** Sectors with a bookcase, largest holding first; `FlowQuarter.places` points into this list. */
  sectorNames: string[];
  /** First quarter end of the history (the base of every growth index) and the latest complete one. */
  firstQuarter: string;
  latestQuarter: string;
  /** A newer quarter whose filing window is still open, with the funds filed so far; not used for flows. */
  openQuarter: { quarter: string; funds: number } | null;
  latestPriceDate: string | null;
  quarters: FlowQuarter[];
  funds: FlowFundDirectoryRow[];
  companies: FlowCompanyDirectoryRow[];
}

export interface FundSeriesPoint {
  quarter: string;
  tracked: number;
  book: number | null;
  positions: number;
  bought: number | null;
  sold: number | null;
  net: number | null;
  /** Paper return of the quarter (previous book held through it) and the growth index it builds (1 at the start). */
  paperReturn: number | null;
  growth: number | null;
  growthAllFunds: number | null;
  /** CPI index level of the quarter, to restate growth after inflation. */
  cpi: number | null;
  /** Outcome of the quarter's trades over the next four quarters. */
  next4: FlowOutcome;
}

export interface FundPosition {
  cik: number;
  ticker: string;
  name: string;
  sector: string;
  usd: number;
  weight: number;
  heldSince: string;
  /** Latest quarter's flow in this position (0 when unchanged). */
  flow: number;
}

export interface FundMove {
  cik: number;
  ticker: string;
  usd: number;
  kind: "new" | "add" | "trim" | "exit";
  /** Total return of the stock from that quarter end to the latest close. */
  since: number | null;
}

export interface FundFlowsFund {
  cik: number;
  name: string;
  category: FundCategory;
  tags: string[];
  /** Sentences written from the fund's own record. */
  story: string[];
  /** Value of the covered shares underlying the put and call options in its latest filing; null when it reports none. */
  options: { puts: number; calls: number } | null;
  latestQuarter: string;
  tracked: number;
  book: number | null;
  positions: number;
  top10Share: number | null;
  effectivePositions: number | null;
  turnover: number | null;
  holdingYears: number | null;
  series: FundSeriesPoint[];
  /** Latest sector weights against the weights of all tracked funds together. */
  sectors: { sector: string; weight: number; allFunds: number }[];
  topPositions: FundPosition[];
  /** Per quarter, newest first: the largest purchases and sales. */
  moves: { quarter: string; buys: FundMove[]; sells: FundMove[] }[];
  /** Funds whose latest books overlap most with this one (cosine of position weights). */
  alike: { cik: number; name: string; overlap: number }[];
}

export interface CompanySeriesPoint {
  quarter: string;
  net: number;
  bought: number;
  sold: number;
  buyers: number;
  sellers: number;
  opened: number;
  closed: number;
  holders: number;
  held: number;
  /** Total return of the stock over the following quarter and over the following four. */
  next1: number | null;
  next4: number | null;
}

export interface CompanyFundRow {
  cik: number;
  name: string;
  usd: number;
  kind?: "new" | "add" | "trim" | "exit";
  /** Weight of the position in the fund's covered book (holders list). */
  weight?: number;
}

export interface FundFlowsCompany {
  cik: number;
  ticker: string;
  name: string;
  sector: string;
  series: CompanySeriesPoint[];
  holders: CompanyFundRow[];
  /** Per quarter, newest first: who bought and who sold most. */
  quarters: { quarter: string; buyers: CompanyFundRow[]; sellers: CompanyFundRow[] }[];
}

/**
 * One company's quarter in the accumulation ranking (worker/lib/fund-flows.ts `accumulationPoints`), counted over the
 * funds that filed both quarter ends: the value they held at the later one, what they bought less sold (at its price),
 * the same two for the index-like books (category "index"), how many of them bought, sold, opened and closed a
 * position, and the stock's total return from the quarter's filing deadline (45 days after its end) to the latest
 * close. `held − net` is the start holding at the later price, so `net ÷ (held − net)` is the change in the funds' shares.
 */
export type AccumulationPoint = [held: number, net: number, indexHeld: number, indexNet: number, buyers: number, sellers: number, opened: number, closed: number, since: number | null];

export const FUND_ACCUMULATION_SCHEMA_VERSION = 1;

/** worker/.runs/desk-flows/accumulation.json: the last four flow quarters of every covered company, for the Ownership page. */
export interface FundAccumulationFile {
  schemaVersion: typeof FUND_ACCUMULATION_SCHEMA_VERSION;
  generatedAt: string;
  codeVersion: string;
  /** First quarter of the fund books: a company first held then was held before the books begin. */
  firstQuarter: string;
  latestPriceDate: string | null;
  /** Oldest first; `deadline` is the 13F filing deadline of the quarter. */
  quarters: { quarter: string; previous: string; funds: number; indexFunds: number; deadline: string }[];
  companies: {
    cik: number;
    ticker: string;
    name: string;
    sector: string;
    /** First quarter any tracked fund held it. */
    firstHeld: string;
    /** One per quarter of `quarters`; null when no counted fund held or traded it. */
    points: (AccumulationPoint | null)[];
  }[];
}

/**
 * The insiders of the money map: per calendar quarter, the people who bought or sold their own company's shares on the
 * open market, largest first (scripts/build-flow-insiders.mts from the insider standard; public Form 4 reports).
 */
export interface FlowInsiderRow {
  /** The reporting person's SEC CIK and name as filed ("Ullal Jayshree"); the title is the officer title, or Director. */
  person: number;
  name: string;
  title: string | null;
  /** The company (issuer) CIK. */
  cik: number;
  bought: number;
  sold: number;
  lines: number;
}
export interface FlowInsidersFile {
  schemaVersion: 1;
  builtAt: string;
  insiderBuild: string;
  quarters: Record<string, FlowInsiderRow[]>;
}

/**
 * Schedule 13D stakes of more than 5% in our companies, per calendar quarter of filing (scripts/build-flow-activists.mts
 * from the cached SEC filings): the latest filing of each filer and company in the quarter, against its previous one.
 */
export interface FlowActivistRow {
  /** The first reporting person on the cover, as filed. */
  filer: string;
  key: string;
  cik: number;
  percent: number | null;
  previous: number | null;
  shares: number | null;
  kind: "new" | "raised" | "cut" | "held" | "exited";
  filed: string;
  filings: number;
  /** How the company was found: the cover's CUSIP, or the issuer's name against the filing's folder. */
  how: "cusip" | "name";
}
export interface FlowActivistsFile {
  schemaVersion: 1;
  builtAt: string;
  quarters: Record<string, FlowActivistRow[]>;
}

/**
 * Members of Congress trading our companies' stock, per calendar quarter of the trade, largest first
 * (scripts/build-flow-politicians.mts from the accepted Congress archive: House and Senate periodic transaction reports).
 * One row per member and company; amounts are the reported ranges summed, [low, high], never a point value.
 */
export interface FlowPoliticianRow {
  /** As filed, first name first ("Nancy Pelosi"). */
  member: string;
  chamber: "house" | "senate";
  /** House seat as filed ("CA-12"); the Senate's reports name no state. */
  seat: string | null;
  cik: number;
  bought: [number, number];
  sold: [number, number];
  trades: number;
  /** Whose trades they were, as filed. */
  owners: ("member" | "spouse" | "joint" | "child")[];
  firstTrade: string;
  lastTrade: string;
  lastFiled: string;
  /** The longest wait between a trade and its report, in days. */
  maxLagDays: number;
}
export interface FlowPoliticiansFile {
  schemaVersion: 1;
  builtAt: string;
  source: string;
  quarters: Record<string, FlowPoliticianRow[]>;
}

/**
 * Trading: how much of each company, sector and the market changed hands, week by week (owner, 2026-11-28: volume flow
 * per company, peers, sector and the market; scripts/build-flow-trading.mts → worker/.runs/desk-flows/trading.json and
 * trading/<cik>.json).
 * - Dollar volume = shares traded × close, from the stored daily Schwab bars (regular session, consolidated volume).
 * - "Against normal" = the week's dollar volume over what the company usually trades: the week's sessions × the median
 *   daily dollar volume of the 20 sessions before the week. 1 = a normal week, 2 = twice the usual.
 * - Daily bars cannot tell buying from selling (every share bought is sold; a split from one bar only restates the
 *   day's move), so trading has no direction here. Real money in and out comes from ETF share counts (`etf`): a fund
 *   creates or cancels shares when money arrives or leaves, so a change in its shares outstanding × its price is a
 *   real flow. Counts are as Schwab reported them between two captures; the session a change belongs to is still
 *   being measured.
 */
export interface FlowTradingWeek {
  /** The week's last session (YYYY-MM-DD). */
  end: string;
  sessions: number;
}
export interface FlowTradingSeries {
  /** Dollar volume per week, null when the company did not trade or was not covered. */
  dollars: (number | null)[];
  /** Against normal per week (1 = usual), null without 10 earlier sessions. */
  vsNormal: (number | null)[];
  /** Net buying per week (see FlowBuySell): (buy − sell) / (buy + sell) of the dollars traded, −1..+1; null without
   *  intraday bars for most of the week. */
  net?: (number | null)[];
}
/**
 * Buy and sell, estimated from intraday bars (worker/lib/buy-sell.ts). Every share bought was also sold; "buying" is
 * volume that traded on an up-move (tick rule), the usual reading of which side was in a hurry. 1-minute bars where
 * Schwab still has them, 5-minute bars before. An estimate, not trade-by-trade data.
 */
export interface FlowBuySell {
  /** First session with any intraday bars, and with 1-minute bars. */
  from: string | null;
  oneMinuteFrom: string | null;
  /** Companies of the map with intraday bars. */
  companies: number;
  method: string;
}
export interface FlowTradingSector extends FlowTradingSeries {
  sector: string;
  /** Share of all covered companies' dollar volume per week (0..1). */
  share: (number | null)[];
  /** The SPDR sector fund that holds the sector. */
  fund: string;
}
export interface FlowEtfFlow {
  fund: string;
  group: "market" | "sector" | "industry";
  covers: string;
  /** Net dollars in (+) or out (−) per week, null before the counts start. */
  dollars: (number | null)[];
  /** First and last capture used. */
  from: string | null;
  to: string | null;
}
export interface FlowTradingFile {
  schemaVersion: 1;
  builtAt: string;
  latestSession: string;
  weeks: FlowTradingWeek[];
  /** Per company of the money map, in the overview's order: [cik, dollars per week, against normal per week, net
   *  buying per week (optional, FlowTradingSeries.net)]. */
  companies: [number, (number | null)[], (number | null)[], ((number | null)[])?][];
  market: FlowTradingSeries & { companies: number[] };
  sectors: FlowTradingSector[];
  etf: FlowEtfFlow[];
  /** Present when intraday bars were read. */
  buySell?: FlowBuySell | null;
  source: string;
}
export interface FlowTradingPeer {
  cik: number;
  ticker: string;
  /** Residual daily co-movement after the market over the two years before the quarter end. */
  corr: number;
  /** The peer's latest week against normal. */
  vsNormal: number | null;
}
export interface FlowTradingCompany {
  schemaVersion: 1;
  builtAt: string;
  cik: number;
  ticker: string;
  sector: string | null;
  /** The last sessions: date, dollar volume, against the 20 sessions before (1 = usual), net buying −1..+1 (optional;
   *  null without intraday bars that day). */
  days: [string, number, number | null, (number | null)?][];
  /** How the net buying was estimated, when present. */
  buySell?: FlowBuySell | null;
  peers: {
    quarter: string;
    /** "confirmed": move together and share an industry ETF; "measured-only": the company sits in no industry ETF. */
    basis: "confirmed" | "measured-only";
    funds: string[];
    list: FlowTradingPeer[];
    /** Peers' combined latest week against normal. */
    vsNormal: number | null;
    /** Peers' combined net buying in the latest week (optional). */
    net?: number | null;
  } | null;
}
