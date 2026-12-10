import { describe, expect, it } from "vitest";
import { addWeekdays, hasResults, mergeAuctions, readAuctionRow, resultsReadableOn, type ArchivedAuction } from "./treasury-auctions";

/** Rows as the two tables gave them on 2026-12-10 (fields the reader does not use left out). */
const OLD_BILL = {
  cusip: "912797UK1", issue_date: "2026-09-03", auction_date: "2026-09-01", closing_time_comp: "11:30 AM", announcemt_date: "2026-08-27", security_type: "Bill", security_term: "6-Week",
  original_security_term: "26-Week", reopening: "Yes", maturity_date: "2026-10-15", int_rate: "null", offering_amt: "85000000000", high_yield: "null", high_discnt_rate: "3.735000",
  high_discnt_margin: "null", high_investment_rate: "3.803000", bid_to_cover_ratio: "2.850000", comp_accepted: "81777051000", primary_dealer_accepted: "23614350000",
  direct_bidder_accepted: "2800000000", indirect_bidder_accepted: "55362701000", total_accepted: "90124268500", soma_accepted: "5124268500", inflation_index_security: "No", floating_rate: "No",
  cash_management_bill_cmb: "No",
};
const OLD_TIPS = {
  cusip: "91282CRE3", issue_date: "2026-09-30", auction_date: "2026-09-17", closing_time_comp: "01:00 PM", announcemt_date: "2026-09-10", security_type: "Note", security_term: "9-Year 10-Month",
  original_security_term: "10-Year", reopening: "Yes", maturity_date: "2036-07-15", int_rate: "2.375000", offering_amt: "19000000000", high_yield: "2.6530", high_discnt_rate: "null",
  high_discnt_margin: "null", high_investment_rate: "null", bid_to_cover_ratio: "2.240000", comp_accepted: "18883984000", primary_dealer_accepted: "2300024000", direct_bidder_accepted: "5419000000",
  indirect_bidder_accepted: "11164960000", total_accepted: "21860454000", soma_accepted: "2860448000", inflation_index_security: "Yes", floating_rate: "No", cash_management_bill_cmb: "No",
};
const OLD_FRN = {
  cusip: "91282CRD5", issue_date: "2026-09-25", auction_date: "2026-09-23", closing_time_comp: "11:30 AM", announcemt_date: "2026-09-17", security_type: "Note", security_term: "1-Year 10-Month",
  original_security_term: "2-Year", reopening: "Yes", maturity_date: "2028-07-31", int_rate: "null", offering_amt: "28000000000", high_yield: "null", high_discnt_rate: "null",
  high_discnt_margin: "0.040000", high_investment_rate: "null", bid_to_cover_ratio: "2.630000", comp_accepted: "27989762500", primary_dealer_accepted: "11451850000", direct_bidder_accepted: "0",
  indirect_bidder_accepted: "16537912500", total_accepted: "28000087000", soma_accepted: "0", inflation_index_security: "No", floating_rate: "Yes", cash_management_bill_cmb: "No",
};
/** A 1985 bill: a discount rate, no bid-to-cover and no bidder split. */
const OLD_1985 = {
  cusip: "912794GZ1", issue_date: "1985-01-10", auction_date: "1985-01-07", closing_time_comp: "null", announcemt_date: "1985-01-02", security_type: "Bill", security_term: "13-Week",
  original_security_term: "26-Week", reopening: "Yes", maturity_date: "1985-04-11", int_rate: "null", offering_amt: "7000000000", high_yield: "null", high_discnt_rate: "7.790000",
  high_discnt_margin: "null", high_investment_rate: "8.060000", bid_to_cover_ratio: "null", comp_accepted: "null", primary_dealer_accepted: "null", direct_bidder_accepted: "null",
  indirect_bidder_accepted: "null", total_accepted: "7064620000", soma_accepted: "null", inflation_index_security: "No", floating_rate: "No", cash_management_bill_cmb: "No",
};
const NEW_NOTE = {
  cusip: "91282CRX1", issue_date: "2026-12-15", comp_auction_close_date: "2026-12-08", comp_auction_close_time: "01:00 PM", announcemt_date: "2026-12-03", security_type: "Note",
  security_term: "9-Year 11-Month", original_security_term: "10-Year", reopening: "Yes", maturity_date: "2036-11-15", int_rate: "5.000", offering_amt: "39000000000", high_yield: "4.977",
  high_rate: "null", high_discnt_margin: "null", investment_rate: "null", bid_to_cover_ratio: "2.64", subtot_comp_inside_awrd: "38785052400", prim_deal_comp_par_awarded: "1552000000",
  dir_bid_comp_par_awarded: "8762800000", indir_bid_comp_par_awarded: "28470252400", grand_total_par_awarded: "39000052500", soma_noncomp_par_awarded: "0", inflation_protected: "No",
  floating_rate: "No", cash_management_bill: "null",
};
/** Announced, not yet auctioned. */
const NEW_BOND = {
  cusip: "912810UY2", issue_date: "2026-12-15", comp_auction_close_date: "2026-12-10", comp_auction_close_time: "01:00 PM", announcemt_date: "2026-12-03", security_type: "Bond",
  security_term: "29-Year 11-Month", original_security_term: "30-Year", reopening: "Yes", maturity_date: "2056-11-15", int_rate: "5.375", offering_amt: "22000000000", high_yield: "null",
  high_rate: "null", high_discnt_margin: "null", investment_rate: "null", bid_to_cover_ratio: "null", subtot_comp_inside_awrd: "null", prim_deal_comp_par_awarded: "null",
  dir_bid_comp_par_awarded: "null", indir_bid_comp_par_awarded: "null", grand_total_par_awarded: "null", soma_noncomp_par_awarded: "null", inflation_protected: "No", floating_rate: "No",
  cash_management_bill: "null",
};

