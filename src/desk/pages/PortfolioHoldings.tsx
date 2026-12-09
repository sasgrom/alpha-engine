/**
 * The card "Your holdings" on the Portfolio page: the reader's lots (kept for the account in the desk's database, DDL
 * 035) with their value at the latest prices, cost, gain and how long each has been held, and the form that adds or
 * changes a lot. The figures come from src/desk/holdings.ts.
 */
import { useState } from "react";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { trpc } from "@/providers/trpc";
import { Card, CompanyLink, Kpi } from "../components";
import { fmtDate, fmtNum, fmtPct, fmtPrice, tone } from "../format";
import { EMPTY_LOT_FORM, formFromLot, holdingTotals, lotFromForm, type LotForm, type LotReading } from "../holdings";

const none = <span className="desk-muted">—</span>;
const dollars = (value: number | null) => (value === null ? "—" : `${value < 0 ? "−" : ""}$${fmtNum(Math.abs(value), 2)}`);
const signedDollars = (value: number | null) => (value === null ? "—" : `${value > 0 ? "+" : value < 0 ? "−" : ""}$${fmtNum(Math.abs(value), 2)}`);
const shareCount = (value: number) => fmtNum(value, Number.isInteger(value) ? 0 : Math.min(6, Math.max(2, String(value).split(".")[1]?.length ?? 0)));
const ratioText = (ratio: number) => (ratio >= 1 ? `${fmtNum(ratio, Number.isInteger(ratio) ? 0 : 2)}-for-1` : `1-for-${fmtNum(1 / ratio, Number.isInteger(1 / ratio) ? 0 : 2)}`);

interface Props {
  lots: LotReading[];
  today: string;
  /** Every company a lot may name (the snapshot's). */
  companies: DeskCompany[];
  /** "at the close of Dec 8, 2026", or the live prices of an open session. */
  priced: string;
}

