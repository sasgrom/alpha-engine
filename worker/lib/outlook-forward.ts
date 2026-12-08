/**
 * Checks of the forward record's score file before the desk serves it (contracts/outlook-forward.ts; built by the lab's
 * src/outlook/forward_score.py). A file with a defect is not copied: the desk keeps the score it had.
 */
import { OUTLOOK_FORWARD_SCHEMA_VERSION, type OutlookForwardMeasure, type OutlookForwardScore } from "../../contracts/outlook-forward";

const share = (value: unknown) => value === null || value === undefined || (typeof value === "number" && value >= 0 && value <= 1);

function measureDefects(name: string, measure: OutlookForwardMeasure | undefined): string[] {
  if (!measure || typeof measure.targets !== "number" || typeof measure.lines !== "number") return [`${name}: no record`];
  const defects: string[] = [];
  if (measure.targets < 0 || measure.lines < 0 || measure.targets > measure.lines + 1e-6) defects.push(`${name}: more reports than forecasts`);
  for (const key of ["roseShare", "meanP", "rightShare", "miss", "missBase"] as const) if (!share(measure[key])) defects.push(`${name}: ${key} is not a share`);
  if (measure.pointed !== undefined && measure.right !== undefined && measure.right > measure.pointed + 1e-6) defects.push(`${name}: more right than pointed`);
  if (measure.lean && measure.lean.right > measure.lean.targets + 1e-6) defects.push(`${name}: more leans right than leans`);
  if (measure.bands && (!share(measure.bands.inInner) || !share(measure.bands.inOuter) || measure.bands.inInner > measure.bands.inOuter + 1e-6)) defects.push(`${name}: the half band held more than the wide band`);
  if (measure.control && !share(measure.control.asGood)) defects.push(`${name}: the control is not a share`);
  return defects;
}

/** The checks a whole score and the first week's set share: the lines add up, each unit counts a landed report once,
 * the account's days are in order and its values above zero. */
function scoreDefects(name: string, file: Pick<OutlookForwardScore, "counts" | "units" | "second" | "apart" | "account">): string[] {
  const defects: string[] = [];
  const counts = file.counts;
  if (!counts || Object.values(counts).some((value) => typeof value !== "number" || value < 0)) return [`${name}the counts are not counts`];
  // every line is counted once: another rule, a repeat, or one of the places a first line of a session can go
  if (counts.lines !== counts.otherRule + counts.repeats + counts.noPrices + counts.noBase + counts.behind + counts.beforeRule + counts.eligible) defects.push(`${name}the lines do not add up`);
  if (counts.eligible !== counts.resolved + counts.open) defects.push(`${name}the eligible lines are not the resolved and the open ones`);
  for (const unit of ["first", "weekly", "eve"] as const) defects.push(...measureDefects(`${name}${unit}`, file.units?.[unit]));
  for (const unit of ["first", "weekly"] as const) defects.push(...measureDefects(`${name}second ${unit}`, file.second?.[unit]));
  for (const group of ["behind", "beforeRule"] as const) defects.push(...measureDefects(`${name}${group}`, file.apart?.[group]));
  if (file.units?.first && file.units.first.lines !== counts.targetsResolved) defects.push(`${name}the first forecasts are not one a landed report`);
  if (file.units?.weekly && Math.abs(file.units.weekly.targets - counts.targetsResolved) > 0.05) defects.push(`${name}the weekly unit does not count each landed report once`);
  if (file.account) {
    const series = file.account.series ?? [];
    if (series.length < 2 || series.some((row, index) => index > 0 && row.date <= series[index - 1].date)) defects.push(`${name}the account's days are out of order`);
    if (series.some((row) => !(row.followed > 0) || !(row.holding > 0))) defects.push(`${name}the account has a value at or below zero`);
    if (!share(file.account.inStock) || !share(file.account.control?.asGood)) defects.push(`${name}the account's shares are not shares`);
  }
  return defects;
}

/** Why a score file is not fit to serve; empty when it is. */
export function forwardScoreDefects(file: OutlookForwardScore): string[] {
  const defects: string[] = [];
  if (file?.schemaVersion !== OUTLOOK_FORWARD_SCHEMA_VERSION) return [`schema ${String(file?.schemaVersion)}, not the expected ${OUTLOOK_FORWARD_SCHEMA_VERSION}`];
  if (!file.rule || !file.setUp || !file.forecastRule) defects.push("the rule is not named");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(file.today ?? "") || !file.builtAt) defects.push("no build day");
  defects.push(...scoreDefects("", file));
  if (!Array.isArray(file.readings) || !file.readings.length || file.readings.some((row, index) => index > 0 && row.date <= file.readings[index - 1].date)) defects.push("the reading dates are out of order");
  if ((file.due ?? []).some((row) => !share(row.p) || !row.ticker) || (file.resolved ?? []).some((row) => !share(row.firstP) || typeof row.rose !== "boolean")) defects.push("a listed forecast is not a share");
  if (!file.standing) defects.push("no standing");
  const part = file.firstWeek;
  if (part) {
    defects.push(...scoreDefects("the first week's set: ", part));
    if (!part.standing) defects.push("the first week's set: no standing");
    if (!Array.isArray(part.ciks) || part.ciks.length !== part.companies) defects.push("the first week's set: its companies are not listed");
    if (part.counts && file.counts && part.counts.lines > file.counts.lines) defects.push("the first week's set holds more lines than the whole record");
  }
  return defects;
}
