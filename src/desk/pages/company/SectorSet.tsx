/**
 * A company's sector set (strategy plan of 2026-12-08, stage 2): the measures of a company the measurements of an
 * ordinary business do not fit, each fiscal year and the last four quarters, from its own SEC facts
 * (src/desk/sector-sets.ts holds every line with its regulator's definition), and a bank's regulatory capital ratios
 * from its FR Y-9C (rule rc1). Banks so far. Measurement, not a signal: no test of ours stands behind any row, and the
 * card says so.
 */
import { useMemo } from "react";
import type { DeskSectorPeriod } from "@contracts/desk-company";
import { trpc } from "@/providers/trpc";
import { Card, Shimmer } from "../../components";
import { fmtDate } from "../../format";
import { economicsExact, economicsText, type EconomicsCell } from "../../economics";
import { SECTOR_SET_SECTORS, sectorLatest, sectorSetView, type SectorRow } from "../../sector-sets";

const periodLabel = (period: DeskSectorPeriod) => (period.trailing ? "Last 4 quarters" : period.end.slice(0, 4));
const periodWhen = (period: DeskSectorPeriod) => (period.trailing ? `Four quarters to ${fmtDate(period.end)}` : `Fiscal year to ${fmtDate(period.end)}`);

function cellTitle(row: SectorRow, cell: EconomicsCell, period: DeskSectorPeriod, fromY9c: boolean): string {
  if (cell.value === null) return `${periodWhen(period)}: no figure, ${cell.why ?? "not known"}`;
  if (fromY9c) return `${(cell.value * 100).toFixed(2)}% on ${fmtDate(period.end)}, from the company's FR Y-9C of that quarter as the Federal Reserve's files hold it now`;
  const exact = economicsExact(row.unit, cell.value);
  return exact ? `${periodWhen(period)}: ${exact}, on a base near zero` : `${periodWhen(period)}, first reported ${fmtDate(period.filed)}`;
}

export function CompanySectorSet({ cik, sector, industry = null, marketValue }: { cik: number; sector: string | null; industry?: string | null; marketValue: number | null }) {
  const asked = cik > 0 && sector !== null && SECTOR_SET_SECTORS.has(sector);
  const query = trpc.desk.companySectorSet.useQuery({ cik }, { enabled: asked, staleTime: 30 * 60_000 });
  const view = useMemo(() => {
    if (!query.data) return null;
    const { capital } = query.data;
    const full = sectorSetView(query.data.company, capital ? { company: capital.company, through: capital.through } : null);
    // the capital group only where a report is linked; a row some companies report only where this one does
    const groups = full.groups
      .filter((group) => group.from !== "fry9c" || capital?.company)
      .map((group) => ({ ...group, rows: group.rows.filter((row) => !row.optional || row.cells.some((cell) => cell.value !== null)) }));
    return { ...full, groups };
  }, [query.data]);
  if (!asked) return null;
  if (query.isLoading) return <Card className="desk-span-12" title="Sector measures"><Shimmer height={320} /></Card>;
  // no set reads the company, or its facts form no figure at all: nothing to show
  if (!query.data || !view || !view.groups.some((group) => group.rows.some((row) => row.cells.some((cell) => cell.value !== null)))) return null;

  const { set, periods } = view;
  const last = periods.at(-1)!;
  const returnOnEquity = sectorLatest(view, "returnOnEquity");
  const commonEquityTier1 = sectorLatest(view, "cet1");
  const capital = query.data.capital;
  const equity = query.data.company.figures.equity?.at(-1) ?? null;
  const priceToBook = marketValue !== null && marketValue > 0 && equity !== null && equity > 0 ? marketValue / equity : null;
  const filed = periods.map((period) => period.filed).sort().at(-1)!;
  return (
    <Card
      className="desk-span-12 desk-econ desk-sector"
      title={set.title}
      subtitle={set.subtitle}
      action={(returnOnEquity !== null || priceToBook !== null || commonEquityTier1 !== null) && (
        <span className="desk-econ-score" data-sector-score>
          {returnOnEquity !== null && <>Return on equity, {last.trailing ? "last four quarters" : `fiscal ${periodLabel(last)}`}: <strong>{economicsText("pct", returnOnEquity)}</strong></>}
          {returnOnEquity !== null && commonEquityTier1 !== null && " · "}
          {commonEquityTier1 !== null && (
            <span title={`The common equity tier 1 capital ratio under the standardized approach on ${fmtDate(last.end)}, from the company's FR Y-9C. The capital rule's minimum is 4.5%, before the buffers (12 CFR 217.10).`} data-sector-cet1>
              CET1 ratio: <strong>{economicsText("pct", commonEquityTier1)}</strong>
            </span>
          )}
          {(returnOnEquity !== null || commonEquityTier1 !== null) && priceToBook !== null && " · "}
          {priceToBook !== null && (
            <span title={`The market value at the last close over shareholders' equity on ${fmtDate(last.end)}. The equity includes preferred shares where the company has them, so the figure reads a little low for such a company. Damodaran ("Valuing Financial Service Firms", 2009) reads a financial firm's price to book beside its return on equity.`}>
              price to book: <strong>{economicsText("times", priceToBook)}</strong>
            </span>
          )}
        </span>
      )}
    >
      <div className="desk-table-wrap">
        <table className="desk-table desk-econ-table">
          <thead>
            <tr>
              <th>Measure</th>
              {periods.map((period) => (
                <th key={period.end} className={`num${period.trailing ? " e-trailing" : ""}`} title={periodWhen(period)}>{periodLabel(period)}</th>
              ))}
            </tr>
          </thead>
          {view.groups.map((group) => (
            <tbody key={group.key} data-sector-group={group.key}>
              <tr className="desk-econ-group"><th colSpan={periods.length + 1} scope="colgroup">{group.title}</th></tr>
              {group.rows.map((row) => (
                <tr key={row.key} data-sector={row.key}>
                  <th scope="row" title={row.about}>{row.label}</th>
                  {row.cells.map((cell, index) => {
                    const text = economicsText(row.unit, cell.value);
                    // a loss too small to show (−0.04% reads 0.0%) is not coloured as one
                    const loss = row.signed && cell.value !== null && cell.value < 0 && /^(−|under)/.test(text);
                    return (
                      <td key={index} className={`num${cell.value === null ? " e-none" : loss ? " e-loss" : ""}${periods[index].trailing ? " e-trailing" : ""}`} title={cellTitle(row, cell, periods[index], group.from === "fry9c")}>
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
      <p className="desk-muted desk-econ-note" data-sector-note>
        {set.record}{" "}
        {set.reading}{" "}
        A row's name carries its definition and source, and an empty cell its reason.{" "}
        {set.unread}{" "}
        {!(industry && set.industries.has(industry)) && <span data-sector-by-statements>{set.byStatements}{" "}</span>}
        Read from {query.data.source}; the latest figures were filed on {fmtDate(filed)}.
        {capital?.company && (
          <span data-sector-capital-note>
            {" "}Regulatory capital from the FR Y-9C of {capital.company.name} (Federal Reserve id {capital.company.rssd}, linked by its {capital.company.linkedBy === "taxNumber" ? "tax number" : "name at SEC"}), read from {capital.source}; a new quarter's file is downloaded by hand (the report is due 40 days after the quarter, 45 after December).
          </span>
        )}
        {capital && !capital.company && capital.why && <span data-sector-capital-note>{" "}No regulatory capital ratios: {capital.why}.</span>}
      </p>
    </Card>
  );
}
