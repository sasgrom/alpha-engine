import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { DeskEarningsMove, DeskEarningsMovesMarket } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { trpc } from "@/providers/trpc";
import { Card, CompanyLink, Delta, Kpi, Notice, Segmented, Shimmer } from "../../components";
import { useDesk, useDocumentTitle } from "../../context";
import { deskCompanies, deskView, epsSurprise, impliedMoveFor, INDEX_COMPANIES, nextReportBasis, nextReportDate, periodBreadth, useDeskSnapshot, useIndexFilter } from "../../data";
import { IndexFilter } from "../../IndexFilter";
import { DevNotes } from "../../DevNotes";
import { daysBetween, fmtCap, fmtDate, fmtNum, fmtPct, localToday, relativeDay } from "../../format";
import { EvidenceNote, ResearchFrame } from "../../ResearchParts";
import { GuidanceCell, guidanceAtReport, guidanceReadFor } from "../../guidance-at-report";
import AnalystLag from "./AnalystLag";
import { EarningsSeasons } from "./EarningsSeasons";

type Span = "7" | "14" | "30";
type SortKey = "date" | "reaction" | "surprise" | "drift" | "cap";

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Beat, in line or missed: the reported EPS against the consensus, to the cent the figures are reported in. */
function verdict(company: DeskCompany): "beat" | "in line" | "missed" | null {
  const last = company.consensus?.last;
  if (!last) return null;
  const difference = last.eps - last.consensus;
  return difference >= 0.005 ? "beat" : difference <= -0.005 ? "missed" : "in line";
}

/** The EPS against the consensus: "+$0.14" with "2.09 vs 1.95" beneath; the share only where the consensus is 10 cents or more. */
function SurpriseCell({ company }: { company: DeskCompany }) {
  const last = company.consensus?.last;
  if (!last) return <span className="desk-muted">—</span>;
  const difference = last.eps - last.consensus;
  const share = Math.abs(last.consensus) >= 0.1 ? epsSurprise(company) : null;
  const sign = difference >= 0.005 ? "+" : difference <= -0.005 ? "−" : "±";
  return (
    <span title={`Reported EPS ${fmtNum(last.eps)} against a consensus of ${fmtNum(last.consensus, 3)} (Yahoo, quarter to ${fmtDate(last.quarterEnd, "short")})`}>
      <span className={difference >= 0.005 ? "desk-up" : difference <= -0.005 ? "desk-down" : "desk-ink-2"}>{sign}${fmtNum(Math.abs(difference))}</span>
      {share !== null ? <span className="desk-muted"> · {fmtPct(share, 1)}</span> : null}
      <span className="desk-muted" style={{ display: "block", fontSize: 11.5 }}>{fmtNum(last.eps)} vs {fmtNum(last.consensus)}</span>
    </span>
  );
}

/** The company's measured report when it is the one on this list (its date within a few days of the report date). */
function measuredMove(market: DeskEarningsMovesMarket | null, company: DeskCompany): DeskEarningsMove | null {
  const latest = market?.companies.find((row) => row.cik === company.cik)?.latest ?? null;
  return latest && company.lastEarnings && Math.abs(daysBetween(company.lastEarnings, latest.date)) <= 4 ? latest : null;
}

/** What the options priced on the eve, and how far the stock went against it. */
function PricedCell({ move }: { move: DeskEarningsMove | null }) {
  if (!move) return <span className="desk-muted" title="No option chain was captured on the eve of this report">—</span>;
  const ratio = Math.abs(move.move) / move.priced;
  return (
    <span title={`On the ${fmtDate(move.eve, "medium")} close the straddle to ${fmtDate(move.expiry, "medium")} cost ${fmtPct(move.priced, 1, false)} of the price; the stock moved ${fmtPct(move.move, 1)} to the ${fmtDate(move.end, "medium")} close`}>
      ±{fmtPct(move.priced, 1, false)}
      <span className={ratio > 1 ? "desk-ink" : "desk-muted"} style={{ display: "block", fontSize: 11.5, fontWeight: ratio > 1 ? 600 : undefined }}>moved {fmtNum(ratio, 2)}×</span>
    </span>
  );
}

/** "continued" when the move after the reaction window has the reaction's sign, "reversed" when the opposite. */
function follow(company: DeskCompany): string {
  const reaction = company.lastEarningsReaction;
  const drift = company.lastEarningsDrift;
  if (reaction === null || drift === null || drift === undefined || Math.abs(drift) < 0.005 || Math.abs(reaction) < 0.005) return "—";
  return Math.sign(reaction) === Math.sign(drift) ? "continued" : "reversed";
}

