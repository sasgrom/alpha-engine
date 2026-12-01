/**
 * Reads the company outlook files (one per company) under worker/.runs/desk-outlook, written by
 * scripts/build-desk-outlook.mts from the lab's build on D:. Parsed files are kept while their modification time and
 * size are unchanged. A missing file is null: the page says the company has no outlook file yet.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { COMPANY_OUTLOOK_SCHEMA_VERSION, type CompanyOutlook } from "@contracts/company-outlook";

const MAX_CACHED = 8;
const cache = new Map<string, { mtimeMs: number; size: number; value: CompanyOutlook }>();

export function deskOutlookRoot(): string {
  return process.env.DESK_OUTLOOK_ROOT ? path.resolve(process.env.DESK_OUTLOOK_ROOT) : path.resolve(process.cwd(), "worker/.runs/desk-outlook");
}

export function readDeskOutlook(cik: number, root: string = deskOutlookRoot()): CompanyOutlook | null {
  const file = path.join(root, `${cik}.json`);
  if (!existsSync(file)) return null;
  const { mtimeMs, size } = statSync(file);
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === mtimeMs && hit.size === size) return hit.value;
  const value = JSON.parse(readFileSync(file, "utf8")) as CompanyOutlook;
  if (value.schemaVersion !== COMPANY_OUTLOOK_SCHEMA_VERSION) throw new Error(`Outlook file ${cik}.json has schema ${String(value.schemaVersion)}, not the expected ${COMPANY_OUTLOOK_SCHEMA_VERSION}; rebuild it`);
  cache.set(file, { mtimeMs, size, value });
  while (cache.size > MAX_CACHED) cache.delete(cache.keys().next().value!);
  return value;
}

/** The companies that have an outlook file. */
export function deskOutlookCompanies(root: string = deskOutlookRoot()): number[] {
  const index = path.join(root, "index.json");
  return existsSync(index) ? (JSON.parse(readFileSync(index, "utf8")) as { ciks: number[] }).ciks : [];
}
