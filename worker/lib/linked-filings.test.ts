import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { documentKind, linkedCompanies, pickDocuments } from "./linked-filings";

describe("linked companies and their filings", () => {
  it("saves the text documents of a filing and only lists the rest", () => {
    expect(documentKind("tsm-revenue20260713.htm")).toBe("text");
    expect(documentKind("EX99-1.HTML")).toBe("text");
    expect(documentKind("notice.txt")).toBe("text");
    expect(documentKind("a1.jpg")).toBe("listed");
    expect(documentKind("presentation.pdf")).toBe("listed");
  });

  it("leaves out the index pages and the whole-submission file, which repeats every document", () => {
    const items = [
      { name: "0001046179-26-000447.txt", size: 300_000 }, { name: "0001046179-26-000447-index.htm", size: 4_000 }, { name: "0001046179-26-000447-index-headers.html", size: 2_000 },
      { name: "tsm-revenue20260713.htm", size: 88_000 }, { name: "a1.jpg", size: 9_000 },
    ];
    expect(pickDocuments(items, "0001046179-26-000447").map((item) => item.name)).toEqual(["tsm-revenue20260713.htm", "a1.jpg"]);
  });

  it("reads the linked universe, and is empty without the file", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "linked-"));
    expect(linkedCompanies(path.join(dir, "none.json"))).toEqual([]);
    const file = path.join(dir, "linked.json");
    writeFileSync(file, JSON.stringify([{ cik: 1046179, ticker: "TSM", name: "TSMC", forms: ["6-K"] }, { cik: 0, ticker: "BAD", name: "No identity", forms: [] }]));
    expect(linkedCompanies(file).map((company) => company.ticker)).toEqual(["TSM"]);
    expect(linkedCompanies().map((company) => company.ticker)).toEqual(["TSM", "SONY"]);
  });
});
