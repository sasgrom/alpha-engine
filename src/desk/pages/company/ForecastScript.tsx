/**
 * The forecast script of one company (owner only): the estimate of the next quarter's revenue, gross profit, operating
 * income, net income and EPS and everything behind it. For each figure the card shows the start (the company's
 * guidance times its usual landing, what else it has said of the quarter or of the year, for a margin what it stated of
 * it or of its EPS, or the record of its own earlier quarters), every call with its reading, its weight and where the
 * weight comes from (trained, stated, on trial), and how close the earlier estimates came on this company, revenue in
 * dollars.
 */
import { useState } from "react";
import type {
  DeskForecastScript, ForecastCall, ForecastCallKey, ForecastEarning, ForecastEarningKind, ForecastFigure, ForecastHistory, ForecastLine, ForecastLineRecord, ForecastLive,
  ForecastMeasure, ForecastMoney, ForecastPast, ForecastRecord, ForecastStated, ForecastStatedKind, ForecastStatement, ForecastStatementKind,
} from "@contracts/desk-forecast-script";
import { trpc } from "@/providers/trpc";
import { Card, Kpi, Segmented, Shimmer, StatusLabel } from "../../components";
import { useDesk } from "../../context";
import { fmtDate, fmtNum, fmtPct } from "../../format";

/** gross and operating: the gross and the operating margin (set-up ib2, section 17); margin: the net margin. */
type FigureKey = "revenue" | "gross" | "operating" | "margin" | "surprise";
type LineKey = "gross" | "operating";

const isLine = (figure: FigureKey): figure is LineKey => figure === "gross" || figure === "operating";
/** Each line: the live field, the history key, the line's name, and the field of the quarter before. */
const LINES: Record<LineKey, { live: "grossMargin" | "operatingMargin"; history: "gm" | "om"; name: string; margin: string; dollars: "grossProfit" | "operatingIncome" }> = {
  gross: { live: "grossMargin", history: "gm", name: "gross profit", margin: "gross margin", dollars: "grossProfit" },
  operating: { live: "operatingMargin", history: "om", name: "operating income", margin: "operating margin", dollars: "operatingIncome" },
};

/** The gross or operating margin of the quarter; undefined in a build before section 17. */
export function lineOf(live: ForecastLive, figure: LineKey): ForecastLine | undefined {
  return live[LINES[figure].live];
}

/** The figure's part of the live estimate. */
function partOf(live: ForecastLive, figure: FigureKey): ForecastFigure | undefined {
  return isLine(figure) ? lineOf(live, figure) : live[figure];
}

/** Quarters whose line stood beyond the revenue itself among the last 8 that do not stop the figure (set-up ib2,
 * section 21): how many, and the input of the record that is one, if any. Null in a build before section 21. */
export function beyondOf(live: ForecastLive, figure: "margin" | LineKey): { count: number; input: "the quarter before" | "the year-ago quarter" | null } | null {
  const part = figure === "margin" ? live.margin : lineOf(live, figure);
  if (!part || !part.beyond || part.unstable > 0) return null;
  const previous = figure === "margin" ? live.previous.margin : figure === "gross" ? live.previous.grossMargin : live.previous.operatingMargin;
  const input = Math.abs(previous ?? 0) > 1 ? "the quarter before" : Math.abs(part.yearAgo ?? 0) > 1 ? "the year-ago quarter" : null;
  return { count: part.beyond, input };
}

const MINUS = "−";
const DASH = "—";
/** Calls a figure can take, in the order of the page, with what each one is. */
export const FORECAST_CALLS: Record<ForecastCallKey, { label: string; what: string }> = {
  measures: { label: "Outside measures", what: "The measures of this kind of business, as published so far" },
  peers: { label: "Peers already reported", what: "What the starts of the industry's other companies missed in the same quarter" },
  sector: { label: "Rest of the sector", what: "The same for the sector's companies outside the industry" },
  insiders: { label: "Insiders", what: "Owner groups buying less groups selling outside a plan, since the last report" },
  short: { label: "Short sales", what: "Short-sale share of the volume over 60 sessions" },
  funds: { label: "Funds", what: "Funds entering less funds leaving, in the newest 13F quarter on file" },
  share: { label: "The share's own move", what: "Total return against the market since the last report" },
};
const LEAST: Partial<Record<ForecastCallKey, number>> = { peers: 2, sector: 5 };
const RECORD_OF: Record<FigureKey, string> = {
  revenue: "its growth on the growth of the quarter before",
  gross: "its gross margin on the gross margin of the quarter before and of the year-ago quarter",
  operating: "its operating margin on the operating margin of the quarter before and of the year-ago quarter",
  margin: "its margin on the margin of the quarter before and of the year-ago quarter",
  surprise: "its surprise on the mean of its last four surprises",
};

/** A cell of sentences: it wraps inside its column (a desk table cell is one line otherwise) and keeps a readable width. */
const SAYS = { whiteSpace: "normal", minWidth: 280 } as const;

const sign = (value: number) => (value > 0 ? "+" : value < 0 ? MINUS : "");

/** Dollars in billions or millions, negatives kept; below $100M with one decimal, so that a small company's miss shows. */
export function forecastMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH;
  const abs = Math.abs(value);
  const text = abs >= 1e9 ? `$${(abs / 1e9).toFixed(2)}B` : abs >= 1e8 ? `$${(abs / 1e6).toFixed(0)}M` : abs >= 1e6 ? `$${(abs / 1e6).toFixed(1)}M` : `$${abs.toFixed(0)}`;
  return value < 0 ? `${MINUS}${text}` : text;
}

/** 0.127 -> "+12.7 pts": a change in points of growth or of margin. */
export function forecastPoints(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return DASH;
  const text = Math.abs(value * 100).toFixed(digits);
  return Number(text) === 0 ? `${text} pts` : `${sign(value)}${text} pts`;
}

const perShare = (value: number | null | undefined) => (value === null || value === undefined || !Number.isFinite(value) ? DASH : `${value < 0 ? MINUS : ""}$${fmtNum(Math.abs(value), 2)}`);
const share = (value: number | null | undefined, digits = 0) => fmtPct(value, digits, false);

interface Unit {
  /** A figure's own level: growth over the year-ago quarter, margin, or the surprise in dollars a share. */
  level: (value: number | null) => string;
  /** A change of that figure. */
  move: (value: number | null) => string;
  /** A mean absolute miss. */
  miss: (value: number | null) => string;
}

function unitOf(figure: FigureKey, close: number | null): Unit {
  // a revenue miss is the log of the reported figure over the estimated one: read as a share of the figure
  if (figure === "revenue") return { level: (v) => (v === null ? DASH : fmtPct(Math.exp(v) - 1)), move: forecastPoints, miss: (v) => fmtPct(v, 1, false) };
  if (figure !== "surprise") return { level: (v) => fmtPct(v, 1, false), move: forecastPoints, miss: (v) => forecastPoints(v).replace("+", "") };
  const dollars = (v: number | null) => (v === null ? DASH : close ? `${sign(v * close)}$${fmtNum(Math.abs(v * close), 2)}` : `${fmtPct(v, 2)} of the price`);
  return { level: dollars, move: dollars, miss: (v) => (v === null ? DASH : `${share(v, 2)} of the price`) };
}

function readingText(call: ForecastCall, figure: FigureKey, unit: Unit, money: ForecastMoney | undefined, measures: ForecastMeasure[]): string {
  const detail = money?.detail ?? {};
  switch (call.key) {
    case "measures": {
      // the measures the call is made from (those acting on revenue for revenue, all of them otherwise) and the ones it waits for
      const waiting = new Set(call.waiting);
      const used = measures.filter((measure) => (figure !== "revenue" || measure.acts === "revenue") && !waiting.has(measure.key) && measure.reading !== null);
      // the EPS call reads how each measure's growth changed from the quarter before, which the page does not carry: the names alone
      const said = figure === "surprise"
        ? used.length ? `The change from the quarter before in: ${used.map((measure) => measure.label).join("; ")}` : ""
        : used.map((measure) => `${measure.label} ${measureReading(measure)}`).join("; ");
      const labels = new Map(measures.map((measure) => [measure.key, measure.label]));
      return [said, call.waiting.length ? `Waiting for: ${call.waiting.map((key) => labels.get(key) ?? key).join("; ")}` : ""].filter(Boolean).join(". ");
    }
    case "peers":
    case "sector":
      return call.reading === null ? `Fewer than ${LEAST[call.key]} reports of this quarter so far` : `${unit.move(call.reading)} at the median of ${call.companies ?? "the"} reports`;
    case "insiders":
      return call.reading === null ? "No reading" : `${detail.buyers ?? 0} buying, ${detail.sellers ?? 0} selling since ${fmtDate(String(detail.since ?? ""), "medium")}`;
    case "short":
      return call.reading === null ? "No reading" : `${share(call.reading, 1)} of the volume, to ${fmtDate(String(detail.through ?? ""), "medium")}`;
    case "funds":
      return call.reading === null ? "No reading" : `${fmtPct(call.reading, 1)} net entries in the quarter to ${fmtDate(String(detail.period ?? ""), "medium")}${detail.holders ? ` (${detail.holders} funds)` : ""}`;
    case "share":
      // the price panel is rebuilt weekly: the reading says which session it ends on
      return call.reading === null ? "No reading"
        : `${fmtPct(call.reading, 1)} against the market since ${fmtDate(String(detail.since ?? ""), "medium")}${detail.through ? `, to ${fmtDate(String(detail.through), "medium")}` : ""}`;
  }
}

