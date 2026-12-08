/**
 * The reference screens' own records, from their log (reference-screen-log.ts; rule r1,
 * docs/engine/REFERENCE_SCREENS.md). The method, fixed before the first reading:
 *   - a screen is formed at the first logged close and then at the last logged close of each calendar month;
 *   - its members are held at equal weight from that close to the next formation's close (the newest logged close
 *     for the open month), with no costs;
 *   - a member's return is its close as traded at the end, times the shares a split or a distribution turned one
 *     share into, plus the cash dividends with ex-dates after the start and up to the end, over its close at the
 *     start. A member without a close at the end keeps its last logged close;
 *   - a month in which a screen has no member returns nothing and is counted;
 *   - beside each screen, by the same method: every company we hold with a close, at equal weight and at the
 *     weights of their market values at the formation.
 * A description of what the published rules did from here on, never a test: the factor test method stands for that.
 */
import type { DeskAnalysis, DeskReferenceScreenRecord } from "../../contracts/desk-company";
import { DESK_REFERENCE_SCREENS } from "../../contracts/desk-company";
import type { ReferenceScreenLogLine } from "./reference-screen-log";

/** Splits (shares for one), distributions (the factor the price was adjusted by) and cash dividends a share by ex-date. */
export interface PriceActions {
  splits: Array<{ date: string; ratio: number }>;
  distributions: Array<{ date: string; factor: number }>;
  dividends: Array<{ date: string; amount: number }>;
}

/** A move of one holding period beyond these bounds with no split or distribution on record is counted for a look. */
export const JUMP_BOUNDS = [-0.45, 0.8] as const;

/** The return of one share bought at the close of `from` and held to the close of `to`, dividends kept as cash. */
export function holdingReturn(closeFrom: number, closeTo: number, from: string, to: string, actions: PriceActions | null): number {
  const within = (date: string) => date > from && date <= to;
  const events = [
    ...(actions?.splits ?? []).filter((event) => within(event.date)).map((event) => ({ date: event.date, shares: event.ratio, cash: 0 })),
    ...(actions?.distributions ?? []).filter((event) => within(event.date)).map((event) => ({ date: event.date, shares: event.factor, cash: 0 })),
    ...(actions?.dividends ?? []).filter((event) => within(event.date)).map((event) => ({ date: event.date, shares: 1, cash: event.amount })),
  ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  let shares = 1, cash = 0;
  for (const event of events) { cash += event.cash * shares; shares *= event.shares; }
  return (closeTo * shares + cash) / closeFrom - 1;
}

/** Lines at which the screens are formed, and the line that ends the last holding period. */
export function formationLines(lines: ReferenceScreenLogLine[]): number[] {
  const last = lines.length - 1;
  if (last < 0) return [];
  const monthEnds = lines.map((line, index) => index).filter((index) => index > 0 && index < last && lines[index].session.slice(0, 7) !== lines[index + 1].session.slice(0, 7));
  return [...new Set([0, ...monthEnds, last])];
}

const compound = (returns: number[]): number => returns.reduce((value, r) => value * (1 + r), 1) - 1;
const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** The records of every screen and of every company we hold; null for an empty log. */
export function referenceScreenRecord(lines: ReferenceScreenLogLine[], actionsOf: (cik: number) => PriceActions | null): DeskAnalysis["record"] {
  if (!lines.length) return null;
  const bounds = formationLines(lines);
  const periods = bounds.slice(0, -1).map((start, index) => ({ start, end: bounds[index + 1] }));
  let jumps = 0;
  const cache = new Map<number, PriceActions | null>();
  const actions = (cik: number) => { if (!cache.has(cik)) cache.set(cik, actionsOf(cik)); return cache.get(cik)!; };
  /** A company's return over a period; null when it had no close at the start. */
  const held = (cik: number, period: { start: number; end: number }): number | null => {
    const closeFrom = lines[period.start].closes[cik];
    if (!(closeFrom > 0)) return null;
    // the last close logged in the period: a company that stopped trading keeps it
    let at = period.end;
    while (at > period.start && !(lines[at].closes[cik] > 0)) at--;
    if (at === period.start) return 0;
    const found = actions(cik);
    const value = holdingReturn(closeFrom, lines[at].closes[cik], lines[period.start].session, lines[at].session, found);
    const explained = [...(found?.splits ?? []), ...(found?.distributions ?? [])].some((event) => event.date > lines[period.start].session && event.date <= lines[at].session);
    if (!explained && (value < JUMP_BOUNDS[0] || value > JUMP_BOUNDS[1])) jumps++;
    return value;
  };

  const universe = periods.map((period) => {
    const rows = Object.keys(lines[period.start].closes).map(Number).map((cik) => ({ cik, value: held(cik, period), weight: lines[period.start].marketValues[cik] ?? 0 })).filter((row): row is { cik: number; value: number; weight: number } => row.value !== null);
    const weighted = rows.filter((row) => row.weight > 0), total = weighted.reduce((sum, row) => sum + row.weight, 0);
    return { equal: rows.length ? mean(rows.map((row) => row.value)) : 0, value: total > 0 ? weighted.reduce((sum, row) => sum + row.value * row.weight, 0) / total : 0 };
  });
  // the universe's unexplained moves are counted once; the screens' members are among them
  const universeJumps = jumps;

  const screens: DeskReferenceScreenRecord[] = DESK_REFERENCE_SCREENS.map((key) => {
    let empty = 0;
    const returns = periods.map((period) => {
      const members = lines[period.start].screens[key].map((cik) => held(cik, period)).filter((value): value is number => value !== null);
      if (!members.length) { empty++; return 0; }
      return mean(members);
    });
    // a log of one close has formed the screens once and has no return yet
    if (!periods.length) return { key, screen: null, formations: 1, empty: lines[0].screens[key].length ? 0 : 1 };
    return { key, screen: compound(returns), formations: periods.length, empty };
  });

  return {
    from: lines[0].session, to: lines.at(-1)!.session, sessions: lines.length,
    equalWeight: periods.length ? compound(universe.map((row) => row.equal)) : null,
    valueWeight: periods.length ? compound(universe.map((row) => row.value)) : null,
    screens, jumps: universeJumps,
  };
}
