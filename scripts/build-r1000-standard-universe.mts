import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { selectR1000StandardCompanies } from "../worker/lib/r1000-standard-universe";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : undefined; };
const evidence = (file: string) => ({ path: file, bytes: statSync(file).size, sha256: createHash("sha256").update(readFileSync(file)).digest("hex") });
const panelPointerFile = path.resolve(arg("--panel") ?? "D:/research/alpha-engine/engine/r1000-panel/current.json");
const standardPointerFile = path.resolve(arg("--standard") ?? "D:/research/alpha-engine/fundamentals/standard/current.json");
const panelPointer = JSON.parse(readFileSync(panelPointerFile, "utf8"));
const standardPointer = JSON.parse(readFileSync(standardPointerFile, "utf8"));
// the S&P standard only names the companies the Russell universe leaves out; its rules (v3.2, or v3.3 after the
// owner's switch) do not change which companies those are
if (!["v3.2", "v3.3"].includes(standardPointer.rules) || typeof standardPointer.dir !== "string") throw new Error("The published S&P standard is neither v3.2 nor v3.3");
const panel = path.resolve(panelPointer.panel);
const panelEntitiesFile = path.join(panel, "entities.json");
const standardIndexFile = path.join(standardPointer.dir, "index.json");
const entities = JSON.parse(readFileSync(panelEntitiesFile, "utf8"));
if (!Array.isArray(entities)) throw new Error("The Russell panel entities are not an array");
const standardCiks = new Set(readdirSync(path.join(standardPointer.dir, "company")).filter(file => /^\d+\.json$/.test(file)).map(file => Number(path.basename(file, ".json"))));
const companies = selectR1000StandardCompanies(entities, standardCiks);
const output = path.resolve(arg("--out") ?? "worker/research-universe-r1000-standard.json");
const document = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  panel: { stamp: path.basename(panel), dir: panel, entities: panelEntitiesFile },
  standard: { runId: standardPointer.runId, rules: standardPointer.rules, dir: standardPointer.dir, index: standardIndexFile },
  counts: { panelCompanies: entities.length, pricedPanelCompanies: entities.filter((row: any) => row.priceSource != null).length, standardCompanyFiles: standardCiks.size, companies: companies.length },
  inputs: [panelPointerFile, panelEntitiesFile, standardPointerFile, standardIndexFile].map(evidence),
  companies,
  productionWrite: false,
  databaseWrite: false,
};
writeJsonAtomic(output, document, true);
console.log(JSON.stringify({ output, counts: document.counts, panel: document.panel.stamp, standard: document.standard.runId }, null, 1));
