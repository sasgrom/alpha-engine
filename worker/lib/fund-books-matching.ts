/** Deterministic matching and split-basis rules for the fund-book builder. */
import { yahooEventIsSplit, type YahooChartActions } from "./desk-company";

export interface SecurityHistory {
  cusip: string;
  holders: Set<number>[];
  prices: (number | null)[];
}

export interface CompanyHistory extends SecurityHistory {
  company: number;
  factors: number[];
  /** The predecessor security's own filed price per quarter, from the funds that still filed it (null where none did). */
  predecessorPrices?: (number | null)[];
}

export interface QuarterPriceBasis {
  close: number | null;
  periodFactor: number | null;
  candidates: number[];
}

/** Standard as-traded closes and their split indexes, on the latest session's share basis. */
export function standardPriceHistory(csv: string, periods: string[]): QuarterPriceBasis[] | null {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  if (!header) return null;
  const columns = header.split(","), dateIndex = columns.indexOf("date"), closeIndex = columns.indexOf("close"), splitIndex = columns.indexOf("splitIndex");
  if (dateIndex < 0 || closeIndex < 0 || splitIndex < 0) throw new Error("The standard price CSV needs date, close and splitIndex columns");
  const rows = lines.map(line => {
    const fields = line.split(","), value = Number(fields[closeIndex]), index = Number(fields[splitIndex]);
    return { date: fields[dateIndex], close: value > 0 && Number.isFinite(value) ? value : null, splitIndex: index };
  }).filter(row => /^\d{4}-\d{2}-\d{2}$/.test(row.date) && Number.isFinite(row.splitIndex) && row.splitIndex > 0);
  if (!rows.length) return null;
  const today = rows[rows.length - 1].splitIndex;
  let cursor = 0;
  return periods.map(period => {
    while (cursor < rows.length && rows[cursor].date <= period) cursor++;
    const point = cursor ? rows[cursor - 1] : null;
    const close = point?.close && Date.parse(period) - Date.parse(point.date) <= 10 * 86_400_000 ? point.close : null;
    const candidates = [...new Set(rows.filter(row => row.date >= period).map(row => today / row.splitIndex))].sort((a, b) => a - b);
    return { close, periodFactor: point ? today / point.splitIndex : null, candidates };
  });
}

/**
 * Yahoo's closes at the quarter ends on today's share basis, with splits alone taken out, as a 13F filer's price
 * (value ÷ shares) is after a split. Yahoo adjusts its chart closes for every event it lists among its splits, the
 * spin-offs and special distributions it lists as odd ratios included, and for no cash dividend; undoing those
 * distributions leaves the traded price on today's split basis. The latest close on or before each quarter end, at
 * most ten days old. Sessions are stamped at New York's open, so the UTC date is the trading day.
 */
export function yahooSplitOnlyCloses(chart: YahooChartActions, periods: string[]): (number | null)[] | null {
  const result = chart.chart.result?.[0];
  const stamps = result?.timestamp ?? [];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  if (!stamps.length) return null;
  const day = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);
  const distributions = Object.values(result?.events?.splits ?? {})
    .filter(event => event.numerator > 0 && event.denominator > 0 && !yahooEventIsSplit(event.numerator, event.denominator))
    .map(event => ({ date: day(event.date), factor: event.numerator / event.denominator }));
  const sessions: { date: string; close: number }[] = [];
  for (let index = 0; index < stamps.length; index++) {
    const close = closes[index];
    if (typeof close !== "number" || !(close > 0) || !Number.isFinite(close)) continue;
    const date = day(stamps[index]);
    // a distribution dated after the session was taken out of its close
    const factor = distributions.reduce((product, event) => (event.date > date ? product * event.factor : product), 1);
    sessions.push({ date, close: close * factor });
  }
  if (!sessions.length) return null;
  let cursor = 0;
  const out = periods.map(period => {
    while (cursor < sessions.length && sessions[cursor].date <= period) cursor++;
    const point = cursor ? sessions[cursor - 1] : null;
    return point && Date.parse(period) - Date.parse(point.date) <= 10 * 86_400_000 ? point.close : null;
  });
  return out.some(close => close !== null) ? out : null;
}

export interface SuccessorCandidate {
  company: number;
  predecessor: string;
  overlap: number;
  predecessorOverlap: number;
  priceRatio: number;
}

export interface SuccessorMatch extends SuccessorCandidate {
  cusip: string;
  firstQualifiedQuarter: number;
  t0: number;
  factors: number[];
}

export function nearestSplitProduct(value: number, candidates: number[], tolerance = Math.log(1.4)): { ratio: number; error: number } | null {
  if (!(value > 0) || !Number.isFinite(value) || !candidates.length) return null;
  let best: { ratio: number; error: number } | null = null;
  for (const candidate of candidates) {
    if (!(candidate > 0) || !Number.isFinite(candidate)) continue;
    const error = Math.abs(Math.log(value / candidate));
    if (!best || error < best.error || (error === best.error && candidate < best.ratio)) best = { ratio: candidate, error };
  }
  return best && best.error <= tolerance ? best : null;
}

