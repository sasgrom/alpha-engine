/**
 * The company page's measured reactions (desk.companyMacroReaction): how the share moved on the day with the 10-year
 * yield, oil, the dollar and the high-yield spread, beyond the market's own move, over the last three years, and under
 * each the share's whole move on such a day beside the market's own. The same figures as the Macro page's table.
 * Nothing is shown for a company without a reading (fewer than 250 sessions, or not priced in the Russell 1000 panel).
 */
import { Link } from "react-router";
import { DESK_MACRO_CHANNELS } from "@contracts/desk-company";
import { trpc } from "@/providers/trpc";
import { fmtDate, fmtNum, fmtPct, tone } from "../../format";
import { beyondTwo, MACRO_REACTION_LABEL, moveOf, scaledReaction, signedT } from "../../macro-reaction";

export function CompanyMacroReaction({ cik }: { cik: number }) {
  const query = trpc.desk.companyMacroReaction.useQuery({ cik }, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const found = query.data;
  if (!found) return null;
  return (
    <div data-macro-reaction style={{ marginTop: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>
        Moves with rates, oil, the dollar and credit
        <span className="desk-muted" style={{ fontWeight: 400 }}>
          {" "}· the share's move beyond the market's on such a day, in a straight line from {fmtNum(found.row.n, 0)} sessions to {fmtDate(found.window.to, "medium")} · a description of the past, not a forecast ·{" "}
          <Link className="desk-link" to="/desk/research/macro">all companies</Link>
        </span>
      </div>
      <div className="desk-stats" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", columnGap: 28 }}>
        {DESK_MACRO_CHANNELS.map((channel) => {
          const reaction = found.row[channel];
          const value = scaledReaction(channel, reaction);
          const sure = beyondTwo(reaction);
          const before = channel === "credit" ? null : found.row.earlier?.[channel] ?? null;
          const whole = found.row.whole[channel];
          const market = found.market[channel];
          return (
            <div className="desk-stat" key={channel} data-channel={channel}>
              <span>
                {MACRO_REACTION_LABEL[channel]} {moveOf(channel)}
                <span className="desk-muted" style={{ display: "block", fontSize: 11.5 }}>
                  {sure ? "beyond" : "inside"} two errors (t {signedT(reaction.t)})
                  {before && ` · three years before ${fmtPct(scaledReaction(channel, before), 1)}${beyondTwo(before) ? "" : ", inside two errors"}`}
                </span>
                <span className="desk-muted" style={{ display: "block", fontSize: 11.5 }} data-whole title={`The share's whole move on such a day: the same regression without the market's return (t ${signedT(whole.t)}). The market itself: SPY on the four series alone (t ${signedT(market.t)}).`}>
                  with the market {fmtPct(scaledReaction(channel, whole), 1)}{beyondTwo(whole) ? "" : ", inside two errors"} · the market itself {fmtPct(scaledReaction(channel, market), 1)}{beyondTwo(market) ? "" : ", inside two errors"}
                </span>
              </span>
              <strong className={sure ? `desk-${tone(value)}` : "desk-muted"}>{fmtPct(value, 1)}</strong>
            </div>
          );
        })}
      </div>
    </div>
  );
}
