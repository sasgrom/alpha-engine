/**
 * The maturity table of a 10-K read from the filing's own XBRL instance (rule rf2), for the companies whose SEC
 * companyfacts hold none at their latest 10-K. companyfacts keeps only facts without dimensions, and many companies
 * tag the table on a dimension: Gilead's 2025 10-K tags it for LongtermDebtTypeAxis = SeniorNotesMember, so
 * companyfacts shows its last table in the 10-K for 2020. Pure: the collector (worker/debt-filings-fetch.mts) fetches
 * and stores the instance, the builder reads the stored facts.
 */
import type { DeskDebtMaturities } from "../../contracts/desk-company";
import { DEBT_MATURITY_FAMILIES } from "./debt-maturities";

export const DEBT_FILING_FACTS_VERSION = 1;

/** The elements read from an instance: the three families of the maturity table, and the debt at the same date. */
export const DEBT_FILING_ELEMENTS: string[] = [
  ...DEBT_MATURITY_FAMILIES.flatMap((family) => family.elements),
  "LongTermDebt",
  "LongTermDebtNoncurrent",
  "LongTermDebtCurrent",
  "DebtCurrent",
  "LongTermDebtAndCapitalLeaseObligations",
  "LongTermDebtAndCapitalLeaseObligationsCurrent",
  "LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities",
  "DebtLongtermAndShorttermCombinedAmount",
  "DebtInstrumentCarryingAmount",
  "DebtInstrumentFaceAmount",
  "SeniorNotes",
  "SeniorLongTermNotes",
  "UnsecuredDebt",
  "Assets",
];

/** One stored filing of the archive (manifest.json of worker/debt-filings-fetch.mts). */
export interface DebtFilingRecord {
  cik: number;
  ticker: string;
  accession: string;
  form: string;
  /** The balance sheet date of the 10-K. */
  end: string;
  filed: string;
  instance: string;
  sha256: string;
  bytes: number;
  facts: number;
  version: number;
  fetchedAt: string;
}

/** One fact of an instance: a us-gaap element in US dollars at an instant, with the context's dimensions. */
export interface FilingFact {
  element: string;
  instant: string;
  /** [axis, member] pairs, prefixes kept ("us-gaap:LongtermDebtTypeAxis", "us-gaap:SeniorNotesMember"); empty when none. */
  dims: [string, string][];
  value: number;
}

/**
 * The instance document of a filing from its file list: the inline filing's extracted instance (`*_htm.xml`), else the
 * largest XML file that is not a linkbase, a schema or EDGAR's own summary. Null when the filing has none.
 */
export function instanceDocument(files: { name: string; size: number }[]): string | null {
  const inline = files.filter((file) => /_htm\.xml$/i.test(file.name));
  if (inline.length === 1) return inline[0].name;
  const plain = files
    .filter((file) => /\.xml$/i.test(file.name))
    .filter((file) => !/(_cal|_def|_lab|_pre|_ref)\.xml$/i.test(file.name) && !/^(FilingSummary|MetaLinks)\b/i.test(file.name) && !/^R\d+\.xml$/i.test(file.name))
    .sort((a, b) => b.size - a.size);
  return inline[0]?.name ?? plain[0]?.name ?? null;
}

const decode = (text: string) => text.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").trim();

/**
 * The facts of DEBT_FILING_ELEMENTS in an XBRL instance: instants only, US dollars only, nil facts left out, the first
 * of identical element-context pairs kept. Throws when the text is not an XBRL instance or declares no us-gaap prefix.
 */
