/**
 * The desk's copy of the forward record's score (research input; no production write, no database).
 *
 *   npx tsx scripts/build-desk-outlook-forward.mts [--source <file>] [--out <folder>]
 *
 * D:/research/alpha-engine/outlook/forward/score/f1/current.json   built by the lab: python -I src/outlook/forward_score.py
 * worker/.runs/desk-outlook/forward-score.json                     the same file after the checks (worker/lib/outlook-forward.ts)
 * A missing source is a stop (the D: drive, or the score was never built): nothing is written and the desk keeps the
 * score it had. So is a file that fails a check.
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import type { OutlookForwardScore } from "../contracts/outlook-forward";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { forwardScoreDefects } from "../worker/lib/outlook-forward";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const source = arg("--source") ?? "D:/research/alpha-engine/outlook/forward/score/f1/current.json";
const out = path.resolve(arg("--out") ?? "worker/.runs/desk-outlook");
if (!existsSync(source)) throw new Error(`No forward score at ${source}; nothing was written`);
if (!arg("--source") && !/^d:/i.test(realpathSync(source))) throw new Error("The forward score must resolve to D:");

const file = JSON.parse(readFileSync(source, "utf8")) as OutlookForwardScore;
const defects = forwardScoreDefects(file);
if (defects.length) throw new Error(`The forward score is not fit to serve and was not copied: ${defects.slice(0, 6).join("; ")}`);
writeJsonAtomic(path.join(out, "forward-score.json"), file);
console.log(JSON.stringify({ served: "forward-score.json", rule: file.rule, today: file.today, lines: file.counts.lines, eligible: file.counts.eligible, landed: file.counts.targetsResolved, standing: file.standing }));
