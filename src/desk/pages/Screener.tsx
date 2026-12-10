import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ArrowDown, ArrowUp, Download, X } from "lucide-react";
import { DEBT_RATING_BANDS, DESK_REFERENCE_SCREENS, type DeskAnalysis, type DeskAnalysisRow, type DeskDebtSummaryRow, type DeskReferenceScreenKey, type DeskScreenCompany } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { trpc } from "@/providers/trpc";
import { BETA_ABOUT, VOLATILITY_ABOUT } from "../beta";
import { Sparkline } from "../charts/Sparkline";
import { Card, CompanyLink, Delta, Notice, RangeBar, Segmented, Shimmer } from "../components";
import { FLAG_LABEL, flagTestDetail, flagTestText, flagTestVerdict, inSentence, ordinal, rankText } from "../company-profile";
import { useDocumentTitle } from "../context";
import { deskCompanies, INDEX_FILTERS, nextReportBasis, nextReportDate, useDeskSnapshot, useIndexFilter } from "../data";
import { distributedShare, distributedWhy } from "../distributed";
import { IndexFilter } from "../IndexFilter";
import { DevNotes } from "../DevNotes";
import { burdenText, ratingLetters, signedDollars } from "../debt";
import { economicsText } from "../economics";
import { fmtCap, fmtDate, fmtNum, fmtPct, fmtPrice } from "../format";
import { eps, FROM_SCHWAB, ownEps, pe, schwabEps, schwabPe } from "../per-share";
import { REFERENCE_SCREENS } from "../reference-screens";
import { canonicalSearch, filterParam, formatBound, parseBound, parseFilters, passes, readSavedScreens, SAVED_SCREENS_KEY, saveScreen, type FilterUnit, type SavedScreen, type ScreenFilter } from "../screen-filters";

type View = "performance" | "fundamentals" | "analysis";
/** values: the figures as they are; sector: each figure with its place among the companies of the same sector. */
type Figures = "values" | "sector";
/** A company of the market snapshot with its rows of the fundamentals file and of the analysis file (null until the file is read, or without one). */
type Row = DeskCompany & { screen: DeskScreenCompany | null; analysis: DeskAnalysisRow | null; credit: DeskDebtSummaryRow | null };

interface Column {
  key: string;
  label: string;
  /** What the column is, for the header's hover text. */
  hint?: string;
  views: View[];
  numeric: boolean;
  value: (company: Row) => number | string | null;
  render: (company: Row) => React.ReactNode;
  csv?: (company: Row) => string;
}

const ALL: View[] = ["performance", "fundamentals", "analysis"];
const ANALYSIS: View[] = ["analysis"];
const ret = (key: keyof DeskCompany["returns"], label: string, digits = 1): Column => ({
  key,
  label,
  views: ["performance"],
  numeric: true,
  value: (company) => company.returns[key],
  render: (company) => <Delta value={company.returns[key]} digits={digits} />,
  csv: (company) => (company.returns[key] === null ? "" : String(company.returns[key])),
});

const ratio = (part: number | null | undefined, whole: number | null | undefined): number | null => (part === null || part === undefined || !whole || whole <= 0 ? null : part / whole);
const growth = (row: Row): number | null => { const now = ratio(row.screen?.revenue, row.screen?.revenueYearAgo); return now === null ? null : now - 1; };
const netMargin = (row: Row): number | null => ratio(row.screen?.netIncome, row.screen?.revenue);
const fcfMargin = (row: Row): number | null => ratio(row.screen?.freeCashFlow, row.screen?.revenue);
// total debt of the last quarter over the four quarters' operating income; none without operating income above zero
const leverage = (row: Row): number | null => (row.screen?.debt == null ? null : ratio(row.screen.debt, row.screen.operatingIncome));
const plain = (value: number | null) => (value === null ? "" : String(Math.round(value * 1e6) / 1e6));
const none = <span className="desk-muted">—</span>;
const share = (value: number | null) => (value === null ? none : <span className={value < 0 ? "desk-down" : undefined}>{fmtPct(value, 1, false)}</span>);
/** A rate of the analysis view as its card writes it (a ratio on a base near zero says "over 1,000%"). */
const rate = (value: number | null | undefined) => (value === null || value === undefined ? none : <span className={value < 0 ? "desk-down" : undefined}>{economicsText("pct", value)}</span>);
/** "5 of 7": the lines that pass of the lines read; muted where the set has more lines than were read. */
const passed = (count: { passed: number; read: number } | null | undefined, whole: number, title?: string) =>
  (count ? <span className={count.read < whole ? "desk-muted" : undefined} title={title ?? (count.read < whole ? `${whole - count.read} of ${whole} not read` : undefined)}>{count.passed} of {count.read}</span> : none);
