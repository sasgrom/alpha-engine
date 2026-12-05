import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CANDIDATES_COMPANY, CANDIDATES_SUMMARY } from "../../src/desk/candidates-fixture";
import { readCandidatesCompany, readCandidatesSummary } from "./desk-candidates";

function build(root: string, dir = path.join(root, "20261205T001803Z")) {
  mkdirSync(path.join(dir, "companies"), { recursive: true });
  writeFileSync(path.join(dir, "summary.json"), JSON.stringify(CANDIDATES_SUMMARY));
  writeFileSync(path.join(dir, "companies", "320193.json"), JSON.stringify(CANDIDATES_COMPANY));
  writeFileSync(path.join(root, "current.json"), JSON.stringify({ schemaVersion: 1, dir, build: "20261205T001803Z" }));
  return dir;
}

describe("release reading candidate files", () => {
  it("reads the build the pointer names; a missing pointer, build or company is null", () => {
    const root = mkdtempSync(path.join(tmpdir(), "desk-candidates-"));
    expect(readCandidatesSummary(root)).toBeNull();
    build(root);
    expect(readCandidatesSummary(root)?.reading.usd).toBe(144.63);
    expect(readCandidatesCompany(320193, root)?.releases).toHaveLength(3);
    expect(readCandidatesCompany(1, root)).toBeNull();
    // a pointer to a build that is gone (an unmounted drive) is null, never an empty build
    writeFileSync(path.join(root, "current.json"), JSON.stringify({ schemaVersion: 1, dir: path.join(root, "20991231T000000Z") }));
    expect(readCandidatesSummary(root)).toBeNull();
  });

  it("refuses a pointer outside its root and a file of another schema", () => {
    const root = mkdtempSync(path.join(tmpdir(), "desk-candidates-"));
    const elsewhere = mkdtempSync(path.join(tmpdir(), "desk-candidates-other-"));
    build(root, elsewhere);
    expect(() => readCandidatesSummary(root)).toThrow("outside");
    const dir = build(root);
    writeFileSync(path.join(dir, "companies", "2.json"), JSON.stringify({ ...CANDIDATES_COMPANY, schemaVersion: 9 }));
    expect(() => readCandidatesCompany(2, root)).toThrow("schema 9");
  });
});
