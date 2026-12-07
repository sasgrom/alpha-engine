import { useMemo, useState } from "react";
import { Link } from "react-router";
import { DESK_GUIDANCE_METRICS, type DeskGuidanceChange, type DeskGuidanceMarket, type DeskGuidanceMetric, type DeskGuidancePeriod, type DeskGuidanceRecord } from "@contracts/desk-company";
import type { DeskSnapshot } from "@contracts/desk-snapshot";
import { trpc } from "@/providers/trpc";
import { Card, CompanyLink, Delta, Kpi, Segmented, Shimmer } from "../../components";
import { useDesk, useDocumentTitle } from "../../context";
import { findCompany, useDeskSnapshot } from "../../data";
import { DevNotes } from "../../DevNotes";
import { fmtDate, fmtPct, tone } from "../../format";
import { EvidenceNote, ResearchFrame } from "../../ResearchParts";
import { releaseReaderPath } from "../company/Filings";
import { asStatedText, guidanceChangeText, guidanceMeasure, guidancePeriodLabel, guidedText } from "../company/Guidance";

type Days = "30" | "90" | "365";
type What = "revised" | "first" | "all";
/** "core": revenue and earnings per share; "all": every measure; or one measure. */
type MeasureFilter = "core" | "all" | DeskGuidanceMetric;
type Order = "above" | "below" | "periods";
/** The periods a record reads: all of them, quarters only, or fiscal years only. */
type Kinds = "all" | DeskGuidancePeriod["kind"];
const KINDS = [{ value: "all" as const, label: "All periods" }, { value: "Q" as const, label: "Quarters" }, { value: "FY" as const, label: "Fiscal years" }];
const KIND_NAME: Record<Kinds, string> = { all: "periods", Q: "quarters", FY: "fiscal years" };
export type GuidanceUniverse = "sp500" | "others" | "all";

/**
 * A revision of more than a quarter of the figure (five points of a margin, a rate or growth) is more often a misread
 * figure or another measure than a real revision (a segment's revenue for the company's, a quarter's earnings for the
 * year's); many are real (a gain, a charge, an acquisition). Where the release names its earlier figures itself ("up
 * from $1.21 to $1.25"), the change is the company's own account and counts like any other. The other large rows are
 * marked and left out of the counts; the release's words show which they are.
 */
const LARGE = 0.25;
const LARGE_POINTS = 0.05;
export const isLarge = (row: DeskGuidanceChange) => row.change !== null && Math.abs(row.change) > (DESK_GUIDANCE_METRICS[row.metric].unit === "share" ? LARGE_POINTS : LARGE);
/** A large change whose earlier figures the release does not name: marked, and left out of the counts. */
export const isDoubtful = (row: DeskGuidanceChange) => isLarge(row) && !row.named;

/** What the earlier figures of a change are, for the hover of its "Before" cell; null where there is nothing to add. */
export function beforeNote(row: DeskGuidanceChange): string | null {
  if (!row.before) return null;
  const lines: string[] = [];
  if (row.named === "same") lines.push("The release names these earlier figures itself.");
  if (row.named === "other") lines.push(`The release's own earlier figures. ${row.held ? `The release listed before it gave ${guidedText(row.held, row.metric)}: a release between the two was not read, or the measure was defined otherwise.` : "No earlier release with figures for the period was read."}`);
  if (row.splitRatio) {
    const stated = (value: number | null) => (value === null ? null : Math.round(value * row.splitRatio! * 1e4) / 1e4);
    lines.push(`On the shares after the split: ${asStatedText({ low: stated(row.before.low), high: stated(row.before.high), mid: stated(row.before.mid)! }, row.splitRatio, row.metric)}.`);
  }
  return lines.length ? lines.join(" ") : null;
}
const SHOWN = 40;
const WHAT: Record<DeskGuidanceChange["what"], string> = { first: "First figures", raised: "Raised", cut: "Cut", range: "Range moved" };
const UNIVERSES = [{ value: "sp500" as const, label: "S&P 500" }, { value: "others" as const, label: "Other Russell 1000" }, { value: "all" as const, label: "Both" }];
const MEASURES = Object.keys(DESK_GUIDANCE_METRICS) as DeskGuidanceMetric[];
const inMeasure = (metric: DeskGuidanceMetric, filter: MeasureFilter) => filter === "all" || (filter === "core" ? metric === "revenue" || metric === "eps" : metric === filter);
const measureName = (filter: MeasureFilter) => (filter === "core" ? "Revenue and EPS" : filter === "all" ? "All measures" : DESK_GUIDANCE_METRICS[filter].label);

