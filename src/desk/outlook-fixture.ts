/** A small company outlook file for the tests: two reports, one thesis per kind of reading. */
import type { CompanyOutlook, OutlookReport } from "@contracts/company-outlook";

const report = (end: string, pub: string, R: string, landing: number, reaction: number): OutlookReport => ({
  end, pub, R, revenue: 100e9, revQoq: 0.05, revYoy: 0.08, gm: 0.46, guidedRevenue: 98e9, landing, guidedGrowth: 0.1, estimate: 1.6, reported: 1.7, reportedFrom: "release",
  surprise: 0.0004, reaction, before: 0.02,
});

export const COMPANY_OUTLOOK: CompanyOutlook = {
  schemaVersion: 1, cik: 320193, ticker: "AAPL", name: "Apple", builtAt: "2026-11-10T12:00:00Z", asOf: "2026-11-10", written: "2026-11-01", written2: "2026-11-08",
  segmentSeries: [{ end: "2026-06-27", values: { Products: 70e9, Services: 30e9 } }, { end: "2026-09-26", values: { Products: 60e9, Services: 40e9 } }],
  ledger: [
    { id: "foresight", title: "What next quarter's figures would be worth", broad: "Asked what knowing the next figures would earn.", blind: "It measured the prize, not a way to reach it.",
      corrected: "Which outside numbers track this company's own figures.", theses: ["W1", "M9"] },
    { id: "short-interest", title: "Short interest", broad: "Asked whether the level predicts returns: no.", blind: "The change at one company was not tested.", corrected: "To do at company level.", theses: [] },
  ],
  sources: { "10-K": { label: "Annual report for 2025", accession: "0000320193-25-000079" } },
  segments: [{ name: "Products", share2025: 0.7, shareLastQuarter: 0.6 }, { name: "Services", share2025: 0.3, shareLastQuarter: 0.4 }],
  notHeld: [{ what: "Revenue consensus", toDo: "A source with revenue estimates is the owner's choice." }],
  period: { quarterEnd: "2026-12-26", nextReport: "2027-01-28", nextReportBasis: "history", lastReport: "2026-10-29", guidedRevenue: 123e9, guidedMargin: 47, consensusEps: null, beats: { above: 3, of: 4 }, options: null },
  reports: [report("2026-06-27", "2026-07-30T16:30:00", "2026-07-31", 0.02, 0.03), report("2026-09-26", "2026-10-29T16:30:00", "2026-10-30", 0.041, -0.02)],
  theses: [
    {
      id: "W1", stage: "world", family: "customers", title: "Customers' spending leads revenue", why: "A few customers buy a substantial portion of our products", source: "10-K",
      measuredBy: "Customers' capital spending against a year earlier", speaksTo: ["figure", "surprise"], direction: 1, todo: null, status: "tested",
      history: [
        { end: "2026-06-27", at: "2026-05-05", value: 0.2, sign: 1, pct: 0.8, sentence: "Customers' spending rose 20% on a year earlier." },
        { end: "2026-09-26", at: "2026-08-05", value: -0.03, sign: -1, pct: 0.2, sentence: "Customers' spending fell 3% on a year earlier." },
        { end: "2026-12-26", at: "2026-11-01", value: 0.12, sign: 1, pct: 0.7, sentence: "Customers' spending rose 12% on a year earlier." },
      ],
      reading: { end: "2026-12-26", at: "2026-11-01", value: 0.12, sign: 1, pct: 0.7, sentence: "Customers' spending rose 12% on a year earlier." },
      records: [{ target: "revYoy", targetLabel: "revenue growth on the year", n: 40, rho: 0.41, control: { kind: "time shift", shifts: 39, asGood: 0.03 }, verdict: "held" }],
      facts: ["Revenue grew in 30 of 40 quarters."], items: [],
    },
    {
      id: "W6", stage: "world", family: "customers", title: "The console cycle sets Gaming revenue", why: "Our own thesis.", source: "own", measuredBy: "Nothing yet", speaksTo: ["figure"], direction: 1,
      todo: "Console sales are not collected. To do: read them from the makers' quarterly reports.", status: "todo", history: [], reading: null, records: [], facts: [], items: [],
    },
    {
      id: "B2", stage: "business", family: "guidance", title: "Gross margin follows the mix", why: "Our own thesis.", source: "own", measuredBy: "The guided gross margin against the one before", speaksTo: ["figure"], direction: 1,
      todo: null, status: "tested",
      history: [{ end: "2026-12-26", at: "2026-10-29", value: -1, sign: -1, pct: null, sentence: "Guided gross margin for the quarter is about 47%, against 48% guided for the quarter before." }],
      reading: { end: "2026-12-26", at: "2026-10-29", value: -1, sign: -1, pct: null, sentence: "Guided gross margin for the quarter is about 47%, against 48% guided for the quarter before." },
      records: [{ target: "gmChg", targetLabel: "the change in gross margin", n: 9, rho: null, control: null, verdict: "too few reports" }], facts: [], items: [],
    },
    {
      id: "M9", stage: "market", family: "news", title: "The balance of new business news leans the guidance", why: "Our own thesis.", source: "own", measuredBy: "New stories about the company, by direction", speaksTo: ["surprise"],
      direction: 1, todo: "News is collected since 2026-11-25 only.", status: "reading", round: 2, corrects: "W1", ledger: ["foresight"],
      history: [{ end: "2026-12-26", at: "2026-11-09", value: 0, sign: 0, pct: null, sentence: "2 stories: 1 positive, 1 negative." }],
      reading: { end: "2026-12-26", at: "2026-11-09", value: 0, sign: 0, pct: null, sentence: "2 stories: 1 positive, 1 negative." },
      records: [], facts: [],
      items: [{ at: "2026-11-09", title: "Apple signs a supply contract", url: "https://example.test/story", publisher: "Example Wire", direction: "positive", unconfirmed: true }],
    },
  ],
  call: {
    rule: "c1", usualLanding: 0.03,
    calls: [
      { key: "A", label: "Revenue lands further above guidance than usual", p: null, start: null, chain: null, families: [], record: { reports: 0 }, earlier: { ups: 0, of: 0 } },
      { key: "B", label: "EPS beats consensus", p: 0.72, start: 0.667, chain: null,
        families: [{ family: "customers", label: "Customers and rivals", vote: 0.24, theses: [{ id: "W1", reading: 1, vote: 0.24 }] }, { family: "guidance", label: "Guidance", vote: 0, theses: [{ id: "B2", reading: -1, vote: 0 }] }],
        record: { reports: 62, brier: 0.2417, brierStart: 0.2315, skill: -0.044, moved: { n: 22, right: 9 }, control: { asGood: 0.43, moves: 69 } }, earlier: { ups: 47, of: 70 } },
      { key: "C", label: "The stock is up on the report day, beyond the S&P 500", p: 0.31, start: 0.375, chain: 0.41, families: [],
        record: { reports: 30, brier: 0.21, brierStart: 0.25, brierScenarios: 0.24, skill: 0.16, moved: { n: 10, right: 8 }, control: { asGood: 0.02, moves: 40 } }, earlier: { ups: 26, of: 70 } },
    ],
    scenarios: [{ key: "beat", label: "EPS beats", odds: 0.72, ups: 23, of: 47 }, { key: "weak", label: "EPS does not beat", odds: 0.28, ups: 3, of: 23 }],
    past: [{ end: "2026-09-26", pub: "2026-10-29", B: { p: 0.7, start: 0.66, y: 1 }, C: { p: 0.3, start: 0.37, y: 0 } }],
    settings: { minPrior: 8, minRecord: 12, shrink: 8, minScenario: 3, moved: 0.1 },
    breadth: { ranAt: "20261202T050000Z", companies: 50, calls: {
      B: { companies: 16, reports: 900, brier: 0.2, brierPlain: 0.19, skill: -0.05, companiesBetter: 2, companiesWorse: 14, signTest: 0.004, verdict: "FAILS" },
      C: { companies: 50, reports: 3000, brier: 0.25, brierPlain: 0.26, skill: 0.04, companiesBetter: 29, companiesWorse: 21, signTest: 0.32, verdict: "NOT SHOWN" },
    } },
    breadthOthers: { ranAt: "20261202T060000Z", companies: 156, calls: { A: { companies: 0, reports: 0, verdict: "NOT SHOWN" },
      C: { companies: 145, reports: 8604, brier: 0.257, brierPlain: 0.257, skill: 0, companiesBetter: 73, companiesWorse: 72, signTest: 1, verdict: "NOT SHOWN" } } },
  },
  strips: {
    weeks: ["2026-10-20", "2026-10-27", "2026-11-03", "2026-11-10"],
    families: [{ family: "customers", label: "Customers and rivals", values: [-1, -1, 1, 1], theses: 2 }, { family: "news", label: "News and rumors", values: [null, null, null, 0], theses: 1 }],
  },
  ahead: [{ date: "2027-01-28", kind: "report", label: "AAPL reports (projected)", projected: true }],
  families: [{ family: "customers", label: "Customers and rivals" }, { family: "news", label: "News and rumors" }],
  notes: ["Reported EPS is the adjusted figure printed in the release where we hold it."],
};