export function positionBasis(
  shares: number,
  value: number,
  close: number | null,
  classFactor: number,
  periodFactor: number | null,
  candidates: number[],
): { factor: number | null; ratio: number | null; matched: boolean } {
  if (!(shares > 0 && value > 0 && close !== null && close > 0 && periodFactor !== null && periodFactor > 0)) return { factor: periodFactor, ratio: null, matched: false };
  const ratio = value / shares / ((close / periodFactor) * classFactor);
  const match = nearestSplitProduct(ratio, candidates.length ? candidates : [periodFactor]);
  return { factor: match?.ratio ?? periodFactor, ratio, matched: match !== null };
}

function successorAt(security: SecurityHistory, company: CompanyHistory, t0: number, minimumHolders: number): (SuccessorCandidate & { factors: number[] }) | null {
  const previous = company.holders[t0 - 1], current = company.holders[t0];
  if (!previous || previous.size < minimumHolders) return null;
  const before = previous.size, after = current?.size ?? 0;
  if (after * 2 > before) return null;
  const shared = [...security.holders[t0]].filter(fund => previous.has(fund)).length;
  const overlap = shared / security.holders[t0].size, predecessorOverlap = shared / before;
  if (overlap < 0.6 || predecessorOverlap < 0.8) return null;
  const close = company.prices[t0], price = security.prices[t0];
  if (price === null || price <= 0) return null;
  // the predecessor's own price in the same quarter, from the funds that still filed it: the same share under a new
  // CUSIP (Qiagen's at each synthetic share repurchase), whatever basis the company's closes stand on
  const own = company.predecessorPrices?.[t0] ?? null;
  const sameShare = own !== null && own > 0 && Math.abs(Math.log(price / own)) <= Math.log(1.02);
  if (!sameShare) {
    if (close === null || close <= 0) return null;
    const candidatesAfter = [...new Set(company.factors.slice(t0))];
    if (!nearestSplitProduct(price / close, candidatesAfter, Math.log(1.02))) return null;
  }
  const priceRatio = close !== null && close > 0 ? price / close : price / own!;
  return { company: company.company, predecessor: company.cusip, overlap, predecessorOverlap, priceRatio, factors: [...company.factors] };
}

export function findSuccessors(
  securities: SecurityHistory[],
  companies: CompanyHistory[] | ((t0: number) => CompanyHistory[]),
  minimumHolders = 3,
): { matches: SuccessorMatch[]; ambiguous: { cusip: string; t0: number; candidates: SuccessorCandidate[] }[] } {
  const matches: SuccessorMatch[] = [], ambiguous: { cusip: string; t0: number; candidates: SuccessorCandidate[] }[] = [];
  for (const security of securities) {
    const firstQualifiedQuarter = security.holders.findIndex(holders => holders.size >= minimumHolders);
    if (firstQualifiedQuarter < 1) continue;
    // Early adopters can cross the holder threshold before the actual succession. Use the first evidenced transition.
    for (let t0 = firstQualifiedQuarter; t0 < security.holders.length; t0++) {
      if (security.holders[t0].size < minimumHolders) continue;
      const histories = typeof companies === "function" ? companies(t0) : companies;
      const candidates = histories.map(company => successorAt(security, company, t0, minimumHolders)).filter(candidate => candidate !== null);
      if (candidates.length === 1) {
        matches.push({ ...candidates[0], cusip: security.cusip, firstQualifiedQuarter, t0 });
        break;
      }
      if (candidates.length > 1) {
        ambiguous.push({ cusip: security.cusip, t0, candidates: candidates.map(({ company, predecessor, overlap, predecessorOverlap, priceRatio }) => ({ company, predecessor, overlap, predecessorOverlap, priceRatio })) });
        break;
      }
    }
  }
  return { matches, ambiguous };
}

// --- another listed class of the same issuer ----------------------------------------------------------------------------------

/** A title of class that names a company's shares (class A, series N, common, ordinary shares). */
const SHARE_TITLE = /\bCL\b|\bCLASS\b|\bSER\b|\bSERIES\b|\bCOM\b|COMMON|\bSHS\b|\bSHARES?\b|\bORD\b|\bSTOCK\b/;
/** Titles that name something else: notes, preferred shares, warrants, rights, units, depositary receipts, convertibles. */
const NOT_SHARE_TITLE = /NOTE|DEB|BOND|CONV|CNV|\bCON\b|%|PFD|\bPF\b|PREF|PERP|\bWT|WARR|\*W|W EXP|RIGHT|\bRTS?\b|UNIT|ADR|ADS|SPON|\bDEP|\bNT\b|\bSR\b|\bCV\b|\bCALL\b|\bPUT\b/;

export function isShareClassTitle(title: string): boolean {
  const upper = title.toUpperCase();
  return SHARE_TITLE.test(upper) && !NOT_SHARE_TITLE.test(upper);
}

