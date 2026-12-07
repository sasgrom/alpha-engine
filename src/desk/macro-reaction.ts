/**
 * How a measured share reaction is read on the desk (the Macro page's table and the company page's Risk card): the
 * round move it is stated for, the bar of two errors, and the labels of the four series.
 */
import type { DeskMacroChannel, DeskMacroReaction } from "@contracts/desk-company";
import { MACRO_REACTION_MOVES, macroReactionFor } from "../../worker/lib/macro-reactions";
import { fmtNum } from "./format";

export const MACRO_REACTION_LABEL: Record<DeskMacroChannel, string> = { rates: "10-year yield", oil: "Oil", usd: "Dollar", credit: "High-yield spread" };

/** A reaction beyond two errors: the bar for reading its sign. */
export const beyondTwo = (reaction: DeskMacroReaction | null | undefined) => Boolean(reaction && reaction.t !== null && Math.abs(reaction.t) >= 2);

/** "+50 bp" for the yield and the spread, "+10%" for oil and the dollar. */
export const moveOf = (channel: DeskMacroChannel) => {
  const move = MACRO_REACTION_MOVES[channel];
  return channel === "rates" || channel === "credit" ? `+${fmtNum(move * 10_000, 0)} bp` : `+${Number((move * 100).toFixed(1))}%`;
};

/** The share's move beyond the market's for the series' round move, in a straight line from the daily slope. */
export const scaledReaction = (channel: DeskMacroChannel, reaction: DeskMacroReaction) => macroReactionFor(channel, reaction.b, MACRO_REACTION_MOVES[channel]);

export const signedT = (t: number | null) => (t === null ? "—" : `${t < 0 ? "−" : "+"}${Math.abs(t).toFixed(1)}`);
