/**
 * Treasury auction results from the Bureau of the Fiscal Service's Fiscal Data API (rule ta1). Pure: the collector
 * (worker/treasury-auctions-fetch.mts) fetches and stores, this module reads the tables' rows into one record a
 * security and keeps what the archive knew when.
 *
 * - Two tables of the dataset "Treasury Securities Auctions Data": `auctions_query` (from 1979, no longer updated
 *   after mid-October 2026; the site says it stays "until spring 2027") and `treasury_securities_auctions_v2` (from the
 *   auctions of 29 December 2025 on). A security is CUSIP and issue date ("CUSIP and Issue Date are the unique
 *   identifiers"). Where both tables hold it, the newer table's row is read; on the 347 auctions both held with results
 *   on 2026-12-09, every field read here agreed.
 * - Every value comes as a string, "null" included. Amounts are dollars, rates and yields percent.
 * - The tables' record_date is the issue date, not a publication time, and no page states when results are posted.
 *   So each record keeps the time the archive first saw its results (`resultsSeenAt`). Results first seen in the
 *   first capture (the backfill) are marked `backfilled`: research reads them from the second weekday after the
 *   auction, the earliest the first capture showed the results of an auction (the auctions of Tuesday 8 December 2026,
 *   all present on the evening of Wednesday the 9th).
 */

export const AUCTIONS_RULE = "ta1";
export const FISCAL_DATA_BASE = "https://api.fiscaldata.treasury.gov/services/api/fiscal_service/v1/accounting/od";
export const AUCTION_TABLES = ["auctions_query", "treasury_securities_auctions_v2"] as const;
export type AuctionTable = typeof AUCTION_TABLES[number];
export type AuctionKind = "Bill" | "CMB" | "Note" | "Bond" | "TIPS" | "FRN";

export interface Auction {
  cusip: string;
  issueDate: string;
  auctionDate: string;
  /** The competitive bids' closing time, Eastern ("01:00 PM"). */
  closeTime: string | null;
  announcedOn: string | null;
  kind: AuctionKind;
  /** The term as auctioned ("9-Year 11-Month") and the original term of the security ("10-Year"), which groups reopenings with new issues. */
  term: string;
  originalTerm: string;
  reopening: boolean;
  maturityDate: string | null;
  /** Coupon rate, percent; null for bills and before the auction sets it. */
  coupon: number | null;
  offering: number | null;
  /**
   * The highest accepted bid, percent: the yield for notes, bonds and TIPS, the discount rate for bills, the discount
   * margin for floating-rate notes. Null until the auction.
   */
  high: number | null;
  highIs: "yield" | "discountRate" | "discountMargin";
  /** A bill's coupon-equivalent (investment) rate at the high discount rate. */
  investmentRate: number | null;
  bidToCover: number | null;
  /** Competitive bids accepted, in all and from primary dealers, direct and indirect bidders (SOMA excluded). */
  competitive: number | null;
  dealers: number | null;
  direct: number | null;
  indirect: number | null;
  /** Everything awarded, the Federal Reserve's own (SOMA) included, and SOMA's part. */
  totalAccepted: number | null;
  soma: number | null;
  table: AuctionTable;
}

/** An archived record: the auction as last read, and when the archive first saw it and its results. */
export interface ArchivedAuction extends Auction {
  firstSeenAt: string;
  resultsSeenAt: string | null;
  backfilled: boolean;
}

type Row = Record<string, string | undefined>;

const text = (value: string | undefined) => (value === undefined || value === "null" || value === "" ? null : value);
const number = (value: string | undefined) => {
  const raw = text(value);
  if (raw === null) return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) throw new Error(`Not a number: ${raw}`);
  return parsed;
};
const yes = (value: string | undefined) => text(value)?.toLowerCase() === "yes";

function kindOf(type: string, tips: boolean, floating: boolean, cmb: boolean): AuctionKind {
  if (type === "Bill") return cmb ? "CMB" : "Bill";
  if (type !== "Note" && type !== "Bond") throw new Error(`Unknown security type ${type}`);
  return tips ? "TIPS" : floating ? "FRN" : type;
}