function BasisCell({ call }: { call: ForecastCall }) {
  if (call.basis === "trained") {
    return (
      <>
        <StatusLabel status="ok" label="trained" />
        <div className="desk-muted" style={{ fontSize: 11.5 }}>t {fmtNum(call.evidence, 1)} on {call.weightQuarters} earlier calls</div>
      </>
    );
  }
  const why = call.weightQuarters < 8
    ? `${call.weightQuarters} of 8 earlier calls`
    : `t ${fmtNum(call.evidence, 1)} on ${call.weightQuarters} calls: not apart from chance`;
  return (
    <>
      <StatusLabel status="pending" label="on trial" />
      <div className="desk-muted" style={{ fontSize: 11.5 }}>{why}</div>
    </>
  );
}

/** What the last report restated its own year-ago quarter by (log), where the revenue estimate starts from the record
 * and so stands on that quarter's year-ago revenue restated the same way; null when the base is taken as filed. A start
 * from guidance is a dollar figure and needs no base. */
function restatement(live: ForecastLive): number | null {
  const carry = live.revenue.carry ?? null;
  return live.revenue.startKind === "record" && carry !== null && (live.revenue.yearAgoRestated ?? null) !== null ? carry : null;
}

/** The start kinds made from what else the company said (set-up ib2, section 13), and the kind of statement behind each. */
const SAID_START: Record<string, ForecastStatementKind> = {
  "quarter growth": "qg", "quarter growth alone": "qg", year: "yd", "year alone": "yd", "year growth": "yg", "year growth alone": "yg",
};
const SAID_TITLE: Record<ForecastStatementKind, string> = {
  qg: "the growth the company stated for the quarter",
  yd: "the revenue the company stated for the year",
  yg: "the growth the company stated for the year",
};

/** A stated range, or the one figure when the company gave no range. */
const stated = (item: { mid: number; low: number | null; high: number | null }, text: (value: number) => string) => (item.low !== null && item.high !== null && item.low !== item.high ? `${text(item.low)} to ${text(item.high)}` : text(item.mid));

/** What a statement says and the figure it gives for the quarter, before any landing: for a growth its base, for a
 * year what is reported of it and what is left. */
export function statementSays(item: ForecastStatement): string {
  const given = `given ${fmtDate(item.givenOn, "medium")}`;
  if (item.kind === "qg") {
    const base = item.base === "before" ? "the quarter before" : item.carry ? "the year-ago quarter as the last report restated it" : "the year-ago quarter";
    return `${stated(item, (value) => fmtPct(value))} over ${base} (${forecastMoney(item.baseValue)}), ${given}: ${forecastMoney(item.fig)}`;
  }
  const year = item.kind === "yd"
    ? `${stated(item, forecastMoney)} for the year, ${given}`
    : `${stated(item, (value) => fmtPct(value))} for the year, ${given}: ${forecastMoney(item.year)} on the ${forecastMoney(item.prior)} of the year before`;
  const after = item.after ?? 0;
  const left = (item.year ?? 0) - (item.reported ?? 0);
  if (after === 0) return `${year}; its three quarters reported: ${forecastMoney(item.reported)}; left for this quarter: ${forecastMoney(item.fig)}`;
  const reported = after >= 3 ? "none of its quarters reported yet" : `${3 - after} of its quarters reported: ${forecastMoney(item.reported)}`;
  return `${year}; ${reported}; ${forecastMoney(left)} left for ${after + 1} quarters, this one's share as a year earlier: ${forecastMoney(item.fig)}`;
}

/** The figure a statement gives once it has landed: with the company's usual landing, or how many landings it still lacks. */
function statementLanding(item: ForecastStatement): string {
  return item.landing !== null
    ? `; usual landing ${fmtPct(Math.exp(item.landing) - 1)} over ${item.landings} earlier quarters: ${forecastMoney(item.value)}`
    : `; ${item.landings} of the 4 earlier landings a usual landing needs`;
}

/** Why a statement the company made is not the start of the quarter. */
function statementAside(item: ForecastStatement, live: ForecastLive): string {
  // the classes the judgement of the set-up left out (section 13.2): a year with several of its quarters still to come
  const never = item.kind === "yg"
    ? "Not the start: a year's stated growth with several quarters left has been no closer than the record"
    : "Not the start: with several quarters of the year left, such a figure has been no closer than the record once a company has four landings";
  if (item.refused) return `Not read: ${item.refused} of this company's earlier figures of the kind landed far from its filed revenue, so its statements speak of another measure`;
  if (item.classInUse === false) return never;
  if (live.guidance) return "Not the start: the quarter is guided in dollars";
  if ((live.statements ?? []).some((other) => other.inUse)) return "Not the start: a more direct statement is";
  return never;
}

/** What else the company has said of the quarter's revenue, each with the figure it gives and why it is not the start. */
function AlsoSaid({ live }: { live: ForecastLive }) {
  const others = (live.statements ?? []).filter((item) => !item.inUse);
  if (!others.length) return null;
  return (
    <div style={{ fontSize: 12.5, margin: "10px 0 0" }} data-forecast-statements>
      <div className="desk-muted" style={{ fontSize: 11.5 }}>Also said by the company, not the start</div>
      {others.map((item) => (
        <p key={item.kind} style={{ margin: "2px 0 0" }} data-forecast-statement={item.kind}>
          {statementSays(item)}{item.refused ? "" : statementLanding(item)}. <span className="desk-muted">{statementAside(item, live)}.</span>
        </p>
      ))}
    </div>
  );
}

/** The margin's start kinds made from what the company said of its EPS (set-up ib2, section 15), and the kind of
 * statement behind each. */
const EARNED_START: Record<string, ForecastEarningKind> = {
  eps: "eq", "eps alone": "eq", "year eps": "ey", "year eps alone": "ey", "own eps": "ea", "own eps alone": "ea",
};
const EARNED_TITLE: Record<ForecastEarningKind, string> = {
  eq: "the EPS the company stated for the quarter",
  ey: "the EPS the company stated for the year",
  ea: "the EPS the company stated for the quarter on its own basis",
};

/** A share count: 921.0M, 1.15B. */
const shareCount = (value: number) => (value >= 1e9 ? `${(value / 1e9).toFixed(2)}B` : value >= 1e6 ? `${(value / 1e6).toFixed(1)}M` : fmtNum(value, 0));

/** What a statement of EPS says and the net income it gives for the quarter, before any landing: the shares it is
 * taken on, for a year what its quarters reported have earned and what is left, and the share of the revenue
 * estimate's start that it is. */
