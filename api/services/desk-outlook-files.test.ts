import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COMPANY_OUTLOOK } from "../../src/desk/outlook-fixture";
import { deskOutlookCompanies, readDeskOutlook } from "./desk-outlook-files";

describe("company outlook files", () => {
  it("reads a company's file, and says which companies have one", () => {
    const root = mkdtempSync(path.join(tmpdir(), "desk-outlook-"));
    expect(readDeskOutlook(320193, root)).toBeNull();
    expect(deskOutlookCompanies(root)).toEqual([]);
    writeFileSync(path.join(root, "320193.json"), JSON.stringify(COMPANY_OUTLOOK));
    writeFileSync(path.join(root, "index.json"), JSON.stringify({ builtAt: "2026-11-10T12:00:00Z", ciks: [320193] }));
    expect(readDeskOutlook(320193, root)?.theses.map((thesis) => thesis.id)).toEqual(["W1", "W6", "B2", "M9"]);
    expect(deskOutlookCompanies(root)).toEqual([320193]);
  });

  it("refuses a file of another schema", () => {
    const root = mkdtempSync(path.join(tmpdir(), "desk-outlook-"));
    writeFileSync(path.join(root, "1.json"), JSON.stringify({ ...COMPANY_OUTLOOK, schemaVersion: 99 }));
    expect(() => readDeskOutlook(1, root)).toThrow("schema 99");
  });
});
