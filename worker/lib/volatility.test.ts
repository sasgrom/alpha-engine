import { describe, expect, it } from "vitest";
import { barCounts, yangZhangVolatility, type PriceBar } from "./volatility";

/** The lab's fixed example (volatility_estimators.py pieces + yang_zhang on the same bars): 0.1683524037448826. */
function example(n = 30): PriceBar[] {
  const out: PriceBar[] = [];
  let close = 100;
  for (let index = 0; index < n; index++) {
    const before = close;
    close = index === 0 ? 100 * Math.exp(0.012 * Math.sin(0.3)) : close * Math.exp(0.012 * Math.sin(1.7 * index + 0.3));
    const open = index === 0 ? close : before * Math.exp(0.004 * Math.cos(2.3 * index));
    const high = Math.max(open, close) * Math.exp(0.003 + 0.002 * Math.abs(Math.sin(0.9 * index)));
    const low = Math.min(open, close) * Math.exp(-0.003 - 0.002 * Math.abs(Math.cos(1.1 * index)));
    out.push({ date: `2026-01-${String(index + 1).padStart(2, "0")}`, open, high, low, close });
  }
  return out;
}

describe("Yang-Zhang volatility (lab set-up vo1)", () => {
  it("gives the figure the lab's own functions give for the same bars", () => {
    expect(yangZhangVolatility(example())).toBeCloseTo(0.1683524037448826, 12);
  });

  it("reads the 20 sessions to the last bar: a live close without a bar is not a session yet", () => {
    const bars = example();
    expect(yangZhangVolatility([...bars, { date: "2026-02-01", close: 50 }])).toBe(yangZhangVolatility(bars));
    // through a date: the sessions to the last bar on or before it
    expect(yangZhangVolatility(bars, bars[25].date)).toBe(yangZhangVolatility(bars.slice(0, 26)));
    expect(yangZhangVolatility(bars, "2025-12-31")).toBeNull();
  });

  it("needs 20 bars that count and a close before them", () => {
    const bars = example();
    expect(yangZhangVolatility(bars.slice(-21))).not.toBeNull();
    expect(yangZhangVolatility(bars.slice(-20))).toBeNull();
    for (const broken of [
      { open: 100, high: 99, low: 98, close: 99.5 }, // high below the open
      { open: 100, high: 101, low: 100.5, close: 100.2 }, // low above the open
      { open: 100, high: 100, low: 100, close: 100 }, // a flat bar
      { open: 100, high: 101, low: 0, close: 100 },
      { open: null, high: 101, low: 99, close: 100 },
    ]) {
      const changed = bars.slice();
      changed[20] = { date: changed[20].date, ...broken };
      expect(barCounts(changed[20])).toBe(false);
      expect(yangZhangVolatility(changed)).toBeNull();
    }
    // a bar before the 20 does not matter beyond its close
    const older = bars.slice();
    older[5] = { date: older[5].date, close: older[5].close };
    expect(yangZhangVolatility(older)).toBe(yangZhangVolatility(bars));
  });

  it("counts the overnight move: a gap open moves the figure, a split-free range that repeats does not", () => {
    const steady: PriceBar[] = Array.from({ length: 21 }, (_, index) => ({ date: `d${String(index).padStart(2, "0")}`, open: 100, high: 101, low: 99, close: 100 }));
    const calm = yangZhangVolatility(steady)!;
    // only the Rogers-Satchell term: (1 - k) (ln(1.01)^2 + ln(0.99)^2) a day
    const k = 0.34 / (1.34 + 21 / 19);
    expect(calm).toBeCloseTo(Math.sqrt((1 - k) * (Math.log(1.01) ** 2 + Math.log(0.99) ** 2) * 252), 12);
    const gapped = steady.map((bar, index) => (index % 2 ? { ...bar, open: 102, high: 102.5, low: 99 } : bar));
    expect(yangZhangVolatility(gapped)!).toBeGreaterThan(calm);
  });
});