export function earningSays(item: ForecastEarning): string {
  // a release that states the kind more than once is read at the middle: a range is shown only where it is the figure read
  const eps = Math.abs(item.eps - item.mid) < 0.00005 ? stated(item, perShare) : `${perShare(item.eps)}, the middle of what the release states,`;
  const given = `given ${fmtDate(item.givenOn, "medium")}`;
  const ofRevenue = `${fmtPct(item.margin, 1, false)} of the ${forecastMoney(item.revenue)} the revenue estimate starts from`;
  // a split between a count's report and the statement: the count is brought to the statement's share basis (section 15.3)
  const asFiled = typeof item.sharesFiled === "number" ? `${shareCount(item.sharesFiled)} as filed` : null;
  // section 23: a quarter the standard holds no count of stands on the count its net income and EPS imply
  const implied = item.countImplied === true;
  if (item.kind === "ey") {
    const mean = implied ? "the mean of its three quarters reported, a count implied by net income and EPS where the standard holds none" : "the mean of its three quarters reported";
    const counts = asFiled ? `${mean}, each on the share basis of the day the statement was given; ${asFiled}` : mean;
    return `${eps} a share for the year, ${given}, on ${shareCount(item.shares)} diluted shares (${counts}): ${forecastMoney(item.year)}; those quarters earned ${forecastMoney(item.reported)}; left for this quarter: ${forecastMoney(item.fig)}, ${ofRevenue}`;
  }
  const moved = asFiled ? ` (${asFiled}, brought to the share basis of the day the statement was given)` : "";
  const count = implied ? `diluted shares its net income and EPS imply for the quarter to ${fmtDate(item.countOf, "medium")}` : `diluted shares of the quarter to ${fmtDate(item.countOf, "medium")}`;
  return `${eps} a share${item.kind === "ea" ? " on the company's own basis" : ""}, ${given}, on the ${shareCount(item.shares)} ${count}${moved}: ${forecastMoney(item.fig)}, ${ofRevenue}`;
}

/** The share count the EPS estimate stands on: whose quarter's it is, whether it is implied by that quarter's net
 * income and EPS (section 23), the count as filed where a split since its report moved it (set-up ib2, section 15.3),
 * and whether the standard holds no count of the quarter last reported. Nothing for a build that does not name the
 * count's quarter. */
export function epsCount(live: ForecastLive): string | null {
  if (live.eps === null || !live.shares || !live.sharesOf) return null;
  const moved = typeof live.sharesFiled === "number" ? ` (${shareCount(live.sharesFiled)} as filed, before a split since)` : "";
  const old = live.sharesOf >= live.previous.end ? ""
    : live.previous.from === "release" ? `; the quarter to ${fmtDate(live.previous.end, "medium")} is known from its release, not yet filed`
    : "; the standard holds no later count";
  const whose = live.sharesImplied === true
    ? `the count implied by the net income and EPS of the quarter to ${fmtDate(live.sharesOf, "medium")}, of which the standard holds no count`
    : `the count of the quarter to ${fmtDate(live.sharesOf, "medium")}`;
  return `On ${shareCount(live.shares)} shares: ${whose}${moved}${old}`;
}

/** The margin a statement of EPS gives once it has landed: with the company's usual landing, or how many landings it still lacks. */
function earningLanding(item: ForecastEarning): string {
  return item.landing !== null
    ? `; usual landing ${forecastPoints(item.landing)} over ${item.landings} earlier quarters: ${fmtPct(item.value, 1, false)} of revenue`
    : `; ${item.landings} of the 4 earlier landings a usual landing needs`;
}

/** Why a statement of EPS the company made is not the margin's start. */
function earningAside(item: ForecastEarning, live: ForecastLive): string {
  if (item.refused) return `Not read: ${item.refused} of this company's earlier figures of the kind landed more than 25 points of revenue from its reported net income`;
  // the class the judgement of the set-up left out (section 15.1)
  if (!item.classInUse) return "Not the start: the company's own measure, before four landings say what it leaves out, has been no closer than the record";
  if ((live.earnings ?? []).some((other) => other.inUse)) return "Not the start: a more direct statement is";
  return "Not the start";
}

/** What else the company has said of the quarter's EPS, each with the net income it gives and why it is not the start. */
function AlsoEarned({ live }: { live: ForecastLive }) {
  const others = (live.earnings ?? []).filter((item) => !item.inUse);
  if (!others.length || live.margin.unstable > 0) return null;
  return (
    <div style={{ fontSize: 12.5, margin: "10px 0 0" }} data-forecast-earnings>
      <div className="desk-muted" style={{ fontSize: 11.5 }}>Also said by the company, not the start</div>
      {others.map((item) => (
        <p key={item.kind} style={{ margin: "2px 0 0" }} data-forecast-earning={item.kind}>
          {earningSays(item)}{item.refused ? "" : earningLanding(item)}. <span className="desk-muted">{earningAside(item, live)}.</span>
        </p>
      ))}
    </div>
  );
}

/** The gross and operating margin's start kinds made from what the company said of them (set-up ib2, section 17), and
 * the kind of statement behind each. */
const STATED_START: Record<string, ForecastStatedKind> = {
  "gross margin": "gq", "gross margin alone": "gq", "year gross margin": "gy", "year gross margin alone": "gy", "own gross margin": "ga", "own gross margin alone": "ga",
  "operating margin": "oq", "operating margin alone": "oq", "operating income": "oi", "operating income alone": "oi",
  "year operating margin": "oy", "year operating margin alone": "oy", "year operating income": "oz", "year operating income alone": "oz",
  "own operating margin": "oa", "own operating margin alone": "oa", "own operating income": "ob", "own operating income alone": "ob",
  "gross margin change": "gc", "gross margin change alone": "gc", "year gross margin change": "gx", "year gross margin change alone": "gx",
  "own gross margin change": "gd", "own gross margin change alone": "gd", "own year gross margin change": "ge", "own year gross margin change alone": "ge",
  "operating margin change": "oc", "operating margin change alone": "oc", "year operating margin change": "ox", "year operating margin change alone": "ox",
  "own operating margin change": "od", "own operating margin change alone": "od", "own year operating margin change": "oe", "own year operating margin change alone": "oe",
};
/** The kinds that state a change in points (section 18), with the line each is of and whether it is a year's. */
const CHANGE_KINDS: Partial<Record<ForecastStatedKind, { line: string; year: boolean }>> = {
  gc: { line: "gross profit", year: false }, gd: { line: "gross profit", year: false }, gx: { line: "gross profit", year: true }, ge: { line: "gross profit", year: true },
  oc: { line: "operating income", year: false }, od: { line: "operating income", year: false }, ox: { line: "operating income", year: true }, oe: { line: "operating income", year: true },
};
const OWN_BASIS: ForecastStatedKind[] = ["ga", "oa", "ob", "gd", "ge", "od", "oe"];
export const STATED_TITLE: Record<ForecastStatedKind, string> = {
  gq: "the gross margin the company stated for the quarter",
  gy: "the gross margin the company stated for the year",
  ga: "the gross margin the company stated for the quarter on its own basis",
  oq: "the operating margin the company stated for the quarter",
  oi: "the operating income the company stated for the quarter",
  oy: "the operating margin the company stated for the year",
  oz: "the operating income the company stated for the year",
  oa: "the operating margin the company stated for the quarter on its own basis",
  ob: "the operating income the company stated for the quarter on its own basis",
  gc: "the change in gross margin the company stated for the quarter",
  gx: "the change in gross margin the company stated for the year",
  gd: "the change in gross margin the company stated for the quarter on its own basis",
  ge: "the change in gross margin the company stated for the year on its own basis",
  oc: "the change in operating margin the company stated for the quarter",
  ox: "the change in operating margin the company stated for the year",
  od: "the change in operating margin the company stated for the quarter on its own basis",
  oe: "the change in operating margin the company stated for the year on its own basis",
};

/** What a statement of the gross or operating margin says and the margin it gives for the quarter, before any landing:
 * operating income as a share of the revenue estimate's start; for a year, the year's line, what its three quarters
 * reported and what is left for this quarter. A release that states the kind more than once is read at the middle
 * of what it states. */
