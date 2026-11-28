import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { r1000PanelGatesPass } from "../worker/lib/r1000-current-panel";

const labRoot = path.resolve("../alpha-engine-lab");
const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const schwabRoot = path.resolve(arg("--root") ?? "D:/research/alpha-engine/schwab-r1000");
const securityRoot = "D:/research/alpha-engine/index-membership/russell1000/security-types";
const latestSecurityTypes = readdirSync(securityRoot).filter(file => /^\d{4}-\d{2}-\d{2}T\d{9}Z\.json$/.test(file)).sort().at(-1);
const securityTypesFile = arg("--security-types") ?? (latestSecurityTypes ? path.join(securityRoot, latestSecurityTypes) : null);
if (!securityTypesFile) throw new Error("No dated Russell security-type evidence is available");
const reviewRoot = path.join(securityRoot, "review");
const latestReview = existsSync(reviewRoot) ? readdirSync(reviewRoot).filter(file => /^history-review-.*\.json$/.test(file)).sort().at(-1) : undefined;
const securityReviewFile = arg("--security-review") ?? (latestReview ? path.join(reviewRoot, latestReview) : null);
const panelPointer = "D:/research/alpha-engine/engine/r1000-panel/current.json";
const priorEntities = arg("--prior-entities") ?? (existsSync(panelPointer) ? panelPointer : null);
const evidenceRoot = "D:/research/alpha-engine";
const yahooRoot = `${evidenceRoot}/prices/yahoo`;
const requestedRegistryActions = arg("--registry-actions");
let registryActions = requestedRegistryActions ? path.resolve(requestedRegistryActions) : null;
if (process.argv.includes("--refresh-registry-actions")) {
  const collected = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["tsx", "worker/yahoo-r1000-actions.mts", "--universe", "worker/edgar-universe.json,worker/research-universe-53.json"], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  if (collected.error) throw collected.error;
  if (collected.status !== 0) throw new Error(`Registry Yahoo actions failed: ${collected.stdout}\n${collected.stderr}`);
  registryActions = JSON.parse(collected.stdout.trim()).output;
}
const latestRegistryActions = readdirSync(yahooRoot).filter(file => /^r1000-registry-actions-/.test(file)).sort().at(-1);
registryActions ??= latestRegistryActions ? path.join(yahooRoot, latestRegistryActions) : `${yahooRoot}/2026-11-23-since-2024`;
const registryActionsManifest = JSON.parse(readFileSync(path.join(registryActions, "manifest.json"), "utf8"));
const actionCounts = registryActionsManifest.counts;
if (!actionCounts || !Number.isInteger(actionCounts.tickers) || actionCounts.todo || actionCounts.ok + actionCounts.resumed !== actionCounts.tickers) throw new Error(`Registry Yahoo actions are incomplete: ${registryActions}`);
const env = {
  ...process.env,
  R1000_SCREEN: `${evidenceRoot}/engine/r1000-jump-screen/20261127T050053Z/jumps-screen.json`,
  R1000_WHOLE_SERIES: `${evidenceRoot}/engine/r1000-whole-series/20261127T074129Z/whole-series.json`,
  R1000_ADDITIONAL_EXCLUSIONS: `${evidenceRoot}/engine/r1000-identity-segments/20261127T085353Z/identity-exclusions.json`,
  R1000_VALIDATED_SPLITS: `${evidenceRoot}/engine/r1000-identity-segments/20261127T085353Z/validated-splits.json`,
  R1000_RECOVERED_YAHOO: `${evidenceRoot}/prices/yahoo/r1000-recovered-20261127T073256Z/recovery.json;${evidenceRoot}/prices/yahoo/r1000-recovered-20261127T081532Z/recovery.json`,
  R1000_IDENTITY_SEGMENTS: `${evidenceRoot}/engine/r1000-identity-segments/20261127T085353Z/identity-segments.json`,
  R1000_FABLE1_JOIN: `${evidenceRoot}/engine/r1000-fable1-join/20261128T030114Z/fable1-matches.json`,
  R1000_UNPRICE_CIKS: "821130",
  R1000_SCHWAB_ROOT: schwabRoot,
  R1000_SCHWAB_HISTORY_ROOT: path.resolve(arg("--history-root") ?? "D:/research/alpha-engine/schwab/history-r1000"),
  R1000_SPY_HISTORY: path.resolve(arg("--spy-history") ?? "D:/research/alpha-engine/schwab-sp500/pricehistory/SPY.json"),
  R1000_FABLE1_SP500_HISTORY: path.resolve(arg("--sp500-history") ?? "D:/research/alpha-engine/schwab-sp500/pricehistory"),
  R1000_FABLE1_REGISTRY_HISTORY: path.resolve(arg("--registry-history") ?? "D:/research/alpha-engine/schwab/pricehistory"),
  R1000_FABLE1_YAHOO_ACTIONS: path.resolve(registryActions),
  ...(priorEntities ? { R1000_PRIOR_ENTITIES: path.resolve(priorEntities) } : {}),
  R1000_SECURITY_TYPES: path.resolve(securityTypesFile),
  ...(securityReviewFile ? { R1000_SECURITY_REVIEW: path.resolve(securityReviewFile) } : {}),
};
const result = spawnSync("python", ["src/research/r1000/build_panel.py"], { cwd: labRoot, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
if (result.error) throw result.error;
if (result.status !== 0) throw new Error(`K35 panel builder failed (${result.status}): ${result.stdout}\n${result.stderr}`);
const summary = JSON.parse(result.stdout.trim());
const panel = summary.output as string;
const manifest = JSON.parse(readFileSync(path.join(panel, "manifest.json"), "utf8"));
const gates = JSON.parse(readFileSync(path.join(panel, "gates.json"), "utf8"));
if (!r1000PanelGatesPass(gates, true)) throw new Error(`K35 panel gates failed; pointer not moved: ${panel}`);
const pointer = path.join(panel, "..", "current.json");
writeJsonAtomic(pointer, { schemaVersion: 1, updatedAt: new Date().toISOString(), panel, counts: manifest.counts,
  gates: { overlap: gates.overlap.pass, membership: gates.membership.pass, stooqContradictions: gates.stooqContradictions.pass,
    identity: gates.identity.pass, calendar: gates.calendar.pass, chain: gates.chain.pass, securityTypes: gates.securityTypes.pass,
    currentMemberReturns: gates.currentMemberReturns.pass, fable1Extensions: gates.fable1Extensions.pass, specialDistributions: gates.specialDistributions.pass,
    splits: gates.splits.pass, schwabInvalidBars: gates.schwabInvalidBars.pass }, productionWrite: false, databaseWrite: false }, true);
console.log(JSON.stringify({ panel, pointer, counts: manifest.counts }, null, 1));
