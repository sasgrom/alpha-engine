import { describe, expect, it } from "vitest";
import { buildDeskCompanyHolders, buildDeskCompanyInsiders, buildDeskInsiderMarket, buildDeskInsiderPersons, holdersShareNote, type InsiderFilingDoc, type ThirteenFCompanyQuarter } from "./desk-company";

const quarter = (over: Partial<ThirteenFCompanyQuarter>): ThirteenFCompanyQuarter => ({
  cik: 5, period: "2026-06-30", knownAt: "2026-08-17", rowKind: "deadline", holders: 260, valueHeldUsd: 2.4e12, percentOfSharesOutstanding: 57.2, percentAbove100: false,
  continuingFunds: 285, entries: 6, exits: 5, breadthChange: 0.0035, sharesBought: 300e6, sharesSold: 120e6, top10Share: 0.557, fundsFiled: 301, fundsInBook: 307, buildVersion: "k-test", ...over,
});

describe("desk company holders", () => {
  it("takes the later of a quarter's two rows, the one with the late reports, oldest quarter first", () => {
    const out = buildDeskCompanyHolders({
      cik: 5, ticker: "HOLD", builtAt: "",
      rows: [
        quarter({}),
        quarter({ knownAt: "2026-08-31", rowKind: "plus_10", holders: 270, fundsFiled: 307, percentOfSharesOutstanding: 57.5 }),
        quarter({ period: "2026-03-31", knownAt: "2026-05-18", holders: 255 }),
      ],
    })!;
    expect(out.version).toBe("k-test");
    expect(out.quarters.map((row) => [row.period, row.knownAt, row.holders])).toEqual([["2026-03-31", "2026-05-18", 255], ["2026-06-30", "2026-08-31", 270]]);
    expect(out.quarters[1]).toMatchObject({ fundsFiled: 307, fundsInBook: 307, shareOfStock: 0.575, entries: 6, exits: 5, continuing: 285, top10Share: 0.557, valueUsd: 2.4e12 });
  });

  it("gives no share of the stock where the standard marks it unusable, keeps the newest quarters, and nothing without rows", () => {
    const rows = [quarter({ period: "2025-12-31", knownAt: "2026-02-17" }), quarter({ period: "2026-03-31", knownAt: "2026-05-18", percentOfSharesOutstanding: 559, percentAbove100: true }), quarter({ percentOfSharesOutstanding: null })];
    const out = buildDeskCompanyHolders({ cik: 5, ticker: "HOLD", builtAt: "", rows, quarters: 2 })!;
    expect(out.quarters.map((row) => [row.period, row.shareOfStock])).toEqual([["2026-03-31", null], ["2026-06-30", null]]);
    expect(buildDeskCompanyHolders({ cik: 5, ticker: "HOLD", builtAt: "", rows: [] })).toBeNull();
    // without a limit every quarter of the standard is kept (its history reaches back to 2013)
    expect(buildDeskCompanyHolders({ cik: 5, ticker: "HOLD", builtAt: "", rows: Array.from({ length: 30 }, (_, index) => quarter({ period: `${2019 + Math.floor(index / 4)}-${["03-31", "06-30", "09-30", "12-31"][index % 4]}` })) })!.quarters).toHaveLength(30);
  });

  it("says why a share of the stock is missing, from the standard's own evidence", () => {
    const stale = { cik: 5, period: "2026-06-30", rowKind: "plus_10", quarterEnd: "2009-12-31", rawValue: 1_877_000_000 };
    expect(holdersShareNote(quarter({}), undefined, 400)).toBeNull();
    // a count of a quarter more than 400 days before (k16.10's rule), a count too small, none at all
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: null }), stale, 400)).toBe("No share count filed within 400 days of the quarter: the latest known then is of the quarter to 2009-12-31 (often a company with several share classes that stopped filing a total).");
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: null }), { ...stale, quarterEnd: "2026-03-31", rawValue: 3_412 }, 400)).toBe("The share count filed (3,412) is too small to be the company's total.");
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: null }), undefined, 400)).toBe("No share count for the company in its standard fundamentals by then.");
    // above 100%: issued shares, or a count narrower than the funds' shares
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: 104.4, percentAbove100: true, percentReason: "The filing reports issued shares, including treasury shares, rather than shares outstanding" }), undefined, 400)).toBe("The funds' shares come to 104% of the count filed, which is of issued shares (treasury shares included).");
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: 3455, percentAbove100: true }), undefined, 400)).toContain("come to 3,455% of the count filed: the count covers less than the funds' shares");
    // k16.12: the weighted-average basic shares standing in, refused, and an issuer's listed security the books do not count
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: 62.7, sharesOutstandingSource: "weighted-average basic shares (no usable cover count): t:WeightedAverageNumberOfSharesOutstandingBasic", sharesOutstandingQuarterEnd: "2026-09-30" }), { ...stale, kind: "weighted_average_used", coverState: "none", quarterEnd: null, rawValue: null }, 400)).toBe("Of the weighted-average basic shares of the quarter to 2026-09-30, all classes: the company files no usable total share count on its report covers (one count per class, or none recent).");
    // k16.13: HEICO's cover count is its common stock; the books count its class A too
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: 65.7, sharesOutstandingSource: "weighted-average basic shares (no usable cover count): t:WeightedAverageNumberOfSharesOutstandingBasic", sharesOutstandingQuarterEnd: "2025-10-31" }), { ...stale, kind: "weighted_average_used", coverState: "valid", quarterEnd: "2025-10-31", rawValue: 55_143_000 }, 400)).toBe("Of the weighted-average basic shares of the quarter to 2025-10-31, all classes: the count on the company's report covers is of one class, and the funds' books count its other listed class too.");
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: 120.4, percentAbove100: true, sharesOutstandingSource: "weighted-average basic shares (no usable cover count): t", sharesOutstandingQuarterEnd: "2026-09-30" }), undefined, 400)).toContain("come to 120% of the weighted-average basic shares of the quarter to 2026-09-30: the average is below the funds' shares (shares issued during the quarter");
    const disagrees = { ...stale, kind: "weighted_average_disagrees", coverState: "stale" as const, weightedAverage: { quarterEnd: "2026-06-30", rawValue: 2e9, percent: 60, overlap: { quarterEnd: "2009-12-31", cover: 1_000_000_000, weighted: 1_600_000_000, ratio: 1.6 } } };
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: null }), disagrees, 400)).toBe("No share count filed within 400 days of the quarter: the latest known then is of the quarter to 2009-12-31 (often a company with several share classes that stopped filing a total). Its weighted-average basic shares do not stand in: in the quarter to 2009-12-31 they were 1,600,000,000 against 1,000,000,000 on the cover (one class against all).");
    const above = { ...stale, kind: "weighted_average_above_150", coverState: "none" as const, quarterEnd: null, rawValue: null, weightedAverage: { quarterEnd: "2026-06-30", rawValue: 2_156_000, percent: 61_234.4, overlap: null } };
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: null }), above, 400)).toBe("No total share count on the company's report covers by then. Its weighted-average basic shares do not stand in: the funds' shares come to 61,234% of them (a count in another class's units).");
    const listed = { ...stale, kind: "unmatched_listed", coverState: "valid" as const, quarterEnd: "2026-06-30", unmatchedListed: { cusip: "023586506", title: "COM SER N", issuer: "U HAUL HOLDING COMPANY", share: 6.19, scanPeriod: "2026-06-30" } };
    expect(holdersShareNote(quarter({ percentOfSharesOutstanding: null }), listed, 400)).toBe("Funds also hold COM SER N (CUSIP 023586506) of the same issuer, 619% of the value of the shares counted here in the 2026-06-30 13F data; the funds' books do not count it with the company yet, so a share of all its shares would read too low.");
    // k16.14: the balance sheet's count of the listed classes (Nike's class B; its class A is not listed)
    const nike = { cik: 320187, period: "2026-06-30", rowKind: "plus_10", quarterEnd: "2026-05-31", rawValue: 1_183_000_000, kind: "listed_classes_used", coverState: "valid" as const, listedClasses: { rawValue: 1_183_000_000, quarterEnd: "2026-05-31", listed: ["B"], unlisted: ["A"], all: 1_478_000_000, percent: 70.4, outcome: "used" as const } };
    const listedRow = { percentOfSharesOutstanding: 70.4, sharesOutstandingSource: "listed classes (balance sheet count by class): 10-K 0000320187-26-000046 balance sheet, shares outstanding: class B of 2 classes (1,183,000,000)", sharesOutstandingQuarterEnd: "2026-05-31" };
    expect(holdersShareNote(quarter(listedRow), nike, 400)).toBe("Of the shares of class B on the balance sheet of the quarter to 2026-05-31 (1,183,000,000): the funds can hold only the listed shares, and class A, not listed, is left out (every class: 1,478,000,000).");
    expect(holdersShareNote(quarter({ ...listedRow, percentOfSharesOutstanding: 108.2, percentAbove100: true }), nike, 400)).toBe("The funds' shares come to 108% of the shares of class B on the balance sheet of the quarter to 2026-05-31 (1,183,000,000): the count is below the funds' shares (shares issued after the balance sheet date, a fund counted twice, or a SPAC's balance sheet, which leaves out the shares subject to redemption).");
    const every = { ...nike, listedClasses: { ...nike.listedClasses, listed: ["A", "C"], unlisted: [], all: 1_183_000_000 } };
    expect(holdersShareNote(quarter(listedRow), every, 400)).toBe("Of every class's shares on the balance sheet of the quarter to 2026-05-31 (1,183,000,000): the company files no usable total share count on its report covers.");
    // the desk file carries the note beside the empty share
    const out = buildDeskCompanyHolders({ cik: 5, ticker: "HOLD", builtAt: "", rows: [quarter({ rowKind: "plus_10", percentOfSharesOutstanding: null })], exclusions: new Map([["2026-06-30|plus_10", stale]]), maxAgeDays: 400 })!;
    expect(out.quarters[0]).toMatchObject({ shareOfStock: null, shareNote: expect.stringContaining("quarter to 2009-12-31") });
  });
});

