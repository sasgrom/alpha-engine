/**
 * Lines over time on one axis: up to three series, 2px lines (a dashed one where the series asks for it), a hairline
 * grid, an optional zero line with the stretches below it shaded, year labels, and a crosshair with every series'
 * value on the hovered week. Keyboard: focus the chart, then arrow keys, Home and End.
 */
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { fmtDate } from "../format";
import type { ChartPalette } from "./color";
import { linear, niceTicks, useWidth } from "./scale";

export interface LineSeries {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  points: Array<[string, number]>;
}

const MARGIN = { top: 10, right: 12, bottom: 24, left: 44 };
const DAY_MS = 86_400_000;

/** The series' value on the last point at or before `time`, no more than ten days before it. */
function valueAt(points: Array<[string, number]>, times: number[], time: number): [string, number] | null {
  let low = 0, high = times.length - 1, found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (times[mid] <= time) { found = mid; low = mid + 1; } else high = mid - 1;
  }
  return found >= 0 && time - times[found] <= 10 * DAY_MS ? points[found] : null;
}

export function LinesChart({ series, format, axisFormat = format, height = 220, palette, zero = false, shade = null, label }: {
  series: LineSeries[];
  /** The value as the tooltip shows it. */
  format: (value: number) => string;
  /** The value as the axis shows it. */
  axisFormat?: (value: number) => string;
  height?: number;
  palette: ChartPalette;
  /** Draw the zero line. */
  zero?: boolean;
  /** The key of a series whose stretches below zero are shaded. */
  shade?: string | null;
  label: string;
}) {
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const width = measured > 0 ? measured : 520;
  const drawn = series.filter((line) => line.points.length > 1);
  const layout = useMemo(() => {
    if (!drawn.length) return null;
    const times = drawn.map((line) => line.points.map(([date]) => Date.parse(date)));
    const start = Math.min(...times.map((list) => list[0])), end = Math.max(...times.map((list) => list.at(-1)!));
    const values = drawn.flatMap((line) => line.points.map(([, value]) => value));
    const low = Math.min(...values, ...(zero ? [0] : [])), high = Math.max(...values, ...(zero ? [0] : []));
    const ticks = niceTicks(low, high, 4);
    const x = linear([start, end], [MARGIN.left, width - MARGIN.right]);
    // the scale spans the data and the ticks: nice ticks fall inside the data's range, so the ends are the data's own
    const y = linear([Math.min(ticks[0], low), Math.max(ticks.at(-1)!, high)], [height - MARGIN.bottom, MARGIN.top]);
    const paths = drawn.map((line, index) => line.points.map(([, value], at) => `${at ? "L" : "M"}${x(times[index][at]).toFixed(1)},${y(value).toFixed(1)}`).join(""));
    const firstYear = new Date(start).getUTCFullYear(), lastYear = new Date(end).getUTCFullYear();
    const yearStep = Math.max(1, Math.ceil((lastYear - firstYear + 1) / Math.max(2, Math.floor((width - MARGIN.left - MARGIN.right) / 70))));
    const years: number[] = [];
    for (let year = firstYear + 1; year <= lastYear; year++) if ((year - firstYear - 1) % yearStep === 0) years.push(year);
    // stretches of the shaded series below zero, as [from, to] times
    const below: Array<[number, number]> = [];
    const shaded = shade ? drawn.findIndex((line) => line.key === shade) : -1;
    if (shaded >= 0) {
      const points = drawn[shaded].points, list = times[shaded];
      let open: number | null = null;
      points.forEach(([, value], at) => {
        if (value < 0 && open === null) open = list[at];
        if (value >= 0 && open !== null) { below.push([open, list[at]]); open = null; }
      });
      if (open !== null) below.push([open, list.at(-1)!]);
    }
    return { times, start, end, ticks, x, y, paths, years, below, lead: times[0] };
  }, [drawn, width, height, zero, shade]);
  if (!layout) return <div className="desk-empty" style={{ padding: "18px 0" }}>Not enough values to chart.</div>;
  const { times, ticks, x, y, paths, years, below, lead } = layout;
  const leadPoints = drawn[0].points;
  const pick = (clientX: number, box: DOMRect) => {
    const time = layout.start + (((clientX - box.left) * (width / (box.width || width)) - MARGIN.left) / (width - MARGIN.left - MARGIN.right)) * (layout.end - layout.start);
    let best = 0;
    for (let index = 0; index < lead.length; index++) if (Math.abs(lead[index] - time) < Math.abs(lead[best] - time)) best = index;
    return best;
  };
  const onMove = (event: PointerEvent<SVGSVGElement>) => setHover(pick(event.clientX, event.currentTarget.getBoundingClientRect()));
  const onKey = (event: KeyboardEvent<SVGSVGElement>) => {
    const last = leadPoints.length - 1;
    const next = event.key === "ArrowLeft" ? Math.max(0, (hover ?? last) - 1) : event.key === "ArrowRight" ? Math.min(last, (hover ?? 0) + 1) : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (next === null) return;
    event.preventDefault();
    setHover(next);
  };
  const time = hover !== null ? lead[hover] : null;
  const rows = time !== null ? drawn.map((line, index) => ({ line, at: valueAt(line.points, times[index], time) })) : [];
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} tabIndex={0} onKeyDown={onKey} onBlur={() => setHover(null)} onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ display: "block", touchAction: "pan-y", outline: "none" }}>
        {below.map(([from, to]) => (
          <rect key={from} data-below-zero={new Date(from).toISOString().slice(0, 10)} x={x(from)} width={Math.max(1, x(to) - x(from))} y={MARGIN.top} height={height - MARGIN.top - MARGIN.bottom} fill={palette.neg} opacity={0.1} />
        ))}
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke={zero && tick === 0 ? palette.axis : palette.grid} strokeWidth={1} />
            <text x={MARGIN.left - 8} y={y(tick) + 3.5} textAnchor="end" fontSize={10.5} fill={palette.muted} style={{ fontVariantNumeric: "tabular-nums" }}>{axisFormat(tick)}</text>
          </g>
        ))}
        {years.map((year) => {
          const at = x(Date.UTC(year, 0, 1));
          return <text key={year} x={at} y={height - 6} textAnchor="middle" fontSize={10.5} fill={palette.muted}>{year}</text>;
        })}
        {paths.map((path, index) => (
          <path key={drawn[index].key} d={path} fill="none" stroke={drawn[index].color} strokeWidth={2} strokeDasharray={drawn[index].dashed ? "5 4" : undefined} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {time !== null && (
          <g>
            <line x1={x(time)} x2={x(time)} y1={MARGIN.top} y2={height - MARGIN.bottom} stroke={palette.axis} strokeWidth={1} />
            {rows.map(({ line, at }) => at && <circle key={line.key} cx={x(Date.parse(at[0]))} cy={y(at[1])} r={4} fill={line.color} stroke={palette.surface} strokeWidth={2} />)}
          </g>
        )}
      </svg>
      {time !== null && (
        <span className="desk-tooltip" style={{ top: 4, minWidth: 190, ...(x(time) > width / 2 ? { right: `${((width - x(time) + 12) / width) * 100}%` } : { left: `${((x(time) + 12) / width) * 100}%` }) }}>
          <strong>{fmtDate(leadPoints[hover!][0], "medium")}</strong>
          {rows.map(({ line, at }) => (
            <span key={line.key} className="row"><span><span className="desk-swatch" style={{ background: line.color }} />{line.label}</span><span>{at ? format(at[1]) : "—"}</span></span>
          ))}
        </span>
      )}
      {drawn.length > 1 && (
        <div className="desk-legend" style={{ marginTop: 6 }}>
          {drawn.map((line) => <span key={line.key}><span className="desk-swatch" style={{ background: line.color }} />{line.label}{line.dashed ? " (dashed)" : ""}</span>)}
        </div>
      )}
    </div>
  );
}
