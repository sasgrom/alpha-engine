/**
 * Company Outlook (owner only; design: docs/desk/COMPANY_OUTLOOK.md): everything known that bears on the company's
 * next report. The page takes the whole width of the screen: a line of facts beside the title, the timeline across,
 * then the chain as a board of four columns, one per stage, each holding its theses as cards. The timeline shows how
 * each family of theses leaned week by week, with the reports and what followed; a click on a past week shows the
 * page as it read that day. Each card carries the thesis's own record at this company beside its control.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useParams, useSearchParams } from "react-router";
import { ArrowRight, ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { trpc } from "@/providers/trpc";
import { OUTLOOK_STAGES, type CompanyOutlook, type OutlookCall, type OutlookEntry, type OutlookRecord, type OutlookReport, type OutlookStage, type OutlookThesis } from "@contracts/company-outlook";
import { divergingColor, type ChartPalette } from "../../charts/color";
import { linear, useWidth } from "../../charts/scale";
import { Card, Notice, Segmented, Shimmer, TickerMark } from "../../components";
import { useDesk, useDocumentTitle } from "../../context";
import { findCompany, useDeskSnapshot } from "../../data";
import { DevNotes } from "../../DevNotes";
import { fmtCap, fmtDate, fmtPct, fmtPrice } from "../../format";
import { LEAN_WORDS, STAGE_WORDS, callStanding, daysFrom, leanOf, oddsFactor, pastCallFor, pastCalls, pct0, quarterOpenOn, readingOn, stageCounts, strongestVerdict, weekOf, type Lean } from "../../outlook-logic";
import { CompanyViews } from "./ViewSwitch";
import "./Outlook.css";

const SPEAKS: Record<string, string> = { figure: "the figures", surprise: "the surprise", reaction: "the report-day reaction", before: "the price before the report" };
const time = (day: string) => Date.parse(`${day.slice(0, 10)}T00:00:00Z`);

function LeanMark({ lean }: { lean: Lean }) {
  return <span className={`desk-ol-lean ${lean}`}>{LEAN_WORDS[lean]}</span>;
}

// ---------------------------------------------------------------------------
// the line of facts beside the title: the period ahead (or, on a past day, the quarter then open and what followed)
// ---------------------------------------------------------------------------
function Fact({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div>
      <span>{label}</span>
      <p><strong>{value}</strong>{note && <em>{note}</em>}</p>
    </div>
  );
}

function Facts({ file, day, open }: { file: CompanyOutlook; day: string; open: { end: string; report: OutlookReport | null } }) {
  const counts = stageCounts(file, open.end, day);
  const total = OUTLOOK_STAGES.reduce((sum, stage) => ({ for: sum.for + counts[stage].for, against: sum.against + counts[stage].against, neutral: sum.neutral + counts[stage].neutral, open: sum.open + counts[stage].todo + counts[stage].none }), { for: 0, against: 0, neutral: 0, open: 0 });
  const reading = (
    <Fact
      label={open.report ? "Reading that day" : "Reading today"}
      value={<><b className="for">{total.for} for</b><i> · </i><b className="against">{total.against} against</b></>}
      note={`${total.neutral} neutral${total.open > 0 ? ` · ${total.open} no reading` : ""} · of ${file.theses.length} theses`}
    />
  );
  const past = open.report;
  if (past) {
    return (
      <div className="desk-ol-facts" aria-label="The quarter then open, and what followed">
        <Fact label="Quarter then open" value={`To ${fmtDate(past.end, "short")}`} note={`reported ${fmtDate(past.pub.slice(0, 10))}, ${daysFrom(day, past.pub)} days later`} />
        <Fact label="Guided revenue then" value={past.guidedRevenue ? fmtCap(past.guidedRevenue) : "—"} note="the company's midpoint" />
        <Fact label="What followed: revenue" value={past.revenue ? fmtCap(past.revenue) : "—"} note={past.landing === null ? "no guidance to compare with" : `${fmtPct(past.landing, 1)} against the guided midpoint`} />
        <Fact label="What followed: EPS" value={past.reported === null ? "—" : `$${past.reported.toFixed(2)}`} note={past.estimate === null ? "no consensus held" : `against $${past.estimate.toFixed(2)} expected`} />
        <Fact label="What followed: the stock" value={fmtPct(past.reaction, 1)} note="report day, beyond the S&P 500" />
        {reading}
      </div>
    );
  }
  const period = file.period;
  const toReport = period.nextReport ? daysFrom(file.asOf, period.nextReport) : null;
  return (
    <div className="desk-ol-facts" aria-label="The period ahead">
      <Fact label="Next report" value={period.nextReport ? `~${fmtDate(period.nextReport, "short")}` : "—"} note={toReport === null ? "no projection" : `${toReport} days · quarter to ${fmtDate(period.quarterEnd, "short")}`} />
      <Fact label="Guided revenue" value={period.guidedRevenue ? fmtCap(period.guidedRevenue) : "—"} note={period.guidedMargin ? `gross margin about ${period.guidedMargin.toFixed(0)}%` : "the company's midpoint"} />
      <Fact label="EPS beat consensus" value={`${period.beats.above} of ${period.beats.of}`} note="last reports" />
      <Fact label="Last report" value={fmtDate(period.lastReport, "short")} note={`${daysFrom(period.lastReport, file.asOf)} days ago`} />
      {reading}
    </div>
  );
}

// ---------------------------------------------------------------------------
// the call: the engine's three probabilities for the report ahead, the results scenarios, and the engine's own record
// ---------------------------------------------------------------------------
type PastCall = { p: number; start: number; y: 0 | 1 | null } | null;

/** One call. `was` undefined: the call for the report ahead; otherwise the call the rule made before a past report
 * (null: it made none). */
