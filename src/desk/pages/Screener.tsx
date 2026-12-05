import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ArrowDown, ArrowUp, Download, X } from "lucide-react";
import type { DeskScreenCompany } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { trpc } from "@/providers/trpc";
import { Sparkline } from "../charts/Sparkline";
import { Card, CompanyLink, Delta, Notice, RangeBar, Segmented, Shimmer } from "../components";
import { useDocumentTitle } from "../context";
import { nextReportBasis, nextReportDate, useDeskSnapshot } from "../data";
import { DevNotes } from "../DevNotes";
import { fmtCap, fmtDate, fmtNum, fmtPct, fmtPrice } from "../format";
import { canonicalSearch, filterParam, formatBound, parseBound, parseFilters, passes, readSavedScreens, SAVED_SCREENS_KEY, saveScreen, type FilterUnit, type SavedScreen, type ScreenFilter } from "../screen-filters";

type View = "performance" | "fundamentals";
/** values: the figures as they are; sector: each figure with its place among the companies of the same sector. */
type Figures = "values" | "sector";
/** A company of the market snapshot with its row of the fundamentals file (null until that file is read, or without one). */
type Row = DeskCompany & { screen: DeskScreenCompany | null };
/** The list screened: the S&P 500 (the snapshot's companies), the other Russell 1000 members (its `others`), or both. */
type Universe = "sp500" | "others" | "all";
const UNIVERSES = [{ value: "sp500" as const, label: "S&P 500" }, { value: "others" as const, label: "Other Russell 1000" }, { value: "all" as const, label: "Both" }];
const UNIVERSE_NAME: Record<Universe, string> = { sp500: "S&P 500", others: "Russell 1000 outside the S&P 500", all: "S&P 500 and Russell 1000" };

interface Column {
  key: string;
  label: string;
  /** What the column is, for the header's hover text. */
  hint?: string;
  views: View[];
  numeric: boolean;
  value: (company: Row) => number | string | null;
  render: (company: Row) => React.ReactNode;
  csv?: (company: Row) => string;
}

const BOTH: View[] = ["performance", "fundamentals"];
const ret = (key: keyof DeskCompany["returns"], label: string, digits = 1): Column => ({
  key,
  label,
  views: ["performance"],
  numeric: true,
  value: (company) => company.returns[key],
  render: (company) => <Delta value={company.returns[key]} digits={digits} />,
  csv: (company) => (company.returns[key] === null ? "" : String(company.returns[key])),
});

