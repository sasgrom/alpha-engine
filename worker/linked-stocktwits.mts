// Broken IPv6 egress (Boot Camp / some ISPs) hangs Node's fetch — force IPv4 first.
import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
/**
 * Stocktwits messages of the linked companies (worker/research-universe-linked.json), kept raw on D: so that their
 * history starts now (owner, 2026-12-01: "full stack of facts so that we dont have to come back to partial filled
 * company"). The hourly collector of the registry companies (worker/stocktwits.mts) stores scored rows in the app
 * database through the server; the linked companies are not registry companies, so their messages are kept as files.
 *
 *   npx tsx worker/linked-stocktwits.mts
 *
 * D:/research/alpha-engine/linked/stocktwits/<TICKER>/<UTC date>.jsonl   one line per message, first seen that day
 * D:/research/alpha-engine/linked/stocktwits/state.json                  the newest message id seen per ticker
 * A ticker that fails is reported and skipped; the run ends in error if every ticker failed.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "./lib/json-file";
import { linkedCompanies } from "./lib/linked-filings";
import { newMessages, type StocktwitsMessage } from "./lib/linked-stocktwits";

const archive = "D:/research/alpha-engine";
if (!existsSync(archive) || !/^d:/i.test(realpathSync(archive))) throw new Error("The research archive on D: is not reachable; nothing was fetched");
const root = path.join(archive, "linked", "stocktwits");
mkdirSync(root, { recursive: true });
const stateFile = path.join(root, "state.json");
const state = existsSync(stateFile) ? (JSON.parse(readFileSync(stateFile, "utf8")) as Record<string, { newestId: number; fetchedAt: string; kept: number }>) : {};
const now = new Date().toISOString();
const summary: Record<string, unknown>[] = [];
let failed = 0;
const companies = linkedCompanies();
for (const company of companies) {
  try {
    const response = await fetch(`https://api.stocktwits.com/api/2/streams/symbol/${encodeURIComponent(company.ticker)}.json`, { headers: { "user-agent": "alpha-engine-worker/1.0" }, signal: AbortSignal.timeout(20_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = (await response.json()) as { messages?: StocktwitsMessage[] };
    const fresh = newMessages(body.messages ?? [], state[company.ticker]?.newestId ?? 0, company, now);
    if (fresh.length) {
      const dir = path.join(root, company.ticker);
      mkdirSync(dir, { recursive: true });
      appendFileSync(path.join(dir, `${now.slice(0, 10)}.jsonl`), fresh.map((row) => `${JSON.stringify(row)}\n`).join(""), "utf8");
    }
    state[company.ticker] = { newestId: Math.max(state[company.ticker]?.newestId ?? 0, ...fresh.map((row) => row.id)), fetchedAt: now, kept: (state[company.ticker]?.kept ?? 0) + fresh.length };
    summary.push({ ticker: company.ticker, inAnswer: body.messages?.length ?? 0, new: fresh.length });
  } catch (error) {
    failed += 1;
    summary.push({ ticker: company.ticker, error: String((error as Error).message ?? error).slice(0, 120) });
  }
  await new Promise((resolve) => setTimeout(resolve, 1500));
}
writeJsonAtomic(stateFile, state);
console.log(JSON.stringify({ at: now, companies: summary }));
if (companies.length > 0 && failed === companies.length) process.exit(1);
