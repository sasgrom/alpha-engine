/**
 * Turns one company's standard-fundamentals document (research standard, schema 2) into the compact statements file
 * the desk Company page reads. Pure: no file or database access here.
 *
 * Every figure is shown as the company first reported it, with the filing date and the XBRL tag it came from; when a
 * later filing printed a different figure for the same quarter, the latest one is carried beside it.
 *
 * Fiscal years and trailing years are built from four consecutive quarters, each figure as known when the last of
 * the four was first reported (the rule of the normalized panel, docs/engine/FUNDAMENTALS_NORMALIZATION.md):
 * flows are summed, weighted share counts averaged by days, per-share lines summed after every figure is moved to
 * the share basis of that last report. Share counts and per-share figures that are out of scale (a units slip in a
 * filing) are marked and enter none of these figures.
 */
import {
  DESK_COMPANY_SCHEMA_VERSION, DESK_DISTRIBUTION_FACTOR, type DeskCompanyActions, type DeskCompanyFilings, type DeskLatestFilings, type DeskCompanyGuidance, type DeskCompanyHolders, type DeskCompanyInsiders,
  type DeskCompanyStatements, type DeskScreenCompany,
  type DeskGuidanceChange, type DeskGuidanceMarket, type DeskGuidanceRecord, type DeskGuidanceMiss, type DeskGuidanceRead,
  type DeskInsiderCompanyNet, type DeskInsiderMarket, type DeskInsiderPerson, type DeskInsiderPersonCompany, type DeskInsiderMarketTrade, type DeskInsiderWindow,
  DESK_GUIDANCE_METRICS, type DeskGuidanceMetric, type DeskGuidancePeriod, type DeskGuidanceUpdate,
  type DeskStatementCell, type DeskStatementKind, type DeskStatementName, type DeskStatementQuarter, type DeskStatementRow, type DeskStatementSum,
  type DeskStatementSumRow, type DeskStatementYear,
} from "../../contracts/desk-company";
import { namedEarlierRange, repeatsRange, sameFigure } from "./guidance-earlier";

export interface StandardField { code: string; statement: string; kind: string; meaning: string; unit?: string }
export interface StandardQuarter { end: string; start?: string; fy?: number | null; fq?: number | null; filed?: string | null; form?: string | null }
/** [filing date, value, index into `sources`] */
export type StandardVersion = [string, number, number?];
export interface StandardCompanyDoc {
  schemaVersion: number;
  cik: number;
  ticker: string;
  name: string;
  quarters: StandardQuarter[];
  sources: string[];
  fields: Record<string, Array<[number, StandardVersion[]]>>;
  /** Each 10-K and 10-Q read for the borrowings its balance sheet prints (the standard's statement-line rule for debt). */
  faceBorrowings?: StandardFaceBorrowings[];
}

/**
 * One filing's balance sheet read for borrowings (only the fields used here). `status`: "read" (the lines were added),
 * "no line" (the statement prints none) or why the reading was refused; `offStatement`: how many borrowings tags the
 * filing reports with an amount outside the lines read (its notes), absent when that is not known; `withheld`: the debt
 * fields of a filing not in SEC's data sets yet that wait for its statement (the tags did not give the last statement's
 * figure for them).
 */
export interface StandardFaceBorrowings {
  end: string;
  filed: string;
  status: string;
  offStatement?: number;
  withheld?: string[];
}

const STATEMENTS: DeskStatementName[] = ["income", "balance", "cashflow"];
const KINDS: DeskStatementKind[] = ["flow", "instant", "shares", "perShare"];
const OWN_FORMS = new Set(["10-Q", "10-K", "10-QT", "10-KT", "10-Q/A", "10-K/A"]);

/**
 * "t:Revenues" -> "Revenues"; "y:Tag" (differenced from year-to-date figures) and "x:Tag" (scope rule) -> "Tag";
 * "d0:opex" and other derivations -> "derived". Debt added from the borrowings lines a balance sheet prints keeps its
 * name: "t:face:Borrowings" -> "face:Borrowings" (also face:BorrowingsCurrent, face:BorrowingsNoncurrent).
 * "d0:ebt" -> "tie:ebt": not a computed figure but the company's own pre-tax figure filed under another tag, read
 * where it less tax expense gives the period's income after tax (docs/engine/STANDARD_FUNDAMENTALS.md section 13).
 */
export function sourceLabel(source: string | undefined): string {
  if (!source) return "derived";
  if (source === "d0:ebt") return "tie:ebt";
  const [prefix, name] = source.includes(":") ? [source.slice(0, source.indexOf(":")), source.slice(source.indexOf(":") + 1)] : ["", source];
  return (prefix === "t" || prefix === "y" || prefix === "x") && name ? name : "derived";
}

const DAY = 86_400_000;
const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / DAY;
type OwnQuarter = { q: StandardQuarter; index: number };

const filedVersions = (versions: StandardVersion[] | undefined) =>
  (versions ?? []).filter((v) => typeof v[0] === "string" && Number.isFinite(v[1])).sort((a, b) => a[0].localeCompare(b[0]));

/** How a line's figures move with the share basis: a count grows with a split, a per-share figure shrinks. */
type ShareUnit = "count" | "perShare" | null;
const shareUnit = (field: StandardField): ShareUnit => (field.unit === "shares" || field.kind === "shares" ? "count" : field.unit === "USD/shares" || field.kind === "perShare" ? "perShare" : null);
interface ShareBases { at: (date: string) => number | null; today: number | null }

function cell(versions: StandardVersion[], sources: string[], unit: ShareUnit = null, bases?: ShareBases): DeskStatementCell | null {
  const filed = filedVersions(versions);
  if (!filed.length) return null;
  const first = filed[0], last = filed[filed.length - 1];
  const out: DeskStatementCell = { value: first[1], filed: first[0], source: sourceLabel(typeof first[2] === "number" ? sources[first[2]] : undefined) };
  let same = last[1] === first[1];
  if (unit && bases) {
    const from = bases.at(first[0]), to = bases.at(last[0]);
    // a later filing that only restates the figure for a split has not changed it
    if (!same && from !== null && to !== null && from !== to && first[1] !== 0) {
      const moved = unit === "count" ? (last[1] * from) / to : (last[1] * to) / from;
      same = Math.abs(moved / first[1] - 1) < 0.01;
    }
    if (bases.today !== null && from !== null && from !== bases.today) out.factor = bases.today / from;
  }
  if (!same) out.restated = { value: last[1], filed: last[0] };
  return out;
}

// --- share basis -------------------------------------------------------------------------------------------------------

/** A split from the standard prices: 4 is four shares for one, below 1 a reverse split. */
export interface StandardSplit { date: string; ratio: number }

/** A filing made up to this many days before a split takes effect may already show it (declared before, effective after). */
const SLIP_DAYS = 60;

/**
 * The share basis each of the company's own reports stands on: the product of the ratios of the splits it shows.
 * A report filed on or after a split's first day shows it. One filed up to 60 days before may show it too; its share
 * count settles that (it jumps by the ratio against the quarter before, or it does not). Null where that cannot be told.
 *
 * `shares` holds each quarter's weighted share count as that quarter's own report gave it (null when it gave none).
 */
export function shareBasis(own: Array<{ filed: string | null }>, shares: Array<number | null>, splits: StandardSplit[]): Array<number | null> {
  return own.map((quarter, i) => {
    if (!quarter.filed) return null;
    let basis = 1;
    for (const split of splits) {
      if (!(split.ratio > 0) || split.ratio === 1) continue;
      if (quarter.filed >= split.date) basis *= split.ratio;
      else if (daysApart(quarter.filed, split.date) <= SLIP_DAYS) {
        const now = shares[i], before = i > 0 ? shares[i - 1] : null;
        const expected = Math.abs(Math.log(split.ratio));
        if (!now || !before || now <= 0 || before <= 0 || expected < Math.log(1.1)) return null;
        const jump = Math.log(now / before) * Math.sign(Math.log(split.ratio));
        // in logs: within a quarter of the split's size of it, the count shows the split; within a quarter of no change, it does not
        if (Math.abs(jump - expected) < expected / 4) basis *= split.ratio;
        else if (Math.abs(jump) >= expected / 4) return null;
      }
    }
    return basis;
  });
}

// --- out-of-scale share counts and per-share figures ---------------------------------------------------------------------

/** Lines checked for scale: share counts, earnings per share, and net income to common stockholders. */
export const SCALE_CODES = ["sharesBasic", "shareswa", "shareswaDil", "eps", "epsDil", "netIncComStock"] as const;
export type ScaleCode = (typeof SCALE_CODES)[number];

/** One quarter's figures as its first report gave them; `basis` is that report's share basis. */
export interface ScaleQuarter {
  sharesBasic: number | null;
  shareswa: number | null;
  shareswaDil: number | null;
  /** Earnings per share; `Filed` is false for a figure the standard derived (net income / shares), which proves nothing about the shares. */
  eps: number | null;
  epsFiled: boolean;
  epsDil: number | null;
  epsDilFiled: boolean;
  /** Net income to common stockholders (else net income). */
  income: number | null;
  /** Net income, when the quarter has both lines: a per-share figure is then marked only when out of scale against each. */
  netIncome?: number | null;
  basis: number | null;
}

/** Two share estimates this close agree; a figure this far from the agreed count is a units slip, not a change. */
const SCALE_AGREE = 3, SCALE_OFF = 30;
const within = (a: number, b: number, factor: number) => a > 0 && b > 0 && a / b <= factor && b / a <= factor;
const median = (values: number[]) => { const s = [...values].sort((a, b) => a - b); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };

/**
 * Filings sometimes give a share count in thousands or millions, or a per-share figure in the wrong unit, and a figure
 * derived from such a count is wrong with it. Three estimates of the share count are set against each other per
 * quarter: the balance-sheet count, the weighted average, and net income / filed earnings per share. Two that agree
 * (within 3 times) give the quarter's count; a quarter without two takes the median of its nearest settled neighbours
 * (four each side, moved to its share basis). A share count 30 times or more off that count is marked, and so is an
 * earnings-per-share figure 30 times or more off net income / that count (off both net income lines when the quarter
 * has both: Everest's net income to common of the fourth quarter of 2020 was $1.7 million against $63.6 million of net
 * income, and its $1.59 a share was right).
 *
 * Net income to common stockholders below a thousand dollars while net income is a million or more is a per-share
 * figure filed as income (Corteva gave its earnings per share under that tag in 2019-2023, Nutanix once in 2022); it
 * is marked, with a per-share figure the standard derived from it. A diluted figure between minus and plus an
 * in-scale, positive basic figure is no units slip: dilution can take a gain out (TeraWulf's third quarter of 2026,
 * $1.42 basic and -$0.03 diluted).
 */
export function scaleSuspects(quarters: ScaleQuarter[]): Array<Set<ScaleCode>> {
  const positive = (value: number | null): number | null => (value !== null && value > 0 ? value : null);
  const implied = (income: number | null, eps: number | null, filed: boolean): number | null =>
    filed && income !== null && eps !== null && Math.abs(eps) >= 0.05 && income / eps > 0 ? income / eps : null;
  // net income to common that is a per-share figure filed as income
  const commonOff = quarters.map((quarter) => quarter.income !== null && quarter.netIncome != null && Math.abs(quarter.income) < 1000 && Math.abs(quarter.netIncome) >= 1e6);
  const incomes = quarters.map((quarter, k) => [commonOff[k] ? null : quarter.income, quarter.netIncome ?? null].filter((value): value is number => value !== null));
  const agreed: Array<number | null> = quarters.map((quarter, k) => {
    const income = incomes[k][0] ?? null;
    const basic = positive(quarter.sharesBasic);
    const weightedAll = [positive(quarter.shareswa), positive(quarter.shareswaDil)].filter((value): value is number => value !== null);
    const weighted = weightedAll.length === 2 ? (within(weightedAll[0], weightedAll[1], SCALE_AGREE) ? Math.sqrt(weightedAll[0] * weightedAll[1]) : null) : weightedAll[0] ?? null;
    const impliedAll = [implied(income, quarter.eps, quarter.epsFiled), implied(income, quarter.epsDil, quarter.epsDilFiled)].filter((value): value is number => value !== null);
    const fromEps = impliedAll.length === 2 ? (within(impliedAll[0], impliedAll[1], SCALE_AGREE) ? Math.sqrt(impliedAll[0] * impliedAll[1]) : null) : impliedAll[0] ?? null;
    for (const [a, b] of [[weighted, fromEps], [basic, fromEps], [basic, weighted]]) {
      if (a !== null && b !== null && within(a, b, SCALE_AGREE)) return Math.sqrt(a * b);
    }
    return null;
  });
  const count = quarters.map((quarter, k) => {
    if (agreed[k] !== null) return agreed[k];
    if (quarter.basis === null) return null;
    const near: number[] = [];
    for (const step of [-1, 1]) {
      let taken = 0;
      for (let j = k + step; j >= 0 && j < quarters.length && taken < 4; j += step) {
        const other = quarters[j].basis;
        if (agreed[j] === null || other === null) continue;
        near.push((agreed[j]! * quarter.basis) / other);
        taken++;
      }
    }
    return near.length ? median(near) : null;
  });
  return quarters.map((quarter, k) => {
    const out = new Set<ScaleCode>();
    const shares = count[k];
    for (const code of ["sharesBasic", "shareswa", "shareswaDil"] as const) {
      const value = quarter[code];
      if (value === null) continue;
      if (value <= 0 || (shares !== null && !within(value, shares, SCALE_OFF))) out.add(code);
    }
    if (shares !== null && incomes[k].length) {
      for (const code of ["eps", "epsDil"] as const) {
        const value = quarter[code];
        if (value === null) continue;
        const size = Math.abs(value);
        const off = incomes[k].every((income) => {
          const expected = Math.abs(income / shares);
          // below ten cents either way the comparison is rounding noise; a filed zero counts from fifty cents
          return Math.max(size, expected) >= (size === 0 ? 0.5 : 0.1) && (size === 0 || expected === 0 || !within(size, expected, SCALE_OFF));
        });
        if (off) out.add(code);
      }
    }
    if (commonOff[k]) {
      out.add("netIncComStock");
      if (quarter.eps !== null && !quarter.epsFiled) out.add("eps");
      if (quarter.epsDil !== null && !quarter.epsDilFiled) out.add("epsDil");
    }
    if (out.has("epsDil") && !out.has("eps") && quarter.epsDilFiled && quarter.eps !== null && quarter.eps > 0 && quarter.epsDil !== null && Math.abs(quarter.epsDil) <= quarter.eps) out.delete("epsDil");
    return out;
  });
}

/** The powers of ten a units slip takes: share counts given in thousands, millions or billions, or the reverse; per-share figures a hundred, a thousand or a million times off. */
const COUNT_POWERS = [3, 6, 9, -3, -6, -9], PER_SHARE_POWERS = [2, 3, 6, -2, -3, -6];

/** A range a figure is known to lie in: from its quarter's other figures, its neighbours on the same line, or a later filing of the same figure. */
export interface ScaleRange { low: number; high: number }

/**
 * The power of ten that brings a figure marked out of scale into a range its quarter's own figures give, when exactly
 * one power does; null otherwise. A count of 1, 10, 100 or 1,000 shares is never repaired: it is a real count, of a
 * company wholly owned by a parent or of a shell before a spin-off, merger or listing (Viatris' 100 shares before the
 * Upjohn spin-off, Smithfield's 1,000 under WH Group), and a round count matched to a round count proves nothing.
 */
export function unitsSlip(value: number, ranges: ScaleRange[], unit: "count" | "perShare"): number | null {
  if (!Number.isFinite(value) || value === 0 || !ranges.length) return null;
  if (unit === "count" && [1, 10, 100, 1000].includes(value)) return null;
  const found = new Set<number>();
  for (const power of unit === "count" ? COUNT_POWERS : PER_SHARE_POWERS) {
    const moved = value * 10 ** power;
    if (ranges.some((range) => moved >= range.low && moved <= range.high)) found.add(power);
  }
  return found.size === 1 ? [...found][0] : null;
}

/** A figure moved by a power of ten, without the binary dust of the multiplication. */
export const rescaled = (value: number, power: number): number => Number((value * 10 ** power).toPrecision(12));

// --- fiscal years and trailing years ------------------------------------------------------------------------------------

/** The four consecutive quarters ending at `at`, when they follow each other and span a year (350 to 380 days). */
function fourQuarters(own: OwnQuarter[], at: number): OwnQuarter[] | null {
  if (at < 3) return null;
  const four = own.slice(at - 3, at + 1);
  if (four.some((item) => !item.q.start)) return null;
  for (let k = 1; k < 4; k++) {
    if (Math.abs((Date.parse(four[k].q.start!) - Date.parse(four[k - 1].q.end)) / DAY - 1) > 7) return null;
  }
  const span = daysApart(four[0].q.start!, four[3].q.end);
  return span >= 350 && span <= 380 ? four : null;
}

