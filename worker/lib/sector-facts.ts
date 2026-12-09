/**
 * A company's sector figures from its SEC companyfacts document (rule s1; strategy plan of 2026-12-08, stage 2): the
 * lines a bank files that the standard fundamentals do not carry (other sector sets later), read from the company's
 * own XBRL facts in the nightly cache. A description of what the company filed: no total is invented.
 *
 * - **A concept** is one line of the statements under the us-gaap elements companies have filed it by, in order: the
 *   first element of the chain that gives the period is read (src/desk/sector-sets.ts holds the chains).
 * - **Each figure as first reported.** A period is first reported the day the earliest filing gives its anchor
 *   figure (net income for a span of time, total assets for a balance sheet date). A figure counts only when it was
 *   filed that day or within 30 days of it: the report itself or a prompt amendment. Later filings repeat a period
 *   as a comparative, possibly restated, and a figure the company gave only that way is not read: a later report
 *   may re-base the history (Columbia Banking's report for 2023 gives Umpqua's 2021 and 2022 after their merger),
 *   and a table that mixed the two would describe no company. Among the elements of a chain, the first that the
 *   first report gives is read. Keyed on the period's dates, never on companyfacts' fy/fp labels.
 * - **Only the company's own periodic reports are read** (10-K, 10-Q, 20-F, 40-F and their amendments). A
 *   registrant's 8-K can carry another company's statements under the same elements, the same day as its own
 *   report (Pinnacle's of March 2026 carries Synovus's).
 * - **One figure for one line.** Where a concept's elements are names for the same total (`agree`) and a period's
 *   first report gives two that stand more than 2% apart, neither is read and the period is listed in `apart`: a
 *   company may file a total and a part of it under two such elements without a breakdown (East West's charge-offs
 *   of 2022), and nothing in the facts says which is the total.
 * - **Fiscal years** are the annual durations (350 to 380 days) of the set's anchor concept, the last ten.
 * - **The last four quarters**, when a quarter is filed after the last fiscal year: the fiscal year, plus the new
 *   year to date, less the same span a year earlier, all three from one element. A balance is the one at the
 *   quarter's end.
 * - **An average balance** is the mean of the balance sheets the company filed from the period's start to its end
 *   (the year-ends and the quarter-ends between them), or of the start and the end alone where a quarter between
 *   them gives no figure. Daily averages, which the regulators use, are not in the facts.
 */
import type { DeskBankCapital, DeskCompanySectorSet, DeskSectorCompany, DeskSectorPeriod, DeskSectorSets } from "../../contracts/desk-company";

export interface SectorConceptSpec {
  key: string;
  /** A flow runs over the period; a balance stands at its end. */
  kind: "flow" | "balance";
  /** The us-gaap elements the line has been filed by, the first that gives a period wins. */
  tags: readonly string[];
  /** The elements are names for one total: where a period's first report gives two that stand apart, neither is read. */
  agree?: boolean;
}

export interface SectorFactsSpec {
  concepts: readonly SectorConceptSpec[];
  /** The flow whose annual durations are the fiscal years, and the balance whose dates are the balance sheets. */
  anchor: { flow: string; balance: string };
}

export const SECTOR_YEARS = 10;
/** A figure counts for a period when it was filed with the period's first report or within this many days of it. */
export const SECTOR_REPORT_DAYS = 30;
/** How far two elements of an `agree` chain may stand apart and still be one figure. */
export const SECTOR_APART = 0.02;
/** The forms read: the company's own periodic reports and their amendments. */
const REPORTS = /^(10-K|10-KT|10-Q|10-QT|20-F|40-F)(\/A)?$/;

interface Fact { value: number; filed: string }
interface TagFacts { durations: Map<string, Fact>; instants: Map<string, Fact> }

const DAY = 86_400_000;
const span = (start: string, end: string) => Math.round((Date.parse(end) - Date.parse(start)) / DAY);
const shift = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

