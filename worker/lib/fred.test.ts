import { describe, expect, it } from "vitest";
import { dedupeFredObservations, fetchFredText, fetchFredTextRetrying, isEmptyVintageError, isTransientFredError, mergeVintageDates, normalizeFredObservations, openEndedRealtimeChunks, realtimeChunks, redactFredSecrets, type FredSeriesMetadata } from "./fred";
import { isServerError, vintageDatesFromObservations } from "./fred";
import { realtimeResearchStart, selectMacroSeries } from "./macro-sources";

const metadata: FredSeriesMetadata = { id: "GDP", title: "GDP", frequency: "Quarterly", units: "Billions", seasonal_adjustment: "SAAR", last_updated: "2026-10-30" };
const observation = (realtimeStart: string, realtimeEnd: string, value: string) => ({ realtime_start: realtimeStart, realtime_end: realtimeEnd, date: "2026-07-01", value });

describe("FRED vintage normalization", () => {
  it("preserves revisions separately and does not invent an original release timestamp", () => {
    const rows = normalizeFredObservations("GDP", [observation("2026-08-27", "2026-09-28", "100"), observation("2026-09-29", "9999-12-31", "101.5")], metadata, "abc", "2026-10-30T12:00:00Z");
    expect(rows).toHaveLength(2);
    expect(rows[0].releasedAt).toBeNull();
    expect(rows[0].availablePrecision).toBe("day");
    expect(rows[0].researchEligibleAt).toBe("2026-08-27T23:59:59.999Z");
    expect(rows[0].supersededAt).toBe("2026-09-28T23:59:59.999Z");
    expect(rows[1].supersededAt).toBeNull();
    expect(rows[0].vintageId).not.toBe(rows[1].vintageId);
  });

  it("keeps missing values as null and rejects duplicate vintages", () => {
    const rows = normalizeFredObservations("GDP", [observation("2026-08-27", "9999-12-31", ".")], metadata, "abc", "2026-10-30T12:00:00Z");
    expect(rows[0].value).toBeNull();
    expect(() => normalizeFredObservations("GDP", [observation("2026-08-27", "9999-12-31", "1"), observation("2026-08-27", "9999-12-31", "2")], metadata, "abc", "2026-10-30T12:00:00Z")).toThrow("Duplicate FRED vintage");
  });

  it("chunks long real-time history into one-calendar-year requests", () => {
    expect(realtimeChunks("2019-01-01", "2021-11-02")).toEqual([
      { start: "2019-01-01", end: "2019-12-31" },
      { start: "2020-01-01", end: "2020-12-31" },
      { start: "2021-01-01", end: "2021-11-02" },
    ]);
    expect(realtimeChunks("2020-01-01", "2020-12-31")).toEqual([{ start: "2020-01-01", end: "2020-12-31" }]);
    expect(mergeVintageDates([["2024-01-01", "2024-02-01"], ["2024-02-01", "2025-01-01"]])).toEqual(["2024-01-01", "2024-02-01", "2025-01-01"]);
  });

  it("opens only the final current-year chunk to the real-time maximum", () => {
    expect(openEndedRealtimeChunks("2024-01-01", "2026-11-02")).toEqual([
      { start: "2024-01-01", end: "2024-12-31" },
      { start: "2025-01-01", end: "2025-12-31" },
      { start: "2026-01-01", end: "9999-12-31" },
    ]);
  });

  it("deduplicates vintages spanning chunks but rejects conflicting values", () => {
    const first = observation("2024-01-15", "2024-12-31", "100");
    expect(dedupeFredObservations([first, first])).toHaveLength(1);
    expect(() => dedupeFredObservations([first, { ...first, value: "101" }])).toThrow("Conflicting FRED vintage");
  });

  it("recognizes only the explicit empty-vintage response", () => {
    expect(isEmptyVintageError(new Error("FRED HTTP 400: No vintage dates exist for the specified real-time period: 2005-06-28 to 2005-12-31."))).toBe(true);
    expect(isEmptyVintageError(new Error("FRED HTTP 500: Internal Server Error"))).toBe(false);
  });

  it("uses the API realtime_end and treats an open current revision as unsuperseded", () => {
    const closed = normalizeFredObservations("GDP", [observation("2026-08-27", "2026-09-28", "100")], metadata, "abc", "2026-10-30T12:00:00Z");
    expect(closed[0].supersededAt).toBe("2026-09-28T23:59:59.999Z");
    const open = normalizeFredObservations("GDP", [observation("2026-09-29", ".", "101")], metadata, "abc", "2026-10-30T12:00:00Z");
    expect(open[0].supersededAt).toBeNull();
  });

  it("builds the official JSON endpoint without exposing the key in returned data", async () => {
    const original = globalThis.fetch;
    let requestUrl = "";
    globalThis.fetch = async (input) => {
      requestUrl = String(input);
      return new Response(JSON.stringify({ observations: [] }), { status: 200 });
    };
    try {
      const text = await fetchFredText("series/observations", { series_id: "GDP", output_type: "1" }, "abcdefghijklmnopqrstuvwxyz123456");
      expect(JSON.parse(text)).toEqual({ observations: [] });
      expect(requestUrl).toContain("https://api.stlouisfed.org/fred/series/observations?");
      expect(requestUrl).toContain("output_type=1");
      expect(requestUrl).toContain("file_type=json");
      expect(text).not.toContain("abcdefghijklmnopqrstuvwxyz123456");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("asks again after a server error and gives the answer of the attempt that succeeds", async () => {
    const original = globalThis.fetch;
    const answers = [new Response('{"error_code":500,"error_message":"Internal Server Error"}', { status: 500 }), new Response(JSON.stringify({ observations: [] }), { status: 200 })];
    const waited: number[] = [], retries: string[] = [];
    globalThis.fetch = async () => answers.shift()!;
    try {
      const text = await fetchFredTextRetrying("series/observations", { series_id: "DGS30" }, "abcdefghijklmnopqrstuvwxyz123456", { sleep: async (ms) => { waited.push(ms); }, onRetry: (attempt, error) => retries.push(`${attempt}: ${error}`) });
      expect(JSON.parse(text)).toEqual({ observations: [] });
      expect(waited).toEqual([5_000]);
      expect(retries).toHaveLength(1);
      expect(retries[0]).toContain("FRED HTTP 500");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("gives up after two retries, and never retries a refusal of the request itself", async () => {
    const original = globalThis.fetch;
    let asked = 0;
    try {
      globalThis.fetch = async () => { asked += 1; return new Response("busy", { status: 503 }); };
      await expect(fetchFredTextRetrying("series", { series_id: "GDP" }, "abcdefghijklmnopqrstuvwxyz123456", { sleep: async () => {} })).rejects.toThrow("FRED HTTP 503");
      expect(asked).toBe(3);
      asked = 0;
      globalThis.fetch = async () => { asked += 1; return new Response('{"error_code":400,"error_message":"Bad Request. No vintage dates exist for the specified real-time period."}', { status: 400 }); };
      await expect(fetchFredTextRetrying("series/vintagedates", { series_id: "GDP" }, "abcdefghijklmnopqrstuvwxyz123456", { sleep: async () => {} })).rejects.toThrow("FRED HTTP 400");
      expect(asked).toBe(1);
      expect(isTransientFredError(new Error("fetch failed"))).toBe(true);
      expect(isTransientFredError(new Error("FRED HTTP 404: not found"))).toBe(false);
    } finally {
      globalThis.fetch = original;
    }
  });

  it("redacts the API key from failures", () => {
    expect(redactFredSecrets("HTTP 403 api_key=secret123&x=1 secret123", "secret123")).not.toContain("secret123");
  });

  it("never starts research vintages before 2000", () => {
    expect(realtimeResearchStart("1954-07-01")).toBe("2000-01-01");
    expect(realtimeResearchStart("2018-04-03")).toBe("2018-04-03");
  });

  it("uses the documented collection order and deliberate groups", () => {
    expect(selectMacroSeries(null, null).every((series) => series.group === "rates")).toBe(true);
    expect(selectMacroSeries("oil", null).map((series) => series.seriesId)).toEqual(["DCOILWTICO", "DCOILBRENTEU"]);
    expect(selectMacroSeries("all", null).length).toBeGreaterThan(15);
  });
});

describe("vintage dates read from the observations", () => {
  it("takes the publication days inside the window, once each, in order", () => {
    const rows = [
      { realtime_start: "2017-07-12", date: "2017-05-01", value: "5.6" },
      { realtime_start: "2018-03-05", date: "2018-01-01", value: "7.1" },
      { realtime_start: "2018-03-05", date: "2018-02-01", value: "7.0" },
      { realtime_start: "2018-01-08", date: "2017-12-01", value: "6.9" },
    ];
    expect(vintageDatesFromObservations(rows, "2018-01-01", "2018-12-31")).toEqual(["2018-01-08", "2018-03-05"]);
    expect(vintageDatesFromObservations(rows.slice(0, 1), "2018-01-01", "2018-12-31")).toEqual([]);
  });

  it("recognizes FRED's server errors only", () => {
    expect(isServerError(new Error('FRED HTTP 500: {"error_code":500}'))).toBe(true);
    expect(isServerError(new Error("FRED HTTP 400: Bad Request"))).toBe(false);
    expect(isServerError("FRED HTTP 500")).toBe(false);
  });
});
