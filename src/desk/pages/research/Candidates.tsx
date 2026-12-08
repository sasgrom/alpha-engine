/**
 * The release reading across all companies (owner only): how the figures the releases printed compare with the filed
 * statements and with the desk's adjusted EPS, how the two readers behind guidance g3 agree, what the reading costs,
 * and one line per company leading to its page.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { CandidateMetric, CandidatesCompanyLine, CandidatesGuidanceTotals, DeskCandidatesSummary } from "@contracts/desk-candidates";
import { trpc } from "@/providers/trpc";
import { Card, Segmented, Shimmer } from "../../components";
import { useDesk, useDocumentTitle } from "../../context";
import { allCompanies, indexCiks, useDeskSnapshot, useIndexFilter } from "../../data";
import { IndexFilter } from "../../IndexFilter";
import { fmtDate, fmtPct } from "../../format";
import { ResearchFrame } from "../../ResearchParts";

type Order = "differs" | "local" | "haiku" | "ticker";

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
    <Card className="desk-span-6" title="Reported figures against the 10-Q/10-K" subtitle={`What each release printed, checked against the company's filed statements and the release-table parser · build ${data.builds.figures.build}`}>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-figures>
          <thead>
            <tr><th scope="col">Figure</th><th scope="col" className="num">Read</th><th scope="col" className="num">With a reference</th><th scope="col" className="num">Confirmed</th><th scope="col" className="num">Within 1%</th><th scope="col" className="num">Differs</th><th scope="col" className="num">No reference</th></tr>
          </thead>
          <tbody>
            {METRICS.map(({ metric, label }) => {
              const row = data.figures.byMetric[metric] ?? {};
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
                  const cell = data.figures.byEra[`${index}|${metric}|${era}`];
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
      {data.figures.merged && <MergedTable merged={data.figures.merged} />}
    </Card>
  );
}

function MergedTable({ merged }: { merged: NonNullable<DeskCandidatesSummary["figures"]["merged"]> }) {
  return (
    <>
      <div className="desk-table-wrap" style={{ marginTop: 12 }}>
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-merged>
          <thead>
            <tr><th scope="col">Merged figures f1, company-quarters</th><th scope="col" className="num">Release and filing</th><th scope="col" className="num">Release only</th><th scope="col" className="num">Filing only</th></tr>
          </thead>
          <tbody>
            {METRICS.map(({ metric, label }) => {
              const row = merged.byMetric[metric];
              return (
                <tr key={metric} style={{ cursor: "default" }}>
                  <th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>{label}</th>
                  <td className="num">{n(row["release+filed"])}</td>
                  <td className="num">{n(row.release)}</td>
                  <td className="num">{metric === "eps_adjusted" ? <span className="desk-muted">none filed</span> : n(row.filed)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
        f1 holds {n(merged.quarters)} quarters of {n(merged.companies)} companies: each figure as the release printed it (known from the release day) and as the 10-Q/10-K filed it (known from the filing day, with later versions). Release-only quarters are mostly before machine-readable filings (2003–2009); filing-only quarters are releases without that figure or not read.
      </p>
    </>
  );
}

function AdjustedCard({ data }: { data: DeskCandidatesSummary }) {
  const a = data.figures.adjustedVsDesk;
  return (
    <Card className="desk-span-6" title="Adjusted EPS against the desk's" subtitle={`S&P quarters: the release's figure beside the adjusted EPS the desk shows today (reader ${data.builds.a8.version})`}>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-adjusted>
          <tbody>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Quarters both read</th><td className="num">{n(a.compared)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>The same to the cent</th><td className="num">{n(a.same)} · {share(a.same ?? 0, a.compared ?? 0)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Different</th><td className="num">{n(a.differ)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Only the release reading has a figure</th><td className="num">{n(a.r1Only)}</td></tr>
            <tr style={{ cursor: "default" }}><th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>Only the desk has a figure</th><td className="num">{n(a.a8Only)}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
        The desk counts its figure only when a later release confirms it or it sits in the row of confirmed quarters; this comparison takes all of them. The release reading also covers the Russell companies, where the desk has no adjusted EPS.
        {data.figures.alphaVantage && ` Against Alpha Vantage's reported EPS (${data.figures.alphaVantage.companies} S&P companies), the release's figure agrees to the cent in ${share(data.figures.alphaVantage.agree, data.figures.alphaVantage.compared)} of ${n(data.figures.alphaVantage.compared)} quarters, ${share(data.figures.alphaVantage.agree2020, data.figures.alphaVantage.compared2020)} from 2020; most differences are definitions (REIT funds from operations) or Alpha Vantage's own share basis.`}
      </p>
    </Card>
  );
}

function guidanceLine(label: string, t: CandidatesGuidanceTotals) {
  const both = t.both ?? 0, haiku = t.haiku ?? 0, local = t.local ?? 0;
  return (
    <tr key={label} style={{ cursor: "default" }}>
      <th scope="row" style={{ fontWeight: 500, textAlign: "left" }} title={label === "Core measures" ? "Revenue and its growth, EPS, margins, operating and net income, EBITDA, capex, cash flow, tax rate" : undefined}>{label}</th>
      <td className="num">{n(t.inView)}</td>
      <td className="num" title={`${share(both, both + haiku + local)} of the rows in releases both read`}>{n(both)}</td>
      <td className="num">{n(haiku)}</td>
      <td className="num">{n(local)}</td>
      <td className="num" title="Claude Haiku in releases the local reader never read · the local reader in releases Claude Haiku could not read">{n(t["haiku-sole"])} · {n(t["local-sole"])}</td>
    </tr>
  );
}

function GuidanceCard({ data }: { data: DeskCandidatesSummary }) {
  const scope = data.guidance.scope;
  return (
    <Card className="desk-span-6" title="Guidance g3: who found each row" subtitle={`The forward-looking rows of every release · ${data.builds.g3.version}`}>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-guidance>
          <thead>
            <tr><th scope="col">Measures</th><th scope="col" className="num">In the view</th><th scope="col" className="num">Both readers</th><th scope="col" className="num">Haiku only</th><th scope="col" className="num" title="Found only by the local reader: left out of the view">Local only</th><th scope="col" className="num" title="Rows of releases only one reader read: Claude Haiku · the local reader">One reader read it</th></tr>
          </thead>
          <tbody>
            {guidanceLine("Core measures", data.guidance.core)}
            {guidanceLine("Other measures", data.guidance.other)}
          </tbody>
        </table>
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
        g3 joins the two readers of the releases: Claude Haiku 5.5 (every release of both lists, the new ones nightly) and the local GPU reader (the S&P 500 releases to November 2026). A row both found is confirmed; a row only Claude Haiku found stays (23 to 24 of 25 right by hand); a row only the local reader found is left out (about half wrong: another unit or period, results, sensitivities, assumptions). Core measures: revenue and its growth, EPS, margins, operating and net income, EBITDA, capex, cash flow, tax rate. Rows in the view by scope: company {n(scope.company)}, segment {n(scope.segment)}, other {n(scope.other)}; the company page shows the company's own revenue and EPS.
      </p>
    </Card>
  );
}

function ReadingCard({ data }: { data: DeskCandidatesSummary }) {
  const r = data.reading;
  return (
    <Card className="desk-span-6" title="The reading: what it covered and cost" subtitle={`Runs ${r.runs.join(" and ")} · ${r.model} on the Batch API`}>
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
        The reading cost {usd(r.usd)} so far. New releases join the run "live" each night (job std-guidance-g3-submit, at most $3 a night) and are read within the day; keeping both lists current costs about {usd(r.perYearUsd)} a year.
      </p>
    </Card>
  );
}

function CompaniesCard({ data }: { data: DeskCandidatesSummary }) {
  const [find, setFind] = useState("");
  const [order, setOrder] = useState<Order>("differs");
  const [index, setIndex] = useIndexFilter();
  const [all, setAll] = useState(false);
  // the desk's own ticker for each company (the release calendar names a few Russell companies only by CIK)
  const snapshot = useDeskSnapshot();
  const desk = useMemo(() => new Map(allCompanies(snapshot.data).map((company) => [company.cik, company.ticker])), [snapshot.data]);
  // each company's index lists, as the desk snapshot holds them
  const lists = useMemo(() => new Map(allCompanies(snapshot.data).map((company) => [company.cik, (company.indexes ?? []).map((item) => (item === "sp500" ? "S&P 500" : "Russell 1000")).join(" · ")])), [snapshot.data]);
  // the index filter reads the companies' memberships in the desk snapshot
  const members = useMemo(() => (snapshot.data && index !== "all" ? indexCiks(snapshot.data, index) : null), [snapshot.data, index]);
  const needle = find.trim().toUpperCase();
  const rows = useMemo(() => {
    const key: Record<Order, (row: CandidatesCompanyLine) => number> = { differs: (row) => row.differs, local: (row) => row.coreLocal, haiku: (row) => row.coreHaiku, ticker: () => 0 };
    return data.companies
      .filter((row) => (!members || members.has(row.cik)) && (!needle || row.ticker.toUpperCase().includes(needle)))
      .sort((a, b) => key[order](b) - key[order](a) || a.ticker.localeCompare(b.ticker));
  }, [data, order, members, needle]);
  return (
    <Card className="desk-span-12" flush title="Companies" subtitle="One line per company; its page shows every release (section “Release reading”)">
      <div className="desk-controls" style={{ padding: "12px 20px 0" }}>
        <Segmented<Order> label="Order" options={[{ value: "differs", label: "Most figure differences" }, { value: "local", label: "Most rows only the local reader found" }, { value: "haiku", label: "Most rows only Claude Haiku found" }, { value: "ticker", label: "Ticker" }]} value={order} onChange={(next) => { setOrder(next); setAll(false); }} />
        {snapshot.data && <IndexFilter snapshot={snapshot.data} value={index} onChange={(next) => { setIndex(next); setAll(false); }} />}
        <input className="desk-input" type="search" placeholder="Ticker" aria-label="Filter the companies by ticker" value={find} onChange={(event) => setFind(event.target.value)} style={{ width: 120 }} />
        <span className="desk-muted" style={{ marginLeft: "auto", fontSize: 13 }}>{rows.length.toLocaleString("en-US")} companies</span>
      </div>
      <div className={all && rows.length > SHOWN ? "desk-table-wrap scroll" : "desk-table-wrap"} style={all && rows.length > SHOWN ? { maxHeight: 640 } : undefined}>
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidates-companies>
          <thead>
            <tr>
              <th scope="col">Company</th>
              <th scope="col">Indexes</th>
              <th scope="col" className="num">Releases read</th>
              <th scope="col" className="num">Figures confirmed</th>
              <th scope="col" className="num">Figures differ</th>
              <th scope="col" className="num">Adjusted EPS same as the desk</th>
              <th scope="col" className="num">Core guidance in the view</th>
              <th scope="col" className="num">Both readers</th>
              <th scope="col" className="num">Haiku only</th>
              <th scope="col" className="num" title="Found only by the local reader: left out of the view">Local only</th>
              <th scope="col" className="num">One reader read it</th>
            </tr>
          </thead>
          <tbody>
            {(all ? rows : rows.slice(0, SHOWN)).map((row) => (
              <tr key={row.cik} style={{ cursor: "default" }}>
                <td>
                  {desk.has(row.cik)
                    ? <Link className="desk-ticker" to={`/desk/company/${encodeURIComponent(desk.get(row.cik)!)}#release-reading`}>{desk.get(row.cik)}</Link>
                    : <span className="desk-ticker" title="Not on the desk today: a former member of the index">{row.ticker}</span>}
                </td>
                <td className="desk-ink-2">{lists.get(row.cik) || <span className="desk-muted">—</span>}</td>
                <td className="num" title={`Claude Haiku ${row.read} · the local reader ${row.localRead}`}>{row.read}{row.noText ? <span className="desk-muted" title="Filings without exhibit text"> · {row.noText} no text</span> : null}</td>
                <td className="num">{row.checked ? `${row.confirmed} of ${row.checked}` : <span className="desk-muted">no reference</span>}</td>
                <td className="num">{row.differs || <span className="desk-muted">0</span>}</td>
                <td className="num">{row.adjustedCompared ? `${row.adjustedSame} of ${row.adjustedCompared}` : <span className="desk-muted">—</span>}</td>
                <td className="num">{row.core || <span className="desk-muted">0</span>}</td>
                <td className="num">{row.coreBoth || <span className="desk-muted">0</span>}</td>
                <td className="num">{row.coreHaiku || <span className="desk-muted">0</span>}</td>
                <td className="num">{row.coreLocal || <span className="desk-muted">0</span>}</td>
                <td className="num">{row.coreSole || <span className="desk-muted">0</span>}</td>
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
  useDocumentTitle("Release reading");
  const { isAdmin } = useDesk();
  const query = trpc.desk.candidatesSummary.useQuery(undefined, { enabled: isAdmin, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const data = query.data ?? null;
  return (
    <ResearchFrame>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Research · data</span>
          <h1>Release reading</h1>
          <p className="desk-lede">
            Every earnings release of the companies we follow (S&P 500 and Russell 1000, one set), 2003 to today, read by Claude Haiku and, for the S&P 500 to November 2026, by the local GPU reader. Two standards come from the reading: the guidance g3, which joins both readers and is the desk's guidance, and the merged figures f1, each quarter's figures as the release printed them and as the 10-Q/10-K filed them.
            {data ? ` Built ${fmtDate(data.builtAt, "medium")}.` : ""}
          </p>
        </div>
      </div>
      {!isAdmin ? (
        <div className="desk-card desk-empty">The release reading is shown to the owner.</div>
      ) : query.isLoading ? (
        <Shimmer height={420} />
      ) : query.error ? (
        <div className="desk-card desk-empty">The release reading could not be loaded: {query.error.message}</div>
      ) : !data ? (
        <div className="desk-card desk-empty">No release-reading build is available: the D: drive is not mounted or the build is missing (lab src/engine/release_read/desk_candidates.py).</div>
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
