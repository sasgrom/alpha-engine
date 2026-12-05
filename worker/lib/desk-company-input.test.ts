import { describe, expect, it } from "vitest";
import { deskCompanyInsiderArgs, listedTicker } from "./desk-company-input";

describe("desk company insider inputs", () => {
  it("follows an explicit pointer and can suppress the across-company market file", () => {
    expect(deskCompanyInsiderArgs(["node", "build", "--insiders-pointer", "D:/insiders/r1000/current.json", "--no-insider-market"])).toEqual({
      explicitDir: null, pointer: "D:/insiders/r1000/current.json", disabled: false, writeMarket: false,
    });
  });

  it("keeps the S&P default market output and accepts a direct build", () => {
    expect(deskCompanyInsiderArgs([])).toEqual({ explicitDir: null, pointer: null, disabled: false, writeMarket: true });
    expect(deskCompanyInsiderArgs(["--insiders", "D:/insiders/std/build"])).toMatchObject({ explicitDir: "D:/insiders/std/build", writeMarket: true });
  });

  it("rejects ambiguous or conflicting inputs", () => {
    expect(() => deskCompanyInsiderArgs(["--insiders", "a", "--insiders-pointer", "b"])).toThrow(/alternatives/);
    expect(() => deskCompanyInsiderArgs(["--no-insiders", "--insiders-pointer", "b"])).toThrow(/cannot be combined/);
    expect(deskCompanyInsiderArgs(["--no-insiders"])).toMatchObject({ disabled: true, writeMarket: false });
  });

  it("names a company the standard labels by its CIK with its listed ticker, and leaves a real ticker alone", () => {
    const listed = new Map([[1441816, "FIVE"], [320193, "AAPL-LISTED"]]);
    expect(listedTicker({ cik: 1441816, ticker: "CIK1441816" }, listed)).toBe("FIVE");
    expect(listedTicker({ cik: 320193, ticker: "AAPL" }, listed)).toBe("AAPL");
    // not on the list: the standard's label stays rather than a guess
    expect(listedTicker({ cik: 9, ticker: "CIK9" }, listed)).toBe("CIK9");
  });
});
