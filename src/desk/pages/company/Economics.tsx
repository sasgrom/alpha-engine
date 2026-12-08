/**
 * Business economics (strategy plan of 2026-12-08, stage 1 part 3): the published measurements of a business, each
 * fiscal year and the last four quarters, from the company's own statements (src/desk/economics.ts holds every
 * formula with its source). Measurement, not a signal: no test of ours stands behind any row, and the card says so.
 */
import { useMemo } from "react";
import { trpc } from "@/providers/trpc";
import { Card, Shimmer } from "../../components";
import { fmtDate } from "../../format";
import { SECTOR_SETS, SECTOR_SET_SECTORS } from "../../sector-sets";
import { ECONOMICS_FINANCIAL_NOTE, economicsExact, economicsFeeNote, economicsText, economicsView, isFeeBusiness, isFinancialCompany, type EconomicsCell, type EconomicsPeriod, type EconomicsRow, type EconomicsView } from "../../economics";

const TITLE = "Business economics";

const OPERATING: Record<EconomicsView["operating"], string> = {
  filed: "Operating income is the line the company files.",
  derived: "The company files no operating income line: pre-tax income plus interest expense stands in for it.",
  mixed: "Operating income is the line the company files; in the periods without one, pre-tax income plus interest expense stands in for it.",
  none: "The statements give no operating income, and no pre-tax income with interest expense to form one, so the returns on capital cannot be read.",
};

const periodLabel = (period: EconomicsPeriod) => (period.trailing ? "Last 4 quarters" : String(period.fy ?? period.end.slice(0, 4)));

function cellTitle(row: EconomicsRow, cell: EconomicsCell, period: EconomicsPeriod): string {
  const when = period.trailing ? `Four quarters to ${fmtDate(period.end)}` : `Fiscal year to ${fmtDate(period.end)}`;
  if (cell.value === null) return `${when}: no figure, ${cell.why ?? "not known"}`;
  const exact = economicsExact(row.unit, cell.value);
  return exact ? `${when}: ${exact}, on a base near zero` : when;
}

/** The periods with no whole debt figure, in the note's words. */
function withoutDebt(view: EconomicsView): string | null {
  if (view.noDebt.length === 0) return null;
  const where = view.noDebt.length === view.periods.length
    ? "in any period shown"
    : `in ${view.periods.filter((period) => view.noDebt.includes(period.end)).map((period) => (period.trailing ? "the last four quarters" : periodLabel(period))).join(", ")}`;
  return `The statements give no debt figure the standard reads whole ${where}: no capital is formed from such a balance sheet, because a company with no borrowings and a company whose borrowings sit under a line the standard does not read look the same.`;
}

/** The periods whose balance sheet prints no borrowings line, in the note's words. */
function withoutBorrowings(view: EconomicsView): string | null {
  if (view.noBorrowings.length === 0) return null;
  const where = view.noBorrowings.length === view.periods.length
    ? "in every period shown"
    : `in ${view.periods.filter((period) => view.noBorrowings.includes(period.end)).map((period) => (period.trailing ? "the last four quarters" : periodLabel(period))).join(", ")}`;
  return `The balance sheet prints no borrowings line ${where}, and the filing reports no borrowings in its notes: the capital counts no debt there.`;
}

/** The periods whose debt figure waits for the filing's balance sheet lines, in the note's words. */
function awaitingDebt(view: EconomicsView): string | null {
  if (view.debtWaits.length === 0) return null;
  const where = view.periods.filter((period) => view.debtWaits.includes(period.end)).map((period) => (period.trailing ? "the latest quarter" : periodLabel(period))).join(", ");
  return `The debt of ${where} is not shown yet: the filing's balance sheet lines are not in SEC's data sets, and the tags did not give the last statement's total, so the figure waits for the statement.`;
}

