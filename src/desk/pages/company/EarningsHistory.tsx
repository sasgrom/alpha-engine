/**
 * The company's record at its earnings reports: every release's first reaction and what the stock did against the
 * market until the eve of the next report (scripts/build-earnings-history.mts, contracts DeskCompanyEarningsHistory).
 * Two panels share the reports along the bottom: the reaction, and the move to the next report beyond the market's.
 * The last report's move is still running and drawn faint. Every figure is also in the table view. For the owner and
 * NDA-accepted reviewers each report also carries the analysts' consensus before it (the router leaves it out for
 * other readers).
 */
import { useMemo, useState, type PointerEvent } from "react";
import type { DeskEarningsConsensus, DeskEarningsReaction } from "@contracts/desk-company";
import { trpc } from "@/providers/trpc";
import type { ChartPalette } from "../../charts/color";
import { linear, niceTicks, useWidth } from "../../charts/scale";
import { Card, Delta, Segmented, Shimmer } from "../../components";
import { useDesk } from "../../context";
import { REPORT_SESSION } from "../../data";
import { fmtDate, fmtNum, fmtPct } from "../../format";

type View = "chart" | "table";

const excess = (value: number | null, market: number | null) => (value === null || market === null ? null : value - market);

const SOURCE = { yahoo: "Yahoo", alpha_vantage: "Alpha Vantage" } as const;

/** The reported EPS less the consensus, in dollars a share: "+$0.14", "−$0.03", or "in line" within half a cent. */
export function surpriseText(pair: Pick<DeskEarningsConsensus, "reported" | "consensus">): string {
  const difference = pair.reported - pair.consensus;
  if (Math.abs(difference) < 0.005) return "in line";
  return `${difference > 0 ? "+" : "\u2212"}$${fmtNum(Math.abs(difference))}`;
}

/** Where the pair comes from and on which definition (rule consensus_pair). */
export function consensusNote(pair: DeskEarningsConsensus): string {
  const other = pair.otherConsensus !== null ? `; ${pair.source === "yahoo" ? "Alpha Vantage" : "Yahoo"} held ${fmtNum(pair.otherConsensus)}` : "";
  if (pair.basis) return `Consensus ${fmtNum(pair.consensus)} (${SOURCE[pair.source]}) against the release's ${pair.basis === "adjusted" ? "adjusted" : "GAAP"} EPS of ${fmtNum(pair.reported)}${other}`;
  return `${SOURCE[pair.source]}'s own figures: ${fmtNum(pair.reported)} reported against ${fmtNum(pair.consensus)} expected, on its own definition${pair.releaseEps !== null ? ` (the release printed ${fmtNum(pair.releaseEps)})` : ""}`;
}

/** "after the close", or how the window was taken when the release time is not known. */
export function sessionText(row: Pick<DeskEarningsReaction, "session" | "timed">): string {
  if (row.timed && row.session) return REPORT_SESSION[row.session];
  return "time not known: two sessions around the report day";
}

function Stat({ label, value, detail }: { label: string; value: React.ReactNode; detail?: string }) {
  return (
    <div className="desk-stat">
      <span>{label}{detail && <span className="desk-muted" style={{ display: "block", fontSize: 11.5 }}>{detail}</span>}</span>
      <strong>{value}</strong>
    </div>
  );
}

const PANEL = { reaction: 150, drift: 110, gap: 40, consensus: 44 };
const MARGIN = { top: 20, right: 8, bottom: 22 };
const DAY = 86_400_000;
const dayOf = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY;

/** Gridlines on round steps that reach past every bar, so each bar ends inside a labelled band. */
function panelScale(values: number[], top: number, height: number) {
  const low = Math.min(0, ...values), high = Math.max(0, ...values);
  const ticks = niceTicks(low, high, 3);
  const step = ticks.length > 1 ? ticks[1] - ticks[0] : Math.max(Math.abs(low), Math.abs(high), 0.01);
  while (ticks[0] > low + 1e-9) ticks.unshift(ticks[0] - step);
  while (ticks[ticks.length - 1] < high - 1e-9) ticks.push(ticks[ticks.length - 1] + step);
  return { ticks, y: linear([ticks[0], ticks[ticks.length - 1]], [top + height, top]) };
}

/**
 * Reports oldest to newest on a time axis (a missing report leaves a gap): the reaction above, the move to the next
 * report beyond the market's below, and between them, when the reader sees the consensus, a mark for each report that
 * beat it or missed it.
 */
