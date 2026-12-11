/**
 * What a report did to the company's guidance, for the Earnings page's table and the Today page's "Just reported" list:
 * revenue and EPS, each by its leading change, every change on hover. The changes are the guidance file's
 * (desk.guidanceMarket on the Earnings page, desk.guidanceRecent on Today), dated to the report by their issue day.
 */
import { Link } from "react-router";
import type { DeskGuidanceChange, DeskGuidanceRead } from "@contracts/desk-company";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { Delta } from "./components";
import { daysBetween, fmtDate } from "./format";
import { releaseReaderPath } from "./pages/company/Filings";
import { guidanceChangeText, guidanceMeasure, guidancePeriodLabel, guidedText } from "./pages/company/Guidance";

/**
 * A revision of more than a quarter of the figure whose earlier figures the release does not name itself is more often
 * a misread figure or another measure (the Guidance page's rule).
 */
export const LARGE_REVISION = 0.25;
const BASIS_ORDER: Record<DeskGuidanceChange["basis"], number> = { non_gaap: 0, gaap: 1, unclear: 2 };

/** The guidance changes the company file dates to this report: from the day before the report date to four days after. */
export function guidanceAtReport(changes: DeskGuidanceChange[], company: Pick<DeskCompany, "cik" | "lastEarnings">): DeskGuidanceChange[] {
  const day = company.lastEarnings;
  if (!day) return [];
  return changes.filter((row) => row.cik === company.cik && daysBetween(day, row.issued) >= -1 && daysBetween(day, row.issued) <= 4);
}

/** The company's newest release the guidance file read, from the file's list (null for a file built before it carried one). */
export function guidanceReadFor(read: DeskGuidanceRead[] | undefined, cik: number): DeskGuidanceRead | null {
  return read?.find((row) => row[0] === cik) ?? null;
}

/** One line a measure: a revision before first figures, the year before the quarter, adjusted EPS before GAAP. */
function leading(rows: DeskGuidanceChange[]): DeskGuidanceChange | null {
  return [...rows].sort((a, b) => Number(a.what === "first") - Number(b.what === "first") || Number(a.kind === "Q") - Number(b.kind === "Q") || BASIS_ORDER[a.basis] - BASIS_ORDER[b.basis])[0] ?? null;
}

const changeLine = (row: DeskGuidanceChange) =>
  `${guidanceMeasure(row)} ${guidancePeriodLabel(row)}: ${row.before ? `${guidedText(row.before, row.metric)} → ` : "first figures "}${guidedText(row.now, row.metric)}${row.change !== null && row.what !== "range" ? ` (${guidanceChangeText(row.change, row.metric)})` : ""}`;

/**
 * Revenue and EPS, each by its leading change, every change on hover. `compact` (Today's list) puts the measures on
 * one line without the period and without the release link. `read` is the company's newest release the guidance file
 * read: a report it covers and that changed nothing says so, instead of "not read yet".
 */
export function GuidanceCell({ rows, ticker, readTo, reported, read = null, compact = false }: { rows: DeskGuidanceChange[]; ticker: string; readTo: string; reported: string | null; read?: DeskGuidanceRead | null; compact?: boolean }) {
  if (!rows.length && reported && read && read[1] >= reported) {
    if (read[2]) return <span className="desk-muted" title={`The release was read (usable from ${fmtDate(read[1], "medium")}); its guidance figures are the ones that stood before`}>{compact ? "guidance: no change" : "no change"}</span>;
    return compact ? null : <span className="desk-muted" title="The release was read; it gave no guidance figures the desk reads">—</span>;
  }
  if (!rows.length && reported && reported >= readTo) return <span className="desk-muted" title={`The guidance file reads releases to ${fmtDate(readTo, "medium")}; a release from that day on may come with its next nightly build`}>{compact ? "guidance not read yet" : "not read yet"}</span>;
  if (!rows.length) return compact ? null : <span className="desk-muted" title="No new guidance figures dated to this report: none given, or the same as before">—</span>;
  const lines = (["revenue", "eps"] as const).map((metric) => leading(rows.filter((row) => row.metric === metric))).filter((row): row is DeskGuidanceChange => row !== null);
  if (!lines.length) return <span className="desk-muted" title={rows.map(changeLine).join("\n")}>{compact ? "guided other measures" : "other measures"}</span>;
  return (
    <span title={rows.map(changeLine).join("\n")} style={compact ? { display: "inline-flex", gap: 10, whiteSpace: "nowrap" } : undefined} data-guidance={compact ? ticker : undefined}>
      {lines.map((row) => {
        const label = compact ? `Guided ${row.metric === "revenue" ? "rev." : "EPS"}` : `${row.metric === "revenue" ? "Rev." : "EPS"} ${guidancePeriodLabel(row)}`;
        const large = row.change !== null && Math.abs(row.change) > LARGE_REVISION && !row.named;
        return (
          <span key={`${row.metric}|${row.kind}|${row.periodEnd}|${row.basis}`} style={compact ? undefined : { display: "block", whiteSpace: "nowrap" }}>
            {!compact && row.accession ? <Link className="desk-link" to={releaseReaderPath(ticker, row.accession)}>{label}</Link> : <span className="desk-ink-2">{label}</span>}{" "}
            {row.what === "first" ? <span className="desk-muted">first figures</span>
              : row.what === "range" ? <span className="desk-muted">range moved</span>
              : large ? <span className="desk-muted" title="A change this large, with the earlier figures not named in the release, is more often a misread figure or another measure">revised?</span>
              : <Delta value={row.change} digits={1} />}
          </span>
        );
      })}
    </span>
  );
}
