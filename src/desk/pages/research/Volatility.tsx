/**
 * Volatility across every company we hold with listed options (the index filter narrows it): each company's 30-day
 * at-the-money implied volatility from the latest evening chain
 * against the volatility the stock delivered over 21 sessions, where today's reading stands in its year, the term
 * structure and the skew (option standard o1 carried forward from the nightly Schwab chains:
 * scripts/build-option-history.mts, option-market.json), with a position-sizing tool. Owner and NDA reviewers.
 */
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import type { DeskOptionLatest } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { trpc } from "@/providers/trpc";
import { ScatterChart } from "../../charts/ScatterChart";
import { Card, CompanyLink, Delta, Kpi, Notice, Segmented, Shimmer } from "../../components";
import { useDesk, useDocumentTitle } from "../../context";
import { deskCompanies, INDEX_COMPANIES, INDEX_FILTERS, nextReportDate, useDeskSnapshot, useIndexFilter } from "../../data";
import { DevNotes } from "../../DevNotes";
import { fmtDate, fmtPct, fmtPrice } from "../../format";
import { IndexFilter } from "../../IndexFilter";
import { EvidenceNote, ResearchFrame } from "../../ResearchParts";

interface Row {
  company: DeskCompany;
  latest: DeskOptionLatest;
  spread: number | null;
}

type SortKey = "spread" | "iv30" | "rv21" | "rank" | "termSlope" | "skew30";

const sortValue = (row: Row, key: SortKey): number | null => (key === "spread" ? row.spread : row.latest[key]);

/** Volatility points as "+3.2" (percentage points). */
function pts(value: number | null): string {
  return value === null ? "—" : fmtPct(value, 1).replace("%", "");
}

/** One standard deviation of the price over 30 calendar days, from an annualized volatility. */
export const monthMove = (volatility: number) => volatility * Math.sqrt(30 / 365);

