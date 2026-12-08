/**
 * The reference screens' log (rule r1, docs/engine/REFERENCE_SCREENS.md): one line a session with every screen's
 * members at that session's official close, and the as-traded close and market value of every company we hold. The
 * file is the point-in-time record the screens' own records are computed from: a line is written once, after the
 * session's closes are stored, and never rewritten. A session is logged only on the evening of its close
 * (sessionLoggable): the members of a line must not know a filing of the next morning. It lives on D: with the
 * research data; a missing drive stops the writer (nothing is started over on C:).
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DESK_REFERENCE_SCREENS, type DeskReferenceScreenKey } from "../../contracts/desk-company";

export const REFERENCE_SCREEN_RULE = "r1";
export const REFERENCE_SCREEN_LOG = "D:/research/alpha-engine/screens/reference-r1.jsonl";

/** A session's line is written within these hours of its close; a later build reads the screens and logs nothing. */
export const REFERENCE_SCREEN_LOG_HOURS = 12;

export interface ReferenceScreenLogLine {
  rule: typeof REFERENCE_SCREEN_RULE;
  session: string;
  builtAt: string;
  /** When the newer of the desk's two company folders was built: the statements the members were read from. */
  statementsBuiltAt: string | null;
  /** CIK to the session's close as traded, for every company whose last price is the session's. */
  closes: Record<string, number>;
  /** CIK to the market value at that close. */
  marketValues: Record<string, number>;
  screens: Record<DeskReferenceScreenKey, number[]>;
  eligible: Record<DeskReferenceScreenKey, number>;
}

const SESSION = /^\d{4}-\d{2}-\d{2}$/;

function checked(value: unknown, where: string): ReferenceScreenLogLine {
  const line = value as Partial<ReferenceScreenLogLine> | null;
  if (!line || line.rule !== REFERENCE_SCREEN_RULE || typeof line.session !== "string" || !SESSION.test(line.session) || !line.closes || !line.marketValues || !line.screens || !line.eligible) throw new Error(`Reference screen log: ${where} is not a line of rule ${REFERENCE_SCREEN_RULE}`);
  for (const key of DESK_REFERENCE_SCREENS) if (!Array.isArray(line.screens[key]) || typeof line.eligible[key] !== "number") throw new Error(`Reference screen log: ${where} lacks the screen ${key}`);
  return line as ReferenceScreenLogLine;
}

/**
 * Whether a build at `now` may log `session`: up to REFERENCE_SCREEN_LOG_HOURS after 21:00 UTC of the session's day
 * (the close in winter, an hour after it in summer). The nightly SEC fetch and the morning's company files come
 * later, so a line holds what was on file at the close.
 */
export function sessionLoggable(session: string, now: number): boolean {
  const close = Date.parse(`${session}T21:00:00Z`);
  return Number.isFinite(close) && now <= close + REFERENCE_SCREEN_LOG_HOURS * 3_600_000;
}

/**
 * Every line of the log, oldest first; an empty list when the file does not exist yet under a root that is there.
 * A root that is away is an error (a drive that dropped is not an empty log), and so is a broken line, never skipped.
 */
export function readReferenceScreenLog(file: string = REFERENCE_SCREEN_LOG): ReferenceScreenLogLine[] {
  if (!existsSync(file)) {
    const root = path.dirname(path.dirname(file));
    if (!existsSync(root)) throw new Error(`Reference screen log: ${root} is not reachable; the log was not read`);
    return [];
  }
  const lines = readFileSync(file, "utf8").split("\n").filter((text) => text.trim() !== "").map((text, index) => {
    try { return checked(JSON.parse(text), `line ${index + 1}`); } catch (error) { throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`); }
  });
  for (let i = 1; i < lines.length; i++) if (lines[i].session <= lines[i - 1].session) throw new Error(`${file}: line ${i + 1} (${lines[i].session}) does not follow ${lines[i - 1].session}`);
  return lines;
}

/**
 * Adds a session's line. "kept" when the session is already logged (the first line of a session stands); an error
 * for a session older than the last one, for a line without closes, and when the folder's drive is away.
 */
export function appendReferenceScreenLog(line: ReferenceScreenLogLine, file: string = REFERENCE_SCREEN_LOG): "appended" | "kept" {
  checked(line, `the line of ${line.session}`);
  if (!Object.keys(line.closes).length) throw new Error(`Reference screen log: the line of ${line.session} has no closes`);
  const folder = path.dirname(file), root = path.dirname(folder);
  // the folder is made only under a root that is there: a drive that is away is a stop
  if (!existsSync(root)) throw new Error(`Reference screen log: ${root} is not reachable; nothing was written`);
  const before = readReferenceScreenLog(file);
  const last = before.at(-1);
  if (last && last.session === line.session) return "kept";
  if (last && last.session > line.session) throw new Error(`Reference screen log: ${line.session} is older than the last logged session ${last.session}`);
  mkdirSync(folder, { recursive: true });
  appendFileSync(file, `${JSON.stringify(line)}\n`, "utf8");
  return "appended";
}
