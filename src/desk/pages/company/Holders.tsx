import { useState } from "react";
import { trpc } from "@/providers/trpc";
import type { DeskCompanyHolders, DeskHoldersQuarter } from "@contracts/desk-company";
import type { FundFlowsCompany } from "@contracts/fund-flows";
import { PeriodBars } from "../../charts/PeriodBars";
import { Card, Shimmer } from "../../components";
import { useDesk } from "../../context";
import { daysBetween, entityName, fmtCap, fmtCompact, fmtDate, fmtPct, localToday } from "../../format";

function Stat({ label, value, title }: { label: string; value: React.ReactNode; title?: string }) {
  return (
    <div className="desk-stat" title={title}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

/** "+184.9M" / "−12.0M": shares bought less shares sold over the quarter. */
export function netShares(quarter: DeskHoldersQuarter): string | null {
  if (quarter.sharesBought === null || quarter.sharesSold === null) return null;
  const net = quarter.sharesBought - quarter.sharesSold;
  return `${net > 0 ? "+" : ""}${fmtCompact(net)}`;
}

/** A quarter's 13F reports are due 45 days after it ends: past that for the next quarter, the newest quarter shown is not the latest filed. */
export function holdersBehind(data: DeskCompanyHolders, today: string): boolean {
  const last = data.quarters.at(-1);
  return !!last && daysBetween(last.period, today) > 92 + 45 + 7;
}

/**
 * Fund holdings from the 13F standard: the funds whose reports are read, as known a set time after the quarter. The
 * largest holders come from the same fund books through the Flows files.
 */
export function CompanyHolders({ cik }: { cik: number }) {
  const query = trpc.desk.companyHolders.useQuery({ cik }, { enabled: cik > 0, staleTime: 30 * 60_000 });
  const flows = trpc.desk.flowsCompany.useQuery({ cik }, { enabled: cik > 0, staleTime: 30 * 60_000 });
  if (query.isLoading) {
    return (
      <div style={{ display: "grid", gap: 8 }}>
        <Shimmer height={16} />
        <Shimmer height={16} width="70%" />
      </div>
    );
  }
  if (query.error) return <div className="desk-empty" style={{ padding: "6px 0" }}>The fund holdings could not be loaded: {query.error.message}</div>;
  const data = query.data;
  const last = data?.quarters.at(-1);
  if (!data || !last) return <FundBooksHolders flows={flows.data ?? null} loading={flows.isLoading} />;
  const net = netShares(last);
  const top = (flows.data?.holders ?? []).slice(0, 3);
  return (
    <>
      <div className="desk-stats" style={{ gridTemplateColumns: "1fr" }}>
        <Stat label={`Funds holding (${fmtDate(last.period, "medium")})`} value={`${last.holders.toLocaleString("en-US")} of ${last.fundsFiled.toLocaleString("en-US")}`} title={`Of the ${last.fundsFiled} large funds whose report for the quarter was on file by ${fmtDate(last.knownAt, "medium")}`} />
        <Stat label="Share of the stock they hold" value={last.shareOfStock === null ? "—" : fmtPct(last.shareOfStock, 1, false)} title={last.shareOfStock === null && last.shareNote ? last.shareNote : "Shares held by these funds ÷ shares outstanding, both on today's share basis"} />
        <Stat label="Value held" value={fmtCap(last.valueUsd)} />
        {last.entries !== null && last.exits !== null && (
          <Stat label="New holders / full exits in the quarter" value={`${last.entries} / ${last.exits}`} title={last.continuing !== null ? `Among the ${last.continuing} funds that reported this quarter and the one before` : undefined} />
        )}
        {net !== null && <Stat label="Shares bought less sold in the quarter" value={net} title="On today's share basis" />}
        {last.top10Share !== null && <Stat label="Held by the ten largest of them" value={fmtPct(last.top10Share, 1, false)} />}
        {top.map((holder) => <Stat key={holder.cik} label={entityName(holder.name)} value={fmtCap(holder.usd)} />)}
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "8px 0 0" }}>
        13F standard {data.version}, as known on {fmtDate(last.knownAt, "medium")}.
        {holdersBehind(data, localToday()) ? " The reports for the quarter after it are not collected yet." : ""}
      </p>
    </>
  );
}

