import { describe, expect, it } from "vitest";
import { nextMax, sampleOf, type HistorySample } from "./stocktwits-history";

const message = (id: number, at: string, label?: string) => ({ id, created_at: at, body: "x", entities: { sentiment: label ? { basic: label } : null } });

describe("sampling older Stocktwits messages", () => {
  it("summarizes a page: its span, its labels and how fast messages arrived", () => {
    const page = [message(300, "2026-04-16T12:00:00Z", "Bullish"), message(200, "2026-04-16T11:30:00Z"), message(100, "2026-04-16T11:00:00Z", "Bearish")];
    expect(sampleOf(page, 300, "2026-12-02T00:00:00Z")).toEqual({
      max: 300, fetchedAt: "2026-12-02T00:00:00Z", messages: 3, newestId: 300, oldestId: 100, newestAt: "2026-04-16T12:00:00Z", oldestAt: "2026-04-16T11:00:00Z",
      bullish: 1, bearish: 1, perHour: 2,
    });
    expect(sampleOf([message(1, "2026-04-16T11:00:00Z")], 1, "t")).toBeNull();
    expect(sampleOf([], 1, "t")).toBeNull();
  });

  const sample = (newestId: number, oldestId: number, newestAt: string, oldestAt: string): HistorySample =>
    ({ max: newestId, fetchedAt: "t", messages: 30, newestId, oldestId, newestAt, oldestAt, bullish: 0, bearish: 0, perHour: 30 });

  it("steps back by the hours asked, at the first guess of ids an hour", () => {
    const first = sample(1_000_000, 999_000, "2026-12-01T12:00:00Z", "2026-12-01T11:00:00Z");
    // 12 hours less the page's own hour, at 3,700 ids an hour, below the page's oldest message
    expect(nextMax([first], 12, 3_700)).toBe(999_000 - 11 * 3_700);
  });

  it("then takes ids an hour from the last two pages, and never asks at or above what it has", () => {
    const a = sample(1_000_000, 999_000, "2026-12-01T12:00:00Z", "2026-12-01T11:00:00Z");
    const b = sample(950_000, 949_500, "2026-12-01T02:00:00Z", "2026-12-01T01:30:00Z");       // 50,000 ids in 10 hours
    expect(nextMax([a, b], 12, 3_700)).toBe(949_500 - Math.round(11.5 * 5_000));
    expect(nextMax([a, b], 0.25, 3_700)).toBe(949_499);
  });
});
