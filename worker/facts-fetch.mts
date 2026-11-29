import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");
/** Incremental SEC companyfacts collection: local raw cache → local factsSnapshot ingest.
 * Use --cached only for an offline manifest/raw recovery, never for a network skip.
 */
import "dotenv/config";
import { loadEdgarUniverse } from "./lib/edgar";
import { assertLocalFactsIngestUrl, dedupeFactsUniverse, runFactsCollection } from "./lib/facts-incremental";
import path from "node:path";
import { factsRunIsError, factsTodo } from "./lib/facts-exit";
import { writeJsonAtomic } from "./lib/json-file";
import { startProgress } from "./lib/progress";

const onlyIdx = process.argv.indexOf("--only");
const only = onlyIdx > -1 ? process.argv[onlyIdx + 1]?.toUpperCase() : null;
const universeIdx = process.argv.indexOf("--universe");
const universeFile = universeIdx > -1 ? process.argv[universeIdx + 1] : "edgar-universe-35.json";
const useCached = process.argv.includes("--cached");
const universe = dedupeFactsUniverse(loadEdgarUniverse(universeFile)).filter((company) => !only || company.ticker === only);
if (only && universe.length === 0) { console.error(`[facts-fetch] unknown ticker ${only}`); process.exit(1); }
const ingestUrl = process.env.INGEST_URL ?? "http://127.0.0.1:3000/api/worker/ingest";
assertLocalFactsIngestUrl(ingestUrl);

const prog = startProgress("facts-fetch", `${universe.length} unique CIKs · local ingest · ${useCached ? "cached recovery" : "incremental SEC"}`);
// A failed company gets one more attempt after the whole pass and a five-minute pause (not for an offline recovery).
const summary = await runFactsCollection(universe, { ingestUrl, useCached, retryFailedAfterMs: useCached ? undefined : 300_000 });
for (const [index, result] of summary.results.entries()) {
  prog.item(index + 1, summary.checked, `${result.ticker} ${result.status} · ${result.rows} facts · ${result.reason}${result.attempts > 1 ? " · second attempt" : ""}${result.error ? ` · ${result.error}` : ""}`);
}
prog.done(`all done · checked ${summary.checked} · refreshed ${summary.refreshed} · unchanged ${summary.unchanged} · failed ${summary.failed} · ${summary.rowsTotal} facts`);
// Owner's skip rule: a company that still fails after its second attempt goes to the todo file and the run ends
// normally; the job is an error only when the failures look like a broken source (worker/lib/facts-exit.ts).
const todoFile = path.join(process.cwd(), "worker", ".runs", `facts-fetch-todo-${path.basename(universeFile, ".json")}.json`);
writeJsonAtomic(todoFile, { schemaVersion: 1, universe: universeFile, finishedAt: new Date().toISOString(), checked: summary.checked, failed: summary.failed, companies: factsTodo(summary.results) });
if (summary.failed > 0) console.log(`[facts-fetch] ${summary.failed} of ${summary.checked} companies in the todo: ${todoFile}`);
if (factsRunIsError(summary.checked, summary.failed)) process.exitCode = 1;
