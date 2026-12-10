/**
 * Debt and refinancing (rule rf1, maturity tables by rules rf2 to rf4; bond plan of 2026-12-09, item 2): the principal the latest 10-K says falls due each
 * year, the rate the company pays on its debt, an estimated rating from its interest coverage by Damodaran's table, that
 * grade's yield today, and the interest it would add a year by refinancing the first two years at that yield. The
 * figures come whole from the debt file (worker/lib/debt-refinancing.ts); this card only words them. Measurement, not a
 * signal: no test of ours stands behind any row.
 */
import type { ReactNode } from "react";
import { trpc } from "@/providers/trpc";
import type { DeskDebtCompany } from "@contracts/desk-company";
import { Card, Shimmer } from "../../components";
import { fmtCap, fmtDate, fmtNum } from "../../format";
import { inSentence } from "../../company-profile";
import { burdenText, dollars, maturityLabels, ratingBand, ratingLetters, signedDollars } from "../../debt";
import "./Debt.css";

const TITLE = "Debt and refinancing";

const rate = (value: number) => `${(value * 100).toFixed(2)}%`;
/** A model's id in words: "claude-haiku-5-5" reads "Claude Haiku 5.5". */
const modelName = (id: string) => id.replace(/-(\d+)-(\d+)$/, " $1.$2").split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");
const none = (why: string | null) => <span className="desk-muted" title={why ?? undefined}>not formed</span>;

function Row({ id, label, value, how }: { id: string; label: ReactNode; value: ReactNode; how?: ReactNode }) {
  return (
    <tr data-debt={id}>
      <th scope="row">{label}</th>
      <td className="num">{value}</td>
      <td className="desk-debt-how">{how}</td>
    </tr>
  );
}

function DueBars({ company }: { company: DeskDebtCompany }) {
  const table = company.maturities!;
  const labels = maturityLabels(table.end);
  const top = Math.max(...table.due.map((value) => value ?? 0), 1);
  const refinanced = company.refinance !== null;
  const notes = table.source === "notes";
  const read = table.source === "text" ? table.reader ?? null : null;
  const registrant = table.registrant ? `${table.registrant.name.replace(/\s*\(predecessor\)$/i, "")}, the registrant merged into this one (SEC CIK ${table.registrant.cik})` : null;
  return (
    <div className="desk-debt-due" data-debt-due>
      <h3>Principal due, from the 10-K of {fmtDate(table.end)}{table.scope ? ` · ${inSentence(table.scope.label)}` : ""}</h3>
      <ul>
        {table.due.map((value, index) => (
          <li key={labels[index]} className={index < 2 ? "is-near" : undefined}>
            <span className="desk-debt-year">{labels[index]}</span>
            <span className="desk-debt-track">
              {value !== null && value > 0 && <span className={`desk-debt-bar${index < 2 && refinanced ? " is-refinanced" : ""}`} style={{ width: `${Math.max((value / top) * 100, 0.8)}%` }} />}
            </span>
            <span className="desk-debt-value">{value === null ? <span className="desk-muted" title="The 10-K's table does not tag this year">not tagged</span> : dollars(value)}</span>
          </li>
        ))}
      </ul>
      <p className="desk-muted">
        Filed {fmtDate(table.filed)}{registrant ? <span data-debt-registrant> by {registrant}</span> : null} · {notes ? "its notes one by one, as the company tagged them" : read ? "read from the text of its debt note" : `${table.family === "withLeases" ? "long-term debt with finance leases" : "long-term debt"}, as the company tagged its table`}
        {table.due.some((value) => value === null) ? `; the total of ${dollars(table.total)} counts the years tagged` : `; ${dollars(table.total)} in all`}.
        {table.scope && notes && (
          <span data-debt-scope>
            {" "}The 10-K tags no maturity table, so each note stands in the year it matures: its tagged maturity date, else the date or year its name gives ("Notes due 2027")
            {table.scope.debtAtEnd !== null ? `; the notes so placed hold ${dollars(table.total)} of ${dollars(table.scope.debtAtEnd)} of debt at ${fmtDate(table.end)}` : ""}; a note whose tags do not settle its year is left out.
          </span>
        )}
        {table.scope && read && (
          <span data-debt-scope>
            {" "}The 10-K prints {read.kind === "schedule" ? "its maturity table" : "its notes"} without tagging {read.kind === "schedule" ? "it" : "their maturities"}, so {modelName(read.model)} read {read.kind === "schedule" ? "the table" : "each note's maturity and amount"} from the text, and code checked every figure against the line it quoted
            {read.kind === "notes" ? " and each maturity against a date the text prints" : ""}
            {table.scope.debtAtEnd !== null ? `; the table holds ${dollars(table.total)} against debt of ${dollars(table.scope.debtAtEnd)} at ${fmtDate(table.end)}` : ""}{read.kind === "notes" ? "; a note whose maturity does not settle its year is left out" : ""}.
          </span>
        )}
        {table.scope && !notes && !read && (
          <span data-debt-scope>
            {" "}The 10-K tags its table only for {inSentence(table.scope.label)}
            {table.scope.debtAtEnd !== null ? `: ${dollars(table.total)} of ${dollars(table.scope.debtAtEnd)} of debt at ${fmtDate(table.end)}` : ""}; read from the filing's own XBRL, as SEC's companyfacts leave such tables out.
          </span>
        )}
      </p>
    </div>
  );
}