/** A CUSIP whose issue number (places 7 and 8) is two digits: an equity issue (notes and bonds carry letters there). */
export function equityIssueNumber(cusip: string): boolean {
  return /^\d\d$/.test(cusip.slice(6, 8));
}

/** The title of class and the issuer's name each wanted CUSIP is filed under in one information table (the first row that names it). */
export function filedTitles(xml: string, wanted: ReadonlySet<string>): Map<string, { title: string; issuer: string }> {
  const titles = new Map<string, { title: string; issuer: string }>();
  for (const entry of xml.split(/<(?:[\w-]+:)?infoTable\b[^>]*>/i).slice(1)) {
    const cusip = /<(?:[\w-]+:)?cusip>\s*([^<\s]+)\s*</i.exec(entry)?.[1]?.toUpperCase().padStart(9, "0");
    if (!cusip || !wanted.has(cusip) || titles.has(cusip)) continue;
    const title = /<(?:[\w-]+:)?titleOfClass>\s*([^<]*?)\s*</i.exec(entry)?.[1];
    const issuer = /<(?:[\w-]+:)?nameOfIssuer>\s*([^<]*?)\s*</i.exec(entry)?.[1] ?? "";
    if (title) titles.set(cusip, { title: title.replace(/&amp;/g, "&"), issuer: issuer.replace(/&amp;/g, "&") });
  }
  return titles;
}

/** Words of a company name that do not tell companies apart: legal forms, a state of incorporation, "new". */
const NAME_NOISE = new Set(["THE", "INC", "INCORPORATED", "CORP", "CORPORATION", "CO", "COMPANY", "LTD", "LIMITED", "PLC", "NV", "SA", "AG", "SE", "LLC", "LP", "DEL", "DE", "NEW", "COM", "CL"]);
function nameWords(name: string): string[] {
  return name.toUpperCase().replace(/\/[A-Z]{2,3}\//g, " ").replace(/&/g, " AND ").replace(/[^A-Z0-9 ]+/g, " ").split(/\s+/).filter((word) => word && !NAME_NOISE.has(word));
}
/** A filer's abbreviation of a word: the same first letter and its letters in order (HLDGS of HOLDINGS, PETE of PETROLEUM). */
function abbreviates(short: string, long: string): boolean {
  if (short === long) return true;
  if (short.length >= long.length || short[0] !== long[0]) return false;
  let at = 0;
  for (const letter of long) if (letter === short[at]) at++;
  return at === short.length;
}

/**
 * Whether the issuer's name a 13F filer gives a security is one of a company's former names, as the SEC lists them
 * (Centennial Resource Development for Permian Resources, JDS Uniphase for Viavi): the first two distinguishing words
 * agree, a filer's abbreviation counting ("CENTENNIAL RESOURCE DEV"). A one-word name has to agree in its word.
 */
export function issuerFormerName(filed: string, formerNames: readonly string[]): boolean {
  const words = nameWords(filed);
  if (!words.length) return false;
  return formerNames.some((name) => {
    const other = nameWords(name);
    if (!other.length || (words.length === 1) !== (other.length === 1)) return false;
    for (let index = 0; index < Math.min(2, words.length, other.length); index++) {
      const [a, b] = [words[index], other[index]];
      if (!(a.length <= b.length ? abbreviates(a, b) : abbreviates(b, a))) return false;
    }
    return true;
  });
}

/**
 * Whether a security's filed prices behave as another listed class of the company's main security: in every tested
 * quarter (both priced) but at most one the price is between half and twice the main's, and from one tested quarter to
 * the next it moves with the main within 10% in at least 85% of the steps. A tracking stock of another group of the
 * same issuer moves on its own and fails; a class at a varying voting premium or discount (HEICO's class A at 0.72 to
 * 0.93 of its common) passes. The one quarter outside the band is an event: Under Armour's class A stood at twice its
 * new class C at 2016-03, when each class A share still carried the class C share distributed in April. At least four
 * tested quarters and three steps.
 */
export function listedClassRecord(prices: (number | null)[], main: (number | null)[], minimumQuarters = 4): { periods: number; pairs: number; together: number; lowest: number; highest: number } | null {
  const tested: number[] = [];
  for (let period = 0; period < prices.length; period++) if (prices[period] && main[period]) tested.push(period);
  if (tested.length < minimumQuarters) return null;
  const ratios = tested.map((period) => prices[period]! / main[period]!);
  const lowest = Math.min(...ratios), highest = Math.max(...ratios);
  if (ratios.filter((ratio) => ratio < 0.5 || ratio > 2).length > 1) return null;
  let pairs = 0, together = 0;
  for (let index = 1; index < ratios.length; index++) {
    pairs++;
    if (Math.abs(ratios[index] / ratios[index - 1] - 1) <= 0.1) together++;
  }
  if (pairs < 3 || together / pairs < 0.85) return null;
  return { periods: tested.length, pairs, together, lowest, highest };
}
