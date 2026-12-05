/**
 * The release reading's two candidates for one company, beside what the desk uses today (owner only, for review):
 * - reported figures r1: what each earnings release printed, with the 10-Q/10-K figure and the desk's adjusted EPS;
 * - guidance g2: Claude Haiku's reading of the releases, paired row by row with the published standard g1.2.
 * Nothing on the desk uses either candidate yet.
 */
import { Fragment, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { CandidateFigure, CandidateFigureStatus, CandidateGuidanceRow, CandidateMetric, CandidatePair, CandidatePairMatch, CandidateRelease } from "@contracts/desk-candidates";
import { trpc } from "@/providers/trpc";
import { Card, Segmented, Shimmer, StatusLabel } from "../../components";
import { useDesk } from "../../context";
import { fmtDate, fmtNum } from "../../format";

type View = "figures" | "guidance";
type Scope = "core" | "all";
type Rows = "all" | "differences";

const SHOWN = 12;
const COLUMNS: { metric: CandidateMetric; label: string }[] = [
  { metric: "revenue", label: "Revenue" },
  { metric: "eps_diluted", label: "GAAP diluted EPS" },
  { metric: "eps_adjusted", label: "Adjusted EPS" },
  { metric: "net_income", label: "Net income" },
];

export const FIGURE_STATUS: Record<CandidateFigureStatus, { kind: string; label: string }> = {
  confirmed: { kind: "ok", label: "confirmed" },
  restated: { kind: "ok", label: "restated later" },
  close: { kind: "warning", label: "within 1%" },
  "unit slip": { kind: "error", label: "unit slip" },
  "sign slip": { kind: "error", label: "sign slip" },
  differs: { kind: "error", label: "differs" },
  unchecked: { kind: "unknown", label: "no reference" },
};

export const MATCH_LABEL: Record<CandidatePairMatch, string> = { same: "same", relabelled: "same figure, other label", g2: "only g2", g12: "only g1.2" };
const MATCH_KIND: Record<CandidatePairMatch, string> = { same: "ok", relabelled: "warning", g2: "pending", g12: "error" };

const plain = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: 4 });

/** Dollars as printed in releases: per-share figures to the cent, totals in millions. */
export function figureText(metric: CandidateMetric, value: number): string {
  if (metric === "eps_diluted" || metric === "eps_adjusted") return `$${fmtNum(value, 2)}`;
  return Math.abs(value) >= 1e6 ? `$${(value / 1e6).toLocaleString("en-US", { maximumFractionDigits: 3 })}M` : `$${plain(value)}`;
}

const UNIT: Record<string, { before: string; after: string }> = {
  usd: { before: "$", after: "" },
  usd_thousands: { before: "$", after: " thousand" },
  usd_millions: { before: "$", after: " million" },
  usd_billions: { before: "$", after: " billion" },
  usd_per_share: { before: "$", after: "" },
  percent: { before: "", after: "%" },
  basis_points: { before: "", after: " bp" },
  count: { before: "", after: "" },
};

/** "$1,483 to 1,497 million", "at least $3.67", "55%": the values in the unit the release printed them. */
export function guidedValue(row: Pick<CandidateGuidanceRow, "low" | "high" | "point" | "unit">): string {
  const { before, after } = UNIT[row.unit] ?? { before: "", after: row.unit === "other" ? "" : ` ${row.unit}` };
  const one = (value: number) => `${before}${plain(value)}`;
  if (row.low !== null && row.high !== null && row.low !== row.high) return `${one(row.low)} to ${plain(row.high)}${after}`;
  if (row.low !== null && row.high === null && row.point === null) return `at least ${one(row.low)}${after}`;
  if (row.high !== null && row.low === null && row.point === null) return `up to ${one(row.high)}${after}`;
  const value = row.point ?? row.low ?? row.high;
  return value === null ? "—" : `${one(value)}${after}`;
}

export function guidedPeriod(row: Pick<CandidateGuidanceRow, "periodKind" | "periodFy" | "periodPart" | "periodText">): string {
  if (row.periodFy !== null && row.periodKind === "FY") return `FY${row.periodFy}`;
  if (row.periodFy !== null && row.periodPart !== null && (row.periodKind === "Q" || row.periodKind === "H")) return `${row.periodKind}${row.periodPart} FY${row.periodFy}`;
  return row.periodText;
}

