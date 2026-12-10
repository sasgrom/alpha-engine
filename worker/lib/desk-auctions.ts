/**
 * The bonds view's Treasury auctions card (rule ta1): pure, from the auction archive's records
 * (worker/lib/treasury-auctions.ts) to the desk file (contracts/desk-auctions.ts).
 *
 * - A security's series: a bill by the term it was auctioned at, anything else by its original term (so reopenings
 *   sit with their series). Cash management bills belong to no series.
 * - The latest auction with results of each series is set against the average of the up to six auctions of the
 *   series before it; an average leaves out the auctions without the figure.
 * - Treasury's small-value test auctions (offerings under $1 billion: twelve of $25 million from 2016 to 2025, seven
 *   of them cash management bills, each announced and held the same day with only primary dealers bidding) belong to
 *   no series; the smallest regular offering in the tables is $5 billion.
 * - Bidder shares are each group's part of the competitive award (primary dealers, direct and indirect bidders; the
 *   Federal Reserve's own purchases are not competitive). The tables carry the split from 2008 on.
 */
import { DESK_AUCTION_SERIES, DESK_AUCTIONS_RULE, DESK_AUCTIONS_SCHEMA_VERSION, type DeskAuction, type DeskAuctionAverage, type DeskAuctions, type DeskAuctionSeries } from "../../contracts/desk-auctions";
import { hasResults, resultsReadableOn, type ArchivedAuction } from "./treasury-auctions";

export const HISTORY_FROM = "2000-01-01";
/** An offering below this is one of Treasury's small-value test auctions, not a regular one. */
export const TEST_AUCTION_BELOW = 1e9;
/** How many of a series' last auctions the card lists. */
const RECENT = 8;
/** Announced auctions are listed when they fall no more than this many days before the newest auction with results. */
const ANNOUNCED_WINDOW_DAYS = 7;

export function seriesOf(auction: Pick<ArchivedAuction, "kind" | "term" | "originalTerm" | "offering">): string | null {
  if (auction.kind === "CMB" || isTestAuction(auction)) return null;
  return `${auction.kind}:${auction.kind === "Bill" ? auction.term : auction.originalTerm}`;
}

export const isTestAuction = (auction: Pick<ArchivedAuction, "offering">) => auction.offering !== null && auction.offering < TEST_AUCTION_BELOW;

const share = (part: number | null, whole: number | null) => (part === null || whole === null || whole <= 0 ? null : Math.round((part / whole) * 1e6) / 1e6);

export function deskAuction(auction: ArchivedAuction): DeskAuction {
  return {
    auctionDate: auction.auctionDate,
    issueDate: auction.issueDate,
    cusip: auction.cusip,
    kind: auction.kind,
    term: auction.term,
    reopening: auction.reopening,
    maturityDate: auction.maturityDate,
    coupon: auction.coupon,
    offering: auction.offering,
    high: auction.high,
    highIs: auction.highIs,
    investmentRate: auction.investmentRate,
    bidToCover: auction.bidToCover,
    indirect: share(auction.indirect, auction.competitive),
    direct: share(auction.direct, auction.competitive),
    dealers: share(auction.dealers, auction.competitive),
    readableOn: resultsReadableOn(auction),
  };
}

function mean(values: Array<number | null>): number | null {
  const held = values.filter((value): value is number => value !== null);
  return held.length ? Math.round((held.reduce((sum, value) => sum + value, 0) / held.length) * 1e6) / 1e6 : null;
}

export function priorAverage(before: DeskAuction[]): DeskAuctionAverage | null {
  const six = before.slice(-6);
  if (!six.length) return null;
  return {
    count: six.length,
    from: six[0].auctionDate,
    bidToCover: mean(six.map((auction) => auction.bidToCover)),
    indirect: mean(six.map((auction) => auction.indirect)),
    dealers: mean(six.map((auction) => auction.dealers)),
  };
}

export function buildDeskAuctions(input: { auctions: ArchivedAuction[]; updatedAt: string; captures: number; builtAt: string }): DeskAuctions {
  const sorted = [...input.auctions].sort((a, b) => a.auctionDate.localeCompare(b.auctionDate) || a.cusip.localeCompare(b.cusip) || a.issueDate.localeCompare(b.issueDate));
  const resulted = sorted.filter(hasResults);
  const bySeries = new Map<string, DeskAuction[]>();
  for (const auction of resulted) {
    const id = seriesOf(auction);
    if (!id) continue;
    const list = bySeries.get(id) ?? [];
    list.push(deskAuction(auction));
    bySeries.set(id, list);
  }
  const series: DeskAuctionSeries[] = [];
  for (const { id, label } of DESK_AUCTION_SERIES) {
    const list = bySeries.get(id);
    if (!list?.length) continue;
    const latest = list[list.length - 1], before = list.slice(0, -1);
    const previous = before.at(-1);
    series.push({
      id,
      label,
      latest,
      previous: previous ? { auctionDate: previous.auctionDate, high: previous.high } : null,
      priorSix: priorAverage(before),
      recent: list.slice(-RECENT).reverse(),
      history: list.filter((auction) => auction.auctionDate >= HISTORY_FROM).map((auction) => [auction.auctionDate, auction.bidToCover, auction.indirect, auction.dealers]),
    });
  }
  const newest = resulted.at(-1)?.auctionDate ?? null;
  const windowFrom = newest ? new Date(Date.parse(`${newest}T00:00:00Z`) - ANNOUNCED_WINDOW_DAYS * 86_400_000).toISOString().slice(0, 10) : null;
  const announced = windowFrom === null ? [] : sorted.filter((auction) => !hasResults(auction) && auction.auctionDate >= windowFrom).map(deskAuction);
  return {
    schemaVersion: DESK_AUCTIONS_SCHEMA_VERSION,
    rule: DESK_AUCTIONS_RULE,
    builtAt: input.builtAt,
    archive: { updatedAt: input.updatedAt, captures: input.captures, auctions: input.auctions.length, withResults: resulted.length, first: sorted[0]?.auctionDate ?? "", testAuctions: input.auctions.filter(isTestAuction).length },
    series,
    announced,
  };
}
