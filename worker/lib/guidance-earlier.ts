/**
 * The earlier figures a guidance statement itself names.
 *
 * A release that changes its guidance usually says what the guidance was: "between $0.60 and $0.65, down from between
 * $0.82 and $0.88", "Previously $6.75 to $7.15", "from a range of $1.03 to $1.74 to a range of $2.89 to $3.29", or a
 * table row with the current and the earlier range side by side. Those words are the company's own account of the
 * change, so the desk reads them from the statement's quote: a change they confirm needs no second look, and where
 * they name other figures than the desk last read (a changed definition, a release in between that was not read) the
 * change is measured from the release's own.
 *
 * Only what the words settle is read. A lone earlier figure is left alone ("up from $3.56" is as often last year's
 * result as earlier guidance), and so are a statement whose losses are written as positive figures, two measures that
 * share one "versus prior guidance of" (which earlier range is whose is not in the words), and an earlier range more
 * than ten times away from the statement's own (another line's figures, or another unit).
 */

export interface QuoteNumber {
  /** The figure as written; parentheses, a minus sign or the word "negative" make it negative. */
  value: number;
  start: number;
  end: number;
  /** Written with a dollar sign, a decimal point or a thousands comma: a figure, not a footnote mark or a count. */
  figure: boolean;
  /** Followed by a percent sign. */
  percent: boolean;
  /** Written as negative. */
  marked: boolean;
}

const NUMBER = /(\()?(\$)?\s?(\()?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)(\))?(\s?%)?/g;

/** Every number a statement writes, in order. A footnote mark, "(2)", is left out. */
export function quoteNumbers(quote: string): QuoteNumber[] {
  const found: QuoteNumber[] = [];
  for (const match of quote.matchAll(NUMBER)) {
    const [text, outerOpen, dollar, innerOpen, digits, close, percent] = match;
    // the pattern may begin at the space between a dollar sign's place and the digits
    const start = match.index + (text.length - text.trimStart().length), end = match.index + text.length;
    // a digit glued to a word is not a figure of its own ("4Q26", "10-K", "Q3'15")
    if (/[A-Za-z]/.test(quote[start - 1] ?? "") || (!percent && /[A-Za-z]/.test(quote[end] ?? ""))) continue;
    const parenthesized = Boolean((outerOpen || innerOpen) && close);
    const decimal = digits.includes(".") || digits.includes(",");
    // "(2)" after a row name is a footnote; "(2.5)", "$(2)" and "(2)%" are figures
    if (parenthesized && !dollar && !decimal && !percent) continue;
    // a minus sign leads the figure; a hyphen after another figure joins a range
    const lead = quote.slice(0, start);
    const leadingMinus = /[-−]\s?$/.test(lead) && !/[\d)%]\s*[-−]\s?$/.test(lead);
    const worded = /\bnegative\s*$/i.test(lead.slice(-12));
    const value = Number(digits.replaceAll(",", ""));
    if (!Number.isFinite(value)) continue;
    const marked = parenthesized || leadingMinus || worded;
    found.push({ value: marked ? -value : value, start, end, figure: Boolean(dollar) || decimal, percent: Boolean(percent), marked });
  }
  return found;
}

const UNIT_WORDS = String.raw`(?:(?:million|billion|thousand|cents?|per\s+(?:diluted\s+|common\s+|basic\s+)?(?:share|unit)(?:\/unit)?)\s*)*`;
/** What may stand between the two figures of a range. */
const RANGE_JOIN = new RegExp(String.raw`^\s*${UNIT_WORDS}(?:to|and|through|-|–|—)\s*$`, "i");
/** What may stand between an earlier range and the current one in "from A to B": "... per share to a range of". */
const FROM_TO = new RegExp(String.raw`^\s*${UNIT_WORDS},?\s*to\s+(?:a\s+range\s+of\s+|between\s+|approximately\s+)?$`, "i");
const FILLER = String.raw`(?:between|a|the|our|its|range|ranges|of|guidance|outlook|estimate|estimates|expectation|expectations|forecast|was|were|approximately|about|prior|previous|previously|announced|provided|issued|communicated)`;
const CHANGED = String.raw`(?:up|down|increased?|raised?|lowered|reduced|decreased?|updated|revised|narrowed|widened|tightened|changed|improved|adjusted)`;
/**
 * The words that introduce earlier guidance, right before its figures: a change "from" them, or "prior", "previous",
 * "previously". A bare "from" is a span as often as a change ("expected to grow from 19% to 21%", "to range from").
 */
const CUE = new RegExp(String.raw`\b(?:${CHANGED}\s+from|previously|prior|previous)\b(?:[\s,:'"“”‘’(]+${FILLER})*[\s,:'"“”‘’(]*$`, "i");
const FROM = new RegExp(String.raw`\bfrom\b(?:[\s,:'"“”‘’(]+${FILLER})*[\s,:'"“”‘’(]*$`, "i");
const LOSS_WORDS = /\b(?:loss|losses|negative|deficit)\b/i;
/** An earlier range of the same sign more than this many times away from the statement's own is not its earlier guidance. */
const OFF_SCALE = 10;

interface QuoteRange { low: number; high: number; first: number; last: number }

/** Two figures that are one figure as written (a millionth apart at most, for sums of binary fractions). */
export const sameFigure = (a: number, b: number) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
const near = sameFigure;

