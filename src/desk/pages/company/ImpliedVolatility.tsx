/**
 * The company's implied volatility over time: the 30-day at-the-money reading of its options against the volatility the
 * stock delivered over the last 21 sessions, with where today's reading stands in its year (option standard o1,
 * carried forward from the nightly Schwab chains: scripts/build-option-history.mts). Option data: the owner and
 * NDA-accepted reviewers. Lines on a time axis (DoltHub's older readings come about three times a week).
 */
import { useMemo, useState, type PointerEvent } from "react";
import type { DeskOptionHistory } from "@contracts/desk-company";
import { trpc } from "@/providers/trpc";
import type { ChartPalette } from "../../charts/color";
import { linear, niceTicks, useWidth } from "../../charts/scale";
import { Card, Delta, Segmented, Shimmer } from "../../components";
import { useDesk } from "../../context";
import { fmtDate, fmtPct } from "../../format";
import { OptionChainDialog } from "./OptionChain";

type Range = "1y" | "3y" | "all";
const RANGE_DAYS: Record<Range, number | null> = { "1y": 366, "3y": 3 * 366, all: null };

/** Volatility points as "+3.2" (percentage points); "±0.0" when the change rounds to nothing. */
export const pts = (value: number | null) => {
  if (value === null) return "—";
  const tenths = Math.round(value * 1000);
  return `${tenths < 0 ? "−" : tenths > 0 ? "+" : "±"}${(Math.abs(tenths) / 10).toFixed(1)}`;
};

/** "high for its year", "low for its year" or "middle of its year", from the percentile of today's reading. */
export function standingText(percentile: number | null): string {
  if (percentile === null) return "";
  return percentile >= 0.8 ? "high for its year" : percentile <= 0.2 ? "low for its year" : "middle of its year";
}

function Stat({ label, value, detail }: { label: string; value: React.ReactNode; detail?: string }) {
  return (
    <div className="desk-stat">
      <span>{label}{detail && <span className="desk-muted" style={{ display: "block", fontSize: 11.5 }}>{detail}</span>}</span>
      <strong>{value}</strong>
    </div>
  );
}

const MARGIN = { top: 10, right: 56, bottom: 22, left: 44 };
const DAY = 86_400_000;
const dayOf = (date: string) => Date.parse(`${date}T00:00:00Z`) / DAY;

interface Point { date: string; iv: number | null; rv: number | null }

