/**
 * Desk data: the precomputed snapshot (one request, shared by every desk page through the query cache) and the
 * pure derivations the pages show. Nothing here invents a value: a missing input stays null and is shown as such.
 */
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { trpc } from "@/providers/trpc";
import { DESK_PERIOD_LABELS, type DeskCompany, type DeskIndexFilter, type DeskIndexView, type DeskPeriod, type DeskReportSession, type DeskSnapshot } from "@contracts/desk-snapshot";
import { daysBetween, fmtDate, fmtPct } from "./format";

export function useDeskSnapshot() {
  // while a session is live the snapshot is rebuilt after every 5-minute price snapshot: follow it while the page is visible
  return trpc.desk.snapshot.useQuery(undefined, {
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
    refetchInterval: (query) => (typeof document !== "undefined" && document.visibilityState === "visible" && query.state.data?.live ? 5 * 60_000 : false),
    refetchIntervalInBackground: false,
  });
}

/**
 * A whitelisted report file (the classic research artifacts). Reports are served to the owner and to reviewers who
 * accepted the NDA; a missing file is null, not an error.
 */
export function useReport<T>(name: string, enabled = true, options?: { noStore?: boolean }) {
  return useQuery({
    queryKey: ["desk", "report", name, options?.noStore ? "no-store" : "shared"],
    enabled,
    staleTime: options?.noStore ? 0 : 10 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<T | null> => {
      const response = await fetch(`/reports/${name}`, { credentials: "include", cache: options?.noStore ? "no-store" : "default" });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`${name} answered ${response.status}`);
      return (await response.json()) as T;
    },
  });
}

/**
 * The viewer's watchlist: the per-user universe of the classic view. Following an index company only adds a
 * membership row (the company is already in the registry, so no data job starts).
 */
export function useWatchlist() {
  const utils = trpc.useUtils();
  const list = trpc.universe.list.useQuery({ search: "", onlyUniverse: true, page: 0, pageSize: 200 }, { staleTime: 60_000 });
  const [error, setError] = useState<string | null>(null);
  const done = () => {
    setError(null);
    void utils.universe.list.invalidate();
    void utils.dashboard.latestFilings.invalidate();
  };
  const add = trpc.universe.add.useMutation({ onSuccess: done, onError: (failure) => setError(failure.message) });
  const remove = trpc.universe.remove.useMutation({ onSuccess: done, onError: (failure) => setError(failure.message) });
  const rows = useMemo(() => (list.data?.rows ?? []).map((row) => ({ cik: row.cik, ticker: row.ticker, name: row.name ?? null })), [list.data]);
  const ciks = useMemo(() => new Set(rows.map((row) => row.cik)), [rows]);
  return {
    rows,
    ciks,
    isLoading: list.isLoading,
    busy: add.isPending || remove.isPending,
    error,
    follow: (company: Pick<DeskCompany, "ticker">) => add.mutate({ ticker: company.ticker }),
    unfollow: (cik: number) => remove.mutate({ cik }),
  };
}

export function periodLabel(period: DeskPeriod): string {
  return DESK_PERIOD_LABELS[period];
}

/** Every company a page can open: the S&P 500 and research companies, then the other Russell 1000 companies. */
export function allCompanies(snapshot: DeskSnapshot | null | undefined): DeskCompany[] {
  return snapshot ? [...snapshot.companies, ...(snapshot.others ?? [])] : [];
}

// ---------------------------------------------------------------------------
// index lists as filters (owner, 2026-12-05 and 2026-12-08): every company we hold, unless a list is chosen
// ---------------------------------------------------------------------------
export const INDEX_FILTERS: { value: DeskIndexFilter; label: string }[] = [
  { value: "all", label: "All companies" },
  { value: "sp500", label: "S&P 500" },
  { value: "r1000", label: "Russell 1000" },
];

/** The filter's companies in a sentence: "of the S&P 500 companies". */
export const INDEX_COMPANIES: Record<DeskIndexFilter, string> = { all: "companies we hold", sp500: "S&P 500 companies", r1000: "Russell 1000 companies" };

const INDEX_KEY = "alpha-desk-index";