const multiple = (value: number | null | undefined) => (value === null || value === undefined ? none : `${fmtNum(value, value >= 100 ? 0 : 1)}×`);
/** The estimated rating's place, 15 for AAA down to 1 for D: the order of the column's sort. */
const RATING_ORDER = DEBT_RATING_BANDS.large.map(([, rating]) => rating);
const ratingPlace = (row: Row): number | null => (row.credit?.rating ? RATING_ORDER.length - RATING_ORDER.indexOf(row.credit.rating) : null);
const quarterLabel = (end: string) => new Date(`${end}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

const COLUMNS: Column[] = [
  { key: "close", label: "Price", views: ALL, numeric: true, value: (c) => c.close, render: (c) => fmtPrice(c.close), csv: (c) => String(c.close) },
  ret("d1", "1D", 2),
  ret("w1", "1W"),
  ret("m1", "1M"),
  ret("ytd", "YTD"),
  ret("y1", "1Y"),
  { key: "momentum12m1", label: "12−1M", hint: "Return from a year ago to a month ago", views: ["performance"], numeric: true, value: (c) => c.momentum12m1 ?? null, render: (c) => <Delta value={c.momentum12m1 ?? null} digits={0} />, csv: (c) => String(c.momentum12m1 ?? "") },
  { key: "marketCap", label: "Market value", views: ALL, numeric: true, value: (c) => c.marketCap, render: (c) => fmtCap(c.marketCap), csv: (c) => String(c.marketCap ?? "") },
  {
    key: "pe", label: "P/E", hint: "Price / diluted earnings per share of the last four quarters", views: ["fundamentals"], numeric: true, value: pe,
    render: (c) => {
      const own = ownEps(c);
      if (c.screen?.distributed) return <span className="desk-muted" title={`No P/E: ${distributedWhy(c.screen.distributed)}`}>—</span>;
      if (own !== null) return own > 0 ? fmtNum(pe(c), 1) : <span className="desk-muted" title="A loss over the last four quarters">—</span>;
      return schwabPe(c) === null ? none : <span className="desk-muted" title={FROM_SCHWAB}>{fmtNum(schwabPe(c), 1)}</span>;
    },
    csv: (c) => plain(pe(c)),
  },
  {
    key: "eps", label: "EPS", hint: "Diluted earnings per share of the last four reported quarters, on today's share basis", views: ["fundamentals"], numeric: true, value: eps,
    render: (c) => {
      const own = ownEps(c);
      if (own === null) return schwabEps(c) === null ? none : <span className="desk-muted" title={FROM_SCHWAB}>{fmtNum(schwabEps(c), 2)}</span>;
      return <span className={own < 0 ? "desk-down" : undefined} title={c.screen?.epsHow === "last_shares" ? "Net income of the four quarters / the last quarter's diluted shares: the filings data lacks one quarter's share count" : undefined}>{fmtNum(own, 2)}</span>;
    },
    csv: (c) => plain(eps(c)),
  },
  { key: "revenue", label: "Revenue", hint: "Revenue of the last four reported quarters", views: ["fundamentals"], numeric: true, value: (c) => c.screen?.revenue ?? null, render: (c) => fmtCap(c.screen?.revenue), csv: (c) => plain(c.screen?.revenue ?? null) },
  { key: "revenueGrowth", label: "Growth", hint: "Revenue of the last four quarters against the four before them", views: ["fundamentals"], numeric: true, value: growth, render: (c) => <Delta value={growth(c)} digits={1} />, csv: (c) => plain(growth(c)) },
  { key: "netMargin", label: "Net margin", hint: "Net income to common stockholders / revenue, last four quarters", views: ["fundamentals"], numeric: true, value: netMargin, render: (c) => share(netMargin(c)), csv: (c) => plain(netMargin(c)) },
  { key: "fcfMargin", label: "FCF margin", hint: "Free cash flow (cash from operations less capital spending) / revenue, last four quarters", views: ["fundamentals"], numeric: true, value: fcfMargin, render: (c) => share(fcfMargin(c)), csv: (c) => plain(fcfMargin(c)) },
  {
    key: "leverage", label: "Debt / OI", hint: "Total debt of the last reported quarter / operating income of the last four quarters; blank without operating income above zero, or where the standard fundamentals read no long-term debt beside the short-term debt", views: ["fundamentals"], numeric: true, value: leverage,
    render: (c) => { const value = leverage(c); return value === null ? none : `${fmtNum(value, value >= 100 ? 0 : 1)}×`; }, csv: (c) => plain(leverage(c)),
  },
  { key: "dividendYield", label: "Yield", hint: "Cash dividends a share with ex-dates in the last twelve months, over the last close", views: ["fundamentals"], numeric: true, value: (c) => c.dividendYield, render: (c) => (c.dividendYield ? fmtPct(c.dividendYield, 2, false) : "—"), csv: (c) => String(c.dividendYield ?? "") },
  // the standard prices' figure (as traded), else the snapshot's from the stored closes (the Russell companies outside the S&P 500)
  { key: "dollarVolume", label: "Volume", hint: "Mean dollars traded a day over the last three months", views: ["fundamentals"], numeric: true, value: (c) => c.screen?.dollarVolume ?? c.dollarVolume ?? null, render: (c) => fmtCap(c.screen?.dollarVolume ?? c.dollarVolume), csv: (c) => plain(c.screen?.dollarVolume ?? c.dollarVolume ?? null) },
  { key: "beta", label: "Beta", hint: BETA_ABOUT, views: ["performance"], numeric: true, value: (c) => c.beta, render: (c) => fmtNum(c.beta, 2), csv: (c) => String(c.beta ?? "") },
  { key: "vol20", label: "Volatility", hint: VOLATILITY_ABOUT, views: ["performance"], numeric: true, value: (c) => c.vol20, render: (c) => fmtPct(c.vol20, 0, false), csv: (c) => String(c.vol20 ?? "") },
  {
    key: "pos52",
    label: "52-week range",
    views: ["performance"],
    numeric: true,
    value: (c) => (c.high52 !== null && c.low52 !== null && c.high52 > c.low52 ? (c.close - c.low52) / (c.high52 - c.low52) : null),
    render: (c) => <div style={{ width: 120 }}><RangeBar low={c.low52} high={c.high52} value={c.close} /></div>,
    csv: (c) => `${c.low52 ?? ""}-${c.high52 ?? ""}`,
  },
  { key: "trend", label: "3 months", views: ["performance"], numeric: false, value: () => null, render: (c) => <Sparkline values={c.spark} width={96} height={26} /> },
  {
    key: "flags", label: "Red flags", hint: "Warning signs raised, of the five the company page's Red flags card reads: manipulation score, growth in net operating assets, net share issuance, asset growth, volatility", views: ANALYSIS, numeric: true,
    value: (c) => (c.analysis?.flags?.read.length ? c.analysis.flags.raised.length : null),
    render: (c) => {
      const flags = c.analysis?.flags;
      if (!flags?.read.length) return none;
      const title = `${flags.raised.length ? `Raised: ${flags.raised.map((flag) => inSentence(FLAG_LABEL[flag])).join(", ")}` : "None raised"} · ${flags.read.length} of 5 read`;
      return <span className={flags.raised.length ? "desk-down" : undefined} title={title}>{flags.raised.length}{flags.read.length < 5 && <span className="desk-muted"> of {flags.read.length}</span>}</span>;
    },
    csv: (c) => (c.analysis?.flags?.read.length ? String(c.analysis.flags.raised.length) : ""),
  },
  {
    key: "quality", label: "Quality", hint: "The quality score: the mean of five ranks among the companies of the sector, 100 best (the Quality profile card)", views: ANALYSIS, numeric: true,
    value: (c) => (c.analysis?.quality ? c.analysis.quality.score * 100 : null),
    render: (c) => { const quality = c.analysis?.quality; return quality ? <span title={`${ordinal(quality.place)} of ${quality.of} in the sector`}>{rankText(quality.score)}</span> : none; },
    csv: (c) => plain(c.analysis?.quality ? c.analysis.quality.score * 100 : null),
  },
  {
    key: "buffett", label: "Buffett", hint: "Buffett's rules that pass at the latest fiscal year, of those with a verdict (eight at the most)", views: ANALYSIS, numeric: true,
    value: (c) => c.analysis?.buffett?.passed ?? null,
    render: (c) => { const rules = c.analysis?.buffett; return rules ? passed({ passed: rules.passed, read: rules.ruled }, 8, `The three stacked (net margin, long-term debt, overhead): ${rules.stacked.passed} of ${rules.stacked.of}`) : none; },
    csv: (c) => plain(c.analysis?.buffett?.passed ?? null),
  },
  { key: "roe", label: "ROE", hint: "Net income over average shareholders' equity, last four quarters", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.roe ?? null, render: (c) => rate(c.analysis?.roe), csv: (c) => plain(c.analysis?.roe ?? null) },
  { key: "roic", label: "ROIC", hint: "Operating income after tax over the capital in the business at the start of the year (the Business economics card); not formed for finance and real estate", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.roic ?? null, render: (c) => rate(c.analysis?.roic), csv: (c) => plain(c.analysis?.roic ?? null) },
  { key: "operatingMargin", label: "Op. margin", hint: "Operating income over revenue, last four quarters", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.operatingMargin ?? null, render: (c) => rate(c.analysis?.operatingMargin), csv: (c) => plain(c.analysis?.operatingMargin ?? null) },
  { key: "cashConversion", label: "Cash conv.", hint: "Free cash flow over net income, last four quarters; blank for a loss", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.cashConversion ?? null, render: (c) => rate(c.analysis?.cashConversion), csv: (c) => plain(c.analysis?.cashConversion ?? null) },
  { key: "priceToBook", label: "P/B", hint: "Market value over shareholders' equity at the last balance sheet; blank where equity is not above zero", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.priceToBook ?? null, render: (c) => (c.analysis?.priceToBook == null ? none : fmtNum(c.analysis.priceToBook, c.analysis.priceToBook >= 100 ? 0 : 1)), csv: (c) => plain(c.analysis?.priceToBook ?? null) },
  { key: "steadyShare", label: "Profit / price", hint: "Today's operating profit after tax held for ever, plus the cash the business does not need, less debt, as a share of the market value, at a 5% equity premium (the What the price assumes card)", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.steadyShare ?? null, render: (c) => rate(c.analysis?.steadyShare), csv: (c) => plain(c.analysis?.steadyShare ?? null) },
  { key: "enterpriseMultiple", label: "EV / EBIT", hint: "Market value plus debt less cash and current investments, over the operating income of the last four quarters; blank for an operating loss, and for finance, real estate and utilities", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.enterpriseMultiple ?? null, render: (c) => multiple(c.analysis?.enterpriseMultiple), csv: (c) => plain(c.analysis?.enterpriseMultiple ?? null) },
  { key: "returnOnCapital", label: "Ret. on capital", hint: "Greenblatt's return on capital: operating income over net working capital plus net property, plant and equipment", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.returnOnCapital ?? null, render: (c) => rate(c.analysis?.returnOnCapital), csv: (c) => plain(c.analysis?.returnOnCapital ?? null) },
  { key: "magicRank", label: "Magic rank", hint: "Greenblatt's magic formula: the place of the two ranks added, 1 best, among the companies we hold outside finance, real estate and utilities", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.magicRank ?? null, render: (c) => (c.analysis?.magicRank == null ? none : fmtNum(c.analysis.magicRank, 0)), csv: (c) => plain(c.analysis?.magicRank ?? null) },
  { key: "fScore", label: "F-score", hint: "Piotroski's nine signals: those that pass, of those read", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.fScore?.passed ?? null, render: (c) => passed(c.analysis?.fScore, 9), csv: (c) => plain(c.analysis?.fScore?.passed ?? null) },
  { key: "graham", label: "Graham", hint: "The seven conditions of Graham's list for the enterprising investor: those that pass, of those read", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.graham?.passed ?? null, render: (c) => passed(c.analysis?.graham, 7), csv: (c) => plain(c.analysis?.graham?.passed ?? null) },
  { key: "growth", label: "EPS growth", hint: "Compound growth of diluted earnings per share over five years (four or three where the statements hold no more), on today's share basis: the growth rate of the investors' rule sets", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.growth ?? null, render: (c) => rate(c.analysis?.growth), csv: (c) => plain(c.analysis?.growth ?? null) },
  { key: "peg", label: "P/E to growth", hint: "The P/E over that growth rate in percent (Lynch: half is very positive, twice very negative); blank for a loss or for falling earnings", views: ANALYSIS, numeric: true, value: (c) => c.analysis?.peg ?? null, render: (c) => (c.analysis?.peg == null ? none : `${fmtNum(c.analysis.peg, 2)}×`), csv: (c) => plain(c.analysis?.peg ?? null) },
  {
    key: "rating", label: "Est. rating", hint: "Estimated from interest coverage (operating income over interest expense, last four quarters) by Damodaran's table, not an agency's rating; not formed for financial and real estate companies (the Debt and refinancing card)", views: ANALYSIS, numeric: true, value: ratingPlace,
    render: (c) => (c.credit?.rating ? <span title={`Interest coverage ${fmtNum(c.credit.coverage, 2)}×; ${c.credit.rating} in Damodaran's table`}>{ratingLetters(c.credit.rating)}</span> : none),
    csv: (c) => (c.credit?.rating ? ratingLetters(c.credit.rating).replace("−", "-") : ""),
  },
  {
    key: "refinancing", label: "Refinancing", hint: "Interest added a year by refinancing the principal the latest 10-K says falls due in the next two years at today's yield of the estimated rating, over operating income of the last four quarters (the Debt and refinancing card)", views: ANALYSIS, numeric: true, value: (c) => c.credit?.share ?? null,
    render: (c) => (c.credit?.share == null ? none : <span className={c.credit.share > 0.05 ? "desk-down" : undefined} title={c.credit.added !== null ? `${signedDollars(c.credit.added)} a year` : undefined}>{burdenText(c.credit.share)}</span>),
    csv: (c) => plain(c.credit?.share ?? null),
  },
  { key: "reported", label: "Quarter", hint: "The last quarter the company has reported: the four quarters end there", views: ["fundamentals", "analysis"], numeric: false, value: (c) => c.screen?.periodEnd ?? null, render: (c) => (c.screen ? <span className="desk-ink-2">{quarterLabel(c.screen.periodEnd)}{c.screen.distributed && <span className="desk-muted" data-distributed title={`${fmtNum(distributedShare(c.screen.distributed) * 100, 0)}% of the company's value went to its shareholders by ${fmtDate(c.screen.distributed.date, "medium")}: no figure sets the price against these four quarters`}> †</span>}</span> : none), csv: (c) => c.screen?.periodEnd ?? "" },
  { key: "nextEarnings", label: "Next report", views: ["performance"], numeric: false, value: (c) => c.nextEarnings, render: (c) => (c.nextEarnings ? <span className="desk-ink-2" title={nextReportBasis(c)}>{nextReportDate(c)}</span> : none), csv: (c) => c.nextEarnings ?? "" },
];

