/**
 * U.S. export-control rule notices: pure reading of Federal Register API answers. No I/O here; the collector is
 * worker/export-rules-fetch.mts.
 *
 * Source: https://www.federalregister.gov/developers/documentation/api/v1 (public, no key). The documents are the
 * rules (final and interim final) of the Commerce Department's Bureau of Industry and Security.
 *
 * Dates have day precision. `publishedOn` is the Federal Register publication day and is the availability anchor;
 * `effectiveOn` is the API's `effective_on` and can be null or earlier than the publication day.
 */

export const EXPORT_RULES_API = "https://www.federalregister.gov/api/v1/documents.json";
/** Verified against https://www.federalregister.gov/api/v1/agencies on 2026-12-01: id 241, short name BIS. */
export const BIS_AGENCY_SLUG = "industry-and-security-bureau";
/** The query condition is RULE; the documents come back with the type written as "Rule". */
export const EXPORT_RULES_TYPE_CONDITION = "RULE";
export const EXPORT_RULES_TYPE = "Rule";
export const EXPORT_RULES_FIELDS = ["document_number", "publication_date", "effective_on", "type", "title", "abstract", "html_url", "agencies"] as const;

/** One document as the API returns it, limited to the requested fields. */
export interface FederalRegisterDocument {
  document_number: string;
  publication_date: string;
  effective_on: string | null;
  type: string;
  title: string;
  abstract: string | null;
  html_url: string;
  agencies: unknown[];
}

export interface ExportRuleRow {
  documentNumber: string;
  publishedOn: string;
  effectiveOn: string | null;
  type: string;
  title: string;
  abstract: string | null;
  url: string;
  agencies: string[];
  chips: boolean;
  china: boolean;
  entityList: boolean;
  /** The phrases found in the title or the abstract, lower case, in the fixed order of EXPORT_RULE_PHRASES. */
  matched: string[];
}

export interface SkippedDocument {
  /** Position in the page's `results`. */
  index: number;
  documentNumber: string | null;
  reason: string;
}

export interface RulesPage {
  /** Documents the API reports for the whole query, not for this page. */
  count: number;
  totalPages: number | null;
  documents: FederalRegisterDocument[];
  skipped: SkippedDocument[];
  nextPageUrl: string | null;
}

type Flag = "chips" | "china" | "entityList";

/**
 * A phrase counts when it stands as its own word or words, in any letter case. Plurals count (semiconductors,
 * integrated circuits, supercomputers, AI models, GPUs); "Indochina" or "Dubai model" do not.
 */
export const EXPORT_RULE_PHRASES: readonly { flag: Flag; phrase: string; pattern: RegExp }[] = [
  { flag: "chips", phrase: "semiconductor", pattern: /\bsemiconductors?\b/i },
  { flag: "chips", phrase: "integrated circuit", pattern: /\bintegrated\s+circuits?\b/i },
  { flag: "chips", phrase: "advanced computing", pattern: /\badvanced[\s-]+computing\b/i },
  { flag: "chips", phrase: "supercomputer", pattern: /\bsupercomputers?\b/i },
  { flag: "chips", phrase: "artificial intelligence", pattern: /\bartificial\s+intelligence\b/i },
  { flag: "chips", phrase: "ai model", pattern: /\bai\s+models?\b/i },
  { flag: "chips", phrase: "gpu", pattern: /\bgpus?\b/i },
  { flag: "chips", phrase: "graphics processing", pattern: /\bgraphics\s+processing\b/i },
  { flag: "china", phrase: "china", pattern: /\bchina\b/i },
  { flag: "china", phrase: "prc", pattern: /\bprc\b/i },
  { flag: "china", phrase: "hong kong", pattern: /\bhong\s+kong\b/i },
  { flag: "china", phrase: "macau", pattern: /\bmacau\b/i },
  { flag: "entityList", phrase: "entity list", pattern: /\bentity\s+list\b/i },
];

function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Why a document cannot become a row, or null when it can. */
export function documentProblem(document: unknown): string | null {
  if (!isRecord(document)) return "not an object";
  if (typeof document.document_number !== "string" || !document.document_number.trim()) return "document_number is missing";
  if (!isDay(document.publication_date)) return "publication_date is missing or not a calendar day";
  if (document.effective_on != null && !isDay(document.effective_on)) return "effective_on is not a calendar day";
  if (typeof document.type !== "string" || !document.type.trim()) return "type is missing";
  if (typeof document.title !== "string" || !document.title.trim()) return "title is missing";
  if (document.abstract != null && typeof document.abstract !== "string") return "abstract is not text";
  if (typeof document.html_url !== "string" || !document.html_url.startsWith("https://www.federalregister.gov/")) return "html_url is missing or not a federalregister.gov address";
  if (!Array.isArray(document.agencies)) return "agencies is missing";
  return null;
}

/** Flags of one rule, read from its title and its abstract separately so that no phrase spans the two. */
export function ruleFlags(title: string, abstract: string | null): Pick<ExportRuleRow, "chips" | "china" | "entityList" | "matched"> {
  const texts = [title, abstract ?? ""];
  const found = EXPORT_RULE_PHRASES.filter(({ pattern }) => texts.some((text) => pattern.test(text)));
  const has = (flag: Flag) => found.some((entry) => entry.flag === flag);
  return { chips: has("chips"), china: has("china"), entityList: has("entityList"), matched: found.map((entry) => entry.phrase) };
}

