/**
 * Linked companies (worker/research-universe-linked.json) and their SEC filings (worker/linked-filings-fetch.mts):
 * the list, and which documents of a filing are saved.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { EdgarFiling, FilingDocItem } from "./edgar";

export interface LinkedCompany { cik: number; ticker: string; name: string; forms: string[]; linkedTo?: string[]; why?: string }
export interface LinkedDoc { name: string; size: number; kind: "text" | "listed"; bytes: number | null }
export interface LinkedFiling extends EdgarFiling { wanted: boolean; docs: LinkedDoc[]; complete: boolean; attempts: number; error?: string }
export interface LinkedManifest { schemaVersion: number; cik: number; ticker: string; name: string; updatedAt: string; filings: LinkedFiling[] }

/** A document we save as text (HTML or plain text); everything else (PDF, images, archives, XBRL parts) is only listed. */
export function documentKind(name: string): "text" | "listed" {
  return /\.(?:htm|html|txt)$/i.test(name) ? "text" : "listed";
}

/** The documents of a filing worth recording: not the index pages and not the whole-submission text file, which
 * repeats every document. */
export function pickDocuments(items: FilingDocItem[], accessionNo: string): FilingDocItem[] {
  const whole = `${accessionNo}.txt`.toLowerCase();
  return items.filter((item) => {
    const name = item.name.toLowerCase();
    return name !== whole && !name.endsWith("-index.htm") && !name.endsWith("-index.html") && !name.endsWith("-index-headers.html") && name !== "index.json";
  });
}

/** The linked companies: drivers of a company outlook that are outside our universes (worker/research-universe-linked.json). */
export function linkedCompanies(file = path.resolve(import.meta.dirname, "..", "research-universe-linked.json")): LinkedCompany[] {
  if (!existsSync(file)) return [];
  return (JSON.parse(readFileSync(file, "utf8")) as LinkedCompany[]).filter((company) => Number.isInteger(company.cik) && company.cik > 0 && Boolean(company.ticker));
}
