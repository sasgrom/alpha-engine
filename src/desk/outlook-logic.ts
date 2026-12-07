/**
 * Pure logic of the company outlook page: which quarter was open on a day, what each thesis said about it by then,
 * and the counts per stage. The file holds every observation with the day it was public, so the page can show itself
 * as it would have read on any earlier day.
 */
import { OUTLOOK_STAGES, type CompanyOutlook, type OutlookExpectedRun, type OutlookReportFigure, type OutlookEntry, type OutlookForecast, type OutlookForecastQuarter, type OutlookForecastVoter, type OutlookReport, type OutlookStage, type OutlookThesis } from "@contracts/company-outlook";

/** The topics the timeline gives a row to, so that every topic's why can be opened: the engine's families (those with
 * a vote on record) in its order, then the page's other topics that have a signal (their strip stays empty). */
export function topicRows(file: CompanyOutlook): string[] {
  const voting = file.forecast?.families ?? [];
  const rest = file.families.map((row) => row.family).filter((family) => !voting.includes(family) && file.theses.some((thesis) => thesis.family === family));
  return [...voting, ...rest];
}

/** A figure of the report forecast in its own units: revenue as an amount ($17.72B), EPS in dollars and cents. */
export function figureText(key: "revenue" | "eps", value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  if (key === "eps") return `${value < 0 ? "-" : ""}$${Math.abs(value).toFixed(2)}`;
  const size = Math.abs(value);
  return `${value < 0 ? "-" : ""}$${size >= 1e9 ? `${(size / 1e9).toFixed(2)}B` : `${(size / 1e6).toFixed(0)}M`}`;
}

/** A landing against what was expected, in words: revenue as a share of the expected figure ("4.2% above"), EPS in
 * cents ("8 cents above"); "in line with" where the gap is under a tenth of a percent or half a cent. */
export function landingWords(key: "revenue" | "eps", base: number | null, figure: number | null): string | null {
  if (base === null || figure === null || !base) return null;
  if (key === "revenue") {
    const gap = figure / base - 1;
    return Math.abs(gap) < 0.0005 ? "in line with" : `${(Math.abs(gap) * 100).toFixed(1)}% ${gap > 0 ? "above" : "below"}`;
  }
  const cents = Math.round((figure - base) * 100);
  return cents === 0 ? "in line with" : `${Math.abs(cents)} cent${Math.abs(cents) === 1 ? "" : "s"} ${cents > 0 ? "above" : "below"}`;
}

/** How a quarter's guided revenue was given: the midpoint the company printed, or its growth guide read on the
 * revenue of the year before or of the quarter before. A file built before the basis was kept says only "midpoint". */
export function guidedNote(basis: "level" | "year" | "quarter" | null | undefined): string {
  if (basis === "year") return "the company's growth guide, on the year before";
  if (basis === "quarter") return "the company's growth guide, on the quarter before";
  return "the company's midpoint";
}

/** The open quarter's guide as the header shows it: whole revenue where the company guides it; else the narrower
 * measure it guides, under its own name (an acronym keeps its capitals); else none. */
export function guidedFact(period: { guidedRevenue: number | null; guidedMargin: number | null; guidedOther?: { name: string; value: number } | null }): { label: string; value: number | null; note: string } {
  const margin = period.guidedMargin ? `gross margin about ${period.guidedMargin.toFixed(0)}%` : null;
  if (period.guidedRevenue) return { label: "Guided revenue", value: period.guidedRevenue, note: margin ?? "the company's midpoint" };
  const other = period.guidedOther;
  if (other && other.name) {
    const name = /^[A-Z][a-z]/.test(other.name) ? other.name[0].toLowerCase() + other.name.slice(1) : other.name;
    return { label: `Guided ${name}`, value: other.value, note: "the measure the company guides, not its whole revenue" };
  }
  return { label: "Guided revenue", value: null, note: margin ?? "none held for this quarter" };
}

/** The bar that draws the report forecast's bell: it runs a little past the 8-in-10 band and past what is expected,
 * and every mark is a place on it in percent. Null where the bell is not held in the figure's units. */
