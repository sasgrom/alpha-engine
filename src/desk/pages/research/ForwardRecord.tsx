/**
 * The forward record of the Company Outlook's version 1 forecast (owner only). Every evening the forecast says, for
 * each company we hold, the chance that the stock closes higher after its next report than it closed that day. This
 * page keeps the score as the reports land, by rule f1, written before any forecast was scored (lab
 * docs/forward-score-f1-2026-12-06.md; contracts/outlook-forward.ts). It fills in night by night and is read as a
 * verdict only on the rule's fixed dates.
 */
import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { OutlookForwardAccount, OutlookForwardMeasure, OutlookForwardScore, OutlookForwardSet } from "@contracts/outlook-forward";
import { trpc } from "@/providers/trpc";
import type { ChartPalette } from "../../charts/color";
import { linear, niceTicks, useWidth } from "../../charts/scale";
import { Card, Kpi, Segmented, Shimmer } from "../../components";
import { useDesk, useDocumentTitle } from "../../context";
import { DevNotes } from "../../DevNotes";
import { fmtDate, fmtPct } from "../../format";
import { ResearchFrame } from "../../ResearchParts";

const UNITS: { key: "first" | "weekly" | "eve"; label: string; note: string }[] = [
  { key: "first", label: "The first forecast", note: "of each report" },
  { key: "weekly", label: "A forecast a week", note: "the record's headline: each report counts once" },
  { key: "eve", label: "The eve", note: "the last close before the report" },
];

const count = (value: number | null | undefined) => (value === null || value === undefined ? "—" : Number.isInteger(value) ? value.toLocaleString("en-US") : value.toFixed(1));
const share = (value: number | null | undefined, digits = 0) => (value === null || value === undefined ? "—" : fmtPct(value, digits, false));
const miss = (value: number | null | undefined) => (value === null || value === undefined ? "—" : value.toFixed(4));
const money = (value: number) => `$${value.toFixed(4)}`;
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const outlookPath = (ticker: string) => `/desk/company/${encodeURIComponent(ticker)}/outlook`;

/** The page's figures over one set of companies: the whole record, or the first week's set (the rule's note of
 * 2026-12-08), with the lists of reports due and landed kept to the set's companies. */
export function scoped(data: OutlookForwardScore, part: OutlookForwardSet): OutlookForwardScore {
  const ciks = new Set(part.ciks);
  return {
    ...data, record: part.record, counts: part.counts, units: part.units, second: part.second, apart: part.apart, level: part.level, account: part.account, standing: part.standing,
    due: data.due.filter((row) => ciks.has(row.cik)), resolved: data.resolved.filter((row) => ciks.has(row.cik)),
    readings: data.readings.map((row) => ({ ...row, verdict: row.read ? row.verdictFirstWeek : row.verdict })),
  };
}

function of(right: number | undefined, whole: number | undefined): string {
  return right === undefined || whole === undefined || whole === 0 ? "—" : `${count(right)} of ${count(whole)}`;
}

