/**
 * What the price assumes (strategy plan of 2026-12-08, stage 1 part 4): the market value split into today's profit
 * held for ever and the value still to be created, and how long or how fast the company's own record must go on to
 * fill the rest (Rappaport and Mauboussin's price-implied expectations; src/desk/priced-in.ts holds every definition
 * with its source). A description of the price, not a signal: no test of ours stands behind any row, and the card
 * says so.
 */
import { useMemo } from "react";
import type { DeskDistributed } from "@contracts/desk-company";
import { trpc } from "@/providers/trpc";
import { Card, Shimmer } from "../../components";
import { fmtCap, fmtDate, fmtNum, fmtPct } from "../../format";
import { ECONOMICS_FINANCIAL_SECTORS } from "../../economics";
import { GROWTH_HORIZONS, REQUIRED_CASH, pricedInView, type PricedInColumn, type PricedInView } from "../../priced-in";
import { GROWTH_RANGE, LONGEST_FORECAST } from "../../priced-in-math";

const TITLE = "What the price assumes";

interface Cell { text: string; title?: string; tone?: "none" | "loss" }
interface Row { key: string; label: string; about: string; part?: boolean; cell: (column: PricedInColumn, view: PricedInView) => Cell }

const share = (value: number) => fmtPct(value, 0, false);
const rate = (value: number) => fmtPct(value, 1, false);
/** Dollars with a sign: fmtCap shows no amount at or under zero. */
const money = (value: number) => (value === 0 ? "$0" : value < 0 ? `−${fmtCap(-value)}` : fmtCap(value));
/** Capital for a dollar of added sales: cents, or dollars from a dollar up. */
const cents = (value: number) => (value >= 1 ? `$${fmtNum(value, 2)}` : `${fmtNum(value * 100, 0)}¢`);
/** What a dollar of added sales did with capital: took it, or freed it where the rate is negative. */
const took = (value: number) => (value < 0 ? `freed ${cents(-value)}` : `took ${cents(value)}`);

function yearsCell(column: PricedInColumn, view: PricedInView): Cell {
  const period = column.years;
  if (period === null) return { text: "—", tone: "none", title: `Not formed: ${view.recordWhy ?? "the record gives no drivers"}` };
  switch (period.kind) {
    case "none": return { text: "none", title: "Today's profit, held for ever, already covers the price: the price assumes no value to come, or a profit that falls" };
    case "years": return { text: `${fmtNum(period.years, 1)} years`, title: "The record's growth, margin and capital needs must hold this long, and the profit then stay level for ever, for the value to reach the price" };
    case "beyond": return { text: `over ${LONGEST_FORECAST} years`, title: `The record carried forward for ${LONGEST_FORECAST} years does not reach the price: the price assumes more than the record shows` };
    case "never": return { text: "never", tone: "none", title: "At this cost of capital a dollar of added sales takes more capital than it is worth, so more years of the record add no value: the price assumes a better business than the record shows" };
  }
}

function growthCell(horizon: number): Row["cell"] {
  return (column, view) => {
    const growth = column.growth[GROWTH_HORIZONS.indexOf(horizon as (typeof GROWTH_HORIZONS)[number])];
    if (growth === "above") return { text: `over ${share(GROWTH_RANGE[1])}`, title: `No growth up to ${share(GROWTH_RANGE[1])} a year for ${horizon} years reaches the price at the record's margin and capital needs` };
    if (growth === "below") return { text: `under ${share(GROWTH_RANGE[0])}`, title: "The cash and securities left after the debt cover the price by themselves" };
    if (growth === null) {
      return column.growthAddsValue === false
        ? { text: "—", tone: "none", title: "At this cost of capital a dollar of added sales takes more capital than it is worth: no growth fills the rest" }
        : { text: "—", tone: "none", title: `Not formed: ${view.recordWhy ?? "the record gives no drivers"}` };
    }
    return { text: fmtPct(growth, 1), tone: growth < 0 ? "loss" : undefined, title: `A year for ${horizon} years, before inflation, at the record's margin and capital needs; the profit then stays level for ever` };
  };
}