function readIndexFilter(value: string | null | undefined): DeskIndexFilter | null {
  return value === "all" || value === "sp500" || value === "r1000" ? value : null;
}

/**
 * Whether the filter keeps the company. A snapshot built before 2026-12-08 carries no memberships: there the S&P list
 * (`companies`) stands for the S&P 500 and the Russell list (`others`) for the Russell 1000.
 */
export function inIndex(snapshot: DeskSnapshot, company: DeskCompany, filter: DeskIndexFilter): boolean {
  if (filter === "all") return true;
  if (company.indexes) return company.indexes.includes(filter);
  return filter === "sp500" ? snapshot.companies.includes(company) : Boolean(snapshot.others?.includes(company));
}

/** Every company we hold that the filter keeps, largest first. */
export function deskCompanies(snapshot: DeskSnapshot | null | undefined, filter: DeskIndexFilter): DeskCompany[] {
  if (!snapshot) return [];
  return allCompanies(snapshot).filter((company) => inIndex(snapshot, company, filter)).sort((a, b) => (b.marketCap ?? -1) - (a.marketCap ?? -1));
}

/** The CIKs of the companies the filter keeps. */
export function indexCiks(snapshot: DeskSnapshot, filter: DeskIndexFilter): Set<number> {
  return new Set(deskCompanies(snapshot, filter).map((company) => company.cik));
}

/** Breadth and sectors of the filter's companies; a snapshot without views has only those of its S&P list. */
export function deskView(snapshot: DeskSnapshot, filter: DeskIndexFilter): DeskIndexView {
  return snapshot.views?.[filter] ?? { companies: snapshot.companies.length, breadth: snapshot.breadth, sectors: snapshot.sectors };
}

/**
 * The desk-wide index filter: the page address's `index` when given, else the reader's last choice on this browser,
 * else every company. A choice is kept for the next page.
 */
export function useIndexFilter(): [DeskIndexFilter, (next: DeskIndexFilter) => void] {
  const [params, setParams] = useSearchParams();
  const [stored, setStored] = useState<DeskIndexFilter>(() => {
    try {
      return readIndexFilter(globalThis.localStorage?.getItem(INDEX_KEY)) ?? "all";
    } catch {
      return "all";
    }
  });
  const value = readIndexFilter(params.get("index")) ?? stored;
  const choose = (next: DeskIndexFilter) => {
    setStored(next);
    try {
      globalThis.localStorage?.setItem(INDEX_KEY, next);
    } catch {
      // a browser that keeps nothing still filters this page
    }
    setParams((current) => {
      const copy = new URLSearchParams(current);
      if (next === "all") copy.delete("index");
      else copy.set("index", next);
      return copy;
    }, { replace: true });
  };
  return [value, choose];
}

/**
 * A Russell 1000 company outside the S&P 500 (the snapshot's `others`): built from the Russell standards. In the
 * registry since 2026-11-30, so it can be followed.
 */
export function isRussellOther(snapshot: DeskSnapshot | null | undefined, cik: number): boolean {
  return Boolean(snapshot?.others?.some((company) => company.cik === cik));
}

export function findCompany(snapshot: DeskSnapshot | null | undefined, ticker: string | undefined): DeskCompany | null {
  if (!snapshot || !ticker) return null;
  const wanted = ticker.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return allCompanies(snapshot).find((company) => company.ticker.toUpperCase().replace(/[^A-Z0-9]/g, "") === wanted) ?? null;
}

export function movers(companies: DeskCompany[], period: DeskPeriod, count = 6): { gainers: DeskCompany[]; losers: DeskCompany[] } {
  const ranked = companies.filter((company) => company.returns[period] !== null).sort((a, b) => b.returns[period]! - a.returns[period]!);
  return {
    gainers: ranked.filter((company) => company.returns[period]! > 0).slice(0, count),
    losers: ranked.filter((company) => company.returns[period]! < 0).reverse().slice(0, count),
  };
}

/**
 * Reports in the last `pastDays` calendar days up to the session, and projected reports in the next `aheadDays`, among
 * the given companies (the S&P list by default).
 */
