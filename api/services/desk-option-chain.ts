/**
 * A company's option chain for the desk, read from the raw Schwab archive on request: the newest evening capture the
 * collector's manifest names for the ticker, or an earlier evening asked for by its time, normalized by the
 * collector's own reader and checked against the manifest's hash. Read only: the manifest and the chain file, nothing
 * else of that folder.
 *
 * Only a session's own evening capture is a chain (worker/lib/earnings-moves.ts eveningCaptureDay): the vendor values
 * a chain when it is fetched, so a morning or weekend fetch shows the last close's bids and asks beside volatilities
 * and deltas worked out again at that hour's price. Such a capture is neither opened nor listed.
 *
 * The archive is on the external drive. When it cannot be read the page is told so; an unreadable archive is never
 * an empty chain. The last few chains stay in memory.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { DeskOptionChain, DeskOptionQuote, DeskOptionStrike } from "@contracts/desk-option-chain";
import { schwabTokenDirectory } from "../../worker/lib/schwab";
import type { SchwabManifest, SchwabManifestEntry } from "../../worker/lib/schwab-market-data";
import { chainQuoteDay, eveningCaptureDay } from "../../worker/lib/earnings-moves";
import { normalizeSchwabChain, type SchwabOptionRow } from "../../worker/lib/schwab-normalize";

const MAX_CACHED = 6;
/** How many evenings back the newest capture is looked for when an evening's file holds an earlier day's quotes. */
const EVENINGS_BACK = 4;
/** The rest of the S&P 500's chains (since 11 November 2026), read when the research archive has no chain for a ticker. */
export const SP500_CHAIN_ROOT = "D:/research/alpha-engine/schwab-sp500";
/** The other Russell 1000 companies' and former members' chains (since 28 November 2026), read last. */
export const R1000_CHAIN_ROOT = "D:/research/alpha-engine/schwab-r1000";
interface HeldChain { rows: SchwabOptionRow[]; delayed: boolean; quoteDay: string | null }
const chains = new Map<string, HeldChain>();
const manifests = new Map<string, { mtimeMs: number; size: number; captures: Map<string, SchwabManifestEntry[]> }>();

/** Each ticker's complete evening captures in the archive's manifest, newest first. */
function completeCaptures(root: string): Map<string, SchwabManifestEntry[]> {
  const file = path.join(root, "manifest.json");
  if (!existsSync(file)) throw new Error("The option archive cannot be read (its manifest is not there). Is the data drive connected?");
  const { mtimeMs, size } = statSync(file);
  const held = manifests.get(file);
  if (held && held.mtimeMs === mtimeMs && held.size === size) return held.captures;
  const manifest = JSON.parse(readFileSync(file, "utf8")) as SchwabManifest;
  const captures = new Map<string, SchwabManifestEntry[]>();
  for (const entry of manifest.tickers) {
    if (entry.status !== "complete" || !eveningCaptureDay(entry.capturedAt)) continue;
    captures.set(entry.ticker, [...(captures.get(entry.ticker) ?? []), entry]);
  }
  for (const list of captures.values()) list.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  manifests.set(file, { mtimeMs, size, captures });
  return captures;
}

const quote = (row: SchwabOptionRow): DeskOptionQuote => ({
  bid: row.bid, ask: row.ask, last: row.last, volume: row.volume, openInterest: row.openInterest,
  iv: row.iv !== null && row.iv > 0 && row.iv <= 5 ? row.iv : null, delta: row.delta,
});

/** One capture's chain, checked against the manifest's hash; kept in memory with the day of its newest quote. */
function loadChain(root: string, entry: SchwabManifestEntry): HeldChain {
  // the manifest's file is a relative path inside the archive: never followed outside it
  const file = path.resolve(root, entry.file);
  if (!file.startsWith(path.resolve(root) + path.sep)) throw new Error("The manifest names a file outside the option archive");
  const key = `${file}|${entry.capturedAt}`;
  let chain = chains.get(key);
  if (chain) chains.delete(key);
  else {
    if (!existsSync(file)) throw new Error("The option archive cannot be read (the chain file is not there). Is the data drive connected?");
    const raw = readFileSync(file, "utf8");
    const normalized = normalizeSchwabChain(raw, entry.capturedAt);
    if (normalized.sourceHash !== entry.sourceHash) throw new Error("The chain file does not match the hash the collector recorded");
    if (normalized.sourceStatus !== "SUCCESS" || normalized.chainTruncated) throw new Error("The provider marked this chain as incomplete");
    chain = { rows: normalized.rows, delayed: normalized.delayed, quoteDay: chainQuoteDay(raw) };
  }
  chains.set(key, chain);
  while (chains.size > MAX_CACHED) chains.delete(chains.keys().next().value as string);
  return chain;
}

/**
 * `roots` are the collectors' archive folders, asked in order (the research companies', the rest of the S&P 500, the Russell);
 * null when no manifest names a complete evening capture for the ticker. `capture` picks an earlier evening by its
 * time; one the archive does not hold falls back to the newest. The newest is the latest evening whose quotes are of
 * that day: a holiday evening's fetch holds the session before's quotes, valued a day later. Where none of the last
 * few evenings holds its own day's quotes (a share that no longer trades) the latest evening is shown as it is.
 */
export function readDeskOptionChain(params: { ticker: string; expiration?: string; capture?: string }, roots: string | string[] = [schwabTokenDirectory(), SP500_CHAIN_ROOT, R1000_CHAIN_ROOT]): DeskOptionChain | null {
  let root = "", list: SchwabManifestEntry[] = [];
  for (const candidate of Array.isArray(roots) ? roots : [roots]) {
    list = completeCaptures(candidate).get(params.ticker) ?? [];
    if (list.length) { root = candidate; break; }
  }
  const asked = params.capture ? list.find((item) => item.capturedAt === params.capture) : undefined;
  let entry = asked ?? list[0];
  if (!entry) return null;
  let chain = loadChain(root, entry);
  if (!asked && chain.quoteDay !== eveningCaptureDay(entry.capturedAt)) {
    for (const earlier of list.slice(1, 1 + EVENINGS_BACK)) {
      let held: HeldChain;
      try { held = loadChain(root, earlier); } catch { continue; }
      if (held.quoteDay === eveningCaptureDay(earlier.capturedAt)) { entry = earlier; chain = held; break; }
    }
  }

  const counts = new Map<string, { dte: number; contracts: number }>();
  for (const row of chain.rows) {
    const held = counts.get(row.expiration) ?? { dte: row.dte, contracts: 0 };
    held.contracts++;
    counts.set(row.expiration, held);
  }
  const expirations = [...counts].map(([date, value]) => ({ date, ...value })).sort((a, b) => a.date.localeCompare(b.date));
  if (!expirations.length) return null;
  const expiration = (params.expiration && counts.has(params.expiration) ? params.expiration : null) ?? (expirations.find((item) => item.dte >= 7) ?? expirations[0]).date;
  const byStrike = new Map<number, DeskOptionStrike>();
  for (const row of chain.rows) {
    if (row.expiration !== expiration) continue;
    const held = byStrike.get(row.strike) ?? { strike: row.strike, call: null, put: null };
    if (row.putCall === "CALL") held.call = quote(row);
    else held.put = quote(row);
    byStrike.set(row.strike, held);
  }
  return {
    ticker: params.ticker, capturedAt: entry.capturedAt, captures: list.map((item) => item.capturedAt), underlyingPrice: chain.rows[0]?.underlyingPrice ?? null, delayed: chain.delayed,
    expirations, expiration, strikes: [...byStrike.values()].sort((a, b) => a.strike - b.strike),
  };
}
