/**
 * The data views behind a topic's "why" on the company outlook (design: docs/desk/COMPANY_OUTLOOK.md, section 14):
 * small displays of the data the topic's signals read, as it stands on the build day. The lab builds them
 * (src/outlook/topics.py); the page only draws them. One component per kind of view: a line, signed bars, odds, a
 * list, a small heat table, labelled figures, a plain table of written cells.
 */
import { useMemo, useState } from "react";
import type { OutlookTopicBars, OutlookTopicHeat, OutlookTopicLine, OutlookTopicUnit, OutlookTopicView } from "@contracts/company-outlook";
import { divergingColor, type ChartPalette } from "../../charts/color";
import { linear, useWidth } from "../../charts/scale";
import { fmtDate } from "../../format";

const time = (day: string) => Date.parse(`${day.slice(0, 10)}T00:00:00Z`);

/** A value in its unit: "pct" is a fraction shown as a percentage, "rate" is already in percent, "number" as it is
 * (two decimals under ten, one under a hundred, none above), "count" a whole number. */
export function unitText(value: number, unit: OutlookTopicUnit): string {
  if (unit === "count") return value.toFixed(0);
  if (unit === "pct") return `${(value * 100).toFixed(Math.abs(value) < 0.1 && value !== 0 ? 1 : 0)}%`;
  if (unit === "rate") return `${value.toFixed(2)}%`;
  const size = Math.abs(value);
  return size === 0 ? "0" : size >= 100 ? value.toFixed(0) : size >= 10 ? value.toFixed(1) : value.toFixed(2);
}

/** The side a list item's tag stands on, where it names one: the author's own label, or the direction a story was read in. */
const TAG_SIDE: Record<string, "up" | "down"> = { Bullish: "up", positive: "up", Bearish: "down", negative: "down" };

/** A moment as the page shows it: the day and the hour where the source gave one (UTC); a day alone carries its
 * year, since a list of days may run over many years. */
export function momentText(at: string): string {
  return at.length >= 16 ? `${fmtDate(at.slice(0, 10), "short")}, ${at.slice(11, 16)} UTC` : fmtDate(at.slice(0, 10));
}

const HEIGHT = 168;
const PAD = { left: 46, right: 58, top: 12, bottom: 22 };

/** The frame the line and the bars share: the time axis, the value axis, and the pointer's nearest point. */
function useFrame(points: [string, number][][], extra: number[], width: number) {
  return useMemo(() => {
    const all = points.flat();
    if (!all.length || width <= PAD.left + PAD.right) return null;
    const times = all.map(([date]) => time(date));
    const values = [...all.map(([, value]) => value), ...extra];
    const low = Math.min(...values), high = Math.max(...values);
    const pad = (high - low || Math.abs(high) || 1) * 0.08;
    const x = linear([Math.min(...times), Math.max(...times)], [PAD.left, width - PAD.right]);
    const y = linear([low - pad, high + pad], [HEIGHT - PAD.bottom, PAD.top]);
    return { x: (date: string) => x(time(date)), y, low, high, first: all.reduce((a, b) => (b[0] < a[0] ? b : a))[0], last: all.reduce((a, b) => (b[0] > a[0] ? b : a))[0] };
  }, [points, extra, width]);
}

