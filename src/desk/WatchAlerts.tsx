/**
 * The Watchlist's alerts card and the hook that gathers them (src/desk/watch-alerts.ts holds the rules). The insider
 * purchases come from the followed companies' insider files (desk.watchInsiderBuys, public Form 4 reports); the
 * guidance changes from the Today page's recent file, for the owner and NDA reviewers only.
 */
import { useMemo, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowDownToLine, ArrowUpToLine, CalendarClock, FileText, Gauge, Activity, UserRound } from "lucide-react";
import { trpc } from "@/providers/trpc";
import { WATCH_INSIDER_DAYS, type DeskGuidanceRead } from "@contracts/desk-company";
import { Card, CompanyLink, Delta, Shimmer } from "./components";
import { useDesk } from "./context";
import { allCompanies, nextReportBasis, nextReportDate, REPORT_SESSION, useDeskSnapshot } from "./data";
import { fmtCap, fmtDate, fmtPrice, localToday, personName, relativeDay } from "./format";
import { GuidanceCell, guidanceReadFor } from "./guidance-at-report";
import { insiderPath } from "./pages/company/Insiders";
import { AHEAD_DAYS, MOVE_TIMES, RECENT_DAYS, watchAlerts, type WatchAlert } from "./watch-alerts";

/** The alerts of the followed companies, or null while the snapshot loads. */
export function useWatchAlerts(ciks: ReadonlySet<number>) {
  const { isPresentation, audienceReady } = useDesk();
  const snapshot = useDeskSnapshot();
  const list = useMemo(() => [...ciks].sort((a, b) => a - b), [ciks]);
  const buys = trpc.desk.watchInsiderBuys.useQuery({ ciks: list }, { enabled: list.length > 0, staleTime: 10 * 60_000, refetchOnWindowFocus: false });
  // the same query as the Today page's "Just reported" list
  const guidance = trpc.desk.guidanceRecent.useQuery(undefined, { enabled: audienceReady && isPresentation && list.length > 0, staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const today = localToday();
  const alerts = useMemo(() => {
    if (!snapshot.data) return null;
    const companies = allCompanies(snapshot.data).filter((company) => ciks.has(company.cik));
    return watchAlerts(snapshot.data, companies, { today, buys: buys.data ?? [], guidance: guidance.data?.changes ?? null });
  }, [snapshot.data, ciks, today, buys.data, guidance.data]);
  return { alerts, guidanceAsOf: guidance.data?.asOf ?? null, guidanceRead: guidance.data?.read, buysLoading: buys.isLoading && list.length > 0, buysError: buys.error?.message ?? null, today };
}

const ICON = { size: 15, "aria-hidden": true as const };

function AlertLine({ alert, guidanceAsOf, guidanceRead, today }: { alert: WatchAlert; guidanceAsOf: string | null; guidanceRead?: DeskGuidanceRead[]; today: string }) {
  const company = alert.company;
  let icon: ReactNode;
  let text: ReactNode;
  let side: ReactNode = <span className="desk-muted desk-nowrap" style={{ fontSize: 12.5 }}>{fmtDate(alert.date, "short")}</span>;
  switch (alert.kind) {
    case "report-ahead":
      icon = <CalendarClock {...ICON} />;
      text = <span title={nextReportBasis(company)}>Reports {nextReportDate(company, "weekday")}{company.nextEarningsSession ? `, ${REPORT_SESSION[company.nextEarningsSession.session]}` : ""}{company.nextEarningsBasis === "announced" ? "" : " (projected)"}</span>;
      side = <span className="desk-muted desk-nowrap" style={{ fontSize: 12.5 }}>{relativeDay(alert.date, today)}</span>;
      break;
    case "reported":
      icon = <FileText {...ICON} />;
      text = (
        <span style={{ display: "inline-flex", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
          <span>Reported · first reaction <Delta value={company.lastEarningsReaction} digits={1} /></span>
          {guidanceAsOf && <span style={{ fontSize: 12 }}><GuidanceCell compact rows={alert.guidance} ticker={company.ticker} readTo={guidanceAsOf} reported={company.lastEarnings} read={guidanceReadFor(guidanceRead, company.cik)} /></span>}
        </span>
      );
      break;
    case "move":
      icon = <Activity {...ICON} />;
      text = <span>Moved <Delta value={alert.move} digits={1} /> in the last session, {alert.times.toFixed(1)} times its usual daily move</span>;
      break;
    case "high":
    case "low":
      icon = alert.kind === "high" ? <ArrowUpToLine {...ICON} /> : <ArrowDownToLine {...ICON} />;
      text = <span>Closed at a 52-week {alert.kind} · {fmtPrice(company.close)}</span>;
      break;
    case "insider": {
      const { buying } = alert;
      const who = buying.ownerCik ? <Link className="desk-link" to={insiderPath(buying.ownerCik)}>{personName(buying.owner)}</Link> : personName(buying.owner);
      const days = buying.first === buying.last ? fmtDate(buying.first, "short") : `${fmtDate(buying.first, "short")} to ${fmtDate(buying.last, "short")}`;
      icon = <UserRound {...ICON} />;
      text = <span>{who}{buying.role ? <span className="desk-muted"> · {buying.role}</span> : null} bought {buying.valueUsd !== null ? fmtCap(buying.valueUsd) : "shares"} on the market{buying.lines > 1 ? ` in ${buying.lines} purchases` : ""}, {days}</span>;
      side = <span className="desk-muted desk-nowrap" style={{ fontSize: 12.5 }} title="The day the Form 4 was filed">filed {fmtDate(alert.date, "short")}</span>;
      break;
    }
    case "guidance":
      icon = <Gauge {...ICON} />;
      text = <span style={{ fontSize: 12.5 }}>Guidance outside a report · <GuidanceCell compact rows={alert.rows} ticker={company.ticker} readTo={alert.date} reported={null} /></span>;
      break;
  }
  return (
    <div className="desk-list-row" data-alert={alert.kind}>
      <span className="desk-list-main" style={{ alignItems: "baseline" }}>
        <span className="desk-muted" style={{ alignSelf: "center", display: "inline-flex" }}>{icon}</span>
        <CompanyLink company={company} className="desk-ticker desk-link" style={{ minWidth: 52 }}>{company.ticker}</CompanyLink>
        <span style={{ minWidth: 0 }}>{text}</span>
      </span>
      <span className="desk-list-side">{side}</span>
    </div>
  );
}

/** The alerts card: reports ahead on the left, what happened on the right. */
export function WatchAlertsCard({ ciks }: { ciks: ReadonlySet<number> }) {
  const { alerts, guidanceAsOf, guidanceRead, buysLoading, buysError, today } = useWatchAlerts(ciks);
  if (!ciks.size) return null;
  if (!alerts) return <Shimmer height={120} />;
  const subtitle = `For the companies you follow · reports of the next ${AHEAD_DAYS} days and the last ${RECENT_DAYS}, the last session's moves of ${MOVE_TIMES} times the usual or more and 52-week extremes, insider purchases filed in the last ${WATCH_INSIDER_DAYS} days${guidanceAsOf ? `, guidance changes of the last ${RECENT_DAYS} days` : ""}`;
  return (
    <Card className="desk-watch-alerts" title="Alerts" subtitle={subtitle}>
      <div className="desk-watch-alerts-grid">
        <section aria-label="Ahead">
          <div className="desk-eyebrow" style={{ marginBottom: 4 }}>Ahead</div>
          {alerts.ahead.length ? alerts.ahead.map((alert) => <AlertLine key={`${alert.kind}|${alert.company.cik}|${alert.date}`} alert={alert} guidanceAsOf={guidanceAsOf} guidanceRead={guidanceRead} today={today} />)
            : <div className="desk-empty">No report of a followed company in the next {AHEAD_DAYS} days.</div>}
        </section>
        <section aria-label="Recent">
          <div className="desk-eyebrow" style={{ marginBottom: 4 }}>Recent</div>
          {alerts.recent.length ? alerts.recent.map((alert, index) => <AlertLine key={`${alert.kind}|${alert.company.cik}|${alert.date}|${index}`} alert={alert} guidanceAsOf={guidanceAsOf} guidanceRead={guidanceRead} today={today} />)
            : <div className="desk-empty">Nothing of note at the followed companies.</div>}
          {buysLoading && <div className="desk-muted" style={{ fontSize: 12.5, paddingTop: 6 }}>Reading the insider filings…</div>}
          {buysError && <div className="desk-down" style={{ fontSize: 12.5, paddingTop: 6 }}>The insider purchases could not be read: {buysError}</div>}
        </section>
      </div>
    </Card>
  );
}
