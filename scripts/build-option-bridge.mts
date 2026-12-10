/**
 * The desk's implied-volatility readings from DoltHub's chains for the sessions between the option standard o1 and
 * the nightly Schwab chains (for the S&P 500: 29 October to 10 November 2026). o1's DoltHub rows end with the clone's
 * last date when the standard was built (28 October); the Schwab archive of the S&P 500 starts on 11 November. The
 * clone was brought up to date on 9 December 2026 and its 2026 chains exported (worker/dolthub-export-dates.mts) to a
 * separate folder, so the standard's own export stays as it was.
 *
 *   npx tsx scripts/build-option-bridge.mts [--export D:/research/alpha-engine/options-iv-after-o1] [--from 2026-10-01] [--dry-run]
 *
 * Each snapshot is read the way o1 and the desk read a chain (worker/lib/option-reading.ts chainReading, desk reading
 * r4) and assigned to its quote session by o1's rule: of the last session on or before the snapshot's date and the
 * session before it, the one whose close is nearest the options' parity price; a parity price more than 20% from that
 * close is refused (another company under the ticker). Two snapshots of one session: the later one is kept. Readings
 * from --from on are written, so the days the standard also holds check the reading against it (same source, same
 * method). Output: D:/research/alpha-engine/option-desk/dolthub-bridge.r4.json, read by build-option-history.mts for
 * a company's sessions after its last standard reading and before its first Schwab evening. Read-only on every input.
 */
import "dotenv/config";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { getDb } from "../api/queries/connection";
import type { DeskSnapshot } from "../contracts/desk-snapshot";
import { spliceCloses, type Close, type StoredCloseRow } from "../worker/lib/desk-snapshot";
import { parseDoltRow, type DoltCsvRow } from "../worker/lib/dolthub-features";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { chainReading, realized21, samePrice, type BridgeReading, type OptionBridge } from "../worker/lib/option-reading";
import type { SchwabOptionRow } from "../worker/lib/schwab-normalize";

const arg = (name: string) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : null; };
const EXPORT = path.resolve(arg("--export") ?? "D:/research/alpha-engine/options-iv-after-o1");
const FROM = arg("--from") ?? "2026-10-01";
const OUT = "D:/research/alpha-engine/option-desk/dolthub-bridge.r4.json";
const SNAPSHOT = path.resolve("public/reports/desk-snapshot.json");
const dryRun = process.argv.includes("--dry-run");
const log = (line: string) => console.log(`[option-bridge] ${line}`);

const manifestFile = path.join(EXPORT, "manifest.json");
if (!existsSync(manifestFile)) throw new Error(`The DoltHub export is not reachable at ${EXPORT} (is the D: drive away?); nothing was written`);
if (!existsSync(SNAPSHOT)) throw new Error(`${SNAPSHOT} is missing; nothing was written`);
const manifestText = readFileSync(manifestFile, "utf8");
const manifest = JSON.parse(manifestText) as { batches: { ticker: string; year: number; file: string; status: string; sha256: string | null }[] };
const snapshot = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as DeskSnapshot;
const companies = [...snapshot.companies, ...(snapshot.others ?? [])].map((company) => ({ cik: company.cik, ticker: company.ticker }));

// sessions (SPY's) and each company's stored closes, read only
const client = getDb().$client.promise();
const select = async <T,>(sql: string, params: unknown[] = []): Promise<T[]> => {
  if (!/^\s*SELECT\b/i.test(sql)) throw new Error("The bridge reads only");
  const [rows] = await client.query(sql, params);
  return rows as T[];
};
const closesFrom = new Date(Date.parse(`${FROM}T00:00:00Z`) - 60 * 86_400_000).toISOString().slice(0, 10);
const sessions = spliceCloses(await select<StoredCloseRow>("SELECT DATE_FORMAT(date, '%Y-%m-%d') AS date, close, source FROM prices WHERE cik = 0 AND ticker = 'SPY' AND date >= ? AND source IN ('stooq', 'schwab')", [closesFrom])).map((row) => row.date);
const closes = new Map<number, Close[]>();
{
  const rows = await select<StoredCloseRow & { cik: number }>("SELECT cik, DATE_FORMAT(date, '%Y-%m-%d') AS date, close, source FROM prices FORCE INDEX (uq_prices_bar) WHERE date >= ? AND source IN ('stooq', 'schwab') AND cik IN (?)", [closesFrom, companies.map((company) => company.cik)]);
  const byCik = new Map<number, StoredCloseRow[]>();
  for (const row of rows) byCik.set(Number(row.cik), [...(byCik.get(Number(row.cik)) ?? []), row]);
  for (const [cik, list] of byCik) closes.set(cik, spliceCloses(list));
}
await client.end();

