/**
 * The desk's bonds view, rule bd1 (contracts/desk-bonds.ts): built from the FRED archive's normalized vintage files,
 * each period's value as it stands now (macroPeriods). Pure: the builder script reads the files and checks the
 * manifests; everything here is arithmetic on the periods it is given.
 *
 * - The curve: the eleven Treasury constant-maturity yields on the newest day all eleven have a value, and on the
 *   newest such day a month and a year earlier (no more than ten days before the target day, or no line).
 * - A daily measure keeps the last value of each week as its history; its rank is the share of its days since its
 *   first period (2000 at the earliest) with a lower value.
 * - Differences of two series (a corporate yield less the 10-year, the 30-year less the 30-year TIPS yield) are taken
 *   on the days both have a value. The mortgage rate's gap is the rate less the 10-year's average over the seven days
 *   ending on the survey's date.
 * - The deficit over twelve months is the sum of the Monthly Treasury Statement's last twelve months, only where all
 *   twelve are held.
 */
import { BONDS_RULE, DESK_BONDS_SCHEMA_VERSION, type BondDated, type BondFrequency, type BondMeasure, type BondUnit, type DeskBonds } from "../../contracts/desk-bonds";
import { macroPeriods, type MacroVintageRow } from "./desk-macro";

export const CURVE_TENORS: DeskBonds["curve"]["tenors"] = [
  { key: "1M", years: 1 / 12, seriesId: "DGS1MO" },
  { key: "3M", years: 0.25, seriesId: "DGS3MO" },
  { key: "6M", years: 0.5, seriesId: "DGS6MO" },
  { key: "1Y", years: 1, seriesId: "DGS1" },
  { key: "2Y", years: 2, seriesId: "DGS2" },
  { key: "3Y", years: 3, seriesId: "DGS3" },
  { key: "5Y", years: 5, seriesId: "DGS5" },
  { key: "7Y", years: 7, seriesId: "DGS7" },
  { key: "10Y", years: 10, seriesId: "DGS10" },
  { key: "20Y", years: 20, seriesId: "DGS20" },
  { key: "30Y", years: 30, seriesId: "DGS30" },
];

/** A measure read straight from one FRED series; `scale` turns FRED's unit into the measure's (millions to billions: 0.001). */
interface DirectMeasure { id: string; label: string; unit: BondUnit; frequency: BondFrequency; seriesId: string; scale?: number }
const direct = (seriesId: string, label: string, unit: BondUnit, frequency: BondFrequency, scale?: number): DirectMeasure => ({ id: seriesId, label, unit, frequency, seriesId, scale });