function CallTile({ call, ticker, was, more, breadth }: { call: OutlookCall; ticker: string; was: PastCall | undefined; more: boolean; breadth: string | null }) {
  const past = was !== undefined;
  const p = past ? (was?.p ?? null) : call.p;
  const start = past ? (was?.start ?? null) : call.start;
  const standing = callStanding(call.record, breadth);
  const voting = call.families.filter((family) => family.vote !== 0);
  const silent = call.families.reduce((count, family) => count + (family.vote === 0 ? family.theses.length : 0), 0);
  const record = call.record;
  return (
    <div className="desk-ol-call" data-call={call.key}>
      <h3>{call.label}</h3>
      {start === null || p === null ? (
        <p className="desk-muted desk-ol-call-none">{past ? "No call was made before this report." : `No call yet: fewer than eight earlier reports carry this outcome (${call.earlier.of}).`}</p>
      ) : (
        <>
          <p className="desk-ol-call-rate"><strong>{pct0(start)}</strong><span>{ticker}’s own rate{past ? " before that report" : ` · ${call.earlier.ups} of ${call.earlier.of} reports`}</span></p>
          <p className="desk-ol-call-engine">
            <span className={standing.kind === "fails" ? "failed" : undefined}>With the theses’ votes: <strong>{pct0(p)}</strong></span>
            {call.chain !== null && !past && <span className="desk-muted"> · the scenarios alone {pct0(call.chain)}</span>}
            {past && was && was.y !== null && <span className={`desk-ol-call-came ${was.y ? "yes" : "no"}`}>{was.y ? "it happened" : "it did not happen"}</span>}
          </p>
        </>
      )}
      <p className="desk-ol-call-standing"><span className={`desk-ol-verdict${standing.kind === "better" ? " held" : standing.kind === "fails" ? " ran-the-other-way" : ""}`}>{standing.words}</span></p>
      {more && (
        <div className="desk-ol-call-more">
          {!past && voting.length > 0 && (
            <ul>
              {voting.map((family) => (
                <li key={family.family}>{family.label} {family.vote > 0 ? "raises" : "lowers"} the odds {oddsFactor(family.vote).toFixed(2)} times <span className="desk-muted">({family.theses.filter((thesis) => thesis.vote !== 0).map((thesis) => thesis.id).join(", ")})</span></li>
              ))}
            </ul>
          )}
          {!past && voting.length === 0 && start !== null && <p className="desk-muted">No thesis moves this call today.</p>}
          {!past && silent > 0 && <p className="desk-muted">{silent} {silent === 1 ? "thesis reads" : "theses read"} for or against without a record that backs a vote.</p>}
          {record.reports > 0 && record.brier != null && record.brierStart != null && (
            <p>
              Called before each of {record.reports} past reports: score {record.brier.toFixed(3)} against {record.brierStart.toFixed(3)} for the plain rate
              {record.brierScenarios != null ? ` and ${record.brierScenarios.toFixed(3)} for the scenarios alone` : ""} (the mean squared miss; lower is better).
              {record.control?.asGood != null ? ` ${pct0(record.control.asGood)} of time shifts of the readings score as well.` : ""}
              {record.moved && record.moved.n > 0 ? ` Of ${record.moved.n} calls ten points or more from the plain rate, ${record.moved.right} leaned the right way.` : ""}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function TheCall({ file, open, live }: { file: CompanyOutlook; open: { end: string; report: OutlookReport | null }; live: boolean }) {
  const [more, setMore] = useState(false);
  const block = file.call;
  if (!block) return null;
  // the rule's two tests across companies: the research companies, then the other companies with EPS consensus
  const tests = [{ lead: "The rule on", tail: "research companies", run: block.breadth }, { lead: "The same rule on", tail: "other companies that have EPS consensus", run: block.breadthOthers }]
    .filter((test) => test.run)
    .map((test) => ({ ...test, run: test.run!, judged: block.calls.map((call) => ({ call, row: test.run!.calls[call.key] })).filter((entry) => entry.row && entry.row.companies > 0) }));
  const failed = (key: OutlookCall["key"]) => (tests.some((test) => test.run.calls[key]?.verdict === "FAILS") ? "FAILS" : null);
  return (
    <Card
      title={live || !open.report ? "The call for the report ahead" : `The call before the report of ${fmtDate(open.report.pub.slice(0, 10))}`}
      subtitle={`${file.ticker}’s own rates, and what the theses’ votes make of them (rule ${block.rule}, fixed before its first run). A candidate: it is shown with its own record and counts only once the reports ahead confirm it.`}
      action={<button type="button" className="desk-button" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Hide the votes and the record" : "The votes and the record"}</button>}
    >
      <div className="desk-ol-thecall">
        {block.calls.map((call) => <CallTile key={call.key} call={call} ticker={file.ticker} was={live ? undefined : pastCallFor(block, open.end, call.key)} more={more} breadth={failed(call.key)} />)}
        <div className="desk-ol-call desk-ol-scenarios">
          <h3>If the report is…</h3>
          {live && block.scenarios.length > 0 ? (
            <>
              <table>
                <thead><tr><th>Scenario</th><th>Odds</th><th>The stock was up on the day</th></tr></thead>
                <tbody>
                  {block.scenarios.map((row) => <tr key={row.key}><td>{row.label}</td><td>{pct0(row.odds)}</td><td>{row.ups} of {row.of}</td></tr>)}
                </tbody>
              </table>
              <p className="desk-muted">The odds come from the calls at the left; what followed is {file.ticker}’s own earlier reports of each kind.{block.usualLanding !== null ? ` Usual: revenue ${fmtPct(block.usualLanding, 1)} against the guided midpoint.` : ""}</p>
            </>
          ) : (
            <p className="desk-muted desk-ol-call-none">{live ? "The scenarios cannot be built yet: too few earlier reports of each kind." : "The scenarios are shown for the report ahead of today."}</p>
          )}
        </div>
      </div>
      {more && tests.filter((test) => test.judged.length > 0).map((test, index) => (
        <p key={test.tail} className="desk-ol-call-breadth">
          <strong>{test.lead} {test.run.companies} {test.tail}</strong>{index === 0 ? " (the theses that need no knowledge of the company; each company with its own record)" : ""}:{" "}
          {test.judged.map(({ call, row }) => `${call.label}: ${row!.verdict === "PASSES" ? "passes" : row!.verdict === "FAILS" ? "fails" : "not shown either way"} (score ${row!.brier?.toFixed(3)} against ${row!.brierPlain?.toFixed(3)} plain over ${row!.reports} reports; better in ${row!.companiesBetter} of ${row!.companies} companies)`).join(". ")}.
        </p>
      ))}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// the timeline: price, reports and what followed, one strip per family, and the road ahead of today
// ---------------------------------------------------------------------------
const LABELS = 148;
const AHEAD_SHARE = 0.24;

function Timeline({ file, bars, day, onPick, palette }: { file: CompanyOutlook; bars: { date: string; close: number }[]; day: string; onPick: (day: string | null) => void; palette: ChartPalette }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ x: number; y: number; week: number; row: number } | null>(null);
  // a tall screen gives the price line and the strips more height; a short one keeps the board below in sight
  const tall = typeof window === "undefined" ? 900 : window.innerHeight;
  const priceH = Math.round(Math.min(200, Math.max(120, tall * 0.115)));
  const rowH = tall >= 1500 ? 18 : tall >= 1150 ? 15 : 14;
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
  const stripsTop = priceH + 34;
  const height = stripsTop + rows.length * rowH + 22;
  const shown = useMemo(() => bars.filter((bar) => bar.date >= weeks[0] && bar.date <= today), [bars, weeks, today]);
  const y = useMemo(() => {
    // a ratio scale: the same percentage move is the same height anywhere on the line
    const closes = shown.map((bar) => bar.close).filter((close) => close > 0);
    if (!closes.length) return () => priceH / 2;
    const scale = linear([Math.log(Math.min(...closes)), Math.log(Math.max(...closes))], [priceH - 4, 12]);
    return (close: number) => scale(Math.log(Math.max(close, 1e-9)));
  }, [shown, priceH]);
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
    const week = Math.floor((x - LABELS) / weekWidth), row = Math.floor((top - stripsTop) / rowH);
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
          <text className="desk-ol-rowlabel" x={LABELS - 10} y={priceH + 22} textAnchor="end">Report-day reaction</text>
          {/* reports and what followed */}
          {reports.map((report) => {
            const x = xPast(report.pub.slice(0, 10));
            return (
              <g key={report.end}>
                <line x1={x} x2={x} y1={10} y2={stripsTop + rows.length * rowH} stroke={palette.axis} strokeWidth={1} strokeDasharray="2 3" />
                <circle cx={x} cy={priceH + 18} r={5.5} fill={report.reaction === null ? palette.mid : report.reaction >= 0 ? palette.pos : palette.neg} stroke={palette.surface} strokeWidth={2}>
                  <title>{`Quarter to ${fmtDate(report.end, "short")}, reported ${fmtDate(report.pub.slice(0, 10))}: the stock ${fmtPct(report.reaction, 1)} on the day beyond the S&P 500${report.landing === null ? "" : `; revenue ${fmtPct(report.landing, 1)} against the guided midpoint`}`}</title>
                </circle>
              </g>
            );
          })}
          {/* one strip per family */}
          {rows.map((row, index) => {
            const top = stripsTop + index * rowH;
            return (
              <g key={row.family}>
                <text className="desk-ol-rowlabel" x={LABELS - 10} y={top + rowH / 2 + 3} textAnchor="end">{row.label}</text>
                <line x1={LABELS} x2={LABELS + pastWidth} y1={top + rowH / 2 - 1} y2={top + rowH / 2 - 1} stroke={palette.grid} strokeWidth={1} strokeDasharray="1 4" />
                {row.values.map((value, week) => value !== null && (
                  <rect key={week} x={LABELS + week * weekWidth} y={top} width={Math.max(1, weekWidth + 0.4)} height={rowH - 3} fill={value === 0 ? palette.mid : divergingColor(value, 1, palette)} />
                ))}
              </g>
            );
          })}
          {/* today, and the day the page is read as of */}
          <line x1={LABELS + pastWidth} x2={LABELS + pastWidth} y1={4} y2={height - 18} stroke={palette.ink} strokeWidth={1} />
          {cursor !== null && (
            <g>
              <line x1={cursor} x2={cursor} y1={0} y2={height - 18} stroke={palette.accent} strokeWidth={2} />
              <rect x={cursor - 1} y={stripsTop - 2} width={Math.max(3, weekWidth + 2)} height={rows.length * rowH} fill="none" stroke={palette.accent} strokeWidth={1.5} />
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
// the chain as a board: one column per stage, the stage's balance on top and its theses below
// ---------------------------------------------------------------------------
type LeanFilter = "all" | "for" | "against" | "neutral" | "open";
const LEAN_OPTIONS: { value: LeanFilter; label: string }[] = [{ value: "all", label: "All" }, { value: "for", label: "For" }, { value: "against", label: "Against" }, { value: "neutral", label: "Neutral" }, { value: "open", label: "No reading" }];
const passes = (lean: Lean, filter: LeanFilter) => filter === "all" || (filter === "open" ? lean === "todo" || lean === "none" : lean === filter);

function Board({ file, day, end, live, filter, opened, onToggle, under }: { file: CompanyOutlook; day: string; end: string; live: boolean; filter: LeanFilter; opened: Set<string>; onToggle: (id: string) => void; under?: Partial<Record<OutlookStage, ReactNode>> }) {
  const counts = stageCounts(file, end, day);
  return (
    <div className="desk-ol-board">
      {OUTLOOK_STAGES.map((stage, index) => {
        const row = counts[stage];
        const total = row.for + row.against + row.neutral + row.todo + row.none;
        const cards = file.theses.filter((thesis) => thesis.stage === stage).map((thesis) => ({ thesis, entry: readingOn(thesis, end, day) })).filter(({ thesis, entry }) => passes(leanOf(thesis, entry), filter));
        return (
          <section key={stage} className="desk-ol-stage" aria-label={STAGE_WORDS[stage].title}>
            <header className="desk-ol-stage-head">
              <div className="desk-ol-stage-title">
                <h3>{STAGE_WORDS[stage].title}</h3>
                <div className="desk-ol-tally"><strong className="for">{row.for} for</strong><strong className="against">{row.against} against</strong><span>{row.neutral} neutral</span>{row.todo + row.none > 0 && <span>{row.todo + row.none} no reading</span>}</div>
                {index < OUTLOOK_STAGES.length - 1 && <ArrowRight size={16} className="desk-ol-arrow" aria-hidden="true" />}
              </div>
              <div className="desk-ol-balance" role="img" aria-label={`${STAGE_WORDS[stage].title}: ${row.for} for, ${row.against} against, ${row.neutral} neutral, ${row.todo + row.none} without a reading`}>
                {(["for", "against", "neutral", "todo", "none"] as Lean[]).map((lean) => row[lean] > 0 && <span key={lean} className={lean} style={{ flexGrow: row[lean] }} />)}
                {total === 0 && <span className="none" style={{ flexGrow: 1 }} />}
              </div>
            </header>
            <div className="desk-ol-stage-body">
              <p className="desk-ol-about">{STAGE_WORDS[stage].about}</p>
              <div className="desk-ol-cards">
                {cards.map(({ thesis, entry }) => <ThesisCard key={thesis.id} thesis={thesis} entry={entry} file={file} open={opened.has(thesis.id)} onToggle={() => onToggle(thesis.id)} live={live} />)}
              </div>
              {cards.length === 0 && <p className="desk-ol-empty">No thesis of this stage reads that way.</p>}
              {under?.[stage]}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// how the company earns its money: each quarter's revenue by segment, as the releases print it (a panel at the foot
// of the Business column, the stage it belongs to)
// ---------------------------------------------------------------------------
const SEGMENT_INK = [0.86, 0.56, 0.34, 0.18];

function Segments({ file }: { file: CompanyOutlook }) {
  const quarters = (file.segmentSeries ?? []).slice(-20);
  const names = file.segments.map((segment) => segment.name);
  if (quarters.length < 2 || !names.length) return null;
  const last = quarters.at(-1)!;
  const total = (row: { values: Record<string, number> }) => names.reduce((sum, name) => sum + (row.values[name] ?? 0), 0);
  return (
    <section className="desk-ol-inset">
      <h4>How it earns its money</h4>
      <p className="desk-muted">Each quarter's revenue by segment, read from the releases and checked to add up to reported revenue ({quarters.length} quarters).</p>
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
    </section>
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
    <Card className="desk-ol-foot-main" title="The tested signals, re-examined" subtitle={`What each broad test asked, what it could not see, and what is asked of ${file.ticker} instead. A broad verdict closes nothing here: each idea gets a company thesis and its own test.`}>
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
  const [filter, setFilter] = useState<LeanFilter>("all");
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

  const live = file ? day === file.asOf : true;
  const open = file ? quarterOpenOn(file, day) : null;
  const head = (
    <div className="desk-ol-head">
      <div className="desk-company-title">
        <TickerMark ticker={company.ticker} size={44} />
        <div>
          <h1>{company.name}</h1>
          <div className="desk-company-meta">
            <span className="desk-ticker" style={{ color: "var(--d-ink)" }}>{company.ticker}</span>
            <span>·</span>
            <span>What bears on the next report</span>
          </div>
        </div>
      </div>
      {file && open && <Facts file={file} day={day} open={open} />}
      <CompanyViews cik={company.cik} ticker={company.ticker} view="outlook" />
    </div>
  );
  if (outlook.isLoading) return <div className="desk-ol">{head}<Shimmer height={420} /></div>;
  if (outlook.error) return <div className="desk-ol">{head}<Notice title="The outlook file could not be loaded">{outlook.error.message}</Notice></div>;
  if (!file || !open) return <div className="desk-ol">{head}<Notice title="No outlook file for this company yet">The outlook is built company by company: each needs its own thesis file first. Built so far: AMD.</Notice></div>;

  const pickDay = (next: string | null) => setParams((current) => { const copy = new URLSearchParams(current); if (next) copy.set("asof", next); else copy.delete("asof"); return copy; }, { replace: true });
  const openThesis = (id: string) => { setFilter("all"); setOpened((current) => new Set(current).add(id)); scrollTo.current = id; };
  const toggle = (id: string) => setOpened((current) => { const copy = new Set(current); if (copy.has(id)) copy.delete(id); else copy.add(id); return copy; });
  const allOpen = opened.size >= file.theses.length;
  const corrected = file.theses.filter((thesis) => thesis.round === 2).length;
  const todo = file.theses.filter((thesis) => thesis.todo);
  const ledger = (file.ledger ?? []).length > 0;

  return (
    <div className="desk-ol">
      {head}
      {!live && (
        <div className="desk-ol-asof" role="status">
          <span>Reading the page as of <strong>{fmtDate(day)}</strong>: only what was public by then. The records on the cards cover the whole history to today.</span>
          <button type="button" className="desk-button" onClick={() => pickDay(null)}>Back to today</button>
        </div>
      )}
      <TheCall file={file} open={open} live={live} />
      <Card
        title="Through time"
        subtitle="The stock, its reports, and how each family of theses leaned week by week. Click a week to read the page as of then."
        action={<span className="desk-legend"><span><span className="desk-swatch" style={{ background: palette.pos }} />For</span><span><span className="desk-swatch" style={{ background: palette.neg }} />Against</span><span><span className="desk-swatch" style={{ background: palette.mid }} />Neutral</span><span className="desk-muted">blank: nothing known</span></span>}
      >
        {history.isLoading ? <Shimmer height={380} /> : <Timeline file={file} bars={bars} day={day} onPick={pickDay} palette={palette} />}
      </Card>
      <div className="desk-ol-board-head">
        <div>
          <h2>The chain</h2>
          <p>Every thesis in its stage, with its reading{live ? "" : " that day"} for the quarter to {fmtDate(open.end, "short")} and its record at {file.ticker}: the rank correlation with what followed, beside a control. A pass is a candidate until the reports ahead confirm it. The counts are not weighted. {corrected > 0 ? `Corrected after the first tests: ${corrected} of the ${file.theses.length} theses; each was written before its test.` : `Written ${fmtDate(file.written, "short")}, before their tests.`}</p>
        </div>
        <div className="desk-ol-board-tools">
          <Segmented label="Reading" options={LEAN_OPTIONS} value={filter} onChange={setFilter} />
          <button type="button" className="desk-button" onClick={() => setOpened(allOpen ? new Set() : new Set(file.theses.map((thesis) => thesis.id)))}>{allOpen ? "Close all" : "Open all"}</button>
        </div>
      </div>
      <Board file={file} day={day} end={open.end} live={live} filter={filter} opened={opened} onToggle={toggle} under={{ business: <Segments file={file} /> }} />
      <div className={`desk-ol-foot${ledger ? "" : " solo"}`}>
        <Ledger file={file} end={open.end} day={day} onOpen={openThesis} />
        <div className="desk-ol-foot-side">
          <Card title="Not held yet" subtitle="Data the theses need and we do not collect, with what has to be done for each">
            <ul className="desk-ol-gaps">
              {todo.map((thesis) => <li key={thesis.id}><strong>{thesis.id} · {thesis.title}.</strong> {thesis.todo}</li>)}
              {file.notHeld.map((gap) => <li key={gap.what}><strong>{gap.what}.</strong> {gap.toDo}</li>)}
            </ul>
            {file.notes.map((note) => <p key={note} className="desk-muted" style={{ fontSize: 12.5, margin: "10px 0 0" }}>{note}</p>)}
          </Card>
        </div>
      </div>
      <DevNotes page="outlook" />
    </div>
  );
}