const GROUPS: Array<{ key: string; title: string | null; rows: Row[] }> = [
  {
    key: "rate", title: null,
    rows: [{
      key: "cost", label: "Cost of capital",
      about: "What the company's capital must earn: the equity at the 10-year Treasury yield plus the column's premium, the debt at its own interest rate after tax, weighted by the market value of the equity and the debt on the balance sheet (Rappaport and Mauboussin, Expectations Investing, tutorial 7)",
      cell: (column) => ({ text: rate(column.cost), title: `Equity at ${rate(column.costEquity)}` }),
    }],
  },
  {
    key: "split", title: "The price, split in two",
    rows: [
      {
        key: "steady", label: "Today's profit, held for ever",
        about: "The steady-state value as a share of the market value: the last four quarters' operating profit after tax divided by the cost of capital, plus the cash and securities the operations do not need, less debt (Mauboussin and Callahan, What Does a Price-Earnings Multiple Mean?, 2014)",
        cell: (column, view) => ({
          text: share(column.steadyShare), tone: column.steadyShare < 0 ? "loss" : undefined,
          title: `${money(column.steady)} against a market value of ${money(view.marketValue!)}${column.steadyShare < 0 ? ": the debt is more than the profit held for ever is worth" : ""}`,
        }),
      },
      {
        key: "steadyNormal", label: "The same at the record's median margin", part: true,
        about: "The same share with the last four quarters' sales earning the median operating margin of the record's years, which one year's charge or windfall does not move",
        cell: (column, view) => (column.steadyNormalShare === null
          ? { text: "—", tone: "none", title: "The statements do not reach three years back" }
          : { text: share(column.steadyNormalShare), tone: column.steadyNormalShare < 0 ? "loss" : undefined, title: `At a margin of ${rate(view.normalMargin!)}` }),
      },
      {
        key: "rest", label: "Value still to be created",
        about: "The rest of the market value: what the price pays for profit the company has not earned yet (the first row taken from 100%)",
        cell: (column) => (column.steadyShare >= 1
          ? { text: "none", title: "Today's profit, held for ever, is worth more than the price" }
          : { text: share(1 - column.steadyShare) }),
      },
    ],
  },
  {
    key: "fill", title: "What would fill the rest",
    rows: [
      {
        key: "years", label: "Years the record must go on",
        about: "The market-implied forecast period: how long the record's sales growth, operating margin and capital needs must hold, the profit then staying level for ever, for the value to reach the price (Expectations Investing, tutorial 8)",
        cell: yearsCell,
      },
      ...GROWTH_HORIZONS.map((horizon): Row => ({
        key: `growth${horizon}`, label: `Sales growth needed for ${horizon} years`,
        about: `The sales growth a year that, held for ${horizon} years at the last four quarters' margin and the record's capital needs, gives the market value; the profit then stays level for ever`,
        cell: growthCell(horizon),
      })),
    ],
  },
];

const TAX_FROM: Record<NonNullable<PricedInView["taxRateFrom"]>, string> = {
  record: "the book rate of the record's years together",
  year: "the book rate of the last four quarters",
  federal: "the federal rate standing in: the statements give no book rate between 0 and 100%",
};

