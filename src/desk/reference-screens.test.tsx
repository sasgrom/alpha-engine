import { describe, expect, it } from "vitest";
import { DESK_REFERENCE_SCREENS, type DeskAnalysisRow, type DeskProfileFlag, type DeskReferenceScreenKey } from "@contracts/desk-company";
import { ACQUIRERS_HELD, REFERENCE_SCREENS, referenceScreens } from "./reference-screens";

const EMPTY: Omit<DeskAnalysisRow, "cik"> = {
  asOf: "2025-12-31", distributed: null, flags: null, quality: null, buffett: null, roe: null, roic: null, operatingMargin: null, cashConversion: null, priceToBook: null, steadyShare: null,
  enterpriseMultiple: null, returnOnCapital: null, magicRank: null, graham: null, growth: null, peg: null, fScore: null,
};
const row = (cik: number, over: Partial<DeskAnalysisRow> = {}): DeskAnalysisRow => ({ cik, ...EMPTY, ...over });
const screens = (rows: DeskAnalysisRow[], sectors: Array<[number, string | null]> = []) => referenceScreens(rows, new Map(sectors));
const screen = (rows: DeskAnalysisRow[], key: DeskReferenceScreenKey, sectors: Array<[number, string | null]> = []) => screens(rows, sectors).screens.find((entry) => entry.key === key)!;
const flags = (raised: DeskProfileFlag[], read: DeskProfileFlag[]) => ({ raised, read });

