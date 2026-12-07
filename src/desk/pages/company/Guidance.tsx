import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { trpc } from "@/providers/trpc";
import { DESK_GUIDANCE_METRICS, type DeskCompanyGuidance, type DeskGuidanceMetric, type DeskGuidancePeriod, type DeskGuidanceUpdate } from "@contracts/desk-company";
import { Card, Delta, Segmented, Shimmer } from "../../components";
import { fmtCompact, fmtDate, fmtNum, fmtPct, tone } from "../../format";
import { splitText } from "./Actions";

type View = "revenue" | "eps" | "other";
const VIEWS: { value: View; label: string }[] = [
  { value: "revenue", label: "Revenue" },
  { value: "eps", label: "Earnings per share" },
  { value: "other", label: "Other measures" },
];
/** The two measures with views of their own; the others share the "Other measures" view. */
const COMPARED = new Set<DeskGuidanceMetric>(["revenue", "eps"]);
const MEASURES = Object.keys(DESK_GUIDANCE_METRICS) as DeskGuidanceMetric[];
const NOTE: Record<NonNullable<DeskGuidancePeriod["note"]>, string> = {
  not_reported_yet: "Not reported yet",
  adjusted_basis: "Guided on an adjusted basis; no adjusted figure for this period was read from the releases",
  not_in_standard: "No comparable figure in the filed statements",
  other_meaning: "The guided figure is another measure (a segment or another definition)",
  not_compared: "Shown as guided; the filed statements hold no figure on this definition",
};

/** A basis in words: growth is reported or organic, the other measures GAAP or adjusted. */
function basisText(metric: DeskGuidanceMetric, basis: DeskGuidancePeriod["basis"]): string {
  if (basis === "unclear") return "basis not stated";
  if (metric === "revenue_growth") return basis === "gaap" ? "reported" : "organic or adjusted";
  return basis === "gaap" ? "GAAP" : "adjusted";
}

/** "Revenue", "EPS, adjusted", "Operating margin, GAAP", "Revenue growth, organic or adjusted". */
export function guidanceMeasure(row: { metric: DeskGuidanceMetric; basis: DeskGuidancePeriod["basis"] }): string {
  const measure = DESK_GUIDANCE_METRICS[row.metric];
  return measure.basis && row.basis !== "unclear" ? `${measure.label}, ${basisText(row.metric, row.basis)}` : measure.label;
}

/** A figure in its measure's unit: dollars, dollars a share, or a share in percent. */
export function guidanceFigure(value: number, metric: DeskGuidanceMetric): string {
  const unit = DESK_GUIDANCE_METRICS[metric].unit;
  if (unit === "share") return fmtPct(value, 1, false);
  const text = unit === "usd_per_share" ? fmtNum(Math.abs(value), 2) : fmtCompact(Math.abs(value));
  return `${value < 0 ? "\u2212" : ""}$${text}`;
}

/** A change of guidance: by its own size, or in points for a measure written as a share. */
export function guidanceChangeText(change: number, metric: DeskGuidanceMetric): string {
  if (DESK_GUIDANCE_METRICS[metric].unit !== "share") return fmtPct(change, 1);
  const points = Math.abs(change * 100).toFixed(1);
  return Number(points) === 0 ? "0.0 pt" : `${change < 0 ? "\u2212" : "+"}${points} pt`;
}

export function guidancePeriodLabel(period: Pick<DeskGuidancePeriod, "kind" | "fy" | "fq" | "periodEnd">): string {
  if (period.kind === "FY") return period.fy != null ? `FY ${period.fy}` : `Year to ${fmtDate(period.periodEnd, "medium")}`;
  return period.fq != null && period.fy != null ? `Q${period.fq} FY${String(period.fy).slice(-2)}` : `Quarter to ${fmtDate(period.periodEnd, "medium")}`;
}

export function guidedText(update: Pick<DeskGuidanceUpdate, "low" | "high" | "mid">, metric: DeskGuidanceMetric): string {
  const figure = (value: number) => guidanceFigure(value, metric);
  if (update.low !== null && update.high !== null && update.low !== update.high) return `${figure(update.low)} to ${figure(update.high)}`;
  if (update.low !== null && update.high === null) return `at least ${figure(update.low)}`;
  if (update.high !== null && update.low === null) return `up to ${figure(update.high)}`;
  return `about ${figure(update.mid)}`;
}

