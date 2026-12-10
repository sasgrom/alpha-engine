/**
 * Rule rf4 of the debt card (owner, 2026-12-09: "yes, run all 359 and add rule rf4"): the maturity table of a 10-K that
 * tags none, neither in SEC's companyfacts nor in its own XBRL, read from the text of its debt notes by a language model.
 * The reader is the lab's src/debt_read/read.py (Claude Haiku 5.5): it gives the model the debt text blocks of the
 * 10-K's stored XBRL instance and asks for the printed schedule, else the notes with their maturities and amounts, each
 * with a verbatim quote; code there checks every quote against the text, every amount against its quote and column, and
 * takes the table only at 0.9 to 1.1 times the debt. Its taken tables are published to DEBT_TEXT_READINGS; this module
 * checks them again and shapes them for the desk.
 */
import type { DeskDebtMaturities } from "../../contracts/desk-company";

/** The reader's published tables (lab src/debt_read/read.py publish). */
export const DEBT_TEXT_READINGS = "D:/research/alpha-engine/debt/footnote-read/published.json";
/** A reading must hold nearly all the debt, as the reader's own gate: a subsidiary's schedule or a prior year's column must not pass. */
export const TEXT_MIN_COVER = 0.9;
export const TEXT_ABOVE_DEBT = 1.1;

export interface DebtTextReading {
  ticker: string;
  /** The 10-K the text was read from: the reading counts only while it is the company's latest. */
  accession: string;
  filed: string;
  end: string;
  /** "schedule": the company's printed table of years; "notes": its list of notes, each in the year it matures. */
  kind: "schedule" | "notes";
  due: Array<number | null>;
  total: number;
  /**
   * The debt at the balance sheet date the reader held the table against: the filing's own totals, else the standard
   * fundamentals' debt at that date, else the desk's last quarter.
   */
  debtAtEnd: number | null;
  debtMeasure?: "filing" | "standard" | "desk";
  /** Where the notes print no scale: the factor (1,000) at which the table holds that debt. */
  scaleFactor?: number;
  /** The rows the table was built from (a schedule's years, or the notes placed). */
  placed: number;
  comment: string;
  round: string;
  version: string;
  model: string;
}

/** A reading the reader's checks refused, with the reason in words ("2 of its rows do not stand in the text"). */
export interface DebtTextRefusal {
  ticker: string;
  accession: string;
  filed: string;
  end: string;
  refused: string;
  round: string;
  version: string;
  model: string;
}

export interface DebtTextReadings {
  rule: "rf4";
  publishedAt: string;
  companies: Record<string, DebtTextReading | DebtTextRefusal>;
}

/**
 * The table of a reading, or why it is not used: no reading, a reading of an older 10-K, one the reader refused, a
 * malformed table, or one that does not hold 0.9 to 1.1 times the debt (the reading's own debt at the balance sheet
 * date, else the desk's).
 */
export function textMaturities(reading: DebtTextReading | DebtTextRefusal | undefined, filing: { accession: string; end: string; filed: string }, otherDebt: number | null): DeskDebtMaturities | string {
  if (!reading) return "its debt note was not read";
  if (reading.accession !== filing.accession || reading.end !== filing.end) return `its debt note was read from an earlier 10-K (${reading.accession})`;
  if ("refused" in reading) return `its debt note was read, and the reading was refused: ${reading.refused}`;
  if (reading.due.length !== 6 || reading.due.some((value) => value !== null && (!Number.isFinite(value) || value < 0))) return "the reading of its debt note holds no table of six years";
  const total = reading.due.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const debt = reading.debtAtEnd ?? otherDebt;
  if (total <= 0) return "the reading of its debt note holds no amount";
  if (debt === null) return "its debt note was read, with the debt unknown";
  if (total < debt * TEXT_MIN_COVER || total > debt * TEXT_ABOVE_DEBT) return `the reading of its debt note holds ${(total / 1e9).toFixed(2)}B against debt of ${(debt / 1e9).toFixed(2)}B`;
  const label = reading.kind === "schedule" ? "Read from its debt note" : `${reading.placed} ${reading.placed === 1 ? "note" : "notes"} read from its debt note`;
  return {
    end: filing.end,
    filed: filing.filed,
    family: "debt",
    due: reading.due as DeskDebtMaturities["due"],
    total,
    source: "text",
    scope: { label, axis: "", members: [], debtAtEnd: debt },
    reader: { model: reading.model, kind: reading.kind },
  };
}
