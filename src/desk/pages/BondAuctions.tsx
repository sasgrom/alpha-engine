import { useState } from "react";
import type { DeskAuction, DeskAuctions, DeskAuctionSeries } from "@contracts/desk-auctions";
import { trpc } from "@/providers/trpc";
import type { ChartPalette } from "../charts/color";
import { LinesChart } from "../charts/LinesChart";
import { Card, Shimmer } from "../components";
import { fmtDate, fmtDateTime, fmtNum } from "../format";

const MINUS = "−";
const signed = (value: number, digits: number, unit = "") => `${value > 0 ? "+" : value < 0 ? MINUS : "±"}${fmtNum(Math.abs(value), digits)}${unit}`;
const share = (value: number | null | undefined) => (value == null ? "—" : `${fmtNum(value * 100, 1)}%`);
const HIGH_LABEL: Record<DeskAuction["highIs"], string> = { yield: "yield", discountRate: "discount rate", discountMargin: "discount margin" };

/** The auction's clearing level: a yield or a bill's discount rate to three places, a floating note's discount margin. */
export function highText(auction: Pick<DeskAuction, "high" | "highIs">): string {
  return auction.high === null ? "—" : `${fmtNum(auction.high, 3)}%`;
}

/** "$39.0 bn" */
export function offeringText(offering: number | null): string {
  return offering === null ? "—" : `$${fmtNum(offering / 1e9, 1)} bn`;
}

/** The latest figure against the six auctions before it: "+0.04" for bid-to-cover, "−2.8 pt" for a share. */
export function againstSix(latest: number | null, average: number | null | undefined, kind: "ratio" | "share"): string | null {
  if (latest === null || average == null) return null;
  return kind === "ratio" ? signed(latest - average, 2) : signed((latest - average) * 100, 1, " pt");
}

/** A reopening is marked on notes and bonds; most bills reopen an earlier bill by design (a 13-week bill is a 26-week one with 13 weeks left). */
const tagged = (auction: Pick<DeskAuction, "kind" | "reopening">) => auction.reopening && auction.kind !== "Bill" && auction.kind !== "CMB";

/** "29-year 11-month bond", "4-week bill", "10-year TIPS" */
export function securityName(auction: Pick<DeskAuction, "kind" | "term">): string {
  const noun = auction.kind === "Bill" ? "bill" : auction.kind === "CMB" ? "cash management bill" : auction.kind === "FRN" ? "floating-rate note" : auction.kind === "TIPS" ? "TIPS" : auction.kind.toLowerCase();
  return `${auction.term.toLowerCase()} ${noun}`;
}

function Against({ text, title }: { text: string | null; title: string }) {
  return text ? <span className="desk-auction-delta" title={title}>{text}</span> : null;
}

function SeriesRow({ series, picked, onPick }: { series: DeskAuctionSeries; picked: boolean; onPick: () => void }) {
  const { latest, priorSix, previous } = series;
  const six = priorSix ? `against the average of the ${priorSix.count === 6 ? "six" : priorSix.count} auctions from ${fmtDate(priorSix.from, "medium")}` : "";
  return (
    <tr data-auction={series.id} className={picked ? "is-picked" : undefined} onClick={onPick} title={`CUSIP ${latest.cusip}, issued ${fmtDate(latest.issueDate, "medium")}${latest.maturityDate ? `, matures ${fmtDate(latest.maturityDate, "medium")}` : ""}`}>
      <td>
        <button type="button" className="desk-auction-pick" aria-pressed={picked} onClick={(event) => { event.stopPropagation(); onPick(); }}>{series.label}</button>
        {tagged(latest) && " "}{tagged(latest) && <span className="desk-auction-tag" title={`A reopening: more of an issued security, auctioned as ${latest.term}`}>reopening</span>}
      </td>
      <td className="desk-ink-2">{fmtDate(latest.auctionDate, "medium")}</td>
      <td className="num" title={`${HIGH_LABEL[latest.highIs]}${latest.investmentRate !== null ? `; investment rate ${fmtNum(latest.investmentRate, 3)}%` : ""}`}>
        <span style={{ fontWeight: 560 }}>{highText(latest)}</span>
        <Against text={latest.high !== null && previous?.high != null ? signed(latest.high - previous.high, 3) : null} title={previous ? `against the auction of ${fmtDate(previous.auctionDate, "medium")} (${previous.high === null ? "—" : `${fmtNum(previous.high, 3)}%`}), percentage points` : ""} />
      </td>
      <td className="num">
        <span style={{ fontWeight: 560 }}>{latest.bidToCover === null ? "—" : fmtNum(latest.bidToCover, 2)}</span>
        <Against text={againstSix(latest.bidToCover, priorSix?.bidToCover, "ratio")} title={`${six} (${priorSix?.bidToCover == null ? "—" : fmtNum(priorSix.bidToCover, 2)})`} />
      </td>
      <td className="num">
        {share(latest.indirect)}
        <Against text={againstSix(latest.indirect, priorSix?.indirect, "share")} title={`${six} (${share(priorSix?.indirect)})`} />
      </td>
      <td className="num">
        {share(latest.dealers)}
        <Against text={againstSix(latest.dealers, priorSix?.dealers, "share")} title={`${six} (${share(priorSix?.dealers)})`} />
      </td>
      <td className="num desk-ink-2">{offeringText(latest.offering)}</td>
    </tr>
  );
}

