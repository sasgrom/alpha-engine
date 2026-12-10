import { useMemo } from "react";
import type { BondMeasure, DeskBonds } from "@contracts/desk-bonds";
import { trpc } from "@/providers/trpc";
import { SERIES_HUES } from "../charts/color";
import { CurveChart } from "../charts/CurveChart";
import { LinesChart } from "../charts/LinesChart";
import { Card, Kpi, Shimmer } from "../components";
import { useDesk, useDocumentTitle } from "../context";
import { DevNotes } from "../DevNotes";
import { fmtDate, fmtDateTime, fmtNum } from "../format";
import TreasuryAuctions from "./BondAuctions";
import BondCalculator from "./BondCalculator";
import "./Bonds.css";

const MINUS = "−";
const pct = (value: number | null | undefined, digits = 2) => (value == null ? "—" : `${fmtNum(value, digits)}%`);
/** A difference of two percents, or a change of one, in percentage points. */
export const pt = (value: number | null | undefined, digits = 2, signed = true) => (value == null ? "—" : `${signed && value > 0 ? "+" : value < 0 ? MINUS : signed ? "±" : ""}${fmtNum(Math.abs(value), digits)} pt`);
const usdBn = (value: number | null | undefined) => (value == null ? "—" : `${value < 0 ? MINUS : ""}$${fmtNum(Math.abs(value), 0)} bn`);

/** A measure's value in its own unit. */
export function level(measure: Pick<BondMeasure, "unit">, value: number | null | undefined): string {
  if (value == null) return "—";
  if (measure.unit === "pct") return pct(value);
  if (measure.unit === "points") return pt(value, 2, false);
  if (measure.unit === "usdBn") return usdBn(value);
  return `${fmtNum(value, 2)}×`;
}

/** The period a reading is for: a day, a month, a quarter or a fiscal year (FRED dates a fiscal year by a day in that year: its September 30 or its January 1). */
export function periodLabel(measure: Pick<BondMeasure, "frequency">, date: string | null | undefined): string {
  if (!date) return "—";
  if (measure.frequency === "monthly") return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
  if (measure.frequency === "quarterly") return `Q${Math.floor(Number(date.slice(5, 7)) / 3) + 1} ${date.slice(0, 4)}`;
  if (measure.frequency === "annual") return `FY ${date.slice(0, 4)}`;
  return fmtDate(date, "medium");
}

/** The change from a past reading to now, in points for percents and in the measure's unit otherwise. */
function change(measure: BondMeasure, past: BondMeasure["prior"]): string {
  if (!measure.now || !past) return "—";
  const delta = measure.now.value - past.value;
  if (measure.unit === "pct" || measure.unit === "points") return pt(delta);
  if (measure.unit === "usdBn") return `${delta > 0 ? "+" : delta < 0 ? MINUS : "±"}$${fmtNum(Math.abs(delta), 0)} bn`;
  return `${delta > 0 ? "+" : delta < 0 ? MINUS : "±"}${fmtNum(Math.abs(delta), 3)}`;
}