/** The figures a range filter can bound, and how each is typed. */
const UNITS: Record<string, FilterUnit> = {
  close: "num", d1: "pct", w1: "pct", m1: "pct", ytd: "pct", y1: "pct", momentum12m1: "pct", marketCap: "usd", pe: "num", eps: "num", revenue: "usd",
  revenueGrowth: "pct", netMargin: "pct", fcfMargin: "pct", leverage: "num", dividendYield: "pct", dollarVolume: "usd", beta: "num", vol20: "pct", pos52: "pct",
  flags: "num", quality: "num", buffett: "num", roe: "pct", roic: "pct", operatingMargin: "pct", cashConversion: "pct", priceToBook: "num", steadyShare: "pct",
  enterpriseMultiple: "num", returnOnCapital: "pct", magicRank: "num", fScore: "num", graham: "num", growth: "pct", peg: "num", refinancing: "pct",
};
const FILTERABLE = COLUMNS.filter((column) => column.numeric && UNITS[column.key]);
const COLUMN_BY_KEY = new Map(COLUMNS.map((column) => [column.key, column]));
/** The place in the 52-week range reads as a share of the range: 0 at the low, 100 at the high. */
const FILTER_LABEL: Record<string, string> = { pos52: "Place in 52-week range" };

const percent = (value: number) => fmtPct(value, 1);
/** A reference screen's own record from its first logged close, in the banner's words. */
function recordText(analysis: DeskAnalysis, key: DeskReferenceScreenKey): string {
  const record = analysis.record, own = record?.screens.find((entry) => entry.key === key);
  if (!record || !own) return "The screen's own record starts with the first close logged after this view was built.";
  const method = "formed monthly at equal weight, dividends included, no costs";
  if (own.screen === null || record.equalWeight === null || record.valueWeight === null) return `The screen's own record starts at the close of ${fmtDate(record.from, "medium")} (${method}); it has one close so far.`;
  const span = `From the close of ${fmtDate(record.from, "medium")} to ${fmtDate(record.to, "medium")} (${record.sessions} closes; ${method})`;
  const held = `every company we hold at equal weight ${percent(record.equalWeight)} and at market-value weight ${percent(record.valueWeight)}`;
  // a screen no company has passed yet has held nothing: its figure would read as a return of zero
  if (own.empty === own.formations) return `${span}: no company has passed the screen at ${own.formations === 1 ? "its one formation" : `any of its ${own.formations} formations`}, so it has held nothing; ${held}.`;
  const empty = own.empty ? ` The screen had no member at ${own.empty} of its ${own.formations} formations and held nothing then.` : "";
  const jumps = record.jumps ? ` ${record.jumps} price move${record.jumps === 1 ? "" : "s"} beyond −45% or +80% with no split on record: to be checked.` : "";
  const short = own.formations < 12 ? " Under a year of monthly formations: far too short to say anything." : "";
  return `${span}: the screen ${percent(own.screen)}, ${held}.${empty}${jumps}${short}`;
}

