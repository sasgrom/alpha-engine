import { describe, expect, it } from "vitest";
import { buildDeskMacro, nextRelease, type MacroVintageRow } from "./desk-macro";
import { emptyReleaseCalendar, mergeReleaseCalendar, parseReleaseDates, parseSeriesRelease, releaseRuleFit } from "./fred-releases";

const row = (observationPeriod: string, value: number | null, availableAt: string, supersededAt: string | null = null): MacroVintageRow => ({ observationPeriod, value, availableAt, supersededAt });
const month = (index: number) => `${2024 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}-01`;
// CPI-like: each month's value first published on the 12th of the month after
const monthly = Array.from({ length: 30 }, (_, index) => row(month(index), 300 + index, `${month(index + 1).slice(0, 8)}12T00:00:00.000Z`));
const monthlyDates = [...Array.from({ length: 31 }, (_, index) => `${month(index + 1).slice(0, 8)}12`)];

describe("the next publication of a macro series", () => {
  it("dates a monthly series' next month by its release, where the release dates gave its past publications", () => {
    // the last value is June 2026's, published 2026-07-12; July's comes on the first release day after July
    const latest = monthly.at(-1)!;
    const release = nextRelease({ rows: monthly, latest, frequency: "monthly", release: { name: "Consumer Price Index", dates: monthlyDates }, builtAt: "2026-07-20T00:00:00Z" });
    expect(release).toEqual({ name: "Consumer Price Index", next: "2026-08-12", period: "2026-07-01", fit: { matched: 24, periods: 24 } });
    // the calendar does not reach the next month yet: no date
    expect(nextRelease({ rows: monthly, latest, frequency: "monthly", release: { name: "x", dates: monthlyDates.slice(0, -1) }, builtAt: "2026-07-20T00:00:00Z" }).next).toBeNull();
  });

  it("shows no date where the release days did not give the series' own publications", () => {
    const shifted = monthlyDates.map((date) => `${date.slice(0, 8)}15`);
    const release = nextRelease({ rows: monthly, latest: monthly.at(-1)!, frequency: "monthly", release: { name: "x", dates: shifted }, builtAt: "2026-07-20T00:00:00Z" });
    expect(release.next).toBeNull();
    expect(release.fit.matched).toBe(0);
  });

  it("gives a daily series the release day after the one that published its latest value", () => {
    // H.15-like: a day's yield is published the next release day
    const days = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08"];
    const rows = days.slice(0, -2).map((day, index) => row(day, 4 + index / 100, `${days[index + 1]}T00:00:00.000Z`));
    const dates = ["2026-11-27", ...days];
    expect(releaseRuleFit(dates, new Map(rows.map((item) => [item.observationPeriod, item.availableAt!.slice(0, 10)])), "daily", "2024-01-01")).toEqual({ rule: "after", matched: 5, periods: 5 });
    // five periods are too few to trust the calendar
    expect(nextRelease({ rows, latest: rows.at(-1)!, frequency: "daily", release: { name: "H.15", dates }, builtAt: "2026-12-05T00:00:00Z" }).next).toBeNull();
  });

  it("never gives a day already past: a value the calendar dated before the build and the archive lacks is late", () => {
    // ICE-like: a day's value is dated its own day; the 12-04 value is not in the archive when the card is built on 12-05
    const days: string[] = [];
    for (let at = Date.UTC(2026, 0, 5); days.length < 239; at += 86_400_000) {
      const day = new Date(at);
      if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6) days.push(day.toISOString().slice(0, 10));
    }
    const dates = [...days, "2026-12-04", "2026-12-07"];
    const rows = days.map((day, index) => row(day, 3 + index / 1000, `${day}T00:00:00.000Z`));
    expect(days.at(-1)).toBe("2026-12-03");
    const release = nextRelease({ rows, latest: rows.at(-1)!, frequency: "daily", release: { name: "ICE BofA Indices", dates }, builtAt: "2026-12-05T13:30:00Z" });
    expect(release.fit.matched).toBe(release.fit.periods);
    expect(release.next).toBe("2026-12-07");
    // a month whose release day (2026-07-12) is before the build and whose value is missing is late: no date, not July's day
    const late = nextRelease({ rows: monthly, latest: monthly.at(-2)!, frequency: "monthly", release: { name: "x", dates: monthlyDates }, builtAt: "2026-07-20T00:00:00Z" });
    expect(late.next).toBeNull();
  });

  it("puts the trend and the release on the card's file", () => {
    const daily = Array.from({ length: 400 }, (_, index) => {
      const day = new Date(Date.UTC(2025, 10, 1) + index * 86_400_000).toISOString().slice(0, 10);
      const next = new Date(Date.UTC(2025, 10, 2) + index * 86_400_000).toISOString().slice(0, 10);
      return row(day, 4 + index / 1000, `${next}T00:00:00.000Z`);
    });
    const calendar = { ...emptyReleaseCalendar(), series: { DGS10: { releaseId: 18, checkedAt: "" }, CPIAUCSL: { releaseId: 10, checkedAt: "" } }, releases: {
      18: { name: "H.15 Selected Interest Rates", link: null, from: "2024-12-01", dates: daily.map((item) => item.availableAt!.slice(0, 10)).concat("2026-12-07"), fetchedAt: "" },
      10: { name: "Consumer Price Index", link: null, from: "2024-01-01", dates: monthlyDates, fetchedAt: "" },
    } };
    const file = buildDeskMacro({ rowsBySeries: new Map([["DGS10", daily], ["CPIAUCSL", monthly]]), archiveGeneratedAt: "a", builtAt: "2026-12-05T00:00:00Z", releases: calendar });
    const [rate, prices] = file.series;
    // a year of the daily series, ending with its latest value
    expect(rate.trend).toHaveLength(366);
    expect(rate.trend!.at(-1)).toEqual(["2026-12-05", 4.399]);
    expect(rate.release).toMatchObject({ name: "H.15 Selected Interest Rates", next: "2026-12-07", period: null });
    // CPI: its change over a year, for the months that have a year-earlier month (two years of 30 months: 18)
    expect(prices.trend!.map(([date]) => date)).toEqual(Array.from({ length: 18 }, (_, index) => month(index + 12)));
    expect(prices.trend!.at(-1)![1]).toBeCloseTo(329 / 317 - 1, 6);
    // its release day after June (2026-08-12) is before the build: not shown
    expect(prices.release).toMatchObject({ name: "Consumer Price Index", next: null, period: null });
  });
});

