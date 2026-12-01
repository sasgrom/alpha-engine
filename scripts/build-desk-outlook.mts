/**
 * The desk's company outlook files from the lab's build on D: (research input; no production write, no database).
 *
 *   npx tsx scripts/build-desk-outlook.mts
 *
 * D:/research/alpha-engine/outlook/o1/<TICKER>.json   built by the lab: python -I src/outlook/build_outlook.py <TICKER>
 * worker/.runs/desk-outlook/<cik>.json                the same file after the checks below
 * worker/.runs/desk-outlook/index.json                the companies that have one
 * A file that fails a check stops the run and leaves the previous files.
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";
import type { CompanyOutlook } from "../contracts/company-outlook";
import { outlookDefects } from "../worker/lib/desk-outlook";
import { writeJsonAtomic } from "../worker/lib/json-file";

const source = "D:/research/alpha-engine/outlook/o1";
const out = path.resolve("worker/.runs/desk-outlook");
if (!existsSync(source)) throw new Error(`No outlook build at ${source}; nothing was written`);
if (!/^d:/i.test(realpathSync(source))) throw new Error("The outlook build must resolve to D:");

const ciks: number[] = [];
for (const name of readdirSync(source).filter((entry) => entry.endsWith(".json")).sort()) {
  const file = JSON.parse(readFileSync(path.join(source, name), "utf8")) as CompanyOutlook;
  const defects = outlookDefects(file);
  if (defects.length) throw new Error(`${name} is not fit to serve: ${defects.slice(0, 5).join("; ")}; nothing more was written`);
  writeJsonAtomic(path.join(out, `${file.cik}.json`), file);
  ciks.push(file.cik);
  console.log(JSON.stringify({ file: name, cik: file.cik, theses: file.theses.length, reports: file.reports.length, asOf: file.asOf }));
}
writeJsonAtomic(path.join(out, "index.json"), { builtAt: new Date().toISOString(), ciks });