const owner = (ownerName: string, groupId: string, over: Partial<InsiderFilingDoc["owners"][number]> = {}) => ({ ownerName, groupId, director: false, officer: false, officerTitle: null, tenPercentOwner: false, ...over });
const line = (over: Partial<InsiderFilingDoc["transactions"][number]>): InsiderFilingDoc["transactions"][number] => ({
  groupId: "g:ceo", derivative: false, transactionDate: "2026-10-01", code: "S", shares: 1000, price: 200, valueUsd: 200_000, plan10b5: false, duplicateOf: null, flags: [], directOrIndirect: "D", ...over,
});
const filing = (filingDate: string, owners: InsiderFilingDoc["owners"], transactions: InsiderFilingDoc["transactions"], form = "4"): InsiderFilingDoc => ({
  filing: { accessionNo: `a-${filingDate}-${transactions.length}`, form, filingDate, buildVersion: "i-test" }, owners, transactions,
});
const CEO = owner("COOK TIMOTHY D", "g:ceo", { officer: true, officerTitle: "Chief Executive Officer" });
const DIRECTOR = owner("LEVINSON ARTHUR D", "g:dir", { director: true });
const build = (filings: InsiderFilingDoc[]) => buildDeskCompanyInsiders({ cik: 5, ticker: "INSD", filings, asOf: "2026-11-13", builtAt: "" })!;