/** The companies of a list: the snapshot's S&P 500, the other Russell 1000 members, or both. */
export function universeCiks(snapshot: DeskSnapshot, universe: GuidanceUniverse): Set<number> {
  const ciks = new Set<number>();
  if (universe !== "others") for (const company of snapshot.companies) ciks.add(company.cik);
  if (universe !== "sp500") for (const company of snapshot.others ?? []) ciks.add(company.cik);
  return ciks;
}

/** Whether the file tells quarters from fiscal years in its records and differences (files built from 5 December 2026). */
export const tellsKinds = (data: DeskGuidanceMarket) =>
  data.records.every((row) => row.byKind) && !!data.misses && [...data.misses.revenue, ...data.misses.eps].every((row) => row[2] !== undefined);

/**
 * How often the companies of a list reported above their guided midpoint over three years, from the market file's
 * differences; with a kind, over its periods alone (null when the file does not tell the kinds apart).
 */
export function habitFor(data: DeskGuidanceMarket, metric: "revenue" | "eps", ciks: Set<number> | null, kind: Kinds = "all"): DeskGuidanceMarket["habit"]["revenue"] | null {
  if (kind !== "all" && !tellsKinds(data)) return null;
  if (!data.misses || (!ciks && kind === "all")) return data.habit[metric];
  const misses = data.misses[metric].filter(([cik, , of]) => (!ciks || ciks.has(cik)) && (kind === "all" || of === kind)).map(([, miss]) => miss).sort((a, b) => a - b);
  const middle = misses.length % 2 ? misses[(misses.length - 1) / 2] : (misses[misses.length / 2 - 1] + misses[misses.length / 2]) / 2;
  return { compared: misses.length, above: misses.filter((miss) => miss > 0).length, median: misses.length ? Math.round(middle * 1e4) / 1e4 : null };
}

/** A change: by its own size, or in points for a margin, a rate or growth, coloured by its direction. */
function ChangeCell({ row }: { row: DeskGuidanceChange }) {
  if (row.change === null || row.what === "range") return <span className="desk-muted">—</span>;
  const text = isLarge(row) && DESK_GUIDANCE_METRICS[row.metric].unit !== "share" ? fmtPct(row.change, 0) : guidanceChangeText(row.change, row.metric);
  return isDoubtful(row) ? <span className="desk-muted">{text}</span> : <span className={`desk-num desk-${tone(row.change)}`}>{text}</span>;
}