describe("FRED's release calendar", () => {
  it("reads a series' release and a release's dates", () => {
    expect(parseSeriesRelease('{"releases":[{"id":10,"name":"Consumer Price Index","link":"http://www.bls.gov/cpi/"}]}', "CPIAUCSL")).toEqual({ id: 10, name: "Consumer Price Index", link: "http://www.bls.gov/cpi/" });
    expect(() => parseSeriesRelease('{"releases":[]}', "X")).toThrow("no release for X");
    expect(parseReleaseDates('{"release_dates":[{"release_id":10,"date":"2026-12-10"},{"release_id":10,"date":"2026-11-10"},{"release_id":10,"date":"2026-11-10"}]}', 10)).toEqual(["2026-11-10", "2026-12-10"]);
  });

  it("keeps the previous file's series and releases a run did not read, and clears a failure a later run read", () => {
    const previous = { ...emptyReleaseCalendar(), series: { UNRATE: { releaseId: 50, checkedAt: "old" } }, errors: [{ key: "CPIAUCSL", error: "HTTP 500", at: "old" }, { key: "VIXCLS", error: "HTTP 500", at: "old" }] };
    const merged = mergeReleaseCalendar(previous, { series: { CPIAUCSL: { releaseId: 10, checkedAt: "new" } }, releases: {}, errors: [{ key: "DGS10", error: "timeout", at: "new" }], at: "new" });
    expect(Object.keys(merged.series).sort()).toEqual(["CPIAUCSL", "UNRATE"]);
    expect(merged.errors.map((error) => error.key)).toEqual(["DGS10", "VIXCLS"]);
    expect(merged.generatedAt).toBe("new");
  });
});