function LineView({ view, palette }: { view: OutlookTopicLine; palette: ChartPalette }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const series = view.series;
  const extra = useMemo(() => (view.reference ? [view.reference.value] : []), [view.reference]);
  const lines = useMemo(() => series.map((row) => row.points), [series]);
  const frame = useFrame(lines, extra, width);
  const main = series[0]?.points ?? [];
  const inks = [palette.ink, palette.accent, palette.axis];
  const move = (event: React.MouseEvent<SVGSVGElement>) => {
    if (!frame || !main.length) return;
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left;
    let best = 0;
    for (let index = 1; index < main.length; index++) if (Math.abs(frame.x(main[index][0]) - px) < Math.abs(frame.x(main[best][0]) - px)) best = index;
    setHover(best);
  };
  const shown = hover !== null && main[hover] ? main[hover] : null;
  return (
    <div ref={ref} className="desk-chart desk-ol-view-chart" style={{ height: HEIGHT }} onMouseLeave={() => setHover(null)}>
      {frame && (
        <svg width={width} height={HEIGHT} role="img" aria-label={view.title} onMouseMove={move}>
          {[frame.low, frame.high].map((value) => (
            <g key={value}>
              <line x1={PAD.left} x2={width - PAD.right} y1={frame.y(value)} y2={frame.y(value)} stroke={palette.grid} strokeWidth={1} />
              <text className="desk-axis-text" x={PAD.left - 6} y={frame.y(value) + 3} textAnchor="end">{unitText(value, view.unit)}</text>
            </g>
          ))}
          {view.reference && (
            <g>
              <line x1={PAD.left} x2={width - PAD.right} y1={frame.y(view.reference.value)} y2={frame.y(view.reference.value)} stroke={palette.axis} strokeWidth={1} strokeDasharray="4 3" />
              <text className="desk-axis-text" x={width - PAD.right + 4} y={frame.y(view.reference.value) + 3}>{view.reference.label}</text>
            </g>
          )}
          {(view.marks ?? []).map((mark) => (
            <line key={mark.date} x1={frame.x(mark.date)} x2={frame.x(mark.date)} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke={palette.axis} strokeWidth={1} strokeDasharray="2 3">
              <title>{`${mark.label}, ${fmtDate(mark.date)}`}</title>
            </line>
          ))}
          {series.map((row, index) => row.points.length > 0 && (
            <g key={row.label}>
              <path d={row.points.map(([date, value], at) => `${at ? "L" : "M"}${frame.x(date).toFixed(1)},${frame.y(value).toFixed(1)}`).join("")} fill="none" stroke={inks[index % inks.length]} strokeWidth={1.6} strokeLinejoin="round" />
              <circle cx={frame.x(row.points[row.points.length - 1][0])} cy={frame.y(row.points[row.points.length - 1][1])} r={3} fill={inks[index % inks.length]} />
              {index === 0 && !shown && <text className="desk-ol-view-last" x={frame.x(row.points[row.points.length - 1][0]) + 6} y={frame.y(row.points[row.points.length - 1][1]) + 4}>{unitText(row.points[row.points.length - 1][1], view.unit)}</text>}
            </g>
          ))}
          <text className="desk-axis-text" x={PAD.left} y={HEIGHT - 5}>{fmtDate(frame.first)}</text>
          <text className="desk-axis-text" x={width - PAD.right} y={HEIGHT - 5} textAnchor="end">{fmtDate(frame.last)}</text>
          {shown && (
            <g pointerEvents="none">
              <line x1={frame.x(shown[0])} x2={frame.x(shown[0])} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke={palette.ink} strokeWidth={1} opacity={0.35} />
              <circle cx={frame.x(shown[0])} cy={frame.y(shown[1])} r={4} fill={palette.surface} stroke={palette.ink} strokeWidth={1.6} />
            </g>
          )}
        </svg>
      )}
      {frame && shown && (
        <div className="desk-tooltip" style={{ left: Math.min(Math.max(0, frame.x(shown[0]) - 70), Math.max(0, width - 170)), top: 4 }}>
          <strong>{fmtDate(shown[0])}</strong>
          <div className="row"><span>{series[0].label}</span><span>{unitText(shown[1], view.unit)}</span></div>
        </div>
      )}
    </div>
  );
}

function BarsView({ view, palette }: { view: OutlookTopicBars; palette: ChartPalette }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const lines = useMemo(() => [view.points], [view.points]);
  const zero = useMemo(() => [0], []);
  const frame = useFrame(lines, zero, width);
  // a bar a point, never so wide that a few points read as blocks
  const bar = frame && view.points.length ? Math.min(26, Math.max(1, ((width - PAD.left - PAD.right) / view.points.length) * 0.7)) : 0;
  return (
    <div ref={ref} className="desk-chart desk-ol-view-chart" style={{ height: HEIGHT }}>
      {frame && (
        <svg width={width} height={HEIGHT} role="img" aria-label={view.title}>
          {[frame.low, frame.high].filter((value) => value !== 0).map((value) => <text key={value} className="desk-axis-text" x={PAD.left - 6} y={frame.y(value) + 3} textAnchor="end">{unitText(value, view.unit)}</text>)}
          <line x1={PAD.left} x2={width - PAD.right} y1={frame.y(0)} y2={frame.y(0)} stroke={palette.axis} strokeWidth={1} />
          {view.points.map(([date, value]) => (
            <rect key={date} x={frame.x(date) - bar / 2} y={Math.min(frame.y(value), frame.y(0))} width={bar} height={Math.max(0.5, Math.abs(frame.y(value) - frame.y(0)))} fill={value >= 0 ? palette.pos : palette.neg}>
              <title>{`${fmtDate(date)}: ${unitText(value, view.unit)}`}</title>
            </rect>
          ))}
          <text className="desk-axis-text" x={PAD.left} y={HEIGHT - 5}>{fmtDate(frame.first)}</text>
          <text className="desk-axis-text" x={width - PAD.right} y={HEIGHT - 5} textAnchor="end">{fmtDate(frame.last)}</text>
        </svg>
      )}
    </div>
  );
}

