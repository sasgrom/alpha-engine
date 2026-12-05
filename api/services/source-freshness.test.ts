import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { sourceFreshness } from "../../worker/lib/source-freshness";
import { sourceInputs } from "./source-freshness";

const root = mkdtempSync(path.join(tmpdir(), "source-freshness-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const write = (relative: string, value: unknown) => { const file = path.join(root, relative); mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(value)); };

describe("the sources table's inputs", () => {
  it("reads each source's newest day from the desk's own files and its job's last run", () => {
    const company = (cik: number, over: Record<string, unknown> = {}) => ({ cik, quarters: 40, lastQuarter: "2026-09-30", guidancePeriods: 4, actions: true, holders: true, insiderTrades: 10, filings: 50, ...over });
    write("worker/.runs/desk-company/index.json", {
      builtAt: "2026-11-24T10:28:03Z", filingsAsOf: "2026-11-23", insidersAsOf: "2026-11-13", insidersVersion: "i1.1.20261116", guidanceVersion: "g1.2.20261124", standard: "v3.2", standardGeneratedAt: "2026-11-23T11:32:43Z", holdersPeriod: "2026-09-30", holdersVersion: "k16.6", pricesAsOf: "2026-11-23",
      // a company whose newest quarter is June's (147 days before the build), one without guidance, one without holders
      companies: [company(1), company(2, { lastQuarter: "2026-06-30", guidancePeriods: 0 }), company(3, { holders: false, insiderTrades: 0 })],
    });
    write("worker/.runs/desk-company/guidance-market.json", { asOf: "2026-11-20" });
    write("worker/.runs/desk-macro.json", { archiveGeneratedAt: "2026-11-22T13:43:12Z", series: [{ seriesId: "DGS10", date: "2026-11-19" }, { seriesId: "CPIAUCSL", date: "2026-10-01" }, { seriesId: "VIXCLS", date: "2026-11-19" }] });
    write("worker/.runs/desk-short-interest.json", { asOf: "2026-10-30", settlements: ["2026-10-30"], companies: { 1: [{ date: "2026-10-30" }], 2: [{ date: "2026-10-15" }], 9: [{ date: "2026-10-30" }] } });
    write("public/reports/prediction-markets.json", { asOf: "2026-11-24T00:35:00.180Z" });
    write("worker/.runs/local-generated/std-insiders-refresh.json", { status: "failed", finishedAt: "2026-11-24T11:50:00Z", error: "Regression check refused the load" });
    write("worker/.runs/local-generated/std-guidance-g3-refresh.json", { status: "complete", finishedAt: "2026-11-24T10:28:31Z" });
    const inputs = sourceInputs(root, { "desk-company-statements": { status: "done", endedAt: "2026-11-24T10:06:42Z" }, "13f-refresh": { status: "done", endedAt: "2026-11-23T13:00:36Z" } }, "2026-11-23", [], path.join(root, "research"), [{ lastDate: "2026-11-23" }, { lastDate: "2026-11-20" }]);
    const rows = Object.fromEntries(sourceFreshness(inputs, "2026-11-24").map((row) => [row.id, row]));
    expect(rows.filings).toMatchObject({ newest: "2026-11-23", state: "current", run: { status: "done" } });
    // the insider refresh failed: the row says so whatever the data's age
    expect(rows.insiders).toMatchObject({ newest: "2026-11-13", ageDays: 11, state: "failed", detail: "i1.1.20261116", run: { error: "Regression check refused the load" } });
    expect(rows.guidance).toMatchObject({ newest: "2026-11-20", state: "current", detail: "g1.2.20261124" });
    // the monthly series do not make the macro row look old: the daily ones are read
    expect(rows.macro).toMatchObject({ newest: "2026-11-19", state: "current" });
    expect(rows["short-interest"]).toMatchObject({ newest: "2026-10-30", ageDays: 25, state: "current" });
    expect(rows.holders).toMatchObject({ newest: "2026-09-30", state: "current" });
    expect(rows.prices).toMatchObject({ newest: "2026-11-23", state: "current" });
    expect(rows["prediction-markets"]).toMatchObject({ newest: "2026-11-24", ageDays: 0, state: "current" });
    expect(rows.fundamentals).toMatchObject({ newest: "2026-11-23", detail: "v3.2" });
    // how many of the list's companies each source covers
    expect(rows.fundamentals.coverage).toEqual({ covered: 2, of: 3, what: "with a quarter ended in the 135 days before the build" });
    expect(rows.guidance.coverage).toMatchObject({ covered: 2, of: 3 });
    expect(rows.holders.coverage).toMatchObject({ covered: 2, of: 3 });
    expect(rows.insiders.coverage).toMatchObject({ covered: 2, of: 3 });
    expect(rows.filings.coverage).toMatchObject({ covered: 3, of: 3 });
    // short interest counts the index's companies with a reading at the newest settlement, not the file's other entries
    expect(rows["short-interest"].coverage).toMatchObject({ covered: 1, of: 3 });
    expect(rows.prices.coverage).toEqual({ covered: 1, of: 2, what: "with a close for the last session" });
    expect(rows.macro.coverage ?? null).toBeNull();
  });

  it("judges the Russell 1000 layers by their own files: desk index, closes, quotes, short interest and panel", () => {
    const research = path.join(root, "research");
    write("worker/.runs/desk-company-r1000/index.json", { builtAt: "2026-11-30T23:09:56Z", filingsAsOf: "2026-11-27", insidersAsOf: "2026-11-27", insidersVersion: "r1000.20261129", standard: "r1 of 2026-11-30", standardGeneratedAt: "2026-11-30T14:34:56Z", guidanceVersion: "g1.2.20261128", holdersPeriod: "2026-09-30", holdersVersion: "k16.6", pricesAsOf: null });
    write("worker/.runs/r1000-short-interest.json", { asOf: "2026-11-13" });
    write("research/engine/r1000-panel/current.json", { updatedAt: "2026-11-29T16:24:57Z", panel: "D:/research/alpha-engine/engine/r1000-panel/20261129T162438Z" });
    write("research/schwab-r1000/quotes/2026-11-28/A.json", {});
    write("research/schwab-r1000/quotes/2026-11-29/A.json", {});
    write("research/schwab-r1000/quotes/2026-11-29/B.json", {});
    const others = [{ lastDate: "2026-11-27" }, { lastDate: "2026-11-27" }, { lastDate: "2026-11-27" }, { lastDate: "2026-11-20" }];
    const runs = { "desk-company-r1000": { status: "done", endedAt: "2026-11-30T15:04:01Z" }, "schwab-fetch-r1000": { status: "error", endedAt: "2026-11-30T01:20:00Z", error: "Process exited with code 1" } };
    const rows = Object.fromEntries(sourceFreshness(sourceInputs(root, runs, "2026-11-27", others, research), "2026-11-30").map((row) => [row.id, row]));
    expect(rows["r1000-filings"]).toMatchObject({ newest: "2026-11-27", ageDays: 3, state: "current", run: { status: "done" } });
    expect(rows["r1000-insiders"]).toMatchObject({ newest: "2026-11-27", detail: "r1000.20261129" });
    expect(rows["r1000-fundamentals"]).toMatchObject({ newest: "2026-11-30", detail: "r1 of 2026-11-30", state: "current" });
    // the session most Russell companies reach, not the newest of any one company
    expect(rows["r1000-prices"]).toMatchObject({ newest: "2026-11-27", detail: "3 of 4 companies at 2026-11-27" });
    // a failed fetch marks the quotes row failed, whatever the folder's date
    expect(rows["r1000-quotes"]).toMatchObject({ newest: "2026-11-29", detail: "2 quote files", state: "failed" });
    expect(rows["r1000-short-interest"]).toMatchObject({ newest: "2026-11-13", ageDays: 17, state: "current" });
    expect(rows["r1000-panel"]).toMatchObject({ newest: "2026-11-29", detail: "20261129T162438Z", state: "current" });
  });

  it("says unknown for every source when nothing is built", () => {
    const rows = sourceFreshness(sourceInputs(path.join(root, "empty"), {}, null, [], path.join(root, "empty-research")), "2026-11-24");
    expect(new Set(rows.map((row) => row.state))).toEqual(new Set(["unknown"]));
    expect(rows).toHaveLength(17);
  });
});
