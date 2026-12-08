import type { OutlookForwardScore } from "@contracts/outlook-forward";

const days = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"];
const followed = [1, 0.9998, 1.0021, 1.0064, 1.0049, 1.0077, 1.0093, 1.0081, 1.0104, 1.0112];
const holding = [1, 0.9998, 1.0034, 1.0092, 1.0061, 1.0108, 1.0137, 1.0119, 1.0152, 1.0147];

/** A made-up score of the forward record with twelve reports landed. None of these figures comes from a company. */
export const OUTLOOK_FORWARD: OutlookForwardScore = {
  schemaVersion: 1, rule: "f1", setUp: "docs/forward-score-f1-2026-12-06.md", forecastRule: "n5", today: "2026-12-18", builtAt: "2026-12-19T03:10:00Z", code: "1153d3b",
  record: {
    from: "2026-12-02", to: "2026-12-18", days: 17, companies: 467,
    codes: [{ code: "before 2026-12-07", from: "2026-12-02", to: "2026-12-06", lines: 1398 }, { code: "1153d3b", from: "2026-12-07", to: "2026-12-18", lines: 4670 }],
  },
  pricesTo: "2026-12-18",
  counts: { lines: 7939, otherRule: 0, repeats: 1871, noPrices: 0, noBase: 0, behind: 162, beforeRule: 9, eligible: 5897, resolved: 96, open: 5801, targetsResolved: 12, companiesOpen: 455 },
  units: {
    first: {
      targets: 12, lines: 12, roseShare: 0.5833, meanP: 0.5124, pointed: 12, right: 7, rightShare: 0.5833, miss: 0.2431, missCoin: 0.25, missBase: 0.2502,
      lean: { targets: 5, right: 3 }, bands: { targets: 12, inInner: 0.4167, inOuter: 0.75 }, bins: [], control: { draws: 2000, asGood: 0.31, median: 0.2466, shuffledLines: 12 },
    },
    weekly: {
      targets: 12, lines: 22, roseShare: 0.5833, meanP: 0.5091, pointed: 12, right: 6.5, rightShare: 0.5417, miss: 0.2468, missCoin: 0.25, missBase: 0.2502,
      lean: { targets: 4.5, right: 2.5 }, bands: { targets: 12, inInner: 0.4583, inOuter: 0.7917 },
      bins: [
        { p: "below 0.4", lines: 4, targets: 2.5, roseShare: 0.4 }, { p: "0.4 to 0.5", lines: 6, targets: 3, roseShare: 0.5 },
        { p: "0.5 to 0.6", lines: 7, targets: 4, roseShare: 0.625 }, { p: "above 0.6", lines: 5, targets: 2.5, roseShare: 0.8 },
      ],
      control: { draws: 2000, asGood: 0.412, median: 0.2459, shuffledLines: 22 },
    },
    eve: {
      targets: 11, lines: 11, roseShare: 0.5455, meanP: 0.5062, pointed: 11, right: 6, rightShare: 0.5455, miss: 0.2489, missCoin: 0.25, missBase: 0.2511,
      lean: { targets: 4, right: 2 }, bands: { targets: 11, inInner: 0.3636, inOuter: 0.7273 }, bins: [], control: { draws: 2000, asGood: 0.47, median: 0.2481, shuffledLines: 9 },
    },
  },
  second: { first: { targets: 0, lines: 0 }, weekly: { targets: 0, lines: 0 } },
  apart: {
    behind: { targets: 0, lines: 0 },
    beforeRule: { targets: 7, lines: 9, roseShare: 0.7143, meanP: 0.4889, pointed: 7, right: 5, rightShare: 0.7143, miss: 0.2362, missCoin: 0.25, missBase: 0.2219, lean: { targets: 5, right: 3 } },
  },
  level: [{ month: "2026-12", targets: 12, meanP: 0.5091, roseShare: 0.5833 }],
  account: {
    from: "2026-12-07", to: "2026-12-18", sleeves: 464, followed: 1.0112, holding: 1.0147, inStock: 0.5621, changes: 318, control: { draws: 500, asGood: 0.642 },
    series: days.map((date, index) => ({ date, followed: followed[index], holding: holding[index] })),
  },
  due: [
    { ticker: "AAPL", cik: 320193, target: "2026-12-22", basis: "announced", p: 0.6125, priceDay: "2026-12-18" },
    { ticker: "NVDA", cik: 1045810, target: "2026-12-23", basis: "history", p: 0.3504, priceDay: "2026-12-18" },
  ],
  resolved: [
    { ticker: "MSFT", cik: 789019, report: "2026-12-16", session: "2026-12-17", firstDay: "2026-12-02", firstP: 0.6003, eveP: 0.5821, change: 0.0412, rose: true, lines: 11 },
    { ticker: "ORCL", cik: 1341439, report: "2026-12-14", session: "2026-12-15", firstDay: "2026-12-02", firstP: 0.3975, eveP: null, change: 0.0288, rose: true, lines: 9 },
    { ticker: "ADBE", cik: 796343, report: "2026-12-10", session: "2026-12-11", firstDay: "2026-12-02", firstP: 0.2526, eveP: 0.2611, change: -0.0734, rose: false, lines: 7 },
  ],
  readings: [{ date: "2027-03-01", due: false }, { date: "2027-06-01", due: false }, { date: "2027-09-01", due: false }, { date: "2027-12-01", due: false }],
  standing: "too early to read: the first reading is on 2027-03-01",
  unread: [],
};

/** The same made-up score over the first week's set: two of the companies, one report landed. */
OUTLOOK_FORWARD.firstWeek = {
  set: "the companies with a line built in the record's first week (2026-12-02 to 2026-12-07)", companies: 2, ciks: [320193, 789019],
  record: { ...OUTLOOK_FORWARD.record, companies: 2 },
  counts: { lines: 40, otherRule: 0, repeats: 10, noPrices: 0, noBase: 0, behind: 2, beforeRule: 0, eligible: 28, resolved: 11, open: 17, targetsResolved: 1, companiesOpen: 1 },
  units: {
    first: { targets: 1, lines: 1, roseShare: 1, meanP: 0.6003, pointed: 1, right: 1, rightShare: 1, miss: 0.1598, missCoin: 0.25, missBase: 0.16, control: null },
    weekly: { targets: 1, lines: 2, roseShare: 1, meanP: 0.5912, pointed: 1, right: 1, rightShare: 1, miss: 0.1671, missCoin: 0.25, missBase: 0.16, control: null },
    eve: { targets: 1, lines: 1, roseShare: 1, meanP: 0.5821, pointed: 1, right: 1, rightShare: 1, miss: 0.1746, missCoin: 0.25, missBase: 0.16, control: null },
  },
  second: OUTLOOK_FORWARD.second, apart: { behind: { targets: 0, lines: 0 }, beforeRule: { targets: 0, lines: 0 } },
  level: [{ month: "2026-12", targets: 1, meanP: 0.5912, roseShare: 1 }], account: null, standing: "too early to read: the first reading is on 2027-03-01",
};