/** The agency names of a document: the Federal Register's name, or the name as printed when it has no match. */
function agencyNames(agencies: unknown[]): string[] {
  const names: string[] = [];
  for (const agency of agencies) {
    if (!isRecord(agency)) continue;
    const name = [agency.name, agency.raw_name].find((value): value is string => typeof value === "string" && value.trim() !== "");
    if (name && !names.includes(oneLine(name))) names.push(oneLine(name));
  }
  return names;
}

/** True when the document lists the agency with this Federal Register slug. */
export function hasAgency(document: FederalRegisterDocument, slug: string): boolean {
  return document.agencies.some((agency) => isRecord(agency) && agency.slug === slug);
}

/** Maps one API document to a row. Throws on a document that `documentProblem` rejects. */
export function ruleRow(document: unknown): ExportRuleRow {
  const problem = documentProblem(document);
  if (problem) throw new Error(`Federal Register document cannot be read: ${problem}`);
  const valid = document as FederalRegisterDocument;
  const title = oneLine(valid.title);
  const abstract = valid.abstract == null ? null : oneLine(valid.abstract) || null;
  return {
    documentNumber: valid.document_number.trim(),
    publishedOn: valid.publication_date,
    effectiveOn: valid.effective_on ?? null,
    type: valid.type.trim(),
    title,
    abstract,
    url: valid.html_url,
    agencies: agencyNames(valid.agencies),
    ...ruleFlags(title, abstract),
  };
}

/**
 * Validates one page of the documents endpoint. A page that is not the expected shape throws; a single malformed
 * document is skipped and listed with its reason, never silently dropped. The next page address is returned only
 * when it stays on the same API, so a strange answer cannot send the collector elsewhere.
 */
export function rulesPage(payload: unknown): RulesPage {
  if (!isRecord(payload)) throw new Error("Federal Register page is not an object");
  const count = payload.count;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 0) throw new Error("Federal Register page has no valid count");
  const results = payload.results;
  if (results === undefined || results === null) {
    if (count > 0) throw new Error(`Federal Register page reports ${count} documents but has no results`);
  } else if (!Array.isArray(results)) {
    throw new Error("Federal Register page results is not a list");
  }
  const documents: FederalRegisterDocument[] = [];
  const skipped: SkippedDocument[] = [];
  for (const [index, document] of (Array.isArray(results) ? results : []).entries()) {
    const reason = documentProblem(document);
    if (!reason) {
      documents.push(document as FederalRegisterDocument);
      continue;
    }
    const number = isRecord(document) && typeof document.document_number === "string" && document.document_number.trim() ? document.document_number.trim() : null;
    skipped.push({ index, documentNumber: number, reason });
  }
  const totalPages = typeof payload.total_pages === "number" && Number.isInteger(payload.total_pages) ? payload.total_pages : null;
  return { count, totalPages, documents, skipped, nextPageUrl: nextPageUrl(payload.next_page_url) };
}

function nextPageUrl(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") throw new Error("Federal Register next_page_url is not text");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Federal Register next_page_url is not an address");
  }
  if (url.protocol !== "https:" || url.host !== "www.federalregister.gov" || !url.pathname.startsWith("/api/v1/documents")) {
    throw new Error(`Federal Register next_page_url leaves the documents API: ${url.origin}${url.pathname}`);
  }
  return url.toString();
}

/** The first page address: Bureau of Industry and Security, type Rule, published in [from, to], oldest first. */
export function rulesQueryUrl(options: { from: string; to: string; perPage?: number }): string {
  const { from, to, perPage = 100 } = options;
  if (!isDay(from) || !isDay(to) || from > to) throw new Error("from and to must be calendar days, from not after to");
  if (!Number.isInteger(perPage) || perPage < 1 || perPage > 1000) throw new Error("perPage must be between 1 and 1000");
  const params = new URLSearchParams();
  params.append("conditions[agencies][]", BIS_AGENCY_SLUG);
  params.append("conditions[type][]", EXPORT_RULES_TYPE_CONDITION);
  params.append("conditions[publication_date][gte]", from);
  params.append("conditions[publication_date][lte]", to);
  params.append("order", "oldest");
  params.append("per_page", String(perPage));
  for (const field of EXPORT_RULES_FIELDS) params.append("fields[]", field);
  return `${EXPORT_RULES_API}?${params.toString()}`;
}

/** One row per document number (the first one seen stays), oldest publication first. */
export function orderRules(rows: ExportRuleRow[]): { rows: ExportRuleRow[]; duplicates: number } {
  const byNumber = new Map<string, ExportRuleRow>();
  for (const row of rows) if (!byNumber.has(row.documentNumber)) byNumber.set(row.documentNumber, row);
  const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const ordered = [...byNumber.values()].sort((a, b) => compare(a.publishedOn, b.publishedOn) || compare(a.documentNumber, b.documentNumber));
  return { rows: ordered, duplicates: rows.length - ordered.length };
}

export function flagCounts(rows: ExportRuleRow[]): { chips: number; china: number; entityList: number } {
  return {
    chips: rows.filter((row) => row.chips).length,
    china: rows.filter((row) => row.china).length,
    entityList: rows.filter((row) => row.entityList).length,
  };
}

/** One JSON object per line, each line ended by a line feed. */
export function rulesJsonl(rows: ExportRuleRow[]): string {
  return rows.map((row) => `${JSON.stringify(row)}\n`).join("");
}