/**
 * One line over four quarters. `asOf` is the filing date of the last quarter's own report: each quarter's figure is
 * the latest version filed by then. When one of the four was first filed later (the annual report restated the year
 * on a new basis, and the fourth quarter on that basis came with a later filing), all four are taken as known on the
 * day the last of them was first filed, so that one sum never mixes two bases; `filed` then carries that day.
 * `basisAt` gives the share basis of a filing date; it is used for share counts and per-share lines only.
 */
export function sumFourQuarters(params: {
  kind: DeskStatementKind;
  versions: Array<StandardVersion[] | undefined>;
  days: number[];
  asOf: string;
  basisAt: (date: string) => number | null;
  /** Today's share basis, to say how far the figure's own basis is from it. */
  today?: number | null;
}): DeskStatementSum | null {
  const { kind, days, basisAt } = params;
  if (kind === "instant") return null;
  const lists = params.versions.map((versions) => filedVersions(versions));
  if (lists.some((list) => !list.length)) return null;
  const asOf = lists.reduce((latest, list) => (list[0][0] > latest ? list[0][0] : latest), params.asOf);
  const target = kind === "flow" ? 1 : basisAt(asOf);
  if (target === null) return null;
  const totalDays = days.reduce((sum, value) => sum + value, 0);
  // a figure moved from its own filing's share basis to the basis of `asOf`
  const moved = (version: StandardVersion): number | null => {
    if (kind === "flow") return version[1];
    const from = basisAt(version[0]);
    if (from === null) return null;
    return kind === "shares" ? (version[1] * target) / from : (version[1] * from) / target;
  };
  let known = 0, latest: number | null = 0;
  const counts: number[] = [];
  for (let k = 0; k < 4; k++) {
    const all = lists[k];
    const value = moved([...all].reverse().find((version) => version[0] <= asOf)!);
    if (value === null) return null;
    const weight = kind === "shares" ? days[k] / totalDays : 1;
    known += value * weight;
    counts.push(value);
    const last = moved(all[all.length - 1]);
    latest = latest === null || last === null ? null : latest + last * weight;
  }
  // four share counts of one year on one basis stay within three times of each other; if not, one of them is not a count
  if (kind === "shares" && !(Math.min(...counts) > 0 && Math.max(...counts) / Math.min(...counts) <= SCALE_AGREE)) return null;
  const round = (value: number) => (kind === "flow" ? value : kind === "shares" ? Math.round(value) : Math.round(value * 1e6) / 1e6);
  const out: DeskStatementSum = { value: round(known) };
  if (latest !== null && Math.abs(round(latest) - out.value) > Math.abs(out.value) * 1e-9) out.restated = round(latest);
  if (asOf > params.asOf) out.filed = asOf;
  if (kind !== "flow" && params.today != null && params.today !== target) out.factor = params.today / target;
  return out;
}

/**
 * Earnings per share of four quarters: net income to common stockholders / the average share count, which is how the
 * annual report forms it (checked against the filed annual figures; a sum of four quarters' figures is further off).
 */
function perShareRatio(income: DeskStatementSum | null | undefined, shares: DeskStatementSum | null | undefined): DeskStatementSum | null {
  if (!income || !shares || !(shares.value > 0)) return null;
  const round = (value: number) => Math.round(value * 1e6) / 1e6;
  const out: DeskStatementSum = { value: round(income.value / shares.value), ratio: true };
  const latest = round((income.restated ?? income.value) / (shares.restated ?? shares.value));
  if (latest !== out.value) out.restated = latest;
  const filed = [income.filed, shares.filed].filter((date): date is string => !!date).sort().at(-1);
  if (filed) out.filed = filed;
  if (shares.factor !== undefined) out.factor = shares.factor;
  return out;
}

/**
 * The standard adds total debt from its two parts and counts a missing part as nothing. A quarter whose total it
 * derived with no debt due after a year read is the debt due within a year alone: right for a company with no
 * long-term debt, far off for one that files it under a tag the standard does not read (Air Products: $1.0B against
 * the $17.8B it filed). The two cannot be told apart from the tags, so such a total is marked partial, unless the
 * balance sheet of the cell's filing was read line by line (`statementRead`): it then prints no borrowings line beyond
 * the ones added, and the total stands.
 */
export function markPartialDebt(balance: DeskStatementRow[], statementRead: (column: number, filed: string) => boolean = () => false): void {
  const total = balance.find((row) => row.code === "debt");
  if (!total) return;
  const longTerm = balance.find((row) => row.code === "debtNonCurrent");
  total.cells.forEach((cell, column) => {
    if (cell && cell.source === "derived" && !longTerm?.cells[column] && !statementRead(column, cell.filed)) cell.partial = true;
  });
}

/**
 * The quarters with no debt in the standard whose balance sheet was read and prints no borrowings line, in a filing
 * that reports no borrowings amount in its notes either. The standard writes no zero for them (an absent line is not
 * a figure); the desk names them, and the Business economics card counts no debt there.
 */
export function quartersWithoutBorrowings(quarters: Array<{ end: string; filed: string | null }>, balance: DeskStatementRow[], face: StandardFaceBorrowings[]): string[] {
  const debt = balance.find((row) => row.code === "debt");
  return quarters.filter((quarter, column) => !debt?.cells[column] && faceOf(face, quarter.end, quarter.filed)?.status === "no line"
    && faceOf(face, quarter.end, quarter.filed)?.offStatement === 0).map((quarter) => quarter.end);
}

/**
 * The quarters with no debt in the standard because the figure waits: the quarter's filing is not in SEC's data sets
 * yet, its borrowings lines could not be read by the lines of the statement before, and the tags did not give that
 * statement's total. The figure arrives with the data set that holds the filing.
 */
export function quartersAwaitingDebt(quarters: Array<{ end: string; filed: string | null }>, balance: DeskStatementRow[], face: StandardFaceBorrowings[]): string[] {
  const debt = balance.find((row) => row.code === "debt");
  return quarters.filter((quarter, column) => !debt?.cells[column] && faceOf(face, quarter.end, quarter.filed)?.withheld?.includes("debt")).map((quarter) => quarter.end);
}

/** The reading of the filing of `filed` for the balance sheet at `end` (the filings' own dates may be days apart). */
function faceOf(face: StandardFaceBorrowings[], end: string, filed: string | null): StandardFaceBorrowings | null {
  return face.find((entry) => entry.filed === filed && daysApart(entry.end, end) <= 5) ?? null;
}

