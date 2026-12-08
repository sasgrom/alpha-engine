import { describe, expect, it } from "vitest";
import { DESK_REFERENCE_SCREENS, type DeskReferenceScreenKey } from "../../contracts/desk-company";
import { REFERENCE_SCREEN_RULE, type ReferenceScreenLogLine } from "./reference-screen-log";
import { formationLines, holdingReturn, referenceScreenRecord, type PriceActions } from "./reference-screen-record";

const NONE: Record<DeskReferenceScreenKey, number[]> = { magic: [], acquirers: [], piotroski: [], graham: [], lynch: [], buffett: [], avoid: [] };
const line = (session: string, closes: Record<string, number>, screens: Partial<Record<DeskReferenceScreenKey, number[]>> = {}, marketValues: Record<string, number> = {}): ReferenceScreenLogLine => ({
  rule: REFERENCE_SCREEN_RULE, session, builtAt: `${session}T23:40:00.000Z`, statementsBuiltAt: null, closes, marketValues, screens: { ...NONE, ...screens },
  eligible: { magic: 0, acquirers: 0, piotroski: 0, graham: 0, lynch: 0, buffett: 0, avoid: 0 },
});
const actions = (over: Partial<PriceActions>): PriceActions => ({ splits: [], distributions: [], dividends: [], ...over });
const by = (table: Record<number, PriceActions>) => (cik: number) => table[cik] ?? null;

describe("the return of one share held between two closes", () => {
  it("is the change of the close where nothing happened", () => {
    expect(holdingReturn(100, 110, "2026-11-27", "2026-11-30", null)).toBeCloseTo(0.1, 12);
    expect(holdingReturn(100, 110, "2026-11-27", "2026-11-30", actions({}))).toBeCloseTo(0.1, 12);
  });

  it("adds the cash dividends with ex-dates after the start and up to the end", () => {
    const paid = actions({ dividends: [{ date: "2026-11-27", amount: 5 }, { date: "2026-11-28", amount: 1 }, { date: "2026-11-30", amount: 0.5 }, { date: "2026-12-01", amount: 7 }] });
    // the dividend of the start's own day belonged to the seller, the one after the end is not received yet
    expect(holdingReturn(100, 110, "2026-11-27", "2026-11-30", paid)).toBeCloseTo((110 + 1.5) / 100 - 1, 12);
  });

  it("carries a split and a distribution as shares held, and a dividend at the shares held on its day", () => {
    // 2 for 1 on the 30th: 55 as traded is 110 on the share bought
    expect(holdingReturn(100, 55, "2026-11-27", "2026-12-01", actions({ splits: [{ date: "2026-11-30", ratio: 2 }] }))).toBeCloseTo(0.1, 12);
    // a distribution the price was adjusted by 1.25 for: 88 as traded stands for 110
    expect(holdingReturn(100, 88, "2026-11-27", "2026-12-01", actions({ distributions: [{ date: "2026-12-01", factor: 1.25 }] }))).toBeCloseTo(0.1, 12);
    // $1 a share before the split on one share, $0.60 a share after it on two
    const both = actions({ splits: [{ date: "2026-11-30", ratio: 2 }], dividends: [{ date: "2026-11-28", amount: 1 }, { date: "2026-12-01", amount: 0.6 }] });
    expect(holdingReturn(100, 55, "2026-11-27", "2026-12-01", both)).toBeCloseTo((110 + 1 + 1.2) / 100 - 1, 12);
    // a reverse split of 1 for 4
    expect(holdingReturn(10, 44, "2026-11-27", "2026-12-01", actions({ splits: [{ date: "2026-12-01", ratio: 0.25 }] }))).toBeCloseTo(0.1, 12);
    // a split outside the period is not applied
    expect(holdingReturn(100, 55, "2026-11-27", "2026-12-01", actions({ splits: [{ date: "2026-12-02", ratio: 2 }] }))).toBeCloseTo(-0.45, 12);
  });
});

describe("the closes at which the screens are formed", () => {
  const sessions = (...days: string[]) => days.map((day) => line(day, { 1: 10 }));

  it("is the first logged close, the last close of each month, and the newest close to end the open month", () => {
    expect(formationLines(sessions("2026-12-08"))).toEqual([0]);
    expect(formationLines(sessions("2026-12-08", "2026-12-09", "2026-12-10"))).toEqual([0, 2]);
    expect(formationLines(sessions("2026-11-27", "2026-11-30", "2026-12-01", "2026-12-02"))).toEqual([0, 1, 3]);
    // the newest close is the month's last so far: it ends the period and forms nothing yet
    expect(formationLines(sessions("2026-11-27", "2026-11-30"))).toEqual([0, 1]);
    // a log that starts on a month's last close
    expect(formationLines(sessions("2026-11-30", "2026-12-01", "2026-12-31", "2027-01-04", "2027-01-05"))).toEqual([0, 2, 4]);
    expect(formationLines([])).toEqual([]);
  });
});

