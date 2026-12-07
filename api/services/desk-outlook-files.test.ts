import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { COMPANY_OUTLOOK } from "../../src/desk/outlook-fixture";
import { OUTLOOK_FORWARD } from "../../src/desk/outlook-forward-fixture";
import { deskOutlookCompanies, readDeskOutlook, readOutlookForward } from "./desk-outlook-files";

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

  it("reads the forward record's score once one has been copied, and the newer one after it", () => {
    const root = mkdtempSync(path.join(tmpdir(), "desk-outlook-"));
    expect(readOutlookForward(root)).toBeNull();
    writeFileSync(path.join(root, "forward-score.json"), JSON.stringify(OUTLOOK_FORWARD));
    expect(readOutlookForward(root)?.counts.targetsResolved).toBe(12);
    writeFileSync(path.join(root, "forward-score.json"), JSON.stringify({ ...OUTLOOK_FORWARD, today: "2026-12-19", standing: "too early to read: the first reading is on 2027-03-01 " }));
    expect(readOutlookForward(root)?.today).toBe("2026-12-19");
    writeFileSync(path.join(root, "forward-score.json"), JSON.stringify({ ...OUTLOOK_FORWARD, schemaVersion: 7 }));
    expect(() => readOutlookForward(root)).toThrow("schema 7");
  });
});
