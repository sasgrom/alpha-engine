/**
 * Reads the release reading's desk files (lab src/engine/release_read/desk_candidates.py, rebuilt nightly by the g3
 * refresh): the pointer <root>/current.json names the build folder, which holds summary.json and
 * companies/<cik>.json. The files stay on the D: drive where the lab writes them (about 300 MB): an unmounted drive or
 * a missing build is null, and the page says the release reading is not available; nothing is rebuilt or copied here.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { DESK_CANDIDATES_SCHEMA_VERSION, type DeskCandidatesCompany, type DeskCandidatesSummary } from "@contracts/desk-candidates";

const MAX_CACHED = 12;
const cache = new Map<string, { mtimeMs: number; size: number; value: unknown }>();

export function deskCandidatesRoot(): string {
  return path.resolve(process.env.DESK_CANDIDATES_ROOT ?? "D:/research/alpha-engine/engine/release-read/desk");
}

/** The build folder the pointer names, only when it lies inside the root. */
function buildDir(root: string): string | null {
  const pointer = path.join(root, "current.json");
  if (!existsSync(pointer)) return null;
  const dir = path.resolve((JSON.parse(readFileSync(pointer, "utf8")) as { dir: string }).dir);
  const inside = path.relative(root, dir);
  if (!inside || inside.startsWith("..") || path.isAbsolute(inside)) throw new Error(`Release-reading pointer names ${dir}, outside ${root}`);
  return existsSync(dir) ? dir : null;
}

function readJson<T extends { schemaVersion: number }>(file: string): T | null {
  if (!existsSync(file)) return null;
  const { mtimeMs, size } = statSync(file);
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === mtimeMs && hit.size === size) {
    cache.delete(file);
    cache.set(file, hit);
    return hit.value as T;
  }
  const value = JSON.parse(readFileSync(file, "utf8")) as T;
  if (value.schemaVersion !== DESK_CANDIDATES_SCHEMA_VERSION) throw new Error(`Release-reading file ${path.basename(file)} has schema ${String(value.schemaVersion)}, not the expected ${DESK_CANDIDATES_SCHEMA_VERSION}; rebuild it`);
  cache.set(file, { mtimeMs, size, value });
  while (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  return value;
}

export function readCandidatesSummary(root: string = deskCandidatesRoot()): DeskCandidatesSummary | null {
  const dir = buildDir(root);
  return dir ? readJson<DeskCandidatesSummary>(path.join(dir, "summary.json")) : null;
}

export function readCandidatesCompany(cik: number, root: string = deskCandidatesRoot()): DeskCandidatesCompany | null {
  const dir = buildDir(root);
  return dir ? readJson<DeskCandidatesCompany>(path.join(dir, "companies", `${cik}.json`)) : null;
}
