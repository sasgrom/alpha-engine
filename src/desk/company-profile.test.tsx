import { describe, expect, it } from "vitest";
import { DESK_PROFILE_FLAGS } from "@contracts/desk-company";
import {
  flagMissingText, flagRuleText, flagState, flagTestDetail, flagTestText, flagTestVerdict, flagValueText, historyTitle, inSentence, ordinal, qualityValueText,
  raisedCount, rankText, testPeriod, tiltTestText,
} from "./company-profile";
import { COMPANY_PROFILES } from "./company-profile-fixture";

const row = (cik: number) => COMPANY_PROFILES.companies.find((company) => company.cik === cik)!;
const [APPLE, NVIDIA, MICROSOFT, BANK] = [320193, 1045810, 789019, 36966].map(row);
const tests = COMPANY_PROFILES.tests;

describe("the words of a company's red flags and quality profile", () => {
  it("prints each reading in its own unit: a score, a change of the share count, a growth, a volatility", () => {
    expect(flagValueText("mscore", -2.5158)).toBe("−2.52");
    // the share count's log change -0.016448 is a fall of 1.63%
    expect(flagValueText("issuance", -0.016448)).toBe("−1.6%");
    expect(flagValueText("issuance", 0.0611)).toBe("+6.3%");
    expect(flagValueText("assetGrowth", 1.2756)).toBe("+127.6%");
    expect(flagValueText("vol", 0.5285)).toBe("52.8%");
    expect(flagValueText("dnoa", null)).toBe("—");
    expect(qualityValueText("cbop", 0.5373)).toBe("53.7%");
    expect(qualityValueText("nsi", -0.008265)).toBe("−0.8%");
    expect(qualityValueText("dnoa", 1.3365)).toBe("+133.7%");
    expect(qualityValueText("ebitdaEv", 0.05997)).toBe("6.0%");
    expect(rankText(0.9441)).toBe("94");
    expect(rankText(0.0124)).toBe("1");
  });

  it("states when a sign is raised: the score's fixed line, or the tenth's count and where it starts", () => {
    expect(flagRuleText("mscore", COMPANY_PROFILES)).toBe("raised above −1.78");
    expect(flagRuleText("issuance", COMPANY_PROFILES)).toBe("raised in the highest tenth of 1,122 companies, from +5.0%");
    expect(flagRuleText("vol", COMPANY_PROFILES)).toBe("raised in the highest tenth of 1,125 companies, from 72.2%");
    expect(flagRuleText("vol", { mFlag: -1.78, cuts: { ...COMPANY_PROFILES.cuts, vol: { read: 12, flagged: 0, cut: null } } })).toBe("raised in the highest tenth of 12 companies");
  });

  it("counts the signs raised among the signs read, and says why a sign has no reading", () => {
    expect(DESK_PROFILE_FLAGS.map((flag) => flagState(NVIDIA, flag))).toEqual(["raised", "raised", "clear", "raised", "clear"]);
    expect(raisedCount(NVIDIA, DESK_PROFILE_FLAGS)).toEqual({ raised: 3, read: 5 });
    expect(raisedCount(APPLE, DESK_PROFILE_FLAGS)).toEqual({ raised: 0, read: 5 });
    expect(raisedCount(BANK, DESK_PROFILE_FLAGS)).toEqual({ raised: 1, read: 2 });
    expect(raisedCount(MICROSOFT, DESK_PROFILE_FLAGS)).toEqual({ raised: 0, read: 3 });
    expect(flagMissingText(BANK, "mscore")).toBe("not read for companies of the Financials and Real Estate sectors");
    expect(flagMissingText(BANK, "assetGrowth")).toBe("not read for companies of the Financials and Real Estate sectors");
    // the score needs all eight indices: the one the filed lines do not give is named
    expect(flagMissingText(MICROSOFT, "mscore")).toBe("no score: the filed lines do not give depreciation rate");
    expect(flagMissingText(MICROSOFT, "vol")).toBe("under 200 sessions of prices");
    expect(flagMissingText({ ...MICROSOFT, mParts: null }, "mscore")).toBe("the filed statements do not give it");
    expect(flagMissingText(MICROSOFT, "dnoa")).toBe("the filed statements do not give it");
  });

  it("gives a sign's test in points a year for each index, with the verdict of the rule written before the run", () => {
    expect(flagTestText(tests.flags.assetGrowth)).toBe("S&P 500 +0.41 · Russell 1000 +0.27 points a year");
    expect(flagTestText(tests.flags.vol)).toBe("S&P 500 −1.62 · Russell 1000 −1.10 points a year");
    expect(flagTestText(tests.flags.dnoa)).toBe("S&P 500 −0.20 · Russell 1000 −0.01 points a year");
    // in the table the column names the unit
    expect(flagTestText(tests.flags.dnoa, false)).toBe("S&P 500 −0.20 · Russell 1000 −0.01");
    // paid in one index only: not confirmed
    expect(flagTestVerdict(tests.flags.assetGrowth)).toBe("not confirmed: paid in the S&P 500 only");
    expect(flagTestVerdict(tests.flags.vol)).toBe("no use shown");
    expect(flagTestVerdict(tests.flags.assetGrowth.map((test) => ({ ...test, pays: true })))).toBe("paid in both");
    expect(flagTestVerdict([])).toBe("no use shown");
    expect(flagTestDetail(tests.flags.assetGrowth[0])).toBe(
      "S&P 500: without the flagged members 15.41% a year against 14.96% for the index (t 0.30); 5% of 200 random exclusions of the same count per sector ended at or above it; "
      + "the flagged members alone 12.7% a year against 15.9% for the members read; on average 34 of 339 flagged, 15.4% of the index's weight.",
    );
    expect(testPeriod("2019-11", "2026-12-04")).toBe("November 2019 to December 2026");
  });

  it("gives the quality tilt's result for each way of holding it", () => {
    expect(tiltTestText(tests.tilt, "half")).toBe("−1.81 points a year against the S&P 500 (92% of random choices did as well or better) and −1.61 points a year against the Russell 1000 (88% of random choices did as well or better)");
    expect(tiltTestText(tests.tilt, "band")).toBe("−1.96 points a year against the S&P 500 (73% of random choices did as well or better) and −1.35 points a year against the Russell 1000 (58% of random choices did as well or better)");
  });

  it("writes places, labels inside a sentence and a history mark's title", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 28, 101, 111, 112].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "28th", "101st", "111th", "112th"]);
    expect(inSentence("Cash-based operating profitability")).toBe("cash-based operating profitability");
    expect(inSentence("EBITDA over enterprise value")).toBe("EBITDA over enterprise value");
    expect(historyTitle("2023-02-17", "raised")).toBe("Feb 17, 2023: raised");
    expect(historyTitle("2023-02-17", "none")).toBe("Feb 17, 2023: not read");
  });
});