const BASIS: Record<CandidateGuidanceRow["basis"], string> = { gaap: "GAAP", non_gaap: "adjusted", unclear: "" };
export const guidedMeasure = (row: Pick<CandidateGuidanceRow, "metric" | "basis">) => `${row.metric.replace(/_/g, " ")}${BASIS[row.basis] ? `, ${BASIS[row.basis]}` : ""}`;

function figureTitle(figure: CandidateFigure): string {
  const lines = [`${figure.label} · ${figure.period}`, `“${figure.quote}”`];
  if (figure.filed) {
    lines.push(figure.filed.yearSum
      ? `10-Q/10-K: the year's four quarters add to ${figureText(figure.metric, figure.filed.value)}`
      : `10-Q/10-K: ${figureText(figure.metric, figure.filed.value)} filed ${fmtDate(figure.filed.filedOn, "medium")}${figure.filed.latest !== undefined && figure.filed.latest !== figure.filed.value ? `; ${figureText(figure.metric, figure.filed.latest)} in the version of ${fmtDate(figure.filed.latestOn, "medium")}` : ""}${figure.filed.derived ? " (the year less nine months)" : ""}`);
  }
  if (figure.parser) lines.push(`Release-table parser (${figure.parser.source}): ${figureText(figure.metric, figure.parser.value)}`);
  if (figure.desk) lines.push(`The desk today (reader a8): ${figureText(figure.metric, figure.desk.value)}, graded ${figure.desk.grade.replace(/_/g, " ")}`);
  if (figure.flags.length) lines.push(`Flags: ${figure.flags.join(", ")}`);
  return lines.join("\n");
}

/** The figure of one column: the quarter's when the release printed it, else the first one read. */
function pick(release: CandidateRelease, metric: CandidateMetric): CandidateFigure | null {
  const list = release.figures.filter((figure) => figure.metric === metric);
  return list.find((figure) => figure.periodKind === "quarter") ?? list[0] ?? null;
}

function FigureCell({ figure }: { figure: CandidateFigure | null }) {
  if (!figure) return <td className="num desk-muted">—</td>;
  const reference = figure.filed && (figure.status === "differs" || figure.status === "unit slip" || figure.status === "sign slip" || figure.status === "close") ? figure.filed.value : null;
  const deskDiffers = figure.desk && Math.abs(figure.desk.value - figure.value) >= 0.005;
  const status = FIGURE_STATUS[figure.status];
  return (
    <td className="num" title={figureTitle(figure)}>
      <div>{figureText(figure.metric, figure.value)}{figure.periodKind !== "quarter" && <span className="desk-muted"> · {figure.periodKind}</span>}</div>
      <div style={{ fontSize: 11.5 }}>
        {figure.metric === "eps_adjusted"
          ? figure.desk
            ? deskDiffers
              ? <StatusLabel status="error" label={`desk ${figureText(figure.metric, figure.desk.value)}`} />
              : <StatusLabel status="ok" label="same as the desk" />
            : <span className="desk-muted">not on the desk</span>
          : <StatusLabel status={status.kind} label={reference !== null ? `${status.label}: 10-Q ${figureText(figure.metric, reference)}` : status.label} />}
      </div>
    </td>
  );
}

