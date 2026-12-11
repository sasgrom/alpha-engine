/**
 * Analysts and the price, by sector (set-up al1, lab docs/findings-analyst-lag-2026-12-11.md; contracts DeskAnalystLag):
 * whether a share's move in the six months before a report predicts how the report lands against the analysts'
 * consensus, measured inside each sector and below it inside each industry, and how many quarters the sector's price
 * leads the consensus and the reported figure. Built on the consensus, so only the owner and NDA-accepted reviewers
 * receive the file.
 */
import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { DeskAnalystLag, DeskAnalystLagCorrelation, DeskAnalystLagLead, DeskAnalystLagSector } from "@contracts/desk-company";
import { trpc } from "@/providers/trpc";
import type { ChartPalette } from "../../charts/color";
import { LinesChart } from "../../charts/LinesChart";
import { linear, niceTicks, useWidth } from "../../charts/scale";
import { Card, Shimmer } from "../../components";
import { useDesk } from "../../context";
import { fmtDate, fmtNum, fmtPct } from "../../format";

/** An industry's figure is read only over this many quarters or more; fewer are shown as too few. */
export const MIN_INDUSTRY_QUARTERS = 20;

/** The quarter "2026-Q3" as its last day, for the time charts. */
export function quarterEnd(quarter: string): string {
  const year = quarter.slice(0, 4), n = Number(quarter.slice(-1));
  return `${year}-${String(3 * n).padStart(2, "0")}-${n === 1 || n === 4 ? "31" : "30"}`;
}

/** "0.12 · t 6.4", or a dash when the figure is missing. */
export function correlationText(value: DeskAnalystLagCorrelation): string {
  return value.mean === null ? "—" : `${fmtNum(value.mean, 3)}${value.t === null ? "" : ` · t ${fmtNum(value.t, 1)}`}`;
}

/** "2 quarters (1 to 3)": the lead and its bootstrap band; "no clear lead" without one. */
export function leadText(lead: DeskAnalystLagLead): string {
  if (lead.lead === null) return "no clear lead";
  const unit = Math.abs(lead.lead) === 1 ? "quarter" : "quarters";
  const band = lead.band ? (lead.band[0] === lead.band[1] ? "" : ` (${lead.band[0]} to ${lead.band[1]})`) : "";
  return `${lead.lead} ${unit}${band}`;
}

/** A lead whose band spans at least half the measured lags says little: the profile has no clear peak. */
export function leadIsClear(lead: DeskAnalystLagLead): boolean {
  if (lead.lead === null || !lead.band) return false;
  const lags = lead.profile.map((point) => point.k);
  return lead.band[1] - lead.band[0] < (Math.max(...lags) - Math.min(...lags)) / 2;
}

/** Sectors by their six-month figure, the highest first. */
export function sortSectors(sectors: DeskAnalystLagSector[]): DeskAnalystLagSector[] {
  return [...sectors].sort((a, b) => (b.test.x126.mean ?? -Infinity) - (a.test.x126.mean ?? -Infinity) || a.sector.localeCompare(b.sector));
}

/** A small bar from zero, on ±0.15, for the six-month figure. */
function CorrelationBar({ value, palette }: { value: number | null; palette: ChartPalette }) {
  if (value === null) return null;
  const limit = 0.15, half = 36;
  const length = (Math.min(limit, Math.abs(value)) / limit) * half;
  return (
    <svg width={half * 2} height={10} aria-hidden="true" style={{ verticalAlign: "middle", marginRight: 8 }}>
      <line x1={half} x2={half} y1={0} y2={10} stroke={palette.axis} strokeWidth={1} />
      <rect x={value >= 0 ? half + 1 : half - 1 - length} y={2} width={Math.max(1, length)} height={6} rx={2} fill={value >= 0 ? palette.pos : palette.neg} />
    </svg>
  );
}

const MARGIN = { top: 12, right: 16, bottom: 26, left: 40 };

