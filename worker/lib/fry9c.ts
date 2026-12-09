/**
 * The Federal Reserve's FR Y-9C, Consolidated Financial Statements for Holding Companies (rule rc1): the regulatory
 * capital ratios of the holding companies we hold, read from the public bulk files.
 *
 * - **The report.** Filed quarterly, "as of the last calendar day of the quarter", by bank and savings and loan
 *   holding companies with $3 billion of assets or more; due 40 calendar days after the March, June and September
 *   quarters and 45 days after December (the report's instructions, effective September 2026). The ratios are
 *   Schedule HC-R, Part I ("Regulatory Capital Components and Ratios"), each "a percentage, rounded to four decimal
 *   places" (two before 2014).
 * - **Two copies of the bulk files.** The Federal Reserve Bank of Chicago's CSV files run to March 2021; the National
 *   Information Center's caret-delimited files (www.ffiec.gov/npw, downloaded by hand: the site refuses scripts) run
 *   from 2021 on and carry the amendments companies filed later (March 2021, the quarter both hold: 1,971 financial
 *   items of 99 of 415 companies differ). The NIC's copy is read from March 2021 on, Chicago's before.
 * - **Which rows.** The June and December files also hold the small holding companies' semi-annual FR Y-9SP; a row is
 *   a Y-9C report when it gives total assets (BHCK2170).
 * - **Which items.** Until 2014 the old rules' tier 1, total and leverage ratios (BHCK7206, BHCK7205, BHCK7204);
 *   from 2015 (2014 for the advanced approaches companies) the revised rules' ratios, column A under the standardized
 *   approach (BHCA prefix) and column B under the advanced approaches (BHCW prefix, for the companies that use them).
 *   The common equity tier 1 ratio exists only under the revised rules. A company with the community bank leverage
 *   ratio framework in effect (BHCALE74 = 1, 2020 on) reports the leverage ratio and no risk-based ratio.
 * - **Which company.** A filer is linked to one of our companies by the tax number, the filer's RSSD6191 against the
 *   EIN in the company's SEC submissions, in any quarter; where no report carries the company's tax number (or SEC
 *   gives none), by the filer's legal name against the company's present and former names at SEC (nameKey). Every
 *   report of a linked filer is then read, in every quarter: the RSSD id is the Federal Reserve's lasting id of the
 *   entity, while its tax number item is blank in some quarters (M&T's until June 2021) or changes (SouthState's
 *   reorganization of 2025). The builder checks each link on total assets against the company's own balance sheets.
 */
import { unzipSync } from "fflate";
import type { DeskBankCapitalQuarter } from "../../contracts/desk-company";

export const BANK_CAPITAL_RULE = "rc1";

/** The first quarter read from the NIC's files; every earlier quarter is read from the Chicago Fed's. */
export const NIC_FROM = "2021-03-31";

export interface Y9cTable {
  header: string[];
  rows: string[][];
}

/** The MDRM items read. */
export const Y9C_ITEMS = {
  rssd: "RSSD9001",
  date: "RSSD9999",
  name: "RSSD9017",
  ein: "RSSD6191",
  assets: "BHCK2170",
  cet1: "BHCAP793",
  cet1Advanced: "BHCWP793",
  tier1: ["BHCA7206", "BHCK7206"],
  total: ["BHCA7205", "BHCK7205"],
  leverage: ["BHCA7204", "BHCK7204"],
  supplementaryLeverage: "BHCAH036",
  communityLeverage: "BHCALE74",
} as const;

/** A Chicago Fed file's quarter end (bhcf2012.csv: December 2020); null for another name. */
export function chicagoQuarter(name: string): string | null {
  const match = /^bhcf(\d{2})(03|06|09|12)\.csv$/i.exec(name);
  if (!match) return null;
  return `20${match[1]}-${match[2]}-${match[2] === "03" || match[2] === "12" ? "31" : "30"}`;
}

/** An NIC file's quarter end (BHCF20260930.ZIP: September 2026); null for another name. */
export function nicQuarter(name: string): string | null {
  const match = /^BHCF(\d{4})(0331|0630|0930|1231)\.zip$/i.exec(name);
  return match ? `${match[1]}-${match[2].slice(0, 2)}-${match[2].slice(2)}` : null;
}

/** Every row must have the header's number of fields. */
function checked(header: string[], rows: string[][], what: string): Y9cTable {
  if (!header.includes(Y9C_ITEMS.rssd)) throw new Error(`${what}: no ${Y9C_ITEMS.rssd} column in the header`);
  rows.forEach((row, index) => {
    if (row.length !== header.length) throw new Error(`${what}: row ${index + 1} has ${row.length} fields against ${header.length} in the header`);
  });
  return { header, rows };
}

/** A Chicago Fed file: comma-delimited, fields in double quotes (a quote inside doubled), a row of dashes under the header. */
export function parseChicagoCsv(text: string, what = "Chicago Fed file"): Y9cTable {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false, index = 0;
  const end = () => { row.push(field); field = ""; };
  while (index < text.length) {
    const char = text[index];
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') { field += '"'; index += 2; continue; }
        quoted = false;
      } else field += char;
      index++;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === ",") end();
    else if (char === "\n" || char === "\r") {
      end();
      rows.push(row);
      row = [];
      if (char === "\r" && text[index + 1] === "\n") index++;
    } else field += char;
    index++;
  }
  if (quoted) throw new Error(`${what}: the file ends inside a quoted field`);
  if (field !== "" || row.length) { end(); rows.push(row); }
  const [header, dashes, ...data] = rows.filter((entry) => !(entry.length === 1 && entry[0] === ""));
  if (!header || !dashes || !dashes.every((value) => /^-+$/.test(value))) throw new Error(`${what}: the second row is not the row of dashes`);
  return checked(header.map((name) => name.trim()), data, what);
}