/** One range filter: the figure, its two bounds as typed (applied on Enter or on leaving the box), and its removal. */
function FilterChip({ filter, onChange, onRemove }: { filter: ScreenFilter; onChange: (next: ScreenFilter) => void; onRemove: () => void }) {
  const column = COLUMN_BY_KEY.get(filter.key)!;
  const unit = UNITS[filter.key];
  const label = FILTER_LABEL[filter.key] ?? column.label;
  const [low, setLow] = useState(formatBound(unit, filter.min));
  const [high, setHigh] = useState(formatBound(unit, filter.max));
  // bounds changed from outside (a saved screen, the address): the boxes take them
  const [shown, setShown] = useState(filter);
  if (shown.min !== filter.min || shown.max !== filter.max) {
    setShown(filter);
    setLow(formatBound(unit, filter.min));
    setHigh(formatBound(unit, filter.max));
  }
  const min = parseBound(unit, low), max = parseBound(unit, high);
  const commit = () => {
    if (min === undefined || max === undefined) return;
    if (min !== filter.min || max !== filter.max) onChange({ key: filter.key, min, max });
  };
  const box = (value: string, set: (text: string) => void, bad: boolean, which: string) => (
    <input
      className={`desk-input${bad ? " bad" : ""}`}
      aria-label={`${label} ${which}`}
      aria-invalid={bad || undefined}
      placeholder={which === "from" ? "min" : "max"}
      value={value}
      onChange={(event) => set(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => { if (event.key === "Enter") commit(); }}
    />
  );
  return (
    <span className="desk-filter-chip" data-filter={filter.key} title={column.hint}>
      <span className="desk-filter-label">{label}</span>
      {box(low, setLow, min === undefined, "from")}
      <span className="desk-muted">to</span>
      {box(high, setHigh, max === undefined, "to")}
      {unit === "pct" ? <span className="desk-muted">%</span> : unit === "usd" ? <span className="desk-muted" title="Dollars: 500M, 2.5B, 1T">$</span> : null}
      <button type="button" className="desk-icon-button" onClick={onRemove} aria-label={`Remove the ${label} filter`} title="Remove"><X size={13} aria-hidden="true" /></button>
    </span>
  );
}

/** A figure with a place in its sector: every number but the price (a price level says nothing against other companies). */
const RANKED = (column: Column) => column.numeric && column.key !== "close";

/** A company's place in its sector for one figure: the share of the sector's other companies with a lower figure. */
export interface SectorPlace { pct: number; of: number }

/**
 * Each company's place in its sector, per ranked column: 0 is the sector's lowest figure, 100 its highest, ties share
 * the middle of their places. Computed over every company of the list screened (every company we hold, or an index's
 * members), whatever the other filters; a company without the figure, or alone in its sector with it, has no
 * place.
 */
export function sectorPlaces(rows: Row[]): Map<string, Map<number, SectorPlace>> {
  const out = new Map<string, Map<number, SectorPlace>>();
  for (const column of COLUMNS.filter(RANKED)) {
    const places = new Map<number, SectorPlace>();
    const groups = new Map<string, { cik: number; value: number }[]>();
    for (const row of rows) {
      const value = column.value(row);
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      groups.set(row.sector, [...(groups.get(row.sector) ?? []), { cik: row.cik, value }]);
    }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const sorted = list.map((item) => item.value).sort((a, b) => a - b);
      for (const item of list) {
        const below = sorted.findIndex((value) => value >= item.value);
        const equal = sorted.filter((value) => value === item.value).length;
        places.set(item.cik, { pct: ((below + (equal - 1) / 2) / (list.length - 1)) * 100, of: list.length });
      }
    }
    out.set(column.key, places);
  }
  return out;
}

