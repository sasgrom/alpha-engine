/**
 * The Today page's macro card: the newest published value of a few FRED series, read from the macro archive's
 * normalized vintage files (worker/macro-fred-fetch.mts). The app's macro_points table is not read: nothing has
 * filled it since 2026-11-07.
 */

export const DESK_MACRO_SCHEMA_VERSION = 1;

/** The card's series, in display order. Units: pct = percent, index and level = plain numbers. */
export const DESK_MACRO_SERIES: { seriesId: string; label: string; unit: "pct" | "index" | "level" }[] = [
  { seriesId: "DGS10", label: "10Y Treasury yield", unit: "pct" },
  { seriesId: "DGS2", label: "2Y Treasury yield", unit: "pct" },
  { seriesId: "T10Y2Y", label: "Term spread 10Y−2Y", unit: "pct" },
  { seriesId: "FEDFUNDS", label: "Fed funds rate", unit: "pct" },
  { seriesId: "CPIAUCSL", label: "CPI index (YoY shown)", unit: "index" },
  { seriesId: "UNRATE", label: "Unemployment rate", unit: "pct" },
  { seriesId: "BAMLH0A0HYM2", label: "HY credit spread (OAS)", unit: "pct" },
  { seriesId: "VIXCLS", label: "VIX close", unit: "level" },
];

/** One vintage row of a normalized FRED file (only the fields used here). */
export interface MacroVintageRow {
  observationPeriod: string;
  value: number | null;
  availableAt: string | null;
  supersededAt: string | null;
}

export interface DeskMacroPoint {
  seriesId: string;
  label: string;
  unit: "pct" | "index" | "level";
  /** The period the value is for. */
  date: string;
  value: number;
  /** When FRED first showed this value. */
  availableAt: string | null;
  /** The period before, as it stands now (the newest publication of that period); absent in files before 2026-12-04. */
  previous?: { date: string; value: number } | null;
  /**
   * CPI only: the change against the same month a year earlier for the newest month that has one (a month FRED never
   * published, such as October 2025, leaves its successor a year later without one), and for the month before it.
   */
  yoy?: { date: string; value: number } | null;
  previousYoy?: { date: string; value: number } | null;
}

export interface DeskMacroFile {
  schemaVersion: typeof DESK_MACRO_SCHEMA_VERSION;
  /** When the archive the values come from was written. */
  archiveGeneratedAt: string;
  builtAt: string;
  series: DeskMacroPoint[];
}

/**
 * The newest published value of a series: among the vintages still in force (not superseded) with a value, the one
 * for the latest period; two in-force vintages of one period resolve to the later publication.
 */
export function latestMacroVintage(rows: MacroVintageRow[]): MacroVintageRow | null {
  let best: MacroVintageRow | null = null;
  for (const row of rows) {
    if (row.supersededAt !== null || row.value === null || !Number.isFinite(row.value) || !/^\d{4}-\d{2}-\d{2}$/.test(row.observationPeriod)) continue;
    if (!best || row.observationPeriod > best.observationPeriod || (row.observationPeriod === best.observationPeriod && (row.availableAt ?? "") > (best.availableAt ?? ""))) best = row;
  }
  return best;
}

/** Each period's value as it stands now (its newest publication still in force), oldest period first. */
export function macroPeriods(rows: MacroVintageRow[]): { date: string; value: number }[] {
  const byPeriod = new Map<string, MacroVintageRow>();
  for (const row of rows) {
    if (row.supersededAt !== null || row.value === null || !Number.isFinite(row.value) || !/^\d{4}-\d{2}-\d{2}$/.test(row.observationPeriod)) continue;
    const held = byPeriod.get(row.observationPeriod);
    if (!held || (row.availableAt ?? "") > (held.availableAt ?? "")) byPeriod.set(row.observationPeriod, row);
  }
  return [...byPeriod.values()].sort((a, b) => a.observationPeriod.localeCompare(b.observationPeriod)).map((row) => ({ date: row.observationPeriod, value: row.value as number }));
}

/** The change of a monthly index against the same month a year earlier, or null when that month is not held. */
function yearOnYear(periods: { date: string; value: number }[], index: number): { date: string; value: number } | null {
  const point = periods[index];
  if (!point) return null;
  const target = `${Number(point.date.slice(0, 4)) - 1}${point.date.slice(4)}`;
  const earlier = periods.find((row) => row.date === target);
  return earlier && earlier.value !== 0 ? { date: point.date, value: point.value / earlier.value - 1 } : null;
}

/** The newest month at or before `index` with a change over a year, and the month before that one. */
function newestYearOnYear(periods: { date: string; value: number }[], index: number) {
  for (let at = index; at >= 0; at--) {
    const yoy = yearOnYear(periods, at);
    if (yoy) return { yoy, previousYoy: yearOnYear(periods, at - 1) };
  }
  return { yoy: null, previousYoy: null };
}

/** The card's file from each series' vintage rows. A series without a value in force is left out, never guessed. */
export function buildDeskMacro(params: { rowsBySeries: Map<string, MacroVintageRow[]>; archiveGeneratedAt: string; builtAt: string }): DeskMacroFile {
  const series: DeskMacroPoint[] = [];
  for (const definition of DESK_MACRO_SERIES) {
    const rows = params.rowsBySeries.get(definition.seriesId) ?? [];
    const latest = latestMacroVintage(rows);
    if (!latest) continue;
    const periods = macroPeriods(rows);
    const at = periods.findIndex((row) => row.date === latest.observationPeriod);
    const previous = at > 0 ? periods[at - 1] : null;
    series.push({
      ...definition,
      date: latest.observationPeriod,
      value: latest.value as number,
      availableAt: latest.availableAt,
      previous,
      ...(definition.seriesId === "CPIAUCSL" ? newestYearOnYear(periods, at) : {}),
    });
  }
  return { schemaVersion: DESK_MACRO_SCHEMA_VERSION, archiveGeneratedAt: params.archiveGeneratedAt, builtAt: params.builtAt, series };
}
