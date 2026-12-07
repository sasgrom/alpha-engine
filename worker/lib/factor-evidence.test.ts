import { describe, expect, it } from "vitest";
import { buildFactorEvidence, FACTOR_EVIDENCE_MAP, POINT_IN_TIME_ERA, type LabWikiTest } from "./factor-evidence";

const meta = { source: "factor_test.json", sourceSha256: "x", sourceModified: "2026-11-16T12:00:00.000Z", script: "lab", firstMonth: "2019-10-31", lastMonth: "2026-09-30" };
const wikiMeta = { source: "factor_wiki_test.json", sourceSha256: "y", sourceModified: "2026-12-07T02:27:17.000Z", script: "lab w1" };
const era = (ic: number, t: number) => ({ "2010-2014*": { ic: 0.01, t: 0.5, months: 57 }, [POINT_IN_TIME_ERA]: { ic, t, months: 84 } });
const mapped = Object.values(FACTOR_EVIDENCE_MAP);
const firstFeatures = [...new Set(mapped.filter((entry) => entry.test !== "wiki").map((entry) => entry.feature))];
const wikiFeatures = mapped.filter((entry) => entry.test === "wiki").map((entry) => entry.feature);

describe("the factor wiki's measured evidence", () => {
  const ic: Record<string, ReturnType<typeof era>> = Object.fromEntries(firstFeatures.map((feature) => [feature, era(0.01, 0.5)]));
  ic.f_buybackYield = era(0.027, 2.23);
  ic.f_netIssuance = era(-0.022, -2.15);
  ic.predF = era(0.12, 5.58);
  const test: LabWikiTest = {
    setup: "w1",
    ic: Object.fromEntries(wikiFeatures.map((feature) => [feature, era(-0.012, -1.12)])),
    icInsideSectors: Object.fromEntries([...Object.keys(ic), ...wikiFeatures].map((feature) => [feature, era(0.004, 0.3)])),
    namesAMonth: Object.fromEntries(wikiFeatures.map((feature) => [feature, 233])),
    expectedSign: Object.fromEntries(wikiFeatures.map((feature) => [feature, feature === "beneishM" ? -1 : 1])),
  };
  test.icInsideSectors.predF = era(0.064, 6.5);
  test.icInsideSectors.f_buybackYield = era(0.016, 1.52);

  it("joins each mapped definition to its measure, marks the eras of today's members, and counts passing measures without the foresight ceiling", () => {
    const file = buildFactorEvidence(ic, meta);
    expect(file.factors.earningsYield).toMatchObject({ feature: "f_ep", inverse: false });
    expect(file.factors.peRatio).toMatchObject({ feature: "f_ep", inverse: true });
    expect(file.factors.earningsYield.eras.map((row) => [row.label, row.pointInTime])).toEqual([["2010-2014*", false], [POINT_IN_TIME_ERA, true]]);
    expect(file.factors.earningsYield.insideSectors).toBeUndefined();
    // the second test's entries stay unmeasured without it
    expect(file.factors.fScore).toBeUndefined();
    expect(file.wiki).toBeNull();
    expect(file.measures).toBe(Object.keys(ic).length - 1);
    expect(file.passing).toBe(2);
    expect(file.chance).toBe(Math.round(file.measures * 0.5) / 10);
  });

  it("adds the second test's eight entries with their expected sign and coverage, and every measure inside sectors", () => {
    const file = buildFactorEvidence(ic, meta, { test, meta: wikiMeta });
    expect(wikiFeatures).toHaveLength(8);
    expect(Object.keys(file.factors)).toHaveLength(mapped.length);
    expect(file.factors.fScore).toMatchObject({ feature: "fScore", expected: 1, names: 233 });
    expect(file.factors.beneishM.expected).toBe(-1);
    expect(file.factors.fScore.eras.at(-1)).toMatchObject({ label: POINT_IN_TIME_ERA, ic: -0.012, t: -1.12, months: 84 });
    expect(file.factors.fScore.insideSectors!.at(-1)).toMatchObject({ ic: 0.004, t: 0.3 });
    // a first-test entry carries its inside-sector reading, and neither a coverage nor an expected sign
    expect(file.factors.buybackYield.insideSectors!.at(-1)).toMatchObject({ ic: 0.016, t: 1.52, pointInTime: true });
    expect(file.factors.buybackYield.names).toBeUndefined();
    expect(file.factors.buybackYield.expected).toBeUndefined();
    // the counts: both tests' measures across members; inside sectors without the foresight ceiling
    expect(file.measures).toBe(Object.keys(ic).length - 1 + 8);
    expect(file.passing).toBe(2);
    expect(file.wiki).toMatchObject({ setup: "w1", source: "factor_wiki_test.json", insideSectors: { measures: Object.keys(ic).length - 1 + 8, passing: 0 } });
  });

  it("refuses a source without a mapped measure", () => {
    const { f_ep: _dropped, ...rest } = ic;
    expect(() => buildFactorEvidence(rest, meta)).toThrow(/f_ep/);
    const { fScore: _gone, ...others } = test.ic;
    expect(() => buildFactorEvidence(ic, meta, { test: { ...test, ic: others }, meta: wikiMeta })).toThrow(/fScore.*factor_wiki_test/);
    const { f_ep: _inside, ...insideRest } = test.icInsideSectors;
    expect(() => buildFactorEvidence(ic, meta, { test: { ...test, icInsideSectors: insideRest }, meta: wikiMeta })).toThrow(/f_ep.*inside sectors/);
    expect(() => buildFactorEvidence(ic, meta, { test: { ...test, expectedSign: {} }, meta: wikiMeta })).toThrow(/expected sign/);
  });
});