/** The USD facts of the elements a spec reads, each period at the element's earliest filing. */
function firstFiled(document: unknown, tags: Set<string>): Map<string, TagFacts> {
  const gaap = (document as { facts?: { "us-gaap"?: Record<string, { units?: Record<string, unknown> }> } } | null)?.facts?.["us-gaap"] ?? {};
  const out = new Map<string, TagFacts>();
  for (const tag of tags) {
    const rows = gaap[tag]?.units?.USD;
    if (!Array.isArray(rows)) continue;
    const facts: TagFacts = { durations: new Map(), instants: new Map() };
    for (const row of rows as Array<{ start?: unknown; end?: unknown; val?: unknown; filed?: unknown; form?: unknown }>) {
      if (typeof row.end !== "string" || typeof row.filed !== "string" || typeof row.val !== "number" || !Number.isFinite(row.val)) continue;
      if (typeof row.form !== "string" || !REPORTS.test(row.form)) continue;
      const [into, key] = typeof row.start === "string" ? [facts.durations, `${row.start}|${row.end}`] : [facts.instants, row.end];
      const known = into.get(key);
      if (!known || row.filed < known.filed) into.set(key, { value: row.val, filed: row.filed });
    }
    out.set(tag, facts);
  }
  return out;
}

/**
 * One company's entry of the desk file with the rule and the build it comes from, and its regulatory capital where the
 * capital file is built; null when no set reads the company.
 */
export function companySectorSet(file: DeskSectorSets | null, cik: number, capitalFile: DeskBankCapital | null = null): DeskCompanySectorSet | null {
  const company = file?.companies.find((item) => item.cik === cik);
  if (!file || !company) return null;
  let capital: DeskCompanySectorSet["capital"] = null;
  if (capitalFile) {
    const held = capitalFile.companies.find((item) => item.cik === cik) ?? null;
    const why = held ? null : capitalFile.unread.find((item) => item.cik === cik)?.why ?? "the company was not read when the capital file was built";
    capital = { rule: capitalFile.rule, builtAt: capitalFile.builtAt, source: capitalFile.source, through: capitalFile.files.at(-1)?.end ?? "", company: held, why };
  }
  return { rule: file.rule, builtAt: file.builtAt, source: file.source, company, capital };
}

/**
 * The sector figures of one company; null when the document gives no fiscal year of the anchor concept (a company
 * that files under IFRS has no us-gaap facts at all).
 */
