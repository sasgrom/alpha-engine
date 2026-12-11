import { describe, expect, it } from "vitest";
import { httpPredictionSources } from "./prediction-market-sources";
import type { PublicHttp } from "./prediction-market-http";

const events = [
  { slug: "us-recession-by-end-2026", title: "US recession by end of 2026", endDate: "2026-12-31" },
  { slug: "canada-recession-before-2027", title: "Canada recession before 2027", endDate: "2026-12-31" },
  { slug: "us-cpi-november-2026", title: "CPI in November 2026", endDate: "2026-12-10" },
  { slug: "october-inflation-uk-annual-2026", title: "UK annual inflation", endDate: "2026-11-18" },
  { slug: "argentina-monthly-inflation-october-2026", title: "Argentina monthly inflation", endDate: "2026-11-18" },
  { slug: "bls-delays-another-cpi-release-before-2027", title: "BLS delays another CPI release before 2027", endDate: "2026-12-31" },
  { slug: "fed-decision-in-december-20260729232808632", title: "Fed decision in December 2026", endDate: "2026-12-09" },
];

function http(): PublicHttp {
  return { get: async () => ({ events }), requests: 0, retries: 0 };
}

describe("prediction-market source scope", () => {
  it("keeps US recession and CPI events while excluding other jurisdictions and scheduling events", async () => {
    const sources = httpPredictionSources(http());
    expect((await sources.polyEvents("recession")).map(event => event.slug)).toEqual(["us-recession-by-end-2026"]);
    expect((await sources.polyEvents("cpi")).map(event => event.slug)).toEqual(["us-cpi-november-2026"]);
  });

  it("asks for candles in whole seconds when a market's times carry fractions", async () => {
    const asked: string[] = [];
    const recording: PublicHttp = { get: async (url: string) => { asked.push(url); return { candlesticks: [] }; }, requests: 0, retries: 0 };
    await httpPredictionSources(recording).candles("KXMETADAP", { ticker: "KXMETADAP-26-Q4-3.54", _section: "historical", open_time: "2025-12-11T15:00:00.5Z", close_time: "2026-01-29T00:47:48.973389Z" });
    const query = new URL(asked[0]).searchParams;
    // a day before the opening second (rounded down) and a day after the closing second (rounded up)
    expect(query.get("start_ts")).toBe(String(Date.parse("2025-12-10T15:00:00Z") / 1000));
    expect(query.get("end_ts")).toBe(String(Date.parse("2026-01-30T00:47:49Z") / 1000));
  });

  it("reads a settled market's history from the data API in daily buckets, page by page, without the settlement point", async () => {
    const asked: string[] = [];
    const pages: Record<string, unknown> = {
      "": { data: [{ timestamp: 1785369600, price: 0.42, resolution_seconds: 86400 }, { timestamp: 1785456000, price: 0.45, resolution_seconds: 86400 }], pagination: { has_more: true, next_cursor: "c2" } },
      c2: { data: [{ timestamp: 1785542400, price: 0.5, resolution_seconds: 86400 }, { timestamp: 1785600000, price: 1, resolution_seconds: 0 }], pagination: { has_more: false, next_cursor: null } },
    };
    const recording: PublicHttp = { get: async (url: string) => { asked.push(url); return pages[new URL(url).searchParams.get("cursor") ?? ""]; }, requests: 0, retries: 0 };
    expect(await httpPredictionSources(recording).polyHistory("123456")).toEqual([{ t: 1785369600, p: 0.42 }, { t: 1785456000, p: 0.45 }, { t: 1785542400, p: 0.5 }]);
    const first = new URL(asked[0]);
    expect(first.origin + first.pathname).toBe("https://data-api.polymarket.com/v2/prices-history");
    expect(Object.fromEntries(first.searchParams)).toEqual({ token_id: "123456", interval: "max", bucket_seconds: "86400" });
    expect(new URL(asked[1]).searchParams.get("cursor")).toBe("c2");
  });

  it("refuses a history point without a price", async () => {
    const answer: PublicHttp = { get: async () => ({ data: [{ timestamp: 1785369600, price: null, resolution_seconds: 86400 }], pagination: { next_cursor: null } }), requests: 0, retries: 0 };
    await expect(httpPredictionSources(answer).polyHistory("123456")).rejects.toThrow("without a time, price or width");
  });

  it("accepts the actual Fed event slug with a numeric suffix", async () => {
    expect((await httpPredictionSources(http()).polyEvents("fed")).map(event => event.slug)).toEqual(["fed-decision-in-december-20260729232808632"]);
  });
});
