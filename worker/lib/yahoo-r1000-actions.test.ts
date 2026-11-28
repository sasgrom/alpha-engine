import { describe, expect, it } from "vitest";
import { fetchYahooActions, validYahooActionsAnswer, yahooActionTickers, yahooActionsRunOptions, yahooActionsUrl } from "./yahoo-r1000-actions";

const valid = { chart: { result: [{ timestamp: [1] }] } };

describe("Yahoo corporate actions", () => {
  it("keeps the r1000 default and supports a separate registry scope", () => {
    expect(yahooActionsRunOptions([], "C:/work")).toEqual({ universeFile: "C:\\work\\worker\\research-universe-r1000-current.json", universeFiles: ["C:\\work\\worker\\research-universe-r1000-current.json"], out: null, only: null, from: null });
    expect(yahooActionsRunOptions(["--universe", "worker/edgar-universe.json", "--out", "D:/research/registry-actions"], "C:/work")).toEqual({ universeFile: "C:\\work\\worker\\edgar-universe.json", universeFiles: ["C:\\work\\worker\\edgar-universe.json"], out: "D:\\research\\registry-actions", only: null, from: null });
    expect(yahooActionsRunOptions(["--universe", "worker/edgar-universe.json,worker/research-universe-53.json"], "C:/work").universeFiles).toEqual(["C:\\work\\worker\\edgar-universe.json", "C:\\work\\worker\\research-universe-53.json"]);
  });

  it("bounds a single-ticker request without changing the default history window", () => {
    expect(yahooActionsUrl("ROKU", 2027)).toContain("period1=0");
    expect(yahooActionsUrl("ROKU", 2027, "2017-01-01")).toContain("period1=1483228800");
    expect(yahooActionsRunOptions(["--only", "roku", "--from", "2017-01-01"], "C:/work")).toMatchObject({ only: "ROKU", from: "2017-01-01" });
    expect(() => yahooActionsRunOptions(["--from", "yesterday"], "C:/work")).toThrow("YYYY-MM-DD");
  });

  it("deduplicates combined sources and excludes only the synthetic pre-split line", () => {
    expect(yahooActionTickers([{ ticker: "XOM" }, { ticker: "XOM_PRE" }, { ticker: "XOM" }, { ticker: "GOOG", tickers: ["GOOG", "GOOGL"] }])).toEqual(["GOOG", "GOOGL", "XOM"]);
  });

  it("requests events and adjusted close with no provider credential", () => {
    const url = yahooActionsUrl("BRK-B", 2027);
    expect(url).toContain("BRK-B");
    expect(url).toContain("events=div%2Csplits");
    expect(url).toContain("includeAdjustedClose=true");
    expect(validYahooActionsAnswer(valid)).toBe(true);
    expect(validYahooActionsAnswer({ chart: { error: "not found" } })).toBe(false);
  });

  it("retries twice at most and preserves the successful raw body", async () => {
    const calls: string[] = [];
    const waits: number[] = [];
    const result = await fetchYahooActions("AAA", 2027, async (url) => {
      calls.push(url);
      return calls.length === 1 ? { ok: false, status: 500, text: async () => "{}" } : { ok: true, status: 200, text: async () => JSON.stringify(valid) };
    }, async ms => { waits.push(ms); });
    expect(result.attempts).toBe(2);
    expect(result.body).toEqual(valid);
    expect(result.raw).toBe(JSON.stringify(valid));
    expect(waits).toEqual([1500]);
  });

  it("returns an honest error after three attempts", async () => {
    const result = await fetchYahooActions("BAD", 2027, async () => ({ ok: false, status: 404, text: async () => JSON.stringify({ chart: { error: "missing" } }) }), async () => {});
    expect(result).toMatchObject({ attempts: 3 });
    expect(result.error).toContain("404");
  });
});
