/**
 * Writes the desk's bonds view file (rule bd1, worker/lib/desk-bonds.ts) from the FRED archive on D: the Treasury
 * curve, its slopes, real yields and inflation expectations, the mortgage rate's gap, corporate yields and spreads, and
 * the federal deficit, debt and interest.
 *
 *   npx tsx scripts/build-desk-bonds.mts [--archive <macro archive folder>] [--out <file>] [--dry-run]
 *
 * Every series is read from the manifest that holds it (manifest-fred.json, manifest-fred-bonds.json,
 * manifest-fred-sector.json). A missing archive, a series that is not complete in its manifest, a series file in
 * another unit than the view expects, or a curve whose newest complete day is more than a week older than the
 * 10-year's newest value stops the build and leaves the previous file in place.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { buildDeskBonds, DESK_BONDS_SERIES } from "../worker/lib/desk-bonds";
import type { MacroVintageRow } from "../worker/lib/desk-macro";
import { writeJsonAtomic } from "../worker/lib/json-file";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const archive = path.resolve(arg("--archive") ?? "D:/research/alpha-engine/macro");
const out = path.resolve(arg("--out") ?? "worker/.runs/desk-company/bonds.json");
const dryRun = process.argv.includes("--dry-run");

/** FRED's unit of each series the view reads; anything else stops the build (the view's arithmetic assumes these). */
const UNITS: Record<string, string> = {
  FYFSD: "Millions of Dollars", MTSDS133FMS: "Millions of Dollars", FYOINT: "Millions of Dollars",
  A091RC1Q027SBEA: "Billions of Dollars", FDEFX: "Billions of Dollars",
  GFDEGDQ188S: "Percent of GDP", FYGFGDQ188S: "Percent of GDP", FYFSGDA188S: "Percent of GDP",
};

type Manifest = { generatedAt: string; entries: { seriesId: string; status: string; lastObservation: string | null }[] };
if (!existsSync(archive)) throw new Error(`Macro archive not found at ${archive}; nothing was changed`);
const manifests = new Map<string, Manifest>();
for (const name of new Set(DESK_BONDS_SERIES.map((series) => series.manifest))) {
  const file = path.join(archive, name);
  if (!existsSync(file)) throw new Error(`${file} not found; nothing was changed`);
  manifests.set(name, JSON.parse(readFileSync(file, "utf8")) as Manifest);
}

const rowsBySeries = new Map<string, MacroVintageRow[]>();
for (const { seriesId, manifest } of DESK_BONDS_SERIES) {
  const entry = manifests.get(manifest)!.entries.find((candidate) => candidate.seriesId === seriesId);
  if (!entry) throw new Error(`${seriesId} is not in ${manifest}; nothing was changed`);
  if (entry.status !== "complete") throw new Error(`${seriesId} is ${entry.status} in ${manifest}, not complete; nothing was changed`);
  const file = path.join(archive, "normalized", "fred", `${seriesId}.json`);
  if (!existsSync(file)) throw new Error(`${file} not found; nothing was changed`);
  const rows = JSON.parse(readFileSync(file, "utf8")) as Array<MacroVintageRow & { unit?: string }>;
  const units = new Set(rows.map((row) => row.unit ?? ""));
  const expected = UNITS[seriesId] ?? "Percent";
  if (units.size !== 1 || !units.has(expected)) throw new Error(`${seriesId} is in ${[...units].join(", ")}, not ${expected}; nothing was changed`);
  rowsBySeries.set(seriesId, rows);
}

const result = buildDeskBonds({
  rowsBySeries,
  archives: [...manifests].map(([manifest, value]) => ({ manifest, generatedAt: value.generatedAt })),
  builtAt: new Date().toISOString(),
});
const today = result.curve.lines.find((line) => line.label === "today");
const tenYear = result.measures.find((measure) => measure.id === "DGS10")?.now;
if (!today || !tenYear) throw new Error("No day has all eleven Treasury yields, or the 10-year has no value; nothing was changed");
if (Date.parse(tenYear.date) - Date.parse(today.date) > 7 * 86_400_000) throw new Error(`The curve's newest complete day ${today.date} is more than a week before the 10-year's ${tenYear.date} (a group's FRED refresh is behind); nothing was changed`);
const empty = result.measures.filter((measure) => !measure.now).map((measure) => measure.id);
if (empty.length) throw new Error(`No value for ${empty.join(", ")}; nothing was changed`);
if (!dryRun) writeJsonAtomic(out, result);
const show = (id: string) => { const measure = result.measures.find((candidate) => candidate.id === id)!; return `${id} ${measure.now!.value} (${measure.now!.date})`; };
console.log(`[desk-bonds] ${dryRun ? "dry run · " : ""}curve ${result.curve.lines.map((line) => `${line.label} ${line.date}`).join(", ")} · ${["DGS10", "T10Y2Y", "DFII10", "T10YIE", "MORTGAGE_GAP", "BAA_SPREAD", "BAMLH0A0HYM2", "DEFICIT_12M", "GFDEGDQ188S", "INTEREST_VS_DEFENSE"].map(show).join(" · ")} · ${result.measures.length} measures · ${out}`);
