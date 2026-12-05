import { describe, expect, it } from "vitest";
import { estimateStamp, estimateTargets, estimatesRunFailed, fetchYahooEstimates, heldToday, readYahooEstimates, yahooEstimatesUrl } from "./yahoo-estimates";

const answer = (quarters: string[], periods: string[]) => ({
  quoteSummary: { result: [{ earningsHistory: { history: quarters.map((fmt) => ({ quarter: { fmt }, epsActual: { raw: 1 }, epsEstimate: { raw: 0.9 } })) }, earningsTrend: { trend: periods.map((endDate) => ({ period: "0q", endDate })) } }], error: null },
});
const reply = (status: number, body: unknown) => ({ ok: status >= 200 && status < 300, status, text: async () => (typeof body === "string" ? body : JSON.stringify(body)) });

describe("Yahoo estimates look-up", () => {
  it("looks up every desk company and every outlook company once, in order", () => {
    expect(estimateTargets([{ ticker: "msft" }, { ticker: "BRK-B" }, { ticker: "AMD" }], ["AMD", "TSM", ""])).toEqual(["AMD", "BRK-B", "MSFT", "TSM"]);
    expect(() => estimateTargets([{ ticker: "../x" }], [])).toThrow(/Unsafe ticker/);
    // the Russell companies outside the S&P 500 come after the S&P 500 and the outlook companies, once
    expect(estimateTargets([{ ticker: "MSFT" }], ["TSM"], [{ ticker: "spot" }, { ticker: "BAM" }, { ticker: "TSM" }])).toEqual(["MSFT", "TSM", "BAM", "SPOT"]);
    expect(() => estimateTargets([], [], [{ ticker: "a b" }])).toThrow(/Unsafe ticker/);
  });

  it("asks Yahoo for the four modules, with a class share written Yahoo's way", () => {
    const url = yahooEstimatesUrl("BRK.B", "a/b");
    expect(url).toBe("https://query1.finance.yahoo.com/v10/finance/quoteSummary/BRK-B?modules=earningsHistory,earningsTrend,earnings,calendarEvents&crumb=a%2Fb");
  });

  it("names a look-up by its time and asks a day once", () => {
    const stamp = estimateStamp(new Date("2026-12-02T19:13:15.482Z"));
    expect(stamp).toBe("20261202T191315Z");
    expect(heldToday(["20261201T131500Z.json", "20261202T052300Z.json"], stamp)).toBe("20261202T052300Z.json");
    expect(heldToday(["20261201T131500Z.json", "20261202T052300Z.json.1234.tmp"], stamp)).toBeNull();      // a part-written file is not a look-up
    expect(heldToday([], stamp)).toBeNull();
  });

  it("reads what an answer holds and refuses an error or an empty answer", () => {
    expect(readYahooEstimates(answer(["2026-06-30", "2026-09-30"], ["2026-12-31", "2027-03-31", "2026-12-31"]))).toEqual({ quarters: 2, periods: 3 });
    // a company with estimates and no reported quarter yet is still a look-up
    expect(readYahooEstimates(answer([], ["2026-12-31"]))).toEqual({ quarters: 0, periods: 1 });
    expect(() => readYahooEstimates({ quoteSummary: { result: null, error: { code: "Not Found", description: "No fundamentals data found" } } })).toThrow(/Not Found/);
    expect(() => readYahooEstimates(answer([], []))).toThrow(/no earnings history and no estimates/);
    expect(() => readYahooEstimates({})).toThrow(/no earnings history and no estimates/);
  });

  it("retries a failing company twice, a second apart, then gives it up with the last error", async () => {
    const waits: number[] = [];
    const wait = async (ms: number) => { waits.push(ms); };
    let calls = 0;
    const flaky = async () => (++calls < 3 ? reply(502, "bad gateway") : reply(200, answer(["2026-09-30"], ["2026-12-31"])));
    const saved = await fetchYahooEstimates("AMD", "crumb", "cookie", flaky, wait);
    expect(saved.attempts).toBe(3);
    expect(saved.held).toEqual({ quarters: 1, periods: 1 });
    expect(waits).toEqual([1000, 1000]);
    const down = await fetchYahooEstimates("AMD", "crumb", "cookie", async () => reply(503, "down"), wait);
    expect(down).toEqual({ error: "HTTP 503: down", attempts: 3, unauthorized: false });
    // an answer that is not what was asked for counts as a failure too, and is never returned as a look-up
    const empty = await fetchYahooEstimates("AMD", "crumb", "cookie", async () => reply(200, answer([], [])), wait);
    expect(empty.raw).toBeUndefined();
    expect(empty.error).toMatch(/no earnings history/);
  });

  it("reports a refused crumb at once, so the run can open a new session", async () => {
    let calls = 0;
    const refused = await fetchYahooEstimates("AMD", "old", "cookie", async () => { calls++; return reply(401, "Invalid Crumb"); }, async () => {});
    expect(refused).toEqual({ error: "HTTP 401: Invalid Crumb", attempts: 1, unauthorized: true });
    expect(calls).toBe(1);
  });

  it("counts a run as failed only where more than a stray few companies failed", () => {
    expect(estimatesRunFailed(501, 0)).toBe(false);
    expect(estimatesRunFailed(501, 1)).toBe(false);
    expect(estimatesRunFailed(501, 5)).toBe(false);          // five of 501 is under one in a hundred
    expect(estimatesRunFailed(501, 6)).toBe(true);
    expect(estimatesRunFailed(1, 1)).toBe(false);            // one company failing is a to-do line, not a failed run
    expect(estimatesRunFailed(10, 2)).toBe(true);
  });
});
