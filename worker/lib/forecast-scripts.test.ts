import { describe, expect, it } from "vitest";
import { forecastScriptsLine, type ForecastScriptsSummary } from "./forecast-scripts";

const summary = (over: Partial<ForecastScriptsSummary> = {}): ForecastScriptsSummary => ({
  schemaVersion: 2, setup: "ib2", asOf: "2026-12-10", builtAt: "2026-12-10T14:20:00+00:00", companies: 1168,
  counts: { companies: 1168, withTarget: 1150, withRevenue: 1100, withEps: 1040, guidedNow: 210, withAnalysts: 900, awaited: 12, farFromAnalysts: 55, marginUnstable: 60 },
  ...over,
});

describe("the forecast scripts' build check", () => {
  it("reports a build of today in one line", () => {
    expect(forecastScriptsLine(summary(), "2026-12-10")).toBe(
      "1168 scripts as of 2026-12-10 · 1100 with a revenue estimate (210 from the company's guidance), 1040 with EPS, 900 beside the analysts' figure (55 far from it) · 60 with net income above revenue (no margin estimate) · 12 reported and awaiting the filing · 18 without a target quarter",
    );
  });

  it("refuses a build of another day, set-up or schema, and one with too few scripts", () => {
    // the run ended without publishing: the pointer still names yesterday's build
    expect(() => forecastScriptsLine(summary({ asOf: "2026-12-09" }), "2026-12-10")).toThrow("reads 2026-12-09, not today (2026-12-10)");
    expect(() => forecastScriptsLine(summary({ setup: "ib3" }), "2026-12-10")).toThrow("set-up ib3, not ib2");
    // a build made before the set-up was amended (revenue scored on the report's own growth)
    expect(() => forecastScriptsLine(summary({ schemaVersion: 1 }), "2026-12-10")).toThrow("schema 1, not 2");
    expect(() => forecastScriptsLine(summary({ companies: 640 }), "2026-12-10")).toThrow("640 scripts, fewer than 1000");
  });

  it("names the companies a published build left out", () => {
    const failed = [{ ticker: "LULU", step: "script", error: "TypeError: no date" }];
    expect(() => forecastScriptsLine(summary({ companies: 1167, failed }), "2026-12-10")).toThrow("published without 1 company: LULU (script: TypeError: no date)");
  });
});
