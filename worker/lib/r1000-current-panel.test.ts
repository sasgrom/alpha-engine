import { describe, expect, it } from "vitest";
import { r1000PanelGatesPass } from "./r1000-current-panel";

const gates = (overrides: Record<string, any> = {}) => ({
  overlap: { pass: true }, membership: { pass: true }, stooqContradictions: { pass: true }, identity: { pass: true },
  calendar: { pass: true }, chain: { pass: true }, currentMemberReturns: { pass: true }, fable1Extensions: { pass: true }, specialDistributions: { pass: true },
  fullHistory: { pass: true }, currentYahooExtensions: { pass: true }, provisionalBars: { pass: true },
  formerSP500History: { pass: true }, currentDelistings: { pass: true }, sourceIdentity: { pass: true }, sourceSegmentChoices: { pass: true },
  splits: { pass: false }, schwabInvalidBars: { pass: false }, ...overrides,
});

describe("K35 current panel gates", () => {
  it("accepts the documented split and invalid-ticker qualifications", () => {
    expect(r1000PanelGatesPass(gates())).toBe(true);
  });

  it("requires verified common-equity evidence for a K35 refresh", () => {
    expect(r1000PanelGatesPass(gates(), true)).toBe(false);
    expect(r1000PanelGatesPass(gates({ securityTypes: { pass: false, status: "enabled", file: "types.json" } }), true)).toBe(false);
    expect(r1000PanelGatesPass(gates({ securityTypes: { pass: true, status: "enabled", file: "types.json" } }), true)).toBe(true);
  });

  it("refuses a failed calendar or chain gate", () => {
    expect(r1000PanelGatesPass(gates({ calendar: { pass: false } }))).toBe(false);
    expect(r1000PanelGatesPass(gates({ chain: { pass: false } }))).toBe(false);
  });

  it("refuses a failed overlap, membership, Stooq or identity gate", () => {
    for (const key of ["overlap", "membership", "stooqContradictions", "identity"]) {
      expect(r1000PanelGatesPass(gates({ [key]: { pass: false } }))).toBe(false);
    }
  });

  it("refuses stale member returns or a missing current-coverage gate", () => {
    expect(r1000PanelGatesPass(gates({ currentMemberReturns: { pass: false } }))).toBe(false);
    const old = gates();
    delete old.currentMemberReturns;
    expect(r1000PanelGatesPass(old)).toBe(false);
  });

  it("refuses missing or failed fable1 extension evidence", () => {
    expect(r1000PanelGatesPass(gates({ fable1Extensions: { pass: false } }))).toBe(false);
    const old = gates();
    delete old.fable1Extensions;
    expect(r1000PanelGatesPass(old)).toBe(false);
  });

  it("requires every Schwab-Yahoo line to pass the raw-basis audit or be corrected", () => {
    expect(r1000PanelGatesPass(gates({ specialDistributions: { pass: false } }))).toBe(false);
    const old = gates();
    delete old.specialDistributions;
    expect(r1000PanelGatesPass(old)).toBe(false);
  });

  it("requires complete current histories and proven provisional replacements", () => {
    for (const key of ["fullHistory", "currentYahooExtensions", "provisionalBars"]) {
      expect(r1000PanelGatesPass(gates({ [key]: { pass: false } }))).toBe(false);
      const old = gates();
      delete old[key];
      expect(r1000PanelGatesPass(old)).toBe(false);
    }
  });

  it("requires reviewed source choices and complete delisting evidence", () => {
    for (const key of ["formerSP500History", "currentDelistings", "sourceIdentity", "sourceSegmentChoices"]) {
      expect(r1000PanelGatesPass(gates({ [key]: { pass: false } }))).toBe(false);
      const old = gates();
      delete old[key];
      expect(r1000PanelGatesPass(old)).toBe(false);
    }
  });
});