export function buildDeskCompanyStatements(params: {
  doc: StandardCompanyDoc;
  fields: StandardField[];
  standard: string;
  standardGeneratedAt: string;
  builtAt: string;
  /** How many of the newest quarters to keep. */
  quarters?: number;
  /**
   * The company's splits from the standard prices, for the share basis of fiscal-year and trailing-year figures.
   * Null when they are not known (no standard price file): share counts and per-share lines then get no such figures.
   */
  splits?: StandardSplit[] | null;
}): DeskCompanyStatements {
  const { doc, fields, standard, standardGeneratedAt, builtAt } = params;
  const keep = params.quarters ?? 40;
  if (doc.schemaVersion !== 2) throw new Error(`Standard fundamentals schema ${String(doc.schemaVersion)} is not the expected 2 (company ${doc.cik})`);
  // The newest quarters that the company itself reported (comparison-only quarters at the start of a history are left out).
  const own: OwnQuarter[] = doc.quarters.map((q, index) => ({ q, index })).filter(({ q }) => q.form != null && OWN_FORMS.has(q.form));
  const from = Math.max(0, own.length - keep);
  const chosen = own.slice(from);
  const position = new Map(chosen.map(({ index }, column) => [index, column]));
  const quarters: DeskStatementQuarter[] = chosen.map(({ q }) => ({ end: q.end, fy: q.fy ?? null, fq: q.fq ?? null, form: q.form ?? null, filed: q.filed ?? null }));
  const rawVersionsOf = (code: string) => new Map((doc.fields[code] ?? []).map(([quarterIndex, versions]) => [quarterIndex, versions]));
  // units slips repaired below: line -> quarter index -> power of ten. Every version that is the first report's figure
  // (on its own share basis: a later filing gave the same slip after a split) is moved with it.
  const slips = new Map<string, Map<number, number>>();
  const versionsOf = (code: string) => {
    const map = rawVersionsOf(code);
    const unit = code === "eps" || code === "epsDil" ? "perShare" : "count";
    for (const [index, power] of slips.get(code) ?? []) {
      const list = map.get(index), first = filedVersions(list)[0];
      if (!list || !first) continue;
      const same = (version: StandardVersion) => version[1] === first[1] || Math.abs(onBasisOf(version[1], version[0], first[0], unit) / first[1] - 1) < 0.02;
      map.set(index, list.map((version): StandardVersion => (same(version) ? [version[0], rescaled(version[1], power), version[2]] : version)));
    }
    return map;
  };

  // The share basis of every own report, from the splits and the weighted share count each report itself gave.
  const weighted = [versionsOf("shareswaDil"), versionsOf("shareswa")];
  const ownShares = own.map(({ q, index }) => {
    for (const versions of weighted) {
      const first = filedVersions(versions.get(index))[0];
      if (first && q.filed && first[0] <= q.filed) return first[1];
    }
    return null;
  });
  const splits = [...(params.splits ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const basis = shareBasis(own.map(({ q }) => ({ filed: q.filed ?? null })), ownShares, splits);
  const filings = own.map(({ q }, i) => ({ filed: q.filed ?? "", basis: basis[i] })).filter((item) => item.filed).sort((a, b) => a.filed.localeCompare(b.filed));
  const basisAt = (date: string): number | null => {
    if (params.splits === null) return null;
    if (!splits.length) return 1;
    let found: number | null = null;
    for (const filing of filings) {
      if (filing.filed > date) break;
      found = filing.basis;
    }
    return found;
  };
  // today's basis: every split of the standard prices applied
  const today = params.splits === null ? null : splits.reduce((product, split) => (split.ratio > 0 ? product * split.ratio : product), 1);
  const bases: ShareBases = { at: basisAt, today };

  // Share counts and per-share figures out of scale, per own quarter (first reports). A units slip that the quarter's
  // own figures, the line's neighbours or a later filing of the same figure settle is repaired, share counts first and
  // per-share figures against the repaired counts; the rest are marked.
  const tagged = (version: StandardVersion | null) => version !== null && typeof version[2] === "number" && sourceLabel(doc.sources[version[2]]) !== "derived";
  const firstsNow = () => {
    const firstOf = (code: string) => { const map = versionsOf(code); return (index: number) => filedVersions(map.get(index))[0] ?? null; };
    return { sharesBasic: firstOf("sharesBasic"), shareswa: firstOf("shareswa"), shareswaDil: firstOf("shareswaDil"), eps: firstOf("eps"), epsDil: firstOf("epsDil"), common: firstOf("netIncComStock"), net: firstOf("netinc") };
  };
  const scaleCheck = (firsts: ReturnType<typeof firstsNow>) => scaleSuspects(own.map(({ index }, i) => ({
    sharesBasic: firsts.sharesBasic(index)?.[1] ?? null, shareswa: firsts.shareswa(index)?.[1] ?? null, shareswaDil: firsts.shareswaDil(index)?.[1] ?? null,
    eps: firsts.eps(index)?.[1] ?? null, epsFiled: tagged(firsts.eps(index)), epsDil: firsts.epsDil(index)?.[1] ?? null, epsDilFiled: tagged(firsts.epsDil(index)),
    income: (firsts.common(index) ?? firsts.net(index))?.[1] ?? null, netIncome: firsts.common(index) ? firsts.net(index)?.[1] ?? null : null,
    basis: params.splits === null ? null : basis[i],
  })));
  const raw = firstsNow();
  const marked = scaleCheck(raw);
  // a figure filed on one day, on the share basis of a filing of another day (unmoved where a basis is not known)
  const onBasisOf = (value: number, filed: string, of: string, unit: "count" | "perShare") => {
    const a = basisAt(filed), b = basisAt(of);
    return a === null || b === null || a === b ? value : unit === "count" ? (value * b) / a : (value * a) / b;
  };
  const around = (value: number, share: number): ScaleRange => ({ low: Math.min(value * (1 - share), value * (1 + share)), high: Math.max(value * (1 - share), value * (1 + share)) });
  const latestOf = (code: string, index: number) => filedVersions(rawVersionsOf(code).get(index)).at(-1) ?? null;
  const repair = (code: ScaleCode, unit: "count" | "perShare", ranges: (i: number, index: number, first: StandardVersion) => ScaleRange[]) => {
    own.forEach(({ index }, i) => {
      if (!marked[i].has(code)) return;
      const first = raw[code as keyof typeof raw](index);
      if (!first) return;
      const power = unitsSlip(first[1], ranges(i, index, first), unit);
      if (power === null) return;
      if (!slips.has(code)) slips.set(code, new Map());
      slips.get(code)!.set(index, power);
    });
  };
  const COUNT_CODES = ["sharesBasic", "shareswa", "shareswaDil"] as const;
  for (const code of COUNT_CODES) {
    repair(code, "count", (i, index, first) => {
      const ranges: ScaleRange[] = [];
      const later = latestOf(code, index);
      if (later && later[0] > first[0] && later[1] > 0) ranges.push(around(onBasisOf(later[1], later[0], first[0], "count"), 0.02));
      // the quarter's other share counts
      for (const other of COUNT_CODES) {
        const version = other === code || marked[i].has(other) ? null : raw[other](index);
        if (version && version[1] > 0) ranges.push(around(onBasisOf(version[1], version[0], first[0], "count"), 0.03));
      }
      // net income / filed earnings per share, within the rounding of a figure filed to the cent
      for (const perShare of ["eps", "epsDil"] as const) {
        const eps = marked[i].has(perShare) ? null : raw[perShare](index);
        if (!eps || !tagged(eps) || Math.abs(eps[1]) < 0.05) continue;
        for (const income of [marked[i].has("netIncComStock") ? null : raw.common(index), raw.net(index)]) {
          if (!income || income[1] / eps[1] <= 0) continue;
          const size = Math.abs(eps[1]);
          ranges.push({ low: (Math.abs(income[1]) / (size + 0.005)) * 0.98, high: (Math.abs(income[1]) / (size - 0.005)) * 1.02 });
        }
      }
      // the same line's nearest settled quarters before and after
      for (const step of [-1, 1]) {
        for (let j = i + step; j >= 0 && j < own.length; j += step) {
          const version = raw[code](own[j].index);
          if (!version) continue;
          if (!marked[j].has(code) && version[1] > 0) ranges.push(around(onBasisOf(version[1], version[0], first[0], "count"), 0.03));
          break;
        }
      }
      return ranges;
    });
  }
  const counted = firstsNow();
  for (const [code, countCodes] of [["eps", ["shareswa"]], ["epsDil", ["shareswaDil", "shareswa"]]] as const) {
    repair(code, "perShare", (i, index, first) => {
      const ranges: ScaleRange[] = [];
      const later = latestOf(code, index);
      if (later && later[0] > first[0]) { const value = onBasisOf(later[1], later[0], first[0], "perShare"); ranges.push({ low: value - 0.005, high: value + 0.005 }); }
      // net income / the quarter's share count (repaired), within a cent's rounding and three per cent of dilution
      for (const countCode of countCodes) {
        const shares = marked[i].has(countCode) && !slips.get(countCode)?.has(index) ? null : counted[countCode](index);
        if (!shares || !(shares[1] > 0)) continue;
        for (const income of [marked[i].has("netIncComStock") ? null : raw.common(index), raw.net(index)]) {
          if (!income) continue;
          const value = income[1] / onBasisOf(shares[1], shares[0], first[0], "count");
          if (Math.abs(value) >= 0.05) ranges.push({ low: value - 0.005 - 0.03 * Math.abs(value), high: value + 0.005 + 0.03 * Math.abs(value) });
        }
      }
      return ranges;
    });
  }
  const suspects = scaleCheck(firstsNow());
  // a repair that leaves the figure out of scale is no repair
  own.forEach(({ index }, i) => { for (const [code, repairs] of slips) if (repairs.has(index) && suspects[i].has(code as ScaleCode)) repairs.delete(index); });
  const suspectAt = new Map(own.map(({ index }, i) => [index, suspects[i]]));
  const isSuspect = (code: string, index: number) => suspectAt.get(index)?.has(code as ScaleCode) ?? false;

  // The windows: the year ending at each kept quarter, and the fiscal years (the quarters reported in an annual report).
  const windows = chosen.map((_, column) => {
    const four = fourQuarters(own, from + column);
    const asOf = four?.[3].q.filed ?? null;
    return four && asOf ? { four, asOf, days: four.map(({ q }) => daysApart(q.start!, q.end) + 1) } : null;
  });
  const years: DeskStatementYear[] = [];
  chosen.forEach(({ q }, column) => {
    if (q.form?.startsWith("10-K")) years.push({ end: q.end, fy: q.fy ?? null, filed: q.filed ?? null, quarter: column });
  });

  const statements: Record<DeskStatementName, DeskStatementRow[]> = { income: [], balance: [], cashflow: [] };
  const annual: Record<DeskStatementName, DeskStatementSumRow[]> = { income: [], balance: [], cashflow: [] };
  const trailing: Record<DeskStatementName, DeskStatementSumRow[]> = { income: [], balance: [], cashflow: [] };
  for (const field of fields) {
    if (!STATEMENTS.includes(field.statement as DeskStatementName) || !KINDS.includes(field.kind as DeskStatementKind)) continue;
    const statement = field.statement as DeskStatementName, kind = field.kind as DeskStatementKind;
    const versions = versionsOf(field.code);
    const cells: Array<DeskStatementCell | null> = chosen.map(() => null);
    for (const [quarterIndex, list] of versions) {
      const column = position.get(quarterIndex);
      if (column === undefined) continue;
      const value = cell(list, doc.sources, shareUnit(field), bases);
      if (value && isSuspect(field.code, quarterIndex)) value.suspect = true;
      const power = slips.get(field.code)?.get(quarterIndex);
      const asFiled = power === undefined ? null : filedVersions(rawVersionsOf(field.code).get(quarterIndex))[0];
      if (value && power !== undefined && asFiled) value.slip = { asFiled: asFiled[1], power };
      cells[column] = value;
    }
    if (cells.every((value) => value === null)) continue;
    statements[statement].push({ code: field.code, label: field.meaning, kind, cells });
    if (kind === "instant") continue;
    const sums = windows.map((window) => (window && !window.four.some(({ index }) => isSuspect(field.code, index))
      ? sumFourQuarters({ kind, versions: window.four.map(({ index }) => versions.get(index)), days: window.days, asOf: window.asOf, basisAt, today })
      : null));
    trailing[statement].push({ code: field.code, cells: sums });
  }
  // Earnings per share of four quarters: net income to common / average shares where both are there, else the sum of the quarters.
  const trailingRow = (code: string) => trailing.income.find((row) => row.code === code);
  const common = trailingRow("netIncComStock");
  for (const [code, sharesCode] of [["eps", "shareswa"], ["epsDil", "shareswaDil"]]) {
    const row = trailingRow(code), shares = trailingRow(sharesCode);
    if (!row || !common || !shares) continue;
    row.cells = row.cells.map((sum, column) => (windows[column]?.four.some(({ index }) => isSuspect(code, index)) ? null : perShareRatio(common.cells[column], shares.cells[column]) ?? sum));
  }
  for (const statement of STATEMENTS) annual[statement] = trailing[statement].map((row) => ({ code: row.code, cells: years.map((year) => row.cells[year.quarter]) }));
  const face = doc.faceBorrowings ?? [];
  markPartialDebt(statements.balance, (column, filed) => faceOf(face, quarters[column].end, filed)?.status === "read");
  const noBorrowings = quartersWithoutBorrowings(quarters, statements.balance, face), debtWaits = quartersAwaitingDebt(quarters, statements.balance, face);
  return { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: doc.cik, ticker: doc.ticker, name: doc.name, standard, standardGeneratedAt, builtAt, quarters, statements, years, annual, trailing,
    ...(noBorrowings.length ? { noBorrowings } : {}), ...(debtWaits.length ? { debtWaits } : {}) };
}

// --- guidance history ------------------------------------------------------------------------------------------------

/** One row of the guidance standard's statements file (only the fields used here). */
export interface GuidanceStatementRow {
  cik: number;
  availableFrom: string | null;
  acceptedEt: string;
  metric: string;
  basis: string;
  periodKind: string;
  periodEnd: string | null;
  timing: string;
  duplicateOf: string | null;
  flags: string[];
  low: number | null;
  high: number | null;
  mid: number;
  unit: string;
  /** The release's own words for the figure. */
  quote?: string | null;
  /** The SEC accession of the filing that carried the release. */
  accessionNo?: string | null;
  /** g3: whose figure it is (company, segment, other); g1.2 has none. */
  scope?: string | null;
  /** g3: the readers that found the statement ("haiku", "local"). */
  readers?: string[] | null;
  /** The release's words for the period, kept by the build when they name one day ("June 27, 2026"). */
  periodText?: string | null;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** A period the release names as one day ("June 27, 2026"), as an ISO date; null for any other words. */
export function periodDay(text: string | null | undefined): string | null {
  const match = /^([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})$/.exec((text ?? "").trim());
  const month = match ? MONTHS.indexOf(match[1].toLowerCase()) + 1 : 0;
  return match && month ? `${match[3]}-${String(month).padStart(2, "0")}-${match[2].padStart(2, "0")}` : null;
}

const GUIDANCE_SCALE: Record<string, number> = { usd_millions: 1e6, usd_billions: 1e9, usd_per_share: 1, percent: 0.01 };
/** The standard's units each kind of measure is read in: amounts in millions or billions, per-share figures, shares in percent (basis points are changes, not levels). */
const GUIDANCE_UNITS: Record<"usd" | "usd_per_share" | "share", ReadonlySet<string>> = {
  usd: new Set(["usd_millions", "usd_billions"]),
  usd_per_share: new Set(["usd_per_share"]),
  share: new Set(["percent"]),
};
const isGuidanceMetric = (metric: string): metric is DeskGuidanceMetric => Object.hasOwn(DESK_GUIDANCE_METRICS, metric);
/** Measures compared with the reported figure; the others are shown as guided. */
const COMPARED = new Set<DeskGuidanceMetric>(["revenue", "eps"]);
/** Two statements of one release for one period that are more than a point apart are two things (a measure written as a share). */
const AMBIGUOUS_POINTS = 0.01;
// local_only (g3): a statement only the GPU reader found in a release the release reading also read
const NOT_GUIDANCE = new Set(["metric_conflict", "metric_unconfirmed", "unit_mismatch", "low_above_high", "local_only"]);
/** Rows of one release for one period that differ by more than this are two different things, not one statement. */
const AMBIGUOUS = 0.1;
/** A reported figure further than this from the guided midpoint is another measure (a segment, another definition). */
const OTHER_MEANING = 0.5;
/** The same for a measure written as a share (a margin, the tax rate): ten points away. */
const OTHER_MEANING_POINTS = 0.1;
/**
 * A fiscal year's guided revenue below this share of the company's last four reported quarters (as known at the
 * release) is not its revenue for the year: a quarter's figure read as the year's, a segment, a run-rate target. On
 * 5 December 2026 all 68 such figures of the S&P 500 and Russell 1000 were one of these; the lowest real yearly
 * guidance was 0.375 (Moderna 2024, Howmet 2020). Quarters are not checked: a quarter can fall to a twentieth of the
 * year before (Moderna, the second quarter of 2023).
 */
export const REVENUE_YEAR_FLOOR = 1 / 3;
/**
 * A fiscal year's guided EBITDA against the company's EBITDA over its last four reported quarters as known at the
 * release (operating income + depreciation and amortization, first reports). Below 15% it is a part of the year's
 * EBITDA (Waste Management's Sustainability Growth segment, $620 million against $6.1 billion); below half, a
 * statement whose figure is called an increment, a benefit, savings, a run-rate or a quarter's EBITDA is one too (Iron
 * Mountain's Project Summit benefits, NRG's incremental run-rate, RXO's first quarter). On 6 December 2026 the lowest
 * real yearly figures were Maravai's 2023 (0.17 of the year before) and VISN's 2026 (0.27); quarterly figures
 * read as the year's in a table without words (Entegris, 0.35 to 0.46) are not told apart from such a fall.
 */
export const EBITDA_YEAR_FLOOR = 0.15, EBITDA_PART_BELOW = 0.5;
export const EBITDA_PART_WORDS = /\b(incremental|run[- ]rate|benefits?|improvements?|contribut\w*|synerg\w*|savings|uplift|accreti\w*)\b|\b(first|second|third|fourth)[- ]quarter\b(\s+\S+){0,2}?\s+(adjusted\s+)?(operating\s+)?EBITDA\b/i;
/**
 * The words of a statement up to six words after its first dollar figure: what the figure is said to be, not what the
 * rest of the sentence adds ("... adjusted EBITDA outlook to $235-255 million, and ... adjusted EPS guidance ... to
 * reflect ... the second quarter tax planning benefit", Enovis 2022).
 */
export function figureWords(quote: string): string {
  const figure = /\$\s?\(?[\d.,]+(?:\s?(?:-|–|to)\s?\$?[\d.,]+)?\)?(?:\s*(?:million|billion|thousand|[MB])\b)?/i.exec(quote);
  if (!figure) return quote;
  const end = figure.index + figure[0].length;
  return `${quote.slice(0, end)} ${quote.slice(end).split(/\s+/).filter(Boolean).slice(0, 6).join(" ")}`;
}
/** Spending guided as a negative amount (a cash-flow table's parentheses) is the same spending: its sign is dropped. */
const SPENDING = new Set<DeskGuidanceMetric>(["capex", "operating_expenses"]);

type FiledSums = Record<string, number | null>;
/**
 * The other measures the filed statements hold on the guidance's own definition: the GAAP margins, operating income,
 * operating expenses (excluding the cost of revenue), net income and tax rate, and the cash measures, which are one
 * series whatever the release labels them (free cash flow as operating cash flow less capital spending). Each is
 * computed from the standard fundamentals' first-reported figures of the quarter, or of the fiscal year's four
 * quarters (a ratio of the sums). Adjusted margins and income, EBITDA and growth are shown as guided.
 */
const FILED_MEASURES: Partial<Record<DeskGuidanceMetric, { gaapOnly: boolean; fields: string[]; value: (sums: FiledSums) => number | null }>> = {
  gross_margin: {
    gaapOnly: true, fields: ["revenue", "grossProfit", "costRev"],
    value: (s) => { const gross = s.grossProfit ?? (s.revenue !== null && s.costRev !== null ? s.revenue - s.costRev : null); return gross !== null && s.revenue ? gross / s.revenue : null; },
  },
  operating_margin: { gaapOnly: true, fields: ["revenue", "opinc"], value: (s) => (s.opinc !== null && s.revenue ? s.opinc / s.revenue : null) },
  operating_income: { gaapOnly: true, fields: ["opinc"], value: (s) => s.opinc },
  operating_expenses: { gaapOnly: true, fields: ["opex"], value: (s) => s.opex },
  net_income: { gaapOnly: true, fields: ["netinc"], value: (s) => s.netinc },
  // a tax rate on a loss says nothing about the rate guided
  tax_rate: { gaapOnly: true, fields: ["taxExp", "ebt"], value: (s) => (s.taxExp !== null && s.ebt !== null && s.ebt > 0 ? s.taxExp / s.ebt : null) },
  operating_cash_flow: { gaapOnly: false, fields: ["ncfo"], value: (s) => s.ncfo },
  // the standard writes capital spending as cash out (negative); guidance gives the spending
  capex: { gaapOnly: false, fields: ["capex"], value: (s) => (s.capex === null ? null : -s.capex) },
  free_cash_flow: { gaapOnly: false, fields: ["freeCashFlow", "ncfo", "capex"], value: (s) => s.freeCashFlow ?? (s.ncfo !== null && s.capex !== null ? s.ncfo + s.capex : null) },
};

/** The guidance view of the standard: forward-looking, not a duplicate, measure and unit confirmed. */
export function isGuidanceRow(row: GuidanceStatementRow): boolean {
  return row.timing === "forward" && !row.duplicateOf && !row.flags.some((flag) => NOT_GUIDANCE.has(flag));
}

function firstReported(doc: StandardCompanyDoc, field: string, quarterIndex: number): { value: number; filed: string } | null {
  const entry = (doc.fields[field] ?? []).find(([index]) => index === quarterIndex);
  if (!entry) return null;
  const versions = entry[1].filter((v) => typeof v[0] === "string" && Number.isFinite(v[1])).sort((a, b) => a[0].localeCompare(b[0]));
  return versions.length ? { value: versions[0][1], filed: versions[0][0] } : null;
}

/**
 * An adjusted earnings-per-share figure an earnings release printed for a period: read from the release's
 * reconciliation table (scripts/build-adjusted-eps.mts, usable grades only; "table", the default) or by Claude Haiku's
 * reading of the release (the figures standard f1; "haiku").
 */
export interface AdjustedEpsActual { kind: "Q" | "FY"; periodEnd: string; value: number; released: string; reader?: AdjustedEpsReader }
export type AdjustedEpsReader = "table" | "haiku";

/**
 * One adjusted figure per period from the two readings of the releases: the table reader's where it read the period
 * (it places each figure by the filed GAAP figure printed in the same table, and takes only figures a later release
 * repeated or the same row confirms), else Haiku's reading of the release. Where both read a quarter of the S&P 500
 * (12,635 quarters, 5 December 2026) they print the same figure to the cent in 98.3%. Haiku's reading holds quarters
 * only: a fiscal year is the table reader's.
 */
export function mergeAdjustedActuals(table: readonly AdjustedEpsActual[] | undefined, haiku: readonly AdjustedEpsActual[] | undefined): AdjustedEpsActual[] {
  const merged = (table ?? []).map((item) => ({ ...item, reader: item.reader ?? "table" as const }));
  const read = merged.filter((item) => item.kind === "Q");
  for (const item of haiku ?? []) {
    if (item.kind !== "Q" || !Number.isFinite(item.value)) continue;
    if (read.some((other) => daysApart(other.periodEnd, item.periodEnd) <= 10)) continue;
    merged.push({ ...item, reader: "haiku" });
  }
  return merged;
}

/** A fiscal year's diluted earnings per share as the company first filed it (its 10-K, from SEC companyfacts). */
export interface FiscalYearEps { start: string; end: string; value: number; filed: string; form: string }

/**
 * The fiscal years' diluted earnings per share from a company's SEC companyfacts document: annual durations (350 to
 * 380 days) of EarningsPerShareDiluted, or EarningsPerShareBasicAndDiluted where a company files only that, each as
 * first filed (the earliest filing that gives the period; later filings repeat it as a comparative, possibly
 * restated). Keyed on the period's dates, never on companyfacts' fy/fp labels. Newest first.
 */
export function fiscalYearEpsFromFacts(document: unknown): FiscalYearEps[] {
  const gaap = (document as { facts?: { "us-gaap"?: Record<string, { units?: Record<string, unknown> }> } } | null)?.facts?.["us-gaap"] ?? {};
  for (const tag of ["EarningsPerShareDiluted", "EarningsPerShareBasicAndDiluted"]) {
    const rows = gaap[tag]?.units?.["USD/shares"];
    if (!Array.isArray(rows)) continue;
    const first = new Map<string, FiscalYearEps>();
    for (const row of rows as Array<{ start?: unknown; end?: unknown; val?: unknown; filed?: unknown; form?: unknown }>) {
      if (typeof row.start !== "string" || typeof row.end !== "string" || typeof row.filed !== "string" || typeof row.val !== "number" || !Number.isFinite(row.val)) continue;
      const days = daysApart(row.start, row.end);
      if (days < 350 || days > 380) continue;
      const key = `${row.start}|${row.end}`;
      const known = first.get(key);
      if (!known || row.filed < known.filed) first.set(key, { start: row.start, end: row.end, value: row.val, filed: row.filed, form: typeof row.form === "string" ? row.form : "" });
    }
    if (first.size) return [...first.values()].sort((a, b) => b.end.localeCompare(a.end) || a.filed.localeCompare(b.filed));
  }
  return [];
}

export function buildDeskCompanyGuidance(params: {
  doc: StandardCompanyDoc;
  rows: GuidanceStatementRow[];
  guidanceVersion: string;
  standard: string;
  builtAt: string;
  /** The company's reported adjusted earnings per share (mergeAdjustedActuals), and the version of each reading. */
  adjusted?: AdjustedEpsActual[];
  adjustedVersion?: string;
  haikuVersion?: string;
  /** The fiscal years' GAAP diluted earnings per share as first filed (fiscalYearEpsFromFacts). */
  fiscalYearEps?: FiscalYearEps[];
  /**
   * The company's splits (first session on the new share basis; new shares for an old one). Per-share guidance given
   * before a split is put on the share basis of the figure it is compared with: the reported figure's, or the period's
   * latest statement's while it is not reported.
   */
  splits?: ReadonlyArray<{ date: string; ratio: number }>;
  /** Periods ending more than this many years before the company's latest quarter are left out. */
  years?: number;
}): DeskCompanyGuidance {
  const { doc, guidanceVersion, standard, builtAt } = params;
  const all = doc.quarters.map((q, index) => ({ q, index }));
  const own = all.filter(({ q }) => q.form != null && OWN_FORMS.has(q.form));
  const lastOwn = own.at(-1)?.q.end ?? null;
  const cutoff = lastOwn ? new Date(Date.parse(lastOwn) - (params.years ?? 6) * 365.25 * DAY).toISOString().slice(0, 10) : "0000-00-00";
  // the company's own quarter for a guided period end: the nearest quarter end within ten days
  const quarterAt = (end: string) => {
    let best: { q: StandardQuarter; index: number } | null = null;
    for (const item of all) {
      if (daysApart(item.q.end, end) <= 10 && (!best || daysApart(item.q.end, end) < daysApart(best.q.end, end))) best = item;
    }
    return best;
  };
  // the company's revenue over its last four reported quarters as known on a day (each quarter as first reported)
  const reportedRevenue = own.map(({ q, index }) => ({ q, first: firstReported(doc, "revenue", index) })).filter((item) => item.first !== null);
  const yearOfRevenue = (day: string): number | null => {
    const known = reportedRevenue.filter((item) => item.first!.filed < day);
    const four = known.slice(-4);
    if (four.length < 4) return null;
    const days = daysApart(four[0].q.start ?? four[0].q.end, four[3].q.end);
    const sum = four.reduce((total, item) => total + item.first!.value, 0);
    return days > 350 && days < 380 && sum > 0 ? sum : null;
  };
  // the company's EBITDA over its last four reported quarters as known on a day: operating income + D&A, each quarter as first reported
  const reportedEbitda = own.map(({ q, index }) => {
    const income = firstReported(doc, "opinc", index), amortization = firstReported(doc, "depamor", index);
    return { q, filed: q.filed ?? null, value: income && amortization ? income.value + Math.abs(amortization.value) : null };
  }).filter((item) => item.filed !== null);
  const yearOfEbitda = (day: string): number | null => {
    const four = reportedEbitda.filter((item) => item.filed! < day).slice(-4);
    if (four.length < 4 || four.some((item) => item.value === null)) return null;
    const days = daysApart(four[0].q.start ?? four[0].q.end, four[3].q.end);
    const sum = four.reduce((total, item) => total + item.value!, 0);
    return days > 350 && days < 380 && sum > 0 ? sum : null;
  };
  // every split up to a day after another: new shares for one old share (a whole-number ratio where the stored one is within 2% of it)
  const splits = [...(params.splits ?? [])].filter((split) => split.ratio > 0 && split.ratio !== 1);
  const splitRatioBetween = (after: string, upTo: string) => splits.filter((split) => split.date > after && split.date <= upTo).reduce((product, split) => product * (roundSplitRatio(split.ratio) ?? split.ratio), 1);
  const groups = new Map<string, { metric: DeskGuidanceMetric; basis: DeskGuidancePeriod["basis"]; kind: "Q" | "FY"; periodEnd: string; byRelease: Map<string, GuidanceStatementRow[]> }>();
  for (const statement of params.rows) {
    if (!isGuidanceRow(statement) || !statement.periodEnd || !statement.availableFrom || !(statement.unit in GUIDANCE_SCALE)) continue;
    if (!isGuidanceMetric(statement.metric) || (statement.periodKind !== "Q" && statement.periodKind !== "FY")) continue;
    const { metric, periodKind } = statement;
    const row: GuidanceStatementRow = SPENDING.has(metric) && statement.mid < 0
      ? { ...statement, mid: -statement.mid, low: statement.high === null ? null : -statement.high, high: statement.low === null ? null : -statement.low }
      : statement;
    const measure = DESK_GUIDANCE_METRICS[metric];
    // a zero is a figure only for growth ("flat"); a zero amount, per-share figure, margin or rate is a misreading
    if (!GUIDANCE_UNITS[measure.unit].has(row.unit) || !Number.isFinite(row.mid) || (row.mid === 0 && metric !== "revenue_growth")) continue;
    const periodEnd = quarterAt(statement.periodEnd)?.q.end ?? statement.periodEnd;
    if (periodEnd < cutoff) continue;
    // A year's statement whose period the release names as a day other than the year's end is a quarter's figure from
    // a table's other column, or a figure at that day (SBAC's second quarter of 2010, Entegris' quarters of 2025 and
    // 2026: 17 such figures of the desk's measures in g3 on 6 December 2026).
    const day = periodKind === "FY" ? periodDay(statement.periodText) : null;
    if (day && daysApart(day, statement.periodEnd) > 10) continue;
    // The basis matters for earnings per share, margins, income, expenses and the tax rate (GAAP against adjusted) and
    // for growth (reported against organic). For revenue, EBITDA, cash flows and capital spending the label is noise:
    // the same series comes out as GAAP, adjusted or unlabelled from one release to the next, so each is one series.
    const basis = !measure.basis ? "unclear" : row.basis === "gaap" || row.basis === "non_gaap" ? row.basis : "unclear";
    const key = `${metric}|${basis}|${periodKind}|${periodEnd}`;
    const group = groups.get(key) ?? { metric, basis, kind: periodKind, periodEnd, byRelease: new Map() };
    groups.set(key, group);
    const release = `${row.availableFrom}|${row.acceptedEt}`;
    group.byRelease.set(release, [...(group.byRelease.get(release) ?? []), row]);
  }
  const periods: DeskGuidancePeriod[] = [];
  for (const group of groups.values()) {
    const updates: DeskGuidanceUpdate[] = [];
    // the words and the unit behind each update, for the earlier figures a release itself names
    const behind = new Map<DeskGuidanceUpdate, { quotes: string[]; scale: number }>();
    const perShare = DESK_GUIDANCE_METRICS[group.metric].unit === "usd_per_share";
    let reaffirmed = 0, offScale = 0;
    for (const [release, rows] of [...group.byRelease].sort((a, b) => a[0].localeCompare(b[0]))) {
      const mids = rows.map((row) => row.mid * GUIDANCE_SCALE[row.unit]);
      const lowest = Math.min(...mids), highest = Math.max(...mids);
      if (DESK_GUIDANCE_METRICS[group.metric].unit === "share" ? highest - lowest > AMBIGUOUS_POINTS + 1e-9 : (highest - lowest) / Math.abs(lowest) > AMBIGUOUS) continue;
      const sorted = [...mids].sort((a, b) => a - b);
      const mid = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
      if (group.metric === "revenue" && group.kind === "FY") {
        const year = yearOfRevenue(release.slice(0, 10));
        if (year !== null && mid < year * REVENUE_YEAR_FLOOR) {
          offScale++;
          continue;
        }
      }
      if (group.metric === "ebitda" && group.kind === "FY" && mid > 0) {
        const year = yearOfEbitda(release.slice(0, 10));
        if (year !== null && (mid < year * EBITDA_YEAR_FLOOR || (mid < year * EBITDA_PART_BELOW && rows.some((row) => EBITDA_PART_WORDS.test(figureWords(row.quote ?? "")))))) {
          offScale++;
          continue;
        }
      }
      // The range belongs to the statement the midpoint is from: a release that says "at least $9.50, up from at
      // least $9.00" gives two statements for the period, and the earlier one's bound is not this figure's.
      const defining = rows.filter((row) => row.mid * GUIDANCE_SCALE[row.unit] === mid);
      const ranged = defining.length ? defining : rows;
      const lows = ranged.filter((row) => row.low !== null).map((row) => row.low! * GUIDANCE_SCALE[row.unit]);
      const highs = ranged.filter((row) => row.high !== null).map((row) => row.high! * GUIDANCE_SCALE[row.unit]);
      // The words of the statement the figure is from. Of several, a statement of the range before a bare figure,
      // then the first in the release (its headline). Where no statement gives the midpoint itself (two measures
      // half a percent apart), the one nearest it.
      const nearest = Math.min(...rows.map((row) => Math.abs(row.mid * GUIDANCE_SCALE[row.unit] - mid)));
      const spoken = (defining.length ? defining : rows.filter((row) => Math.abs(row.mid * GUIDANCE_SCALE[row.unit] - mid) === nearest)).filter((row) => (row.quote ?? "").trim());
      const words = (spoken.find((row) => row.low !== null && row.high !== null) ?? spoken[0])?.quote?.replace(/\s+/g, " ").trim();
      const accession = ranged.find((row) => row.accessionNo)?.accessionNo ?? rows.find((row) => row.accessionNo)?.accessionNo;
      // who found the figure: the readers of the statements that give it
      const readers = [...new Set(ranged.flatMap((row) => row.readers ?? []))].sort();
      const update: DeskGuidanceUpdate = { issued: release.slice(0, 10), low: lows.length ? Math.min(...lows) : null, high: highs.length ? Math.max(...highs) : null, mid, ...(words ? { quote: words.slice(0, 180) } : {}), ...(accession ? { accession } : {}), ...(readers.length ? { readers } : {}) };
      const previous = updates.at(-1);
      // the same per-share figures on either side of a split are not the same guidance
      const split = perShare && previous ? splitRatioBetween(previous.issued, update.issued) !== 1 : false;
      if (previous && !split && previous.mid === update.mid && previous.low === update.low && previous.high === update.high) reaffirmed++;
      else {
        updates.push(update);
        behind.set(update, { quotes: spoken.map((row) => (row.quote ?? "").replace(/\s+/g, " ").trim()).filter(Boolean), scale: GUIDANCE_SCALE[(ranged[0] ?? rows[0]).unit] });
      }
    }
    if (!updates.length) continue;
    const quarter = quarterAt(group.periodEnd);
    const reportedOwn = quarter !== null && quarter.q.form != null && OWN_FORMS.has(quarter.q.form);
    let actual: DeskGuidancePeriod["actual"] = null;
    let note: DeskGuidancePeriod["note"] = null;
    // adjusted earnings per share: the figure the release for that period printed (the filed statements carry GAAP only)
    const printed = group.metric === "eps" && group.basis === "non_gaap"
      ? (params.adjusted ?? []).find((item) => item.kind === group.kind && daysApart(item.periodEnd, group.periodEnd) <= 10 && item.released > updates.at(-1)!.issued) ?? null
      : null;
    const filedMeasure = FILED_MEASURES[group.metric];
    // the quarters a period's figure is built from: the quarter itself, or the fiscal year's four, each as first reported
    const span = () => {
      if (group.kind === "Q") return [quarter!.index];
      const at = own.findIndex((item) => item.index === quarter!.index);
      const four = at >= 3 ? own.slice(at - 3, at + 1) : [];
      const days = four.length === 4 ? daysApart(four[0].q.start ?? four[0].q.end, four[3].q.end) : 0;
      return days > 350 && days < 380 ? four.map((item) => item.index) : null;
    };
    if (!COMPARED.has(group.metric) && !filedMeasure) note = "not_compared";
    else if (printed) actual = { value: printed.value, filed: printed.released, how: "release", reader: printed.reader ?? "table" };
    else if (!reportedOwn) note = lastOwn !== null && group.periodEnd > lastOwn ? "not_reported_yet" : "not_in_standard";
    else if (filedMeasure) {
      const quarters = filedMeasure.gaapOnly && group.basis !== "gaap" ? null : span();
      if (filedMeasure.gaapOnly && group.basis !== "gaap") note = group.basis === "non_gaap" ? "adjusted_basis" : "not_in_standard";
      else if (!quarters) note = "not_in_standard";
      else {
        const sums: FiledSums = {};
        let filed = "";
        for (const field of filedMeasure.fields) {
          const values = quarters.map((index) => firstReported(doc, field, index));
          sums[field] = values.every((value) => value !== null) ? values.reduce((sum, value) => sum + value!.value, 0) : null;
          const last = values.at(-1);
          if (sums[field] !== null && last && last.filed > filed) filed = last.filed;
        }
        const value = filedMeasure.value(sums);
        if (value !== null && Number.isFinite(value)) actual = { value, filed, how: group.kind === "Q" ? "quarter" : "four_quarters" };
        else note = "not_in_standard";
      }
    }
    else if (group.metric === "eps" && group.basis !== "gaap") note = group.basis === "non_gaap" ? "adjusted_basis" : "not_in_standard";
    else if (group.kind === "Q") {
      const first = firstReported(doc, group.metric === "revenue" ? "revenue" : "epsDil", quarter!.index);
      if (first) actual = { ...first, how: "quarter" };
      else note = "not_in_standard";
    } else if (group.metric === "revenue") {
      // a fiscal year's revenue: the four quarters ending with the year's last, each as first reported
      const at = own.findIndex((item) => item.index === quarter!.index);
      const four = at >= 3 ? own.slice(at - 3, at + 1) : [];
      const values = four.map((item) => firstReported(doc, "revenue", item.index));
      const span = four.length === 4 ? daysApart(four[0].q.start ?? four[0].q.end, four[3].q.end) : 0;
      if (values.length === 4 && values.every((value) => value !== null) && span > 350 && span < 380) {
        actual = { value: values.reduce((sum, value) => sum + value!.value, 0), filed: values[3]!.filed, how: "four_quarters" };
      } else note = "not_in_standard";
    } else if (group.metric === "eps") {
      // a fiscal year's GAAP earnings per share: the 10-K's figure as first filed (the quarters cannot be summed:
      // each quarter's figure divides by that quarter's shares)
      const year = (params.fiscalYearEps ?? []).filter((item) => daysApart(item.end, group.periodEnd) <= 10 && daysApart(item.start, item.end) >= 350).sort((a, b) => a.filed.localeCompare(b.filed))[0];
      if (year) actual = { value: year.value, filed: year.filed, how: "annual_report" };
      else note = "not_in_standard";
    } else note = "not_in_standard";
    // Per-share figures on one share basis: a statement made before a split is divided by the split's ratio, up to
    // the day the reported figure was filed (its basis), or the period's latest statement while it is not reported.
    // CrowdStrike's fiscal 2027 adjusted EPS of $4.88 to $4.96 (June 2026) and $1.25 to $1.26 (August, after the
    // 4-for-1 split of 2 July) is $1.22 to $1.24 raised, not a 74% cut; Amcor's and DuPont's reverse splits alike.
    if (perShare && splits.length) {
      const basisDay = actual?.filed ?? updates.at(-1)!.issued;
      const restated = (value: number, ratio: number) => Math.round((value / ratio) * 1e4) / 1e4;
      for (const update of updates) {
        const ratio = splitRatioBetween(update.issued, basisDay);
        if (ratio === 1) continue;
        update.asStated = { low: update.low, high: update.high, mid: update.mid };
        update.splitRatio = ratio;
        update.low = update.low === null ? null : restated(update.low, ratio);
        update.high = update.high === null ? null : restated(update.high, ratio);
        update.mid = restated(update.mid, ratio);
      }
      // a release that gave the earlier figures on the new share basis reaffirmed them
      for (let index = updates.length - 1; index > 0; index--) {
        const earlier = updates[index - 1], later = updates[index];
        if (earlier.mid !== later.mid || earlier.low !== later.low || earlier.high !== later.high) continue;
        updates.splice(index, 1);
        reaffirmed++;
      }
    }
    // The earlier figures a release itself names (guidance-earlier.ts): the figures of the update before it, as that
    // release wrote them or on this release's share basis, or other figures than the desk last read.
    const percent = DESK_GUIDANCE_METRICS[group.metric].unit === "share";
    updates.forEach((update, index) => {
      const words = behind.get(update);
      if (!words) return;
      const written = (figures: { low: number | null; high: number | null }, ratio = 1) => ({ low: figures.low === null ? null : figures.low / words.scale / ratio, high: figures.high === null ? null : figures.high / words.scale / ratio });
      const own = written(update.asStated ?? update);
      const held = index ? updates[index - 1] : null;
      const between = held && perShare ? splitRatioBetween(held.issued, update.issued) : 1;
      const heldWritten = held ? [written(held.asStated ?? held), ...(between !== 1 ? [written(held.asStated ?? held, between)] : [])] : [];
      const named = words.quotes.map((quote) => namedEarlierRange(quote, own, percent)).find((range) => range !== null) ?? null;
      const isHeld = (range: { low: number; high: number }) => heldWritten.some((figures) => figures.low !== null && figures.high !== null && sameFigure(figures.low, range.low) && sameFigure(figures.high, range.high));
      // the figures held stand in the release's words: named as the earlier ones, or written beside its own (a table's
      // earlier column, or the second of two measures that share one "versus prior guidance of")
      if (held && ((named && isHeld(named)) || words.quotes.some((quote) => heldWritten.some((figures) => repeatsRange(quote, figures, own, percent))))) {
        update.earlier = { low: held.low, high: held.high, mid: held.mid, read: true };
      } else if (named) {
        const ratio = update.splitRatio ?? 1;
        const here = (value: number) => (perShare ? Math.round(((value * words.scale) / ratio) * 1e4) / 1e4 : value * words.scale);
        const low = here(named.low), high = here(named.high);
        update.earlier = { low, high, mid: perShare ? Math.round(((low + high) / 2) * 1e4) / 1e4 : (low + high) / 2, read: false };
      }
    });
    const mid = updates.at(-1)!.mid;
    if (actual && (DESK_GUIDANCE_METRICS[group.metric].unit === "share" ? Math.abs(actual.value - mid) > OTHER_MEANING_POINTS : Math.abs(actual.value / mid - 1) > OTHER_MEANING)) {
      actual = null;
      note = "other_meaning";
    }
    periods.push({
      metric: group.metric, basis: group.basis, kind: group.kind, periodEnd: group.periodEnd, fy: quarter?.q.fy ?? null,
      fq: group.kind === "Q" ? quarter?.q.fq ?? null : null, updates, reaffirmed, actual, note, ...(offScale ? { offScale } : {}),
    });
  }
  periods.sort((a, b) => b.periodEnd.localeCompare(a.periodEnd) || a.metric.localeCompare(b.metric) || a.kind.localeCompare(b.kind) || a.basis.localeCompare(b.basis));
  // the readings the file's adjusted figures come from
  const used = (reader: AdjustedEpsReader) => periods.some((period) => period.actual?.how === "release" && period.actual.reader === reader);
  const versions = [used("table") ? params.adjustedVersion : null, used("haiku") ? params.haikuVersion : null].filter((version): version is string => !!version);
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: doc.cik, ticker: doc.ticker, guidanceVersion, standard,
    ...(versions.length ? { adjustedVersion: versions.join(" + ") } : {}), builtAt, periods,
  };
}

const medianOrNull = (values: number[]): number | null => (values.length ? median(values) : null);

/** (reported - last guided midpoint) / |midpoint|, for a period with a reported figure. */
function guidanceMiss(period: DeskGuidancePeriod): number | null {
  const last = period.updates.at(-1);
  return period.actual && last && last.mid !== 0 ? (period.actual.value - last.mid) / Math.abs(last.mid) : null;
}

/** A release of the guidance standard's releases file, as the desk reads it. */
export interface GuidanceReleaseRow { cik: number; accessionNo: string; acceptedEt: string; availableFrom: string | null; status?: string | null }

/**
 * Each company's newest earnings release the guidance standard read and dated: the first session it could be acted
 * on, and whether it gave figures the desk reads (`shown`: the releases with a dated guidance row the desk keeps, as
 * `cik|accession`). A release the standard has not dated yet is not usable, so it counts as not read; a release the
 * reader found not to be an earnings release is passed over. Sorted by cik.
 */
export function guidanceReadOf(releases: Iterable<GuidanceReleaseRow>, shown: ReadonlySet<string>): DeskGuidanceRead[] {
  const newest = new Map<number, { day: string; accepted: string; accession: string }>();
  for (const release of releases) {
    if ((release.status && release.status !== "earnings release") || !release.availableFrom) continue;
    const day = release.availableFrom;
    const held = newest.get(release.cik);
    if (!held || day > held.day || (day === held.day && release.acceptedEt > held.accepted)) newest.set(release.cik, { day, accepted: release.acceptedEt, accession: release.accessionNo });
  }
  return [...newest].sort((a, b) => a[0] - b[0]).map(([cik, held]) => [cik, held.day, shown.has(`${cik}|${held.accession}`) ? 1 : 0]);
}

/**
 * Guidance across companies, from the company guidance files of the same build: every change of the last year (a
 * release that gave other figures for a period than stood before, or the first figures for it), and each company's
 * record against its own guidance. The quote is the one the company file carries with the update. `read` (from
 * guidanceReadOf) is carried as given.
 */
export function buildDeskGuidanceMarket(params: {
  companies: Array<{ guidance: DeskCompanyGuidance }>;
  standard: string;
  builtAt: string;
  days?: number;
  read?: DeskGuidanceRead[];
}): DeskGuidanceMarket | null {
  const guided = params.companies.filter((company) => company.guidance.periods.length);
  if (!guided.length) return null;
  const asOf = guided.flatMap((company) => company.guidance.periods.map((period) => period.updates.at(-1)!.issued)).reduce((latest, day) => (day > latest ? day : latest));
  const back = (days: number) => new Date(Date.parse(asOf) - days * DAY).toISOString().slice(0, 10);
  const since = back(params.days ?? 365), threeYears = back(3 * 365.25);
  const changes: DeskGuidanceChange[] = [];
  const records: DeskGuidanceRecord[] = [];
  const all: Record<"revenue" | "eps", DeskGuidanceMiss[]> = { revenue: [], eps: [] };
  const rounded = (value: number) => Math.round(value * 1e4) / 1e4;
  for (const { guidance } of guided) {
    const misses: Record<"revenue" | "eps", Array<{ miss: number; kind: DeskGuidancePeriod["kind"] }>> = { revenue: [], eps: [] };
    for (const period of guidance.periods) {
      const miss = guidanceMiss(period);
      if (miss !== null && (period.metric === "revenue" || period.metric === "eps")) {
        misses[period.metric].push({ miss, kind: period.kind });
        if (period.periodEnd > threeYears) all[period.metric].push([guidance.cik, rounded(miss), period.kind]);
      }
      // a measure written as a share changes by points; the others by their own size
      const share = DESK_GUIDANCE_METRICS[period.metric].unit === "share";
      period.updates.forEach((now, index) => {
        if (now.issued <= since) return;
        const held = index ? period.updates[index - 1] : null;
        // the earlier figures the release itself names stand before the ones the desk last read
        const named = now.earlier ?? null;
        const before = named && !named.read ? named : held;
        const change = !before ? null : share ? now.mid - before.mid : before.mid !== 0 ? (now.mid - before.mid) / Math.abs(before.mid) : null;
        const figures = (update: { low: number | null; high: number | null; mid: number }) => ({ low: update.low, high: update.high, mid: update.mid });
        // the split the held figures were restated for, between the two releases
        const split = before === held && held?.splitRatio ? held.splitRatio / (now.splitRatio ?? 1) : 1;
        changes.push({
          cik: guidance.cik, ticker: guidance.ticker, metric: period.metric, basis: period.basis, kind: period.kind, periodEnd: period.periodEnd, fy: period.fy, fq: period.fq,
          issued: now.issued, what: !before ? "first" : now.mid > before.mid ? "raised" : now.mid < before.mid ? "cut" : "range",
          before: before ? figures(before) : null, now: figures(now),
          change: change === null ? null : rounded(change), quote: now.quote ?? null, accession: now.accession ?? null,
          ...(named ? { named: named.read ? "same" as const : "other" as const } : {}),
          ...(named && !named.read ? { held: held ? figures(held) : null } : {}),
          ...(Math.abs(split - 1) > 1e-9 ? { splitRatio: split } : {}),
        });
      });
    }
    // a record needs four periods to compare; so does each kind of period within it
    const record = (values: number[]) => ({ compared: values.length, above: values.filter((miss) => miss > 0).length, median: rounded(median(values)) });
    for (const metric of ["revenue", "eps"] as const) {
      if (misses[metric].length < 4) continue;
      const byKind: NonNullable<DeskGuidanceRecord["byKind"]> = {};
      for (const kind of ["Q", "FY"] as const) {
        const values = misses[metric].filter((row) => row.kind === kind).map((row) => row.miss);
        if (values.length >= 4) byKind[kind] = record(values);
      }
      records.push({ cik: guidance.cik, ticker: guidance.ticker, metric, ...record(misses[metric].map((row) => row.miss)), byKind });
    }
  }
  changes.sort((a, b) => b.issued.localeCompare(a.issued) || a.ticker.localeCompare(b.ticker) || b.periodEnd.localeCompare(a.periodEnd) || a.metric.localeCompare(b.metric) || a.kind.localeCompare(b.kind) || a.basis.localeCompare(b.basis));
  records.sort((a, b) => a.ticker.localeCompare(b.ticker) || a.metric.localeCompare(b.metric));
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, guidanceVersion: guided[0].guidance.guidanceVersion, standard: params.standard, asOf, builtAt: params.builtAt,
    companies: guided.length, changes, records, habit: { revenue: guidanceHabitOf(all.revenue.map(([, miss]) => miss)), eps: guidanceHabitOf(all.eps.map(([, miss]) => miss)) }, misses: all,
    ...(params.read ? { read: params.read } : {}),
  };
}

/** The habit of a list of differences against the guided midpoint (rounded to 1e-4): how many, how many above, the median. */
export function guidanceHabitOf(misses: number[]): DeskGuidanceMarket["habit"]["revenue"] {
  const mid = medianOrNull(misses);
  return { compared: misses.length, above: misses.filter((miss) => miss > 0).length, median: mid === null ? null : Math.round(mid * 1e4) / 1e4 };
}

// --- splits and dividends --------------------------------------------------------------------------------------------

/** One session of a standard price file (only the fields used here; empty cells are empty strings). */
export interface StandardPriceRow { date: string; close: string; dividend: string; splitRatio: string; distribution: string; volume?: string }

/**
 * One company's row of the Screener's fundamentals: the four quarters ending at its last reported quarter, in the
 * latest filed figures (a screen asks what the company earns now, not what was known on a past day), with per-share
 * figures on today's share basis; and the mean dollar volume of the last 63 sessions.
 */
export function buildDeskScreenCompany(params: { statements: DeskCompanyStatements; prices: StandardPriceRow[] | null; actions?: DeskCompanyActions | null }): DeskScreenCompany | null {
  const { statements } = params;
  let at = statements.quarters.length - 1;
  while (at >= 0 && !statements.quarters[at].filed) at--;
  if (at < 0) return null;
  const year = (name: DeskStatementName, code: string, index: number): DeskStatementSum | null => (index < 0 ? null : statements.trailing[name].find((row) => row.code === code)?.cells[index] ?? null);
  const latest = (sum: DeskStatementSum | null): number | null => (sum ? sum.restated ?? sum.value : null);
  const netIncome = latest(year("income", "netIncComStock", at)) ?? latest(year("income", "netinc", at));
  const perShare = year("income", "epsDil", at);
  let epsDiluted = perShare ? latest(perShare)! / (perShare.factor ?? 1) : null;
  let epsHow: DeskScreenCompany["epsHow"] = epsDiluted === null ? null : "year";
  if (epsDiluted === null && netIncome !== null) {
    const shares = statements.statements.income.find((row) => row.code === "shareswaDil")?.cells[at];
    const count = shares && !shares.suspect ? (shares.restated?.value ?? shares.value) * (shares.factor ?? 1) : null;
    if (count !== null && count > 0) { epsDiluted = netIncome / count; epsHow = "last_shares"; }
  }
  // One quarter above three times each of the other three is no year of revenue: a full year's figure standing in a
  // quarter's place (L3Harris' fourth quarter of 2025 in v3.2). The year's revenue is then withheld, not shown.
  const quarterly = statements.statements.income.find((row) => row.code === "revenue")?.cells ?? [];
  const revenueOf = (end: number): number | null => {
    const four = quarterly.slice(Math.max(0, end - 3), end + 1).map((cell) => (cell ? cell.restated?.value ?? cell.value : null));
    const spike = four.some((value, index) => value !== null && value > 0 && four.every((other, at2) => at2 === index || (other !== null && other > 0 && value > 3 * other)));
    return spike ? null : latest(year("income", "revenue", end));
  };
  const sessions = (params.prices ?? []).filter((row) => Number(row.close) > 0 && Number(row.volume) > 0).slice(-63);
  const round = (value: number | null, digits: number) => (value === null ? null : Math.round(value * 10 ** digits) / 10 ** digits);
  // the last reported quarter's balance sheet, at the standard's latest figure for it
  const held = (code: string): number | null => {
    const cell = statements.statements.balance.find((row) => row.code === code)?.cells[at];
    // no debt where the balance sheet prints no borrowings line and the filing reports none in its notes
    if (!cell && code === "debt" && statements.noBorrowings?.includes(statements.quarters[at].end)) return 0;
    // a total debt that is the debt due within a year alone (marked partial) gives none
    return cell && !cell.suspect && !cell.partial ? cell.restated?.value ?? cell.value : null;
  };
  // distributions dated after the first of the four quarters ended: those quarters, as first reported, hold what left
  const firstEnd = at >= 3 ? statements.quarters[at - 3].end : null;
  const left = firstEnd === null ? [] : (params.actions?.distributions ?? []).filter((event) => event.date > firstEnd && event.factor > 0);
  const leftFactor = left.reduce((product, event) => product * event.factor, 1);
  const distributed = leftFactor >= DESK_DISTRIBUTION_FACTOR ? { date: left.reduce((latest, event) => (event.date > latest ? event.date : latest), ""), factor: Math.round(leftFactor * 1e4) / 1e4 } : null;
  return {
    cik: statements.cik, ticker: statements.ticker, periodEnd: statements.quarters[at].end, filed: statements.quarters[at].filed,
    revenue: revenueOf(at), revenueYearAgo: revenueOf(at - 4),
    netIncome, freeCashFlow: latest(year("cashflow", "freeCashFlow", at)),
    epsDiluted: round(epsDiluted, 4), epsHow,
    // fewer than a month of sessions is no three-month average
    dollarVolume: sessions.length >= 21 ? Math.round(sessions.reduce((sum, row) => sum + Number(row.close) * Number(row.volume), 0) / sessions.length) : null,
    dividendsLastYear: params.actions ? params.actions.dividendsLastYear : null,
    dividendsAsOf: params.actions ? params.actions.pricesAsOf : null,
    debt: held("debt"), cash: held("cashAndEq"),
    operatingIncome: latest(year("income", "opinc", at)), interestExpense: latest(year("income", "intexp", at)),
    ebit: latest(year("income", "ebit", at)),
    currentAssets: held("assetsCurrent"), currentLiabilities: held("liabilitiesCurrent"), netFixedAssets: held("ppeq"), shortInvestments: held("investmentsCurrent"),
    ...(distributed ? { distributed } : {}),
  };
}

export function buildDeskCompanyActions(params: { cik: number; ticker: string; rows: StandardPriceRow[]; builtAt: string; dividendYears?: number }): DeskCompanyActions | null {
  const rows = params.rows.filter((row) => row.date && Number(row.close) > 0);
  const last = rows.at(-1);
  if (!last) return null;
  const amount = (text: string) => (text === "" ? 0 : Number(text));
  const since = new Date(Date.parse(last.date) - (params.dividendYears ?? 10) * 365.25 * DAY).toISOString().slice(0, 10);
  const yearAgo = new Date(Date.parse(last.date) - 365 * DAY).toISOString().slice(0, 10);
  const splits: DeskCompanyActions["splits"] = [];
  const distributions: DeskCompanyActions["distributions"] = [];
  const dividends: DeskCompanyActions["dividends"] = [];
  const lastYear: PaidDividend[] = [];
  let previousClose = 0;
  for (const row of rows) {
    const split = amount(row.splitRatio), factor = amount(row.distribution), dividend = amount(row.dividend);
    if (split > 0 && split !== 1) splits.push({ date: row.date, ratio: split });
    if (factor > 0 && factor !== 1) distributions.push({ date: row.date, factor });
    if (dividend > 0) {
      if (row.date >= since) dividends.push({ date: row.date, amount: dividend });
      if (row.date > yearAgo) lastYear.push({ date: row.date, amount: dividend, previousClose });
    }
    previousClose = Number(row.close);
  }
  const events = [...splits.map(({ date, ratio }) => ({ date, ratio })), ...distributions.map(({ date, factor }) => ({ date, ratio: factor }))];
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: params.cik, ticker: params.ticker, pricesAsOf: last.date, lastClose: Number(last.close),
    splits: splits.reverse(), distributions: distributions.reverse(), dividends: dividends.reverse(),
    ...lastYearDividends(lastYear, events), builtAt: params.builtAt,
  };
}

