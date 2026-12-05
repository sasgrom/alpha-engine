/**
 * One person's insider record: every company of the desk where they filed Forms 3, 4 or 5 in the loaded years, their
 * roles there, and their stock transactions, from the same insider standard and rules as the company page's card.
 */
import { useState } from "react";
import { useParams } from "react-router";
import { ArrowUpRight } from "lucide-react";
import { trpc } from "@/providers/trpc";
import { Card, CompanyLink, Kpi, Notice, Segmented, Shimmer } from "../components";
import { useDocumentTitle } from "../context";
import { fmtCap, fmtCompact, fmtDate, fmtPrice, personName } from "../format";
import { CODES, dollars, isMarket, type Shown } from "./company/Insiders";

const SHOWN = 25;

/** The SEC's list of the person's own filings. */
export const secOwnerUrl = (ownerCik: number) => `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${String(ownerCik).padStart(10, "0")}&type=&dateb=&owner=include&count=40`;

export default function InsiderPerson() {
  const { cik } = useParams();
  const ownerCik = Number(cik);
  const valid = Number.isInteger(ownerCik) && ownerCik > 0;
  const query = trpc.desk.insiderPerson.useQuery({ ownerCik }, { enabled: valid, staleTime: 30 * 60_000 });
  const [shown, setShown] = useState<Shown>("all");
  const [all, setAll] = useState(false);
  const data = query.data;
  useDocumentTitle(data ? personName(data.name) : "Insider");

  if (!valid) return <Notice title="This is not an insider's record">The address needs the person's SEC number.</Notice>;
  if (query.isLoading) return <Shimmer height={420} />;
  if (query.error) return <Notice title="The insider's record could not be loaded">{query.error.message}</Notice>;
  if (!data) return <Notice title="No record for this person">None of the companies the desk follows has a Form 3, 4 or 5 of the loaded years that names SEC number {ownerCik}.</Notice>;

  const listed = shown === "market" ? data.trades.filter((trade) => isMarket(trade.code)) : data.trades;
  const total = shown === "market" ? data.marketCount : data.tradeCount;
  const rows = all ? listed : listed.slice(0, SHOWN);
  const bought = data.companies.reduce((sum, company) => sum + company.bought, 0);
  const sold = data.companies.reduce((sum, company) => sum + company.sold, 0);
  return (
    <div>
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Insider</span>
          <h1>{personName(data.name)}</h1>
          <p className="desk-lede">
            Forms 3, 4 and 5 filed {fmtDate(data.since, "medium")} to {fmtDate(data.asOf, "medium")} at the companies the desk follows · SEC number {data.ownerCik}
            {data.names.length > 0 && <> · also filed as {data.names.map(personName).join(", ")}</>}
            {" · "}
            <a className="desk-link" href={secOwnerUrl(data.ownerCik)} target="_blank" rel="noreferrer">Filings at the SEC <ArrowUpRight size={12} aria-hidden="true" /></a>
          </p>
        </div>
      </div>

      <div className="desk-kpis">
        <Kpi label="Companies" value={String(data.companies.length)} note={data.companies.slice(0, 3).map((company) => company.ticker).join(", ") + (data.companies.length > 3 ? " …" : "")} />
        <Kpi label="Bought in the open market" value={bought > 0 ? dollars(bought) : "—"} note="purchases with a usable price" />
        <Kpi label="Sold in the open market" value={sold > 0 ? dollars(sold) : "—"} note="sales with a usable price" />
        <Kpi label="Stock transactions" value={data.tradeCount.toLocaleString("en-US")} note={`${data.marketCount.toLocaleString("en-US")} of them purchases or sales`} />
      </div>

      <div className="desk-grid">
        <Card className="desk-span-12" flush title="Companies" subtitle="Where the person filed, their roles there (the newest first), and their open-market trades">
          <div className="desk-table-wrap">
            <table className="desk-table" style={{ fontSize: 12.5 }}>
              <thead>
                <tr>
                  <th scope="col">Company</th>
                  <th scope="col">Role</th>
                  <th scope="col">First filing</th>
                  <th scope="col">Last filing</th>
                  <th scope="col" className="num">Transactions</th>
                  <th scope="col" className="num">Bought</th>
                  <th scope="col" className="num">Sold</th>
                </tr>
              </thead>
              <tbody>
                {data.companies.map((company) => (
                  <tr key={company.cik} style={{ cursor: "default" }}>
                    <td><CompanyLink company={company} className="desk-ticker">{company.ticker}</CompanyLink></td>
                    <td>{company.roles.length ? company.roles.join(" · ") : <span className="desk-muted">—</span>}</td>
                    <td>{fmtDate(company.first, "medium")}</td>
                    <td>{fmtDate(company.last, "medium")}</td>
                    <td className="num">{company.trades.toLocaleString("en-US")}</td>
                    <td className="num">{company.bought > 0 ? dollars(company.bought) : "—"}</td>
                    <td className="num">{company.sold > 0 ? dollars(company.sold) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          className="desk-span-12"
          title="Stock transactions"
          subtitle="Original reports, each trade once, no option lines; a line filed jointly with others shows how many signed it"
          action={data.marketCount > 0 && data.marketCount < data.tradeCount ? (
            <Segmented<Shown> label="Transactions shown" options={[{ value: "all", label: `All (${data.tradeCount})` }, { value: "market", label: `Bought and sold in the market (${data.marketCount})` }]} value={shown} onChange={(value) => { setShown(value); setAll(false); }} />
          ) : undefined}
        >
          {rows.length ? (
            <div className="desk-table-wrap">
              <table className="desk-table" style={{ fontSize: 12.5 }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ position: "static" }}>Date</th>
                    <th scope="col" style={{ position: "static" }}>Company</th>
                    <th scope="col" style={{ position: "static" }}>Transaction</th>
                    <th scope="col" style={{ position: "static" }}>Role</th>
                    <th scope="col" className="num" style={{ position: "static" }}>Shares</th>
                    <th scope="col" className="num" style={{ position: "static" }}>Price</th>
                    <th scope="col" className="num" style={{ position: "static" }}>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((trade, index) => (
                    <tr key={`${trade.cik}|${trade.date}|${trade.filed}|${trade.code}|${index}`} style={{ cursor: "default" }}>
                      <td title={`Reported ${fmtDate(trade.filed, "medium")}`}>{fmtDate(trade.date, "medium")}</td>
                      <td><CompanyLink company={trade} className="desk-ticker">{trade.ticker}</CompanyLink></td>
                      <td>
                        {CODES[trade.code] ?? `Code ${trade.code}`}
                        {trade.plan && <span className="desk-badge" style={{ marginLeft: 6, height: 18 }} title="Reported under a Rule 10b5-1 trading plan">Plan</span>}
                        {trade.more > 0 && <span className="desk-muted"> · with {trade.more} other{trade.more === 1 ? "" : "s"}</span>}
                      </td>
                      <td className="desk-muted">{trade.role ?? "—"}</td>
                      <td className="num">{trade.shares === null ? "—" : fmtCompact(trade.shares)}</td>
                      <td className="num">{trade.price === null || trade.price <= 0 ? "—" : fmtPrice(trade.price)}</td>
                      <td className="num" title={trade.valueUsd === null && trade.price !== null && trade.price > 0 ? "The filed price is out of line with the market price of that day; no value is shown" : undefined}>
                        {trade.valueUsd === null ? "—" : fmtCap(trade.valueUsd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="desk-empty">No stock transactions in the loaded years.</div>
          )}
          {listed.length > SHOWN && (
            <button type="button" className="desk-link" style={{ border: "none", background: "transparent", padding: 0, marginTop: 8, font: "inherit", fontSize: 12.5, cursor: "pointer" }} onClick={() => setAll((open) => !open)}>
              {all ? `Show the latest ${SHOWN}` : total > listed.length ? `Show the latest ${listed.length} of ${total}` : `Show all ${listed.length}`}
            </button>
          )}
        </Card>
      </div>
    </div>
  );
}
