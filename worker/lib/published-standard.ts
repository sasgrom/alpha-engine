/**
 * Where a scheduled refresh has published a research standard. A refresh writes a pointer file naming the build
 * folder that passed its gates; a builder that is not told a folder follows the pointer. Before the first refresh
 * there is no pointer and the build accepted by hand (the fallback) is used.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export function publishedStandardDir(pointerFile: string, fallback: string): string {
  if (!existsSync(pointerFile)) return fallback;
  const pointer = JSON.parse(readFileSync(pointerFile, "utf8")) as { dir?: unknown };
  if (typeof pointer.dir !== "string" || !pointer.dir.trim()) throw new Error(`${pointerFile} names no build folder`);
  if (!existsSync(pointer.dir)) throw new Error(`${pointerFile} names ${pointer.dir}, which is not there (is the D: drive away?)`);
  return pointer.dir;
}

/** The pointer the standard fundamentals' refresh writes. */
export const STANDARD_FUNDAMENTALS_POINTER = "D:/research/alpha-engine/fundamentals/standard/current.json";

/**
 * The registrants a published standard's index merged into a company ("mergedInto": ExxonMobil's old CIK 34088 into
 * its new 2115436), by the company's CIK. Empty when the build folder has no index.
 */
export function standardPredecessors(dir: string): Map<number, { cik: number; name: string }[]> {
  const file = path.join(dir, "index.json");
  const out = new Map<number, { cik: number; name: string }[]>();
  if (!existsSync(file)) return out;
  const index = JSON.parse(readFileSync(file, "utf8")) as { companies?: { cik: number; name?: string; mergedInto?: number }[] };
  for (const row of index.companies ?? []) {
    if (!row.mergedInto) continue;
    out.set(row.mergedInto, [...(out.get(row.mergedInto) ?? []), { cik: row.cik, name: row.name ?? `CIK ${row.cik}` }]);
  }
  return out;
}
