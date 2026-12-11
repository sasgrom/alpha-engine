// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { ForecastLive } from "@contracts/desk-forecast-script";
import { FORECAST_SCRIPT_EARNED } from "./forecast-script-fixture";
import { epsCount, releasedBefore, stageText } from "./pages/company/ForecastScript";

// set-up ib2, section 16.2: the quarter before the target is known from its release while its 10-Q or 10-K is awaited
const live = FORECAST_SCRIPT_EARNED.live!;
const released: ForecastLive = {
  ...live,
  target: { ...live.target, stage: "in the quarter", released: null, report: null, reportBasis: null },
  previous: { ...live.previous, end: "2026-12-26", revenue: 140.2e9, from: "release", published: "2027-01-29T16:30:12", releasePeriodEnd: "2026-12-27", netIncome: 41.1e9, eps: 2.71 },
};

describe("the forecast script whose quarter before is known from its release", () => {
  it("names the release, its date and its figures where the record reads the quarter before", () => {
    expect(releasedBefore(released)).toBe("from its release of Jan 29, 2027: revenue $140.20B, net income $41.10B, diluted EPS $2.71; its 10-Q or 10-K is not in the standard yet");
    expect(releasedBefore(live)).toBeNull();
    expect(releasedBefore({ ...released, previous: { ...released.previous, netIncome: null, eps: null } })).toBe(
      "from its release of Jan 29, 2027: revenue $140.20B; its 10-Q or 10-K is not in the standard yet",
    );
  });

  it("says so beside the stage, and beside a share count older than the released quarter", () => {
    expect(stageText(released)).toBe("In the quarter: read from what is public so far; the quarter before is taken from its release of Jan 29, 2027");
    expect(stageText({ ...released, previous: { ...released.previous, from: "filing" } })).toBe("In the quarter: read from what is public so far");
    expect(epsCount(released)).toBe("On 15.40B shares: the count of the quarter to Sep 26, 2026; the quarter to Dec 26, 2026 is known from its release, not yet filed");
    expect(epsCount({ ...released, previous: { ...released.previous, from: undefined } })).toBe(
      "On 15.40B shares: the count of the quarter to Sep 26, 2026; the standard holds no later count",
    );
  });
});
