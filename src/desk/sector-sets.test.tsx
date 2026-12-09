import { describe, expect, it } from "vitest";
import { DESK_SECTOR_SETS } from "@contracts/desk-company";
import { bankCapital, bankFigures } from "./sector-sets-fixture";
import { DEPOSIT_FUNDED, PROVISION_APART, REVISED_CAPITAL_FROM, SECTOR_SETS, SECTOR_SET_SECTORS, isDepositFunded, sectorLatest, sectorSetOf, sectorSetView, type SectorView } from "./sector-sets";

const row = (view: SectorView, key: string) => view.groups.flatMap((group) => group.rows).find((entry) => entry.key === key)!;
const values = (view: SectorView, key: string) => row(view, key).cells.map((cell) => cell.value);
const whys = (view: SectorView, key: string) => row(view, key).cells.map((cell) => cell.why ?? null);

describe("the bank set over a company's figures", () => {
  const view = sectorSetView(bankFigures());

  it("forms every line of the fiscal year from the filed totals", () => {
    const year = (key: string) => values(view, key)[0];
    expect(view.groups.map((group) => [group.key, group.rows.map((entry) => entry.key)])).toEqual([
      ["earnings", ["netInterest", "noninterestIncome", "noninterestExpense", "provision", "returnOnAssets"]],
      ["returns", ["returnOnEquity", "efficiency"]],
      ["credit", ["netLossRate", "lossCoverage", "allowanceToLoans", "nonaccrualToLoans", "noncurrentToLoans", "allowanceToNonaccrual"]],
      ["funding", ["loansToDeposits", "loansToAssets"]],
      ["capital", ["cet1", "cet1Advanced", "tier1", "total", "leverage", "supplementaryLeverage"]],
    ]);
    // the capital ratios are the FR Y-9C's: without its reports, every cell says so
    expect(whys(view, "cet1")).toEqual(["no FR Y-9C of the company was read", "no FR Y-9C of the company was read"]);
    // earnings over average assets of 950
    expect([year("netInterest"), year("noninterestIncome"), year("noninterestExpense"), year("provision"), year("returnOnAssets")]).toEqual([30 / 950, 20 / 950, 25 / 950, 5 / 950, 100 / 950]);
    // net income over average equity of 95; noninterest expense over the 50 of net interest and noninterest income
    expect([year("returnOnEquity"), year("efficiency")]).toEqual([100 / 95, 0.5]);
    // net losses 8 - 2 = 6 over average loans of 580; pre-tax income 130 plus the provision 5 over the same 6
    expect([year("netLossRate"), year("lossCoverage")]).toEqual([6 / 580, 22.5]);
    expect([year("allowanceToLoans"), year("nonaccrualToLoans"), year("noncurrentToLoans"), year("allowanceToNonaccrual")]).toEqual([12 / 600, 6 / 600, 7 / 600, 2]);
    // loans after the allowance: 600 - 12
    expect([year("loansToDeposits"), year("loansToAssets")]).toEqual([588 / 800, 588 / 1000]);
  });

  it("reads the provision and the loans by their second way where the first is not filed", () => {
    const now = (key: string) => values(view, key)[1];
    // the provision: net interest income 33 less net interest income after the provision 27
    expect([now("provision"), now("lossCoverage")]).toEqual([6 / 1050, (150 + 6) / 6]);
    // loans before the allowance: net loans plus the allowance, at the period's end and on average
    expect([now("allowanceToLoans"), now("nonaccrualToLoans"), now("netLossRate")]).toEqual([13 / 653, 6.5 / 653, 6 / 632.5]);
    expect([now("loansToDeposits"), now("loansToAssets")]).toEqual([640 / 850, 640 / 1100]);
    expect(sectorLatest(view, "returnOnEquity")).toBe(120 / 105);
    expect(sectorLatest(view, "noSuchLine")).toBeNull();
  });

  it("leaves a line empty, with the reason, where the facts do not give one of its figures", () => {
    expect([values(view, "noncurrentToLoans")[1], whys(view, "noncurrentToLoans")[1]]).toEqual([null, "the company's SEC facts give no total of loans 90 days or more past due and still accruing at the period's end"]);
    const bare = sectorSetView(bankFigures({ figures: { provision: [null, null], netInterestAfterProvision: [null, null], recoveries: [null, 9], deposits: [null, 850] }, averages: { assets: [0, 1050], loans: [null, null], netLoans: [null, null] } }));
    expect(whys(bare, "provision")).toEqual(["the company's SEC facts give no provision for credit losses for the period", "the company's SEC facts give no provision for credit losses for the period"]);
    expect(whys(bare, "returnOnAssets")).toEqual(["average assets not above zero", null]);
    expect(whys(bare, "netLossRate")).toEqual(["the company's SEC facts give no total of recoveries for the period", "the company's SEC facts give no total of loans at the period's start and its end"]);
    // recoveries as large as the losses: no coverage figure, and no zero stands in for an absent line
    expect(whys(sectorSetView(bankFigures({ figures: { recoveries: [2, 9] } })), "lossCoverage")).toEqual([null, "net losses not above zero"]);
    expect(whys(bare, "loansToDeposits")).toEqual(["the company's SEC facts give no total deposits at the period's end", null]);
  });

  it("shows no provision where the filed line and the income statement's own subtotal disagree", () => {
    expect(PROVISION_APART).toBe(0.02);
    // the year files a provision of 5; net interest income of 30 less 24.9 after the provision is 5.1, one figure with it
    expect(values(sectorSetView(bankFigures({ figures: { netInterestAfterProvision: [24.9, 27] } })), "provision")[0]).toBe(5 / 950);
    // less 24 it is 6: two provisions, and neither is shown, here or in the coverage that reads it
    const apart = sectorSetView(bankFigures({ figures: { netInterestAfterProvision: [24, 27] } }));
    const why = "the company's SEC facts give two different provisions for the period, the filed line and net interest income less net interest income after the provision";
    expect([values(apart, "provision"), whys(apart, "provision")]).toEqual([[null, 6 / 1050], [why, null]]);
    expect(whys(apart, "lossCoverage")).toEqual([why, null]);
  });

  it("says so where the first report gives a line under two elements that stand apart", () => {
    // the reader leaves such a figure out and lists the period: charge-offs in the fiscal year, nonaccrual loans at the latest quarter's end
    const two = sectorSetView(bankFigures({ figures: { chargeOffs: [null, 9], nonaccrual: [6, null] }, apart: { chargeOffs: [0], nonaccrual: [1] } }));
    expect(whys(two, "netLossRate")).toEqual(["the company's SEC facts give two different figures for the total of loans charged off for the period", null]);
    expect(whys(two, "lossCoverage")[0]).toBe("the company's SEC facts give two different figures for the total of loans charged off for the period");
    expect(whys(two, "nonaccrualToLoans")).toEqual([null, "the company's SEC facts give two different figures for the total of nonaccrual loans at the period's end"]);
    // a period the reader does not list is a figure the facts do not give
    expect(whys(sectorSetView(bankFigures({ figures: { chargeOffs: [null, 9] } })), "netLossRate")[0]).toBe("the company's SEC facts give no total of loans charged off for the period");
  });

  it("takes loans before the allowance from the balance sheet's own line where it is there", () => {
    // the year files both totals, and the total before the allowance is a part of the loans: 640 after the allowance of 12 is 652 before it
    const both = sectorSetView(bankFigures({ figures: { netLoans: [640, 640] }, averages: { netLoans: [620, 620] } }));
    expect([values(both, "allowanceToLoans")[0], values(both, "nonaccrualToLoans")[0], values(both, "netLossRate")[0]]).toEqual([12 / 652, 6 / 652, 6 / 631]);
    expect(values(both, "loansToDeposits")[0]).toBe(640 / 800);
  });

  it("says which figure of the loans is missing", () => {
    const none = sectorSetView(bankFigures({ figures: { loans: [null, null], netLoans: [null, null] } }));
    for (const key of ["allowanceToLoans", "nonaccrualToLoans", "loansToDeposits", "loansToAssets"]) expect([key, whys(none, key)]).toEqual([key, Array(2).fill("the company's SEC facts give no total of loans at the period's end")]);
    // one total of the loans is there, the allowance that turns it into the other is not
    const bare = sectorSetView(bankFigures({ figures: { allowance: [null, null] } }));
    expect(whys(bare, "loansToDeposits")).toEqual(["the company's SEC facts give no allowance for credit losses on loans at the period's end", null]);
    expect(whys(bare, "nonaccrualToLoans")).toEqual([null, "the company's SEC facts give no allowance for credit losses on loans at the period's end"]);
  });

  it("takes the non-controlling interests' share off the group's net income where the company files those two", () => {
    const group = sectorSetView(bankFigures({ figures: { netIncome: [null, null], groupIncome: [104, 125], minorityIncome: [4, null] } }));
    expect(values(group, "returnOnAssets")).toEqual([100 / 950, null]);
    expect(whys(group, "returnOnEquity")).toEqual([null, "the company's SEC facts give no share of net income of the non-controlling interests for the period"]);
  });

  it("gives every cell a figure or a reason for a company whose facts give nothing", () => {
    const empty = sectorSetView({ ...bankFigures(), figures: {}, averages: {} });
    for (const entry of empty.groups.flatMap((group) => group.rows)) {
      expect([entry.key, entry.cells.every((cell) => cell.value === null && !!cell.why)]).toEqual([entry.key, true]);
      expect(entry.about.length).toBeGreaterThan(40);
    }
  });
});