/** A payment above this share of the close before its ex-date is a special or liquidating distribution, not income. */
export const LARGE_DIVIDEND_SHARE = 0.1;

/** A dividend as paid, and the as-traded close of the session before its ex-date (0 when unknown). */
export interface PaidDividend { date: string; amount: number; previousClose: number }

/**
 * The last year's dividends, added up on today's share basis: one paid before a later split or spin-off counts divided
 * by its ratio, as the price history is (a $1.00 dividend before a 2-for-1 split is $0.50 a share of today). A payment
 * above LARGE_DIVIDEND_SHARE of the close before its ex-date is added up apart. On 6 December 2026, of the last year's
 * 3,000 payments at 1,175 companies, 16 were above it (13.7% to 84% of the close before: the liquidating distributions
 * of SITC, NLOP, VISN and AIV, which gave yields of 100% to 700% of today's price, and the specials of AD and STNE);
 * the next was 7.4% (JBS), and specials such as Progressive's yearly one (6.0%) stay dividends.
 */
export function lastYearDividends(paid: PaidDividend[], events: Array<{ date: string; ratio: number }>): Pick<DeskCompanyActions, "dividendsLastYear" | "largeDividendsLastYear"> {
  const later = (date: string) => events.reduce((factor, event) => (event.date > date ? factor * event.ratio : factor), 1);
  let regular = 0, large = 0;
  for (const dividend of paid) {
    const today = dividend.amount / later(dividend.date);
    if (dividend.previousClose > 0 && dividend.amount > LARGE_DIVIDEND_SHARE * dividend.previousClose) large += today;
    else regular += today;
  }
  const round = (value: number) => Math.round(value * 1e6) / 1e6;
  return { dividendsLastYear: round(regular), ...(large > 0 ? { largeDividendsLastYear: round(large) } : {}) };
}