export const DIRECT_MEASURES: DirectMeasure[] = [
  direct("DGS2", "2-year Treasury yield", "pct", "daily"),
  direct("DGS5", "5-year Treasury yield", "pct", "daily"),
  direct("DGS10", "10-year Treasury yield", "pct", "daily"),
  direct("DGS30", "30-year Treasury yield", "pct", "daily"),
  direct("T10Y2Y", "10-year less 2-year Treasury yield", "points", "daily"),
  direct("T10Y3M", "10-year less 3-month Treasury yield", "points", "daily"),
  direct("DFII5", "5-year TIPS yield (real)", "pct", "daily"),
  direct("DFII10", "10-year TIPS yield (real)", "pct", "daily"),
  direct("DFII30", "30-year TIPS yield (real)", "pct", "daily"),
  direct("T5YIE", "5-year breakeven inflation", "pct", "daily"),
  direct("T10YIE", "10-year breakeven inflation", "pct", "daily"),
  direct("T5YIFR", "Inflation expected for the 5 years starting in 5 years", "pct", "daily"),
  direct("MORTGAGE30US", "30-year fixed mortgage rate", "pct", "weekly"),
  direct("DAAA", "Moody's seasoned Aaa corporate yield", "pct", "daily"),
  direct("DBAA", "Moody's seasoned Baa corporate yield", "pct", "daily"),
  direct("BAMLC0A0CM", "Investment-grade spread (ICE BofA US Corporate OAS)", "points", "daily"),
  direct("BAMLH0A0HYM2", "High-yield spread (ICE BofA US High Yield OAS)", "points", "daily"),
  direct("BAMLC0A0CMEY", "Investment grade, effective yield", "pct", "daily"),
  direct("BAMLC0A1CAAAEY", "AAA, effective yield", "pct", "daily"),
  direct("BAMLC0A2CAAEY", "AA, effective yield", "pct", "daily"),
  direct("BAMLC0A3CAEY", "A, effective yield", "pct", "daily"),
  direct("BAMLC0A4CBBBEY", "BBB, effective yield", "pct", "daily"),
  direct("BAMLH0A0HYM2EY", "High yield, effective yield", "pct", "daily"),
  direct("BAMLH0A1HYBBEY", "BB, effective yield", "pct", "daily"),
  direct("BAMLH0A2HYBEY", "B, effective yield", "pct", "daily"),
  direct("BAMLH0A3HYCEY", "CCC and below, effective yield", "pct", "daily"),
  direct("FYFSD", "Federal surplus or deficit, fiscal year", "usdBn", "annual", 0.001),
  direct("FYFSGDA188S", "Federal surplus or deficit, fiscal year, share of GDP", "pct", "annual"),
  direct("GFDEGDQ188S", "Federal debt, share of GDP", "pct", "quarterly"),
  direct("FYGFGDQ188S", "Federal debt held by the public, share of GDP", "pct", "quarterly"),
  direct("A091RC1Q027SBEA", "Federal interest payments, a year's pace", "usdBn", "quarterly"),
  direct("FDEFX", "Federal defense spending, a year's pace", "usdBn", "quarterly"),
  direct("FYOINT", "Federal interest outlays, fiscal year", "usdBn", "annual", 0.001),
];

/** Every FRED series the view reads, and the manifest that holds it. */
export const DESK_BONDS_SERIES: { seriesId: string; manifest: "manifest-fred.json" | "manifest-fred-bonds.json" | "manifest-fred-sector.json" }[] = (() => {
  const inAll = new Set(["DGS2", "DGS10", "DGS30", "T10Y2Y", "MORTGAGE30US", "BAMLC0A0CM", "BAMLH0A0HYM2"]);
  const ids = new Set([...CURVE_TENORS.map((tenor) => tenor.seriesId), ...DIRECT_MEASURES.map((measure) => measure.seriesId), "MTSDS133FMS"]);
  return [...ids].sort().map((seriesId) => ({ seriesId, manifest: inAll.has(seriesId) ? "manifest-fred.json" : seriesId === "FDEFX" ? "manifest-fred-sector.json" : "manifest-fred-bonds.json" }));
})();

type Periods = BondDated[];
const DAY_MS = 86_400_000;
/** How far before the target day a value may be and still count as "a month ago" or "a year ago". */
const LOOKBACK_DAYS = 10;
const round = (value: number, places = 4) => Math.round(value * 10 ** places) / 10 ** places;

/** The day `months` calendar months before `date`, the day of the month held where the month has it, else its last day. */
export function monthsBefore(date: string, months: number): string {
  const year = Number(date.slice(0, 4)), month = Number(date.slice(5, 7)) - 1, day = Number(date.slice(8, 10));
  const index = year * 12 + month - months;
  const targetYear = Math.floor(index / 12), targetMonth = index - targetYear * 12;
  const last = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(day, last))).toISOString().slice(0, 10);
}

/** The last period on or before `date`, no more than `tolerance` days before it. */
export function valueOnOrBefore(periods: Periods, date: string, tolerance = LOOKBACK_DAYS): BondDated | null {
  let low = 0, high = periods.length - 1, found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (periods[mid].date <= date) { found = mid; low = mid + 1; } else high = mid - 1;
  }
  if (found < 0) return null;
  const point = periods[found];
  return Date.parse(date) - Date.parse(point.date) <= tolerance * DAY_MS ? point : null;
}

/** Each period of `a` less `b` on the days both have a value. */
export function difference(a: Periods, b: Periods): Periods {
  const other = new Map(b.map((point) => [point.date, point.value]));
  return a.filter((point) => other.has(point.date)).map((point) => ({ date: point.date, value: round(point.value - other.get(point.date)!) }));
}