function VolatilityChart({ points, schwabFrom, palette, height = 300 }: { points: Point[]; schwabFrom: string | null; palette: ChartPalette; height?: number }) {
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const width = measured > 0 ? measured : 640;
  const layout = useMemo(() => {
    const values = points.flatMap((point) => [point.iv, point.rv]).filter((value): value is number => value !== null);
    const top = Math.max(...values, 0.1);
    const ticks = niceTicks(0, top, 4);
    // the axis reaches past the highest reading, so no line leaves the plot
    const step = ticks.length > 1 ? ticks[1] - ticks[0] : top;
    while (ticks[ticks.length - 1] < top) ticks.push(Number((ticks[ticks.length - 1] + step).toPrecision(12)));
    const x = linear([dayOf(points[0].date), dayOf(points[points.length - 1].date)], [MARGIN.left, width - MARGIN.right]);
    const y = linear([0, ticks[ticks.length - 1]], [height - MARGIN.bottom, MARGIN.top]);
    // a line breaks where a reading is missing for more than ten days (a gap in the archive)
    const path = (pick: (point: Point) => number | null) => {
      let d = "", previous: Point | null = null;
      for (const point of points) {
        const value = pick(point);
        if (value === null) continue;
        const jump = !previous || dayOf(point.date) - dayOf(previous.date) > 10;
        d += `${jump ? "M" : "L"}${x(dayOf(point.date)).toFixed(1)},${y(value).toFixed(1)}`;
        previous = point;
      }
      return d;
    };
    const years = [...new Set(points.map((point) => point.date.slice(0, 4)))].slice(1);
    return { ticks, x, y, iv: path((point) => point.iv), rv: path((point) => point.rv), years };
  }, [points, width, height]);
  const { ticks, x, y, iv, rv, years } = layout;
  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const pointer = (event.clientX - box.left) * (width / (box.width || width));
    const nearest = points.reduce((best, point, index) => (Math.abs(x(dayOf(point.date)) - pointer) < Math.abs(x(dayOf(points[best].date)) - pointer) ? index : best), 0);
    setHover(nearest);
  };
  const active = hover !== null ? points[hover] : null;
  const last = points[points.length - 1];
  const lastIv = [...points].reverse().find((point) => point.iv !== null)?.iv ?? null;
  const lastRv = [...points].reverse().find((point) => point.rv !== null)?.rv ?? null;
  // the two end labels never sit on top of each other
  const ivLabelY = lastIv === null ? 0 : y(lastIv), rvLabelY = lastRv === null ? 0 : y(lastRv);
  const apart = Math.abs(ivLabelY - rvLabelY) < 13 ? (ivLabelY <= rvLabelY ? [-7, 7] : [7, -7]) : [0, 0];
  const seam = schwabFrom && schwabFrom > points[0].date ? x(dayOf(schwabFrom)) : null;
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Implied volatility at 30 days against realized over 21 sessions, ${fmtDate(points[0].date, "medium")} to ${fmtDate(last.date, "medium")}`} onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ display: "block", touchAction: "pan-y" }}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? palette.axis : palette.grid} strokeWidth={1} />
            <text x={MARGIN.left - 8} y={y(tick) + 3.5} textAnchor="end" fontSize={10.5} fill={palette.muted} style={{ fontVariantNumeric: "tabular-nums" }}>{fmtPct(tick, 0, false)}</text>
          </g>
        ))}
        {years.map((year) => {
          const at = x(dayOf(`${year}-01-01`));
          return <text key={year} x={at} y={height - 6} textAnchor="middle" fontSize={10.5} fill={palette.muted}>{year}</text>;
        })}
        {seam !== null && (
          <g>
            <line x1={seam} x2={seam} y1={MARGIN.top} y2={height - MARGIN.bottom} stroke={palette.axis} strokeDasharray="3 3" strokeWidth={1} />
            <text x={seam - 4} y={MARGIN.top + 9} textAnchor="end" fontSize={10} fill={palette.muted}>Schwab chains →</text>
          </g>
        )}
        <path d={rv} fill="none" stroke={palette.muted} strokeWidth={1.5} strokeLinejoin="round" />
        <path d={iv} fill="none" stroke={palette.accent} strokeWidth={2} strokeLinejoin="round" />
        {lastIv !== null && <text x={width - MARGIN.right + 6} y={ivLabelY + 3.5 + apart[0]} fontSize={11} fontWeight={600} fill={palette.ink}>Implied</text>}
        {lastRv !== null && <text x={width - MARGIN.right + 6} y={rvLabelY + 3.5 + apart[1]} fontSize={11} fill={palette.muted}>Realized</text>}
        {active && (
          <g>
            <line x1={x(dayOf(active.date))} x2={x(dayOf(active.date))} y1={MARGIN.top} y2={height - MARGIN.bottom} stroke={palette.axis} strokeWidth={1} />
            {active.iv !== null && <circle cx={x(dayOf(active.date))} cy={y(active.iv)} r={4} fill={palette.accent} stroke={palette.surface} strokeWidth={2} />}
            {active.rv !== null && <circle cx={x(dayOf(active.date))} cy={y(active.rv)} r={4} fill={palette.muted} stroke={palette.surface} strokeWidth={2} />}
          </g>
        )}
      </svg>
      {active && hover !== null && (
        <span className="desk-tooltip" style={{ top: 4, minWidth: 190, ...(x(dayOf(active.date)) > width / 2 ? { right: `${((width - x(dayOf(active.date)) + 12) / width) * 100}%` } : { left: `${((x(dayOf(active.date)) + 12) / width) * 100}%` }) }}>
          <strong>{fmtDate(active.date, "medium")}</strong>
          <span className="row"><span>Implied, 30 days</span><span>{fmtPct(active.iv, 1, false)}</span></span>
          <span className="row"><span>Realized, 21 sessions</span><span>{fmtPct(active.rv, 1, false)}</span></span>
          {active.iv !== null && active.rv !== null && <span className="row"><span>Implied − realized</span><span>{pts(active.iv - active.rv)}</span></span>}
        </span>
      )}
    </div>
  );
}

export function seriesPoints(history: DeskOptionHistory, range: Range): Point[] {
  const days = RANGE_DAYS[range];
  const from = days === null ? "" : new Date(Date.parse(`${history.sessions[history.sessions.length - 1]}T00:00:00Z`) - days * DAY).toISOString().slice(0, 10);
  return history.sessions.map((date, index) => ({ date, iv: history.iv30[index], rv: history.rv21[index] })).filter((point) => point.date > from);
}

/** `chain`: offer the option chain here (the Options card offers it for the research companies). */
export function CompanyImpliedVolatility({ cik, ticker, chain = true }: { cik: number; ticker: string; chain?: boolean }) {
  const { palette, isPresentation } = useDesk();
  const [range, setRange] = useState<Range>("1y");
  const [chainOpen, setChainOpen] = useState(false);
  const query = trpc.desk.companyOptionHistory.useQuery({ cik }, { enabled: cik > 0 && isPresentation, staleTime: 30 * 60_000 });
  const history = query.data ?? null;
  const points = useMemo(() => (history ? seriesPoints(history, range) : []), [history, range]);
  if (!isPresentation) return null;
  if (query.isLoading) return <Card className="desk-span-12" title="Implied volatility"><Shimmer height={320} /></Card>;
  if (!history?.latest || points.length < 2) return null;
  const latest = history.latest;
  const standing = standingText(latest.percentile);
  return (
    <Card
      className="desk-span-12"
      title="Implied volatility"
      subtitle={`What the options price for the next 30 days, at the money, against what the stock delivered over the last 21 sessions · annualized · option standard ${history.standard.build} from DoltHub's chains (about three readings a week before 2025)${history.bridge ? `, DoltHub's chains read the desk's way ${fmtDate(history.bridge.from, "medium")} to ${fmtDate(history.bridge.through, "medium")}` : ""}${history.schwabFrom ? `, Schwab's evening chains from ${fmtDate(history.schwabFrom, "medium")}` : ""} · latest ${fmtDate(latest.session, "medium")}`}
      action={<Segmented label="Implied volatility range" options={[{ value: "1y", label: "1Y" }, { value: "3y", label: "3Y" }, { value: "all", label: "Since 2019" }]} value={range} onChange={setRange} />}
    >
      <div style={{ display: "grid", gridTemplateColumns: "minmax(290px, 360px) minmax(0, 1fr)", gap: "8px 28px", alignItems: "start" }} data-implied-volatility>
        <div>
          <div className="desk-stats" style={{ gridTemplateColumns: "1fr" }}>
            <Stat label="Implied, 30 days" value={<>{fmtPct(latest.iv30, 1, false)}{latest.iv30Before !== null ? <span className="desk-muted" style={{ fontWeight: 400, fontSize: 12 }}> · {pts(latest.iv30 - latest.iv30Before)} in five readings</span> : null}</>} />
            <Stat
              label="Place in its year's range"
              value={latest.rank === null || latest.low === null || latest.high === null ? "—" : fmtPct(latest.rank, 0, false)}
              detail={latest.low !== null && latest.high !== null ? `${fmtPct(latest.low, 1, false)} to ${fmtPct(latest.high, 1, false)} over ${latest.window} readings${standing ? ` · ${standing}` : ""}${latest.percentile !== null ? ` · above ${fmtPct(latest.percentile, 0, false)} of them` : ""}` : `fewer than 100 readings in the year (${latest.window})`}
            />
            <Stat label="Realized, 21 sessions" value={fmtPct(latest.rv21, 1, false)} />
            <Stat label="Implied − realized" value={latest.rv21 === null ? "—" : <Delta value={latest.iv30 - latest.rv21} digits={1} />} detail="above zero the options price more movement than the stock delivered" />
            <Stat label="Term: 30 · 60 · 91 days" value={<span style={{ whiteSpace: "nowrap" }}>{fmtPct(latest.iv30, 1, false)} · {fmtPct(latest.iv60, 1, false)} · {fmtPct(latest.iv91, 1, false)}</span>} detail={latest.termSlope === null ? undefined : latest.termSlope < 0 ? "falling: the near term is priced higher (an event or stress ahead)" : "rising: the usual shape"} />
            <Stat label="Skew, 25 delta" value={pts(latest.skew30)} detail="put minus call implied volatility at 30 days, in points" />
          </div>
          {chain && <button type="button" className="desk-button" style={{ marginTop: 12 }} onClick={() => setChainOpen(true)}>Open the option chain</button>}
          {chain && chainOpen && <OptionChainDialog ticker={ticker} onClose={() => setChainOpen(false)} />}
        </div>
        <div>
          <div className="desk-legend" style={{ marginBottom: 6 }}>
            <span><span className="desk-swatch" style={{ background: palette.accent }} />Implied, 30 days</span>
            <span><span className="desk-swatch" style={{ background: palette.muted }} />Realized, 21 sessions</span>
          </div>
          <VolatilityChart points={points} schwabFrom={history.schwabFrom} palette={palette} />
        </div>
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
        Implied volatility sizes the move the options price, not its direction. The DoltHub readings use the vendor's volatility, Schwab's its own; the change at the seam is checked in the standard (median 3%, the size of an ordinary day's change).
      </p>
    </Card>
  );
}