function FiguresTable({ releases }: { releases: CandidateRelease[] }) {
  const [all, setAll] = useState(false);
  // read releases that are earnings releases, and the ones that could not be read or came after the run
  const rows = releases.filter((release) => release.read !== "yes" || release.earnings !== false);
  if (!rows.length) return <div className="desk-empty">Claude Haiku read no earnings release of this company.</div>;
  return (
    <>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-candidate-figures>
          <thead>
            <tr>
              <th scope="col">Released</th>
              <th scope="col">Quarter to</th>
              {COLUMNS.map((column) => <th key={column.metric} scope="col" className="num">{column.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {(all ? rows : rows.slice(0, SHOWN)).map((release) => (
              <tr key={release.accession} style={{ cursor: "default" }}>
                <td title={`Accession ${release.accession}`}>{fmtDate(release.acceptedEt, "medium")}</td>
                <td className="desk-ink-2">{fmtDate(release.fiscalPeriodEnd, "medium")}</td>
                {release.read === "yes"
                  ? COLUMNS.map((column) => <FigureCell key={column.metric} figure={pick(release, column.metric)} />)
                  : <td colSpan={COLUMNS.length} className="desk-muted">{release.read === "no text" ? "The filing has no exhibit text to read." : release.read === "no" ? "Released after the reading run; not read yet." : "The reading failed."}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > SHOWN && (
        <button type="button" className="desk-link" style={{ border: "none", background: "transparent", padding: 0, marginTop: 8, font: "inherit", fontSize: 12.5, cursor: "pointer" }} onClick={() => setAll((open) => !open)}>
          {all ? `Show the latest ${SHOWN}` : `Show all ${rows.length} releases`}
        </button>
      )}
    </>
  );
}

function counts(pairs: CandidatePair[]) {
  const by = (match: CandidatePairMatch) => pairs.filter((pair) => pair.match === match).length;
  return { g2: pairs.filter((pair) => pair.g2).length, g12: pairs.filter((pair) => pair.g12).length, same: by("same"), relabelled: by("relabelled"), only2: by("g2"), only12: by("g12") };
}

function PairRows({ pairs }: { pairs: CandidatePair[] }) {
  return (
    <table className="desk-table desk-candidate-pairs" style={{ fontSize: 12 }}>
      <thead>
        <tr><th scope="col">Measure</th><th scope="col">Period</th><th scope="col">g2 (Claude Haiku)</th><th scope="col">g1.2 (local reader)</th><th scope="col">Match</th><th scope="col">In the release's words</th></tr>
      </thead>
      <tbody>
        {pairs.map((pair, i) => {
          const row = (pair.g2 ?? pair.g12)!;
          const quotes = [pair.g2?.quote, pair.g12 && pair.g12.quote !== pair.g2?.quote ? pair.g12.quote : null].filter(Boolean) as string[];
          return (
            <tr key={i} style={{ cursor: "default" }}>
              <td>
                {pair.g2 ? guidedMeasure(pair.g2) : guidedMeasure(row)}
                {pair.g12 && pair.g2 && guidedMeasure(pair.g12) !== guidedMeasure(pair.g2) && <div className="desk-muted">g1.2: {guidedMeasure(pair.g12)}</div>}
                {pair.g2?.scope && pair.g2.scope !== "company" && <div className="desk-muted">scope: {pair.g2.scope}</div>}
              </td>
              <td className="desk-ink-2" title={row.periodText}>{guidedPeriod(row)}</td>
              <td>{pair.g2 ? guidedValue(pair.g2) : <span className="desk-muted">—</span>}</td>
              <td>{pair.g12 ? guidedValue(pair.g12) : <span className="desk-muted">—</span>}</td>
              <td><StatusLabel status={MATCH_KIND[pair.match]} label={MATCH_LABEL[pair.match]} /></td>
              <td className="desk-muted" style={{ whiteSpace: "normal", minWidth: 280, maxWidth: 620 }}>
                {quotes.map((quote, q) => <div key={q}>{quotes.length > 1 ? (q === 0 ? "g2: " : "g1.2: ") : ""}“{quote}”</div>)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function GuidanceTable({ releases }: { releases: CandidateRelease[] }) {
  const [scope, setScope] = useState<Scope>("core");
  const [only, setOnly] = useState<Rows>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const rows = useMemo(() => releases
    .map((release) => ({
      release,
      pairs: release.pairs.filter((pair) => (scope === "all" || (pair.g2 ?? pair.g12)!.core || Boolean(pair.g12?.core)) && (only === "all" || pair.match !== "same")),
    }))
    .filter((row) => row.pairs.length), [releases, scope, only]);
  return (
    <>
      <div className="desk-controls" style={{ marginBottom: 10 }}>
        <Segmented<Scope> label="Measures" options={[{ value: "core", label: "Core measures" }, { value: "all", label: "All measures" }]} value={scope} onChange={(next) => { setScope(next); setAll(false); }} />
        <Segmented<Rows> label="Rows" options={[{ value: "all", label: "All rows" }, { value: "differences", label: "Only differences" }]} value={only} onChange={(next) => { setOnly(next); setAll(false); }} />
      </div>
      {!rows.length ? (
        <div className="desk-empty">No guidance row matches in this company's releases.</div>
      ) : (
        <div className="desk-table-wrap">
          <table className="desk-table" style={{ fontSize: 12.5 }} data-candidate-guidance>
            <thead>
              <tr>
                <th scope="col">Released</th>
                <th scope="col">Quarter to</th>
                <th scope="col" className="num">g2 rows</th>
                <th scope="col" className="num">g1.2 rows</th>
                <th scope="col" className="num">Same</th>
                <th scope="col" className="num">Other label</th>
                <th scope="col" className="num">Only g2</th>
                <th scope="col" className="num">Only g1.2</th>
              </tr>
            </thead>
            <tbody>
              {(all ? rows : rows.slice(0, SHOWN)).map(({ release, pairs }) => {
                const n = counts(pairs);
                const expanded = open === release.accession;
                return (
                  <Fragment key={release.accession}>
                    <tr style={{ cursor: "default" }}>
                      <td>
                        <button type="button" className="desk-guidance-toggle" aria-expanded={expanded} aria-label={`Release of ${fmtDate(release.acceptedEt, "medium")}: the rows of both readers`} onClick={() => setOpen(expanded ? null : release.accession)}>
                          {expanded ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
                          <span>{fmtDate(release.acceptedEt, "medium")}</span>
                        </button>
                      </td>
                      <td className="desk-ink-2">{fmtDate(release.fiscalPeriodEnd, "medium")}</td>
                      <td className="num">{release.read === "yes" ? n.g2 : <span className="desk-muted" title="Claude Haiku did not read this release">not read</span>}</td>
                      <td className="num">{release.g12Read ? n.g12 : <span className="desk-muted" title="The local reader of g1.2 reads only the S&P 500 releases">not read</span>}</td>
                      <td className="num">{n.same || <span className="desk-muted">0</span>}</td>
                      <td className="num">{n.relabelled || <span className="desk-muted">0</span>}</td>
                      <td className="num">{n.only2 || <span className="desk-muted">0</span>}</td>
                      <td className="num">{n.only12 || <span className="desk-muted">0</span>}</td>
                    </tr>
                    {expanded && (
                      <tr className="desk-guidance-history">
                        <td colSpan={8}><PairRows pairs={pairs} /></td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > SHOWN && (
        <button type="button" className="desk-link" style={{ border: "none", background: "transparent", padding: 0, marginTop: 8, font: "inherit", fontSize: 12.5, cursor: "pointer" }} onClick={() => setAll((open) => !open)}>
          {all ? `Show the latest ${SHOWN}` : `Show all ${rows.length} releases`}
        </button>
      )}
    </>
  );
}

export function CompanyCandidates({ cik }: { cik: number }) {
  const { isAdmin } = useDesk();
  const [view, setView] = useState<View>("figures");
  const query = trpc.desk.companyCandidates.useQuery({ cik }, { enabled: isAdmin && cik > 0, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const { hash } = useLocation();
  const data = query.data;
  // the Candidates page links here with #candidates: once the section has its rows, bring it into view
  useEffect(() => {
    if (hash === "#candidates" && data) document.getElementById("candidates")?.scrollIntoView({ block: "start" });
  }, [hash, data]);
  if (!isAdmin) return null;
  return (
    <div id="candidates" className="desk-span-12" style={{ scrollMarginTop: 72 }}>
      <Card
        title="Release reading: candidates for review"
        subtitle={data
          ? `Claude Haiku's reading of every earnings release (build ${data.build}) beside what the desk uses today · nothing on the desk uses it yet`
          : "Claude Haiku's reading of every earnings release beside what the desk uses today"}
        action={<Segmented<View> label="Candidate" options={[{ value: "figures", label: "Reported figures (r1)" }, { value: "guidance", label: "Guidance (g2 against g1.2)" }]} value={view} onChange={setView} />}
      >
        {query.isLoading ? (
          <Shimmer height={220} />
        ) : query.error ? (
          <div className="desk-empty">The candidates could not be loaded: {query.error.message}</div>
        ) : !data ? (
          <div className="desk-empty">No candidate file for this company: the D: drive is not mounted, the build is missing, or no release of the company was read.</div>
        ) : view === "figures" ? (
          <>
            <FiguresTable releases={data.releases} />
            <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
              Each figure is the one the release printed for its quarter. Revenue, GAAP EPS and net income are checked against the company's 10-Q or 10-K (first version filed on or after the release, then later versions) and the release-table parser; adjusted EPS has no filed figure and is set beside the one the desk shows today. Hover a figure for its words and every reference.
            </p>
          </>
        ) : (
          <>
            <GuidanceTable releases={data.releases} />
            <p className="desk-muted" style={{ fontSize: 12, margin: "10px 0 0" }}>
              Rows in the guidance view of each build (forward-looking, no duplicates, no conflicting or mismatched figures). "Same" agrees on measure, period and values; "other label" agrees on period and values under another measure or basis. The local reader of g1.2 read only the S&P 500 releases.
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
