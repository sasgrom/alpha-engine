/**
 * Option features for the S&P 500 companies outside the research 50, from each company's latest evening chain in the
 * schwab-sp500 archive: the same per-expiry-window figures the research companies get from schwab-features
 * (at-the-money volatility, expected move, skew, put/call open interest; worker/lib/schwab-features.ts), so the desk
 * snapshot can give every S&P 500 company its Options card, the options cone on the price chart and the implied move of
 * the next report. Read-only on the archive: a chain whose file no longer matches the manifest's hash is not read; a
 * missing archive stops the build and the previous file stays.
 *
 *   npx tsx scripts/build-option-features-sp500.mts [--out worker/.runs/desk-company/option-features-sp500.json]
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { buildSchwabFeatureReport, type SchwabPriceCandle, type SchwabTickerFeatures } from "../worker/lib/schwab-features";
import { normalizeSchwabChain, type SchwabMarketSnapshot } from "../worker/lib/schwab-normalize";

const ROOT = "D:/research/alpha-engine/schwab-sp500";
/** A capture older than this behind the archive's newest is stale (a ticker the fetch has stopped finding). */
const STALE_DAYS = 4;
const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const out = path.resolve(arg("--out") ?? "worker/.runs/desk-company/option-features-sp500.json");
const started = Date.now();

const manifestPath = path.join(ROOT, "manifest.json");
if (!existsSync(manifestPath)) throw new Error(`Schwab archive not reachable: ${ROOT} (is the D: drive mounted?) — the previous file is kept`);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { tickers: Array<{ ticker: string; status: string; capturedAt: string; file: string; sourceHash: string }> };
const latest = new Map<string, (typeof manifest.tickers)[number]>();
for (const entry of manifest.tickers) {
  if (entry.status !== "complete" || !entry.file?.startsWith("chains/")) continue;
  const current = latest.get(entry.ticker);
  if (!current || entry.capturedAt > current.capturedAt) latest.set(entry.ticker, entry);
}
const newest = [...latest.values()].map((entry) => entry.capturedAt).sort().at(-1);
if (!newest) throw new Error("The S&P 500 chain archive lists no complete capture: nothing was changed");
const cutoff = new Date(Date.parse(newest) - STALE_DAYS * 86_400_000).toISOString();

const counts = { stale: 0, overwritten: 0, missing: 0, empty: 0 };
const tickers: SchwabTickerFeatures[] = [];
for (const [ticker, entry] of [...latest].sort(([a], [b]) => a.localeCompare(b))) {
  if (entry.capturedAt < cutoff) { counts.stale++; continue; }
  const file = path.resolve(ROOT, entry.file);
  if (!file.startsWith(path.resolve(ROOT) + path.sep)) throw new Error(`The manifest names a file outside the archive: ${entry.file}`);
  if (!existsSync(file)) { counts.missing++; continue; }
  const normalized = normalizeSchwabChain(readFileSync(file, "utf8"), entry.capturedAt);
  if (normalized.sourceHash !== entry.sourceHash) { counts.overwritten++; continue; }
  if (!normalized.rows.length) { counts.empty++; continue; }
  const snapshot = {
    files: [{ ticker: normalized.rows[0].underlying, file: entry.file, sourceHash: entry.sourceHash, status: entry.status, capturedAt: entry.capturedAt }],
    coverage: { latestCapture: entry.capturedAt },
    generatedAt: entry.capturedAt,
    options: normalized.rows,
  } as unknown as SchwabMarketSnapshot;
  const prices: Record<string, SchwabPriceCandle[]> = {};
  const history = path.join(ROOT, "pricehistory", `${ticker}.json`);
  if (existsSync(history)) {
    try {
      const doc = JSON.parse(readFileSync(history, "utf8")) as { candles?: SchwabPriceCandle[] };
      if (Array.isArray(doc.candles)) prices[normalized.rows[0].underlying] = doc.candles;
    } catch { /* an unreadable price history leaves RV20 null, as in schwab-features */ }
  }
  const [features] = buildSchwabFeatureReport({ snapshot, manifest: { tickers: [{ ticker: normalized.rows[0].underlying }] }, prices, generatedAt: entry.capturedAt }).tickers;
  if (features) tickers.push({ ...features, ticker });
}
if (tickers.length < latest.size / 2) throw new Error(`Only ${tickers.length} of ${latest.size} tickers gave features (${JSON.stringify(counts)}): nothing was changed`);
writeJsonAtomic(out, {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  provider: "schwab",
  source: { root: ROOT, newestCapture: newest },
  coverage: { tickers: tickers.length, rv20Available: tickers.filter((item) => item.rv20 !== null).length, ...counts },
  tickers,
}, true);
console.log(`[option-features-sp500] ${tickers.length} of ${latest.size} tickers · newest capture ${newest} · RV20 ${tickers.filter((item) => item.rv20 !== null).length} · stale ${counts.stale}, overwritten ${counts.overwritten}, missing ${counts.missing}, empty ${counts.empty} · ${Math.round((Date.now() - started) / 1000)} s → ${out}`);
