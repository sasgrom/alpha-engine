/**
 * A made-up Treasury auctions file for the desk's tests, built by the real builder (worker/lib/desk-auctions.ts) from
 * invented archive records: a 13-week bill every Monday, a 10-year note, a 30-year bond and a 2-year floating-rate note
 * each month, from 2024 to 7 December 2026, and one announced 30-year reopening. No figure here is a real reading.
 */
import type { DeskAuctions } from "@contracts/desk-auctions";
import { buildDeskAuctions } from "../../worker/lib/desk-auctions";
import type { ArchivedAuction } from "../../worker/lib/treasury-auctions";

const SEEN = "2026-12-08T01:00:00.000Z";

function record(auctionDate: string, kind: ArchivedAuction["kind"], term: string, originalTerm: string, index: number, overrides: Partial<ArchivedAuction> = {}): ArchivedAuction {
  const bill = kind === "Bill";
  const competitive = 40e9;
  const indirect = competitive * (0.6 + (index % 5) * 0.01), dealers = competitive * (0.15 - (index % 3) * 0.01);
  return {
    cusip: `FX${kind.slice(0, 2).toUpperCase()}${String(index).padStart(5, "0")}`, issueDate: auctionDate, auctionDate, closeTime: bill ? "11:30 AM" : "01:00 PM", announcedOn: null, kind, term, originalTerm,
    reopening: term !== originalTerm, maturityDate: null, coupon: bill ? null : 4.5, offering: 42e9, high: kind === "FRN" ? 0.1 : 4 + (index % 7) * 0.01, highIs: bill ? "discountRate" : kind === "FRN" ? "discountMargin" : "yield",
    investmentRate: bill ? 4.1 : null, bidToCover: 2.5 + (index % 4) * 0.05, competitive, dealers, direct: competitive - indirect - dealers, indirect, totalAccepted: 42e9, soma: 0,
    table: "treasury_securities_auctions_v2", firstSeenAt: SEEN, resultsSeenAt: SEEN, backfilled: true, ...overrides,
  };
}

export function auctionsFixture(): DeskAuctions {
  const auctions: ArchivedAuction[] = [];
  let index = 0;
  for (let time = Date.parse("2024-01-01T12:00:00Z"); time <= Date.parse("2026-12-07T12:00:00Z"); time += 7 * 86_400_000) {
    auctions.push(record(new Date(time).toISOString().slice(0, 10), "Bill", "13-Week", "26-Week", index++));
  }
  for (let year = 2024; year <= 2026; year++) {
    for (let month = 1; month <= 12; month++) {
      const day = (offset: number) => `${year}-${String(month).padStart(2, "0")}-${String(offset).padStart(2, "0")}`;
      if (day(8) > "2026-12-08") continue;
      const reopening = month % 3 !== 2;
      auctions.push(record(day(8), "Note", reopening ? "9-Year 11-Month" : "10-Year", "10-Year", index++));
      if (day(12) <= "2026-12-07") auctions.push(record(day(12), "Bond", reopening ? "29-Year 11-Month" : "30-Year", "30-Year", index++));
      if (day(24) <= "2026-12-07") auctions.push(record(day(24), "FRN", reopening ? "1-Year 11-Month" : "2-Year", "2-Year", index++));
    }
  }
  auctions.push(record("2026-12-10", "Bond", "29-Year 11-Month", "30-Year", index++, { high: null, bidToCover: null, competitive: null, dealers: null, direct: null, indirect: null, totalAccepted: null, resultsSeenAt: null, backfilled: false, offering: 22e9 }));
  return buildDeskAuctions({ auctions, updatedAt: SEEN, captures: 1, builtAt: "2026-12-08T02:00:00.000Z" });
}