export function statedSays(item: ForecastStated): string {
  const given = `given ${fmtDate(item.givenOn, "medium")}`;
  const own = OWN_BASIS.includes(item.kind) ? " on the company's own basis" : "";
  const margin = (value: number) => fmtPct(value, 1, false);
  const ofStart = `the ${forecastMoney(item.revenue)} the revenue estimate starts from`;
  const middle = (read: number | undefined, text: (value: number) => string, tolerance: number) =>
    read !== undefined && Math.abs(read - item.mid) > tolerance ? `, read at ${text(read)}, the middle of what the release states` : "";
  const change = CHANGE_KINDS[item.kind];
  if (change) {
    // a change in points on the base the statement names, the base's margin as first reported (section 18)
    const ended = item.base !== "year" && item.baseEnd ? ` (ended ${fmtDate(item.baseEnd, "medium")})` : "";
    const base = item.base === "year" ? "the year before's" : item.base === "before" ? "the quarter before's" : "the year-ago quarter's";
    const figure = item.kind.startsWith("g") ? "gross margin" : "operating margin";
    const says = `${stated(item, forecastPoints)} of ${figure}${own}${change.year ? " for the year" : ""} against ${base} ${item.baseMargin === undefined ? DASH : margin(item.baseMargin)}${ended}, ${given}${middle(item.change, forecastPoints, 5e-5)}`;
    if (!change.year) return `${says}: ${margin(item.margin)} of revenue`;
    const left = `its three quarters reported ${forecastMoney(item.reported)}; left for this quarter: ${forecastMoney(item.revenue * item.margin)}, ${margin(item.margin)} of that start`;
    return `${says}: ${change.line} ${forecastMoney(item.year)} on ${forecastMoney(item.yearRevenue)} of revenue (its three quarters reported and ${ofStart}); ${left}`;
  }
  if (item.kind === "gy" || item.kind === "oy" || item.kind === "oz") {
    const left = `its three quarters reported ${forecastMoney(item.reported)}; left for this quarter: ${forecastMoney(item.revenue * item.margin)}, ${margin(item.margin)} of`;
    if (item.kind === "oz") return `${stated(item, forecastMoney)} of operating income for the year, ${given}${middle(item.year, forecastMoney, 0.5)}; ${left} ${ofStart}`;
    const line = item.kind === "gy" ? "gross profit" : "operating income";
    const read = item.year !== undefined && item.yearRevenue ? item.year / item.yearRevenue : undefined;
    return `${stated(item, margin)} of the year's revenue, ${given}${middle(read, margin, 5e-5)}: ${line} ${forecastMoney(item.year)} on ${forecastMoney(item.yearRevenue)} of revenue (its three quarters reported and ${ofStart}); ${left} that start`;
  }
  if (item.kind === "oi" || item.kind === "ob") return `${stated(item, forecastMoney)} of operating income${own}, ${given}${middle(item.dollars, forecastMoney, 0.5)}: ${margin(item.margin)} of ${ofStart}`;
  return `${stated(item, margin)} of revenue${own}, ${given}${middle(item.margin, margin, 5e-5)}`;
}

/** The margin a statement gives once it has landed: with the company's usual landing, or how many landings it still lacks. */
function statedLanding(item: ForecastStated): string {
  return item.landing !== null
    ? `; usual landing ${forecastPoints(item.landing)} over ${item.landings} earlier quarters: ${fmtPct(item.value, 1, false)} of revenue`
    : `; ${item.landings} of the 4 earlier landings a usual landing needs`;
}

/** Why a statement of the gross or operating margin is not the figure's start. */
function statedAside(item: ForecastStated, line: ForecastLine): string {
  if (item.refused) return `Not read: ${item.refused} of this company's earlier figures of the kind landed more than 25 points of revenue from its reported margin`;
  if (!item.classInUse) return `Not the start: statements of this kind have not passed the judgement of the set-up (section ${CHANGE_KINDS[item.kind] ? 18 : 17})`;
  if (line.statements.some((other) => other.inUse)) return "Not the start: a more direct statement is";
  return "Not the start";
}

/** What else the company has said of the quarter's gross or operating margin, each with the margin it gives and why it
 * is not the start. */
function AlsoStated({ line }: { line: ForecastLine | undefined }) {
  const others = (line?.statements ?? []).filter((item) => !item.inUse);
  if (!line || !others.length || line.unstable > 0) return null;
  return (
    <div style={{ fontSize: 12.5, margin: "10px 0 0" }} data-forecast-stated>
      <div className="desk-muted" style={{ fontSize: 11.5 }}>Also said by the company, not the start</div>
      {others.map((item) => (
        <p key={item.kind} style={{ margin: "2px 0 0" }} data-forecast-stated-kind={item.kind}>
          {statedSays(item)}{item.refused ? "" : statedLanding(item)}. <span className="desk-muted">{statedAside(item, line)}.</span>
        </p>
      ))}
    </div>
  );
}

/** What the gross or operating margin's record reads: the margin of the quarter before and of the year-ago quarter. A
 * quarter known only from its release holds neither line (section 17), and the record then has no estimate. */
function lineReads(figure: LineKey, live: ForecastLive, before: string, unit: Unit): string {
  const previous = figure === "gross" ? live.previous.grossMargin : live.previous.operatingMargin;
  const yearAgo = lineOf(live, figure)?.yearAgo ?? null;
  const ago = yearAgo !== null ? `; the year-ago quarter: ${unit.level(yearAgo)}` : "";
  if (typeof previous === "number") return `${before}: ${unit.level(previous)} of revenue${ago}`;
  if (live.previous.from === "release") return `${before}. Its release gives no ${LINES[figure].name}: the record waits for its filing${ago}`;
  return "";
}

function StartRow({ figure, part, live, unit }: { figure: FigureKey; part: ForecastFigure; live: ForecastLive; unit: Unit }) {
  const statedKind = isLine(figure) ? STATED_START[part.startKind ?? ""] : undefined;
  const said = statedKind && isLine(figure) ? (lineOf(live, figure)?.statements ?? []).find((item) => item.inUse && item.kind === statedKind) : undefined;
  if (said) {
    const landed = said.landing !== null;
    return (
      <tr data-forecast-start={part.startKind} style={{ cursor: "default" }}>
        <th scope="row">
          Start: {STATED_TITLE[said.kind]}
          <div className="desk-muted" style={{ fontSize: 11.5, fontWeight: 400 }}>
            {landed ? "The margin it gives for the quarter, moved by where this company has usually landed against it" : "The margin it gives for the quarter, as stated"}
          </div>
        </th>
        <td style={SAYS}>{statedSays(said)}{statedLanding(said)}</td>
        <td className="num">{DASH}</td>
        <td className="num">{DASH}</td>
        <td className="num">{unit.level(part.start)}</td>
        <td>
          <StatusLabel status="unknown" label="stated" />
          {landed && <div className="desk-muted" style={{ fontSize: 11.5 }}>the landing is trained</div>}
        </td>
      </tr>
    );
  }
  const guidance = figure === "revenue" ? live.guidance : null;
  const earnedKind = figure === "margin" ? EARNED_START[part.startKind ?? ""] : undefined;
  const earning = earnedKind ? (live.earnings ?? []).find((item) => item.inUse && item.kind === earnedKind) : undefined;
  if (earning) {
    const landed = earning.landing !== null;
    return (
      <tr data-forecast-start={part.startKind} style={{ cursor: "default" }}>
        <th scope="row">
          Start: {EARNED_TITLE[earning.kind]}
          <div className="desk-muted" style={{ fontSize: 11.5, fontWeight: 400 }}>
            {landed ? "The net income it gives, as a share of the revenue estimate's start, moved by where this company has usually landed against it" : "The net income it gives, as a share of the revenue estimate's start, as stated"}
          </div>
        </th>
        <td style={SAYS}>{earningSays(earning)}{earningLanding(earning)}</td>
        <td className="num">{DASH}</td>
        <td className="num">{DASH}</td>
        <td className="num">{unit.level(part.start)}</td>
        <td>
          <StatusLabel status="unknown" label="stated" />
          {landed && <div className="desk-muted" style={{ fontSize: 11.5 }}>the landing is trained</div>}
        </td>
      </tr>
    );
  }
  const kind = figure === "revenue" ? SAID_START[part.startKind ?? ""] : undefined;
  const statement = kind ? (live.statements ?? []).find((item) => item.inUse && item.kind === kind) : undefined;
  if (statement) {
    const landed = statement.landing !== null;
    return (
      <tr data-forecast-start={part.startKind} style={{ cursor: "default" }}>
        <th scope="row">
          Start: {SAID_TITLE[statement.kind]}
          <div className="desk-muted" style={{ fontSize: 11.5, fontWeight: 400 }}>{landed ? "The figure it gives for the quarter, moved by where this company has usually landed against it" : "The figure it gives for the quarter, as stated"}</div>
        </th>
        <td style={SAYS}>{statementSays(statement)}{statementLanding(statement)}</td>
        <td className="num">{DASH}</td>
        <td className="num">{DASH}</td>
        <td className="num">{unit.level(part.start)}</td>
        <td>
          <StatusLabel status="unknown" label="stated" />
          {landed && <div className="desk-muted" style={{ fontSize: 11.5 }}>the landing is trained</div>}
        </td>
      </tr>
    );
  }
  if ((part.startKind === "guidance" || part.startKind === "guidance alone") && guidance) {
    const landed = part.startKind === "guidance" && guidance.landing !== null;
    return (
      <tr data-forecast-start={part.startKind} style={{ cursor: "default" }}>
        <th scope="row">
          Start: the company's guidance
          <div className="desk-muted" style={{ fontSize: 11.5, fontWeight: 400 }}>{landed ? "Its midpoint, moved by where this company has usually landed against it" : "Its midpoint as stated"}</div>
        </th>
        <td style={SAYS}>
          {forecastMoney(guidance.mid)} given {fmtDate(guidance.givenOn, "medium")}
          {landed
            ? `; usual landing ${fmtPct(Math.exp(guidance.landing ?? 0) - 1)} over ${guidance.landings} earlier quarters: ${forecastMoney(guidance.value)}`
            : `; ${guidance.landings} of the 4 earlier landings a usual landing needs`}
        </td>
        <td className="num">{DASH}</td>
        <td className="num">{DASH}</td>
        <td className="num">{unit.level(part.start)}</td>
        <td>
          <StatusLabel status="unknown" label="stated" />
          {landed && <div className="desk-muted" style={{ fontSize: 11.5 }}>the landing is trained</div>}
        </td>
      </tr>
    );
  }
  // what the fit reads: the newest reported quarter's own figure (its growth as that report stated it, its margin)
  const before = `The quarter before, to ${fmtDate(live.previous.end, "medium")}${releasedBefore(live) ? ` (${releasedBefore(live)})` : ""}`;
  if (part.startKind === "quarter before") {
    return (
      <tr data-forecast-start={part.startKind} style={{ cursor: "default" }}>
        <th scope="row">
          Start: the quarter before, carried on
          <div className="desk-muted" style={{ fontSize: 11.5, fontWeight: 400 }}>No record of the company's own: that needs 20 earlier quarters holding the figures it reads{figure === "revenue" ? "" : ", the year-ago quarter's among them"}</div>
        </th>
        <td style={SAYS}>
          {figure === "revenue"
            ? `${before}: ${unit.level(part.start)} on its year-ago quarter, taken for this quarter's growth`
            : `${before}: ${unit.level(part.start)} of revenue, taken for this quarter's`}
          . The figure a reader would write down; where both stand, a company's own record is only a little closer than it.
        </td>
        <td className="num">{DASH}</td>
        <td className="num">{DASH}</td>
        <td className="num">{unit.level(part.start)}</td>
        <td><StatusLabel status="unknown" label="carried on" /></td>
      </tr>
    );
  }
  const carry = figure === "revenue" ? restatement(live) : null;
  const restated = carry !== null && part.start !== null
    ? `The last report restated its own year-ago quarter by ${fmtPct(Math.exp(carry) - 1)}: another perimeter or measure. The record's growth, ${unit.level(part.start - carry)}, is taken on this quarter's year-ago revenue restated the same way: ${forecastMoney(live.revenue.yearAgoRestated)}, where ${forecastMoney(live.revenue.yearAgo)} was filed`
    : "";
  const reads = figure === "revenue" && live.previous.growth !== null
    ? `${before}: ${unit.level(live.previous.growth)} on its year-ago quarter`
    : figure === "margin" && live.previous.margin !== null
      ? `${before}: ${unit.level(live.previous.margin)} of revenue${live.margin.yearAgo !== null ? `; the year-ago quarter: ${unit.level(live.margin.yearAgo)}` : ""}`
      : isLine(figure) ? lineReads(figure, live, before, unit) : "";
  return (
    <tr data-forecast-start={part.startKind ?? "none"} data-forecast-restated={carry !== null ? "" : undefined} style={{ cursor: "default" }}>
      <th scope="row">
        Start: the company's own record
        <div className="desk-muted" style={{ fontSize: 11.5, fontWeight: 400 }}>Fitted on its earlier quarters: {RECORD_OF[figure]}</div>
      </th>
      <td style={SAYS}>
        {part.start !== null ? [reads, restated].filter(Boolean).join(". ")
          : isLine(figure) && live.previous.from === "release" && reads ? `${reads}: no start, no estimate`
            : `Fewer than 20 earlier quarters${figure === "surprise" ? "" : ", and no statement of the company's that is read"}: no start, no estimate`}
      </td>
      <td className="num">{DASH}</td>
      <td className="num">{DASH}</td>
      <td className="num">{unit.level(part.start === null ? null : part.start - (carry ?? 0))}</td>
      <td>{part.start === null ? <span className="desk-muted">{DASH}</span> : <StatusLabel status="ok" label="trained" />}</td>
    </tr>
  );
}

