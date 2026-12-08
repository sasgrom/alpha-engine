import { describe, expect, it } from "vitest";
import { deskListReturns, LIST_RETURNS_MIN_COMPANIES, LIST_RETURNS_MIN_SESSIONS, unpackListReturns, type LabListReturns } from "./list-returns";

const SESSIONS = LIST_RETURNS_MIN_SESSIONS;
const day = (index: number) => new Date(Date.UTC(2024, 0, 1 + index)).toISOString().slice(0, 10);

/** A lab file of 1,000 companies, written from the highest cik down so the desk file has to sort them. */
function lab(over: Partial<LabListReturns> = {}): LabListReturns {
  const sessions = Array.from({ length: SESSIONS }, (_, index) => day(index));
  const companies = Array.from({ length: LIST_RETURNS_MIN_COMPANIES }, (_, index) => {
    const cik = 2000 - index;
    // company 2000 is listed on the fourth session; every other one has every session
    const x = sessions.map((_, at) => (cik === 2000 && at < 3 ? null : ((cik * 7 + at * 13) % 401) - 200));
    return { cik, ticker: `T${cik}`, n: x.filter((value) => value !== null).length, x };
  });
  return {
    schemaVersion: 1, setup: "lr2", builtAt: "2026-12-08T21:05:51Z",
    window: { from: sessions[0]!, to: sessions.at(-1)!, sessions: SESSIONS }, unit: 0.0001, limit: 32767, recent: 21,
    checks: { failures: [] }, sessions, spy: sessions.map((_, at) => (at % 2 ? 50 : -40)), companies,
    ...over,
  };
}
const build = (file: LabListReturns) => deskListReturns(file, "D:/research/alpha-engine/engine/list-returns/20261208T210551Z", "2026-12-08T21:00:00.000Z");

describe("the desk's file of daily returns", () => {
  it("packs every company's figures in company order and reads them back as returns", () => {
    const source = lab();
    const file = build(source);
    expect(file.schemaVersion).toBe(2);
    expect(file.setup).toBe("lr2");
    expect(file.measuredAt).toBe("2026-12-08T21:05:51Z");
    expect(file.ciks[0]).toBe(1001);
    expect(file.ciks.at(-1)).toBe(2000);
    expect(file.window).toEqual({ from: "2024-01-01", to: day(SESSIONS - 1), sessions: SESSIONS });
    const returns = unpackListReturns(file);
    expect(returns.rows.size).toBe(LIST_RETURNS_MIN_COMPANIES);
    for (const company of [source.companies[0]!, source.companies[400]!, source.companies.at(-1)!]) {
      const row = returns.rows.get(company.cik)!;
      expect(row).toHaveLength(SESSIONS);
      company.x.forEach((value, at) => {
        if (value === null) expect(Number.isNaN(row[at])).toBe(true);
        else expect(row[at]).toBeCloseTo(Math.expm1(value * 0.0001), 6);
      });
    }
    expect(returns.spy[0]).toBeCloseTo(Math.expm1(-0.004), 12);
    expect(returns.spy[1]).toBeCloseTo(Math.expm1(0.005), 12);
  });

  it("keeps the largest and the smallest figure the file can hold", () => {
    const source = lab();
    source.companies[5]!.x[10] = 32767;
    source.companies[5]!.x[11] = -32767;
    const row = unpackListReturns(build(source)).rows.get(source.companies[5]!.cik)!;
    expect(row[10]).toBeCloseTo(Math.expm1(3.2767), 3);
    expect(row[11]).toBeCloseTo(Math.expm1(-3.2767), 6);
  });

  it("refuses a file of another set-up, with failed checks, or with too few companies or sessions", () => {
    expect(() => build(lab({ setup: "lr1" }))).toThrow(/not lr2/);
    expect(() => build(lab({ checks: { failures: ["only 12 companies written"] } }))).toThrow(/checks failed/);
    expect(() => build(lab({ companies: lab().companies.slice(0, 999) }))).toThrow(/fewer than 1000/);
    const short = lab();
    expect(() => build({ ...short, sessions: short.sessions.slice(0, 100) })).toThrow(/fewer than 250/);
    expect(() => build(lab({ unit: 0.001 }))).toThrow(/unit/);
    expect(() => build(lab({ recent: 1 }))).toThrow(/recent sessions/);
  });

  it("refuses sessions out of order, a window that does not match and a hole in SPY", () => {
    const swapped = lab();
    [swapped.sessions[4], swapped.sessions[5]] = [swapped.sessions[5]!, swapped.sessions[4]!];
    expect(() => build(swapped)).toThrow(/not a later day/);
    expect(() => build(lab({ window: { from: "2024-01-02", to: day(SESSIONS - 1), sessions: SESSIONS } }))).toThrow(/window/);
    const hole = lab();
    hole.spy[7] = null;
    expect(() => build(hole)).toThrow(/SPY/);
  });

  it("refuses a figure that is not a whole number in range, a wrong count, a repeated company and no recent return", () => {
    const fraction = lab();
    fraction.companies[3]!.x[9] = 12.5;
    expect(() => build(fraction)).toThrow(/not a whole number in range/);
    const beyond = lab();
    beyond.companies[3]!.x[9] = 40_000;
    expect(() => build(beyond)).toThrow(/not a whole number in range/);
    const count = lab();
    count.companies[3]!.n = 12;
    expect(() => build(count)).toThrow(/states 12 returns/);
    const twice = lab();
    twice.companies[1]!.cik = twice.companies[0]!.cik;
    expect(() => build(twice)).toThrow(/missing or repeated/);
    // a company priced to a few sessions before the end is kept; one without a return in the last 21 sessions is not
    const stale = lab();
    for (let at = SESSIONS - 3; at < SESSIONS; at += 1) stale.companies[3]!.x[at] = null;
    stale.companies[3]!.n -= 3;
    const kept = unpackListReturns(build(stale)).rows.get(stale.companies[3]!.cik)!;
    expect(Number.isNaN(kept[SESSIONS - 1])).toBe(true);
    expect(Number.isNaN(kept[SESSIONS - 4])).toBe(false);
    const gone = lab();
    for (let at = SESSIONS - 21; at < SESSIONS; at += 1) gone.companies[3]!.x[at] = null;
    gone.companies[3]!.n -= 21;
    expect(() => build(gone)).toThrow(/no return in the last 21 sessions/);
  });

  it("refuses packed rows of another size", () => {
    const file = build(lab());
    expect(() => unpackListReturns({ ...file, ciks: file.ciks.slice(1) })).toThrow(/do not match/);
  });
});