/** How the figures were read, in the card's words. */
export function pricedInRecordText(view: PricedInView): string {
  const { record, claims, capital } = view, parts: string[] = [];
  const margin = view.operating! / view.sales!;
  parts.push(`Read at the four quarters to ${fmtDate(view.asOf!)} against a market value of ${money(view.marketValue!)}.`);
  parts.push(`Sales ${money(view.sales!)}; operating profit ${money(view.operating!)}, ${rate(margin)} of sales (${view.operatingFiled ? "the line the company files" : "pre-tax income plus interest expense: the company files no operating income line"}${view.normalMargin !== null ? `; the median of the record's years is ${rate(view.normalMargin)}` : ""}); tax rate ${rate(view.taxRate!)} (${TAX_FROM[view.taxRateFrom!]}).`);
  if (record) {
    const moved = record.growth === null ? "" : `: sales ${record.growth < 0 ? "fell" : "grew"} ${rate(Math.abs(record.growth))} a year`;
    // the second verb is said only where it differs: "took 35¢ ... and 12¢", "took 35¢ ... and freed 2¢"
    const working = record.workingRate === null ? "" : record.fixedRate !== null && record.fixedRate < 0 === record.workingRate < 0 ? cents(Math.abs(record.workingRate)) : took(record.workingRate);
    const capital = record.fixedRate !== null && record.workingRate !== null
      ? `, and each dollar of added sales ${took(record.fixedRate)} of fixed capital (capital spending${record.acquisitions ? " and acquisitions less disposals" : ""}, less depreciation and amortization) and ${working} of working capital`
      : "";
    parts.push(`The record is the ${record.years} years from ${fmtDate(record.from)}${moved}${capital}.`);
  }
  if (view.columns.some((column) => column.years?.kind === "never")) {
    parts.push("Where the table reads never, a dollar of added sales takes more capital than it is worth at that cost of capital: more years of the record add no value, and the price assumes a better business than the record shows.");
  }
  if (view.recordWhy) parts.push(`The years and the growth are not formed: ${view.recordWhy}.`);
  if (claims) {
    const debt = claims.debtNone ? "no borrowings on the balance sheet" : `debt ${money(claims.debt)}`;
    parts.push(`At ${fmtDate(claims.debtAt)}, ${debt}; cash and securities ${money(claims.cash)}, of which ${money(Math.min(claims.cash, claims.required))} (${share(REQUIRED_CASH)} of sales) is counted as needed by the operations.`);
  }
  if (capital) {
    parts.push(`The 10-year Treasury yield was ${fmtPct(capital.treasury, 2, false)} on ${fmtDate(capital.treasuryDate)}; the debt is priced at ${fmtPct(capital.costDebt, 2, false)} before tax (${capital.debtRateOwn ? "its own interest over its average debt" : "the Treasury yield, the least it can pay: the statements give no rate for it"}) and is ${share(capital.debtWeight)} of the capital at market value.`);
  }
  return parts.join(" ");
}

/** The sources' own figures for scale, in the card's words. */
function scaleText(view: PricedInView): string {
  const base = view.baseRate;
  const rates = base
    ? `Companies with sales of ${base.label} in 2015 dollars (this company: ${money(base.sales2015)}) grew their sales by a median of ${fmtNum(base.five[0], 1)}% a year over five years and ${fmtNum(base.ten[0], 1)}% over ten, after inflation, with standard deviations of ${fmtNum(base.five[1], 1)} and ${fmtNum(base.ten[1], 1)} points (The Base Rate Book, Credit Suisse 2016: the 1,000 largest global companies, 1950 to 2015); the growth in the table is before inflation. `
    : "";
  return `For scale, from the sources: ${rates}The period the market priced in averaged about 8 years for US stocks from 1976 to 2007, from about 5 in very competitive industries to 15 in stable ones (Olsen, cited by Mauboussin and Callahan, 2014).`;
}

export function CompanyPricedIn({ cik, sector, marketValue, distributed = null }: { cik: number; sector: string | null; marketValue: number | null; distributed?: DeskDistributed | null }) {
  const financial = sector !== null && ECONOMICS_FINANCIAL_SECTORS.has(sector);
  const query = trpc.desk.companyStatements.useQuery({ cik }, { enabled: cik > 0 && !financial, staleTime: 30 * 60_000 });
  const macro = trpc.dashboard.macro.useQuery(undefined, { enabled: !financial, staleTime: 10 * 60_000 });
  const view = useMemo(() => {
    if (!query.data || !macro.data) return null;
    const point = (id: string) => macro.data.find((row) => row.seriesId === id) ?? null;
    const treasury = point("DGS10"), cpi = point("CPIAUCSL");
    return pricedInView(query.data, { marketValue, treasury: treasury && treasury.value !== null ? { value: treasury.value, date: treasury.date } : null, cpi: cpi?.value ?? null, distributed });
  }, [query.data, macro.data, marketValue, distributed]);
  // banks, insurers and real estate trusts: the business economics card says why these measurements leave them out
  if (financial) return null;
  if (query.isLoading || macro.isLoading) return <Card className="desk-span-12" title={TITLE}><Shimmer height={260} /></Card>;
  // no statements, or none with a quarter: nothing to show
  if (!view || !query.data || query.data.quarters.length === 0) return null;
  if (view.why !== null) {
    return (
      <Card className="desk-span-12 desk-econ" title={TITLE}>
        <p className="desk-muted desk-econ-unread" data-priced-unread>Not read for this company: {view.why}.</p>
      </Card>
    );
  }

  const middle = view.columns[1], period = yearsCell(middle, view);
  return (
    <Card
      className="desk-span-12 desk-econ desk-priced"
      title={TITLE}
      subtitle="The market value split into today's profit held for ever and the value still to be created, and how long or how fast the company's own record must go on to fill the rest"
      action={(
        <span className="desk-econ-score" data-priced-score>
          At a {share(middle.premium)} equity premium, today's profit held for ever is <strong>{share(middle.steadyShare)}</strong> of the price
          {view.operating! <= 0 && middle.steadyNormalShare !== null && <> ({share(middle.steadyNormalShare)} at the record's median margin)</>}
          {middle.years !== null && <> · the record must go on: <strong>{period.text}</strong></>}
        </span>
      )}
    >
      <div className="desk-priced-body">
        <div className="desk-table-wrap">
          <table className="desk-table desk-econ-table">
            <thead>
              <tr>
                <th title="The return shareholders ask above the 10-year Treasury yield. The authors put it in the 4 to 6 percent range; every company is read at all three, as if it were as risky as the market">At an equity premium of</th>
                {view.columns.map((column) => <th key={column.premium} className="num">{share(column.premium)}</th>)}
              </tr>
            </thead>
            {GROUPS.map((group) => (
              <tbody key={group.key} data-priced-group={group.key}>
                {group.title && <tr className="desk-econ-group"><th colSpan={view.columns.length + 1} scope="colgroup">{group.title}</th></tr>}
                {group.rows.map((row) => (
                  <tr key={row.key} data-priced={row.key} className={row.part ? "desk-econ-part" : undefined}>
                    <th scope="row" title={row.about}>{row.label}</th>
                    {view.columns.map((column) => {
                      const cell = row.cell(column, view);
                      return <td key={column.premium} className={`num${cell.tone ? ` e-${cell.tone}` : ""}`} title={cell.title}>{cell.text}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        <div className="desk-priced-notes">
          <p className="desk-muted desk-econ-note" data-priced-record>{pricedInRecordText(view)}</p>
          <p className="desk-muted desk-econ-note" data-priced-scale>{scaleText(view)}</p>
          <p className="desk-muted desk-econ-note" data-priced-note>
            A description of the price, not a forecast and not a signal: the sources claim no return for these readings, and none has been tested here.
            Every company's equity is priced at the Treasury yield plus the column's premium, as if it were as risky as the market, so the readings do
            not tell a riskier business from a safer one. The operating profit is the last four quarters' with its charges; the authors add back the
            amortization of acquired intangibles, which the statements do not carry apart. Leases, pensions, preferred stock, employee options and
            outside shareholders' interests are not taken off the value.
          </p>
        </div>
      </div>
    </Card>
  );
}
