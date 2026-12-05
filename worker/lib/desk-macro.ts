/**
 * The Today page's macro card: the newest published value of a few FRED series, read from the macro archive's
 * normalized vintage files (worker/macro-fred-fetch.mts), with its trend and, from FRED's release calendar
 * (normalized/fred-releases.json, worker/lib/fred-releases.ts), the day of its next publication. The app's
 * macro_points table is not read: nothing has filled it since 2026-11-07.
 */
import { periodEnd, releaseOn, releaseRuleFit, type FredReleaseCalendar } from "./fred-releases";

export const DESK_MACRO_SCHEMA_VERSION = 1;

/** The card's series, in display order. Units: pct = percent, index and level = plain numbers. */
export const DESK_MACRO_SERIES: { seriesId: string; label: string; unit: "pct" | "index" | "level"; frequency: "daily" | "monthly" }[] = [
  { seriesId: "DGS10", label: "10Y Treasury yield", unit: "pct", frequency: "daily" },
  { seriesId: "DGS2", label: "2Y Treasury yield", unit: "pct", frequency: "daily" },
  { seriesId: "T10Y2Y", label: "Term spread 10Y−2Y", unit: "pct", frequency: "daily" },
  { seriesId: "FEDFUNDS", label: "Fed funds rate", unit: "pct", frequency: "monthly" },
  { seriesId: "CPIAUCSL", label: "CPI index (YoY shown)", unit: "index", frequency: "monthly" },
  { seriesId: "UNRATE", label: "Unemployment rate", unit: "pct", frequency: "monthly" },
  { seriesId: "BAMLH0A0HYM2", label: "HY credit spread (OAS)", unit: "pct", frequency: "daily" },
  { seriesId: "VIXCLS", label: "VIX close", unit: "level", frequency: "daily" },
];

/** A release date is shown only where FRED's calendar gave the first publication of at least this share of the past two years' periods. */
export const RELEASE_FIT_FLOOR = 0.95;
/** Periods of the trend line: a year of a daily series, two years of a monthly one. */
const TREND_DAYS = 366;
const TREND_MONTHS = 25;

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
  /** Absent in files before 2026-12-05. */
  frequency?: "daily" | "monthly";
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
  /** The reading's trend, oldest first, in the reading's own terms (CPI: the change over a year); absent in files before 2026-12-05. */
  trend?: Array<[string, number]>;
  /**
   * The release that publishes the series (FRED's release calendar) and the day of the next publication: for a monthly
   * series the day the next month's value comes out, for a daily one the next release day. `next` is null when the
   * calendar does not reach it yet or when the calendar gave the first publication of fewer than RELEASE_FIT_FLOOR of
   * the past periods (`fit`). Absent when the series has no calendar.
   */
  release?: { name: string; next: string | null; period: string | null; fit: { matched: number; periods: number } } | null;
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

/** The day each period's value was first published: its earliest vintage with a value. */
export function firstPublished(rows: MacroVintageRow[]): Map<string, string> {
  const first = new Map<string, string>();
  for (const row of rows) {
    if (!row.availableAt || row.value === null || !Number.isFinite(row.value)) continue;
    const day = row.availableAt.slice(0, 10);
    const held = first.get(row.observationPeriod);
    if (!held || day < held) first.set(row.observationPeriod, day);
  }
  return first;
}

const nextMonth = (period: string) => {
  const year = Number(period.slice(0, 4)), month = Number(period.slice(5, 7));
  return month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, "0")}-01`;
};

/** The next publication of a series from its release's dates, where the dates have matched its past publications. */
export function nextRelease(params: { rows: MacroVintageRow[]; latest: MacroVintageRow; frequency: "daily" | "monthly"; release: { name: string; dates: string[] }; builtAt: string }): NonNullable<DeskMacroPoint["release"]> {
  const { latest, frequency, release } = params;
  const published = firstPublished(params.rows);
  const since = new Date(Date.parse(params.builtAt) - 2 * 365.25 * 86_400_000).toISOString().slice(0, 10);
  const fit = releaseRuleFit(release.dates, published, frequency, since);
  const trusted = fit.periods >= 12 && fit.matched / fit.periods >= RELEASE_FIT_FLOOR;
  let next: string | null = null, period: string | null = null;
  // never a day already past. A month whose release day is before the build and whose value the archive lacks is late:
  // no date until the calendar gives a new one. A daily series goes on with the first release day from the build's day
  // (ICE's values, dated their own day, reach FRED later)
  const today = params.builtAt.slice(0, 10);
  if (trusted && frequency === "monthly") {
    period = nextMonth(latest.observationPeriod);
    next = releaseOn(release.dates, periodEnd(period, "monthly"), fit.rule);
    if (next && next < today) next = null;
  } else if (trusted) {
    // a daily series: the release day after the one that published the latest value
    const last = published.get(latest.observationPeriod) ?? latest.observationPeriod;
    next = release.dates.find((date) => date > last && date >= today) ?? null;
  }
  return { name: release.name, next, period: next ? period : null, fit: { matched: fit.matched, periods: fit.periods } };
}

/** The reading's trend: a year of a daily series, two years of a monthly one; CPI as its change over a year. */
function trendOf(periods: { date: string; value: number }[], at: number, definition: (typeof DESK_MACRO_SERIES)[number]): Array<[string, number]> {
  const round = (value: number) => Math.round(value * 1e6) / 1e6;
  if (definition.seriesId === "CPIAUCSL") {
    const out: Array<[string, number]> = [];
    for (let index = Math.max(0, at - TREND_MONTHS + 1); index <= at; index++) {
      const yoy = yearOnYear(periods, index);
      if (yoy) out.push([yoy.date, round(yoy.value)]);
    }
    return out;
  }
  if (definition.frequency === "monthly") return periods.slice(Math.max(0, at - TREND_MONTHS + 1), at + 1).map((row) => [row.date, round(row.value)]);
  const from = new Date(Date.parse(periods[at].date) - TREND_DAYS * 86_400_000).toISOString().slice(0, 10);
  return periods.slice(0, at + 1).filter((row) => row.date > from).map((row) => [row.date, round(row.value)]);
}

/** The card's file from each series' vintage rows. A series without a value in force is left out, never guessed. */
export function buildDeskMacro(params: { rowsBySeries: Map<string, MacroVintageRow[]>; archiveGeneratedAt: string; builtAt: string; releases?: FredReleaseCalendar | null }): DeskMacroFile {
  const series: DeskMacroPoint[] = [];
  for (const definition of DESK_MACRO_SERIES) {
    const rows = params.rowsBySeries.get(definition.seriesId) ?? [];
    const latest = latestMacroVintage(rows);
    if (!latest) continue;
    const periods = macroPeriods(rows);
    const at = periods.findIndex((row) => row.date === latest.observationPeriod);
    const previous = at > 0 ? periods[at - 1] : null;
    const releaseId = params.releases?.series[definition.seriesId]?.releaseId;
    const release = releaseId !== undefined ? params.releases!.releases[String(releaseId)] : undefined;
    series.push({
      ...definition,
      date: latest.observationPeriod,
      value: latest.value as number,
      availableAt: latest.availableAt,
      previous,
      ...(definition.seriesId === "CPIAUCSL" ? newestYearOnYear(periods, at) : {}),
      trend: trendOf(periods, at, definition),
      release: release ? nextRelease({ rows, latest, frequency: definition.frequency, release, builtAt: params.builtAt }) : null,
    });
  }
  return { schemaVersion: DESK_MACRO_SCHEMA_VERSION, archiveGeneratedAt: params.archiveGeneratedAt, builtAt: params.builtAt, series };
}
