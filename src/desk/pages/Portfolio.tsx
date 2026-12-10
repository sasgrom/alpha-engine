/**
 * The Portfolio page (strategy plan of 2026-12-08, stage 5): any list of companies read as one portfolio. The list is
 * the reader's own holdings (lots kept for the account in the desk's database since 2026-12-09, DDL 035; the card is
 * PortfolioHoldings.tsx), the watchlist, a list the reader types (kept in this browser only), an index list or a
 * reference screen's members; the weights are the owner's rule for every simulated account (size, none above 10%), plain
 * size, equal shares or the reader's own amounts (the holdings' value at the latest prices, or the typed amounts).
 * Beside it stands a comparison list: the desk-wide index filter at the owner's rule.
 *
 * Everything is formed here from files the desk already serves (the snapshot, the Screener's analysis file, the measured
 * macro reactions) by src/desk/portfolio.ts. Descriptions of a list at the latest closes: no figure is a forecast or
 * advice. The rules card is src/desk/portfolio-rules.ts: the published evidence beside our own tests.
 *
 * The Risk card reads how the list at today's weights moved over three years (src/desk/list-risk.ts) from the file of
 * past daily returns (desk.listReturns, set-up lr2), unpacked and summed in this browser: no list is sent anywhere.
 *
 * Address: `list` (held, watch, typed, all, sp500, r1000, ref-<screen>; without one: the holdings when the reader has
 * a lot, else the watchlist), `weights` (capped, size, equal, typed = the reader's own amounts), `index`.
 */
import { useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { DESK_MACRO_CHANNELS, DESK_REFERENCE_SCREENS, type DeskAnalysisRow, type DeskDebtSummaryRow, type DeskMacroReactionRow, type DeskMacroReactions, type DeskReferenceScreenKey } from "@contracts/desk-company";
import type { DeskCompany, DeskIndexFilter } from "@contracts/desk-snapshot";
import { trpc } from "@/providers/trpc";
import { Card, CompanyLink, Kpi, Notice, Segmented, Shimmer } from "../components";
import { FLAG_LABEL, inSentence, ordinal, rankText } from "../company-profile";
import { heldValues, readLots } from "../holdings";
import { useDocumentTitle } from "../context";
import { allCompanies, deskCompanies, INDEX_COMPANIES, INDEX_FILTERS, nextReportDate, useDeskSnapshot, useIndexFilter, useWatchlist } from "../data";
import { DevNotes } from "../DevNotes";
import { ratingLetters } from "../debt";
import { fmtCap, fmtDate, fmtNum, fmtPct, tone } from "../format";
import { IndexFilter } from "../IndexFilter";
import { listRisk, riskCarriers, type ListRisk, type Risk } from "../list-risk";
import { MACRO_REACTION_LABEL, moveOf, scaledReaction } from "../macro-reaction";
import {
  HEAVY_REFINANCING, NO_SECTOR, PORTFOLIO_CAP, activeShare, concentration, creditSplit, creditStrain, flaggedWeight, flagsHeld, macroStress, ofTheWhole, parseHoldings, sectorSplit, weigh, weightedMean,
  type Portfolio as Weighed, type PortfolioWeighting,
} from "../portfolio";
import { PORTFOLIO_RULES, PORTFOLIO_RULES_ABOUT } from "../portfolio-rules";
import { REFERENCE_SCREENS } from "../reference-screens";
import { unpackListReturns } from "../../../worker/lib/list-returns";
import { HoldingsCard } from "./PortfolioHoldings";
import "./Portfolio.css";

const TYPED_KEY = "alpha-desk-portfolio";
/** Holdings shown before "Show all". */
const SHOWN = 40;
/** Holders named beside a red flag, largest first. */
const HOLDERS = 6;

type ListKey = "held" | "watch" | "typed" | DeskIndexFilter | `ref-${DeskReferenceScreenKey}`;

function readList(value: string | null, fallback: "held" | "watch"): ListKey {
  if (value === "held" || value === "watch" || value === "typed" || value === "all" || value === "sp500" || value === "r1000") return value;
  const screen = DESK_REFERENCE_SCREENS.find((key) => `ref-${key}` === value);
  return screen ? `ref-${screen}` : fallback;
}

const WEIGHTING_LABEL: Record<PortfolioWeighting, string> = { capped: "Size, 10% cap", size: "Size", equal: "Equal", typed: "As typed" };
const HELD_ABOUT = "Each company at the value of your lots: the shares on today's basis times the latest price.";
const WEIGHTING_ABOUT: Record<PortfolioWeighting, string> = {
  capped: `Each company at its market value, none above ${fmtPct(PORTFOLIO_CAP, 0, false)} of the whole and the excess spread over the rest: the rule of every simulated account. A list too short for the cap keeps the rest in cash.`,
  size: "Each company at its market value.",
  equal: "Every company at the same share.",
  typed: "Your own amounts, in their proportions.",
};
const INDEX_LIST: Record<DeskIndexFilter, string> = { all: "Every company we hold", sp500: "S&P 500", r1000: "Russell 1000" };

/** A weight: "6.52%"; a share below a hundredth of a percent is not written as zero. */
const share = (value: number | null | undefined, digits = 1) => fmtPct(value, digits, false);
const points = (value: number | null) => (value === null ? "—" : `${fmtPct(value, 1).replace("%", "")} pts`);
/** The tone of a difference as it is written: one that rounds to 0.0 points is neither up nor down. */
const pointsTone = (value: number | null) => tone(value === null ? null : Math.round(value * 1000) / 1000);
const none = <span className="desk-muted">—</span>;
const weights = (portfolio: Weighed) => portfolio.lines.map((line) => ({ cik: line.company.cik, weight: line.weight }));

function readTyped(): string {
  try {
    return globalThis.localStorage?.getItem(TYPED_KEY) ?? "";
  } catch {
    return "";
  }
}

export default function PortfolioPage() {
  useDocumentTitle("Portfolio");
  const snapshot = useDeskSnapshot();
  const watch = useWatchlist();
  const analysis = trpc.desk.analysis.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const macro = trpc.desk.macroReactions.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const pastReturns = trpc.desk.listReturns.useQuery(undefined, { staleTime: 6 * 60 * 60_000, refetchOnWindowFocus: false });
  const holdings = trpc.desk.holdings.useQuery(undefined, { staleTime: 60_000, refetchOnWindowFocus: false });
  const debt = trpc.desk.debtSummary.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const [params, setParams] = useSearchParams();
  const [index, setIndex] = useIndexFilter();
  const [typed, setTyped] = useState(readTyped);
  const [showAll, setShowAll] = useState(false);
  const data = snapshot.data;
  const lotsKept = useMemo(() => holdings.data?.holdings ?? [], [holdings.data]);
  const fallback = lotsKept.length ? "held" : "watch";
  const list = readList(params.get("list"), fallback);

  const setParam = (key: string, value: string | null) => {
    setShowAll(false);
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value === null) next.delete(key);
      else next.set(key, value);
      return next;
    }, { replace: true });
  };
  const type = (text: string) => {
    setTyped(text);
    try {
      globalThis.localStorage?.setItem(TYPED_KEY, text);
    } catch {
      // a browser that keeps nothing still reads the list while the page is open
    }
  };

  const every = useMemo(() => allCompanies(data), [data]);
  const byCik = useMemo(() => new Map(every.map((company) => [company.cik, company])), [every]);
  const parsed = useMemo(() => parseHoldings(typed, every), [typed, every]);
  const lots = useMemo(() => readLots(lotsKept, byCik, holdings.data?.today ?? ""), [lotsKept, byCik, holdings.data?.today]);
  const rows = useMemo(() => new Map<number, DeskAnalysisRow>((analysis.data?.companies ?? []).map((row) => [row.cik, row])), [analysis.data]);
  const reactions = useMemo(() => new Map<number, DeskMacroReactionRow>((macro.data?.companies ?? []).map((row) => [row.cik, row])), [macro.data]);
  const credit = useMemo(() => new Map<number, DeskDebtSummaryRow>((debt.data?.companies ?? []).map((row) => [row.cik, row])), [debt.data]);

  const companies = useMemo<DeskCompany[]>(() => {
    if (!data) return [];
    if (list === "held") return [...new Set(lots.map((lot) => lot.holding.cik))].flatMap((cik) => byCik.get(cik) ?? []);
    if (list === "watch") return every.filter((company) => watch.ciks.has(company.cik));
    if (list === "typed") return parsed.held.map((row) => row.company);
    if (list === "all" || list === "sp500" || list === "r1000") return deskCompanies(data, list);
    const members = analysis.data?.screens.find((screen) => `ref-${screen.key}` === list)?.members ?? [];
    return members.flatMap((cik) => byCik.get(cik) ?? []);
  }, [data, list, every, watch.ciks, parsed, lots, analysis.data, byCik]);

  // the reader's own amounts: the holdings' value at the latest prices, or the typed amounts when every company has one
  const typedWeights = (list === "typed" && parsed.amounts) || (list === "held" && lots.some((lot) => lot.value !== null));
  const asked = params.get("weights");
  const weighting: PortfolioWeighting = asked === "capped" || asked === "size" || asked === "equal" || (asked === "typed" && typedWeights) ? asked : typedWeights ? "typed" : "capped";
  const amounts = useMemo(
    () => (list === "held" ? heldValues(lots) : new Map(parsed.held.flatMap((row) => (row.amount === null ? [] : [[row.company.cik, row.amount] as [number, number]])))),
    [list, lots, parsed],
  );
  const portfolio = useMemo(() => weigh(companies, weighting, amounts), [companies, weighting, amounts]);
  const against = useMemo(() => weigh(deskCompanies(data, index), "capped"), [data, index]);
  const returns = useMemo(() => (pastReturns.data ? unpackListReturns(pastReturns.data) : null), [pastReturns.data]);
  const risk = useMemo(() => (returns ? listRisk(weights(portfolio), weights(against), returns) : null), [returns, portfolio, against]);
  /** Why there is no risk reading; null while the returns are on their way. */
  const riskWhy = pastReturns.isLoading ? null
    : pastReturns.error ? `The daily returns could not be loaded: ${pastReturns.error.message}`
    : !returns ? "The file of daily returns is not built yet."
    : "No reading: fewer than 250 sessions on which at least half of the list, and of the comparison list, had a price.";

  if (snapshot.isLoading || watch.isLoading || holdings.isLoading) return <Shimmer height={420} />;
  if (snapshot.error) return <Notice title="The market snapshot could not be loaded">{snapshot.error.message}</Notice>;
  if (!data) return <Notice title="No market snapshot yet">The desk has no snapshot to read a list from.</Notice>;

  const againstLabel = INDEX_FILTERS.find((option) => option.value === index)!.label;
  const againstText = `the ${INDEX_COMPANIES[index]} at size weights with the ${fmtPct(PORTFOLIO_CAP, 0, false)} cap`;
  const weightOptions = (["capped", "size", "equal", ...(typedWeights ? ["typed" as const] : [])] as PortfolioWeighting[]).map((value) => ({ value, label: value === "typed" && list === "held" ? "As held" : WEIGHTING_LABEL[value] }));
  const waiting = list.startsWith("ref-") && analysis.isLoading;
  const priced = `${data.live ? "at the live prices of" : "at the close of"} ${fmtDate(data.session, "medium")}`;
  const listName = list === "held" ? "Your holdings" : list === "watch" ? "Your watchlist" : list === "typed" ? "Your typed list" : list === "all" || list === "sp500" || list === "r1000" ? INDEX_LIST[list] : `Reference screen: ${REFERENCE_SCREENS[list.slice(4) as DeskReferenceScreenKey].name}`;

  return (
    <div>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Your workspace</span>
          <h1>Portfolio</h1>
          <p className="desk-lede">
            Any list of companies read as one portfolio: what it holds against a comparison list, its sectors, the red flags it carries, its estimated credit and how it has moved
            with rates, oil, the dollar and credit. A description at the latest prices, not advice.
          </p>
        </div>
      </div>

      <div className="desk-controls">
        <select className="desk-select" aria-label="List" value={list} onChange={(event) => setParam("list", event.target.value === fallback ? null : event.target.value)}>
          <optgroup label="Your lists">
            <option value="held">Your holdings</option>
            <option value="watch">Watchlist</option>
            <option value="typed">A list you type</option>
          </optgroup>
          <optgroup label="Index lists">
            {INDEX_FILTERS.map((option) => <option key={option.value} value={option.value}>{INDEX_LIST[option.value]}</option>)}
          </optgroup>
          <optgroup label="Reference screens">
            {DESK_REFERENCE_SCREENS.map((key) => <option key={key} value={`ref-${key}`}>{REFERENCE_SCREENS[key].name}</option>)}
          </optgroup>
        </select>
        <Segmented<PortfolioWeighting> label="Weights" options={weightOptions} value={weighting} onChange={(next) => setParam("weights", next === (typedWeights ? "typed" : "capped") ? null : next)} />
        <span className="desk-muted" style={{ fontSize: 13 }}>compared with</span>
        <IndexFilter snapshot={data} value={index} onChange={setIndex} />
      </div>
      <p className="desk-muted" style={{ fontSize: 13, margin: "-8px 0 16px" }} data-weighting-about>{weighting === "typed" && list === "held" ? HELD_ABOUT : WEIGHTING_ABOUT[weighting]}</p>

      {list === "held" && (holdings.error
        ? <Notice title="Your holdings could not be loaded">{holdings.error.message}</Notice>
        : <HoldingsCard lots={lots} today={holdings.data?.today ?? ""} companies={every} priced={priced} />)}

      {list === "typed" && (
        <Card title="Your list" subtitle="Tickers, each with an optional amount: dollars held or a weight, only the proportions count. Kept in this browser only." className="desk-portfolio-typed">
          <textarea aria-label="Typed list" rows={5} spellCheck={false} placeholder={"AAPL 40\nMSFT 35\nJPM 25"} value={typed} onChange={(event) => type(event.target.value)} />
          <p className="desk-muted" data-typed-read>
            {parsed.held.length ? `${fmtNum(parsed.held.length, 0)} ${parsed.held.length === 1 ? "company" : "companies"} read` : "No company read yet"}
            {parsed.held.length > 0 && !parsed.amounts && parsed.held.some((row) => row.amount !== null) && " · give every company an amount to weigh the list by your amounts"}
            {parsed.unknown.length > 0 && <span className="desk-down"> · not among the companies we hold: {parsed.unknown.join(", ")}</span>}
          </p>
        </Card>
      )}

      {waiting ? <Shimmer height={320} /> : portfolio.lines.length === 0 ? (
        <Notice title="This list holds no company">
          {list === "held" ? "Add a lot in the card above: the ticker, the shares and, if you like, what it cost and the day bought."
            : list === "watch" ? <>Follow companies on the <Link className="desk-link" to="/desk/watchlist">Watchlist</Link>, or choose another list above.</>
            : list === "typed" ? "Type tickers in the box above, one a line or with commas between them."
            : list.startsWith("ref-") ? "The screen has no member at the last close, or the analysis file is not built yet."
            : "The snapshot holds no company of this list."}
        </Notice>
      ) : (
        <Reading portfolio={portfolio} against={against} againstLabel={againstLabel} againstText={againstText} listName={listName} weighting={weighting} rows={rows} reactions={reactions} macro={macro.data ?? null} credit={debt.data ? credit : null} creditOn={debt.data?.yieldsOn ?? null} risk={risk} riskWhy={riskWhy} analysisRead={analysis.data ? `${analysis.data.provisional ? "as read on" : "as read at the close of"} ${fmtDate(analysis.data.session, "medium")}` : null} showAll={showAll} onShowAll={() => setShowAll(true)} priced={priced} />
      )}

      <RulesCard />
      <DevNotes page="portfolio" />
    </div>
  );
}