function RecordCard({ data }: { data: OutlookForwardScore }) {
  const landed = data.counts.targetsResolved;
  const rows: { label: string; note: string; measure: OutlookForwardMeasure }[] = UNITS.map((unit) => ({ label: unit.label, note: unit.note, measure: data.units[unit.key] }));
  if (data.second.first.targets > 0) rows.push({ label: "The report after next", note: "the first forecast of each", measure: data.second.first });
  return (
    <Card className="desk-span-12" title="How the forecasts did" subtitle={`Rule ${data.rule} · forecast rule ${data.forecastRule} · ${landed.toLocaleString("en-US")} ${landed === 1 ? "report has" : "reports have"} landed since the rule was written`}>
      {landed === 0 ? (
        <p className="desk-empty" data-forward-empty>
          No report has landed since the rule was written.{data.due.length ? ` The first are due: ${data.due.slice(0, 8).map((row) => `${row.ticker} ${fmtDate(row.target, "short")}`).join(", ")}.` : ""}
        </p>
      ) : (
        <>
          <div className="desk-table-wrap">
            <table className="desk-table" style={{ fontSize: 12.5 }} data-forward-units>
              <thead>
                <tr>
                  <th scope="col">Forecast</th><th scope="col" className="num">Reports</th><th scope="col" className="num">Rose</th><th scope="col" className="num">Right way</th>
                  <th scope="col" className="num">Miss</th><th scope="col" className="num">A coin</th><th scope="col" className="num">The base</th><th scope="col" className="num">Leans right</th>
                  <th scope="col" className="num">In the half band</th><th scope="col" className="num">In the 8-in-10 band</th><th scope="col" className="num">Shuffles as good</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ label, note, measure }) => (
                  <tr key={label} style={{ cursor: "default" }}>
                    <th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>{label} <span className="desk-muted" style={{ fontWeight: 400 }}>· {note}</span></th>
                    <td className="num">{count(measure.targets)}</td>
                    <td className="num">{share(measure.roseShare)}</td>
                    <td className="num" title={of(measure.right, measure.pointed)}>{share(measure.rightShare)}</td>
                    <td className="num">{miss(measure.miss)}</td>
                    <td className="num desk-muted">{miss(measure.missCoin)}</td>
                    <td className="num desk-muted">{miss(measure.missBase)}</td>
                    <td className="num">{of(measure.lean?.right, measure.lean?.targets)}</td>
                    <td className="num">{share(measure.bands?.inInner)}</td>
                    <td className="num">{share(measure.bands?.inOuter)}</td>
                    <td className="num">{measure.control ? share(measure.control.asGood) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="desk-muted" style={{ margin: "10px 0 0", fontSize: 12.5, lineHeight: 1.55 }}>
            Miss is the mean squared gap between the forecast and what happened: lower is better, and a coin scores 0.25. The base always says the share of the company's training quarters that rose.
            A lean is a forecast at least ten points from one half. The bands are meant to hold the close one time in two and eight times in ten.
            Shuffles: each day's forecasts dealt among that day's companies at random, 2,000 times, and the share that scored as well; a forecast that tells companies apart leaves few.
          </p>
        </>
      )}
    </Card>
  );
}

