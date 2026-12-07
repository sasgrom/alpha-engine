import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { r1000PanelGateFailures, r1000PanelLostPrices, r1000PriorEntitiesSnapshot, r1000TsxInvocation } from "../worker/lib/r1000-current-panel";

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
const priorPointer = existsSync(panelPointer) ? JSON.parse(readFileSync(panelPointer, "utf8")) : null;
const requestedDividendBaseline = arg("--dividend-baseline") ?? priorPointer?.panel;
if (!requestedDividendBaseline) throw new Error("The dividend correction needs the accepted panel as --dividend-baseline");
const dividendBaseline = path.resolve(requestedDividendBaseline);
if (!existsSync(path.join(dividendBaseline, "px.npz"))) throw new Error(`The accepted dividend baseline has no px.npz: ${dividendBaseline}`);
const requestedPriorEntities = arg("--prior-entities") ?? (existsSync(panelPointer) ? panelPointer : null);
const evidenceRoot = "D:/research/alpha-engine";
const priorEntities = requestedPriorEntities && path.basename(requestedPriorEntities) === "current.json"
  ? r1000PriorEntitiesSnapshot(requestedPriorEntities, `${evidenceRoot}/engine/r1000-panel/prior-entities`)
  : requestedPriorEntities;
const yahooRoot = `${evidenceRoot}/prices/yahoo`;
const requestedRegistryActions = arg("--registry-actions");
let registryActions = requestedRegistryActions ? path.resolve(requestedRegistryActions) : null;
if (process.argv.includes("--refresh-registry-actions")) {
  const invocation = r1000TsxInvocation("worker/yahoo-r1000-actions.mts", ["--universe", "worker/edgar-universe.json,worker/research-universe-53.json"]);
  const collected = spawnSync(invocation.command, invocation.args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  if (collected.error) throw collected.error;
  if (collected.status !== 0) throw new Error(`Registry Yahoo actions failed: ${collected.stdout}\n${collected.stderr}`);
  registryActions = JSON.parse(collected.stdout.trim()).output;
}
const latestRegistryActions = readdirSync(yahooRoot).filter(file => /^r1000-registry-actions-/.test(file)).sort().at(-1);
registryActions ??= latestRegistryActions ? path.join(yahooRoot, latestRegistryActions) : `${yahooRoot}/2026-11-23-since-2024`;
const registryActionsManifest = JSON.parse(readFileSync(path.join(registryActions, "manifest.json"), "utf8"));
const actionCounts = registryActionsManifest.counts;
if (!actionCounts || !Number.isInteger(actionCounts.tickers) || actionCounts.todo || actionCounts.ok + actionCounts.resumed !== actionCounts.tickers) throw new Error(`Registry Yahoo actions are incomplete: ${registryActions}`);
const latestFolder = (root: string, file: string) => {
  if (!existsSync(root)) return null;
  const latest = readdirSync(root).filter(name => existsSync(path.join(root, name, file))).sort().at(-1);
  return latest ? path.join(root, latest) : null;
};
const laterHistory = arg("--later-history") ?? latestFolder(`${evidenceRoot}/schwab-r1000-provisional`, "manifest.json");
const fullHistory = arg("--full-history") ?? latestFolder(`${evidenceRoot}/schwab-r1000-full-history`, "_summary.json");
const fullHistoryScope = arg("--full-history-scope") ?? `${evidenceRoot}/engine/r1000-k351/full-history-five-universe.json`;
if (!fullHistory) throw new Error("No full-history Schwab archive is available");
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
  R1000_DIVIDEND_BASELINE: dividendBaseline,
  R1000_SCHWAB_HISTORY_ROOT: path.resolve(arg("--history-root") ?? "D:/research/alpha-engine/schwab/history-r1000"),
  R1000_SPY_HISTORY: path.resolve(arg("--spy-history") ?? "D:/research/alpha-engine/schwab-sp500/pricehistory/SPY.json"),
  R1000_FABLE1_SP500_HISTORY: path.resolve(arg("--sp500-history") ?? "D:/research/alpha-engine/schwab-sp500/pricehistory"),
  R1000_FABLE1_REGISTRY_HISTORY: path.resolve(arg("--registry-history") ?? "D:/research/alpha-engine/schwab/pricehistory"),
  R1000_FABLE1_YAHOO_ACTIONS: path.resolve(registryActions),
  R1000_FULL_HISTORY_SCHWAB: path.resolve(fullHistory),
  R1000_FULL_HISTORY_SCOPE: path.resolve(fullHistoryScope),
  R1000_CURRENT_YAHOO_TICKERS: "MSA",
  R1000_STOOQ: path.resolve(arg("--stooq") ?? "D:/stooq daily 112826/d_us_txt.zip"),
  R1000_STOOQ_FALLBACK: path.resolve(arg("--stooq-fallback") ?? "D:/stooq data 111126/data/daily/us"),
  R1000_SOURCE_IDENTITY: path.resolve(arg("--source-identity") ?? `${evidenceRoot}/engine/r1000-k351/hr-source-identity-review.json`),
  R1000_DELISTING_REVIEW: path.resolve(arg("--delisting-review") ?? `${evidenceRoot}/engine/r1000-k351/former-sp500-history-gaps-reviewed.json`),
  ...(laterHistory ? { R1000_FABLE1_LATER_HISTORY: path.resolve(laterHistory) } : {}),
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
const failedGates = r1000PanelGateFailures(gates, true);
if (failedGates.length) {
  const entityRows = (file: string) => { const body = JSON.parse(readFileSync(file, "utf8")); return Array.isArray(body) ? body : body.entities ?? []; };
  const lost = priorEntities ? r1000PanelLostPrices(entityRows(priorEntities), entityRows(path.join(panel, "entities.json"))) : [];
  const lostText = lost.length ? `; priced in the accepted panel and not in this build: ${lost.map(row => `${row.ticker ?? row.cik} (last ${row.last})`).join(", ")}` : "";
  throw new Error(`K35 panel gates failed (${failedGates.join(", ")}); pointer not moved: ${panel}${lostText}`);
}
const pointer = path.join(panel, "..", "current.json");
writeJsonAtomic(pointer, { schemaVersion: 1, updatedAt: new Date().toISOString(), panel, counts: manifest.counts,
  gates: { overlap: gates.overlap.pass, membership: gates.membership.pass, stooqContradictions: gates.stooqContradictions.pass,
    identity: gates.identity.pass, calendar: gates.calendar.pass, chain: gates.chain.pass, securityTypes: gates.securityTypes.pass,
    currentMemberReturns: gates.currentMemberReturns.pass, fable1Extensions: gates.fable1Extensions.pass, specialDistributions: gates.specialDistributions.pass,
    standardPriceDividends: gates.standardPriceDividends.pass,
    fullHistory: gates.fullHistory.pass, currentYahooExtensions: gates.currentYahooExtensions.pass, provisionalBars: gates.provisionalBars.pass,
    formerSP500History: gates.formerSP500History.pass, currentDelistings: gates.currentDelistings.pass,
    sourceIdentity: gates.sourceIdentity.pass, sourceSegmentChoices: gates.sourceSegmentChoices.pass,
    splits: gates.splits.pass, schwabInvalidBars: gates.schwabInvalidBars.pass }, productionWrite: false, databaseWrite: false }, true);
console.log(JSON.stringify({ panel, pointer, counts: manifest.counts }, null, 1));
