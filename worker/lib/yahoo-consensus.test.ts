import { describe, expect, it } from "vitest";
import { readYahooConsensus, reportSession, yahooReportedQuarters } from "./yahoo-consensus";
import { deskConsensus, nextReport } from "./desk-snapshot";

// Unix seconds of a New York wall-clock time in December (EST, UTC-5)
const et = (date: string, time: string) => Date.parse(`${date}T${time}:00-05:00`) / 1000;
const quarter = (reported: number, end: string, actual: number, estimate: number) => ({ reportedDate: { raw: reported }, periodEndDate: { fmt: end }, actual: { raw: actual }, estimate: { raw: estimate } });

function answer(over: { chart?: unknown[]; trend?: unknown[]; dates?: number[]; estimate?: boolean } = {}) {
  return {
    quoteSummary: {
      error: null,
      result: [{
        earnings: { earningsChart: { quarterly: over.chart ?? [
          quarter(et("2025-11-04", "16:15"), "2025-09-30", 1.20, 1.17),
          quarter(et("2026-02-03", "16:15"), "2025-12-31", 1.53, 1.32),
          quarter(et("2026-05-05", "16:10"), "2026-03-31", 1.37, 1.29),
          quarter(et("2026-11-03", "16:16"), "2026-09-30", 2.09, 1.95),
        ] } },
        earningsTrend: { trend: over.trend ?? [
          { period: "0q", endDate: "2026-12-31", earningsEstimate: { avg: { raw: 2.93 }, low: { raw: 2.72 }, high: { raw: 3.05 }, numberOfAnalysts: { raw: 38 } }, revenueEstimate: { avg: { raw: 17.06e9 }, numberOfAnalysts: { raw: 36 } }, epsTrend: { "90daysAgo": { raw: 2.65 } } },
          { period: "+1q", endDate: "2027-03-31", earningsEstimate: { avg: { raw: 3.3 } } },
        ] },
        calendarEvents: { earnings: { earningsDate: (over.dates ?? [et("2027-02-02", "16:00")]).map((raw) => ({ raw })), isEarningsDateEstimate: over.estimate ?? true } },
      }],
    },
  };
}

describe("Yahoo consensus reading", () => {
  it("lists every past report an answer holds, by its New York day, and none in another currency", () => {
    expect(yahooReportedQuarters(answer())).toEqual([
      { date: "2025-11-04", quarterEnd: "2025-09-30", reported: 1.2, consensus: 1.17 },
      { date: "2026-02-03", quarterEnd: "2025-12-31", reported: 1.53, consensus: 1.32 },
      { date: "2026-05-05", quarterEnd: "2026-03-31", reported: 1.37, consensus: 1.29 },
      { date: "2026-11-03", quarterEnd: "2026-09-30", reported: 2.09, consensus: 1.95 },
    ]);
    const euros = answer();
    (euros.quoteSummary.result[0].earnings as Record<string, unknown>).financialCurrency = "EUR";
    expect(yahooReportedQuarters(euros)).toEqual([]);
    expect(yahooReportedQuarters({})).toEqual([]);
  });

  it("places a report in its New York session", () => {
    expect(reportSession(et("2026-12-14", "06:55"))).toEqual({ date: "2026-12-14", session: "before" });
    expect(reportSession(et("2026-12-14", "09:30"))).toEqual({ date: "2026-12-14", session: "during" });
    expect(reportSession(et("2026-12-14", "16:00"))).toEqual({ date: "2026-12-14", session: "after" });
    // an evening report late in the New York day is still that day, though it is the next day in UTC
    expect(reportSession(et("2026-12-14", "20:30"))).toEqual({ date: "2026-12-14", session: "after" });
  });

  it("reads the latest report, the quarter ahead and the reporting habit", () => {
    const reading = readYahooConsensus(answer(), "2026-12-03")!;
    expect(reading.consensus).toEqual({
      asOf: "2026-12-03",
      last: { reported: "2026-11-03", quarterEnd: "2026-09-30", eps: 2.09, consensus: 1.95 },
      next: { quarterEnd: "2026-12-31", eps: 2.93, epsLow: 2.72, epsHigh: 3.05, analysts: 38, eps90dAgo: 2.65, revenue: 17.06e9, revenueAnalysts: 36 },
    });
    expect(reading.habit).toBe("after");
    expect(reading.latestReport).toEqual({ date: "2026-11-03", session: "after" });
    // Yahoo's own estimate of the date is a date, not an announcement, and carries no session
    expect(reading.next).toEqual({ date: "2027-02-02", announced: false, session: null });
  });

  it("takes an announced date with its session, and refuses a range or a date already past", () => {
    expect(readYahooConsensus(answer({ estimate: false, dates: [et("2027-01-14", "07:00")] }), "2026-12-03")!.next).toEqual({ date: "2027-01-14", announced: true, session: "before" });
    expect(readYahooConsensus(answer({ estimate: false, dates: [et("2027-01-14", "07:00"), et("2027-01-20", "07:00")] }), "2026-12-03")!.next).toMatchObject({ date: "2027-01-14", announced: false });
    expect(readYahooConsensus(answer({ estimate: false, dates: [et("2026-12-01", "07:00")] }), "2026-12-03")!.next).toBeNull();
  });

  it("drops a quarter ahead that is the quarter already reported, and a habit the reports do not share", () => {
    const stale = readYahooConsensus(answer({ trend: [{ period: "0q", endDate: "2026-09-30", earningsEstimate: { avg: { raw: 1.95 } } }] }), "2026-12-03")!;
    expect(stale.consensus.next).toBeNull();
    const mixed = readYahooConsensus(answer({ chart: [quarter(et("2026-05-05", "07:00"), "2026-03-31", 1, 1), quarter(et("2026-08-04", "16:15"), "2026-06-30", 1, 1), quarter(et("2026-11-03", "16:15"), "2026-09-30", 1, 1)] }), "2026-12-03")!;
    expect(mixed.habit).toBeNull();
    // midnight UTC is a date without a time: the date stands, the session is unknown and no habit forms
    const dated = readYahooConsensus(answer({ chart: [quarter(et("2026-05-05", "16:15"), "2026-03-31", 1, 1), quarter(et("2026-08-04", "16:15"), "2026-06-30", 1, 1), quarter(Date.parse("2026-12-01T00:00:00Z") / 1000, "2026-09-30", 1, 1)] }), "2026-12-03")!;
    expect(dated.latestReport).toEqual({ date: "2026-12-01", session: null });
    expect(dated.consensus.last?.reported).toBe("2026-12-01");
    expect(dated.habit).toBeNull();
    expect(readYahooConsensus({ quoteSummary: { result: [{}] } }, "2026-12-03")).toBeNull();
    // figures in euros are left out; the next report's date and the sessions stay
    const euros = answer();
    (euros.quoteSummary.result[0].earnings as Record<string, unknown>).financialCurrency = "EUR";
    const read = readYahooConsensus(euros, "2026-12-03")!;
    expect(read.consensus).toEqual({ asOf: "2026-12-03", last: null, next: null });
    expect(read.next).toEqual({ date: "2027-02-02", announced: false, session: null });
    expect(read.latestReport).toEqual({ date: "2026-11-03", session: "after" });
    const dollars = answer();
    (dollars.quoteSummary.result[0].earnings as Record<string, unknown>).financialCurrency = "USD";
    expect(readYahooConsensus(dollars, "2026-12-03")!.consensus.last?.eps).toBe(2.09);
    expect(readYahooConsensus({}, "2026-12-03")).toBeNull();
  });
});