describe("the sets and who they read", () => {
  it("lists each concept once, with the elements it is read from, and anchors on listed concepts", () => {
    expect(Object.keys(SECTOR_SETS)).toEqual([...DESK_SECTOR_SETS]);
    for (const set of Object.values(SECTOR_SETS)) {
      const keys = set.concepts.map((concept) => concept.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const concept of set.concepts) expect([concept.key, concept.tags.length > 0, new Set(concept.tags).size === concept.tags.length]).toEqual([concept.key, true, true]);
      expect([set.concepts.find((concept) => concept.key === set.anchor.flow)?.kind, set.concepts.find((concept) => concept.key === set.anchor.balance)?.kind]).toEqual(["flow", "balance"]);
      const lines = set.groups.flatMap((group) => group.lines.map((line) => line.key));
      expect(new Set(lines).size).toBe(lines.length);
    }
    expect(SECTOR_SETS.bank.groups.flatMap((group) => group.lines).length).toBe(21);
  });

  it("names a set by the company's industry", () => {
    expect([sectorSetOf("Regional Banks"), sectorSetOf("Diversified Banks"), sectorSetOf("Banks - Regional")]).toEqual(["bank", "bank", "bank"]);
    expect([sectorSetOf("Asset Management & Custody Banks"), sectorSetOf("Property & Casualty Insurance"), sectorSetOf("Retail REITs"), sectorSetOf(null), sectorSetOf("")]).toEqual([null, null, null, null, null]);
    expect([SECTOR_SET_SECTORS.has("Financials"), SECTOR_SET_SECTORS.has("Real Estate")]).toEqual([true, false]);
  });

  it("reads a financial company of another industry as a bank when deposits fund half its assets", () => {
    expect(DEPOSIT_FUNDED).toBe(0.5);
    // the last fiscal year decides, not the last four quarters: 800 of 1,000
    expect(isDepositFunded(bankFigures())).toBe(true);
    expect(isDepositFunded(bankFigures({ figures: { deposits: [500, 100] } }))).toBe(true);
    expect(isDepositFunded(bankFigures({ figures: { deposits: [499, 900] } }))).toBe(false);
    // a company that files no net interest income or no noninterest expense is not read as a bank
    expect(isDepositFunded(bankFigures({ figures: { netInterestIncome: [null, 33] } }))).toBe(false);
    expect(isDepositFunded(bankFigures({ figures: { noninterestExpense: [null, 27.5] } }))).toBe(false);
    expect(isDepositFunded(bankFigures({ figures: { deposits: [null, 850] } }))).toBe(false);
    expect(isDepositFunded({ periods: [], figures: {} })).toBe(false);
  });
});

