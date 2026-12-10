import { describe, expect, it } from "vitest";
import { DESK_AUCTION_SERIES } from "../../contracts/desk-auctions";
import { buildDeskAuctions, priorAverage, seriesOf } from "./desk-auctions";
import type { ArchivedAuction } from "./treasury-auctions";

const SEEN = "2026-12-10T00:14:22.102Z";
let serial = 0;
function auction(fields: Partial<ArchivedAuction> & Pick<ArchivedAuction, "auctionDate" | "kind" | "term">): ArchivedAuction {
  serial++;
  const bill = fields.kind === "Bill" || fields.kind === "CMB";
  return {
    cusip: `TEST${String(serial).padStart(5, "0")}`, issueDate: fields.auctionDate, closeTime: "01:00 PM", announcedOn: null, originalTerm: fields.term, reopening: false, maturityDate: null,
    coupon: bill ? null : 4.5, offering: 50e9, high: 4.5, highIs: bill ? "discountRate" : "yield", investmentRate: bill ? 4.6 : null, bidToCover: 2.5,
    competitive: 40e9, dealers: 8e9, direct: 8e9, indirect: 24e9, totalAccepted: 50e9, soma: 0, table: "treasury_securities_auctions_v2",
    firstSeenAt: SEEN, resultsSeenAt: SEEN, backfilled: true, ...fields,
  };
}

describe("the bonds view's auctions card (rule ta1)", () => {
  it("groups a bill by the term it was auctioned at and anything else by its original term", () => {
    expect(seriesOf({ kind: "Bill", term: "4-Week", originalTerm: "17-Week", offering: 100e9 })).toBe("Bill:4-Week");
    expect(seriesOf({ kind: "Note", term: "9-Year 11-Month", originalTerm: "10-Year", offering: 39e9 })).toBe("Note:10-Year");
    expect(seriesOf({ kind: "TIPS", term: "29-Year 6-Month", originalTerm: "30-Year", offering: null })).toBe("TIPS:30-Year");
    expect(seriesOf({ kind: "CMB", term: "9-Day", originalTerm: "26-Week", offering: 50e9 })).toBeNull();
    // Treasury's test auction of 21 June 2019: $25 million, announced and held the same day, dealers only
    expect(seriesOf({ kind: "Note", term: "9-Year 11-Month", originalTerm: "10-Year", offering: 25e6 })).toBeNull();
    expect(DESK_AUCTION_SERIES.map((series) => series.id)).toContain("Note:10-Year");
  });

  it("averages the six auctions before the latest, leaving out those without the figure", () => {
    const before = [1, 2, 3, 4, 5, 6, 7].map((day) => ({ auctionDate: `2026-0${day}-01`, bidToCover: day === 7 ? null : day, indirect: 0.5, dealers: null }));
    expect(priorAverage(before as never)).toEqual({ count: 6, from: "2026-02-01", bidToCover: 4, indirect: 0.5, dealers: null });
    expect(priorAverage([])).toBeNull();
  });

  it("sets each series' latest auction against its previous ones, in the card's order, with the bidder shares of the competitive award", () => {
    const tens = [
      auction({ auctionDate: "1999-11-09", kind: "Note", term: "10-Year", bidToCover: null, competitive: null, dealers: null, direct: null, indirect: null }),
      ...["2026-06-09", "2026-07-08", "2026-08-11", "2026-09-09", "2026-10-07", "2026-11-10"].map((date, index) => auction({ auctionDate: date, kind: "Note", term: index % 3 ? "9-Year 10-Month" : "10-Year", originalTerm: "10-Year", bidToCover: [2.4, 2.42, 2.44, 2.46, 2.48, 2.5][index], high: [4.8, 4.82, 4.84, 4.86, 4.88, 4.9][index] })),
      auction({ auctionDate: "2026-12-08", kind: "Note", term: "9-Year 11-Month", originalTerm: "10-Year", reopening: true, high: 4.977, bidToCover: 2.64, competitive: 38_785_052_400, dealers: 1_552_000_000, direct: 8_762_800_000, indirect: 28_470_252_400 }),
    ];
    const test = auction({ auctionDate: "2026-11-20", kind: "Note", term: "9-Year 11-Month", originalTerm: "10-Year", offering: 25e6, bidToCover: 3.43, indirect: 0, dealers: 40e9, direct: 0 });
    const bills = [auction({ auctionDate: "2026-12-07", kind: "Bill", term: "13-Week", originalTerm: "26-Week" }), auction({ auctionDate: "2026-12-04", kind: "CMB", term: "9-Day", originalTerm: "26-Week" })];
    const announced = [
      auction({ auctionDate: "2026-12-10", kind: "Bond", term: "29-Year 11-Month", originalTerm: "30-Year", high: null, bidToCover: null, resultsSeenAt: null, backfilled: false }),
      auction({ auctionDate: "2001-09-11", kind: "Bill", term: "4-Week", high: null, bidToCover: null, resultsSeenAt: null, backfilled: false }),
    ];
    const file = buildDeskAuctions({ auctions: [...announced, ...tens, test, ...bills], updatedAt: SEEN, captures: 1, builtAt: "2026-12-10T12:00:00.000Z" });
    expect(file.series.map((series) => series.id)).toEqual(["Bill:13-Week", "Note:10-Year"]);
    const ten = file.series[1];
    expect(ten.label).toBe("10-year note");
    expect(ten.latest).toMatchObject({ auctionDate: "2026-12-08", term: "9-Year 11-Month", reopening: true, high: 4.977, bidToCover: 2.64, indirect: 0.734052, direct: 0.225932, dealers: 0.040015, readableOn: "2026-12-10" });
    expect(ten.previous).toEqual({ auctionDate: "2026-11-10", high: 4.9 });
    expect(ten.priorSix).toEqual({ count: 6, from: "2026-06-09", bidToCover: 2.45, indirect: 0.6, dealers: 0.2 });
    expect(ten.history).toHaveLength(7);
    expect(ten.recent.map((entry) => entry.auctionDate)).toEqual(["2026-12-08", "2026-11-10", "2026-10-07", "2026-09-09", "2026-08-11", "2026-07-08", "2026-06-09", "1999-11-09"]);
    expect(ten.history.at(-1)).toEqual(["2026-12-08", 2.64, 0.734052, 0.040015]);
    expect(file.announced.map((entry) => `${entry.auctionDate} ${entry.kind} ${entry.term}`)).toEqual(["2026-12-10 Bond 29-Year 11-Month"]);
    expect(file.announced[0].readableOn).toBeNull();
    expect(file.archive).toEqual({ updatedAt: SEEN, captures: 1, auctions: 13, withResults: 11, first: "1999-11-09", testAuctions: 1 });
    expect(file.rule).toBe("ta1");
  });
});
