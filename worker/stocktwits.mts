// Broken IPv6 egress (Boot Camp / some ISPs) hangs Node's fetch — force IPv4 first.
import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
/**
 * Stocktwits collector (home worker, Variant C). Run: npx tsx worker/stocktwits.mts
 *
 * Public per-symbol stream (30 latest messages) → aggregate buzz + sentiment
 * label per company → local ingest. payloadKey = newest message id + count,
 * so reruns without new messages dedupe to zero. Anonymous API is rate-limited
 * per IP (~200 req/h): we serialize with a 2s pause, 5 tickers stay far below.
 */
import "dotenv/config";
import { fetchJson } from "./lib/http";
import { postSignals, type SignalRow } from "./lib/ingest";
import { aggregateStream, buildCrowdRow, buildStocktwitsRows, CROWD_MODEL, crowdPrompt } from "./lib/stocktwits";
import { loadUniverse } from "./lib/universe";
import { extractVerdict, generate, status as ollamaStatus } from "./lib/ollama";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ingestUrl = process.env.INGEST_URL ?? "http://127.0.0.1:3000/api/worker/ingest";

// 5d: LLM crowd read is OPTIONAL — the GPU is never a point of failure for
// the deterministic rows. Daemon down/model missing → crowd rows skipped.
const llm = await ollamaStatus();
// A daemon that lists the model can still be unable to run it (the graphics card gone, 2026-12-07): each call then
// waits out its two minutes, 50 companies hold the one lane for 100 minutes and the rows are posted only at the end.
// So the first failed call ends the crowd reads of the run.
let llmReady = llm.ok && llm.models.includes(CROWD_MODEL);
console.log(`[stocktwits] LLM crowd read: ${llmReady ? CROWD_MODEL : "OFF (daemon/model unavailable — deterministic rows only)"}`);

const universe = loadUniverse();
const rows: SignalRow[] = [];
for (const co of universe) {
  try {
    const data = await fetchJson<{ messages?: any[] }>(
      `https://api.stocktwits.com/api/2/streams/symbol/${encodeURIComponent(co.ticker)}.json`,
      { headers: { "user-agent": "alpha-engine-worker/1.0" } }
    );
    const messages = data.messages ?? [];
    const agg = aggregateStream(messages);
    const r = buildStocktwitsRows(co.cik, agg);
    rows.push(...r);
    let crowd = "";
    if (llmReady && agg.newestId) {
      try {
        const v = extractVerdict((await generate(crowdPrompt(co.ticker, messages), { model: CROWD_MODEL })).text);
        if (v) {
          const row = buildCrowdRow(co.cik, agg, CROWD_MODEL, v.score, v.why);
          if (row) { rows.push(row); crowd = ` +crowd ${v.score >= 0 ? "+" : ""}${v.score.toFixed(2)}`; }
        }
      } catch (e: any) {
        llmReady = false;
        console.warn(`[stocktwits] ${co.ticker}: LLM crowd read failed — ${String(e?.message ?? e).slice(0, 120)}; no more crowd reads in this run (deterministic rows only)`);
      }
    }
    console.log(`[stocktwits] ${co.ticker}: +${r.length} rows${crowd}`);
  } catch (e: any) {
    console.warn(`[stocktwits] ${co.ticker}: FAILED — ${e?.message ?? e}`);
  }
  await sleep(2000);
}
if (rows.length === 0) {
  console.log("[stocktwits] nothing collected, exiting");
  process.exit(0);
}
// Keep both deterministic and LLM probation rows on the home ingest endpoint.
// Production promotion remains a separate reviewed operation.
const det = rows.filter((r) => !r.payloadKey?.startsWith("llm:"));
const llmRows = rows.filter((r) => r.payloadKey?.startsWith("llm:"));
if (det.length > 0) {
  const res = await postSignals(det, { url: ingestUrl });
  console.log(`[stocktwits] deterministic → local: ${res.accepted} new, ${res.skippedDupes} dupes (${res.batches} batch(es))`);
}
if (llmRows.length > 0) {
  const res = await postSignals(llmRows, { url: ingestUrl });
  console.log(`[stocktwits] llm crowd → local (probation): ${res.accepted} new, ${res.skippedDupes} dupes`);
}
