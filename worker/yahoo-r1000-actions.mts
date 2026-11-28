import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fetchYahooActions, yahooActionTickers, yahooActionsRunOptions } from "./lib/yahoo-r1000-actions";
import { writeJsonAtomic } from "./lib/json-file";

const options = yahooActionsRunOptions(process.argv, process.cwd());
const universeFile = options.universeFile;
const universe = options.universeFiles.flatMap(file => JSON.parse(readFileSync(file, "utf8")) as Array<{ cik: number; ticker: string; tickers?: string[] }>);
const tickers = yahooActionTickers(universe).filter(ticker => !options.only || ticker === options.only);
if (options.only && tickers.length !== 1) throw new Error(`Unknown --only ${options.only}`);
const stamp = new Date().toISOString().replaceAll(":", "").replaceAll(".", "");
const output = options.out ?? path.join("D:/research/alpha-engine/prices/yahoo", `r1000-actions-${stamp}`);
if (process.platform === "win32" && !/^d:/i.test(output)) throw new Error("Raw Yahoo responses must stay on the D: drive");
const endYear = new Date().getUTCFullYear() + 1;
const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
const hash = (body: string) => createHash("sha256").update(body).digest("hex");
mkdirSync(output, { recursive: true });
const results = [], todo = [], files = [];
let requests = 0;
function save() {
  writeJsonAtomic(path.join(output, "manifest.json"), {
    schemaVersion: 1, generatedAt: new Date().toISOString(), universeFile: options.universeFiles.length === 1 ? universeFile : null, universeFiles: options.universeFiles, only: options.only, from: options.from, endYear, requests,
    counts: { tickers: tickers.length, attempted: results.length, ok: results.filter(row => row.status === "ok").length,
              resumed: results.filter(row => row.status === "resumed").length, todo: todo.length },
    results, files, todoFile: path.join(output, "todo.jsonl"), productionWrite: false, databaseWrite: false,
  }, true);
  const temporary = `${path.join(output, "todo.jsonl")}.${process.pid}.tmp`;
  try {
    writeFileSync(temporary, todo.map(row => JSON.stringify(row)).join("\n") + (todo.length ? "\n" : ""));
    renameSync(temporary, path.join(output, "todo.jsonl"));
  } finally {
    rmSync(temporary, { force: true });
  }
}
for (const [index, ticker] of tickers.entries()) {
  const file = path.join(output, `${ticker}.json`);
  if (existsSync(file)) {
    const raw = readFileSync(file, "utf8");
    results.push({ ticker, status: "resumed", sha256: hash(raw) });
    files.push({ file, bytes: Buffer.byteLength(raw), sha256: hash(raw) });
    save();
    continue;
  }
  const answer = await fetchYahooActions(ticker, endYear, fetch, wait, options.from ?? undefined);
  requests += answer.attempts;
  if (answer.raw) {
    const temporary = `${file}.${process.pid}.tmp`;
    try {
      writeFileSync(temporary, answer.raw, { flag: "wx" });
      renameSync(temporary, file);
    } finally {
      rmSync(temporary, { force: true });
    }
    const sha256 = hash(answer.raw);
    results.push({ ticker, status: "ok", attempts: answer.attempts, sha256 });
    files.push({ file, bytes: Buffer.byteLength(answer.raw), sha256 });
  } else {
    const row = { ticker, attempts: answer.attempts, error: answer.error, at: new Date().toISOString() };
    results.push({ ticker, status: "todo", ...row });
    todo.push(row);
  }
  save();
  if (index + 1 < tickers.length) await wait(1500);
}
save();
console.log(JSON.stringify({ output, requests, counts: { tickers: tickers.length, ok: results.filter(row => row.status === "ok").length,
  resumed: results.filter(row => row.status === "resumed").length, todo: todo.length } }, null, 1));
