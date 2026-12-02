import { describe, expect, it } from "vitest";
import { newMessages } from "./linked-stocktwits";

describe("Stocktwits messages of a linked company", () => {
  const company = { cik: 1046179, ticker: "TSM" };
  const answer = [
    { id: 30, body: "third", created_at: "2026-12-01T10:02:00Z", user: { followers: 12 }, entities: { sentiment: { basic: "Bullish" } } },
    { id: 10, body: "first", created_at: "2026-12-01T10:00:00Z", entities: { sentiment: null } },
    { id: 20, body: "second", created_at: "2026-12-01T10:01:00Z" },
  ];

  it("keeps only the messages newer than the newest one already kept, oldest first", () => {
    expect(newMessages(answer, 0, company, "2026-12-01T11:00:00Z").map((row) => row.id)).toEqual([10, 20, 30]);
    expect(newMessages(answer, 20, company, "2026-12-01T11:00:00Z").map((row) => row.id)).toEqual([30]);
    expect(newMessages(answer, 30, company, "2026-12-01T11:00:00Z")).toEqual([]);
  });

  it("stores the author's own label, the first-seen time and the company", () => {
    const [first, , third] = newMessages(answer, 0, company, "2026-12-01T11:00:00Z");
    expect(third).toEqual({ id: 30, cik: 1046179, ticker: "TSM", createdAt: "2026-12-01T10:02:00Z", firstSeenAt: "2026-12-01T11:00:00Z", label: "Bullish", followers: 12, body: "third" });
    expect(first.label).toBeNull();
    expect(first.followers).toBeNull();
  });
});
