import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DESK_COMPANY_SCHEMA_VERSION, type DeskCompanyEarningsHistory } from "@contracts/desk-company";
import { earningsHistoryFor, latestWatchlistFilings, readDeskCompanyFile, readDeskScreen, readInsiderPerson, readLatestFilings, recentInsiderPurchases } from "./desk-company-files";

const file = {
  filings: [
    { cik: 2, ticker: "TWO", accession: "0000000002-26-000003", form: "8-K", filed: "2026-11-23", acceptedEt: "2026-11-23T16:05:00", earnings: true },
    { cik: 3, ticker: "THREE", accession: "0000000003-26-000001", form: "10-Q", filed: "2026-11-21", acceptedEt: null, earnings: false },
    { cik: 2, ticker: "TWO", accession: "0000000002-26-000002", form: "8-K", filed: "2026-11-20", acceptedEt: "2026-11-20T08:00:00", earnings: false },
    { cik: 1, ticker: "ONE", accession: "0000000001-26-000001", form: "10-K", filed: "2026-11-19", acceptedEt: "2026-11-19T17:00:00", earnings: false },
  ],
};

describe("the earnings history for one reader", () => {
  it("leaves each report's analysts' consensus out for a reader without the agreement", () => {
    const consensus = { reported: 1.85, consensus: 1.77, source: "yahoo" as const, basis: "adjusted" as const, releaseEps: null, otherConsensus: null };
    const history: DeskCompanyEarningsHistory = {
      schemaVersion: DESK_COMPANY_SCHEMA_VERSION, cik: 320193, ticker: "AAPL", builtAt: "2026-12-05T00:00:00.000Z",
      summary: { reports: 1, since: "2026-11-05", medianAbs: 0.03, rose: 1, medianExcess: 0.02, afterRise: { reports: 0, median: null }, afterFall: { reports: 0, median: null }, consensus: { reports: 1, beat: 1, missed: 0, afterBeat: { reports: 1, median: 0.03 }, afterMiss: { reports: 0, median: null } } },
      reactions: [{ accession: "a", date: "2026-11-05", session: "after" as const, timed: true, start: "2026-11-05", end: "2026-11-06", reaction: 0.03, market: 0.01, driftEnd: null, drift: null, driftMarket: null, driftSessions: null, driftComplete: false, season: "2026-09-30", consensus }],
    };
    expect(earningsHistoryFor(history, true)).toBe(history);
    const member = earningsHistoryFor(history, false)!;
    expect(member.summary.consensus).toBeNull();
    expect(member.reactions[0].consensus).toBeNull();
    expect(member.reactions[0].reaction).toBe(0.03);
    expect(history.reactions[0].consensus).toBe(consensus);
    expect(earningsHistoryFor(null, false)).toBeNull();
  });
});

describe("the watchlist's filings feed", () => {
  it("keeps the followed companies, in the file's order, up to the limit", () => {
    const rows = latestWatchlistFilings(file, [1, 2], 2);
    expect(rows.map((row) => row.accessionNo)).toEqual(["0000000002-26-000003", "0000000002-26-000002"]);
    expect(rows[0]).toEqual({ id: "0000000002-26-000003", cik: 2, ticker: "TWO", form: "8-K", filingDate: "2026-11-23", accessionNo: "0000000002-26-000003", acceptedEt: "2026-11-23T16:05:00", earnings: true });
    expect(latestWatchlistFilings(file, [1, 2], 10)).toHaveLength(3);
  });

  it("is empty without the file or without followed companies in it", () => {
    expect(latestWatchlistFilings(null, [1], 5)).toEqual([]);
    expect(latestWatchlistFilings(file, [9], 5)).toEqual([]);
  });
});

