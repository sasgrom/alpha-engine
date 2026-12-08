/**
 * The desk's file of daily total returns of every priced company over three years, behind the Portfolio page's risk
 * reading (job list-returns-weekly; research input, no production write and no database write).
 *
 *   npx tsx scripts/build-list-returns.mts [--no-measure]
 *
 * 1. Refuses an uncommitted lab src/research/portfolio: the returns the page reads have to be on record.
 * 2. Writes the returns (python -I src/research/portfolio/list_returns.py, set-up lr2): every company the current
 *    Russell 1000 panel priced in its last 21 sessions and the S&P 500 companies outside the panel from the standard
 *    prices, each one's daily total return over the last 756 sessions, and SPY's.
 *    The lab writes a new stamped folder under D:/research/alpha-engine/engine/list-returns and moves its pointer
 *    only when its own checks pass. --no-measure skips this step and reads the pointer as it stands.
 * 3. Checks the pointed file (its hash, set-up, checks, counts and every figure: worker/lib/list-returns.ts) and
 *    writes worker/.runs/desk-company/list-returns.json atomically. Any failure leaves the desk's file as it was.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { deskListReturns, type LabListReturns } from "../worker/lib/list-returns";

const lab = path.resolve("../alpha-engine-lab");
const POINTER = "D:/research/alpha-engine/engine/list-returns/current.json";
const OUT = path.resolve("worker/.runs/desk-company/list-returns.json");

if (!process.argv.includes("--no-measure")) {
  const dirty = execFileSync("git", ["-C", lab, "status", "--porcelain", "--", "src/research/portfolio"], { encoding: "utf8" }).trim();
  if (dirty) throw new Error(`The lab's list returns code has uncommitted changes; commit it before the run:\n${dirty}`);
  const measured = spawnSync("python", ["-I", "src/research/portfolio/list_returns.py"], { cwd: lab, encoding: "utf8", timeout: 30 * 60_000, maxBuffer: 16 * 1024 * 1024 });
  if (measured.status !== 0) throw new Error(`The run ended with ${measured.status ?? measured.signal}; the desk file is kept:\n${measured.stdout}\n${measured.stderr}`);
}

// D: may be away: a missing pointer is a stop, never an empty file
if (!existsSync(POINTER)) throw new Error(`List returns pointer not reachable: ${POINTER}; the desk file is kept`);
const pointer = JSON.parse(readFileSync(POINTER, "utf8")) as { dir: string; sha256: string; setup: string };
const file = path.join(pointer.dir, "returns.json");
const text = readFileSync(file);
const hash = createHash("sha256").update(text).digest("hex");
if (hash !== pointer.sha256) throw new Error(`List returns: ${file} does not match its pointer's hash; the desk file is kept`);
const desk = deskListReturns(JSON.parse(text.toString("utf8")) as LabListReturns, pointer.dir.replaceAll("\\", "/"), new Date().toISOString());
writeJsonAtomic(OUT, desk);
console.log(`[list-returns] ${desk.ciks.length} companies · ${desk.window.sessions} sessions ${desk.window.from} to ${desk.window.to} · ${OUT}`);
