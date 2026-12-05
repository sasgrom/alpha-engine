/** A small candidates build for the desk tests: one S&P company with three releases and one Russell company. */
import type { CandidateRelease, DeskCandidatesCompany, DeskCandidatesSummary } from "@contracts/desk-candidates";

const quote = (text: string) => text;

const RELEASES: CandidateRelease[] = [
  {
    accession: "0000320193-26-000120", acceptedEt: "2026-12-01T16:30:00", fiscalPeriodEnd: "2026-09-26", read: "no", earnings: null, g12Read: true,
    figures: [], g2Outside: 0, g12Outside: 0,
    pairs: [{ match: "g12", g2: null, g12: { metric: "revenue", basis: "gaap", periodText: "first quarter of fiscal 2027", periodKind: "Q", periodFy: 2027, periodPart: 1, low: 120, high: 126, point: null, unit: "usd_billions", quote: "Revenue of $120 to $126 billion", core: true } }],
  },
  {
    accession: "0000320193-26-000099", acceptedEt: "2026-10-30T16:30:00", fiscalPeriodEnd: "2026-09-26", read: "yes", earnings: true, g12Read: true, g2Outside: 1, g12Outside: 0,
    figures: [
      { metric: "revenue", value: 114_500_000_000, periodKind: "quarter", period: "three months ended September 26, 2026", label: "Total net sales", quote: quote("Total net sales | 114,500"), status: "confirmed", flags: [], filed: { value: 114_500_000_000, filedOn: "2026-11-01", latest: 114_500_000_000, latestOn: "2026-11-01", derived: false }, parser: { source: "k12.1", value: 114_500_000_000 } },
      { metric: "eps_diluted", value: 1.64, periodKind: "quarter", period: "three months ended September 26, 2026", label: "Diluted", quote: quote("Diluted | $ 1.64"), status: "differs", flags: [], filed: { value: 1.46, filedOn: "2026-11-01", latest: 1.46, latestOn: "2026-11-01", derived: false } },
      { metric: "eps_adjusted", value: 1.7, periodKind: "quarter", period: "three months ended September 26, 2026", label: "Adjusted diluted EPS", quote: quote("Adjusted diluted EPS | $ 1.70"), status: "unchecked", flags: [], desk: { value: 1.62, grade: "confirmed" } },
      { metric: "net_income", value: 24_000_000_000, periodKind: "quarter", period: "three months ended September 26, 2026", label: "Net income", quote: quote("Net income | 24,000"), status: "close", flags: [], filed: { value: 24_100_000_000, filedOn: "2026-11-01", latest: 24_100_000_000, latestOn: "2026-11-01", derived: false } },
    ],
    pairs: [
      { match: "same", g2: { metric: "revenue", basis: "gaap", periodText: "fourth quarter", periodKind: "Q", periodFy: 2026, periodPart: 4, low: 108, high: 112, point: null, unit: "usd_billions", quote: "Revenue of $108 billion to $112 billion", core: true, scope: "company" }, g12: { metric: "revenue", basis: "unclear", periodText: "fourth quarter", periodKind: "Q", periodFy: 2026, periodPart: 4, low: 108, high: 112, point: null, unit: "usd_billions", quote: "Revenue of $108 billion to $112 billion", core: true } },
      { match: "relabelled", g2: { metric: "gross_margin", basis: "non_gaap", periodText: "fourth quarter", periodKind: "Q", periodFy: 2026, periodPart: 4, low: null, high: null, point: 47, unit: "percent", quote: "Gross margin of about 47%", core: true, scope: "company" }, g12: { metric: "other", basis: "non_gaap", periodText: "fourth quarter", periodKind: "Q", periodFy: 2026, periodPart: 4, low: null, high: null, point: 47, unit: "percent", quote: "Gross margin of about 47%", core: false } },
      { match: "g2", g2: { metric: "capex", basis: "unclear", periodText: "fiscal 2027", periodKind: "FY", periodFy: 2027, periodPart: null, low: 1483, high: 1497, point: null, unit: "usd_millions", quote: "Capital spending of $1,483 to $1,497 million", core: true, scope: "segment" }, g12: null },
      { match: "g2", g2: { metric: "dividend", basis: "unclear", periodText: "next quarter", periodKind: "Q", periodFy: 2027, periodPart: 1, low: 0.27, high: null, point: null, unit: "usd_per_share", quote: "A dividend of at least $0.27", core: false, scope: "company" }, g12: null },
    ],
  },
  {
    accession: "0000320193-26-000077", acceptedEt: "2026-07-31T16:30:00", fiscalPeriodEnd: "2026-06-27", read: "no text", earnings: null, g12Read: true,
    figures: [], pairs: [], g2Outside: 0, g12Outside: 0,
  },
];

