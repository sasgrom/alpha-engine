/**
 * The desk's file of daily total returns of every priced company over three years, made from the lab's file
 * (alpha-engine-lab src/research/portfolio/list_returns.py, set-up lr2) for the Portfolio page's risk reading. The
 * lab's file is checked, not trusted: a file of another set-up, with failed checks, too few companies or a figure
 * that is not a whole number in range is refused, so the desk keeps the file it has.
 *
 * A figure x is a day's return of exp(x * unit) - 1. The desk file packs the figures into 16 bits each; the same
 * module unpacks them in the browser, so nothing here needs Node.
 */
import { DESK_COMPANY_SCHEMA_VERSION, type DeskListReturns } from "../../contracts/desk-company";

export const LIST_RETURNS_SETUP = "lr2";
/** Fewer companies than this is a broken file (the panel prices about 1,200). */
export const LIST_RETURNS_MIN_COMPANIES = 1000;
/** Fewer sessions than a year is no window. */
export const LIST_RETURNS_MIN_SESSIONS = 250;
export const LIST_RETURNS_UNIT = 0.0001;
export const LIST_RETURNS_LIMIT = 32767;
/** A company of the file has a return in the last 21 sessions: a list can hold it today. */
export const LIST_RETURNS_RECENT = 21;
/** A session without a return in the packed rows. */
export const LIST_RETURNS_MISSING = -32768;

export interface LabListReturns {
  schemaVersion: number;
  setup: string;
  builtAt: string;
  window: { from: string; to: string; sessions: number };
  unit: number;
  limit: number;
  recent: number;
  checks: { failures: string[] };
  sessions: string[];
  spy: Array<number | null>;
  companies: Array<{ cik: number; ticker?: string | null; n: number; x: Array<number | null> }>;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const figure = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && Math.abs(value) <= LIST_RETURNS_LIMIT;

/** Rows of figures (null = no return that session) as base64 of little-endian 16-bit integers, row after row. */
export function packListReturns(rows: Array<Array<number | null>>, width: number): string {
  const bytes = new Uint8Array(rows.length * width * 2);
  const view = new DataView(bytes.buffer);
  rows.forEach((row, at) => row.forEach((value, index) => view.setInt16((at * width + index) * 2, value ?? LIST_RETURNS_MISSING, true)));
  let binary = "";
  for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(binary);
}

/** The desk file from the lab's file; throws on any defect. `source` is the lab folder, kept for the record. */
export function deskListReturns(lab: LabListReturns, source: string, builtAt: string): DeskListReturns {
  if (lab.schemaVersion !== 1 || lab.setup !== LIST_RETURNS_SETUP) throw new Error(`List returns: set-up ${String(lab.setup)} (schema ${String(lab.schemaVersion)}) is not ${LIST_RETURNS_SETUP}`);
  if (lab.checks?.failures?.length) throw new Error(`List returns: the file's checks failed: ${lab.checks.failures.join("; ")}`);
  if (lab.unit !== LIST_RETURNS_UNIT || lab.limit !== LIST_RETURNS_LIMIT || lab.recent !== LIST_RETURNS_RECENT) throw new Error(`List returns: unit ${String(lab.unit)}, limit ${String(lab.limit)} and recent sessions ${String(lab.recent)} are not the desk's`);
  const sessions = lab.sessions;
  if (!Array.isArray(sessions) || sessions.length < LIST_RETURNS_MIN_SESSIONS) throw new Error(`List returns: ${sessions?.length ?? 0} sessions, fewer than ${LIST_RETURNS_MIN_SESSIONS}`);
  sessions.forEach((day, index) => {
    if (!DAY.test(day) || (index > 0 && day <= sessions[index - 1]!)) throw new Error(`List returns: session ${index} (${String(day)}) is not a later day`);
  });
  const window = lab.window;
  if (!window || window.from !== sessions[0] || window.to !== sessions.at(-1) || window.sessions !== sessions.length) throw new Error("List returns: the window does not match the sessions");
  if (!Array.isArray(lab.spy) || lab.spy.length !== sessions.length || !lab.spy.every(figure)) throw new Error("List returns: SPY has no figure on every session");
  if (!Array.isArray(lab.companies) || lab.companies.length < LIST_RETURNS_MIN_COMPANIES) throw new Error(`List returns: ${lab.companies?.length ?? 0} companies, fewer than ${LIST_RETURNS_MIN_COMPANIES}`);
  const companies = [...lab.companies].sort((a, b) => a.cik - b.cik);
  let previous = 0;
  companies.forEach((company) => {
    const where = `company ${String(company.cik)}`;
    if (!Number.isInteger(company.cik) || company.cik <= previous) throw new Error(`List returns: ${where} is missing or repeated`);
    previous = company.cik;
    if (!Array.isArray(company.x) || company.x.length !== sessions.length) throw new Error(`List returns: ${where} does not have one figure a session`);
    let count = 0;
    company.x.forEach((value, index) => {
      if (value === null) return;
      if (!figure(value)) throw new Error(`List returns: ${where} has a figure that is not a whole number in range on ${sessions[index]}`);
      count += 1;
    });
    if (count !== company.n) throw new Error(`List returns: ${where} states ${String(company.n)} returns and holds ${count}`);
    if (company.x.slice(-LIST_RETURNS_RECENT).every((value) => value === null)) throw new Error(`List returns: ${where} has no return in the last ${LIST_RETURNS_RECENT} sessions`);
  });
  return {
    schemaVersion: DESK_COMPANY_SCHEMA_VERSION, builtAt, measuredAt: lab.builtAt, setup: lab.setup, source,
    window: { from: window.from, to: window.to, sessions: window.sessions }, unit: lab.unit,
    sessions: [...sessions], spy: lab.spy as number[], ciks: companies.map((company) => company.cik), packed: packListReturns(companies.map((company) => company.x), sessions.length),
  };
}

/** The returns as numbers: each company's row of daily returns over the window, NaN where it has none. */
export interface ListReturns {
  sessions: string[];
  spy: Float64Array;
  rows: Map<number, Float32Array>;
}

/** Unpacks the desk file; throws when the packed rows do not have the stated size. */
export function unpackListReturns(file: DeskListReturns): ListReturns {
  const width = file.sessions.length;
  const binary = atob(file.packed);
  if (binary.length !== file.ciks.length * width * 2) throw new Error("List returns: the packed rows do not match the companies and sessions");
  const all = new Float32Array(file.ciks.length * width);
  for (let at = 0; at < all.length; at += 1) {
    const raw = binary.charCodeAt(at * 2) | (binary.charCodeAt(at * 2 + 1) << 8);
    const value = raw >= 0x8000 ? raw - 0x10000 : raw;
    all[at] = value === LIST_RETURNS_MISSING ? Number.NaN : Math.expm1(value * file.unit);
  }
  return {
    sessions: file.sessions,
    spy: Float64Array.from(file.spy, (value) => Math.expm1(value * file.unit)),
    rows: new Map(file.ciks.map((cik, row) => [cik, all.subarray(row * width, (row + 1) * width)])),
  };
}
