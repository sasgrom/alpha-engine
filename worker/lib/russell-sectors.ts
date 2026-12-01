/**
 * Sectors of the Russell 1000 companies outside the S&P 500 (scripts/build-russell-sectors.mts builds them, the desk
 * snapshot reads them through a pointer). Order of sources per company:
 *   1. the GICS sector and sub-industry in the S&P 400 list, when the listed name matches the company's;
 *   2. Yahoo's profile sector mapped to GICS (yahooGicsSector), with Yahoo's industry;
 *   3. none (the desk keeps the panel's SIC-mapped sector).
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { normalizeListSymbol, type IndexListRow } from "./wikipedia-constituents";
import { yahooGicsSector, type YahooProfile } from "./yahoo-sector-profiles";

export type RussellSectorSource = "sp400" | "yahoo";

export interface RussellUniverseRow {
  cik: number;
  ticker: string;
  tickers?: string[];
  name?: string;
}

/** A saved Yahoo answer: the ticker it was asked for, the hash of its raw file, Yahoo's sector and industry. */
export interface ProfileEvidence extends YahooProfile {
  ticker: string;
  sha256: string;
}

export interface RussellSectorRow {
  cik: number;
  ticker: string;
  name: string | null;
  sector: string | null;
  industry: string | null;
  source: RussellSectorSource | null;
  sp400: (IndexListRow & { namesAgree: boolean }) | null;
  yahoo: (ProfileEvidence & { mappedSector: string; rule: "industry" | "sector" }) | null;
  review: string[];
}

const NAME_STOP_WORDS = new Set([
  "inc", "corp", "corporation", "co", "company", "companies", "holdings", "holding", "group", "the", "plc", "ltd", "limited",
  "llc", "lp", "sa", "nv", "ag", "se", "trust", "class", "new", "and", "of", "de", "md",
]);

function nameWords(name: string): string[] {
  return name.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").split(" ").filter((word) => word && !NAME_STOP_WORDS.has(word));
}

/**
 * Two names of one company share a significant word ("Alcoa Corp" and "Alcoa") or the same letters spaced differently
 * ("EXL Service" and "ExlService Holdings", "VF Corporation" and "V F Corp"); a ticker reused by another company does not.
 */
export function namesAgree(a: string, b: string): boolean {
  const left = nameWords(a), right = nameWords(b);
  const significant = new Set(left.filter((word) => word.length >= 2));
  if (right.some((word) => word.length >= 2 && significant.has(word))) return true;
  const compactLeft = left.join(""), compactRight = right.join("");
  return compactLeft.length >= 2 && compactLeft === compactRight;
}

export function russellSectorRows(
  universe: RussellUniverseRow[],
  excludeCiks: ReadonlySet<number>,
  sp400: ReadonlyMap<string, IndexListRow>,
  profiles: ReadonlyMap<string, ProfileEvidence>,
): RussellSectorRow[] {
  const rows: RussellSectorRow[] = [];
  const seen = new Set<number>();
  for (const company of universe) {
    const cik = Number(company.cik);
    if (!cik || excludeCiks.has(cik) || seen.has(cik)) continue;
    seen.add(cik);
    // the listed ticker first, then any other share class
    const tickers = [company.ticker, ...(company.tickers ?? [])].map(normalizeListSymbol).filter((ticker, index, all) => ticker && all.indexOf(ticker) === index);
    const review: string[] = [];

    const listSymbol = tickers.find((ticker) => sp400.has(ticker)) ?? null;
    const listed = listSymbol ? sp400.get(listSymbol)! : null;
    const listNamesAgree = listed ? namesAgree(listed.security, company.name ?? "") : false;
    if (listed && !listNamesAgree) review.push(`S&P 400 symbol ${listSymbol} is "${listed.security}", not "${company.name ?? "?"}": the list is not used`);

    const found = tickers.map((ticker) => profiles.get(ticker)).filter((profile): profile is ProfileEvidence => Boolean(profile));
    let yahoo: RussellSectorRow["yahoo"] = null;
    if (found.length) {
      const mapped = yahooGicsSector(found[0]);
      yahoo = { ...found[0], mappedSector: mapped.sector, rule: mapped.rule };
      const classSectors = [...new Set(found.map((profile) => yahooGicsSector(profile).sector))];
      if (classSectors.length > 1) review.push(`share classes map to different sectors (${found.map((profile) => `${profile.ticker} ${yahooGicsSector(profile).sector}`).join(", ")}): ${found[0].ticker}'s is used`);
    }

    const useList = Boolean(listed && listNamesAgree);
    if (!useList && !yahoo) review.push("no S&P 400 entry and no Yahoo profile");
    rows.push({
      cik,
      ticker: company.ticker,
      name: company.name ?? null,
      sector: useList ? listed!.gicsSector : yahoo?.mappedSector ?? null,
      industry: useList ? listed!.gicsSubIndustry : yahoo?.yahooIndustry ?? null,
      source: useList ? "sp400" : yahoo ? "yahoo" : null,
      sp400: listed ? { ...listed, namesAgree: listNamesAgree } : null,
      yahoo,
      review,
    });
  }
  return rows.sort((a, b) => a.ticker.localeCompare(b.ticker) || a.cik - b.cik);
}

export interface RussellSectorPointer {
  schemaVersion: 1;
  updatedAt: string;
  build: string;
  sectorsFile: string;
  sha256: string;
  companies: number;
}

export interface DeskRussellSector {
  sector: string;
  industry: string | null;
  source: RussellSectorSource;
}

/**
 * The published Russell sectors by cik, or null when nothing has been published yet. A pointer whose file is missing
 * or no longer matches its hash throws, so the snapshot stops and keeps the previous one instead of falling back quietly.
 */
export function readRussellSectors(pointerFile: string): Map<number, DeskRussellSector> | null {
  if (!existsSync(pointerFile)) return null;
  const pointer = JSON.parse(readFileSync(pointerFile, "utf8")) as RussellSectorPointer;
  if (pointer?.schemaVersion !== 1 || typeof pointer.sectorsFile !== "string") throw new Error(`Unreadable Russell sector pointer: ${pointerFile}`);
  const bytes = readFileSync(pointer.sectorsFile);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (sha256 !== pointer.sha256) throw new Error(`The Russell sector file changed after publication: ${pointer.sectorsFile} (${sha256}, pointer ${pointer.sha256})`);
  const file = JSON.parse(bytes.toString("utf8")) as { rows: RussellSectorRow[] };
  return new Map(file.rows.filter((row) => row.sector && row.source).map((row) => [Number(row.cik), { sector: row.sector!, industry: row.industry, source: row.source! }]));
}