interface ReadingProps {
  portfolio: Weighed;
  against: Weighed;
  againstLabel: string;
  againstText: string;
  listName: string;
  weighting: PortfolioWeighting;
  rows: Map<number, DeskAnalysisRow>;
  reactions: Map<number, DeskMacroReactionRow>;
  macro: DeskMacroReactions | null;
  /** The estimated ratings and refinancing figures (rule rf1); null before the debt file is built or loaded. */
  credit: Map<number, DeskDebtSummaryRow> | null;
  /** The day of the yields the refinancing reads. */
  creditOn: string | null;
  /** How the list moved over three years; null with `riskWhy` saying why, or with null while the returns load. */
  risk: ListRisk | null;
  riskWhy: string | null;
  /** "as read at the close of Dec 8, 2026"; null before the analysis file is loaded. */
  analysisRead: string | null;
  /** "at the close of Dec 8, 2026", or the live prices of an open session. */
  priced: string;
  showAll: boolean;
  onShowAll: () => void;
}

function Reading({ portfolio, against, againstLabel, againstText, listName, weighting, rows, reactions, macro, credit, creditOn, risk, riskWhy, analysisRead, priced, showAll, onShowAll }: ReadingProps) {
  const held = concentration(portfolio);
  const sectors = sectorSplit(portfolio, against);
  const widest = Math.max(...sectors.map((row) => Math.max(row.weight, row.against)), portfolio.cash, 0.0001);
  const active = activeShare(portfolio, against);
  const beta = ofTheWhole(portfolio, (company) => company.beta);
  const betaAgainst = ofTheWhole(against, (company) => company.beta);
  const dividends = weightedMean(portfolio, (company) => company.dividendYield);
  const flagged = flaggedWeight(portfolio, rows);
  const flaggedAgainst = flaggedWeight(against, rows);
  const flags = flagsHeld(portfolio, rows);
  const flagsAgainst = flagsHeld(against, rows);
  const stress = macroStress(portfolio, reactions);
  const stressAgainst = macroStress(against, reactions);
  const theirs = new Map(against.lines.map((line) => [line.company.cik, line.weight]));
  const mine = new Set(portfolio.lines.map((line) => line.company.cik));
  const missing = against.lines.filter((line) => !mine.has(line.company.cik)).slice(0, 5);
  const lines = showAll ? portfolio.lines : portfolio.lines.slice(0, SHOWN);
  const sectorRisk = new Map<string, number>();
  if (risk) for (const line of portfolio.lines) {
    const carried = risk.shares.get(line.company.cik);
    if (carried !== undefined) sectorRisk.set(line.company.sector ?? NO_SECTOR, (sectorRisk.get(line.company.sector ?? NO_SECTOR) ?? 0) + carried);
  }

  return (
    <>
      <div className="desk-kpis" data-portfolio-kpis>
        <Kpi
          label="Companies"
          value={fmtNum(held.names, 0)}
          note={[
            portfolio.cash > 0 ? `${share(portfolio.cash)} in cash under the cap` : null,
            portfolio.left.length ? `${fmtNum(portfolio.left.length, 0)} left out, no ${weighting === "typed" ? "amount" : "market value"}` : null,
          ].filter(Boolean).join(" · ") || listName}
        />
        <Kpi label="Ten largest" value={share(held.ten)} note={held.largest ? `largest ${held.largest.company.ticker} ${share(held.largest.weight)} · as concentrated as ${fmtNum(held.effective, 1)} equal holdings` : undefined} />
        <Kpi label="Active share" value={share(active)} note={`against ${againstText}`} />
        <Kpi label="Beta" value={fmtNum(beta.value, 2)} note={beta.value === null ? "no beta on record" : `the holdings' betas on SPY at their weights · ${againstLabel} ${fmtNum(betaAgainst.value, 2)}`} />
        <Kpi label="Dividend yield" value={share(dividends.value, 2)} note={dividends.value === null ? "no yield on record" : `of the holdings · ${share(dividends.read, 0)} of them read`} />
        <Kpi label="With a red flag" value={flagged.read > 0 ? share(flagged.raised) : "—"} note={flagged.read > 0 ? `of ${share(flagged.read, 0)} read · ${againstLabel} ${share(flaggedAgainst.raised)}` : "no analysis file yet"} />
      </div>

      <div className="desk-grid">
        <div className="desk-span-6 desk-portfolio-stack">
          <Card title="Sectors" subtitle={`The list beside ${againstText}.`} flush>
            <div className="desk-table-wrap">
              <table className="desk-table" data-sectors>
                <thead>
                  <tr>
                    <th>Sector</th>
                    <th aria-hidden="true" />
                    <th className="num">This list</th>
                    <th className="num">{againstLabel}</th>
                    <th className="num">Difference</th>
                    <th className="num" title={RISK_SHARE_ABOUT}>Risk share</th>
                  </tr>
                </thead>
                <tbody>
                  {sectors.map((row) => (
                    <tr key={row.sector}>
                      <td>{row.sector}</td>
                      <td className="desk-portfolio-bars" aria-hidden="true">
                        <span style={{ width: `${(row.weight / widest) * 100}%` }} />
                        <span style={{ width: `${(row.against / widest) * 100}%` }} />
                      </td>
                      <td className="num">{share(row.weight)}</td>
                      <td className="num desk-ink-2">{share(row.against)}</td>
                      <td className={`num desk-${pointsTone(row.weight - row.against)}`}>{points(row.weight - row.against)}</td>
                      <td className="num desk-ink-2">{sectorRisk.has(row.sector) ? share(sectorRisk.get(row.sector)) : "—"}</td>
                    </tr>
                  ))}
                  {(portfolio.cash > 0 || against.cash > 0) && (
                    <tr data-cash>
                      <td>Cash</td>
                      <td className="desk-portfolio-bars" aria-hidden="true">
                        <span style={{ width: `${(portfolio.cash / widest) * 100}%` }} />
                        <span style={{ width: `${(against.cash / widest) * 100}%` }} />
                      </td>
                      <td className="num">{share(portfolio.cash)}</td>
                      <td className="num desk-ink-2">{share(against.cash)}</td>
                      <td className={`num desk-${pointsTone(portfolio.cash - against.cash)}`}>{points(portfolio.cash - against.cash)}</td>
                      <td className="num desk-muted">—</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
          <RiskCard risk={risk} why={riskWhy} againstLabel={againstLabel} portfolio={portfolio} />
        </div>

        <div className="desk-span-6 desk-portfolio-stack">
          <Card
            title="Moves with rates, oil, the dollar and credit"
            subtitle={macro
              ? `How these shares moved on such a day, the market's own part included: a straight line from the daily slopes of ${fmtNum(macro.window.sessions, 0)} sessions to ${fmtDate(macro.window.to, "medium")}. A description of the past, not a forecast; cash does not move.`
              : "The measured reactions are not built yet."}
            action={<Link className="desk-link" to="/desk/research/macro">Each company's reactions</Link>}
            flush
          >
            <div className="desk-table-wrap">
              <table className="desk-table" data-stress>
                <thead>
                  <tr>
                    <th>Series and move</th>
                    <th className="num">This list</th>
                    <th className="num">{againstLabel}</th>
                    <th className="num">Difference</th>
                    <th className="num" title="SPY's daily return on the four series alone, over the same sessions">SPY itself</th>
                    <th className="num" title="Share of the list's invested weight in companies with a measured reaction">Read</th>
                  </tr>
                </thead>
                <tbody>
                  {DESK_MACRO_CHANNELS.map((channel) => {
                    const own = stress[channel].value, other = stressAgainst[channel].value;
                    return (
                      <tr key={channel} data-channel={channel}>
                        <td>{MACRO_REACTION_LABEL[channel]} <span className="desk-muted">{moveOf(channel)}</span></td>
                        <td className={`num desk-${pointsTone(own)}`}><b>{fmtPct(own, 1)}</b></td>
                        <td className="num desk-ink-2">{fmtPct(other, 1)}</td>
                        <td className={`num desk-${pointsTone(own === null || other === null ? null : own - other)}`}>{points(own === null || other === null ? null : own - other)}</td>
                        <td className="num desk-ink-2">{macro ? fmtPct(scaledReaction(channel, macro.market[channel]), 1) : "—"}</td>
                        <td className="num desk-muted">{stress[channel].value === null ? "—" : share(stress[channel].read, 0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card
            title="Red flags held"
            subtitle={`The five warning signs of the company page, by the weight of the list in the companies that raise them${analysisRead ? `, ${analysisRead}` : ""}. A sign is read only where the statements carry its lines.`}
            action={<Link className="desk-link" to="/desk/research/library/methods#red-flags">What each sign reads</Link>}
            flush
          >
            <div className="desk-table-wrap">
              <table className="desk-table" data-flags>
                <thead>
                  <tr>
                    <th>Sign</th>
                    <th className="num">Weight raised</th>
                    <th className="num">Weight read</th>
                    <th className="num">{againstLabel} raised</th>
                    <th>Raised at</th>
                  </tr>
                </thead>
                <tbody>
                  {flags.map((row, at) => (
                    <tr key={row.flag} data-flag={row.flag}>
                      <td>{FLAG_LABEL[row.flag]}</td>
                      <td className={`num ${row.raised > 0 ? "desk-down" : ""}`}>{row.read > 0 ? share(row.raised) : "—"}</td>
                      <td className="num desk-ink-2">{share(row.read, 0)}</td>
                      <td className="num desk-ink-2">{flagsAgainst[at].read > 0 ? share(flagsAgainst[at].raised) : "—"}</td>
                      <td className="desk-portfolio-holders">
                        {row.holders.length === 0 ? none : (
                          <>
                            {row.holders.slice(0, HOLDERS).map((line) => (
                              <CompanyLink key={line.company.cik} company={line.company} className="desk-link">{line.company.ticker} <span className="desk-muted">{share(line.weight)}</span></CompanyLink>
                            ))}
                            {row.holders.length > HOLDERS && <span className="desk-muted">and {fmtNum(row.holders.length - HOLDERS, 0)} more</span>}
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          {credit && <CreditCard portfolio={portfolio} against={against} againstLabel={againstLabel} againstText={againstText} credit={credit} creditOn={creditOn} />}
        </div>

        <Card
          title="Holdings"
          subtitle={`${listName}, largest first, ${priced}. Active = the weight here less the weight in ${againstText}.`}
          className="desk-span-12"
          flush
        >
          <div className="desk-table-wrap">
            <table className="desk-table" data-holdings>
              <thead>
                <tr>
                  <th className="num">#</th>
                  <th>Company</th>
                  <th>Sector</th>
                  <th className="num">Weight</th>
                  <th className="num">{againstLabel}</th>
                  <th className="num" title="The weight here less the comparison list's, in points of the whole">Active</th>
                  <th className="num" title={RISK_SHARE_ABOUT}>Risk share</th>
                  <th className="num">Market value</th>
                  <th className="num" title="The quality score: the mean of five ranks among the companies of the sector, 100 best">Quality</th>
                  <th className="num" title="Warning signs raised, of those read">Red flags</th>
                  <th className="num" title="Buffett's rules that pass at the latest fiscal year, of those with a verdict">Buffett</th>
                  <th className="num" title="Estimated from interest coverage by Damodaran's table, not an agency's rating; not formed for financial and real estate companies">Est. rating</th>
                  <th>Next report</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line, at) => {
                  const company = line.company;
                  const row = rows.get(company.cik);
                  const their = theirs.get(company.cik) ?? 0;
                  return (
                    <tr key={company.cik} data-holding={company.ticker}>
                      <td className="num desk-muted">{at + 1}</td>
                      <td>
                        <CompanyLink company={company} className="company-cell">
                          <span className="desk-ticker">{company.ticker}</span>
                          <span className="desk-muted">{company.name}</span>
                        </CompanyLink>
                      </td>
                      <td className="desk-ink-2">{company.sector ?? "—"}</td>
                      <td className="num"><b>{share(line.weight, 2)}</b></td>
                      <td className="num desk-ink-2">{their > 0 ? share(their, 2) : "—"}</td>
                      <td className={`num desk-${tone(line.weight - their)}`}>{fmtPct(line.weight - their, 2).replace("%", "")}</td>
                      <td className="num desk-ink-2">{risk?.shares.has(company.cik) ? share(risk.shares.get(company.cik), 2) : none}</td>
                      <td className="num">{fmtCap(company.marketCap)}</td>
                      <td className="num">{row?.quality ? <span title={`${ordinal(row.quality.place)} of ${row.quality.of} in the sector`}>{rankText(row.quality.score)}</span> : none}</td>
                      <td className="num">
                        {row?.flags?.read.length ? (
                          <span className={row.flags.raised.length ? "desk-down" : undefined} title={`${row.flags.raised.length ? `Raised: ${row.flags.raised.map((flag) => inSentence(FLAG_LABEL[flag])).join(", ")}` : "None raised"} · ${row.flags.read.length} of 5 read`}>
                            {row.flags.raised.length}{row.flags.read.length < 5 && <span className="desk-muted"> of {row.flags.read.length}</span>}
                          </span>
                        ) : none}
                      </td>
                      <td className="num">{row?.buffett ? `${row.buffett.passed} of ${row.buffett.ruled}` : none}</td>
                      <td className="num">{(() => { const rated = credit?.get(company.cik); return rated?.rating ? <span title={`Interest coverage ${fmtNum(rated.coverage, 2)}×`}>{ratingLetters(rated.rating)}</span> : none; })()}</td>
                      <td className="desk-ink-2">{nextReportDate(company)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="desk-portfolio-foot">
            {portfolio.lines.length > lines.length && <button type="button" className="desk-link" onClick={onShowAll}>Show all {fmtNum(portfolio.lines.length, 0)} holdings</button>}
            {portfolio.left.length > 0 && (
              <span className="desk-muted" data-left>Left out, no figure to weigh by: {portfolio.left.slice(0, 12).map((company) => company.ticker).join(", ")}{portfolio.left.length > 12 ? ` and ${fmtNum(portfolio.left.length - 12, 0)} more` : ""}.</span>
            )}
            {missing.length > 0 && (
              <span className="desk-muted" data-missing>
                Largest of {againstLabel === "All companies" ? "all companies" : `the ${againstLabel}`} not held:{" "}
                {missing.map((line, at) => (
                  <span key={line.company.cik}>{at > 0 && ", "}<CompanyLink company={line.company} className="desk-link">{line.company.ticker}</CompanyLink> {share(line.weight)}</span>
                ))}.
              </span>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

const RISK_SHARE_ABOUT = "The share of the list's variance over the three years that the holding carried: its weighted daily return times the list's deviation from its mean, summed over the sessions. The shares of all holdings add to 100%.";

function CreditCard({ portfolio, against, againstLabel, againstText, credit, creditOn }: { portfolio: Weighed; against: Weighed; againstLabel: string; againstText: string; credit: Map<number, DeskDebtSummaryRow>; creditOn: string | null }) {
  const split = creditSplit(portfolio, against, credit);
  const widest = Math.max(...split.map((row) => Math.max(row.weight, row.against)), 0.0001);
  const own = creditStrain(portfolio, credit), theirs = creditStrain(against, credit);
  const part = (value: number, read: number) => (read > 0 ? share(value / read) : "—");
  return (
    <Card
      title="Estimated credit"
      subtitle={`The list's weight by the rating its interest coverage earns in Damodaran's table (an estimate, not an agency's rating), beside ${againstText}.`}
      flush
    >
      <div className="desk-table-wrap">
        <table className="desk-table" data-credit>
          <thead>
            <tr>
              <th>Estimated grade</th>
              <th aria-hidden="true" />
              <th className="num">This list</th>
              <th className="num">{againstLabel}</th>
              <th className="num">Difference</th>
            </tr>
          </thead>
          <tbody>
            {split.map((row) => (
              <tr key={row.key} data-grade={row.key} className={row.key === "finance" || row.key === "unread" ? "desk-ink-2" : undefined}>
                <td>{row.label}</td>
                <td className="desk-portfolio-bars" aria-hidden="true">
                  <span style={{ width: `${(row.weight / widest) * 100}%` }} />
                  <span style={{ width: `${(row.against / widest) * 100}%` }} />
                </td>
                <td className="num">{share(row.weight)}</td>
                <td className="num desk-ink-2">{share(row.against)}</td>
                <td className={`num desk-${pointsTone(row.weight - row.against)}`}>{points(row.weight - row.against)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="desk-muted desk-portfolio-note" data-credit-strain>
        Below BBB: {part(own.speculative, own.rated)} of the weight with a rating ({againstLabel} {part(theirs.speculative, theirs.rated)}).
        Refinancing the principal due in the next two years at {creditOn ? `the yields of ${fmtDate(creditOn, "medium")}` : "today's yields"} adds more than {fmtPct(HEAVY_REFINANCING, 0, false)} of operating income a year at {part(own.heavy, own.refinancingRead)} of the weight where it is formed ({againstLabel} {part(theirs.heavy, theirs.refinancingRead)}).
        Each company's figures are on its page, in the Debt and refinancing card.
      </p>
    </Card>
  );
}

function RiskCard({ risk, why, againstLabel, portfolio }: { risk: ListRisk | null; why: string | null; againstLabel: string; portfolio: Weighed }) {
  if (!risk) {
    return (
      <Card title="Risk over three years" subtitle={why ?? "Reading the daily returns."}>
        {why === null ? <Shimmer height={160} /> : null}
      </Card>
    );
  }
  const columns: Risk[] = [risk.list, risk.comparison, risk.market];
  const when = (text: string) => <span className="desk-portfolio-when">{text}</span>;
  const row = (key: string, label: ReactNode, cell: (figures: Risk) => ReactNode) => (
    <tr key={key} data-risk-row={key}>
      <td>{label}</td>
      {columns.map((figures, at) => <td key={at} className={`num ${at === 0 ? "" : "desk-ink-2"}`}>{cell(figures)}</td>)}
    </tr>
  );
  const apart = (key: string, label: ReactNode, figures: Array<number | null>) => (
    <tr key={key} data-risk-row={key}>
      <td>{label}</td>
      {figures.map((value, at) => <td key={at} className={`num ${at === 0 ? "" : "desk-ink-2"}`}>{value === null ? <span className="desk-muted">—</span> : at === 0 ? <b>{share(value)}</b> : share(value)}</td>)}
    </tr>
  );
  const byCik = new Map(portfolio.lines.map((line) => [line.company.cik, line]));
  const carriers = riskCarriers(risk.shares);
  const unread = risk.unread.flatMap((cik) => byCik.get(cik)?.company.ticker ?? []);
  return (
    <Card
      title="Risk over three years"
      subtitle={`How the list moved at today's weights, held every day, over the ${fmtNum(risk.sessions, 0)} sessions from ${fmtDate(risk.from, "medium")} to ${fmtDate(risk.to, "medium")}. A description of the past, not a forecast; the list's own return is not shown, because today's weights favour the companies that have risen.`}
      flush
    >
      <div className="desk-table-wrap">
        <table className="desk-table" data-risk>
          <thead>
            <tr>
              <th>Measure</th>
              <th className="num">This list</th>
              <th className="num">{againstLabel}</th>
              <th className="num">SPY</th>
            </tr>
          </thead>
          <tbody>
            {row("volatility", <span title="The standard deviation of the daily return, times the square root of 252">Volatility a year</span>, (figures) => (figures === risk.list ? <b>{share(figures.volatility)}</b> : share(figures.volatility)))}
            {apart("apart-market", <span title="The standard deviation of the daily difference from SPY's return, a year: the tracking error. SPY held each day's own index weights and this list holds today's weights throughout, so even the S&P 500 list stands apart from SPY.">Apart from SPY a year</span>, [risk.apart.market, risk.apart.comparisonMarket, null])}
            {apart("apart-comparison", <span title="The standard deviation of the daily difference from the comparison list's return, a year: the tracking error">Apart from {againstLabel === "All companies" ? "all companies" : `the ${againstLabel}`} a year</span>, [risk.apart.comparison, null, null])}
            {row("worst-day", "Worst day", (figures) => <>{fmtPct(figures.worstDay.value, 1)}{when(fmtDate(figures.worstDay.date, "medium"))}</>)}
            {row("worst-month", <span title="The worst 21 sessions in a row, compounded">Worst 21 sessions</span>, (figures) => <>{fmtPct(figures.worstMonth.value, 1)}{when(`to ${fmtDate(figures.worstMonth.to, "medium")}`)}</>)}
            {row("fall", "Largest fall from a high", (figures) => <>{fmtPct(figures.fall.value, 1)}{when(figures.fall.value === 0 ? "no fall" : `${figures.fall.high ? fmtDate(figures.fall.high, figures.fall.high.slice(0, 4) === figures.fall.low.slice(0, 4) ? "short" : "medium") : "the start"} to ${fmtDate(figures.fall.low, "medium")}`)}</>)}
          </tbody>
        </table>
      </div>
      <div className="desk-portfolio-foot">
        {carriers.order.length > 0 && (
          <span data-risk-carriers>
            {carriers.half !== null && `Half of the list's moves were carried by ${fmtNum(carriers.half, 0)} of its ${fmtNum(risk.shares.size, 0)} holdings. `}
            Largest shares:{" "}
            {carriers.order.slice(0, HOLDERS).map((item, at) => {
              const line = byCik.get(item.cik)!;
              return <span key={item.cik}>{at > 0 && ", "}<CompanyLink company={line.company} className="desk-link">{line.company.ticker}</CompanyLink> {share(item.share)} <span className="desk-muted">(weight {share(line.weight)})</span></span>;
            })}.
          </span>
        )}
        {(risk.priced.list < 0.9995 || unread.length > 0) && (
          <span className="desk-muted" data-risk-read>
            On average {share(risk.priced.list)} of the list's weight had a return: a holding counts on the sessions it was priced, and on the others the rest of the list stands in.
            {unread.length > 0 && ` No return on record: ${unread.slice(0, 12).join(", ")}${unread.length > 12 ? ` and ${fmtNum(unread.length - 12, 0)} more` : ""}.`}
          </span>
        )}
        {risk.sessions < risk.window && (
          <span className="desk-muted" data-risk-sessions>
            Read over {fmtNum(risk.sessions, 0)} of the window's {fmtNum(risk.window, 0)} sessions: on the others less than half of the list, or of the comparison list, had a price.
          </span>
        )}
      </div>
    </Card>
  );
}

function RulesCard() {
  return (
    <Card title="Portfolio rules" subtitle={PORTFOLIO_RULES_ABOUT} className="desk-portfolio-rules">
      <div className="desk-table-wrap">
        <table className="desk-portfolio-rules-table" data-rules>
          <thead>
            <tr>
              <th scope="col">Rule</th>
              <th scope="col">What the source measured</th>
              <th scope="col">Our accounts and tests</th>
            </tr>
          </thead>
          <tbody>
            {PORTFOLIO_RULES.map((rule) => (
              <tr key={rule.key} data-rule={rule.key}>
                <th scope="row">{rule.rule}</th>
                <td>
                  {rule.evidence}
                  <span className="desk-portfolio-sources">
                    {rule.links.map((link) => <a key={link.href} className="desk-link" href={link.href} target="_blank" rel="noreferrer">{link.label}</a>)}
                  </span>
                </td>
                <td>{rule.ours}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
