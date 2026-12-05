import { useMemo, useState } from "react";
import type { DeskSnapshot } from "@contracts/desk-snapshot";
import type { AccumulationPoint, FundAccumulationFile } from "@contracts/fund-flows";
import { Card, CompanyLink, Delta, Segmented, Shimmer } from "../../components";
import { allCompanies } from "../../data";
import { quarterLabel, useFlowsAccumulation } from "../../flows/data";
import { fmtCap, fmtDate } from "../../format";

/** A quarter in which the index-like books changed their shares by this much or more is a mechanical move, not a choice. */
export const MECHANICAL_INDEX_CHANGE = 0.2;

export type AccumulationPeriod = string;
export const FOUR_QUARTERS = "four";

export interface AccumulationRow {
  cik: number;
  ticker: string;
  name: string;
  sector: string;
  /** Value the counted funds hold at the period's last quarter end. */
  held: number;
  /** Bought less sold over the period. */
  net: number;
  /** Change in the shares held by the counted funds other than the index-like books, chained over the period. */
  active: number | null;
  /** The same for the index-like books, and for all counted funds. */
  index: number | null;
  all: number | null;
  buyers: number;
  sellers: number;
  opened: number;
  closed: number;
  /** Total return from the last quarter's filing deadline to the latest close. */
  since: number | null;
  /** First quarter any tracked fund held it, when that falls within the year to the period's end (a young listing). */
  newSince: string | null;
  /** The largest quarterly change of the index-like books in the period, when it reaches MECHANICAL_INDEX_CHANGE. */
  mechanical: number | null;
}

const shareChange = (held: number, net: number): number | null => (held - net > 0 ? net / (held - net) : null);

function chain(changes: (number | null)[]): number | null {
  let total: number | null = null;
  for (const change of changes) if (change !== null) total = (total ?? 1) * (1 + change);
  return total === null ? null : total - 1;
}

/**
 * The ranking's rows for one quarter of the file or for its four quarters together: dollars and fund counts add up,
 * changes in shares chain from quarter to quarter.
 */
export function accumulationRows(file: FundAccumulationFile, period: AccumulationPeriod): AccumulationRow[] {
  const slots = period === FOUR_QUARTERS ? file.quarters.map((_, index) => index) : [file.quarters.findIndex((row) => row.quarter === period)].filter((index) => index >= 0);
  if (!slots.length) return [];
  const end = slots.at(-1)!;
  const yearStart = file.quarters[Math.max(0, end - 3)].previous;
  return file.companies.flatMap((company) => {
    const points = slots.map((slot) => company.points[slot]).filter((point): point is AccumulationPoint => point !== null);
    if (!points.length) return [];
    const lastPoint = company.points[end];
    const indexChanges = points.map(([, , indexHeld, indexNet]) => shareChange(indexHeld, indexNet));
    const largest = indexChanges.reduce<number | null>((most, change) => (change !== null && (most === null || Math.abs(change) > Math.abs(most)) ? change : most), null);
    return [{
      cik: company.cik,
      ticker: company.ticker,
      name: company.name,
      sector: company.sector,
      held: lastPoint ? lastPoint[0] : 0,
      net: points.reduce((total, point) => total + point[1], 0),
      active: chain(points.map(([held, net, indexHeld, indexNet]) => shareChange(held - indexHeld, net - indexNet))),
      index: chain(indexChanges),
      all: chain(points.map(([held, net]) => shareChange(held, net))),
      buyers: points.reduce((total, point) => total + point[4], 0),
      sellers: points.reduce((total, point) => total + point[5], 0),
      opened: points.reduce((total, point) => total + point[6], 0),
      closed: points.reduce((total, point) => total + point[7], 0),
      since: lastPoint ? lastPoint[8] : null,
      newSince: company.firstHeld > file.firstQuarter && company.firstHeld >= yearStart && company.firstHeld <= file.quarters[end].quarter ? company.firstHeld : null,
      mechanical: largest !== null && Math.abs(largest) >= MECHANICAL_INDEX_CHANGE ? largest : null,
    }];
  });
}

export type AccumulationSort = "active" | "all" | "net" | "breadth";
const SORT_VALUE: Record<AccumulationSort, (row: AccumulationRow) => number | null> = {
  active: (row) => row.active,
  all: (row) => row.all,
  net: (row) => row.net,
  breadth: (row) => row.opened - row.closed,
};

/**
 * Rows at or above the size floor, ranked on the chosen figure; the reduced side ranks from the bottom. Rows without the
 * figure go last. Rows with a mechanical move of the index-like books stay out unless `mechanical` is set.
 */
