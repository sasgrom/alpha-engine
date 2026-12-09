import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { capitalQuarter, chicagoQuarter, nameKey, nicQuarter, normalizeEin, parseChicagoCsv, parseNicText, readNicZip, tableReports } from "./fry9c";

// made-up holding companies: none of these figures or ids is a real company's
const HEADER = ["RSSD9001", "RSSD9999", "RSSD9017", "RSSD6191", "BHCK2170", "BHCAP793", "BHCWP793", "BHCA7206", "BHCK7206", "BHCA7205", "BHCA7204", "BHCAH036", "BHCALE74"];
const NEW_RULES = ["1000001", "20251231", "FIXTURE BANCORP, INC.", "12-3456789", "25000000", "12.3456", "", "13.5000", "", "15.2500", "9.8765", "", "0"];
const COMMUNITY = ["1000002", "20251231", "SMALL FIXTURE CORP", "987654321", "4000000", "", "", "", "", "", "10.1000", "", "1"];
const SMALL_FILER = ["1000003", "20251231", "SEMIANNUAL FIXTURE", "111111111", "", "", "", "", "", "", "", "", ""];

const getter = (header: string[], row: string[]) => (code: string) => { const index = header.indexOf(code); return index < 0 ? undefined : row[index]; };

describe("the FR Y-9C files", () => {
  it("names the quarter of each publisher's file", () => {
    expect([chicagoQuarter("bhcf2012.csv"), chicagoQuarter("BHCF1303.CSV"), chicagoQuarter("bhcf2106.csv"), chicagoQuarter("bhcf2013.csv"), chicagoQuarter("manifest.json")]).toEqual(["2020-12-31", "2013-03-31", "2021-06-30", null, null]);
    expect([nicQuarter("BHCF20260930.ZIP"), nicQuarter("BHCF20210331.zip"), nicQuarter("BHCF20210430.ZIP"), nicQuarter("MDRM.zip")]).toEqual(["2026-09-30", "2021-03-31", null, null]);
  });

  it("reads the Chicago Fed's quoted CSV under its row of dashes, a comma or a doubled quote inside a field kept", () => {
    const quote = (row: string[]) => row.map((field) => `"${field.replaceAll('"', '""')}"`).join(",");
    const named = [...NEW_RULES];
    named[2] = 'FIXTURE "ONE", INC.';
    const text = [quote(HEADER), quote(HEADER.map(() => "--------")), quote(named), quote(COMMUNITY)].join("\r\n") + "\r\n";
    const table = parseChicagoCsv(text);
    expect(table.header).toEqual(HEADER);
    expect(table.rows.map((row) => row[2])).toEqual(['FIXTURE "ONE", INC.', "SMALL FIXTURE CORP"]);
    // no row of dashes, a row of another length, a quote left open: the file is refused
    expect(() => parseChicagoCsv([quote(HEADER), quote(NEW_RULES)].join("\n"))).toThrow("not the row of dashes");
    expect(() => parseChicagoCsv([quote(HEADER), quote(HEADER.map(() => "---")), quote(NEW_RULES.slice(1))].join("\n"))).toThrow("row 1 has 12 fields against 13");
    expect(() => parseChicagoCsv(`${quote(HEADER)}\n"open`)).toThrow("ends inside a quoted field");
  });

  it("reads the NIC's caret file from its ZIP, the header and then the data", () => {
    const text = [HEADER, NEW_RULES, COMMUNITY].map((row) => row.join("^")).join("\r\n");
    expect(parseNicText(text).rows.length).toBe(2);
    const zip = zipSync({ "BHCF20251231.txt": new Uint8Array(Buffer.from(text, "latin1")) });
    expect(readNicZip(zip).rows.map((row) => row[0])).toEqual(["1000001", "1000002"]);
    expect(() => readNicZip(zipSync({ "a.txt": new Uint8Array([65]), "b.txt": new Uint8Array([66]) }))).toThrow("2 files in the ZIP");
    expect(() => parseNicText(["X", "1"].join("\n"))).toThrow("no RSSD9001 column");
  });

  it("keeps a tax number as nine digits and drops a blank or a zero", () => {
    expect([normalizeEin("12-3456789"), normalizeEin(61377322), normalizeEin("0"), normalizeEin(""), normalizeEin(null), normalizeEin("1234567890")]).toEqual(["123456789", "061377322", null, null, null, null]);
  });

  it("compares legal names without case, punctuation or the corporate endings' short forms", () => {
    expect(nameKey("M&T BANK CORP")).toBe(nameKey("M&T Bank Corporation"));
    expect(nameKey("NEW YORK COMMUNITY BANCORP INC")).toBe(nameKey("NEW YORK COMMUNITY BANCORP, INC."));
    expect(nameKey("Western Alliance Bancorporation")).toBe("WESTERN ALLIANCE BANCORPORATION");
    expect(nameKey("FIXTURE BANCORP")).not.toBe(nameKey("FIXTURE BANCORPORATION"));
  });
});

