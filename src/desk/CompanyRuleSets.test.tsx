// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one sets the companies' prices and sectors.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, SNAPSHOT, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { economicsStatements } from "./economics-fixture";
import { RULE_SET_RECORDS } from "./rule-sets";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The fixture's company (economics-fixture.ts; rule-sets.test.tsx works every figure by hand) at 100 shares of $40.
// The harness's Screener file gives Apple $5.00 of earnings a share (P/E 8.0) and $1.07 of dividends (2.7% of the price),
// and ranks two companies for Greenblatt's formula: Apple with an operating profit, Nvidia with an operating loss.
// First Horizon, a bank among the Russell companies of the snapshot, has no row in that file.
describe("the investors' rule sets of a company", () => {
  let desk: MountedDesk | null = null;
  const company = (ticker: string) => SNAPSHOT.companies.find((row) => row.ticker === ticker)!;
  const kept = { ...company("AAPL") };
  beforeAll(() => {
    // the snapshot is read once for the file's mounts
    Object.assign(company("AAPL"), { marketCap: 4000, close: 40 });
    DESK_DATA.russellFollowed = true;
  });
  afterAll(() => {
    Object.assign(company("AAPL"), kept);
    DESK_DATA.russellFollowed = false;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.statements = null;
    DESK_DATA.noStatements = false;
  });
  const card = () => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "Investors' rule sets")!;
  const panel = (key: string) => card().querySelector(`[data-rules="${key}"]`)!;
  const row = (set: string, key: string) => panel(set).querySelector(`tr[data-rule="${key}"]`)!;
  const reading = (set: string, key: string) => row(set, key).querySelector("td")!;
  const open = async (ticker: string) => {
    DESK_DATA.statements = economicsStatements({});
    desk = await mountDesk("admin", `/desk/company/${ticker}`, "Investors' rule sets");
    // the ranks arrive with the Screener's file
    await waitUntil(() => !!card()?.querySelector('[data-rules="graham"] tr[data-rule="pe"] td.q-pass, [data-rules="graham"] tr[data-rule="pe"] td.q-fail'));
  };

  it("shows seven sets: what each asks, what the company shows, and the rule's record", async () => {
    await open("AAPL");
    expect([...card().querySelectorAll(".desk-rules-set h3")].map((title) => title.textContent)).toEqual(["Graham", "Lynch", "Greenblatt", "Piotroski", "Fundsmith", "Dorsey", "Fisher"]);
    expect(card().querySelector(".desk-card-head p")!.textContent).toContain("the four quarters to Dec 31, 2025");

    // Graham: a line is what the list asks, then the company's figure in the verdict's colour
    expect(row("graham", "pe").querySelector("th")!.textContent).toBe("Price to earningsunder 10: the list is for such issues");
    expect([reading("graham", "pe").textContent, reading("graham", "pe").className, reading("graham", "pe").getAttribute("title")]).toEqual(["8.0", "num q-pass", "passes"]);
    expect([reading("graham", "debt").textContent, reading("graham", "debt").className]).toEqual(["167%", "num q-fail"]);
    expect(reading("graham", "dividend").textContent).toBe("$1.07 a share over the last year");
    expect(row("graham", "debt").querySelector("th")!.getAttribute("title")).toContain("AAII's screen of the list reads long-term debt alone");
    expect(panel("graham").querySelector("[data-rules-score]")!.textContent).toBe("5 of 7 pass");

    // Lynch: P/E 8.0 against 8.8% of growth; with the 2.7% yield, (8.8 + 2.7) / 8.0
    expect(reading("lynch", "peg").textContent).toBe("0.91× (P/E 8.0, growth 8.8%)");
    expect([reading("lynch", "yield").textContent, reading("lynch", "yield").className, reading("lynch", "yield").getAttribute("title")]).toEqual(["1.44 (growth 8.8%, yield 2.7%)", "num q-near", "between the source's two marks"]);
    // a line not read says so, and why in its hover
    expect([reading("lynch", "buyback").textContent, reading("lynch", "buyback").className, reading("lynch", "buyback").getAttribute("title")]).toEqual(["not read", "num q-none", "Not read: the statements give no repurchase line"]);
    expect(panel("lynch").querySelector(".desk-rules-unread")!.textContent).toContain("Not read: the share of the stock that institutions hold");

    // Greenblatt: first of the two companies the harness's Screener file ranks
    expect(panel("greenblatt").querySelector("[data-rules-score]")!.textContent).toBe("rank 1 of 2");
    expect([reading("greenblatt", "rank").textContent, reading("greenblatt", "rank").className]).toEqual(["rank 1 of 2", "num q-pass"]);

    // Fundsmith: the fund's and the index's figures are the line's rule, and the hover says where the company stands
    expect(row("fundsmith", "operating").querySelector("small")!.textContent).toBe("fund 28% · index 18%");
    expect([reading("fundsmith", "operating").textContent, reading("fundsmith", "operating").getAttribute("title")]).toEqual(["20%", "between the index and the fund's portfolio"]);
    expect(reading("fundsmith", "roce").getAttribute("title")).toBe("below the index");

    // Dorsey and Piotroski: readings without a number are not coloured
    expect([reading("dorsey", "cashFlow").textContent, reading("dorsey", "cashFlow").className, reading("dorsey", "cashFlow").getAttribute("title")]).toEqual(["above zero in 6 of 6 years", "num q-none", "a reading: the source gives no number"]);
    expect(panel("piotroski").querySelector("[data-rules-score]")!.textContent).toBe("7 of the 7 signals read");

    // Fisher: the fifteen points in full, behind a fold
    expect(panel("fisher").querySelector("details summary")!.textContent).toBe("The fifteen points");
    expect(panel("fisher").querySelectorAll("details li").length).toBe(15);
    expect(panel("fisher").querySelectorAll("details li.desk-muted").length).toBe(11);

    // every set gives its record, and the card says what the sets are and how AAII's figures were made
    expect([...card().querySelectorAll("[data-rules-record]")].map((node) => node.textContent)).toEqual(Object.values(RULE_SET_RECORDS).map((record) => `Record. ${record}`));
    expect(RULE_SET_RECORDS.graham).toBe("AAII's revised screen of this list: 7.3% a year in 2011–2025; the index 12.1%.");
    expect(card().querySelector("[data-rules-note]")!.textContent).toContain("Descriptions, not signals: none of these rules has a record above the index since 2010, and no test of ours stands behind them.");
    expect(card().querySelector("[data-rules-aaii]")!.textContent).toContain("the S&P 500 price index gained 12.1% a year");
  });

  it("forms no formula rank and no fund comparison for a financial company, and says why", async () => {
    await open("FHN");
    expect(panel("greenblatt").querySelector("[data-rules-skipped]")!.textContent).toBe("Not formed for this company: the formula leaves out financial companies, real estate trusts and utilities.");
    expect(panel("fundsmith").querySelector("[data-rules-skipped]")!.textContent).toBe("Not formed for this company: the fund sets financial companies aside, and its comparison is with the S&P 500 outside finance.");
    expect(panel("greenblatt").querySelector("table")).toBeNull();
    // the other sets are read. The bank has no row in the Screener's file: the P/E is Schwab's, and no dividend record is at hand
    expect([reading("graham", "pe").textContent, reading("graham", "pe").className]).toEqual(["30.0", "num q-fail"]);
    expect([reading("graham", "dividend").textContent, reading("graham", "dividend").getAttribute("title")]).toEqual(["not read", "Not read: no dividend record for this company"]);
  });

  it("fails Graham's price-to-earnings condition for a loss, and ranks the company last", async () => {
    await open("NVDA");
    expect([reading("graham", "pe").textContent, reading("graham", "pe").className]).toEqual(["a loss", "num q-fail"]);
    expect(reading("graham", "dividend").textContent).toBe("none over the last year");
    expect([reading("greenblatt", "rank").textContent, reading("greenblatt", "rank").className]).toEqual(["rank 2 of 2", "num q-pass"]);
  });

  it("is absent for a company without statements", async () => {
    DESK_DATA.noStatements = true;
    desk = await mountDesk("admin", "/desk/company/MSFT", "Filings");
    await waitUntil(() => desk!.host.textContent?.includes("The release calendar holds no filings for this company.") ?? false);
    expect([...desk.host.querySelectorAll("section.desk-card h2")].some((title) => title.textContent === "Investors' rule sets")).toBe(false);
  });
});
