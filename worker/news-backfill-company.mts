// Broken IPv6 egress (Boot Camp / some ISPs) hangs Node's fetch — force IPv4 first.
import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
/**
 * Headlines of one company for the months before our news collection began (2026-11-25), from Google News, which
 * takes date bounds in a search (owner, 2026-12-01: no deep reading of old archives; the last six months, then go
 * forward).
 *
 *   npx tsx worker/news-backfill-company.mts <TICKER> "<company name>" --from 2026-06-01 --to 2026-11-24 [--days 7] [--pause-seconds 12]
 *
 * One search per window of `--days` days: "<name> <ticker> after:<day> before:<day>". Kept apart from the live
 * archive, because a backfilled story has no first-seen time of ours: its time is the outlet's own publication time
 * (`publishedAt`), and every row says `backfilled: true`.
 * D:/research/alpha-engine/news/backfill/<TICKER>/raw/<from>_<to>.xml     the answers as received
 * D:/research/alpha-engine/news/backfill/<TICKER>/items.jsonl             one row per story, oldest first
 * D:/research/alpha-engine/news/backfill/<TICKER>/state.json              the windows done
 * Resumable: a window done is not asked again. HTTP 429 ends the run (Google refuses for a while); continue later.
 * A window that answers the feed's limit of 100 stories is split in two and asked again, so that busy weeks are
 * not cut. English only, like the collector.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "./lib/json-file";
import { backfillRow, splitWindow, windowsBetween, type BackfillRow } from "./lib/news-backfill";
import { parseFeed } from "./lib/news-feeds";
import { newsLanguage } from "./lib/news-language";

const [ticker, name] = [String(process.argv[2] ?? "").toUpperCase(), String(process.argv[3] ?? "")];
const arg = (flag: string, fallback: string) => { const index = process.argv.indexOf(flag); return index > -1 ? process.argv[index + 1] : fallback; };
const from = arg("--from", ""), to = arg("--to", "");
const days = Number(arg("--days", "7")), pauseSeconds = Number(arg("--pause-seconds", "12"));
if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(ticker) || !name || !/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to || !(days >= 1) || !(pauseSeconds >= 8)) {
  throw new Error('usage: news-backfill-company.mts <TICKER> "<company name>" --from YYYY-MM-DD --to YYYY-MM-DD [--days 7] [--pause-seconds 12]');
}
const archive = "D:/research/alpha-engine/news";
if (!existsSync(archive) || !/^d:/i.test(realpathSync(archive))) throw new Error("The news archive on D: is not reachable; nothing was fetched");
const dir = path.join(archive, "backfill", ticker);
mkdirSync(path.join(dir, "raw"), { recursive: true });
const stateFile = path.join(dir, "state.json"), itemsFile = path.join(dir, "items.jsonl");
const state = existsSync(stateFile) ? (JSON.parse(readFileSync(stateFile, "utf8")) as { done: Record<string, number> }) : { done: {} };
const rows = new Map<string, BackfillRow>();
if (existsSync(itemsFile)) for (const line of readFileSync(itemsFile, "utf8").split("\n").filter(Boolean)) { const row = JSON.parse(line) as BackfillRow; rows.set(row.id, row); }

const queue = windowsBetween(from, to, days).filter(([a, b]) => !(`${a}_${b}` in state.done));
let requests = 0, stopped = "all windows done";
const save = () => {
  writeFileSync(`${itemsFile}.tmp`, [...rows.values()].sort((a, b) => (a.publishedAt ?? "").localeCompare(b.publishedAt ?? "") || a.id.localeCompare(b.id)).map((row) => `${JSON.stringify(row)}\n`).join(""), "utf8");
  // written beside the file and renamed: the previous list stays whole until the new one is
  renameSync(`${itemsFile}.tmp`, itemsFile);
  writeJsonAtomic(stateFile, state);
};
while (queue.length) {
  const [a, b] = queue.shift()!;
  // Google reads "before" as exclusive of that day: ask one day past the window's last day
  const next = new Date(Date.parse(`${b}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(`${name} ${ticker} after:${a} before:${next}`)}&hl=en-US&gl=US&ceid=US:en`;
  const response = await fetch(url, { headers: { "user-agent": "alpha-engine-worker/1.0" }, signal: AbortSignal.timeout(30_000) }).catch((error: unknown) => ({ ok: false, status: 0, text: async () => String(error) }) as unknown as Response);
  requests += 1;
  if (response.status === 429) { stopped = "HTTP 429: Google refuses for a while; continue later"; queue.unshift([a, b]); break; }
  if (!response.ok) { stopped = `HTTP ${response.status} for ${a}..${b}`; queue.unshift([a, b]); break; }
  const text = await response.text();
  writeFileSync(path.join(dir, "raw", `${a}_${b}.xml`), text, "utf8");
  const items = parseFeed(text);
  if (items.length >= 100 && a < b) {
    // the feed's limit: the window holds more than it shows; its halves are asked instead
    queue.unshift(...splitWindow(a, b));
  } else {
    let kept = 0;
    for (const item of items) {
      const row = backfillRow(item, ticker, [a, b], new Date().toISOString());
      if (!row || !newsLanguage({ title: row.title, summary: row.summary, url: row.url }).english || rows.has(row.id)) continue;
      rows.set(row.id, row);
      kept += 1;
    }
    state.done[`${a}_${b}`] = items.length;
    console.log(`${a}..${b}: ${items.length} in the answer, ${kept} new`);
    save();
  }
  await new Promise((resolve) => setTimeout(resolve, pauseSeconds * 1000));
}
save();
console.log(JSON.stringify({ ticker, requests, windowsDone: Object.keys(state.done).length, windowsLeft: queue.length, stories: rows.size, stopped }));