/** An NIC file's text: caret-delimited, the header and then the data. */
export function parseNicText(text: string, what = "NIC file"): Y9cTable {
  const [header, ...data] = text.split(/\r?\n/).filter((line) => line !== "").map((line) => line.split("^"));
  if (!header) throw new Error(`${what}: the file is empty`);
  return checked(header.map((name) => name.trim()), data, what);
}

/** An NIC ZIP: one text file, read as Latin-1. */
export function readNicZip(bytes: Uint8Array, what = "NIC file"): Y9cTable {
  const members = Object.entries(unzipSync(bytes));
  if (members.length !== 1) throw new Error(`${what}: ${members.length} files in the ZIP, one expected`);
  return parseNicText(Buffer.from(members[0][1]).toString("latin1"), what);
}

/** A tax number of nine digits, or null for a blank or a zero. */
export function normalizeEin(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const digits = String(value).replace(/[^0-9]/g, "");
  if (!digits || /^0+$/.test(digits) || digits.length > 9) return null;
  return digits.padStart(9, "0");
}

const number = (value: string | undefined, code: string, what: string): number | null => {
  const text = value?.trim() ?? "";
  if (text === "") return null;
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) throw new Error(`${what}: ${code} is "${text}", not a number`);
  return parsed;
};

/**
 * One row's capital at the quarter's end: the ratios over 100 (the report gives percent), total assets in dollars
 * (the report gives thousands); null for a row that is not a Y-9C report (no total assets).
 */
export function capitalQuarter(get: (code: string) => string | undefined, end: string, what: string): DeskBankCapitalQuarter | null {
  const read = (code: string) => number(get(code), code, what);
  const first = (codes: readonly string[]) => {
    for (const code of codes) {
      const value = read(code);
      if (value !== null) return value;
    }
    return null;
  };
  // the report gives percent to four places: a fraction to six, without the binary division's tail
  const ratio = (value: number | null) => (value === null ? null : Math.round(value * 10_000) / 1_000_000);
  const assets = read(Y9C_ITEMS.assets);
  if (assets === null) return null;
  const rssd = read(Y9C_ITEMS.rssd);
  if (rssd === null) throw new Error(`${what}: a row without ${Y9C_ITEMS.rssd}`);
  const date = get(Y9C_ITEMS.date)?.trim();
  if (date !== end.replaceAll("-", "")) throw new Error(`${what}: RSSD ${rssd} is dated ${date}, not ${end}`);
  const election = get(Y9C_ITEMS.communityLeverage)?.trim() ?? "";
  if (election !== "" && election !== "0" && election !== "1") throw new Error(`${what}: RSSD ${rssd} gives ${Y9C_ITEMS.communityLeverage} "${election}"`);
  return {
    end, rssd, assets: assets * 1000,
    cet1: ratio(read(Y9C_ITEMS.cet1)), cet1Advanced: ratio(read(Y9C_ITEMS.cet1Advanced)),
    tier1: ratio(first(Y9C_ITEMS.tier1)), total: ratio(first(Y9C_ITEMS.total)), leverage: ratio(first(Y9C_ITEMS.leverage)),
    supplementaryLeverage: ratio(read(Y9C_ITEMS.supplementaryLeverage)),
    communityLeverage: election === "1",
  };
}

/**
 * A legal name for comparison: upper case, "&" as AND, punctuation and the words' spacing dropped, the corporate
 * endings in full ("M&T BANK CORP" and "M&T BANK CORPORATION" are one name).
 */
export function nameKey(name: string): string {
  const words = name.toUpperCase().replace(/&/g, " AND ").replace(/[.,'"()/\-]/g, " ").split(/\s+/).filter(Boolean);
  const full: Record<string, string> = { CORP: "CORPORATION", INC: "INCORPORATED", CO: "COMPANY", LTD: "LIMITED" };
  return words.map((word) => full[word] ?? word).join(" ");
}

export interface Y9cReport {
  ein: string | null;
  name: string;
  quarter: DeskBankCapitalQuarter;
}

/** Every Y-9C report of a table, each with the filer's legal name and tax number. */
export function tableReports(table: Y9cTable, end: string, what: string): Y9cReport[] {
  const column = new Map(table.header.map((name, index) => [name, index]));
  for (const code of [Y9C_ITEMS.date, Y9C_ITEMS.name, Y9C_ITEMS.ein, Y9C_ITEMS.assets]) {
    if (!column.has(code)) throw new Error(`${what}: no ${code} column`);
  }
  const out: Y9cReport[] = [];
  for (const row of table.rows) {
    const get = (code: string) => { const index = column.get(code); return index === undefined ? undefined : row[index]; };
    const ein = normalizeEin(get(Y9C_ITEMS.ein));
    const quarter = capitalQuarter(get, end, what);
    if (quarter) out.push({ ein, name: (get(Y9C_ITEMS.name) ?? "").trim(), quarter });
  }
  return out;
}
