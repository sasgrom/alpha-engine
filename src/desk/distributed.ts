/**
 * A distribution that changed the company inside its last four quarters (strategy plan of 2026-12-08, stage 3; found
 * on the first trial of the reference screens: the remainder of a company that had handed 85% of its value to its
 * shareholders stood at 5.7 times the operating income of the whole former company, among the cheapest we hold).
 *
 * The Screener's file marks a company whose price was adjusted by a tenth or more for distributions (spin-offs,
 * special distributions) dated after the first of its last four quarters ended: the statements are as first reported,
 * so those quarters still hold what left. A figure that sets today's price against the four quarters is then not
 * formed, on the company page and on the Screener alike: the P/E, the lines of the rule sets that use it, Greenblatt's
 * two measures and rank, and what the price assumes. A figure that sets the price against the last balance sheet is
 * not formed while that balance sheet is older than the distribution. The mark lifts by itself when four quarters
 * end after the day.
 *
 * A guard, not a correction: nothing is taken out of the statements, and a distribution the price record does not
 * carry as one is not seen (docs/engine/REFERENCE_SCREENS.md, limits).
 */
import type { DeskDistributed } from "@contracts/desk-company";
import { fmtDate, fmtNum } from "./format";

/** The share of the company's value that left: a price adjusted by 1.25 lost a fifth. */
export const distributedShare = (event: DeskDistributed): number => 1 - 1 / event.factor;

/** Why a figure is not formed, in a card's words (after "Not read: "). */
export const distributedWhy = (event: DeskDistributed): string =>
  `${fmtNum(distributedShare(event) * 100, 0)}% of the company's value went to its shareholders by ${fmtDate(event.date, "medium")} (a spin-off or a special distribution), and the last four quarters reach back before it`;

/** The same for a figure read at the last balance sheet, which is older than the distribution. */
export const distributedSinceBalance = (event: DeskDistributed): string =>
  `${fmtNum(distributedShare(event) * 100, 0)}% of the company's value went to its shareholders by ${fmtDate(event.date, "medium")} (a spin-off or a special distribution), after the last balance sheet`;