/** The mortgage rate less the 10-year's average over the seven days ending on the survey's date (no 10-year value in them: no gap). */
export function mortgageGap(mortgage: Periods, tenYear: Periods): Periods {
  const out: Periods = [];
  let start = 0;
  for (const point of mortgage) {
    const from = new Date(Date.parse(point.date) - 6 * DAY_MS).toISOString().slice(0, 10);
    while (start < tenYear.length && tenYear[start].date < from) start++;
    let sum = 0, count = 0;
    for (let index = start; index < tenYear.length && tenYear[index].date <= point.date; index++) { sum += tenYear[index].value; count++; }
    if (count) out.push({ date: point.date, value: round(point.value - sum / count) });
  }
  return out;
}

/** The sum of each run of twelve consecutive months, dated the last of them; a run with a month missing gives nothing. */
export function twelveMonthSum(months: Periods): Periods {
  const out: Periods = [];
  for (let index = 11; index < months.length; index++) {
    const first = months[index - 11].date, last = months[index].date;
    if (monthsBefore(last, 11) !== first) continue;
    out.push({ date: last, value: round(months.slice(index - 11, index + 1).reduce((total, point) => total + point.value, 0), 4) });
  }
  return out;
}

/** The last value of each week (Monday to Sunday) of a daily series. */
export function weeklyLast(periods: Periods): Periods {
  const out: Periods = [];
  const weekOf = (date: string) => {
    const day = new Date(`${date}T00:00:00Z`).getUTCDay();
    return new Date(Date.parse(date) - ((day + 6) % 7) * DAY_MS).toISOString().slice(0, 10);
  };
  for (let index = 0; index < periods.length; index++) {
    const next = periods[index + 1];
    if (!next || weekOf(next.date) !== weekOf(periods[index].date)) out.push(periods[index]);
  }
  return out;
}

/** The measure's readings: now, a month (or a period) before, a year before, its rank among its own history, and the history kept. */
export function measureOf(definition: { id: string; label: string; unit: BondUnit; frequency: BondFrequency; source: string }, periods: Periods): BondMeasure {
  const now = periods.at(-1) ?? null;
  const market = definition.frequency === "daily" || definition.frequency === "weekly";
  let prior: BondDated | null = null, yearAgo: BondDated | null = null;
  if (now && market) {
    prior = valueOnOrBefore(periods, monthsBefore(now.date, 1));
    yearAgo = valueOnOrBefore(periods, monthsBefore(now.date, 12));
  } else if (now) {
    prior = periods.at(-2) ?? null;
    const target = monthsBefore(now.date, 12);
    yearAgo = periods.find((point) => point.date === target) ?? null;
  }
  const rank = now && market && periods.length > 1
    ? { share: round(periods.filter((point) => point.value < now.value).length / periods.length), from: periods[0].date, count: periods.length }
    : null;
  const kept = definition.frequency === "daily" ? weeklyLast(periods) : periods;
  return { ...definition, now, prior, yearAgo, rank, history: kept.map((point) => [point.date, point.value]) };
}

/** The share of days a slope was below zero, and the run it is in on its newest day. */
export function slopeSummary(id: string, periods: Periods): DeskBonds["slopes"][number] {
  if (!periods.length) return { id, invertedShare: 0, from: "", run: null };
  const inverted = (value: number) => value < 0;
  const sign = inverted(periods.at(-1)!.value);
  let from = periods.length - 1;
  while (from > 0 && inverted(periods[from - 1].value) === sign) from--;
  return {
    id,
    invertedShare: round(periods.filter((point) => inverted(point.value)).length / periods.length),
    from: periods[0].date,
    run: { sign: sign ? "inverted" : "positive", from: periods[from].date, sessions: periods.length - from },
  };
}