describe("the reference screens", () => {
  it("forms the seven screens in the contract's order, and none over rows that read nothing", () => {
    const found = screens([row(1), row(2)]);
    expect(found.screens.map((entry) => entry.key)).toEqual([...DESK_REFERENCE_SCREENS]);
    expect(found.screens.every((entry) => entry.eligible === 0 && entry.members.length === 0)).toBe(true);
    expect(found.bookToMarketCut).toBeNull();
  });

  it("holds the magic formula's best 30 places, in the order of the rank", () => {
    // 35 ranked companies, the best rank at the highest CIK, and one without a rank
    const rows = [...Array.from({ length: 35 }, (_, i) => row(100 + i, { magicRank: 35 - i })), row(999)];
    const magic = screen(rows, "magic");
    expect(magic.eligible).toBe(35);
    expect(magic.members).toHaveLength(30);
    expect(magic.members.slice(0, 3)).toEqual([134, 133, 132]);
    expect(magic.members.at(-1)).toBe(105);                          // rank 30; ranks 31 to 35 are left out
    // companies that share the thirtieth place are both held
    const tied = screen(rows.map((entry) => (entry.cik === 104 ? { ...entry, magicRank: 30 } : entry)), "magic");
    expect(tied.members.slice(-2)).toEqual([104, 105]);
  });

  it("holds the 30 lowest enterprise multiples, keeping companies level with the thirtieth", () => {
    const rows = Array.from({ length: 33 }, (_, i) => row(200 + i, { enterpriseMultiple: 4 + i }));
    const plain = screen([...rows, row(999)], "acquirers");
    expect([plain.eligible, plain.members.length]).toEqual([33, ACQUIRERS_HELD]);
    expect([plain.members[0], plain.members.at(-1)]).toEqual([200, 229]);
    // the thirty-first at the thirtieth's multiple
    const level = screen(rows.map((entry) => (entry.cik === 230 ? { ...entry, enterpriseMultiple: 33 } : entry)), "acquirers");
    expect(level.members).toHaveLength(31);
    expect(level.members.slice(-2)).toEqual([229, 230]);
    // fewer than thirty companies with a multiple: all of them
    expect(screen(rows.slice(0, 4), "acquirers").members).toEqual([200, 201, 202, 203]);
  });

  it("reads Piotroski's score in the fifth with the highest book-to-market", () => {
    // ten companies priced at 0.5 to 5 times book: the fifth is the two cheapest, down to a book-to-market of 1
    const rows = Array.from({ length: 10 }, (_, i) => row(300 + i, { priceToBook: (i + 1) / 2, fScore: { passed: 9, read: 9 } }));
    const found = screens(rows);
    expect(found.bookToMarketCut).toBeCloseTo(1, 12);
    expect(found.screens.find((entry) => entry.key === "piotroski")).toEqual({ key: "piotroski", eligible: 2, members: [300, 301] });
    // a score of 7 is not high; a company with a signal unread is not counted in the fifth at all
    const mixed = rows.map((entry) => (entry.cik === 300 ? { ...entry, fScore: { passed: 7, read: 9 } } : entry.cik === 301 ? { ...entry, fScore: { passed: 8, read: 8 } } : entry));
    expect(screen(mixed, "piotroski")).toEqual({ key: "piotroski", eligible: 1, members: [] });
    // the higher score first, then the cheaper company
    const ordered = rows.map((entry) => (entry.cik === 300 ? { ...entry, fScore: { passed: 8, read: 9 } } : entry));
    expect(screen(ordered, "piotroski").members).toEqual([301, 300]);
    // four companies make no fifth
    expect(screens(rows.slice(0, 4)).bookToMarketCut).toBeNull();
  });

  it("holds Graham's list only where all seven conditions are read and pass", () => {
    const rows = [row(1, { graham: { passed: 7, read: 7 } }), row(2, { graham: { passed: 6, read: 7 } }), row(3, { graham: { passed: 6, read: 6 } }), row(4)];
    expect(screen(rows, "graham")).toEqual({ key: "graham", eligible: 2, members: [1] });
  });

  it("holds Lynch's very positive: a P/E at half the growth rate or less, the lowest first", () => {
    const rows = [row(1, { peg: 0.5 }), row(2, { peg: 0.51 }), row(3, { peg: 0.2 }), row(4)];
    expect(screen(rows, "lynch")).toEqual({ key: "lynch", eligible: 3, members: [3, 1] });
  });

  it("stacks Buffett's three rules outside the four sectors they were not written for", () => {
    const all = { passed: 6, ruled: 9, stacked: { passed: 3, of: 3 } };
    const rows = [
      row(1, { buffett: all }), row(2, { buffett: { ...all, stacked: { passed: 2, of: 3 } } }),
      row(3, { buffett: { ...all, stacked: { passed: 2, of: 2 } } }),                                // one of the three not read
      row(4, { buffett: all }), row(5, { buffett: all }), row(6, { buffett: all }), row(7, { buffett: all }), row(8, { buffett: all }),
    ];
    const sectors: Array<[number, string | null]> = [[1, "Industrials"], [2, "Industrials"], [3, "Health Care"], [4, "Financials"], [5, "Energy"], [6, "Utilities"], [7, "Real Estate"], [8, null]];
    expect(screen(rows, "buffett", sectors)).toEqual({ key: "buffett", eligible: 3, members: [1, 8] });
  });

  it("lists a company to avoid at two of the four statement signs, among companies read by two", () => {
    const rows = [
      row(1, { flags: flags(["mscore", "dnoa"], ["mscore", "dnoa", "issuance", "assetGrowth", "vol"]) }),
      row(2, { flags: flags(["mscore", "dnoa", "assetGrowth"], ["mscore", "dnoa", "issuance", "assetGrowth", "vol"]) }),
      // the volatility sign is a price reading: one statement sign and it are not two
      row(3, { flags: flags(["issuance", "vol"], ["dnoa", "issuance", "vol"]) }),
      // read by one statement sign only: not among the companies the list is read for
      row(4, { flags: flags(["issuance", "vol"], ["issuance", "vol"]) }),
      row(5, { flags: flags([], ["dnoa", "issuance"]) }),
      row(6),
    ];
    expect(screen(rows, "avoid")).toEqual({ key: "avoid", eligible: 4, members: [2, 1] });
  });

  it("describes every screen: its rule, and a record of the rule or the test the file carries", () => {
    for (const key of DESK_REFERENCE_SCREENS) {
      const info = REFERENCE_SCREENS[key];
      expect(info.name.length).toBeGreaterThan(5);
      expect(info.rule.length).toBeGreaterThan(40);
      expect(info.published === null).toBe(key === "avoid");
    }
    expect(new Set(DESK_REFERENCE_SCREENS.map((key) => REFERENCE_SCREENS[key].name)).size).toBe(DESK_REFERENCE_SCREENS.length);
  });
});