/** A Yahoo chart answer with its events (worker/yahoo-r1000-actions.mts); only the parts read here. */
export interface YahooChartActions {
  chart: {
    result: Array<{
      timestamp?: number[];
      events?: {
        dividends?: Record<string, { amount: number; date: number }>;
        splits?: Record<string, { date: number; numerator: number; denominator: number }>;
      };
      indicators?: { quote?: Array<{ close?: Array<number | null> }> };
    }> | null;
  };
}

/**
 * Yahoo lists spin-offs and special distributions among its splits, as odd ratios (1.398 for 1, 103 for 100). A split
 * is a ratio of two whole numbers up to 50 (3 for 2, 1 for 8, 11 for 10); anything else is a distribution, and its
 * ratio is the factor the price history was adjusted by, as in the standard prices (checked on the S&P 500: 368 of
 * 369 splits and every one of 106 distributions agree since 2001).
 */
export function yahooEventIsSplit(numerator: number, denominator: number): boolean {
  const whole = (value: number) => Number.isFinite(value) && value > 0 && value <= 50 && Math.abs(value - Math.round(value)) < 1e-9;
  return whole(numerator) && whole(denominator) && numerator !== denominator;
}

// one formatter for every call: building one per call took the Russell build from 92 to 914 seconds once it dated every session
const NEW_YORK_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
const newYorkDay = (seconds: number) => NEW_YORK_DAY.format(new Date(seconds * 1000));

