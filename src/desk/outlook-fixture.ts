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
  period: { quarterEnd: "2026-12-26", nextReport: "2027-01-28", nextReportBasis: "history", lastReport: "2026-10-29", guidedRevenue: 123e9, guidedMargin: 47, consensusEps: 1.8,
    consensus: { at: "2026-11-10", source: "yahoo", eps: 1.8, epsLow: 1.7, epsHigh: 1.9, analysts: 30, eps7: 1.79, eps30: 1.7, eps60: 1.7, eps90: 1.69, up30: 12, down30: 1, revenue: 124.1e9, revenueLow: 122e9, revenueHigh: 126e9, revenueAnalysts: 28 },
    beats: { above: 3, of: 4 }, options: null },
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
      direction: 1, todo: "News is collected since 2026-11-25 only.", status: "reading", round: 2, corrects: "W1", ledger: ["foresight"], writtenAt: "2026-11-08",
      history: [{ end: "2026-12-26", at: "2026-11-09", value: 0, sign: 0, pct: null, sentence: "2 stories: 1 positive, 1 negative." }],
      reading: { end: "2026-12-26", at: "2026-11-09", value: 0, sign: 0, pct: null, sentence: "2 stories: 1 positive, 1 negative." },
      records: [], facts: [],
      items: [{ at: "2026-11-09", title: "Apple signs a supply contract", url: "https://example.test/story", publisher: "Example Wire", direction: "positive", unconfirmed: true }],
    },
  ],
  // the probability engine: one closed test quarter (it rose, as forecast at its opening) and the open one; B2 votes
  // down while its record pushes up (the stock went the other way); M9 is a candidate, written after the open quarter
  // began. The bell is two-sided, on the stock's own volatility (40% a year): five levels a day, in widths
  forecast: {
    rule: "n5",
    bell: { kind: "own-own", words: "the company's own rises and falls, measured against the stock's own volatility of their day", yard: "own volatility", rises: 13.2, falls: 10.8 },
    split: { quarters: 30, train: 24, test: 6, trainFrom: "2019-02-01", trainTo: "2025-05-02", testFrom: "2026-07-31", trainRose: 0.55, cases: 400, testCases: 80 },
    now: {
      at: "2026-11-10", priceDay: "2026-11-10", close: 220, target: "2027-01-29", targetBasis: "history", days: 80, p: 0.57, p2: 0.52, pWithBar: 0.52, readings: 2, iv: 0.3, ivSource: "options", scale: 0.4, sd: 0.1873,
      bands: [-0.9, -0.4, 0.16, 0.7, 1.6], middle: 0.0304, inner: [-0.0722, 0.1401], outer: [-0.1551, 0.3494], voters: 2,
      families: [{ family: "customers", push: 0.24, voting: 1 }, { family: "guidance", push: 0.07, voting: 1 }],
    },
    quarters: [
      { end: "2026-09-26", open: "2026-07-31", last: "2026-10-29", target: "2026-10-30", test: true, opening: { at: "2026-07-31", p: 0.62, p2: 0.55, iv: 0.3, ivSource: "options", scale: 0.4, bands: [-0.8, -0.35, 0.2, 0.75, 1.5], close: 200, voters: 2, readings: 2 }, rose: true, change: 0.08, inInner: true, inOuter: true },
      { end: "2026-12-26", open: "2026-10-30", last: "2026-11-10", target: "2027-01-29", test: false, opening: { at: "2026-10-30", p: 0.48, p2: null, iv: 0.3, ivSource: "options", scale: 0.4, bands: [-0.95, -0.45, -0.05, 0.6, 1.4], close: 216, voters: 1, readings: 1 }, rose: null, change: null },
    ],
    series: {
      dates: ["2026-07-31", "2026-08-05", "2026-10-27", "2026-10-29", "2026-10-30", "2026-11-03", "2026-11-10"],
      quarter: ["2026-09-26", "2026-09-26", "2026-09-26", "2026-09-26", "2026-12-26", "2026-12-26", "2026-12-26"],
      p: [0.62, 0.6, 0.58, 0.58, 0.48, 0.55, 0.57],
      p2: [0.55, 0.55, 0.54, 0.54, null, null, null],
      iv: [0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3],
      scale: [0.4, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4],
      bands: [[-0.8, -0.35, 0.2, 0.75, 1.5], [-0.8, -0.35, 0.2, 0.75, 1.5], [-0.8, -0.35, 0.2, 0.75, 1.5], [-0.8, -0.35, 0.2, 0.75, 1.5], [-0.95, -0.45, -0.05, 0.6, 1.4], [-0.9, -0.4, 0.1, 0.68, 1.55], [-0.9, -0.4, 0.16, 0.7, 1.6]],
      close: [200, 204, 212, 210, 216, 214, 220],
      push: { customers: [0.4, 0.3, 0.2, 0.2, 0, 0.2, 0.24], guidance: [0.09, 0.1, 0.12, 0.12, -0.08, 0, 0.04] },
      voting: { customers: [1, 1, 1, 1, 0, 1, 1], guidance: [1, 1, 1, 1, 1, 1, 1] },
    },
    voters: [
      { id: "W1", family: "customers", vote: 1, ePlus: 0.3, eMinus: 0.4, fell: 10, rose: 14, skill: 0.3, push: 0.24, k: 1.2, tested: { votes: 20, right: 13 }, passes: true, asStrong: 0.02 },
      { id: "B2", family: "guidance", vote: -1, ePlus: 0.6, eMinus: 0.55, fell: 4, rose: 5, skill: -0.15, push: 0.07, k: 1, tested: { votes: 8, right: 3 }, passes: false, asStrong: 0.44 },
      { id: "M9", family: "news", vote: 0, ePlus: 0.5, eMinus: 0.5, fell: 0, rose: 0, skill: 0, push: 0, k: 1, tested: { votes: 0, right: 0 }, passes: false, asStrong: 1, candidate: true, written: "2026-11-08", wouldPush: 0 },
    ],
    counts: [{ end: "2026-09-26", from: "2026-07-31", overBar: ["W1"], voters: { W1: [0.3, 0.4, 9, 14] } }, { end: "2026-12-26", from: "2026-10-30", overBar: ["W1"], voters: { W1: [0.3, 0.4, 10, 14], B2: [0.6, 0.55, 4, 5] } }],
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
      withBar: {
        opening: { n: 6, rose: 4, pointed: 2, right: 1, rightShare: 0.5, miss: 0.252, missCoin: 0.25, lean: { n: 1, right: 0 } },
        weekly: { n: 80, rose: 44, pointed: 60, right: 31, rightShare: 0.5167, miss: 0.256, missCoin: 0.25, lean: { n: 18, right: 9 } },
        control: { shifts: 20, asGood: 0.7 }, standing: "no better than a coin so far",
      },
      withCandidates: {
        opening: { n: 6, rose: 4, pointed: 6, right: 3, rightShare: 0.5, miss: 0.26, missCoin: 0.25, lean: { n: 2, right: 1 } },
        weekly: { n: 80, rose: 44, pointed: 80, right: 44, rightShare: 0.55, miss: 0.252, missCoin: 0.25, lean: { n: 31, right: 17 } },
        control: { shifts: 20, asGood: 0.4 }, standing: "no better than a coin so far", voters: ["M9"],
      },
      candidates: [{ id: "M9", written: "2026-11-08", weekly: { n: 80, rose: 44, pointed: 80, right: 44, rightShare: 0.55, miss: 0.252, missCoin: 0.25, lean: { n: 31, right: 17 } } }],
      bands: { cases: 80, fromOptions: 0, inner: 0.45, outer: 0.7, plainInner: 0.47, plainOuter: 0.79 },
      bells: [
        { bell: "options", words: "the options' width, the same on both sides", cases: 80, inner: 0.44, outer: 0.62, plainInner: 0.45, plainOuter: 0.66, gap: 0.24, chosen: false },
        { bell: "own-options", words: "the company's own rises and falls, measured against the options' width of their day", cases: 80, inner: 0.44, outer: 0.67, plainInner: 0.45, plainOuter: 0.74, gap: 0.19, chosen: false },
        { bell: "own-own", words: "the company's own rises and falls, measured against the stock's own volatility of their day", cases: 80, inner: 0.45, outer: 0.7, plainInner: 0.47, plainOuter: 0.79, gap: 0.15, chosen: true },
      ],
    },
    families: ["customers", "guidance"],
    settings: { p0: 0.5, step: 5, trainShare: 0.8, minCommon: 4, lean: 0.1, inner: 0.6745, outer: 1.2816, staleIv: 7, bar: 0.05, minRecord: 8, gate: false },
  },
  // the report ahead: revenue without a vote (too few guided quarters), EPS with a vote that has done no better than a coin
  reportForecast: {
    rule: "r2", prior: 8, minPrior: 4, minQuarters: 25,
    figures: [
      {
        key: "revenue", held: 12, quarters: 8, vote: null, noVote: "8 quarters have an outcome; the vote needs 25", bands: { reports: 4, inner: 2, outer: 3 }, testBands: null,
        now: { end: "2026-12-26", base: 123e9, baseFrom: "guided on 2026-10-29", usual: 0.02, usualFigure: 125.46e9, p: null, share: 0.5, levels: [-0.015, -0.01, 0, 0.01, 0.02], bell: "own", leans: false,
               middle: 125.46e9, inner: [124.23e9, 126.69e9], outer: [123.62e9, 127.92e9], price: null, voting: 0, families: [] },
        past: [
          { end: "2026-06-27", pub: "2026-07-30", base: 98e9, actual: 100e9, landing: 0.0204, usual: 0.03, gap: 2e9, usualGap: 2.94e9, above: false, p: null, inInner: true, inOuter: true },
          { end: "2026-09-26", pub: "2026-10-29", base: 98e9, actual: 102e9, landing: 0.0408, usual: 0.02, gap: 4e9, usualGap: 1.96e9, above: true, p: null, inInner: false, inOuter: true },
        ],
      },
      {
        key: "eps", held: 40, quarters: 36,
        vote: { split: { quarters: 36, train: 28, test: 8, testFrom: "2024-11-01", trainAbove: 0.45 },
                record: { opening: { n: 8, pointed: 8, right: 3, miss: 0.3 }, weekly: { n: 100, pointed: 100, right: 48, rightShare: 0.48, miss: 0.29, missCoin: 0.25 }, control: { shifts: 20, asGood: 0.9 }, standing: "no better than a coin so far" } },
        noVote: null, bands: { reports: 30, inner: 14, outer: 23 }, testBands: { reports: 8, inner: 3, outer: 6, plainInner: 4, plainOuter: 7 },
        now: { end: "2026-12-26", base: 1.8, baseFrom: "Yahoo, 30 analysts, 2026-11-10", usual: 0.0002, usualFigure: 1.85, p: 0.62, share: 0.5, levels: [-0.0002, -0.00012, 0, 0.0002, 0.00052], bell: "own", leans: false,
               middle: 1.85, inner: [1.82, 1.9], outer: [1.8, 1.98], price: 250, voting: 2, families: [{ family: "customers", push: 0.3, voting: 1 }, { family: "guidance", push: 0.1, voting: 1 }] },
        past: [
          { end: "2026-06-27", pub: "2026-07-30", base: 1.6, actual: 1.7, landing: 0.0004, usual: 0.0002, gap: 0.1, usualGap: 0.05, above: true, p: 0.55, inInner: true, inOuter: true },
          { end: "2026-09-26", pub: "2026-10-29", base: 1.6, actual: 1.62, landing: 0.00008, usual: 0.0003, gap: 0.02, usualGap: 0.07, above: false, p: 0.6, inInner: false, inOuter: false },
        ],
      },
    ],
  },
  // expected fundamentals: the engine's four runs on the report's figures, today's three readings, and two views
  expected: {
    rule: "x1",
    split: { quarters: 30, train: 24, test: 6, testFrom: "2025-05-02", cases: 300, testCases: 60 },
    counts: { guidedQuarters: 20, guidedTest: 6 },
    runs: [
      { key: "A", words: "The report known in advance: every figure of it, and the multiple on its revenue", voters: 40, of: 65,
        opening: { n: 6, pointed: 6, right: 2, miss: 0.36 }, weekly: { n: 60, pointed: 60, right: 26, rightShare: 0.43, miss: 0.342, missCoin: 0.25 }, control: { shifts: 20, asGood: 1 }, standing: "no better than a coin so far" },
      { key: "B", words: "The report known in advance: revenue, gross profit and the multiple only", voters: 3, of: 3,
        opening: { n: 6, pointed: 6, right: 3, miss: 0.26 }, weekly: { n: 60, pointed: 60, right: 35, rightShare: 0.58, miss: 0.257, missCoin: 0.25 }, control: { shifts: 20, asGood: 0.65 }, standing: "no better than a coin so far" },
      { key: "C", words: "What was knowable: the same three from the company's guidance and its usual landing", voters: 3, of: 3,
        opening: { n: 6, pointed: 6, right: 4, miss: 0.24 }, weekly: { n: 60, pointed: 59, right: 36, rightShare: 0.61, miss: 0.243, missCoin: 0.25 }, control: { shifts: 20, asGood: 0.05 }, standing: "ahead of a coin, beyond what time shifts give" },
      { key: "D", words: "The forecast's own signals with those three added from the first day", voters: 6, of: 6,
        opening: { n: 6, pointed: 6, right: 3, miss: 0.25 }, weekly: { n: 60, pointed: 60, right: 36, rightShare: 0.6, miss: 0.245, missCoin: 0.25 }, control: { shifts: 20, asGood: 0.18 }, standing: "ahead of a coin, within what time shifts give" },
    ],
    now: {
      at: "2026-11-10", end: "2026-12-26", p: 0.58,
      voters: [
        { id: "revenue", label: "Revenue on a year earlier", vote: 1, ePlus: 0.37, eMinus: 0.43, fell: 17, rose: 14, skill: 0.2, score: 1.98, value: 0.22, push: 0.23,
          sentence: "Expected revenue of $125.46B ($123.00B guided and the usual landing of +2.0%) is +25% on a year earlier." },
        { id: "grossProfit", label: "Gross profit on a year earlier", vote: 0, ePlus: 0.5, eMinus: 0.5, fell: 0, rose: 0, skill: 0, score: null, value: null, push: 0,
          sentence: "No expected gross profit can be made: a guided margin and the last release's printed margin are both needed." },
        { id: "multiple", label: "Market value over four quarters of that revenue", vote: 1, ePlus: 0.79, eMinus: 0.24, fell: 18, rose: 15, skill: -0.03, score: 0.5, value: 7.2, push: -0.04,
          sentence: "Market value is 7.2 times four quarters of the expected revenue." },
      ],
      expected: { midpoint: 123e9, usual: 0.02, revenue: 125.46e9, margin: 47, grossProfit: null },
    },
    views: [
      { kind: "table", title: "What is expected, and the ratios that follow at today's price", columns: ["Last four quarters", "Quarter to Dec 26", "Quarter to Mar 27", "Fiscal 2026", "Fiscal 2027"],
        rows: [{ label: "Revenue", cells: ["$400.00B", "$124.10B", "$98.00B", "$420.00B", "$450.00B"] }, { label: "Price over earnings", cells: ["33.0", "", "", "30.1", "27.5"] }],
        note: "What analysts expect is Yahoo's look-up of 2026-11-10." },
      { kind: "heat", title: "The yearly earnings growth today's price assumes after fiscal 2027", unit: "pct", columns: ["15 times earnings", "20 times earnings"], limit: 0.3,
        rows: [{ label: "Required return 8% a year", cells: [0.12, 0.05] }, { label: "Required return 10% a year", cells: [0.14, 0.07] }], note: "Arithmetic on stated assumptions, not a forecast." },
    ],
  },
  // the data behind one topic, one view of each kind
  topics: {
    customers: {
      views: [
        { kind: "line", title: "Customers' capital spending on a year earlier", unit: "pct", series: [{ label: "Spending growth", points: [["2026-05-05", 0.2], ["2026-08-05", -0.03], ["2026-11-01", 0.12]] }, { label: "A second reading", points: [["2026-10-01", 0.05], ["2026-11-01", 0.08]] }],
          marks: [{ date: "2026-10-29", label: "report" }], reference: { value: 0, label: "flat" }, note: "Five customers, from their own reports." },
        { kind: "bars", title: "Net buying by day", unit: "pct", points: [["2026-11-06", 0.04], ["2026-11-09", -0.02], ["2026-11-10", 0.01]] },
        { kind: "odds", title: "The Fed's decision of 2026-12-09", rows: [{ label: "A cut", p: 0.005 }, { label: "No change", p: 0.01 }, { label: "A rise", p: 0.985 }], note: "Kalshi's markets." },
        { kind: "list", title: "The newest messages", items: [{ at: "2026-11-10T03:20:44Z", text: "Thieves always come in the night.", tag: "Bullish" }, { at: "2026-11-09", text: "A story", tag: null, url: "https://example.test/story" }, { at: "2026-11-08", text: "A suit is filed", tag: "negative" }] },
        { kind: "heat", title: "Funds in and out", unit: "count", columns: ["Jun 26", "Sep 26"], limit: 10, rows: [{ label: "Opened", cells: [6, 3] }, { label: "Closed", cells: [-5, null], limit: 5 }] },
        { kind: "facts", title: "Inflation and recession, as the markets price them", rows: [{ label: "Consumer prices for November 2026, on the month before", value: "-0.10%", note: "give or take 0.10 points" }] },
      ],
    },
  },
  ahead: [{ date: "2027-01-28", kind: "report", label: "AAPL reports (projected)", projected: true }],
  families: [{ family: "customers", label: "Customers and rivals" }, { family: "guidance", label: "Guidance" }, { family: "news", label: "News and rumors" }],
  notes: ["Reported EPS is the adjusted figure printed in the release where we hold it."],
};
