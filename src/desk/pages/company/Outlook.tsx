/**
 * Company Outlook (owner only; design: docs/desk/COMPANY_OUTLOOK.md): everything known that bears on the company's
 * next report. The page takes the whole width of the screen: a line of facts beside the title, the forecast (every
 * signal's vote brought to one number by the probability engine, and the same number as a price bell), the report
 * ahead (where revenue and EPS land by the company's own habit, as a bell, with the signals' vote beside), the timeline
 * across, then the chain as a board of four columns, one per stage, each holding its theses as cards. The timeline
 * draws the forecast as a bell over the price, the engine's number day by day and what pushed it, with the reports and
 * what followed; it zooms by preset, by report, by dragging and by date, and a click on a past day shows the page as
 * it read that day. Each card carries the thesis's own record at this company beside its control.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useParams, useSearchParams } from "react-router";
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { trpc } from "@/providers/trpc";
import { OUTLOOK_STAGES, type CompanyOutlook, type OutlookEntry, type OutlookForecastQuarter, type OutlookForecastRecord, type OutlookRecord, type OutlookReport, type OutlookReportFigure, type OutlookStage, type OutlookThesis } from "@contracts/company-outlook";
import { divergingColor, type ChartPalette } from "../../charts/color";
import { linear, useWidth } from "../../charts/scale";
import { Card, Notice, Segmented, Shimmer, TickerMark } from "../../components";
import { useDesk, useDocumentTitle } from "../../context";
import { findCompany, useDeskSnapshot } from "../../data";
import { DevNotes } from "../../DevNotes";
import { fmtCap, fmtDate, fmtPct, fmtPrice } from "../../format";
import { LEAN_WORDS, STAGE_WORDS, ZOOM_PRESETS, addDays, asOfFloor, bandWords, barTally, barWords, bellOf, daysFrom, expectedWords, figureText, forecastOn, forecastOutcome, forecastQuarterOn, guidedNote, landingWords, leanOf, reportBar, pastCalls, pct0, pushWords, quarterOpenOn, quarterRange, readingOn, runs, stageCounts, strongestVerdict, topicRows, voterStanding, zoomRange, type BellSource, type Lean, type ZoomPreset } from "../../outlook-logic";
import { TopicViews } from "./TopicViews";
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
        <Fact label="Guided revenue then" value={past.guidedRevenue ? fmtCap(past.guidedRevenue) : "—"} note={guidedNote(past.guidedBasis)} />
        <Fact
          label="What followed: revenue"
          value={past.revenue ? fmtCap(past.revenue) : "—"}
          note={[past.landing === null ? "no guidance to compare with" : `${fmtPct(past.landing, 1)} against the guided midpoint`, past.revenueFrom === "release" ? "as the release printed it; the report is not filed yet" : null].filter(Boolean).join(" · ")}
        />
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
      {period.consensusEps != null && (
        <Fact
          label="Expected EPS"
          value={figureText("eps", period.consensusEps)}
          note={[period.consensus?.analysts ? `${period.consensus.analysts} analysts` : "consensus", period.consensus?.eps30 != null && Math.abs(period.consensus.eps30 - period.consensusEps) >= 0.005 ? `${figureText("eps", period.consensus.eps30)} a month ago` : null].filter(Boolean).join(" · ")}
        />
      )}
      <Fact label="EPS beat consensus" value={`${period.beats.above} of ${period.beats.of}`} note="last reports" />
      <Fact
        label="Last report"
        value={fmtDate(period.lastReport, "short")}
        note={`${daysFrom(period.lastReport, file.asOf)} days ago${file.reports[file.reports.length - 1]?.unfiled ? " · its 10-Q or 10-K is not filed yet: the theses that read the statements wait for it" : ""}`}
      />
      {reading}
    </div>
  );
}

// ---------------------------------------------------------------------------
// the report ahead: where revenue and EPS land if the company keeps to its own habit, as a bell in the figure's own
// units, with the signals' vote on a landing above that habit beside it (lab report_forecast.py)
// ---------------------------------------------------------------------------
const FIGURE_WORDS: Record<OutlookReportFigure["key"], { title: string; noun: string; expected: string; mark: string }> = {
  revenue: { title: "Revenue", noun: "revenue", expected: "the midpoint the company guided", mark: "guided" },
  eps: { title: "Adjusted EPS", noun: "adjusted EPS", expected: "the analysts' consensus", mark: "consensus" },
};

function ReportBell({ figure }: { figure: OutlookReportFigure }) {
  const bar = reportBar(figure.now);
  const now = figure.now;
  if (!bar || !now.inner || !now.outer) return null;
  const span = (from: number, to: number) => ({ left: `${from.toFixed(2)}%`, width: `${Math.max(0.5, to - from).toFixed(2)}%` });
  return (
    <div className="desk-ol-rf-bell">
      <div className="desk-ol-rf-bar" role="img" aria-label={`${FIGURE_WORDS[figure.key].title}: half of the outcomes between ${figureText(figure.key, now.inner[0])} and ${figureText(figure.key, now.inner[1])}, 8 in 10 between ${figureText(figure.key, now.outer[0])} and ${figureText(figure.key, now.outer[1])}`}>
        <i className="outer" style={span(bar.outer[0], bar.outer[1])} />
        <i className="inner" style={span(bar.inner[0], bar.inner[1])} />
        <i className="middle" style={{ left: `${bar.middle.toFixed(2)}%` }} />
        {bar.base !== null && <i className="base" style={{ left: `${bar.base.toFixed(2)}%` }}><em>{FIGURE_WORDS[figure.key].mark}</em></i>}
      </div>
      <dl>
        <div><dt>Half of the outcomes</dt><dd>{figureText(figure.key, now.inner[0])} to {figureText(figure.key, now.inner[1])}</dd></div>
        <div><dt>8 in 10</dt><dd>{figureText(figure.key, now.outer[0])} to {figureText(figure.key, now.outer[1])}</dd></div>
      </dl>
    </div>
  );
}

function FigureAhead({ file, figure }: { file: CompanyOutlook; figure: OutlookReportFigure }) {
  const words = FIGURE_WORDS[figure.key];
  const now = figure.now;
  const consensus = file.period.consensus ?? null;
  const prior = file.reportForecast?.prior ?? 8;
  const habit = landingWords(figure.key, now.base, now.usualFigure);
  const weekly = figure.vote?.record.weekly;
  const control = figure.vote?.record.control;
  const beside = figure.key === "revenue"
    ? (consensus?.revenue ? `Analysts expect ${figureText("revenue", consensus.revenue)}${consensus.revenueAnalysts ? ` (${consensus.revenueAnalysts} of them)` : ""}.` : null)
    : (consensus ? [consensus.analysts ? `${consensus.analysts} analysts` : null, consensus.eps30 != null ? `${figureText("eps", consensus.eps30)} a month ago` : null, consensus.up30 != null && consensus.down30 != null ? `${consensus.up30} raised and ${consensus.down30} cut their estimate in 30 days` : null].filter(Boolean).join("; ") : null);
  return (
    <div className="desk-ol-rf-figure">
      <h3>{words.title}</h3>
      {now.usualFigure === null || now.base === null ? (
        <p className="desk-muted">{now.usual === null ? `Fewer than ${file.reportForecast?.minPrior ?? 4} reports have this figure beside what was expected, so no habit is on record.` : `What is expected for the quarter to ${fmtDate(now.end, "short")} is not held yet (${figure.key === "revenue" ? "no guidance read" : "no consensus looked up"}), so the bell cannot be set in ${figure.key === "revenue" ? "dollars" : "dollars a share"}.`}</p>
      ) : (
        <>
          <p className="desk-ol-rf-big">
            <strong>{figureText(figure.key, now.middle ?? now.usualFigure)}</strong>
            <span>
              {now.leans ? "the middle of the bell, leaning by the signals' vote. " : ""}By its habit {file.ticker}'s {words.noun} lands {habit ?? "on"} {words.expected}, {figureText(figure.key, now.base)}{now.leans ? `: ${figureText(figure.key, now.usualFigure)}` : ""} (the middle of its last {prior} reports).
              {beside ? ` ${beside.endsWith(".") ? beside : `${beside.charAt(0).toUpperCase()}${beside.slice(1)}.`}` : ""}
            </span>
          </p>
          <ReportBell figure={figure} />
        </>
      )}
      <p className="desk-ol-rf-vote">
        {figure.vote && now.p !== null && weekly ? (
          <>
            <strong>The signals' vote:</strong> {pct0(now.p)} on a landing above the habit ({now.voting} voting).{" "}
            {now.leans ? "The bell leans by it. " : ""}Its record at {file.ticker}: <span className={`desk-ol-verdict${figure.vote.record.standing.includes("beyond") ? " held" : ""}`}>{figure.vote.record.standing}</span> It was right in {weekly.right ?? 0} of {weekly.pointed ?? 0} weekly forecasts over {figure.vote.split.test} test quarters, with a mean squared miss of {(weekly.miss ?? 0).toFixed(3)} against 0.250 for a coin{control && control.asGood !== null ? `; ${pct0(control.asGood)} of ${control.shifts} time shifts do as well` : ""}.
            {now.leans ? "" : " So the bell does not lean on it."}
          </>
        ) : (
          <><strong>The signals' vote:</strong> none yet. {figure.noVote ? `${figure.noVote.charAt(0).toUpperCase()}${figure.noVote.slice(1)}.` : ""}</>
        )}
      </p>
      {figure.bands.reports > 0 && (
        <p className="desk-muted">How the bell has done: of the {figure.bands.reports} reports that had one, each built from the reports before it, {figure.bands.inner} landed inside the half band and {figure.bands.outer} inside the 8-in-10 band.</p>
      )}
    </div>
  );
}

function FigureThen({ figure, end }: { figure: OutlookReportFigure; end: string }) {
  const words = FIGURE_WORDS[figure.key];
  const row = figure.past.find((entry) => entry.end === end) ?? null;
  return (
    <div className="desk-ol-rf-figure">
      <h3>{words.title}</h3>
      {row ? (
        <>
          <p className="desk-ol-fc-line">Expected then: <strong>{figureText(figure.key, row.base)}</strong> ({words.expected}); by its habit {figureText(figure.key, row.base !== null && row.usualGap !== null ? row.base + row.usualGap : null)}.{row.p !== null ? ` The signals' vote at the quarter's opening: ${pct0(row.p)} on a landing above the habit.` : ""}</p>
          <p className="desk-ol-fc-line">What followed: <strong>{figureText(figure.key, row.actual)}</strong>, <span className={row.above ? "up" : "down"}>{row.above ? "above" : "below"} the habit</span>, {bandWords(row)}.</p>
        </>
      ) : (
        <p className="desk-muted">The report forecast keeps the last twelve reports with an outcome; this quarter is not among them.</p>
      )}
    </div>
  );
}

function TheReport({ file, live, end }: { file: CompanyOutlook; live: boolean; end: string }) {
  const [more, setMore] = useState(false);
  const made = file.reportForecast;
  if (!made || made.figures.length === 0) return null;
  const cents = (value: number | null) => (value === null ? "—" : `${value >= 0 ? "+" : "-"}${Math.abs(Math.round(value * 100))}¢`);
  return (
    <Card
      className="desk-ol-fc desk-ol-rf"
      title={live ? "The report ahead" : "The report then ahead"}
      subtitle={`Where revenue and EPS land if ${file.ticker} keeps to its own habit, as a bell, with the signals' vote on a landing above that habit beside it (rule ${made.rule}, fixed before its run).`}
      action={<button type="button" className="desk-button" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Hide the last reports" : "The last reports"}</button>}
    >
      <div className="desk-ol-rf-grid">
        {made.figures.map((figure) => (live ? <FigureAhead key={figure.key} file={file} figure={figure} /> : <FigureThen key={figure.key} figure={figure} end={end} />))}
      </div>
      {more && (
        <div className="desk-ol-fc-more desk-ol-rf-more">
          {made.figures.map((figure) => (
            <div key={figure.key} className="desk-ol-fc-table">
              <table>
                <thead><tr><th>{FIGURE_WORDS[figure.key].title}, quarter to</th><th>Expected</th><th>Came in</th><th>Landed</th><th>Its habit then</th><th>Against the habit</th><th>Against the bell</th>{figure.vote && <th>The vote said</th>}</tr></thead>
                <tbody>
                  {[...figure.past].reverse().map((row) => (
                    <tr key={row.end}>
                      <td>{fmtDate(row.end)}<em>reported {fmtDate(row.pub, "short")}</em></td>
                      <td>{figureText(figure.key, row.base)}</td>
                      <td>{figureText(figure.key, row.actual)}</td>
                      <td>{figure.key === "revenue" ? fmtPct(row.landing, 1) : cents(row.gap)}</td>
                      <td>{figure.key === "revenue" ? fmtPct(row.usual, 1) : cents(row.usualGap)}</td>
                      <td className={row.above ? "up" : "down"}>{row.above ? "above" : "below"}</td>
                      <td>{bandWords(row)}</td>
                      {figure.vote && <td>{row.p === null ? "—" : `${pct0(row.p)} above`}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          <p className="desk-muted">
            "Landed" is {made.figures.some((figure) => figure.key === "revenue") ? "revenue against the guided midpoint" : ""}{made.figures.length > 1 ? ", and " : ""}{made.figures.some((figure) => figure.key === "eps") ? "adjusted EPS less the consensus in cents" : ""}. The habit is the middle of the {made.prior} landings before each report; the bell is their spread around it.
            The vote is the same engine as the forecast above, counted against this outcome; it is made where {made.minQuarters} quarters have one.
          </p>
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// expected fundamentals: what analysts and the company expect with the ratios and values that follow, and what the
// engine makes of the report's figures, known in advance and as they could be expected (lab expected_engine.py)
// ---------------------------------------------------------------------------
function TheExpected({ file, palette }: { file: CompanyOutlook; palette: ChartPalette }) {
  const made = file.expected;
  const views = made?.views ?? [];
  const runs = made?.runs ?? [];
  if (!made || (views.length === 0 && runs.length === 0)) return null;
  const now = made.now ?? null;
  return (
    <Card
      className="desk-ol-fc desk-ol-xf"
      title="Expected fundamentals"
      subtitle={`What analysts and the company expect, the ratios and values that follow from it, and what the engine makes of the report's figures at ${file.ticker}${made.rule ? ` (rule ${made.rule}, fixed before its run)` : ""}.`}
    >
      {views.length > 0 && <TopicViews views={views} palette={palette} />}
      {runs.length > 0 && made.split && (
        <div className="desk-ol-xf-runs">
          <h3>Can the engine use the report's figures at {file.ticker}?</h3>
          <p className="desk-ol-fc-line">The forecast's own question (does the stock close higher after the next report), asked of other signals over the same {made.split.test} test quarters since {fmtDate(made.split.testFrom)}, one forecast a week.</p>
          <div className="desk-ol-fc-table">
            <table>
              <thead><tr><th>The signals</th><th>That vote</th><th>Weekly forecasts right</th><th>Mean squared miss (a coin: 0.250)</th><th>Time shifts doing as well</th><th>In words</th></tr></thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.key} className={run.standing.includes("beyond") ? undefined : "quiet"}>
                    <td><span>{run.words}</span></td>
                    <td>{run.voters}</td>
                    <td>{run.weekly.right ?? 0} of {run.weekly.pointed ?? 0}{run.weekly.rightShare != null ? ` (${pct0(run.weekly.rightShare)})` : ""}</td>
                    <td>{(run.weekly.miss ?? 0).toFixed(3)}</td>
                    <td>{run.control.asGood === null ? "—" : `${pct0(run.control.asGood)} of ${run.control.shifts}`}</td>
                    <td><span className={`desk-ol-verdict${run.standing.includes("beyond") ? " held" : ""}`}>{run.standing}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {expectedWords(runs, file.ticker).map((line) => <p key={line} className="desk-ol-fc-line">{line}</p>)}
          {now && (
            <div className="desk-ol-xf-now">
              <p className="desk-ol-fc-line">From the three expected figures alone, today: <strong>{pct0(now.p)}</strong> that {file.ticker} closes higher after its next report. They do not vote in the forecast above.</p>
              <ul>
                {now.voters.map((voter) => (
                  <li key={voter.id}>
                    {voter.sentence ?? voter.label}{" "}
                    {voter.vote ? <>It votes <span className={voter.vote > 0 ? "up" : "down"}>{voter.vote > 0 ? "up" : "down"}</span>{voter.push != null && pushWords(voter.push) ? `; by its record at ${file.ticker} that ${pushWords(voter.push)}` : "; by its record that moves nothing"}.</> : "It has no vote."}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {made.counts && <p className="desk-muted">The company had guided the quarter's revenue before it opened in {made.counts.guidedQuarters} of the {made.split.quarters} quarters, and in {made.counts.guidedTest} of the {made.split.test} test quarters. Earnings per share are not among the expected figures: no expectation of them was known at a quarter's opening.</p>}
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// the forecast: every signal's vote brought to one number, the same number as a price bell, and its record here
// ---------------------------------------------------------------------------
const priceOf = (value: number) => `$${value >= 100 ? value.toFixed(0) : value.toFixed(2)}`;

function TheForecast({ file, day, live, onOpen, onWhy }: { file: CompanyOutlook; day: string; live: boolean; onOpen: (id: string) => void; onWhy: (family: string) => void }) {
  const [more, setMore] = useState(false);
  const forecast = file.forecast;
  const labels = useMemo(() => new Map(file.families.map((row) => [row.family, row.label])), [file.families]);
  const titles = useMemo(() => new Map(file.theses.map((thesis) => [thesis.id, thesis.title])), [file.theses]);
  if (!forecast) {
    return (
      <Card title="The forecast" subtitle="Every signal's vote brought to one number">
        <p className="desk-muted desk-ol-fc-none">The engine counts each signal's record over the company's own quarters and needs 25 of them with a report and prices; this company has fewer.</p>
      </Card>
    );
  }
  const { record, split, now } = forecast;
  const row = live ? null : forecastOn(forecast, day);
  const quarter = live ? (forecast.quarters[forecast.quarters.length - 1] ?? null) : row ? (forecast.quarters.find((entry) => entry.end === row.quarter) ?? null) : null;
  const outcome = live ? null : forecastOutcome(forecast, day);
  const total = row && quarter ? daysFrom(row.date, quarter.target) : 0;
  const p = live ? (now?.p ?? null) : (row?.p ?? null);
  const p2 = live ? (now?.p2 ?? null) : (row?.p2 ?? null);
  const close = live ? (now?.close ?? null) : (row?.close ?? null);
  const twoSided = forecast.bell.kind !== "options";
  // the day's yardstick behind the bell drawn: the options' width, or the stock's own volatility
  const scale = live ? (twoSided ? (now?.scale ?? null) : (now?.iv ?? null)) : row ? (row.bands ? row.scale : row.iv) : null;
  const bell = live ? (now && now.middle !== null && now.inner && now.outer ? { middle: now.middle, inner: now.inner, outer: now.outer } : null) : row && total > 0 ? bellOf(row, total, total) : null;
  const yard = forecast.bell.yard === "options" ? "the options' width" : "the stock's own volatility";
  const bellWords = twoSided
    ? `Each side is as large as ${file.ticker}'s own rises and falls have been, measured against ${yard} of their day${scale ? ` (now ${(scale * 100).toFixed(0)}% a year)` : ""}. The engine's share of the bell lies above the close.`
    : `The width is ${live && now?.ivSource !== "options" ? "the stock's own volatility" : "the options' own"}${scale ? ` (${(scale * 100).toFixed(0)}% a year)` : ""}, the same on both sides; the lean is the engine's.`;
  const waiting = record.candidates ?? [];
  // the bar: which signals are over it today, and in how many of the test quarters each was. It is information
  // unless the file says it decides who votes (`gate`, rule n4)
  const barred = forecast.settings.bar !== undefined;
  const gated = forecast.settings.gate === true;
  const over = forecast.voters.filter((voter) => voter.passes && voter.vote !== 0 && !voter.candidate).length;
  const tally = barred ? barTally(forecast) : null;
  const pushes = (live ? (now?.families ?? []) : row ? forecast.families.map((family) => ({ family, push: forecast.series.push[family]?.[row.index] ?? 0, voting: forecast.series.voting[family]?.[row.index] ?? 0 })) : [])
    .filter((entry) => entry.voting > 0)
    .sort((a, b) => Math.abs(b.push) - Math.abs(a.push));
  const voting = pushes.reduce((sum, entry) => sum + entry.voting, 0);
  const moving = pushes.filter((entry) => pushWords(entry.push));
  const opening = quarter?.opening ?? null;
  const weekly = record.weekly;
  const beyond = record.standing.includes("beyond");
  const voters = [...forecast.voters].sort((a, b) => Math.abs(b.push) - Math.abs(a.push) || Number(b.passes === true) - Number(a.passes === true) || (a.asStrong ?? 1) - (b.asStrong ?? 1) || Math.abs(b.skill) - Math.abs(a.skill));
  const scoreWords = (made: OutlookForecastRecord) =>
    `${made.standing}: pointed the right way in ${made.weekly.right ?? 0} of ${made.weekly.pointed ?? 0} weekly forecasts, a mean squared miss of ${(made.weekly.miss ?? 0).toFixed(3)} against 0.250 for a coin${made.control.asGood === null ? "" : `; ${pct0(made.control.asGood)} of ${made.control.shifts} time shifts do as well`}.`;

  return (
    <Card
      className="desk-ol-fc"
      title={live ? "The forecast" : `The forecast as it stood on ${fmtDate(day)}`}
      subtitle={`Every signal's vote brought to one number. Each signal's own record at ${file.ticker} decides what its vote is worth (rule ${forecast.rule}, fixed before its first run).`}
      action={<button type="button" className="desk-button" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Hide how it is made" : "How it is made"}</button>}
    >
      {p === null || close === null || !quarter ? (
        <p className="desk-muted desk-ol-fc-none">No forecast was made that day: it lies in the training stretch, where the counts are gathered.</p>
      ) : (
        <div className="desk-ol-fc-grid">
          <div className="desk-ol-fc-number">
            <h3>{live ? `${file.ticker} closes higher after its next report` : `${file.ticker} closes higher after the report then ahead`}</h3>
            <p className="desk-ol-fc-big">
              <strong className={p > 0.5 ? "up" : p < 0.5 ? "down" : undefined}>{pct0(p)}</strong>
              <span>{live ? `than its last close of ${fmtPrice(close)}, at the close of about ${fmtDate(quarter.target, "short")}${now ? `, ${now.days} days on` : ""}` : `than its close of ${fmtPrice(close)} that day, at the close of ${fmtDate(quarter.target)}`}</span>
            </p>
            {live && opening && <p className="desk-ol-fc-line">At the quarter's opening on {fmtDate(opening.at, "short")}: <strong>{pct0(opening.p)}</strong>. The stock has moved {fmtPct(close / opening.close - 1, 1)} since.</p>}
            {live && now?.pWithBar != null && <p className="desk-ol-fc-line desk-muted">With only the signals over the bar voting: {pct0(now.pWithBar)}.</p>}
            {p2 !== null && <p className="desk-ol-fc-line desk-muted">For the report after that one: {pct0(p2)}.</p>}
            {outcome && (
              <p className="desk-ol-fc-line">
                What followed: the stock closed <strong className={outcome.rose ? "up" : "down"}>{fmtPct(outcome.change, 1)}</strong> from that day
                {outcome.inOuter === null ? "." : outcome.inInner ? ", inside the half band." : outcome.inOuter ? ", inside the 8-in-10 band." : ", outside both bands."}
              </p>
            )}
            {!live && !outcome && <p className="desk-ol-fc-line desk-muted">The report has not come yet.</p>}
          </div>
          <div className="desk-ol-fc-bell">
            <h3>The same as a price</h3>
            {bell ? (
              <>
                <dl>
                  <div><dt>Middle of the bell</dt><dd>{priceOf(close * (1 + bell.middle))}<em>{fmtPct(bell.middle, 1)}</em></dd></div>
                  <div><dt>Half of the outcomes</dt><dd>{priceOf(close * (1 + bell.inner[0]))} to {priceOf(close * (1 + bell.inner[1]))}<em>{fmtPct(bell.inner[0], 0)} to {fmtPct(bell.inner[1], 0)}</em></dd></div>
                  <div><dt>8 in 10</dt><dd>{priceOf(close * (1 + bell.outer[0]))} to {priceOf(close * (1 + bell.outer[1]))}<em>{fmtPct(bell.outer[0], 0)} to {fmtPct(bell.outer[1], 0)}</em></dd></div>
                </dl>
                <p className="desk-muted">{bellWords}{record.bands.inner !== null && record.bands.outer !== null ? ` In the test quarters the half band held the close ${pct0(record.bands.inner)} of the time and the 8-in-10 band ${pct0(record.bands.outer)}.` : ""}</p>
              </>
            ) : (
              <p className="desk-muted">No width is held for that day.</p>
            )}
          </div>
          <div className="desk-ol-fc-moves">
            <h3>What moves it {live ? "today" : "that day"}</h3>
            {moving.length > 0 ? (
              <ul>
                {moving.slice(0, 6).map((entry) => (
                  <li key={entry.family}><i className={entry.push > 0 ? "up" : "down"} aria-hidden="true" /><button type="button" className="desk-ol-why-link" title="Why: what this topic reads and its record" onClick={() => onWhy(entry.family)}>{labels.get(entry.family) ?? entry.family}</button> {pushWords(entry.push)}</li>
                ))}
              </ul>
            ) : (
              <p className="desk-muted">No vote carries weight {live ? "today" : "that day"}.</p>
            )}
            {gated
              ? <p className="desk-muted">{live && now?.readings !== undefined ? `${now.voters} of the ${now.readings} signals with a reading are over the bar and vote` : `${voting} signals have a reading that day; those over the bar vote`}; the rest keep their counts and move nothing.</p>
              : <p className="desk-muted">{voting} of {forecast.voters.length} signals vote; one with no record yet moves nothing.{barred && live ? ` ${over} of them ${over === 1 ? "is" : "are"} over the bar.` : ""}</p>}
          </div>
          <div className="desk-ol-fc-record">
            <h3>Its record at {file.ticker}</h3>
            <p><span className={`desk-ol-verdict${beyond ? " held" : ""}`}>{record.standing}</span></p>
            <ul>
              <li>Tested on the {split.test} quarters since {fmtDate(split.testFrom)}, one forecast a week: it pointed the right way in <strong>{weekly.right ?? 0} of {weekly.pointed ?? 0}</strong>{weekly.rightShare != null ? ` (${pct0(weekly.rightShare)})` : ""}.</li>
              <li>Mean squared miss {(weekly.miss ?? 0).toFixed(3)} against 0.250 for a coin{record.control.asGood === null ? "" : `; ${pct0(record.control.asGood)} of ${record.control.shifts} time shifts of the votes do as well`}.</li>
              <li>At the opening of each quarter: right in {record.opening.right ?? 0} of {record.opening.pointed ?? 0}.{weekly.lean && weekly.lean.n > 0 ? ` Leaning ten points or more: ${weekly.lean.right} of ${weekly.lean.n} went that way.` : ""}</li>
              {record.withBar && (
                <li>With only the signals over the bar voting: right in {record.withBar.weekly.right ?? 0} of the {record.withBar.weekly.pointed ?? 0} forecasts that point anywhere; mean squared miss {(record.withBar.weekly.miss ?? 0).toFixed(3)}{record.withBar.control.asGood === null ? "" : `; ${pct0(record.withBar.control.asGood)} of ${record.withBar.control.shifts} time shifts do as well`}.</li>
              )}
              {waiting.length > 0 && record.withCandidates && (
                <li>{waiting.length === 1 ? "One candidate does" : `${waiting.length} candidates do`} not vote yet ({waiting.map((row) => row.id).join(", ")}): written after the first run, {waiting.length === 1 ? "it votes" : "they vote"} from the first report after {fmtDate(waiting[0].written, "short")}. With {waiting.length === 1 ? "it" : "them"} voting from the start: right in {record.withCandidates.weekly.right ?? 0} of {record.withCandidates.weekly.pointed ?? 0}.</li>
              )}
            </ul>
          </div>
        </div>
      )}
      {more && (
        <div className="desk-ol-fc-more">
          <p>
            Each signal votes up or down for the stock. Its record is counted as the note counts it: <strong>e+</strong> is the share of the falls before which it had said up, <strong>e−</strong> the share of the rises before which it had said down.
            The counts come from the {split.train} training quarters ({fmtDate(split.trainFrom)} to {fmtDate(split.trainTo)}) and are updated after every report since, {split.test} so far. The number starts at 50% and each vote moves it by what its record is worth;
            a signal that repeats another counts less (k). Where the stock has more often gone the other way after a signal's readings, its vote pushes the other way, and the table says so.
            A thesis written after the engine's first run is a candidate: its record is counted and shown, and it votes from the first quarter that opens after the day it was written.
            {barred && ` The bar: a signal is over it where its record is stronger than chance gives. Its skill (1 less e+ less e−, whichever way it points) is set against the skill it reaches with its votes moved to other quarters; at most ${pct0(forecast.settings.bar ?? 0.05)} of those shifts may be as strong, over at least ${forecast.settings.minRecord ?? 8} quarters of votes. It is set anew every quarter. ${gated ? "A signal under it keeps its counts and moves nothing." : "It is shown for information: every signal votes, since with only the signals over the bar voting the record was worse."}`}
          </p>
          {tally && tally.of > 0 && (
            <p>
              <strong>Over the bar in the {tally.of} test quarters</strong>: {tally.voters.length ? tally.voters.map((row) => `${row.id} in ${row.quarters}`).join(", ") : "no signal"}{tally.nobody > 0 ? `; nobody in ${tally.nobody}` : ""}.
              {" "}With {forecast.voters.length} signals, about {Math.max(1, Math.round(forecast.voters.length * (forecast.settings.bar ?? 0.05)))} would pass by luck alone.
            </p>
          )}
          <div className="desk-ol-fc-table">
            <table>
              <thead><tr><th>Signal</th><th>Vote</th><th>e+</th><th>e−</th><th>Counted over (quarters)</th>{barred && <th>The bar</th>}<th>k</th><th>Its push</th><th>In the test</th></tr></thead>
              <tbody>
                {voters.map((voter) => {
                  const standing = voterStanding(voter, gated);
                  const bar = barWords(voter, forecast.settings.minRecord);
                  const quarters = (count: number, one: string) => `${count.toFixed(0)} ${one}${count.toFixed(0) === "1" ? "" : "s"}`;
                  return (
                    <tr key={voter.id} className={standing.quiet ? "quiet" : undefined}>
                      <td><button type="button" onClick={() => onOpen(voter.id)}>{voter.id}</button><span>{titles.get(voter.id) ?? ""}</span><em>{labels.get(voter.family) ?? voter.family}</em></td>
                      <td className={voter.vote > 0 ? "up" : voter.vote < 0 ? "down" : undefined}>{voter.vote > 0 ? "up" : voter.vote < 0 ? "down" : "—"}</td>
                      <td>{pct0(voter.ePlus)}</td>
                      <td>{pct0(voter.eMinus)}</td>
                      <td>{quarters(voter.fell, "fall")} · {quarters(voter.rose, "rise")}</td>
                      {barred && <td className={bar?.side === "over" ? "over" : undefined}>{bar ? <>{bar.side}<em>{bar.note}</em></> : "—"}</td>}
                      <td>{voter.k.toFixed(1)}</td>
                      <td>{standing.push}{standing.note && <em className={standing.kind === "other-way" ? "against" : undefined}>{standing.note}</em>}</td>
                      <td>{voter.tested.votes > 0 ? `${voter.tested.right} of ${voter.tested.votes}` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p><strong>For the report after next</strong> (the longer reach): {scoreWords(record.reach2)}</p>
          {record.withoutFundamentals && <p><strong>Without the fundamentals engine's vote</strong>: {scoreWords(record.withoutFundamentals)}</p>}
          {record.withCandidates && waiting.length > 0 && (
            <p>
              <strong>With the {waiting.length === 1 ? "candidate" : `${waiting.length} candidates`} voting from the start</strong>: {scoreWords(record.withCandidates)}{" "}
              Each alone beside the others: {waiting.map((row) => `${row.id} right in ${row.weekly.right ?? 0} of ${row.weekly.pointed ?? 0} (miss ${(row.weekly.miss ?? 0).toFixed(3)})`).join("; ")}.
            </p>
          )}
          <div className="desk-ol-fc-table desk-ol-fc-bells">
            <table>
              <thead><tr><th>The bell, over the {record.bands.cases} weekly forecasts of the test quarters</th><th>Half band held</th><th>8-in-10 band held</th><th>Without the engine's lean</th><th>Off its claims by</th></tr></thead>
              <tbody>
                {record.bells.map((row) => (
                  <tr key={row.bell} className={row.chosen ? undefined : "quiet"}>
                    <td>{row.words.charAt(0).toUpperCase() + row.words.slice(1)}{row.chosen && <em>drawn on the page: the closest to its claims</em>}</td>
                    <td>{pct0(row.inner)}</td>
                    <td>{pct0(row.outer)}</td>
                    <td>{pct0(row.plainInner)} and {pct0(row.plainOuter)}</td>
                    <td>{Math.round(row.gap * 100)} points</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="desk-muted">"In the test" counts the weekly forecasts of the test quarters in which the signal voted with some weight, and how often its push pointed the way the stock went.</p>
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// the timeline: the stock with the forecast drawn as a bell, the engine's number day by day, and what pushed it
// ---------------------------------------------------------------------------
const LABELS = 148;
const DAY = 86_400_000;
const MIN_SPAN = 14;
type Range = { from: string; to: string };

/** The bell from an anchor (a day's close) to its target, as paths in the chart's own space. */
function bellPaths(anchor: { date: string; close: number; target: string } & BellSource, xt: (ms: number) => number, y: (price: number) => number) {
  const total = daysFrom(anchor.date, anchor.target);
  const end = total > 0 ? bellOf(anchor, total, total) : null;
  if (!end) return null;
  const steps = Math.min(36, Math.max(6, Math.round(total / 3)));
  const points = Array.from({ length: steps + 1 }, (_, index) => {
    const days = (total * index) / steps;
    const bell = bellOf(anchor, days, total)!;
    return { x: xt(time(anchor.date) + days * DAY), middle: y(anchor.close * (1 + bell.middle)), i0: y(anchor.close * (1 + bell.inner[0])), i1: y(anchor.close * (1 + bell.inner[1])), o0: y(anchor.close * (1 + bell.outer[0])), o1: y(anchor.close * (1 + bell.outer[1])) };
  });
  const band = (low: "i0" | "o0", high: "i1" | "o1") => `M${points.map((point) => `${point.x.toFixed(1)},${point[high].toFixed(1)}`).join("L")}L${[...points].reverse().map((point) => `${point.x.toFixed(1)},${point[low].toFixed(1)}`).join("L")}Z`;
  return { outer: band("o0", "o1"), inner: band("i0", "i1"), middle: `M${points.map((point) => `${point.x.toFixed(1)},${point.middle.toFixed(1)}`).join("L")}`, last: points[steps], end };
}