describe("the company files of the Russell companies outside the S&P 500", () => {
  afterEach(() => vi.restoreAllMocks());
  const write = (file: string, value: unknown) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(value)); };

  it("reads a per-company file from the Russell folder only when the main folder has none, never an across-company file", () => {
    const cwd = mkdtempSync(path.join(tmpdir(), "desk-company-"));
    vi.spyOn(process, "cwd").mockReturnValue(cwd);
    const main = path.join(cwd, "worker/.runs/desk-company"), russell = path.join(cwd, "worker/.runs/desk-company-r1000");
    write(path.join(main, "statements/1.json"), { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, from: "main" });
    write(path.join(russell, "statements/1.json"), { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, from: "russell" });
    write(path.join(russell, "statements/2.json"), { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, from: "russell" });
    write(path.join(russell, "screen.json"), { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, from: "russell" });
    expect(readDeskCompanyFile<{ schemaVersion: number; from: string }>("statements/1.json")?.from).toBe("main");
    expect(readDeskCompanyFile<{ schemaVersion: number; from: string }>("statements/2.json")?.from).toBe("russell");
    expect(readDeskCompanyFile("statements/3.json")).toBeNull();
    expect(readDeskCompanyFile("screen.json")).toBeNull();
  });

  it("joins the latest filings of both folders into one feed, newest first, so a followed Russell company has its own", () => {
    const cwd = mkdtempSync(path.join(tmpdir(), "desk-company-"));
    vi.spyOn(process, "cwd").mockReturnValue(cwd);
    const main = path.join(cwd, "worker/.runs/desk-company"), russell = path.join(cwd, "worker/.runs/desk-company-r1000");
    expect(readLatestFilings()).toBeNull();
    const head = { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, days: 30, builtAt: "2026-12-04T00:00:00Z" };
    write(path.join(main, "filings-latest.json"), { ...head, asOf: "2026-12-02", filings: [
      { cik: 1, ticker: "ONE", accession: "0000000001-26-000002", form: "8-K", filed: "2026-12-02", acceptedEt: "2026-12-02T08:00:00", earnings: true },
      { cik: 1, ticker: "ONE", accession: "0000000001-26-000001", form: "10-Q", filed: "2026-11-20", acceptedEt: null, earnings: false },
    ] });
    write(path.join(russell, "filings-latest.json"), { ...head, asOf: "2026-12-03", filings: [
      { cik: 7, ticker: "LAMR", accession: "0000000007-26-000001", form: "8-K", filed: "2026-12-03", acceptedEt: "2026-12-03T16:10:00", earnings: true },
      { cik: 7, ticker: "LAMR", accession: "0000000007-26-000000", form: "10-Q", filed: "2026-11-25", acceptedEt: "2026-11-25T09:00:00", earnings: false },
    ] });
    const feed = readLatestFilings();
    expect(feed?.asOf).toBe("2026-12-03");
    expect(feed?.filings.map((filing) => filing.ticker + " " + filing.filed)).toEqual(["LAMR 2026-12-03", "ONE 2026-12-02", "LAMR 2026-11-25", "ONE 2026-11-20"]);
    expect(latestWatchlistFilings(feed, [7], 5).map((row) => row.accessionNo)).toEqual(["0000000007-26-000001", "0000000007-26-000000"]);
  });

  it("joins the screener's fundamentals of both folders, a company taken once, the standards named together", () => {
    const cwd = mkdtempSync(path.join(tmpdir(), "desk-company-"));
    vi.spyOn(process, "cwd").mockReturnValue(cwd);
    const main = path.join(cwd, "worker/.runs/desk-company"), russell = path.join(cwd, "worker/.runs/desk-company-r1000");
    expect(readDeskScreen()).toBeNull();
    const row = (cik: number, ticker: string) => ({ cik, ticker, periodEnd: "2026-09-30", filed: "2026-11-01", revenue: 1, revenueYearAgo: 1, netIncome: 1, freeCashFlow: 1, epsDiluted: 1, epsHow: "year", dollarVolume: null });
    write(path.join(russell, "screen.json"), { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, standard: "r1-v3.3 of 2026-12-04", pricesAsOf: null, builtAt: "", companies: [row(7, "LAMR"), row(1, "ONE-R")] });
    // the Russell file alone still answers
    expect(readDeskScreen()?.companies.map((company) => company.ticker)).toEqual(["LAMR", "ONE-R"]);
    write(path.join(main, "screen.json"), { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, standard: "v3.3 of 2026-12-04", pricesAsOf: "2026-12-04", builtAt: "", companies: [row(1, "ONE")] });
    const screen = readDeskScreen()!;
    expect(screen).toMatchObject({ standard: "v3.3 of 2026-12-04 and r1-v3.3 of 2026-12-04", pricesAsOf: "2026-12-04" });
    expect(screen.companies.map((company) => company.ticker)).toEqual(["ONE", "LAMR"]);
  });

  it("joins a person's insider records of both folders: companies and trades newest first, counts summed", () => {
    const cwd = mkdtempSync(path.join(tmpdir(), "desk-company-"));
    vi.spyOn(process, "cwd").mockReturnValue(cwd);
    const main = path.join(cwd, "worker/.runs/desk-company"), russell = path.join(cwd, "worker/.runs/desk-company-r1000");
    expect(readInsiderPerson(42)).toBeNull();
    const person = { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, ownerCik: 42, version: "i1.1", builtAt: "" };
    const trade = { filed: "2026-11-02", owner: "DOE JANE", more: 0, role: "Director", code: "P", shares: 10, price: 5, valueUsd: 50, plan: false, ownerCik: 42 };
    write(path.join(main, "insiders/persons/42.json"), { ...person, name: "DOE JANE", names: [], since: "2020-12-05", asOf: "2026-12-02", tradeCount: 1, marketCount: 1,
      companies: [{ cik: 1, ticker: "ONE", roles: ["Director"], first: "2024-01-02", last: "2026-11-02", trades: 1, bought: 50, sold: 0 }],
      trades: [{ ...trade, cik: 1, ticker: "ONE", date: "2026-11-01" }] });
    expect(readInsiderPerson(42)?.companies).toHaveLength(1);
    write(path.join(russell, "insiders/persons/42.json"), { ...person, name: "DOE JANE M", names: ["DOE JANE"], since: "2020-12-04", asOf: "2026-12-01", tradeCount: 3, marketCount: 2,
      companies: [{ cik: 7, ticker: "LAMR", roles: ["Chief Financial Officer"], first: "2021-03-01", last: "2026-11-20", trades: 3, bought: 0, sold: 900 }],
      trades: [{ ...trade, cik: 7, ticker: "LAMR", date: "2026-11-19", code: "S" }] });
    const joined = readInsiderPerson(42)!;
    expect(joined).toMatchObject({ name: "DOE JANE", names: ["DOE JANE M"], since: "2020-12-04", asOf: "2026-12-02", tradeCount: 4, marketCount: 3 });
    expect(joined.companies.map((company) => company.ticker)).toEqual(["LAMR", "ONE"]);
    expect(joined.trades.map((row) => `${row.ticker} ${row.date}`)).toEqual(["LAMR 2026-11-19", "ONE 2026-11-01"]);
  });

  it("takes the followed companies' open-market purchases outside plans filed in the last 30 days, from both folders, newest filing first", () => {
    const cwd = mkdtempSync(path.join(tmpdir(), "desk-company-"));
    vi.spyOn(process, "cwd").mockReturnValue(cwd);
    const main = path.join(cwd, "worker/.runs/desk-company"), russell = path.join(cwd, "worker/.runs/desk-company-r1000");
    const line = { owner: "DOE JANE", more: 0, role: "Director", code: "P", shares: 10, price: 5, valueUsd: 50, plan: false, ownerCik: 42 };
    const head = { schemaVersion: DESK_COMPANY_SCHEMA_VERSION, version: "i1.1", asOf: "2026-12-04", builtAt: "", tradeCount: 0, marketCount: 0, quarters: [], year: {} };
    write(path.join(main, "insiders/1.json"), { ...head, cik: 1, ticker: "ONE", trades: [
      { ...line, date: "2026-12-01", filed: "2026-12-03" },
      { ...line, date: "2026-12-02", filed: "2026-12-03", code: "S" },
      { ...line, date: "2026-11-20", filed: "2026-11-21", plan: true },
      { ...line, date: "2026-11-03", filed: "2026-11-04" },
      { ...line, date: "2026-11-01", filed: "2026-11-03" },
    ] });
    write(path.join(russell, "insiders/7.json"), { ...head, cik: 7, ticker: "LAMR", trades: [{ ...line, date: "2026-11-25", filed: "2026-11-26", owner: "ROE RICHARD" }] });
    const rows = recentInsiderPurchases([1, 7, 9, 1]);
    // the sale, the plan purchase and the filing of 3 November (31 days before 4 December) are left out; company 9 has no file
    expect(rows.map((row) => `${row.ticker} ${row.date} ${row.filed}`)).toEqual(["ONE 2026-12-01 2026-12-03", "LAMR 2026-11-25 2026-11-26", "ONE 2026-11-03 2026-11-04"]);
    expect(rows[1]).toMatchObject({ cik: 7, owner: "ROE RICHARD", valueUsd: 50 });
  });
});
