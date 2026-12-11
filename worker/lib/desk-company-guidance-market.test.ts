import { describe, expect, it } from "vitest";
import type { DeskCompanyGuidance, DeskGuidancePeriod, DeskGuidanceUpdate } from "../../contracts/desk-company";
import { buildDeskGuidanceMarket, guidanceHabitOf, guidanceReadOf } from "./desk-company";

const update = (issued: string, low: number | null, high: number | null, mid: number, quote?: string): DeskGuidanceUpdate => ({ issued, low, high, mid, ...(quote ? { quote } : {}) });
const period = (over: Partial<DeskGuidancePeriod>): DeskGuidancePeriod => ({
  metric: "revenue", basis: "unclear", kind: "FY", periodEnd: "2026-12-31", fy: 2026, fq: null, updates: [], reaffirmed: 0, actual: null, note: "not_reported_yet", ...over,
});
const guidance = (cik: number, ticker: string, periods: DeskGuidancePeriod[]): DeskCompanyGuidance => ({ schemaVersion: 2, cik, ticker, guidanceVersion: "g-test", standard: "v-test", builtAt: "", periods });
/** A period whose reported figure came in `miss` away from a guided 100. */
const compared = (end: string, miss: number, metric: "revenue" | "eps" = "revenue") =>
  period({ metric, kind: "Q", periodEnd: end, updates: [update("2026-08-01", null, null, 100)], actual: { value: 100 * (1 + miss), filed: end, how: "quarter" }, note: null });