export default function Volatility() {
  useDocumentTitle("Volatility");
  const navigate = useNavigate();
  const { palette, isPresentation } = useDesk();
  const snapshot = useDeskSnapshot();
  const market = trpc.desk.optionMarket.useQuery(undefined, { enabled: isPresentation, staleTime: 30 * 60_000 });
  const [sort, setSort] = useState<SortKey>("spread");
  const [sector, setSector] = useState("");
  const [focus, setFocus] = useState<string>("");
  const [source, setSource] = useState<"iv" | "rv">("iv");
  const [target, setTarget] = useState(20);
  const [capital, setCapital] = useState(100_000);
  const [index, setIndex] = useIndexFilter();
  const all = useMemo(() => {
    const byCik = new Map(deskCompanies(snapshot.data, index).map((company) => [company.cik, company]));
    return (market.data?.companies ?? []).flatMap((entry) => {
      const company = byCik.get(entry.cik);
      return company && entry.latest ? [{ company, latest: entry.latest, spread: entry.latest.rv21 === null ? null : entry.latest.iv30 - entry.latest.rv21 }] : [];
    });
  }, [snapshot.data, market.data, index]);
  const sectors = useMemo(() => [...new Set(all.map((row) => row.company.sector))].sort(), [all]);
  const rows = useMemo(() => (sector ? all.filter((row) => row.company.sector === sector) : all), [all, sector]);
  const sorted = useMemo(() => [...rows].sort((a, b) => (sortValue(b, sort) ?? -Infinity) - (sortValue(a, sort) ?? -Infinity)), [rows, sort]);
  const points = useMemo(() => rows.filter((row) => row.latest.rv21 !== null).map((row) => ({ id: row.company.ticker, label: `${row.company.ticker} · ${row.company.name}`, x: row.latest.rv21!, y: row.latest.iv30 })), [rows]);
  const extremes = useMemo(() => {
    const bySpread = rows.filter((row) => row.spread !== null).sort((a, b) => b.spread! - a.spread!);
    return [...bySpread.slice(0, 3), ...bySpread.slice(-3)].map((row) => row.company.ticker);
  }, [rows]);

  if (snapshot.isLoading || market.isLoading) return <ResearchFrame><Shimmer height={520} /></ResearchFrame>;
  if (snapshot.error) return <ResearchFrame><Notice title="The market snapshot could not be loaded">{snapshot.error.message}</Notice></ResearchFrame>;
  if (!all.length || !market.data) {
    return (
      <ResearchFrame>
        <Notice title="No option readings yet">{market.data?.companies.length ? `No company of the ${INDEX_FILTERS.find((option) => option.value === index)?.label ?? "list"} has an option reading in this file: it was built before the Russell companies' chains were read. The nightly build adds them.` : "The option history is built every evening after the Schwab chains (job option-history); this page fills once it has run."}</Notice>
        {snapshot.data && <div className="desk-controls"><IndexFilter snapshot={snapshot.data} value={index} onChange={setIndex} /></div>}
        <DevNotes page="volatility" />
      </ResearchFrame>
    );
  }

  const selected = all.find((row) => row.company.ticker === focus) ?? sorted[0] ?? all[0];
  const forecast = source === "iv" ? selected.latest.iv30 : selected.latest.rv21;
  const scalar = forecast ? Math.min(1, Math.max(0.25, target / 100 / forecast)) : null;
  const exposure = scalar === null ? null : capital * scalar;
  const richer = all.filter((row) => (row.spread ?? 0) > 0).length;
  const ranked = all.filter((row) => row.latest.percentile !== null);
  const high = ranked.filter((row) => row.latest.percentile! >= 0.8).length;
  const session = market.data.session;

  return (
    <ResearchFrame>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Research · option chains of the {fmtDate(session)} close · {all.length.toLocaleString("en-US")} {INDEX_COMPANIES[index]}</span>
          <h1>Volatility</h1>
          <p className="desk-lede">How much movement the options price in, against how much each stock has actually moved, and where that price stands in its year. A forecast of size for sizing positions and reading reactions — not of direction.</p>
        </div>
      </div>

      <EvidenceNote family="iv-rv" />

      <div className="desk-kpis four">
        <Kpi label="Forecast quality (rank IC)" value="0.80" note="implied · 0.67 for realized" />
        <Kpi label="Outcome inside the expected move" value="62.3%" note="implied · 59.5% for realized" />
        <Kpi label="Options richer than realized" value={`${richer.toLocaleString("en-US")} of ${all.length.toLocaleString("en-US")}`} note="30-day implied above 21-session realized, today" />
        <Kpi label="Implied high for its year" value={`${high.toLocaleString("en-US")} of ${ranked.length.toLocaleString("en-US")}`} note="above 80% of the year's readings" />
      </div>

      <div className="desk-grid">
        <Card className="desk-span-7" title="Implied against realized" subtitle={`30-day at-the-money implied volatility against realized over 21 sessions${sector ? ` · ${sector}` : ""} · above the line the options price more movement than the stock delivered`}>
          <ScatterChart
            points={points}
            xLabel="Realized volatility, 21 sessions"
            yLabel="Implied volatility, 30 days"
            format={(value) => fmtPct(value, 0, false)}
            diagonalLabel="implied = realized"
            labelled={extremes}
            palette={palette}
            onOpen={(ticker) => navigate(`/desk/company/${encodeURIComponent(ticker)}`)}
          />
        </Card>

        <Card className="desk-span-5" title="Position sizing" subtitle="Scale a position so its expected volatility meets a target (bounded between a quarter and the whole)">
          <div style={{ display: "grid", gap: 14 }}>
            <label className="desk-field">
              Company
              <select className="desk-select" value={selected.company.ticker} onChange={(event) => setFocus(event.target.value)}>
                {[...all].sort((a, b) => a.company.ticker.localeCompare(b.company.ticker)).map((row) => <option key={row.company.cik} value={row.company.ticker}>{row.company.ticker} · {row.company.name}</option>)}
              </select>
            </label>
            <Segmented label="Volatility forecast" options={[{ value: "iv", label: "Implied, 30 days" }, { value: "rv", label: "Realized, 21 sessions" }]} value={source} onChange={setSource} />
            <label className="desk-field">
              <span>Target annual volatility: <output>{target}%</output></span>
              <input type="range" min={5} max={60} step={1} value={target} onChange={(event) => setTarget(Number(event.target.value))} />
            </label>
            <label className="desk-field">
              Reference capital, USD
              <input className="desk-input" type="number" min={0} step={1000} value={capital} onChange={(event) => setCapital(Math.max(0, Number(event.target.value) || 0))} />
            </label>
            <div className="desk-stats" style={{ gridTemplateColumns: "1fr" }}>
              <div className="desk-stat"><span>Forecast volatility</span><strong>{fmtPct(forecast, 1, false)}</strong></div>
              <div className="desk-stat"><span>Share of the full position</span><strong>{scalar === null ? "—" : fmtPct(scalar, 0, false)}</strong></div>
              <div className="desk-stat"><span>Scaled exposure</span><strong>{exposure === null ? "—" : fmtPrice(exposure)}</strong></div>
              <div className="desk-stat"><span>One standard deviation over 30 days, on that exposure</span><strong>{exposure === null || forecast === null ? "—" : `±${fmtPrice(exposure * monthMove(forecast))}`}</strong></div>
            </div>
            <p className="desk-muted" style={{ margin: 0, fontSize: 12 }}>
              share = target ÷ forecast, kept between 25% and 100%; one standard deviation = forecast × √(30 ÷ 365). It is a scenario size, not a maximum loss. The method is in the <Link className="desk-link" to="/desk/research/library/volatility-handbook">handbook</Link>.
            </p>
          </div>
        </Card>

        <Card className="desk-span-12" flush title="All companies with option data" subtitle={`Volatilities are annualized · read from each company's evening chain of ${fmtDate(session, "medium")} the way the option standard ${market.data.standard.build} reads them · rank: where today's 30-day reading sits between the year's lowest and highest`}
          action={
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              {snapshot.data && <IndexFilter snapshot={snapshot.data} value={index} onChange={setIndex} />}
              <select className="desk-select" aria-label="Sector" value={sector} onChange={(event) => setSector(event.target.value)}>
                <option value="">All sectors</option>
                {sectors.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
              <Segmented label="Sort by" options={[{ value: "spread", label: "Implied − realized" }, { value: "iv30", label: "Implied" }, { value: "rv21", label: "Realized" }, { value: "rank", label: "Rank in year" }, { value: "termSlope", label: "Term slope" }, { value: "skew30", label: "Skew" }]} value={sort} onChange={setSort} />
            </div>
          }>
          <div className="desk-table-wrap scroll">
            <table className="desk-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th className="num">Close</th>
                  <th className="num">Realized 21d</th>
                  <th className="num">Implied 30d</th>
                  <th className="num">Implied 60d</th>
                  <th className="num">Implied 91d</th>
                  <th className="num">Implied − realized</th>
                  <th className="num">Rank in year</th>
                  <th className="num">Year's range</th>
                  <th className="num">Term slope</th>
                  <th className="num">Skew 25Δ</th>
                  <th>Next report</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((row) => (
                  <tr key={row.company.cik} onClick={() => navigate(`/desk/company/${encodeURIComponent(row.company.ticker)}`)}>
                    <td>
                      <CompanyLink company={row.company} className="company-cell">
                        <span className="desk-ticker">{row.company.ticker}</span>
                        <span>{row.company.name}</span>
                      </CompanyLink>
                    </td>
                    <td className="num">{fmtPrice(row.company.close)}</td>
                    <td className="num">{fmtPct(row.latest.rv21, 1, false)}</td>
                    <td className="num">{fmtPct(row.latest.iv30, 1, false)}</td>
                    <td className="num">{fmtPct(row.latest.iv60, 1, false)}</td>
                    <td className="num">{fmtPct(row.latest.iv91, 1, false)}</td>
                    <td className="num"><Delta value={row.spread} digits={1} /></td>
                    <td className="num">{fmtPct(row.latest.rank, 0, false)}</td>
                    <td className="num desk-ink-2">{row.latest.low === null || row.latest.high === null ? "—" : `${fmtPct(row.latest.low, 0, false)}–${fmtPct(row.latest.high, 0, false)}`}</td>
                    <td className="num">{pts(row.latest.termSlope)}</td>
                    <td className="num">{pts(row.latest.skew30)}</td>
                    <td className="desk-ink-2">{nextReportDate(row.company)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <EvidenceNote family="options-at-release" />
      <DevNotes page="volatility" />
    </ResearchFrame>
  );
}
