import { describe, expect, it } from "vitest";
import { equityIssueNumber, filedTitles, issuerFormerName, findSuccessors, isShareClassTitle, listedClassRecord, nearestSplitProduct, positionBasis, standardPriceHistory, yahooSplitOnlyCloses, type CompanyHistory, type SecurityHistory } from "./fund-books-matching";

const ids = (count: number, start = 1) => new Set(Array.from({ length: count }, (_, index) => start + index));
const periods = ["2025-12-31", "2026-03-31"];

function company(cusip: string, company: number, before: Set<number>, after: Set<number>, close: number, factors = [1, 1]): CompanyHistory {
  return { cusip, company, holders: [before, after], prices: [close, close], factors };
}

function security(cusip: string, holders: Set<number>, price: number): SecurityHistory {
  return { cusip, holders: [new Set(), holders], prices: [null, price] };
}

describe("successor CUSIPs", () => {
  it("matches a consolidation with a new CUSIP under the same issuer prefix", () => {
    const amcor = company("G0250X107", 1748790, ids(6), ids(2, 9), 43.35);
    const result = findSuccessors([security("G0250X149", new Set([...ids(6), 9, 10]), 43.35)], [amcor]);
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0]).toMatchObject({ cusip: "G0250X149", predecessor: "G0250X107", company: 1748790, t0: 1, overlap: 0.75, predecessorOverlap: 1, priceRatio: 1, factors: [1, 1] });
    expect(result.ambiguous).toEqual([]);
  });

  it("matches a new issuer prefix with holder overlap and the company's own price basis", () => {
    const carnival = company("143658300", 815097, ids(7), ids(3, 8), 23.5);
    const result = findSuccessors([security("G2004J103", new Set([...ids(7), 18]), 23.5)], [carnival]);
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0]).toMatchObject({ cusip: "G2004J103", predecessor: "143658300", company: 815097, t0: 1, overlap: 0.875, predecessorOverlap: 1, priceRatio: 1 });
  });

  it("rejects a new security with the same funds whose price does not fit", () => {
    const amcor = company("G0250X107", 1748790, ids(8), ids(2, 9), 43.35);
    const result = findSuccessors([security("G99999999", ids(8), 86.7)], [amcor]);
    expect(result.matches).toEqual([]);
    expect(result.ambiguous).toEqual([]);
  });

  it("lists an ambiguous successor instead of choosing a company", () => {
    const amcor = company("G0250X107", 1748790, ids(8), ids(2, 9), 43.35);
    const decoy = company("G99999990", 999999, ids(8), ids(2, 9), 43.35);
    const result = findSuccessors([security("G0250X149", ids(8), 43.35)], [amcor, decoy]);
    expect(result.matches).toEqual([]);
    expect(result.ambiguous).toHaveLength(1);
    expect(result.ambiguous[0].candidates).toHaveLength(2);
  });

  it("uses the evidenced transition when a few funds adopted the new CUSIP early", () => {
    const predecessor = { cusip: "143658300", company: 815097, holders: [ids(10), ids(10), new Set([11])], prices: [23.5, 25.88, 28.57], factors: [1, 1, 1] };
    const successor = { cusip: "G2004J103", holders: [new Set<number>(), ids(3), ids(10)], prices: [null, 25.88, 28.57] };
    const result = findSuccessors([successor], [predecessor]);
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0]).toMatchObject({ firstQualifiedQuarter: 1, t0: 2, overlap: 1, predecessorOverlap: 1, priceRatio: 1 });
  });

  it("matches the same share under a new CUSIP by the predecessor's own filed price when the closes stand on another basis", () => {
    // Qiagen's synthetic share repurchase: the closes are on a later basis (x0.949), the funds still filing the old CUSIP
    // price it like the new one
    const qiagen = { ...company("N72482123", 1015820, ids(8), ids(2, 9), 41.0), predecessorPrices: [43.2, 43.2] };
    const result = findSuccessors([security("N72482206", ids(8), 43.2)], [qiagen]);
    expect(result.matches).toHaveLength(1);
    expect(result.matches[0]).toMatchObject({ cusip: "N72482206", predecessor: "N72482123", company: 1015820, factors: [1, 1] });
    // without the predecessor's own price the closes' basis does not fit
    expect(findSuccessors([security("N72482206", ids(8), 43.2)], [company("N72482123", 1015820, ids(8), ids(2, 9), 41.0)]).matches).toEqual([]);
    // and a predecessor price 5% away does not count as the same share
    expect(findSuccessors([security("N72482206", ids(8), 43.2)], [{ ...qiagen, predecessorPrices: [41.1, 41.1] }]).matches).toEqual([]);
  });

  it("rejects incidental holders of an unrelated security at the same price", () => {
    const predecessor = { cusip: "143658300", company: 815097, holders: [ids(100), new Set([101])], prices: [25.88, 28.57], factors: [1, 1] };
    const result = findSuccessors([security("23306X795", ids(3), 28.57)], [predecessor]);
    expect(result).toEqual({ matches: [], ambiguous: [] });
  });

  it("requires most of the predecessor's holders, not a coincident price and partial overlap", () => {
    const amcor = company("G0250X107", 1748790, ids(165), ids(7, 201), 43.35);
    const qiagen = security("N72482156", new Set([...ids(101), ...ids(31, 201)]), 43.78);
    const result = findSuccessors([qiagen], [amcor]);
    expect(result).toEqual({ matches: [], ambiguous: [] });
  });
});