function HistoryChart({ rows, palette }: { rows: DeskEarningsReaction[]; palette: ChartPalette }) {
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const width = measured > 0 ? measured : 720;
  const strip = rows.some((row) => row.consensus) ? PANEL.consensus : 0;
  const height = MARGIN.top + PANEL.reaction + PANEL.gap + strip + PANEL.drift + MARGIN.bottom;
  const layout = useMemo(() => {
    const reactions = rows.map((row) => row.reaction);
    const drifts = rows.map((row) => excess(row.drift, row.driftMarket)).filter((value): value is number => value !== null);
    const top = panelScale(reactions, MARGIN.top, PANEL.reaction);
    const bottom = panelScale(drifts.length ? drifts : [0], MARGIN.top + PANEL.reaction + PANEL.gap + strip, PANEL.drift);
    const left = 48;
    const plotW = width - left - MARGIN.right;
    // half a quarter of room on either side, so the first and last bars sit inside the plot
    const from = dayOf(rows[0].date) - 45, to = dayOf(rows[rows.length - 1].date) + 45;
    const x = linear([from, to], [left, left + plotW]);
    const quarter = (plotW * 91) / Math.max(91, to - from);
    const firstYear = Number(rows[0].date.slice(0, 4)) + 1, lastYear = Number(rows[rows.length - 1].date.slice(0, 4));
    const years = Array.from({ length: Math.max(0, lastYear - firstYear + 1) }, (_, index) => firstYear + index);
    // bars narrow enough that two releases close together (a preliminary release, then the report) do not overlap
    const closest = rows.slice(1).reduce((gap, row, index) => Math.min(gap, x(dayOf(row.date)) - x(dayOf(rows[index].date))), Infinity);
    const bar = Math.max(3, Math.min(22, quarter * 0.6, closest * 0.8));
    // the first, partial year is named at the left edge when its label fits before the next one
    const opening = x(dayOf(`${firstYear}-01-01`)) - left >= 48 ? firstYear - 1 : null;
    return { top, bottom, left, plotW, x, quarter, years, bar, opening };
  }, [rows, width, strip]);
  const { top, bottom, left, plotW, x, quarter, years, bar, opening } = layout;
  const center = (index: number) => x(dayOf(rows[index].date));
  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const pointer = (event.clientX - box.left) * (width / (box.width || width));
    const nearest = rows.reduce((best, _, index) => (Math.abs(center(index) - pointer) < Math.abs(center(best) - pointer) ? index : best), 0);
    setHover(Math.abs(center(nearest) - pointer) <= Math.max(bar, quarter / 2) ? nearest : null);
  };
  const active = hover !== null ? rows[hover] : null;
  const rect = (key: string, index: number, value: number, y: (value: number) => number, faint: boolean) => {
    const y0 = y(0);
    const size = Math.max(1, Math.abs(y(value) - y0));
    return (
      <rect
        key={key}
        x={center(index) - bar / 2}
        y={Math.min(y(value), y0)}
        width={bar}
        height={size}
        rx={Math.min(3, bar / 2, size / 2)}
        fill={value >= 0 ? palette.pos : palette.neg}
        opacity={(faint ? 0.4 : 1) * (hover === null || hover === index ? 1 : 0.55)}
      />
    );
  };
  const axis = (scale: { ticks: number[]; y: (value: number) => number }) => scale.ticks.map((tick) => (
    <g key={tick}>
      <line x1={left} x2={left + plotW} y1={scale.y(tick)} y2={scale.y(tick)} stroke={tick === 0 ? palette.axis : palette.grid} strokeWidth={1} />
      <text x={left - 8} y={scale.y(tick) + 3.5} textAnchor="end" fontSize={10.5} fill={palette.muted} style={{ fontVariantNumeric: "tabular-nums" }}>{fmtPct(tick, 0, tick !== 0)}</text>
    </g>
  ));
  const driftTop = MARGIN.top + PANEL.reaction + PANEL.gap + strip;
  // the consensus strip: a filled mark for a beat, an open one for a miss, a dash for a report in line
  const stripY = MARGIN.top + PANEL.reaction + PANEL.gap + 6;
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`First reaction and the move to the next report, ${rows.length} reports`} onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ display: "block", touchAction: "pan-y" }}>
        <text x={left} y={MARGIN.top - 9} fontSize={11.5} fontWeight={600} fill={palette.ink}>First reaction</text>
        {axis(top)}
        {rows.map((row, index) => rect(`r${row.date}`, index, row.reaction, top.y, false))}
        {strip > 0 && (
          <g aria-label="Against the analysts' consensus">
            <text x={left} y={stripY - 9} fontSize={11.5} fontWeight={600} fill={palette.ink}>Against the consensus</text>
            {rows.map((row, index) => {
              if (!row.consensus) return null;
              const outcome = row.consensus.reported - row.consensus.consensus;
              const opacity = hover === null || hover === index ? 1 : 0.55;
              if (Math.abs(outcome) < 0.005) return <line key={`c${row.date}`} x1={center(index) - 4} x2={center(index) + 4} y1={stripY + 6} y2={stripY + 6} stroke={palette.muted} strokeWidth={2} opacity={opacity} />;
              return outcome > 0
                ? <circle key={`c${row.date}`} cx={center(index)} cy={stripY + 6} r={4.5} fill={palette.pos} opacity={opacity} />
                : <circle key={`c${row.date}`} cx={center(index)} cy={stripY + 6} r={4} fill={palette.surface} stroke={palette.neg} strokeWidth={2} opacity={opacity} />;
            })}
          </g>
        )}
        <text x={left} y={driftTop - 9} fontSize={11.5} fontWeight={600} fill={palette.ink}>Then to the next report, beyond the market</text>
        {axis(bottom)}
        {rows.map((row, index) => {
          const value = excess(row.drift, row.driftMarket);
          return value === null ? null : rect(`d${row.date}`, index, value, bottom.y, !row.driftComplete);
        })}
        {opening !== null && <text x={left} y={height - 6} fontSize={10.5} fill={palette.muted}>{opening}</text>}
        {years.map((year) => {
          const at = x(dayOf(`${year}-01-01`));
          return (
            <g key={year}>
              <line x1={at} x2={at} y1={height - MARGIN.bottom} y2={height - MARGIN.bottom + 4} stroke={palette.axis} strokeWidth={1} />
              <text x={at} y={height - 6} textAnchor="middle" fontSize={10.5} fill={palette.muted}>{year}</text>
            </g>
          );
        })}
      </svg>
      {active && hover !== null && (
        <span className="desk-tooltip" style={{ top: 4, minWidth: 230, ...(center(hover) > width / 2 ? { right: `${((width - center(hover) + bar) / width) * 100}%` } : { left: `${((center(hover) + bar) / width) * 100}%` }) }}>
          <strong>{fmtDate(active.date, "medium")}</strong>
          {sessionText(active)}
          {active.consensus && (
            <>
              <span className="row"><span>EPS against the consensus</span><span>{fmtNum(active.consensus.reported)} vs {fmtNum(active.consensus.consensus)}</span></span>
              <span className="row"><span>Surprise</span><span>{surpriseText(active.consensus)}</span></span>
            </>
          )}
          <span className="row"><span>Reaction</span><span>{fmtPct(active.reaction, 1)}</span></span>
          <span className="row"><span>Market, same closes</span><span>{fmtPct(active.market, 1)}</span></span>
          {active.drift !== null ? (
            <>
              <span className="row"><span>{active.driftComplete ? "To the next report's eve" : "Since, still running"}</span><span>{fmtPct(active.drift, 1)}</span></span>
              <span className="row"><span>Market, same closes</span><span>{fmtPct(active.driftMarket, 1)}</span></span>
              <span className="row"><span>Beyond the market</span><span>{fmtPct(excess(active.drift, active.driftMarket), 1)}</span></span>
              <span className="row"><span>Sessions</span><span>{active.driftSessions}</span></span>
            </>
          ) : <span className="row"><span>To the next report</span><span>—</span></span>}
        </span>
      )}
    </div>
  );
}