export function reportBar(now: OutlookReportFigure["now"]): { outer: [number, number]; inner: [number, number]; middle: number; base: number | null } | null {
  if (!now.inner || !now.outer || now.middle === null) return null;
  const ends = [now.outer[0], now.outer[1], ...(now.base === null ? [] : [now.base])];
  const low = Math.min(...ends), high = Math.max(...ends);
  const pad = (high - low || Math.abs(high) || 1) * 0.06;
  const place = (value: number) => Math.min(100, Math.max(0, ((value - (low - pad)) / (high - low + 2 * pad)) * 100));
  return { outer: [place(now.outer[0]), place(now.outer[1])], inner: [place(now.inner[0]), place(now.inner[1])], middle: place(now.middle), base: now.base === null ? null : place(now.base) };
}

/** Where a past landing fell against its bell, in words. */
export function bandWords(row: { inInner: boolean | null; inOuter: boolean | null }): string {
  return row.inOuter === null ? "no bell yet" : row.inInner ? "inside the half band" : row.inOuter ? "inside the 8-in-10 band" : "outside both bands";
}

/** What the runs on the report's figures say, in the words of the rule's own reading (lab expected_engine.py, point
 * 7): the ceiling first, then what was knowable. "Ahead" is a run whose record stands beyond its time shifts. */
export function expectedWords(runs: OutlookExpectedRun[], ticker: string): string[] {
  const ahead = (key: string) => runs.find((run) => run.key === key)?.standing.includes("beyond") === true;
  const has = (key: string) => runs.some((run) => run.key === key);
  const out: string[] = [];
  if (has("A")) {
    out.push(ahead("A")
      ? `With the whole report known in advance the engine is ahead of a coin at ${ticker}, beyond what time shifts give: the report's figures do tell the stock's direction through the report.`
      : `With the whole report known in advance the engine is not ahead of a coin at ${ticker}: read this way, the report's figures do not tell the stock's direction through the report.`);
  }
  if (has("C")) {
    if (ahead("C") && !ahead("A")) out.push("The three figures that can be expected are ahead of a coin on their own, beyond their time shifts. With the ceiling itself failing, that is a candidate result, to be confirmed by the reports ahead.");
    else if (ahead("C")) out.push("The three figures that can be expected keep part of that: they are worth adding as signals, as candidates.");
    else if (ahead("B")) out.push("Known in advance the three figures tell; expected, they do not: the value is in the gap between the real figure and the expectation, which an expectation does not hold.");
    else out.push("The three figures that can be expected do not tell it either, known or expected.");
  }
  return out;
}

export type Lean = "for" | "against" | "neutral" | "todo" | "none";
export const LEAN_WORDS: Record<Lean, string> = { for: "For", against: "Against", neutral: "Neutral", todo: "To do", none: "No reading" };
export const STAGE_WORDS: Record<OutlookStage, { title: string; about: string }> = {
  world: { title: "World", about: "Economy, industry, customers, rivals" },
  business: { title: "Business", about: "Segments, costs, balance sheet" },
  results: { title: "Results", about: "The report and the guidance" },
  market: { title: "Market's view", about: "Analysts, options, flows, holders, crowd" },
};

/** The quarter whose report was still ahead on `day`: the first one published after it, else the quarter now open. */
export function quarterOpenOn(file: CompanyOutlook, day: string): { end: string; report: OutlookReport | null } {
  const report = file.reports.find((row) => row.pub.slice(0, 10) > day) ?? null;
  return { end: report ? report.end : file.period.quarterEnd, report };
}

/** What the thesis said about the quarter ending `end` by `day`: its latest observation public by then. */
export function readingOn(thesis: OutlookThesis, end: string, day: string): OutlookEntry | null {
  let found: OutlookEntry | null = null;
  for (const entry of thesis.history) {
    if (entry.end === end && entry.at <= day && (!found || entry.at >= found.at)) found = entry;
  }
  if (!found && thesis.reading && thesis.reading.end === end && thesis.reading.at <= day) found = thesis.reading;
  return found;
}

export function leanOf(thesis: OutlookThesis, entry: OutlookEntry | null): Lean {
  if (thesis.status === "todo") return "todo";
  if (!entry) return "none";
  return entry.sign > 0 ? "for" : entry.sign < 0 ? "against" : "neutral";
}

export type StageCounts = Record<OutlookStage, Record<Lean, number>>;

export function stageCounts(file: CompanyOutlook, end: string, day: string): StageCounts {
  const counts = Object.fromEntries(OUTLOOK_STAGES.map((stage) => [stage, { for: 0, against: 0, neutral: 0, todo: 0, none: 0 }])) as StageCounts;
  for (const thesis of file.theses) counts[thesis.stage][leanOf(thesis, readingOn(thesis, end, day))] += 1;
  return counts;
}