/** "above 62% of days since 2000"; a history that starts after January is named by its month ("since Dec 2023"). */
export function rankText(measure: BondMeasure): string | null {
  if (!measure.rank) return null;
  const unit = measure.frequency === "weekly" ? "weeks" : "days";
  const from = measure.rank.from.slice(5, 7) === "01" ? measure.rank.from.slice(0, 4) : new Date(`${measure.rank.from}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
  return `above ${Math.round(measure.rank.share * 100)}% of ${unit} since ${from}`;
}

const priorLabel = (measure: BondMeasure) => (measure.frequency === "daily" || measure.frequency === "weekly" ? "a month ago" : measure.frequency === "monthly" ? "the month before" : measure.frequency === "quarterly" ? "the quarter before" : "the year before");

/** A table of measures: market ones (daily, weekly) against a month and a year before and their own history; periodic ones against the period and the year before. */
function MeasureRows({ measures, rank = true }: { measures: BondMeasure[]; rank?: boolean }) {
  const market = measures.every((measure) => measure.frequency === "daily" || measure.frequency === "weekly");
  return (
    <div className="desk-table-wrap">
      <table className="desk-table tight">
        <thead>
          <tr>
            <th>Measure</th>
            <th className="num">Latest</th>
            <th>For</th>
            <th className="num">{market ? "Change, a month" : "Change on the period before"}</th>
            <th className="num">{market ? "Change, a year" : "Change on a year before"}</th>
            {rank && <th>Against its history</th>}
          </tr>
        </thead>
        <tbody>
          {measures.map((measure) => (
            <tr key={measure.id} data-bond-measure={measure.id} style={{ cursor: "default" }} title={measure.source}>
              <td className="desk-bonds-label">{measure.label}</td>
              <td className="num" style={{ fontWeight: 560 }}>{level(measure, measure.now?.value)}</td>
              <td className="desk-ink-2">{periodLabel(measure, measure.now?.date)}</td>
              <td className="num" title={measure.prior ? `${level(measure, measure.prior.value)} on ${periodLabel(measure, measure.prior.date)}` : undefined}>{change(measure, measure.prior)}</td>
              <td className="num" title={measure.yearAgo ? `${level(measure, measure.yearAgo.value)} on ${periodLabel(measure, measure.yearAgo.date)}` : undefined}>{change(measure, measure.yearAgo)}</td>
              {rank && <td className="desk-ink-2 desk-bonds-rank">{rankText(measure) ?? "—"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Bonds() {
  useDocumentTitle("Bonds");
  const { palette, theme } = useDesk();
  const hues = SERIES_HUES[theme.resolved];
  const bonds = trpc.desk.bonds.useQuery(undefined, { staleTime: 10 * 60_000, refetchOnWindowFocus: false });
  const data = bonds.data ?? null;
  const byId = useMemo(() => new Map((data?.measures ?? []).map((measure) => [measure.id, measure])), [data]);
  const get = (id: string) => byId.get(id) ?? null;
  const pick = (...ids: string[]) => ids.map(get).filter((measure): measure is BondMeasure => measure !== null);

  return (
    <div className="desk-bonds">
      <div className="desk-page-head">
        <div>
          <span className="desk-eyebrow">Treasury curve, real yields, mortgages, corporate credit, federal finances and auctions · FRED and Fiscal Data</span>
          <h1>Bonds</h1>
          <p className="desk-lede">Where yields stand against a month and a year ago and against their own history since 2000, what the market expects inflation to be, what borrowers pay over the Treasury, what the government owes and pays, and how its latest auctions went.</p>
        </div>
      </div>
      {bonds.isLoading ? (
        <Shimmer height={420} />
      ) : bonds.error ? (
        <div className="desk-empty" style={{ padding: 20 }}>{bonds.error.message}</div>
      ) : !data ? (
        <div className="desk-empty" style={{ padding: 20 }}>The bonds file has not been built yet (scripts/build-desk-bonds.mts).</div>
      ) : (
        <BondsBody data={data} get={get} pick={pick} palette={palette} hues={hues} />
      )}
      <DevNotes page="bonds" />
    </div>
  );
}

function BondsBody({ data, get, pick, palette, hues }: { data: DeskBonds; get: (id: string) => BondMeasure | null; pick: (...ids: string[]) => BondMeasure[]; palette: ReturnType<typeof useDesk>["palette"]; hues: readonly [string, string, string] }) {
  const tenYear = get("DGS10"), twoYear = get("DGS2"), slope = get("T10Y2Y"), real = get("DFII10"), highYield = get("BAMLH0A0HYM2");
  const slopeOf = (id: string) => data.slopes.find((entry) => entry.id === id) ?? null;
  const twoTen = slopeOf("T10Y2Y");
  const lines = data.curve.lines;
  const curveColors = [hues[0], hues[1], hues[2]];
  const kpi = (label: string, measure: BondMeasure | null, note?: string | null) => (
    <Kpi label={label} value={measure ? level(measure, measure.now?.value) : "—"} delta={measure?.prior ? `${change(measure, measure.prior)} in a month` : undefined} note={note ?? (measure ? `${periodLabel(measure, measure.now?.date)} · ${rankText(measure) ?? ""}` : undefined)} />
  );
  const runText = (entry: ReturnType<typeof slopeOf>) => (entry?.run ? `${entry.run.sign === "inverted" ? "Below zero" : "At or above zero"} since ${fmtDate(entry.run.from, "medium")} (${fmtNum(entry.run.sessions, 0)} days); below zero on ${Math.round(entry.invertedShare * 100)}% of the days since ${fmtDate(entry.from, "medium")}` : null);
  const series = (id: string, label: string, color: string, dashed = false) => ({ key: id, label, color, dashed, points: get(id)?.history ?? [] });
  const ratings = pick("BAMLC0A0CMEY", "BAMLC0A1CAAAEY", "BAMLC0A2CAAEY", "BAMLC0A3CAEY", "BAMLC0A4CBBBEY", "BAMLH0A0HYM2EY", "BAMLH0A1HYBBEY", "BAMLH0A2HYBEY", "BAMLH0A3HYCEY");
  const breakevens: Array<[string, BondMeasure | null, BondMeasure | null, BondMeasure | null]> = [
    ["5 years", get("DGS5") ?? null, get("DFII5"), get("T5YIE")],
    ["10 years", tenYear, real, get("T10YIE")],
    ["30 years", get("DGS30"), get("DFII30"), get("BE30")],
  ];
  const curveAt = (label: string, key: string) => {
    const line = lines.find((entry) => entry.label === label);
    const index = data.curve.tenors.findIndex((tenor) => tenor.key === key);
    return line && index >= 0 ? line.yields[index] : null;
  };
  const today = lines.find((line) => line.label === "today");

  return (
    <>
      <div className="desk-kpis">
        {kpi("10-year Treasury yield", tenYear)}
        {kpi("2-year Treasury yield", twoYear)}
        {kpi("10-year less 2-year", slope, runText(twoTen))}
        {kpi("10-year real yield (TIPS)", real)}
        {kpi("High-yield spread", highYield)}
      </div>
      <div className="desk-grid">
        <Card className="desk-span-8" title="Treasury yield curve" subtitle={`Constant-maturity yields, 1 month to 30 years, on ${today ? fmtDate(today.date, "medium") : "—"}, a month and a year before · FRED (Federal Reserve H.15)`}>
          <CurveChart tenors={data.curve.tenors.map((tenor) => tenor.key)} lines={lines.map((line, index) => ({ key: line.label, label: line.label === "today" ? "Latest" : line.label === "a month ago" ? "A month before" : "A year before", date: line.date, color: curveColors[index], dashed: index === 2, yields: line.yields }))} palette={palette} />
          <div className="desk-table-wrap" style={{ marginTop: 12 }}>
            <table className="desk-table tight" data-curve-table>
              <thead><tr><th />{data.curve.tenors.map((tenor) => <th key={tenor.key} className="num">{tenor.key}</th>)}</tr></thead>
              <tbody>
                {lines.map((line) => (
                  <tr key={line.label} style={{ cursor: "default" }}>
                    <td className="desk-ink-2">{fmtDate(line.date, "medium")}</td>
                    {line.yields.map((value, index) => <td key={index} className="num">{value === null ? "—" : fmtNum(value, 2)}</td>)}
                  </tr>
                ))}
                {lines.length === 3 && (["a month ago", "a year ago"] as const).map((label) => (
                  <tr key={label} style={{ cursor: "default" }}>
                    <td className="desk-ink-2">Change since {label === "a month ago" ? "a month" : "a year"} before</td>
                    {data.curve.tenors.map((tenor) => {
                      const now = curveAt("today", tenor.key), then = curveAt(label, tenor.key);
                      return <td key={tenor.key} className="num">{now === null || then === null ? "—" : pt(now - then)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="desk-span-4" title="Slope of the curve" subtitle="Long yield less short yield, percentage points, the last day of each week since 2000; weeks the 10-year less 3-month was below zero shaded">
          <LinesChart label="Slope of the Treasury curve since 2000" series={[series("T10Y2Y", "10-year less 2-year", hues[0]), series("T10Y3M", "10-year less 3-month", hues[1], true)]} format={(value) => pt(value)} axisFormat={(value) => fmtNum(value, value % 1 ? 1 : 0)} zero shade="T10Y3M" palette={palette} height={230} />
          <div className="desk-muted" style={{ fontSize: 12.5, marginTop: 10, display: "grid", gap: 4 }}>
            {data.slopes.map((entry) => <span key={entry.id} data-slope={entry.id}><b>{entry.id === "T10Y2Y" ? "10-year less 2-year" : "10-year less 3-month"}:</b> {runText(entry)}.</span>)}
          </div>
        </Card>

        <Card className="desk-span-6" title="Real yields and inflation expectations" subtitle="Treasury yields, inflation-protected (TIPS) yields above inflation, and the inflation rate at which the two earn the same">
          <div className="desk-table-wrap">
            <table className="desk-table tight" data-breakevens>
              <thead><tr><th>Maturity</th><th className="num">Treasury</th><th className="num">TIPS (real)</th><th className="num">Breakeven inflation</th><th className="num">A month before</th><th className="num">A year before</th></tr></thead>
              <tbody>
                {breakevens.map(([label, nominal, realYield, breakeven]) => (
                  <tr key={label} style={{ cursor: "default" }}>
                    <td>{label}</td>
                    <td className="num">{pct(nominal?.now?.value)}</td>
                    <td className="num">{pct(realYield?.now?.value)}</td>
                    <td className="num" style={{ fontWeight: 560 }} title={breakeven?.source}>{pct(breakeven?.now?.value)}</td>
                    <td className="num">{pct(breakeven?.prior?.value)}</td>
                    <td className="num">{pct(breakeven?.yearAgo?.value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <MeasureRows measures={pick("T5YIFR")} />
          <div style={{ marginTop: 12 }}>
            <LinesChart label="10-year TIPS yield and 10-year breakeven inflation since 2003" series={[series("DFII10", "10-year TIPS yield (real)", hues[0]), series("T10YIE", "10-year breakeven inflation", hues[1], true)]} format={(value) => pct(value)} axisFormat={(value) => `${fmtNum(value, value % 1 ? 1 : 0)}%`} zero palette={palette} height={200} />
          </div>
          <p className="desk-muted" style={{ fontSize: 12.5, margin: "10px 0 0" }}>
            A TIPS bond's principal rises with the consumer price index, so its yield is a return above inflation. Breakeven inflation is the Treasury yield less the TIPS yield of the same maturity (FRED's own series for 5 and 10 years; for 30 years computed here on the days both are published).
            It also carries the premiums for inflation risk and for the TIPS market's thinner trading, so it is the market's price of inflation, not a survey of what people expect.
          </p>
        </Card>

        <Card className="desk-span-6" title="Mortgages against the 10-year" subtitle="Freddie Mac's 30-year fixed rate (weekly survey) and its gap over the 10-year Treasury, percentage points, since 2000">
          <MeasureRows measures={pick("MORTGAGE30US", "MORTGAGE_GAP")} />
          <div style={{ marginTop: 12 }}>
            <LinesChart label="30-year mortgage rate less the 10-year Treasury yield since 2000" series={[series("MORTGAGE_GAP", "Mortgage rate less the 10-year", hues[0])]} format={(value) => pt(value, 2, false)} axisFormat={(value) => fmtNum(value, value % 1 ? 1 : 0)} palette={palette} height={200} />
          </div>
          <p className="desk-muted" style={{ fontSize: 12.5, margin: "10px 0 0" }}>
            The gap is the survey's rate less the 10-year Treasury's average over the seven days ending on the survey's date. It pays the lender for the borrower's right to repay early, for credit and for servicing; it widens when rates swing and lenders want more for that right.
          </p>
        </Card>

        <Card className="desk-span-12" title="Corporate credit" subtitle="What companies pay over the Treasury: Moody's seasoned Aaa and Baa yields since 2000, and ICE BofA's index spreads and yields by rating, which FRED holds from 11 December 2023 only">
          <div className="desk-grid" style={{ gap: 16 }}>
            <div className="desk-span-6">
              <LinesChart label="Moody's Aaa and Baa corporate yields less the 10-year Treasury since 2000" series={[series("BAA_SPREAD", "Baa less the 10-year", hues[0]), series("AAA_SPREAD", "Aaa less the 10-year", hues[1], true)]} format={(value) => pt(value, 2, false)} axisFormat={(value) => fmtNum(value, value % 1 ? 1 : 0)} palette={palette} height={230} />
              <MeasureRows measures={pick("AAA_SPREAD", "BAA_SPREAD", "BAMLC0A0CM", "BAMLH0A0HYM2")} />
            </div>
            <div className="desk-span-6">
              <div className="desk-table-wrap">
                <table className="desk-table tight" data-rating-yields>
                  <thead><tr><th>ICE BofA US corporate index</th><th className="num">Effective yield</th><th>For</th><th className="num">A month before</th><th className="num">A year before</th><th className="num">Over the 10-year</th></tr></thead>
                  <tbody>
                    {ratings.map((measure) => (
                      <tr key={measure.id} data-rating={measure.id} style={{ cursor: "default" }} title={measure.source}>
                        <td>{measure.label.replace(", effective yield", "")}</td>
                        <td className="num" style={{ fontWeight: 560 }}>{pct(measure.now?.value)}</td>
                        <td className="desk-ink-2">{fmtDate(measure.now?.date, "medium")}</td>
                        <td className="num">{pct(measure.prior?.value)}</td>
                        <td className="num">{pct(measure.yearAgo?.value)}</td>
                        <td className="num">{measure.now && tenYear?.now ? pt(measure.now.value - tenYear.now.value, 2) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="desk-muted" style={{ fontSize: 12.5, margin: "10px 0 0" }}>
                The effective yield is the index's yield to its bonds' maturities, allowing for their call options. "Over the 10-year" is that yield less the 10-year Treasury's latest yield; the index bonds' average maturity is not ten years, so it is a rough guide. The spreads (OAS) on the left are ICE's own, measured against Treasuries of each bond's maturity.
                Moody's indexes are seasoned bonds of about 20 to 30 years; their long record shows where today's spread stands in past cycles, which the ICE series on FRED no longer can.
              </p>
            </div>
          </div>
        </Card>

        <Card className="desk-span-12" title="Federal finances" subtitle="The deficit, the debt against the economy, and what the government pays in interest against what it spends on defense">
          <div className="desk-kpis">
            {(["DEFICIT_12M", "FYFSGDA188S", "GFDEGDQ188S", "FYGFGDQ188S", "INTEREST_VS_DEFENSE"] as const).map((id) => {
              const measure = get(id);
              const labels: Record<string, string> = { DEFICIT_12M: "Surplus or deficit, last 12 months", FYFSGDA188S: "Fiscal year's surplus or deficit, share of GDP", GFDEGDQ188S: "Federal debt, share of GDP", FYGFGDQ188S: "Debt held by the public, share of GDP", INTEREST_VS_DEFENSE: "Interest paid ÷ defense spending" };
              return <Kpi key={id} label={labels[id]} value={measure ? level(measure, measure.now?.value) : "—"} delta={measure?.prior ? `${change(measure, measure.prior)} on ${priorLabel(measure)}` : undefined} note={measure ? `${periodLabel(measure, measure.now?.date)}${measure.yearAgo && measure.frequency !== "annual" ? ` · a year before ${level(measure, measure.yearAgo.value)}` : ""}` : undefined} />;
            })}
          </div>
          <div className="desk-grid" style={{ gap: 16 }}>
            <div className="desk-span-6">
              <h3 className="desk-bonds-sub">Interest payments and defense spending, billions of dollars at a year's pace</h3>
              <LinesChart label="Federal interest payments and defense spending since 2000" series={[series("A091RC1Q027SBEA", "Interest payments", hues[0]), series("FDEFX", "Defense spending", hues[1], true)]} format={usdBn} axisFormat={(value) => fmtNum(value, 0)} palette={palette} height={210} />
            </div>
            <div className="desk-span-6">
              <h3 className="desk-bonds-sub">Federal debt, share of GDP</h3>
              <LinesChart label="Federal debt and debt held by the public as a share of GDP since 2000" series={[series("GFDEGDQ188S", "All federal debt", hues[0]), series("FYGFGDQ188S", "Held by the public", hues[1], true)]} format={(value) => pct(value, 1)} axisFormat={(value) => `${fmtNum(value, 0)}%`} palette={palette} height={210} />
            </div>
          </div>
          <MeasureRows measures={pick("DEFICIT_12M", "FYFSD", "FYOINT", "A091RC1Q027SBEA", "FDEFX")} rank={false} />
          <p className="desk-muted" style={{ fontSize: 12.5, margin: "10px 0 0" }}>
            The last twelve months' deficit adds the Monthly Treasury Statement's months; the fiscal year runs from October to September. All federal debt includes what the government owes its own trust funds (Social Security's among them); debt held by the public is what it owes everyone else, the Federal Reserve included.
            Interest payments and defense spending are the national accounts' quarterly figures at a year's pace (BEA), so they compare like with like; the fiscal year's interest outlays (Treasury) count interest a little differently.
          </p>
        </Card>

        <TreasuryAuctions palette={palette} hues={hues} />

        <BondCalculator tenYear={tenYear?.now?.value ?? null} />
      </div>
      <p className="desk-muted" style={{ fontSize: 12, margin: "14px 2px 0" }}>
        Rule bd1. Every figure is FRED's current value of its period, read from the local FRED archive ({data.archives.map((archive) => `${archive.manifest.replace("manifest-", "").replace(".json", "")} of ${fmtDateTime(archive.generatedAt)}`).join(", ")}); built {fmtDateTime(data.builtAt)}. Hover a row for its FRED series.
      </p>
    </>
  );
}