function PlaceInSector({ place, sector }: { place: SectorPlace | undefined; sector: string }) {
  if (!place) return null;
  const pct = Math.round(place.pct);
  return (
    <div className="desk-sector-place" title={`Higher than ${pct}% of ${sector} (${place.of} companies with this figure)`}>
      <span className="desk-sector-place-track" aria-hidden="true"><span style={{ width: `${Math.max(2, pct)}%` }} /></span>
      <span>{pct}</span>
    </div>
  );
}

function exportCsv(rows: Row[], places: Map<string, Map<number, SectorPlace>> | null) {
  const ranked = places ? COLUMNS.filter((column) => column.csv && RANKED(column)) : [];
  const header = ["ticker", "name", "sector", ...COLUMNS.filter((column) => column.csv).map((column) => column.key), ...ranked.map((column) => `${column.key}SectorPct`)];
  const quote = (value: string) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const pctOf = (key: string, cik: number) => { const place = places?.get(key)?.get(cik); return place ? String(Math.round(place.pct * 10) / 10) : ""; };
  const lines = [header.join(","), ...rows.map((row) => [row.ticker, row.name, row.sector, ...COLUMNS.filter((column) => column.csv).map((column) => column.csv!(row)), ...ranked.map((column) => pctOf(column.key, row.cik))].map(quote).join(","))];
  const url = URL.createObjectURL(new Blob([`${lines.join("\n")}\n`], { type: "text/csv" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "alpha-engine-screener.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

/** The reference screen chosen: its rule, the record of the rule, and the screen's own record from its first logged close. */
function ReferenceScreen({ analysis, reference }: { analysis: DeskAnalysis; reference: DeskReferenceScreenKey }) {
  const info = REFERENCE_SCREENS[reference], found = analysis.screens.find((screen) => screen.key === reference);
  return (
    <Card className="desk-screen-reference" title={info.name} subtitle={found ? `${found.members.length.toLocaleString("en-US")} of the ${found.eligible.toLocaleString("en-US")} companies the rule can be read for, at ${analysis.provisional ? "the live prices" : "the close"} of ${fmtDate(analysis.session, "long")}` : undefined}>
      <p data-reference-rule>{info.rule}{info.reading ? ` ${info.reading}` : ""}{reference === "piotroski" && analysis.bookToMarketCut !== null ? ` The fifth starts at a book-to-market of ${fmtNum(analysis.bookToMarketCut, 2)}.` : ""}</p>
      <p data-reference-published>
        <strong>Record of the rule.</strong>{" "}
        {info.published ?? (analysis.avoidTest.length
          ? <span title={analysis.avoidTest.map(flagTestDetail).join(" ")}>Our test a1 (the owner's $10M account without the flagged members, from November 2019): {flagTestText(analysis.avoidTest)} against the index, {flagTestVerdict(analysis.avoidTest)}.</span>
          : "Our test a1 is not loaded.")}
      </p>
      <p data-reference-record><strong>From here on.</strong> {recordText(analysis, reference)}</p>
      <p className="desk-muted">A reference display, not a signal: the members are read by the company page's own cards, and the rule was fixed before the first close was logged.</p>
    </Card>
  );
}

export default function Screener() {
  useDocumentTitle("Screener");
  const navigate = useNavigate();
  const snapshot = useDeskSnapshot();
  const screen = trpc.desk.screen.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  // the sort, the filters and the switches live in the address, so a screen can be linked and saved
  const sortParam = params.get("sort");
  const sort: { key: string; dir: 1 | -1 } = sortParam ? { key: sortParam.replace(/^-/, ""), dir: sortParam.startsWith("-") ? -1 : 1 } : { key: "marketCap", dir: -1 };
  const filters = useMemo(() => parseFilters(params.getAll("f")).filter((filter) => UNITS[filter.key] && COLUMN_BY_KEY.has(filter.key)), [params]);
  const [saved, setSaved] = useState<SavedScreen[]>(() => readSavedScreens());
  const [naming, setNaming] = useState(false);
  const sector = params.get("sector") ?? "all";
  const researchOnly = params.get("research") === "1";
  const view: View = params.get("view") === "fundamentals" ? "fundamentals" : params.get("view") === "analysis" ? "analysis" : "performance";
  // the analysis columns and the reference screens: every company read by the company page's cards at one close
  const analysis = trpc.desk.analysis.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  // the debt columns: the estimated rating and the cost of refinancing two years (rule rf1)
  const debt = trpc.desk.debtSummary.useQuery(undefined, { enabled: view === "analysis", staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const reference = DESK_REFERENCE_SCREENS.find((key) => key === params.get("ref")) ?? null;
  const members = useMemo(() => (reference ? new Set(analysis.data?.screens.find((screen) => screen.key === reference)?.members ?? []) : null), [analysis.data, reference]);
  const figures: Figures = params.get("figures") === "sector" ? "sector" : "values";
  // the list screened: every company we hold, or the members of an index (the desk-wide filter, in the address as `index`)
  const [index, setIndex] = useIndexFilter();
  const columns = useMemo(() => COLUMNS.filter((column) => column.views.includes(view)), [view]);
  // a sort by a column the other view does not show falls back to the market value
  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };
  const setSort = (next: { key: string; dir: 1 | -1 }) => setParam("sort", next.key === "marketCap" && next.dir === -1 ? null : `${next.dir === -1 ? "-" : ""}${next.key}`);
  useEffect(() => {
    if (sort.key !== "ticker" && !columns.some((column) => column.key === sort.key)) setSort({ key: "marketCap", dir: -1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns, sort.key]);
  const setFilters = (next: ScreenFilter[]) => {
    const search = new URLSearchParams(params);
    search.delete("f");
    for (const filter of next) search.append("f", filterParam(filter));
    setParams(search, { replace: true });
  };
  const keep = (list: SavedScreen[]) => {
    setSaved(list);
    try { localStorage.setItem(SAVED_SCREENS_KEY, JSON.stringify(list)); } catch { /* a full or blocked store keeps the list for this visit */ }
  };
  const current = canonicalSearch(params);
  const match = saved.find((screen) => canonicalSearch(new URLSearchParams(screen.search)) === current);

  // every company of the list with its fundamentals row, and their places in their sectors
  const all = useMemo(() => {
    const byCik = new Map((screen.data?.companies ?? []).map((entry) => [entry.cik, entry]));
    const read = new Map((analysis.data?.companies ?? []).map((entry) => [entry.cik, entry]));
    const credit = new Map((debt.data?.companies ?? []).map((entry) => [entry.cik, entry]));
    return deskCompanies(snapshot.data, index).map((company): Row => ({ ...company, screen: byCik.get(company.cik) ?? null, analysis: read.get(company.cik) ?? null, credit: credit.get(company.cik) ?? null }));
  }, [snapshot.data, screen.data, analysis.data, debt.data, index]);
  // the sectors of the list, in the snapshot's order
  const sectors = useMemo(() => {
    const present = new Set(all.map((company) => company.sector));
    const named = (snapshot.data?.sectors ?? []).map((row) => row.name).filter((name) => present.has(name));
    return [...named, ...[...present].filter((name) => !named.includes(name)).sort()];
  }, [all, snapshot.data]);
  const places = useMemo(() => (figures === "sector" ? sectorPlaces(all) : null), [all, figures]);

  const rows = useMemo(() => {
    const q = query.trim().toUpperCase();
    const found = sort.key === "ticker" ? undefined : COLUMNS.find((entry) => entry.key === sort.key);
    // with places shown, a ranked column sorts by the place in the sector, so each sector's highest come first together
    const byPlace = places && found && RANKED(found) ? places.get(found.key) : undefined;
    const column: Pick<Column, "value"> | undefined = sort.key === "ticker" ? { value: (company) => company.ticker } : byPlace ? { value: (company) => byPlace.get(company.cik)?.pct ?? null } : found;
    const filtered = all.filter(
      (company) =>
        (sector === "all" || company.sector === sector) &&
        (!researchOnly || company.research) &&
        (!members || members.has(company.cik)) &&
        (!q || company.ticker.toUpperCase().includes(q) || company.name.toUpperCase().includes(q)) &&
        filters.every((filter) => passes(filter, COLUMN_BY_KEY.get(filter.key)!.value(company))),
    );
    if (!column) return filtered;
    return [...filtered].sort((a, b) => {
      const x = column.value(a);
      const y = column.value(b);
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [all, places, query, sector, researchOnly, members, sort.key, sort.dir, filters]);

  if (snapshot.isLoading) return <Shimmer height={600} />;
  if (snapshot.error) return <Notice title="The market snapshot could not be loaded">{snapshot.error.message}</Notice>;
  if (!snapshot.data) return <Notice title="The screener is not ready yet">It is prepared after each market close. Please check back shortly.</Notice>;
  const data = snapshot.data;

  const header = (column: Column) => {
    const active = sort.key === column.key;
    return (
      <th key={column.key} className={column.numeric ? "num" : undefined} title={column.hint} aria-sort={active ? (sort.dir === 1 ? "ascending" : "descending") : undefined}>
        {column.key === "trend" ? (
          column.label
        ) : (
          <button type="button" onClick={() => setSort(active ? { key: column.key, dir: sort.dir === 1 ? -1 : 1 } : { key: column.key, dir: column.numeric ? -1 : 1 })}>
            {column.label} {active && (sort.dir === 1 ? <ArrowUp size={12} style={{ verticalAlign: -1 }} /> : <ArrowDown size={12} style={{ verticalAlign: -1 }} />)}
          </button>
        )}
      </th>
    );
  };

  return (
    <div>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">{INDEX_FILTERS.find((option) => option.value === index)!.label} · close of {fmtDate(data.session, "long")}</span>
          <h1>Screener</h1>
          <p className="desk-lede">Filter and sort every company we hold, or the members of an index. Select a column to sort by it, a row to open the company.</p>
        </div>
      </div>
      <div className="desk-controls">
        <IndexFilter snapshot={data} value={index} onChange={setIndex} />
        <Segmented<View> label="Columns" options={[{ value: "performance", label: "Performance" }, { value: "fundamentals", label: "Fundamentals" }, { value: "analysis", label: "Analysis" }]} value={view} onChange={(next) => setParam("view", next === "performance" ? null : next)} />
        <Segmented<Figures> label="Figures" options={[{ value: "values", label: "Values" }, { value: "sector", label: "Place in sector" }]} value={figures} onChange={(next) => setParam("figures", next === "values" ? null : next)} />
        <input className="desk-input" type="search" placeholder="Filter by ticker or name" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Filter by ticker or name" style={{ width: 260 }} />
        <select className="desk-select" aria-label="Sector" value={sector} onChange={(event) => setParam("sector", event.target.value === "all" ? null : event.target.value)}>
          <option value="all">All sectors</option>
          {sectors.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
        <label className="desk-check">
          <input type="checkbox" checked={researchOnly} onChange={(event) => setParam("research", event.target.checked ? "1" : null)} />
          Research companies only
        </label>
        <span className="desk-muted" style={{ marginLeft: "auto", fontSize: 13 }}>
          {rows.length.toLocaleString("en-US")} of {all.length.toLocaleString("en-US")} companies
        </span>
        <button type="button" className="desk-button" onClick={() => exportCsv(rows, places)}>
          <Download size={15} aria-hidden="true" /> Export CSV
        </button>
      </div>
      <div className="desk-controls desk-screen-filters">
        {filters.map((filter) => (
          <FilterChip
            key={filter.key}
            filter={filter}
            onChange={(next) => setFilters(filters.map((entry) => (entry.key === next.key ? next : entry)))}
            onRemove={() => setFilters(filters.filter((entry) => entry.key !== filter.key))}
          />
        ))}
        <select className="desk-select" aria-label="Add a filter" value="" onChange={(event) => { if (event.target.value) setFilters([...filters, { key: event.target.value, min: null, max: null }]); }}>
          <option value="">{filters.length ? "Add another filter…" : "Filter by a figure…"}</option>
          {FILTERABLE.filter((column) => !filters.some((filter) => filter.key === column.key)).map((column) => <option key={column.key} value={column.key}>{FILTER_LABEL[column.key] ?? column.label}</option>)}
        </select>
        <span style={{ marginLeft: "auto", display: "inline-flex", gap: 8, alignItems: "center" }}>
          <select
            className="desk-select"
            aria-label="Reference screens"
            value={reference ?? ""}
            onChange={(event) => {
              const next = new URLSearchParams(params);
              if (event.target.value) { next.set("ref", event.target.value); next.set("view", "analysis"); } else next.delete("ref");
              setParams(next, { replace: true });
            }}
          >
            <option value="">Reference screens…</option>
            {DESK_REFERENCE_SCREENS.map((key) => {
              const found = analysis.data?.screens.find((screen) => screen.key === key);
              return <option key={key} value={key}>{REFERENCE_SCREENS[key].name}{found ? ` (${found.members.length})` : ""}</option>;
            })}
          </select>
          <select className="desk-select" aria-label="Saved screens" value={match?.name ?? ""} onChange={(event) => { const screen = saved.find((entry) => entry.name === event.target.value); if (screen) setParams(new URLSearchParams(screen.search)); }}>
            <option value="">{saved.length ? "Saved screens…" : "No saved screens"}</option>
            {saved.map((screen) => <option key={screen.name} value={screen.name}>{screen.name}</option>)}
          </select>
          {naming ? (
            <input
              className="desk-input"
              autoFocus
              aria-label="Name of the screen"
              placeholder="Name, then Enter"
              style={{ width: 180 }}
              onBlur={() => setNaming(false)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setNaming(false);
                if (event.key === "Enter" && event.currentTarget.value.trim()) {
                  keep(saveScreen(saved, { name: event.currentTarget.value, search: params.toString() }));
                  setNaming(false);
                }
              }}
            />
          ) : (
            <button type="button" className="desk-button" onClick={() => setNaming(true)}>Save screen</button>
          )}
          {match && <button type="button" className="desk-button" onClick={() => keep(saved.filter((screen) => screen.name !== match.name))}>Delete “{match.name}”</button>}
        </span>
      </div>
      {reference && analysis.data && <ReferenceScreen analysis={analysis.data} reference={reference} />}
      <Card flush>
        <div className="desk-table-wrap scroll">
          <table className="desk-table">
            <thead>
              <tr>
                <th>
                  <button type="button" onClick={() => setSort(sort.key === "ticker" ? { key: "ticker", dir: sort.dir === 1 ? -1 : 1 } : { key: "ticker", dir: 1 })}>Company</button>
                </th>
                <th>Sector</th>
                {columns.map(header)}
              </tr>
            </thead>
            <tbody>
              {rows.map((company) => (
                <tr key={company.cik} onClick={() => navigate(`/desk/company/${encodeURIComponent(company.ticker)}`)}>
                  <td>
                    <CompanyLink company={company} className="company-cell">
                      <span className="desk-ticker">{company.ticker}{company.research && <span className="desk-badge accent" style={{ marginLeft: 6, height: 18, fontSize: 10.5 }}>Research</span>}</span>
                      <span>{company.name}</span>
                    </CompanyLink>
                  </td>
                  <td className="desk-ink-2" style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis" }}>{company.sector}</td>
                  {columns.map((column) => (
                    <td key={column.key} className={column.numeric ? "num" : undefined}>
                      {column.render(company)}
                      {places && RANKED(column) && <PlaceInSector place={places.get(column.key)?.get(company.cik)} sector={company.sector} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="desk-muted" style={{ fontSize: 12.5, marginTop: 10 }}>
        Prices are daily closes adjusted for splits and dividends; volatility is Yang and Zhang's, annualized, over the
        last 20 sessions' bars (each day's overnight move, its move from the open, its high and low); report dates are
        projected from each company's own calendar. Beta is the slope of the daily
        total returns on SPY's over three years{data.inputs.betaAsOf ? ` to ${fmtDate(data.inputs.betaAsOf, "medium")}` : ""}, the newest sessions weighing most (half of the weight
        lies in the last 90) and each day's return bounded between −2 and +4 times SPY's; a company with fewer than 200
        returns in the last year has none. The yield is the cash dividends a share with ex-dates in the last twelve
        months (standard prices, or Yahoo's actions for the Russell companies outside the S&P 500) over the last close.
        Market value is Schwab's figure.
        {" "}A range filter keeps the companies whose figure lies within it, both ends included; a company without the figure is left out (a loss has no P/E). Saved screens are kept in this browser.
        {places ? " Under each figure, its place in the company's sector: 0 is the sector's lowest, 100 its highest (the share of the sector's companies below it); a ranked column then sorts by that place, so each sector's highest come first together." : ""}
      </p>
      <p className="desk-muted" style={{ fontSize: 12.5, marginTop: 6 }}>
        Fundamentals are read from the companies' own filings (standard fundamentals{screen.data ? ` ${screen.data.standard}` : ""}): the four quarters
        ending at the quarter named in the row, in the latest filed figures. Earnings per share are diluted and on today's
        share basis, and P/E is the price over them. A grey figure is Schwab's, where the filings data has no per-share
        figure for the company. Debt / OI is the last quarter's total debt over the four quarters' operating income (banks and insurers have no operating income in the standard). Volume is the mean dollars traded a day over three months{screen.data?.pricesAsOf ? `, to ${fmtDate(screen.data.pricesAsOf, "long")}` : ""}{index !== "sp500" ? "; for the Russell companies outside the S&P 500, which have no standard prices yet, from the stored daily closes and volumes (Stooq's history, then Schwab's bars)" : ""}.
        {screen.error ? " The fundamentals file could not be read, so those columns are empty." : ""}
      </p>
      {(view === "analysis" || reference) && (
        <p className="desk-muted" style={{ fontSize: 12.5, marginTop: 6 }} data-analysis-note>
          {analysis.data
            ? <>The analysis columns are the company page's cards read for every company at {analysis.data.provisional ? `the live prices of ${fmtDate(analysis.data.session, "long")}` : `the close of ${fmtDate(analysis.data.session, "long")}`}
              {analysis.data.treasury ? `, with the 10-year Treasury yield at ${fmtNum(analysis.data.treasury.value, 2)}% (${fmtDate(analysis.data.treasury.date, "medium")})` : ""}: a company page reads the same rules at the newest price, so a figure that depends on the price can differ during a session.
              {" "}Descriptions, not signals: no rule here has a record above the index since 2010 or a confirmed test of ours. A count such as 5 of 7 is the lines that pass of the lines read; grey where a line could not be read. Finance and real estate have no return on invested capital, margin, cash conversion or profit against the price, and with utilities no EV / EBIT and no magic rank.
              {" "}† beside a quarter: the company has distributed a tenth of its value or more (a spin-off or a special distribution) since the first of its four quarters ended, so no figure sets the price against those quarters until four quarters end after that day.</>
            : analysis.error ? "The analysis file could not be read, so those columns are empty." : analysis.isLoading ? "The analysis file is on its way." : "The analysis file has not been built yet, so those columns and the reference screens are empty."}
        </p>
      )}
      <DevNotes page="screener" />
    </div>
  );
}
