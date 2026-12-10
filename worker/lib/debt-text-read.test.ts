import { describe, expect, it } from "vitest";
import { textMaturities, type DebtTextReading } from "./debt-text-read";

const filing = { accession: "0001004980-26-000009", end: "2025-12-31", filed: "2026-02-12" };
/** PG&E's printed schedule as the reader took it (round full-1 of the lab's src/debt_read). */
const reading: DebtTextReading = {
  ticker: "PCG", accession: filing.accession, filed: filing.filed, end: filing.end, kind: "schedule",
  due: [0.821e9, 7.13e9, 4.015e9, 2.35e9, 4.36e9, 39.07e9], total: 57.746e9, debtAtEnd: 58.208e9, placed: 6,
  comment: "", round: "t1", version: "debt-read-v1", model: "claude-haiku-5-5",
};

describe("a maturity table read from the text of the debt notes (rule rf4)", () => {
  it("takes a reading of the same 10-K that holds nearly all the debt", () => {
    expect(textMaturities(reading, filing, null)).toEqual({
      end: "2025-12-31", filed: "2026-02-12", family: "debt", due: reading.due, total: 57.746e9, source: "text",
      scope: { label: "Read from its debt note", axis: "", members: [], debtAtEnd: 58.208e9 },
      reader: { model: "claude-haiku-5-5", kind: "schedule" },
    });
    expect(textMaturities({ ...reading, kind: "notes", placed: 15 }, filing, null)).toMatchObject({ scope: { label: "15 notes read from its debt note" }, reader: { kind: "notes" } });
  });

  it("refuses a reading of another 10-K, a malformed table, and one far from the debt", () => {
    expect(textMaturities(undefined, filing, 58e9)).toBe("its debt note was not read");
    expect(textMaturities(reading, { ...filing, accession: "0001004980-27-000001", end: "2026-12-31" }, 58e9)).toBe("its debt note was read from an earlier 10-K (0001004980-26-000009)");
    expect(textMaturities({ ...reading, due: reading.due.slice(0, 5) }, filing, null)).toBe("the reading of its debt note holds no table of six years");
    // the utility's own schedule, 0.69 of the debt
    expect(textMaturities({ ...reading, due: [0.6e9, 3e9, 2.775e9, 2.1e9, 3.1e9, 28.626e9] }, filing, null)).toBe("the reading of its debt note holds 40.20B against debt of 58.21B");
    expect(textMaturities({ ...reading, debtAtEnd: null }, filing, null)).toBe("its debt note was read, with the debt unknown");
    // without the filing's own debt at that date, the desk's debt is the measure
    expect(typeof textMaturities({ ...reading, debtAtEnd: null }, filing, 60e9)).toBe("object");
    // First Citizens prints the run-off of its purchase discounts as negative years
    expect(textMaturities({ ...reading, due: [-0.037e9, -0.039e9, 33.889e9, -0.001e9, -0.001e9, 1.973e9] }, filing, null)).toBe("the reading of its debt note holds no table of six years");
  });

  it("names the reason the reader refused a reading of the latest 10-K", () => {
    const refusal = { ticker: "WTFC", accession: filing.accession, filed: filing.filed, end: filing.end, refused: "3 of its notes do not stand in the text as read", round: "full-1", version: "debt-read-v1", model: "claude-haiku-5-5" };
    expect(textMaturities(refusal, filing, 4e9)).toBe("its debt note was read, and the reading was refused: 3 of its notes do not stand in the text as read");
    expect(textMaturities(refusal, { ...filing, accession: "0001004980-27-000001", end: "2026-12-31" }, 4e9)).toBe("its debt note was read from an earlier 10-K (0001004980-26-000009)");
  });
});
