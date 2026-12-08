import { useMemo, useState, type ReactElement } from "react";
import { useNavigate } from "react-router";
import type { DeskOptionLatest } from "@contracts/desk-company";
import { DESK_PERIODS, type DeskCompany, type DeskPeriod } from "@contracts/desk-snapshot";
import { trpc } from "@/providers/trpc";
import { VOLATILITY_HUES, divergingColor, pairColor, type ChartPalette } from "../charts/color";
import { DivergingLegend, MarketMap, MeasureLegend, type MapMeasure } from "../charts/MarketMap";
import { useWidth } from "../charts/scale";
import { Card, CompanyLink, Delta, Notice, Segmented, Shimmer } from "../components";
import { useDesk, useDocumentTitle } from "../context";
import { deskCompanies, deskView, INDEX_FILTERS, periodLabel, useDeskSnapshot, useIndexFilter } from "../data";
import { IndexFilter } from "../IndexFilter";
import { DevNotes } from "../DevNotes";
import { fmtCap, fmtClock, fmtDate, fmtNum, fmtPct, fmtPrice } from "../format";

const PERIOD_OPTIONS = DESK_PERIODS.map((period) => ({ value: period, label: periodLabel(period) }));

type ColorBy = "return" | "reaction" | "richness" | "rank";
/** The reaction scale's ends, and implied against realized volatility's (in volatility points). */
const REACTION_LIMIT = 0.1;
const RICHNESS_LIMIT = 0.15;

const ordinal = (share: number) => {
  const n = Math.round(share * 100);
  const tail = n % 100 >= 11 && n % 100 <= 13 ? "th" : n % 10 === 1 ? "st" : n % 10 === 2 ? "nd" : n % 10 === 3 ? "rd" : "th";
  return `${n}${tail}`;
};
const points = (value: number | null) => (value === null ? "no reading" : `${value >= 0.0005 ? "+" : value <= -0.0005 ? "−" : "±"}${fmtNum(Math.abs(value) * 100, 1)} pt`);

/** The map's readings other than the period's return, with their legends; the option readings come from each company's latest evening chain. */
export function mapMeasure(colorBy: Exclude<ColorBy, "return">, palette: ChartPalette, hues: { high: string; low: string }, options: Map<number, DeskOptionLatest>): { measure: MapMeasure; legend: ReactElement } {
  if (colorBy === "reaction") {
    const color = (value: number | null) => divergingColor(value, REACTION_LIMIT, palette);
    return {
      measure: {
        label: "Move on its last report",
        value: (company) => company.lastEarningsReaction,
        color,
        format: (value) => (value === null ? "no report" : fmtPct(value, Math.abs(value) >= 0.1 ? 0 : 1)),
        rows: (company) => [["Report", fmtDate(company.lastEarnings, "medium")]],
      },
      legend: <MeasureLegend label="Color scale from a 10% fall to a 10% rise on the report" stops={Array.from({ length: 11 }, (_, k) => color(((k - 5) / 5) * REACTION_LIMIT))} labels={["−10%", "0%", "+10%"]} />,
    };
  }
  const reading = (company: DeskCompany) => options.get(company.cik) ?? null;
  if (colorBy === "richness") {
    const color = (value: number | null) => pairColor(value, RICHNESS_LIMIT, palette.mid, hues.high, hues.low);
    return {
      measure: {
        label: "Implied (30 days) minus realized (21 days)",
        value: (company) => {
          const latest = reading(company);
          return latest && latest.rv21 !== null ? latest.iv30 - latest.rv21 : null;
        },
        color,
        format: points,
        rows: (company) => {
          const latest = reading(company);
          return latest ? [["Implied, 30 days", fmtPct(latest.iv30, 1, false)], ["Realized, 21 days", fmtPct(latest.rv21, 1, false)], ["Chain of", fmtDate(latest.session, "medium")]] : [];
        },
      },
      legend: <MeasureLegend label="Color scale from implied volatility 15 points below realized to 15 points above" stops={Array.from({ length: 11 }, (_, k) => color(((k - 5) / 5) * RICHNESS_LIMIT))} labels={["implied 15 pt below", "equal", "15 pt above"]} />,
    };
  }
  const color = (value: number | null) => pairColor(value === null ? null : value - 0.5, 0.5, palette.mid, hues.high, hues.low);
  return {
    measure: {
      label: "Implied volatility's place in its year",
      value: (company) => reading(company)?.percentile ?? null,
      color,
      format: (value) => (value === null ? "no reading" : ordinal(value)),
      rows: (company) => {
        const latest = reading(company);
        return latest ? [["Implied, 30 days", fmtPct(latest.iv30, 1, false)], ["Year's range", `${fmtPct(latest.low, 0, false)} – ${fmtPct(latest.high, 0, false)}`], ["Readings in the year", String(latest.window)]] : [];
      },
    },
    legend: <MeasureLegend label="Color scale from the year's lowest implied volatility to its highest" stops={Array.from({ length: 11 }, (_, k) => color(k / 10))} labels={["year's low", "median", "year's high"]} />,
  };
}

