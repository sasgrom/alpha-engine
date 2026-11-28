import { describe, expect, it } from "vitest";
import { combineSplits, groupNet, mergeCandles, netShare, sessionDate, splitBySession, type Candle } from "./buy-sell";

// 2026-11-27 14:30Z = 09:30 ET (EST); 2026-07-01 13:30Z = 09:30 ET (EDT)
const T0 = Date.UTC(2026, 10, 27, 14, 30);
const bar = (minute: number, close: number, volume: number, base = T0): Candle => ({ open: close, high: close, low: close, close, volume, datetime: base + minute * 60_000 });

describe("buy-sell", () => {
  it("dates regular-session bars by the New York trading day in both winter and summer time", () => {
    expect(sessionDate(T0)).toBe("2026-11-27");
    expect(sessionDate(Date.UTC(2026, 10, 27, 20, 59))).toBe("2026-11-27");
    expect(sessionDate(Date.UTC(2026, 6, 1, 13, 30))).toBe("2026-07-01");
    expect(sessionDate(Date.UTC(2026, 6, 1, 19, 59))).toBe("2026-07-01");
  });

  it("signs each bar by its close against the previous close and keeps the side on an unchanged close", () => {
    const split = splitBySession([bar(0, 10, 100), bar(1, 11, 50), bar(2, 11, 30), bar(3, 10, 20)], 1).get("2026-11-27")!;
    // first bar has no earlier close: left out; 11 up (buy 550), 11 unchanged keeps buy (330), 10 down (sell 200)
    expect(split).toEqual({ buy: 880, sell: 200, bars: 3, minutes: 1 });
    expect(netShare(split)).toBeCloseTo(680 / 1080, 12);
  });

  it("signs a session's first bar by the overnight move from the previous session's last close", () => {
    const nextDay = T0 + 86_400_000;
    const splits = splitBySession([bar(0, 10, 1), bar(389, 12, 1), bar(0, 11, 100, nextDay)], 1);
    expect(splits.get("2026-11-28")).toEqual({ buy: 0, sell: 1100, bars: 1, minutes: 1 });
  });

  it("merges saves with the later save winning on the same bar time and drops broken candles", () => {
    const merged = mergeCandles([[bar(0, 10, 1), bar(1, 11, 1)], [bar(1, 12, 5), { ...bar(2, 0, 1) }, bar(3, 13, 2)]]);
    expect(merged.map((candle) => [candle.close, candle.volume])).toEqual([[10, 1], [12, 5], [13, 2]]);
  });

  it("prefers 1-minute sessions that cover most of the day and keeps 5-minute sessions otherwise", () => {
    const five = new Map([["2026-11-25", { buy: 1, sell: 1, bars: 78, minutes: 5 as const }], ["2026-11-27", { buy: 2, sell: 1, bars: 42, minutes: 5 as const }]]);
    const one = new Map([["2026-11-25", { buy: 3, sell: 1, bars: 390, minutes: 1 as const }], ["2026-11-27", { buy: 9, sell: 1, bars: 40, minutes: 1 as const }]]);
    const combined = combineSplits(one, five);
    expect(combined.get("2026-11-25")?.minutes).toBe(1);
    expect(combined.get("2026-11-27")?.minutes).toBe(5);
    expect([...combined.keys()]).toEqual(["2026-11-25", "2026-11-27"]);
  });

  it("sums a group's buying over the week and skips members with bars on fewer than half the sessions", () => {
    const s = (buy: number, sell: number) => ({ buy, sell, bars: 78, minutes: 5 as const });
    const full = [s(3, 1), s(2, 2), s(1, 3)], thin = [null, null, s(100, 0)];
    expect(groupNet([full, thin], [0, 1, 2])).toBeCloseTo(0, 12);
    expect(groupNet([thin], [0, 1, 2])).toBeNull();
    expect(groupNet([thin], [2])).toBe(1);
  });

  it("returns no share without volume", () => {
    expect(netShare({ buy: 0, sell: 0 })).toBeNull();
    expect(netShare(undefined)).toBeNull();
  });
});