describe("a report's capital", () => {
  it("gives the revised rules' ratios as fractions and total assets in dollars", () => {
    expect(capitalQuarter(getter(HEADER, NEW_RULES), "2025-12-31", "test")).toEqual({
      end: "2025-12-31", rssd: 1000001, assets: 25_000_000_000,
      cet1: 0.123456, cet1Advanced: null, tier1: 0.135, total: 0.1525, leverage: 0.098765, supplementaryLeverage: null, communityLeverage: false,
    });
  });

  it("reads the old rules' items where the revised rules' are blank, and has no common equity tier 1 ratio there", () => {
    const old = ["1000001", "20131231", "FIXTURE BANCORP, INC.", "123456789", "25000000", "", "", "", "11.67", "", "", "", ""];
    const header = [...HEADER];
    header[9] = "BHCK7205";
    header[10] = "BHCK7204";
    old[9] = "14.04";
    old[10] = "7.07";
    expect(capitalQuarter(getter(header, old), "2013-12-31", "test")).toMatchObject({ cet1: null, tier1: 0.1167, total: 0.1404, leverage: 0.0707, communityLeverage: false });
  });

  it("marks the community bank leverage ratio framework, under which only the leverage ratio is reported", () => {
    expect(capitalQuarter(getter(HEADER, COMMUNITY), "2025-12-31", "test")).toMatchObject({ cet1: null, tier1: null, total: null, leverage: 0.101, communityLeverage: true });
  });

  it("is no report without total assets (a small company's semi-annual FR Y-9SP), and refuses a wrong date or item", () => {
    expect(capitalQuarter(getter(HEADER, SMALL_FILER), "2025-12-31", "test")).toBeNull();
    expect(() => capitalQuarter(getter(HEADER, NEW_RULES), "2025-09-30", "test")).toThrow("dated 20251231, not 2025-09-30");
    const bad = [...NEW_RULES];
    bad[12] = "Y";
    expect(() => capitalQuarter(getter(HEADER, bad), "2025-12-31", "test")).toThrow('BHCALE74 "Y"');
    bad[12] = "0";
    bad[5] = "n/a";
    expect(() => capitalQuarter(getter(HEADER, bad), "2025-12-31", "test")).toThrow('BHCAP793 is "n/a", not a number');
  });

  it("lists every Y-9C report of a table with its filer's name and tax number", () => {
    const reports = tableReports({ header: HEADER, rows: [NEW_RULES, COMMUNITY, SMALL_FILER] }, "2025-12-31", "test");
    expect(reports.map((report) => [report.ein, report.name, report.quarter.rssd])).toEqual([["123456789", "FIXTURE BANCORP, INC.", 1000001], ["987654321", "SMALL FIXTURE CORP", 1000002]]);
    expect(() => tableReports({ header: HEADER.filter((code) => code !== "RSSD6191"), rows: [] }, "2025-12-31", "test")).toThrow("no RSSD6191 column");
  });
});