/**
 * The splits and dividends of a company without standard prices (the Russell companies outside the S&P 500), from
 * Yahoo's corporate actions. Yahoo states every dividend on today's share basis and lowers it for later spin-offs too,
 * so an amount as paid is Yahoo's times every later event's ratio (split or distribution); on the S&P 500 that gives
 * the standard prices' amount for 16,159 of 16,227 dividends since 2016. The last close is Yahoo's last session.
 */
export function buildDeskCompanyActionsFromYahoo(params: { cik: number; ticker: string; chart: YahooChartActions; builtAt: string; dividendYears?: number }): DeskCompanyActions | null {
  const result = params.chart.chart.result?.[0];
  if (!result?.timestamp?.length) return null;
  const closes = result.indicators?.quote?.[0]?.close ?? [];
  let lastAt = -1;
  for (let index = result.timestamp.length - 1; index >= 0; index--) {
    const close = closes[index];
    if (typeof close === "number" && close > 0) { lastAt = index; break; }
  }
  if (lastAt < 0) return null;
  const pricesAsOf = newYorkDay(result.timestamp[lastAt]);
  const events = Object.values(result.events?.splits ?? {})
    .filter((event) => event.numerator > 0 && event.denominator > 0)
    .map((event) => ({ date: newYorkDay(event.date), ratio: event.numerator / event.denominator, split: yahooEventIsSplit(event.numerator, event.denominator) }))
    .filter((event) => event.date <= pricesAsOf && event.ratio !== 1)
    .sort((a, b) => a.date.localeCompare(b.date));
  const later = (date: string) => events.reduce((factor, event) => (event.date > date ? factor * event.ratio : factor), 1);
  const since = new Date(Date.parse(pricesAsOf) - (params.dividendYears ?? 10) * 365.25 * DAY).toISOString().slice(0, 10);
  const yearAgo = new Date(Date.parse(pricesAsOf) - 365 * DAY).toISOString().slice(0, 10);
  const round = (value: number) => Math.round(value * 1e6) / 1e6;
  const dividends: DeskCompanyActions["dividends"] = [];
  const lastYear: PaidDividend[] = [];
  // Yahoo's closes are on today's basis as its dividends are, so a dividend's share of the close before it reads alike
  const sessions = result.timestamp.map((at, index) => ({ day: newYorkDay(at), close: closes[index] })).filter((row): row is { day: string; close: number } => typeof row.close === "number" && row.close > 0);
  const closeBefore = (date: string) => {
    let low = 0, high = sessions.length;
    while (low < high) { const middle = (low + high) >> 1; if (sessions[middle].day < date) low = middle + 1; else high = middle; }
    return low > 0 ? sessions[low - 1].close : 0;
  };
  for (const dividend of Object.values(result.events?.dividends ?? {}).sort((a, b) => a.date - b.date)) {
    const date = newYorkDay(dividend.date);
    if (!(dividend.amount > 0) || date > pricesAsOf) continue;
    const factor = later(date), amount = round(dividend.amount * factor);
    if (date >= since) dividends.push({ date, amount });
    if (date > yearAgo) lastYear.push({ date, amount, previousClose: closeBefore(date) * factor });
  }
  // the standard prices begin in 2000; so does this list
  const kept = events.filter((event) => event.date >= "2000-01-01");
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: params.cik, ticker: params.ticker, pricesAsOf, lastClose: Math.round(closes[lastAt]! * 1e4) / 1e4,
    splits: kept.filter((event) => event.split).map(({ date, ratio }) => ({ date, ratio: round(ratio) })).reverse(),
    distributions: kept.filter((event) => !event.split).map(({ date, ratio }) => ({ date, factor: round(ratio) })).reverse(),
    dividends: dividends.reverse(), ...lastYearDividends(lastYear, events), builtAt: params.builtAt, source: "yahoo",
  };
}

/** One quarter's filed share count as first reported, and its latest restatement where one differs. */
export interface FiledShareCount { end: string; filed: string; shares: number; restated?: { shares: number; filed: string } }

/** A company's filed share counts per quarter: period-end shares outstanding and the weighted average. */
export function shareCountLines(statements: Pick<DeskCompanyStatements, "quarters" | "statements">): FiledShareCount[][] {
  const rows = Object.values(statements.statements).flat();
  return ["sharesBasic", "shareswa"].map((code) => {
    const row = rows.find((line) => line.code === code);
    return statements.quarters.flatMap((quarter, index) => {
      const cell = row?.cells[index];
      if (!cell || cell.suspect || !(cell.value > 0)) return [];
      return [{ end: quarter.end, filed: cell.filed, shares: cell.value, ...(cell.restated && cell.restated.value > 0 ? { restated: { shares: cell.restated.value, filed: cell.restated.filed } } : {}) }];
    });
  });
}

export type SplitCheck = { date: string; ratio: number; counted: number[]; verdict: "agrees" | "contradicted" | "differs" | "unchecked" };

/**
 * Each split since `from` against the company's filed share counts (each line of `lines`: shares outstanding, the
 * weighted average). Two kinds of evidence:
 * - a restatement: a split restates the earlier quarters' counts in the reports filed after it (SEC SAB Topic 4C), so a
 *   count first filed before the split and restated after it by the ratio (within 2%, together with any other split of
 *   the list in between) shows the split;
 * - the step: the last count filed before the split and the first of a quarter ending on or after it (within 200 days)
 *   should differ by about the ratio.
 * "agrees": a restatement or a step within 25% of the ratio. "contradicted": no restatement, and every step nearer no
 * change than the ratio (half its size, in logs), so no split happened (Yahoo lists SYNNEX's 2020 spin-off of Concentrix
 * as a 2-for-1 split). "differs": counts that moved, but not by the ratio (shares issued in the same quarters).
 * "unchecked": no evidence either way.
 */
export function splitsAgainstShareCounts(splits: Array<{ date: string; ratio: number }>, lines: FiledShareCount[][], from = "2010-01-01"): SplitCheck[] {
  const sortedLines = lines.map((counts) => [...counts].filter((count) => count.shares > 0).sort((a, b) => a.end.localeCompare(b.end)));
  const usable = splits.filter((split) => split.ratio > 0 && split.ratio !== 1);
  const restates = (split: { date: string }) => lines.flat().some((count) => {
    if (!count.restated || count.filed >= split.date || count.restated.filed < split.date) return false;
    const expected = usable.filter((other) => other.date > count.filed && other.date <= count.restated!.filed).reduce((product, other) => product * other.ratio, 1);
    return Math.abs(Math.log(count.restated.shares / count.shares / expected)) <= Math.log(1.02);
  });
  return usable.filter((split) => split.date >= from).map((split) => {
    const counted = sortedLines.flatMap((sorted) => {
      const before = sorted.filter((count) => count.end < split.date && count.filed < split.date).at(-1);
      const after = sorted.find((count) => count.end >= split.date);
      return before && after && Date.parse(after.end) - Date.parse(before.end) <= 200 * DAY ? [Math.round((after.shares / before.shares) * 1e4) / 1e4] : [];
    });
    const size = Math.abs(Math.log(split.ratio));
    const verdict: SplitCheck["verdict"] = restates(split) || counted.some((value) => Math.abs(Math.log(value / split.ratio)) <= Math.log(1.25)) ? "agrees"
      : !counted.length ? "unchecked"
      : counted.every((value) => Math.abs(Math.log(value)) < size / 2) ? "contradicted"
      : "differs";
    return { ...split, counted, verdict };
  });
}

/** Yahoo's actions with each split the share counts contradict moved to the distributions (the price was still adjusted by it). */
export function withContradictedSplitsAsDistributions(actions: DeskCompanyActions, checks: SplitCheck[]): DeskCompanyActions {
  const wrong = new Set(checks.filter((check) => check.verdict === "contradicted").map((check) => check.date));
  if (!wrong.size) return actions;
  // the last year's dividends stay as they are: a distribution divides the earlier ones by its factor as a split does
  return {
    ...actions,
    splits: actions.splits.filter((split) => !wrong.has(split.date)),
    distributions: [...actions.distributions, ...actions.splits.filter((split) => wrong.has(split.date)).map((split) => ({ date: split.date, factor: split.ratio }))].sort((a, b) => b.date.localeCompare(a.date)),
  };
}

/** A whole-number split or reverse split (2-for-1 .. 50-for-1, 1-for-2 .. 1-for-50) within 2% of `ratio`, else null. */
export function roundSplitRatio(ratio: number): number | null {
  if (!(ratio > 0) || !Number.isFinite(ratio)) return null;
  const whole = Math.round(ratio >= 1 ? ratio : 1 / ratio);
  if (whole < 2 || whole > 50) return null;
  const round = ratio >= 1 ? whole : 1 / whole;
  return Math.abs(Math.log(ratio / round)) <= Math.log(1.02) ? round : null;
}

/**
 * A distribution of Yahoo's (a factor that is no whole-number split) that is a split and a distribution on one day: the
 * share counts filed before it were restated after it by a whole-number ratio (SEC SAB Topic 4C), as Colfax's at its
 * 1-for-3 reverse split on 2022-04-05, the day it spun off ESAB, which Yahoo lists as one factor of 0.581. The split
 * takes the restated ratio and the distribution keeps the rest (0.581 x 3 = 1.743); a rest within 2% of none drops it.
 * Every restatement across the day must agree on the ratio. Since 2010, as the splits are checked.
 */
export function splitsInDistributions(actions: DeskCompanyActions, lines: FiledShareCount[][], from = "2010-01-01"): { actions: DeskCompanyActions; checks: SplitCheck[] } {
  const found: Array<{ date: string; ratio: number; rest: number; restated: number[] }> = [];
  for (const distribution of actions.distributions) {
    if (distribution.date < from || !(distribution.factor > 0)) continue;
    const others = actions.splits.map((split) => split.date).concat(actions.distributions.filter((other) => other.date !== distribution.date).map((other) => other.date));
    const restated = lines.flat().flatMap((count) => {
      if (!count.restated || count.filed >= distribution.date || count.restated.filed < distribution.date) return [];
      // another event between the first filing and the restatement could have moved the count too
      if (others.some((date) => date > count.filed && date <= count.restated!.filed)) return [];
      const ratio = count.restated.shares / count.shares;
      return Math.abs(Math.log(ratio)) > Math.log(1.25) ? [Math.round(ratio * 1e4) / 1e4] : [];
    });
    const ratios = new Set(restated.map(roundSplitRatio));
    const ratio = ratios.size === 1 ? [...ratios][0] : null;
    if (ratio === null) continue;
    found.push({ date: distribution.date, ratio, rest: distribution.factor / ratio, restated });
  }
  if (!found.length) return { actions, checks: [] };
  const at = new Map(found.map((row) => [row.date, row]));
  const round = (value: number) => Math.round(value * 1e6) / 1e6;
  return {
    actions: {
      ...actions,
      splits: [...actions.splits, ...found.map((row) => ({ date: row.date, ratio: round(row.ratio) }))].sort((a, b) => b.date.localeCompare(a.date)),
      distributions: actions.distributions.flatMap((distribution) => {
        const split = at.get(distribution.date);
        if (!split) return [distribution];
        return Math.abs(Math.log(split.rest)) <= Math.log(1.02) ? [] : [{ date: distribution.date, factor: round(split.rest) }];
      }),
    },
    checks: found.map((row) => ({ date: row.date, ratio: round(row.ratio), counted: row.restated, verdict: "agrees" as const })),
  };
}

/**
 * Yahoo's actions for a company without standard prices, each split since 2010 checked against every filed share count
 * of the company's standard fundamentals document (read with no split applied: a split's restatements are the
 * evidence), a contradicted split moved to the distributions, and a distribution whose day the counts were restated by a
 * whole-number ratio split into that split and the rest (splitsInDistributions). One rule for the desk files and the 13F
 * standard (lab, k16.10; the split inside a distribution since k16.14).
 */
export function checkedYahooActions(params: { doc: StandardCompanyDoc; fields: StandardField[]; chart: YahooChartActions; ticker: string; builtAt: string }): { actions: DeskCompanyActions; checks: SplitCheck[] } | null {
  const actions = buildDeskCompanyActionsFromYahoo({ cik: params.doc.cik, ticker: params.ticker, chart: params.chart, builtAt: params.builtAt });
  if (!actions) return null;
  const statements = buildDeskCompanyStatements({ doc: params.doc, fields: params.fields, standard: "", standardGeneratedAt: params.builtAt, builtAt: params.builtAt, quarters: params.doc.quarters.length, splits: null });
  const lines = shareCountLines(statements);
  const checks = splitsAgainstShareCounts(actions.splits, lines);
  const inside = splitsInDistributions(withContradictedSplitsAsDistributions(actions, checks), lines);
  return { actions: inside.actions, checks: [...checks, ...inside.checks].sort((a, b) => a.date.localeCompare(b.date)) };
}

// --- holders: the 13F standard --------------------------------------------------------------------------------------------

/** One row of the 13F standard's company quarters (only the fields used here). */
export interface ThirteenFCompanyQuarter {
  cik: number;
  period: string;
  knownAt: string;
  /** "deadline": as known at the filing deadline; "plus_10": ten sessions later, with the late reports. */
  rowKind: string;
  holders: number;
  valueHeldUsd: number;
  /** In percent (57.4 = 57.4%). */
  percentOfSharesOutstanding: number | null;
  percentAbove100: boolean;
  /** The standard's reason for a share above 100% (k16.6 on). */
  percentReason?: string | null;
  /** The count divided by: its source (k16.12: prefixed "weighted-average basic shares" when it stands in for the cover count) and quarter. */
  sharesOutstandingSource?: string | null;
  sharesOutstandingQuarterEnd?: string | null;
  continuingFunds: number | null;
  entries: number | null;
  exits: number | null;
  breadthChange: number | null;
  sharesBought: number | null;
  sharesSold: number | null;
  top10Share: number | null;
  fundsFiled: number;
  fundsInBook: number;
  buildVersion: string;
}

