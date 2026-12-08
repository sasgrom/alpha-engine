/**
 * The Screener's analysis file and the reference screens' log (jobs desk-analysis and desk-analysis-statements;
 * research input, no production write and no database write).
 *
 *   npx tsx scripts/build-desk-analysis.mts [--no-log] [--out <file>]
 *
 * 1. Reads the desk snapshot (prices, market values, sectors of every company we hold), the Screener's files and the
 *    statements files of both desk folders, the red flags and quality profiles, and the macro card's file (the
 *    10-year Treasury yield and the CPI).
 * 2. Reads every company by the company page's own modules (src/desk/analysis-screen.ts) and forms the reference
 *    screens over the rows (src/desk/reference-screens.ts, rule r1).
 * 3. When the snapshot holds a session's official closes, that session is not logged yet and the build runs on the
 *    evening of that close (within 12 hours: before the nightly SEC fetch and the morning's company files), adds
 *    its line to the screens' log on D: (worker/lib/reference-screen-log.ts): members, closes and market values,
 *    written once. A snapshot with live prices is read too, marked provisional, and never logged. --no-log skips
 *    this step (the morning job desk-analysis-statements).
 * 4. Computes the screens' records from the log and the desk's corporate actions files
 *    (worker/lib/reference-screen-record.ts) and writes worker/.runs/desk-company/analysis.json atomically.
 * A missing input, an unreadable log (D: may be away) or a read count that fell by a tenth stops the build and
 * leaves the desk's file as it was.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskAnalysis, type DeskCompanyActions, type DeskCompanyProfiles, type DeskCompanyStatements, type DeskReferenceScreenKey, type DeskScreen, type DeskScreenCompany } from "../contracts/desk-company";
import type { DeskCompany, DeskSnapshot } from "../contracts/desk-snapshot";
import { analysisRow } from "../src/desk/analysis-screen";
import { magicFormula } from "../src/desk/magic-formula";
import { eps, pe } from "../src/desk/per-share";
import { referenceScreens } from "../src/desk/reference-screens";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { appendReferenceScreenLog, readReferenceScreenLog, REFERENCE_SCREEN_LOG, REFERENCE_SCREEN_LOG_HOURS, REFERENCE_SCREEN_RULE, sessionLoggable } from "../worker/lib/reference-screen-log";
import { referenceScreenRecord } from "../worker/lib/reference-screen-record";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const ROOTS = [path.resolve("worker/.runs/desk-company"), path.resolve("worker/.runs/desk-company-r1000")];
const OUT = path.resolve(arg("--out") ?? "worker/.runs/desk-company/analysis.json");
const LOG = arg("--log") ?? REFERENCE_SCREEN_LOG;
const SNAPSHOT = path.resolve("public/reports/desk-snapshot.json");
const MACRO = path.resolve("worker/.runs/desk-macro.json");

const need = <T,>(file: string, what: string): T => {
  if (!existsSync(file)) throw new Error(`Desk analysis: ${what} not found at ${file}; the desk file is kept`);
  return JSON.parse(readFileSync(file, "utf8")) as T;
};
/** A per-company file of the first desk folder that holds it. */
const companyFile = <T,>(kind: string, cik: number): T | null => {
  const file = ROOTS.map((root) => path.join(root, kind, `${cik}.json`)).find(existsSync);
  return file ? JSON.parse(readFileSync(file, "utf8")) as T : null;
};

const snapshot = need<DeskSnapshot>(SNAPSHOT, "the desk snapshot");
const companies: DeskCompany[] = [...snapshot.companies, ...(snapshot.others ?? [])];
if (!companies.length) throw new Error("Desk analysis: the snapshot lists no company; the desk file is kept");
const screenRows = new Map<number, DeskScreenCompany>();
for (const root of ROOTS) for (const row of need<DeskScreen>(path.join(root, "screen.json"), "the Screener's file").companies) if (!screenRows.has(row.cik)) screenRows.set(row.cik, row);
const profiles = need<DeskCompanyProfiles>(path.join(ROOTS[0], "company-profile.json"), "the company profiles");
const profileOf = new Map(profiles.companies.map((row) => [row.cik, row]));
const macro = existsSync(MACRO) ? JSON.parse(readFileSync(MACRO, "utf8")) as { series: Array<{ seriesId: string; value: number | null; date: string }> } : null;
const point = (id: string) => macro?.series.find((row) => row.seriesId === id) ?? null;
const dgs10 = point("DGS10"), cpi = point("CPIAUCSL");
const treasury = dgs10 && dgs10.value !== null ? { value: dgs10.value, date: dgs10.date } : null;

