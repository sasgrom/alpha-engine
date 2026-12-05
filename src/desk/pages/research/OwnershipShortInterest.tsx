/**
 * Short interest across the index (FINRA's twice-monthly settlements, about a year): how much of the median company's
 * shares is sold short and how much the most shorted tenth's, settlement by settlement, and every company's latest
 * reading with its change and its year as a sparkline. Shares of shares are on each settlement's own share basis
 * (split-corrected), so a change is a change in short selling, not in the share count.
 */
import { useMemo, useState, type PointerEvent, type ReactNode } from "react";
import type { DeskShortInterestMarket } from "@contracts/desk-company";
import type { DeskCompany, DeskSnapshot } from "@contracts/desk-snapshot";
import { trpc } from "@/providers/trpc";
import type { ChartPalette } from "../../charts/color";
import { linear, niceTicks, useWidth } from "../../charts/scale";
import { Sparkline } from "../../charts/Sparkline";
import { Card, CompanyLink, Delta, Segmented, Shimmer } from "../../components";
import { useDesk } from "../../context";
import { fmtCompact, fmtDate, fmtNum, fmtPct } from "../../format";

export type ShortUniverse = "sp500" | "others" | "all";
export type ShortSort = "share" | "days" | "rise" | "fall";

export interface ShortRow {
  company: DeskCompany;
  sector: string;
  date: string;
  shares: number;
  share: number | null;
  daysToCover: number | null;
  /** Relative change of the share of shares short since the settlement before, and since six settlements before. */
  change1: number | null;
  change6: number | null;
  /** The share at each settlement where known, oldest first. */
  series: number[];
}

const relative = (now: number | null | undefined, then: number | null | undefined) => (now != null && then != null && then > 0 ? now / then - 1 : null);

export function shortRows(market: DeskShortInterestMarket, snapshot: DeskSnapshot, universe: ShortUniverse): ShortRow[] {
  const members = new Map<number, DeskCompany>();
  if (universe !== "others") for (const company of snapshot.companies) members.set(company.cik, company);
  if (universe !== "sp500") for (const company of snapshot.others ?? []) if (!members.has(company.cik)) members.set(company.cik, company);
  const last = market.settlements.length - 1;
  return market.companies.flatMap((row) => {
    const company = members.get(row.cik);
    if (!company) return [];
    return [{
      company,
      sector: company.sector ?? "Other",
      date: row.date,
      shares: row.shares,
      share: row.shareOfShares,
      daysToCover: row.daysToCover,
      change1: row.date === market.settlements[last] ? relative(row.share[last], row.share[last - 1]) : null,
      change6: row.date === market.settlements[last] ? relative(row.share[last], row.share[last - 6]) : null,
      series: row.share.filter((value): value is number => value !== null),
    }];
  });
}

const SORTS: Record<ShortSort, (row: ShortRow) => number | null> = {
  share: (row) => row.share,
  days: (row) => row.daysToCover,
  rise: (row) => row.change6,
  fall: (row) => (row.change6 === null ? null : -row.change6),
};

export function sortShortRows(rows: ShortRow[], sort: ShortSort, sector: string): ShortRow[] {
  const value = SORTS[sort];
  return rows
    .filter((row) => !sector || row.sector === sector)
    .sort((a, b) => {
      const x = value(a), y = value(b);
      if (x === null || y === null) return x === null ? (y === null ? a.company.ticker.localeCompare(b.company.ticker) : 1) : -1;
      return y - x || a.company.ticker.localeCompare(b.company.ticker);
    });
}

export interface IndexReading { date: string; median: number | null; topTenth: number | null; companies: number }

function quantile(sorted: number[], q: number): number | null {
  if (!sorted.length) return null;
  const at = (sorted.length - 1) * q, low = Math.floor(at), high = Math.ceil(at);
  return sorted[low] + (sorted[high] - sorted[low]) * (at - low);
}