/** The curve on its newest complete day and on the newest complete days a month and a year before it. */
export function curveLines(byTenor: Periods[]): DeskBonds["curve"]["lines"] {
  const maps = byTenor.map((periods) => new Map(periods.map((point) => [point.date, point.value])));
  const complete = [...maps[0].keys()].filter((date) => maps.every((map) => map.has(date))).sort();
  if (!complete.length) return [];
  const lineOn = (label: DeskBonds["curve"]["lines"][number]["label"], target: string) => {
    let date: string | undefined;
    for (let index = complete.length - 1; index >= 0; index--) if (complete[index] <= target) { date = complete[index]; break; }
    if (!date || Date.parse(target) - Date.parse(date) > LOOKBACK_DAYS * DAY_MS) return null;
    return { label, date, yields: maps.map((map) => map.get(date!) ?? null) };
  };
  const today = complete.at(-1)!;
  return [lineOn("today", today), lineOn("a month ago", monthsBefore(today, 1)), lineOn("a year ago", monthsBefore(today, 12))].filter((line): line is NonNullable<typeof line> => line !== null);
}

/** The view's file from the vintage rows of each series (DESK_BONDS_SERIES). A series without rows gives empty readings, never guessed ones. */
export function buildDeskBonds(params: { rowsBySeries: Map<string, MacroVintageRow[]>; archives: DeskBonds["archives"]; builtAt: string }): DeskBonds {
  const cache = new Map<string, Periods>();
  const periodsOf = (seriesId: string, scale = 1): Periods => {
    const key = `${seriesId}*${scale}`;
    if (!cache.has(key)) cache.set(key, macroPeriods(params.rowsBySeries.get(seriesId) ?? []).map((point) => ({ date: point.date, value: scale === 1 ? point.value : round(point.value * scale) })));
    return cache.get(key)!;
  };
  const measures: BondMeasure[] = DIRECT_MEASURES.map((definition) => measureOf({ id: definition.id, label: definition.label, unit: definition.unit, frequency: definition.frequency, source: `FRED ${definition.seriesId}` }, periodsOf(definition.seriesId, definition.scale)));
  const derived: BondMeasure[] = [
    measureOf({ id: "BE30", label: "30-year breakeven inflation", unit: "pct", frequency: "daily", source: "FRED DGS30 less DFII30, on the days both have a value" }, difference(periodsOf("DGS30"), periodsOf("DFII30"))),
    measureOf({ id: "AAA_SPREAD", label: "Moody's Aaa less the 10-year Treasury", unit: "points", frequency: "daily", source: "FRED DAAA less DGS10, on the days both have a value" }, difference(periodsOf("DAAA"), periodsOf("DGS10"))),
    measureOf({ id: "BAA_SPREAD", label: "Moody's Baa less the 10-year Treasury", unit: "points", frequency: "daily", source: "FRED DBAA less DGS10, on the days both have a value" }, difference(periodsOf("DBAA"), periodsOf("DGS10"))),
    measureOf({ id: "MORTGAGE_GAP", label: "30-year mortgage rate less the 10-year Treasury", unit: "points", frequency: "weekly", source: "FRED MORTGAGE30US less the average of DGS10 over the seven days ending on the survey's date" }, mortgageGap(periodsOf("MORTGAGE30US"), periodsOf("DGS10"))),
    measureOf({ id: "DEFICIT_12M", label: "Federal surplus or deficit, last twelve months", unit: "usdBn", frequency: "monthly", source: "FRED MTSDS133FMS (Monthly Treasury Statement), the sum of twelve months" }, twelveMonthSum(periodsOf("MTSDS133FMS", 0.001))),
  ];
  const interest = periodsOf("A091RC1Q027SBEA"), defense = new Map(periodsOf("FDEFX").map((point) => [point.date, point.value]));
  derived.push(measureOf(
    { id: "INTEREST_VS_DEFENSE", label: "Federal interest payments ÷ defense spending", unit: "ratio", frequency: "quarterly", source: "FRED A091RC1Q027SBEA ÷ FDEFX, quarters both have" },
    interest.filter((point) => (defense.get(point.date) ?? 0) > 0).map((point) => ({ date: point.date, value: round(point.value / defense.get(point.date)!) })),
  ));
  return {
    schemaVersion: DESK_BONDS_SCHEMA_VERSION,
    rule: BONDS_RULE,
    builtAt: params.builtAt,
    archives: params.archives,
    curve: { tenors: CURVE_TENORS, lines: curveLines(CURVE_TENORS.map((tenor) => periodsOf(tenor.seriesId))) },
    slopes: ["T10Y2Y", "T10Y3M"].map((id) => slopeSummary(id, periodsOf(id))),
    measures: [...measures, ...derived],
  };
}
