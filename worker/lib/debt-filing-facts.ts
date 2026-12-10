/**
 * The maturity table of a 10-K read from the filing's own XBRL instance (rule rf2), for the companies whose SEC
 * companyfacts hold none at their latest 10-K. companyfacts keeps only facts without dimensions, and many companies
 * tag the table on a dimension: Gilead's 2025 10-K tags it for LongtermDebtTypeAxis = SeniorNotesMember, so
 * companyfacts shows its last table in the 10-K for 2020. Where the filing tags no table at all but tags its notes one
 * by one (Eli Lilly: "Notes due 2027"), rule rf3 puts each note in the year it matures (noteMaturities). Pure: the
 * collector (worker/debt-filings-fetch.mts) fetches and stores the instance, the builder reads the stored facts.
 */
import type { DeskDebtMaturities } from "../../contracts/desk-company";
import { DEBT_MATURITY_FAMILIES } from "./debt-maturities";

/** 2: the notes' maturity dates (DebtInstrumentMaturityDate) are kept beside the dollar facts (rule rf3). */
export const DEBT_FILING_FACTS_VERSION = 2;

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

/** A note's maturity date as the instance tags it: DebtInstrumentMaturityDate for one member of DebtInstrumentAxis. */
export interface NoteMaturityDate {
  member: string;
  date: string;
}

/** The axis that names a company's notes one by one. */
export const NOTE_AXIS = "us-gaap:DebtInstrumentAxis";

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

/** The instance's prefixes of the us-gaap taxonomy; throws when the text is not an XBRL instance or declares none. */
function usGaapPrefixes(xml: string): string[] {
  if (!/<(?:[\w-]+:)?xbrl[\s>]/.test(xml)) throw new Error("not an XBRL instance");
  const prefixes = [...xml.matchAll(/xmlns:([\w-]+)="http:\/\/(?:xbrl\.)?fasb\.org\/us-gaap\/\d{4}(?:-\d{2}-\d{2})?"/g)].map((match) => match[1]);
  if (!prefixes.length) throw new Error("the instance declares no us-gaap namespace");
  return prefixes;
}

/**
 * The maturity dates an instance tags for its notes: DebtInstrumentMaturityDate in a context whose only dimension is
 * DebtInstrumentAxis, any period; the first date of a member kept. A date outside YYYY-MM-DD is left out.
 */
export function filingMaturityDates(xml: string): NoteMaturityDate[] {
  const prefixes = usGaapPrefixes(xml);
  const members = new Map<string, string>();
  for (const match of xml.matchAll(/<(?:[\w-]+:)?context\b[^>]*\bid="([^"]+)"[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?context>/g)) {
    const dims = [...match[2].matchAll(/<(?:[\w-]+:)?explicitMember\b[^>]*\bdimension="([^"]+)"[^>]*>([^<]+)<\/(?:[\w-]+:)?explicitMember>/g)];
    if (dims.length !== 1 || /typedMember/.test(match[2]) || dims[0][1].trim() !== NOTE_AXIS) continue;
    members.set(match[1], dims[0][2].trim());
  }
  const out: NoteMaturityDate[] = [];
  const seen = new Set<string>();
  const pattern = new RegExp(`<(?:${prefixes.map((prefix) => prefix.replace(/-/g, "\\-")).join("|")}):DebtInstrumentMaturityDate\\b([^>]*?)>([^<]*)<`, "g");
  for (const match of xml.matchAll(pattern)) {
    const member = members.get(/\bcontextRef="([^"]+)"/.exec(match[1])?.[1] ?? "");
    const date = decode(match[2]);
    if (!member || seen.has(member) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    seen.add(member);
    out.push({ member, date });
  }
  return out;
}

/**
 * The facts of DEBT_FILING_ELEMENTS in an XBRL instance: instants only, US dollars only, nil facts left out, the first
 * of identical element-context pairs kept. Throws when the text is not an XBRL instance or declares no us-gaap prefix.
 */