function rangesOf(quote: string, numbers: QuoteNumber[]): QuoteRange[] {
  const ranges: QuoteRange[] = [];
  for (let index = 0; index + 1 < numbers.length; index++) {
    const a = numbers[index], b = numbers[index + 1];
    if (!RANGE_JOIN.test(quote.slice(a.end, b.start))) continue;
    ranges.push({ low: Math.min(a.value, b.value), high: Math.max(a.value, b.value), first: index, last: index + 1 });
    index++;
  }
  return ranges;
}

/**
 * The earlier range a statement names for the guidance it gives, as written (in the statement's own unit), or null.
 * `now` is the statement's own range in the same unit; `percent` says the measure is written in percent (a margin, a
 * rate, growth), where every number counts; for the others a percentage is a growth rate beside the figure.
 */
export function namedEarlierRange(quote: string, now: { low: number | null; high: number | null }, percent = false): { low: number; high: number } | null {
  if (now.low === null || now.high === null) return null;
  const numbers = quoteNumbers(quote).filter((item) => percent || !item.percent);
  const ranges = rangesOf(quote, numbers);
  const isOwn = (range: QuoteRange) => near(Math.abs(range.low), Math.min(Math.abs(now.low!), Math.abs(now.high!))) && near(Math.abs(range.high), Math.max(Math.abs(now.low!), Math.abs(now.high!)))
    || (near(range.low, now.low!) && near(range.high, now.high!));
  // where the statement's own figures stand: its range, or (a table's cells) the first cell of each bound
  const ownRange = ranges.find(isOwn);
  const cell = (bound: number) => numbers.findIndex((item) => near(Math.abs(item.value), Math.abs(bound)));
  const places = ownRange ? [ownRange.first, ownRange.last] : [cell(now.low), cell(now.high)];
  if (places.some((place) => place < 0)) return null;
  // a loss written as a positive figure leaves the signs to the words
  if (places.some((place) => !near(numbers[place].value, now.low!) && !near(numbers[place].value, now.high!))) return null;
  const firstOwn = Math.min(...places), lastOwn = Math.max(...places);
  const segmentBefore = (range: QuoteRange) => quote.slice(range.first ? numbers[range.first - 1].end : 0, numbers[range.first].start);
  // "$625 Million to $640 Million (Prior $5.15 to $5.35)": a range of the same sign more than ten times away is another line's
  const ownMid = (now.low + now.high) / 2;
  const offScale = (range: QuoteRange) => {
    const mid = (range.low + range.high) / 2;
    return mid * ownMid > 0 && Math.max(Math.abs(mid), Math.abs(ownMid)) > OFF_SCALE * Math.min(Math.abs(mid), Math.abs(ownMid));
  };
  const accept = (range: QuoteRange) => (offScale(range) || (LOSS_WORDS.test(segmentBefore(range)) && !(numbers[range.first].marked && numbers[range.last].marked)) ? null : { low: range.low, high: range.high });
  // "from A to B": the earlier range stands right before the statement's own
  const beforeOwn = ranges.filter((range) => range.last < firstOwn).at(-1);
  if (beforeOwn && !isOwn(beforeOwn) && beforeOwn.last === firstOwn - 1 && FROM_TO.test(quote.slice(numbers[beforeOwn.last].end, numbers[firstOwn].start)) && FROM.test(segmentBefore(beforeOwn))) {
    return accept(beforeOwn);
  }
  // "B, up from A", "B (previously A)", "B versus prior guidance of A": the first range after the statement's own
  const after = ranges.find((range) => range.first > lastOwn);
  if (after && !isOwn(after)) {
    if (!CUE.test(segmentBefore(after))) return null;
    // "EPS of A1 on a GAAP basis and adjusted EPS of B1, versus prior guidance of A0 on a GAAP basis and adjusted EPS
    // of B0": another measure's figures stand before the statement's own and another range follows the earlier one
    const ownAt = ownRange ? ranges.indexOf(ownRange) : -1, afterAt = ranges.indexOf(after);
    const partnerBefore = ownAt > 0 && !CUE.test(segmentBefore(ranges[ownAt - 1]));
    const partnerAfter = afterAt + 1 < ranges.length && !CUE.test(segmentBefore(ranges[afterAt + 1]));
    if (partnerBefore && partnerAfter) return null;
    return accept(after);
  }
  return null;
}

/**
 * Whether a statement repeats both figures of an earlier range beside its own (a table row with the current and the
 * earlier guidance in two columns). Both must be written as figures and differ from the statement's own.
 */
export function repeatsRange(quote: string, earlier: { low: number | null; high: number | null }, now: { low: number | null; high: number | null }, percent = false): boolean {
  if (earlier.low === null || earlier.high === null || near(earlier.low, earlier.high)) return false;
  const own = [now.low, now.high].filter((value): value is number => value !== null).map(Math.abs);
  if ([earlier.low, earlier.high].some((value) => own.some((other) => near(Math.abs(value), other)))) return false;
  const written = quoteNumbers(quote).filter((item) => (percent ? true : item.figure && !item.percent)).map((item) => Math.abs(item.value));
  return [earlier.low, earlier.high].every((value) => written.some((other) => near(other, Math.abs(value))));
}