describe("company-specific split factors", () => {
  it("chooses only a candidate from the company's own history", () => {
    expect(nearestSplitProduct(1.65, [1])).toBeNull();
    expect(nearestSplitProduct(1.65, [1, 1.5, 4])?.ratio).toBe(1.5);
    expect(positionBasis(100, 900, 100, 1, 10, [1, 10])).toMatchObject({ factor: 1, ratio: 0.9, matched: true });
    expect(positionBasis(100, 10000, 100, 1, 10, [1, 10])).toMatchObject({ factor: 10, ratio: 10, matched: true });
  });

  it("keeps the period factor and flags a price that fits no candidate", () => {
    expect(positionBasis(100, 16500, 100, 1, 1, [1])).toMatchObject({ factor: 1, ratio: 1.65, matched: false });
    expect(positionBasis(100, 16500, 100, 1, 10, [1])).toMatchObject({ factor: 10, ratio: 16.5, matched: false });
  });

  it("keeps raw and cross-filing-normalized valuations on their own share bases", () => {
    expect(positionBasis(155024, 29576255, 763.14, 1, 4, [1, 4]).factor).toBe(1);
    expect(positionBasis(155024 / 4, 29576255, 763.14, 1, 4, [1, 4]).factor).toBe(4);
  });

  it("uses the standard split index before and after a consolidation", () => {
    const csv = [
      "date,open,high,low,close,volume,source,dividend,split,distribution,splitIndex,trIndex",
      "2025-12-31,8.38,8.395,8.33,8.34,8688215,schwab,,,,1.0,1.00938524",
      "2026-03-31,38.64,39.775,38.135,39.75,7471106,schwab,,,,0.2,0.9749945",
      "2026-06-30,43.12,43.82,42.75,43.35,3907081,schwab,,,,0.2,1.08090461",
    ].join("\n");
    const history = standardPriceHistory(csv, periods)!;
    expect(history.map(row => row.periodFactor)).toEqual([0.2, 1]);
    expect(history.map(row => row.close)).toEqual([8.34, 39.75]);
    expect(history.map(row => row.candidates)).toEqual([[0.2, 1], [1]]);
    expect(positionBasis(110626, 4795637, 43.35, 1, history[1].periodFactor, history[1].candidates).factor).toBe(1);
  });
});

describe("Yahoo's closes on today's split basis", () => {
  const at = (day: string) => Date.parse(`${day}T13:30:00Z`) / 1000;
  const chart = (days: string[], closes: Array<number | null>, splits: Array<[string, number, number]>) => ({
    chart: {
      result: [{
        timestamp: days.map(at),
        indicators: { quote: [{ close: closes }] },
        events: { splits: Object.fromEntries(splits.map(([day, numerator, denominator]) => [String(at(day)), { date: at(day), numerator, denominator }])) },
      }],
    },
  });

  it("undoes a distribution Yahoo lists among its splits and keeps a true split taken out", () => {
    // Corteva's 2026 separation, listed as 6665 for 1000: the September close stood at 77.65 as traded
    const closes = yahooSplitOnlyCloses(chart(["2026-06-30", "2026-09-30", "2026-10-01"], [12.7, 11.65, 11.7], [["2026-10-01", 6665, 1000]]), ["2026-06-30", "2026-09-30", "2026-12-31"]);
    expect(closes?.[0]).toBeCloseTo(84.6455, 6);
    expect(closes?.[1]).toBeCloseTo(77.64725, 6);
    expect(closes?.[2]).toBeNull();
    // a 2-for-1 split stays taken out: the filed price before it is twice the close on today's basis
    expect(yahooSplitOnlyCloses(chart(["2026-03-31", "2026-06-30"], [50, 51], [["2026-05-01", 2, 1]]), ["2026-03-31", "2026-06-30"])).toEqual([50, 51]);
  });

  it("takes the latest close within ten days of the quarter end and returns nothing without one", () => {
    expect(yahooSplitOnlyCloses(chart(["2026-03-23", "2026-06-15"], [10, null], []), ["2026-03-31", "2026-06-30"])).toEqual([10, null]);
    expect(yahooSplitOnlyCloses(chart(["2026-03-10"], [10], []), ["2026-03-31"])).toBeNull();
    expect(yahooSplitOnlyCloses({ chart: { result: null } }, ["2026-03-31"])).toBeNull();
  });
});

