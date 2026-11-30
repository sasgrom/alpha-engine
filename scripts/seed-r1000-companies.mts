/**
 * Adds the Russell 1000 companies outside the S&P scope to the registry (`companies`). Owner, 2026-11-30: "Add the
 * Russell companies" (following, company news and analysts' estimates work on registry companies).
 *
 *   npx tsx scripts/seed-r1000-companies.mts            dry run: the plan, nothing written
 *   npx tsx scripts/seed-r1000-companies.mts --apply    INSERT IGNORE in batches of at most 500 rows, then a read-back
 *
 * Rows: russellOtherCompanies() (worker/lib/schwab-price-series.ts: research-universe-r1000-current.json outside the
 * S&P 500 snapshot and the research source), one per company with its listed ticker. Name, SIC code and description,
 * fiscal year end and the exchange of that exact ticker come from the company's SEC submissions file already on D:
 * (D:/research/alpha-engine/engine/events/sec-submissions/CIK##########.json); the universe file's name is the fallback.
 * `sector` and `industry` stay NULL: the registry's sector is GICS from the S&P 500 table, so the desk snapshot keeps
 * these companies in `others` and out of the S&P views. INSERT IGNORE never touches an existing row.
 *
 * A ticker already held by another company in the registry stops the run before anything is written. Summary:
 * worker/.runs/local-generated/seed-r1000-companies.json.
 */
import "dotenv/config";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { getDb } from "../api/queries/connection";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { russellOtherCompanies } from "../worker/lib/schwab-price-series";

const apply = process.argv.includes("--apply");
const SUBMISSIONS = "D:/research/alpha-engine/engine/events/sec-submissions";
const BATCH = 500;
if (!existsSync(SUBMISSIONS)) throw new Error(`${SUBMISSIONS} is not reachable (is the D: drive mounted?); nothing was written`);

type Row = { cik: number; ticker: string; name: string; sic: string | null; sicDescription: string | null; exchange: string | null; fiscalYearEnd: string | null; source: "submissions" | "universe" };
const rows: Row[] = [];
for (const company of russellOtherCompanies()) {
  const file = path.join(SUBMISSIONS, `CIK${String(company.cik).padStart(10, "0")}.json`);
  const sub = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as { name?: string; sic?: string; sicDescription?: string; fiscalYearEnd?: string; tickers?: string[]; exchanges?: string[] }) : null;
  const at = sub?.tickers?.findIndex((ticker) => ticker.toUpperCase() === company.ticker.toUpperCase()) ?? -1;
  rows.push({
    cik: company.cik,
    ticker: company.ticker,
    name: sub?.name || company.name || company.ticker,
    sic: sub?.sic || null,
    sicDescription: sub?.sicDescription || null,
    exchange: at > -1 ? sub?.exchanges?.[at] || null : null,
    fiscalYearEnd: sub?.fiscalYearEnd || null,
    source: sub ? "submissions" : "universe",
  });
}

const client = getDb().$client.promise();
const [existing] = (await client.query("SELECT cik, ticker FROM companies")) as [Array<{ cik: number; ticker: string }>, unknown];
const registryCiks = new Set(existing.map((row) => Number(row.cik)));
const tickerOwner = new Map(existing.map((row) => [String(row.ticker).toUpperCase(), Number(row.cik)]));
const already = rows.filter((row) => registryCiks.has(row.cik));
const conflicts = rows.filter((row) => !registryCiks.has(row.cik) && tickerOwner.has(row.ticker.toUpperCase()));
const toInsert = rows.filter((row) => !registryCiks.has(row.cik));
const summary: Record<string, unknown> = {
  mode: apply ? "apply" : "dry-run",
  at: new Date().toISOString(),
  candidates: rows.length,
  alreadyInRegistry: already.map((row) => `${row.ticker}/${row.cik}`),
  tickerConflicts: conflicts.map((row) => ({ ticker: row.ticker, cik: row.cik, heldBy: tickerOwner.get(row.ticker.toUpperCase()) })),
  toInsert: toInsert.length,
  fromSubmissions: toInsert.filter((row) => row.source === "submissions").length,
  withoutExchange: toInsert.filter((row) => !row.exchange).map((row) => row.ticker),
  withoutSic: toInsert.filter((row) => !row.sic).map((row) => row.ticker),
  registryBefore: existing.length,
};
console.log(`[seed-r1000] ${rows.length} candidates · ${already.length} already in the registry · ${toInsert.length} to insert · ${conflicts.length} ticker conflicts · registry ${existing.length} rows`);
if (conflicts.length) {
  writeJsonAtomic(path.resolve("worker/.runs/local-generated/seed-r1000-companies.json"), summary);
  await client.end();
  throw new Error(`Tickers already held by another registry company: ${conflicts.map((row) => row.ticker).join(", ")}; nothing was written`);
}
if (!apply) {
  for (const row of toInsert.slice(0, 5)) console.log(`[seed-r1000]   ${JSON.stringify(row)}`);
  writeJsonAtomic(path.resolve("worker/.runs/local-generated/seed-r1000-companies.json"), summary);
  await client.end();
  console.log("[seed-r1000] dry run: nothing written (--apply writes)");
  process.exit(0);
}

let inserted = 0;
for (let start = 0; start < toInsert.length; start += BATCH) {
  const batch = toInsert.slice(start, start + BATCH);
  const [result] = (await client.query(
    "INSERT IGNORE INTO companies (cik, ticker, name, sic, sicDescription, exchange, fiscalYearEnd, inUniverse, updatedAt) VALUES ?",
    [batch.map((row) => [row.cik, row.ticker, row.name, row.sic, row.sicDescription, row.exchange, row.fiscalYearEnd, 1, new Date()])],
  )) as [{ affectedRows: number }, unknown];
  inserted += Number(result.affectedRows ?? 0);
  console.log(`[seed-r1000] batch ${start / BATCH + 1}: ${batch.length} rows, ${result.affectedRows} inserted`);
}
// read-back: every planned row is in the registry with the planned ticker and an empty sector
const [back] = (await client.query("SELECT cik, ticker, sector FROM companies WHERE cik IN (?)", [toInsert.map((row) => row.cik)])) as [Array<{ cik: number; ticker: string; sector: string | null }>, unknown];
const backByCik = new Map(back.map((row) => [Number(row.cik), row]));
const missing = toInsert.filter((row) => !backByCik.has(row.cik)).map((row) => row.ticker);
const different = toInsert.filter((row) => backByCik.has(row.cik) && (backByCik.get(row.cik)!.ticker !== row.ticker || backByCik.get(row.cik)!.sector !== null)).map((row) => row.ticker);
const [[{ n }]] = (await client.query("SELECT COUNT(*) AS n FROM companies")) as [Array<{ n: number }>, unknown];
await client.end();
Object.assign(summary, { inserted, readBack: { found: back.length, missing, different }, registryAfter: Number(n) });
writeJsonAtomic(path.resolve("worker/.runs/local-generated/seed-r1000-companies.json"), summary);
console.log(`[seed-r1000] inserted ${inserted} · read back ${back.length} · missing ${missing.length} · different ${different.length} · registry ${existing.length} -> ${n}`);
if (missing.length || different.length) throw new Error(`Read-back failed: missing ${missing.join(", ")} different ${different.join(", ")}`);
process.exit(0);
