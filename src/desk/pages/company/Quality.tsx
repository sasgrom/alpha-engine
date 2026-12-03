/**
 * Buffett's quality rules (owner, 2026-12-02): the eight tests of "Warren Buffett and the Interpretation of Financial
 * Statements", year by year from the company's own statements (src/desk/quality.ts). Information, not a vote: the
 * rules' own test on our data is in the lab.
 */
import { trpc } from "@/providers/trpc";
import { Card, Shimmer } from "../../components";
import { fmtCompact, fmtNum } from "../../format";
import { LESS_MEANINGFUL_SECTORS, qualityView, type QualityCell, type QualityRule, type QualityState } from "../../quality";

const STATE_WORDS: Record<QualityState, string> = { pass: "passes", near: "close", fail: "fails", none: "not known" };

function cellText(rule: QualityRule, cell: QualityCell): string {
  if (cell.value === null) return cell.state === "fail" ? "loss" : "—";
  if (rule.key === "interest" && cell.value < 0) return "op. loss";
  if (rule.unit === "pct") return `${fmtNum(cell.value * 100, 0)}%`;
  if (rule.unit === "ratio") return fmtNum(cell.value, 2);
  if (rule.unit === "years") return `${fmtNum(cell.value, 1)} y`;
  return `$${fmtCompact(cell.value)}`;
}

export function CompanyQuality({ cik, sector }: { cik: number; sector: string | null }) {
  const query = trpc.desk.companyStatements.useQuery({ cik }, { enabled: cik > 0, staleTime: 30 * 60_000 });
  if (query.isLoading) return <Card className="desk-span-12" title="Buffett's quality rules"><Shimmer height={220} /></Card>;
  const data = query.data;
  if (!data || data.years.length === 0) return null;
  const view = qualityView(data);
  const caveat = sector && LESS_MEANINGFUL_SECTORS.has(sector);
  return (
    <Card
      className="desk-span-12 desk-quality"
      title="Buffett's quality rules"
      subtitle={`The eight tests of "Warren Buffett and the Interpretation of Financial Statements" (Buffett and Clark), each fiscal year from the company's own statements as first reported`}
      action={<span className="desk-quality-score">Fiscal {view.years.at(-1)?.fy ?? ""}: <strong>{view.passedLatest} of {view.ruled}</strong> pass · the three stacked: <strong>{view.stacked.passed} of {view.stacked.of}</strong></span>}
    >
      {caveat && <p className="desk-quality-caveat">The rules were written for businesses outside finance, energy, utilities and real estate; for a company in {sector} they say less.</p>}
      <div className="desk-table-wrap">
        <table className="desk-table desk-quality-table">
          <thead>
            <tr>
              <th>Rule</th>
              <th>Passes at</th>
              {view.years.map((year) => <th key={year.end} className="num">{year.fy ?? year.end.slice(0, 4)}</th>)}
              <th className="num">Latest</th>
            </tr>
          </thead>
          <tbody>
            {view.rules.map((rule) => (
              <tr key={rule.key}>
                <th scope="row">{rule.label}</th>
                <td className="desk-muted">{rule.rule}</td>
                {rule.cells.map((cell, index) => (
                  <td key={index} className={`num q-${cell.state}`} title={`${view.years[index]?.end}: ${STATE_WORDS[cell.state]}`}>{cellText(rule, cell)}</td>
                ))}
                <td className={`num q-${rule.latest} q-latest`}>{STATE_WORDS[rule.latest]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="desk-muted desk-quality-note">
        Two readings differ from the book. The ten-year earnings test reads net income ({view.earningsYears} years on record), not EPS: per-share
        figures stay as each year reported them, so a stock split would read as a collapse. The adjusted debt-to-equity adds back the buybacks of
        the years on record, not all treasury stock. "The three stacked" are net margin, long-term debt against earnings and overhead against
        gross profit, the combination a study of these rules found most robust. Tested on our own data (S&P 500 members of each date,
        November 2019 to November 2026, the owner's $10M portfolio rule): the stacked three beat the index outside the four sectors by 1.5
        points a year, but inside each sector they beat that sector in only 2 of 7; the lead came from leaning toward technology, not
        from picking better companies within a business. Information, not a forecast.
      </p>
    </Card>
  );
}
