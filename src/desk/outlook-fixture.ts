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
  // the probability engine: one closed test quarter (it rose, as forecast at its opening) and the open one; B2 votes
  // down while its record pushes up (against its own statement); M9 has no vote
  forecast: {
    rule: "n1",
    split: { quarters: 30, train: 24, test: 6, trainFrom: "2019-02-01", trainTo: "2025-05-02", testFrom: "2026-07-31", trainRose: 0.55, cases: 400, testCases: 80 },
    now: {
      at: "2026-11-10", priceDay: "2026-11-10", close: 220, target: "2027-01-29", targetBasis: "history", days: 80, p: 0.57, p2: 0.52, iv: 0.3, ivSource: "options", sd: 0.1404,
      middle: 0.0251, inner: [-0.0676, 0.1269], outer: [-0.1438, 0.2272], voters: 2,
      families: [{ family: "customers", push: 0.24, voting: 1 }, { family: "guidance", push: 0.07, voting: 1 }],
    },
    quarters: [
      { end: "2026-09-26", open: "2026-07-31", last: "2026-10-29", target: "2026-10-30", test: true, opening: { at: "2026-07-31", p: 0.62, p2: 0.55, iv: 0.3, ivSource: "options", close: 200, voters: 2 }, rose: true, change: 0.08, inInner: true, inOuter: true },
      { end: "2026-12-26", open: "2026-10-30", last: "2026-11-10", target: "2027-01-29", test: false, opening: { at: "2026-10-30", p: 0.48, p2: null, iv: 0.3, ivSource: "options", close: 216, voters: 1 }, rose: null, change: null },
    ],
    series: {
      dates: ["2026-07-31", "2026-08-05", "2026-10-27", "2026-10-29", "2026-10-30", "2026-11-03", "2026-11-10"],
      quarter: ["2026-09-26", "2026-09-26", "2026-09-26", "2026-09-26", "2026-12-26", "2026-12-26", "2026-12-26"],
      p: [0.62, 0.6, 0.58, 0.58, 0.48, 0.55, 0.57],
      p2: [0.55, 0.55, 0.54, 0.54, null, null, null],
      iv: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3],
      close: [200, 204, 212, 210, 216, 214, 220],
      push: { customers: [0.4, 0.3, 0.2, 0.2, 0, 0.2, 0.24], guidance: [0.09, 0.1, 0.12, 0.12, -0.08, 0, 0.04] },
      voting: { customers: [1, 1, 1, 1, 0, 1, 1], guidance: [1, 1, 1, 1, 1, 1, 1] },
    },
    voters: [
      { id: "W1", family: "customers", vote: 1, ePlus: 0.3, eMinus: 0.4, fell: 10, rose: 14, skill: 0.3, push: 0.24, k: 1.2, tested: { votes: 20, right: 13 } },
      { id: "B2", family: "guidance", vote: -1, ePlus: 0.6, eMinus: 0.55, fell: 4, rose: 5, skill: -0.15, push: 0.07, k: 1, tested: { votes: 8, right: 3 } },
      { id: "M9", family: "news", vote: 0, ePlus: 0.5, eMinus: 0.5, fell: 0, rose: 0, skill: 0, push: 0, k: 1, tested: { votes: 0, right: 0 } },
    ],
    counts: [{ end: "2026-09-26", from: "2026-07-31", voters: { W1: [0.3, 0.4, 9, 14] } }, { end: "2026-12-26", from: "2026-10-30", voters: { W1: [0.3, 0.4, 10, 14], B2: [0.6, 0.55, 4, 5] } }],
    record: {
      opening: { n: 6, rose: 4, pointed: 6, right: 4, rightShare: 0.6667, miss: 0.24, missCoin: 0.25, missBase: 0.25, base: 0.55, lean: { n: 2, right: 1 } },
      weekly: { n: 80, rose: 44, roseShare: 0.55, pointed: 80, right: 47, rightShare: 0.5875, miss: 0.243, missCoin: 0.25, missBase: 0.249, base: 0.55, lean: { n: 30, right: 19 } },
      control: { shifts: 20, asGood: 0.15, median: 0.26 },
      standing: "ahead of a coin, within what time shifts give",
      reach2: {
        opening: { n: 5, rose: 3, pointed: 5, right: 2, rightShare: 0.4, miss: 0.27, missCoin: 0.25, lean: { n: 1, right: 0 } },
        weekly: { n: 66, rose: 36, pointed: 66, right: 30, rightShare: 0.4545, miss: 0.271, missCoin: 0.25, lean: { n: 20, right: 8 } },
        control: { shifts: 20, asGood: 0.7 }, standing: "no better than a coin so far",
      },
      withoutFundamentals: {
        opening: { n: 6, rose: 4, pointed: 6, right: 3, rightShare: 0.5, miss: 0.25, missCoin: 0.25, lean: { n: 2, right: 1 } },
        weekly: { n: 80, rose: 44, pointed: 80, right: 45, rightShare: 0.5625, miss: 0.248, missCoin: 0.25, lean: { n: 28, right: 16 } },
        control: { shifts: 20, asGood: 0.3 }, standing: "ahead of a coin, within what time shifts give",
      },
      bands: { cases: 80, fromOptions: 80, inner: 0.45, outer: 0.7, plainInner: 0.46, plainOuter: 0.71 },
    },
    families: ["customers", "guidance"],
    settings: { p0: 0.5, step: 5, trainShare: 0.8, minCommon: 4, lean: 0.1, inner: 0.6745, outer: 1.2816, staleIv: 7 },
  },
  ahead: [{ date: "2027-01-28", kind: "report", label: "AAPL reports (projected)", projected: true }],
  families: [{ family: "customers", label: "Customers and rivals" }, { family: "guidance", label: "Guidance" }, { family: "news", label: "News and rumors" }],
  notes: ["Reported EPS is the adjusted figure printed in the release where we hold it."],
};
