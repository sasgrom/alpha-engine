import { R1000_EDGAR_FORMS } from "./r1000-edgar-scope";

export function r1000LatestFiling<T extends { accessionNo: string; form: string; filingDate: string; acceptedEt?: string | null; eventTs?: string }>(filings: T[]): T | null {
  return filings.filter(row => (R1000_EDGAR_FORMS as readonly string[]).includes(row.form) && row.filingDate >= "2019-01-01").sort((a, b) =>
    a.filingDate.localeCompare(b.filingDate) || String(a.acceptedEt ?? a.eventTs ?? "").localeCompare(String(b.acceptedEt ?? b.eventTs ?? "")) || a.accessionNo.localeCompare(b.accessionNo)
  ).at(-1) ?? null;
}

export function r1000CompanyFactsPeriod(payload: any): string | null {
  let latest: string | null = null;
  for (const taxonomy of Object.values(payload?.facts ?? {}) as any[]) {
    for (const concept of Object.values(taxonomy) as any[]) {
      for (const rows of Object.values(concept.units ?? {}) as any[][]) {
        for (const row of rows) if (typeof row.end === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.end) && (!latest || row.end > latest)) latest = row.end;
      }
    }
  }
  return latest;
}

export function r1000DeterministicSample<T extends { cik: number }>(rows: T[], count: number, seed: number): T[] {
  const result = [...rows].sort((a, b) => a.cik - b.cik);
  let state = seed >>> 0;
  for (let index = result.length - 1; index > 0; index--) {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    const other = (state >>> 0) % (index + 1);
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result.slice(0, Math.min(count, result.length));
}

export function r1000LastCandle(payload: any): { date: string; close: number | null } | null {
  const row = payload?.candles?.at(-1);
  if (!row || !Number.isFinite(row.datetime)) return null;
  return { date: new Date(row.datetime).toISOString().slice(0, 10), close: typeof row.close === "number" && Number.isFinite(row.close) ? row.close : null };
}

export function r1000ReusablePanelFreshness(previous: any, panel: string, date: string): boolean {
  return previous?.pass === true && previous.panel === panel && previous.date === date && previous.benchmark?.date === date;
}

export function r1000NewYorkDate(timestamp: string): string {
  const parts: Record<string, string> = {};
  for (const part of new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(timestamp))) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function r1000CompareSchwabBars(cachedPayload: any, freshPayload: any, cachedCapturedAt: string | null, freshCapturedAt: string) {
  const byDay = (payload: any) => new Map<string, any>((Array.isArray(payload?.candles) ? payload.candles : []).map((row: any) => [new Date(row.datetime).toISOString().slice(0, 10), row]));
  const cachedByDay = byDay(cachedPayload), freshByDay = byDay(freshPayload);
  const differences: any[] = [];
  for (const date of [...cachedByDay.keys()].filter(date => freshByDay.has(date)).sort()) {
    for (const field of ["open", "high", "low", "close", "volume"]) {
      const cachedValue = cachedByDay.get(date)[field] ?? null, freshValue = freshByDay.get(date)[field] ?? null;
      if (cachedValue !== freshValue) differences.push({ date, field, cachedValue, freshValue });
    }
  }
  const cached = r1000LastCandle(cachedPayload), fresh = r1000LastCandle(freshPayload);
  const cachedNewYorkDate = cachedCapturedAt ? r1000NewYorkDate(cachedCapturedAt) : null;
  const freshNewYorkDate = r1000NewYorkDate(freshCapturedAt);
  const olderDifferences = fresh ? differences.filter(row => row.date !== fresh.date) : differences;
  const provisionalBarReplaced = Boolean(cached && fresh && cached.date === fresh.date && cachedCapturedAt
    && cachedNewYorkDate === cached.date && freshNewYorkDate > fresh.date
    && differences.length > 0 && olderDifferences.length === 0);
  const pass = Boolean(cached && fresh && cached.date === fresh.date && cached.close !== null && fresh.close !== null
    && cachedCapturedAt && (!differences.length || provisionalBarReplaced));
  return { cachedDate: cached?.date ?? null, freshDate: fresh?.date ?? null, cachedCapturedAt, freshCapturedAt, cachedNewYorkDate, freshNewYorkDate,
    differences, olderDifferences, captureProvenancePass: Boolean(cachedCapturedAt), provisionalBarReplaced,
    status: pass ? (differences.length ? "provisional bar replaced" : "unchanged") : "failed", pass };
}

export function r1000PanelCloseMatches(panelClose: number | null, sourceClose: number | null, tolerance = 0.001) {
  if (panelClose === null || sourceClose === null || !Number.isFinite(panelClose) || !Number.isFinite(sourceClose)) return { pass: false, relativeDifference: null, tolerance };
  const relativeDifference = Math.abs(panelClose - sourceClose) / Math.abs(sourceClose);
  return { pass: relativeDifference <= tolerance, relativeDifference, tolerance };
}
