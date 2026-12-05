import { describe, expect, it } from "vitest";
import { buildFactorEvidence, FACTOR_EVIDENCE_MAP, POINT_IN_TIME_ERA } from "./factor-evidence";

const meta = { source: "factor_test.json", sourceSha256: "x", sourceModified: "2026-11-16T12:00:00.000Z", script: "lab", firstMonth: "2019-10-31", lastMonth: "2026-09-30" };
const era = (ic: number, t: number) => ({ "2010-2014*": { ic: 0.01, t: 0.5, months: 57 }, [POINT_IN_TIME_ERA]: { ic, t, months: 84 } });

describe("the factor wiki's measured evidence", () => {
  const ic: Record<string, ReturnType<typeof era>> = Object.fromEntries([...new Set(Object.values(FACTOR_EVIDENCE_MAP).map((entry) => entry.feature))].map((feature) => [feature, era(0.01, 0.5)]));
  ic.f_buybackYield = era(0.027, 2.23);
  ic.f_netIssuance = era(-0.022, -2.15);
  ic.predF = era(0.12, 5.58);

  it("joins each mapped definition to its measure, marks the eras of today's members, and counts passing measures without the foresight ceiling", () => {
    const file = buildFactorEvidence(ic, meta);
    expect(file.factors.earningsYield).toMatchObject({ feature: "f_ep", inverse: false });
    expect(file.factors.peRatio).toMatchObject({ feature: "f_ep", inverse: true });
    expect(file.factors.earningsYield.eras.map((row) => [row.label, row.pointInTime])).toEqual([["2010-2014*", false], [POINT_IN_TIME_ERA, true]]);
    expect(file.factors.fScore).toBeUndefined();
    expect(file.measures).toBe(Object.keys(ic).length - 1);
    expect(file.passing).toBe(2);
    expect(file.chance).toBe(Math.round(file.measures * 0.5) / 10);
  });

  it("refuses a source without a mapped measure", () => {
    const { f_ep: _dropped, ...rest } = ic;
    expect(() => buildFactorEvidence(rest, meta)).toThrow(/f_ep/);
  });
});