export default function Guidance() {
  useDocumentTitle("Guidance");
  const snapshot = useDeskSnapshot();
  // the record is for the owner and reviewers who accepted the agreement: nobody else's browser asks the server for it
  const { isPresentation, audienceReady } = useDesk();
  const query = trpc.desk.guidanceMarket.useQuery(undefined, { enabled: audienceReady && isPresentation, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const data = query.data ?? null;
  const [days, setDays] = useState<Days>("90");
  const [what, setWhat] = useState<What>("revised");
  const [measure, setMeasure] = useState<MeasureFilter>("core");
  const [universe, setUniverse] = useState<GuidanceUniverse>("sp500");
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const [recordMetric, setRecordMetric] = useState<"revenue" | "eps">("revenue");
  const [order, setOrder] = useState<Order>("above");
  const [allRecords, setAllRecords] = useState(false);
  const [kinds, setKinds] = useState<Kinds>("all");

  // the list of companies; until the snapshot is there, every company in the file
  const ciks = useMemo(() => (snapshot.data ? universeCiks(snapshot.data, universe) : null), [snapshot.data, universe]);
  const since = useMemo(() => (data ? new Date(Date.parse(data.asOf) - Number(days) * 86_400_000).toISOString().slice(0, 10) : ""), [data, days]);
  const inWindow = useMemo(() => (data?.changes ?? []).filter((row) => row.issued > since && (!ciks || ciks.has(row.cik))), [data, since, ciks]);
  // how many changes each measure has in the window, for the measure list
  const perMeasure = useMemo(() => {
    const counts = new Map<DeskGuidanceMetric, number>();
    for (const row of inWindow) counts.set(row.metric, (counts.get(row.metric) ?? 0) + 1);
    return counts;
  }, [inWindow]);
  const measured = useMemo(() => inWindow.filter((row) => inMeasure(row.metric, measure)), [inWindow, measure]);
  const counts = useMemo(() => ({
    raised: measured.filter((row) => row.what === "raised" && !isDoubtful(row)).length,
    cut: measured.filter((row) => row.what === "cut" && !isDoubtful(row)).length,
    first: measured.filter((row) => row.what === "first").length,
    large: measured.filter(isDoubtful).length,
    companies: new Set(measured.filter((row) => row.what !== "first" && !isDoubtful(row)).map((row) => row.cik)).size,
  }), [measured]);
  const needle = find.trim().toUpperCase();
  const rows = useMemo(() => measured.filter((row) =>
    (what === "all" || (what === "first" ? row.what === "first" : row.what !== "first")) &&
    (!needle || row.ticker.toUpperCase().includes(needle))), [measured, what, needle]);
  const split = useMemo(() => (data ? tellsKinds(data) : false), [data]);
  const kind: Kinds = split ? kinds : "all";
  const records = useMemo(() => {
    // with one kind of period, the companies with four of them, read on those alone
    const list = (data?.records ?? []).filter((row) => row.metric === recordMetric && (!ciks || ciks.has(row.cik)))
      .flatMap((row): DeskGuidanceRecord[] => (kind === "all" ? [row] : row.byKind?.[kind] ? [{ ...row, ...row.byKind[kind] }] : []));
    const share = (row: DeskGuidanceRecord) => row.above / row.compared;
    return [...list].sort((a, b) => (order === "periods" ? b.compared - a.compared || share(b) - share(a) : order === "above" ? share(b) - share(a) || b.median - a.median : share(a) - share(b) || a.median - b.median) || a.ticker.localeCompare(b.ticker));
  }, [data, recordMetric, order, ciks, kind]);

  const companyLink = (ticker: string) => {
    const company = findCompany(snapshot.data, ticker);
    return company ? <CompanyLink company={company} className="desk-ticker">{ticker}</CompanyLink> : <span className="desk-ticker">{ticker}</span>;
  };
  const habit = (key: "revenue" | "eps") => {
    const row = data ? habitFor(data, key, ciks) : null;
    if (!row || !row.compared) return { value: "—", note: "" };
    // quarters and fiscal years apart, where the file tells them apart
    const apart = (["Q", "FY"] as const).map((of) => {
      const part = data && split ? habitFor(data, key, ciks, of) : null;
      return part && part.compared ? `${KIND_NAME[of]} ${fmtPct(part.above / part.compared, 0, false)} of ${part.compared.toLocaleString("en-US")}` : null;
    }).filter(Boolean);
    return { value: fmtPct(row.above / row.compared, 0, false), note: `${row.above.toLocaleString("en-US")} of ${row.compared.toLocaleString("en-US")} periods of three years · median ${fmtPct(row.median, 1)} against the midpoint${apart.length ? ` · ${apart.join(", ")}` : ""}` };
  };

  return (
    <ResearchFrame>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Research · what companies said they would report</span>
          <h1>Guidance</h1>
          <p className="desk-lede">
            What companies guided to, release after release: revenue and earnings, and margins, income, cash flow, capital spending, the tax rate and growth. Who raised and who cut, in the release's own words, and how reported revenue and earnings then fell against the guidance.
            {data ? ` Releases to ${fmtDate(data.asOf, "medium")}, ${data.companies.toLocaleString("en-US")} companies with guidance in the S&P 500 and the Russell 1000.` : ""}
          </p>
        </div>
      </div>

      <EvidenceNote family="guidance" />

      {query.isLoading ? (
        <Shimmer height={420} />
      ) : query.error ? (
        <div className="desk-card desk-empty">The guidance record could not be loaded: {query.error.message}</div>
      ) : !data ? (
        <div className="desk-card desk-empty">The guidance record is our own reading of the companies' releases. It is open to the owner and to reviewers who accepted the agreement.</div>
      ) : (
        <>
          <div className="desk-controls" style={{ marginBottom: 12 }}>
            <Segmented<GuidanceUniverse> label="Companies" options={UNIVERSES} value={universe} onChange={(next) => { setUniverse(next); setAll(false); setAllRecords(false); }} />
            <select className="desk-select" aria-label="Measure" value={measure} onChange={(event) => { setMeasure(event.target.value as MeasureFilter); setAll(false); }}>
              <option value="core">Revenue and EPS</option>
              <option value="all">All measures</option>
              {MEASURES.map((metric) => <option key={metric} value={metric}>{DESK_GUIDANCE_METRICS[metric].label} · {perMeasure.get(metric) ?? 0}</option>)}
            </select>
          </div>
          <div className="desk-kpis four">
            <Kpi label={`Raised, last ${days} days`} value={String(counts.raised)} note={`${measureName(measure)} · ${counts.companies} companies changed a figure · ${counts.first} first figures for a period`} />
            <Kpi label={`Cut, last ${days} days`} value={String(counts.cut)} note={counts.large ? `${counts.large} larger than ${LARGE * 100}% (5 points of a margin, a rate or growth) whose earlier figures the release does not name are marked and not counted` : "none larger than 25% (5 points) without the release naming the earlier figures"} />
            <Kpi label="Revenue reported above the midpoint" value={habit("revenue").value} note={habit("revenue").note} />
            <Kpi label="EPS reported above the midpoint" value={habit("eps").value} note={habit("eps").note} />
          </div>

          <div className="desk-grid">
            <Card className="desk-span-12" flush title="Changes of guidance" subtitle={`Releases that gave other figures for a period than stood before, or the first figures for it; newest first · guidance standard ${data.guidanceVersion}`}>
              <div className="desk-controls" style={{ padding: "12px 20px 0" }}>
                <Segmented<Days> label="Period" options={[{ value: "30", label: "30 days" }, { value: "90", label: "90 days" }, { value: "365", label: "A year" }]} value={days} onChange={(next) => { setDays(next); setAll(false); }} />
                <Segmented<What> label="Kind of change" options={[{ value: "revised", label: "Raised and cut" }, { value: "first", label: "First figures" }, { value: "all", label: "All" }]} value={what} onChange={(next) => { setWhat(next); setAll(false); }} />
                <input className="desk-input" type="search" placeholder="Ticker" aria-label="Filter the changes by ticker" value={find} onChange={(event) => setFind(event.target.value)} style={{ width: 120 }} />
                <span className="desk-muted" style={{ marginLeft: "auto", fontSize: 13 }}>{rows.length} change{rows.length === 1 ? "" : "s"}</span>
              </div>
              {rows.length ? (
                <div className={all && rows.length > SHOWN ? "desk-table-wrap scroll" : "desk-table-wrap"} style={all && rows.length > SHOWN ? { maxHeight: 640 } : undefined}>
                  <table className="desk-table" style={{ fontSize: 12.5 }} data-guidance-changes>
                    <thead>
                      <tr><th>Released</th><th>Company</th><th>Measure</th><th>Period</th><th>Change</th><th className="num">Before</th><th className="num">Now</th><th className="num">By</th><th>In the release's words</th></tr>
                    </thead>
                    <tbody>
                      {(all ? rows : rows.slice(0, SHOWN)).map((row) => (
                        <tr key={`${row.cik}|${row.issued}|${row.metric}|${row.basis}|${row.kind}|${row.periodEnd}`} style={{ cursor: "default" }}>
                          <td className="desk-nowrap">{row.accession ? <Link className="desk-link" to={releaseReaderPath(row.ticker, row.accession)} title="Read the release on the company page">{fmtDate(row.issued, "medium")}</Link> : fmtDate(row.issued, "medium")}</td>
                          <td>{companyLink(row.ticker)}</td>
                          <td className="desk-ink-2">{guidanceMeasure(row)}</td>
                          <td className="desk-ink-2" title={`Period to ${fmtDate(row.periodEnd, "medium")}`}>{guidancePeriodLabel(row)}</td>
                          <td>
                            {WHAT[row.what]}
                            {isDoubtful(row) && <span className="desk-badge" style={{ marginLeft: 6, height: 18 }} title="A change this large, with the earlier figures not named in the release, is more often a misread figure or another measure than a real revision. Read the release's words.">check</span>}
                          </td>
                          <td className="num desk-ink-2" title={beforeNote(row) ?? undefined}>
                            {row.before ? guidedText(row.before, row.metric) : "—"}
                            {row.before && row.named && <sup className="desk-muted" aria-label={row.named === "same" ? "named in the release" : "the release's own earlier figures"}> {row.named === "same" ? "n" : "o"}</sup>}
                            {row.before && row.splitRatio && <sup className="desk-muted" aria-label="restated for a split"> s</sup>}
                          </td>
                          <td className="num">{guidedText(row.now, row.metric)}</td>
                          <td className="num"><ChangeCell row={row} /></td>
                          <td className="desk-muted" style={{ whiteSpace: "normal", minWidth: 260, maxWidth: 460 }}>{row.quote ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="desk-empty" style={{ padding: 24 }}>No change of guidance matches.</div>
              )}
              {rows.length > SHOWN && (
                <div style={{ padding: "10px 20px 14px" }}>
                  <button type="button" className="desk-link" style={{ border: "none", background: "transparent", padding: 0, font: "inherit", fontSize: 12.5, cursor: "pointer" }} onClick={() => setAll((open) => !open)}>
                    {all ? `Show the latest ${SHOWN}` : `Show all ${rows.length}`}
                  </button>
                </div>
              )}
            </Card>

            <Card className="desk-span-12" flush title="Record against their own guidance" subtitle={`Each company's reported figures against its last guided midpoint; companies with at least four ${KIND_NAME[kind]} to compare`}>
              <div className="desk-controls" style={{ padding: "12px 20px 0" }}>
                <Segmented<"revenue" | "eps"> label="Measure of the record" options={[{ value: "revenue", label: "Revenue" }, { value: "eps", label: "EPS" }]} value={recordMetric} onChange={(next) => { setRecordMetric(next); setAllRecords(false); }} />
                {split && <Segmented<Kinds> label="Periods of the record" options={KINDS} value={kinds} onChange={(next) => { setKinds(next); setAllRecords(false); }} />}
                <Segmented<Order> label="Order" options={[{ value: "above", label: "Most often above" }, { value: "below", label: "Least often above" }, { value: "periods", label: "Most periods" }]} value={order} onChange={setOrder} />
                <span className="desk-muted" style={{ marginLeft: "auto", fontSize: 13 }}>{records.length} companies</span>
              </div>
              {records.length ? (
                <div className={allRecords ? "desk-table-wrap scroll" : "desk-table-wrap"} style={allRecords ? { maxHeight: 560 } : undefined}>
                  <table className="desk-table" style={{ fontSize: 12.5 }} data-guidance-records>
                    <thead>
                      <tr><th>Company</th><th className="num">{kind === "all" ? "Periods" : kind === "Q" ? "Quarters" : "Fiscal years"} compared</th><th className="num">Above the midpoint</th><th className="num">Share</th><th className="num">Median difference</th></tr>
                    </thead>
                    <tbody>
                      {(allRecords ? records : records.slice(0, 15)).map((row) => (
                        <tr key={row.cik} style={{ cursor: "default" }}>
                          <td>{companyLink(row.ticker)}</td>
                          <td className="num">{row.compared}</td>
                          <td className="num">{row.above}</td>
                          <td className="num">{fmtPct(row.above / row.compared, 0, false)}</td>
                          <td className="num"><Delta value={row.median} digits={1} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="desk-empty" style={{ padding: 24 }}>No company has four {KIND_NAME[kind]} to compare for this measure.</div>
              )}
              {records.length > 15 && (
                <div style={{ padding: "10px 20px 14px" }}>
                  <button type="button" className="desk-link" style={{ border: "none", background: "transparent", padding: 0, font: "inherit", fontSize: 12.5, cursor: "pointer" }} onClick={() => setAllRecords((open) => !open)}>
                    {allRecords ? "Show the first 15" : `Show all ${records.length}`}
                  </button>
                </div>
              )}
            </Card>
          </div>
          <p className="desk-muted" style={{ fontSize: 12.5, marginTop: 10 }}>
            Read from the companies' earnings releases (guidance standard {data.guidanceVersion}), for quarters and fiscal years; the company's own figures, not a segment's. Amounts are read in millions or billions, margins,
            the tax rate and growth in percent (a change stated in basis points is not a level and is left out). Revenue and earnings per share are compared with the figure first filed (standard fundamentals {data.standard}), or for
            adjusted earnings per share the figure the release itself printed; where neither can be verified the period is not compared. The other measures are shown as guided. Each company's full history is on its page.
            {" "}Hover an earlier figure for where it is from: <sup>n</sup> the release names it itself, so the change is the company's own account; <sup>o</sup> the release names other earlier figures than the
            release listed before it gave, and the change is measured from the release's own; <sup>s</sup> per-share figures from before a split, shown on the shares after it.
          </p>
        </>
      )}
      <DevNotes page="guidance" />
    </ResearchFrame>
  );
}
