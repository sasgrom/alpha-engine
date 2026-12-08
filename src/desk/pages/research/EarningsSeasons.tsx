/**
 * The earnings seasons by sector: every release of the companies we hold, or of an index's members (the page's index
 * filter), grouped by the calendar quarter it reports on (scripts/build-earnings-history.mts, contracts DeskEarningsSeasons). Each sector's
 * usual move is set against its own median over every season in the file, so a loud season stands out.
 */
import { useMemo, useState } from "react";
import type { DeskEarningsGroup, DeskEarningsSeasonRow, DeskEarningsSeasons as SeasonsFile } from "@contracts/desk-company";
import { trpc } from "@/providers/trpc";
import { Card, Delta, Shimmer } from "../../components";
import { fmtDate, fmtPct } from "../../format";

/** A season's move to the next report is shown once this many of its reports, and at least half of them, have one. */
export const MIN_DRIFTS = 10;

/** "Q3 2026" for the season of the quarter ending 2026-09-30. */
export function seasonLabel(season: string): string {
  return `Q${Math.ceil(Number(season.slice(5, 7)) / 3)} ${season.slice(0, 4)}`;
}

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** A season's rows for a list; a file built before 2026-12-08 has no Russell 1000 list (it held "others"), so none. */
export function groupRows(season: SeasonsFile["seasons"][number], group: DeskEarningsGroup): DeskEarningsSeasonRow[] {
  return season.groups[group] ?? [];
}

/** Each sector's median usual move over every season of the group. */
export function typicalMoves(file: SeasonsFile, group: DeskEarningsGroup): Map<string, number> {
  const bySector = new Map<string, number[]>();
  for (const season of file.seasons) {
    for (const row of groupRows(season, group)) if (row.medianAbs !== null) bySector.set(row.sector, [...(bySector.get(row.sector) ?? []), row.medianAbs]);
  }
  return new Map([...bySector].map(([sector, values]) => [sector, median(values)!]));
}

function DriftCell({ row }: { row: DeskEarningsSeasonRow }) {
  if (row.drifts < MIN_DRIFTS || row.drifts < row.reports / 2) {
    return <span className="desk-muted" title="Most of these reports' next report has not come yet">{row.drifts ? `running · ${row.drifts.toLocaleString("en-US")} of ${row.reports.toLocaleString("en-US")} done` : "running"}</span>;
  }
  return <span><Delta value={row.medianDriftExcess} digits={1} /><span className="desk-muted" style={{ fontSize: 11.5 }}> · {row.drifts.toLocaleString("en-US")}</span></span>;
}

/** The seasons of the companies the page's index filter keeps. */
export function EarningsSeasons({ group }: { group: DeskEarningsGroup }) {
  const query = trpc.desk.earningsSeasons.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const [picked, setPicked] = useState<string | null>(null);
  const file = query.data ?? null;
  const typical = useMemo(() => (file ? typicalMoves(file, group) : new Map<string, number>()), [file, group]);
  if (query.isLoading) return <Card className="desk-span-12" title="Seasons by sector"><Shimmer height={320} /></Card>;
  if (!file || !file.seasons.length) return null;
  const season = file.seasons.find((item) => item.season === picked) ?? file.seasons[0];
  const rows = groupRows(season, group);
  const counted = group === "all" ? file.companies.all ?? file.companies.sp500 + (file.companies.others ?? 0) : file.companies[group];
  const list = group === "all" ? "companies we hold" : group === "sp500" ? "S&P 500 companies" : "Russell 1000 companies";
  return (
    <Card
      className="desk-span-12"
      flush
      title="Seasons by sector"
      subtitle={`Every earnings release of ${counted === undefined ? "the" : counted.toLocaleString("en-US")} ${list}, by the calendar quarter it reports on · reaction: the last close before the release to the first after it · usual move: the median size either way, against the sector's median over all ${file.seasons.length} seasons · beyond the market: less the S&P 500 (SPY) over the same closes · to the next report: from the reaction's end to the next report's eve`}
      action={(
        <div className="desk-controls" style={{ margin: 0 }}>
          <select className="desk-select" aria-label="Season" value={season.season} onChange={(event) => setPicked(event.target.value)}>
            {file.seasons.map((item) => <option key={item.season} value={item.season}>{seasonLabel(item.season)} season</option>)}
          </select>
        </div>
      )}
    >
      <div className="desk-muted" style={{ fontSize: 12.5, padding: "8px 20px 0" }}>
        {seasonLabel(season.season)} season: reports from {fmtDate(season.first, "medium")} to {fmtDate(season.last, "medium")}{season.season === file.seasons[0].season ? ` · closes to ${fmtDate(file.latestClose, "medium")}` : ""}
      </div>
      {!rows.length ? (
        <div className="desk-empty" style={{ padding: 20 }}>This file holds no seasons of the Russell 1000 list yet: it was built before the index lists. The nightly build adds them.</div>
      ) : (
      <div className="desk-table-wrap">
        <table className="desk-table" data-earnings-seasons>
          <thead>
            <tr>
              <th>Sector</th>
              <th className="num">Reports</th>
              <th className="num">Rose</th>
              <th className="num">Median reaction</th>
              <th className="num">Usual move</th>
              <th className="num">Usual, all seasons</th>
              <th className="num">Beyond the market</th>
              <th className="num">To the next report, beyond the market</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const usual = typical.get(row.sector) ?? null;
              const loud = usual !== null && row.medianAbs !== null && row.reports >= 20 && row.medianAbs > usual * 1.25;
              return (
                <tr key={row.sector} style={{ cursor: "default", fontWeight: row.sector === "All sectors" ? 600 : undefined }}>
                  <td>{row.sector}</td>
                  <td className="num">{row.reports.toLocaleString("en-US")}</td>
                  <td className="num desk-ink-2">{row.reports ? fmtPct(row.rose / row.reports, 0, false) : "—"}</td>
                  <td className="num"><Delta value={row.medianReaction} digits={1} /></td>
                  <td className="num" title={loud ? "More than a quarter above the sector's usual move" : undefined}>
                    {fmtPct(row.medianAbs, 1, false)}{loud ? <span className="desk-ink" style={{ fontWeight: 600 }}> ▲</span> : null}
                  </td>
                  <td className="num desk-ink-2">{fmtPct(usual, 1, false)}</td>
                  <td className="num"><Delta value={row.medianExcess} digits={1} /></td>
                  <td className="num"><DriftCell row={row} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      )}
      <p className="desk-muted" style={{ fontSize: 12, margin: 0, padding: "10px 20px 16px" }}>
        A description of the seasons, not a test. ▲ marks a usual move more than a quarter above the sector's own median (20 reports or more). Releases with no stored closes are left out.
      </p>
    </Card>
  );
}
