/**
 * The company page's red flags and quality profile (desk.companyProfile): labels, formats and the sentences that state
 * what the lab's tests of these readings found. The readings and the tests come from the desk file; nothing here
 * computes a reading.
 */
import { DESK_MSCORE_PARTS, DESK_PROFILE_FLAGS, type DeskCompanyProfile, type DeskMscorePart, type DeskProfileFlag, type DeskProfileFlagTest, type DeskProfileRow, type DeskProfileTiltTest, type DeskProfileUniverse, type DeskQualityPart } from "@contracts/desk-company";
import { fmtDate, fmtNum, fmtPct } from "./format";

export const FLAG_LABEL: Record<DeskProfileFlag, string> = {
  mscore: "Earnings manipulation score",
  dnoa: "Growth in net operating assets",
  issuance: "Net share issuance",
  assetGrowth: "Asset growth",
  vol: "Volatility",
};

/** What is read, and the study the flag comes from. */
export const FLAG_ABOUT: Record<DeskProfileFlag, string> = {
  mscore: "Beneish's M-score: eight year-on-year indices of receivables, margin, asset quality, sales growth, depreciation, overhead, accruals and leverage in one figure (Beneish 1999; Beneish, Lee and Nichols 2013).",
  dnoa: "The year's change in net operating assets (debt plus equity less cash and short-term investments) over total assets a year before (Hirshleifer, Hou, Teoh and Zhang 2004).",
  issuance: "The change in the share count over a year, splits taken out (Pontiff and Woodgate 2008).",
  assetGrowth: "Total assets against a year before (Cooper, Gulen and Schill 2008).",
  vol: "Yearly volatility of the daily total returns of the last 252 sessions (Baker, Bradley and Wurgler 2011).",
};

export const MSCORE_PART_LABEL: Record<DeskMscorePart, string> = {
  dsri: "receivables to sales", gmi: "gross margin", aqi: "asset quality", sgi: "sales growth",
  depi: "depreciation rate", sgai: "overhead to sales", tata: "accruals to assets", lvgi: "leverage",
};

export const QUALITY_LABEL: Record<DeskQualityPart, string> = {
  cbop: "Cash-based operating profitability",
  nsi: "Net share issuance",
  dnoa: "Growth in net operating assets",
  ebitdaEv: "EBITDA over enterprise value",
  vol: "Volatility",
};

export const QUALITY_ABOUT: Record<DeskQualityPart, string> = {
  cbop: "Operating income before depreciation and research spending, less the year's build-up of receivables and inventory net of payables and deferred revenue, over total assets (Ball, Gerakos, Linnainmaa and Nikolaev 2016). Higher is better.",
  nsi: "The change in the share count over a year, splits taken out. Lower is better.",
  dnoa: "The year's change in net operating assets over total assets a year before. Lower is better.",
  ebitdaEv: "Operating income plus depreciation and amortization over market value plus debt less cash and short-term investments (Gray and Vogel 2012). Higher is better.",
  vol: "Yearly volatility of the daily total returns of the last 252 sessions. Lower is better.",
};

const UNIVERSE_LABEL: Record<DeskProfileUniverse, string> = { sp500: "S&P 500", r1000: "Russell 1000" };

/** A log change of the share count as a plain percentage change. */
function shareChange(value: number): number {
  return Math.exp(value) - 1;
}

export function flagValueText(flag: DeskProfileFlag, value: number | null): string {
  if (value === null) return "—";
  if (flag === "mscore") return fmtNum(value, 2);
  if (flag === "issuance") return fmtPct(shareChange(value), 1);
  return fmtPct(value, 1, flag !== "vol");
}

/** "raised above −1.78" or "raised in the highest tenth of 882 companies, from +21.5%". */
export function flagRuleText(flag: DeskProfileFlag, profile: Pick<DeskCompanyProfile, "mFlag" | "cuts">): string {
  if (flag === "mscore") return `raised above ${fmtNum(profile.mFlag, 2)}`;
  const cut = profile.cuts[flag];
  return `raised in the highest tenth of ${fmtNum(cut.read, 0)} companies${cut.cut === null ? "" : `, from ${flagValueText(flag, cut.cut)}`}`;
}

export type FlagState = "raised" | "clear" | "none";

export function flagState(row: DeskProfileRow, flag: DeskProfileFlag): FlagState {
  const reading = row.flags[flag];
  return reading.flagged === null ? "none" : reading.flagged ? "raised" : "clear";
}

/** Why a flag has no reading. */
export function flagMissingText(row: DeskProfileRow, flag: DeskProfileFlag): string {
  if (row.financial && flag !== "issuance" && flag !== "vol") return "not read for companies of the Financials and Real Estate sectors";
  if (flag === "mscore" && row.mParts) {
    const missing = DESK_MSCORE_PARTS.filter((part) => row.mParts?.[part] === null || row.mParts?.[part] === undefined).map((part) => MSCORE_PART_LABEL[part]);
    if (missing.length) return `no score: the filed lines do not give ${missing.join(", ")}`;
  }
  return flag === "vol" ? "under 200 sessions of prices" : "the filed statements do not give it";
}

export function raisedCount(row: DeskProfileRow, flags: readonly DeskProfileFlag[]): { raised: number; read: number } {
  const states = flags.map((flag) => flagState(row, flag));
  return { raised: states.filter((state) => state === "raised").length, read: states.filter((state) => state !== "none").length };
}

/** "+0.41" points a year; the sign is always shown. */
function points(value: number): string {
  return fmtNum(value * 100, 2).replace(/^(?=\d)/, value * 100 >= 0.005 ? "+" : "");
}

