import { describe, expect, it } from "vitest";
import type { DeskEarningsReaction } from "../../contracts/desk-company";
import type { Close } from "./desk-snapshot";
import { consensusOutcome, consensusPair, joinConsensus, MAX_DRIFT_SESSIONS, nearestQuarter, releaseReactions, seasonLabel, seasonOf, seasonRows, summarizeHistory } from "./earnings-history";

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
    // no report with a consensus: no record against it
    expect(summary.consensus).toBeNull();
  });
});

describe("the consensus of each report", () => {
  const reaction = (accession: string, date: string, value: number): DeskEarningsReaction => ({
    accession, date, session: "after", timed: true, start: date, end: date, reaction: value, market: 0,
    driftEnd: null, drift: null, driftMarket: null, driftSessions: null, driftComplete: false, season: "2026-06-30",
  });

  it("takes a source's quarter reported within three days of the release", () => {
    const rows = [{ date: "2026-08-01", reported: 1, consensus: 0.9 }, { date: "2026-08-06", reported: 2, consensus: 1.9 }];
    expect(nearestQuarter(rows, "2026-08-04")).toBe(rows[1]);
    expect(nearestQuarter(rows, "2026-08-15")).toBeNull();
  });

  it("sets the consensus against a figure the release printed, Yahoo first (rule consensus_pair)", () => {
    // AMD, the quarter to 2026-06-27: both sources hold the release's 1.66, Alpha Vantage's estimate is on another basis
    expect(consensusPair({ adjusted: 1.66, gaap: 0.54 }, { date: "2026-08-05", reported: 1.66, consensus: 1.608 }, { date: "2026-08-05", reported: 1.66, consensus: 1.35 }))
      .toEqual({ reported: 1.66, consensus: 1.608, source: "yahoo", basis: "adjusted", releaseEps: null, otherConsensus: 1.35 });
    // only Alpha Vantage holds the release's figure
    expect(consensusPair({ adjusted: 2.09, gaap: 0.92 }, { date: "2026-11-04", reported: 1.84, consensus: 1.68 }, { date: "2026-11-04", reported: 2.095, consensus: 1.95 }))
      .toMatchObject({ reported: 2.09, consensus: 1.95, source: "alpha_vantage", basis: "adjusted" });
    // a GAAP-only report: the source's figure is the release's GAAP EPS
    expect(consensusPair({ adjusted: null, gaap: 0.41 }, null, { date: "2026-11-04", reported: 0.41, consensus: 0.38 }))
      .toMatchObject({ reported: 0.41, consensus: 0.38, source: "alpha_vantage", basis: "gaap" });
  });

  it("falls back to one source's own two figures, Alpha Vantage's first, never a mix", () => {
    // Amazon's report of 2022-02-03 before its 20-for-1 split: the release printed 27.75, the sources hold today's basis
    expect(consensusPair({ adjusted: null, gaap: 27.75 }, { date: "2022-02-03", reported: 1.4, consensus: 0.2 }, { date: "2022-02-03", reported: 1.39, consensus: 0.18 }))
      .toEqual({ reported: 1.39, consensus: 0.18, source: "alpha_vantage", basis: null, releaseEps: 27.75, otherConsensus: null });
    expect(consensusPair(null, { date: "2026-02-03", reported: 1.53, consensus: 1.32432 }, null))
      .toEqual({ reported: 1.53, consensus: 1.3243, source: "yahoo", basis: null, releaseEps: null, otherConsensus: null });
    expect(consensusPair({ adjusted: 1, gaap: 1 }, null, null)).toBeNull();
  });

  it("gives a source's quarter to the one release closest to it and sums up the record", () => {
    const releases = [reaction("prelim", "2026-01-12", 0.05), reaction("report", "2026-01-14", -0.02), reaction("next", "2026-04-20", 0.04), reaction("none", "2026-07-20", 0.01)];
    const eps = new Map([["report", { adjusted: 1.1, gaap: 0.9 }], ["next", { adjusted: 1.0, gaap: 0.8 }]]);
    const joined = joinConsensus(releases, (accession) => eps.get(accession) ?? null, [{ date: "2026-01-14", reported: 1.1, consensus: 1.0 }], [{ date: "2026-01-13", reported: 1.1, consensus: 1.02 }, { date: "2026-04-21", reported: 1.0, consensus: 1.04 }]);
    expect(joined.map((row) => row.consensus?.consensus ?? null)).toEqual([null, 1.0, 1.04, null]);
    expect(joined[1].consensus).toMatchObject({ source: "yahoo", basis: "adjusted", otherConsensus: null });
    expect(consensusOutcome(joined[1].consensus!)).toBe("beat");
    expect(consensusOutcome({ reported: 1.0, consensus: 1.004 })).toBe("in line");
    expect(summarizeHistory(joined).consensus).toEqual({ reports: 2, beat: 1, missed: 1, afterBeat: { reports: 1, median: -0.02 }, afterMiss: { reports: 1, median: 0.04 } });
  });
});