describe("the reference screens' records", () => {
  it("has no record before the first close, and no return at one close", () => {
    expect(referenceScreenRecord([], () => null)).toBeNull();
    const one = referenceScreenRecord([line("2026-12-08", { 1: 100, 2: 50 }, { magic: [1] })], () => null)!;
    expect(one).toMatchObject({ from: "2026-12-08", to: "2026-12-08", sessions: 1, equalWeight: null, valueWeight: null, jumps: 0 });
    expect(one.screens.map((entry) => entry.key)).toEqual([...DESK_REFERENCE_SCREENS]);
    expect(one.screens.find((entry) => entry.key === "magic")).toEqual({ key: "magic", screen: null, formations: 1, empty: 0 });
    expect(one.screens.find((entry) => entry.key === "graham")).toEqual({ key: "graham", screen: null, formations: 1, empty: 1 });
  });

  // Three closes over a month's end, worked by hand.
  //   27 November to 30 November: company 1 100 -> 110 (+10%); company 2 50 -> 45 with a $1 dividend (-8%); company 3
  //   unchanged; company 4 has no later close and keeps its 10 (0%).
  //     equal weight (0.10 - 0.08 + 0 + 0) / 4 = +0.5%; by market value (1,000 x 0.10 - 500 x 0.08) / 2,000 = +3%.
  //   30 November to 1 December: company 1 110 -> 121 (+10%); company 2 unchanged; company 3 20 -> 5.5 after a
  //   4-for-1 split (+10%).
  //     equal weight 0.2 / 3; by market value (1,100 x 0.10 + 300 x 0.10) / 1,850.
  const lines = [
    line("2026-11-27", { 1: 100, 2: 50, 3: 20, 4: 10 }, { magic: [1, 2], avoid: [4] }, { 1: 1000, 2: 500, 3: 300, 4: 200 }),
    line("2026-11-30", { 1: 110, 2: 45, 3: 20 }, { magic: [3] }, { 1: 1100, 2: 450, 3: 300 }),
    line("2026-12-01", { 1: 121, 2: 45, 3: 5.5 }, { magic: [1] }, { 1: 1210, 2: 450, 3: 330 }),
  ];
  const table = { 2: actions({ dividends: [{ date: "2026-11-30", amount: 1 }] }), 3: actions({ splits: [{ date: "2026-12-01", ratio: 4 }] }) };
  const record = referenceScreenRecord(lines, by(table))!;
  const own = (key: DeskReferenceScreenKey) => record.screens.find((entry) => entry.key === key)!;

  it("compounds every company we hold at equal weight and at the weights of the formation's market values", () => {
    expect(record).toMatchObject({ from: "2026-11-27", to: "2026-12-01", sessions: 3, jumps: 0 });
    expect(record.equalWeight).toBeCloseTo(1.005 * (1 + 0.2 / 3) - 1, 12);
    expect(record.valueWeight).toBeCloseTo(1.03 * (1 + 140 / 1850) - 1, 12);
  });

  it("holds each formation's members at equal weight to the next formation", () => {
    // companies 1 and 2 (+1%), then company 3 alone (+10%); the members named at the newest close are not held yet
    expect(own("magic").screen).toBeCloseTo(1.01 * 1.1 - 1, 12);
    expect(own("magic")).toMatchObject({ formations: 2, empty: 0 });
  });

  it("counts a formation without members and returns nothing for it", () => {
    // company 4 kept its close, then no company was listed
    expect(own("avoid")).toEqual({ key: "avoid", screen: 0, formations: 2, empty: 1 });
    expect(own("graham")).toEqual({ key: "graham", screen: 0, formations: 2, empty: 2 });
  });

  it("keeps the last logged close of a member whose closes stop inside the period", () => {
    // one month, so one period from the 8th to the 10th; company 2 trades on the 9th for the last time
    const stopped = [
      line("2026-12-08", { 1: 100, 2: 100 }, { magic: [2] }, { 1: 500, 2: 500 }),
      line("2026-12-09", { 1: 100, 2: 90 }),
      line("2026-12-10", { 1: 100 }),
    ];
    // a dividend dated after its last close is not received
    const found = referenceScreenRecord(stopped, by({ 2: actions({ dividends: [{ date: "2026-12-10", amount: 3 }] }) }))!;
    expect(found.screens.find((entry) => entry.key === "magic")!.screen).toBeCloseTo(-0.1, 12);
    expect(found.equalWeight).toBeCloseTo(-0.05, 12);
    expect(found.valueWeight).toBeCloseTo(-0.05, 12);
  });

  it("leaves a company without a market value out of the weighted figure only", () => {
    const found = referenceScreenRecord([
      line("2026-12-08", { 1: 100, 2: 100 }, {}, { 1: 500 }),
      line("2026-12-09", { 1: 110, 2: 130 }),
    ], () => null)!;
    expect(found.equalWeight).toBeCloseTo(0.2, 12);
    expect(found.valueWeight).toBeCloseTo(0.1, 12);
  });

  it("counts a move beyond -45% or +80% with no split or distribution on record, once a company", () => {
    const found = referenceScreenRecord([
      line("2026-12-08", { 1: 100, 2: 100, 3: 100, 4: 100, 5: 100 }, { magic: [1], avoid: [1, 3] }),
      line("2026-12-09", { 1: 20, 2: 20, 3: 190, 4: 150, 5: 55 }),
    ], by({ 2: actions({ splits: [{ date: "2026-12-09", ratio: 5 }] }) }))!;
    // company 1 fell 80% and company 3 rose 90% with nothing on record; company 2's fall is its 5-for-1 split;
    // +50% and -45% are inside the bounds
    expect(found.jumps).toBe(2);
    expect(found.equalWeight).toBeCloseTo((-0.8 + 0 + 0.9 + 0.5 - 0.45) / 5, 12);
  });
});