function AuctionsBody({ data, palette, hues }: { data: DeskAuctions; palette: ChartPalette; hues: readonly [string, string, string] }) {
  const [pickedId, setPickedId] = useState<string>(() => (data.series.some((series) => series.id === "Note:10-Year") ? "Note:10-Year" : data.series[0]?.id ?? ""));
  const picked = data.series.find((series) => series.id === pickedId) ?? data.series[0] ?? null;
  const points = (index: 1 | 2 | 3) => (picked?.history ?? []).filter((row) => row[index] !== null).map((row) => [row[0], row[index] as number] as [string, number]);
  const coverFrom = points(1)[0]?.[0], sharesFrom = points(2)[0]?.[0];
  const year = (date: string | undefined) => (date ? date.slice(0, 4) : "—");
  return (
    <div className="desk-grid" style={{ gap: 16 }}>
      <div className="desk-span-7">
        <div className="desk-table-wrap">
          <table className="desk-table tight desk-auctions-table" data-auctions>
            <thead>
              <tr>
                <th>Security</th>
                <th>Auction</th>
                <th className="num" title="The highest accepted bid: yield for notes, bonds and TIPS, discount rate for bills, discount margin for floating-rate notes; the change is against the series' auction before">High</th>
                <th className="num" title="Bids received for each dollar accepted; the change is against the six auctions before">Bid-to-cover</th>
                <th className="num" title="Share of the competitive award taken by indirect bidders (investors bidding through a dealer, foreign central banks among them)">Indirect</th>
                <th className="num" title="Share of the competitive award left with the primary dealers, who must bid at every auction">Dealers</th>
                <th className="num">Offered</th>
              </tr>
            </thead>
            <tbody>
              {data.series.map((series) => <SeriesRow key={series.id} series={series} picked={series.id === picked?.id} onPick={() => setPickedId(series.id)} />)}
            </tbody>
          </table>
        </div>
        {data.announced.length > 0 && (
          <div className="desk-auctions-next" data-auctions-announced>
            <b>Announced, not yet held:</b>{" "}
            {data.announced.map((auction, index) => (
              <span key={`${auction.cusip}|${auction.issueDate}`} data-auction-announced>
                {index > 0 && " · "}
                {fmtDate(auction.auctionDate, "medium")} {securityName(auction)}{tagged(auction) ? " (reopening)" : ""}, {offeringText(auction.offering)}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="desk-span-5" data-auction-charts={picked?.id ?? ""}>
        <h3 className="desk-bonds-sub">{picked ? `${picked.label[0].toUpperCase()}${picked.label.slice(1)}: bid-to-cover at each auction since ${year(coverFrom)}` : "No series"}</h3>
        {picked && <LinesChart label={`Bid-to-cover of the ${picked.label} auctions since ${year(coverFrom)}`} series={[{ key: "cover", label: "Bid-to-cover", color: hues[0], points: points(1) }]} format={(value) => fmtNum(value, 2)} axisFormat={(value) => fmtNum(value, value % 1 ? 1 : 0)} palette={palette} height={170} />}
        <h3 className="desk-bonds-sub" style={{ marginTop: 14 }}>Shares of the competitive award since {year(sharesFrom)}</h3>
        {picked && <LinesChart label={`Indirect bidders' and primary dealers' shares of the ${picked.label} auctions since ${year(sharesFrom)}`} series={[{ key: "indirect", label: "Indirect bidders", color: hues[0], points: points(2) }, { key: "dealers", label: "Primary dealers", color: hues[1], dashed: true, points: points(3) }]} format={(value) => share(value)} axisFormat={(value) => `${fmtNum(value * 100, 0)}%`} palette={palette} height={170} />}
        {picked && (
          <>
            <h3 className="desk-bonds-sub" style={{ marginTop: 14 }}>The last {picked.recent.length} auctions</h3>
            <div className="desk-table-wrap">
              <table className="desk-table tight" data-auction-recent>
                <thead><tr><th>Auction</th><th>Auctioned as</th><th className="num">High</th><th className="num">Bid-to-cover</th><th className="num">Indirect</th><th className="num">Dealers</th></tr></thead>
                <tbody>
                  {picked.recent.map((auction) => (
                    <tr key={`${auction.cusip}|${auction.issueDate}`} style={{ cursor: "default" }} title={`CUSIP ${auction.cusip}`}>
                      <td className="desk-ink-2">{fmtDate(auction.auctionDate, "medium")}</td>
                      <td className="desk-ink-2">{auction.term}{tagged(auction) ? ", reopening" : ""}</td>
                      <td className="num">{highText(auction)}</td>
                      <td className="num">{auction.bidToCover === null ? "—" : fmtNum(auction.bidToCover, 2)}</td>
                      <td className="num">{share(auction.indirect)}</td>
                      <td className="num">{share(auction.dealers)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      <p className="desk-muted desk-span-12" style={{ fontSize: 12.5, margin: 0 }}>
        Each row is the series' latest auction; the small figures set it against the series' auction before (the high, in percentage points) and against the average of the six before (bid-to-cover and the shares). Pick a row for its history.
        Bills are grouped by the term they were auctioned at, notes and bonds by their original term, so a reopening sits with the new issues of its series. A lower bid-to-cover or a larger share left with the dealers means weaker demand at that auction; the tables carry the bidder split from 2008 and bid-to-cover from 2000. Treasury's small-value test auctions (offerings under $1 billion; {fmtNum(data.archive.testAuctions, 0)} in the archive) are left out.
        Rule ta1. From the Fiscal Data API's auction tables (Bureau of the Fiscal Service), archived {fmtDateTime(data.archive.updatedAt)} ({fmtNum(data.archive.auctions, 0)} auctions since {fmtDate(data.archive.first, "medium")}); built {fmtDateTime(data.builtAt)}.
      </p>
    </div>
  );
}

/** The bonds view's Treasury auctions card (rule ta1). */
export default function TreasuryAuctions({ palette, hues }: { palette: ChartPalette; hues: readonly [string, string, string] }) {
  const auctions = trpc.desk.auctions.useQuery(undefined, { staleTime: 10 * 60_000, refetchOnWindowFocus: false });
  return (
    <Card className="desk-span-12 desk-auctions" title="Treasury auctions" subtitle="The latest auction of each regular security: where it cleared, how many bids it drew and who took it">
      {auctions.isLoading ? (
        <Shimmer height={260} />
      ) : auctions.error ? (
        <div className="desk-empty" style={{ padding: 20 }}>{auctions.error.message}</div>
      ) : !auctions.data ? (
        <div className="desk-empty" style={{ padding: 20 }}>The auctions file has not been built yet (scripts/build-desk-auctions.mts).</div>
      ) : (
        <AuctionsBody data={auctions.data} palette={palette} hues={hues} />
      )}
    </Card>
  );
}