/** Spending and the tax rate: above the guidance is neither good nor bad news by itself, so it is not coloured. */
const COSTS = new Set<DeskGuidanceMetric>(["operating_expenses", "capex", "tax_rate"]);
/** A measure written as a share (a margin, the tax rate) is compared in points, the others by their own size. */
const inPoints = (metric: DeskGuidanceMetric) => DESK_GUIDANCE_METRICS[metric].unit === "share";

/** Where the reported figure fell against the last guidance before it: the miss is a share of the midpoint, or points. */
export function againstGuidance(period: DeskGuidancePeriod): { miss: number; place: "above the range" | "inside the range" | "below the range" | "above" | "below" | "as guided" } | null {
  const last = period.updates.at(-1);
  if (!period.actual || !last) return null;
  // against a guided loss, a smaller loss is above the guidance: the difference over the midpoint's size
  const miss = inPoints(period.metric) ? period.actual.value - last.mid : (period.actual.value - last.mid) / Math.abs(last.mid);
  if (last.low !== null && last.high !== null && last.low !== last.high) {
    return { miss, place: period.actual.value > last.high ? "above the range" : period.actual.value < last.low ? "below the range" : "inside the range" };
  }
  return { miss, place: Math.abs(miss) < (inPoints(period.metric) ? 0.0005 : 0.005) ? "as guided" : miss > 0 ? "above" : "below" };
}

/**
 * "Reported above its own guided midpoint in 14 of 16 periods; the median difference was +2.1%." With both kinds of
 * period compared, quarters and fiscal years apart. Null with fewer than four comparisons.
 */
export function guidanceHabit(periods: DeskGuidancePeriod[]): string | null {
  const rows = periods.flatMap((period) => { const against = againstGuidance(period); return against ? [{ miss: against.miss, kind: period.kind }] : []; });
  if (rows.length < 4) return null;
  const sorted = rows.map((row) => row.miss).sort((a, b) => a - b);
  const median = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const above = (kind?: DeskGuidancePeriod["kind"]) => rows.filter((row) => row.miss > 0 && (!kind || row.kind === kind)).length;
  const count = (kind: DeskGuidancePeriod["kind"]) => rows.filter((row) => row.kind === kind).length;
  const apart = count("Q") && count("FY") ? ` Quarters: ${above("Q")} of ${count("Q")} above; fiscal years: ${above("FY")} of ${count("FY")}.` : "";
  const difference = inPoints(periods[0].metric) ? guidanceChangeText(median, periods[0].metric) : fmtPct(median, 1);
  return `Reported above its own guided midpoint in ${above()} of ${rows.length} periods; the median difference was ${difference}.${apart}`;
}

const READERS_TITLE = "Who found the figure in the release: Claude Haiku 5.5, the local GPU reader, or both (guidance g3)";

/** Releases whose figure for the year was left out as off the company's own scale (DeskGuidancePeriod.offScale). */
const offScaleText = (count: number, metric: DeskGuidancePeriod["metric"]) => {
  const figures = `${count === 1 ? "One release's figure" : `${count} releases' figures`} for the year's ${metric === "ebitda" ? "EBITDA" : "revenue"} ${count === 1 ? "was" : "were"} left out`;
  return metric === "ebitda"
    ? `${figures}: below 15% of the company's EBITDA over its last four reported quarters (operating income plus depreciation and amortization), or below half of it and stated as an increment, a benefit, savings, a run-rate or a quarter's EBITDA, so a part of the year's EBITDA, not the whole`
    : `${figures}: below a third of the company's revenue over its last four reported quarters, so a quarter's figure, a segment or a target, not the year's revenue`;
};

/** "$4.88 to $4.96 as stated, before the 4-for-1 split": the figures of a release from before a split, as it wrote them. */
export function asStatedText(stated: Pick<DeskGuidanceUpdate, "low" | "high" | "mid">, ratio: number, metric: DeskGuidanceMetric): string {
  return `${guidedText(stated, metric)} as stated, before the ${splitText(ratio)} split`;
}

function updatesTitle(period: DeskGuidancePeriod): string {
  const lines = period.updates.map((update) => `${fmtDate(update.issued, "medium")}: ${guidedText(update, period.metric)}${update.asStated && update.splitRatio ? ` (${asStatedText(update.asStated, update.splitRatio, period.metric)})` : ""}`);
  if (period.reaffirmed) lines.push(`Repeated unchanged in ${period.reaffirmed} later release${period.reaffirmed === 1 ? "" : "s"}`);
  if (period.offScale) lines.push(offScaleText(period.offScale, period.metric));
  return lines.join(" · ");
}