/** Whether the standard holds none of the line for this company's quarters the script reads: no estimate, no
 * statement, no past estimate, no margin of the quarter before or of the year-ago quarter. */
export function withoutLine(script: DeskForecastScript, live: ForecastLive, figure: LineKey): boolean {
  const line = lineOf(live, figure);
  const previous = figure === "gross" ? live.previous.grossMargin : live.previous.operatingMargin;
  return !line || (line.estimate === null && !line.statements.length && line.yearAgo === null && (previous ?? null) === null && live.previous.from !== "release"
    && !(script.history[LINES[figure].history]?.past.length));
}

function BuildTable({ figure, script, live }: { figure: FigureKey; script: DeskForecastScript; live: ForecastLive }) {
  const part = partOf(live, figure);
  if (figure === "margin" && live.margin.unstable > 0) {
    return (
      <div className="desk-empty" data-forecast-unstable>
        No margin estimate: net income stood above the revenue itself in {live.margin.unstable} of this company's last 8 reported quarters, so it is not a share of its revenue. The script gives no margin, net income or EPS {live.margin.beyond === undefined ? "until 8 quarters pass without one" : "while two or more of its last 8 quarters stand so"}.
      </div>
    );
  }
  if (isLine(figure)) {
    const line = lineOf(live, figure);
    const { name, margin } = LINES[figure];
    if (!line || withoutLine(script, live, figure)) {
      return <div className="desk-empty" data-forecast-no-line={figure}>The standard fundamentals hold no {name} of this company's recent quarters: no {margin} is estimated.</div>;
    }
    if (line.unstable > 0) {
      return (
        <div className="desk-empty" data-forecast-unstable={figure}>
          No {margin} estimate: {name} stood beyond the revenue itself in {line.unstable} of this company's last 8 reported quarters, so it is not a share of its revenue.
        </div>
      );
    }
  }
  if (!part) return null;
  // a quarter beyond the revenue that does not stop the figure (section 21): none made from it as an input
  const beyond = figure === "margin" || isLine(figure) ? beyondOf(live, figure) : null;
  const lineName = figure === "margin" ? "net income" : isLine(figure) ? LINES[figure].name : "";
  if (beyond?.input && part.estimate === null) {
    return (
      <div className="desk-empty" data-forecast-beyond={figure}>
        No {isLine(figure) ? LINES[figure].margin : "margin"} estimate: {lineName} stood beyond the revenue itself in {beyond.input}, which the record reads, and no figure is made from such a quarter (set-up ib2, section 21); no statement of the company that the script uses stands for this quarter.
      </div>
    );
  }
  const unit = unitOf(figure, live.surprise.close);
  const money = new Map(script.money.map((row) => [row.key as string, row]));
  // revenue on a restated base: the growth shown is like for like, on the year-ago revenue as the last report restated it
  const carry = figure === "revenue" ? restatement(live) : null;
  const level = part.estimate === null ? null : part.estimate - (carry ?? 0);
  const result = figure === "revenue"
    ? carry !== null
      ? `${unit.level(level)} on the year-ago quarter as restated (${forecastMoney(live.revenue.yearAgoRestated)}): ${forecastMoney(live.revenue.value)}`
      : `${unit.level(part.estimate)} on the year-ago quarter: ${forecastMoney(live.revenue.value)}`
    : figure === "margin"
      ? `${unit.level(part.estimate)} of revenue: net income ${forecastMoney(live.netIncome)}`
      : isLine(figure)
        ? `${unit.level(part.estimate)} of revenue: ${LINES[figure].name} ${forecastMoney(live[LINES[figure].dollars])}`
      : live.surprise.eps !== null
        ? `${unit.level(part.estimate)} to the analysts' ${perShare(live.analysts?.eps)}: ${perShare(live.surprise.eps)}`
        : `${unit.level(part.estimate)}; the analysts' figure stands as it is`;
  return (
    <div className="desk-table-wrap">
      <table className="desk-table" style={{ fontSize: 12.5 }} data-forecast-build={figure}>
        <thead>
          <tr>
            <th scope="col">Part</th>
            <th scope="col">What it says now</th>
            <th scope="col" className="num" title="What the inputs add to the record at full strength">Call</th>
            <th scope="col" className="num" title="The share of earlier calls of this kind that came true on this company, between 0 and 1">Weight</th>
            <th scope="col" className="num">Adds</th>
            <th scope="col">Where the weight comes from</th>
          </tr>
        </thead>
        <tbody>
          <StartRow figure={figure} part={part} live={live} unit={unit} />
          {part.calls.map((call) => (
            <tr key={call.key} data-forecast-call={call.key} className={call.basis === "trained" && call.moves ? undefined : "desk-ink-2"} style={{ cursor: "default" }}>
              <th scope="row" style={{ fontWeight: call.basis === "trained" ? undefined : 400 }}>
                {FORECAST_CALLS[call.key].label}
                <div className="desk-muted" style={{ fontSize: 11.5, fontWeight: 400 }}>{FORECAST_CALLS[call.key].what}</div>
              </th>
              <td style={SAYS}>
                {call.key === "measures" && !script.measures.length ? "This company is in none of the books of outside measures" : readingText(call, figure, unit, money.get(call.key), script.measures)}
                {call.value === null && call.reading !== null && call.fitQuarters < 20 && <div className="desk-muted" style={{ fontSize: 11.5 }}>{call.fitQuarters} of the 20 earlier quarters a call needs</div>}
              </td>
              <td className="num">{unit.move(call.value)}</td>
              <td className="num">{call.basis === "trained" ? fmtNum(call.weight, 2) : DASH}</td>
              <td className="num">{call.basis === "trained" ? unit.move(call.moves) : DASH}</td>
              <td>{call.key === "measures" && !script.measures.length ? <span className="desk-muted">{DASH}</span> : <BasisCell call={call} />}</td>
            </tr>
          ))}
          <tr data-forecast-estimate style={{ cursor: "default" }}>
            <th scope="row">Estimate</th>
            <td colSpan={3} style={SAYS}><strong>{part.estimate === null ? "No estimate" : result}</strong></td>
            <td className="num"><strong>{unit.level(level)}</strong></td>
            <td />
          </tr>
        </tbody>
      </table>
      {beyond && (
        <p className="desk-muted" style={{ fontSize: 11.5, margin: "6px 0 0" }} data-forecast-beyond-note={figure}>
          {lineName.charAt(0).toUpperCase() + lineName.slice(1)} stood beyond the revenue itself in {beyond.count} of this company's last 8 reported quarters: the record leaves {beyond.count === 1 ? "that quarter" : "those quarters"} out{beyond.input ? `, and ${beyond.input} is not read as its input` : ""} (set-up ib2, section 21).
        </p>
      )}
    </div>
  );
}

