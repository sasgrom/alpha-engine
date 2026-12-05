import { describe, expect, it } from "vitest";
import type { DeskEarningsReaction } from "../../contracts/desk-company";
import type { Close } from "./desk-snapshot";
import { MAX_DRIFT_SESSIONS, releaseReactions, seasonLabel, seasonOf, seasonRows, summarizeHistory } from "./earnings-history";

/** Weekday closes from `from`, one per entry of `values`. */
function weekdays(from: string, values: number[]): Close[] {
  const out: Close[] = [];
  let day = new Date(`${from}T00:00:00Z`);
  for (const close of values) {
    while ([0, 6].includes(day.getUTCDay())) day = new Date(day.getTime() + 86_400_000);
    out.push({ date: day.toISOString().slice(0, 10), close });
    day = new Date(day.getTime() + 86_400_000);
  }
  return out;
}

describe("earnings history", () => {
  it("dates a release to the season of the last quarter end before it", () => {
    expect(seasonOf("2026-01-20")).toBe("2025-12-31");
    expect(seasonOf("2026-03-31")).toBe("2025-12-31");
    expect(seasonOf("2026-04-01")).toBe("2026-03-31");
    expect(seasonOf("2026-07-30")).toBe("2026-06-30");
    expect(seasonOf("2026-11-02")).toBe("2026-09-30");
    expect(seasonLabel("2026-09-30")).toBe("Q3 2026");
    expect(seasonLabel("2025-12-31")).toBe("Q4 2025");
  });

  it("measures each reaction, the market over the same closes, and the drift to the next report's eve", () => {
    // Monday 2026-01-05 .. : the stock jumps 10% on the session after an after-close release on the 7th
    const stock = weekdays("2026-01-05", [100, 100, 100, 110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 120]);
    const market = weekdays("2026-01-05", stock.map((_, index) => 200 + index));
    const releases = [
      { accession: "0000000001-26-000001", acceptedEt: "2026-01-07T16:05:00" },
      // a second filing the same day counts once
      { accession: "0000000001-26-000002", acceptedEt: "2026-01-07T16:30:00" },
      // the next report before the open on Thursday 2026-01-29: its eve is Wednesday the 28th
      { accession: "0000000001-26-000003", acceptedEt: "2026-01-29T07:00:00" },
    ];
    const rows = releaseReactions(stock, market, releases);
    expect(rows).toHaveLength(2);
    const [first, second] = rows;
    expect(first).toMatchObject({ accession: "0000000001-26-000001", date: "2026-01-07", session: "after", timed: true, start: "2026-01-07", end: "2026-01-08", season: "2025-12-31" });
    expect(first.reaction).toBeCloseTo(0.1, 6);
    expect(first.market).toBeCloseTo(203 / 202 - 1, 5);
    // drift from the 8th (110) to the eve of the next report, the 28th (124)
    expect(first.driftEnd).toBe("2026-01-28");
    expect(first.drift).toBeCloseTo(124 / 110 - 1, 5);
    expect(first.driftSessions).toBe(14);
    expect(first.driftComplete).toBe(true);
    // the latest report: its reaction (28th → 29th); its reaction ends on the latest close, so no drift yet
    expect(second).toMatchObject({ start: "2026-01-28", end: "2026-01-29", timed: true, driftEnd: null, driftComplete: false });
    expect(second.drift).toBeNull();
  });

  it("leaves out a window still waiting for its close and a drift across a missing report", () => {
    const stock = weekdays("2026-01-05", Array.from({ length: MAX_DRIFT_SESSIONS + 20 }, (_, index) => 100 + index));
    const market = weekdays("2026-01-05", stock.map(() => 100));
    const last = stock.at(-1)!.date;
    const rows = releaseReactions(stock, market, [
      { accession: "a", acceptedEt: "2026-01-06T07:00:00" },
      { accession: "b", acceptedEt: `${stock.at(-3)!.date}T07:00:00` },
      // after the latest close: no close after it yet
      { accession: "c", acceptedEt: `${last}T16:10:00` },
    ]);
    expect(rows.map((row) => row.accession)).toEqual(["a", "b"]);
    expect(rows[0].drift).toBeNull();
    expect(rows[0].driftComplete).toBe(false);
  });

  it("summarizes a company's record and a season's figures by sector", () => {
    const reaction = (value: number, market: number, drift: number | null, complete = true): DeskEarningsReaction => ({
      accession: "x", date: "2026-01-07", session: "after", timed: true, start: "2026-01-07", end: "2026-01-08", reaction: value, market,
      driftEnd: "2026-03-01", drift, driftMarket: drift === null ? null : 0.01, driftSessions: drift === null ? null : 30, driftComplete: complete, season: "2025-12-31",
    });
    const rows = [reaction(0.08, 0.01, 0.05), reaction(-0.04, 0, -0.02), reaction(0.02, 0.01, 0.03), reaction(-0.1, -0.02, 0.2, false)];
    const summary = summarizeHistory(rows);
    expect(summary).toMatchObject({ reports: 4, rose: 2, since: "2026-01-07" });
    expect(summary.medianAbs).toBeCloseTo(0.06, 6);
    expect(summary.afterRise).toEqual({ reports: 2, median: 0.03 });
    // the running drift of the last report is not a result yet
    expect(summary.afterFall).toEqual({ reports: 1, median: -0.03 });
    const season = seasonRows([{ sector: "Energy", reaction: rows[0] }, { sector: "Energy", reaction: rows[1] }, { sector: "Utilities", reaction: rows[2] }]);
    expect(season.map((row) => [row.sector, row.reports, row.rose])).toEqual([["All sectors", 3, 2], ["Energy", 2, 1], ["Utilities", 1, 1]]);
    expect(season[1].medianReaction).toBeCloseTo(0.02, 6);
    expect(season[0].drifts).toBe(3);
  });
});
