import path from "node:path";

export function yahooActionsRunOptions(argv: string[], cwd: string) {
  const arg = (name: string) => { const index = argv.indexOf(name); return index >= 0 ? argv[index + 1] : null; };
  const out = arg("--out");
  const from = arg("--from");
  if (from && !/^\d{4}-\d{2}-\d{2}$/.test(from)) throw new Error("--from must be YYYY-MM-DD");
  const universeFiles = (arg("--universe")?.split(",").filter(Boolean) ?? ["worker/research-universe-r1000-current.json"]).map(file => path.resolve(cwd, file));
  return { universeFile: universeFiles[0], universeFiles, out: out ? path.resolve(cwd, out) : null, only: arg("--only")?.toUpperCase() ?? null, from };
}

export function yahooActionTickers(rows: Array<{ ticker: string; tickers?: string[] }>): string[] {
  return [...new Set(rows.filter(row => !row.ticker.endsWith("_PRE")).flatMap(row => row.tickers ?? [row.ticker]))].sort();
}

export function yahooActionsUrl(ticker: string, endYear: number, from?: string) {
  const end = Math.floor(Date.UTC(endYear, 0, 1) / 1000);
  const start = from ? Math.floor(Date.parse(`${from}T00:00:00Z`) / 1000) : 0;
  return `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?period1=${start}&period2=${end}&interval=1d&events=div%2Csplits&includeAdjustedClose=true`;
}

export function validYahooActionsAnswer(body: any) {
  const result = body?.chart?.result?.[0];
  return Boolean(result && !body?.chart?.error && Array.isArray(result.timestamp) && result.timestamp.length > 0);
}

export type YahooFetch = (url: string) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

export async function fetchYahooActions(ticker: string, endYear: number, fetchImpl: YahooFetch, wait: (ms: number) => Promise<void>, from?: string) {
  let lastError = "unknown error";
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetchImpl(yahooActionsUrl(ticker, endYear, from), { headers: { "user-agent": "alpha-engine-research/1.0" } });
      const raw = await response.text();
      const body = JSON.parse(raw);
      if (response.ok && validYahooActionsAnswer(body)) return { body, raw, attempts: attempt };
      lastError = `HTTP ${response.status}: ${JSON.stringify(body?.chart?.error ?? "invalid chart")}`.slice(0, 500);
    } catch (error) {
      lastError = (error instanceof Error ? error.message : String(error)).slice(0, 500);
    }
    if (attempt < 3) await wait(1500);
  }
  return { error: lastError, attempts: 3 };
}