// Per-share figures come from the standard fundamentals; where they have none for a company (several share classes,
// a changed registrant), Schwab's figure stands in and is shown grey.
const FROM_SCHWAB = "Schwab's figure: the filings data has no per-share figure for this company";
const ownEps = (row: Row): number | null => row.screen?.epsDiluted ?? null;
// Schwab divides the traded class's price by another class's earnings for a few companies (Berkshire's B share over
// the A share's earnings: a "P/E" of 0.01). A P/E below 1 is no P/E, and neither figure stands in then.
const schwabEps = (row: Row): number | null => (row.pe !== null && row.pe < 1 ? null : row.epsTtm);
const schwabPe = (row: Row): number | null => (row.pe !== null && row.pe < 1 ? null : row.pe);
const eps = (row: Row): number | null => ownEps(row) ?? schwabEps(row);
const pe = (row: Row): number | null => {
  const own = ownEps(row);
  if (own !== null) return own > 0 && row.close > 0 ? row.close / own : null;
  return schwabPe(row);
};
const ratio = (part: number | null | undefined, whole: number | null | undefined): number | null => (part === null || part === undefined || !whole || whole <= 0 ? null : part / whole);
const growth = (row: Row): number | null => { const now = ratio(row.screen?.revenue, row.screen?.revenueYearAgo); return now === null ? null : now - 1; };
const netMargin = (row: Row): number | null => ratio(row.screen?.netIncome, row.screen?.revenue);
const fcfMargin = (row: Row): number | null => ratio(row.screen?.freeCashFlow, row.screen?.revenue);
const plain = (value: number | null) => (value === null ? "" : String(Math.round(value * 1e6) / 1e6));
const none = <span className="desk-muted">—</span>;
const share = (value: number | null) => (value === null ? none : <span className={value < 0 ? "desk-down" : undefined}>{fmtPct(value, 1, false)}</span>);
const quarterLabel = (end: string) => new Date(`${end}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

const COLUMNS: Column[] = [
  { key: "close", label: "Price", views: BOTH, numeric: true, value: (c) => c.close, render: (c) => fmtPrice(c.close), csv: (c) => String(c.close) },
  ret("d1", "1D", 2),
  ret("w1", "1W"),
  ret("m1", "1M"),
  ret("ytd", "YTD"),
  ret("y1", "1Y"),
  { key: "momentum12m1", label: "12−1M", hint: "Return from a year ago to a month ago", views: ["performance"], numeric: true, value: (c) => c.momentum12m1 ?? null, render: (c) => <Delta value={c.momentum12m1 ?? null} digits={0} />, csv: (c) => String(c.momentum12m1 ?? "") },
  { key: "marketCap", label: "Market value", views: BOTH, numeric: true, value: (c) => c.marketCap, render: (c) => fmtCap(c.marketCap), csv: (c) => String(c.marketCap ?? "") },
  {
    key: "pe", label: "P/E", hint: "Price / diluted earnings per share of the last four quarters", views: ["fundamentals"], numeric: true, value: pe,
    render: (c) => {
      const own = ownEps(c);
      if (own !== null) return own > 0 ? fmtNum(pe(c), 1) : <span className="desk-muted" title="A loss over the last four quarters">—</span>;
      return schwabPe(c) === null ? none : <span className="desk-muted" title={FROM_SCHWAB}>{fmtNum(schwabPe(c), 1)}</span>;
    },
    csv: (c) => plain(pe(c)),
  },
  {
    key: "eps", label: "EPS", hint: "Diluted earnings per share of the last four reported quarters, on today's share basis", views: ["fundamentals"], numeric: true, value: eps,
    render: (c) => {
      const own = ownEps(c);
      if (own === null) return schwabEps(c) === null ? none : <span className="desk-muted" title={FROM_SCHWAB}>{fmtNum(schwabEps(c), 2)}</span>;
      return <span className={own < 0 ? "desk-down" : undefined} title={c.screen?.epsHow === "last_shares" ? "Net income of the four quarters / the last quarter's diluted shares: the filings data lacks one quarter's share count" : undefined}>{fmtNum(own, 2)}</span>;
    },
    csv: (c) => plain(eps(c)),
  },
  { key: "revenue", label: "Revenue", hint: "Revenue of the last four reported quarters", views: ["fundamentals"], numeric: true, value: (c) => c.screen?.revenue ?? null, render: (c) => fmtCap(c.screen?.revenue), csv: (c) => plain(c.screen?.revenue ?? null) },
  { key: "revenueGrowth", label: "Growth", hint: "Revenue of the last four quarters against the four before them", views: ["fundamentals"], numeric: true, value: growth, render: (c) => <Delta value={growth(c)} digits={1} />, csv: (c) => plain(growth(c)) },
  { key: "netMargin", label: "Net margin", hint: "Net income to common stockholders / revenue, last four quarters", views: ["fundamentals"], numeric: true, value: netMargin, render: (c) => share(netMargin(c)), csv: (c) => plain(netMargin(c)) },
  { key: "fcfMargin", label: "FCF margin", hint: "Free cash flow (cash from operations less capital spending) / revenue, last four quarters", views: ["fundamentals"], numeric: true, value: fcfMargin, render: (c) => share(fcfMargin(c)), csv: (c) => plain(fcfMargin(c)) },
  { key: "dividendYield", label: "Yield", views: ["fundamentals"], numeric: true, value: (c) => c.dividendYield, render: (c) => (c.dividendYield ? fmtPct(c.dividendYield, 2, false) : "—"), csv: (c) => String(c.dividendYield ?? "") },
  // the standard prices' figure (as traded), else the snapshot's from the stored closes (the Russell companies outside the S&P 500)
  { key: "dollarVolume", label: "Volume", hint: "Mean dollars traded a day over the last three months", views: ["fundamentals"], numeric: true, value: (c) => c.screen?.dollarVolume ?? c.dollarVolume ?? null, render: (c) => fmtCap(c.screen?.dollarVolume ?? c.dollarVolume), csv: (c) => plain(c.screen?.dollarVolume ?? c.dollarVolume ?? null) },
  { key: "beta", label: "Beta", views: ["performance"], numeric: true, value: (c) => c.beta, render: (c) => fmtNum(c.beta, 2), csv: (c) => String(c.beta ?? "") },
  { key: "vol20", label: "Volatility", hint: "Annualized spread of the last 20 daily returns", views: ["performance"], numeric: true, value: (c) => c.vol20, render: (c) => fmtPct(c.vol20, 0, false), csv: (c) => String(c.vol20 ?? "") },
  {
    key: "pos52",
    label: "52-week range",
    views: ["performance"],
    numeric: true,
    value: (c) => (c.high52 !== null && c.low52 !== null && c.high52 > c.low52 ? (c.close - c.low52) / (c.high52 - c.low52) : null),
    render: (c) => <div style={{ width: 120 }}><RangeBar low={c.low52} high={c.high52} value={c.close} /></div>,
    csv: (c) => `${c.low52 ?? ""}-${c.high52 ?? ""}`,
  },
  { key: "trend", label: "3 months", views: ["performance"], numeric: false, value: () => null, render: (c) => <Sparkline values={c.spark} width={96} height={26} /> },
  { key: "reported", label: "Quarter", hint: "The last quarter the company has reported: the four quarters end there", views: ["fundamentals"], numeric: false, value: (c) => c.screen?.periodEnd ?? null, render: (c) => (c.screen ? <span className="desk-ink-2">{quarterLabel(c.screen.periodEnd)}</span> : none), csv: (c) => c.screen?.periodEnd ?? "" },
  { key: "nextEarnings", label: "Next report", views: ["performance"], numeric: false, value: (c) => c.nextEarnings, render: (c) => (c.nextEarnings ? <span className="desk-ink-2" title={nextReportBasis(c)}>{nextReportDate(c)}</span> : none), csv: (c) => c.nextEarnings ?? "" },
];

/** The figures a range filter can bound, and how each is typed. */
const UNITS: Record<string, FilterUnit> = {
  close: "num", d1: "pct", w1: "pct", m1: "pct", ytd: "pct", y1: "pct", momentum12m1: "pct", marketCap: "usd", pe: "num", eps: "num", revenue: "usd",
  revenueGrowth: "pct", netMargin: "pct", fcfMargin: "pct", dividendYield: "pct", dollarVolume: "usd", beta: "num", vol20: "pct", pos52: "pct",
};
const FILTERABLE = COLUMNS.filter((column) => column.numeric && UNITS[column.key]);
const COLUMN_BY_KEY = new Map(COLUMNS.map((column) => [column.key, column]));
/** The place in the 52-week range reads as a share of the range: 0 at the low, 100 at the high. */
const FILTER_LABEL: Record<string, string> = { pos52: "Place in 52-week range" };

/** One range filter: the figure, its two bounds as typed (applied on Enter or on leaving the box), and its removal. */
function FilterChip({ filter, onChange, onRemove }: { filter: ScreenFilter; onChange: (next: ScreenFilter) => void; onRemove: () => void }) {
  const column = COLUMN_BY_KEY.get(filter.key)!;
  const unit = UNITS[filter.key];
  const label = FILTER_LABEL[filter.key] ?? column.label;
  const [low, setLow] = useState(formatBound(unit, filter.min));
  const [high, setHigh] = useState(formatBound(unit, filter.max));
  // bounds changed from outside (a saved screen, the address): the boxes take them
  const [shown, setShown] = useState(filter);
  if (shown.min !== filter.min || shown.max !== filter.max) {
    setShown(filter);
    setLow(formatBound(unit, filter.min));
    setHigh(formatBound(unit, filter.max));
  }
  const min = parseBound(unit, low), max = parseBound(unit, high);
  const commit = () => {
    if (min === undefined || max === undefined) return;
    if (min !== filter.min || max !== filter.max) onChange({ key: filter.key, min, max });
  };
  const box = (value: string, set: (text: string) => void, bad: boolean, which: string) => (
    <input
      className={`desk-input${bad ? " bad" : ""}`}
      aria-label={`${label} ${which}`}
      aria-invalid={bad || undefined}
      placeholder={which === "from" ? "min" : "max"}
      value={value}
      onChange={(event) => set(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => { if (event.key === "Enter") commit(); }}
    />
  );
  return (
    <span className="desk-filter-chip" data-filter={filter.key} title={column.hint}>
      <span className="desk-filter-label">{label}</span>
      {box(low, setLow, min === undefined, "from")}
      <span className="desk-muted">to</span>
      {box(high, setHigh, max === undefined, "to")}
      {unit === "pct" ? <span className="desk-muted">%</span> : unit === "usd" ? <span className="desk-muted" title="Dollars: 500M, 2.5B, 1T">$</span> : null}
      <button type="button" className="desk-icon-button" onClick={onRemove} aria-label={`Remove the ${label} filter`} title="Remove"><X size={13} aria-hidden="true" /></button>
    </span>
  );
}

/** A figure with a place in its sector: every number but the price (a price level says nothing against other companies). */
const RANKED = (column: Column) => column.numeric && column.key !== "close";

/** A company's place in its sector for one figure: the share of the sector's other companies with a lower figure. */
export interface SectorPlace { pct: number; of: number }

/**
 * Each company's place in its sector, per ranked column: 0 is the sector's lowest figure, 100 its highest, ties share
 * the middle of their places. Computed over every company of the list screened (S&P 500, the other Russell 1000
 * members, or both), whatever the other filters; a company without the figure, or alone in its sector with it, has no
 * place.
 */
export function sectorPlaces(rows: Row[]): Map<string, Map<number, SectorPlace>> {
  const out = new Map<string, Map<number, SectorPlace>>();
  for (const column of COLUMNS.filter(RANKED)) {
    const places = new Map<number, SectorPlace>();
    const groups = new Map<string, { cik: number; value: number }[]>();
    for (const row of rows) {
      const value = column.value(row);
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      groups.set(row.sector, [...(groups.get(row.sector) ?? []), { cik: row.cik, value }]);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const sorted = list.map((item) => item.value).sort((a, b) => a - b);
      for (const item of list) {
        const below = sorted.findIndex((value) => value >= item.value);
        const equal = sorted.filter((value) => value === item.value).length;
        places.set(item.cik, { pct: ((below + (equal - 1) / 2) / (list.length - 1)) * 100, of: list.length });
      }
    }
    out.set(column.key, places);
  }
  return out;
}

function PlaceInSector({ place, sector }: { place: SectorPlace | undefined; sector: string }) {
  if (!place) return null;
  const pct = Math.round(place.pct);
  return (
    <div className="desk-sector-place" title={`Higher than ${pct}% of ${sector} (${place.of} companies with this figure)`}>
      <span className="desk-sector-place-track" aria-hidden="true"><span style={{ width: `${Math.max(2, pct)}%` }} /></span>
      <span>{pct}</span>
    </div>
  );
}

function exportCsv(rows: Row[], places: Map<string, Map<number, SectorPlace>> | null) {
  const ranked = places ? COLUMNS.filter((column) => column.csv && RANKED(column)) : [];
  const header = ["ticker", "name", "sector", ...COLUMNS.filter((column) => column.csv).map((column) => column.key), ...ranked.map((column) => `${column.key}SectorPct`)];
  const quote = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const pctOf = (key: string, cik: number) => { const place = places?.get(key)?.get(cik); return place ? String(Math.round(place.pct * 10) / 10) : ""; };
  const lines = [header.join(","), ...rows.map((row) => [row.ticker, row.name, row.sector, ...COLUMNS.filter((column) => column.csv).map((column) => column.csv!(row)), ...ranked.map((column) => pctOf(column.key, row.cik))].map(quote).join(","))];
  const url = URL.createObjectURL(new Blob([`${lines.join("\n")}\n`], { type: "text/csv" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "alpha-engine-screener.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function Screener() {
  useDocumentTitle("Screener");
  const navigate = useNavigate();
  const snapshot = useDeskSnapshot();
  const screen = trpc.desk.screen.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  // the sort, the filters and the switches live in the address, so a screen can be linked and saved
  const sortParam = params.get("sort");
  const sort: { key: string; dir: 1 | -1 } = sortParam ? { key: sortParam.replace(/^-/, ""), dir: sortParam.startsWith("-") ? -1 : 1 } : { key: "marketCap", dir: -1 };
  const filters = useMemo(() => parseFilters(params.getAll("f")).filter((filter) => UNITS[filter.key] && COLUMN_BY_KEY.has(filter.key)), [params]);
  const [saved, setSaved] = useState<SavedScreen[]>(() => readSavedScreens());
  const [naming, setNaming] = useState(false);
  const sector = params.get("sector") ?? "all";
  const researchOnly = params.get("research") === "1";
  const view: View = params.get("view") === "fundamentals" ? "fundamentals" : "performance";
  const figures: Figures = params.get("figures") === "sector" ? "sector" : "values";
  const universe: Universe = params.get("companies") === "others" ? "others" : params.get("companies") === "all" ? "all" : "sp500";
  const columns = useMemo(() => COLUMNS.filter((column) => column.views.includes(view)), [view]);
  // a sort by a column the other view does not show falls back to the market value
  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };
  const setSort = (next: { key: string; dir: 1 | -1 }) => setParam("sort", next.key === "marketCap" && next.dir === -1 ? null : `${next.dir === -1 ? "-" : ""}${next.key}`);
  useEffect(() => {
    if (sort.key !== "ticker" && !columns.some((column) => column.key === sort.key)) setSort({ key: "marketCap", dir: -1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns, sort.key]);
  const setFilters = (next: ScreenFilter[]) => {
    const search = new URLSearchParams(params);
    search.delete("f");
    for (const filter of next) search.append("f", filterParam(filter));
    setParams(search, { replace: true });
  };
  const keep = (list: SavedScreen[]) => {
    setSaved(list);
    try { localStorage.setItem(SAVED_SCREENS_KEY, JSON.stringify(list)); } catch { /* a full or blocked store keeps the list for this visit */ }
  };
  const current = canonicalSearch(params);
  const match = saved.find((screen) => canonicalSearch(new URLSearchParams(screen.search)) === current);

  // every company of the list with its fundamentals row, and their places in their sectors
  const all = useMemo(() => {
    const byCik = new Map((screen.data?.companies ?? []).map((entry) => [entry.cik, entry]));
    const listed = [...(universe !== "others" ? snapshot.data?.companies ?? [] : []), ...(universe !== "sp500" ? snapshot.data?.others ?? [] : [])];
    return listed.map((company): Row => ({ ...company, screen: byCik.get(company.cik) ?? null }));
  }, [snapshot.data, screen.data, universe]);
  // the sectors of the list, in the snapshot's order
  const sectors = useMemo(() => {
    const present = new Set(all.map((company) => company.sector));
    const named = (snapshot.data?.sectors ?? []).map((row) => row.name).filter((name) => present.has(name));
    return [...named, ...[...present].filter((name) => !named.includes(name)).sort()];
  }, [all, snapshot.data]);
  const places = useMemo(() => (figures === "sector" ? sectorPlaces(all) : null), [all, figures]);

  const rows = useMemo(() => {
    const q = query.trim().toUpperCase();
    const found = sort.key === "ticker" ? undefined : COLUMNS.find((entry) => entry.key === sort.key);
    // with places shown, a ranked column sorts by the place in the sector, so each sector's highest come first together
    const byPlace = places && found && RANKED(found) ? places.get(found.key) : undefined;
    const column: Pick<Column, "value"> | undefined = sort.key === "ticker" ? { value: (company) => company.ticker } : byPlace ? { value: (company) => byPlace.get(company.cik)?.pct ?? null } : found;
    const filtered = all.filter(
      (company) =>
        (sector === "all" || company.sector === sector) &&
        (!researchOnly || company.research) &&
        (!q || company.ticker.toUpperCase().includes(q) || company.name.toUpperCase().includes(q)) &&
        filters.every((filter) => passes(filter, COLUMN_BY_KEY.get(filter.key)!.value(company))),
    );
    if (!column) return filtered;
    return [...filtered].sort((a, b) => {
      const x = column.value(a);
      const y = column.value(b);
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [all, places, query, sector, researchOnly, sort.key, sort.dir, filters]);

  if (snapshot.isLoading) return <Shimmer height={600} />;
  if (snapshot.error) return <Notice title="The market snapshot could not be loaded">{snapshot.error.message}</Notice>;
  if (!snapshot.data) return <Notice title="The screener is not ready yet">It is prepared after each market close. Please check back shortly.</Notice>;
  const data = snapshot.data;

  const header = (column: Column) => {
    const active = sort.key === column.key;
    return (
      <th key={column.key} className={column.numeric ? "num" : undefined} title={column.hint} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
        {column.key === "trend" ? (
          column.label
        ) : (
          <button type="button" onClick={() => setSort(active ? { key: column.key, dir: sort.dir === 1 ? -1 : 1 } : { key: column.key, dir: column.numeric ? -1 : 1 })}>
            {column.label} {active && (sort.dir === 1 ? <ArrowUp size={12} style={{ verticalAlign: -1 }} /> : <ArrowDown size={12} style={{ verticalAlign: -1 }} />)}
          </button>
        )}
      </th>
    );
  };

  return (
    <div>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">{UNIVERSE_NAME[universe]} · close of {fmtDate(data.session, "long")}</span>
          <h1>Screener</h1>
          <p className="desk-lede">Filter and sort the S&amp;P 500 and the rest of the Russell 1000. Select a column to sort by it, a row to open the company.</p>
        </div>
      </div>
      <div className="desk-controls">
        {data.others?.length ? <Segmented<Universe> label="Companies" options={UNIVERSES} value={universe} onChange={(next) => setParam("companies", next === "sp500" ? null : next)} /> : null}
        <Segmented<View> label="Columns" options={[{ value: "performance", label: "Performance" }, { value: "fundamentals", label: "Fundamentals" }]} value={view} onChange={(next) => setParam("view", next === "performance" ? null : next)} />
        <Segmented<Figures> label="Figures" options={[{ value: "values", label: "Values" }, { value: "sector", label: "Place in sector" }]} value={figures} onChange={(next) => setParam("figures", next === "values" ? null : next)} />
        <input className="desk-input" type="search" placeholder="Filter by ticker or name" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Filter by ticker or name" style={{ width: 260 }} />
        <select className="desk-select" aria-label="Sector" value={sector} onChange={(event) => setParam("sector", event.target.value === "all" ? null : event.target.value)}>
          <option value="all">All sectors</option>
          {sectors.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
        <label className="desk-check">
          <input type="checkbox" checked={researchOnly} onChange={(event) => setParam("research", event.target.checked ? "1" : null)} />
          Research companies only
        </label>
        <span className="desk-muted" style={{ marginLeft: "auto", fontSize: 13 }}>
          {rows.length} of {all.length} companies
        </span>
        <button type="button" className="desk-button" onClick={() => exportCsv(rows, places)}>
          <Download size={15} aria-hidden="true" /> Export CSV
        </button>
      </div>
      <div className="desk-controls desk-screen-filters">
        {filters.map((filter) => (
          <FilterChip
            key={filter.key}
            filter={filter}
            onChange={(next) => setFilters(filters.map((entry) => (entry.key === next.key ? next : entry)))}
            onRemove={() => setFilters(filters.filter((entry) => entry.key !== filter.key))}
          />
        ))}
        <select className="desk-select" aria-label="Add a filter" value="" onChange={(event) => { if (event.target.value) setFilters([...filters, { key: event.target.value, min: null, max: null }]); }}>
          <option value="">{filters.length ? "Add another filter…" : "Filter by a figure…"}</option>
          {FILTERABLE.filter((column) => !filters.some((filter) => filter.key === column.key)).map((column) => <option key={column.key} value={column.key}>{FILTER_LABEL[column.key] ?? column.label}</option>)}
        </select>
        <span style={{ marginLeft: "auto", display: "inline-flex", gap: 8, alignItems: "center" }}>
          <select className="desk-select" aria-label="Saved screens" value={match?.name ?? ""} onChange={(event) => { const screen = saved.find((entry) => entry.name === event.target.value); if (screen) setParams(new URLSearchParams(screen.search)); }}>
            <option value="">{saved.length ? "Saved screens…" : "No saved screens"}</option>
            {saved.map((screen) => <option key={screen.name} value={screen.name}>{screen.name}</option>)}
          </select>
          {naming ? (
            <input
              className="desk-input"
              autoFocus
              aria-label="Name of the screen"
              placeholder="Name, then Enter"
              style={{ width: 180 }}
              onBlur={() => setNaming(false)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setNaming(false);
                if (event.key === "Enter" && event.currentTarget.value.trim()) {
                  keep(saveScreen(saved, { name: event.currentTarget.value, search: params.toString() }));
                  setNaming(false);
                }
              }}
            />
          ) : (
            <button type="button" className="desk-button" onClick={() => setNaming(true)}>Save screen</button>
          )}
          {match && <button type="button" className="desk-button" onClick={() => keep(saved.filter((screen) => screen.name !== match.name))}>Delete “{match.name}”</button>}
        </span>
      </div>
      <Card flush>
        <div className="desk-table-wrap scroll">
          <table className="desk-table">
            <thead>
              <tr>
                <th>
                  <button type="button" onClick={() => setSort(sort.key === "ticker" ? { key: "ticker", dir: sort.dir === 1 ? -1 : 1 } : { key: "ticker", dir: 1 })}>Company</button>
                </th>
                <th>Sector</th>
                {columns.map(header)}
              </tr>
            </thead>
            <tbody>
              {rows.map((company) => (
                <tr key={company.cik} onClick={() => navigate(`/desk/company/${encodeURIComponent(company.ticker)}`)}>
                  <td>
                    <CompanyLink company={company} className="company-cell">
                      <span className="desk-ticker">{company.ticker}{company.research && <span className="desk-badge accent" style={{ marginLeft: 6, height: 18, fontSize: 10.5 }}>Research</span>}</span>
                      <span>{company.name}</span>
                    </CompanyLink>
                  </td>
                  <td className="desk-ink-2" style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis" }}>{company.sector}</td>
                  {columns.map((column) => (
                    <td key={column.key} className={column.numeric ? "num" : undefined}>
                      {column.render(company)}
                      {places && RANKED(column) && <PlaceInSector place={places.get(column.key)?.get(company.cik)} sector={company.sector} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="desk-muted" style={{ fontSize: 12.5, marginTop: 10 }}>
        Prices are daily closes adjusted for splits and dividends; volatility is the annualized spread of the last 20
        daily returns; report dates are projected from each company's own calendar. Market value, yield and beta are
        Schwab's figures.
        {" "}A range filter keeps the companies whose figure lies within it, both ends included; a company without the figure is left out (a loss has no P/E). Saved screens are kept in this browser.
        {places ? " Under each figure, its place in the company's sector: 0 is the sector's lowest, 100 its highest (the share of the sector's companies below it); a ranked column then sorts by that place, so each sector's highest come first together." : ""}
      </p>
      <p className="desk-muted" style={{ fontSize: 12.5, marginTop: 6 }}>
        Fundamentals are read from the companies' own filings (standard fundamentals{screen.data ? ` ${screen.data.standard}` : ""}): the four quarters
        ending at the quarter named in the row, in the latest filed figures. Earnings per share are diluted and on today's
        share basis, and P/E is the price over them. A grey figure is Schwab's, where the filings data has no per-share
        figure for the company. Volume is the mean dollars traded a day over three months{screen.data?.pricesAsOf ? `, to ${fmtDate(screen.data.pricesAsOf, "long")}` : ""}{universe !== "sp500" ? "; for the Russell companies outside the S&P 500, which have no standard prices yet, from the stored daily closes and volumes (Stooq's history, then Schwab's bars)" : ""}.
        {screen.error ? " The fundamentals file could not be read, so those columns are empty." : ""}
      </p>
      <DevNotes page="screener" />
    </div>
  );
}
