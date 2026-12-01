import path from "node:path";

/** Yahoo's eleven profile sectors onto GICS's eleven: the names differ, the split is nearly the same. */
export const YAHOO_SECTOR_TO_GICS: Readonly<Record<string, string>> = {
  "Basic Materials": "Materials",
  "Communication Services": "Communication Services",
  "Consumer Cyclical": "Consumer Discretionary",
  "Consumer Defensive": "Consumer Staples",
  Energy: "Energy",
  "Financial Services": "Financials",
  Healthcare: "Health Care",
  Industrials: "Industrials",
  "Real Estate": "Real Estate",
  Technology: "Information Technology",
  Utilities: "Utilities",
};

/**
 * Yahoo industries whose GICS sector is not their Yahoo sector's, each checked on companies with a known GICS sector
 * (the S&P 500 snapshot and the Russell companies in the S&P 400 list, 2026-12-01; no checked company contradicts one):
 *   - Packaging & Containers: Yahoo files packaging under Consumer Cyclical; all ten checked companies are GICS Materials
 *     (AMCR, AVY, BALL, IP, PKG, SW, CCK, GPK, SLGN, SON).
 *   - REIT - Mortgage: Yahoo files mortgage REITs under Real Estate; GICS keeps them in Financials (AGNC, NLY, STWD).
 *   - Education & Training Services: Yahoo files education under Consumer Defensive; GICS's Education Services
 *     sub-industry is in Consumer Discretionary (LOPE; the S&P 400 list shows DUOL and GHC there too).
 * Mixed industries keep their sector's mapping. IT services and application or infrastructure software hold the payment
 * processors and payroll firms that GICS puts in Financials and Industrials; no industry rule moves them without moving
 * the software companies too.
 */
export const YAHOO_INDUSTRY_TO_GICS: Readonly<Record<string, string>> = {
  "Packaging & Containers": "Materials",
  "REIT - Mortgage": "Financials",
  "Education & Training Services": "Consumer Discretionary",
};

/** Yahoo's own words; the GICS sector is derived from them (yahooGicsSector), never stored beside them. */
export interface YahooProfile {
  yahooSector: string;
  yahooIndustry: string;
}

/** The GICS sector for a Yahoo profile: an industry rule when one applies, otherwise the sector map. */
export function yahooGicsSector(profile: YahooProfile): { sector: string; rule: "industry" | "sector" } {
  const byIndustry = YAHOO_INDUSTRY_TO_GICS[profile.yahooIndustry];
  if (byIndustry) return { sector: byIndustry, rule: "industry" };
  const bySector = YAHOO_SECTOR_TO_GICS[profile.yahooSector];
  if (!bySector) throw new Error(`Unmapped Yahoo sector: ${profile.yahooSector}`);
  return { sector: bySector, rule: "sector" };
}

export interface YahooProfileTarget {
  cik: number;
  ticker: string;
  name: string;
  scope: "sp500" | "r1000-other";
  /** The registry's GICS sector (the S&P 500 snapshot); null for the Russell companies outside it. */
  gicsSector: string | null;
}

export function yahooProfileTargets(
  sp500: Array<{ cik: number; ticker: string; sector: string }>,
  russell: Array<{ cik: number; ticker: string; tickers?: string[]; name: string }>,
): YahooProfileTarget[] {
  const sp500Ciks = new Set(sp500.map(row => Number(row.cik)));
  const targets = new Map<string, YahooProfileTarget>();
  for (const row of sp500) {
    const ticker = row.ticker.toUpperCase();
    targets.set(ticker, { cik: Number(row.cik), ticker, name: ticker, scope: "sp500", gicsSector: row.sector });
  }
  for (const row of russell) {
    if (sp500Ciks.has(Number(row.cik))) continue;
    for (const value of row.tickers?.length ? row.tickers : [row.ticker]) {
      const ticker = value.toUpperCase();
      if (!targets.has(ticker)) targets.set(ticker, { cik: Number(row.cik), ticker, name: row.name, scope: "r1000-other", gicsSector: null });
    }
  }
  return [...targets.values()].sort((a, b) => a.ticker.localeCompare(b.ticker));
}