export function rankAccumulation(rows: AccumulationRow[], { sort, side, sector, minHeld, mechanical = true }: { sort: AccumulationSort; side: "up" | "down"; sector: string; minHeld: number; mechanical?: boolean }): AccumulationRow[] {
  const value = SORT_VALUE[sort];
  const sign = side === "up" ? 1 : -1;
  return rows
    .filter((row) => row.held >= minHeld && (!sector || row.sector === sector) && (mechanical || row.mechanical === null))
    .sort((a, b) => {
      const x = value(a);
      const y = value(b);
      if (x === null || y === null) return x === null ? (y === null ? a.ticker.localeCompare(b.ticker) : 1) : -1;
      return sign * (y - x) || a.ticker.localeCompare(b.ticker);
    });
}

const linkButton = { background: "none", border: 0, padding: 0, cursor: "pointer", fontSize: 12.5 } as const;
const SIZES = [{ value: "1e9", label: "$1B+ held" }, { value: "1e10", label: "$10B+" }, { value: "0", label: "All" }];
const SHOWN = 25;

export function AccumulationCard({ snapshot }: { snapshot: DeskSnapshot | null | undefined }) {
  const query = useFlowsAccumulation();
  const file = query.data ?? null;
  const latest = file?.quarters.at(-1)?.quarter ?? "";
  const [period, setPeriod] = useState<AccumulationPeriod>("");
  const [sort, setSort] = useState<AccumulationSort>("active");
  const [side, setSide] = useState<"up" | "down">("up");
  const [sector, setSector] = useState("");
  const [size, setSize] = useState("1e9");
  const [all, setAll] = useState(false);
  const [mechanical, setMechanical] = useState(false);
  const chosen = period || latest;
  const rows = useMemo(() => (file ? accumulationRows(file, chosen) : []), [file, chosen]);
  const ranked = useMemo(() => rankAccumulation(rows, { sort, side, sector, minHeld: Number(size), mechanical }), [rows, sort, side, sector, size, mechanical]);
  const leftOut = useMemo(() => (mechanical ? 0 : rankAccumulation(rows, { sort, side, sector, minHeld: Number(size) }).length - ranked.length), [rows, sort, side, sector, size, mechanical, ranked]);
  const sectors = useMemo(() => [...new Set(rows.map((row) => row.sector))].sort(), [rows]);
  const desk = useMemo(() => new Map(snapshot ? allCompanies(snapshot).map((company) => [company.cik, company]) : []), [snapshot]);
  const quarters = file?.quarters ?? [];
  const lastQuarter = chosen === FOUR_QUARTERS ? quarters.at(-1) : quarters.find((row) => row.quarter === chosen);
  const firstQuarter = chosen === FOUR_QUARTERS ? quarters[0] : lastQuarter;
  const signed = (value: number) => <span className={`desk-num desk-${value > 0 ? "up" : value < 0 ? "down" : "flat"}`}>{value < 0 ? "−" : "+"}{fmtCap(Math.abs(value)).replace("—", "$0")}</span>;

  const subtitle = lastQuarter && firstQuarter
    ? `${chosen === FOUR_QUARTERS ? `${quarterLabel(firstQuarter.previous)} to ${quarterLabel(lastQuarter.quarter)}` : `${quarterLabel(lastQuarter.quarter)} against ${quarterLabel(lastQuarter.previous)}`}: the funds that filed both quarter ends (${lastQuarter.funds} in ${quarterLabel(lastQuarter.quarter)}, ${lastQuarter.indexFunds} of them index-like books). Change in shares = bought less sold over the holding at the start${chosen === FOUR_QUARTERS ? ", chained over the quarters" : ""}; active = every counted fund but the index-like books. A description: the test below found no link with the next quarter.`
    : "Which companies the funds added to, from their 13F reports";

  return (
    <Card className="desk-span-12" flush title="Institutional accumulation" subtitle={subtitle}
      action={file ? (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end" }}>
          <Segmented label="Period" options={[...[...quarters].reverse().map((row) => ({ value: row.quarter, label: quarterLabel(row.quarter) })), { value: FOUR_QUARTERS, label: "Four quarters" }]} value={chosen} onChange={(value) => { setPeriod(value); setAll(false); }} />
          <Segmented label="Side" options={[{ value: "up", label: "Added most" }, { value: "down", label: "Reduced most" }]} value={side} onChange={(value) => { setSide(value); setAll(false); }} />
          <Segmented label="Rank by" options={[{ value: "active", label: "Active funds' shares" }, { value: "all", label: "All funds' shares" }, { value: "net", label: "Dollars" }, { value: "breadth", label: "Opened less closed" }]} value={sort} onChange={(value) => { setSort(value); setAll(false); }} />
          <select className="desk-select" aria-label="Sector" value={sector} onChange={(event) => { setSector(event.target.value); setAll(false); }}>
            <option value="">All sectors</option>
            {sectors.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <select className="desk-select" aria-label="Size" value={size} onChange={(event) => { setSize(event.target.value); setAll(false); }}>
            {SIZES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </div>
      ) : undefined}>
      {query.isPending ? (
        <div style={{ padding: 20, display: "grid", gap: 8 }}><Shimmer height={18} /><Shimmer height={18} width="70%" /><span className="desk-muted" style={{ fontSize: 12 }}>Reading the fund books…</span></div>
      ) : query.isError ? (
        <div className="desk-empty" style={{ padding: 20 }}>The fund books could not be read right now.</div>
      ) : !file ? (
        <div className="desk-empty" style={{ padding: 20 }}>The ranking has not been built yet: it comes with the nightly flows build (job fund-flows).</div>
      ) : ranked.length ? (
        <>
          <div className="desk-table-wrap" data-accumulation>
            <table className="desk-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Sector</th>
                  <th className="num">Funds hold</th>
                  <th className="num">Bought less sold</th>
                  <th className="num" title="Change in the shares of every counted fund but the index-like books">Active funds' shares</th>
                  <th className="num" title="Change in the shares of the index-like books (index funds, and banks and platforms that hold like them)">Index books' shares</th>
                  <th className="num">Funds buying · selling</th>
                  <th className="num">Opened · closed</th>
                  <th className="num" title={lastQuarter ? `Total return from the filing deadline of ${quarterLabel(lastQuarter.quarter)} (${fmtDate(lastQuarter.deadline, "medium")}) to ${fmtDate(file.latestPriceDate, "medium")}` : undefined}>Since the filings</th>
                </tr>
              </thead>
              <tbody>
                {(all ? ranked : ranked.slice(0, SHOWN)).map((row) => {
                  const company = desk.get(row.cik);
                  const notes = [
                    row.newSince ? `first held ${quarterLabel(row.newSince)}` : null,
                    row.mechanical !== null ? `index books ${row.mechanical > 0 ? "+" : "−"}${Math.round(Math.abs(row.mechanical) * 100)}% in a quarter: shares issued or an index change` : null,
                  ].filter(Boolean);
                  return (
                    <tr key={row.cik} style={{ cursor: "default" }}>
                      <td style={{ maxWidth: 300 }}>
                        {company ? <CompanyLink company={company} className="desk-ticker">{row.ticker}</CompanyLink> : <span className="desk-ticker">{row.ticker}</span>}
                        <span className="desk-ink-2"> {row.name}</span>
                        {notes.length > 0 && <div className="desk-muted" style={{ fontSize: 11.5, whiteSpace: "normal" }}>{notes.join(" · ")}</div>}
                      </td>
                      <td className="desk-ink-2">{row.sector}</td>
                      <td className="num">{fmtCap(row.held)}</td>
                      <td className="num">{signed(row.net)}</td>
                      <td className="num" style={{ fontWeight: 560 }}><Delta value={row.active} digits={1} /></td>
                      <td className="num"><Delta value={row.index} digits={1} /></td>
                      <td className="num desk-ink-2">{row.buyers} · {row.sellers}</td>
                      <td className="num desk-ink-2">{row.opened} · {row.closed}</td>
                      <td className="num"><Delta value={row.since} digits={1} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {(ranked.length > SHOWN || leftOut > 0 || mechanical) && (
            <div className="desk-muted" style={{ padding: "10px 20px 16px", fontSize: 12.5, display: "flex", gap: 16, flexWrap: "wrap" }}>
              {ranked.length > SHOWN && <button type="button" className="desk-link" onClick={() => setAll(!all)} style={linkButton}>{all ? `Show the first ${SHOWN}` : `Show all ${ranked.length}`}</button>}
              {leftOut > 0 && (
                <span data-accumulation-left-out>
                  {leftOut} {leftOut === 1 ? "company is" : "companies are"} left out: {leftOut === 1 ? "its" : "their"} index-like books changed their shares by {Math.round(MECHANICAL_INDEX_CHANGE * 100)}% or more in a quarter. Shares issued in a merger or an index change do that, and in a merger every holder's shares grow without a trade.{" "}
                  <button type="button" className="desk-link" onClick={() => setMechanical(true)} style={linkButton}>Show them</button>
                </span>
              )}
              {mechanical && <button type="button" className="desk-link" onClick={() => setMechanical(false)} style={linkButton}>Leave out the index-book moves</button>}
            </div>
          )}
        </>
      ) : (
        <div className="desk-empty" style={{ padding: 20 }}>No company of this size{sector ? ` in ${sector}` : ""} in the period.</div>
      )}
    </Card>
  );
}
