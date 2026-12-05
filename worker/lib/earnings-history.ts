/**
 * Each earnings release's first reaction and what followed until the next report, and the seasons' figures by sector
 * (contracts DeskEarningsReaction, DeskEarningsSeasons). Pure functions; scripts/build-earnings-history.mts reads the
 * releases and closes and writes the desk files.
 *
 * The reaction is the snapshot's (worker/lib/desk-snapshot.ts earningsReaction and reportSession): from the last close
 * before the release to the first close after it when the SEC's acceptance time (with Yahoo's time for the latest
 * report) places the release before the open or after the close, else the two sessions around the report day. The drift runs from the reaction's last close to the eve of the next
 * report (the close its reaction starts from), so a report's drift and the next report's reaction never share a day.
 */
import type { DeskEarningsHistorySummary, DeskEarningsReaction, DeskEarningsSeasonRow } from "../../contracts/desk-company";
import type { DeskReportSession } from "../../contracts/desk-snapshot";
import { earningsReaction, reportSession, type Close } from "./desk-snapshot";

/** A drift longer than this many sessions spans a missing report (or a long halt): it is not given. */
export const MAX_DRIFT_SESSIONS = 100;

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** The earnings season a release belongs to: the last calendar quarter end before its day. */
export function seasonOf(date: string): string {
  const year = Number(date.slice(0, 4));
  const monthDay = date.slice(5);
  if (monthDay <= "03-31") return `${year - 1}-12-31`;
  if (monthDay <= "06-30") return `${year}-03-31`;
  if (monthDay <= "09-30") return `${year}-06-30`;
  return `${year}-09-30`;
}

/** "Q3 2026" for the season of the quarter ending 2026-09-30. */
export function seasonLabel(season: string): string {
  return `Q${Math.ceil(Number(season.slice(5, 7)) / 3)} ${season.slice(0, 4)}`;
}

const round = (value: number | null, digits = 5) => (value === null ? null : Math.round(value * 10 ** digits) / 10 ** digits);

function indexOfDate(series: Close[], date: string): number {
  let low = 0, high = series.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (series[middle].date === date) return middle;
    if (series[middle].date < date) low = middle + 1;
    else high = middle - 1;
  }
  return -1;
}

/** The market's return between two closes, null when either close is missing. */
function between(market: Close[], from: string, to: string): number | null {
  const a = indexOfDate(market, from), b = indexOfDate(market, to);
  return a < 0 || b < 0 ? null : market[b].close / market[a].close - 1;
}

export interface ReleaseInput {
  accession: string;
  /** The SEC's acceptance time, Eastern. */
  acceptedEt: string;
  /** The session when already decided (the snapshot's for the latest report, with Yahoo's time); else from the filing alone. */
  session?: DeskReportSession | null;
}

/**
 * The reactions of a company's releases, oldest first. Two releases on one day count once (the earlier). A release
 * whose window still waits for its close is left out.
 */
export function releaseReactions(series: Close[], market: Close[], releases: ReleaseInput[]): DeskEarningsReaction[] {
  const byDay = new Map<string, ReleaseInput>();
  for (const release of [...releases].sort((a, b) => a.acceptedEt.localeCompare(b.acceptedEt))) {
    const day = release.acceptedEt.slice(0, 10);
    if (!byDay.has(day)) byDay.set(day, release);
  }
  const measured: Array<Omit<DeskEarningsReaction, "driftEnd" | "drift" | "driftMarket" | "driftSessions" | "driftComplete">> = [];
  for (const [date, release] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
    const session = release.session !== undefined ? release.session : reportSession(release.acceptedEt, null);
    const reaction = earningsReaction(series, date, session);
    if (!reaction || (!reaction.timed && reaction.sessions !== 2)) continue;
    measured.push({
      accession: release.accession, date, session, timed: reaction.timed, start: reaction.start, end: reaction.end,
      reaction: round(reaction.reaction)!, market: round(between(market, reaction.start, reaction.end)), season: seasonOf(date),
    });
  }
  const latest = series.at(-1)?.date ?? null;
  return measured.map((row, index) => {
    const next = measured[index + 1];
    const driftEnd = next ? next.start : latest;
    const from = indexOfDate(series, row.end), to = driftEnd ? indexOfDate(series, driftEnd) : -1;
    const sessions = from >= 0 && to > from ? to - from : 0;
    if (!sessions || sessions > MAX_DRIFT_SESSIONS) return { ...row, driftEnd: null, drift: null, driftMarket: null, driftSessions: null, driftComplete: false };
    return {
      ...row,
      driftEnd,
      drift: round(series[to].close / series[from].close - 1),
      driftMarket: round(between(market, row.end, driftEnd!)),
      driftSessions: sessions,
      driftComplete: Boolean(next),
    };
  });
}

const excess = (value: number | null, market: number | null) => (value === null || market === null ? null : value - market);

/** A company's record: its usual move, how often it rose, and what followed a rise and a fall. */
export function summarizeHistory(reactions: DeskEarningsReaction[]): DeskEarningsHistorySummary {
  const after = (rows: DeskEarningsReaction[]) => {
    const values = rows.filter((row) => row.driftComplete).map((row) => excess(row.drift, row.driftMarket)).filter((value): value is number => value !== null);
    return { reports: values.length, median: round(median(values)) };
  };
  return {
    reports: reactions.length,
    since: reactions.length ? reactions.map((row) => row.date).sort()[0] : null,
    medianAbs: round(median(reactions.map((row) => Math.abs(row.reaction)))),
    rose: reactions.filter((row) => row.reaction > 0).length,
    medianExcess: round(median(reactions.map((row) => excess(row.reaction, row.market)).filter((value): value is number => value !== null))),
    afterRise: after(reactions.filter((row) => row.reaction > 0)),
    afterFall: after(reactions.filter((row) => row.reaction < 0)),
  };
}

/** One season's figures for a group of reports: "All sectors" first, then each sector by name. */
export function seasonRows(rows: Array<{ sector: string; reaction: DeskEarningsReaction }>): DeskEarningsSeasonRow[] {
  const row = (sector: string, list: DeskEarningsReaction[]): DeskEarningsSeasonRow => {
    const drifts = list.filter((item) => item.driftComplete).map((item) => excess(item.drift, item.driftMarket)).filter((value): value is number => value !== null);
    return {
      sector,
      reports: list.length,
      medianReaction: round(median(list.map((item) => item.reaction))),
      medianAbs: round(median(list.map((item) => Math.abs(item.reaction)))),
      rose: list.filter((item) => item.reaction > 0).length,
      medianExcess: round(median(list.map((item) => excess(item.reaction, item.market)).filter((value): value is number => value !== null))),
      drifts: drifts.length,
      medianDriftExcess: round(median(drifts)),
    };
  };
  const bySector = new Map<string, DeskEarningsReaction[]>();
  for (const item of rows) bySector.set(item.sector, [...(bySector.get(item.sector) ?? []), item.reaction]);
  return [row("All sectors", rows.map((item) => item.reaction)), ...[...bySector].sort(([a], [b]) => a.localeCompare(b)).map(([sector, list]) => row(sector, list))];
}
