import { describe, expect, it } from "vitest";
import { checkFinraShortVolume, FINRA_SHORT_VOLUME_HEADER, shortVolumeCandidates, shortVolumeFileName } from "./finra-short-volume";

const file = (date: string, rows: number, trailer: number = rows) =>
  [FINRA_SHORT_VOLUME_HEADER, ...Array.from({ length: rows }, (_, index) => `${date}|S${index}|259692.896076|48|492393.480923|B,Q,N`), String(trailer)].join("\r\n") + "\r\n";

describe("FINRA daily short-sale volume", () => {
  it("asks for the weekdays the archive lacks, oldest first", () => {
    // 2026-11-11 (Wednesday) is held; the 14th and 15th are a weekend
    expect(shortVolumeCandidates("2026-11-10", "2026-11-17", new Set(["2026-11-10", "2026-11-11"]))).toEqual(["2026-11-12", "2026-11-13", "2026-11-16", "2026-11-17"]);
    expect(shortVolumeFileName("2026-11-12")).toBe("CNMSshvol20261112.txt");
  });

  it("stores only a whole file of the session asked for", () => {
    expect(checkFinraShortVolume(file("20261112", 1200), "2026-11-12")).toBe(1200);
    // another day's file, a cut-off body, a wrong count, an error page
    expect(() => checkFinraShortVolume(file("20261111", 1200), "2026-11-12")).toThrow(/is not a 2026-11-12 row/);
    expect(() => checkFinraShortVolume(file("20261112", 1200).slice(0, 30_000), "2026-11-12")).toThrow(/row count|is not a/);
    expect(() => checkFinraShortVolume(file("20261112", 1200, 1201), "2026-11-12")).toThrow(/counts 1201 rows, the file holds 1200/);
    expect(() => checkFinraShortVolume("<html>Access denied</html>", "2026-11-12")).toThrow(/unexpected header/);
    expect(() => checkFinraShortVolume(file("20261112", 10), "2026-11-12")).toThrow(/only 10 rows/);
  });
});
