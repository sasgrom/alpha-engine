/**
 * Option features for every company we hold with listed options, from each company's latest evening chain in the three
 * Schwab archives (schwab-sp500; schwab for the research 50; schwab-r1000 for the other Russell 1000 companies and
 * former members still listed, since 2026-12-08): the per-expiry-window figures of worker/lib/schwab-features.ts
 * (at-the-money volatility, expected move, skew, put/call open interest), so the desk snapshot can give every company
 * its Options card, the options cone on the price chart and the implied move of the next report.
 *
 * Only a session's own evening capture is read (worker/lib/earnings-moves.ts eveningCaptureDay): the vendor values a
 * chain when it is fetched, and the fetch's later runs (every morning, weekends included) write a file with the last
 * close's quotes valued again at another price and fewer days. A capture counts when it was made from 16:00 Eastern on
 * and its newest quote is of that same day; the company's newest such capture is used, so on a Monday morning the desk
 * keeps Friday evening's figures. Read-only on the archives: a chain whose file no longer matches the manifest's hash
 * is not read; a missing archive stops the build and the previous file stays.
 *
 *   npx tsx scripts/build-option-features-sp500.mts [--out worker/.runs/desk-company/option-features-sp500.json]
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { chainQuoteDay, eveningCaptureDay } from "../worker/lib/earnings-moves";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { buildSchwabFeatureReport, type SchwabPriceCandle, type SchwabTickerFeatures } from "../worker/lib/schwab-features";
import { normalizeSchwabChain, type SchwabMarketSnapshot } from "../worker/lib/schwab-normalize";

const ROOTS = ["D:/research/alpha-engine/schwab-sp500", "D:/research/alpha-engine/schwab", "D:/research/alpha-engine/schwab-r1000"];
/** A capture older than this behind the archives' newest evening capture is stale (a ticker the fetch has stopped finding). */
const STALE_DAYS = 4;
const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const out = path.resolve(arg("--out") ?? "worker/.runs/desk-company/option-features-sp500.json");
const started = Date.now();

interface Capture { root: string; ticker: string; status: string; capturedAt: string; file: string; sourceHash: string; day: string }
const evenings = new Map<string, Capture[]>();
for (const root of ROOTS) {
  const manifestPath = path.join(root, "manifest.json");
  if (!existsSync(manifestPath)) throw new Error(`Schwab archive not reachable: ${root} (is the D: drive mounted?) — the previous file is kept`);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { tickers: Array<Omit<Capture, "root" | "day">> };
  for (const entry of manifest.tickers) {
    if (entry.status !== "complete" || !entry.file?.startsWith("chains/")) continue;
    const day = eveningCaptureDay(entry.capturedAt);
    if (day) evenings.set(entry.ticker, [...(evenings.get(entry.ticker) ?? []), { ...entry, root, day }]);
  }
}
const newest = [...evenings.values()].flat().map((entry) => entry.capturedAt).sort().at(-1);
if (!newest) throw new Error("The chain archives list no complete evening capture: nothing was changed");
const cutoff = new Date(Date.parse(newest) - STALE_DAYS * 86_400_000).toISOString();

const counts = { stale: 0, overwritten: 0, missing: 0, empty: 0, anotherDaysQuotes: 0, earlierEvening: 0 };
const tickers: SchwabTickerFeatures[] = [];
for (const [ticker, list] of [...evenings].sort(([a], [b]) => a.localeCompare(b))) {
  // the newest evening capture that is still the file recorded and holds that evening's quotes
  const candidates = list.filter((entry) => entry.capturedAt >= cutoff).sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  if (!candidates.length) { counts.stale++; continue; }
  let reason: "overwritten" | "missing" | "empty" | "anotherDaysQuotes" | null = null;
  for (const [index, entry] of candidates.entries()) {
    const file = path.resolve(entry.root, entry.file);
    if (!file.startsWith(path.resolve(entry.root) + path.sep)) throw new Error(`The manifest names a file outside the archive: ${entry.file}`);
    if (!existsSync(file)) { reason ??= "missing"; continue; }
    const raw = readFileSync(file, "utf8");
    const normalized = normalizeSchwabChain(raw, entry.capturedAt);
    if (normalized.sourceHash !== entry.sourceHash) { reason ??= "overwritten"; continue; }
    if (!normalized.rows.length) { reason ??= "empty"; continue; }
    // a holiday evening's fetch holds the session before's quotes, valued a day later
    if (chainQuoteDay(raw) !== entry.day) { reason ??= "anotherDaysQuotes"; continue; }
    const snapshot = {
      files: [{ ticker: normalized.rows[0].underlying, file: entry.file, sourceHash: entry.sourceHash, status: entry.status, capturedAt: entry.capturedAt }],
      coverage: { latestCapture: entry.capturedAt },
      generatedAt: entry.capturedAt,
      options: normalized.rows,
    } as unknown as SchwabMarketSnapshot;
    const prices: Record<string, SchwabPriceCandle[]> = {};
    const history = path.join(entry.root, "pricehistory", `${ticker}.json`);
    if (existsSync(history)) {
      try {
        const doc = JSON.parse(readFileSync(history, "utf8")) as { candles?: SchwabPriceCandle[] };
        if (Array.isArray(doc.candles)) prices[normalized.rows[0].underlying] = doc.candles;
      } catch { /* an unreadable price history leaves RV20 null, as in schwab-features */ }
    }
    const [features] = buildSchwabFeatureReport({ snapshot, manifest: { tickers: [{ ticker: normalized.rows[0].underlying }] }, prices, generatedAt: entry.capturedAt }).tickers;
    if (features) {
      tickers.push({ ...features, ticker });
      if (index > 0) counts.earlierEvening++;
      reason = null;
    }
    break;
  }
  if (reason) counts[reason]++;
}
if (tickers.length < evenings.size / 2) throw new Error(`Only ${tickers.length} of ${evenings.size} tickers gave features (${JSON.stringify(counts)}): nothing was changed`);
const newestRead = tickers.map((item) => item.capturedAt).sort().at(-1) ?? newest;
writeJsonAtomic(out, {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  provider: "schwab",
  source: { roots: ROOTS, newestCapture: newestRead },
  coverage: { tickers: tickers.length, rv20Available: tickers.filter((item) => item.rv20 !== null).length, ...counts },
  tickers,
}, true);
console.log(`[option-features-sp500] ${tickers.length} of ${evenings.size} tickers · newest evening capture read ${newestRead} · RV20 ${tickers.filter((item) => item.rv20 !== null).length} · stale ${counts.stale}, overwritten ${counts.overwritten}, missing ${counts.missing}, empty ${counts.empty}, another day's quotes ${counts.anotherDaysQuotes}, an earlier evening used ${counts.earlierEvening} · ${Math.round((Date.now() - started) / 1000)} s → ${out}`);