export function HoldingsCard({ lots, today, companies, priced }: Props) {
  const utils = trpc.useUtils();
  const [form, setForm] = useState<LotForm>(EMPTY_LOT_FORM);
  const [editing, setEditing] = useState<number | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const done = () => {
    setError(null);
    setForm(EMPTY_LOT_FORM);
    setEditing(null);
    setRemoving(null);
    void utils.desk.holdings.invalidate();
  };
  const failed = (failure: { message: string }) => setError(failure.message);
  const add = trpc.desk.holdingAdd.useMutation({ onSuccess: done, onError: failed });
  const update = trpc.desk.holdingUpdate.useMutation({ onSuccess: done, onError: failed });
  const remove = trpc.desk.holdingRemove.useMutation({ onSuccess: done, onError: failed });
  const busy = add.isPending || update.isPending || remove.isPending;
  const totals = holdingTotals(lots);
  const edited = editing === null ? null : lots.find((lot) => lot.holding.id === editing) ?? null;

  const submit = () => {
    const lot = lotFromForm(form, companies, today);
    if (typeof lot === "string") {
      setError(lot);
      return;
    }
    if (editing === null) add.mutate(lot);
    else update.mutate({ id: editing, ...lot });
  };
  const field = (key: keyof LotForm) => ({ value: form[key], onChange: (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value }) });

  const splitLots = lots.filter((lot) => lot.holding.splitsSince.length);
  const paidLots = lots.filter((lot) => lot.holding.distributionsSince.length);
  const unpriced = lots.filter((lot) => lot.value === null);
  const unread = lots.filter((lot) => lot.holding.actionsThrough === null);

  return (
    <Card
      title="Your holdings"
      subtitle={`Each lot as your broker shows it: the shares, what the lot cost and the day it was bought, kept for your account in the desk's database. Valued ${priced}; a split after the day you typed the shares is applied.`}
      className="desk-portfolio-held"
    >
      {lots.length > 0 && (
        <div className="desk-kpis" data-held-kpis>
          <Kpi label="Value" value={dollars(totals.value)} note={`${fmtNum(totals.lots, 0)} ${totals.lots === 1 ? "lot" : "lots"} of ${fmtNum(totals.companies, 0)} ${totals.companies === 1 ? "company" : "companies"}${totals.unpriced ? ` · ${fmtNum(totals.unpriced, 0)} without a price` : ""}`} />
          <Kpi label="Cost" value={totals.costed ? dollars(totals.cost) : "—"} note={totals.costed ? `of the ${fmtNum(totals.costed, 0)} ${totals.costed === 1 ? "lot" : "lots"} with a cost` : "no lot has a cost"} />
          <Kpi label="Gain" value={<span className={`desk-${tone(totals.gainShare)}`}>{signedDollars(totals.gain)}</span>} note={totals.gainShare === null ? "needs a cost" : `${fmtPct(totals.gainShare, 1)} on the cost · before tax`} />
          <Kpi label="Dividends, a year" value={totals.dividendLots ? dollars(totals.dividends) : "—"} note={totals.dividendLots ? `paid over the last 365 days on today's shares${totals.dividendLots < totals.lots ? ` · ${fmtNum(totals.dividendLots, 0)} of ${fmtNum(totals.lots, 0)} lots read` : ""}` : "no lot read"} />
        </div>
      )}

      {lots.length > 0 && (
        <div className="desk-table-wrap">
          <table className="desk-table" data-held>
            <thead>
              <tr>
                <th>Company</th>
                <th>Account</th>
                <th>Bought</th>
                <th className="num">Shares</th>
                <th className="num">Cost a share</th>
                <th className="num">Price</th>
                <th className="num">Value</th>
                <th className="num">Gain</th>
                <th className="num">Gain %</th>
                <th title="A sale is long-term once the lot has been held more than a year, counted from the day after the purchase (IRS Publication 544).">Held</th>
                <th className="num">Dividends, a year</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {lots.map((lot) => {
                const { holding } = lot;
                return (
                  <tr key={holding.id} data-lot={holding.id}>
                    <td>
                      {lot.company ? (
                        <CompanyLink company={lot.company} className="company-cell">
                          <span className="desk-ticker">{lot.company.ticker}</span>
                          <span className="desk-muted">{lot.company.name}</span>
                        </CompanyLink>
                      ) : <span className="desk-ticker">{holding.ticker}</span>}
                      {holding.note && <span className="desk-muted desk-block">{holding.note}</span>}
                    </td>
                    <td className="desk-ink-2">{holding.account || none}</td>
                    <td className="desk-ink-2">{holding.acquiredOn ? fmtDate(holding.acquiredOn, "medium") : none}</td>
                    <td className="num" title={holding.splitsSince.length ? `${shareCount(holding.shares)} typed on ${fmtDate(holding.sharesOn, "medium")}; ${holding.splitsSince.map((split) => `${ratioText(split.ratio)} split on ${fmtDate(split.date, "medium")}`).join(", ")}` : undefined}>
                      {shareCount(holding.sharesNow)}{holding.splitsSince.length > 0 && <sup className="desk-muted"> s</sup>}
                    </td>
                    <td className="num desk-ink-2">{lot.costPerShare === null ? none : fmtPrice(lot.costPerShare)}</td>
                    <td className="num">{lot.price === null ? none : fmtPrice(lot.price)}</td>
                    <td className="num">{dollars(lot.value)}</td>
                    <td className={`num desk-${tone(lot.gainShare)}`}>{signedDollars(lot.gain)}</td>
                    <td className={`num desk-${tone(lot.gainShare)}`}>{fmtPct(lot.gainShare, 1)}</td>
                    <td className="desk-ink-2">{lot.longTerm === null ? none : lot.longTerm ? "Long-term" : `Short-term to ${fmtDate(lot.longTermFrom, "medium")}`}</td>
                    <td className="num desk-ink-2">{lot.dividends === null ? none : dollars(lot.dividends)}</td>
                    <td>
                      <span className="desk-row-actions">
                        {removing === holding.id ? (
                          <>
                            <button type="button" className="desk-button danger" disabled={busy} onClick={() => remove.mutate({ id: holding.id })}>Remove the lot</button>
                            <button type="button" className="desk-button" onClick={() => setRemoving(null)}>Keep</button>
                          </>
                        ) : (
                          <>
                            <button type="button" className="desk-button" disabled={busy} onClick={() => { setEditing(holding.id); setRemoving(null); setError(null); setForm(formFromLot(holding)); }}>Edit</button>
                            <button type="button" className="desk-button" disabled={busy} onClick={() => { setRemoving(holding.id); setError(null); }}>Remove</button>
                          </>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {(splitLots.length > 0 || paidLots.length > 0 || unpriced.length > 0 || unread.length > 0) && (
        <ul className="desk-portfolio-held-notes" data-held-notes>
          {splitLots.map((lot) => (
            <li key={`s${lot.holding.id}`}>
              {lot.holding.ticker}: {shareCount(lot.holding.shares)} shares typed on {fmtDate(lot.holding.sharesOn, "medium")}, {shareCount(lot.holding.sharesNow)} after the {lot.holding.splitsSince.map((split) => `${ratioText(split.ratio)} split of ${fmtDate(split.date, "medium")}`).join(" and the ")}.
            </li>
          ))}
          {paidLots.map((lot) => (
            <li key={`d${lot.holding.id}`}>
              {lot.holding.ticker}: a spin-off or special distribution on {lot.holding.distributionsSince.map((item) => fmtDate(item.date, "medium")).join(" and ")}, after you typed the lot. What it paid is not in the lot: add a spun-off company as its own lot.
            </li>
          ))}
          {unpriced.length > 0 && <li>No price in the snapshot for {unpriced.map((lot) => lot.holding.ticker).join(", ")}: {unpriced.length === 1 ? "that lot is" : "those lots are"} left out of the value and the weights.</li>}
          {unread.length > 0 && <li>No split record for {[...new Set(unread.map((lot) => lot.holding.ticker))].join(", ")}: the shares are shown as typed.</li>}
        </ul>
      )}

      <form className="desk-form-grid desk-portfolio-lot-form" aria-label={editing === null ? "Add a lot" : "Change the lot"} onSubmit={(event) => { event.preventDefault(); submit(); }}>
        <label>Ticker<input className="desk-input" aria-label="Ticker" required autoComplete="off" spellCheck={false} placeholder="AAPL" {...field("ticker")} /></label>
        <label>Shares<input className="desk-input" aria-label="Shares" required inputMode="decimal" placeholder="100" {...field("shares")} /></label>
        <label>Cost of the lot, $<input className="desk-input" aria-label="Cost" inputMode="decimal" placeholder="optional" {...field("cost")} /></label>
        <label>Day bought<input className="desk-input" aria-label="Day bought" type="date" max={today} {...field("acquiredOn")} /></label>
        <label>Account<input className="desk-input" aria-label="Account" maxLength={64} placeholder="optional" {...field("account")} /></label>
        <label>Note<input className="desk-input" aria-label="Note" maxLength={255} placeholder="optional" {...field("note")} /></label>
        <span className="desk-row-actions" style={{ justifyContent: "flex-start", minWidth: 0 }}>
          <button type="submit" className="desk-button primary" disabled={busy}>{editing === null ? "Add the lot" : "Save the lot"}</button>
          {editing !== null && <button type="button" className="desk-button" onClick={() => { setEditing(null); setForm(EMPTY_LOT_FORM); setError(null); }}>Cancel</button>}
        </span>
      </form>
      {edited && edited.holding.splitsSince.length > 0 && (
        <p className="desk-muted desk-portfolio-held-hint">
          The shares above are as typed on {fmtDate(edited.holding.sharesOn, "medium")}; on today's basis they are {shareCount(edited.holding.sharesNow)}. Keep them to keep the split applied, or type
          today's count.
        </p>
      )}
      <p className="desk-muted desk-portfolio-held-hint">
        Type the shares as your broker shows them today and the whole lot's cost, commissions included. A removed lot leaves the holdings; its row is kept.
      </p>
      {error && <p className="desk-form-error" role="alert">{error}</p>}
    </Card>
  );
}