function AccountChart({ account, palette, height = 200 }: { account: OutlookForwardAccount; palette: ChartPalette; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const points = account.series;
  const values = points.flatMap((point) => [point.followed, point.holding, 1]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const pad = Math.max((high - low) * 0.12, 0.002);
  const ticks = niceTicks(low, high, 3);
  const margin = { left: 6, right: 96, top: 12, bottom: 22 };
  const x = (index: number) => margin.left + (index / (points.length - 1)) * Math.max(1, width - margin.left - margin.right);
  const y = linear([low - pad, high + pad], [height - margin.bottom, margin.top]);
  const path = (pick: (point: (typeof points)[number]) => number) => points.map((point, index) => `${index ? "L" : "M"}${x(index).toFixed(1)},${y(pick(point)).toFixed(1)}`).join("");
  const last = points[points.length - 1];
  const active = hover === null ? null : points[hover];
  // the two end labels never overlap: the lower line's label is pushed down when the ends are close
  const followedAbove = last.followed >= last.holding;
  const gap = Math.abs(y(last.followed) - y(last.holding));
  const nudge = gap < 14 ? (14 - gap) / 2 : 0;
  const labelY = (value: number, above: boolean) => y(value) + 4 + (above ? -nudge : nudge);
  return (
    <div ref={ref} className="desk-chart" style={{ height }} onMouseLeave={() => setHover(null)} data-forward-account-chart>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="One dollar following the forecast against one dollar holding the same companies"
          onMouseMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const ratio = (event.clientX - box.left - margin.left) / Math.max(1, width - margin.left - margin.right);
            setHover(Math.max(0, Math.min(points.length - 1, Math.round(ratio * (points.length - 1)))));
          }}>
          <g className="grid">{ticks.map((tick) => <line key={tick} x1={margin.left} x2={width - margin.right} y1={Math.round(y(tick)) + 0.5} y2={Math.round(y(tick)) + 0.5} />)}</g>
          <g className="axis">
            <text x={margin.left} y={height - 5}>{fmtDate(points[0].date, "short")}</text>
            <text x={x(points.length - 1)} y={height - 5} textAnchor="end">{fmtDate(last.date, "short")}</text>
            {ticks.map((tick) => <text key={tick} x={margin.left + 2} y={y(tick) - 4}>${tick.toFixed(2)}</text>)}
          </g>
          <path d={path((point) => point.holding)} fill="none" stroke={palette.muted} strokeWidth={2} strokeLinejoin="round" />
          <path d={path((point) => point.followed)} fill="none" stroke={palette.accent} strokeWidth={2} strokeLinejoin="round" />
          <circle cx={x(points.length - 1)} cy={y(last.holding)} r={4} fill={palette.muted} stroke={palette.surface} strokeWidth={2} />
          <circle cx={x(points.length - 1)} cy={y(last.followed)} r={4} fill={palette.accent} stroke={palette.surface} strokeWidth={2} />
          <g className="axis">
            <text x={x(points.length - 1) + 10} y={labelY(last.followed, followedAbove)}>Followed {money(last.followed)}</text>
            <text x={x(points.length - 1) + 10} y={labelY(last.holding, !followedAbove)}>Held {money(last.holding)}</text>
          </g>
          {active && hover !== null && <line x1={x(hover)} x2={x(hover)} y1={margin.top} y2={height - margin.bottom} stroke={palette.muted} strokeWidth={1} />}
        </svg>
      )}
      {active && hover !== null && (
        <div className="desk-tooltip" style={{ left: Math.min(x(hover) + 12, Math.max(0, width - 200)), top: 0 }}>
          <strong>{fmtDate(active.date)}</strong>
          <div className="row"><span>Followed</span><span>{money(active.followed)}</span></div>
          <div className="row"><span>Held</span><span>{money(active.holding)}</span></div>
        </div>
      )}
    </div>
  );
}

function AccountCard({ data, palette }: { data: OutlookForwardScore; palette: ChartPalette }) {
  const account = data.account;
  return (
    <Card className="desk-span-7" title="The followed account" subtitle="One dollar a company: in the stock when the forecast is above one half, in Treasury bills when below, against holding the same companies">
      {!account ? (
        <p className="desk-empty" data-forward-account-empty>The account follows the forecasts built from December 7, 2026 on and starts at the first close after them. It has no day yet.</p>
      ) : (
        <>
          {account.series.length >= 2 && <AccountChart account={account} palette={palette} />}
          <div className="desk-kpis four" style={{ margin: "12px 0 0" }} data-forward-account>
            <Kpi label="Followed" value={money(account.followed)} note={`${fmtDate(account.from, "short")} to ${fmtDate(account.to, "short")}`} />
            <Kpi label="Held" value={money(account.holding)} note={`${account.sleeves.toLocaleString("en-US")} companies`} />
            <Kpi label="In the stock" value={share(account.inStock)} note={`${account.changes.toLocaleString("en-US")} changes of position`} />
            <Kpi label="Shuffles as good" value={share(account.control.asGood)} note={`of ${account.control.draws.toLocaleString("en-US")}`} />
          </div>
          <p className="desk-muted" style={{ margin: "10px 0 0", fontSize: 12.5, lineHeight: 1.55 }}>
            A forecast decides at the first close after it was built. Close to close on total return, 2 basis points a side on a change; a forecast of exactly one half, or one built a report behind, leaves the position as it is.
          </p>
        </>
      )}
    </Card>
  );
}

