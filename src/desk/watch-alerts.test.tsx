import { describe, expect, it } from "vitest";
import type { DeskGuidanceChange, DeskWatchInsiderBuy } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { groupInsiderBuys, usualDailyMove, watchAlerts } from "./watch-alerts";

const SESSION = "2026-12-04";
// 61 closes moving ±1% in turn: a usual daily move of about 1%
const calm = Array.from({ length: 61 }, (_, index) => 100 * (index % 2 === 0 ? 1 : 1.01));

function company(ticker: string, cik: number, over: Partial<DeskCompany> = {}): DeskCompany {
  return {
    ticker, registryTicker: ticker, cik, name: ticker, sector: "Information Technology", industry: null, research: false, close: 100, lastDate: SESSION,
    returns: { d1: 0.001, w1: 0, m1: 0, m3: 0, ytd: 0, y1: 0.1 }, high52: 120, low52: 80, ma50: null, ma200: null, vol20: 0.2, marketCap: 1e10,
    pe: null, beta: null, dividendYield: null, epsTtm: null, lastEarnings: "2026-10-20", lastEarningsReaction: 0.02, lastEarningsReactionSessions: 2,
    nextEarnings: "2027-01-20", nextEarningsBasis: "history", options: null, spark: [...calm, 100], ...over,
  };
}

const guidance = (cik: number, issued: string, what: DeskGuidanceChange["what"] = "raised"): DeskGuidanceChange => ({
  cik, ticker: "X", metric: "revenue", basis: "gaap", kind: "FY", periodEnd: "2026-12-31", fy: 2026, fq: null, issued, what,
  before: { low: 90, high: 110, mid: 100 }, now: { low: 95, high: 115, mid: 105 }, change: 0.05, quote: null,
});

const buy = (cik: number, date: string, filed: string, over: Partial<DeskWatchInsiderBuy> = {}): DeskWatchInsiderBuy => ({
  cik, ticker: "X", date, filed, owner: "DOE JANE", more: 0, role: "Director", code: "P", shares: 100, price: 10, valueUsd: 1000, plan: false, ownerCik: 42, ...over,
});

describe("the watchlist's alerts", () => {
  it("measures the usual daily move without the last close and needs twenty returns", () => {
    expect(usualDailyMove([...calm, 150])).toBeCloseTo(usualDailyMove([...calm, 50])!, 12);
    expect(usualDailyMove([...calm, 150])!).toBeGreaterThan(0.009);
    expect(usualDailyMove([...calm, 150])!).toBeLessThan(0.011);
    expect(usualDailyMove(calm.slice(0, 21))).toBeNull();
    expect(usualDailyMove(calm.slice(0, 22))).not.toBeNull();
  });

  it("joins one person's lines filed the same day at one company", () => {
    const groups = groupInsiderBuys([buy(1, "2026-12-01", "2026-12-03"), buy(1, "2026-12-02", "2026-12-03", { valueUsd: null, shares: 50 }), buy(1, "2026-11-20", "2026-11-21"), buy(2, "2026-12-01", "2026-12-03")]);
    expect(groups.map((group) => [group.cik, group.buying.first, group.buying.last, group.buying.lines, group.buying.shares, group.buying.valueUsd])).toEqual([
      [1, "2026-12-01", "2026-12-02", 2, 150, 1000],
      [1, "2026-11-20", "2026-11-20", 1, 100, 1000],
      [2, "2026-12-01", "2026-12-01", 1, 100, 1000],
    ]);
  });

  it("lists reports ahead soonest first and what happened newest first, each by its rule", () => {
    const companies = [
      // reports in three days, announced
      company("AHEAD", 1, { nextEarnings: "2026-12-07", nextEarningsBasis: "announced", marketCap: 5e10 }),
      // a projected date already behind the viewer's today is not ahead any more
      company("PASSED", 2, { nextEarnings: "2026-12-05" }),
      // reported three days ago: its guidance stands with the report, its later move is not a move alert
      company("REPORTED", 3, { lastEarnings: "2026-12-01" }),
      // a move of 4.9% against a usual 1%
      company("MOVER", 4, { returns: { d1: -0.048, w1: 0, m1: 0, m3: 0, ytd: 0, y1: 0.1 } }),
      // the same move the session after its report is the report's reaction
      company("REACTION", 5, { lastEarnings: "2026-12-03", returns: { d1: -0.06, w1: 0, m1: 0, m3: 0, ytd: 0, y1: 0.1 } }),
      // at a 52-week high, and one without a year of closes
      company("HIGH", 6, { close: 120 }),
      company("YOUNG", 7, { close: 120, returns: { d1: 0, w1: 0, m1: 0, m3: 0, ytd: 0, y1: null } }),
      // a stale series says nothing about the session
      company("STALE", 8, { close: 120, lastDate: "2026-11-20", returns: { d1: -0.2, w1: 0, m1: 0, m3: 0, ytd: 0, y1: 0.1 } }),
    ];
    const { ahead, recent } = watchAlerts({ session: SESSION }, companies, {
      today: "2026-12-06",
      buys: [buy(4, "2026-11-28", "2026-12-02")],
      guidance: [guidance(3, "2026-12-02"), guidance(6, "2026-12-03"), guidance(6, "2026-11-20"), guidance(99, "2026-12-03")],
    });
    expect(ahead.map((alert) => `${alert.kind} ${alert.company.ticker} ${alert.date}`)).toEqual(["report-ahead AHEAD 2026-12-07"]);
    expect(recent.map((alert) => `${alert.kind} ${alert.company.ticker} ${alert.date}`)).toEqual([
      "move MOVER 2026-12-04",
      "high HIGH 2026-12-04",
      "reported REACTION 2026-12-03",
      "guidance HIGH 2026-12-03",
      "insider MOVER 2026-12-02",
      "reported REPORTED 2026-12-01",
    ]);
    const move = recent[0];
    expect(move.kind === "move" && move.times).toBeGreaterThan(4);
    const reported = recent.find((alert) => alert.kind === "reported" && alert.company.ticker === "REPORTED");
    expect(reported?.kind === "reported" && reported.guidance.map((row) => row.issued)).toEqual(["2026-12-02"]);
  });

  it("gives reports and moves without guidance or purchases for a viewer who may not see them", () => {
    const { recent } = watchAlerts({ session: SESSION }, [company("REPORTED", 3, { lastEarnings: "2026-12-01" })], { today: SESSION, guidance: null });
    expect(recent).toHaveLength(1);
    expect(recent[0].kind === "reported" && recent[0].guidance).toEqual([]);
  });
});