describe("another listed class of the same issuer", () => {
  it("reads share-class titles and refuses notes, preferred shares, warrants and convertibles", () => {
    for (const title of ["CL A", "COM SER N", "CL A SPL", "SHS CL C", "COM", "ORD SHARES", "Class B Common Stock", "COM LBTY ONE S C"]) expect(isShareClassTitle(title)).toBe(true);
    for (const title of ["6.25 CON SER D", "SERIES A PERP PF", "*W EXP 06/30/205", "CORP CV", "CONB", "SPONSORED ADR", "NOTE 1.000% 6/1", "UNIT 99/99/9999"]) expect(isShareClassTitle(title)).toBe(false);
    expect(equityIssueNumber("422806208")).toBe(true);
    expect(equityIssueNumber("67066GAC8")).toBe(false);
  });

  it("finds the title each wanted CUSIP is filed under, with or without a namespace", () => {
    const xml = `<informationTable><ns1:infoTable><ns1:nameOfIssuer>HEICO CORP NEW</ns1:nameOfIssuer><ns1:titleOfClass>CL A</ns1:titleOfClass><ns1:cusip>422806208</ns1:cusip></ns1:infoTable>`
      + `<ns1:infoTable><ns1:titleOfClass>COM</ns1:titleOfClass><ns1:cusip>422806109</ns1:cusip></ns1:infoTable>`
      + `<infoTable><titleOfClass>BROWN FORMAN CL A &amp; B</titleOfClass><cusip>115637100</cusip></infoTable></informationTable>`;
    expect([...filedTitles(xml, new Set(["422806208", "115637100"]))]).toEqual([["422806208", { title: "CL A", issuer: "HEICO CORP NEW" }], ["115637100", { title: "BROWN FORMAN CL A & B", issuer: "" }]]);
  });

  it("knows an older security by a former name of the company, abbreviations counting, and not by another company's", () => {
    expect(issuerFormerName("CENTENNIAL RESOURCE DEV INC", ["Centennial Resource Development, Inc.", "Silver Run Acquisition Corp"])).toBe(true);
    expect(issuerFormerName("JDS UNIPHASE CORP", ["JDS UNIPHASE CORP /CA/", "UNIPHASE CORP /CA/"])).toBe(true);
    expect(issuerFormerName("SPRINGLEAF HLDGS INC", ["Springleaf Holdings, Inc."])).toBe(true);
    expect(issuerFormerName("OASIS PETE INC NEW", ["Oasis Petroleum Inc."])).toBe(true);
    expect(issuerFormerName("DOWDUPONT INC", ["DowDuPont Inc."])).toBe(true);
    // Legacy Healthcare Realty is not a former name of the continuing company (Healthcare Trust of America)
    expect(issuerFormerName("HEALTHCARE RLTY TR", ["HEALTHCARE TRUST OF AMERICA, INC.", "Grubb & Ellis Healthcare REIT, Inc."])).toBe(false);
    expect(issuerFormerName("COMPUTER SCIENCES CORP", ["Everett SpinCo, Inc."])).toBe(false);
    expect(issuerFormerName("HOWARD HUGHES CORP", [])).toBe(false);
    // one word against two never agrees
    expect(issuerFormerName("APPLE INC", ["Applied Materials Inc"])).toBe(false);
  });

  it("takes a class at a steady discount that moves with the main security and refuses a tracking stock or a fixed ratio far away", () => {
    // HEICO's class A at about 0.78-0.82 of its common
    const main = [100, 110, 120, 115, 130, 140, null, 150];
    const classA = [78, 87, 96, 92, 105, 113, 118, 121];
    expect(listedClassRecord(classA, main)).toMatchObject({ periods: 7, pairs: 6, together: 6 });
    // a tracking stock of another group: its own moves
    expect(listedClassRecord([50, 70, 52, 60, 45, 80, 60, 50], main)).toBeNull();
    // Berkshire's class A: 1,500 times the class B price
    expect(listedClassRecord(main.map((price) => (price === null ? null : price * 1500)), main)).toBeNull();
    // too few quarters
    expect(listedClassRecord([78, 87, 96, null, null, null, null, null], main)).toBeNull();
    // a premium that drifts by up to 10% a quarter (HEICO's class A from 0.79 to 0.73)
    expect(listedClassRecord([79, 80.6, 88.8, 84.2, 102.7, 110.6, 118, 129], main)).toMatchObject({ periods: 7, pairs: 6, together: 6 });
    // one event quarter outside the band (Under Armour's class A with the class C share still attached) ...
    const full = [100, 110, 120, 115, 130, 140, 145, 150];
    expect(listedClassRecord([203, 112, 121, 117, 131, 142, 147, 151], full)).toMatchObject({ periods: 8, pairs: 7, together: 6, highest: 2.03 });
    // ... but not two
    expect(listedClassRecord([203, 225, 121, 117, 131, 142, 147, 151], full)).toBeNull();
  });
});