/** At each settlement, the median company's share of shares short and the level the most shorted tenth starts at. */
export function indexReadings(market: DeskShortInterestMarket, ciks: Set<number>): IndexReading[] {
  return market.settlements.map((date, index) => {
    const values = market.companies.filter((row) => ciks.has(row.cik)).map((row) => row.share[index]).filter((value): value is number => value !== null).sort((a, b) => a - b);
    return { date, median: quantile(values, 0.5), topTenth: quantile(values, 0.9), companies: values.length };
  });
}

const MARGIN = { top: 12, right: 74, bottom: 22, left: 40 };
const dayOf = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
/** "Mar", or "Jan 2026" at a year's start. */
const monthLabel = (date: string) => `${new Date(`${date}T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" })}${date.slice(5, 7) === "01" ? ` ${date.slice(0, 4)}` : ""}`;

function IndexChart({ readings, palette, height = 360 }: { readings: IndexReading[]; palette: ChartPalette; height?: number }) {
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const width = measured > 0 ? measured : 520;
  const points = readings.filter((row) => row.median !== null && row.topTenth !== null);
  const layout = useMemo(() => {
    if (points.length < 2) return null;
    const top = Math.max(...points.map((row) => row.topTenth!));
    const ticks = niceTicks(0, top, 4);
    const step = ticks.length > 1 ? ticks[1] - ticks[0] : top;
    while (ticks[ticks.length - 1] < top) ticks.push(Number((ticks[ticks.length - 1] + step).toPrecision(12)));
    const x = linear([dayOf(points[0].date), dayOf(points[points.length - 1].date)], [MARGIN.left, width - MARGIN.right]);
    const y = linear([0, ticks[ticks.length - 1]], [height - MARGIN.bottom, MARGIN.top]);
    const path = (pick: (row: IndexReading) => number) => points.map((row, index) => `${index ? "L" : "M"}${x(dayOf(row.date)).toFixed(1)},${y(pick(row)).toFixed(1)}`).join("");
    return { ticks, x, y, digits: step < 0.01 ? 1 : 0, median: path((row) => row.median!), topTenth: path((row) => row.topTenth!) };
  }, [points, width, height]);
  if (!layout) return <div className="desk-empty" style={{ padding: 20 }}>Too few settlements to draw.</div>;
  const { ticks, x, y, digits } = layout;
  const last = points[points.length - 1];
  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const pointer = (event.clientX - box.left) * (width / (box.width || width));
    setHover(points.reduce((best, row, index) => (Math.abs(x(dayOf(row.date)) - pointer) < Math.abs(x(dayOf(points[best].date)) - pointer) ? index : best), 0));
  };
  const active = hover !== null ? points[hover] : null;
  const months = points.filter((row, index) => index === 0 || row.date.slice(0, 7) !== points[index - 1].date.slice(0, 7)).filter((_, index) => index % 2 === 0);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Share of shares sold short: the median company and the most shorted tenth, ${fmtDate(points[0].date, "medium")} to ${fmtDate(last.date, "medium")}`} onPointerMove={onMove} onPointerLeave={() => setHover(null)} style={{ display: "block", touchAction: "pan-y" }}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? palette.axis : palette.grid} strokeWidth={1} />
            <text x={MARGIN.left - 8} y={y(tick) + 3.5} textAnchor="end" fontSize={10.5} fill={palette.muted} style={{ fontVariantNumeric: "tabular-nums" }}>{fmtPct(tick, digits, false)}</text>
          </g>
        ))}
        {months.map((row) => <text key={row.date} x={x(dayOf(row.date))} y={height - 6} textAnchor="middle" fontSize={10.5} fill={palette.muted}>{monthLabel(row.date)}{row === months[0] && row.date.slice(5, 7) !== "01" ? ` ${row.date.slice(0, 4)}` : ""}</text>)}
        <path d={layout.topTenth} fill="none" stroke={palette.muted} strokeWidth={1.5} strokeLinejoin="round" />
        <path d={layout.median} fill="none" stroke={palette.accent} strokeWidth={2} strokeLinejoin="round" />
        <text x={width - MARGIN.right + 6} y={y(last.topTenth!) + 3.5} fontSize={11} fill={palette.muted}>Top tenth</text>
        <text x={width - MARGIN.right + 6} y={y(last.median!) + 3.5} fontSize={11} fontWeight={600} fill={palette.ink}>Median</text>
        {active && (
          <g>
            <line x1={x(dayOf(active.date))} x2={x(dayOf(active.date))} y1={MARGIN.top} y2={height - MARGIN.bottom} stroke={palette.axis} strokeWidth={1} />
            <circle cx={x(dayOf(active.date))} cy={y(active.topTenth!)} r={4} fill={palette.muted} stroke={palette.surface} strokeWidth={2} />
            <circle cx={x(dayOf(active.date))} cy={y(active.median!)} r={4} fill={palette.accent} stroke={palette.surface} strokeWidth={2} />
          </g>
        )}
      </svg>
      {active && (
        <span className="desk-tooltip" style={{ top: 4, minWidth: 180, ...(x(dayOf(active.date)) > width / 2 ? { right: `${((width - x(dayOf(active.date)) + 12) / width) * 100}%` } : { left: `${((x(dayOf(active.date)) + 12) / width) * 100}%` }) }}>
          <strong>Settled {fmtDate(active.date, "medium")}</strong>
          <span className="row"><span>Median company</span><span>{fmtPct(active.median, 2, false)}</span></span>
          <span className="row"><span>Most shorted tenth from</span><span>{fmtPct(active.topTenth, 2, false)}</span></span>
          <span className="row"><span>Companies</span><span>{active.companies}</span></span>
        </span>
      )}
    </div>
  );
}

const UNIVERSES = [{ value: "sp500" as const, label: "S&P 500" }, { value: "others" as const, label: "Other Russell 1000" }, { value: "all" as const, label: "Both" }];
const SHOWN = 25;

/** The two short-interest cards of the Ownership page, the index over the year and every company, with `children` between them. */
export function ShortInterestCards({ snapshot, children }: { snapshot: DeskSnapshot | null | undefined; children?: ReactNode }) {
  const { palette } = useDesk();
  const query = trpc.desk.shortInterestMarket.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const market = query.data ?? null;
  const [universe, setUniverse] = useState<ShortUniverse>("sp500");
  const [sort, setSort] = useState<ShortSort>("share");
  const [sector, setSector] = useState("");
  const [all, setAll] = useState(false);
  const rows = useMemo(() => (market && snapshot ? shortRows(market, snapshot, universe) : []), [market, snapshot, universe]);
  const sectors = useMemo(() => [...new Set(rows.map((row) => row.sector))].sort(), [rows]);
  const sorted = useMemo(() => sortShortRows(rows, sort, sector), [rows, sort, sector]);
  const readings = useMemo(() => (market ? indexReadings(market, new Set(rows.filter((row) => !sector || row.sector === sector).map((row) => row.company.cik))) : []), [market, rows, sector]);
  const now = readings.at(-1) ?? null;
  const yearAgo = readings.find((row) => row.median !== null) ?? null;
  const above = rows.filter((row) => (!sector || row.sector === sector) && row.share !== null && row.share >= 0.1).length;
  const scope = `${UNIVERSES.find((option) => option.value === universe)!.label}${sector ? ` · ${sector}` : ""}`;
  const loading = query.isPending || !snapshot;

  return (
    <>
      <Card className="desk-span-5" flush title="Short interest across the index" subtitle={market ? `Share of shares sold short at each FINRA settlement, ${fmtDate(market.settlements[0], "medium")} to ${fmtDate(market.asOf, "medium")}: the median company and where the most shorted tenth begins · ${scope}` : "Share of shares sold short, FINRA's twice-monthly settlements"}>
        {loading ? (
          <div style={{ padding: 20 }}><Shimmer height={200} /></div>
        ) : query.isError ? (
          <div className="desk-empty" style={{ padding: 20 }}>The short-interest files could not be read: {query.error.message}</div>
        ) : !market ? (
          <div className="desk-empty" style={{ padding: 20 }}>No short-interest file is built yet (job finra-short-interest).</div>
        ) : (
          <div data-short-index style={{ padding: "6px 20px 16px", display: "grid", gap: 10 }}>
            <div className="desk-stat-row" style={{ display: "flex", gap: 24, flexWrap: "wrap", fontSize: 12.5 }}>
              <span className="desk-ink-2">Median now <strong className="desk-num" style={{ color: "var(--d-ink)" }}>{fmtPct(now?.median, 2, false)}</strong>{yearAgo && now && yearAgo.median !== null && now.median !== null ? <> · {fmtPct(yearAgo.median, 2, false)} on {fmtDate(yearAgo.date, "medium")}</> : null}</span>
              <span className="desk-ink-2">10% or more of their shares short <strong className="desk-num" style={{ color: "var(--d-ink)" }}>{above}</strong> of {now?.companies ?? 0}</span>
            </div>
            <IndexChart readings={readings} palette={palette} />
          </div>
        )}
      </Card>

      {children}

      <Card className="desk-span-12" flush title="Short interest by company" subtitle={market ? `FINRA settlement of ${fmtDate(market.asOf, "medium")}, published about seven business days later · share of shares: shares short over the share count known then, all classes, split-corrected (not the float) · changes are in that share, so a split or a buyback does not move them` : "FINRA's twice-monthly settlements"}
        action={market ? (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end" }}>
            <Segmented label="Companies" options={UNIVERSES} value={universe} onChange={(value) => { setUniverse(value); setSector(""); setAll(false); }} />
            <Segmented label="Sort by" options={[{ value: "share", label: "Share of shares" }, { value: "days", label: "Days to cover" }, { value: "rise", label: "Rose most, 3 months" }, { value: "fall", label: "Fell most, 3 months" }]} value={sort} onChange={(value) => { setSort(value); setAll(false); }} />
            <select className="desk-select" aria-label="Sector" value={sector} onChange={(event) => { setSector(event.target.value); setAll(false); }}>
              <option value="">All sectors</option>
              {sectors.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </div>
        ) : undefined}>
        {loading ? (
          <div style={{ padding: 20 }}><Shimmer height={260} /></div>
        ) : !market || !sorted.length ? (
          <div className="desk-empty" style={{ padding: 20 }}>{market ? "No company with a reading here." : "No short-interest readings are stored."}</div>
        ) : (
          <>
            <div className="desk-table-wrap" data-short-table>
              <table className="desk-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Sector</th>
                    <th className="num">Shares short</th>
                    <th className="num" title="Shares short over the share count known at the settlement, all share classes, split-corrected; not the float">Of shares</th>
                    <th className="num" title="Shares short over the average daily volume">Days to cover</th>
                    <th className="num" title="Change in the share of shares short since the settlement before">2 weeks</th>
                    <th className="num" title="Change in the share of shares short since six settlements before">3 months</th>
                    <th>Year</th>
                  </tr>
                </thead>
                <tbody>
                  {(all ? sorted : sorted.slice(0, SHOWN)).map((row) => (
                    <tr key={row.company.cik} style={{ cursor: "default" }}>
                      <td style={{ maxWidth: 280 }}>
                        <CompanyLink company={row.company} className="desk-ticker">{row.company.ticker}</CompanyLink>
                        <span className="desk-ink-2"> {row.company.name}</span>
                        {row.date !== market.asOf && <div className="desk-muted" style={{ fontSize: 11.5 }}>last listed {fmtDate(row.date, "medium")}</div>}
                      </td>
                      <td className="desk-ink-2">{row.sector}</td>
                      <td className="num">{fmtCompact(row.shares)}</td>
                      <td className="num" style={{ fontWeight: 560 }}>{fmtPct(row.share, 1, false)}</td>
                      <td className="num">{fmtNum(row.daysToCover, 1)}</td>
                      <td className="num"><Delta value={row.change1} digits={0} /></td>
                      <td className="num"><Delta value={row.change6} digits={0} /></td>
                      <td><Sparkline values={row.series} width={88} height={24} label={`${row.company.ticker}: share of shares short over the year`} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {sorted.length > SHOWN && (
              <div style={{ padding: "10px 20px 16px" }}>
                <button type="button" className="desk-link" onClick={() => setAll(!all)} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", fontSize: 12.5 }}>{all ? `Show the first ${SHOWN}` : `Show all ${sorted.length}`}</button>
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