export function filingFacts(xml: string): FilingFact[] {
  if (!/<(?:[\w-]+:)?xbrl[\s>]/.test(xml)) throw new Error("not an XBRL instance");
  const prefixes = [...xml.matchAll(/xmlns:([\w-]+)="http:\/\/(?:xbrl\.)?fasb\.org\/us-gaap\/\d{4}(?:-\d{2}-\d{2})?"/g)].map((match) => match[1]);
  if (!prefixes.length) throw new Error("the instance declares no us-gaap namespace");

  const units = new Map<string, string>();
  for (const match of xml.matchAll(/<(?:[\w-]+:)?unit\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?unit>/g)) {
    const measures = [...match[2].matchAll(/<(?:[\w-]+:)?measure>([^<]+)<\/(?:[\w-]+:)?measure>/g)].map((item) => item[1].trim());
    if (measures.length === 1) units.set(match[1], measures[0]);
  }

  const contexts = new Map<string, { instant: string; dims: [string, string][] }>();
  for (const match of xml.matchAll(/<(?:[\w-]+:)?context\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?context>/g)) {
    const instant = /<(?:[\w-]+:)?instant>\s*([0-9]{4}-[0-9]{2}-[0-9]{2})/.exec(match[2])?.[1];
    if (!instant) continue;
    const dims: [string, string][] = [];
    for (const member of match[2].matchAll(/<(?:[\w-]+:)?explicitMember\b[^>]*\bdimension="([^"]+)"[^>]*>([^<]+)<\/(?:[\w-]+:)?explicitMember>/g)) dims.push([member[1].trim(), member[2].trim()]);
    for (const member of match[2].matchAll(/<(?:[\w-]+:)?typedMember\b[^>]*\bdimension="([^"]+)"[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?typedMember>/g)) dims.push([member[1].trim(), `typed:${decode(member[2].replace(/<[^>]+>/g, ""))}`]);
    contexts.set(match[1], { instant, dims });
  }

  const wanted = new Set(DEBT_FILING_ELEMENTS);
  const seen = new Set<string>();
  const out: FilingFact[] = [];
  const pattern = new RegExp(`<(${prefixes.map((prefix) => prefix.replace(/-/g, "\\-")).join("|")}):(\\w+)\\b([^>]*?)(?:/>|>([^<]*)</\\1:\\2>)`, "g");
  for (const match of xml.matchAll(pattern)) {
    const [, , element, attributes, body] = match;
    if (!wanted.has(element) || body === undefined || /\bxsi:nil="true"/.test(attributes)) continue;
    const context = contexts.get(/\bcontextRef="([^"]+)"/.exec(attributes)?.[1] ?? "");
    const unit = units.get(/\bunitRef="([^"]+)"/.exec(attributes)?.[1] ?? "");
    if (!context || !unit || !/^iso4217:USD$/i.test(unit)) continue;
    const value = Number(decode(body).replace(/,/g, ""));
    if (!Number.isFinite(value)) continue;
    const key = `${element}|${context.instant}|${JSON.stringify(context.dims)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ element, instant: context.instant, dims: context.dims, value });
  }
  return out;
}

/** Axes that split the debt by kind of borrowing: their members are parts that may be added up. */
const PART_AXES = [
  "us-gaap:LongtermDebtTypeAxis",
  "us-gaap:DebtInstrumentAxis",
  "us-gaap:ShortTermDebtTypeAxis",
  "us-gaap:CreditFacilityAxis",
  "us-gaap:LineOfCreditFacilityAxis",
  "us-gaap:FinancialInstrumentAxis",
  "us-gaap:RecourseStatusAxis",
];
/** A table may run this far above the debt it is checked against: principal against carrying amounts, a quarter's change. */
export const TABLE_ABOVE_DEBT = 1.15;
/** A table read for part of the debt must cover at least this share of it: a table of the ABS notes alone is not the company's. */
export const TABLE_MIN_COVER = 0.5;

/** The debt at the table's date as the filing tags it for the whole company: the largest of its totals; null without one. */
export function filingDebt(facts: FilingFact[], end: string): number | null {
  const at = (element: string) => facts.find((fact) => fact.element === element && fact.instant === end && !fact.dims.length)?.value ?? null;
  const both = (a: number | null, b: number | null) => (a === null && b === null ? null : (a ?? 0) + (b ?? 0));
  const totals = [
    at("LongTermDebt"),
    at("DebtLongtermAndShorttermCombinedAmount"),
    at("LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities"),
    both(at("LongTermDebtNoncurrent"), at("LongTermDebtCurrent")),
    both(at("LongTermDebtAndCapitalLeaseObligations"), at("LongTermDebtAndCapitalLeaseObligationsCurrent")),
  ].filter((value): value is number => value !== null && value > 0);
  return totals.length ? Math.max(...totals) : null;
}

/** A label inside a sentence: the first word lowercased unless it is an abbreviation ("ABS notes" stays). */
export function labelInSentence(label: string): string {
  const first = label.split(" ")[0];
  return first === first.toUpperCase() ? label : label[0].toLowerCase() + label.slice(1);
}

/** A member's name in words: "us-gaap:SeniorNotesMember" → "Senior notes". */
export function memberLabel(member: string): string {
  const name = member.replace(/^[\w-]+:/, "").replace(/Member$/, "");
  const words = name.replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/([0-9])([A-Z])/g, "$1 $2").replace(/([A-Z])([A-Z][a-z])/g, "$1 $2").trim().split(/\s+/);
  return words.map((word, index) => (index > 0 && /^[A-Z][a-z]/.test(word) ? word.toLowerCase() : word)).join(" ");
}

/**
 * The maturity table of a 10-K from its own facts (rule rf2), for a company whose companyfacts hold none at that date.
 * Read per family in the order of rule rf1 (long-term debt, rolling, with finance leases):
 * - a table without dimensions (companyfacts can miss a filing) is taken whole;
 * - else the tables tagged on one dimension, grouped by axis, the members of an axis added up (secured and unsecured
 *   debt). An axis is taken only when the debt at that date is known and its table lies between TABLE_MIN_COVER and
 *   TABLE_ABOVE_DEBT times it: a table of the debt of consolidated funds, or a parent's table added to the group's,
 *   runs above it; a table of the ABS notes alone covers too little of it. Of the axes that pass, the largest total
 *   is taken; axes of kinds of borrowing before axes of entities and segments when equal.
 * - Tables on two or more dimensions are not read.
 * `debt` is the filing's own total (filingDebt), else the latest quarter's from the standard fundamentals; null when
 * neither is known. A year no member tags stays empty.
 */
export function filingMaturities(facts: FilingFact[], end: string, filed: string, otherDebt: number | null): DeskDebtMaturities | string {
  const debt = filingDebt(facts, end) ?? otherDebt;
  const refused: string[] = [];
  for (const family of DEBT_MATURITY_FAMILIES) {
    const at = facts.filter((fact) => fact.instant === end && family.elements.includes(fact.element));
    if (!at.length) continue;
    const plain = at.filter((fact) => !fact.dims.length);
    if (plain.length) {
      const due = family.elements.map((element) => plain.find((fact) => fact.element === element)?.value ?? null) as DeskDebtMaturities["due"];
      return { end, filed, family: family.id, due, total: due.reduce<number>((sum, value) => sum + (value ?? 0), 0), source: "filing", scope: null };
    }
    const byAxis = new Map<string, Map<string, FilingFact[]>>();
    for (const fact of at) {
      if (fact.dims.length !== 1) continue;
      const [axis, member] = fact.dims[0];
      const members = byAxis.get(axis) ?? byAxis.set(axis, new Map()).get(axis)!;
      members.set(member, [...(members.get(member) ?? []), fact]);
    }
    const candidates: DeskDebtMaturities[] = [];
    for (const [axis, members] of byAxis) {
      const names = [...members.keys()].sort();
      const due = family.elements.map((element) => {
        const values = names.map((name) => members.get(name)!.find((fact) => fact.element === element)?.value).filter((value): value is number => value !== undefined);
        return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
      }) as DeskDebtMaturities["due"];
      const total = due.reduce<number>((sum, value) => sum + (value ?? 0), 0);
      if (total <= 0 || debt === null || total > debt * TABLE_ABOVE_DEBT || total < debt * TABLE_MIN_COVER) {
        refused.push(`${names.length > 1 ? `${names.length} parts on ${axis.replace(/^[\w-]+:/, "")}` : labelInSentence(memberLabel(names[0]))} summing to ${(total / 1e9).toFixed(2)}B${debt !== null ? ` against debt of ${(debt / 1e9).toFixed(2)}B` : " with the debt unknown"}`);
        continue;
      }
      const words = names.map((name, index) => (index ? labelInSentence(memberLabel(name)) : memberLabel(name)));
      const label = words.length === 1 ? words[0] : words.length <= 3 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : `${words.length} kinds of debt`;
      candidates.push({ end, filed, family: family.id, due, total, source: "filing", scope: { label, axis, members: names, debtAtEnd: debt } });
    }
    if (candidates.length) {
      const rank = (axis: string) => { const index = PART_AXES.indexOf(axis); return index < 0 ? PART_AXES.length : index; };
      candidates.sort((a, b) => b.total - a.total || rank(a.scope!.axis) - rank(b.scope!.axis));
      return candidates[0];
    }
  }
  return refused.length ? `the latest 10-K (balance sheet of ${end}) tags its maturity table only for parts that do not fit its debt: ${refused.join("; ")}` : `the latest 10-K (balance sheet of ${end}) tags no maturity table, in companyfacts or in its own filing`;
}