function SizeCard({ data }: { data: OutlookForwardScore }) {
  const bins = data.units.weekly.bins ?? [];
  return (
    <Card className="desk-span-5" title="By the size of the forecast" subtitle="A forecast a week: does a higher number rise more often?">
      {bins.length === 0 ? <p className="desk-empty">No report has landed yet.</p> : (
        <div className="desk-table-wrap">
          <table className="desk-table" style={{ fontSize: 12.5 }} data-forward-bins>
            <thead><tr><th scope="col">Forecast</th><th scope="col" className="num">Forecasts</th><th scope="col" className="num">Reports</th><th scope="col" className="num">Rose</th></tr></thead>
            <tbody>
              {bins.map((bin) => (
                <tr key={bin.p} style={{ cursor: "default" }}>
                  <th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>{sentence(bin.p)}</th><td className="num">{count(bin.lines)}</td><td className="num">{count(bin.targets)}</td><td className="num">{share(bin.roseShare)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data.level.length > 0 && (
        <div className="desk-table-wrap" style={{ marginTop: 12 }}>
          <table className="desk-table" style={{ fontSize: 12.5 }} data-forward-level>
            <thead><tr><th scope="col">Reports landed in</th><th scope="col" className="num">Reports</th><th scope="col" className="num">Mean forecast</th><th scope="col" className="num">Rose</th></tr></thead>
            <tbody>
              {data.level.map((row) => (
                <tr key={row.month} style={{ cursor: "default" }}>
                  <th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>{new Date(`${row.month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</th>
                  <td className="num">{count(row.targets)}</td><td className="num">{share(row.meanP)}</td><td className="num">{share(row.roseShare)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="desk-muted" style={{ margin: "10px 0 0", fontSize: 12.5, lineHeight: 1.55 }}>
        Whether the mean forecast was right about the whole market cannot be told from one season: a rising market makes any forecast above one half look right. It is shown, not judged.
      </p>
    </Card>
  );
}

function DueCard({ data }: { data: OutlookForwardScore }) {
  return (
    <Card className="desk-span-6" title="Due in the next ten days" subtitle="The newest forecast of each company whose report is expected">
      {data.due.length === 0 ? <p className="desk-empty">No report is expected in the next ten days.</p> : (
        <div className="desk-table-wrap">
          <table className="desk-table" style={{ fontSize: 12.5 }} data-forward-due>
            <thead><tr><th scope="col">Company</th><th scope="col">Close after the report</th><th scope="col">Date</th><th scope="col" className="num">Chance of a higher close</th><th scope="col">Forecast of</th></tr></thead>
            <tbody>
              {data.due.map((row) => (
                <tr key={row.cik} style={{ cursor: "default" }}>
                  <td><Link to={outlookPath(row.ticker)} className="desk-ticker">{row.ticker}</Link></td>
                  <td>{fmtDate(row.target, "weekday")}</td>
                  <td className="desk-muted">{row.basis === "announced" ? "announced" : "by its habit"}</td>
                  <td className="num">{share(row.p)}</td>
                  <td className="desk-muted">{fmtDate(row.priceDay, "short")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function LandedCard({ data }: { data: OutlookForwardScore }) {
  return (
    <Card className="desk-span-6" title="Landed" subtitle="The newest reports, with the first forecast and the eve's">
      {data.resolved.length === 0 ? <p className="desk-empty">No report has landed since the rule was written.</p> : (
        <div className="desk-table-wrap" style={{ maxHeight: 420, overflowY: "auto" }}>
          <table className="desk-table" style={{ fontSize: 12.5 }} data-forward-landed>
            <thead><tr><th scope="col">Company</th><th scope="col">Reported</th><th scope="col" className="num">First forecast</th><th scope="col" className="num">The eve</th><th scope="col" className="num">Change since the first</th><th scope="col">The first forecast</th></tr></thead>
            <tbody>
              {data.resolved.map((row) => {
                const pointed = row.firstP !== 0.5;
                const right = pointed && (row.firstP > 0.5) === row.rose;
                return (
                  <tr key={`${row.cik}|${row.session}`} style={{ cursor: "default" }}>
                    <td><Link to={outlookPath(row.ticker)} className="desk-ticker">{row.ticker}</Link></td>
                    <td>{fmtDate(row.report, "short")}</td>
                    <td className="num" title={`made at the close of ${fmtDate(row.firstDay)}`}>{share(row.firstP)}</td>
                    <td className="num">{share(row.eveP)}</td>
                    <td className="num"><span className={`desk-num ${row.rose ? "desk-up" : "desk-down"}`}>{fmtPct(row.change, 1)}</span></td>
                    <td className={pointed ? undefined : "desk-muted"}>{!pointed ? "no side" : right ? "right way" : "wrong way"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function ApartCard({ data }: { data: OutlookForwardScore }) {
  const { behind, beforeRule } = data.apart;
  const landed = (measure: OutlookForwardMeasure) => (measure.targets > 0 && measure.pointed ? ` Of those that have landed, ${of(measure.right, measure.pointed)} reports went the forecast's way.` : "");
  return (
    <Card className="desk-span-6" title="Kept out of the record" subtitle="Counted, scored on their own, never in the figures above">
      <ul className="desk-notes" style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6 }} data-forward-apart>
        <li>
          <strong>{data.counts.behind.toLocaleString("en-US")} forecasts a report behind.</strong> The build that made them did not know a report the company had already published.
          Until December 6, 2026 the build read no report published after mid-November; a report published before the open still reaches it the next morning, so the evening forecast of that day is always of this kind.{landed(behind)}
        </li>
        <li>
          <strong>{data.counts.beforeRule.toLocaleString("en-US")} forecasts before the rule.</strong> Their reports landed by December 4, 2026, before the rule was written, with the reactions already on the desk.{landed(beforeRule)}
        </li>
        <li>
          <strong>{data.counts.repeats.toLocaleString("en-US")} repeats.</strong> Only the first forecast built for a company and price session counts; weekend builds repeat Friday's.
        </li>
        {data.counts.noPrices + data.counts.noBase + data.counts.otherRule > 0 && (
          <li>
            <strong>{(data.counts.noPrices + data.counts.noBase + data.counts.otherRule).toLocaleString("en-US")} others.</strong> {data.counts.noPrices} without readable prices or calendar, {data.counts.noBase} without a base, {data.counts.otherRule} of another forecast rule.
          </li>
        )}
      </ul>
    </Card>
  );
}

function ReadingsCard({ data }: { data: OutlookForwardScore }) {
  return (
    <Card className="desk-span-6" title="Readings" subtitle="The figures are read as a verdict only on these dates, each one logged as a try">
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-forward-readings>
          <thead><tr><th scope="col">Date</th><th scope="col">Reading</th></tr></thead>
          <tbody>
            {data.readings.map((row) => (
              <tr key={row.date} style={{ cursor: "default" }}>
                <th scope="row" style={{ fontWeight: 500, textAlign: "left" }}>{fmtDate(row.date)}</th>
                <td className={row.read ? undefined : "desk-muted"}>{row.read ? `${sentence(row.verdict ?? "")}${row.builtOn && row.builtOn !== row.date ? ` · read ${fmtDate(row.builtOn, "short")}` : ""}` : row.due ? "due at the next build" : "not yet"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="desk-muted" style={{ margin: "10px 0 0", fontSize: 12.5, lineHeight: 1.55 }}>
        Said before any figure existed, on the forecast a week: with fewer than 200 reports landed it is too few to read; ahead forward when the miss is below the base's and a coin's, at most 5% of the shuffles among companies are as good, and the followed account ends above holding; anything else is no edge shown forward.
        One season is one draw of the market: a first reading that passes is a candidate for the next reading, not a result.
      </p>
      <p className="desk-muted" style={{ margin: "8px 0 0", fontSize: 12.5, lineHeight: 1.55 }} data-forward-codes>
        Forecasts by the code that built them: {data.record.codes.map((row) => `${row.code} (${row.lines.toLocaleString("en-US")}, ${fmtDate(row.from, "short")} to ${fmtDate(row.to, "short")})`).join(" · ")}.
        The rule is in the research repository: {data.setUp}.
      </p>
    </Card>
  );
}

export default function ForwardRecord() {
  useDocumentTitle("Forward record");
  const { isAdmin, palette } = useDesk();
  const query = trpc.desk.outlookForward.useQuery(undefined, { enabled: isAdmin, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const [set, setSet] = useState<"all" | "firstWeek">("all");
  const whole = query.data ?? null;
  const data = useMemo(() => (whole?.firstWeek && set === "firstWeek" ? scoped(whole, whole.firstWeek) : whole), [whole, set]);
  const kept = data ? data.counts.lines - data.counts.repeats - data.counts.otherRule : 0;
  const next = data?.readings.find((row) => !row.read);
  return (
    <ResearchFrame>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Research · forecast</span>
          <h1>Forward record</h1>
          <p className="desk-lede">
            Every evening version 1 of the Company Outlook says, for each company we hold, the chance that its stock closes higher after its next report than it closed that day.
            This page keeps the score as the reports land, by a rule written on December 6, 2026, before any forecast was scored. The figures fill in night by night and are read as a verdict only on fixed dates.
            The record began with the S&P 500; since December 8, 2026 every company of the desk joins it, and the S&P 500 set of its first week is scored on its own as well.
            {data ? ` Built ${fmtDate(data.today)}; prices to ${fmtDate(data.pricesTo, "short")}.` : ""}
          </p>
        </div>
      </div>
      {!isAdmin ? (
        <div className="desk-card desk-empty">The forward record is shown to the owner.</div>
      ) : query.isLoading ? (
        <Shimmer height={420} />
      ) : query.error ? (
        <div className="desk-card desk-empty">The forward record could not be loaded: {query.error.message}</div>
      ) : !data ? (
        <div className="desk-card desk-empty">No score has been built yet: it is made after the evening outlook build (lab src/outlook/forward_score.py, then scripts/build-desk-outlook-forward.mts).</div>
      ) : (
        <>
          {whole?.firstWeek && (
            <div style={{ margin: "0 0 12px" }} data-forward-set>
              <Segmented label="Companies scored" value={set} onChange={setSet}
                options={[{ value: "all", label: `All companies · ${whole.record.companies.toLocaleString("en-US")}` }, { value: "firstWeek", label: `The first week's S&P 500 · ${whole.firstWeek.companies.toLocaleString("en-US")}` }]} />
            </div>
          )}
          <div className="desk-kpis" data-forward-counts>
            <Kpi label="Forecasts on record" value={kept.toLocaleString("en-US")} note={`${data.record.days} days from ${fmtDate(data.record.from, "short")} · ${data.record.companies} companies`} />
            <Kpi label="Reports landed" value={data.counts.targetsResolved.toLocaleString("en-US")} note={`${data.counts.resolved.toLocaleString("en-US")} forecasts behind them`} />
            <Kpi label="Still open" value={data.counts.companiesOpen.toLocaleString("en-US")} note={`companies · ${data.counts.open.toLocaleString("en-US")} forecasts waiting for a report`} />
            <Kpi label="Kept out" value={(data.counts.behind + data.counts.beforeRule).toLocaleString("en-US")} note={`${data.counts.behind.toLocaleString("en-US")} a report behind · ${data.counts.beforeRule} before the rule`} />
            <Kpi label="Standing" value={sentence(data.standing.split(":")[0])} note={next ? `next reading ${fmtDate(next.date)}` : "every reading is made"} />
          </div>
          <div className="desk-grid">
            <RecordCard data={data} />
            <AccountCard data={data} palette={palette} />
            <SizeCard data={data} />
            <DueCard data={data} />
            <LandedCard data={data} />
            <ApartCard data={data} />
            <ReadingsCard data={data} />
          </div>
          {data.unread.length > 0 && <p className="desk-muted" style={{ fontSize: 12.5 }}>{data.unread.length} companies could not be read at this build and are left out until the next.</p>}
        </>
      )}
      <DevNotes page="forwardRecord" />
    </ResearchFrame>
  );
}