const magic = magicFormula([...screenRows.values()], companies.map((company) => ({ cik: company.cik, sector: company.sector ?? null, marketValue: company.marketCap ?? null })));
/** Seven significant digits: the file feeds a table, and the screens are formed from the figures as the file stores them. */
const stored = <T,>(value: T): T => JSON.parse(JSON.stringify(value, (_key, entry: unknown) => (typeof entry === "number" && !Number.isInteger(entry) ? Number(entry.toPrecision(7)) : entry))) as T;
let read = 0;
const rows = companies.map((company) => {
  const data = companyFile<DeskCompanyStatements>("statements", company.cik);
  if (data) read++;
  const screen = screenRows.get(company.cik) ?? null, perShare = { close: company.close, pe: company.pe, epsTtm: company.epsTtm, screen };
  return stored(analysisRow(company.cik, data, profileOf.get(company.cik) ?? null, {
    sector: company.sector ?? null, industry: company.industry ?? null, marketValue: company.marketCap ?? null, close: company.close ?? null, eps: eps(perShare), pe: pe(perShare),
    dividendsLastYear: screen?.dividendsLastYear ?? null, magic: magic.get(company.cik) ?? null, treasury, cpi: cpi?.value ?? null,
    distributed: screen?.distributed ?? null,
  }));
});
const previous = existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) as DeskAnalysis : null;
if (previous && read < previous.read * 0.9) throw new Error(`Desk analysis: ${read} companies with statements against ${previous.read} in the file before; the desk file is kept`);

const { screens, bookToMarketCut } = referenceScreens(rows, new Map(companies.map((company) => [company.cik, company.sector ?? null])));
const now = Date.now(), builtAt = new Date(now).toISOString();
const provisional = Boolean(snapshot.live);
/** The newer of the two company folders' build times: the statements every row was read from. */
const statementsBuiltAt = ROOTS.map((root) => path.join(root, "index.json")).filter(existsSync).map((file) => (JSON.parse(readFileSync(file, "utf8")) as { builtAt?: string }).builtAt ?? "").sort().at(-1) || null;

// the log: read first (a drive that is away stops the build here), then this session's line when its closes are official
let lines = readReferenceScreenLog(LOG);
// a log shorter than the one the file before was built from is a lost or replaced log, never a fresh start
if (previous?.record && lines.length < previous.record.sessions) throw new Error(`Desk analysis: the log at ${LOG} holds ${lines.length} sessions against ${previous.record.sessions} at the build before; the desk file is kept`);
let logged = "not logged: live prices";
if (process.argv.includes("--no-log")) logged = "not logged: --no-log";
else if (!provisional && !sessionLoggable(snapshot.session, now)) logged = `not logged: more than ${REFERENCE_SCREEN_LOG_HOURS} hours after the close of ${snapshot.session}`;
else if (!provisional) {
  const priced = companies.filter((company) => company.lastDate === snapshot.session && company.close > 0);
  const result = appendReferenceScreenLog({
    rule: REFERENCE_SCREEN_RULE, session: snapshot.session, builtAt, statementsBuiltAt,
    closes: Object.fromEntries(priced.map((company) => [company.cik, company.close])),
    marketValues: Object.fromEntries(priced.filter((company) => (company.marketCap ?? 0) > 0).map((company) => [company.cik, company.marketCap])),
    screens: Object.fromEntries(screens.map((screen) => [screen.key, screen.members])) as Record<DeskReferenceScreenKey, number[]>,
    eligible: Object.fromEntries(screens.map((screen) => [screen.key, screen.eligible])) as Record<DeskReferenceScreenKey, number>,
  }, LOG);
  logged = result === "appended" ? `logged ${snapshot.session}` : `${snapshot.session} already logged`;
  if (result === "appended") lines = readReferenceScreenLog(LOG);
}
const record = referenceScreenRecord(lines, (cik) => companyFile<DeskCompanyActions>("actions", cik));

const file: DeskAnalysis = {
  schemaVersion: DESK_COMPANY_SCHEMA_VERSION, builtAt, session: snapshot.session, provisional, pricesAsOf: snapshot.live?.asOf ?? null,
  treasury, read, companies: rows, screens, bookToMarketCut: bookToMarketCut === null ? null : Number(bookToMarketCut.toPrecision(7)), avoidTest: profiles.tests.two, record,
};
writeJsonAtomic(OUT, file);
console.log(`[desk-analysis] ${rows.length} companies, ${read} with statements · close of ${snapshot.session}${provisional ? " (live prices)" : ""} · ${screens.map((screen) => `${screen.key} ${screen.members.length}/${screen.eligible}`).join(", ")} · ${logged} · record ${record ? `${record.sessions} closes from ${record.from}` : "none"} · ${OUT}`);
