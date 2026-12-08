import { lazy, Suspense, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { trpc } from "@/providers/trpc";
import { Card, CompanyLink, Kpi, Segmented, Shimmer } from "../../components";
import { useDocumentTitle } from "../../context";
import { allCompanies, indexCiks, useDeskSnapshot, useIndexFilter, useReport } from "../../data";
import { DevNotes } from "../../DevNotes";
import { fmtCap, fmtDate, fmtNum, fmtPct } from "../../format";
import { IndexFilter } from "../../IndexFilter";
import { EvidenceNote, ResearchFrame } from "../../ResearchParts";
import MarketExpectationsCard from "../../components/MarketExpectationsCard";
import { MacroBackdropRows } from "../../MacroBackdrop";
import MacroReactions from "./MacroReactions";

interface ScenarioReport {
  generatedAt: string;
  scenarios: {
    channel: string;
    shock: number;
    baseline: { seriesId: string; value: number; scenarioValue: number; unit: string; observationPeriod: string };
    impacts: { ticker: string; status: string; metrics: { name: string; value: number; unit: string; impactType: string }[] }[];
  }[];
}

const CHANNEL_LABEL: Record<string, string> = { rates: "Rates", oil: "Oil", usd: "Dollar", credit: "Credit spreads" };
type Shock = "0.005" | "0.01" | "0.02";
type View = "backdrop" | "scenarios";
/** Rows of the rate table before "Show all". */
export const RATE_ROWS = 50;
// the scenario engine and its evidence files are loaded only when the view is opened
const MacroScenarios = lazy(() => import("./MacroScenarios"));

export default function Macro() {
  useDocumentTitle("Macro");
  const snapshot = useDeskSnapshot();
  const macro = trpc.dashboard.macro.useQuery(undefined, { staleTime: 10 * 60_000 });
  // the balance sheets come from the standard fundamentals of every company we hold (the Screener's file)
  const screen = trpc.desk.screen.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const scenarios = useReport<ScenarioReport>("macro-scenarios.json");
  const [shock, setShock] = useState<Shock>("0.01");
  const size = Number(shock);
  const [index, setIndex] = useIndexFilter();
  const [all, setAll] = useState(false);
  const [params, setParams] = useSearchParams();
  const view: View = params.get("view") === "scenarios" ? "scenarios" : "backdrop";
  const setView = (next: View) => {
    const updated = new URLSearchParams(params);
    if (next === "backdrop") updated.delete("view");
    else updated.set("view", next);
    setParams(updated, { replace: true });
  };

  const rows = useMemo(() => {
    if (!snapshot.data || !screen.data) return [];
    const keep = indexCiks(snapshot.data, index);
    const byCik = new Map(allCompanies(snapshot.data).map((company) => [company.cik, company]));
    const seen = new Set<number>();
    return screen.data.companies
      .filter((row) => keep.has(row.cik) && byCik.has(row.cik) && row.debt != null && row.debt > 0 && !seen.has(row.cik) && Boolean(seen.add(row.cik)))
      .map((row) => {
        const debt = row.debt!;
        const earns = row.operatingIncome != null && row.operatingIncome > 0 ? row.operatingIncome : null;
        const cost = debt * size;
        return { row, company: byCik.get(row.cik)!, debt, cost, burden: earns ? debt / earns : null, share: earns ? cost / earns : null, cover: row.cash != null ? row.cash / debt : null };
      })
      .sort((a, b) => (b.share ?? -1) - (a.share ?? -1) || b.debt - a.debt);
  }, [snapshot.data, screen.data, index, size]);
  const shown = all ? rows : rows.slice(0, RATE_ROWS);

  const channels = (scenarios.data?.scenarios ?? []).map((scenario) => ({
    channel: scenario.channel,
    baseline: scenario.baseline,
    computable: scenario.impacts.filter((impact) => impact.status === "computable").length,
    historical: scenario.impacts.filter((impact) => impact.status === "historical_only").length,
    total: scenario.impacts.length,
  }));

  return (
    <ResearchFrame>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Research · rates, credit, oil and the dollar against company balance sheets</span>
          <h1>Macro</h1>
          <p className="desk-lede">The latest macro readings, how each share has moved with rates, oil, the dollar and credit spreads, and what such a move would cost each company at most, taken from its own filings.</p>
        </div>
        <Segmented<View> label="Macro view" options={[{ value: "backdrop", label: "Backdrop and rates" }, { value: "scenarios", label: "Scenarios" }]} value={view} onChange={setView} />
      </div>

      <EvidenceNote family="macro" />

      {view === "scenarios" ? (
        <div className="desk-grid">
          <Suspense fallback={<Shimmer height={420} />}><MacroScenarios /></Suspense>
        </div>
      ) : (
      <div className="desk-grid">
        <MarketExpectationsCard />
        <Card className="desk-span-4" title="Backdrop" subtitle="Latest published values (FRED) · change against the period before · the trend and the next release">
          {macro.isLoading ? (
            <Shimmer height={220} />
          ) : macro.data?.length ? (
            <MacroBackdropRows points={macro.data} />
          ) : (
            <div className="desk-empty">No macro readings are stored yet.</div>
          )}
        </Card>

        <Card className="desk-span-8" title="What can be computed today" subtitle="Per shock channel: companies whose filings give enough to put a number on it">
          {scenarios.isLoading ? (
            <Shimmer height={220} />
          ) : channels.length ? (
            <div className="desk-kpis four" style={{ marginBottom: 0 }}>
              {channels.map((channel) => (
                <Kpi
                  key={channel.channel}
                  label={CHANNEL_LABEL[channel.channel] ?? channel.channel}
                  value={`${channel.computable} of ${channel.total}`}
                  note={`${channel.historical} with old evidence only · baseline ${channel.baseline.seriesId} ${fmtNum(channel.baseline.value, 2)} on ${fmtDate(channel.baseline.observationPeriod, "short")}`}
                />
              ))}
            </div>
          ) : (
            <div className="desk-empty">The scenario report has not been built.</div>
          )}
          <p className="desk-muted" style={{ fontSize: 12.5, margin: "12px 0 0" }}>
            Oil exposure is tagged by few companies, so rates, credit and the dollar cover most of the list. Every company's figure with its evidence, for a move of your own size, is under <button type="button" className="desk-link" style={{ border: "none", background: "transparent", padding: 0, font: "inherit", cursor: "pointer" }} onClick={() => setView("scenarios")}>Scenarios</button>.
          </p>
        </Card>

        <MacroReactions />

        <Card
          className="desk-span-12"
          flush
          title="Rate sensitivity of the balance sheet"
          subtitle="Upper bound: all debt reprices at once, no hedges, no fixed-rate share — a ranking of who carries the most debt against what the business earns, not a forecast of interest expense"
          action={
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              {snapshot.data && <IndexFilter snapshot={snapshot.data} value={index} onChange={(next) => { setIndex(next); setAll(false); }} />}
              <Segmented label="Rate move" options={[{ value: "0.005", label: "+0.5 pt" }, { value: "0.01", label: "+1 pt" }, { value: "0.02", label: "+2 pt" }]} value={shock} onChange={setShock} />
            </div>
          }
        >
          {screen.isLoading || snapshot.isLoading ? (
            <Shimmer height={320} />
          ) : screen.error ? (
            <div className="desk-empty" style={{ padding: 20 }}>{screen.error.message}</div>
          ) : !screen.data ? (
            <div className="desk-empty" style={{ padding: 20 }}>The desk's company files have not been built.</div>
          ) : rows.length ? (
            <div className="desk-table-wrap scroll">
              <table className="desk-table">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Sector</th>
                    <th className="num">Debt</th>
                    <th className="num">Debt ÷ operating income</th>
                    <th className="num">Cash ÷ debt</th>
                    <th className="num">Interest expense, a year</th>
                    <th className="num">Cost of the move, a year</th>
                    <th className="num">Share of operating income</th>
                    <th>Quarter ended</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(({ row, company, debt, cost, burden, share, cover }) => (
                    <tr key={row.cik} style={{ cursor: "default" }}>
                      <td><CompanyLink company={company} className="company-cell"><span className="desk-ticker">{company.ticker}</span><span>{company.name}</span></CompanyLink></td>
                      <td className="desk-ink-2">{company.sector ?? "—"}</td>
                      <td className="num">{fmtCap(debt)}</td>
                      <td className="num" title={burden === null ? "No operating income above zero over the last four quarters" : undefined}>{burden === null ? "—" : `${fmtNum(burden, burden >= 100 ? 0 : burden >= 10 ? 1 : 2)}×`}</td>
                      <td className="num">{cover === null ? "—" : `${fmtNum(cover, 2)}×`}</td>
                      <td className="num">{row.interestExpense == null ? "—" : fmtCap(row.interestExpense)}</td>
                      <td className="num">{fmtCap(cost)}</td>
                      <td className="num" style={{ fontWeight: 560 }}>{share === null ? "—" : fmtPct(share, 1, false)}</td>
                      <td className="desk-ink-2">{fmtDate(row.periodEnd, "short")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="desk-empty" style={{ padding: 20 }}>No company of this list carries debt in the standard fundamentals.</div>
          )}
          <div style={{ padding: "12px 20px 16px" }}>
            {rows.length > shown.length && !all && <button type="button" className="desk-button" onClick={() => setAll(true)}>Show all {fmtNum(rows.length, 0)} companies</button>}
            <p className="desk-muted" style={{ fontSize: 12.5, margin: "10px 0 0" }}>
              From the standard fundamentals of every company we hold: total debt and cash of the last reported quarter, operating income and interest expense of the last four quarters.
              The cost is the debt times the move; its share is that cost against operating income. A company without operating income above zero (banks and insurers have none in the standard) sorts last.
              A company whose total debt the standard adds from the debt due within a year alone, reading no long-term debt (the company has none, or files it under a tag the standard does not read), is left out.
            </p>
          </div>
        </Card>
      </div>
      )}
      <DevNotes page="macro" />
    </ResearchFrame>
  );
}