/** "+$23.6M" / "−$4.1M": dollars bought less dollars sold. */
const usd = (value: number) => (value > 0 ? fmtCap(value) : "$0");
const signedUsd = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${usd(Math.abs(value))}`;

/**
 * A company the 13F standard has no rows for (since k16.10 it covers the S&P 500 and the other Russell 1000 companies;
 * left out are those without a share basis or share counts in the standards): its latest quarter in the fund books
 * behind the Flows page, which carry no share of the stock.
 */
function FundBooksHolders({ flows, loading }: { flows: FundFlowsCompany | null; loading: boolean }) {
  if (loading) return <Shimmer height={16} />;
  const point = flows?.series.at(-1);
  if (!flows || !point || point.holders === 0) {
    return <div className="desk-empty" style={{ padding: "6px 0" }}>No fund the fund books follow holds this company, and the 13F standard has no rows for it.</div>;
  }
  return (
    <>
      <div className="desk-stats" style={{ gridTemplateColumns: "1fr" }} data-fund-books>
        <Stat label={`Funds holding (${fmtDate(point.quarter, "medium")})`} value={point.holders.toLocaleString("en-US")} title="Funds of the fund books with a position at the quarter's end" />
        <Stat label="Value held" value={fmtCap(point.held)} title="At the quarter's end prices" />
        <Stat label="New holders / full exits in the quarter" value={`${point.opened} / ${point.closed}`} />
        <Stat label="Bought less sold in the quarter" value={signedUsd(point.net)} title={`${point.buyers} funds bought ${usd(point.bought)}, ${point.sellers} sold ${usd(point.sold)}`} />
        {flows.holders.slice(0, 3).map((holder) => <Stat key={holder.cik} label={entityName(holder.name)} value={fmtCap(holder.usd)} />)}
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "8px 0 0" }}>
        From the fund books behind the Flows page: the 13F standard, which gives the share of the stock, has no rows for this company (its share basis or share counts are not in the standards).
      </p>
    </>
  );
}

const quarterLabel = (period: string) => `Q${Math.ceil(Number(period.slice(5, 7)) / 3)} ${period.slice(2, 4)}`;
const signedCompact = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${fmtCompact(Math.abs(value))}`;
const SHOWN_QUARTERS = 8;

/**
 * The 13F standard's quarters for one company, oldest to newest in the charts and newest first in the table. The count
 * of holders depends on how many funds' reports were read for the quarter; the share of the stock they hold is the
 * figure to compare across quarters.
 */
