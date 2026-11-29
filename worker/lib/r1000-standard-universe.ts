import { r1000DeterministicSample } from "./r1000-freshness";

export interface R1000StandardCompany {
  cik: number;
  ticker: string;
  name: string;
  priceSource: string;
  inSp500Panel: boolean;
  first: string | null;
  last: string | null;
}

export function selectR1000StandardCompanies(entities: any[], standardCiks: Set<number>): R1000StandardCompany[] {
  const seen = new Set<number>();
  const companies = entities.filter(row => row?.priceSource != null && Number.isInteger(Number(row.cik)) && Number(row.cik) > 0).map(row => ({
    cik: Number(row.cik), ticker: String(row.ticker), name: String(row.name ?? row.ticker), priceSource: String(row.priceSource),
    inSp500Panel: row.inSp500Panel === true, first: typeof row.first === "string" ? row.first : null, last: typeof row.last === "string" ? row.last : null,
  })).filter(row => !standardCiks.has(row.cik)).sort((a, b) => a.cik - b.cik);
  for (const row of companies) {
    if (seen.has(row.cik)) throw new Error(`Duplicate priced Russell CIK: ${row.cik}`);
    seen.add(row.cik);
  }
  return companies;
}

export function selectR1000StandardStage(companies: R1000StandardCompany[], all: boolean, seed = 36) {
  return all ? [...companies].sort((a, b) => a.cik - b.cik) : selectR1000StandardPilot(companies, 20, seed);
}

export function selectR1000StandardPilot(companies: R1000StandardCompany[], count = 20, seed = 36) {
  const required = ["LNG", "MSTR", "ROKU"].map(ticker => {
    const matches = companies.filter(row => row.ticker === ticker);
    if (matches.length !== 1) throw new Error(`The Russell fundamentals pilot requires one ${ticker}`);
    return matches[0];
  });
  const former = r1000DeterministicSample(companies.filter(row => row.inSp500Panel), 1, seed);
  if (!former.length) throw new Error("The Russell fundamentals pilot requires a former S&P member");
  const selected = new Set([...required, ...former].map(row => row.cik));
  const sampled = r1000DeterministicSample(companies.filter(row => !selected.has(row.cik)), Math.max(0, count - selected.size), seed + 1);
  return [...required, ...former, ...sampled].sort((a, b) => a.cik - b.cik);
}