function HeatView({ view, palette }: { view: OutlookTopicHeat; palette: ChartPalette }) {
  return (
    <div className="desk-ol-view-heat">
      <table>
        <thead><tr><th />{view.columns.map((column, index) => <th key={index}>{column}</th>)}</tr></thead>
        <tbody>
          {view.rows.map((row) => {
            // a row is coloured on its own scale where it carries one
            const limit = row.limit ?? view.limit;
            return (
              <tr key={row.label}>
                <th>{row.label}</th>
                {row.cells.map((value, index) => (
                  <td key={index} style={value === null ? undefined : { background: divergingColor(value, limit, palette) }} className={value !== null && Math.abs(value) > limit * 0.55 ? "strong" : undefined}>
                    {value === null ? "" : unitText(value, view.unit)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ViewBody({ view, palette }: { view: OutlookTopicView; palette: ChartPalette }) {
  if (view.kind === "line") {
    // more than one line: say which is which (the first is drawn in ink, the second in the accent colour)
    const inks = [palette.ink, palette.accent, palette.axis];
    return (
      <>
        <LineView view={view} palette={palette} />
        {view.series.length > 1 && (
          <ul className="desk-ol-view-legend">
            {view.series.map((row, index) => <li key={row.label}><i style={{ background: inks[index % inks.length] }} />{row.label}{row.points.length ? `: ${unitText(row.points[row.points.length - 1][1], view.unit)}` : ""}</li>)}
          </ul>
        )}
      </>
    );
  }
  if (view.kind === "bars") return <BarsView view={view} palette={palette} />;
  if (view.kind === "heat") return <HeatView view={view} palette={palette} />;
  if (view.kind === "table") {
    return (
      <div className="desk-ol-view-table">
        <table>
          <thead><tr><th />{view.columns.map((column, index) => <th key={index}>{column}</th>)}</tr></thead>
          <tbody>
            {view.rows.map((row, at) => (
              <tr key={at}>
                <th>{row.label}</th>
                {row.cells.map((cell, index) => <td key={index}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (view.kind === "odds") {
    return (
      <ul className="desk-ol-view-odds">
        {view.rows.map((row) => (
          <li key={row.label}><span>{row.label}</span><i><b style={{ width: `${Math.max(1, row.p * 100)}%` }} /></i><strong>{row.p > 0 && row.p < 0.01 ? "under 1%" : `${Math.round(row.p * 100)}%`}</strong></li>
        ))}
      </ul>
    );
  }
  if (view.kind === "list") {
    return (
      <ul className="desk-ol-view-list">
        {view.items.map((item, index) => (
          <li key={index}>
            <span className="desk-muted">{momentText(item.at)}</span>
            {item.tag && <em className={TAG_SIDE[item.tag]}>{item.tag}</em>}
            {item.url ? <a href={item.url} target="_blank" rel="noreferrer">{item.text}</a> : <span>{item.text}</span>}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <dl className="desk-ol-view-facts">
      {view.rows.map((row) => <div key={row.label}><dt>{row.label}</dt><dd><strong>{row.value}</strong>{row.note && <span className="desk-muted">{row.note}</span>}</dd></div>)}
    </dl>
  );
}

/** A table of more columns than this takes two places of the grid, so it is read without scrolling. */
const WIDE_COLUMNS = 9;
const WIDE_TABLE = 4;

/** A topic's views, side by side where the screen is wide. The kind is named with a prefix: a bare "table" is
 * Tailwind's display-table utility, which kept a table view from shrinking to its column. */
export function TopicViews({ views, palette }: { views: OutlookTopicView[]; palette: ChartPalette }) {
  return (
    <div className="desk-ol-views">
      {views.map((view) => (
        <figure key={`${view.kind}-${view.title}`} className={`desk-ol-view kind-${view.kind}${(view.kind === "heat" && view.columns.length > WIDE_COLUMNS) || (view.kind === "table" && view.columns.length > WIDE_TABLE) ? " wide" : ""}`}>
          <figcaption>{view.title}</figcaption>
          <ViewBody view={view} palette={palette} />
          {view.note && <p className="desk-muted">{view.note}</p>}
        </figure>
      ))}
    </div>
  );
}