export function sectorFigures(document: unknown, spec: SectorFactsSpec, years: number = SECTOR_YEARS): Pick<DeskSectorCompany, "periods" | "figures" | "averages" | "apart" | "tags"> | null {
  const concept = (key: string) => {
    const found = spec.concepts.find((entry) => entry.key === key);
    if (!found) throw new Error(`Sector figures: the spec has no concept ${key}`);
    return found;
  };
  const facts = firstFiled(document, new Set(spec.concepts.flatMap((entry) => entry.tags)));
  const used = new Map<string, Set<string>>(spec.concepts.map((entry) => [entry.key, new Set()]));
  const use = (key: string, tag: string) => { used.get(key)!.add(tag); };

  // the day each span of time and each balance sheet date was first reported: the earliest filing of the anchor
  const reported = (key: string, kind: "durations" | "instants") => {
    const out = new Map<string, string>();
    for (const tag of concept(key).tags) for (const [at, fact] of facts.get(tag)?.[kind] ?? []) if (!out.has(at) || fact.filed < out.get(at)!) out.set(at, fact.filed);
    return out;
  };
  const spans = reported(spec.anchor.flow, "durations"), sheetDays = reported(spec.anchor.balance, "instants");
  /** An element's figure for a span or a date, when the period's first report (or a prompt amendment) gives it. */
  const read = (tag: string, kind: "durations" | "instants", at: string): number | null => {
    const first = (kind === "durations" ? spans : sheetDays).get(at), fact = facts.get(tag)?.[kind].get(at);
    return first && fact && fact.filed <= shift(first, SECTOR_REPORT_DAYS) ? fact.value : null;
  };

  // fiscal years: the anchor flow's annual durations; of two that end the same day, the one reported first
  const yearly = new Map<string, { start: string; end: string; filed: string }>();
  for (const [key, filed] of spans) {
    const [start, end] = key.split("|");
    const days = span(start, end);
    if (days < 350 || days > 380) continue;
    const known = yearly.get(end);
    if (!known || filed < known.filed) yearly.set(end, { start, end, filed });
  }
  const fiscal = [...yearly.values()].sort((a, b) => a.end.localeCompare(b.end)).slice(-years);
  if (!fiscal.length) return null;

  /** A concept's figure for a span or a date: the first element of the chain that gives it; "apart" where the elements must agree and do not. */
  const pick = (entry: SectorConceptSpec, kind: "durations" | "instants", at: string): { tag: string; value: number } | "apart" | null => {
    let found: { tag: string; value: number } | null = null;
    for (const tag of entry.tags) {
      const value = read(tag, kind, at);
      if (value === null) continue;
      if (!found) { found = { tag, value }; if (!entry.agree) break; continue; }
      if (Math.abs(value - found.value) > SECTOR_APART * Math.max(Math.abs(value), Math.abs(found.value))) return "apart";
    }
    return found;
  };
  const balanceAt = (entry: SectorConceptSpec, date: string): number | null => {
    const fact = pick(entry, "instants", date);
    if (!fact || fact === "apart") return null;
    use(entry.key, fact.tag);
    return fact.value;
  };

  // the last four quarters: the newest year-to-date span reported after the last fiscal year, and the same span a year earlier
  const last = fiscal.at(-1)!;
  const opened = shift(last.end, 1);
  let trailing: { now: [string, string]; before: [string, string]; filed: string } | null = null;
  let newest: { end: string; filed: string } | null = null;
  for (const [key, filed] of spans) {
    const [start, end] = key.split("|");
    if (start === opened && span(start, end) < 350 && (!newest || end > newest.end)) newest = { end, filed };
  }
  if (newest) {
    const length = span(opened, newest.end);
    const before = [...spans.keys()].map((key) => key.split("|")).find(([start, end]) => start === last.start && Math.abs(span(start, end) - length) <= 7);
    if (before) trailing = { now: [opened, newest.end], before: [before[0], before[1]], filed: newest.filed };
  }

  const periods: DeskSectorPeriod[] = fiscal.map((year) => ({ start: year.start, end: year.end, trailing: false, filed: year.filed }));
  if (trailing) periods.push({ start: shift(trailing.before[1], 1), end: trailing.now[1], trailing: true, filed: trailing.filed });

  // the company's balance sheet dates, for the averages
  const sheets = [...sheetDays.keys()].sort();

  const figures: DeskSectorCompany["figures"] = {}, averages: DeskSectorCompany["averages"] = {}, apart: DeskSectorCompany["apart"] = {};
  for (const entry of spec.concepts) {
    const stands = (index: number) => { (apart[entry.key] ??= []).push(index); return null; };
    if (entry.kind === "flow") {
      figures[entry.key] = periods.map((period, index) => {
        if (!period.trailing) {
          const fact = pick(entry, "durations", `${period.start}|${period.end}`);
          if (fact === "apart") return stands(index);
          if (fact) use(entry.key, fact.tag);
          return fact?.value ?? null;
        }
        const spansOf = [[last.start, last.end], trailing!.now, trailing!.before];
        if (spansOf.some(([start, end]) => pick(entry, "durations", `${start}|${end}`) === "apart")) return stands(index);
        // one element for the year, the new year to date and the same span a year earlier
        for (const tag of entry.tags) {
          const of = (start: string, end: string) => read(tag, "durations", `${start}|${end}`);
          const year = of(last.start, last.end), now = of(...trailing!.now), before = of(...trailing!.before);
          if (year !== null && now !== null && before !== null) { use(entry.key, tag); return year + now - before; }
        }
        return null;
      });
      continue;
    }
    figures[entry.key] = periods.map((period, index) => (pick(entry, "instants", period.end) === "apart" ? stands(index) : balanceAt(entry, period.end)));
    averages[entry.key] = periods.map((period) => {
      const opening = shift(period.start, -1);
      const start = balanceAt(entry, opening), end = balanceAt(entry, period.end);
      if (start === null || end === null) return null;
      const between = sheets.filter((date) => date > opening && date < period.end).map((date) => balanceAt(entry, date));
      const points = between.every((value) => value !== null) ? [start, ...(between as number[]), end] : [start, end];
      return points.reduce((sum, value) => sum + value, 0) / points.length;
    });
  }
  // the elements read, in the chain's order
  return { periods, figures, averages, apart, tags: Object.fromEntries(spec.concepts.map((entry) => [entry.key, entry.tags.filter((tag) => used.get(entry.key)!.has(tag))])) };
}