export function yahooProfileUrl(ticker: string, crumb: string): string {
  return `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(ticker)}?modules=assetProfile&crumb=${encodeURIComponent(crumb)}`;
}

/** Yahoo's sector and industry from a quoteSummary assetProfile answer; throws when either is missing or unmapped. */
export function readYahooAssetProfile(body: unknown): YahooProfile {
  const envelope = body as any;
  if (envelope?.quoteSummary?.error) throw new Error(JSON.stringify(envelope.quoteSummary.error).slice(0, 400));
  const profile = envelope?.quoteSummary?.result?.[0]?.assetProfile;
  const yahooSector = typeof profile?.sector === "string" ? profile.sector.trim() : "";
  const yahooIndustry = typeof profile?.industry === "string" ? profile.industry.trim() : "";
  if (!yahooSector || !yahooIndustry || !YAHOO_SECTOR_TO_GICS[yahooSector]) {
    throw new Error(`Missing or unmapped Yahoo profile sector/industry: ${JSON.stringify({ yahooSector, yahooIndustry })}`.slice(0, 400));
  }
  return { yahooSector, yahooIndustry };
}

export interface YahooProfileFetch {
  (url: string, options: { headers: Record<string, string> }): Promise<{ ok: boolean; status: number; text(): Promise<string> }>;
}

export async function fetchYahooAssetProfile(
  ticker: string,
  crumb: string,
  cookie: string,
  fetchImpl: YahooProfileFetch,
  wait: (ms: number) => Promise<void>,
) {
  let lastError = "unknown error";
  let lastRaw: string | undefined;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetchImpl(yahooProfileUrl(ticker, crumb), { headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", Accept: "application/json", Cookie: cookie,
      } });
      const raw = await response.text();
      lastRaw = raw;
      if (response.ok) {
        const profile = readYahooAssetProfile(JSON.parse(raw));
        return { raw, profile, attempts: attempt };
      }
      lastError = `HTTP ${response.status}: ${raw.slice(0, 300)}`;
    } catch (error) {
      lastError = (error instanceof Error ? error.message : String(error)).slice(0, 500);
    }
    if (attempt < 3) await wait(1000);
  }
  return { error: lastError, attempts: 3, raw: lastRaw };
}

export interface MappingCheckRow {
  ticker: string;
  /** The known GICS sector (registry snapshot or index list). */
  gicsSector: string;
  profile: YahooProfile;
}

/**
 * Yahoo's mapped sector against known GICS sectors: the agreement, every disagreement, and each industry rule's
 * confirmations and contradictions among the checked companies.
 */
export function mappingAgreement(rows: MappingCheckRow[]) {
  const disagreements: Array<{ ticker: string; gicsSector: string; mappedSector: string; yahooSector: string; yahooIndustry: string; rule: "industry" | "sector" }> = [];
  const rules = Object.fromEntries(Object.keys(YAHOO_INDUSTRY_TO_GICS).map((industry) => [industry, { confirmed: [] as string[], contradicted: [] as string[] }]));
  for (const row of rows) {
    const mapped = yahooGicsSector(row.profile);
    if (mapped.rule === "industry") rules[row.profile.yahooIndustry][mapped.sector === row.gicsSector ? "confirmed" : "contradicted"].push(row.ticker);
    if (mapped.sector !== row.gicsSector) {
      disagreements.push({ ticker: row.ticker, gicsSector: row.gicsSector, mappedSector: mapped.sector, ...row.profile, rule: mapped.rule });
    }
  }
  return {
    eligible: rows.length,
    agree: rows.length - disagreements.length,
    disagree: disagreements.length,
    agreement: rows.length ? (rows.length - disagreements.length) / rows.length : null,
    disagreements,
    rules,
  };
}

export function safeProfileTicker(ticker: string): string {
  const safe = ticker.replace(/[^A-Za-z0-9.-]/g, "_");
  if (!safe || safe === "." || safe === ".." || path.basename(safe) !== safe) throw new Error(`Unsafe ticker ${ticker}`);
  return safe;
}