describe("desk company insiders", () => {
  it("lists the stock lines newest first with who traded, and sums open-market purchases and sales by quarter and for the year", () => {
    const out = build([
      filing("2026-10-03", [CEO], [line({}), line({ code: "F", price: 200, valueUsd: 50_000, shares: 250 })]),
      filing("2026-08-12", [DIRECTOR], [line({ groupId: "g:dir", transactionDate: "2026-08-10", code: "P", shares: 500, price: 190, valueUsd: 95_000 })]),
      filing("2026-05-05", [CEO], [line({ transactionDate: "2026-05-04", plan10b5: true, valueUsd: 300_000, shares: 1500 })]),
    ]);
    expect(out).toMatchObject({ version: "i-test", asOf: "2026-11-13", tradeCount: 4 });
    expect(out.trades.map((trade) => [trade.date, trade.code, trade.owner, trade.role])).toEqual([
      ["2026-10-01", "S", "COOK TIMOTHY D", "Chief Executive Officer"],
      ["2026-10-01", "F", "COOK TIMOTHY D", "Chief Executive Officer"],
      ["2026-08-10", "P", "LEVINSON ARTHUR D", "Director"],
      ["2026-05-04", "S", "COOK TIMOTHY D", "Chief Executive Officer"],
    ]);
    // twenty calendar quarters ending with the one the standard's last filing is in
    expect(out.quarters).toHaveLength(20);
    expect(out.quarters[0].quarter).toBe("2022-03-31");
    expect(out.quarters.slice(-3)).toEqual([
      { quarter: "2026-06-30", bought: 0, sold: 300_000, buyers: 0, sellers: 1 },
      { quarter: "2026-09-30", bought: 95_000, sold: 0, buyers: 1, sellers: 0 },
      { quarter: "2026-12-31", bought: 0, sold: 200_000, buyers: 0, sellers: 1 },
    ]);
    // tax withholding is not a market trade: it is listed, not summed
    expect(out.year).toEqual({ bought: 95_000, sold: 500_000, buyers: 1, sellers: 1, soldUnderPlan: 300_000 });
  });

  it("keeps the open-market trades ahead of the grants and tax lines when the list is cut", () => {
    const grants = Array.from({ length: 5 }, (_, index) => line({ transactionDate: `2026-10-0${index + 1}`, code: "A", price: null, valueUsd: null, shares: 100 + index }));
    const out = buildDeskCompanyInsiders({
      cik: 5, ticker: "INSD", asOf: "2026-11-13", builtAt: "", marketLimit: 2, otherLimit: 3,
      filings: [
        filing("2026-10-06", [CEO], grants),
        // older than every grant: it stays in the file all the same
        filing("2025-02-12", [DIRECTOR], [line({ groupId: "g:dir", transactionDate: "2025-02-10", code: "P", shares: 500, price: 190, valueUsd: 95_000 })]),
        filing("2024-06-12", [CEO], [line({ transactionDate: "2024-06-10" }), line({ transactionDate: "2024-06-11", valueUsd: 210_000 })]),
      ],
    })!;
    expect(out).toMatchObject({ tradeCount: 8, marketCount: 3 });
    // the three newest grants, then the two newest market trades of the three
    expect(out.trades.map((trade) => [trade.date, trade.code])).toEqual([["2026-10-05", "A"], ["2026-10-04", "A"], ["2026-10-03", "A"], ["2025-02-10", "P"], ["2024-06-11", "S"]]);
  });

  it("counts each trade once: no amended reports, no duplicate copies, no derivative lines", () => {
    const out = build([
      filing("2026-10-03", [CEO], [line({})]),
      filing("2026-10-20", [CEO], [line({ valueUsd: 210_000 })], "4/A"),
      filing("2026-10-04", [CEO, owner("COOK FAMILY TRUST", "g:ceo")], [line({ duplicateOf: "t:earlier" }), line({ derivative: true, code: "M" })]),
    ]);
    expect(out.tradeCount).toBe(1);
    expect(out.year.sold).toBe(200_000);
  });

  it("counts a trade once when a related owner reports it again as held indirectly, and two people's own equal trades twice", () => {
    const HOLDING = owner("LOR INC", "g:lor", { tenPercentOwner: true }), TRUST = owner("ROLLINS VOTING TRUST", "g:trust", { tenPercentOwner: true });
    const bought = { transactionDate: "2026-10-29", code: "P", shares: 1_444_402, price: 34.5864, valueUsd: 49_956_665 };
    // the company bought; the trust that holds through it reports the same purchase in a report of its own
    const same = [filing("2026-11-02", [HOLDING], [line({ ...bought, groupId: "g:lor" })]), filing("2026-11-02", [TRUST], [line({ ...bought, groupId: "g:trust", directOrIndirect: "I" })])];
    const market = buildDeskInsiderMarket({
      asOf: "2026-11-13", builtAt: "",
      companies: [
        { cik: 5, ticker: "SAME", filings: same },
        // two officers each sold their own 3,000 shares at the day's price
        { cik: 6, ticker: "BOTH", filings: [filing("2026-10-16", [CEO], [line({ shares: 3000, price: 156.22, valueUsd: 468_660 })]), filing("2026-10-16", [DIRECTOR], [line({ groupId: "g:dir", shares: 3000, price: 156.22, valueUsd: 468_660 })])] },
      ],
    })!;
    expect(market.totals).toMatchObject({ bought: 49_956_665, buyers: 1, sold: 937_320, sellers: 2 });
    expect(market.purchases.map((row) => row.owner)).toEqual(["LOR INC"]);
    // one buyer makes no window of several insiders
    expect(market.windows).toEqual([]);
    // the company's own page counts it the same way
    expect(build(same)).toMatchObject({ tradeCount: 1, year: { bought: 49_956_665, buyers: 1 } });
  });

  it("keeps a line the standard flags, without a dollar value, and names joint reporters once", () => {
    const out = build([
      filing("2026-09-02", [owner("SEQUOIA CAPITAL FUND", "g:vc", { tenPercentOwner: true }), owner("SEQUOIA PARTNERS", "g:vc", { tenPercentOwner: true }), DIRECTOR],
        [line({ groupId: "g:vc", transactionDate: "2026-09-01", valueUsd: 9e15, flags: ["price_outlier"] }), line({ groupId: "g:vc", transactionDate: "2026-09-01", price: null, valueUsd: null, code: "G" })]),
    ]);
    expect(out.trades[0]).toMatchObject({ owner: "SEQUOIA CAPITAL FUND", more: 1, role: "10% owner", valueUsd: null });
    expect(out.year).toEqual({ bought: 0, sold: 0, buyers: 0, sellers: 0, soldUnderPlan: 0 });
  });

  it("reads insider trading across companies: recent totals, purchases, buying windows and the largest net buyers and sellers", () => {
    const CFO = owner("MAESTRI LUCA", "g:cfo", { officer: true, officerTitle: "Chief Financial Officer" });
    const buy = (date: string, groupId: string, valueUsd: number) => line({ groupId, transactionDate: date, code: "P", shares: valueUsd / 100, price: 100, valueUsd });
    const market = buildDeskInsiderMarket({
      asOf: "2026-11-13", builtAt: "",
      companies: [
        { cik: 5, ticker: "BUYS", filings: [
          filing("2026-11-03", [CEO], [buy("2026-11-02", "g:ceo", 500_000)]),
          filing("2026-11-10", [DIRECTOR], [buy("2026-11-09", "g:dir", 100_000)]),
          // the same insider again within the ten days: one more purchase of the same window
          filing("2026-11-12", [CEO], [buy("2026-11-12", "g:ceo", 50_000), line({ transactionDate: "2026-11-12", code: "F", valueUsd: 9_000 })]),
          // five months ago: listed among the purchases, outside the recent period; an amended copy and a flagged line count nowhere
          filing("2026-06-12", [CFO], [buy("2026-06-10", "g:cfo", 70_000), line({ groupId: "g:cfo", transactionDate: "2026-06-10", code: "P", valueUsd: 9e15, flags: ["price_outlier"] })]),
          filing("2026-06-20", [CFO], [buy("2026-06-10", "g:cfo", 70_000)], "4/A"),
        ] },
        { cik: 6, ticker: "SELL", filings: [filing("2026-10-03", [CEO], [line({ valueUsd: 900_000, plan10b5: true }), line({ transactionDate: "2026-10-02", valueUsd: 100_000 })])] },
        { cik: 7, ticker: "NONE", filings: [] },
      ],
    })!;
    expect(market).toMatchObject({ version: "i-test", asOf: "2026-11-13", companies: 2, days: 90 });
    expect(market.totals).toEqual({ bought: 650_000, sold: 1_000_000, buyers: 2, sellers: 1, buyingCompanies: 1, sellingCompanies: 1, soldUnderPlan: 900_000 });
    expect(market.purchases.map((row) => [row.ticker, row.date, row.owner, row.role, row.valueUsd])).toEqual([
      ["BUYS", "2026-11-12", "COOK TIMOTHY D", "Chief Executive Officer", 50_000],
      ["BUYS", "2026-11-09", "LEVINSON ARTHUR D", "Director", 100_000],
      ["BUYS", "2026-11-02", "COOK TIMOTHY D", "Chief Executive Officer", 500_000],
      ["BUYS", "2026-06-10", "MAESTRI LUCA", "Chief Financial Officer", 70_000],
    ]);
    // the chief executive twice and a director within ten days: one window of two insiders; June's lone buyer makes none
    expect(market.windows).toEqual([{ cik: 5, ticker: "BUYS", start: "2026-11-02", end: "2026-11-12", insiders: 2, valueUsd: 650_000, roles: ["Chief Executive Officer", "Director"] }]);
    expect(market.netBuyers.map((row) => [row.ticker, row.bought, row.sold, row.buyers])).toEqual([["BUYS", 650_000, 0, 2]]);
    expect(market.netSellers.map((row) => [row.ticker, row.sold, row.soldUnderPlan, row.sellers])).toEqual([["SELL", 1_000_000, 900_000, 1]]);
    expect(buildDeskInsiderMarket({ companies: [{ cik: 7, ticker: "NONE", filings: [] }], asOf: "2026-11-13", builtAt: "" })).toBeNull();
  });

  it("leaves old filings out of the list but inside the quarters, and returns nothing without filings", () => {
    const out = build([filing("2023-02-03", [CEO], [line({ transactionDate: "2023-02-01" })])]);
    expect(out.trades).toEqual([]);
    expect(out.quarters.find((row) => row.quarter === "2023-03-31")).toMatchObject({ sold: 200_000, sellers: 1 });
    expect(buildDeskCompanyInsiders({ cik: 5, ticker: "INSD", filings: [], asOf: "2026-11-13", builtAt: "" })).toBeNull();
  });

  it("builds each person's record across companies: roles, a Form 3 without trades, joint lines for every signer, and no person without a CIK", () => {
    const cook = { ownerCik: 1214156 };
    const persons = buildDeskInsiderPersons({
      companies: [
        { cik: 5, ticker: "INSD", filings: [
          filing("2026-10-03", [owner("COOK TIMOTHY D", "g:ceo", { ...cook, officer: true, officerTitle: "Chief Executive Officer" })], [line({}), line({ code: "F", price: 200, valueUsd: 50_000, shares: 250 })]),
          filing("2025-02-01", [owner("COOK TIM", "g:ceo", { ...cook, director: true })], [line({ transactionDate: "2025-01-30", code: "P", valueUsd: 100_000, shares: 500 })]),
          // amended: neither a trade nor a role
          filing("2026-10-05", [owner("COOK TIMOTHY D", "g:ceo", { ...cook, officerTitle: "Chairman" })], [line({})], "4/A"),
        ] },
        { cik: 7, ticker: "NIKE", filings: [
          filing("2026-01-15", [owner("COOK TIMOTHY D", "g:nk", { ...cook, director: true })], [], "3"),
          // a fund and its partner sign one line: it counts for both people; the second owner has no CIK
          filing("2026-03-02", [owner("FUND LP", "g:f", { ownerCik: 99, tenPercentOwner: true }), owner("PARTNER", "g:f", { tenPercentOwner: true })], [line({ groupId: "g:f", transactionDate: "2026-03-01", code: "P", valueUsd: 1_000_000 })]),
        ] },
      ],
      since: "2020-12-01", asOf: "2026-11-13", builtAt: "",
    });
    expect(persons.map((person) => person.ownerCik)).toEqual([99, 1214156]);
    const person = persons[1];
    expect(person).toMatchObject({ name: "COOK TIMOTHY D", names: ["COOK TIM"], version: "i-test", since: "2020-12-01", asOf: "2026-11-13", tradeCount: 3, marketCount: 2 });
    expect(person.companies).toEqual([
      { cik: 5, ticker: "INSD", roles: ["Chief Executive Officer", "Director"], first: "2025-02-01", last: "2026-10-03", trades: 3, bought: 100_000, sold: 200_000 },
      { cik: 7, ticker: "NIKE", roles: ["Director"], first: "2026-01-15", last: "2026-01-15", trades: 0, bought: 0, sold: 0 },
    ]);
    expect(person.trades.map((trade) => [trade.ticker, trade.date, trade.code, trade.role, trade.ownerCik])).toEqual([
      ["INSD", "2026-10-01", "S", "Chief Executive Officer", 1214156],
      ["INSD", "2026-10-01", "F", "Chief Executive Officer", 1214156],
      ["INSD", "2025-01-30", "P", "Director", 1214156],
    ]);
    expect(persons[0].trades[0]).toMatchObject({ ticker: "NIKE", owner: "FUND LP", more: 1, role: "10% owner", valueUsd: 1_000_000 });
    expect(buildDeskInsiderPersons({ companies: [], since: "", asOf: "2026-11-13", builtAt: "" })).toEqual([]);
  });
});
