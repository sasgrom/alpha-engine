/**
 * The Macro page's measured share reactions (desk.macroReactions; scripts/build-macro-reactions.mts from the lab's
 * set-up m1): how each share moved on the day with the 10-year yield, oil, the dollar and the high-yield spread,
 * beyond the market's own move, over the last three years. Stated for a round move in a straight line: a description
 * of the past, not a forecast, and nothing a company's filings say is in it. Beside it stand the market's own
 * reaction (SPY on the four series alone) and, on request, each share's whole move with the market's part in it.
 */
import { useMemo, useState } from "react";
import { DESK_MACRO_CHANNELS, type DeskMacroChannel, type DeskMacroReaction, type DeskMacroReactionRow } from "@contracts/desk-company";
import { trpc } from "@/providers/trpc";
import { Card, CompanyLink, Kpi, Segmented, Shimmer } from "../../components";
import { allCompanies, useDeskSnapshot } from "../../data";
import { fmtDate, fmtDateTime, fmtNum, fmtPct, tone } from "../../format";
import { beyondTwo, MACRO_REACTION_LABEL as LABEL, moveOf, scaledReaction as scaled, signedT } from "../../macro-reaction";

type Universe = "sp500" | "others" | "all";
const UNIVERSES: { value: Universe; label: string }[] = [{ value: "sp500", label: "S&P 500" }, { value: "others", label: "Other Russell 1000" }, { value: "all", label: "Both" }];
type Order = "falls" | "rises";
/** A share's move beyond the market's own, or its whole move on such a day. */
type Shown = "beyond" | "whole";
const SHOWN: { value: Shown; label: string }[] = [{ value: "beyond", label: "Beyond the market" }, { value: "whole", label: "With the market" }];
/** Rows shown before "Show all". */
export const MACRO_REACTION_ROWS = 40;

function Reaction({ channel, reaction, ranked }: { channel: DeskMacroChannel; reaction: DeskMacroReaction | undefined; ranked?: boolean }) {
  if (!reaction) return <td className="num desk-muted">—</td>;
  const value = scaled(channel, reaction);
  const sure = beyondTwo(reaction);
  return (
    <td className="num" title={`${sure ? "Beyond" : "Inside"} two errors: t ${signedT(reaction.t)}`} style={ranked ? { fontWeight: 560 } : undefined}>
      <span className={sure ? `desk-num desk-${tone(value)}` : "desk-num desk-muted"}>{fmtPct(value, 1)}</span>
    </td>
  );
}

