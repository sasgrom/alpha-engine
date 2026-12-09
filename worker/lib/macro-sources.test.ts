import { describe, expect, it } from "vitest";
import { BOND_SERIES, fredManifestName, MACRO_GROUP_ORDER, MACRO_SERIES, SECTOR_SERIES, selectMacroSeries } from "./macro-sources";

describe("macro series registry", () => {
  it("registers VIXCLS as a separate volatility channel", () => {
    expect(MACRO_SERIES).toHaveLength(23);
    expect(MACRO_GROUP_ORDER).toContain("volatility");
    expect(selectMacroSeries("volatility", null)).toEqual([{ seriesId: "VIXCLS", group: "volatility", channel: "vix_close" }]);
    expect(selectMacroSeries(null, "vixcls")[0]?.group).toBe("volatility");
    expect(selectMacroSeries("rates", null).some((series) => series.seriesId === "VIXCLS")).toBe(false);
  });

  it("distinguishes monthly FEDFUNDS from daily DFF", () => {
    expect(selectMacroSeries(null, "FEDFUNDS")[0]).toMatchObject({ group: "rates", channel: "effective_federal_funds_monthly" });
    expect(selectMacroSeries(null, "DFF")[0]?.channel).toBe("effective_federal_funds");
    expect(selectMacroSeries(null, "FEDFUNDS")[0]?.seriesId).not.toBe(selectMacroSeries(null, "DFF")[0]?.seriesId);
  });

  it("registers the 3-month Treasury bill as a rates channel", () => {
    expect(selectMacroSeries(null, "dtb3")[0]).toMatchObject({ seriesId: "DTB3", group: "rates", channel: "treasury_bill_3m" });
  });

  it("keeps the sector templates' series in their own group and manifest, outside all", () => {
    expect(SECTOR_SERIES).toHaveLength(35);
    expect(new Set(SECTOR_SERIES.map((series) => series.seriesId)).size).toBe(35);
    expect(SECTOR_SERIES.some((series) => MACRO_SERIES.some((macro) => macro.seriesId === series.seriesId))).toBe(false);
    expect(selectMacroSeries("all", null)).toHaveLength(23);
    expect(selectMacroSeries("sector", null)).toHaveLength(35);
    expect(selectMacroSeries(null, "houst")[0]).toMatchObject({ seriesId: "HOUST", group: "sector" });
    expect(fredManifestName(selectMacroSeries("sector", null))).toBe("manifest-fred-sector.json");
    expect(fredManifestName(selectMacroSeries("all", null))).toBe("manifest-fred.json");
    expect(() => fredManifestName([...selectMacroSeries("oil", null), ...selectMacroSeries(null, "HOUST")])).toThrow(/apart/);
  });

  it("keeps the bond view's series in their own group and manifest, apart from all and the sector group", () => {
    const ids = BOND_SERIES.map((series) => series.seriesId);
    expect([BOND_SERIES.length, new Set(ids).size]).toEqual([33, 33]);
    expect(ids.filter((id) => [...MACRO_SERIES, ...SECTOR_SERIES].some((other) => other.seriesId === id))).toEqual([]);
    expect(selectMacroSeries("bonds", null)).toHaveLength(33);
    expect(selectMacroSeries("all", null)).toHaveLength(23);
    expect(selectMacroSeries(null, "dfii10")[0]).toMatchObject({ seriesId: "DFII10", group: "bonds", channel: "tips_10y" });
    expect(fredManifestName(selectMacroSeries("bonds", null))).toBe("manifest-fred-bonds.json");
    expect(() => fredManifestName([...selectMacroSeries("rates", null), ...selectMacroSeries(null, "DGS5")])).toThrow(/bonds/);
  });
});
