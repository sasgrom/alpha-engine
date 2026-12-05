/** A small release-reading build for the desk tests: one S&P company with three releases and two Russell companies. */
import type { CandidateGuidanceRow, CandidateRelease, DeskCandidatesCompany, DeskCandidatesSummary } from "@contracts/desk-candidates";

const quote = (text: string) => text;
const row = (fields: Partial<CandidateGuidanceRow> & Pick<CandidateGuidanceRow, "metric" | "foundBy">): CandidateGuidanceRow => ({
  basis: "unclear", periodText: "fourth quarter", periodKind: "Q", periodFy: 2026, periodPart: 4, low: null, high: null, point: null, unit: "usd_billions",
  quote: "", core: true, scope: "company", inView: fields.foundBy !== "local", ...fields,
});

const RELEASES: CandidateRelease[] = [
  {
    accession: "0000320193-26-000120", acceptedEt: "2026-12-01T16:30:00", fiscalPeriodEnd: "2026-09-26", read: "no", earnings: null, localRead: true,
    figures: [], outside: 0,
    guidance: [row({ metric: "revenue", foundBy: "local-sole", periodText: "first quarter of fiscal 2027", periodFy: 2027, periodPart: 1, low: 120, high: 126, quote: "Revenue of $120 to $126 billion", scope: null })],
  },
  {
    accession: "0000320193-26-000099", acceptedEt: "2026-10-30T16:30:00", fiscalPeriodEnd: "2026-09-26", read: "yes", earnings: true, localRead: true, outside: 1,
    figures: [
      { metric: "revenue", value: 114_500_000_000, periodKind: "quarter", period: "three months ended September 26, 2026", label: "Total net sales", quote: quote("Total net sales | 114,500"), status: "confirmed", flags: [], filed: { value: 114_500_000_000, filedOn: "2026-11-01", latest: 114_500_000_000, latestOn: "2026-11-01", derived: false }, parser: { source: "k12.1", value: 114_500_000_000 } },
      { metric: "eps_diluted", value: 1.64, periodKind: "quarter", period: "three months ended September 26, 2026", label: "Diluted", quote: quote("Diluted | $ 1.64"), status: "differs", flags: [], filed: { value: 1.46, filedOn: "2026-11-01", latest: 1.46, latestOn: "2026-11-01", derived: false } },
      { metric: "eps_adjusted", value: 1.7, periodKind: "quarter", period: "three months ended September 26, 2026", label: "Adjusted diluted EPS", quote: quote("Adjusted diluted EPS | $ 1.70"), status: "unchecked", flags: [], desk: { value: 1.62, grade: "confirmed" } },
      { metric: "net_income", value: 24_000_000_000, periodKind: "quarter", period: "three months ended September 26, 2026", label: "Net income", quote: quote("Net income | 24,000"), status: "close", flags: [], filed: { value: 24_100_000_000, filedOn: "2026-11-01", latest: 24_100_000_000, latestOn: "2026-11-01", derived: false } },
    ],
    guidance: [
      row({ metric: "revenue", foundBy: "both", basis: "gaap", low: 108, high: 112, quote: "Revenue of $108 billion to $112 billion" }),
      row({ metric: "gross_margin", foundBy: "both", basis: "non_gaap", point: 47, unit: "percent", quote: "Gross margin of about 47%" }),
      row({ metric: "capex", foundBy: "haiku", periodText: "fiscal 2027", periodKind: "FY", periodFy: 2027, periodPart: null, low: 1483, high: 1497, unit: "usd_millions", quote: "Capital spending of $1,483 to $1,497 million", scope: "segment" }),
      row({ metric: "eps", foundBy: "local", point: 0.32, unit: "usd_per_share", quote: "Currency would cut earnings per share by $0.32", scope: null }),
      row({ metric: "dividend", foundBy: "haiku", periodText: "next quarter", periodFy: 2027, periodPart: 1, low: 0.27, unit: "usd_per_share", quote: "A dividend of at least $0.27", core: false }),
    ],
  },
  {
    accession: "0000320193-26-000077", acceptedEt: "2026-07-31T16:30:00", fiscalPeriodEnd: "2026-06-27", read: "no text", earnings: null, localRead: true,
    figures: [], guidance: [], outside: 0,
  },
];