export const CANDIDATES_COMPANY: DeskCandidatesCompany = { schemaVersion: 1, cik: 320193, ticker: "AAPL", index: "sp500", build: "20261205T001803Z", releases: RELEASES };

export const CANDIDATES_SUMMARY: DeskCandidatesSummary = {
  schemaVersion: 1, build: "20261205T001803Z", builtAt: "2026-12-05T00:18:20+00:00",
  builds: {
    r1: { dir: "D:/r1/", build: "20261204T111325Z" }, g2: { dir: "D:/g2/", version: "g2.20261204-candidate" },
    g12: { dir: "D:/g12/", version: "g1.2.20261204" }, a8: { dir: "D:/a8/", version: "a8" },
  },
  reading: {
    run: "full-1", model: "claude-haiku-5-5", queued: 87384, read: { sp500: 39185, r1000: 46580 }, noText: { sp500: 16, r1000: 1603 }, usd: 144.63,
    usdPerFiling: { sp500: 0.00181, r1000: 0.00155 }, byYear: { "2025": { sp500: 1993, r1000: 2738 } }, perYear: { sp500: 1967, r1000: 2776 }, perYearUsd: 7.87,
    notReadYet: { sp500: 59, months: ["2026-10", "2026-11", "2026-12"] },
  },
  r1: {
    byMetric: {
      revenue: { confirmed: 57779, restated: 148, close: 1291, "unit slip": 2, "sign slip": 1, differs: 1624, unchecked: 13318 },
      eps_diluted: { confirmed: 61304, restated: 128, close: 353, "unit slip": 6, "sign slip": 3, differs: 1084, unchecked: 15793 },
      eps_adjusted: { unchecked: 54495 },
      net_income: { confirmed: 62168, restated: 170, close: 1078, "unit slip": 5, "sign slip": 1, differs: 1374, unchecked: 13795 },
    },
    byEra: { "sp500|revenue|2020 on": { checked: 1000, confirmed: 969, close: 11, differs: 20 } },
    adjustedVsDesk: { compared: 14682, same: 14332, differ: 350, r1Only: 10466, a8Only: 410 },
    alphaVantage: { companies: 223, compared: 11133, agree: 8722, compared2020: 4468, agree2020: 3835 },
  },
  g2: {
    core: { rows2: 131608, rows12: 64551, same2: 48544, same12: 48544, relabelled2: 27871, relabelled12: 4341, only2: 55193, only12: 11666 },
    other: { rows2: 86122, rows12: 92480, same2: 26851, same12: 26851, relabelled2: 3046, relabelled12: 26576, only2: 56225, only12: 39053 },
    scope: { company: 386552, segment: 42296, other: 5560 },
  },
  companies: [
    { cik: 320193, ticker: "AAPL", index: "sp500", releases: 3, read: 1, noText: 1, checked: 3, confirmed: 1, differs: 1, adjusted: 1, adjustedCompared: 1, adjustedSame: 0, core2: 3, core12: 2, coreOnly2: 1, coreOnly12: 0, coreUnpaired2: 0 },
    { cik: 1090425, ticker: "LAMR", index: "r1000", releases: 90, read: 89, noText: 1, checked: 173, confirmed: 172, differs: 0, adjusted: 50, adjustedCompared: 0, adjustedSame: 0, core2: 0, core12: 0, coreOnly2: 0, coreOnly12: 0, coreUnpaired2: 173 },
    { cik: 93410, ticker: "CVX", index: "sp500", releases: 129, read: 129, noText: 0, checked: 224, confirmed: 190, differs: 33, adjusted: 28, adjustedCompared: 15, adjustedSame: 15, core2: 4, core12: 3, coreOnly2: 3, coreOnly12: 1, coreUnpaired2: 0 },
  ],
};
