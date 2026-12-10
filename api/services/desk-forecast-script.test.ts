import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FORECAST_SCRIPT } from "../../src/desk/forecast-script-fixture";
import { readForecastScript } from "./desk-forecast-script";

function build(root: string, dir = path.join(root, "20261210T103000Z")) {
  mkdirSync(path.join(dir, "companies"), { recursive: true });
  writeFileSync(path.join(dir, "companies", "320193.json"), JSON.stringify(FORECAST_SCRIPT));
  writeFileSync(path.join(root, "current.json"), JSON.stringify({ schemaVersion: 2, dir, build: path.basename(dir) }));
  return dir;
}

describe("forecast script desk files", () => {
  it("reads the build the pointer names; a missing pointer, build or company is null", () => {
    const root = mkdtempSync(path.join(tmpdir(), "desk-forecast-script-"));
    expect(readForecastScript(320193, root)).toBeNull();
    build(root);
    expect(readForecastScript(320193, root)?.live?.revenue.value).toBe(124.9e9);
    expect(readForecastScript(1, root)).toBeNull();
    // a pointer to a build that is gone (an unmounted drive) is null, never an empty script
    writeFileSync(path.join(root, "current.json"), JSON.stringify({ schemaVersion: 2, dir: path.join(root, "20991231T000000Z") }));
    expect(readForecastScript(320193, root)).toBeNull();
  });

  it("follows the pointer to a newer build of the same company", () => {
    const root = mkdtempSync(path.join(tmpdir(), "desk-forecast-script-"));
    build(root);
    expect(readForecastScript(320193, root)?.asOf).toBe("2026-12-10");
    const next = build(root, path.join(root, "20261211T103000Z"));
    writeFileSync(path.join(next, "companies", "320193.json"), JSON.stringify({ ...FORECAST_SCRIPT, asOf: "2026-12-11" }));
    expect(readForecastScript(320193, root)?.asOf).toBe("2026-12-11");
  });

  it("refuses a pointer outside its root and a file of another schema", () => {
    const root = mkdtempSync(path.join(tmpdir(), "desk-forecast-script-"));
    const elsewhere = mkdtempSync(path.join(tmpdir(), "desk-forecast-script-other-"));
    build(root, elsewhere);
    expect(() => readForecastScript(320193, root)).toThrow("outside");
    const dir = build(root);
    writeFileSync(path.join(dir, "companies", "2.json"), JSON.stringify({ ...FORECAST_SCRIPT, schemaVersion: 9 }));
    expect(() => readForecastScript(2, root)).toThrow("schema 9");
  });
});
