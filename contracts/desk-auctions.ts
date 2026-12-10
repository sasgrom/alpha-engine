/**
 * The bonds view's Treasury auctions card (rule ta1, scripts/build-desk-auctions.mts): the latest auction of each
 * regular security, set against the six auctions before it, each series' bid-to-cover and bidder shares since 2000,
 * and the auctions announced but not yet held. Read from the local archive of the Fiscal Data API's auction tables
 * (worker/treasury-auctions-fetch.mts).
 */
import { DESK_COMPANY_SCHEMA_VERSION } from "./desk-company";

export const DESK_AUCTIONS_SCHEMA_VERSION = DESK_COMPANY_SCHEMA_VERSION;
export const DESK_AUCTIONS_RULE = "ta1";

export type DeskAuctionKind = "Bill" | "CMB" | "Note" | "Bond" | "TIPS" | "FRN";

/**
 * The regular securities the card shows, in its order. A bill is grouped by the term it was auctioned at (a 4-week
 * bill is often a reopening of a 17-week one); a note, bond, TIPS or floating-rate note by its original term, so a
 * reopening ("9-Year 11-Month") sits with the new issues of its series.
 */
export const DESK_AUCTION_SERIES: ReadonlyArray<{ id: string; kind: DeskAuctionKind; term: string; label: string }> = [
  { id: "Bill:4-Week", kind: "Bill", term: "4-Week", label: "4-week bill" },
  { id: "Bill:6-Week", kind: "Bill", term: "6-Week", label: "6-week bill" },
  { id: "Bill:8-Week", kind: "Bill", term: "8-Week", label: "8-week bill" },
  { id: "Bill:13-Week", kind: "Bill", term: "13-Week", label: "13-week bill" },
  { id: "Bill:17-Week", kind: "Bill", term: "17-Week", label: "17-week bill" },
  { id: "Bill:26-Week", kind: "Bill", term: "26-Week", label: "26-week bill" },
  { id: "Bill:52-Week", kind: "Bill", term: "52-Week", label: "52-week bill" },
  { id: "Note:2-Year", kind: "Note", term: "2-Year", label: "2-year note" },
  { id: "Note:3-Year", kind: "Note", term: "3-Year", label: "3-year note" },
  { id: "Note:5-Year", kind: "Note", term: "5-Year", label: "5-year note" },
  { id: "Note:7-Year", kind: "Note", term: "7-Year", label: "7-year note" },
  { id: "Note:10-Year", kind: "Note", term: "10-Year", label: "10-year note" },
  { id: "Bond:20-Year", kind: "Bond", term: "20-Year", label: "20-year bond" },
  { id: "Bond:30-Year", kind: "Bond", term: "30-Year", label: "30-year bond" },
  { id: "TIPS:5-Year", kind: "TIPS", term: "5-Year", label: "5-year TIPS" },
  { id: "TIPS:10-Year", kind: "TIPS", term: "10-Year", label: "10-year TIPS" },
  { id: "TIPS:30-Year", kind: "TIPS", term: "30-Year", label: "30-year TIPS" },
  { id: "FRN:2-Year", kind: "FRN", term: "2-Year", label: "2-year floating-rate note" },
];

export interface DeskAuction {
  auctionDate: string;
  issueDate: string;
  cusip: string;
  kind: DeskAuctionKind;
  /** The term as auctioned ("9-Year 11-Month"). */
  term: string;
  reopening: boolean;
  maturityDate: string | null;
  /** Coupon rate, percent; null for bills. */
  coupon: number | null;
  /** Dollars offered. */
  offering: number | null;
  /** The highest accepted bid, percent: yield (notes, bonds, TIPS), discount rate (bills) or discount margin (floating-rate notes). */
  high: number | null;
  highIs: "yield" | "discountRate" | "discountMargin";
  /** A bill's coupon-equivalent rate at the high discount rate, percent. */
  investmentRate: number | null;
  bidToCover: number | null;
  /** Shares of the competitive award, fractions: indirect bidders (foreign and domestic investors bidding through a dealer), direct bidders, primary dealers. */
  indirect: number | null;
  direct: number | null;
  dealers: number | null;
  /** The day research may read the results from (rule ta1). */
  readableOn: string | null;
}

export interface DeskAuctionAverage {
  /** How many auctions the average covers (up to six) and the first one's date. */
  count: number;
  from: string;
  bidToCover: number | null;
  indirect: number | null;
  dealers: number | null;
}

export interface DeskAuctionSeries {
  id: string;
  label: string;
  latest: DeskAuction;
  /** The series' auction before the latest: its date and high. */
  previous: { auctionDate: string; high: number | null } | null;
  /** The six auctions before the latest, averaged; null when there was none before. */
  priorSix: DeskAuctionAverage | null;
  /** The series' last eight auctions with results, newest first (the latest among them). */
  recent: DeskAuction[];
  /** Every auction with results since 2000: date, bid-to-cover, indirect share, dealers' share (shares from 2008). */
  history: Array<[string, number | null, number | null, number | null]>;
}

export interface DeskAuctions {
  schemaVersion: typeof DESK_AUCTIONS_SCHEMA_VERSION;
  rule: typeof DESK_AUCTIONS_RULE;
  builtAt: string;
  /** `testAuctions`: Treasury's small-value test auctions in the archive, which belong to no series. */
  archive: { updatedAt: string; captures: number; auctions: number; withResults: number; first: string; testAuctions: number };
  series: DeskAuctionSeries[];
  /** Auctions announced and not yet held (no results in the archive), soonest first. */
  announced: DeskAuction[];
}
