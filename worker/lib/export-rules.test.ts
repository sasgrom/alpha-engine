import { describe, expect, it } from "vitest";
import { BIS_AGENCY_SLUG, documentProblem, flagCounts, hasAgency, orderRules, ruleFlags, ruleRow, rulesJsonl, rulesPage, rulesQueryUrl } from "./export-rules";

// Invented documents in the shape the Federal Register API returns for the requested fields.
const agencies = [
  { raw_name: "DEPARTMENT OF COMMERCE", name: "Commerce Department", id: 54, parent_id: null, slug: "commerce-department" },
  { raw_name: "Bureau of Industry and Security", name: "Industry and Security Bureau", id: 241, parent_id: 54, slug: BIS_AGENCY_SLUG },
];
const chipsRule = {
  document_number: "2030-00003",
  publication_date: "2030-03-12",
  effective_on: "2030-03-07",
  type: "Rule",
  title: "Additional Export Controls: Certain Advanced Computing and Semiconductor Manufacturing Items",
  abstract: "This interim final rule adds controls on certain  integrated circuits,\nincluding GPUs, and on the weights of advanced AI models.",
  html_url: "https://www.federalregister.gov/documents/2030/03/12/2030-00003/additional-export-controls",
  agencies,
};
const entityListRule = {
  document_number: "2030-00002",
  publication_date: "2030-02-01",
  effective_on: "2030-02-01",
  type: "Rule",
  title: "Additions to the Entity List",
  abstract: "This rule adds twelve entities under the destinations of China, Hong Kong and Türkiye to the Entity List.",
  html_url: "https://www.federalregister.gov/documents/2030/02/01/2030-00002/additions-to-the-entity-list",
  agencies,
};
const unrelatedRule = {
  document_number: "2030-00001",
  publication_date: "2030-01-15",
  effective_on: null,
  type: "Rule",
  title: "Chemical Weapons Convention Regulations: Technical Corrections",
  abstract: null,
  html_url: "https://www.federalregister.gov/documents/2030/01/15/2030-00001/chemical-weapons-convention-regulations",
  agencies,
};
const malformedRule = { ...chipsRule, document_number: "2030-00004", publication_date: "March 12, 2030" };

describe("ruleRow", () => {
  it("maps a chips rule and lists the phrases it found, lower case", () => {
    expect(ruleRow(chipsRule)).toEqual({
      documentNumber: "2030-00003",
      publishedOn: "2030-03-12",
      effectiveOn: "2030-03-07",
      type: "Rule",
      title: "Additional Export Controls: Certain Advanced Computing and Semiconductor Manufacturing Items",
      abstract: "This interim final rule adds controls on certain integrated circuits, including GPUs, and on the weights of advanced AI models.",
      url: "https://www.federalregister.gov/documents/2030/03/12/2030-00003/additional-export-controls",
      agencies: ["Commerce Department", "Industry and Security Bureau"],
      chips: true,
      china: false,
      entityList: false,
      matched: ["semiconductor", "integrated circuit", "advanced computing", "ai model", "gpu"],
    });
  });

  it("marks an Entity List addition that names China", () => {
    const row = ruleRow(entityListRule);
    expect(row).toMatchObject({ chips: false, china: true, entityList: true, matched: ["china", "hong kong", "entity list"] });
  });

  it("leaves an unrelated rule without flags and keeps a missing effective day and abstract as null", () => {
    const row = ruleRow(unrelatedRule);
    expect(row).toMatchObject({ effectiveOn: null, abstract: null, chips: false, china: false, entityList: false, matched: [] });
  });

  it("uses the printed agency name when the Federal Register has no match for it", () => {
    const row = ruleRow({ ...unrelatedRule, agencies: [{ raw_name: "Office of Something New" }, "noise", agencies[1]] });
    expect(row.agencies).toEqual(["Office of Something New", "Industry and Security Bureau"]);
  });

  it("throws on a document it cannot read", () => {
    expect(() => ruleRow(malformedRule)).toThrow(/publication_date/);
    expect(() => ruleRow(null)).toThrow(/not an object/);
  });
});

describe("ruleFlags", () => {
  it("reads every listed phrase in any letter case", () => {
    const flags = ruleFlags(
      "SUPERCOMPUTER and Artificial Intelligence end uses; graphics processing units",
      "Applies to the PRC and Macau. Revises the entity  list.",
    );
    expect(flags).toEqual({
      chips: true,
      china: true,
      entityList: true,
      matched: ["supercomputer", "artificial intelligence", "graphics processing", "prc", "macau", "entity list"],
    });
  });

  it("needs whole words, so a longer word that contains a phrase does not count", () => {
    expect(ruleFlags("Indochina trade; the Dubai model of licensing; GPUX and PRCS parts", null).matched).toEqual([]);
    expect(ruleFlags("Advanced-computing items", "China's exports").matched).toEqual(["advanced computing", "china"]);
  });

  it("does not join the end of the title to the start of the abstract", () => {
    expect(ruleFlags("Controls on the Entity", "List of items revised").entityList).toBe(false);
  });
});

describe("documentProblem", () => {
  it("names the first broken field", () => {
    expect(documentProblem(chipsRule)).toBeNull();
    expect(documentProblem({ ...chipsRule, document_number: " " })).toMatch(/document_number/);
    expect(documentProblem({ ...chipsRule, publication_date: "2030-02-30" })).toMatch(/publication_date/);
    expect(documentProblem({ ...chipsRule, effective_on: "soon" })).toMatch(/effective_on/);
    expect(documentProblem({ ...chipsRule, title: "" })).toMatch(/title/);
    expect(documentProblem({ ...chipsRule, abstract: 7 })).toMatch(/abstract/);
    expect(documentProblem({ ...chipsRule, html_url: "https://example.com/rule" })).toMatch(/html_url/);
    expect(documentProblem({ ...chipsRule, agencies: undefined })).toMatch(/agencies/);
  });
});

