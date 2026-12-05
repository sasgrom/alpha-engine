/**
 * FRED's release calendar for the archived series: which release publishes each series, and the release's dates (past
 * and scheduled). Kept beside the vintage archive (normalized/fred-releases.json under the macro root, raw answers
 * under raw/fred/releases) by worker/macro-fred-fetch.mts, and read by the desk's macro card for each series' next
 * publication. FRED's own caveat applies: a release date is the source's, not necessarily the day FRED shows the
 * value, so a date is shown only where the release calendar matched the series' own first publications.
 */

export const FRED_RELEASES_SCHEMA_VERSION = 1;

export interface FredReleaseCalendar {
  schemaVersion: typeof FRED_RELEASES_SCHEMA_VERSION;
  generatedAt: string;
  /** Series id -> the release that publishes it. */
  series: Record<string, { releaseId: number; checkedAt: string }>;
  /** Release id -> its name, its source's page and its dates from `from` on, past and scheduled, ascending. */
  releases: Record<string, { name: string; link: string | null; from: string; dates: string[]; fetchedAt: string }>;
  /** The last failure of each series or release that could not be read; cleared by a later success. */
  errors: Array<{ key: string; error: string; at: string }>;
}

export function emptyReleaseCalendar(): FredReleaseCalendar {
  return { schemaVersion: FRED_RELEASES_SCHEMA_VERSION, generatedAt: "", series: {}, releases: {}, errors: [] };
}

/** FRED's answer to series/release: the series' release. */
export function parseSeriesRelease(raw: string, seriesId: string): { id: number; name: string; link: string | null } {
  const payload = JSON.parse(raw) as { releases?: Array<{ id?: number; name?: string; link?: string }> };
  const release = payload.releases?.[0];
  if (!release || !Number.isInteger(release.id) || !release.name) throw new Error(`FRED gave no release for ${seriesId}`);
  return { id: release.id!, name: release.name, link: release.link ?? null };
}

/** FRED's answer to release/dates: the dates, ascending and distinct. */
export function parseReleaseDates(raw: string, releaseId: number): string[] {
  const payload = JSON.parse(raw) as { release_dates?: Array<{ release_id?: number; date?: string }> };
  if (!Array.isArray(payload.release_dates)) throw new Error(`FRED gave no release dates for release ${releaseId}`);
  const dates = payload.release_dates.filter((row) => row.release_id === undefined || row.release_id === releaseId).map((row) => row.date ?? "").filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date));
  return [...new Set(dates)].sort();
}

/** The calendar after a run: this run's series, releases and failures over the previous file's; a success clears an old failure of the same key. */
export function mergeReleaseCalendar(previous: FredReleaseCalendar, run: { series: FredReleaseCalendar["series"]; releases: FredReleaseCalendar["releases"]; errors: FredReleaseCalendar["errors"]; at: string }): FredReleaseCalendar {
  const done = new Set([...Object.keys(run.series), ...Object.keys(run.releases).map((id) => `release ${id}`)]);
  const failed = new Set(run.errors.map((error) => error.key));
  return {
    schemaVersion: FRED_RELEASES_SCHEMA_VERSION,
    generatedAt: run.at,
    series: { ...previous.series, ...run.series },
    releases: { ...previous.releases, ...run.releases },
    errors: [...previous.errors.filter((error) => !done.has(error.key) && !failed.has(error.key)), ...run.errors].sort((a, b) => a.key.localeCompare(b.key)),
  };
}

/** "after": a period's value is published on the first release date after its last day (H.15's yields, CPI); "on": on or after it. */
export type ReleaseRule = "after" | "on";

export function releaseOn(dates: string[], periodEnd: string, rule: ReleaseRule): string | null {
  return dates.find((date) => (rule === "after" ? date > periodEnd : date >= periodEnd)) ?? null;
}

/** The last day of a period: the day itself for a daily series, the month's last day for a monthly one (periods are YYYY-MM-01). */
export function periodEnd(period: string, frequency: "daily" | "monthly"): string {
  if (frequency === "daily") return period;
  return new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0)).toISOString().slice(0, 10);
}

/**
 * How often each rule gave the day a period's value was first published, over the periods first published from
 * `since` on whose rule date is within the calendar (both inside its dates). The better rule is returned with its count.
 */
export function releaseRuleFit(dates: string[], firstPublished: Map<string, string>, frequency: "daily" | "monthly", since: string): { rule: ReleaseRule; matched: number; periods: number } {
  const fit = (rule: ReleaseRule) => {
    let matched = 0, periods = 0;
    for (const [period, published] of firstPublished) {
      if (published < since || !dates.length || published < dates[0]) continue;
      const predicted = releaseOn(dates, periodEnd(period, frequency), rule);
      if (!predicted) continue;
      periods++;
      if (predicted === published) matched++;
    }
    return { rule, matched, periods };
  };
  const after = fit("after"), on = fit("on");
  return on.matched > after.matched ? on : after;
}