/** One row of either table as an auction; the table's own field names are read here and nowhere else. */
export function readAuctionRow(row: Row, table: AuctionTable): Auction {
  const old = table === "auctions_query";
  const cusip = text(row.cusip), issueDate = text(row.issue_date);
  const auctionDate = text(old ? row.auction_date : row.comp_auction_close_date);
  const type = text(row.security_type);
  if (!cusip || !issueDate || !auctionDate || !type) throw new Error(`A row of ${table} without its CUSIP, issue date, auction date or type: ${JSON.stringify({ cusip, issueDate, auctionDate, type })}`);
  const kind = kindOf(type, yes(old ? row.inflation_index_security : row.inflation_protected), yes(row.floating_rate), yes(old ? row.cash_management_bill_cmb : row.cash_management_bill));
  const highIs = kind === "Bill" || kind === "CMB" ? "discountRate" : kind === "FRN" ? "discountMargin" : "yield";
  const high = highIs === "yield" ? number(row.high_yield) : highIs === "discountMargin" ? number(row.high_discnt_margin) : number(old ? row.high_discnt_rate : row.high_rate);
  const term = text(row.security_term) ?? text(row.original_security_term) ?? "";
  return {
    cusip,
    issueDate,
    auctionDate,
    closeTime: text(old ? row.closing_time_comp : row.comp_auction_close_time),
    announcedOn: text(row.announcemt_date),
    kind,
    term,
    originalTerm: text(row.original_security_term) ?? term,
    reopening: yes(row.reopening),
    maturityDate: text(row.maturity_date),
    coupon: number(row.int_rate),
    offering: number(row.offering_amt),
    high,
    highIs,
    investmentRate: highIs === "discountRate" ? number(old ? row.high_investment_rate : row.investment_rate) : null,
    bidToCover: number(row.bid_to_cover_ratio),
    competitive: number(old ? row.comp_accepted : row.subtot_comp_inside_awrd),
    dealers: number(old ? row.primary_dealer_accepted : row.prim_deal_comp_par_awarded),
    direct: number(old ? row.direct_bidder_accepted : row.dir_bid_comp_par_awarded),
    indirect: number(old ? row.indirect_bidder_accepted : row.indir_bid_comp_par_awarded),
    totalAccepted: number(old ? row.total_accepted : row.grand_total_par_awarded),
    soma: number(old ? row.soma_accepted : row.soma_noncomp_par_awarded),
    table,
  };
}

export const auctionKey = (auction: { cusip: string; issueDate: string }) => `${auction.cusip}|${auction.issueDate}`;
/** Results are in when the auction has its high rate, yield or margin (the tables hold no bid-to-cover before 2000). */
export const hasResults = (auction: Auction) => auction.high !== null;

/**
 * One capture of both tables merged into the archive. A security in both tables is read from the newer one (unless it
 * has no results there and the old one has). The archive keeps each record's first sighting and the first sighting
 * of its results; a record no table holds any more stays as it was.
 */
export function mergeAuctions(archive: ArchivedAuction[], capture: { table: AuctionTable; rows: Row[] }[], capturedAt: string, firstCapture: boolean): { archive: ArchivedAuction[]; added: number; resultsAdded: number; changed: number } {
  const read = new Map<string, Auction>();
  for (const table of AUCTION_TABLES) {
    for (const row of capture.find((entry) => entry.table === table)?.rows ?? []) {
      const auction = readAuctionRow(row, table);
      const key = auctionKey(auction), known = read.get(key);
      if (!known || hasResults(auction) || !hasResults(known)) read.set(key, auction);
    }
  }
  const byKey = new Map(archive.map((entry) => [auctionKey(entry), entry]));
  let added = 0, resultsAdded = 0, changed = 0;
  for (const [key, auction] of read) {
    const known = byKey.get(key);
    const results = hasResults(auction);
    if (!known) {
      added++;
      if (results) resultsAdded++;
      byKey.set(key, { ...auction, firstSeenAt: capturedAt, resultsSeenAt: results ? capturedAt : null, backfilled: firstCapture && results });
      continue;
    }
    // a result once seen is not taken back by a later row without one
    if (!results && hasResults(known)) continue;
    const next: ArchivedAuction = { ...auction, firstSeenAt: known.firstSeenAt, resultsSeenAt: known.resultsSeenAt ?? (results ? capturedAt : null), backfilled: known.backfilled };
    if (!known.resultsSeenAt && results) resultsAdded++;
    else if (JSON.stringify({ ...known, table: null }) !== JSON.stringify({ ...next, table: null })) changed++;
    byKey.set(key, next);
  }
  const merged = [...byKey.values()].sort((a, b) => a.auctionDate.localeCompare(b.auctionDate) || a.cusip.localeCompare(b.cusip) || a.issueDate.localeCompare(b.issueDate));
  return { archive: merged, added, resultsAdded, changed };
}

/** The day research may read an auction's results from: the second weekday after the auction for the backfill, else the day after the archive first saw them (UTC). */
export function resultsReadableOn(auction: ArchivedAuction): string | null {
  if (!auction.resultsSeenAt) return null;
  if (auction.backfilled) return addWeekdays(auction.auctionDate, 2);
  const day = new Date(Date.parse(auction.resultsSeenAt) + 86_400_000);
  return day.toISOString().slice(0, 10);
}

/** The date `count` weekdays after `date`. */
export function addWeekdays(date: string, count: number): string {
  const day = new Date(`${date}T12:00:00Z`);
  let left = count;
  while (left > 0) {
    day.setUTCDate(day.getUTCDate() + 1);
    if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6) left--;
  }
  return day.toISOString().slice(0, 10);
}
