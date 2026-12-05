/**
 * The release reading's candidates across all companies, for the owner's review (owner only): how the reported
 * figures r1 compare with the filed statements and with the desk's adjusted EPS, how the guidance g2 compares with
 * the published g1.2, what the reading cost, and one line per company leading to its page.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { CandidateMetric, CandidatesCompanyLine, CandidatesGuidanceTotals, DeskCandidatesSummary } from "@contracts/desk-candidates";
import { trpc } from "@/providers/trpc";
import { Card, Segmented, Shimmer } from "../../components";
import { useDesk, useDocumentTitle } from "../../context";
import { allCompanies, useDeskSnapshot } from "../../data";
import { fmtDate, fmtPct } from "../../format";
import { ResearchFrame } from "../../ResearchParts";

type Order = "differs" | "only12" | "only2" | "ticker";
type Index = "all" | "sp500" | "r1000";

const SHOWN = 40;
const METRICS: { metric: CandidateMetric; label: string }[] = [
  { metric: "revenue", label: "Revenue" },
  { metric: "eps_diluted", label: "GAAP diluted EPS" },
  { metric: "net_income", label: "Net income" },
  { metric: "eps_adjusted", label: "Adjusted EPS" },
];
const ERAS = ["to 2012", "2013-2019", "2020 on"] as const;
const INDEX_LABEL = { sp500: "S&P 500", r1000: "Russell 1000 outside the S&P" } as const;

const n = (value: number | undefined) => (value ?? 0).toLocaleString("en-US");
const share = (part: number, whole: number) => (whole ? fmtPct(part / whole, 1, false) : "—");
const usd = (value: number, digits = 2) => `$${value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;

function FiguresCard({ data }: { data: DeskCandidatesSummary }) {
  return (
    <Card className="desk-span-6" title="Reported figures r1 against the 10-Q/10-K" subtitle={`What each release printed, checked against the company's filed statements and the release-table parser · build ${data.builds.r1.build}`}>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-figures>
          <thead>
            <tr><th scope="col">Figure</th><th scope="col" className="num">Read</th><th scope="col" className="num">With a reference</th><th scope="col" className="num">Confirmed</th><th scope="col" className="num">Within 1%</th><th scope="col" className="num">Differs</th><th scope="col" className="num">No reference</th></tr>
          </thead>
          <tbody>
            {METRICS.map(({ metric, label }) => {
              const row = data.r1.byMetric[metric] ?? {};
              const total = Object.values(row).reduce((sum, value) => sum + (value ?? 0), 0);
              const checked = total - (row.unchecked ?? 0);
              const confirmed = (row.confirmed ?? 0) + (row.restated ?? 0);
              const differs = (row.differs ?? 0) + (row["unit slip"] ?? 0) + (row["sign slip"] ?? 0);
              return (
                <tr key={metric} style={{ cursor: "default" }}>
                  <th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>{label}</th>
                  <td className="num">{n(total)}</td>
                  <td className="num">{checked ? n(checked) : <span className="desk-muted">none filed</span>}</td>
                  <td className="num">{checked ? `${n(confirmed)} · ${share(confirmed, checked)}` : "—"}</td>
                  <td className="num">{checked ? share(row.close ?? 0, checked) : "—"}</td>
                  <td className="num">{checked ? share(differs, checked) : "—"}</td>
                  <td className="num">{n(row.unchecked)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="desk-table-wrap" style={{ marginTop: 12 }}>
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-eras>
          <thead>
            <tr><th scope="col">Confirmed, of the quarter figures with a reference</th>{ERAS.map((era) => <th key={era} scope="col" className="num">{era.replace("-", "–")}</th>)}</tr>
          </thead>
          <tbody>
            {(["sp500", "r1000"] as const).flatMap((index) => METRICS.slice(0, 3).map(({ metric, label }) => (
              <tr key={`${index}|${metric}`} style={{ cursor: "default" }}>
                <th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>{index === "sp500" ? "S&P" : "Russell"} · {label}</th>
                {ERAS.map((era) => {
                  const cell = data.r1.byEra[`${index}|${metric}|${era}`];
                  return <td key={era} className="num" title={cell ? `${n(cell.confirmed)} of ${n(cell.checked)} · within 1% ${n(cell.close)} · differs ${n(cell.differs)}` : undefined}>{cell?.checked ? share(cell.confirmed ?? 0, cell.checked) : "—"}</td>;
                })}
              </tr>
            )))}
          </tbody>
        </table>
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
        "Confirmed" equals the first filed version or the parser at the printed precision, or a later filed version (restated). Before about 2012 the first filing with machine-readable figures is often the next year's, whose comparative column is restated, so a difference there is more often the reference's than the reading's. Adjusted EPS has no filed figure.
      </p>
    </Card>
  );
}

function AdjustedCard({ data }: { data: DeskCandidatesSummary }) {
  const a = data.r1.adjustedVsDesk;
  return (
    <Card className="desk-span-6" title="Adjusted EPS against the desk's" subtitle={`S&P quarters: r1 beside the adjusted EPS the desk shows today (reader ${data.builds.a8.version})`}>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-adjusted>
          <tbody>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Quarters both read</th><td className="num">{n(a.compared)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>The same to the cent</th><td className="num">{n(a.same)} · {share(a.same ?? 0, a.compared ?? 0)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Different</th><td className="num">{n(a.differ)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Only r1 has a figure</th><td className="num">{n(a.r1Only)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Only the desk has a figure</th><td className="num">{n(a.a8Only)}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
        The desk counts its figure only when a later release confirms it or it sits in the row of confirmed quarters; this comparison takes all of them. r1 also reads the Russell companies, where the desk has no adjusted EPS.
        {data.r1.alphaVantage && ` Against Alpha Vantage's reported EPS (${data.r1.alphaVantage.companies} S&P companies), r1 agrees to the cent in ${share(data.r1.alphaVantage.agree, data.r1.alphaVantage.compared)} of ${n(data.r1.alphaVantage.compared)} quarters, ${share(data.r1.alphaVantage.agree2020, data.r1.alphaVantage.compared2020)} from 2020; most differences are definitions (REIT funds from operations) or Alpha Vantage's own share basis.`}
      </p>
    </Card>
  );
}

function guidanceLine(label: string, t: CandidatesGuidanceTotals) {
  const rows2 = t.rows2 ?? 0, rows12 = t.rows12 ?? 0;
  const has12 = (t.same12 ?? 0) + (t.relabelled12 ?? 0), has2 = (t.same2 ?? 0) + (t.relabelled2 ?? 0);
  return (
    <tr key={label} style={{ cursor: "default" }}>
      <th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>{label}</th>
      <td className="num">{n(rows2)}</td>
      <td className="num">{n(rows12)}</td>
      <td className="num" title={`${n(t.same12)} the same, ${n(t.relabelled12)} under another label`}>{share(has12, rows12)}</td>
      <td className="num" title={`${n(t.same2)} the same, ${n(t.relabelled2)} under another label`}>{share(has2, rows2)}</td>
      <td className="num">{n(t.only2)}</td>
      <td className="num">{n(t.only12)}</td>
    </tr>
  );
}

function GuidanceCard({ data }: { data: DeskCandidatesSummary }) {
  const scope = data.g2.scope;
  return (
    <Card className="desk-span-6" title="Guidance g2 against g1.2" subtitle={`The S&P releases both readers read · g2 ${data.builds.g2.version} · g1.2 ${data.builds.g12.version}`}>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-guidance>
          <thead>
            <tr><th scope="col">Measures</th><th scope="col" className="num">g2 rows</th><th scope="col" className="num">g1.2 rows</th><th scope="col" className="num">Of g1.2's, g2 has</th><th scope="col" className="num">Of g2's, g1.2 has</th><th scope="col" className="num">Only g2</th><th scope="col" className="num">Only g1.2</th></tr>
          </thead>
          <tbody>
            {guidanceLine("Core: revenue, EPS, margins, income, EBITDA, capex, cash flow, tax rate", data.g2.core)}
            {guidanceLine("Other measures", data.g2.other)}
          </tbody>
        </table>
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
        Rows are paired one to one within each release: first on measure, period and values, then on period and values alone (the same forecast under another label). g2's rows over all releases by scope: company {n(scope.company)}, segment {n(scope.segment)}, other {n(scope.other)}; today's view keeps all three. A hand check of six rows only g1.2 has (before April 2020) found four of g1.2's misreadings and two real forecasts g2 missed.
      </p>
    </Card>
  );
}

function ReadingCard({ data }: { data: DeskCandidatesSummary }) {
  const r = data.reading;
  return (
    <Card className="desk-span-6" title="The reading: what it covered and cost" subtitle={`Run ${r.run} · ${r.model} on the Batch API`}>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-reading>
          <thead>
            <tr><th scope="col" /><th scope="col" className="num">{INDEX_LABEL.sp500}</th><th scope="col" className="num">{INDEX_LABEL.r1000}</th></tr>
          </thead>
          <tbody>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Earnings filings read, 2003–2026</th><td className="num">{n(r.read.sp500)}</td><td className="num">{n(r.read.r1000)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Filings without exhibit text (not read)</th><td className="num">{n(r.noText.sp500)}</td><td className="num">{n(r.noText.r1000)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Cost per filing read</th><td className="num">{usd(r.usdPerFiling.sp500, 4)}</td><td className="num">{usd(r.usdPerFiling.r1000, 4)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Earnings filings a year (2023–2025)</th><td className="num">{n(r.perYear.sp500)}</td><td className="num">{n(r.perYear.r1000)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Reading them each year</th><td className="num">{usd(r.perYear.sp500 * r.usdPerFiling.sp500)}</td><td className="num">{usd(r.perYear.r1000 * r.usdPerFiling.r1000)}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
        The whole run cost {usd(r.usd)}. Since it, {n(r.notReadYet.sp500)} S&P releases came in ({r.notReadYet.months.join(", ")}); the Russell list was last built before the run ended. Keeping both indexes current costs about {usd(r.perYearUsd)} a year on the Batch API, which answers within a day; the ordinary API answers at once at twice the price.
      </p>
    </Card>
  );
}

function CompaniesCard({ data }: { data: DeskCandidatesSummary }) {
  const [find, setFind] = useState("");
  const [order, setOrder] = useState<Order>("differs");
  const [index, setIndex] = useState<Index>("all");
  const [all, setAll] = useState(false);
  // the desk's own ticker for each company (the release calendar names a few Russell companies only by CIK)
  const snapshot = useDeskSnapshot();
  const desk = useMemo(() => new Map(allCompanies(snapshot.data).map((company) => [company.cik, company.ticker])), [snapshot.data]);
  const needle = find.trim().toUpperCase();
  const rows = useMemo(() => {
    const key: Record<Order, (row: CandidatesCompanyLine) => number> = { differs: (row) => row.differs, only12: (row) => row.coreOnly12, only2: (row) => row.coreOnly2, ticker: () => 0 };
    return data.companies
      .filter((row) => (index === "all" || row.index === index) && (!needle || row.ticker.toUpperCase().includes(needle)))
      .sort((a, b) => key[order](b) - key[order](a) || a.ticker.localeCompare(b.ticker));
  }, [data, order, index, needle]);
  return (
    <Card className="desk-span-12" flush title="Companies" subtitle="One line per company; its page shows every release side by side (section “Release reading: candidates for review”)">
      <div className="desk-controls" style={{ padding: "12px 20px 0" }}>
        <Segmented<Order> label="Order" options={[{ value: "differs", label: "Most r1 differences" }, { value: "only12", label: "Most rows only g1.2 has" }, { value: "only2", label: "Most rows only g2 has" }, { value: "ticker", label: "Ticker" }]} value={order} onChange={(next) => { setOrder(next); setAll(false); }} />
        <Segmented<Index> label="Index" options={[{ value: "all", label: "Both" }, { value: "sp500", label: "S&P 500" }, { value: "r1000", label: "Russell" }]} value={index} onChange={(next) => { setIndex(next); setAll(false); }} />
        <input className="desk-input" type="search" placeholder="Ticker" aria-label="Filter the companies by ticker" value={find} onChange={(event) => setFind(event.target.value)} style={{ width: 120 }} />
        <span className="desk-muted" style={{ marginLeft: "auto", fontSize: 13 }}>{rows.length} companies</span>
      </div>
      <div className={all && rows.length > SHOWN ? "desk-table-wrap scroll" : "desk-table-wrap"} style={all && rows.length > SHOWN ? { maxHeight: 640 } : undefined}>
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-companies>
          <thead>
            <tr>
              <th scope="col">Company</th>
              <th scope="col">Index</th>
              <th scope="col" className="num">Releases read</th>
              <th scope="col" className="num">r1 confirmed</th>
              <th scope="col" className="num">r1 differs</th>
              <th scope="col" className="num">Adjusted EPS same as the desk</th>
              <th scope="col" className="num">Core guidance g2 / g1.2</th>
              <th scope="col" className="num">Only g2</th>
              <th scope="col" className="num">Only g1.2</th>
              <th scope="col" className="num">g2 where g1.2 did not read</th>
            </tr>
          </thead>
          <tbody>
            {(all ? rows : rows.slice(0, SHOWN)).map((row) => (
              <tr key={row.cik} style={{ cursor: "default" }}>
                <td>
                  {desk.has(row.cik)
                    ? <Link className="desk-ticker" to={`/desk/company/${encodeURIComponent(desk.get(row.cik)!)}#candidates`}>{desk.get(row.cik)}</Link>
                    : <span className="desk-ticker" title="Not on the desk today: a former member of the index">{row.ticker}</span>}
                </td>
                <td className="desk-ink-2">{row.index === "sp500" ? "S&P 500" : "Russell"}</td>
                <td className="num">{row.read}{row.noText ? <span className="desk-muted" title="Filings without exhibit text"> · {row.noText} no text</span> : null}</td>
                <td className="num">{row.checked ? `${row.confirmed} of ${row.checked}` : <span className="desk-muted">no reference</span>}</td>
                <td className="num">{row.differs || <span className="desk-muted">0</span>}</td>
                <td className="num">{row.adjustedCompared ? `${row.adjustedSame} of ${row.adjustedCompared}` : <span className="desk-muted">—</span>}</td>
                <td className="num">{row.core2 || row.core12 ? `${row.core2} / ${row.core12}` : <span className="desk-muted">—</span>}</td>
                <td className="num">{row.coreOnly2 || <span className="desk-muted">0</span>}</td>
                <td className="num">{row.coreOnly12 || <span className="desk-muted">0</span>}</td>
                <td className="num">{row.coreUnpaired2 || <span className="desk-muted">0</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > SHOWN && (
        <div style={{ padding: "10px 20px 14px" }}>
          <button type="button" className="desk-link" style={{ border: "none", background: "transparent", padding: 0, font: "inherit", fontSize: 12.5, cursor: "pointer" }} onClick={() => setAll((open) => !open)}>
            {all ? `Show the first ${SHOWN}` : `Show all ${rows.length}`}
          </button>
        </div>
      )}
    </Card>
  );
}

export default function Candidates() {
  useDocumentTitle("Candidates");
  const { isAdmin } = useDesk();
  const query = trpc.desk.candidatesSummary.useQuery(undefined, { enabled: isAdmin, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const data = query.data ?? null;
  return (
    <ResearchFrame>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Research · for the owner's review</span>
          <h1>Candidates</h1>
          <p className="desk-lede">
            Claude Haiku read every earnings release of the S&P 500 and the rest of the Russell 1000, 2003 to 2026. Two builds come from that reading: the reported figures r1 and the guidance g2. Here they stand beside what the desk uses today; nothing on the desk uses them until they are accepted.
            {data ? ` Built ${fmtDate(data.builtAt, "medium")}.` : ""}
          </p>
        </div>
      </div>
      {!isAdmin ? (
        <div className="desk-card desk-empty">The candidates are for the owner's review.</div>
      ) : query.isLoading ? (
        <Shimmer height={420} />
      ) : query.error ? (
        <div className="desk-card desk-empty">The candidates could not be loaded: {query.error.message}</div>
      ) : !data ? (
        <div className="desk-card desk-empty">No candidates build is available: the D: drive is not mounted or the build is missing (lab src/engine/release_read/desk_candidates.py).</div>
      ) : (
        <div className="desk-grid">
          <FiguresCard data={data} />
          <GuidanceCard data={data} />
          <AdjustedCard data={data} />
          <ReadingCard data={data} />
          <CompaniesCard data={data} />
        </div>
      )}
    </ResearchFrame>
  );
}
