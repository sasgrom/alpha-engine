/**
 * Reads the forecast scripts' desk files (lab src/engine2/figures/forecast_scripts.py): the pointer <root>/current.json
 * names the build folder, which holds summary.json and companies/<cik>.json. The files stay on the D: drive where the
 * lab writes them: an unmounted drive, a missing build or a company without a file is null, and the page says the
 * script is not available; nothing is rebuilt or copied here.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { DESK_FORECAST_SCRIPT_SCHEMA_VERSION, type DeskForecastScript } from "@contracts/desk-forecast-script";

const MAX_CACHED = 12;
const cache = new Map<string, { mtimeMs: number; size: number; value: DeskForecastScript }>();

export function deskForecastScriptRoot(): string {
  return path.resolve(process.env.DESK_FORECAST_SCRIPT_ROOT ?? "D:/research/alpha-engine/engine/figures/desk");
}

/** The build folder the pointer names, only when it lies inside the root. */
function buildDir(root: string): string | null {
  const pointer = path.join(root, "current.json");
  if (!existsSync(pointer)) return null;
  const dir = path.resolve((JSON.parse(readFileSync(pointer, "utf8")) as { dir: string }).dir);
  const inside = path.relative(root, dir);
  if (!inside || inside.startsWith("..") || path.isAbsolute(inside)) throw new Error(`Forecast-script pointer names ${dir}, outside ${root}`);
  return existsSync(dir) ? dir : null;
}

export function readForecastScript(cik: number, root: string = deskForecastScriptRoot()): DeskForecastScript | null {
  const dir = buildDir(root);
  if (!dir) return null;
  const file = path.join(dir, "companies", `${cik}.json`);
  if (!existsSync(file)) return null;
  const { mtimeMs, size } = statSync(file);
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === mtimeMs && hit.size === size) {
    cache.delete(file);
    cache.set(file, hit);
    return hit.value;
  }
  const value = JSON.parse(readFileSync(file, "utf8")) as DeskForecastScript;
  if (value.schemaVersion !== DESK_FORECAST_SCRIPT_SCHEMA_VERSION) throw new Error(`Forecast-script file ${path.basename(file)} has schema ${String(value.schemaVersion)}, not the expected ${DESK_FORECAST_SCRIPT_SCHEMA_VERSION}; rebuild it`);
  cache.set(file, { mtimeMs, size, value });
  while (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  return value;
}