/** One flag's test in a few words: "S&P 500 +0.41 · Russell 1000 +0.06 points a year"; the table's column names the unit. */
export function flagTestText(tests: DeskProfileFlagTest[], unit = true): string {
  return `${tests.map((test) => `${UNIVERSE_LABEL[test.universe]} ${points(test.excessPerYear)}`).join(" · ")}${unit ? " points a year" : ""}`;
}

/** The test's verdict by the rule written before the run: it must pay in both indexes. */
export function flagTestVerdict(tests: DeskProfileFlagTest[]): string {
  const paid = tests.filter((test) => test.pays);
  if (tests.length > 0 && paid.length === tests.length) return "paid in both";
  if (paid.length) return `not confirmed: paid in the ${paid.map((test) => UNIVERSE_LABEL[test.universe]).join(" and ")} only`;
  return "no use shown";
}

/** The full sentence behind the short text, for the cell's title. */
export function flagTestDetail(test: DeskProfileFlagTest): string {
  return `${UNIVERSE_LABEL[test.universe]}: without the flagged members ${fmtPct(test.cagr, 2, false)} a year against ${fmtPct(test.indexCagr, 2, false)} for the index (t ${fmtNum(test.t, 2)}); `
    + `${fmtPct(test.controlShare, 0, false)} of ${fmtNum(test.controls, 0)} random exclusions of the same count per sector ended at or above it; `
    + `the flagged members alone ${fmtPct(test.flaggedCagr, 1, false)} a year against ${fmtPct(test.readCagr, 1, false)} for the members read; `
    + `on average ${fmtNum(test.meanFlagged, 0)} of ${fmtNum(test.meanRead, 0)} flagged, ${fmtPct(test.meanWeightLeftOut, 1, false)} of the index's weight.`;
}

export function testPeriod(from: string, to: string): string {
  const start = new Date(`${from}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const end = new Date(`${to}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  return `${start} to ${end}`;
}

/** The quality tilt's result in one sentence per account kind. */
export function tiltTestText(tests: DeskProfileTiltTest[], account: "band" | "half"): string {
  return tests.filter((test) => test.account === account)
    .map((test) => `${points(test.excessPerYear)} points a year against the ${UNIVERSE_LABEL[test.universe]} (${fmtPct(test.controlShare, 0, false)} of random choices did as well or better)`)
    .join(" and ");
}

type TestedProfile = Pick<DeskCompanyProfile, "tests" | "asOf">;

/** How the signs were tested and what the rule written before the run found: the card's note and the method library's. */
export function flagsTestNote(profile: TestedProfile): string {
  const tests = profile.tests;
  const paid = DESK_PROFILE_FLAGS.filter((flag) => tests.flags[flag].length > 0 && tests.flags[flag].every((test) => test.pays));
  const contrary = DESK_PROFILE_FLAGS.filter((flag) => tests.flags[flag].length > 0 && tests.flags[flag].every((test) => test.flaggedCagr > test.readCagr));
  return `Tested on our data, ${testPeriod(tests.from, tests.flags.mscore[0]?.to ?? profile.asOf)}, in the owner's $10M portfolio rule: each index without the members a sign `
    + "flags, against 200 random exclusions of the same count per sector. By the rule written before the run a sign has to pay in both "
    + `indexes; ${paid.length ? `${paid.map((flag) => inSentence(FLAG_LABEL[flag])).join(" and ")} did` : "none did"}.`
    + (contrary.length ? ` In these years the companies flagged by ${contrary.map((flag) => inSentence(FLAG_LABEL[flag])).join(" and by ")} returned more than the companies read, in both indexes.` : "")
    + ` Flagged by two or more statement signs: ${flagTestText(tests.two)}, ${flagTestVerdict(tests.two)}.`;
}

/** How the quality score was tested and what the test found: the card's note and the method library's. */
export function tiltTestNote(profile: TestedProfile): string {
  const tests = profile.tests.tilt;
  return `Tested on our data, ${testPeriod(profile.tests.from, tests[0]?.to ?? profile.asOf)}, in the owner's $10M portfolio rule with every sector kept at its index weight: `
    + `holding each sector's higher-scored half made ${tiltTestText(tests, "half")}; entering in a sector's highest fifth and staying while in its highest two fifths made `
    + `${tiltTestText(tests, "band")}. ${tests.some((test) => test.pays) ? "By the rule written before the run it has to pay in both indexes." : "Neither paid."}`;
}

export function qualityValueText(part: DeskQualityPart, value: number): string {
  if (part === "nsi") return fmtPct(shareChange(value), 1);
  if (part === "dnoa") return fmtPct(value, 1);
  return fmtPct(value, 1, false);
}

/** A rank inside the sector as a whole number out of 100 (100 = best). */
export function rankText(rank: number): string {
  return fmtNum(rank * 100, 0);
}

export function ordinal(value: number): string {
  const tens = value % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ["th", "st", "nd", "rd", "th", "th", "th", "th", "th", "th"][value % 10];
  return `${value}${suffix}`;
}

/** A label inside a sentence: lower case, except a first word written in capitals (EBITDA). */
export function inSentence(label: string): string {
  const first = label.split(" ")[0];
  return first === first.toUpperCase() ? label : label[0].toLowerCase() + label.slice(1);
}

export function historyTitle(day: string, state: FlagState): string {
  return `${fmtDate(day, "medium")}: ${state === "none" ? "not read" : state}`;
}