export function CompanyDebt({ cik }: { cik: number }) {
  const query = trpc.desk.companyDebt.useQuery({ cik }, { enabled: cik > 0, staleTime: 30 * 60_000 });
  if (query.isLoading) return <Card className="desk-span-12" title={TITLE}><Shimmer height={260} /></Card>;
  const data = query.data;
  if (!data) return null;
  const company = data.company;
  // no table, no rating and no debt: the card has nothing to say
  if (!company.maturities && !company.rating && company.debt === null) return null;
  // no debt at the last quarter: nothing comes due and nothing is refinanced
  if (!company.maturities && company.debt === 0) {
    return (
      <Card className="desk-span-12 desk-econ desk-debt" title={TITLE} subtitle="Principal coming due, the rate paid, an estimated rating from interest coverage, and what refinancing the next two years would cost at today's corporate yields">
        <p className="desk-muted" data-debt-none>
          No debt{company.debtEnd ? ` at ${fmtDate(company.debtEnd)}, the last quarter reported` : ""}: nothing comes due and there is nothing to refinance.
        </p>
      </Card>
    );
  }
  const { rating, refinance, maturities } = company;
  const band = rating ? ratingBand(rating.coverage, rating.table) : null;
  const operating = company.ebitFrom === "pretaxPlusInterest" ? "Pre-tax income plus interest" : "Operating income";
  const lease = company.leaseInterest && company.interestExpense && company.leaseInterest.value >= company.interestExpense * 0.05 ? company.leaseInterest : null;
  const apartWords = maturities && company.debt ? (maturities.total > company.debt ? "above" : "below") : null;
  return (
    <Card
      className="desk-span-12 desk-econ desk-debt"
      title={TITLE}
      subtitle="Principal coming due, the rate paid, an estimated rating from interest coverage, and what refinancing the next two years would cost at today's corporate yields"
      action={(rating || refinance) && (
        <span className="desk-econ-score" data-debt-score>
          {rating && <span title={`Estimated from interest coverage by Damodaran's table, not an agency's rating (${rating.rating})`}>Estimated rating: <strong>{ratingLetters(rating.rating)}</strong></span>}
          {rating && refinance && " · "}
          {refinance && <>refinancing two years: <strong>{signedDollars(refinance.added)}</strong> a year{refinance.share !== null ? `, ${burdenText(refinance.share)} of ${operating.toLowerCase()}` : ""}</>}
        </span>
      )}
    >
      <div className="desk-debt-body">
        {maturities ? <DueBars company={company} /> : (
          <div className="desk-debt-due" data-debt-due-none>
            <h3>Principal due</h3>
            <p className="desk-muted">No maturity table: {company.maturitiesWhy}.</p>
          </div>
        )}
        <div className="desk-table-wrap">
          <table className="desk-table desk-econ-table desk-debt-figures">
            <tbody>
              <Row id="debt" label="Debt" value={company.debt !== null ? fmtCap(company.debt) : "—"} how={company.debtEnd ? `at ${fmtDate(company.debtEnd)}, the last quarter reported` : undefined} />
              <Row id="interest" label="Interest expense" value={company.interestExpense !== null ? fmtCap(company.interestExpense) : "—"} how="the last four quarters" />
              <Row id="rate-paid" label="Rate paid" value={company.ratePaid !== null ? rate(company.ratePaid) : "—"} how="interest expense over debt" />
              <Row id="ebit" label={operating} value={company.ebit !== null ? (company.ebit < 0 ? `−${fmtCap(-company.ebit)}` : dollars(company.ebit)) : "—"} how="the last four quarters" />
              <Row id="coverage" label="Interest coverage" value={rating ? `${fmtNum(rating.coverage, 2)}×` : "—"} how={`${operating.toLowerCase()} over interest expense`} />
              <Row
                id="rating"
                label="Estimated rating"
                value={rating ? <strong>{ratingLetters(rating.rating)}</strong> : none(company.ratingWhy)}
                how={rating && band ? `Damodaran's ${rating.table === "large" ? "large firms (market value $5B or more)" : "smaller firms (below $5B)"}: ${band.from === null ? `below ${fmtNum(band.to, 2)}×` : band.to === null ? `${fmtNum(band.from, 2)}× and above` : `${fmtNum(band.from, 2)}× to ${fmtNum(band.to, 2)}×`}${band.above ? `; ${ratingLetters(band.above)} from ${fmtNum(band.to, 2)}×` : ""}` : company.ratingWhy ?? undefined}
              />
              <Row
                id="yield"
                label="Yield of that grade today"
                value={rating?.yield ? rate(rating.yield.value) : "—"}
                how={rating ? `ICE BofA US corporate ${rating.grade} index, effective yield${rating.yield ? ` on ${fmtDate(rating.yield.date)}` : ""}` : undefined}
              />
              <Row id="due-two" label="Due in the next two years" value={refinance ? dollars(refinance.amount) : maturities && maturities.due[0] !== null && maturities.due[1] !== null ? dollars(maturities.due[0] + maturities.due[1]) : "—"} how={maturities ? `the 10-K's first two years from ${fmtDate(maturities.end)}` : undefined} />
              <Row
                id="added"
                label="Added interest a year"
                value={refinance ? <strong className={refinance.added > 0 ? "desk-down" : undefined}>{signedDollars(refinance.added)}</strong> : none(company.refinanceWhy)}
                how={refinance && rating?.yield && company.ratePaid !== null ? `refinanced at ${rate(rating.yield.value)} instead of ${rate(company.ratePaid)}` : company.refinanceWhy ?? undefined}
              />
              <Row id="share" label={`Share of ${operating.toLowerCase()}`} value={refinance?.share != null ? burdenText(refinance.share) : "—"} how={refinance && refinance.share === null ? "no operating income above zero" : undefined} />
            </tbody>
          </table>
        </div>
      </div>
      {company.tableApart && maturities && company.debt !== null && (
        <p className="desk-debt-flag" data-debt-apart>
          The table's {dollars(maturities.total)} stands more than a quarter {apartWords} the debt of {fmtCap(company.debt)} at {fmtDate(company.debtEnd)}: debt was repaid, raised or moved since the 10-K of {fmtDate(maturities.end)}, so its years read against today's balance sheet with care.
        </p>
      )}
      {lease && (
        <p className="desk-debt-flag" data-debt-lease>
          Interest expense includes interest on finance leases: {fmtCap(lease.value)} in the fiscal year to {fmtDate(lease.end)} (10-K). Where the debt above leaves the lease liabilities out, the rate paid reads higher than the rate on borrowings.
        </p>
      )}
      <p className="desk-muted desk-econ-note" data-debt-note>
        Rules rf2 to rf4. The maturity table is the principal the company's latest 10-K tags as due in each of the next five years and after, read from SEC's companyfacts, or from the filing's own XBRL where the company tags the table only for a kind of debt or a part of the group, or else from its notes tagged one by one, each in the year it matures (taken when it covers at least half the debt at that date and does not run above it); where the 10-K tags none of these, a language model reads the table or the notes from the text of its debt note, each figure checked against the line it quoted and the table taken only within a tenth of the debt; a year it does not give stays blank. A company that took over a predecessor's registration reads the predecessor's last 10-K until it files its own. Debt, interest expense and {operating.toLowerCase()} come from the standard fundamentals.
        The rating is estimated, not an agency's: Damodaran's synthetic rating from interest coverage (his table of January 2026), not formed for financial companies (their interest expense pays deposits and funding) or real estate companies (their operating income is after the depreciation of their properties).
        The refinancing replaces the next two years' principal with new debt at today's effective yield of the rating's ICE BofA index and sets it against the rate paid on all the debt today; it is not formed where that rate stands above the yield. The coupons of the maturing notes themselves are not read. Built {fmtDate(data.builtAt.slice(0, 10))}.
      </p>
    </Card>
  );
}