export default function Earnings() {
  useDocumentTitle("Earnings");
  const snapshot = useDeskSnapshot();
  const [span, setSpan] = useState<Span>("14");
  const [sector, setSector] = useState("all");
  const [sort, setSort] = useState<SortKey>("date");
  const [index, setIndex] = useIndexFilter();
  const data = snapshot.data;
  // every company we hold, or the members of the chosen index
  const companies = useMemo(() => deskCompanies(data, index), [data, index]);
  const today = localToday();
  // guidance is for the owner and reviewers who accepted the agreement: nobody else's browser asks for it
  const { isPresentation, audienceReady } = useDesk();
  const guidance = trpc.desk.guidanceMarket.useQuery(undefined, { enabled: audienceReady && isPresentation, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const changes = guidance.data?.changes ?? null;
  const readTo = guidance.data?.asOf ?? "";
  const movesQuery = trpc.desk.earningsMoves.useQuery(undefined, { enabled: audienceReady && isPresentation, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const moves = movesQuery.data ?? null;
  const pricedNext = useMemo(() => new Map((moves?.upcoming ?? []).map((row) => [row.cik, row])), [moves]);

  const reported = useMemo(() => {
    if (!data) return [];
    const rows = companies.filter(
      (company) => company.lastEarnings && daysBetween(company.lastEarnings, data.session) >= 0 && daysBetween(company.lastEarnings, data.session) <= Number(span) && (sector === "all" || company.sector === sector),
    );
    const value = (company: DeskCompany) => (sort === "reaction" ? company.lastEarningsReaction : sort === "surprise" ? epsSurprise(company) : sort === "drift" ? company.lastEarningsDrift ?? null : sort === "cap" ? company.marketCap : null);
    return rows.sort((a, b) => (sort === "date" ? b.lastEarnings!.localeCompare(a.lastEarnings!) || (b.marketCap ?? 0) - (a.marketCap ?? 0) : (value(b) ?? -Infinity) - (value(a) ?? -Infinity)));
  }, [data, companies, span, sector, sort]);

  const upcoming = useMemo(() => {
    if (!data) return [];
    return companies
      .filter((company) => company.nextEarnings && company.nextEarnings >= today && daysBetween(data.session, company.nextEarnings) <= 30 && (sector === "all" || company.sector === sector))
      .sort((a, b) => a.nextEarnings!.localeCompare(b.nextEarnings!) || (b.marketCap ?? 0) - (a.marketCap ?? 0));
  }, [data, companies, sector, today]);

  if (snapshot.isLoading) return <ResearchFrame><Shimmer height={520} /></ResearchFrame>;
  if (snapshot.error) return <ResearchFrame><Notice title="The market snapshot could not be loaded">{snapshot.error.message}</Notice></ResearchFrame>;
  if (!data) return <ResearchFrame><Notice title="Earnings are not ready yet">The market snapshot has not been built.</Notice></ResearchFrame>;

  const reactions = reported.map((company) => company.lastEarningsReaction).filter((value): value is number => value !== null);
  const measured = reported.map((company) => measuredMove(moves, company)).filter((move): move is DeskEarningsMove => move !== null);
  const up = reported.filter((company) => (company.lastEarningsReaction ?? 0) > 0);
  const down = reported.filter((company) => (company.lastEarningsReaction ?? 0) < 0);
  const drifts = (rows: DeskCompany[]) => rows.map((company) => company.lastEarningsDrift).filter((value): value is number => value !== null && value !== undefined);
  const market = periodBreadth(companies, "w1");
  const judged = reported.filter((company) => verdict(company) !== null);
  const beat = judged.filter((company) => verdict(company) === "beat");
  const missed = judged.filter((company) => verdict(company) === "missed");
  const reactionsOf = (rows: DeskCompany[]) => rows.map((company) => company.lastEarningsReaction).filter((value): value is number => value !== null);

  return (
    <ResearchFrame>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Research · reports, first reactions and what followed</span>
          <h1>Earnings</h1>
          <p className="desk-lede">Who reported, how the earnings compared with what analysts expected, how the stock reacted to the release, and how it has moved since. Upcoming dates are the company's announced date where there is one, else projected from its own calendar.</p>
        </div>
      </div>

      <EvidenceNote family="reaction">
        <p className="desk-muted" style={{ margin: 0, fontSize: 12.5 }}>
          The figures below describe the current season. They are not a test: one season is a few hundred reports that share one market.
        </p>
      </EvidenceNote>

      <div className="desk-controls">
        <IndexFilter snapshot={data} value={index} onChange={setIndex} />
        <Segmented label="Reported within" options={[{ value: "7", label: "7 days" }, { value: "14", label: "14 days" }, { value: "30", label: "30 days" }]} value={span} onChange={setSpan} />
        <select className="desk-select" aria-label="Sector" value={sector} onChange={(event) => setSector(event.target.value)}>
          <option value="all">All sectors</option>
          {deskView(data, index).sectors.map((row) => <option key={row.name} value={row.name}>{row.name}</option>)}
        </select>
        <Segmented label="Sort reported by" options={[{ value: "date", label: "Newest" }, { value: "reaction", label: "Reaction" }, { value: "surprise", label: "Surprise" }, { value: "drift", label: "Since then" }, { value: "cap", label: "Size" }]} value={sort} onChange={setSort} />
      </div>

      <div className="desk-kpis">
        <Kpi label={`Reported in ${span} days`} value={String(reported.length)} note={sector === "all" ? INDEX_COMPANIES[index] : sector} />
        <Kpi
          label="Median reaction"
          value={<Delta value={median(reactions)} digits={1} />}
          note={`last close before the release to the first after · ${up.length} rose, ${down.length} fell${reactions.length ? ` (${fmtPct(up.length / reactions.length, 0, false)} rose)` : ""}`}
        />
        <Kpi
          label="Beat the consensus"
          value={judged.length ? fmtPct(beat.length / judged.length, 0, false) : "—"}
          note={judged.length ? `${beat.length} beat · ${missed.length} missed of ${judged.length} · median reaction ${fmtPct(median(reactionsOf(beat)), 1)} after a beat, ${fmtPct(median(reactionsOf(missed)), 1)} after a miss` : "no consensus for these reports"}
        />
        <Kpi label="Since then, after a rise" value={<Delta value={median(drifts(up))} digits={1} />} note={`median of ${drifts(up).length.toLocaleString("en-US")} companies`} />
        <Kpi label="Since then, after a fall" value={<Delta value={median(drifts(down))} digits={1} />} note={`median of ${drifts(down).length} · median of the list 1W ${fmtPct(market.median, 1)}`} />
        {measured.length > 0 && (
          <Kpi
            label="Moved more than the options priced"
            value={`${measured.filter((move) => Math.abs(move.move) > move.priced).length.toLocaleString("en-US")} of ${measured.length.toLocaleString("en-US")}`}
            note={`reports with an option chain on the eve · median ${fmtNum(median(measured.map((move) => Math.abs(move.move) / move.priced)), 2)}× the priced move`}
          />
        )}
      </div>

      <div className="desk-grid">
        <Card className="desk-span-7" flush title="Reported" subtitle={`Reaction: from the last close before the release to the first close after it (two sessions around the report, marked ², where the release time is not known) · EPS against the analysts' consensus before it (Yahoo, one basis) · Since then: from the end of that window to the latest close${changes ? " · Guidance: what the release changed, the year's figure before the quarter's (hover for all, the period opens the release)" : ""}`}>
          <div className="desk-table-wrap scroll" style={{ maxHeight: 620 }}>
            <table className="desk-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Report</th>
                  <th className="num">Reaction</th>
                  {moves && <th className="num">Priced</th>}
                  <th className="num">EPS vs consensus</th>
                  {changes && <th>Guidance</th>}
                  <th className="num">Since then</th>
                  <th>Followed</th>
                  <th className="num">Market value</th>
                </tr>
              </thead>
              <tbody>
                {reported.map((company) => (
                  <tr key={company.cik} style={{ cursor: "default" }}>
                    <td>
                      <CompanyLink company={company} className="company-cell">
                        <span className="desk-ticker">{company.ticker}</span>
                        <span>{company.name}</span>
                      </CompanyLink>
                    </td>
                    <td className="desk-ink-2">{fmtDate(company.lastEarnings, "short")}</td>
                    <td className="num">
                      <Delta value={company.lastEarningsReaction} digits={1} />
                      {company.lastEarningsReaction !== null && !company.lastEarningsReactionTimed && company.lastEarningsReactionSessions === 2 ? <span className="desk-muted" title="Two sessions around the report: the release time is not known">²</span> : null}
                    </td>
                    {moves && <td className="num"><PricedCell move={measuredMove(moves, company)} /></td>}
                    <td className="num"><SurpriseCell company={company} /></td>
                    {changes && <td style={{ fontSize: 12 }}><GuidanceCell rows={guidanceAtReport(changes, company)} ticker={company.ticker} readTo={readTo} reported={company.lastEarnings} read={guidanceReadFor(guidance.data?.read, company.cik)} /></td>}
                    <td className="num">
                      <Delta value={company.lastEarningsDrift ?? null} digits={1} />
                      {company.lastEarningsDriftSessions ? <span className="desk-muted" style={{ fontSize: 11.5 }}> · {company.lastEarningsDriftSessions}d</span> : null}
                    </td>
                    <td className="desk-ink-2">{follow(company)}</td>
                    <td className="num desk-ink-2">{fmtCap(company.marketCap)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!reported.length && <div className="desk-empty" style={{ padding: 20 }}>No reports in this window.</div>}
        </Card>

        <Card className="desk-span-5" flush title="Coming up · 30 days" subtitle="Dates announced by the company (Yahoo), else projected with ~ · consensus EPS and where it stood 90 days ago · implied: the at-the-money straddle to the first expiry after the report, from the latest evening chain">
          <div className="desk-table-wrap scroll" style={{ maxHeight: 620 }}>
            <table className="desk-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Date</th>
                  <th className="num">Consensus EPS</th>
                  <th className="num">Implied</th>
                  <th className="num">Last reaction</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((company) => {
                  const priced = pricedNext.get(company.cik);
                  const implied = priced && priced.report === company.nextEarnings ? { pct: priced.priced, days: priced.days, expiry: priced.expiry as string | null } : (() => { const value = impliedMoveFor(company, Math.max(1, daysBetween(data.session, company.nextEarnings!))); return value ? { ...value, expiry: null } : null; })();
                  return (
                    <tr key={company.cik} style={{ cursor: "default" }}>
                      <td>
                        <CompanyLink company={company} className="company-cell" style={{ minWidth: 120 }}>
                          <span className="desk-ticker">{company.ticker}</span>
                          <span>{company.name}</span>
                        </CompanyLink>
                      </td>
                      <td>
                        {nextReportDate(company, "weekday")}
                        <span className="desk-muted" style={{ display: "block", fontSize: 11.5, whiteSpace: "normal" }}>{relativeDay(company.nextEarnings!, today)} · {nextReportBasis(company)}</span>
                      </td>
                      <td className="num">
                        {company.consensus?.next ? (
                          <span title={`${company.consensus.next.analysts ?? "?"} analysts · range ${fmtNum(company.consensus.next.epsLow)} to ${fmtNum(company.consensus.next.epsHigh)} · quarter to ${fmtDate(company.consensus.next.quarterEnd, "short")}`}>
                            {fmtNum(company.consensus.next.eps)}
                            {company.consensus.next.eps90dAgo !== null && Math.abs(company.consensus.next.eps90dAgo) >= 0.1 ? (
                              <span className="desk-muted" style={{ display: "block", fontSize: 11.5 }}>
                                <Delta value={(company.consensus.next.eps - company.consensus.next.eps90dAgo) / Math.abs(company.consensus.next.eps90dAgo)} digits={1} /> in 90 days
                              </span>
                            ) : null}
                          </span>
                        ) : <span className="desk-muted">—</span>}
                      </td>
                      <td className="num" title={implied?.expiry ? `The at-the-money straddle to ${fmtDate(implied.expiry, "medium")} (${implied.days} days), over the price; it also prices the ordinary days until then` : undefined}>{implied ? `±${fmtPct(implied.pct, 1, false)}` : <span className="desk-muted">—</span>}</td>
                      <td className="num"><Delta value={company.lastEarningsReaction} digits={1} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!upcoming.length && <div className="desk-empty" style={{ padding: 20 }}>No reports expected in the next 30 days.</div>}
        </Card>

        <EarningsSeasons group={index} />
        <AnalystLag />
      </div>

      <p className="desk-muted" style={{ fontSize: 12.5, marginTop: 12 }}>
        What management guided to, and how it changed, is under <Link className="desk-link" to="/desk/research/guidance">Guidance</Link>, and for one company on its page.
      </p>
      <DevNotes page="earnings" />
    </ResearchFrame>
  );
}
