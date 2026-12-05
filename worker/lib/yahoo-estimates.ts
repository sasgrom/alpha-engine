/**
 * Yahoo's earnings history and analysts' estimates, one look-up a company a day (worker/yahoo-estimates.mts).
 *
 * Why it is kept: Yahoo holds the reported EPS beside the consensus for the last four quarters only, and the
 * estimates for the quarters ahead only as they stand today. A day that is not looked up cannot be had later, so the
 * raw answers are the record (design: docs/desk/COMPANY_OUTLOOK.md, sections 15 and 16).
 */
import type { YahooProfileFetch } from "./yahoo-sector-profiles";

export const YAHOO_ESTIMATES_ROOT = "D:/research/alpha-engine/estimates/yahoo";
export const YAHOO_ESTIMATE_MODULES = "earningsHistory,earningsTrend,earnings,calendarEvents";
const AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64)";

/**
 * The tickers to look up, once each: the desk's S&P 500 companies and every company with an outlook thesis file
 * first (the outlook refresh that follows reads them), then the Russell 1000 companies outside the S&P 500 (the
 * snapshot's `others`, since 5 December 2026), each group in alphabetical order.
 */
export function estimateTargets(snapshot: Array<{ ticker: string }>, outlook: string[], others: Array<{ ticker: string }> = []): string[] {
  const tickers = new Set<string>();
  const group = (values: unknown[]) => {
    const fresh = new Set<string>();
    for (const value of values) {
      const ticker = String(value ?? "").trim().toUpperCase();
      if (!ticker) continue;
      // a ticker names a folder: letters, digits, a dot or a dash, and nothing else
      if (!/^[A-Z][A-Z0-9.-]{0,9}$/.test(ticker)) throw new Error(`Unsafe ticker ${ticker}`);
      if (!tickers.has(ticker)) fresh.add(ticker);
    }
    for (const ticker of [...fresh].sort((a, b) => a.localeCompare(b))) tickers.add(ticker);
  };
  group([...snapshot.map((row) => row.ticker), ...outlook]);
  group(others.map((row) => row.ticker));
  return [...tickers];
}

/** Yahoo writes a class share with a dash (BRK-B), where a registry may write a dot. */
export function yahooEstimatesUrl(ticker: string, crumb: string): string {
  return `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(ticker.replace(".", "-"))}?modules=${YAHOO_ESTIMATE_MODULES}&crumb=${encodeURIComponent(crumb)}`;
}

/** The time stamp a look-up's file is named by, and the day it counts for (UTC). */
export function estimateStamp(now: Date): string {
  return now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

/** The file of this (UTC) day among a company's saved look-ups, or null: a day is asked once. */
export function heldToday(names: string[], stamp: string): string | null {
  return names.find((name) => name.startsWith(stamp.slice(0, 8)) && name.endsWith(".json")) ?? null;
}

/** What an answer holds: the quarters of its earnings history and the periods of its estimates. Throws on Yahoo's
 * error envelope and on an answer that carries neither, so that an empty answer is never stored as a look-up. */
export function readYahooEstimates(body: unknown): { quarters: number; periods: number } {
  const envelope = body as any;
  if (envelope?.quoteSummary?.error) throw new Error(JSON.stringify(envelope.quoteSummary.error).slice(0, 400));
  const result = envelope?.quoteSummary?.result?.[0];
  const history = result?.earningsHistory?.history;
  const trend = result?.earningsTrend?.trend;
  const quarters = Array.isArray(history) ? history.filter((row: any) => row?.quarter?.fmt).length : 0;
  const periods = Array.isArray(trend) ? trend.filter((row: any) => row?.endDate).length : 0;
  if (quarters === 0 && periods === 0) throw new Error("The answer carries no earnings history and no estimates");
  return { quarters, periods };
}

/** One company's look-up: the first attempt and at most two more, a second apart. A refused crumb (HTTP 401) is
 * reported as such, so the run can open a new session once. */
export async function fetchYahooEstimates(ticker: string, crumb: string, cookie: string, fetchImpl: YahooProfileFetch, wait: (ms: number) => Promise<void>) {
  let lastError = "unknown error";
  let unauthorized = false;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetchImpl(yahooEstimatesUrl(ticker, crumb), { headers: { "User-Agent": AGENT, Accept: "application/json", Cookie: cookie } });
      const raw = await response.text();
      if (response.ok) return { raw, held: readYahooEstimates(JSON.parse(raw)), attempts: attempt };
      unauthorized = response.status === 401;
      lastError = `HTTP ${response.status}: ${raw.slice(0, 300)}`;
      if (unauthorized) return { error: lastError, attempts: attempt, unauthorized };
    } catch (error) {
      lastError = (error instanceof Error ? error.message : String(error)).slice(0, 500);
    }
    if (attempt < 3) await wait(1000);
  }
  return { error: lastError, attempts: 3, unauthorized };
}

/** A company that fails goes to the to-do file and the run moves on. The run itself counts as failed only where
 * the failures are more than a stray few: two or more, and more than one in a hundred. */
export function estimatesRunFailed(targets: number, failed: number): boolean {
  return failed >= 2 && failed / Math.max(1, targets) > 0.01;
}