export function CompanyEconomics({ cik, sector, industry = null }: { cik: number; sector: string | null; industry?: string | null }) {
  const financial = isFinancialCompany(sector, industry);
  const query = trpc.desk.companyStatements.useQuery({ cik }, { enabled: cik > 0 && !financial, staleTime: 30 * 60_000 });
  const view = useMemo(() => (query.data ? economicsView(query.data) : null), [query.data]);
  // a financial company a sector set reads has its own card above this one (the query is the card's own)
  const sectorSet = trpc.desk.companySectorSet.useQuery({ cik }, { enabled: cik > 0 && financial && sector !== null && SECTOR_SET_SECTORS.has(sector), staleTime: 30 * 60_000 });
  if (financial) {
    return (
      <Card className="desk-span-12 desk-econ" title={TITLE}>
        <p className="desk-muted desk-econ-unread" data-econ-unread>
          {ECONOMICS_FINANCIAL_NOTE}
          {sectorSet.data && <span data-econ-sector-set>{" "}This company is read by the card above: {SECTOR_SETS[sectorSet.data.company.set].title.toLowerCase()}.</span>}
        </p>
      </Card>
    );
  }
  if (query.isLoading) return <Card className="desk-span-12" title={TITLE}><Shimmer height={320} /></Card>;
  // statements too short to form any figure (a company with a few quarters on record): nothing to show
  if (!view || !view.groups.some((group) => group.rows.some((row) => row.cells.some((cell) => cell.value !== null)))) return null;

  const roic = view.groups.flatMap((group) => group.rows).find((row) => row.key === "roic")!;
  const latest = roic.cells.at(-1)!, last = view.periods.at(-1)!;
  const debtNote = withoutDebt(view), borrowingsNote = withoutBorrowings(view), waitingNote = awaitingDebt(view);
  const nearZero = view.groups.some((group) => group.rows.some((row) => row.unit === "pct" && row.cells.some((cell) => economicsExact(row.unit, cell.value) !== null)));
  return (
    <Card
      className="desk-span-12 desk-econ"
      title={TITLE}
      subtitle="Published measurements of the business, each fiscal year and the last four quarters, from the company's own statements as first reported"
      action={(latest.value !== null || view.steady) && (
        <span className="desk-econ-score" data-econ-score>
          {latest.value !== null && <>Return on invested capital, {last.trailing ? "last four quarters" : `fiscal ${periodLabel(last)}`}: <strong>{economicsText("pct", latest.value)}</strong></>}
          {latest.value !== null && view.steady && " · "}
          {view.steady && <>median of {view.steady.years} fiscal years: <strong>{economicsText("pct", view.steady.median)}</strong></>}
        </span>
      )}
    >
      <div className="desk-table-wrap">
        <table className="desk-table desk-econ-table">
          <thead>
            <tr>
              <th>Measure</th>
              {view.periods.map((period) => (
                <th key={period.end} className={`num${period.trailing ? " e-trailing" : ""}`} title={period.trailing ? `The four quarters to ${fmtDate(period.end)}` : `The fiscal year to ${fmtDate(period.end)}`}>{periodLabel(period)}</th>
              ))}
            </tr>
          </thead>
          {view.groups.map((group) => (
            <tbody key={group.key} data-econ-group={group.key}>
              <tr className="desk-econ-group"><th colSpan={view.periods.length + 1} scope="colgroup">{group.title}</th></tr>
              {group.rows.map((row) => (
                <tr key={row.key} data-econ={row.key} className={row.part ? "desk-econ-part" : undefined}>
                  <th scope="row" title={row.about}>{row.label}</th>
                  {row.cells.map((cell, index) => {
                    const text = economicsText(row.unit, cell.value);
                    // a loss too small to show (−0.04% reads 0.0%) is not coloured as one
                    const loss = row.signed && cell.value !== null && cell.value < 0 && /^(−|under)/.test(text);
                    return (
                      <td key={index} className={`num${cell.value === null ? " e-none" : loss ? " e-loss" : ""}${view.periods[index].trailing ? " e-trailing" : ""}`} title={cellTitle(row, cell, view.periods[index])}>
                        {text}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="desk-muted desk-econ-note" data-econ-note>
        Measurements of the business, not a signal: their sources make no return claim for them, and none has been tested here as a reason to buy.
        Each figure reads the statements as first reported; a row's name carries its formula and source, and an empty cell its reason.{" "}
        {OPERATING[view.operating]}{" "}
        The capital in the business is shareholders' equity plus debt, less cash, current investments and long-term marketable securities, taken at
        the start of the year; the tax rate is the year's own, so a year with a pre-tax loss or a tax benefit has a return before tax only.{" "}
        {nearZero && <>Where a figure reads "over 1,000%" its base is near zero and the figure says only that; for a return on capital, the company holds about as much cash and securities as its equity and debt together, so almost no capital is left in the operations.{" "}</>}
        {debtNote && <>{debtNote}{" "}</>}
        {borrowingsNote && <span data-econ-no-borrowings>{borrowingsNote}{" "}</span>}
        {waitingNote && <span data-econ-debt-waits>{waitingNote}{" "}</span>}
        {sector && isFeeBusiness(sector, industry) && <span data-econ-fee>{economicsFeeNote(sector)}{" "}</span>}
        Owner earnings subtract all capital spending, not only the part that keeps the business where it is, so the true figure is this or more.
      </p>
    </Card>
  );
}