export const CANDIDATES_COMPANY: DeskCandidatesCompany = { schemaVersion: 2, cik: 320193, ticker: "AAPL", index: "sp500", build: "20261205T001803Z", releases: RELEASES };

export const CANDIDATES_SUMMARY: DeskCandidatesSummary = {
  schemaVersion: 2, build: "20261205T001803Z", builtAt: "2026-12-05T00:18:20+00:00",
  builds: { figures: { dir: "D:/figures/", build: "20261204T111325Z" }, g3: { dir: "D:/g3/", version: "g3.20261205" }, a8: { dir: "D:/a8/", version: "a8" } },
  reading: {
    runs: ["full-1", "live"], model: "claude-haiku-5-5", queued: { sp500: 39260, r1000: 48211 }, read: { sp500: 39260, r1000: 48207 }, noText: { sp500: 0, r1000: 4 }, usd: 145.93,
    usdPerFiling: { sp500: 0.00181, r1000: 0.00155 }, byYear: { "2025": { sp500: 1993, r1000: 2738 } }, perYear: { sp500: 1967, r1000: 2776 }, perYearUsd: 7.87,
  },
  figures: {
    byMetric: {
      revenue: { confirmed: 57779, restated: 148, close: 1291, "unit slip": 2, "sign slip": 1, differs: 1624, unchecked: 13318 },
      eps_diluted: { confirmed: 61304, restated: 128, close: 353, "unit slip": 6, "sign slip": 3, differs: 1084, unchecked: 15793 },
      eps_adjusted: { unchecked: 54495 },
      net_income: { confirmed: 62168, restated: 170, close: 1078, "unit slip": 5, "sign slip": 1, differs: 1374, unchecked: 13795 },
    },
    byEra: { "sp500|revenue|2020 on": { checked: 1000, confirmed: 969, close: 11, differs: 20 } },
    adjustedVsDesk: { compared: 14682, same: 14332, differ: 350, r1Only: 10466, a8Only: 410 },
    alphaVantage: { companies: 223, compared: 11133, agree: 8722, compared2020: 4468, agree2020: 3835 },
    merged: {
      dir: "D:/f1/", quarters: 87414, companies: 1380,
      byMetric: {
        revenue: { "release+filed": 56717, release: 16193, filed: 11809 },
        eps_diluted: { "release+filed": 60079, release: 17974, filed: 8236 },
        eps_adjusted: { "release+filed": 0, release: 53889, filed: 0 },
        net_income: { "release+filed": 60513, release: 17744, filed: 8606 },
      },
    },
  },
  guidance: {
    core: { inView: 210000, both: 70000, haiku: 60000, local: 30000, "haiku-sole": 79000, "local-sole": 1000 },
    other: { inView: 150000, both: 37000, haiku: 61000, local: 39000, "haiku-sole": 52000, "local-sole": 200 },
    scope: { company: 386552, segment: 42296, other: 5560 },
  },
  companies: [
    { cik: 320193, ticker: "AAPL", index: "sp500", releases: 3, read: 1, localRead: 3, noText: 1, checked: 3, confirmed: 1, differs: 1, adjusted: 1, adjustedCompared: 1, adjustedSame: 0, core: 4, coreBoth: 2, coreHaiku: 1, coreLocal: 1, coreSole: 1 },
    { cik: 1090425, ticker: "LAMR", index: "r1000", releases: 90, read: 89, localRead: 0, noText: 1, checked: 173, confirmed: 172, differs: 0, adjusted: 50, adjustedCompared: 0, adjustedSame: 0, core: 173, coreBoth: 0, coreHaiku: 0, coreLocal: 0, coreSole: 173 },
    { cik: 93410, ticker: "CVX", index: "sp500", releases: 129, read: 129, localRead: 128, noText: 0, checked: 224, confirmed: 190, differs: 33, adjusted: 28, adjustedCompared: 15, adjustedSame: 15, core: 6, coreBoth: 3, coreHaiku: 3, coreLocal: 7, coreSole: 0 },
  ],
};