export function filingFacts(xml: string): FilingFact[] {
  const prefixes = usGaapPrefixes(xml);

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
/**
 * A table built from notes may run only this far above the debt: a company can tag one note under two members
 * (BlackRock: its 4.60% notes as due July 2027 and as due 2027), and a repeat must not pass as a table.
 */
export const NOTES_ABOVE_DEBT = 1.05;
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

const MONTH_NAMES = "(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const MONTH_INDEX = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (value: number) => String(value).padStart(2, "0");
const lastDay = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const UNITS = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const TEENS = ["Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const TWO_DIGITS = `(?:${TEENS.join("|")}|(?:${TENS.join("|")})(?:${UNITS.join("|")})?)`;
const DAY_WORDS = `(?:Thirty(?:One)?|Twenty(?:${UNITS.join("|")})?|${TEENS.join("|")}|${UNITS.join("|")})`;

/** The value of a number from one to ninety-nine written in words ("Nineteen", "TwentySeven"). */
function wordsValue(words: string): number {
  const ten = TENS.findIndex((word) => words.startsWith(word));
  if (ten >= 0) return (ten + 2) * 10 + UNITS.indexOf(words.slice(TENS[ten].length)) + 1;
  const teen = TEENS.indexOf(words);
  return teen >= 0 ? teen + 10 : UNITS.indexOf(words) + 1;
}

/**
 * A member name with the years it spells out in words written in figures ("NotesDueTwoThousandTwentySeven",
 * "NotesDueTwentyTwentyEight": 2027, 2028), and the day between a maturity month and its year as well
 * ("DueMayTwentyFourTwoThousandTwentySeven": DueMay242027).
 */
export function spelledYears(name: string): string {
  const years = name
    .replace(new RegExp(`TwoThousand(?:And)?(${TWO_DIGITS}|${UNITS.join("|")})`, "g"), (_all, words: string) => String(2000 + wordsValue(words)))
    .replace(new RegExp(`Twenty(${TWO_DIGITS})`, "g"), (_all, words: string) => String(2000 + wordsValue(words)));
  return years.replace(new RegExp(`(Due(?:On|In)?${MONTH_NAMES})(${DAY_WORDS})(?=20\\d\\d)`, "g"), (_all, due: string, _month: string, day: string) => `${due}${wordsValue(day)}`);
}

/**
 * The span a note's member name gives for its maturity, or null when the name gives none: "NotesDueMarch2028" (that
 * month), "SeniorNotes3.20PercentDueOctober12026" and "Due1june2030" (that day), "NotesDueFiscal2027" (the fiscal year
 * ending in 2027 on the 10-K's own month and day), "NotesDue2027", "NotesDue20312040" and "SeniorNotes2034" (those
 * calendar years). A year must read 2000 to 2099; one spelled out in words counts the same (spelledYears).
 */
export function nameMaturity(member: string, end: string): { from: string; to: string } | null {
  const name = spelledYears(member.replace(/^[\w-]+:/, "").replace(/Member$/, ""));
  const fiscal = /DueFiscal(?:Year)?(20\d\d)(?:(?:To|Through|And|Thru)?(20\d\d))?/i.exec(name);
  if (fiscal) {
    const monthDay = end.slice(4);
    return { from: `${fiscal[1]}${monthDay}`, to: `${fiscal[2] ?? fiscal[1]}${monthDay}` };
  }
  const dayFirst = new RegExp(`Due(?:On|In)?(\\d{1,2})${MONTH_NAMES}(20\\d\\d)`, "i").exec(name);
  const monthFirst = new RegExp(`Due(?:On|In)?${MONTH_NAMES}(\\d{1,2})?(20\\d\\d)`, "i").exec(name);
  const dated = dayFirst ? { month: dayFirst[2], day: dayFirst[1], year: dayFirst[3] } : monthFirst ? { month: monthFirst[1], day: monthFirst[2], year: monthFirst[3] } : null;
  if (dated) {
    const month = MONTH_INDEX.indexOf(dated.month.slice(0, 3).toLowerCase()) + 1, year = Number(dated.year);
    if (dated.day !== undefined) {
      const day = Number(dated.day);
      if (day < 1 || day > lastDay(year, month)) return null;
      return { from: `${year}-${pad(month)}-${pad(day)}`, to: `${year}-${pad(month)}-${pad(day)}` };
    }
    return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(lastDay(year, month))}` };
  }
  const years = /Due(?:In)?(20\d\d)(?:(?:To|Through|And|Thru)?(20\d\d))?/i.exec(name) ?? /(?:Notes?|Debentures?|Bonds?)(20\d\d)$/.exec(name);
  if (years) return { from: `${years[1]}-01-01`, to: `${years[2] ?? years[1]}-12-31` };
  return null;
}

/**
 * Notes a filing tags twice, under a member that names the maturity month and one that does not, the names otherwise
 * the same (BlackRock: "FourPointSixZeroPercentNotesDueJulyTwoThousandTwentySeven" with the maturity date and the face
 * amount, "FourPointSixZeroPercentNotesDueTwoThousandTwentySeven" with the amount outstanding): each member with the
 * month, mapped to the member without it. A name with two such partners, or two months, is no repeat.
 */
export function noteRepeats(members: string[]): Map<string, string> {
  const groups = new Map<string, { plain: string[]; dated: string[] }>();
  for (const member of members) {
    const name = spelledYears(member.replace(/^[\w-]+:/, "").replace(/Member$/, ""));
    const key = name.replace(new RegExp(`Due(?:On|In)?(?:\\d{1,2})?${MONTH_NAMES}(?:\\d{1,2})?(?=20\\d\\d)`, "i"), "Due");
    const group = groups.get(key) ?? { plain: [], dated: [] };
    (key === name ? group.plain : group.dated).push(member);
    groups.set(key, group);
  }
  const repeats = new Map<string, string>();
  for (const group of groups.values()) if (group.plain.length === 1 && group.dated.length === 1) repeats.set(group.dated[0], group.plain[0]);
  return repeats;
}

const plusYears = (date: string, years: number) => `${Number(date.slice(0, 4)) + years}${date.slice(4)}`;

/** The year of the maturity table a date falls in (0: the next twelve months … 4: year five, 5: after); null on or before `end`. */
export function maturityYear(end: string, date: string): number | null {
  if (date <= end) return null;
  for (let year = 0; year < 5; year += 1) if (date <= plusYears(end, year + 1)) return year;
  return 5;
}

/**
 * The elements that hold a note's amount outstanding at the balance sheet date. The face amount comes last: companies
 * tag a note's face as issued even after redeeming it (ONEOK's 5.85% notes due 2026: face $600M, carrying amount zero
 * at the end of 2025).
 */
const NOTE_AMOUNTS = ["DebtInstrumentCarryingAmount", "LongTermDebt", "SeniorNotes", "SeniorLongTermNotes", "UnsecuredDebt"];

/**
 * The maturity table of a 10-K built from its notes (rule rf3), for a filing that tags no table but tags its notes one by
 * one on DebtInstrumentAxis. Each note's amount at the balance sheet date is its carrying amount (else LongTermDebt,
 * SeniorNotes, SeniorLongTermNotes or UnsecuredDebt, else its noncurrent and current parts added, else its face amount);
 * it goes to the year of its tagged maturity date, else of the span its name gives, when that whole span lies in one
 * year of the table. A note tagged under two members (noteRepeats) counts once, with the amount of the member without
 * the month and the maturity date tagged on either, else the month the other's name gives. A note matured by the balance sheet date, or without a maturity that settles
 * its year, is left out. The table is taken only when the debt at that date is known and the notes so placed hold between
 * TABLE_MIN_COVER and NOTES_ABOVE_DEBT times it. A year no note falls in reads zero.
 */
export function noteMaturities(facts: FilingFact[], dates: NoteMaturityDate[], end: string, filed: string, otherDebt: number | null): DeskDebtMaturities | string {
  const debt = filingDebt(facts, end) ?? otherDebt;
  const at = facts.filter((fact) => fact.instant === end && fact.dims.length === 1 && fact.dims[0][0] === NOTE_AXIS);
  const amounts = new Map<string, number>();
  for (const member of [...new Set(at.map((fact) => fact.dims[0][1]))].sort()) {
    const own = at.filter((fact) => fact.dims[0][1] === member);
    const named = NOTE_AMOUNTS.map((element) => own.find((fact) => fact.element === element)).find((fact) => fact !== undefined);
    const noncurrent = own.find((fact) => fact.element === "LongTermDebtNoncurrent"), current = own.find((fact) => fact.element === "LongTermDebtCurrent");
    const face = own.find((fact) => fact.element === "DebtInstrumentFaceAmount");
    const amount = named ? named.value : noncurrent || current ? (noncurrent?.value ?? 0) + (current?.value ?? 0) : face ? face.value : null;
    if (amount !== null) amounts.set(member, amount);
  }
  if (!amounts.size) return "it tags no notes one by one";
  const exact = new Map(dates.map((item) => [item.member, item.date]));
  const repeats = noteRepeats([...amounts.keys()]);
  const repeated = new Map([...repeats].map(([dated, plain]) => [plain, dated]));
  const due: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 0];
  const placed: string[] = [];
  for (const [member, amount] of amounts) {
    if (repeats.has(member)) continue;
    const twin = repeated.get(member);
    const date = exact.get(member) ?? (twin ? exact.get(twin) : undefined);
    const span = date ? { from: date, to: date } : (twin ? nameMaturity(twin, end) : null) ?? nameMaturity(member, end);
    const from = span ? maturityYear(end, span.from) : null, to = span ? maturityYear(end, span.to) : null;
    if (from === null || from !== to) continue;
    due[from] += amount;
    placed.push(member);
  }
  const total = due.reduce((sum, value) => sum + value, 0);
  const billions = (value: number) => `${(value / 1e9).toFixed(2)}B`;
  if (!placed.length || total <= 0) return `none of the ${amounts.size} notes it tags one by one carries a maturity that settles its year`;
  if (debt === null) return `its notes tagged one by one put ${billions(total)} in years, with the debt unknown`;
  if (total > debt * NOTES_ABOVE_DEBT || total < debt * TABLE_MIN_COVER) return `its notes tagged one by one put ${billions(total)} in years against debt of ${billions(debt)}`;
  return { end, filed, family: "debt", due, total, source: "notes", scope: { label: `${placed.length} ${placed.length === 1 ? "note" : "notes"}`, axis: NOTE_AXIS, members: placed, debtAtEnd: debt } };
}
