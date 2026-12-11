import { describe, expect, it } from "vitest";
import { forecastScriptsLine, forwardRecordLine, type ForecastScriptsSummary, type ForwardScoreSummary } from "./forecast-scripts";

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

  it("counts the estimates that start from what else the company has said", () => {
    const counts = { ...summary().counts, saidNow: 206 };
    expect(forecastScriptsLine(summary({ counts }), "2026-12-10")).toContain("1100 with a revenue estimate (210 from the company's guidance, 206 from what else it has said of the quarter or the year), 1040 with EPS");
  });

  it("counts the margins that start from the EPS the company stated", () => {
    const counts = { ...summary().counts, saidNow: 206, earnedNow: 258 };
    expect(forecastScriptsLine(summary({ counts }), "2026-12-10")).toContain("1040 with EPS (258 from the EPS the company stated), 900 beside the analysts' figure (55 far from it)");
    // a build made before the statements of EPS were read holds no such count and says nothing of it
    expect(forecastScriptsLine(summary(), "2026-12-10")).toContain("1040 with EPS, 900 beside the analysts' figure");
  });

  it("counts the companies with a gross and an operating margin estimate", () => {
    const counts = { ...summary().counts, earnedNow: 258, withGrossMargin: 688, withOperatingMargin: 796 };
    expect(forecastScriptsLine(summary({ counts }), "2026-12-10")).toContain("1040 with EPS (258 from the EPS the company stated), 688 with a gross margin and 796 with an operating margin, 900 beside the analysts' figure");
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

describe("the forward record's line", () => {
  const score = (over: Partial<ForwardScoreSummary> = {}): ForwardScoreSummary => ({
    schemaVersion: 1, setup: "ib2", files: 4, counts: { scored: 0, late: 2, pending: 1137 }, pooled: { revenue: { quarters: 0 } }, ...over,
  });

  it("says how many quarters are scored, awaited and kept apart, before any quarter has landed", () => {
    expect(forwardRecordLine(score())).toBe("forward record: 0 quarters scored, 1137 awaited, 2 first estimated after the report");
  });

  it("gives the script's miss, and the analysts' beside it on the quarters that hold their figure", () => {
    const pooled = { revenue: { quarters: 40, miss: 0.0312, median: 0.021 }, besideAnalysts: { quarters: 36, script: 0.0301, analysts: 0.0224, scriptCloser: 0.3889 } };
    expect(forwardRecordLine(score({ counts: { scored: 40, late: 2, pending: 1100 }, pooled }))).toBe(
      "forward record: 40 quarters scored (revenue missed by 3.1% on average; on the 36 with the analysts' figure the script by 3.0%, the analysts by 2.2%), 1100 awaited, 2 first estimated after the report",
    );
    expect(forwardRecordLine(score({ counts: { scored: 1, late: 0, pending: 5 }, pooled: { revenue: { quarters: 1, miss: 0.05, median: 0.05 } } }))).toBe(
      "forward record: 1 quarter scored (revenue missed by 5.0% on average), 5 awaited, 0 first estimated after the report",
    );
  });

  it("refuses a file of another set-up or schema", () => {
    expect(() => forwardRecordLine(score({ setup: "ib3" }))).toThrow("set-up ib3, not ib2");
    expect(() => forwardRecordLine(score({ schemaVersion: 2 }))).toThrow("schema 2, not 1");
  });
});