/** A row of the 13F standard's denominator-exclusions.json: a share count it found but would not divide by. */
export interface ThirteenFDenominatorExclusion {
  cik: number;
  period: string;
  rowKind: string;
  /** The cover count's quarter and the count as filed. */
  quarterEnd: string | null;
  rawValue: number | null;
  /**
   * k16.12: the outcome. "stale" and "small" (the cover count, and no weighted average stands in), "weighted_average_used",
   * "weighted_average_disagrees" and "weighted_average_above_150" (the stand-in tried and refused), "unmatched_listed".
   * Absent in earlier builds.
   */
  kind?: string | null;
  coverState?: "valid" | "stale" | "small" | "none";
  weightedAverage?: { quarterEnd: string; rawValue: number; percent: number | null; overlap: { quarterEnd: string; cover: number; weighted: number; ratio: number } | null } | null;
  unmatchedListed?: { cusip: string; title: string; issuer: string; share: number; scanPeriod: string } | null;
  /**
   * k16.14: the balance sheet's count by class. `listed` are the classes the funds' books hold, `unlisted` the classes
   * the balance sheet counts besides ("" names a company's unlettered common stock), `all` every class together; the
   * count is the listed classes'. "used" when an unlisted class is left out or no other count was usable.
   */
  listedClasses?: { rawValue: number; quarterEnd: string; listed: string[]; unlisted: string[]; all: number; percent: number; outcome: "used" | "above_150" | "not_needed" } | null;
}

/** The source prefix the 13F standard (k16.12) gives a weighted-average basic count that stands in for the cover count. */
export const WEIGHTED_AVERAGE_SOURCE_PREFIX = "weighted-average basic shares";
/** The source prefix the 13F standard (k16.14) gives the balance sheet's count of the listed classes. */
export const LISTED_CLASSES_SOURCE_PREFIX = "listed classes";

const className = (key: string) => (key ? `class ${key}` : "the common stock");
const classList = (keys: string[]) => keys.map(className).join(" and ");

/**
 * Why a company quarter has no share of the stock, in the desk's words, from the standard's own evidence: a share
 * count too old (k16.10: more than `maxAgeDays` before the quarter), one too small to be the company's, a share above
 * 100% (the count covers less than the funds' shares), or no count at all. Null when the share is known.
 */
export function holdersShareNote(row: ThirteenFCompanyQuarter, exclusion: ThirteenFDenominatorExclusion | undefined, maxAgeDays: number | null): string | null {
  const weighted = row.sharesOutstandingSource?.startsWith(WEIGHTED_AVERAGE_SOURCE_PREFIX) ?? false;
  const of = weighted ? `the weighted-average basic shares of the quarter to ${row.sharesOutstandingQuarterEnd}` : "the count filed";
  const classes = row.sharesOutstandingSource?.startsWith(LISTED_CLASSES_SOURCE_PREFIX) ? exclusion?.listedClasses ?? null : null;
  if (classes && row.percentOfSharesOutstanding !== null) {
    // k16.14: the balance sheet's count of the classes the funds hold (Nike's class B, not its unlisted class A)
    const count = `the shares of ${classList(classes.listed)} on the balance sheet of the quarter to ${classes.quarterEnd} (${classes.rawValue.toLocaleString("en-US")})`;
    if (row.percentAbove100) return `The funds' shares come to ${Math.round(row.percentOfSharesOutstanding).toLocaleString("en-US")}% of ${count}: the count is below the funds' shares (shares issued after the balance sheet date, a fund counted twice, or a SPAC's balance sheet, which leaves out the shares subject to redemption).`;
    return classes.unlisted.length
      ? `Of ${count}: the funds can hold only the listed shares, and ${classList(classes.unlisted)}, not listed, ${classes.unlisted.length > 1 ? "are" : "is"} left out (every class: ${classes.all.toLocaleString("en-US")}).`
      : `Of every class's shares on the balance sheet of the quarter to ${classes.quarterEnd} (${classes.rawValue.toLocaleString("en-US")}): the company files no usable total share count on its report covers.`;
  }
  if (row.percentOfSharesOutstanding !== null && !row.percentAbove100) {
    if (!weighted) return null;
    // k16.13: a valid cover count of one class gives way when the funds' books count the company's other listed class
    return exclusion?.coverState === "valid"
      ? `Of the weighted-average basic shares of the quarter to ${row.sharesOutstandingQuarterEnd}, all classes: the count on the company's report covers is of one class, and the funds' books count its other listed class too.`
      : `Of the weighted-average basic shares of the quarter to ${row.sharesOutstandingQuarterEnd}, all classes: the company files no usable total share count on its report covers (one count per class, or none recent).`;
  }
  if (row.percentOfSharesOutstanding !== null) {
    const percent = Math.round(row.percentOfSharesOutstanding).toLocaleString("en-US");
    return /issued shares/i.test(row.percentReason ?? "")
      ? `The funds' shares come to ${percent}% of the count filed, which is of issued shares (treasury shares included).`
      : weighted ? `The funds' shares come to ${percent}% of ${of}: the average is below the funds' shares (shares issued during the quarter, as at a listing or a merger, or an average of one class).`
      : `The funds' shares come to ${percent}% of the count filed: the count covers less than the funds' shares (one class or listing, or a fund counted twice).`;
  }
  const listed = exclusion?.unmatchedListed;
  if (exclusion?.kind === "unmatched_listed" && listed) {
    return `Funds also hold ${listed.title} (CUSIP ${listed.cusip}) of the same issuer, ${Math.round(100 * listed.share).toLocaleString("en-US")}% of the value of the shares counted here in the ${listed.scanPeriod} 13F data; the funds' books do not count it with the company yet, so a share of all its shares would read too low.`;
  }
  const stale = exclusion?.kind ? exclusion.coverState === "stale" : Boolean(exclusion?.quarterEnd && maxAgeDays !== null && (Date.parse(row.period) - Date.parse(exclusion.quarterEnd)) / 86_400_000 > maxAgeDays);
  const small = exclusion?.kind ? exclusion.coverState === "small" : Boolean(exclusion);
  const cover = stale && exclusion ? `No share count filed within ${maxAgeDays ?? "400"} days of the quarter: the latest known then is of the quarter to ${exclusion.quarterEnd} (often a company with several share classes that stopped filing a total).`
    : small && exclusion ? `The share count filed${exclusion.rawValue !== null ? ` (${exclusion.rawValue.toLocaleString("en-US")})` : ""} is too small to be the company's total.`
    : exclusion?.kind ? "No total share count on the company's report covers by then."
    : "No share count for the company in its standard fundamentals by then.";
  const average = exclusion?.weightedAverage;
  if (exclusion?.kind === "weighted_average_disagrees" && average?.overlap) {
    return `${cover} Its weighted-average basic shares do not stand in: in the quarter to ${average.overlap.quarterEnd} they were ${average.overlap.weighted.toLocaleString("en-US")} against ${average.overlap.cover.toLocaleString("en-US")} on the cover (one class against all).`;
  }
  if (exclusion?.kind === "weighted_average_above_150" && average) {
    return `${cover} Its weighted-average basic shares do not stand in: the funds' shares come to ${average.percent === null ? "an unknown share" : `${Math.round(average.percent).toLocaleString("en-US")}%`} of them (a count in another class's units).`;
  }
  return cover;
}

/**
 * A company's quarters of fund holdings, every one the standard holds unless `quarters` asks for the newest few: per
 * quarter the later of the standard's two rows (the one with the late reports). `exclusions` (keyed period|rowKind) and
 * `maxAgeDays` say why a share is missing.
 */
export function buildDeskCompanyHolders(params: { cik: number; ticker: string; rows: ThirteenFCompanyQuarter[]; builtAt: string; quarters?: number; exclusions?: Map<string, ThirteenFDenominatorExclusion>; maxAgeDays?: number | null }): DeskCompanyHolders | null {
  const byPeriod = new Map<string, ThirteenFCompanyQuarter>();
  for (const row of params.rows) {
    const held = byPeriod.get(row.period);
    if (!held || row.knownAt > held.knownAt) byPeriod.set(row.period, row);
  }
  const sorted = [...byPeriod.values()].sort((a, b) => a.period.localeCompare(b.period));
  const rows = params.quarters ? sorted.slice(-params.quarters) : sorted;
  if (!rows.length) return null;
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: params.cik, ticker: params.ticker, version: rows[rows.length - 1].buildVersion, builtAt: params.builtAt,
    quarters: rows.map((row) => ({
      period: row.period, knownAt: row.knownAt, holders: row.holders, fundsFiled: row.fundsFiled, fundsInBook: row.fundsInBook, valueUsd: row.valueHeldUsd,
      shareOfStock: row.percentOfSharesOutstanding === null || row.percentAbove100 ? null : row.percentOfSharesOutstanding / 100,
      shareNote: holdersShareNote(row, params.exclusions?.get(`${row.period}|${row.rowKind}`), params.maxAgeDays ?? null),
      entries: row.entries, exits: row.exits, continuing: row.continuingFunds, breadthChange: row.breadthChange,
      sharesBought: row.sharesBought, sharesSold: row.sharesSold, top10Share: row.top10Share,
    })),
  };
}

// --- insiders: the insider standard -----------------------------------------------------------------------------------------

/** One filing of the insider standard's per-company file (only the fields used here). */
export interface InsiderFilingDoc {
  filing: { accessionNo: string; form: string; filingDate: string; buildVersion: string };
  owners: Array<{ ownerName: string; groupId: string; director: boolean; officer: boolean; officerTitle: string | null; tenPercentOwner: boolean; ownerCik?: number | null }>;
  transactions: Array<{
    groupId: string; derivative: boolean; transactionDate: string | null; code: string | null; shares: number | null; price: number | null;
    valueUsd: number | null; plan10b5: boolean; duplicateOf: string | null; flags: string[];
    /** "D" held by the reporting person, "I" held through someone else (a company, a fund, a trust, a spouse). */
    directOrIndirect: string | null;
  }>;
}

/** The standard's consumer rule: a line with one of these flags has no usable dollar value. */
const NO_DOLLARS = new Set(["price_outlier", "equity_swap"]);
const quarterEnd = (date: string): string => {
  const year = Number(date.slice(0, 4)), quarter = Math.ceil(Number(date.slice(5, 7)) / 3);
  return `${year}-${String(quarter * 3).padStart(2, "0")}-${quarter === 1 || quarter === 4 ? 31 : 30}`;
};

/**
 * The stock lines of a company's original insider reports up to `asOf`, each economic trade once: no amended report
 * (separate evidence, not a second trade), no duplicate copy (the standard's links), no derivative line. `usable` says
 * the line has a dollar value the standard does not flag.
 *
 * The standard links copies within one owner group. Related owners who never sign a report together report the same
 * trade in two (a trust "through LOR, Inc." beside LOR itself, two partners "by" their fund, a husband "by spouse"):
 * an open-market line that another group already reported with the same day, shares and price is that trade again
 * where either of the two holds indirectly. Two people's own equal trades (both direct) stay two.
 */
function* insiderStockLines(filings: InsiderFilingDoc[], asOf: string) {
  const reported = new Map<string, Array<{ groupId: string; indirect: boolean }>>();
  for (const { filing, owners, transactions } of filings) {
    if (filing.form.endsWith("/A") || filing.filingDate > asOf) continue;
    for (const line of transactions) {
      if (line.derivative || line.duplicateOf || !line.transactionDate || !line.code) continue;
      if ((line.code === "P" || line.code === "S") && line.shares !== null && line.price !== null) {
        const key = `${line.transactionDate}|${line.code}|${line.shares}|${line.price}`;
        const indirect = line.directOrIndirect === "I";
        const before = reported.get(key) ?? reported.set(key, []).get(key)!;
        if (before.some((other) => other.groupId !== line.groupId && (indirect || other.indirect))) continue;
        before.push({ groupId: line.groupId, indirect });
      }
      const usable = line.valueUsd !== null && line.valueUsd > 0 && line.price !== null && line.price > 0 && !line.flags.some((flag) => NO_DOLLARS.has(flag));
      yield { filing, owners, line, date: line.transactionDate, code: line.code, usable };
    }
  }
}

/** Who reported a line: the first reporting person of its group, how many reported it jointly, and the role. */
function insiderNamed(owners: InsiderFilingDoc["owners"], groupId: string): { owner: string; more: number; role: string | null; ownerCik: number | null } | null {
  const group = owners.filter((owner) => owner.groupId === groupId);
  const named = group[0] ?? owners[0];
  if (!named) return null;
  return { owner: named.ownerName, more: Math.max(0, group.length - 1), role: insiderRole(named), ownerCik: named.ownerCik ?? null };
}

/** A reporting person's role as filed: the officer title, else director, 10% owner or officer. */
function insiderRole(owner: InsiderFilingDoc["owners"][number]): string | null {
  return owner.officerTitle?.trim() || (owner.director ? "Director" : owner.tenPercentOwner ? "10% owner" : owner.officer ? "Officer" : null);
}

/**
 * Every person's insider record across the companies given (DeskInsiderPerson), by the company files' rules: the stock
 * lines of `insiderStockLines`, a jointly filed line counted for each person who signed it. A person is keyed by the
 * SEC CIK the filing gives; owners filed without one are left out. The companies and roles come from every original
 * report naming the person, a trade or not (a Form 3 alone makes them an insider there).
 */
export function buildDeskInsiderPersons(params: { companies: Array<{ cik: number; ticker: string; filings: InsiderFilingDoc[] }>; since: string; asOf: string; builtAt: string; marketLimit?: number; otherLimit?: number }): DeskInsiderPerson[] {
  const { asOf } = params;
  const cents = (value: number) => Math.round(value * 100) / 100;
  type Held = { names: Map<string, string>; companies: Map<number, DeskInsiderPersonCompany & { roleDates: Map<string, string> }>; trades: DeskInsiderPerson["trades"] };
  const people = new Map<number, Held>();
  let version = "";
  const personAt = (owner: InsiderFilingDoc["owners"][number], company: { cik: number; ticker: string }, filed: string) => {
    const cik = owner.ownerCik!;
    const held = people.get(cik) ?? people.set(cik, { names: new Map(), companies: new Map(), trades: [] }).get(cik)!;
    if ((held.names.get(owner.ownerName) ?? "") < filed) held.names.set(owner.ownerName, filed);
    const entry = held.companies.get(company.cik) ?? held.companies.set(company.cik, { cik: company.cik, ticker: company.ticker, roles: [], first: filed, last: filed, trades: 0, bought: 0, sold: 0, roleDates: new Map() }).get(company.cik)!;
    if (filed < entry.first) entry.first = filed;
    if (filed > entry.last) entry.last = filed;
    const role = insiderRole(owner);
    if (role && (entry.roleDates.get(role) ?? "") < filed) entry.roleDates.set(role, filed);
    return { held, entry };
  };
  for (const company of params.companies) {
    for (const { filing, owners } of company.filings) {
      if (filing.form.endsWith("/A") || filing.filingDate > asOf) continue;
      version ||= filing.buildVersion;
      for (const owner of owners) if (owner.ownerCik) personAt(owner, company, filing.filingDate);
    }
    for (const { filing, owners, line, date, code, usable } of insiderStockLines(company.filings, asOf)) {
      const group = owners.filter((owner) => owner.groupId === line.groupId);
      for (const owner of group) {
        if (!owner.ownerCik) continue;
        const { held, entry } = personAt(owner, company, filing.filingDate);
        entry.trades++;
        if (usable && code === "P") entry.bought += line.valueUsd!;
        if (usable && code === "S") entry.sold += line.valueUsd!;
        held.trades.push({
          cik: company.cik, ticker: company.ticker, date, filed: filing.filingDate, owner: owner.ownerName, more: group.length - 1, role: insiderRole(owner),
          code, shares: line.shares, price: line.price, valueUsd: usable ? line.valueUsd : null, plan: line.plan10b5, ownerCik: owner.ownerCik,
        });
      }
    }
  }
  if (!version) return [];
  const newestFirst = (a: DeskInsiderPerson["trades"][number], b: DeskInsiderPerson["trades"][number]) => b.date.localeCompare(a.date) || b.filed.localeCompare(a.filed) || (b.valueUsd ?? 0) - (a.valueUsd ?? 0) || a.ticker.localeCompare(b.ticker);
  return [...people].sort(([a], [b]) => a - b).map(([ownerCik, held]) => {
    const names = [...held.names].sort((a, b) => b[1].localeCompare(a[1]) || a[0].localeCompare(b[0])).map(([name]) => name);
    const trades = held.trades.sort(newestFirst);
    const market = trades.filter((trade) => trade.code === "P" || trade.code === "S");
    const other = trades.filter((trade) => trade.code !== "P" && trade.code !== "S");
    const companies = [...held.companies.values()]
      .map(({ roleDates, ...entry }) => ({ ...entry, roles: [...roleDates].sort((a, b) => b[1].localeCompare(a[1]) || a[0].localeCompare(b[0])).map(([role]) => role), bought: cents(entry.bought), sold: cents(entry.sold) }))
      .sort((a, b) => b.last.localeCompare(a.last) || a.ticker.localeCompare(b.ticker));
    return {
      schemaVersion: DESK_COMPANY_SCHEMA_VERSION, ownerCik, name: names[0], names: names.slice(1, 6), version, since: params.since, asOf, builtAt: params.builtAt,
      companies, trades: [...market.slice(0, params.marketLimit ?? 300), ...other.slice(0, params.otherLimit ?? 150)].sort(newestFirst), tradeCount: trades.length, marketCount: market.length,
    };
  });
}

