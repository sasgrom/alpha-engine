import { readFileSync } from "node:fs";
import path from "node:path";
import {
  ETF_CIK_BY_TICKER,
  SECTOR_ETF_TICKERS,
  stooqPriceCik,
} from "./stooq-price-load";

/** One daily price series collected from Schwab: our ticker, the provider's symbol, and the local price key (prices.cik). */
export interface SchwabPriceSeries {
  ticker: string;
  schwabSymbol: string;
  priceKey: number;
}

/** Class shares are written BRK-B (or BRK.B) in the universe files and BRK/B in Schwab requests; BRK.B returns no data. */
export function schwabSymbol(ticker: string): string {
  return ticker.replace(/[-.]/g, "/");
}

const universe = (file: string) =>
  JSON.parse(
    readFileSync(path.resolve(import.meta.dirname, "..", file), "utf8")
  ) as { cik: number; ticker: string; tickers?: string[]; name?: string }[];

/**
 * Every series the Schwab daily price jobs cover: every registry company with a price series (the 53-name research
 * source plus the S&P 500 snapshot, both listings of dual-class companies and RIVN/ENLT), SPY and the eleven sector
 * funds. XOM_PRE stays out. Price keys follow the Stooq load, so the two sources of one series share a key and differ
 * only by prices.source.
 */
export function schwabPriceSeries(
  files = ["research-universe-53.json", "edgar-universe.json"],
  includeMarketSeries = true
): SchwabPriceSeries[] {
  const byTicker = new Map<string, SchwabPriceSeries>();
  for (const file of files) {
    for (const company of universe(file)) {
      for (const ticker of company.tickers?.length ? company.tickers : [company.ticker]) {
        if (
          !company.cik ||
          !ticker ||
          ticker.endsWith("_PRE") ||
          byTicker.has(ticker)
        )
          continue;
        byTicker.set(ticker, {
          ticker,
          schwabSymbol: schwabSymbol(ticker),
          priceKey: stooqPriceCik(company.cik, ticker),
        });
      }
    }
  }
  if (includeMarketSeries) {
    byTicker.set("SPY", { ticker: "SPY", schwabSymbol: "SPY", priceKey: 0 });
    for (const ticker of SECTOR_ETF_TICKERS)
      byTicker.set(ticker, {
        ticker,
        schwabSymbol: ticker,
        priceKey: ETF_CIK_BY_TICKER[ticker],
      });
  }
  return [...byTicker.values()];
}

/** The Russell 1000 companies outside the S&P 500 (weekly job r1000-universe-weekly). */
export const RUSSELL_OTHERS_UNIVERSE = "research-universe-r1000-current.json";

/** The companies of the S&P 500 snapshot and the research source (research-53): the S&P scope of the jobs. */
export function indexScopeCiks(): Set<number> {
  return new Set(
    universe("research-universe-53.json")
      .concat(universe("edgar-universe.json"))
      .map((company) => Number(company.cik))
      .filter((cik) => cik > 0)
  );
}

/**
 * The Russell 1000 companies outside the S&P scope: the desk's `others`, one row per company with its listed ticker.
 * Since 2026-11-30 they are registry companies too (owner: "Add the Russell companies"), so being in `companies` no
 * longer tells them apart: a job that keeps the S&P scope leaves these out by this list.
 */
export function russellOtherCompanies(): { cik: number; ticker: string; name: string | null }[] {
  const scope = indexScopeCiks();
  const seen = new Set<number>();
  const rows: { cik: number; ticker: string; name: string | null }[] = [];
  for (const company of universe(RUSSELL_OTHERS_UNIVERSE)) {
    const cik = Number(company.cik);
    if (!cik || !company.ticker || scope.has(cik) || seen.has(cik)) continue;
    seen.add(cik);
    rows.push({ cik, ticker: company.ticker, name: company.name ?? null });
  }
  return rows;
}

/**
 * The series worker/schwab-daily-bars.mts stores: every series of schwabPriceSeries() plus the Russell 1000 companies
 * outside the S&P 500 (since 2026-12-01). A company in both lists keeps its registry series. Of a Russell company with
 * several share classes only the listed (primary) ticker is stored: the other classes have no price key of their own,
 * so their candles would land on the company's key as close conflicts (BIO-B, FWONK, 2026-11-30).
 */
export function schwabDailyBarSeries(): SchwabPriceSeries[] {
  const series = schwabPriceSeries();
  const known = new Set(series.map((row) => row.ticker));
  for (const company of russellOtherCompanies()) {
    if (known.has(company.ticker)) continue;
    known.add(company.ticker);
    series.push({ ticker: company.ticker, schwabSymbol: schwabSymbol(company.ticker), priceKey: stooqPriceCik(company.cik, company.ticker) });
  }
  return series;
}

export function schwabFetchPriceSeries(universeFile: string, skipMarketSeries: boolean) {
  const files = universeFile === "research-universe-50.json" ? undefined : [universeFile];
  return schwabPriceSeries(files, !skipMarketSeries);
}