function known(measure: ForecastMeasure): string {
  if (!measure.known) return DASH;
  if (measure.known.unit === "count") return measure.known.have ? "published" : "not yet published";
  return `${measure.known.have} of ${measure.known.of} ${measure.known.unit}`;
}

function measureReading(measure: ForecastMeasure): string {
  if (measure.reading === null) return DASH;
  return measure.form === "diff" ? `${sign(measure.reading)}${fmtNum(Math.abs(measure.reading), 2)} points` : fmtPct(Math.exp(measure.reading) - 1);
}

function MeasuresTable({ script }: { script: DeskForecastScript }) {
  if (!script.measures.length) return null;
  return (
    <>
      <h3 style={{ fontSize: 13.5, margin: "18px 0 6px" }}>Outside measures of this business: {script.book}</h3>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-forecast-measures>
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Acts on</th>
              <th scope="col">Source</th>
              <th scope="col" className="num" title="Days from the end of a period to the day the measure can be used (median)">Usable after</th>
              <th scope="col">Of the quarter so far</th>
              <th scope="col" className="num" title="Against the same period a year earlier">Reading</th>
              <th scope="col" title="The measure alone on top of the record: skill is the share of the record's miss it removed">Alone on this company</th>
            </tr>
          </thead>
          <tbody>
            {script.measures.map((measure) => (
              <tr key={measure.key} style={{ cursor: "default" }}>
                <th scope="row">
                  {measure.label}
                  <div className="desk-muted" style={{ fontSize: 11.5, fontWeight: 400 }}>{measure.why}</div>
                </th>
                <td>{measure.acts}</td>
                <td className="desk-ink-2">{measure.source}</td>
                <td className="num">{measure.lagDays === null ? DASH : measure.lagDays <= 1 ? "the next day" : `${measure.lagDays} days`}</td>
                <td>{known(measure)}</td>
                <td className="num">{measureReading(measure)}</td>
                <td>{measure.alone ? `skill ${fmtPct(measure.alone.skill, 0)}, closer in ${share(measure.alone.closer)} of ${measure.alone.quarters} quarters` : "fewer than 20 earlier quarters"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {script.leftOut.map((item) => (
        <p key={item.label} className="desk-muted" style={{ fontSize: 12, margin: "6px 0 0" }} data-forecast-left-out>Left out: {item.label}. {item.why}</p>
      ))}
    </>
  );
}

function recordSentence(figure: FigureKey, record: ForecastRecord & { verdict: string }, unit: Unit): string {
  const what = figure === "revenue" ? "missed the reported revenue" : "missed";
  // the start has a miss of its own on the quarters that began from what the company said
  const told = record.guided + (record.stated ?? 0) > 0;
  const base = `${record.quarters} quarters since ${fmtDate(record.from, "medium")}: the record ${what} by ${unit.miss(record.missRecord)} on average, ${told ? `the start by ${unit.miss(record.missStart)}, ` : ""}the script by ${unit.miss(record.missScript)}; half of the script's misses were within ${unit.miss(record.medianScript)}.`;
  const capped = record.capped ? ` ${record.capped} ${record.capped === 1 ? "quarter" : "quarters"} landed beyond the most a quarter counts (${figure === "revenue" ? "0.40 in log, about a half more or a third less: a merger, a spin-off or the like" : "25 pts: a one-off item"}).` : "";
  const closer = record.differing && record.closer !== null ? ` The script was closer than the record in ${share(record.closer)} of the ${record.differing} quarters where they differ.` : " The script has not differed from the record yet.";
  return `${base}${capped}${closer} In a word: ${record.verdict}.`;
}

/** A past quarter's start when it was not the record: what it was made from, and the mark beside its figure
 * (g: guidance of the quarter in dollars; s: another statement of the company's, for the margin a statement of EPS). */
const TOLD_START: Record<string, { title: string; mark: string }> = {
  guidance: { title: "Guidance times the usual landing", mark: "g" },
  "guidance alone": { title: "The guidance midpoint as stated", mark: "g" },
  "quarter growth": { title: "The growth stated for the quarter, times the usual landing", mark: "s" },
  "quarter growth alone": { title: "The growth stated for the quarter, as stated", mark: "s" },
  year: { title: "The revenue stated for the year less the quarters reported, times the usual landing", mark: "s" },
  "year alone": { title: "The revenue stated for the year less the quarters reported, as stated", mark: "s" },
  "year growth": { title: "The growth stated for the year less the quarters reported, times the usual landing", mark: "s" },
  "year growth alone": { title: "The growth stated for the year less the quarters reported, as stated", mark: "s" },
  eps: { title: "The EPS stated for the quarter on the share count, with the usual landing", mark: "s" },
  "eps alone": { title: "The EPS stated for the quarter on the share count, as stated", mark: "s" },
  "year eps": { title: "The EPS stated for the year less what its quarters reported earned, with the usual landing", mark: "s" },
  "year eps alone": { title: "The EPS stated for the year less what its quarters reported earned, as stated", mark: "s" },
  "own eps": { title: "The EPS stated for the quarter on the company's own basis, with the usual landing", mark: "s" },
  "own eps alone": { title: "The EPS stated for the quarter on the company's own basis, as stated", mark: "s" },
  "quarter before": { title: "The quarter before's figure, carried on (no record of the company's own)", mark: "c" },
  ...Object.fromEntries(Object.entries(STATED_START).map(([kind, of]) => [kind, {
    title: `${STATED_TITLE[of].replace(/^the /, "The ")}, ${kind.endsWith(" alone") ? "as stated" : "with the usual landing"}`, mark: "s",
  }])),
};

/** Without a record of its own (fewer than 20 earlier quarters) a company's estimates start from what it said, or
 * from the quarter before carried on (set-up ib2, section 20): how far the ones on the page landed, each counted at
 * most 0.40 (revenue) or 25 points of revenue (the margin) as everywhere. */
function toldSentence(figure: FigureKey, past: ForecastPast[], unit: Unit): string {
  const most = figure === "revenue" ? 0.4 : 0.25;
  const misses = past.filter((row) => row.estimate !== null && row.actual !== null).map((row) => Math.min(Math.abs((row.actual as number) - (row.estimate as number)), most));
  const mean = misses.reduce((sum, value) => sum + value, 0) / misses.length;
  const kinds = new Set(past.filter((row) => row.estimate !== null && row.actual !== null).map((row) => (row.startKind === "quarter before" ? "carried" : "said")));
  const from = kinds.has("carried") && kinds.has("said") ? "what the company said or from the quarter before carried on" : kinds.has("carried") ? "the quarter before carried on" : "what the company said";
  return `No record of its own yet: that needs 20 earlier quarters of this company. Its last ${misses.length} ${misses.length === 1 ? "estimate" : "estimates"} started from ${from} and missed the reported ${figure === "revenue" ? "revenue" : "margin"} by ${unit.miss(mean)} on average.`;
}

function RecordBlock({ figure, script, close }: { figure: FigureKey; script: DeskForecastScript; close: number | null }) {
  const unit = unitOf(figure, close);
  if (figure === "surprise") {
    const record = script.consensus.record;
    if (!record) return <p className="desk-muted" style={{ fontSize: 12.5, margin: "14px 0 0" }}>No record against the analysts: the consensus history holds too few releases of this company.</p>;
    return (
      <>
        <h3 style={{ fontSize: 13.5, margin: "18px 0 6px" }}>This company's record against the analysts</h3>
        <p style={{ fontSize: 12.5, margin: "0 0 8px" }} data-forecast-record="surprise">
          {record.releases} releases since {fmtDate(record.from, "medium")}, {share(record.above)} of them above the consensus. The consensus missed by {unit.miss(record.missConsensus)} on average, the script by {unit.miss(record.missScript)}. The script was closer than the consensus in {share(record.closerThanConsensus)} of the releases{record.closerThanConsensus >= 0.55 && record.releases >= 12 ? "" : ": not enough to move the analysts' figure"}.
        </p>
        <div className="desk-table-wrap">
          <table className="desk-table" style={{ fontSize: 12.5 }} data-forecast-past="surprise">
            <thead>
              <tr><th scope="col">Quarter to</th><th scope="col">Reported</th><th scope="col" className="num">Analysts</th><th scope="col" className="num">Script</th><th scope="col" className="num">Actual</th><th scope="col">Closer</th></tr>
            </thead>
            <tbody>
              {[...script.consensus.past].reverse().map((row) => {
                const ours = row.script !== null && row.actual !== null ? Math.abs(row.script - row.actual) : null;
                const theirs = row.analysts !== null && row.actual !== null ? Math.abs(row.analysts - row.actual) : null;
                return (
                  <tr key={row.end} style={{ cursor: "default" }}>
                    <td>{fmtDate(row.end, "medium")}</td>
                    <td className="desk-ink-2">{fmtDate(row.reported, "medium")}</td>
                    <td className="num">{perShare(row.analysts)}</td>
                    <td className="num">{perShare(row.script)}</td>
                    <td className="num">{perShare(row.actual)}</td>
                    <td>{ours === null || theirs === null ? DASH : ours < theirs ? "script" : ours > theirs ? "analysts" : "the same"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </>
    );
  }
  const history: ForecastHistory | undefined = figure === "revenue" ? script.history.rev : isLine(figure) ? script.history[LINES[figure].history] : script.history.mar;
  if (!history) return null;
  // a company too young for a record still has estimates where it said what the quarter or the year would be
  const told = !history.record && history.past.some((row) => row.estimate !== null && row.actual !== null);
  if (!history.record && !told) return <p className="desk-muted" style={{ fontSize: 12.5, margin: "14px 0 0" }}>No record yet: an estimate needs 20 earlier quarters of this company.</p>;
  // the letters beside a start that was not the record, spelled out under the table for the ones it shows
  const marks = new Set(history.past.map((row) => TOLD_START[row.startKind ?? ""]?.mark));
  const legend = [
    marks.has("g") ? "g: the start was the company's guidance of the quarter" : "",
    !marks.has("s") ? ""
      : figure === "margin" ? "s: the start was the EPS the company stated (the quarter's, the year's less what its quarters reported earned, or the quarter's on its own basis)"
        : isLine(figure) ? `s: the start was what the company stated of its ${LINES[figure].margin} (the quarter's, the year's less what its quarters reported, or the quarter's on its own basis)`
          : "s: the start was another statement of the company's (the quarter's growth, or the year less its quarters reported)",
    marks.has("c") ? "c: no record of the company's own yet, the start was the quarter before's figure carried on" : "",
  ].filter(Boolean).join("; ");
  const lineRecord: ForecastLineRecord | null | undefined = isLine(figure) ? script[LINES[figure].dollars] : undefined;
  const missed = (value: number) => forecastPoints(value).replace("+", "");
  return (
    <>
      <h3 style={{ fontSize: 13.5, margin: "18px 0 6px" }}>This company's record on the eve of its reports</h3>
      <p style={{ fontSize: 12.5, margin: "0 0 8px" }} data-forecast-record={figure}>
        {history.record ? recordSentence(figure, history.record, unit) : toldSentence(figure, history.past, unit)}
        {figure === "margin" && script.net ? ` Net income, as the margin estimate on the revenue estimate, missed by ${missed(script.net.missScript)} of revenue (the record: ${missed(script.net.missRecord)}).` : ""}
        {isLine(figure) && lineRecord ? ` ${LINES[figure].name.replace(/^./, (c) => c.toUpperCase())}, as the margin estimate on the revenue estimate, missed by ${missed(lineRecord.missScript)} of revenue (the record: ${missed(lineRecord.missRecord)}).` : ""}
      </p>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }} data-forecast-past={figure}>
          <thead>
            <tr><th scope="col">Quarter to</th><th scope="col">Reported</th><th scope="col" className="num">Record</th><th scope="col" className="num">Start</th><th scope="col" className="num">Script</th><th scope="col" className="num">Actual</th><th scope="col" className="num">Script's miss</th></tr>
          </thead>
          <tbody>
            {[...history.past].reverse().map((row) => {
              const told = TOLD_START[row.startKind ?? ""];
              // revenue in dollars: each estimate turned back with the year-ago revenue as it stood on the eve
              const dollars = figure === "revenue" && row.revenue !== undefined && row.revenueEstimate !== undefined;
              return (
                <tr key={row.end} style={{ cursor: "default" }}>
                  <td>{fmtDate(row.end, "medium")}</td>
                  <td className="desk-ink-2">{fmtDate(row.reported, "medium")}</td>
                  <td className="num">{dollars ? forecastMoney(row.revenueRecord) : unit.level(row.record)}</td>
                  <td className="num" title={told?.title ?? "The record"}>{dollars ? forecastMoney(row.revenueStart) : unit.level(row.start)}{told ? ` ${told.mark}` : ""}</td>
                  <td className="num">{dollars ? forecastMoney(row.revenueEstimate) : unit.level(row.estimate)}</td>
                  <td className="num"><strong>{dollars ? forecastMoney(row.revenue) : unit.level(row.actual)}</strong></td>
                  <td className="num">{row.estimate === null || row.actual === null ? DASH : unit.miss(Math.abs(row.actual - row.estimate))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {legend && <p className="desk-muted" style={{ fontSize: 11.5, margin: "6px 0 0" }} data-forecast-marks>{legend}.</p>}
    </>
  );
}

/** Said where the script's revenue stands far from the analysts' figure: what such a gap usually is. */
function ApartNote({ live }: { live: ForecastLive }) {
  const { apart, farFromAnalysts } = live.revenue;
  if (!farFromAnalysts || apart === null) return null;
  return (
    <p style={{ fontSize: 12.5, margin: "10px 0 0", display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }} data-forecast-apart>
      <StatusLabel status="warning" label="Far from the analysts" />
      <span>
        The script's revenue stands {fmtPct(Math.abs(Math.exp(apart) - 1), 0, false)} {apart > 0 ? "above" : "below"} the analysts' figure. A gap this wide usually comes from a merger, a spin-off or another measure of revenue, none of which the script can know{live.revenue.startKind === "record" || live.revenue.startKind === null ? ": it reads the company's own earlier quarters, and the company has said nothing of this quarter that the script reads" : live.revenue.startKind === "quarter before" ? ": it carries the quarter before's growth on, and the company has said nothing of this quarter that the script reads" : ""}.
      </span>
    </p>
  );
}

/** Where the quarter before is known from its release while its filing is awaited (set-up ib2, section 16.2): the
 * release's date and figures; null when it is filed. */
export function releasedBefore(live: ForecastLive): string | null {
  const previous = live.previous;
  if (previous.from !== "release") return null;
  const figures = [`revenue ${forecastMoney(previous.revenue)}`, typeof previous.netIncome === "number" ? `net income ${forecastMoney(previous.netIncome)}` : null,
    typeof previous.eps === "number" ? `diluted EPS ${perShare(previous.eps)}` : null].filter(Boolean).join(", ");
  return `from its release of ${fmtDate(previous.published?.slice(0, 10), "medium")}: ${figures}; its 10-Q or 10-K is not in the standard yet`;
}

export function stageText(live: ForecastLive): string {
  const { target } = live;
  if (target.stage === "reported, figures awaited") return `Reported ${fmtDate(target.released?.slice(0, 10), "medium")}: the estimate is the one made before that day, the figures are awaited from the filing`;
  const report = target.report ? `; report ${target.reportBasis === "announced" ? "announced for" : "expected about"} ${fmtDate(target.report, "medium")}` : "";
  const before = live.previous.from === "release" ? `; the quarter before is taken from its release of ${fmtDate(live.previous.published?.slice(0, 10), "medium")}` : "";
  return `${target.stage === "in the quarter" ? "In the quarter: read from what is public so far" : "The quarter is over, not reported"}${report}${before}`;
}

/** A tile's note for gross profit or operating income: why there is no estimate, or the year-ago quarter's margin. */
export function lineNote(script: DeskForecastScript, live: ForecastLive, figure: LineKey): string {
  const line = lineOf(live, figure);
  const { name } = LINES[figure];
  if (!line || withoutLine(script, live, figure)) return `The standard holds no ${name} of this company`;
  if (line.unstable > 0) return `No estimate: ${name} stood beyond the revenue itself in ${line.unstable} of the last 8 quarters`;
  const beyond = beyondOf(live, figure);
  if (line.estimate === null && beyond?.input) return `No estimate: ${name} stood beyond the revenue itself in ${beyond.input}`;
  if (line.estimate === null && live.previous.from === "release") return "No estimate: the quarter before is known from its release, which gives no such line";
  return `Year-ago quarter: ${fmtPct(line.yearAgo, 1, false)}`;
}

function Tiles({ script, live }: { script: DeskForecastScript; live: ForecastLive }) {
  const analysts = live.analysts;
  const carry = restatement(live);
  const growth = live.revenue.estimate === null ? null : Math.exp(live.revenue.estimate - (carry ?? 0)) - 1;
  const beyond = beyondOf(live, "margin");
  const unstable = live.margin.unstable > 0
    ? `No estimate: net income stood above the revenue itself in ${live.margin.unstable} of the last 8 quarters`
    : live.margin.estimate === null && beyond?.input ? `No estimate: net income stood above the revenue itself in ${beyond.input}` : null;
  // a build before section 17 holds no gross or operating margin: the four tiles it had
  const lines = live.grossMargin !== undefined && live.operatingMargin !== undefined;
  const lineTile = (figure: LineKey, label: string) => {
    const estimate = lineOf(live, figure)?.estimate ?? null;
    return <Kpi label={label} value={forecastMoney(live[LINES[figure].dollars])} delta={estimate === null ? undefined : `${fmtPct(estimate, 1, false)} of revenue`} note={lineNote(script, live, figure)} />;
  };
  return (
    <div className={lines ? "desk-kpis" : "desk-kpis four"} data-forecast-tiles>
      <Kpi label="Next quarter, to" value={fmtDate(live.target.end, "medium")} note={stageText(live)} />
      <Kpi
        label="Revenue"
        value={forecastMoney(live.revenue.value)}
        delta={growth === null ? undefined : `${fmtPct(growth)} on the year-ago quarter${carry !== null ? " as restated" : ""}`}
        note={analysts?.revenue ? `Analysts: ${forecastMoney(analysts.revenue)}${analysts.revenueAnalysts ? ` (${analysts.revenueAnalysts})` : ""}` : "No analysts' figure for this quarter"}
      />
      {lines && lineTile("gross", "Gross profit")}
      {lines && lineTile("operating", "Operating income")}
      <Kpi label="Net income to common" value={forecastMoney(live.netIncome)} delta={live.margin.estimate === null ? undefined : `${fmtPct(live.margin.estimate, 1, false)} of revenue`} note={unstable ?? `Year-ago quarter: ${fmtPct(live.margin.yearAgo, 1, false)}`} />
      <Kpi
        label="Diluted EPS, as reported"
        value={perShare(live.eps)}
        delta={epsCount(live) ?? undefined}
        note={analysts?.eps !== null && analysts?.eps !== undefined
          ? `Analysts, on their own basis: ${perShare(analysts.eps)}${analysts.analysts ? ` (${analysts.analysts})` : ""}${live.surprise.eps !== null ? `; the script on that basis ${perShare(live.surprise.eps)}` : ""}`
          : "No analysts' figure for this quarter"}
      />
    </div>
  );
}

/** The figures the card can show: the gross and operating margin only from a build that holds them (section 17). */
export function figureOptions(live: ForecastLive): { value: FigureKey; label: string }[] {
  const lines = live.grossMargin !== undefined && live.operatingMargin !== undefined;
  return [
    { value: "revenue", label: "Revenue" },
    ...(lines ? [{ value: "gross" as const, label: "Gross margin" }, { value: "operating" as const, label: "Operating margin" }] : []),
    { value: "margin", label: "Net margin" },
    { value: "surprise", label: "EPS against the analysts" },
  ];
}

export function CompanyForecastScript({ cik }: { cik: number }) {
  const { isAdmin } = useDesk();
  const [figure, setFigure] = useState<FigureKey>("revenue");
  const query = trpc.desk.companyForecastScript.useQuery({ cik }, { enabled: isAdmin && cik > 0, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  if (!isAdmin) return null;
  const script = query.data;
  // a figure the build does not hold (a margin of section 17 on an older build) shows revenue
  const shown: FigureKey = script?.live && figureOptions(script.live).some((option) => option.value === figure) ? figure : "revenue";
  return (
    <div id="forecast-script" className="desk-span-12" style={{ scrollMarginTop: 72 }}>
      <Card
        title="Forecast script"
        subtitle={script
          ? `What is expected to move the next quarter's figures and the weight each part carries · ${script.quarters} reported quarters since ${fmtDate(script.firstQuarter, "medium")} · read ${fmtDate(script.asOf, "medium")}`
          : "What is expected to move the next quarter's figures and the weight each part carries"}
        action={script?.live ? <Segmented<FigureKey> label="Figure" options={figureOptions(script.live)} value={shown} onChange={setFigure} /> : undefined}
      >
        {query.isLoading ? (
          <Shimmer height={260} />
        ) : query.error ? (
          <div className="desk-empty">The forecast script could not be loaded: {query.error.message}</div>
        ) : !script ? (
          <div className="desk-empty">No forecast script for this company: the D: drive is not mounted, the build is missing, or the company has no standard fundamentals.</div>
        ) : !script.live ? (
          <div className="desk-empty" data-forecast-script>No target quarter: the standard fundamentals lack the newest quarter or the year-ago quarter of the next one ({script.quarters} quarters to {fmtDate(script.lastQuarter, "medium")}).</div>
        ) : (
          <div data-forecast-script>
            <Tiles script={script} live={script.live} />
            <ApartNote live={script.live} />
            <BuildTable figure={shown} script={script} live={script.live} />
            {shown === "revenue" && <AlsoSaid live={script.live} />}
            {isLine(shown) && <AlsoStated line={lineOf(script.live, shown)} />}
            {shown === "margin" && <AlsoEarned live={script.live} />}
            {shown !== "surprise" && !(isLine(shown) && withoutLine(script, script.live, shown)) && <MeasuresTable script={script} />}
            <RecordBlock figure={shown} script={script} close={script.live.surprise.close} />
            <p className="desk-muted" style={{ fontSize: 12, margin: "12px 0 0" }}>
              Every estimate is made from what was public before its day. Trained: fitted on this company's own earlier quarters; a call is weighed only after 8 earlier calls whose record stands apart from chance (t of 2 or more), and the calls that pass are weighed together so that two saying the same thing count once. Stated: a figure the company or the analysts published. On trial: shown with its reading, without weight. Revenue is estimated as growth over the year-ago quarter as it stood on the day, turned into dollars and held against the reported figure; gross profit, operating income and net income are each a share of revenue, starting from what the company stated where a kind of its statements has earned its place and from the record of its own margins elsewhere; the reported EPS is that net income over the newest share count, on another basis than the analysts' figure. Set-up ib2, as amended after its first run.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