/**
 * Insider trading across companies, from the same lines as the company files: the open-market purchases and sales
 * (codes P and S) with a usable dollar value. `days` is the recent period (totals, the largest net buyers and
 * sellers); purchases are listed for twice that, and buying windows for a year. A window starts at a purchase and
 * takes every purchase of the next ten days; it counts when two or more different reporting groups bought in it, and
 * the next window starts after it.
 */
export function buildDeskInsiderMarket(params: { companies: Array<{ cik: number; ticker: string; filings: InsiderFilingDoc[] }>; asOf: string; builtAt: string; days?: number }): DeskInsiderMarket | null {
  const { asOf } = params, days = params.days ?? 90;
  const back = (count: number) => new Date(Date.parse(asOf) - count * DAY).toISOString().slice(0, 10);
  const recent = back(days), listed = back(2 * days), yearAgo = back(365);
  const cents = (value: number) => Math.round(value * 100) / 100;
  const purchases: DeskInsiderMarketTrade[] = [];
  const windows: DeskInsiderWindow[] = [];
  const nets: DeskInsiderCompanyNet[] = [];
  const buyers = new Set<string>(), sellers = new Set<string>();
  let version = "", counted = 0;
  for (const company of params.companies) {
    if (!company.filings.length) continue;
    version ||= company.filings[0].filing.buildVersion;
    counted++;
    const net = { bought: 0, sold: 0, buyers: new Set<string>(), sellers: new Set<string>(), soldUnderPlan: 0 };
    const bought: Array<{ date: string; group: string; value: number; role: string | null }> = [];
    for (const { filing, owners, line, date, code, usable } of insiderStockLines(company.filings, asOf)) {
      if (!usable || (code !== "P" && code !== "S") || date > asOf || date <= yearAgo) continue;
      const who = insiderNamed(owners, line.groupId);
      if (code === "P") {
        bought.push({ date, group: line.groupId, value: line.valueUsd!, role: who?.role ?? null });
        if (date > listed && who) purchases.push({ cik: company.cik, ticker: company.ticker, date, filed: filing.filingDate, accession: filing.accessionNo, owner: who.owner, more: who.more, role: who.role, shares: line.shares, price: line.price, valueUsd: cents(line.valueUsd!), ownerCik: who.ownerCik });
      }
      if (date <= recent) continue;
      const key = `${company.cik}:${line.groupId}`;
      if (code === "P") { net.bought += line.valueUsd!; net.buyers.add(line.groupId); buyers.add(key); }
      else { net.sold += line.valueUsd!; net.sellers.add(line.groupId); sellers.add(key); if (line.plan10b5) net.soldUnderPlan += line.valueUsd!; }
    }
    if (net.bought > 0 || net.sold > 0) nets.push({ cik: company.cik, ticker: company.ticker, bought: cents(net.bought), sold: cents(net.sold), buyers: net.buyers.size, sellers: net.sellers.size, soldUnderPlan: cents(net.soldUnderPlan) });
    bought.sort((a, b) => a.date.localeCompare(b.date));
    for (let at = 0; at < bought.length;) {
      const until = new Date(Date.parse(bought[at].date) + 10 * DAY).toISOString().slice(0, 10);
      let end = at;
      while (end + 1 < bought.length && bought[end + 1].date <= until) end++;
      const inside = bought.slice(at, end + 1), groups = new Set(inside.map((item) => item.group));
      if (groups.size >= 2) {
        windows.push({
          cik: company.cik, ticker: company.ticker, start: inside[0].date, end: inside[inside.length - 1].date, insiders: groups.size,
          valueUsd: cents(inside.reduce((sum, item) => sum + item.value, 0)), roles: [...new Set(inside.map((item) => item.role).filter((role): role is string => role !== null))].slice(0, 4),
        });
      }
      at = end + 1;
    }
  }
  if (!version) return null;
  purchases.sort((a, b) => b.date.localeCompare(a.date) || b.valueUsd - a.valueUsd || a.ticker.localeCompare(b.ticker));
  windows.sort((a, b) => b.end.localeCompare(a.end) || b.valueUsd - a.valueUsd || a.ticker.localeCompare(b.ticker));
  const byNet = [...nets].sort((a, b) => (b.bought - b.sold) - (a.bought - a.sold) || a.ticker.localeCompare(b.ticker));
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, version, asOf, builtAt: params.builtAt, companies: counted, days,
    totals: {
      bought: cents(nets.reduce((sum, row) => sum + row.bought, 0)), sold: cents(nets.reduce((sum, row) => sum + row.sold, 0)), buyers: buyers.size, sellers: sellers.size,
      buyingCompanies: nets.filter((row) => row.bought > 0).length, sellingCompanies: nets.filter((row) => row.sold > 0).length, soldUnderPlan: cents(nets.reduce((sum, row) => sum + row.soldUnderPlan, 0)),
    },
    purchases: purchases.slice(0, 60), windows: windows.slice(0, 40),
    netBuyers: byNet.filter((row) => row.bought > row.sold).slice(0, 10), netSellers: byNet.filter((row) => row.sold > row.bought).reverse().slice(0, 10),
  };
}

/**
 * A company's insider transactions for the page: the stock lines of original reports (an amended report is separate
 * evidence, not a second trade), each economic trade once (the standard's duplicate links), no derivative lines.
 * Dollar sums count open-market purchases and sales only (codes P and S) and leave out lines the standard flags.
 * `asOf` is the last filing date the standard holds for any company: the windows end there.
 */
export function buildDeskCompanyInsiders(params: { cik: number; ticker: string; filings: InsiderFilingDoc[]; asOf: string; builtAt: string; years?: number; marketLimit?: number; otherLimit?: number }): DeskCompanyInsiders | null {
  const { asOf } = params;
  const back = (days: number) => new Date(Date.parse(asOf) - days * DAY).toISOString().slice(0, 10);
  const since = back((params.years ?? 3) * 365.25), yearAgo = back(365);
  const ends: string[] = [];
  // twenty calendar quarters ending with the one `asOf` is in: step back three months at a time
  for (let end = quarterEnd(asOf); ends.length < 20; end = quarterEnd(new Date(Date.UTC(Number(end.slice(0, 4)), Number(end.slice(5, 7)) - 4, 15)).toISOString().slice(0, 10))) ends.unshift(end);
  const quarters = new Map(ends.map((end) => [end, { bought: 0, sold: 0, buyers: new Set<string>(), sellers: new Set<string>() }]));
  const year = { bought: 0, sold: 0, buyers: new Set<string>(), sellers: new Set<string>(), soldUnderPlan: 0 };
  const trades: DeskCompanyInsiders["trades"] = [];
  const version = params.filings[0]?.filing.buildVersion ?? "";
  for (const { filing, owners, line, date, code, usable } of insiderStockLines(params.filings, asOf)) {
    if (usable && (code === "P" || code === "S")) {
      const quarter = quarters.get(quarterEnd(date));
      const side = code === "P" ? "bought" : "sold";
      if (quarter) { quarter[side] += line.valueUsd!; quarter[code === "P" ? "buyers" : "sellers"].add(line.groupId); }
      if (date > yearAgo && date <= asOf) {
        year[side] += line.valueUsd!;
        year[code === "P" ? "buyers" : "sellers"].add(line.groupId);
        if (code === "S" && line.plan10b5) year.soldUnderPlan += line.valueUsd!;
      }
    }
    if (filing.filingDate < since) continue;
    const who = insiderNamed(owners, line.groupId);
    if (!who) continue;
    trades.push({ date, filed: filing.filingDate, owner: who.owner, more: who.more, role: who.role, code, shares: line.shares, price: line.price, valueUsd: usable ? line.valueUsd : null, plan: line.plan10b5, ownerCik: who.ownerCik });
  }
  if (!version) return null;
  const newestFirst = (a: DeskCompanyInsiders["trades"][number], b: DeskCompanyInsiders["trades"][number]) => b.date.localeCompare(a.date) || b.filed.localeCompare(a.filed) || (b.valueUsd ?? 0) - (a.valueUsd ?? 0);
  trades.sort(newestFirst);
  // Grants and tax lines outnumber the trades that say something: the open-market ones are kept first, so a
  // purchase of two years ago is not pushed out of the file by this year's vesting lines.
  const market = trades.filter((trade) => trade.code === "P" || trade.code === "S");
  const other = trades.filter((trade) => trade.code !== "P" && trade.code !== "S");
  const kept = [...market.slice(0, params.marketLimit ?? 300), ...other.slice(0, params.otherLimit ?? 150)].sort(newestFirst);
  const cents = (value: number) => Math.round(value * 100) / 100;
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: params.cik, ticker: params.ticker, version, asOf, builtAt: params.builtAt,
    trades: kept, tradeCount: trades.length, marketCount: market.length,
    quarters: ends.map((end) => { const q = quarters.get(end)!; return { quarter: end, bought: cents(q.bought), sold: cents(q.sold), buyers: q.buyers.size, sellers: q.sellers.size }; }),
    year: { bought: cents(year.bought), sold: cents(year.sold), buyers: year.buyers.size, sellers: year.sellers.size, soldUnderPlan: cents(year.soldUnderPlan) },
  };
}

// --- filings: the release calendar --------------------------------------------------------------------------------------------

/** One row of the release calendar's filings files (only the fields used here). */
export interface CalendarFilingRow {
  cik: number;
  accessionNo: string;
  form: string;
  filingDate: string;
  reportDate: string | null;
  acceptedEt: string | null;
  items: string | null;
  isEarningsRelease: boolean;
  primaryDoc: string | null;
  cachedFiles: Array<{ name: string; bytes: number }>;
}

/** A filing as the nightly cache's manifest lists it (worker/edgar-fetch.mts; only the fields used here). */
export interface CachedFilingEntry {
  accessionNo: string;
  form: string;
  filingDate: string;
  reportDate?: string | null;
  primaryDoc?: string | null;
  acceptedEt?: string | null;
  items?: string | null;
}

/**
 * The filings the nightly cache holds beyond the release calendar. The calendar is a pinned research file that ends on
 * the day it was built; the cache is refreshed every night. A cached 10-K, 10-Q or 8-K (or an amendment) is added when
 * the calendar does not list its accession and it was filed on or after the calendar's last day: before that day the
 * calendar is complete and is the only source. An 8-K is an earnings release when its items name 2.02; a cached entry
 * without items (written before the cache kept them) is not marked as one.
 */
export function calendarRowsFromCache(params: { cik: number; calendar: CalendarFilingRow[]; cached: CachedFilingEntry[]; calendarAsOf: string }): CalendarFilingRow[] {
  const listed = new Set(params.calendar.map((row) => row.accessionNo));
  const rows: CalendarFilingRow[] = [];
  for (const entry of params.cached) {
    if (!/^(10-K|10-Q|8-K)(\/A)?$/.test(entry.form) || !/^\d{4}-\d{2}-\d{2}$/.test(entry.filingDate)) continue;
    if (entry.filingDate < params.calendarAsOf || listed.has(entry.accessionNo)) continue;
    listed.add(entry.accessionNo);
    const items = entry.items?.trim() ? entry.items.trim() : null;
    rows.push({
      cik: params.cik, accessionNo: entry.accessionNo, form: entry.form, filingDate: entry.filingDate, reportDate: entry.reportDate?.trim() ? entry.reportDate : null,
      acceptedEt: entry.acceptedEt ?? null, items,
      isEarningsRelease: /^8-K/.test(entry.form) && items !== null && /(^|,)2\.02(,|$)/.test(items.replace(/\s/g, "")),
      primaryDoc: entry.primaryDoc?.trim() ? entry.primaryDoc : null, cachedFiles: [],
    });
  }
  return rows;
}

/** The newest filings across companies: everything filed in the last `days` before the newest filing date, newest first. */
export function buildDeskLatestFilings(params: { companies: DeskCompanyFilings[]; asOf: string; builtAt: string; days?: number }): DeskLatestFilings {
  const days = params.days ?? 90;
  const since = new Date(Date.parse(params.asOf) - days * DAY).toISOString().slice(0, 10);
  const filings: DeskLatestFilings["filings"] = [];
  for (const company of params.companies) {
    for (const filing of company.filings) {
      if (filing.filed < since) break; // a company's list is newest first
      filings.push({ cik: company.cik, ticker: company.ticker, accession: filing.accession, form: filing.form, filed: filing.filed, acceptedEt: filing.acceptedEt, earnings: filing.earnings === true });
    }
  }
  filings.sort((a, b) => b.filed.localeCompare(a.filed) || (b.acceptedEt ?? "").localeCompare(a.acceptedEt ?? "") || b.accession.localeCompare(a.accession));
  return { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, asOf: params.asOf, days, builtAt: params.builtAt, filings };
}

/** A cached exhibit's name: the accession without dashes, ".ex", an optional name, ".htm". Nothing else is ever opened. */
export const EXHIBIT_FILE = /^\d{18}\.ex[A-Za-z0-9._-]{0,80}\.html?$/;

/**
 * A company's reports of the last years, newest first. An earnings release lists its cached exhibits (largest first:
 * the release itself is usually the largest) so the page can show their text; other filings link to the SEC.
 */
export function buildDeskCompanyFilings(params: { cik: number; ticker: string; rows: CalendarFilingRow[]; asOf: string; builtAt: string; years?: number }): DeskCompanyFilings | null {
  const since = new Date(Date.parse(params.asOf) - (params.years ?? 5) * 365.25 * DAY).toISOString().slice(0, 10);
  const seen = new Set<string>();
  const filings: DeskCompanyFilings["filings"] = [];
  for (const row of params.rows) {
    if (row.filingDate < since || row.filingDate > params.asOf || seen.has(row.accessionNo)) continue;
    seen.add(row.accessionNo);
    const stem = row.accessionNo.replaceAll("-", "");
    filings.push({
      accession: row.accessionNo, form: row.form, filed: row.filingDate, acceptedEt: row.acceptedEt, period: row.reportDate,
      items: (row.items ?? "").split(",").map((item) => item.trim()).filter(Boolean), earnings: row.isEarningsRelease, primaryDoc: row.primaryDoc,
      exhibits: row.isEarningsRelease
        ? [...row.cachedFiles].filter((file) => file.name.startsWith(`${stem}.ex`) && EXHIBIT_FILE.test(file.name)).sort((a, b) => b.bytes - a.bytes).map((file) => file.name)
        : [],
    });
  }
  if (!filings.length) return null;
  filings.sort((a, b) => b.filed.localeCompare(a.filed) || (b.acceptedEt ?? "").localeCompare(a.acceptedEt ?? "") || b.accession.localeCompare(a.accession));
  return { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: params.cik, ticker: params.ticker, asOf: params.asOf, builtAt: params.builtAt, filings };
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•", middot: "·", reg: "®", trade: "™", copy: "©", hellip: "…", cent: "¢", sect: "§", deg: "°" };

/**
 * An HTML exhibit as paragraphs of plain text: scripts, styles and hidden XBRL headers dropped, a paragraph per block,
 * a table row per paragraph with its cells set apart by " | ". No markup survives, so the page shows text only.
 */
export function htmlToParagraphs(html: string, limit = 1500): { paragraphs: string[]; truncated: boolean } {
  // an exhibit saved out of the SEC's full submission starts with that file's own header lines (type, sequence, file name) before <TEXT>
  const body = html.search(/<TEXT>/i);
  const text = (body >= 0 ? html.slice(body + 6) : html)
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|head|ix:header)\b[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<\/(td|th)\s*>/gi, "\u0001")
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h[1-6]|\/table|hr)\b[^>]*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replace(/&([a-z]+);/gi, (whole, name) => ENTITIES[name.toLowerCase()] ?? whole);
  const paragraphs: string[] = [];
  for (const raw of text.split("\n")) {
    const cells = raw.split("\u0001").map((cell) => cell.replace(/[\s ]+/g, " ").trim()).filter(Boolean);
    // "$" and ")" get their own cells in release tables: join them back to their numbers
    const line = cells.join(" | ").replace(/\$ \| /g, "$").replace(/\( \| /g, "(").replace(/ \| \)/g, ")").replace(/ \| %/g, "%");
    if (line) paragraphs.push(line);
    if (paragraphs.length >= limit) return { paragraphs, truncated: true };
  }
  return { paragraphs, truncated: false };
}