describe("reading the auction tables (rule ta1)", () => {
  it("reads a bill's discount rate and investment rate, and groups it with its original term", () => {
    const bill = readAuctionRow(OLD_BILL, "auctions_query");
    expect(bill).toMatchObject({ kind: "Bill", term: "6-Week", originalTerm: "26-Week", reopening: true, highIs: "discountRate", high: 3.735, investmentRate: 3.803, bidToCover: 2.85, coupon: null });
    expect(bill).toMatchObject({ competitive: 81_777_051_000, dealers: 23_614_350_000, direct: 2_800_000_000, indirect: 55_362_701_000, soma: 5_124_268_500, totalAccepted: 90_124_268_500 });
  });

  it("tells TIPS and floating-rate notes from notes, and reads a floating note's discount margin", () => {
    expect(readAuctionRow(OLD_TIPS, "auctions_query")).toMatchObject({ kind: "TIPS", highIs: "yield", high: 2.653, coupon: 2.375, investmentRate: null });
    expect(readAuctionRow(OLD_FRN, "auctions_query")).toMatchObject({ kind: "FRN", highIs: "discountMargin", high: 0.04, coupon: null, direct: 0 });
  });

  it("reads the newer table's own field names and its \"null\" strings", () => {
    expect(readAuctionRow(NEW_NOTE, "treasury_securities_auctions_v2")).toMatchObject({ kind: "Note", auctionDate: "2026-12-08", closeTime: "01:00 PM", high: 4.977, competitive: 38_785_052_400, indirect: 28_470_252_400, totalAccepted: 39_000_052_500 });
    const bond = readAuctionRow(NEW_BOND, "treasury_securities_auctions_v2");
    expect(bond).toMatchObject({ kind: "Bond", high: null, bidToCover: null, offering: 22_000_000_000 });
    expect(hasResults(bond)).toBe(false);
  });

  it("counts a clearing rate without a bid-to-cover as results (the tables hold none before 2000)", () => {
    const old = readAuctionRow(OLD_1985, "auctions_query");
    expect(old).toMatchObject({ high: 7.79, bidToCover: null, closeTime: null, competitive: null });
    expect(hasResults(old)).toBe(true);
  });

  it("refuses a row it cannot read", () => {
    expect(() => readAuctionRow({ ...OLD_BILL, security_type: "Strip" }, "auctions_query")).toThrow(/Unknown security type/);
    expect(() => readAuctionRow({ ...OLD_BILL, cusip: "null" }, "auctions_query")).toThrow(/without its CUSIP/);
    expect(() => readAuctionRow({ ...OLD_BILL, bid_to_cover_ratio: "n/a" }, "auctions_query")).toThrow(/Not a number/);
  });
});

