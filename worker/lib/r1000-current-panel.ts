import path from "node:path";

export function r1000TsxInvocation(script: string, args: string[]) {
  return { command: process.execPath, args: [path.resolve("node_modules/tsx/dist/cli.mjs"), script, ...args] };
}

export function r1000PanelGatesPass(gates: any, requireSecurityTypes = false) {
  return Boolean(gates?.overlap?.pass && gates?.membership?.pass && gates?.stooqContradictions?.pass
    && gates?.identity?.pass && gates?.calendar?.pass && gates?.chain?.pass && gates?.currentMemberReturns?.pass && gates?.fable1Extensions?.pass && gates?.specialDistributions?.pass
    && gates?.fullHistory?.pass && gates?.currentYahooExtensions?.pass && gates?.provisionalBars?.pass
    && gates?.formerSP500History?.pass && gates?.currentDelistings?.pass && gates?.sourceIdentity?.pass && gates?.sourceSegmentChoices?.pass
    && (!requireSecurityTypes || gates?.securityTypes?.pass === true && gates?.securityTypes?.status === "enabled" && gates?.securityTypes?.file));
}