/** o1's quote session of a snapshot: of the last session on or before its date and the one before, the nearer close. */
function quoteSession(cik: number, date: string, spot: number): string | null {
  const index = sessions.filter((session) => session <= date).length - 1;
  if (index < 0) return null;
  const candidates = [sessions[index], sessions[index - 1]].filter((session): session is string => !!session);
  let best: { session: string; gap: number } | null = null;
  for (const session of candidates) {
    const close = closes.get(cik)?.find((point) => point.date === session)?.close;
    if (!close) continue;
    const gap = Math.abs(spot / close - 1);
    if (!best || gap < best.gap) best = { session, gap };
  }
  return best && samePrice(spot, closes.get(cik)!.find((point) => point.date === best!.session)!.close) ? best.session : null;
}

const asRow = (row: DoltCsvRow): SchwabOptionRow => {
  const value = (text: string) => (text === "" || !Number.isFinite(Number(text)) ? null : Number(text));
  return {
    symbol: "", osiId: "", underlying: row.act_symbol, expiration: row.expiration, dte: 0, strike: Number(row.strike), putCall: row.call_put.toLowerCase() === "call" ? "CALL" : "PUT",
    bid: value(row.bid), ask: value(row.ask), last: null, mark: null, spread: null, volume: null, openInterest: null, iv: value(row.vol), delta: value(row.delta),
    gamma: value(row.gamma), theta: value(row.theta), vega: value(row.vega), rho: value(row.rho), underlyingPrice: null, delayed: false, sourceHash: "", sourceStatus: "dolthub",
  };
};

const years = [...new Set([Number(FROM.slice(0, 4)), new Date().getUTCFullYear()])];
const out: OptionBridge["companies"] = {};
const counts = { files: 0, snapshots: 0, read: 0, noParity: 0, refused: 0 };
let through = FROM;
for (const company of companies) {
  const folder = company.ticker.replace(/[./]/g, "-");
  const readings = new Map<string, BridgeReading>();
  for (const year of years) {
    const batch = manifest.batches.find((item) => item.ticker === folder && item.year === year && item.status === "done");
    if (!batch) continue;
    const file = path.resolve(EXPORT, batch.file);
    if (!file.startsWith(EXPORT + path.sep) || !existsSync(file)) continue;
    counts.files++;
    const byDate = new Map<string, DoltCsvRow[]>();
    for (const line of readFileSync(file, "utf8").split(/\r?\n/).slice(1)) {
      if (!line || line.slice(0, 10) < FROM) continue;
      const row = parseDoltRow(line);
      byDate.set(row.date, [...(byDate.get(row.date) ?? []), row]);
    }
    for (const [date, rows] of [...byDate].sort(([a], [b]) => a.localeCompare(b))) {
      counts.snapshots++;
      const first = chainReading(rows.map(asRow), `${date}T21:00:00Z`, date);
      if (!first) { counts.noParity++; continue; }
      const session = quoteSession(company.cik, date, first.spot);
      if (!session) { counts.refused++; continue; }
      // read again for the quote session: the days to each expiration count from it
      const reading = session === date ? first : chainReading(rows.map(asRow), `${date}T21:00:00Z`, session);
      if (!reading || reading.iv30 === null) { counts.noParity++; continue; }
      counts.read++;
      readings.set(session, { session, snapshot: date, reading, rv21: realized21(closes.get(company.cik) ?? [], session) });
      if (session > through) through = session;
    }
  }
  if (readings.size) out[String(company.cik)] = [...readings.values()].sort((a, b) => a.session.localeCompare(b.session));
}
log(`${counts.files} files, ${counts.snapshots} snapshots from ${FROM}: ${counts.read} read · ${counts.noParity} without a parity price or 30-day reading · ${counts.refused} refused (price more than 20% from the close)`);
log(`${Object.keys(out).length} companies through ${through}`);
const bridge: OptionBridge = { rule: "r4", builtAt: new Date().toISOString(), export: EXPORT.replace(/\\/g, "/"), exportManifestSha256: createHash("sha256").update(manifestText).digest("hex"), from: FROM, through, companies: out };
if (dryRun) { log("dry run, nothing written"); process.exit(0); }
if (Object.keys(out).length < companies.length * 0.3) throw new Error(`Only ${Object.keys(out).length} companies read: the export looks incomplete; nothing was written`);
writeJsonAtomic(OUT, bridge);
log(`written ${OUT}`);
process.exit(0);