describe("merging captures into the archive", () => {
  const FIRST = "2026-12-10T00:14:22.102Z", LATER = "2026-12-11T10:50:00.000Z";

  it("marks the first capture's results as backfilled and reads a security both tables hold from the newer one", () => {
    const sameInOld = { ...NEW_NOTE, auction_date: "2026-12-08", high_discnt_rate: "null", high_yield: "4.900", comp_accepted: "1", primary_dealer_accepted: "null", direct_bidder_accepted: "null", indirect_bidder_accepted: "null", total_accepted: "null", soma_accepted: "null", inflation_index_security: "No", cash_management_bill_cmb: "No" };
    const { archive, added, resultsAdded, changed } = mergeAuctions([], [{ table: "auctions_query", rows: [OLD_BILL, sameInOld] }, { table: "treasury_securities_auctions_v2", rows: [NEW_NOTE, NEW_BOND] }], FIRST, true);
    expect({ added, resultsAdded, changed }).toEqual({ added: 3, resultsAdded: 2, changed: 0 });
    expect(archive.map((auction) => auction.cusip)).toEqual(["912797UK1", "91282CRX1", "912810UY2"]);
    const note = archive.find((auction) => auction.cusip === "91282CRX1")!;
    expect(note).toMatchObject({ table: "treasury_securities_auctions_v2", high: 4.977, firstSeenAt: FIRST, resultsSeenAt: FIRST, backfilled: true });
    expect(archive.find((auction) => auction.cusip === "912810UY2")).toMatchObject({ resultsSeenAt: null, backfilled: false });
  });

  it("dates results that arrive in a later capture by that capture, keeps records the tables dropped and never takes a result back", () => {
    const first = mergeAuctions([], [{ table: "auctions_query", rows: [OLD_BILL] }, { table: "treasury_securities_auctions_v2", rows: [NEW_NOTE, NEW_BOND] }], FIRST, true).archive;
    const resulted = { ...NEW_BOND, high_yield: "5.391", bid_to_cover_ratio: "2.41", subtot_comp_inside_awrd: "21900000000" };
    const blanked = { ...NEW_NOTE, high_yield: "null", bid_to_cover_ratio: "null" };
    const { archive, added, resultsAdded, changed } = mergeAuctions(first, [{ table: "auctions_query", rows: [] }, { table: "treasury_securities_auctions_v2", rows: [blanked, resulted] }], LATER, false);
    expect({ added, resultsAdded, changed }).toEqual({ added: 0, resultsAdded: 1, changed: 0 });
    expect(archive).toHaveLength(3);
    expect(archive.find((auction) => auction.cusip === "912810UY2")).toMatchObject({ high: 5.391, firstSeenAt: FIRST, resultsSeenAt: LATER, backfilled: false });
    expect(archive.find((auction) => auction.cusip === "91282CRX1")).toMatchObject({ high: 4.977, resultsSeenAt: FIRST });
    expect(archive.find((auction) => auction.cusip === "912797UK1")).toMatchObject({ high: 3.735 });
    const revised = mergeAuctions(archive, [{ table: "treasury_securities_auctions_v2", rows: [{ ...NEW_NOTE, bid_to_cover_ratio: "2.65" }] }], LATER, false);
    expect({ added: revised.added, resultsAdded: revised.resultsAdded, changed: revised.changed }).toEqual({ added: 0, resultsAdded: 0, changed: 1 });
    expect(revised.archive.find((auction) => auction.cusip === "91282CRX1")).toMatchObject({ bidToCover: 2.65, resultsSeenAt: FIRST, backfilled: true });
  });
});

describe("when research may read an auction's results", () => {
  const record = (auctionDate: string, resultsSeenAt: string | null, backfilled: boolean) => ({ auctionDate, resultsSeenAt, backfilled }) as ArchivedAuction;

  it("reads the backfill from the second weekday after the auction", () => {
    expect(resultsReadableOn(record("2026-12-08", "2026-12-10T00:14:22Z", true))).toBe("2026-12-10");
    expect(resultsReadableOn(record("2026-12-04", "2026-12-10T00:14:22Z", true))).toBe("2026-12-08");
  });

  it("reads later results from the day after the archive first saw them, and nothing without results", () => {
    expect(resultsReadableOn(record("2026-12-10", "2026-12-10T22:50:00Z", false))).toBe("2026-12-11");
    expect(resultsReadableOn(record("2026-12-10", null, false))).toBeNull();
  });

  it("counts weekdays over a weekend", () => {
    expect(addWeekdays("2026-12-11", 1)).toBe("2026-12-14");
    expect(addWeekdays("2026-12-12", 2)).toBe("2026-12-15");
  });
});
