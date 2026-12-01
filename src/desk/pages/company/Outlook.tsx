/**
 * Company Outlook (owner only; design: docs/desk/COMPANY_OUTLOOK.md): everything known that bears on the company's
 * next report. One chain of four stages holds every thesis of the company's file; the timeline shows how each
 * family of theses leaned week by week, with the reports and what followed; a click on a past week shows the page as
 * it read that day. Each card carries the thesis's own record at this company beside its control.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { ArrowRight, ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { trpc } from "@/providers/trpc";
import { OUTLOOK_STAGES, type CompanyOutlook, type OutlookEntry, type OutlookRecord, type OutlookReport, type OutlookStage, type OutlookThesis } from "@contracts/company-outlook";
import { divergingColor, type ChartPalette } from "../../charts/color";
import { linear, useWidth } from "../../charts/scale";
import { Card, Kpi, Notice, Segmented, Shimmer, TickerMark } from "../../components";
import { useDesk, useDocumentTitle } from "../../context";
import { findCompany, useDeskSnapshot } from "../../data";
import { DevNotes } from "../../DevNotes";
import { fmtCap, fmtDate, fmtPct, fmtPrice } from "../../format";
import { LEAN_WORDS, STAGE_WORDS, daysFrom, leanOf, pastCalls, quarterOpenOn, readingOn, stageCounts, strongestVerdict, weekOf, type Lean } from "../../outlook-logic";
import { CompanyViews } from "./ViewSwitch";
import "./Outlook.css";

const SPEAKS: Record<string, string> = { figure: "the figures", surprise: "the surprise", reaction: "the report-day reaction", before: "the price before the report" };
const time = (day: string) => Date.parse(`${day.slice(0, 10)}T00:00:00Z`);

function LeanMark({ lean }: { lean: Lean }) {
  return <span className={`desk-ol-lean ${lean}`}>{LEAN_WORDS[lean]}</span>;
}

// ---------------------------------------------------------------------------
// the period ahead (or, on a past day, the quarter then open and what followed)
// ---------------------------------------------------------------------------
function PeriodAhead({ file, day, open }: { file: CompanyOutlook; day: string; open: { end: string; report: OutlookReport | null } }) {
  const past = open.report;
  if (past) {
    return (
      <div className="desk-kpis desk-ol-kpis">
        <Kpi label="Quarter then open" value={`To ${fmtDate(past.end, "short")}`} note={`Reported ${fmtDate(past.pub.slice(0, 10))}, ${daysFrom(day, past.pub)} days later`} />
        <Kpi label="Guided revenue then" value={past.guidedRevenue ? fmtCap(past.guidedRevenue) : "—"} note="the midpoint the company had given" />
        <Kpi label="What followed: revenue" value={past.revenue ? fmtCap(past.revenue) : "—"} note={past.landing === null ? "no guidance to compare with" : `${fmtPct(past.landing, 1)} against the guided midpoint`} />
        <Kpi label="What followed: EPS" value={past.reported === null ? "—" : `$${past.reported.toFixed(2)}`} note={past.estimate === null ? "no consensus held" : `against $${past.estimate.toFixed(2)} expected`} />
        <Kpi label="What followed: the stock" value={fmtPct(past.reaction, 1)} note="report day, beyond the S&P 500" />
      </div>
    );
  }
  const period = file.period;
  const corrected = file.theses.filter((thesis) => thesis.round === 2).length;
  const toReport = period.nextReport ? daysFrom(file.asOf, period.nextReport) : null;
  return (
    <div className="desk-kpis desk-ol-kpis">
      <Kpi label="Next report" value={period.nextReport ? `~${fmtDate(period.nextReport, "short")}` : "—"} note={toReport === null ? "no projection" : `projected · ${toReport} days · quarter to ${fmtDate(period.quarterEnd, "short")}`} />
      <Kpi label="Guided revenue" value={period.guidedRevenue ? fmtCap(period.guidedRevenue) : "—"} note={period.guidedMargin ? `gross margin about ${period.guidedMargin.toFixed(0)}%` : "the company's midpoint"} />
      <Kpi label="EPS against consensus" value={`${period.beats.above} of ${period.beats.of}`} note="beats in the last reports" />
      <Kpi label="Last report" value={fmtDate(period.lastReport, "short")} note={`${daysFrom(period.lastReport, file.asOf)} days ago`} />
      <Kpi label="Theses" value={String(file.theses.length)} note={corrected > 0 ? `${corrected} of them corrected after the first tests; each written before its test` : `written ${fmtDate(file.written, "short")}, before their tests`} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// the chain: four stages, every thesis in its place
// ---------------------------------------------------------------------------
function Chain({ file, day, end, onOpen }: { file: CompanyOutlook; day: string; end: string; onOpen: (id: string) => void }) {
  const counts = stageCounts(file, end, day);
  return (
    <div className="desk-ol-chain">
      {OUTLOOK_STAGES.map((stage, index) => {
        const row = counts[stage];
        const total = row.for + row.against + row.neutral + row.todo + row.none;
        const theses = file.theses.filter((thesis) => thesis.stage === stage);
        return (
          <div key={stage} className="desk-ol-stage">
            <div className="desk-ol-stage-head">
              <h3>{STAGE_WORDS[stage].title}</h3>
              {index < OUTLOOK_STAGES.length - 1 && <ArrowRight size={16} className="desk-ol-arrow" aria-hidden="true" />}
            </div>
            <p className="desk-muted">{STAGE_WORDS[stage].about}</p>
            <div className="desk-ol-balance" role="img" aria-label={`${STAGE_WORDS[stage].title}: ${row.for} for, ${row.against} against, ${row.neutral} neutral, ${row.todo + row.none} without a reading`}>
              {(["for", "against", "neutral", "todo", "none"] as Lean[]).map((lean) => row[lean] > 0 && <span key={lean} className={lean} style={{ flexGrow: row[lean] }} />)}
              {total === 0 && <span className="none" style={{ flexGrow: 1 }} />}
            </div>
            <div className="desk-ol-tally"><strong className="for">{row.for} for</strong><strong className="against">{row.against} against</strong><span>{row.neutral} neutral</span>{row.todo + row.none > 0 && <span>{row.todo + row.none} no reading</span>}</div>
            <ul className="desk-ol-list">
              {theses.map((thesis) => {
                const lean = leanOf(thesis, readingOn(thesis, end, day));
                return (
                  <li key={thesis.id}>
                    <button type="button" onClick={() => onOpen(thesis.id)} title={`${LEAN_WORDS[lean]}: ${thesis.title}`}>
                      <span className={`desk-ol-dot ${lean}`} aria-hidden="true" />
                      <span className="desk-ol-list-title">{thesis.title}</span>
                      <span className="desk-ol-list-lean">{LEAN_WORDS[lean]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// the timeline: price, reports and what followed, one strip per family, and the road ahead of today
// ---------------------------------------------------------------------------
const LABELS = 148;
const PRICE_H = 132;
const ROW_H = 14;
const AHEAD_SHARE = 0.24;

function Timeline({ file, bars, day, onPick, palette }: { file: CompanyOutlook; bars: { date: string; close: number }[]; day: string; onPick: (day: string | null) => void; palette: ChartPalette }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ x: number; y: number; week: number; row: number } | null>(null);
  const weeks = file.strips.weeks;
  const rows = file.strips.families;
  const today = file.asOf;
  const horizon = file.period.nextReport && file.period.nextReport > today ? file.period.nextReport : today;
  const plot = Math.max(0, width - LABELS - 8);
  const pastWidth = horizon > today ? plot * (1 - AHEAD_SHARE) : plot;
  const weekWidth = weeks.length ? pastWidth / weeks.length : 0;
  // the past runs at one scale to today; the weeks ahead get their own, wider scale so their dates can be read
  const xPast = (date: string) => LABELS + Math.min(pastWidth, Math.max(0, ((time(date) - time(weeks[0])) / (time(today) + 7 * 86_400_000 - time(weeks[0]))) * pastWidth));
  const xAhead = (date: string) => LABELS + pastWidth + ((time(date) - time(today)) / Math.max(1, time(horizon) - time(today))) * (plot - pastWidth - 14);
  const stripsTop = PRICE_H + 34;
  const height = stripsTop + rows.length * ROW_H + 22;
  const shown = useMemo(() => bars.filter((bar) => bar.date >= weeks[0] && bar.date <= today), [bars, weeks, today]);
  const y = useMemo(() => {
    // a ratio scale: the same percentage move is the same height anywhere on the line
    const closes = shown.map((bar) => bar.close).filter((close) => close > 0);
    if (!closes.length) return () => PRICE_H / 2;
    const scale = linear([Math.log(Math.min(...closes)), Math.log(Math.max(...closes))], [PRICE_H - 4, 12]);
    return (close: number) => scale(Math.log(Math.max(close, 1e-9)));
  }, [shown]);
  const lastBar = shown.at(-1) ?? null;
  const reports = file.reports.filter((report) => report.pub.slice(0, 10) >= weeks[0]);
  const cursor = day < today ? xPast(day) : null;
  const years = useMemo(() => [...new Set(weeks.map((week) => week.slice(0, 4)))].map((year) => weeks.find((week) => week.startsWith(year))!).slice(1), [weeks]);
  const hovered = hover && rows[hover.row] ? { week: weeks[hover.week], row: rows[hover.row], value: rows[hover.row].values[hover.week] } : null;

  const pick = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left;
    if (x < LABELS) return;
    if (x >= LABELS + pastWidth) return onPick(null);
    const index = Math.min(weeks.length - 1, Math.max(0, Math.floor((x - LABELS) / weekWidth)));
    onPick(index >= weeks.length - 1 ? null : weeks[index]);
  };
  const move = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = event.clientX - box.left, top = event.clientY - box.top;
    const week = Math.floor((x - LABELS) / weekWidth), row = Math.floor((top - stripsTop) / ROW_H);
    setHover(x >= LABELS && week >= 0 && week < weeks.length && row >= 0 && row < rows.length ? { x, y: top, week, row } : null);
  };

  return (
    <div ref={ref} className="desk-chart desk-ol-timeline" style={{ height }} onMouseLeave={() => setHover(null)}>
      {width > 0 && weeks.length > 0 && (
        <svg width={width} height={height} role="img" aria-label="The stock, its reports and how each family of theses leaned, week by week" onClick={pick} onMouseMove={move} style={{ cursor: "pointer" }}>
          {/* years */}
          {years.map((week) => (
            <g key={week}>
              <line x1={xPast(week)} x2={xPast(week)} y1={6} y2={height - 18} stroke={palette.grid} strokeWidth={1} />
              <text className="desk-axis-text" x={xPast(week) + 4} y={height - 5}>{week.slice(0, 4)}</text>
            </g>
          ))}
          {/* the road ahead of today */}
          {horizon > today && (
            <g>
              <rect x={LABELS + pastWidth} y={4} width={plot - pastWidth} height={height - 22} fill={palette.accent} fillOpacity={0.05} rx={6} />
              <text className="desk-axis-text" x={LABELS + pastWidth + 8} y={height - 5}>Ahead to the report</text>
              {file.ahead.map((event, index) => {
                const x = xAhead(event.date);
                const top = 16 + index * 14;
                const left = x > LABELS + pastWidth + (plot - pastWidth) / 2;
                return (
                  <g key={`${event.date}-${event.label}`}>
                    <line x1={x} x2={x} y1={top + 4} y2={height - 20} stroke={event.kind === "report" ? palette.ink : palette.axis} strokeWidth={event.kind === "report" ? 1.6 : 1} strokeDasharray={event.kind === "report" ? undefined : "2 3"} />
                    <text className={`desk-ol-ahead ${event.kind}`} x={left ? x - 5 : x + 5} y={top} textAnchor={left ? "end" : "start"}>{fmtDate(event.date, "short")} · {event.label.replace(" (projected)", "")}</text>
                  </g>
                );
              })}
            </g>
          )}
          {/* price */}
          {shown.length > 1 && <path d={shown.map((bar, index) => `${index ? "L" : "M"}${xPast(bar.date).toFixed(1)},${y(bar.close).toFixed(1)}`).join("")} fill="none" stroke={palette.ink} strokeWidth={1.6} strokeLinejoin="round" />}
          {lastBar && <circle cx={xPast(lastBar.date)} cy={y(lastBar.close)} r={3} fill={palette.ink} />}
          <text className="desk-ol-rowlabel" x={LABELS - 10} y={20} textAnchor="end">Price (ratio scale)</text>
          {lastBar && <text className="desk-axis-text" x={LABELS - 10} y={36} textAnchor="end">{`last ${fmtPrice(lastBar.close)}`}</text>}
          <text className="desk-ol-today" x={LABELS + pastWidth - 5} y={height - 5} textAnchor="end">Today</text>
          <text className="desk-ol-rowlabel" x={LABELS - 10} y={PRICE_H + 22} textAnchor="end">Report-day reaction</text>
          {/* reports and what followed */}
          {reports.map((report) => {
            const x = xPast(report.pub.slice(0, 10));
            return (
              <g key={report.end}>
                <line x1={x} x2={x} y1={10} y2={stripsTop + rows.length * ROW_H} stroke={palette.axis} strokeWidth={1} strokeDasharray="2 3" />
                <circle cx={x} cy={PRICE_H + 18} r={5.5} fill={report.reaction === null ? palette.mid : report.reaction >= 0 ? palette.pos : palette.neg} stroke={palette.surface} strokeWidth={2}>
                  <title>{`Quarter to ${fmtDate(report.end, "short")}, reported ${fmtDate(report.pub.slice(0, 10))}: the stock ${fmtPct(report.reaction, 1)} on the day beyond the S&P 500${report.landing === null ? "" : `; revenue ${fmtPct(report.landing, 1)} against the guided midpoint`}`}</title>
                </circle>
              </g>
            );
          })}
          {/* one strip per family */}
          {rows.map((row, index) => {
            const top = stripsTop + index * ROW_H;
            return (
              <g key={row.family}>
                <text className="desk-ol-rowlabel" x={LABELS - 10} y={top + 10} textAnchor="end">{row.label}</text>
                <line x1={LABELS} x2={LABELS + pastWidth} y1={top + ROW_H / 2 - 1} y2={top + ROW_H / 2 - 1} stroke={palette.grid} strokeWidth={1} strokeDasharray="1 4" />
                {row.values.map((value, week) => value !== null && (
                  <rect key={week} x={LABELS + week * weekWidth} y={top} width={Math.max(1, weekWidth + 0.4)} height={ROW_H - 3} fill={value === 0 ? palette.mid : divergingColor(value, 1, palette)} />
                ))}
              </g>
            );
          })}
          {/* today, and the day the page is read as of */}
          <line x1={LABELS + pastWidth} x2={LABELS + pastWidth} y1={4} y2={height - 18} stroke={palette.ink} strokeWidth={1} />
          {cursor !== null && (
            <g>
              <line x1={cursor} x2={cursor} y1={0} y2={height - 18} stroke={palette.accent} strokeWidth={2} />
              <rect x={cursor - 1} y={stripsTop - 2} width={Math.max(3, weekWidth + 2)} height={rows.length * ROW_H} fill="none" stroke={palette.accent} strokeWidth={1.5} />
            </g>
          )}
        </svg>
      )}
      {hovered && hover && (
        <div className="desk-tooltip" style={{ left: Math.min(Math.max(0, hover.x - 90), Math.max(0, width - 230)), top: hover.y - 12, transform: "translateY(-100%)" }}>
          <strong>Week to {fmtDate(hovered.week, "short")}</strong>
          <div className="row"><span>{hovered.row.label}</span><span>{hovered.value === null ? "nothing known" : hovered.value > 0.2 ? "leaning for" : hovered.value < -0.2 ? "leaning against" : "neutral"}</span></div>
          <div className="desk-muted" style={{ fontSize: 11.5 }}>Click to read the page as of that week</div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// one thesis
// ---------------------------------------------------------------------------
function recordLine(record: OutlookRecord): string {
  if (record.words) return record.words;
  if (record.rho === null) return `With ${record.targetLabel}: ${record.verdict} (${record.n}).`;
  const control = record.control ? `; ${(record.control.asGood * 100).toFixed(0)}% of ${record.control.kind === "time shift" ? "time shifts" : "random relabellings"} as strong` : "";
  return `With ${record.targetLabel}: rank correlation ${record.rho > 0 ? "+" : "−"}${Math.abs(record.rho).toFixed(2)} over ${record.n} reports${control}.`;
}

function PastCalls({ thesis, reports }: { thesis: OutlookThesis; reports: OutlookReport[] }) {
  const calls = pastCalls(thesis, reports);
  if (!thesis.records[0] || !calls.some((call) => call.sign !== null)) return null;
  return (
    <div className="desk-ol-calls" aria-label="The reading before each of the last reports, and what followed">
      <div><span className="desk-muted">Reading before each report</span>{calls.map((call) => <i key={call.end} className={call.sign === null ? "none" : call.sign > 0 ? "for" : call.sign < 0 ? "against" : "neutral"} title={`Quarter to ${fmtDate(call.end, "short")}`} />)}</div>
      <div><span className="desk-muted">What followed ({thesis.records[0].targetLabel})</span>{calls.map((call) => <i key={call.end} className={call.high === null ? "none" : call.high ? "for" : "against"} title={`Quarter to ${fmtDate(call.end, "short")}: ${call.outcome === null ? "not known" : fmtPct(call.outcome, 1)}`} />)}</div>
    </div>
  );
}

function ThesisCard({ thesis, entry, file, open, onToggle, live }: { thesis: OutlookThesis; entry: OutlookEntry | null; file: CompanyOutlook; open: boolean; onToggle: () => void; live: boolean }) {
  const lean = leanOf(thesis, entry);
  const source = file.sources[thesis.source];
  return (
    <article id={`thesis-${thesis.id}`} className={`desk-ol-card ${lean}${open ? " open" : ""}`}>
      <button type="button" className="desk-ol-card-head" aria-expanded={open} onClick={onToggle}>
        <LeanMark lean={lean} />
        <span className="desk-ol-card-title"><span className="desk-ol-id">{thesis.id}</span>{thesis.title}{thesis.round === 2 && <span className="desk-ol-round">corrects {thesis.corrects}</span>}</span>
        {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
      </button>
      <p className="desk-ol-sentence">
        {thesis.status === "todo" ? "No data yet." : entry ? entry.sentence : live ? "No reading." : "Nothing was known that day (not yet collected, or not yet public)."}
        {entry && !entry.pending && thesis.status !== "at report" && <span className="desk-muted"> As of {fmtDate(entry.at, "short")}.</span>}
      </p>
      {thesis.records.map((record) => (
        <p key={record.target} className="desk-ol-record"><span className={`desk-ol-verdict ${record.verdict.replace(/ /g, "-")}`}>{record.verdict}</span>{recordLine(record)}</p>
      ))}
      {thesis.todo && <p className="desk-ol-todo"><strong>To do.</strong> {thesis.todo}</p>}
      {open && (
        <div className="desk-ol-more">
          <PastCalls thesis={thesis} reports={file.reports} />
          {thesis.facts.map((fact) => <p key={fact} className="desk-ol-fact">{fact}</p>)}
          <dl>
            <dt>Why</dt>
            <dd>{thesis.source === "own" ? thesis.why : <>“{thesis.why}” <span className="desk-muted">— {source?.label ?? thesis.source}</span></>}</dd>
            <dt>Measured by</dt>
            <dd>{thesis.measuredBy}</dd>
            {thesis.speaksTo.length > 0 && <><dt>Speaks to</dt><dd>{thesis.speaksTo.map((key) => SPEAKS[key] ?? key).join(", ")}</dd></>}
          </dl>
          {thesis.items.length > 0 && (
            <ul className="desk-ol-items">
              {thesis.items.map((item) => (
                <li key={item.url}>
                  <a className="desk-link" href={item.url} target="_blank" rel="noreferrer">{item.title}<ExternalLink size={11} aria-hidden="true" /></a>
                  <span className="desk-muted"> · {item.publisher} · {fmtDate(item.at, "short")}{item.direction ? ` · ${item.direction}` : ""}{item.unconfirmed ? " · unconfirmed" : ""}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}

// ---------------------------------------------------------------------------
// how the company earns its money: each quarter's revenue by segment, as the releases print it
// ---------------------------------------------------------------------------
const SEGMENT_INK = [0.86, 0.56, 0.34, 0.18];

function Segments({ file }: { file: CompanyOutlook }) {
  const quarters = (file.segmentSeries ?? []).slice(-20);
  const names = file.segments.map((segment) => segment.name);
  if (quarters.length < 2 || !names.length) return null;
  const last = quarters.at(-1)!;
  const total = (row: { values: Record<string, number> }) => names.reduce((sum, name) => sum + (row.values[name] ?? 0), 0);
  return (
    <Card className="desk-span-12" title="How it earns its money" subtitle={`Each quarter's revenue by segment, read from the releases and checked to add up to reported revenue (${quarters.length} quarters).`}>
      <div className="desk-ol-seg">
        <div className="desk-ol-seg-bars" role="img" aria-label={`Share of revenue by segment, quarter by quarter: ${names.map((name) => `${name} ${((last.values[name] / total(last)) * 100).toFixed(0)}%`).join(", ")} in the newest quarter`}>
          {quarters.map((row) => (
            <div key={row.end} className="desk-ol-seg-col" title={`Quarter to ${fmtDate(row.end, "short")}: ${names.map((name) => `${name} ${fmtCap(row.values[name])}`).join(", ")}`}>
              {names.map((name, index) => <span key={name} style={{ flexGrow: row.values[name] ?? 0, opacity: SEGMENT_INK[index % SEGMENT_INK.length] }} />)}
              <em>{row.end.slice(5, 7) <= "03" || row === quarters[0] ? row.end.slice(0, 4) : ""}</em>
            </div>
          ))}
        </div>
        <ul className="desk-ol-seg-legend">
          {names.map((name, index) => (
            <li key={name}><i style={{ opacity: SEGMENT_INK[index % SEGMENT_INK.length] }} /><span>{name}</span><strong>{((last.values[name] / total(last)) * 100).toFixed(0)}%</strong><span className="desk-muted">{fmtCap(last.values[name])}</span></li>
          ))}
          <li className="desk-muted">newest quarter, to {fmtDate(last.end, "short")}</li>
        </ul>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// the tested signals of the Research ledger, re-examined for this company
// ---------------------------------------------------------------------------
function Ledger({ file, end, day, onOpen }: { file: CompanyOutlook; end: string; day: string; onOpen: (id: string) => void }) {
  const entries = file.ledger ?? [];
  if (!entries.length) return null;
  const byId = new Map(file.theses.map((thesis) => [thesis.id, thesis]));
  return (
    <Card className="desk-span-12" title="The tested signals, re-examined" subtitle={`What each broad test asked, what it could not see, and what is asked of ${file.ticker} instead. A broad verdict closes nothing here: each idea gets a company thesis and its own test.`}>
      <div className="desk-ol-ledger">
        {entries.map((entry) => (
          <section key={entry.id}>
            <h3>{entry.title}</h3>
            <dl>
              <dt>The broad test</dt><dd>{entry.broad}</dd>
              <dt>It could not see</dt><dd>{entry.blind}</dd>
              <dt>Asked here</dt><dd>{entry.corrected}</dd>
            </dl>
            <div className="desk-ol-ledger-theses">
              {entry.theses.length === 0 && <span className="desk-muted">No company thesis yet.</span>}
              {entry.theses.map((id) => {
                const thesis = byId.get(id);
                if (!thesis) return null;
                const lean = leanOf(thesis, readingOn(thesis, end, day));
                const verdict = strongestVerdict(thesis);
                return (
                  <button key={id} type="button" onClick={() => onOpen(id)} title={thesis.title}>
                    <span className={`desk-ol-dot ${lean}`} aria-hidden="true" /><strong>{id}</strong><span>{verdict}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// the page
// ---------------------------------------------------------------------------
type StageFilter = OutlookStage | "all";
const STAGE_OPTIONS: { value: StageFilter; label: string }[] = [{ value: "all", label: "All" }, ...OUTLOOK_STAGES.map((stage) => ({ value: stage as StageFilter, label: STAGE_WORDS[stage].title }))];

export default function CompanyOutlookPage() {
  const { ticker = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { palette, isAdmin, audienceReady } = useDesk();
  const snapshot = useDeskSnapshot();
  const company = findCompany(snapshot.data, ticker);
  useDocumentTitle(company ? `${company.ticker} · Outlook` : "Outlook");
  const cik = company?.cik ?? 0;
  const outlook = trpc.desk.companyOutlook.useQuery({ cik }, { enabled: isAdmin && cik > 0, staleTime: 10 * 60_000 });
  const history = trpc.prices.history.useQuery({ cik, range: "5Y" }, { enabled: isAdmin && cik > 0, staleTime: 5 * 60_000 });
  const [stage, setStage] = useState<StageFilter>("all");
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const scrollTo = useRef<string | null>(null);
  const file = outlook.data ?? null;
  const asked = params.get("asof");
  const day = file && asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked < file.asOf && weekOf(file.strips.weeks, asked) >= 0 ? asked : (file?.asOf ?? "");
  const bars = useMemo(() => (history.data?.bars ?? []).filter((bar) => bar.close !== null).map((bar) => ({ date: bar.date, close: bar.close as number })), [history.data]);

  useEffect(() => {
    if (!scrollTo.current) return;
    document.getElementById(`thesis-${scrollTo.current}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    scrollTo.current = null;
  });

  if (!audienceReady || snapshot.isLoading) return <Shimmer height={360} />;
  if (!isAdmin) return <Notice title="The outlook is for the owner">It is research in progress; ask the owner for access.</Notice>;
  if (!company) return <Notice title={`No company in the index matches “${ticker}”`}>Open a company from the search.</Notice>;

  const head = (
    <div className="desk-company-head">
      <div className="desk-company-title">
        <TickerMark ticker={company.ticker} size={52} />
        <div>
          <h1>{company.name}</h1>
          <div className="desk-company-meta">
            <span className="desk-ticker" style={{ color: "var(--d-ink)" }}>{company.ticker}</span>
            <span>·</span>
            <span>What bears on the next report</span>
          </div>
        </div>
      </div>
      <CompanyViews cik={company.cik} ticker={company.ticker} view="outlook" />
    </div>
  );
  if (outlook.isLoading) return <div>{head}<Shimmer height={420} /></div>;
  if (outlook.error) return <div>{head}<Notice title="The outlook file could not be loaded">{outlook.error.message}</Notice></div>;
  if (!file) return <div>{head}<Notice title="No outlook file for this company yet">The outlook is built company by company: each needs its own thesis file first. Built so far: AMD.</Notice></div>;

  const live = day === file.asOf;
  const open = quarterOpenOn(file, day);
  const pickDay = (next: string | null) => setParams((current) => { const copy = new URLSearchParams(current); if (next) copy.set("asof", next); else copy.delete("asof"); return copy; }, { replace: true });
  const openThesis = (id: string) => { setStage("all"); setOpened((current) => new Set(current).add(id)); scrollTo.current = id; };
  const toggle = (id: string) => setOpened((current) => { const copy = new Set(current); if (copy.has(id)) copy.delete(id); else copy.add(id); return copy; });
  const shown = file.theses.filter((thesis) => stage === "all" || thesis.stage === stage);
  const todo = file.theses.filter((thesis) => thesis.todo);

  return (
    <div className="desk-ol">
      {head}
      {!live && (
        <div className="desk-ol-asof" role="status">
          <span>Reading the page as of <strong>{fmtDate(day)}</strong>: only what was public by then. The records on the cards cover the whole history to today.</span>
          <button type="button" className="desk-button" onClick={() => pickDay(null)}>Back to today</button>
        </div>
      )}
      <PeriodAhead file={file} day={day} open={open} />
      <div className="desk-grid">
        <Card className="desk-span-12" title="The chain" subtitle={`Every thesis in its place, with how it reads for the quarter to ${fmtDate(open.end, "short")}. The counts are not weighted.`}>
          <Chain file={file} day={day} end={open.end} onOpen={openThesis} />
        </Card>
        <Card
          className="desk-span-12"
          title="Through time"
          subtitle="The stock, its reports, and how each family of theses leaned week by week. Click a week to read the page as of then."
          action={<span className="desk-legend"><span><span className="desk-swatch" style={{ background: palette.pos }} />For</span><span><span className="desk-swatch" style={{ background: palette.neg }} />Against</span><span><span className="desk-swatch" style={{ background: palette.mid }} />Neutral</span><span className="desk-muted">blank: nothing known</span></span>}
        >
          {history.isLoading ? <Shimmer height={380} /> : <Timeline file={file} bars={bars} day={day} onPick={pickDay} palette={palette} />}
        </Card>
        <Card
          className="desk-span-12"
          title="The theses"
          subtitle={`Each with its reading${live ? "" : " that day"} and its record at ${file.ticker}: the rank correlation with what followed, beside a control. A pass is a candidate until the reports ahead confirm it.`}
          action={<Segmented label="Stage" options={STAGE_OPTIONS} value={stage} onChange={setStage} />}
        >
          <div className="desk-ol-cards">
            {shown.map((thesis) => <ThesisCard key={thesis.id} thesis={thesis} entry={readingOn(thesis, open.end, day)} file={file} open={opened.has(thesis.id)} onToggle={() => toggle(thesis.id)} live={live} />)}
          </div>
        </Card>
        <Ledger file={file} end={open.end} day={day} onOpen={openThesis} />
        <Segments file={file} />
        <Card className="desk-span-12" title="Not held yet" subtitle="Data the theses need and we do not collect, with what has to be done for each">
          <ul className="desk-ol-gaps">
            {todo.map((thesis) => <li key={thesis.id}><strong>{thesis.id} · {thesis.title}.</strong> {thesis.todo}</li>)}
            {file.notHeld.map((gap) => <li key={gap.what}><strong>{gap.what}.</strong> {gap.toDo}</li>)}
          </ul>
          {file.notes.map((note) => <p key={note} className="desk-muted" style={{ fontSize: 12.5, margin: "10px 0 0" }}>{note}</p>)}
        </Card>
      </div>
      <DevNotes page="outlook" />
    </div>
  );
}
