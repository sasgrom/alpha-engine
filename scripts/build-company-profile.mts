/**
 * The desk's red flags and quality profiles of every company (job company-profile-daily; research input, no
 * production write and no database write).
 *
 *   npx tsx scripts/build-company-profile.mts [--no-measure]
 *
 * 1. Refuses uncommitted lab code of the readings (src/engine2/portfolio and src/fundamentals): the rule a page shows
 *    has to be on record, and it has to be the rule the lab tested.
 * 2. Reads (python -I src/engine2/portfolio/company_profile.py, rule qf1): every registry company's red flags and
 *    quality readings at the last session of the current Russell 1000 panel and on the tests' quarterly days since
 *    2019-11, from the standard fundamentals and prices on D:. The lab writes a new stamped folder under
 *    D:/research/alpha-engine/engine/profile and moves its pointer only when its own checks pass.
 *    --no-measure skips this step and reads the pointer as it stands.
 * 3. Checks the pointed file (its hash, rule, checks, counts and every figure: worker/lib/company-profile.ts), reads
 *    the lab's tests of the same readings (set-ups a1 and q1, both universes; they are run by hand, never by this
 *    job) and writes worker/.runs/desk-company/company-profile.json atomically. Any failure leaves the desk's file as
 *    it was.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { deskCompanyProfiles, type LabAvoidTest, type LabCompanyProfiles, type LabTiltTest } from "../worker/lib/company-profile";
import { writeJsonAtomic } from "../worker/lib/json-file";

const lab = path.resolve("../alpha-engine-lab");
const POINTER = "D:/research/alpha-engine/engine/profile/current.json";
const TESTS = "D:/research/alpha-engine/engine/portfolio";
const OUT = path.resolve("worker/.runs/desk-company/company-profile.json");

if (!process.argv.includes("--no-measure")) {
  const dirty = execFileSync("git", ["-C", lab, "status", "--porcelain", "--", "src/engine2/portfolio", "src/fundamentals"], { encoding: "utf8" }).trim();
  if (dirty) throw new Error(`The lab's code of the readings has uncommitted changes; commit it before the build:\n${dirty}`);
  const measured = spawnSync("python", ["-I", "src/engine2/portfolio/company_profile.py"], { cwd: lab, encoding: "utf8", timeout: 30 * 60_000, maxBuffer: 16 * 1024 * 1024 });
  if (measured.status !== 0) throw new Error(`The build ended with ${measured.status ?? measured.signal}; the desk file is kept:\n${measured.stdout}\n${measured.stderr}`);
}

// D: may be away: a missing pointer or test file is a stop, never an empty file
if (!existsSync(POINTER)) throw new Error(`Company profile pointer not reachable: ${POINTER}; the desk file is kept`);
const pointer = JSON.parse(readFileSync(POINTER, "utf8")) as { dir: string; sha256: string; rule: string };
const file = path.join(pointer.dir, "profile.json");
const text = readFileSync(file);
const hash = createHash("sha256").update(text).digest("hex");
if (hash !== pointer.sha256) throw new Error(`Company profile: ${file} does not match its pointer's hash; the desk file is kept`);
const test = <T,>(name: string): T => {
  const found = path.join(TESTS, name);
  if (!existsSync(found)) throw new Error(`Company profile: the lab's test file ${found} is not reachable; the desk file is kept`);
  return JSON.parse(readFileSync(found, "utf8")) as T;
};
const tests = {
  avoid: { sp500: test<LabAvoidTest>("avoid-a1.json"), r1000: test<LabAvoidTest>("avoid-a1-r1000.json") },
  tilt: { sp500: test<LabTiltTest>("quality-q1.json"), r1000: test<LabTiltTest>("quality-q1-r1000.json") },
};
const desk = deskCompanyProfiles(JSON.parse(text.toString("utf8")) as LabCompanyProfiles, tests, pointer.dir.replaceAll("\\", "/"), new Date().toISOString());
writeJsonAtomic(OUT, desk);
const flagged = Object.entries(desk.cuts).map(([flag, count]) => `${flag} ${count.flagged}/${count.read}`).join(", ");
console.log(`[company-profile] ${desk.companies.length} companies at ${desk.asOf} · ${desk.scored} with a quality score · flagged: ${flagged} · ${OUT}`);
