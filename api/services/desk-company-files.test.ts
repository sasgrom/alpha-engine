import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DESK_COMPANY_SCHEMA_VERSION } from "@contracts/desk-company";
import { latestWatchlistFilings, readDeskCompanyFile, readLatestFilings } from "./desk-company-files";

const file = {
  filings: [
    { cik: 2, ticker: "TWO", accession: "0000000002-26-000003", form: "8-K", filed: "2026-11-23", acceptedEt: "2026-11-23T16:05:00", earnings: true },
    { cik: 3, ticker: "THREE", accession: "0000000003-26-000001", form: "10-Q", filed: "2026-11-21", acceptedEt: null, earnings: false },
    { cik: 2, ticker: "TWO", accession: "0000000002-26-000002", form: "8-K", filed: "2026-11-20", acceptedEt: "2026-11-20T08:00:00", earnings: false },
    { cik: 1, ticker: "ONE", accession: "0000000001-26-000001", form: "10-K", filed: "2026-11-19", acceptedEt: "2026-11-19T17:00:00", earnings: false },
  ],
};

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
});