/** The whole history in one thin strip, with the window the chart shows: drag the window to move it, its edges to
 * stretch it, or click elsewhere to bring the window there. */
function Overview({ bars, first, edge, testFrom, range, onChange, palette }: { bars: { date: string; close: number }[]; first: string; edge: string; testFrom: string | null; range: Range; onChange: (next: Range) => void; palette: ChartPalette }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const grab = useRef<{ mode: "pan" | "from" | "to"; at: number; range: Range } | null>(null);
  const height = 46;
  const plot = Math.max(0, width - LABELS - 10);
  const t0 = time(first), t1 = time(edge);
  const x = (date: string) => LABELS + ((time(date) - t0) / Math.max(1, t1 - t0)) * plot;
  const dateAt = (px: number) => new Date(t0 + (Math.min(Math.max(px - LABELS, 0), plot) / Math.max(1, plot)) * (t1 - t0)).toISOString().slice(0, 10);
  const path = useMemo(() => {
    const closes = bars.map((bar) => bar.close).filter((close) => close > 0);
    if (closes.length < 2 || plot <= 0) return "";
    const low = Math.log(Math.min(...closes)), high = Math.log(Math.max(...closes));
    const y = (close: number) => height - 6 - ((Math.log(close) - low) / Math.max(1e-9, high - low)) * (height - 14);
    // one point per two pixels is all the strip can show
    const stride = Math.max(1, Math.floor(bars.length / Math.max(1, plot / 2)));
    return bars.filter((_, index) => index % stride === 0 || index === bars.length - 1).map((bar, index) => `${index ? "L" : "M"}${(LABELS + ((time(bar.date) - t0) / Math.max(1, t1 - t0)) * plot).toFixed(1)},${y(bar.close).toFixed(1)}`).join("");
  }, [bars, plot, t0, t1]);
  const years = useMemo(() => {
    const out: string[] = [];
    for (let year = Number(first.slice(0, 4)) + 1; year <= Number(edge.slice(0, 4)); year++) out.push(`${year}-01-01`);
    const every = Math.max(1, Math.ceil(out.length / Math.max(1, plot / 70)));
    return out.filter((_, index) => index % every === 0);
  }, [first, edge, plot]);
  const left = x(range.from), right = x(range.to);
  const local = (event: React.PointerEvent<SVGSVGElement>) => event.clientX - event.currentTarget.getBoundingClientRect().left;
  const down = (event: React.PointerEvent<SVGSVGElement>) => {
    const px = local(event);
    const mode = Math.abs(px - left) <= 6 ? "from" : Math.abs(px - right) <= 6 ? "to" : px > left && px < right ? "pan" : null;
    if (!mode) {
      // a click outside the window brings the window there, keeping its length
      const span = daysFrom(range.from, range.to), centre = dateAt(px);
      const from = addDays(centre, -Math.round(span / 2));
      const start = from < first ? first : addDays(from, span) > edge ? addDays(edge, -span) : from;
      onChange({ from: start, to: addDays(start, span) });
      return;
    }
    grab.current = { mode, at: px, range };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move = (event: React.PointerEvent<SVGSVGElement>) => {
    const held = grab.current;
    if (!held) return;
    const days = Math.round(((local(event) - held.at) / Math.max(1, plot)) * ((t1 - t0) / DAY));
    if (held.mode === "pan") {
      const span = daysFrom(held.range.from, held.range.to);
      const from = addDays(held.range.from, days);
      const start = from < first ? first : addDays(from, span) > edge ? addDays(edge, -span) : from;
      onChange({ from: start, to: addDays(start, span) });
    } else if (held.mode === "from") {
      const from = addDays(held.range.from, days);
      onChange({ from: from < first ? first : from > addDays(held.range.to, -MIN_SPAN) ? addDays(held.range.to, -MIN_SPAN) : from, to: held.range.to });
    } else {
      const to = addDays(held.range.to, days);
      onChange({ from: held.range.from, to: to > edge ? edge : to < addDays(held.range.from, MIN_SPAN) ? addDays(held.range.from, MIN_SPAN) : to });
    }
  };
  const up = () => { grab.current = null; };
  return (
    <div ref={ref} className="desk-ol-overview" style={{ height }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="The whole history, with the stretch the chart shows" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <text className="desk-ol-rowlabel" x={LABELS - 10} y={18} textAnchor="end">All history</text>
          <text className="desk-axis-text" x={LABELS - 10} y={32} textAnchor="end">drag the window</text>
          {years.map((year) => (
            <g key={year}>
              <line x1={x(year)} x2={x(year)} y1={2} y2={height - 2} stroke={palette.grid} strokeWidth={1} />
              <text className="desk-axis-text" x={x(year) + 3} y={11}>{year.slice(0, 4)}</text>
            </g>
          ))}
          {testFrom && testFrom > first && <rect x={LABELS} y={height - 3} width={Math.max(0, x(testFrom) - LABELS)} height={2} fill={palette.axis} opacity={0.3}><title>The training stretch: the counts are gathered here</title></rect>}
          {path && <path d={path} fill="none" stroke={palette.ink} strokeWidth={1.1} opacity={0.75} />}
          <rect className="desk-ol-window" x={left} y={1} width={Math.max(4, right - left)} height={height - 2} rx={4} fill={palette.accent} fillOpacity={0.14} stroke={palette.accent} strokeWidth={1.4} />
          <rect className="desk-ol-handle" x={left - 3} y={height / 2 - 9} width={6} height={18} rx={3} fill={palette.accent} />
          <rect className="desk-ol-handle" x={right - 3} y={height / 2 - 9} width={6} height={18} rx={3} fill={palette.accent} />
        </svg>
      )}
    </div>
  );
}