describe("Consensus and the next report on the desk", () => {
  const reading = readYahooConsensus(answer({ estimate: false, dates: [et("2027-02-02", "16:05")] }), "2026-12-03")!;

  it("uses an announced date over the projection, with its session", () => {
    expect(nextReport({ date: "2027-02-04", basis: "history" }, reading, "2026-11-03", "2026-12-03")).toEqual({ date: "2027-02-02", basis: "announced", session: { session: "after", basis: "announced" } });
    // without an announcement the projection stands, with the habit of the last reports
    const estimated = readYahooConsensus(answer(), "2026-12-03")!;
    expect(nextReport({ date: "2027-02-04", basis: "history" }, estimated, "2026-11-03", "2026-12-03")).toEqual({ date: "2027-02-04", basis: "history", session: { session: "after", basis: "habit" } });
    expect(nextReport(null, null, "2026-11-03", "2026-12-03")).toBeNull();
    // an announced date under four weeks after the last report is not the next report
    expect(nextReport(null, reading, "2027-01-20", "2027-01-25")).toBeNull();
  });

  it("keeps a report announced for the session's own day until the desk holds that report", () => {
    // a look-up made on the day of the report still reads it as the next report; a look-up of the day after does not
    const lookedUp = (asOf: string) => readYahooConsensus(answer({ estimate: false, dates: [et("2027-02-02", "16:05")] }), asOf)?.next ?? null;
    expect(lookedUp("2027-02-02")).toEqual({ date: "2027-02-02", announced: true, session: "after" });
    expect(lookedUp("2027-02-03")).toBeNull();
    const today = { date: "2027-02-02", basis: "announced", session: { session: "after", basis: "announced" } };
    // the projection of that day was dropped (projectNextEarnings gives none on the session's day): the announcement stands
    expect(nextReport(null, reading, "2026-11-03", "2027-02-02")).toEqual(today);
    // once the report of that day is the desk's last report, the next one is the projection
    expect(nextReport({ date: "2027-05-04", basis: "cadence" }, reading, "2027-02-02", "2027-02-02")).toEqual({ date: "2027-05-04", basis: "cadence", session: { session: "after", basis: "habit" } });
    // a session after the announced day: the date is behind, and it is not the next report
    expect(nextReport(null, reading, "2026-11-03", "2027-02-03")).toBeNull();
  });

  it("shows the surprise only for the desk's own last report, and no quarter ahead while Yahoo is behind", () => {
    expect(deskConsensus(reading, "2026-11-03")?.last?.eps).toBe(2.09);
    expect(deskConsensus(reading, "2026-11-05")?.last?.eps).toBe(2.09);                       // within three days
    // the desk knows a newer report than Yahoo: neither Yahoo's last report nor its "next" quarter belongs to it
    expect(deskConsensus(reading, "2026-11-16")).toBeNull();
    expect(deskConsensus(null, "2026-11-03")).toBeNull();
  });
});