function HistoryTable({ rows }: { rows: DeskEarningsReaction[] }) {
  const consensus = rows.some((row) => row.consensus);
  return (
    <div className="desk-table-wrap scroll" style={{ maxHeight: 420 }}>
      <table className="desk-table" style={{ fontSize: 12.5 }}>
        <thead>
          <tr>
            <th style={{ position: "static" }}>Report</th>
            <th style={{ position: "static" }}>Released</th>
            {consensus && <th className="num" style={{ position: "static" }}>EPS vs consensus</th>}
            {consensus && <th className="num" style={{ position: "static" }}>Surprise</th>}
            <th className="num" style={{ position: "static" }}>Reaction</th>
            <th className="num" style={{ position: "static" }}>Market</th>
            <th className="num" style={{ position: "static" }}>To the next report</th>
            <th className="num" style={{ position: "static" }}>Market</th>
            <th className="num" style={{ position: "static" }}>Beyond the market</th>
            <th className="num" style={{ position: "static" }}>Sessions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.date} style={{ cursor: "default" }}>
              <td>{fmtDate(row.date, "medium")}</td>
              <td className="desk-ink-2">{row.timed && row.session ? REPORT_SESSION[row.session] : "time not known ²"}</td>
              {consensus && (
                row.consensus ? (
                  <>
                    <td className="num desk-ink-2" title={consensusNote(row.consensus)}>{fmtNum(row.consensus.reported)} vs {fmtNum(row.consensus.consensus)}{row.consensus.basis ? null : " ³"}</td>
                    <td className={`num desk-num desk-${row.consensus.reported - row.consensus.consensus >= 0.005 ? "up" : row.consensus.reported - row.consensus.consensus <= -0.005 ? "down" : "flat"}`}>{surpriseText(row.consensus)}</td>
                  </>
                ) : <><td className="num desk-muted">—</td><td className="num desk-muted">—</td></>
              )}
              <td className="num"><Delta value={row.reaction} digits={1} /></td>
              <td className="num desk-ink-2">{fmtPct(row.market, 1)}</td>
              <td className="num">{row.drift === null ? "—" : <><Delta value={row.drift} digits={1} />{row.driftComplete ? null : <span className="desk-muted" title="The next report has not come yet: the move runs to the latest close"> running</span>}</>}</td>
              <td className="num desk-ink-2">{fmtPct(row.driftMarket, 1)}</td>
              <td className="num"><Delta value={excess(row.drift, row.driftMarket)} digits={1} /></td>
              <td className="num desk-ink-2">{row.driftSessions ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CompanyEarningsHistory({ cik }: { cik: number }) {
  const { palette } = useDesk();
  const [view, setView] = useState<View>("chart");
  const query = trpc.desk.companyEarningsHistory.useQuery({ cik }, { enabled: cik > 0, staleTime: 30 * 60_000 });
  const oldestFirst = useMemo(() => [...(query.data?.reactions ?? [])].reverse(), [query.data]);
  if (query.isLoading) return <Card className="desk-span-12" title="Earnings history"><Shimmer height={260} /></Card>;
  const history = query.data;
  if (!history || history.reactions.length < 2) return null;
  const { summary } = history;
  const after = (side: { reports: number; median: number | null }) => (side.reports ? <><Delta value={side.median} digits={1} /> <span className="desk-muted" style={{ fontWeight: 400, fontSize: 12 }}>median of {side.reports}</span></> : "—");
  const record = summary.consensus ?? null;
  return (
    <Card
      className="desk-span-12"
      title="Earnings history"
      subtitle={`Every earnings release since ${fmtDate(summary.since, "medium")}: the first reaction (the last close before the release to the first after it, by the SEC's acceptance time), then the move to the eve of the next report against the S&P 500 (SPY) over the same closes · stored daily closes, adjusted for splits and dividends`}
      action={<Segmented label="Earnings history view" options={[{ value: "chart", label: "Chart" }, { value: "table", label: "Table" }]} value={view} onChange={setView} />}
    >
      <div style={{ display: "grid", gridTemplateColumns: "minmax(250px, 320px) minmax(0, 1fr)", gap: "8px 28px", alignItems: "start" }} data-earnings-history>
        <div className="desk-stats" style={{ gridTemplateColumns: "1fr" }}>
          <Stat label="Reports measured" value={String(summary.reports)} />
          <Stat label="Usual move" value={fmtPct(summary.medianAbs, 1, false)} detail="median size of the first reaction, either way" />
          <Stat label="Rose on the report" value={`${summary.rose} of ${summary.reports}`} />
          <Stat label="Reaction beyond the market" value={<Delta value={summary.medianExcess} digits={1} />} detail="median" />
          <Stat label="After a rise, to the next report" value={after(summary.afterRise)} detail="beyond the market" />
          <Stat label="After a fall, to the next report" value={after(summary.afterFall)} detail="beyond the market" />
          {record && <Stat label="Beat the consensus" value={`${record.beat} of ${record.reports}`} detail={`missed ${record.missed}${record.reports - record.beat - record.missed ? `, in line ${record.reports - record.beat - record.missed}` : ""}`} />}
          {record && <Stat label="Reaction after a beat" value={after(record.afterBeat)} detail="the first reaction" />}
          {record && <Stat label="Reaction after a miss" value={after(record.afterMiss)} detail="the first reaction" />}
        </div>
        {view === "chart" ? <HistoryChart rows={oldestFirst} palette={palette} /> : <HistoryTable rows={history.reactions} />}
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
        A record, not a forecast: a company's past reactions say little about the next one. The latest report's move is still running and is drawn faint; it is left out of the medians. A release whose time is not known (filed during the session) is measured over the two sessions around the report day.
        {record && " The consensus is the analysts' EPS estimate before the report: Yahoo's (its last four quarters, kept since December 2026), else Alpha Vantage's (S&P 500 companies, back to 1996). It is set against the EPS the release printed where the source's own reported figure is that one (adjusted, else GAAP); ³ marks a source's own pair, on its definition (another basis, or before a later split)."}
      </p>
    </Card>
  );
}
