import { describe, expect, it } from "vitest";
import { backfillRow, splitWindow, windowsBetween } from "./news-backfill";

const item = (over: Record<string, unknown> = {}) => ({ guid: "g", url: "https://news.example/a", title: "AMD wins a contract - Reuters", summary: "", publishedAt: "2026-06-03T14:00:00.000Z", categories: [], publisher: "Reuters", contributor: null, ...over });

describe("backfilled company headlines", () => {
  it("cuts the span into windows, the last one shorter", () => {
    expect(windowsBetween("2026-06-01", "2026-06-17", 7)).toEqual([["2026-06-01", "2026-06-07"], ["2026-06-08", "2026-06-14"], ["2026-06-15", "2026-06-17"]]);
    expect(windowsBetween("2026-06-01", "2026-06-01", 7)).toEqual([["2026-06-01", "2026-06-01"]]);
  });

  it("splits a window that hit the feed's limit into two halves that cover it", () => {
    expect(splitWindow("2026-06-01", "2026-06-07")).toEqual([["2026-06-01", "2026-06-04"], ["2026-06-05", "2026-06-07"]]);
    expect(splitWindow("2026-06-01", "2026-06-02")).toEqual([["2026-06-01", "2026-06-01"], ["2026-06-02", "2026-06-02"]]);
  });

  it("keeps a story with the outlet's own time and marks it backfilled", () => {
    const row = backfillRow(item(), "AMD", ["2026-06-01", "2026-06-07"], "2026-12-02T04:00:00Z")!;
    expect(row).toMatchObject({ ticker: "AMD", title: "AMD wins a contract - Reuters", publisher: "Reuters", publishedAt: "2026-06-03T14:00:00.000Z", window: ["2026-06-01", "2026-06-07"], backfilled: true });
    // the same story from the same outlet is one row, whatever the outlet's suffix on the headline
    expect(backfillRow(item({ title: "AMD wins a contract" }), "AMD", ["2026-06-01", "2026-06-07"], "t")!.id).toBe(row.id);
    expect(backfillRow(item({ publisher: "Bloomberg" }), "AMD", ["2026-06-01", "2026-06-07"], "t")!.id).not.toBe(row.id);
  });

  it("drops a story with no headline or dated far outside the window", () => {
    expect(backfillRow(item({ title: "  " }), "AMD", ["2026-06-01", "2026-06-07"], "t")).toBeNull();
    expect(backfillRow(item({ publishedAt: "2026-05-20T00:00:00.000Z" }), "AMD", ["2026-06-01", "2026-06-07"], "t")).toBeNull();
    expect(backfillRow(item({ publishedAt: "2026-06-08T03:00:00.000Z" }), "AMD", ["2026-06-01", "2026-06-07"], "t")).not.toBeNull();   // a day past the edge
    expect(backfillRow(item({ publishedAt: null }), "AMD", ["2026-06-01", "2026-06-07"], "t")).not.toBeNull();
  });
});
