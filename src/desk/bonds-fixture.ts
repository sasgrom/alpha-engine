/**
 * A made-up bonds view file for the desk's tests, built by the real builder (worker/lib/desk-bonds.ts) from invented
 * vintage rows: every series of the view, daily values from 2024-01-02 to 2026-12-08 (weekdays), the mortgage rate on
 * Thursdays, the Treasury statement's months, quarters and fiscal years. No figure here is a real reading.
 */
import type { DeskBonds } from "@contracts/desk-bonds";
import { buildDeskBonds, DESK_BONDS_SERIES } from "../../worker/lib/desk-bonds";
import type { MacroVintageRow } from "../../worker/lib/desk-macro";

const LEVEL: Record<string, number> = {
  DGS1MO: 4.3, DGS3MO: 4.25, DGS6MO: 4.15, DGS1: 4.0, DGS2: 3.9, DGS3: 3.85, DGS5: 3.9, DGS7: 4.0, DGS10: 4.15, DGS20: 4.6, DGS30: 4.7,
  T10Y2Y: 0.25, T10Y3M: -0.1, DFII5: 1.4, DFII10: 1.8, DFII30: 2.4, T5YIE: 2.4, T10YIE: 2.3, T5YIFR: 2.2,
  MORTGAGE30US: 6.3, DAAA: 5.3, DBAA: 6.0, BAMLC0A0CM: 0.85, BAMLH0A0HYM2: 3.0,
  BAMLC0A0CMEY: 5.0, BAMLC0A1CAAAEY: 4.5, BAMLC0A2CAAEY: 4.6, BAMLC0A3CAEY: 4.8, BAMLC0A4CBBBEY: 5.2, BAMLH0A0HYM2EY: 7.0, BAMLH0A1HYBBEY: 6.2, BAMLH0A2HYBEY: 7.3, BAMLH0A3HYCEY: 11.5,
  FYFSD: -1_800_000, FYFSGDA188S: -6.1, FYOINT: 950_000, MTSDS133FMS: -150_000, GFDEGDQ188S: 120, FYGFGDQ188S: 97, A091RC1Q027SBEA: 1_150, FDEFX: 1_000,
};
const FREQUENCY: Record<string, "weekly" | "monthly" | "quarterly" | "annual"> = {
  MORTGAGE30US: "weekly", MTSDS133FMS: "monthly", FYFSD: "annual", FYFSGDA188S: "annual", FYOINT: "annual",
  GFDEGDQ188S: "quarterly", FYGFGDQ188S: "quarterly", A091RC1Q027SBEA: "quarterly", FDEFX: "quarterly",
};

function dates(frequency: "daily" | "weekly" | "monthly" | "quarterly" | "annual"): string[] {
  const out: string[] = [];
  if (frequency === "daily" || frequency === "weekly") {
    for (let time = Date.parse("2024-01-02"); time <= Date.parse("2026-12-08"); time += 86_400_000) {
      const day = new Date(time).getUTCDay();
      if (frequency === "daily" ? day !== 0 && day !== 6 : day === 4) out.push(new Date(time).toISOString().slice(0, 10));
    }
    return out;
  }
  const step = frequency === "monthly" ? 1 : frequency === "quarterly" ? 3 : 12;
  const last = frequency === "monthly" ? "2026-10-01" : frequency === "quarterly" ? "2026-07-01" : "2026-01-01";
  for (let month = 2020 * 12; ; month += step) {
    const date = `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, "0")}-01`;
    if (date > last) break;
    out.push(date);
  }
  return out;
}

export function bondsFixture(): DeskBonds {
  const rowsBySeries = new Map<string, MacroVintageRow[]>();
  for (const { seriesId } of DESK_BONDS_SERIES) {
    const list = dates(FREQUENCY[seriesId] ?? "daily");
    const base = LEVEL[seriesId];
    rowsBySeries.set(seriesId, list.map((date, index) => {
      // a slow drift and a wave: the newest value sits above most of the series' days
      const wave = Math.sin(index / 37) * 0.04 + (index / list.length) * 0.08;
      return { observationPeriod: date, value: Math.round(base * (1 + wave) * 1e4) / 1e4, availableAt: `${date}T21:00:00Z`, supersededAt: null };
    }));
  }
  return buildDeskBonds({ rowsBySeries, archives: [{ manifest: "manifest-fred.json", generatedAt: "2026-12-09T13:30:00.000Z" }, { manifest: "manifest-fred-bonds.json", generatedAt: "2026-12-09T13:40:00.000Z" }], builtAt: "2026-12-09T14:00:00.000Z" });
}
