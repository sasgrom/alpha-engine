/**
 * Reads the constituents table of a Wikipedia index list (id="constituents", as on "List of S&P 400 companies"):
 * symbol, security, GICS sector and GICS sub-industry per member. Plain text only; links and markup are dropped.
 */
export interface IndexListRow {
  symbol: string;
  security: string;
  gicsSector: string;
  gicsSubIndustry: string;
}

export const GICS_SECTORS: readonly string[] = [
  "Communication Services", "Consumer Discretionary", "Consumer Staples", "Energy", "Financials", "Health Care",
  "Industrials", "Information Technology", "Materials", "Real Estate", "Utilities",
];

const NAMED_ENTITIES: Readonly<Record<string, string>> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1] === "x" || entity[1] === "X" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? whole;
  });
}

function cellText(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

/** The symbol as the desk and Yahoo write it: upper case, a class letter after a hyphen (BRK.B → BRK-B). */
export function normalizeListSymbol(symbol: string): string {
  return symbol.trim().toUpperCase().replace(/\./g, "-");
}

export function readConstituentsTable(html: string): IndexListRow[] {
  const start = html.search(/<table\b[^>]*\bid="constituents"/);
  if (start < 0) throw new Error("The page has no constituents table");
  const end = html.indexOf("</table>", start);
  if (end < 0) throw new Error("The constituents table does not end");
  const rows = html.slice(start, end).split(/<tr\b/).slice(1)
    .map((row) => [...row.matchAll(/<t([dh])\b[^>]*>([\s\S]*?)<\/t\1>/g)].map((cell) => cellText(cell[2])))
    .filter((cells) => cells.length > 0);
  const head = rows[0] ?? [];
  const column = (name: string) => {
    const index = head.indexOf(name);
    if (index < 0) throw new Error(`The constituents table has no "${name}" column (columns: ${head.join(", ")})`);
    return index;
  };
  const symbol = column("Symbol"), security = column("Security"), sector = column("GICS Sector"), subIndustry = column("GICS Sub-Industry");
  return rows.slice(1).map((cells, index) => {
    const row = { symbol: cells[symbol] ?? "", security: cells[security] ?? "", gicsSector: cells[sector] ?? "", gicsSubIndustry: cells[subIndustry] ?? "" };
    if (!row.symbol || !row.gicsSector) throw new Error(`Constituents row ${index + 1} has no symbol or sector: ${JSON.stringify(cells).slice(0, 200)}`);
    if (!GICS_SECTORS.includes(row.gicsSector)) throw new Error(`Constituents row ${row.symbol} names an unknown GICS sector: ${row.gicsSector}`);
    return row;
  });
}