/** The thesis at each of the last `count` reports: its final sign before the report and whether the outcome it is
 * tested against came in above the company's own middle value (the median of the reports shown). */
export function pastCalls(thesis: OutlookThesis, reports: OutlookReport[], count = 16): { end: string; sign: -1 | 0 | 1 | null; outcome: number | null; high: boolean | null }[] {
  const target = thesis.records[0]?.target as keyof OutlookReport | undefined;
  const rows = reports.slice(-count).map((report) => {
    const finals = thesis.history.filter((entry) => entry.end === report.end && !entry.interim && entry.at < report.pub.slice(0, 10));
    const last = finals.length ? finals.reduce((a, b) => (b.at >= a.at ? b : a)) : null;
    const raw = target ? report[target] : null;
    return { end: report.end, sign: last ? last.sign : null, outcome: typeof raw === "number" ? raw : null };
  });
  const known = rows.map((row) => row.outcome).filter((value): value is number => value !== null).sort((a, b) => a - b);
  const middle = known.length ? (known[Math.floor((known.length - 1) / 2)] + known[Math.ceil((known.length - 1) / 2)]) / 2 : null;
  return rows.map((row) => ({ ...row, high: row.outcome === null || middle === null ? null : row.outcome > middle }));
}

const VERDICT_ORDER = ["held", "ran the other way", "leaned the stated way", "leaned the other way", "within chance", "not beyond the control", "too few reports", "no variation"];

/** The verdict that says most about a thesis: its strongest record first (a thesis may be tested against several outcomes). */
export function strongestVerdict(thesis: OutlookThesis): string {
  const verdicts = thesis.records.map((record) => record.verdict);
  if (!verdicts.length) return "no record yet";
  return verdicts.reduce((best, verdict) => (VERDICT_ORDER.indexOf(verdict) >= 0 && (VERDICT_ORDER.indexOf(best) < 0 || VERDICT_ORDER.indexOf(verdict) < VERDICT_ORDER.indexOf(best)) ? verdict : best));
}

