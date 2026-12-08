/**
 * Investors' rule sets (strategy plan of 2026-12-08, stage 1 part 5), beside Buffett's rules: seven published sets read
 * on the company's own statements, each with what it asks, what this company shows and the record of the rule since it
 * was printed (src/desk/rule-sets.ts holds every rule with its source; src/desk/magic-formula.ts Greenblatt's ranks).
 * Descriptions, not signals: none has a record above the index since 2010, and no test of ours stands behind them.
 */
import { useMemo } from "react";
import { trpc } from "@/providers/trpc";
import type { DeskCompany } from "@contracts/desk-snapshot";
import { Card, Shimmer } from "../../components";
import { allCompanies, useDeskSnapshot } from "../../data";
import { fmtDate } from "../../format";
import { magicFormula } from "../../magic-formula";
import { eps, pe } from "../../per-share";
import { AAII_NOTE, ruleSetsView, type RuleLine, type RuleSet } from "../../rule-sets";

const TITLE = "Investors' rule sets";
const STATE_WORDS: Record<RuleLine["state"], string> = { pass: "passes", near: "between the source's two marks", fail: "fails", none: "a reading: the source gives no number" };

function Line({ set, line }: { set: RuleSet; line: RuleLine }) {
  // Fundsmith's lines stand against two printed figures, not a rule: the hover says where the company stands
  const stands = set.key === "fundsmith" ? { pass: "at or above the fund's portfolio", near: "between the index and the fund's portfolio", fail: "below the index", none: "" }[line.state] : STATE_WORDS[line.state];
  return (
    <tr data-rule={line.key}>
      <th scope="row" title={line.about}>
        {line.label}
        <small>{line.rule}</small>
      </th>
      <td className={`num q-${line.why ? "none" : line.state}`} title={line.why ? `Not read: ${line.why}` : stands}>{line.why ? "not read" : line.reading}</td>
    </tr>
  );
}

function Panel({ set }: { set: RuleSet }) {
  return (
    <article className="desk-rules-set" data-rules={set.key}>
      <header>
        <h3>{set.investor}</h3>
        {set.score && <span className="desk-rules-score" data-rules-score>{set.score}</span>}
      </header>
      <p className="desk-rules-source">{set.source}</p>
      <p className="desk-rules-about">{set.about}</p>
      {set.skipped ? <p className="desk-rules-skipped" data-rules-skipped>{set.skipped}</p> : (
        <table className="desk-table desk-rules-table">
          <tbody>{set.lines.map((line) => <Line key={line.key} set={set} line={line} />)}</tbody>
        </table>
      )}
      {set.unread && <p className="desk-rules-unread desk-muted">{set.unread}</p>}
      {set.points && (
        <details className="desk-rules-points">
          <summary>The fifteen points</summary>
          <ol>{set.points.map((point) => <li key={point.n} className={point.line ? undefined : "desk-muted"}>{point.text}</li>)}</ol>
        </details>
      )}
      <p className="desk-rules-record" data-rules-record><strong>Record.</strong> {set.record}</p>
    </article>
  );
}

export function CompanyRuleSets({ company }: { company: DeskCompany }) {
  const cik = company.cik;
  const snapshot = useDeskSnapshot();
  const statements = trpc.desk.companyStatements.useQuery({ cik }, { enabled: cik > 0, staleTime: 30 * 60_000 });
  // the Screener's file of every company we hold: Greenblatt's formula is a rank among them
  const screen = trpc.desk.screen.useQuery(undefined, { staleTime: 30 * 60_000, refetchOnWindowFocus: false });
  const ranks = useMemo(() => {
    if (!screen.data || !snapshot.data) return null;
    return magicFormula(screen.data.companies, allCompanies(snapshot.data).map((row) => ({ cik: row.cik, sector: row.sector ?? null, marketValue: row.marketCap ?? null })));
  }, [screen.data, snapshot.data]);
  const view = useMemo(() => {
    if (!statements.data) return null;
    const row = screen.data?.companies.find((entry) => entry.cik === cik) ?? null;
    const perShare = { close: company.close, pe: company.pe, epsTtm: company.epsTtm, screen: row };
    return ruleSetsView(statements.data, {
      sector: company.sector ?? null, industry: company.industry ?? null, marketValue: company.marketCap ?? null, close: company.close ?? null,
      // the page header's figures; none while the Screener's file is on its way (no stand-in flashes up)
      eps: screen.isPending ? null : eps(perShare), pe: screen.isPending ? null : pe(perShare),
      dividendsLastYear: row?.dividendsLastYear ?? null,
      magic: ranks?.get(cik) ?? null,
      distributed: row?.distributed ?? null,
    });
  }, [statements.data, screen.data, screen.isPending, ranks, cik, company.close, company.pe, company.epsTtm, company.sector, company.industry, company.marketCap]);

  if (statements.isLoading) return <Card className="desk-span-12" title={TITLE}><Shimmer height={260} /></Card>;
  if (!view) return null;
  return (
    <Card
      className="desk-span-12 desk-rules"
      title={TITLE}
      subtitle={`Seven published rule sets on the company's own statements, the four quarters to ${fmtDate(view.asOf, "medium")} and the same quarters of earlier years: what each asks, what this company shows, and the record of the rule since it was printed`}
    >
      <div className="desk-rules-grid">{view.sets.map((set) => <Panel key={set.key} set={set} />)}</div>
      <p className="desk-muted desk-econ-note" data-rules-note>
        Descriptions, not signals: none of these rules has a record above the index since 2010, and no test of ours stands behind them. A line is coloured only where its source gives a number: blue passes, red fails;
        for Fundsmith's measures blue is at or above the fund's own portfolio and red below the index. Every other line is a reading. The books were read in faithful reproductions, and each reading of ours is named in the line's hover.
        A year is four quarters ending at the last reported quarter; figures are as first reported.
      </p>
      <p className="desk-muted desk-econ-note" data-rules-aaii>{AAII_NOTE}</p>
    </Card>
  );
}
