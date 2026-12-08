import { describe, expect, it } from "vitest";
import { DESK_SECTOR_SETS } from "@contracts/desk-company";
import { bankFigures } from "./sector-sets-fixture";
import { DEPOSIT_FUNDED, PROVISION_APART, SECTOR_SETS, SECTOR_SET_SECTORS, isDepositFunded, sectorLatest, sectorSetOf, sectorSetView, type SectorView } from "./sector-sets";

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
    ]);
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
    expect(SECTOR_SETS.bank.groups.flatMap((group) => group.lines).length).toBe(15);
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