/** Days from one ISO date to another (b minus a). */
export function daysFrom(a: string, b: string): number {
  return Math.round((Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
}

// ---------------------------------------------------------------------------
// the forecast: the engine's number on a day, the bell it draws, and the timeline's zoom
// ---------------------------------------------------------------------------

/** A day `n` days after an ISO date. */
export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day.slice(0, 10)}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** The standard normal quantile (Acklam's rational approximation, good to about nine digits). */
export function normalQuantile(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const x = Math.min(Math.max(p, 1e-9), 1 - 1e-9);
  if (x < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(x));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (x > 1 - 0.02425) {
    const q = Math.sqrt(-2 * Math.log(1 - x));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  const q = x - 0.5, r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/** The bands of the bell, in widths of the bell: half of the outcomes, and 8 in 10 (the lab rule's own figures). */
export const BELL_INNER = 0.6745;
export const BELL_OUTER = 1.2816;

export interface Bell { middle: number; inner: [number, number]; outer: [number, number] }

/**
 * The bell `days` calendar days after its anchor, on the way to a target `total` days out, as returns against the
 * anchor's close. The width is the options' own (iv by the year, growing with the square root of time, the company
 * page's rule); the lean is the engine's: at the target the share `p` of the bell lies above the anchor's close, and
 * on the way the middle is reached in proportion to the days gone. (Lab: src/outlook/engine_note.py, point 8.)
 */
export function bellAt(p: number, iv: number, days: number, total: number): Bell {
  const gone = Math.max(0, days);
  const sd = iv * Math.sqrt(gone / 365);
  const centre = total > 0 ? iv * Math.sqrt(total / 365) * normalQuantile(p) * (gone / total) : 0;
  const at = (z: number) => Math.exp(centre + z * sd) - 1;
  return { middle: at(0), inner: [at(-BELL_INNER), at(BELL_INNER)], outer: [at(-BELL_OUTER), at(BELL_OUTER)] };
}

/** A two-sided bell `days` after its anchor: its five levels (in widths of the day's yardstick `scale`, by the year)
 * each grow with the square root of the days gone. (Lab: src/outlook/engine_note.py, point 8.) */
export function bellFromLevels(levels: number[], scale: number, days: number): Bell {
  const sd = scale * Math.sqrt(Math.max(0, days) / 365);
  const at = (level: number) => Math.exp(level * sd) - 1;
  return { middle: at(levels[2]), inner: [at(levels[1]), at(levels[3])], outer: [at(levels[0]), at(levels[4])] };
}

/** What a bell is drawn from: the engine's number and the options' width, or a two-sided bell's levels and yardstick. */
export interface BellSource { p: number; iv: number | null; scale?: number | null; bands?: number[] | null }

/** The bell of a forecast `days` after its day, on the way to a target `total` days out; null where no width is held. */
export function bellOf(source: BellSource, days: number, total: number): Bell | null {
  if (source.bands && source.scale) return bellFromLevels(source.bands, source.scale, days);
  return source.iv ? bellAt(source.p, source.iv, days, total) : null;
}

export interface ForecastDay { index: number; date: string; quarter: string; p: number; p2: number | null; iv: number | null; scale: number | null; bands: number[] | null; close: number }

/** The engine's forecast as it stood at the close of `day`: the last session of the series on or before it; null
 * before the first forecast (the training stretch). */
export function forecastOn(forecast: OutlookForecast, day: string): ForecastDay | null {
  const dates = forecast.series.dates;
  let low = 0, high = dates.length - 1, index = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (dates[mid] <= day) { index = mid; low = mid + 1; } else high = mid - 1;
  }
  if (index < 0) return null;
  const series = forecast.series;
  return { index, date: dates[index], quarter: series.quarter[index], p: series.p[index], p2: series.p2[index], iv: series.iv[index], scale: series.scale[index], bands: series.bands ? series.bands[index] : null, close: series.close[index] };
}

/** The forecast quarter a day falls in: the one whose stretch holds it, else null. */
export function forecastQuarterOn(forecast: OutlookForecast, day: string): OutlookForecastQuarter | null {
  const row = forecastOn(forecast, day);
  return row ? (forecast.quarters.find((quarter) => quarter.end === row.quarter) ?? null) : null;
}

/** What followed a past day's forecast: the stock's move from that day's close to the close after the report, and
 * where it fell against the bell drawn that day. Null while the quarter is open or the closes are not in the series. */
export function forecastOutcome(forecast: OutlookForecast, day: string): { target: string; change: number; rose: boolean; inInner: boolean | null; inOuter: boolean | null } | null {
  const row = forecastOn(forecast, day);
  const quarter = row && forecast.quarters.find((entry) => entry.end === row.quarter);
  if (!row || !quarter || quarter.rose === null) return null;
  const at = forecast.series.dates.indexOf(quarter.target);
  if (at < 0) return null;
  const change = forecast.series.close[at] / row.close - 1;
  const total = daysFrom(row.date, quarter.target);
  const bell = bellOf(row, total, total);
  const within = (band: [number, number]) => change >= band[0] && change <= band[1];
  return { target: quarter.target, change, rose: change > 0, inInner: bell ? within(bell.inner) : null, inOuter: bell ? within(bell.outer) : null };
}

/** A push in log-odds as the factor it puts on the odds: 0.405 is 1.5 times. */
export function oddsFactor(push: number): number {
  return Math.exp(push);
}

/** A push in words: "raises the odds 1.61 times", "lowers the odds 1.28 times"; null for a push too small to say. */
export function pushWords(push: number): string | null {
  if (Math.abs(push) < 0.005) return null;
  return `${push > 0 ? "raises" : "lowers"} the odds ${Math.exp(Math.abs(push)).toFixed(2)} times`;
}

/**
 * A voter's place in the number, in words. `push`: what its vote does to the odds ("—" where it does nothing). `note`:
 * why, where that needs saying: a candidate (with what its vote would do), a voter kept out by the bar (only where the
 * bar decides who votes: `gated`), or a voter after whose readings the stock more often went the other way (said only
 * for a push of 5% on the odds or more: a record near even flips by chance). `quiet`: it moves nothing today.
 */
export function voterStanding(voter: OutlookForecastVoter, gated = false): { push: string; note: string | null; kind: "candidate" | "under" | "other-way" | null; quiet: boolean } {
  if (voter.candidate) {
    const would = voter.wouldPush !== undefined ? pushWords(voter.wouldPush) : null;
    const since = voter.written ? new Date(`${voter.written}T00:00:00Z`).toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : null;
    return { push: "candidate", note: `${since ? `written ${since}; ` : ""}voting, it ${would ? `would ${would.replace("raises", "raise").replace("lowers", "lower")}` : "would move nothing"}`, kind: "candidate", quiet: true };
  }
  if (voter.vote === 0) return { push: "—", note: null, kind: null, quiet: true };
  if (gated && voter.passes === false) return { push: "—", note: "under the bar", kind: "under", quiet: true };
  const words = pushWords(voter.push);
  const otherWay = voter.vote * voter.push < 0 && Math.abs(voter.push) >= 0.05;
  return { push: words ?? "—", note: otherWay ? "the stock went the other way" : null, kind: otherWay ? "other-way" : null, quiet: false };
}

/** A voter against the bar, in words: "over" or "under", with the share of its own time shifts as strong as its record;
 * a record of fewer than `minRecord` quarters is under it whatever the share. Null for a file built before the bar. */
export function barWords(voter: OutlookForecastVoter, minRecord = 8): { side: string; note: string } | null {
  if (voter.passes === undefined || voter.asStrong === undefined) return null;
  const quarters = voter.fell + voter.rose;
  if (!voter.passes && quarters < minRecord) return { side: "under", note: `a record of ${quarters < 1 ? "under one quarter" : `${Math.round(quarters)} ${Math.round(quarters) === 1 ? "quarter" : "quarters"}`}: too short` };
  return { side: voter.passes ? "over" : "under", note: `${pct0(voter.asStrong)} of its time shifts as strong` };
}

/** In how many of the test quarters each voter was over the bar, most first; and in how many nobody was. */
export function barTally(forecast: OutlookForecast): { voters: { id: string; quarters: number }[]; nobody: number; of: number } {
  const test = new Set(forecast.quarters.filter((quarter) => quarter.test).map((quarter) => quarter.end));
  const rows = forecast.counts.filter((row) => test.has(row.end) && row.overBar !== undefined);
  const tally = new Map<string, number>();
  for (const row of rows) for (const id of row.overBar ?? []) tally.set(id, (tally.get(id) ?? 0) + 1);
  return { voters: [...tally].map(([id, quarters]) => ({ id, quarters })).sort((a, b) => b.quarters - a.quarters || a.id.localeCompare(b.id)), nobody: rows.filter((row) => !(row.overBar ?? []).length).length, of: rows.length };
}

/** A probability as a whole percentage. */
export function pct0(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** The first day the page can be read as of: the first forecast, or the first report where there is no engine. */
export function asOfFloor(file: CompanyOutlook): string {
  return file.forecast?.split.testFrom ?? file.reports[0]?.pub.slice(0, 10) ?? file.asOf;
}

export type ZoomPreset = "quarter" | "ytd" | "1y" | "3y" | "all";
export const ZOOM_PRESETS: { value: ZoomPreset; label: string }[] = [{ value: "quarter", label: "This quarter" }, { value: "ytd", label: "Year to date" }, { value: "1y", label: "1 year" }, { value: "3y", label: "3 years" }, { value: "all", label: "All" }];

/** The stretch of days a zoom preset shows. Every preset runs to `edge`, a little past the forecast's target, so the
 * bell ahead is always in view; `first` is the first day with a price, `quarterOpen` the opening of the open quarter. */
export function zoomRange(preset: ZoomPreset, at: { today: string; edge: string; first: string; quarterOpen: string }): { from: string; to: string } {
  const from = preset === "quarter" ? addDays(at.quarterOpen, -7) : preset === "ytd" ? `${at.today.slice(0, 4)}-01-01` : preset === "1y" ? addDays(at.today, -365) : preset === "3y" ? addDays(at.today, -3 * 365) : at.first;
  return { from: from < at.first ? at.first : from, to: at.edge };
}

/** The stretch that shows one forecast quarter whole: from a week before its opening to two weeks after its target. */
export function quarterRange(quarter: OutlookForecastQuarter): { from: string; to: string } {
  return { from: addDays(quarter.open, -7), to: addDays(quarter.target, 14) };
}

/** Runs of equal values in a column between two indices (inclusive): [first index, last index, value]. The strips and
 * the engine's line change only when a vote changes, so a run is drawn as one mark. */
export function runs<T>(values: T[], from: number, to: number): [number, number, T][] {
  const out: [number, number, T][] = [];
  for (let i = Math.max(0, from); i <= Math.min(values.length - 1, to); i++) {
    const last = out[out.length - 1];
    if (last && last[2] === values[i]) last[1] = i;
    else out.push([i, i, values[i]]);
  }
  return out;
}