/** The rank correlation of the sector's move k quarters before with the growth, for each k: the consensus and the reported figure. */
function LeadProfile({ sector, palette, height = 220 }: { sector: DeskAnalystLagSector; palette: ChartPalette; height?: number }) {
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const width = measured > 0 ? measured : 420;
  const lines = [
    { key: "consensus", label: "Consensus", color: palette.accent, lead: sector.lead.consensus },
    { key: "reported", label: "Reported", color: palette.muted, lead: sector.lead.reported },
  ];
  const lags = sector.lead.consensus.profile.map((point) => point.k);
  const x = linear([Math.min(...lags), Math.max(...lags)], [MARGIN.left, width - MARGIN.right]);
  const values = lines.flatMap((line) => line.lead.profile.map((point) => point.rho).filter((rho): rho is number => rho !== null));
  const ticks = niceTicks(Math.min(0, ...values), Math.max(0.2, ...values), 4);
  const y = linear([Math.min(ticks[0], ...values), Math.max(ticks.at(-1)!, ...values)], [height - MARGIN.bottom, MARGIN.top]);
  const path = (profile: DeskAnalystLagLead["profile"]) => {
    let out = "", open = false;
    for (const point of profile) {
      if (point.rho === null) { open = false; continue; }
      out += `${open ? "L" : "M"}${x(point.k).toFixed(1)},${y(point.rho).toFixed(1)}`;
      open = true;
    }
    return out;
  };
  const nearest = (clientX: number, box: DOMRect) => {
    const pointer = (clientX - box.left) * (width / (box.width || width));
    return lags.reduce((best, k) => (Math.abs(x(k) - pointer) < Math.abs(x(best) - pointer) ? k : best), lags[0]);
  };
  const onMove = (event: PointerEvent<SVGSVGElement>) => setHover(nearest(event.clientX, event.currentTarget.getBoundingClientRect()));
  const onKey = (event: KeyboardEvent<SVGSVGElement>) => {
    const at = hover ?? lags[0];
    const next = event.key === "ArrowLeft" ? Math.max(lags[0], at - 1) : event.key === "ArrowRight" ? Math.min(lags.at(-1)!, at + 1) : null;
    if (next === null) return;
    event.preventDefault();
    setHover(next);
  };
  const at = (lead: DeskAnalystLagLead, k: number) => lead.profile.find((point) => point.k === k) ?? null;
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" tabIndex={0} onKeyDown={onKey} onBlur={() => setHover(null)} onPointerMove={onMove} onPointerLeave={() => setHover(null)}
        aria-label={`${sector.sector}: rank correlation of the sector's twelve-month move k quarters earlier with the growth of the consensus and of the reported EPS, for k from ${lags[0]} to ${lags.at(-1)}`}
        style={{ display: "block", touchAction: "pan-y", outline: "none" }}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? palette.axis : palette.grid} strokeWidth={1} />
            <text x={MARGIN.left - 8} y={y(tick) + 3.5} textAnchor="end" fontSize={10.5} fill={palette.muted} style={{ fontVariantNumeric: "tabular-nums" }}>{fmtNum(tick, 2)}</text>
          </g>
        ))}
        {lags.map((k) => (
          <text key={k} x={x(k)} y={height - 8} textAnchor="middle" fontSize={10.5} fill={k === 0 ? palette.ink : palette.muted}>{k > 0 ? `+${k}` : k}</text>
        ))}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={MARGIN.top} y2={height - MARGIN.bottom} stroke={palette.axis} strokeWidth={1} />}
        {lines.map((line) => <path key={line.key} d={path(line.lead.profile)} fill="none" stroke={line.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
        {lines.map((line) => line.lead.profile.map((point) => point.rho === null ? null : (
          <circle key={`${line.key}${point.k}`} cx={x(point.k)} cy={y(point.rho)} r={point.k === line.lead.lead ? 5 : hover === point.k ? 4 : 2.5}
            fill={point.k === line.lead.lead ? line.color : hover === point.k ? line.color : palette.surface} stroke={point.k === line.lead.lead ? palette.surface : line.color} strokeWidth={point.k === line.lead.lead ? 2 : 1.5} />
        )))}
      </svg>
      {hover !== null && (
        <span className="desk-tooltip" style={{ top: 4, minWidth: 200, ...(x(hover) > width / 2 ? { right: `${((width - x(hover) + 12) / width) * 100}%` } : { left: `${((x(hover) + 12) / width) * 100}%` }) }}>
          <strong>{hover === 0 ? "The same quarter" : hover > 0 ? `The price ${hover} quarter${hover === 1 ? "" : "s"} earlier` : `The price ${-hover} quarter${hover === -1 ? "" : "s"} later`}</strong>
          {lines.map((line) => {
            const point = at(line.lead, hover);
            return <span key={line.key} className="row"><span><span className="desk-swatch" style={{ background: line.color }} />{line.label}</span><span>{point?.rho === null || !point ? "—" : `${fmtNum(point.rho, 2)} · ${point.pairs} quarters`}</span></span>;
          })}
        </span>
      )}
      <div className="desk-legend" style={{ marginTop: 6 }}>
        {lines.map((line) => <span key={line.key}><span className="desk-swatch" style={{ background: line.color }} />{line.label}: leads by {leadText(line.lead)}</span>)}
        <span className="desk-muted">larger dot: the lead · +k: the price k quarters before</span>
      </div>
    </div>
  );
}

function SectorDetail({ sector, palette }: { sector: DeskAnalystLagSector; palette: ChartPalette }) {
  const price = sector.series.filter((row) => row.price12 !== null).map((row) => [quarterEnd(row.quarter), row.price12!] as [string, number]);
  const consensus = sector.series.filter((row) => row.consensusGrowth !== null).map((row) => [quarterEnd(row.quarter), row.consensusGrowth!] as [string, number]);
  const reported = sector.series.filter((row) => row.reportedGrowth !== null).map((row) => [quarterEnd(row.quarter), row.reportedGrowth!] as [string, number]);
  return (
    <div style={{ padding: "4px 20px 16px" }} data-analyst-lag-detail={sector.sector}>
      <div className="desk-grid" style={{ gap: 16 }}>
        <div className="desk-span-5">
          <h3 style={{ margin: "8px 0 4px", fontSize: 14 }}>How far the price leads · {sector.sector}</h3>
          <p className="desk-muted" style={{ margin: "0 0 8px", fontSize: 12.5 }}>Rank correlation of the sector's median twelve-month move with the year-on-year growth of the consensus and of the reported EPS, the move taken k quarters before.</p>
          <LeadProfile sector={sector} palette={palette} />
        </div>
        <div className="desk-span-7">
          <h3 style={{ margin: "8px 0 4px", fontSize: 14 }}>The sector's twelve-month move</h3>
          <p className="desk-muted" style={{ margin: "0 0 4px", fontSize: 12.5 }}>Median total return of the sector's companies over the year to each quarter's end.</p>
          <LinesChart series={[{ key: "price", label: "Twelve-month move", color: palette.ink, points: price }]} format={(value) => fmtPct(value, 1)} axisFormat={(value) => fmtPct(value, 0)} height={150} palette={palette} zero label={`${sector.sector}: median twelve-month total return by quarter`} />
          <h3 style={{ margin: "12px 0 4px", fontSize: 14 }}>Growth of the consensus and of the reported EPS</h3>
          <p className="desk-muted" style={{ margin: "0 0 4px", fontSize: 12.5 }}>Median change from the same quarter a year before, over the price at that earlier report, by the quarter of the report.</p>
          <LinesChart series={[{ key: "consensus", label: "Consensus", color: palette.accent, points: consensus }, { key: "reported", label: "Reported", color: palette.muted, points: reported }]} format={(value) => fmtPct(value, 2)} axisFormat={(value) => fmtPct(value, 1)} height={150} palette={palette} zero label={`${sector.sector}: median year-on-year growth of the consensus and of the reported EPS by quarter`} />
        </div>
      </div>
      <h3 style={{ margin: "16px 0 4px", fontSize: 14 }}>Industries of {sector.sector}</h3>
      {!sector.industries.length ? (
        <div className="desk-empty" style={{ padding: "10px 0" }}>No industry of this sector has four companies with consensus history yet.</div>
      ) : (
        <div className="desk-table-wrap">
          <table className="desk-table" data-analyst-lag-industries>
            <thead>
              <tr>
                <th>Industry</th>
                <th className="num">Companies</th>
                <th className="num">Reports</th>
                <th className="num">Six months before → surprise</th>
                <th className="num">Beyond the habit</th>
                <th className="num">Quarters</th>
              </tr>
            </thead>
            <tbody>
              {sector.industries.map((row) => {
                const enough = row.test.x126.quarters >= MIN_INDUSTRY_QUARTERS;
                return (
                  <tr key={row.industry} style={{ cursor: "default" }}>
                    <td>{row.industry}</td>
                    <td className="num">{row.companies}</td>
                    <td className="num">{row.releases.toLocaleString("en-US")}</td>
                    <td className="num">{enough ? <><CorrelationBar value={row.test.x126.mean} palette={palette} />{correlationText(row.test.x126)}</> : <span className="desk-muted">too few quarters</span>}</td>
                    <td className="num desk-ink-2">{enough ? correlationText(row.test.beyondHabit) : "—"}</td>
                    <td className="num desk-ink-2">{row.test.x126.quarters}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="desk-muted" style={{ fontSize: 12, margin: "8px 0 0" }}>
        Industries are described, not tested: with a few companies each, a quarter holds four to fifteen reports. A figure is shown from {MIN_INDUSTRY_QUARTERS} quarters with at least four reports.
      </p>
    </div>
  );
}

export function AnalystLagCard({ file }: { file: DeskAnalystLag }) {
  const { palette } = useDesk();
  const sectors = useMemo(() => sortSectors(file.sectors), [file]);
  const [picked, setPicked] = useState<string | null>(null);
  const selected = sectors.find((row) => row.sector === picked) ?? sectors[0];
  const passed = sectors.filter((row) => row.pass);
  return (
    <Card
      className="desk-span-12"
      flush
      title="Analysts and the price, by sector"
      subtitle={`Does a share's move in the six months before a report tell how the report lands against the analysts' consensus? And how many quarters does a sector's price lead the consensus and the reported EPS? Set-up al1 · ${file.companies.toLocaleString("en-US")} companies, ${file.releases.toLocaleString("en-US")} reports from ${fmtDate(file.window[0], "medium")} to ${fmtDate(file.window[1], "medium")} · measured ${fmtDate(file.measuredAt.slice(0, 10), "medium")}`}
    >
      <div className="desk-muted" style={{ fontSize: 12.5, padding: "8px 20px 0" }}>
        The test: inside each sector and calendar quarter, the rank correlation of a share's move against SPY over the six months to two sessions before its report with the report's surprise (reported EPS less the consensus, over the price); the mean over the quarters, with its t. The bar was set before the run: a mean of at least {fmtNum(file.bar.mean, 2)} with t of {fmtNum(file.bar.t, 1)} or more.{" "}
        {passed.length ? `${passed.length} of ${sectors.length} sectors meet it: ${passed.map((row) => row.sector).join(", ")}.` : `No sector of ${sectors.length} meets it.`}{" "}
        All sectors together: {file.all.mean === null ? "—" : `${fmtNum(file.all.mean, 3)} (t ${fmtNum(file.all.t, 1)})`}, an average that hides the spread between them.
      </div>
      <div className="desk-table-wrap">
        <table className="desk-table" data-analyst-lag>
          <thead>
            <tr>
              <th>Sector</th>
              <th className="num">Companies</th>
              <th className="num">Reports</th>
              <th className="num">Six months before → surprise</th>
              <th>Bar</th>
              <th className="num">Three months</th>
              <th className="num">Twelve months</th>
              <th className="num" title="The surprise less what the company's last four surprises predict">Beyond the habit</th>
              <th className="num">Price leads the consensus</th>
              <th className="num">Price leads the reported EPS</th>
            </tr>
          </thead>
          <tbody>
            {sectors.map((row) => (
              <tr key={row.sector} onClick={() => setPicked(row.sector)} aria-selected={row.sector === selected.sector} style={{ cursor: "pointer", fontWeight: row.sector === selected.sector ? 600 : undefined }}>
                <td><button type="button" className="desk-link" style={{ background: "none", border: 0, padding: 0, font: "inherit", color: "inherit", cursor: "pointer" }} onClick={() => setPicked(row.sector)}>{row.sector}</button></td>
                <td className="num">{row.companies}</td>
                <td className="num">{row.releases.toLocaleString("en-US")}</td>
                <td className="num" title={`${row.test.x126.quarters} quarters, ${row.test.x126.releases.toLocaleString("en-US")} reports`}><CorrelationBar value={row.test.x126.mean} palette={palette} />{correlationText(row.test.x126)}</td>
                <td>{row.pass ? <span className="desk-status"><span aria-hidden="true">✓</span> meets it</span> : <span className="desk-muted">not met</span>}</td>
                <td className="num desk-ink-2">{correlationText(row.test.x63)}</td>
                <td className="num desk-ink-2">{correlationText(row.test.x252)}</td>
                <td className="num desk-ink-2">{correlationText(row.test.beyondHabit)}</td>
                <td className="num">{leadIsClear(row.lead.consensus) ? leadText(row.lead.consensus) : <span className="desk-muted" title={leadText(row.lead.consensus)}>no clear lead</span>}</td>
                <td className="num">{leadIsClear(row.lead.reported) ? leadText(row.lead.reported) : <span className="desk-muted" title={leadText(row.lead.reported)}>no clear lead</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SectorDetail sector={selected} palette={palette} />
      <p className="desk-muted" style={{ fontSize: 12, margin: 0, padding: "0 20px 16px" }}>
        The lead: the quarters k by which the sector's median twelve-month move best matches the year-on-year growth of the consensus (the final estimate before each report) and of the reported EPS; in brackets the 5th to 95th percentile over 1,000 block-bootstrap draws. If the price leads both by the same span, the analysts follow the earnings and the price runs ahead of both. Limits: today's companies only (the estimates archive is keyed by today's tickers), today's sectors, the final estimate only (no dated revisions before September 2026). Pick a sector for its lead profile, its quarters and its industries.
      </p>
    </Card>
  );
}

/** The card for the Earnings page: nothing for those who do not receive the file. */
export default function AnalystLag() {
  const { isPresentation, audienceReady } = useDesk();
  const query = trpc.desk.analystLag.useQuery(undefined, { enabled: audienceReady && isPresentation, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  if (!audienceReady || !isPresentation) return null;
  if (query.isLoading) return <Card className="desk-span-12" title="Analysts and the price, by sector"><Shimmer height={260} /></Card>;
  if (!query.data) return null;
  return <AnalystLagCard file={query.data} />;
}