describe("guidance across companies", () => {
  it("carries the filing of each change, where the company file has it", () => {
    const market = buildDeskGuidanceMarket({
      standard: "v-test", builtAt: "",
      companies: [{ guidance: guidance(5, "RAIS", [period({ updates: [{ ...update("2026-07-30", 400, 410, 405), accession: "0000000005-26-000001" }, update("2026-10-30", 410, 420, 415)] })]) }],
    })!;
    expect(market.changes.map((change) => [change.issued, change.accession])).toEqual([["2026-10-30", null], ["2026-07-30", "0000000005-26-000001"]]);
  });

  it("lists the changes of the last year with what stood before, and the words the company file carries", () => {
    const market = buildDeskGuidanceMarket({
      standard: "v-test", builtAt: "",
      companies: [
        {
          guidance: guidance(5, "RAIS", [
            period({ updates: [update("2026-02-01", 390e9, 400e9, 395e9), update("2026-07-30", 400e9, 410e9, 405e9, "revenue of $400 billion to $410 billion"), update("2026-10-30", 410e9, 420e9, 415e9, "We now expect revenue of $410 billion to $420 billion")] }),
            // the midpoint stayed, the range narrowed
            period({ metric: "eps", basis: "non_gaap", updates: [update("2026-07-30", 4.8, 5.2, 5), update("2026-10-30", 4.9, 5.1, 5)] }),
          ]),
        },
        {
          guidance: guidance(6, "CUTS", [
            period({ metric: "eps", basis: "gaap", kind: "Q", periodEnd: "2026-12-31", fq: 4, updates: [update("2026-08-05", null, null, -0.5), update("2026-11-04", null, null, -0.75)] }),
            // older than a year: outside the list
            period({ periodEnd: "2025-12-31", fy: 2025, updates: [update("2025-02-01", null, null, 10e9), update("2025-10-30", null, null, 11e9)] }),
          ]),
        },
        { guidance: guidance(7, "NONE", []) },
      ],
    })!;
    expect(market).toMatchObject({ guidanceVersion: "g-test", standard: "v-test", asOf: "2026-11-04", companies: 2 });
    expect(market.changes.map((change) => [change.ticker, change.issued, change.metric, change.what, change.change])).toEqual([
      // a loss guided deeper is a cut, measured on the size of the figure
      ["CUTS", "2026-11-04", "eps", "cut", -0.5],
      ["RAIS", "2026-10-30", "eps", "range", 0],
      ["RAIS", "2026-10-30", "revenue", "raised", 0.0247],
      ["CUTS", "2026-08-05", "eps", "first", null],
      ["RAIS", "2026-07-30", "eps", "first", null],
      ["RAIS", "2026-07-30", "revenue", "raised", 0.0253],
      ["RAIS", "2026-02-01", "revenue", "first", null],
    ]);
    const raised = market.changes[2];
    expect(raised).toMatchObject({ before: { low: 400e9, high: 410e9, mid: 405e9 }, now: { low: 410e9, high: 420e9, mid: 415e9 }, quote: "We now expect revenue of $410 billion to $420 billion", kind: "FY", fy: 2026 });
    expect(market.changes[5].quote).toBe("revenue of $400 billion to $410 billion");
    // an update without words in the company file has none here
    expect(market.changes[0].quote).toBeNull();
    expect(market.changes[1].quote).toBeNull();
  });

  it("keeps each company's record where four periods can be compared, and the habit of all companies over three years", () => {
    const market = buildDeskGuidanceMarket({
      standard: "v-test", builtAt: "",
      companies: [
        { guidance: guidance(5, "BEAT", [compared("2026-09-30", 0.04), compared("2026-06-30", 0.02), compared("2026-03-31", -0.01), compared("2025-12-31", 0.03), compared("2021-12-31", 0.5)]) },
        // three periods only: no record of its own, but they count in the habit
        { guidance: guidance(6, "FEW", [compared("2026-09-30", -0.02, "eps"), compared("2026-06-30", -0.04, "eps"), compared("2026-03-31", 0.06, "eps")]) },
      ],
    })!;
    // five periods, four above; the median of 0.5, 0.04, 0.03, 0.02, -0.01
    expect(market.records).toEqual([{ cik: 5, ticker: "BEAT", metric: "revenue", compared: 5, above: 4, median: 0.03, byKind: { Q: { compared: 5, above: 4, median: 0.03 } } }]);
    // the period of 2021 is older than three years: four revenue periods, three above
    expect(market.habit).toEqual({ revenue: { compared: 4, above: 3, median: 0.025 }, eps: { compared: 3, above: 1, median: -0.02 } });
    expect(market.misses).toEqual({ revenue: [[5, 0.04, "Q"], [5, 0.02, "Q"], [5, -0.01, "Q"], [5, 0.03, "Q"]], eps: [[6, -0.02, "Q"], [6, -0.04, "Q"], [6, 0.06, "Q"]] });
    expect(guidanceHabitOf([...market.misses!.revenue, ...market.misses!.eps].map(([, miss]) => miss))).toEqual({ compared: 7, above: 4, median: 0.02 });
    expect(buildDeskGuidanceMarket({ standard: "v-test", builtAt: "", companies: [{ guidance: guidance(7, "NONE", []) }] })).toBeNull();
  });

  it("reads each record on quarters and fiscal years apart, a kind with fewer than four periods left out", () => {
    const year = (end: string, miss: number) => ({ ...compared(end, miss), kind: "FY" as const });
    const market = buildDeskGuidanceMarket({
      standard: "v-test", builtAt: "",
      companies: [{ guidance: guidance(5, "MIXD", [
        compared("2026-09-30", 0.04), compared("2026-06-30", 0.02), compared("2026-03-31", 0.01), compared("2025-12-31", 0.03),
        year("2025-12-31", -0.02), year("2024-12-31", 0.01), year("2023-12-31", -0.03),
      ]) }],
    })!;
    // seven periods in all; the three fiscal years are too few for a record of their own
    expect(market.records).toEqual([{ cik: 5, ticker: "MIXD", metric: "revenue", compared: 7, above: 5, median: 0.01, byKind: { Q: { compared: 4, above: 4, median: 0.025 } } }]);
    // the differences behind the habit keep their kind
    expect(market.misses!.revenue.filter(([, , kind]) => kind === "FY")).toEqual([[5, -0.02, "FY"], [5, 0.01, "FY"], [5, -0.03, "FY"]]);
  });

  it("measures a change of a margin, a rate or growth in points, and keeps those measures out of the record", () => {
    const market = buildDeskGuidanceMarket({
      standard: "v-test", builtAt: "",
      companies: [{
        guidance: guidance(5, "MRGN", [
          period({ metric: "gross_margin", basis: "non_gaap", note: "not_compared", updates: [update("2026-07-30", 0.45, 0.46, 0.455), update("2026-10-30", 0.46, 0.47, 0.465)] }),
          period({ metric: "capex", note: "not_compared", updates: [update("2026-07-30", null, null, 2e9), update("2026-10-30", null, null, 2.5e9)] }),
        ]),
      }],
    })!;
    expect(market.changes.filter((change) => change.what !== "first").map((change) => [change.metric, change.what, change.change])).toEqual([["capex", "raised", 0.25], ["gross_margin", "raised", 0.01]]);
    expect(market.records).toEqual([]);
    expect(market.habit.revenue.compared).toBe(0);
  });

  it("says where the release itself names the earlier figures, and measures from them where they are not the ones held", () => {
    const eps = { metric: "eps" as const, basis: "non_gaap" as const };
    const market = buildDeskGuidanceMarket({
      standard: "v-test", builtAt: "",
      companies: [{
        guidance: guidance(5, "NAMD", [
          // the release's earlier figures are the ones held
          period({ ...eps, periodEnd: "2026-12-31", updates: [update("2026-07-30", 1.21, 1.25, 1.23), { ...update("2026-10-30", 1.26, 1.3, 1.28), earlier: { low: 1.21, high: 1.25, mid: 1.23, read: true } }] }),
          // they are others: a release in between was not read
          period({ ...eps, periodEnd: "2026-09-30", kind: "Q", updates: [update("2026-07-30", 2.1, 2.3, 2.2), { ...update("2026-10-30", 0.6, 0.65, 0.625), earlier: { low: 0.82, high: 0.88, mid: 0.85, read: false } }] }),
          // nothing named
          period({ periodEnd: "2026-12-31", updates: [update("2026-07-30", 400, 410, 405), update("2026-10-30", 410, 420, 415)] }),
        ]),
      }],
    })!;
    const later = market.changes.filter((change) => change.issued === "2026-10-30");
    expect(later.map((change) => [change.metric, change.kind, change.named ?? null, change.before?.mid, change.change, change.held ?? null])).toEqual([
      ["eps", "FY", "same", 1.23, 0.0407, null],
      ["revenue", "FY", null, 405, 0.0247, null],
      ["eps", "Q", "other", 0.85, -0.2647, { low: 2.1, high: 2.3, mid: 2.2 }],
    ]);
  });

  it("carries the split the earlier figures were restated for", () => {
    const market = buildDeskGuidanceMarket({
      standard: "v-test", builtAt: "",
      companies: [{
        guidance: guidance(5, "SPLT", [period({
          metric: "eps", basis: "non_gaap",
          updates: [{ ...update("2026-06-04", 1.22, 1.24, 1.23), asStated: { low: 4.88, high: 4.96, mid: 4.92 }, splitRatio: 4 }, update("2026-08-28", 1.25, 1.26, 1.255)],
        })]),
      }],
    })!;
    expect(market.changes.map((change) => [change.issued, change.what, change.change, change.splitRatio ?? null])).toEqual([["2026-08-28", "raised", 0.0203, 4], ["2026-06-04", "first", null, null]]);
  });
});

