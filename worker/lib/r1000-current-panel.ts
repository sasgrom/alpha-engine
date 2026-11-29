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

export function r1000PanelGatesPass(gates: any, requireSecurityTypes = false) {
  return Boolean(gates?.overlap?.pass && gates?.membership?.pass && gates?.stooqContradictions?.pass
    && gates?.identity?.pass && gates?.calendar?.pass && gates?.chain?.pass && gates?.currentMemberReturns?.pass && gates?.fable1Extensions?.pass && gates?.specialDistributions?.pass
    && gates?.standardPriceDividends?.pass && gates?.standardPriceDividends?.openCloseRatio?.pass
    && gates?.fullHistory?.pass && gates?.currentYahooExtensions?.pass && gates?.provisionalBars?.pass
    && gates?.formerSP500History?.pass && gates?.currentDelistings?.pass && gates?.sourceIdentity?.pass && gates?.sourceSegmentChoices?.pass
    && (!requireSecurityTypes || gates?.securityTypes?.pass === true && gates?.securityTypes?.status === "enabled" && gates?.securityTypes?.file));
}