describe("the regulatory capital ratios at a period's end", () => {
  const through = "2026-09-30";
  const company = bankFigures();

  it("reads the FR Y-9C of the quarter that ends on the period's last day", () => {
    const view = sectorSetView(company, { company: bankCapital(), through });
    // the fixture's common equity tier 1 ratio rises a tenth of a point a quarter from 10.5% in September 2025
    expect(values(view, "cet1")).toEqual([0.106, 0.109]);
    expect([values(view, "tier1"), values(view, "total"), values(view, "leverage")]).toEqual([[0.115, 0.115], [0.13, 0.13], [0.09, 0.09]]);
    expect(sectorLatest(view, "cet1")).toBe(0.109);
    // the advanced approaches and the supplementary leverage ratio are some companies' rows only
    const group = view.groups.find((entry) => entry.key === "capital")!;
    expect([group.from, group.rows.filter((row) => row.optional).map((row) => row.key)]).toEqual(["fry9c", ["cet1Advanced", "supplementaryLeverage"]]);
    expect(whys(view, "cet1Advanced")[0]).toBe("reported only by the companies that use the advanced approaches");
    expect(whys(view, "supplementaryLeverage")[0]).toBe("reported only by the largest holding companies (the advanced approaches companies and those of category III), from September 2016");
    // no other group comes from the report
    expect(view.groups.filter((entry) => entry.from !== null).map((entry) => entry.key)).toEqual(["capital"]);
  });

  it("says why a ratio the report leaves blank is empty", () => {
    const community = sectorSetView(company, { company: bankCapital({ "2025-12-31": { communityLeverage: true, cet1: null, tier1: null, total: null } }), through });
    expect(whys(community, "cet1")[0]).toBe("the company had the community bank leverage ratio framework in effect, under which no risk-based ratio is reported");
    expect(values(community, "leverage")[0]).toBe(0.09);
    // before the revised rules there is no common equity tier 1 ratio
    const year2014 = { start: "2014-01-01", end: "2014-12-31", trailing: false, filed: "2015-02-20" };
    const old = bankCapital();
    old.quarters.unshift({ ...old.quarters[0], end: "2014-12-31", cet1: null });
    const early = sectorSetView({ ...company, periods: [year2014, company.periods[1]] }, { company: old, through });
    expect(REVISED_CAPITAL_FROM).toBe("2015-03-31");
    expect([whys(early, "cet1")[0], values(early, "tier1")[0]]).toEqual(["the report has carried the common equity tier 1 ratio from 2015 (2014 for the advanced approaches companies)", 0.115]);
  });

  it("says why a period has no report", () => {
    const only = (ends: string[], apart: string[] = []) => {
      const capital = bankCapital();
      return { ...capital, quarters: capital.quarters.filter((quarter) => ends.includes(quarter.end)), apart };
    };
    // the company's reports end before the period: a holding company merged into its bank
    expect(whys(sectorSetView(company, { company: only(["2025-09-30", "2025-12-31"]), through }), "cet1")[1]).toBe("the company has filed no FR Y-9C since its report of 2025-12-31");
    // the quarter's files are not downloaded yet
    expect(whys(sectorSetView(company, { company: only(["2025-12-31", "2026-06-30"]), through: "2026-06-30" }), "cet1")[1]).toBe("the FR Y-9C files of the quarter are not in our folder yet (the latest are of 2026-06-30)");
    // the company's first report comes after the period
    expect(whys(sectorSetView(company, { company: only(["2026-03-31", "2026-09-30"]), through }), "cet1")[0]).toBe("the company's first FR Y-9C in our files is of 2026-03-31");
    // a quarter whose report describes another perimeter than the company's own balance sheet
    expect(whys(sectorSetView(company, { company: only(["2025-09-30", "2026-09-30"], ["2025-12-31"]), through }), "cet1")[0]).toBe("the total assets of the FR Y-9C at the quarter's end stand more than 2% from the company's own: the filer was not then the company as it reports itself");
    // a quarter missing between two reports
    expect(whys(sectorSetView(company, { company: only(["2025-09-30", "2026-09-30"]), through }), "cet1")[0]).toBe("the company filed no FR Y-9C for the quarter that ends on the period's last day");
    // no report linked at all
    expect(whys(sectorSetView(company, { company: null, through }), "leverage")).toEqual(["no FR Y-9C of the company was read", "no FR Y-9C of the company was read"]);
  });
});
