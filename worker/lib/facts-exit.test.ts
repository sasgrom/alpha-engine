import { describe, expect, it } from "vitest";
import { factsRunIsError, factsTodo } from "./facts-exit";

describe("facts-exit", () => {
  it("lets a run with a few failed companies end normally and lists them for the todo", () => {
    // Bank OZK: SEC has no companyfacts for it; one of 703 must not fail the nightly job
    expect(factsRunIsError(703, 1)).toBe(false);
    expect(factsRunIsError(703, 7)).toBe(false);
    expect(factsRunIsError(50, 1)).toBe(false);
    expect(factsTodo([
      { cik: 1569650, ticker: "OZK", status: "failed", reason: "new_filing", error: "HTTP 404", attempts: 2 },
      { cik: 3570, ticker: "LNG", status: "unchanged", reason: "unchanged", error: null, attempts: 1 },
    ])).toEqual([{ cik: 1569650, ticker: "OZK", reason: "new_filing", error: "HTTP 404", attempts: 2 }]);
  });

  it("is an error when more than 1% of the companies fail, which is a broken source", () => {
    expect(factsRunIsError(703, 8)).toBe(true);
    expect(factsRunIsError(502, 6)).toBe(true);
    expect(factsRunIsError(50, 2)).toBe(true);
    expect(factsRunIsError(1, 1)).toBe(false);
    expect(factsRunIsError(0, 0)).toBe(false);
  });
});