function Timeline({ file, bars, day, onPick, palette, why, onWhy }: { file: CompanyOutlook; bars: { date: string; close: number }[]; day: string; onPick: (day: string | null) => void; palette: ChartPalette; why: string | null; onWhy: (family: string) => void }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const forecast = file.forecast ?? null;
  const today = file.asOf;
  const live = day === today;
  const floor = asOfFloor(file);
  const target = forecast?.now?.target ?? (file.period.nextReport && file.period.nextReport > today ? file.period.nextReport : today);
  const edge = addDays(target > today ? target : today, 8);
  const first = bars[0]?.date && bars[0].date < floor ? bars[0].date : floor;
  const quarters = useMemo(() => forecast?.quarters ?? [], [forecast]);
  const openQuarter = quarters.length && !quarters[quarters.length - 1].test ? quarters[quarters.length - 1] : null;
  const at = { today, edge, first, quarterOpen: openQuarter?.open ?? file.period.lastReport };
  const clamp = (next: Range): Range => {
    const from = next.from < first ? first : next.from > addDays(edge, -MIN_SPAN) ? addDays(edge, -MIN_SPAN) : next.from;
    const to = next.to > edge ? edge : next.to;
    return { from, to: to < addDays(from, MIN_SPAN) ? addDays(from, MIN_SPAN) : to };
  };
  const dayQuarter = forecast && !live ? forecastQuarterOn(forecast, day) : null;
  const [preset, setPreset] = useState<ZoomPreset | null>(dayQuarter ? null : "1y");
  const [range, setRange] = useState<Range>(() => clamp(dayQuarter ? quarterRange(dayQuarter) : zoomRange("1y", at)));
  const [back, setBack] = useState<Range[]>([]);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const pressed = useRef<number | null>(null);
  const zoomTo = (next: Range, name: ZoomPreset | null = null) => {
    setBack((stack) => [...stack.slice(-11), range]);
    setRange(clamp(next));
    setPreset(name);
  };

  // --- geometry: three lanes over one time axis --------------------------------------------------------------------
  const tall = typeof window === "undefined" ? 900 : window.innerHeight;
  const priceH = Math.round(Math.min(430, Math.max(210, tall * 0.2)));
  const engineH = forecast ? 92 : 0;
  const rowH = tall >= 1500 ? 17 : 14;
  const labels = useMemo(() => new Map(file.families.map((row) => [row.family, row.label])), [file.families]);
  // a row a topic, so every topic's why can be opened: first the engine's families (those with a vote on record), then
  // the topics whose signals have no record yet (their strip stays empty)
  const rows = useMemo(() => (forecast ? topicRows(file).map((family) => ({ family, label: labels.get(family) ?? family })) : []), [forecast, file, labels]);
  const engineTop = priceH + 34;
  const stripsTop = engineTop + (forecast ? engineH + 20 : 0);
  const height = stripsTop + rows.length * rowH + 22;
  const plot = Math.max(0, width - LABELS - 10);
  const t0 = time(range.from), t1 = time(range.to);
  const xt = (ms: number) => LABELS + ((ms - t0) / Math.max(1, t1 - t0)) * plot;
  const x = (date: string) => xt(time(date));
  const dateAt = (px: number) => new Date(t0 + ((px - LABELS) / Math.max(1, plot)) * (t1 - t0)).toISOString().slice(0, 10);
  const closes = useMemo(() => new Map(bars.map((bar) => [bar.date, bar.close])), [bars]);
  const shown = useMemo(() => bars.filter((bar) => bar.date >= range.from && bar.date <= range.to && bar.date <= today), [bars, range, today]);

  // the bell in focus: from today's last close, or from the day the page is read as of
  const focus = useMemo(() => {
    if (!forecast) return null;
    if (live) {
      const now = forecast.now;
      return now && (now.bands ? now.scale : now.iv) ? { date: now.priceDay, close: closes.get(now.priceDay) ?? now.close, target: now.target, p: now.p, iv: now.iv, scale: now.scale, bands: now.bands } : null;
    }
    const row = forecastOn(forecast, day);
    const quarter = row && forecast.quarters.find((entry) => entry.end === row.quarter);
    return row && quarter && (row.bands ? row.scale : row.iv) ? { date: row.date, close: closes.get(row.date) ?? row.close, target: quarter.target, p: row.p, iv: row.iv, scale: row.scale, bands: row.bands } : null;
  }, [forecast, live, day, closes]);
  // the opening bell of each quarter in view, while few enough are in view to read them
  const openings = useMemo(() => {
    const inView = quarters.filter((quarter) => quarter.opening && (quarter.opening.bands ? quarter.opening.scale : quarter.opening.iv) && quarter.open <= range.to && quarter.target >= range.from);
    return inView.length <= 8 ? inView.map((quarter) => ({ end: quarter.end, date: quarter.open, close: closes.get(quarter.open) ?? quarter.opening!.close, target: quarter.target, p: quarter.opening!.p, iv: quarter.opening!.iv, scale: quarter.opening!.scale, bands: quarter.opening!.bands })) : [];
  }, [quarters, range, closes]);

  const y = useMemo(() => {
    // a ratio scale: the same percentage move is the same height anywhere; the bells in view are given room
    const values = shown.map((bar) => bar.close).filter((close) => close > 0);
    for (const bell of [...openings, ...(focus && focus.date <= range.to && focus.target >= range.from ? [focus] : [])]) {
      const total = daysFrom(bell.date, bell.target);
      if (total <= 0) continue;
      const end = bellOf(bell, total, total);
      if (!end) continue;
      values.push(bell.close * (1 + end.outer[0]), bell.close * (1 + end.outer[1]));
    }
    if (!values.length) return () => priceH / 2;
    const scale = linear([Math.log(Math.min(...values)), Math.log(Math.max(...values))], [priceH - 6, 16]);
    return (close: number) => scale(Math.log(Math.max(close, 1e-9)));
  }, [shown, openings, focus, range, priceH]);

  // the series' sessions in view
  const span = useMemo(() => {
    if (!forecast) return null;
    const dates = forecast.series.dates;
    const from = dates.findIndex((date) => date >= range.from);
    if (from < 0) return null;
    let to = from - 1;
    for (let index = from; index < dates.length && dates[index] <= range.to; index++) to = index;
    return to >= from ? { from, to } : null;
  }, [forecast, range]);
  const xEnd = (index: number) => {
    const dates = forecast!.series.dates;
    return index + 1 < dates.length ? x(dates[index + 1]) : xt(time(dates[index]) + DAY);
  };
  const chance = useMemo(() => {
    if (!forecast || !span) return (_: number) => engineTop + engineH / 2;
    const values = forecast.series.p.slice(span.from, span.to + 1);
    const low = Math.min(0.35, Math.min(...values) - 0.03), high = Math.max(0.65, Math.max(...values) + 0.03);
    return linear([low, high], [engineTop + engineH, engineTop]);
  }, [forecast, span, engineTop, engineH]);

  const layers = useMemo(() => {
    if (plot <= 0) return null;
    const priceLine = shown.length > 1 ? shown.map((bar, index) => `${index ? "L" : "M"}${x(bar.date).toFixed(1)},${y(bar.close).toFixed(1)}`).join("") : "";
    const bells = openings.map((bell) => ({ end: bell.end, paths: bellPaths(bell, xt, y) }));
    const main = focus ? bellPaths(focus, xt, y) : null;
    const engine = forecast && span ? runs(forecast.series.p, span.from, span.to).map(([a, b, value]) => ({ x0: x(forecast.series.dates[a]), x1: xEnd(b), value })) : [];
    const reach2 = forecast && span ? runs(forecast.series.p2, span.from, span.to).filter((run): run is [number, number, number] => run[2] !== null).map(([a, b, value]) => ({ x0: x(forecast.series.dates[a]), x1: xEnd(b), value })) : [];
    const strips = forecast && span
      ? rows.map((row) => {
          const push = forecast.series.push[row.family] ?? [], voting = forecast.series.voting[row.family] ?? [];
          const keys = push.map((value, index) => (voting[index] > 0 ? Math.round(value * 50) / 50 : null));
          return runs(keys, span.from, span.to).filter((run): run is [number, number, number] => run[2] !== null).map(([a, b, value]) => ({ x0: x(forecast.series.dates[a]), x1: xEnd(b), value }));
        })
      : [];
    return { priceLine, bells, main, engine, reach2, strips };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plot, shown, openings, focus, forecast, span, rows, range, y, chance]);

  const reports = file.reports.filter((report) => report.pub.slice(0, 10) >= range.from && report.pub.slice(0, 10) <= range.to);
  const outcomes = quarters.filter((quarter) => quarter.rose !== null && quarter.target >= range.from && quarter.target <= range.to);
  // the time axis: weeks (each Monday) while a few months are in view, then months, quarters, half-years, years
  const ticks = useMemo(() => {
    const days = daysFrom(range.from, range.to);
    if (days <= 160) {
      const out: { date: string; label: string; major: boolean }[] = [];
      let date = range.from;
      while (new Date(`${date}T00:00:00Z`).getUTCDay() !== 1) date = addDays(date, 1);
      for (; date < range.to; date = addDays(date, 7)) out.push({ date, label: fmtDate(date, "short"), major: false });
      return out;
    }
    const firsts: string[] = [];
    for (let year = Number(range.from.slice(0, 4)); year <= Number(range.to.slice(0, 4)) + 1; year++) for (let month = 1; month <= 12; month++) firsts.push(`${year}-${String(month).padStart(2, "0")}-01`);
    const months = days / 30.4;
    const every = months <= 16 ? 1 : months <= 40 ? 3 : months <= 96 ? 6 : 12;
    return firsts.filter((date) => date > range.from && date < range.to && (Number(date.slice(5, 7)) - 1) % every === 0)
      .map((date) => ({ date, major: date.slice(5, 7) === "01", label: date.slice(5, 7) === "01" ? date.slice(0, 4) : new Date(`${date}T00:00:00Z`).toLocaleString("en-US", { month: "short", timeZone: "UTC" }) }));
  }, [range]);
  const todayX = x(today);
  const ahead = today < range.to && todayX < LABELS + plot;
  const cursor = !live && day >= range.from && day <= range.to ? x(day) : null;
  const trainingEnd = forecast && forecast.split.testFrom > range.from ? Math.min(x(forecast.split.testFrom), LABELS + plot) : null;

  // --- the pointer: hover reads a day, a click reads the page as of it, a drag zooms into the stretch ---------------
  const local = (event: React.MouseEvent<SVGSVGElement>) => { const box = event.currentTarget.getBoundingClientRect(); return { x: event.clientX - box.left, y: event.clientY - box.top }; };
  const down = (event: React.MouseEvent<SVGSVGElement>) => { const point = local(event); if (point.x >= LABELS) pressed.current = point.x; };
  const move = (event: React.MouseEvent<SVGSVGElement>) => {
    const point = local(event);
    setHover(point.x >= LABELS && point.x <= LABELS + plot ? point : null);
    if (pressed.current !== null && Math.abs(point.x - pressed.current) > 5) setDrag({ from: pressed.current, to: Math.min(Math.max(point.x, LABELS), LABELS + plot) });
  };
  const up = (event: React.MouseEvent<SVGSVGElement>) => {
    const point = local(event);
    const start = pressed.current;
    pressed.current = null;
    if (drag) {
      const a = dateAt(Math.min(drag.from, drag.to)), b = dateAt(Math.max(drag.from, drag.to));
      setDrag(null);
      if (daysFrom(a, b) >= 2) zoomTo({ from: a, to: b });
      return;
    }
    if (start === null || point.x < LABELS) return;
    const picked = dateAt(point.x);
    if (picked >= today) onPick(null);
    else if (picked >= floor) onPick(picked);
  };
  const leave = () => { setHover(null); setDrag(null); pressed.current = null; };
  const undo = () => { if (!back.length) return; setRange(back[back.length - 1]); setPreset(null); setBack(back.slice(0, -1)); };

  // --- the stepper: one forecast quarter per step, the page read as of its opening ---------------------------------
  const place = quarters.length ? (live ? quarters.length - 1 : Math.max(0, quarters.findIndex((quarter) => quarter.end === (dayQuarter?.end ?? "")))) : -1;
  const step = (by: number) => {
    const next = quarters[place + by];
    if (!next) return;
    if (!next.test && next === openQuarter) { onPick(null); zoomTo(zoomRange("quarter", at), "quarter"); return; }
    onPick(next.open);
    zoomTo(quarterRange(next));
  };

  // --- what the pointer reads -----------------------------------------------------------------------------------------
  const read = (() => {
    if (!hover || drag) return null;
    const date = dateAt(hover.x);
    if (date > today) {
      if (!focus || date > focus.target || !live) return { date, future: true as const, bell: null, close: null };
      const total = daysFrom(focus.date, focus.target);
      return { date, future: true as const, bell: bellOf(focus, daysFrom(focus.date, date), total), close: focus.close };
    }
    let bar: { date: string; close: number } | null = null;
    for (const entry of shown) { if (entry.date <= date) bar = entry; else break; }
    const row = forecast ? forecastOn(forecast, date) : null;
    const pushes = row && forecast ? rows.map((entry) => ({ label: entry.label, push: forecast.series.push[entry.family]?.[row.index] ?? 0, voting: forecast.series.voting[entry.family]?.[row.index] ?? 0 })).filter((entry) => entry.voting > 0 && pushWords(entry.push)).sort((a, b) => Math.abs(b.push) - Math.abs(a.push)).slice(0, 4) : [];
    return { date, future: false as const, bar, row, pushes };
  })();

  return (
    <div className="desk-ol-through">
      <div className="desk-ol-zoom">
        <Segmented label="Zoom" options={ZOOM_PRESETS} value={(preset ?? "") as ZoomPreset} onChange={(value) => zoomTo(zoomRange(value, at), value)} />
        {quarters.length > 0 && (
          <div className="desk-ol-step" role="group" aria-label="Step by report">
            <button type="button" className="desk-button" disabled={place <= 0} onClick={() => step(-1)}><ChevronLeft size={14} aria-hidden="true" />Earlier report</button>
            <span>{place >= 0 ? `Quarter to ${fmtDate(quarters[place].end)}` : ""}</span>
            <button type="button" className="desk-button" disabled={place < 0 || place >= quarters.length - 1} onClick={() => step(1)}>Later report<ChevronRight size={14} aria-hidden="true" /></button>
          </div>
        )}
        <div className="desk-ol-dates">
          <label>From<input type="date" value={range.from} min={first} max={addDays(range.to, -MIN_SPAN)} onChange={(event) => { if (/^\d{4}-\d{2}-\d{2}$/.test(event.target.value)) zoomTo({ from: event.target.value, to: range.to }); }} /></label>
          <label>To<input type="date" value={range.to} min={addDays(range.from, MIN_SPAN)} max={edge} onChange={(event) => { if (/^\d{4}-\d{2}-\d{2}$/.test(event.target.value)) zoomTo({ from: range.from, to: event.target.value }); }} /></label>
          <button type="button" className="desk-button" disabled={!back.length} onClick={undo}>Zoom back</button>
        </div>
      </div>
      <div ref={ref} className="desk-chart desk-ol-timeline" style={{ height }} onMouseLeave={leave}>
        {width > 0 && layers && (
          <svg width={width} height={height} role="img" aria-label="The stock with the engine's forecast as a bell, the engine's number day by day, and what pushed it"
            onMouseDown={down} onMouseMove={move} onMouseUp={up} onDoubleClick={undo} style={{ cursor: drag ? "ew-resize" : "crosshair" }}>
            <defs><clipPath id="desk-ol-plot"><rect x={LABELS} y={0} width={plot} height={height} /></clipPath></defs>
            {/* months and years */}
            {ticks.map((tick) => (
              <g key={tick.date}>
                <line x1={x(tick.date)} x2={x(tick.date)} y1={6} y2={height - 18} stroke={palette.grid} strokeWidth={1} opacity={tick.major ? 1 : 0.55} />
                {/* a label under the word "Today" would be unreadable: today's own line says where it is */}
                {!(today < range.to && Math.abs(x(tick.date) - x(today)) < 50) && <text className="desk-axis-text" x={x(tick.date) + 4} y={height - 5}>{tick.label}</text>}
              </g>
            ))}
            {/* the days ahead of today */}
            {ahead && (
              <g>
                <rect x={todayX} y={4} width={Math.max(0, LABELS + plot - todayX)} height={height - 24} fill={palette.accent} fillOpacity={0.045} rx={6} />
                {/* the road ahead: every dated event as a line; its words where the stretch ahead is wide enough to
                    read them (the report's own always) */}
                {file.ahead.filter((event) => event.date > today && event.date <= range.to).map((event, index) => {
                  const at = x(event.date), report = event.kind === "report";
                  const wide = LABELS + plot - todayX > 560;
                  // the words go under the price, where the days ahead hold nothing else; one line each
                  const top = engineTop + 12 + (wide ? (index % 16) * 13 : 0);
                  const words = `${fmtDate(event.date, "short")} · ${event.label.replace(" (projected)", "")}`;
                  const left = at - 4 - words.length * 6.1 > todayX;
                  return (
                    <g key={`${event.date}-${event.label}`}>
                      <line x1={at} x2={at} y1={10} y2={height - 20} stroke={report ? palette.ink : palette.axis} strokeWidth={report ? 1.4 : 1} strokeDasharray={report ? undefined : "2 3"} opacity={report ? 1 : 0.7} />
                      {(report || wide) && <text className={`desk-ol-ahead ${event.kind}`} x={left ? at - 4 : at + 4} y={top} textAnchor={left ? "end" : "start"}>{words}</text>}
                    </g>
                  );
                })}
              </g>
            )}
            <g clipPath="url(#desk-ol-plot)">
              {/* the opening bell of each quarter in view: what was forecast at its start, with the price then running through it */}
              {layers.bells.map((bell) => bell.paths && (
                <g key={bell.end}>
                  <path d={bell.paths.outer} fill={palette.accent} fillOpacity={0.05} stroke={palette.accent} strokeOpacity={0.3} strokeWidth={1} />
                  <path d={bell.paths.middle} fill="none" stroke={palette.accent} strokeOpacity={0.45} strokeWidth={1} strokeDasharray="3 3" />
                </g>
              ))}
              {/* the bell in focus */}
              {layers.main && (
                <g>
                  <path d={layers.main.outer} fill={palette.accent} fillOpacity={0.11} stroke={palette.accent} strokeOpacity={0.55} strokeWidth={1} />
                  <path d={layers.main.inner} fill={palette.accent} fillOpacity={0.16} />
                  <path d={layers.main.middle} fill="none" stroke={palette.accent} strokeWidth={1.6} strokeDasharray="5 3" />
                </g>
              )}
              {/* price */}
              {layers.priceLine && <path d={layers.priceLine} fill="none" stroke={palette.ink} strokeWidth={1.6} strokeLinejoin="round" />}
            </g>
            {layers.main && focus && layers.main.last.x <= LABELS + plot + 1 && (layers.main.last.x - x(focus.date) > 240 ? (
              <g className="desk-ol-bell-labels">
                <text x={layers.main.last.x - 6} y={layers.main.last.o1 - 5} textAnchor="end">8 in 10 outcomes: {priceOf(focus.close * (1 + layers.main.end.outer[0]))} to {priceOf(focus.close * (1 + layers.main.end.outer[1]))}</text>
                <text x={layers.main.last.x - 6} y={layers.main.last.middle - 5} textAnchor="end" className="middle">{pct0(focus.p)} up · middle {priceOf(focus.close * (1 + layers.main.end.middle))} ({fmtPct(layers.main.end.middle, 1)})</text>
                <text x={layers.main.last.x - 6} y={layers.main.last.o0 + 13} textAnchor="end">half of them (darker): {priceOf(focus.close * (1 + layers.main.end.inner[0]))} to {priceOf(focus.close * (1 + layers.main.end.inner[1]))}</text>
              </g>
            ) : (
              // a bell too narrow to carry its figures inside: one line above it; the band above the chart has the rest
              <g className="desk-ol-bell-labels">
                <text x={layers.main.last.x - 2} y={layers.main.last.o1 - 6} textAnchor="end" className="middle">{pct0(focus.p)} up · middle {priceOf(focus.close * (1 + layers.main.end.middle))}</text>
              </g>
            ))}
            <text className="desk-ol-rowlabel" x={LABELS - 10} y={20} textAnchor="end">Price, with the forecast</text>
            {live && shown.length > 0 && shown[shown.length - 1].date === bars[bars.length - 1]?.date && <text className="desk-axis-text" x={LABELS - 10} y={36} textAnchor="end">{`last ${fmtPrice(shown[shown.length - 1].close)}`}</text>}
            {!live && focus && <text className="desk-axis-text" x={LABELS - 10} y={36} textAnchor="end">{`${fmtPrice(focus.close)} that day`}</text>}
            <text className="desk-axis-text" x={LABELS - 10} y={52} textAnchor="end">ratio scale</text>
            {/* reports and the report-day reaction */}
            <text className="desk-ol-rowlabel" x={LABELS - 10} y={priceH + 22} textAnchor="end">Report-day reaction</text>
            {reports.map((report) => {
              const at = x(report.pub.slice(0, 10));
              return (
                <g key={report.end}>
                  <line x1={at} x2={at} y1={10} y2={height - 20} stroke={palette.axis} strokeWidth={1} strokeDasharray="2 3" />
                  <circle cx={at} cy={priceH + 18} r={5.5} fill={report.reaction === null ? palette.mid : report.reaction >= 0 ? palette.pos : palette.neg} stroke={palette.surface} strokeWidth={2}>
                    <title>{`Quarter to ${fmtDate(report.end, "short")}, reported ${fmtDate(report.pub.slice(0, 10))}: the stock ${fmtPct(report.reaction, 1)} on the day beyond the S&P 500${report.landing === null ? "" : `; revenue ${fmtPct(report.landing, 1)} against the guided midpoint`}`}</title>
                  </circle>
                </g>
              );
            })}
            {/* the engine's number, day by day */}
            {forecast && (
              <g>
                <text className="desk-ol-rowlabel" x={LABELS - 10} y={engineTop + 14} textAnchor="end">Chance of a rise</text>
                <text className="desk-axis-text" x={LABELS - 10} y={engineTop + 30} textAnchor="end">to the close after the report</text>
                <text className="desk-axis-text" x={LABELS - 10} y={engineTop + 46} textAnchor="end">dashed: the report after it</text>
                <text className="desk-axis-text" x={LABELS - 10} y={engineTop + 62} textAnchor="end">▲▼ what the stock then did</text>
                <line x1={LABELS} x2={LABELS + plot} y1={chance(0.5)} y2={chance(0.5)} stroke={palette.axis} strokeWidth={1} />
                <g clipPath="url(#desk-ol-plot)">
                  {layers.engine.map((run, index) => (
                    <rect key={index} x={run.x0} y={Math.min(chance(run.value), chance(0.5))} width={Math.max(0.6, run.x1 - run.x0 + 0.3)} height={Math.abs(chance(run.value) - chance(0.5))} fill={run.value >= 0.5 ? palette.pos : palette.neg} fillOpacity={0.28} />
                  ))}
                  {layers.engine.length > 0 && <path d={layers.engine.map((run, index) => `${index ? "L" : "M"}${run.x0.toFixed(1)},${chance(run.value).toFixed(1)}L${run.x1.toFixed(1)},${chance(run.value).toFixed(1)}`).join("")} fill="none" stroke={palette.ink} strokeWidth={1.4} />}
                  {layers.reach2.length > 0 && <path d={layers.reach2.map((run, index) => `${index ? "L" : "M"}${run.x0.toFixed(1)},${chance(Math.min(Math.max(run.value, 0), 1)).toFixed(1)}L${run.x1.toFixed(1)},${chance(Math.min(Math.max(run.value, 0), 1)).toFixed(1)}`).join("")} fill="none" stroke={palette.axis} strokeWidth={1} strokeDasharray="3 3" />}
                </g>
                <text className="desk-axis-text" x={LABELS + 4} y={chance(0.5) - 3}>50%</text>
                {/* what happened: the close after each report against the quarter's opening */}
                {outcomes.map((quarter) => {
                  const at = x(quarter.target), top = engineTop - 2;
                  const called = quarter.opening ? (quarter.opening.p > 0.5) === quarter.rose : null;
                  const shape = quarter.rose ? `M${at - 5},${top + 8}L${at + 5},${top + 8}L${at},${top}Z` : `M${at - 5},${top}L${at + 5},${top}L${at},${top + 8}Z`;
                  return (
                    <path key={quarter.end} d={shape} fill={called ? (quarter.rose ? palette.pos : palette.neg) : palette.surface} stroke={quarter.rose ? palette.pos : palette.neg} strokeWidth={1.5}>
                      <title>{`Quarter to ${fmtDate(quarter.end, "short")}: ${quarter.opening ? `${pct0(quarter.opening.p)} at its opening on ${fmtDate(quarter.open, "short")}` : "no forecast at its opening"}; the stock closed ${fmtPct(quarter.change, 1)} after the report (${fmtDate(quarter.target, "short")})${called === null ? "" : called ? ": the forecast pointed that way" : ": the forecast pointed the other way"}`}</title>
                    </path>
                  );
                })}
              </g>
            )}
            {/* what pushed the number: one strip per family */}
            {rows.map((row, index) => {
              const top = stripsTop + index * rowH;
              return (
                <g key={row.family}>
                  <text className={`desk-ol-rowlabel link${why === row.family ? " on" : ""}`} x={LABELS - 10} y={top + rowH / 2 + 3} textAnchor="end" role="button" tabIndex={0}
                    onClick={() => onWhy(row.family)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onWhy(row.family); } }}>
                    <title>Why: what this topic reads and its record</title>{row.label}
                  </text>
                  <line x1={LABELS} x2={LABELS + plot} y1={top + rowH / 2 - 1} y2={top + rowH / 2 - 1} stroke={palette.grid} strokeWidth={1} strokeDasharray="1 4" />
                  <g clipPath="url(#desk-ol-plot)">
                    {(layers.strips[index] ?? []).map((run, at) => (
                      <rect key={at} x={run.x0} y={top} width={Math.max(0.8, run.x1 - run.x0 + 0.3)} height={rowH - 3} fill={Math.abs(run.value) < 0.01 ? palette.mid : divergingColor(run.value, 0.4, palette)} fillOpacity={Math.abs(run.value) < 0.01 ? 0.45 : 1} />
                    ))}
                  </g>
                </g>
              );
            })}
            {/* the training stretch: no forecast is made there */}
            {forecast && trainingEnd !== null && trainingEnd - LABELS > 2 && (
              <g>
                <rect x={LABELS} y={engineTop - 4} width={trainingEnd - LABELS} height={height - 20 - engineTop} fill={palette.grid} fillOpacity={0.5} />
                {trainingEnd - LABELS > 330 && <text className="desk-axis-text" x={LABELS + (trainingEnd - LABELS) / 2} y={stripsTop + 4} textAnchor="middle">Training stretch: the signals' records are counted here; no forecast is made</text>}
              </g>
            )}
            {/* today, and the day the page is read as of */}
            {ahead && todayX >= LABELS && (
              <g>
                <line x1={todayX} x2={todayX} y1={4} y2={height - 18} stroke={palette.ink} strokeWidth={1} />
                <text className="desk-ol-today" x={todayX - 5} y={height - 5} textAnchor="end">Today</text>
              </g>
            )}
            {cursor !== null && <line x1={cursor} x2={cursor} y1={0} y2={height - 18} stroke={palette.accent} strokeWidth={2} />}
            {hover && !drag && <line x1={hover.x} x2={hover.x} y1={4} y2={height - 18} stroke={palette.ink} strokeWidth={1} opacity={0.35} pointerEvents="none" />}
            {drag && <rect x={Math.min(drag.from, drag.to)} y={4} width={Math.abs(drag.to - drag.from)} height={height - 24} fill={palette.accent} fillOpacity={0.16} stroke={palette.accent} strokeWidth={1} pointerEvents="none" />}
          </svg>
        )}
        {read && hover && (
          <div className="desk-tooltip" style={{ left: Math.min(Math.max(0, hover.x + 14), Math.max(0, width - 270)), top: Math.max(8, Math.min(hover.y - 12, height - 150)) }}>
            <strong>{fmtDate(read.date)}</strong>
            {read.future ? (
              read.bell && read.close !== null ? (
                <>
                  <div className="row"><span>Middle of the bell</span><span>{priceOf(read.close * (1 + read.bell.middle))}</span></div>
                  <div className="row"><span>Half of the outcomes</span><span>{priceOf(read.close * (1 + read.bell.inner[0]))} to {priceOf(read.close * (1 + read.bell.inner[1]))}</span></div>
                  <div className="row"><span>8 in 10</span><span>{priceOf(read.close * (1 + read.bell.outer[0]))} to {priceOf(read.close * (1 + read.bell.outer[1]))}</span></div>
                </>
              ) : (
                <div className="desk-muted" style={{ fontSize: 11.5 }}>Ahead of today</div>
              )
            ) : (
              <>
                {read.bar && <div className="row"><span>Close</span><span>{fmtPrice(read.bar.close)}</span></div>}
                {read.row ? <div className="row"><span>Chance of a rise</span><span>{pct0(read.row.p)}</span></div> : forecast && <div className="desk-muted" style={{ fontSize: 11.5 }}>Training stretch: no forecast</div>}
                {read.pushes.map((entry) => <div key={entry.label} className="row"><span>{entry.label}</span><span>{pushWords(entry.push)}</span></div>)}
                {read.date >= floor && read.date < today && <div className="desk-muted" style={{ fontSize: 11.5 }}>Click to read the page as of this day · drag to zoom</div>}
              </>
            )}
          </div>
        )}
      </div>
      <Overview bars={bars} first={first} edge={edge} testFrom={forecast?.split.testFrom ?? null} range={range} onChange={(next) => { setRange(clamp(next)); setPreset(null); }} palette={palette} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// the why of one topic: what its signals read, what that does to the number, and the decision matrix (each signal's
// vote in every test quarter under what the stock then did)
// ---------------------------------------------------------------------------
function FamilyWhy({ file, family, day, live, end, onOpen, onClose, palette }: { file: CompanyOutlook; family: string; day: string; live: boolean; end: string; onOpen: (id: string) => void; onClose: () => void; palette: ChartPalette }) {
  const views = file.topics?.[family]?.views ?? [];
  const forecast = file.forecast ?? null;
  const label = file.families.find((row) => row.family === family)?.label ?? family;
  const theses = file.theses.filter((thesis) => thesis.family === family);
  const voters = new Map((forecast?.voters ?? []).map((voter) => [voter.id, voter]));
  const quarters: OutlookForecastQuarter[] = forecast?.quarters ?? [];
  const row = forecast && !live ? forecastOn(forecast, day) : null;
  const push = !forecast ? null : live ? (forecast.now?.families.find((entry) => entry.family === family)?.push ?? null) : row ? (forecast.series.push[family]?.[row.index] ?? null) : null;
  const words = push !== null ? pushWords(push) : null;
  // a signal's vote in a quarter: its last reading before the report (in the open quarter, by the day the page is read as of)
  const voteIn = (thesis: OutlookThesis, quarter: OutlookForecastQuarter) => leanOf(thesis, readingOn(thesis, quarter.end, quarter.test ? quarter.last : day));
  const short = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  const gated = forecast?.settings.gate === true;
  return (
    <section className="desk-ol-why" aria-label={`Why: ${label}`}>
      <header>
        <div>
          <h3>{label}</h3>
          <p>{forecast ? (words ? `${live ? "Today" : "That day"} this topic ${words}.` : `${live ? "Today" : "That day"} this topic moves nothing in the number.`) : "No forecast is made for this company yet."} Each signal below votes with its own record at {file.ticker}.</p>
        </div>
        <button type="button" className="desk-button" onClick={onClose}>Close</button>
      </header>
      <div className="desk-ol-why-grid">
        <div className="desk-ol-why-signals">
          <h4>What it reads {live ? "today" : "that day"}, and what each reading is worth</h4>
          {theses.map((thesis) => {
            const entry = readingOn(thesis, end, day);
            const lean = leanOf(thesis, entry);
            const voter = voters.get(thesis.id);
            const standing = voter ? voterStanding(voter, gated) : null;
            const bar = voter ? barWords(voter, forecast?.settings.minRecord) : null;
            const counted = voter ? Math.round(voter.fell + voter.rose) : 0;
            return (
              <article key={thesis.id}>
                <p className="desk-ol-why-title"><LeanMark lean={lean} /><button type="button" onClick={() => onOpen(thesis.id)}>{thesis.id}</button><strong>{thesis.title}</strong></p>
                <p>{thesis.status === "todo" ? `To do. ${thesis.todo ?? ""}` : entry ? <>{entry.sentence}{entry.pending ? "" : <span className="desk-muted"> As of {fmtDate(entry.at, "short")}.</span>}</> : "Nothing was known that day."}</p>
                {voter && standing ? (
                  <p className="desk-ol-why-worth">
                    <span className={standing.quiet ? "desk-muted" : undefined}>{standing.push === "—" ? "It moves nothing in the number" : standing.push === "candidate" ? "A candidate: it does not vote yet" : `Its vote ${standing.push}`}{standing.note ? ` (${standing.note})` : ""}.</span>
                    {counted >= 1 && <> Before {file.ticker}'s rises it had said up {pct0(1 - voter.eMinus)} of the time, before its falls {pct0(voter.ePlus)} ({counted} {counted === 1 ? "quarter" : "quarters"} counted).</>}
                    {bar && <span className="desk-muted"> Against the bar: {bar.side}, {bar.note}.</span>}
                  </p>
                ) : (
                  thesis.status !== "todo" && <p className="desk-ol-why-worth desk-muted">It has no reading that votes: {thesis.status === "context" ? "it is shown for context" : thesis.status === "at report" ? "it is known only on the report day" : "no history to count a record from yet"}.</p>
                )}
                {thesis.items.length > 0 && (
                  <ul>
                    {thesis.items.slice(0, 4).map((item) => (
                      <li key={`${item.url}-${item.at}`}><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a><span className="desk-muted"> · {item.publisher} · {fmtDate(item.at, "short")}{item.direction ? ` · ${item.direction}` : ""}{item.unconfirmed ? " · unconfirmed" : ""}</span></li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
        {quarters.length > 0 && (
          <div className="desk-ol-why-matrix">
            <h4>The decision matrix: each signal's vote before every report since {fmtDate(forecast!.split.testFrom, "short")}, under what the stock then did</h4>
            <div className="desk-ol-why-scroll">
              <table>
                <thead>
                  <tr><th>Quarter to</th>{quarters.map((quarter) => <th key={quarter.end}>{short(quarter.end)}</th>)}</tr>
                </thead>
                <tbody>
                  <tr className="stock">
                    <th>{file.ticker}, from the quarter's opening to after its report</th>
                    {quarters.map((quarter) => <td key={quarter.end} className={quarter.change === null ? undefined : quarter.change > 0 ? "up" : "down"}>{quarter.change === null ? "open" : fmtPct(quarter.change, 0)}</td>)}
                  </tr>
                  {theses.filter((thesis) => voters.has(thesis.id)).map((thesis) => (
                    <tr key={thesis.id}>
                      <th><button type="button" onClick={() => onOpen(thesis.id)}>{thesis.id}</button> {thesis.title}</th>
                      {quarters.map((quarter) => {
                        const lean = voteIn(thesis, quarter);
                        const said = lean === "for" ? "up" : lean === "against" ? "down" : "no vote";
                        const agreed = quarter.rose === null || (lean !== "for" && lean !== "against") ? null : (lean === "for") === quarter.rose;
                        return <td key={quarter.end}><i className={`${lean}${agreed === null ? "" : agreed ? " agreed" : " missed"}`} title={`${thesis.id}, quarter to ${fmtDate(quarter.end, "short")}: ${said}${agreed === null ? "" : agreed ? "; the stock went that way" : "; the stock went the other way"}`} /></td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="desk-muted">A filled square is a vote the stock then followed, a hollow one a vote it did not follow; blue is up, red is down, grey no vote. The vote is the signal's last reading before the report (in the open quarter, {live ? "today's" : "that day's"}).</p>
          </div>
        )}
      </div>
      {views.length > 0 && (
        <div className="desk-ol-why-data">
          <h4>The data behind it{live ? "" : `, as it stands today (${fmtDate(file.asOf, "short")}), not on the day the page is read as of`}</h4>
          <TopicViews views={views} palette={palette} />
        </div>
      )}
    </section>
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
        <span className="desk-ol-card-title"><span className="desk-ol-id">{thesis.id}</span>{thesis.title}{(thesis.round ?? 1) >= 2 && <span className="desk-ol-round">corrects {thesis.corrects}{thesis.writtenAt ? ` · candidate since ${fmtDate(thesis.writtenAt, "short")}` : ""}</span>}</span>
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
  const history = trpc.prices.history.useQuery({ cik, range: "ALL" }, { enabled: isAdmin && cik > 0, staleTime: 5 * 60_000 });
  const [filter, setFilter] = useState<LeanFilter>("all");
  const [why, setWhy] = useState<string | null>(null);
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const scrollTo = useRef<string | null>(null);
  const file = outlook.data ?? null;
  const asked = params.get("asof");
  const day = file && asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked < file.asOf && asked >= asOfFloor(file) ? asked : (file?.asOf ?? "");
  // the stored daily bars, carried on by the file's own closes where the file runs to a later session: the price line
  // then always reaches the day the forecast is made from
  const bars = useMemo(() => {
    const stored = (history.data?.bars ?? []).filter((bar) => bar.close !== null).map((bar) => ({ date: bar.date, close: bar.close as number }));
    const series = file?.forecast?.series;
    const last = stored.length ? stored[stored.length - 1].date : "";
    return series ? [...stored, ...series.dates.map((date, index) => ({ date, close: series.close[index] })).filter((bar) => bar.date > last)] : stored;
  }, [history.data, file]);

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
  const corrected = file.theses.filter((thesis) => (thesis.round ?? 1) >= 2).length;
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
      <TheForecast file={file} day={day} live={live} onOpen={openThesis} onWhy={(family) => { setWhy(family); requestAnimationFrame(() => document.querySelector(".desk-ol-why")?.scrollIntoView({ behavior: "smooth", block: "nearest" })); }} />
      <Card
        title="Through time"
        subtitle="The stock with the forecast drawn over it as a bell: the bands hold half and 8 in 10 of the outcomes, leaning by the engine's number. Under it the number day by day, and what pushed it. Each past quarter keeps the bell of its opening day, with the price that followed running through it. Click a day to read the page as of then; drag across the chart to zoom; click a topic's name for its why."
        action={<span className="desk-legend"><span><span className="desk-swatch" style={{ background: palette.pos }} />Pushes the number up</span><span><span className="desk-swatch" style={{ background: palette.neg }} />Pushes it down</span><span><span className="desk-swatch" style={{ background: palette.mid }} />Votes, no weight yet</span><span className="desk-muted">blank: no vote</span></span>}
      >
        {history.isLoading ? <Shimmer height={460} /> : <Timeline key={file.builtAt} file={file} bars={bars} day={day} onPick={pickDay} palette={palette} why={why} onWhy={(family) => setWhy(why === family ? null : family)} />}
        {why && <FamilyWhy file={file} family={why} day={day} live={live} end={open.end} onOpen={openThesis} onClose={() => setWhy(null)} palette={palette} />}
      </Card>
      <TheReport file={file} live={live} end={open.end} />
      {live && <TheExpected file={file} palette={palette} />}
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
