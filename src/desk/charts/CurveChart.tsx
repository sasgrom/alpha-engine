/**
 * The Treasury yield curve: yields by maturity, the maturities evenly spaced (1 month to 30 years would crowd the short
 * end on a scale of years), one 2px line per day with a marker on each maturity, and a tooltip with every day's yield at
 * the hovered maturity. Keyboard: focus the chart, then arrow keys.
 */
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { fmtDate, fmtNum } from "../format";
import type { ChartPalette } from "./color";
import { linear, niceTicks, useWidth } from "./scale";

export interface CurveLine {
  key: string;
  label: string;
  date: string;
  color: string;
  dashed?: boolean;
  yields: Array<number | null>;
}

const MARGIN = { top: 12, right: 14, bottom: 26, left: 44 };

export function CurveChart({ tenors, lines, height = 260, palette }: { tenors: string[]; lines: CurveLine[]; height?: number; palette: ChartPalette }) {
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const width = measured > 0 ? measured : 560;
  const layout = useMemo(() => {
    const values = lines.flatMap((line) => line.yields.filter((value): value is number => value !== null));
    if (!values.length || tenors.length < 2) return null;
    const low = Math.min(...values), high = Math.max(...values);
    const ticks = niceTicks(low, high, 4);
    const x = linear([0, tenors.length - 1], [MARGIN.left + 10, width - MARGIN.right - 10]);
    // the scale spans the data and the ticks: nice ticks fall inside the data's range, so the ends are the data's own
    const y = linear([Math.min(ticks[0], low), Math.max(ticks.at(-1)!, high)], [height - MARGIN.bottom, MARGIN.top]);
    const paths = lines.map((line) => {
      let path = "", pen = false;
      line.yields.forEach((value, index) => {
        if (value === null) { pen = false; return; }
        path += `${pen ? "L" : "M"}${x(index).toFixed(1)},${y(value).toFixed(1)}`;
        pen = true;
      });
      return path;
    });
    return { ticks, x, y, paths };
  }, [tenors, lines, width, height]);
  if (!layout) return <div className="desk-empty" style={{ padding: "18px 0" }}>No curve to draw.</div>;
  const { ticks, x, y, paths } = layout;
  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left) * (width / (box.width || width)) - MARGIN.left - 10) / (width - MARGIN.left - MARGIN.right - 20);
    setHover(Math.min(tenors.length - 1, Math.max(0, Math.round(at * (tenors.length - 1)))));
  };
  const onKey = (event: KeyboardEvent<SVGSVGElement>) => {
    const last = tenors.length - 1;
    const next = event.key === "ArrowLeft" ? Math.max(0, (hover ?? last) - 1) : event.key === "ArrowRight" ? Math.min(last, (hover ?? -1) + 1) : null;
    if (next === null) return;
    event.preventDefault();
    setHover(next);
  };
  const percent = (value: number | null) => (value === null ? "—" : `${fmtNum(value, 2)}%`);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Treasury yield curve: ${lines.map((line) => `${line.label} (${line.date})`).join(", ")}`} tabIndex={0} onKeyDown={onKey} onBlur={() => setHover(null)} onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ display: "block", touchAction: "pan-y", outline: "none" }}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke={palette.grid} strokeWidth={1} />
            <text x={MARGIN.left - 8} y={y(tick) + 3.5} textAnchor="end" fontSize={10.5} fill={palette.muted} style={{ fontVariantNumeric: "tabular-nums" }}>{`${fmtNum(tick, Number.isInteger(tick) ? 0 : Number.isInteger(tick * 10) ? 1 : 2)}%`}</text>
          </g>
        ))}
        {tenors.map((tenor, index) => <text key={tenor} x={x(index)} y={height - 7} textAnchor="middle" fontSize={10.5} fill={palette.muted}>{tenor}</text>)}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={MARGIN.top} y2={height - MARGIN.bottom} stroke={palette.axis} strokeWidth={1} />}
        {[...lines].reverse().map((line) => {
          const index = lines.indexOf(line);
          return (
            <g key={line.key} data-curve={line.key}>
              <path d={paths[index]} fill="none" stroke={line.color} strokeWidth={2} strokeDasharray={line.dashed ? "5 4" : undefined} strokeLinejoin="round" strokeLinecap="round" />
              {line.yields.map((value, at) => value !== null && <circle key={at} cx={x(at)} cy={y(value)} r={hover === at ? 5 : 3.5} fill={line.color} stroke={palette.surface} strokeWidth={2} />)}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <span className="desk-tooltip" style={{ top: 4, minWidth: 200, ...(x(hover) > width / 2 ? { right: `${((width - x(hover) + 12) / width) * 100}%` } : { left: `${((x(hover) + 12) / width) * 100}%` }) }}>
          <strong>{tenors[hover]} Treasury</strong>
          {lines.map((line) => (
            <span key={line.key} className="row"><span><span className="desk-swatch" style={{ background: line.color }} />{line.label}, {fmtDate(line.date, "short")}</span><span>{percent(line.yields[hover])}</span></span>
          ))}
        </span>
      )}
      <div className="desk-legend" style={{ marginTop: 6 }}>
        {lines.map((line) => <span key={line.key}><span className="desk-swatch" style={{ background: line.color }} />{line.label}, {fmtDate(line.date, "medium")}{line.dashed ? " (dashed)" : ""}</span>)}
      </div>
    </div>
  );
}