export default function MacroReactions() {
  const snapshot = useDeskSnapshot();
  const query = trpc.desk.macroReactions.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const [universe, setUniverse] = useState<Universe>("sp500");
  const [channel, setChannel] = useState<DeskMacroChannel>("rates");
  const [order, setOrder] = useState<Order>("falls");
  const [mode, setMode] = useState<Shown>("beyond");
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const file = query.data;

  const listed = useMemo(() => new Map(allCompanies(snapshot.data).map((company) => [company.cik, company])), [snapshot.data]);
  const inList = useMemo(() => new Set([...(universe !== "others" ? snapshot.data?.companies ?? [] : []), ...(universe !== "sp500" ? snapshot.data?.others ?? [] : [])].map((company) => company.cik)), [snapshot.data, universe]);
  const rows = useMemo(() => (file?.companies ?? []).filter((row) => inList.has(row.cik) && listed.has(row.cik)), [file, inList, listed]);
  const needle = find.trim().toUpperCase();
  const shown = useMemo(() => {
    const sign = order === "falls" ? 1 : -1;
    const read = (row: DeskMacroReactionRow) => (mode === "whole" ? row.whole : row)[channel];
    const ranked = (list: DeskMacroReactionRow[]) => [...list].sort((a, b) => sign * (scaled(channel, read(a)) - scaled(channel, read(b))));
    if (needle) return ranked(rows.filter((row) => listed.get(row.cik)!.ticker.toUpperCase().startsWith(needle)));
    // the ranking reads only reactions beyond two errors; "Show all" lists every company
    return all ? ranked(rows) : ranked(rows.filter((row) => beyondTwo(read(row)))).slice(0, MACRO_REACTION_ROWS);
  }, [rows, channel, order, mode, needle, all, listed]);

  if (query.isLoading || snapshot.isLoading) return <Card className="desk-span-12" title="Measured share reaction"><Shimmer height={320} /></Card>;
  if (!file) {
    return (
      <Card className="desk-span-12" title="Measured share reaction">
        <div className="desk-empty">The measured reactions have not been built.</div>
      </Card>
    );
  }

  const whole = mode === "whole";
  const readOf = (row: DeskMacroReactionRow, item: DeskMacroChannel) => (whole ? row.whole : row)[item];
  const beyondInList = (item: DeskMacroChannel) => rows.filter((row) => beyondTwo(readOf(row, item))).length;
  const earlierOf = (row: DeskMacroReactionRow) => (channel === "credit" ? undefined : row.earlier?.[channel]);
  const stated = (item: DeskMacroChannel, reaction: DeskMacroReaction) => `${fmtPct(scaled(item, reaction), 1)} (t ${signedT(reaction.t)})`;
  return (
    <Card
      className="desk-span-12"
      flush
      title="Measured share reaction"
      subtitle={`How each share moved on the day with the 10-year yield, oil, the dollar and the high-yield spread, ${whole ? "the market's own part included" : "beyond the market's own move"} · the ${fmtNum(file.window.sessions, 0)} sessions with every series' own figure, ${fmtDate(file.window.from, "medium")} to ${fmtDate(file.window.to, "medium")} · stated for a round move in a straight line: a description of the past, not a forecast`}
      action={<Segmented<Universe> label="Companies" options={UNIVERSES} value={universe} onChange={(next) => { setUniverse(next); setAll(false); }} />}
    >
      <div style={{ padding: "14px 20px 0" }}>
        <div className="desk-kpis four" style={{ marginBottom: 12 }} data-macro-reaction-counts>
          {DESK_MACRO_CHANNELS.map((item) => {
            const held = item === "credit" ? null : file.stability[item];
            return (
              <Kpi
                key={item}
                label={`${LABEL[item]} ${moveOf(item)}`}
                value={`${fmtNum(beyondInList(item), 0)} of ${fmtNum(rows.length, 0)}`}
                note={whole
                  ? `shares whose whole move on such a day is beyond two errors, where chance alone gives about ${fmtNum(rows.length * 0.05, 0)}`
                  : `shares beyond two errors, where chance alone gives about ${fmtNum(rows.length * 0.05, 0)}${held ? ` · of ${held.bothBeyond2} beyond two errors in both windows (all companies), ${held.sameSign} kept the sign` : " · no earlier window: the spread's archive starts in December 2023"}`}
              />
            );
          })}
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>
          The market itself
          <span className="desk-muted" style={{ fontWeight: 400 }}> · SPY's move on such a day, with the other three series held fixed, over the same {fmtNum(file.market.n, 0)} sessions</span>
        </div>
        <div className="desk-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", columnGap: 28, marginBottom: 14 }} data-macro-market>
          {DESK_MACRO_CHANNELS.map((item) => {
            const reaction = file.market[item];
            const value = scaled(item, reaction);
            const sure = beyondTwo(reaction);
            const bare = item === "credit" ? null : file.market.withoutCredit[item];
            const before = item === "credit" ? null : file.market.earlier?.[item] ?? null;
            return (
              <div className="desk-stat" key={item} data-channel={item}>
                <span>
                  {LABEL[item]} {moveOf(item)}
                  <span className="desk-muted" style={{ display: "block", fontSize: 11.5 }}>
                    {sure ? "beyond" : "inside"} two errors (t {signedT(reaction.t)})
                    {bare && ` · read without the spread: ${stated(item, bare)}${before ? `, three years before ${stated(item, before)}` : ""}`}
                  </span>
                </span>
                <strong className={sure ? `desk-${tone(value)}` : "desk-muted"}>{fmtPct(value, 1)}</strong>
              </div>
            );
          })}
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
          <Segmented<DeskMacroChannel> label="Rank by" options={DESK_MACRO_CHANNELS.map((item) => ({ value: item, label: `${LABEL[item]} ${moveOf(item)}` }))} value={channel} onChange={(next) => { setChannel(next); setAll(false); }} />
          <Segmented<Order> label="Order" options={[{ value: "falls", label: "Falls most" }, { value: "rises", label: "Rises most" }]} value={order} onChange={setOrder} />
          <Segmented<Shown> label="The share's move" options={SHOWN} value={mode} onChange={(next) => { setMode(next); setAll(false); }} />
          <input className="desk-input" type="search" placeholder="Ticker" aria-label="Find a company's measured reaction by ticker" value={find} onChange={(event) => setFind(event.target.value)} style={{ width: 120 }} />
          <span className="desk-muted" style={{ fontSize: 12.5, marginLeft: "auto" }}>
            {needle ? `${shown.length} found` : all ? `${shown.length} companies` : `${shown.length} of ${fmtNum(beyondInList(channel), 0)} beyond two errors`}
          </span>
        </div>
      </div>
      {shown.length ? (
        <div className="desk-table-wrap scroll">
          <table className="desk-table" data-macro-reactions>
            <thead>
              <tr>
                <th>Company</th>
                <th>Sector</th>
                {DESK_MACRO_CHANNELS.map((item) => <th key={item} className="num" title={`The share's ${whole ? "whole move, the market's part included," : "move beyond the market's"} for ${LABEL[item].toLowerCase()} ${moveOf(item)}, in a straight line from the daily slope`}>{LABEL[item]} {moveOf(item)}</th>)}
                {!whole && <th className="num" title={`The same reading for ${LABEL[channel].toLowerCase()} over ${fmtDate(file.earlier.from, "medium")} to ${fmtDate(file.earlier.to, "medium")}`}>{channel === "credit" ? "Earlier" : `${LABEL[channel]}, three years before`}</th>}
                <th className="num" title="The slope on SPY's return in the same regression">Market slope</th>
                <th className="num">Sessions</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => {
                const company = listed.get(row.cik)!;
                return (
                  <tr key={row.cik} style={{ cursor: "default" }}>
                    <td><CompanyLink company={company} className="company-cell"><span className="desk-ticker">{company.ticker}</span><span>{company.name}</span></CompanyLink></td>
                    <td className="desk-ink-2">{company.sector ?? "—"}</td>
                    {DESK_MACRO_CHANNELS.map((item) => <Reaction key={item} channel={item} reaction={readOf(row, item)} ranked={item === channel} />)}
                    {!whole && <Reaction channel={channel} reaction={earlierOf(row)} />}
                    <td className="num">{fmtNum(row.market, 2)}</td>
                    <td className="num desk-ink-2">{fmtNum(row.n, 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="desk-empty" style={{ padding: 20 }}>{needle ? `No company of this list starts with “${find.trim()}”.` : "No company of this list has a reaction beyond two errors."}</div>
      )}
      <div style={{ padding: "12px 20px 16px" }}>
        {!needle && rows.length > shown.length && !all && <button type="button" className="desk-button" onClick={() => setAll(true)}>Show all {fmtNum(rows.length, 0)} companies</button>}
        <p className="desk-muted" style={{ fontSize: 12.5, margin: "10px 0 0" }}>
          Each figure is the slope of the share's daily total return on the day's change of the series, with SPY's return and the other three series in the same regression, times the move ({DESK_MACRO_CHANNELS.map((item) => `${LABEL[item].toLowerCase()} ${moveOf(item)}`).join(", ")}).
          That is the share's move beyond the market's own; “With the market” shows the same regression without SPY's return, the share's whole move on such a day (for a share with every session, its move beyond the market plus its market slope times the market's own reaction).
          The market itself is SPY's return on the four series alone. Every figure holds the other series fixed, and the spread moves with the market, so the market's figures are also given read without the spread: the three years before have no spread, and the two windows compare only that way.
          Nothing a company's filings say is in any of it. Grey figures are inside two errors (hover for the t). The dollar index is a noon rate, so the next session's figure is read with the day's.
          A company needs 250 sessions; the series are FRED's ({DESK_MACRO_CHANNELS.map((item) => file.series[item].id).join(", ")}), measured {fmtDateTime(file.measuredAt)}.
        </p>
      </div>
    </Card>
  );
}
