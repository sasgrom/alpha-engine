import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

export function r1000PriorEntitiesSnapshot(pointerFile: string, snapshotRoot: string) {
  const pointer = JSON.parse(readFileSync(pointerFile, "utf8"));
  if (typeof pointer.panel !== "string" || !pointer.panel) throw new Error("The prior panel pointer has no panel");
  const source = path.join(pointer.panel, "entities.json");
  const body = readFileSync(source);
  const sha256 = createHash("sha256").update(body).digest("hex");
  const output = path.join(snapshotRoot, `${path.basename(pointer.panel)}-${sha256}.json`);
  if (existsSync(output)) {
    if (!readFileSync(output).equals(body)) throw new Error(`Prior-entity snapshot hash collision: ${output}`);
    return output;
  }
  mkdirSync(snapshotRoot, { recursive: true });
  const temporary = `${output}.${process.pid}.tmp`;
  writeFileSync(temporary, body, { flag: "wx" });
  if (createHash("sha256").update(readFileSync(temporary)).digest("hex") !== sha256) throw new Error("Prior-entity snapshot does not match its source");
  renameSync(temporary, output);
  return output;
}

export function r1000TsxInvocation(script: string, args: string[]) {
  return { command: process.execPath, args: [path.resolve("node_modules/tsx/dist/cli.mjs"), script, ...args] };
}

/** The gates a panel must pass before the pointer moves; splits and schwabInvalidBars are documented qualifications. */
const REQUIRED_PANEL_GATES = ["overlap", "membership", "stooqContradictions", "identity", "calendar", "chain", "currentMemberReturns", "fable1Extensions",
  "specialDistributions", "standardPriceDividends", "fullHistory", "currentYahooExtensions", "provisionalBars", "formerSP500History", "currentDelistings",
  "sourceIdentity", "sourceSegmentChoices"] as const;

/** The names of the required gates this panel fails, in the builder's order; empty when the pointer may move. */
export function r1000PanelGateFailures(gates: any, requireSecurityTypes = false): string[] {
  const failed: string[] = REQUIRED_PANEL_GATES.filter(name => !gates?.[name]?.pass);
  if (gates?.standardPriceDividends?.pass && !gates.standardPriceDividends.openCloseRatio?.pass) failed.push("standardPriceDividends.openCloseRatio");
  if (requireSecurityTypes && !(gates?.securityTypes?.pass === true && gates.securityTypes.status === "enabled" && gates.securityTypes.file)) failed.push("securityTypes");
  return failed;
}

export function r1000PanelGatesPass(gates: any, requireSecurityTypes = false) {
  return r1000PanelGateFailures(gates, requireSecurityTypes).length === 0;
}

type PanelEntity = { cik: number; ticker?: string | null; priceSource?: string | null; last?: string | null };

/**
 * Companies the accepted panel priced and this build does not: the usual cause of a failed count gate is a listing
 * that ended (the security-type evidence no longer shows a listed common stock), which needs a dated
 * preserve-listed-through review before the weekly build can keep the history up to the last listed session.
 */
export function r1000PanelLostPrices(prior: PanelEntity[], current: PanelEntity[]) {
  const now = new Map(current.map(row => [row.cik, row]));
  return prior.filter(row => row.priceSource && !now.get(row.cik)?.priceSource)
    .map(row => ({ cik: row.cik, ticker: row.ticker ?? null, priceSource: row.priceSource as string, last: row.last ?? null }));
}
