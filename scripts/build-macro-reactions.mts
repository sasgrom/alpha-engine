/**
 * The desk's measured share reactions to rates, oil, the dollar and credit spreads (job macro-reactions-weekly;
 * research input, no production write and no database write).
 *
 *   npx tsx scripts/build-macro-reactions.mts [--no-measure]
 *
 * 1. Refuses an uncommitted lab src/research/macro: the measurement the page shows has to be on record.
 * 2. Measures (python -I src/research/macro/macro_reaction.py, set-up m1): every company the current Russell 1000
 *    panel prices, its daily total return on SPY's and the day's change of the 10-year yield, WTI, the broad dollar and
 *    the high-yield spread (FRED archive on D:). The lab writes a new stamped folder under
 *    D:/research/alpha-engine/macro/reactions and moves its pointer only when its own checks pass.
 *    --no-measure skips this step and reads the pointer as it stands.
 * 3. Checks the pointed file (its hash, set-up, checks, counts and every figure: worker/lib/macro-reactions.ts) and
 *    writes worker/.runs/desk-company/macro-reactions.json atomically. Any failure leaves the desk's file as it was.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { deskMacroReactions, type LabMacroReactions } from "../worker/lib/macro-reactions";

const lab = path.resolve("../alpha-engine-lab");
const POINTER = "D:/research/alpha-engine/macro/reactions/current.json";
const OUT = path.resolve("worker/.runs/desk-company/macro-reactions.json");

if (!process.argv.includes("--no-measure")) {
  const dirty = execFileSync("git", ["-C", lab, "status", "--porcelain", "--", "src/research/macro"], { encoding: "utf8" }).trim();
  if (dirty) throw new Error(`The lab's macro code has uncommitted changes; commit it before the measurement:\n${dirty}`);
  const measured = spawnSync("python", ["-I", "src/research/macro/macro_reaction.py"], { cwd: lab, encoding: "utf8", timeout: 30 * 60_000, maxBuffer: 16 * 1024 * 1024 });
  if (measured.status !== 0) throw new Error(`The measurement ended with ${measured.status ?? measured.signal}; the desk file is kept:\n${measured.stdout}\n${measured.stderr}`);
}

// D: may be away: a missing pointer is a stop, never an empty file
if (!existsSync(POINTER)) throw new Error(`Macro reactions pointer not reachable: ${POINTER}; the desk file is kept`);
const pointer = JSON.parse(readFileSync(POINTER, "utf8")) as { dir: string; sha256: string; setup: string };
const file = path.join(pointer.dir, "reactions.json");
const text = readFileSync(file);
const hash = createHash("sha256").update(text).digest("hex");
if (hash !== pointer.sha256) throw new Error(`Macro reactions: ${file} does not match its pointer's hash; the desk file is kept`);
const desk = deskMacroReactions(JSON.parse(text.toString("utf8")) as LabMacroReactions, pointer.dir.replaceAll("\\", "/"), new Date().toISOString());
writeJsonAtomic(OUT, desk);
const beyond = Object.entries(desk.counts).map(([channel, count]) => `${channel} ${count.beyond2}`).join(", ");
console.log(`[macro-reactions] ${desk.companies.length} companies · ${desk.window.sessions} sessions ${desk.window.from} to ${desk.window.to} · beyond two errors: ${beyond} (chance ${desk.counts.rates.chance}) · ${OUT}`);
