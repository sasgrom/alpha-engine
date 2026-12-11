/**
 * The Earnings page's study of analysts and the price, by sector (set-up al1; research input, no production write and
 * no database write).
 *
 *   npx tsx scripts/build-analyst-lag.mts [--no-measure]
 *
 * 1. Refuses uncommitted lab code of the study (src/engine2/consensus, src/engine2/portfolio/harness.py): what the page
 *    shows has to be on record.
 * 2. Measures (python -I src/engine2/consensus/analyst_lag.py): every Alpha Vantage release matched to our release
 *    calendar, its surprise against the consensus, the moves before it, and per sector the lead of the price over the
 *    consensus and the reported figure. The lab writes D:/research/alpha-engine/engine/consensus/al1/study.json.
 *    --no-measure skips this step and reads the study as it stands.
 * 3. Checks the study (worker/lib/analyst-lag.ts) and writes worker/.runs/desk-company/analyst-lag.json atomically. Any
 *    failure leaves the desk's file as it was.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { deskAnalystLag, type LabAnalystLag } from "../worker/lib/analyst-lag";

const lab = path.resolve("../alpha-engine-lab");
const STUDY = "D:/research/alpha-engine/engine/consensus/al1/study.json";
const OUT = path.resolve("worker/.runs/desk-company/analyst-lag.json");

if (!process.argv.includes("--no-measure")) {
  const dirty = execFileSync("git", ["-C", lab, "status", "--porcelain", "--", "src/engine2/consensus", "src/engine2/portfolio/harness.py"], { encoding: "utf8" }).trim();
  if (dirty) throw new Error(`The lab's study code has uncommitted changes; commit it before the measurement:\n${dirty}`);
  const measured = spawnSync("python", ["-I", "src/engine2/consensus/analyst_lag.py"], { cwd: lab, encoding: "utf8", timeout: 30 * 60_000, maxBuffer: 16 * 1024 * 1024 });
  if (measured.status !== 0) throw new Error(`The measurement ended with ${measured.status ?? measured.signal}; the desk file is kept:\n${measured.stdout}\n${measured.stderr}`);
}

// D: may be away: a missing study is a stop, never an empty file
if (!existsSync(STUDY)) throw new Error(`Analyst lag study not reachable: ${STUDY}; the desk file is kept`);
const desk = deskAnalystLag(JSON.parse(readFileSync(STUDY, "utf8")) as LabAnalystLag, new Date().toISOString());
writeJsonAtomic(OUT, desk);
const passed = desk.sectors.filter((sector) => sector.pass).map((sector) => sector.sector);
console.log(`[analyst-lag] ${desk.companies} companies · ${desk.releases} releases ${desk.window[0]} to ${desk.window[1]} · ${desk.sectors.length} sectors, passing: ${passed.join(", ") || "none"} · ${OUT}`);
