// Broken IPv6 egress (Boot Camp / some ISPs) hangs Node's fetch — force IPv4 first.
import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
/**
 * A sample of a symbol's older Stocktwits messages, walking back in time (owner, 2026-12-01: the Crowd strip of the
 * company outlook has no history before the hourly collector began on 2026-11-05).
 *
 *   npx tsx worker/stocktwits-history-sample.mts <TICKER> [--until 2019-01-01] [--step-hours 12] [--max-requests 400] [--pause-seconds 30]
 *
 * One page of 30 messages about every `--step-hours` hours, from the newest message back to `--until`. Each page is
 * kept whole (the messages, so that a model can read them later) with its summary: the authors' own Bullish and
 * Bearish labels and how fast the symbol's messages were arriving.
 * D:/research/alpha-engine/stocktwits-history/<TICKER>/samples.jsonl    one summary per page, newest first as walked
 * D:/research/alpha-engine/stocktwits-history/<TICKER>/messages.jsonl   the pages' messages
 * Resumable: a rerun continues below the oldest page kept. One request every `--pause-seconds` (the hourly collector
 * shares the address's allowance); HTTP 429 ends the run, to be continued later. No model, no database.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { nextMax, sampleOf, type HistorySample, type SampledMessage } from "./lib/stocktwits-history";

const ticker = (process.argv[2] ?? "").toUpperCase();
if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(ticker)) throw new Error("usage: stocktwits-history-sample.mts <TICKER> [--until YYYY-MM-DD] [--step-hours N] [--max-requests N] [--pause-seconds N]");
const arg = (name: string, fallback: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : fallback; };
const until = arg("--until", "2019-01-01");
const stepHours = Number(arg("--step-hours", "12"));
const maxRequests = Number(arg("--max-requests", "400"));
const pauseSeconds = Number(arg("--pause-seconds", "30"));
if (!/^\d{4}-\d{2}-\d{2}$/.test(until) || !(stepHours >= 1) || !(maxRequests >= 1) || !(pauseSeconds >= 5)) throw new Error("--until YYYY-MM-DD, --step-hours >= 1, --max-requests >= 1, --pause-seconds >= 5");

const archive = "D:/research/alpha-engine";
if (!existsSync(archive) || !/^d:/i.test(realpathSync(archive))) throw new Error("The research archive on D: is not reachable; nothing was fetched");
const dir = path.join(archive, "stocktwits-history", ticker);
mkdirSync(dir, { recursive: true });
const samplesFile = path.join(dir, "samples.jsonl"), messagesFile = path.join(dir, "messages.jsonl");
const samples: HistorySample[] = existsSync(samplesFile) ? readFileSync(samplesFile, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line) as HistorySample) : [];

const ask = async (max: number | null) => {
  const url = `https://api.stocktwits.com/api/2/streams/symbol/${encodeURIComponent(ticker)}.json${max === null ? "" : `?max=${max}`}`;
  const response = await fetch(url, { headers: { "user-agent": "alpha-engine-worker/1.0" }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) return { status: response.status, messages: [] as SampledMessage[] };
  return { status: 200, messages: ((await response.json()) as { messages?: SampledMessage[] }).messages ?? [] };
};

let requests = 0, kept = 0, stopped = "the request limit of this run";
while (requests < maxRequests) {
  const last = samples[samples.length - 1] ?? null;
  if (last && last.oldestAt.slice(0, 10) <= until) { stopped = `reached ${until}`; break; }
  // about 3,700 ids an hour across the site in 2026; the step corrects itself from the pages' own times
  const max = last ? nextMax(samples, stepHours, 3_700) : null;
  const answer = await ask(max);
  requests += 1;
  if (answer.status === 429) { stopped = "HTTP 429: the allowance is used up; continue later"; break; }
  if (answer.status !== 200) {
    // two tries for one page, then give up for this run (the collector skip rule); the next run asks again
    await new Promise((resolve) => setTimeout(resolve, 60_000));
    const again = await ask(max);
    requests += 1;
    if (again.status !== 200) { stopped = `HTTP ${again.status} twice for max ${String(max)}`; break; }
    answer.messages = again.messages;
  }
  const now = new Date().toISOString();
  const sample = sampleOf(answer.messages, max ?? answer.messages[0]?.id ?? 0, now);
  if (!sample) { stopped = `an empty page below id ${String(max)}: the symbol's messages end there`; break; }
  appendFileSync(messagesFile, answer.messages.map((message) => `${JSON.stringify({ id: message.id, createdAt: message.created_at ?? null, label: message.entities?.sentiment?.basic ?? null, followers: message.user?.followers ?? null, body: (message.body ?? "").slice(0, 2000) })}\n`).join(""), "utf8");
  appendFileSync(samplesFile, `${JSON.stringify(sample)}\n`, "utf8");
  samples.push(sample);
  kept += 1;
  if (kept % 25 === 0) console.log(`${ticker}: ${samples.length} pages, back to ${sample.oldestAt.slice(0, 10)}`);
  await new Promise((resolve) => setTimeout(resolve, pauseSeconds * 1000));
}
const oldest = samples[samples.length - 1];
console.log(JSON.stringify({ ticker, requests, pagesKeptThisRun: kept, pages: samples.length, from: oldest?.oldestAt.slice(0, 10) ?? null, to: samples[0]?.newestAt.slice(0, 10) ?? null, stopped }));