describe("rulesPage", () => {
  const next = "https://www.federalregister.gov/api/v1/documents?format=json&order=oldest&page=2&per_page=100";

  it("returns the documents and the next page address, and skips a malformed document with its reason", () => {
    const page = rulesPage({ description: "test", count: 204, total_pages: 3, next_page_url: next, results: [chipsRule, malformedRule, { title: "no number" }, unrelatedRule] });
    expect(page.count).toBe(204);
    expect(page.totalPages).toBe(3);
    expect(page.nextPageUrl).toBe(next);
    expect(page.documents.map((document) => document.document_number)).toEqual(["2030-00003", "2030-00001"]);
    expect(page.skipped).toEqual([
      { index: 1, documentNumber: "2030-00004", reason: "publication_date is missing or not a calendar day" },
      { index: 2, documentNumber: null, reason: "document_number is missing" },
    ]);
    expect(hasAgency(page.documents[0], BIS_AGENCY_SLUG)).toBe(true);
    expect(hasAgency(page.documents[0], "export-import-bank")).toBe(false);
  });

  it("reads the last page (no next address) and an empty answer", () => {
    expect(rulesPage({ count: 1, total_pages: 1, results: [unrelatedRule] }).nextPageUrl).toBeNull();
    expect(rulesPage({ count: 0, description: "nothing" })).toEqual({ count: 0, totalPages: null, documents: [], skipped: [], nextPageUrl: null });
  });

  it("rejects a page of another shape", () => {
    expect(() => rulesPage([chipsRule])).toThrow(/not an object/);
    expect(() => rulesPage({ results: [chipsRule] })).toThrow(/count/);
    expect(() => rulesPage({ count: 5 })).toThrow(/no results/);
    expect(() => rulesPage({ count: 5, results: "none" })).toThrow(/not a list/);
  });

  it("never follows a next page address outside the documents API", () => {
    expect(() => rulesPage({ count: 1, results: [unrelatedRule], next_page_url: "https://example.com/api/v1/documents?page=2" })).toThrow(/leaves the documents API/);
    expect(() => rulesPage({ count: 1, results: [unrelatedRule], next_page_url: "http://www.federalregister.gov/api/v1/documents?page=2" })).toThrow(/leaves the documents API/);
    expect(() => rulesPage({ count: 1, results: [unrelatedRule], next_page_url: "page 2" })).toThrow(/not an address/);
    expect(() => rulesPage({ count: 1, results: [unrelatedRule], next_page_url: 2 })).toThrow(/not text/);
  });
});

describe("rulesQueryUrl", () => {
  it("asks for the bureau's rules in the window, oldest first, with only the needed fields", () => {
    const url = new URL(rulesQueryUrl({ from: "2018-01-01", to: "2026-12-01" }));
    expect(`${url.origin}${url.pathname}`).toBe("https://www.federalregister.gov/api/v1/documents.json");
    expect(url.searchParams.getAll("conditions[agencies][]")).toEqual(["industry-and-security-bureau"]);
    expect(url.searchParams.getAll("conditions[type][]")).toEqual(["RULE"]);
    expect(url.searchParams.get("conditions[publication_date][gte]")).toBe("2018-01-01");
    expect(url.searchParams.get("conditions[publication_date][lte]")).toBe("2026-12-01");
    expect(url.searchParams.get("order")).toBe("oldest");
    expect(url.searchParams.get("per_page")).toBe("100");
    expect(url.searchParams.getAll("fields[]")).toEqual(["document_number", "publication_date", "effective_on", "type", "title", "abstract", "html_url", "agencies"]);
  });

  it("rejects a window that is not two calendar days in order", () => {
    expect(() => rulesQueryUrl({ from: "2026-12-02", to: "2026-12-01" })).toThrow(/calendar days/);
    expect(() => rulesQueryUrl({ from: "2018-1-1", to: "2026-12-01" })).toThrow(/calendar days/);
    expect(() => rulesQueryUrl({ from: "2018-01-01", to: "2026-12-01", perPage: 5000 })).toThrow(/perPage/);
  });
});

describe("orderRules, flagCounts and rulesJsonl", () => {
  it("keeps one row per document number, oldest first, and counts each flag", () => {
    const rows = [chipsRule, entityListRule, unrelatedRule, { ...entityListRule, title: "A later copy of the same document" }].map(ruleRow);
    const ordered = orderRules(rows);
    expect(ordered.duplicates).toBe(1);
    expect(ordered.rows.map((row) => row.documentNumber)).toEqual(["2030-00001", "2030-00002", "2030-00003"]);
    expect(ordered.rows[1].title).toBe("Additions to the Entity List");
    expect(flagCounts(ordered.rows)).toEqual({ chips: 1, china: 1, entityList: 1 });
    const lines = rulesJsonl(ordered.rows).split("\n");
    expect(lines).toHaveLength(4);
    expect(lines[3]).toBe("");
    expect(lines.slice(0, 3).map((line) => JSON.parse(line))).toEqual(ordered.rows);
  });

  it("orders rules of one day by document number", () => {
    const sameDay = [{ ...chipsRule, publication_date: "2030-01-15" }, unrelatedRule].map(ruleRow);
    expect(orderRules(sameDay).rows.map((row) => row.documentNumber)).toEqual(["2030-00001", "2030-00003"]);
  });
});