export function earningsRadar(snapshot: DeskSnapshot, pastDays = 7, aheadDays = 14, companies: DeskCompany[] = snapshot.companies): { reported: DeskCompany[]; upcoming: DeskCompany[] } {
  const reported = companies
    .filter((company) => company.lastEarnings && daysBetween(company.lastEarnings, snapshot.session) >= 0 && daysBetween(company.lastEarnings, snapshot.session) <= pastDays)
    .sort((a, b) => b.lastEarnings!.localeCompare(a.lastEarnings!) || (b.marketCap ?? 0) - (a.marketCap ?? 0));
  const upcoming = companies
    .filter((company) => company.nextEarnings && daysBetween(snapshot.session, company.nextEarnings) > 0 && daysBetween(snapshot.session, company.nextEarnings) <= aheadDays)
    .sort((a, b) => a.nextEarnings!.localeCompare(b.nextEarnings!) || (b.marketCap ?? 0) - (a.marketCap ?? 0));
  return { reported, upcoming };
}

/**
 * Search ranking: exact ticker, ticker prefix, a name word starting with the query, then anywhere in the ticker
 * or name; ties go to the larger company.
 */
export function searchCompanies(companies: DeskCompany[], query: string, limit = 8): DeskCompany[] {
  const q = query.trim().toUpperCase();
  if (!q) return [];
  const scored: { company: DeskCompany; score: number }[] = [];
  for (const company of companies) {
    const ticker = company.ticker.toUpperCase();
    const name = company.name.toUpperCase();
    const score = ticker === q || ticker.replace(/[^A-Z0-9]/g, "") === q.replace(/[^A-Z0-9]/g, "")
      ? 0
      : ticker.startsWith(q)
        ? 1
        : name.split(/[\s.,&()-]+/).some((word) => word.startsWith(q))
          ? 2
          : ticker.includes(q) || name.includes(q)
            ? 3
            : -1;
    if (score >= 0) scored.push({ company, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || (b.company.marketCap ?? 0) - (a.company.marketCap ?? 0))
    .slice(0, limit)
    .map((entry) => entry.company);
}

/** Breadth of any period, measured over the companies with a return for it. */
export function periodBreadth(companies: DeskCompany[], period: DeskPeriod): { measured: number; up: number; down: number; flat: number; median: number | null } {
  const values = companies.map((company) => company.returns[period]).filter((value): value is number => value !== null);
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  const median = sorted.length ? (sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2) : null;
  return { measured: values.length, up: values.filter((value) => value > 0).length, down: values.filter((value) => value < 0).length, flat: values.filter((value) => value === 0).length, median };
}

/**
 * The options-implied move until the first expiry on or after `daysAhead` calendar days — only when that expiry is
 * close enough to the date (at most 1.6 × the days plus a week) to speak about it; otherwise none.
 */
export function impliedMoveFor(company: DeskCompany, daysAhead: number): { pct: number; days: number } | null {
  const bucket = (company.options?.buckets ?? [])
    .filter((entry) => entry.expectedMovePct !== null && entry.days >= daysAhead && entry.days <= daysAhead * 1.6 + 7)
    .sort((a, b) => a.days - b.days)[0];
  return bucket ? { pct: bucket.expectedMovePct!, days: bucket.days } : null;
}

/** Same industry first, then the rest of the sector, largest first, among every company we hold. */
export function peersOf(snapshot: DeskSnapshot, company: DeskCompany, count = 6): DeskCompany[] {
  const others = allCompanies(snapshot).filter((other) => other.cik !== company.cik && other.sector === company.sector);
  const sameIndustry = others.filter((other) => company.industry && other.industry === company.industry);
  const rest = others.filter((other) => !sameIndustry.includes(other));
  const byCap = (a: DeskCompany, b: DeskCompany) => (b.marketCap ?? 0) - (a.marketCap ?? 0);
  return [...sameIndustry.sort(byCap), ...rest.sort(byCap)].slice(0, count);
}

export type BriefPart = string | { strong: string };

/**
 * The session in a few plain sentences, written from the snapshot alone (no model): breadth, the benchmark,
 * the strongest and weakest sector, the largest move among the 50 biggest companies, and 52-week extremes, all over
 * the companies the index filter keeps.
 */
export function marketBrief(snapshot: DeskSnapshot, filter: DeskIndexFilter = "sp500"): BriefPart[][] {
  const sentences: BriefPart[][] = [];
  const { benchmark } = snapshot;
  const view = deskView(snapshot, filter);
  const breadth = view.breadth;
  if (breadth.measured) {
    const mood = breadth.advancers > breadth.decliners * 1.5 ? "Most stocks rose" : breadth.decliners > breadth.advancers * 1.5 ? "Most stocks fell" : "It was a mixed session";
    sentences.push([
      `${mood}: `,
      { strong: `${breadth.advancers.toLocaleString("en-US")} of ${breadth.measured.toLocaleString("en-US")}` },
      ` ${INDEX_COMPANIES[filter]} closed higher and `,
      { strong: breadth.decliners.toLocaleString("en-US") },
      " lower",
      ...(benchmark?.returns.d1 !== null && benchmark?.returns.d1 !== undefined ? [", while ", { strong: `${benchmark.ticker} ${fmtPct(benchmark.returns.d1, 2)}` }] : []),
      ".",
    ]);
  }
  const sectors = view.sectors.filter((sector) => sector.returns.d1 !== null && sector.name !== "Other").sort((a, b) => b.returns.d1! - a.returns.d1!);
  if (sectors.length >= 2) {
    const best = sectors[0];
    const worst = sectors.at(-1)!;
    sentences.push([{ strong: best.name }, ` led (${fmtPct(best.returns.d1, 2)}) and `, { strong: worst.name }, ` lagged (${fmtPct(worst.returns.d1, 2)}).`]);
  }
  const largest = deskCompanies(snapshot, filter).slice(0, 50).filter((company) => company.returns.d1 !== null).sort((a, b) => Math.abs(b.returns.d1!) - Math.abs(a.returns.d1!))[0];
  if (largest && Math.abs(largest.returns.d1!) >= 0.015) {
    sentences.push(["Among the largest companies, ", { strong: largest.name }, ` ${largest.returns.d1! > 0 ? "rose" : "fell"} ${fmtPct(Math.abs(largest.returns.d1!), 1, false)}.`]);
  }
  if (breadth.newHighs || breadth.newLows) {
    sentences.push([{ strong: String(breadth.newHighs) }, ` closed at a 52-week high and `, { strong: String(breadth.newLows) }, " at a 52-week low."]);
  }
  return sentences;
}

// ---------------------------------------------------------------------------
// the next report and the analysts' consensus
// ---------------------------------------------------------------------------
export const REPORT_SESSION: Record<DeskReportSession, string> = { before: "before the open", during: "during the session", after: "after the close" };

/** The next report's date as the desk writes it: plain when the company announced it, "~" when it is projected. */
export function nextReportDate(company: Pick<DeskCompany, "nextEarnings" | "nextEarningsBasis">, style: "short" | "medium" | "weekday" = "short"): string {
  if (!company.nextEarnings) return "—";
  return `${company.nextEarningsBasis === "announced" ? "" : "~"}${fmtDate(company.nextEarnings, style)}`;
}

/** Where the next report's date comes from, in a few words. */
export function nextReportBasis(company: Pick<DeskCompany, "nextEarningsBasis" | "nextEarningsSession">): string {
  const basis = company.nextEarningsBasis === "announced" ? "announced" : company.nextEarningsBasis === "history" ? "from last year" : company.nextEarningsBasis === "cadence" ? "13-week step" : "";
  const session = company.nextEarningsSession ? `${REPORT_SESSION[company.nextEarningsSession.session]}${company.nextEarningsSession.basis === "habit" ? " as usual" : ""}` : "";
  return [basis, session].filter(Boolean).join(" · ");
}

/** The latest report's EPS against the consensus before it, as a fraction of the consensus (null without one). */
export function epsSurprise(company: Pick<DeskCompany, "consensus">): number | null {
  const last = company.consensus?.last;
  if (!last || !Number.isFinite(last.eps) || !Number.isFinite(last.consensus) || last.consensus === 0) return null;
  return (last.eps - last.consensus) / Math.abs(last.consensus);
}