export function CompanyHoldersHistory({ cik }: { cik: number }) {
  const { palette } = useDesk();
  const [all, setAll] = useState(false);
  const query = trpc.desk.companyHolders.useQuery({ cik }, { enabled: cik > 0, staleTime: 30 * 60_000 });
  const quarters = query.data?.quarters ?? [];
  if (quarters.length < 2) return query.isLoading ? null : <FundBooksHistory cik={cik} />;
  const newestFirst = [...quarters].reverse();
  const rows = all ? newestFirst : newestFirst.slice(0, SHOWN_QUARTERS);
  const share = quarters.map((quarter) => ({
    key: quarter.period, label: quarterLabel(quarter.period), value: quarter.shareOfStock,
    title: `Quarter to ${fmtDate(quarter.period, "medium")} · ${quarter.holders.toLocaleString("en-US")} of ${quarter.fundsFiled.toLocaleString("en-US")} funds hold it`,
  }));
  const net = quarters.map((quarter) => ({
    key: quarter.period, label: quarterLabel(quarter.period),
    value: quarter.sharesBought !== null && quarter.sharesSold !== null ? quarter.sharesBought - quarter.sharesSold : null,
    title: `Quarter to ${fmtDate(quarter.period, "medium")}${quarter.sharesBought !== null && quarter.sharesSold !== null ? ` · bought ${fmtCompact(quarter.sharesBought)}, sold ${fmtCompact(quarter.sharesSold)} shares` : ""}`,
  }));
  const first = quarters[0], last = quarters.at(-1)!;
  // a company with no usable share count in any quarter (several share classes, no total filed) shows why instead of a chart
  const withShare = quarters.some((quarter) => quarter.shareOfStock !== null);
  return (
    <Card
      className="desk-span-12"
      title="Fund holdings by quarter"
      subtitle={`13F standard ${query.data!.version} · ${quarters.length} quarters, ${fmtDate(first.period, "medium")} to ${fmtDate(last.period, "medium")}, each as known a set time after the quarter · the number of holders depends on how many funds' reports were read${withShare ? "; the share of the stock is the figure to compare" : ""}`}
    >
      <div className="desk-pair-charts" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24, marginBottom: 14 }}>
        <div data-holders-share>
          <div className="desk-muted" style={{ fontSize: 12, marginBottom: 2 }}>Share of the stock the funds hold</div>
          {withShare ? (
            <PeriodBars bars={share} format={(value) => fmtPct(value, 1, false)} axisFormat={(value) => fmtPct(value, 0, false)} yearSteps={4} name="Share of the stock held by the funds read, by quarter" height={130} palette={palette} />
          ) : (
            <div className="desk-muted" style={{ fontSize: 12.5, paddingTop: 8 }} data-holders-no-share>
              Not known for this company. {last.shareNote ?? "The 13F standard has no usable share count for it."}
            </div>
          )}
        </div>
        <div data-holders-net>
          <div className="desk-muted" style={{ fontSize: 12, marginBottom: 2 }}>Shares bought less shares sold by the funds, on today's share basis</div>
          <PeriodBars bars={net} format={signedCompact} yearSteps={0} name="Shares the funds bought less sold, by quarter" height={130} palette={palette} />
        </div>
      </div>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }}>
          <thead>
            <tr>
              <th scope="col" style={{ position: "static" }}>Quarter</th>
              <th scope="col" className="num" style={{ position: "static" }}>Funds holding</th>
              <th scope="col" className="num" style={{ position: "static" }}>Share of the stock</th>
              <th scope="col" className="num" style={{ position: "static" }}>Value held</th>
              <th scope="col" className="num" style={{ position: "static" }} title="Among the funds that reported this quarter and the one before">New / full exits</th>
              <th scope="col" className="num" style={{ position: "static" }} title="New holders less full exits, over the funds that reported both quarters">Breadth</th>
              <th scope="col" className="num" style={{ position: "static" }}>Bought less sold</th>
              <th scope="col" className="num" style={{ position: "static" }}>Ten largest</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((quarter) => {
              const netShares = quarter.sharesBought !== null && quarter.sharesSold !== null ? quarter.sharesBought - quarter.sharesSold : null;
              return (
                <tr key={quarter.period} style={{ cursor: "default" }}>
                  <td title={`Reports on file by ${fmtDate(quarter.knownAt, "medium")}`}>{fmtDate(quarter.period, "medium")}</td>
                  <td className="num" title={`${quarter.fundsFiled.toLocaleString("en-US")} funds' reports read by ${fmtDate(quarter.knownAt, "medium")}; ${quarter.fundsInBook.toLocaleString("en-US")} filed in the end; BlackRock's and Vanguard's several filers count as one holder each`}>
                    {quarter.holders.toLocaleString("en-US")} <span className="desk-muted">of {quarter.fundsFiled.toLocaleString("en-US")}</span>
                  </td>
                  <td className="num" title={quarter.shareOfStock === null ? quarter.shareNote ?? undefined : undefined}>{quarter.shareOfStock === null ? "—" : fmtPct(quarter.shareOfStock, 1, false)}</td>
                  <td className="num">{fmtCap(quarter.valueUsd)}</td>
                  <td className="num" title={quarter.continuing !== null ? `Among ${quarter.continuing} funds that reported both quarters` : undefined}>{quarter.entries !== null && quarter.exits !== null ? `${quarter.entries} / ${quarter.exits}` : "—"}</td>
                  <td className="num">{quarter.breadthChange === null ? "—" : fmtPct(quarter.breadthChange, 1)}</td>
                  <td className="num" title="Shares, on today's share basis">{netShares === null ? "—" : signedCompact(netShares)}</td>
                  <td className="num">{quarter.top10Share === null ? "—" : fmtPct(quarter.top10Share, 1, false)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {quarters.length > SHOWN_QUARTERS && (
        <button type="button" className="desk-link" style={{ border: "none", background: "transparent", padding: 0, marginTop: 8, font: "inherit", fontSize: 12.5, cursor: "pointer" }} onClick={() => setAll((open) => !open)}>
          {all ? `Show the latest ${SHOWN_QUARTERS}` : `Show all ${quarters.length} quarters`}
        </button>
      )}
    </Card>
  );
}

/**
 * A company the 13F standard has no rows for: its quarters in the fund books behind the Flows page. Every report on file
 * counts, in dollars at each quarter's end; there is no share of the stock, which needs the standard's share counts.
 */
function FundBooksHistory({ cik }: { cik: number }) {
  const { palette } = useDesk();
  const [all, setAll] = useState(false);
  const flows = trpc.desk.flowsCompany.useQuery({ cik }, { enabled: cik > 0, staleTime: 30 * 60_000 });
  const series = (flows.data?.series ?? []).filter((point) => point.holders > 0);
  if (series.length < 2) return null;
  const newestFirst = [...series].reverse();
  const rows = all ? newestFirst : newestFirst.slice(0, SHOWN_QUARTERS);
  const held = series.map((point) => ({
    key: point.quarter, label: quarterLabel(point.quarter), value: point.held,
    title: `Quarter to ${fmtDate(point.quarter, "medium")} · ${point.holders.toLocaleString("en-US")} funds hold it`,
  }));
  const net = series.map((point) => ({
    key: point.quarter, label: quarterLabel(point.quarter), value: point.net,
    title: `Quarter to ${fmtDate(point.quarter, "medium")} · ${point.buyers} funds bought ${usd(point.bought)}, ${point.sellers} sold ${usd(point.sold)}`,
  }));
  const first = series[0], last = series.at(-1)!;
  return (
    <Card
      className="desk-span-12"
      title="Fund holdings by quarter"
      subtitle={`From the fund books behind the Flows page · ${series.length} quarters, ${fmtDate(first.quarter, "medium")} to ${fmtDate(last.quarter, "medium")}, every report on file · in dollars at each quarter's end; no share of the stock: the 13F standard has no rows for this company`}
    >
      <div className="desk-pair-charts" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 24, marginBottom: 14 }} data-books-history>
        <div data-books-held>
          <div className="desk-muted" style={{ fontSize: 12, marginBottom: 2 }}>Value the funds hold</div>
          <PeriodBars bars={held} format={fmtCap} yearSteps={4} name="Value held by the funds of the fund books, by quarter" height={130} palette={palette} />
        </div>
        <div data-books-net>
          <div className="desk-muted" style={{ fontSize: 12, marginBottom: 2 }}>Dollars bought less dollars sold by the funds</div>
          <PeriodBars bars={net} format={signedUsd} yearSteps={0} name="Dollars the funds bought less sold, by quarter" height={130} palette={palette} />
        </div>
      </div>
      <div className="desk-table-wrap">
        <table className="desk-table" style={{ fontSize: 12.5 }}>
          <thead>
            <tr>
              <th scope="col" style={{ position: "static" }}>Quarter</th>
              <th scope="col" className="num" style={{ position: "static" }}>Funds holding</th>
              <th scope="col" className="num" style={{ position: "static" }}>Value held</th>
              <th scope="col" className="num" style={{ position: "static" }}>New / full exits</th>
              <th scope="col" className="num" style={{ position: "static" }}>Funds buying / selling</th>
              <th scope="col" className="num" style={{ position: "static" }}>Bought less sold</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((point) => (
              <tr key={point.quarter} style={{ cursor: "default" }}>
                <td>{fmtDate(point.quarter, "medium")}</td>
                <td className="num">{point.holders.toLocaleString("en-US")}</td>
                <td className="num">{fmtCap(point.held)}</td>
                <td className="num">{point.opened} / {point.closed}</td>
                <td className="num">{point.buyers} / {point.sellers}</td>
                <td className="num" title={`Bought ${usd(point.bought)}, sold ${usd(point.sold)}`}>{signedUsd(point.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {series.length > SHOWN_QUARTERS && (
        <button type="button" className="desk-link" style={{ border: "none", background: "transparent", padding: 0, marginTop: 8, font: "inherit", fontSize: 12.5, cursor: "pointer" }} onClick={() => setAll((open) => !open)}>
          {all ? `Show the latest ${SHOWN_QUARTERS}` : `Show all ${series.length} quarters`}
        </button>
      )}
    </Card>
  );
}