export function GuidanceTable({ data, metric, limit }: { data: DeskCompanyGuidance; metric: DeskGuidanceMetric; limit: number }) {
  // one period at a time shows what each release said about it
  const [open, setOpen] = useState<string | null>(null);
  const all = data.periods.filter((period) => period.metric === metric);
  if (!all.length) return <div className="desk-empty">The company gave no {metric === "eps" ? "per-share earnings" : DESK_GUIDANCE_METRICS[metric].label.toLowerCase()} guidance with a figure in its releases of the last six years.</div>;
  const rows = all.slice(0, limit);
  // revenue and EPS always; another measure once the filed statements give a figure for it (or say why not)
  const compared = COMPARED.has(metric) || all.some((period) => period.actual !== null || (period.note !== null && period.note !== "not_compared"));
  const habit = compared ? guidanceHabit(all) : null;
  return (
    <>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }}>
          <thead>
            <tr>
              <th scope="col">Period</th>
              <th scope="col">Guided</th>
              <th scope="col">First given</th>
              {compared && <th scope="col" className="num">Reported</th>}
              {compared && <th scope="col" className="num">Against the midpoint</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((period) => {
              const last = period.updates.at(-1)!;
              const against = againstGuidance(period);
              const changes = period.updates.length - 1;
              const key = `${period.kind}|${period.basis}|${period.periodEnd}`;
              const expanded = open === key;
              return (
                <Fragment key={key}>
                <tr>
                  <th scope="row" style={{ fontWeight: 500, textAlign: "left" }} title={`Period ending ${fmtDate(period.periodEnd, "medium")}`}>
                    {guidancePeriodLabel(period)}
                    {DESK_GUIDANCE_METRICS[metric].basis && <span className="desk-muted"> · {basisText(metric, period.basis)}</span>}
                  </th>
                  <td title={updatesTitle(period)}>
                    <button type="button" className="desk-guidance-toggle" aria-expanded={expanded} aria-label={`${guidancePeriodLabel(period)}: what each release said`} onClick={() => setOpen(expanded ? null : key)}>
                      {expanded ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
                      <span>{guidedText(last, metric)}</span>
                    </button>
                    {changes > 0 && <span className="desk-muted"> · changed {changes === 1 ? "once" : `${changes} times`}</span>}
                  </td>
                  <td>{fmtDate(period.updates[0].issued, "medium")}</td>
                  {compared && <td className="num" title={period.actual
                    ? period.actual.how === "release"
                      ? `The adjusted figure as the earnings release printed it, ${fmtDate(period.actual.filed, "medium")}, ${period.actual.reader === "haiku" ? "read by Claude Haiku (the release's reconciliation table was not read for this quarter)" : "read from the release's reconciliation table"}; it is not in the filed statements`
                      : `As first reported, filed ${fmtDate(period.actual.filed, "medium")}${period.actual.how === "four_quarters" ? (inPoints(metric) ? " · from the year's four quarters" : " · the sum of the year's four quarters") : period.actual.how === "annual_report" ? " · the year's figure in the 10-K" : ""}`
                    : undefined}>
                    {period.actual ? guidanceFigure(period.actual.value, metric) : <span className="desk-muted" style={{ display: "inline-block", maxWidth: 230, whiteSpace: "normal", textAlign: "right" }}>{NOTE[period.note ?? "not_in_standard"]}</span>}
                  </td>}
                  {compared && <td className="num">
                    {against ? (
                      <>
                        {COSTS.has(metric) || inPoints(metric)
                          ? <span className={`desk-num${COSTS.has(metric) ? "" : ` desk-${tone(against.miss)}`}`}>{inPoints(metric) ? guidanceChangeText(against.miss, metric) : fmtPct(against.miss, 1)}</span>
                          : <Delta value={against.miss} digits={1} />}
                        <span className="desk-muted"> · {against.place}</span>
                      </>
                    ) : (
                      <span className="desk-muted">–</span>
                    )}
                  </td>}
                </tr>
                {expanded && (
                  <tr className="desk-guidance-history">
                    <td colSpan={compared ? 5 : 3}>
                      <ol>
                        {[...period.updates].reverse().map((update) => (
                          <li key={update.issued}>
                            <span className="desk-ink-2">{update.accession ? <Link className="desk-link" to={{ search: `?read=${encodeURIComponent(update.accession)}` }} title="Read the release">{fmtDate(update.issued, "medium")}</Link> : fmtDate(update.issued, "medium")}</span>
                            <span>
                              <strong>{guidedText(update, metric)}</strong>
                              {update.asStated && update.splitRatio && <span className="desk-muted" title="Per-share guidance from before a split is shown on the shares of the reported figure (or of the latest release, until the period is reported)"> · {asStatedText(update.asStated, update.splitRatio, metric)}</span>}
                              {update.earlier && !update.earlier.read && <span className="desk-muted" title="The release names other earlier figures than the release listed before it gave: a release between the two was not read, or the measure was defined otherwise"> · from {guidedText(update.earlier, metric)} by the release's own words</span>}
                              {update.readers && <span className="desk-muted" title={READERS_TITLE}> · {update.readers.length > 1 ? "both readers" : update.readers[0] === "haiku" ? "Claude Haiku" : "local reader"}</span>}
                            </span>
                            <span className="desk-muted">{update.quote ? `“${update.quote}”` : "The release's words are not kept for this figure."}</span>
                          </li>
                        ))}
                      </ol>
                      {period.reaffirmed > 0 && <p className="desk-muted">Repeated unchanged in {period.reaffirmed} later release{period.reaffirmed === 1 ? "" : "s"}.</p>}
                      {period.offScale ? <p className="desk-muted">{offScaleText(period.offScale, period.metric)}.</p> : null}
                    </td>
                  </tr>
                )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {habit && <p className="desk-ink-2" style={{ fontSize: 12.5, margin: "10px 0 0" }}>{habit}</p>}
    </>
  );
}

export function CompanyGuidance({ cik }: { cik: number }) {
  const [view, setView] = useState<View>("revenue");
  const [picked, setPicked] = useState<DeskGuidanceMetric | null>(null);
  const [all, setAll] = useState(false);
  const query = trpc.desk.companyGuidance.useQuery({ cik }, { enabled: cik > 0, staleTime: 30 * 60_000 });
  const data = query.data;
  // the other measures this company guided, in a fixed order, with their periods
  const others = data ? MEASURES.filter((metric) => !COMPARED.has(metric)).map((metric) => ({ metric, periods: data.periods.filter((period) => period.metric === metric).length })).filter((row) => row.periods > 0) : [];
  const other = others.find((row) => row.metric === picked)?.metric ?? others[0]?.metric ?? null;
  const metric: DeskGuidanceMetric = view === "other" && other ? other : view === "eps" ? "eps" : "revenue";
  const count = data ? data.periods.filter((period) => period.metric === metric).length : 0;
  return (
    <Card
      className="desk-span-8"
      title="Guidance and what was reported"
      subtitle={data
        ? `What the company said in its earnings releases, and the figure it then filed · guidance standard ${data.guidanceVersion}`
        : "What the company said in its earnings releases, and the figure it then filed"}
      action={data ? <Segmented options={others.length ? VIEWS : VIEWS.slice(0, 2)} value={view === "other" && !other ? "revenue" : view} onChange={(next) => { setView(next); setAll(false); }} label="Measure" /> : undefined}
    >
      {query.isLoading ? (
        <Shimmer height={200} />
      ) : query.error ? (
        <div className="desk-empty">The guidance could not be loaded: {query.error.message}</div>
      ) : !data ? (
        <div className="desk-empty">No guidance with a figure was found in this company's earnings releases of the last six years.</div>
      ) : (
        <>
          {view === "other" && other && (
            <div className="desk-controls" style={{ marginBottom: 10 }}>
              <select className="desk-select" aria-label="Other measure" value={other} onChange={(event) => { setPicked(event.target.value as DeskGuidanceMetric); setAll(false); }}>
                {others.map((row) => <option key={row.metric} value={row.metric}>{DESK_GUIDANCE_METRICS[row.metric].label} · {row.periods} period{row.periods === 1 ? "" : "s"}</option>)}
              </select>
              <span className="desk-muted" style={{ fontSize: 12.5 }}>Compared with the filed statements: GAAP margins, income, operating expenses and tax rate, and the cash measures. Adjusted figures, EBITDA and growth are shown as guided.</span>
            </div>
          )}
          <GuidanceTable data={data} metric={metric} limit={all ? Infinity : 8} />
          {count > 8 && (
            <button type="button" className="desk-link" style={{ border: "none", background: "transparent", padding: 0, marginTop: 8, font: "inherit", fontSize: 12.5, cursor: "pointer" }} onClick={() => setAll((open) => !open)}>
              {all ? "Show the latest eight" : `Show all ${count} periods`}
            </button>
          )}
          <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
            The statements were read from the releases by language models and kept only when the quote is in the release and its numbers are in the quote: Claude Haiku reads every release; the local GPU reader read the S&P 500 releases to November 2026, and a figure only it found is left out. Hover a guided figure for its changes; open it for each release's words and readers.
          </p>
        </>
      )}
    </Card>
  );
}