describe("the newest release the standard read of each company", () => {
  // Campbell's repeated its year's figures before the open on 9 December 2026; Broadcom reported after the close the
  // same day; an 8-K the reader found not to be an earnings release came later.
  const releases = [
    { cik: 16732, accessionNo: "0000016732-26-000020", acceptedEt: "2026-09-03T07:17:14", availableFrom: "2026-09-03", status: "earnings release" },
    { cik: 16732, accessionNo: "0000016732-26-000040", acceptedEt: "2026-12-09T07:17:30", availableFrom: "2026-12-09", status: "earnings release" },
    { cik: 1730168, accessionNo: "0001730168-26-000089", acceptedEt: "2026-12-09T16:17:56", availableFrom: null, status: "earnings release" },
    { cik: 1730168, accessionNo: "0001730168-26-000090", acceptedEt: "2026-12-10T08:00:00", availableFrom: "2026-12-10", status: "not an earnings release" },
  ];

  it("takes each company's newest dated earnings release; one not dated yet counts as not read", () => {
    expect(guidanceReadOf(releases, new Set(["16732|0000016732-26-000040"]))).toEqual([[16732, "2026-12-09", 1]]);
    const dated = releases.map((release) => (release.availableFrom ? release : { ...release, availableFrom: "2026-12-10" }));
    expect(guidanceReadOf(dated, new Set(["16732|0000016732-26-000040", "1730168|0001730168-26-000089"]))).toEqual([[16732, "2026-12-09", 1], [1730168, "2026-12-10", 1]]);
  });

  it("is carried by the market file as given", () => {
    const market = buildDeskGuidanceMarket({
      standard: "v-test", builtAt: "", read: [[16732, "2026-12-09", 1]],
      companies: [{ guidance: guidance(16732, "CPB", [period({ updates: [update("2026-09-03", 1.65, 1.8, 1.725)] })]) }],
    })!;
    expect(market.read).toEqual([[16732, "2026-12-09", 1]]);
    expect(buildDeskGuidanceMarket({ standard: "v-test", builtAt: "", companies: [{ guidance: guidance(16732, "CPB", [period({ updates: [update("2026-09-03", 1.65, 1.8, 1.725)] })]) }] })!.read).toBeUndefined();
  });
});