export default function Markets() {
  useDocumentTitle("Markets");
  const navigate = useNavigate();
  const { palette, theme, isPresentation, audienceReady } = useDesk();
  const snapshot = useDeskSnapshot();
  const [period, setPeriod] = useState<DeskPeriod>("d1");
  const [colorBy, setColorBy] = useState<ColorBy>("return");
  // option readings are for the owner and NDA reviewers, and are asked for only when the map is colored by one
  const usesOptions = colorBy === "richness" || colorBy === "rank";
  const optionMarket = trpc.desk.optionMarket.useQuery(undefined, { enabled: audienceReady && isPresentation && usesOptions, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const options = useMemo(() => new Map((optionMarket.data?.companies ?? []).map((row) => [row.cik, row.latest])), [optionMarket.data]);
  const hues = VOLATILITY_HUES[theme.resolved === "dark" ? "dark" : "light"];
  const colored = useMemo(() => (colorBy === "return" ? null : mapMeasure(colorBy, palette, hues, options)), [colorBy, palette, hues, options]);
  const [sizeBy, setSizeBy] = useState<"cap" | "equal">("cap");
  const [view, setView] = useState<"map" | "table">("map");
  const [sector, setSector] = useState("all");
  const [index, setIndex] = useIndexFilter();
  const [frame, width] = useWidth<HTMLDivElement>();
  const data = snapshot.data;
  const companies = useMemo(() => deskCompanies(data, index).filter((company) => sector === "all" || company.sector === sector), [data, index, sector]);
  const tableRows = useMemo(() => {
    const value = (company: DeskCompany) => (colored ? colored.measure.value(company) : company.returns[period]);
    return [...companies].sort((a, b) => (value(b) ?? -Infinity) - (value(a) ?? -Infinity));
  }, [companies, period, colored]);

  if (snapshot.isLoading) return <Shimmer height={640} />;
  if (snapshot.error) return <Notice title="The market snapshot could not be loaded">{snapshot.error.message}</Notice>;
  if (!data) return <Notice title="The market map is not ready yet">It is prepared after each market close. Please check back shortly.</Notice>;

  const height = Math.round(Math.max(420, Math.min(760, (width || 1200) * 0.56)));
  const indexView = deskView(data, index);
  const sectors = indexView.sectors.filter((row) => row.name !== "Other");
  const indexLabel = INDEX_FILTERS.find((option) => option.value === index)!.label;

  return (
    <div>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">
            {data.live
              ? <>{indexLabel} · {fmtDate(data.session, "long")} · <span className="desk-live-dot" aria-hidden="true" />Live · prices as of {fmtClock(data.live.asOf)}, refreshed every 5 minutes</>
              : <>{indexLabel} · close of {fmtDate(data.session, "long")}</>}
          </span>
          <h1>Market map</h1>
          <p className="desk-lede">Every company we hold, or the members of the index chosen, grouped by sector, sized by market value and colored by its return, or by its move on its last report, or by its options' volatility. Hover a tile for the details, select it to open the company.</p>
        </div>
      </div>

      <div className="desk-controls">
        <IndexFilter snapshot={data} value={index} onChange={setIndex} />
        <select className="desk-select" aria-label="Color by" value={colorBy} onChange={(event) => setColorBy(event.target.value as ColorBy)}>
          <option value="return">Color: return</option>
          <option value="reaction">Color: move on the last report</option>
          {isPresentation && <option value="richness">Color: implied against realized volatility</option>}
          {isPresentation && <option value="rank">Color: implied volatility in its year</option>}
        </select>
        {(colorBy === "return" || view === "table") && <Segmented label="Return period" options={PERIOD_OPTIONS} value={period} onChange={setPeriod} />}
        <Segmented label="Tile size" options={[{ value: "cap", label: "Market value" }, { value: "equal", label: "Equal" }]} value={sizeBy} onChange={setSizeBy} />
        <select className="desk-select" aria-label="Sector" value={sector} onChange={(event) => setSector(event.target.value)}>
          <option value="all">All sectors</option>
          {indexView.sectors.map((row) => <option key={row.name} value={row.name}>{row.name}</option>)}
        </select>
        <Segmented label="View" options={[{ value: "map", label: "Map" }, { value: "table", label: "Table" }]} value={view} onChange={setView} />
        <span style={{ marginLeft: "auto" }}>{colored ? colored.legend : <DivergingLegend period={period} palette={palette} />}</span>
      </div>

      <div ref={frame}>
        {view === "map" ? (
          <>
            {usesOptions && optionMarket.data && <p className="desk-muted" style={{ fontSize: 12.5, margin: "0 0 8px" }}>Options of {optionMarket.data.companies.length.toLocaleString("en-US")} companies, from the evening chains of {fmtDate(optionMarket.data.session, "medium")}; a grey tile has no reading.</p>}
            {usesOptions && optionMarket.isLoading && <p className="desk-muted" style={{ fontSize: 12.5, margin: "0 0 8px" }}>Reading the option chains…</p>}
            <MarketMap companies={companies} period={period} sizeBy={sizeBy} height={height} palette={palette} measure={colored?.measure} onOpen={(company) => navigate(`/desk/company/${encodeURIComponent(company.ticker)}`)} />
          </>
        ) : (
          <Card flush>
            <div className="desk-table-wrap scroll">
              <table className="desk-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Sector</th>
                    <th className="num">Close</th>
                    <th className="num">{periodLabel(period)}</th>
                    {colored && <th className="num">{colored.measure.label}</th>}
                    <th className="num">Market value</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((company) => (
                    <tr key={company.cik} onClick={() => navigate(`/desk/company/${encodeURIComponent(company.ticker)}`)}>
                      <td>
                        <CompanyLink company={company} className="company-cell">
                          <span className="desk-ticker">{company.ticker}</span>
                          <span>{company.name}</span>
                        </CompanyLink>
                      </td>
                      <td className="desk-ink-2">{company.sector}</td>
                      <td className="num">{fmtPrice(company.close)}</td>
                      <td className="num"><Delta value={company.returns[period]} digits={2} /></td>
                      {colored && <td className="num">{colored.measure.format(colored.measure.value(company))}</td>}
                      <td className="num">{fmtCap(company.marketCap)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      <h2 className="desk-section-title">Sectors across periods</h2>
      <Card flush>
        <div className="desk-table-wrap">
          <table className="desk-table">
            <thead>
              <tr>
                <th>Sector</th>
                <th className="num">Companies</th>
                <th className="num">Market value</th>
                {DESK_PERIODS.map((key) => <th key={key} className="num">{periodLabel(key)}</th>)}
                <th className="num">Up / down today</th>
              </tr>
            </thead>
            <tbody>
              {sectors.map((row) => (
                <tr key={row.name} onClick={() => navigate(`/desk/screener?sector=${encodeURIComponent(row.name)}`)}>
                  <td style={{ fontWeight: 560 }}>{row.name}</td>
                  <td className="num">{row.companies}</td>
                  <td className="num">{fmtCap(row.marketCap)}</td>
                  {DESK_PERIODS.map((key) => <td key={key} className="num"><Delta value={row.returns[key]} digits={key === "d1" || key === "w1" ? 2 : 1} /></td>)}
                  <td className="num desk-ink-2">{row.advancers} / {row.decliners}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="desk-muted" style={{ fontSize: 12.5, marginTop: 10 }}>
        Sector returns are weighted by market value. Returns use stored daily closes, adjusted for splits and dividends; the
        one-week to one-year columns compare with the last close on or before the same calendar date.
      </p>
      <DevNotes page="markets" />
    </div>
  );
}
