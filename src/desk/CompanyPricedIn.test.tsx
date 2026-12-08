// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one sets the companies' market values.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, SNAPSHOT, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { economicsStatements } from "./economics-fixture";
import { pricedInView } from "./priced-in";
import { pricedInRecordText } from "./pages/company/PricedIn";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// The fixture's company (economics-fixture.ts) against the harness's 10-year Treasury yield of 4.12%, worked by hand:
//   sales 1,500, operating income 300 (20%), tax rate 20%: 240 after tax; debt 500, cash and securities 300 with 30 needed;
//   market value 4,000, so debt is 500 / 4,500 = 11.1% of the capital;
//   at a 5% premium the equity costs 9.12% and the capital 8/9 x 9.12% + 1/9 x 4.12% x 0.8 = 8.47%;
//   steady state 240 / 8.47% + 270 - 500 = 2,603, or 65% of the market value.
describe("what a company's price assumes", () => {
  let desk: MountedDesk | null = null;
  const company = (ticker: string) => SNAPSHOT.companies.find((row) => row.ticker === ticker)!;
  const kept = ["AAPL", "NVDA", "MSFT"].map((ticker) => company(ticker).marketCap);
  beforeAll(() => {
    // the snapshot is read once for the file's mounts
    company("AAPL").marketCap = 4000;
    company("NVDA").marketCap = 4000;
    company("MSFT").marketCap = null;
  });
  afterAll(() => ["AAPL", "NVDA", "MSFT"].forEach((ticker, i) => { company(ticker).marketCap = kept[i]; }));
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.statements = null;
  });
  const card = () => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "What the price assumes")!;
  const line = (key: string) => card().querySelector(`tr[data-priced="${key}"]`)!;
  const cells = (key: string) => [...line(key).querySelectorAll("td")];
  const figures = (key: string) => cells(key).map((cell) => cell.textContent);
  const open = async (ticker: string, statements: object, ready = "table") => {
    DESK_DATA.statements = statements;
    desk = await mountDesk("admin", `/desk/company/${ticker}`, "What the price assumes");
    await waitUntil(() => !!card()?.querySelector(ready));
  };

  it("splits the price at three equity premiums and reads what would fill the rest", async () => {
    await open("AAPL", economicsStatements({}));
    expect([...card().querySelectorAll("thead th")].map((cell) => cell.textContent)).toEqual(["At an equity premium of", "4%", "5%", "6%"]);
    expect([...card().querySelectorAll("tr.desk-econ-group")].map((row) => row.textContent)).toEqual(["The price, split in two", "What would fill the rest"]);
    expect([...card().querySelectorAll("th[scope='row']")].map((cell) => cell.textContent)).toEqual([
      "Cost of capital", "Today's profit, held for ever", "The same at the record's median margin", "Value still to be created",
      "Years the record must go on", "Sales growth needed for 5 years", "Sales growth needed for 10 years",
    ]);
    expect(figures("cost")).toEqual(["7.6%", "8.5%", "9.4%"]);
    expect(cells("cost")[1].getAttribute("title")).toBe("Equity at 9.1%");
    expect(figures("steady")).toEqual(["73%", "65%", "58%"]);
    expect(cells("steady")[1].getAttribute("title")).toBe("$2.60K against a market value of $4.00K");
    expect(figures("steadyNormal")).toEqual(["73%", "65%", "58%"]);
    expect(line("steadyNormal").className).toBe("desk-econ-part");
    expect(figures("rest")).toEqual(["27%", "35%", "42%"]);
    // the record: sales growth 8.4% a year, 35 cents of fixed and 12 cents of working capital for a dollar of added sales
    expect(figures("years")).toEqual(["4.9 years", "7.6 years", "10.7 years"]);
    expect(figures("growth5")).toEqual(["+8.4%", "+12.0%", "+15.5%"]);
    expect(figures("growth10")).toEqual(["+4.8%", "+6.8%", "+8.9%"]);
    expect(cells("growth10")[1].getAttribute("title")).toBe("A year for 10 years, before inflation, at the record's margin and capital needs; the profit then stays level for ever");
    // each row's definition and source is its name's hover
    expect(line("steady").querySelector("th")!.getAttribute("title")).toContain("Mauboussin and Callahan, What Does a Price-Earnings Multiple Mean?, 2014");
    expect(line("years").querySelector("th")!.getAttribute("title")).toContain("The market-implied forecast period");
    expect(card().querySelector("[data-priced-score]")!.textContent).toBe("At a 5% equity premium, today's profit held for ever is 65% of the price · the record must go on: 7.6 years");
  });

  it("says how every figure was read, and that it is a description", async () => {
    await open("AAPL", economicsStatements({}));
    expect(card().querySelector("[data-priced-record]")!.textContent).toBe(
      "Read at the four quarters to Dec 31, 2025 against a market value of $4.00K. "
      + "Sales $1.50K; operating profit $300, 20.0% of sales (the line the company files; the median of the record's years is 20.0%); tax rate 20.0% (the book rate of the record's years together). "
      + "The record is the 5 years from Dec 31, 2020: sales grew 8.4% a year, and each dollar of added sales took 35¢ of fixed capital (capital spending, less depreciation and amortization) and 12¢ of working capital. "
      + "At Dec 31, 2025, debt $500; cash and securities $300, of which $30 (2% of sales) is counted as needed by the operations. "
      + "The 10-year Treasury yield was 4.12% on Nov 5, 2026; the debt is priced at 4.12% before tax (the Treasury yield, the least it can pay: the statements give no rate for it) and is 11% of the capital at market value.",
    );
    const scale = card().querySelector("[data-priced-scale]")!.textContent!;
    // 1,500 dollars of sales at a CPI of 331.5 are 1,072 dollars of 2015 (CPI 237.002): the book's smallest class
    expect(scale).toContain("Companies with sales of under $325m in 2015 dollars (this company: $1.07K) grew their sales by a median of 11.2% a year over five years and 9.8% over ten, after inflation, with standard deviations of 21.8 and 12.0 points (The Base Rate Book, Credit Suisse 2016");
    expect(scale).toContain("the growth in the table is before inflation");
    expect(scale).toContain("averaged about 8 years for US stocks from 1976 to 2007");
    const note = card().querySelector("[data-priced-note]")!.textContent!;
    expect(note).toContain("A description of the price, not a forecast and not a signal: the sources claim no return for these readings, and none has been tested here.");
    expect(note).toContain("as if it were as risky as the market");
    expect(note).toContain("Leases, pensions, preferred stock, employee options and outside shareholders' interests are not taken off the value.");
  });

  it("still splits the price of a company with a loss, and says why the record is not carried forward", async () => {
    // a loss of 50 in the last year, and 30 of interest on 500 of debt (6%): the capital costs 8/9 x 9.12% + 1/9 x 6% x 0.8 = 8.64% at a 5% premium;
    // steady state -40 / 8.64% - 230 = -693 (-17% of 4,000); at the record's median margin of 20%, 240 / 8.64% - 230 = 2,548 (64%)
    await open("NVDA", economicsStatements({ income: { opinc: [200, 220, 240, 260, 280, -50], intexp: [30, 30, 30, 30, 30, 30] } }));
    expect(figures("cost")).toEqual(["7.8%", "8.6%", "9.5%"]);
    expect(figures("steady")).toEqual(["−19%", "−17%", "−16%"]);
    expect(cells("steady")[1].className).toBe("num e-loss");
    expect(cells("steady")[1].getAttribute("title")).toBe("−$693 against a market value of $4.00K: the debt is more than the profit held for ever is worth");
    expect(figures("steadyNormal")).toEqual(["72%", "64%", "57%"]);
    expect(cells("steadyNormal")[1].getAttribute("title")).toBe("At a margin of 20.0%");
    expect(figures("rest")).toEqual(["119%", "117%", "116%"]);
    for (const key of ["years", "growth5", "growth10"]) {
      expect(figures(key)).toEqual(["—", "—", "—"]);
      expect(cells(key)[1].className).toBe("num e-none");
      expect(cells(key)[1].getAttribute("title")).toBe("Not formed: the last four quarters show an operating loss, so there is no profit for the record to carry forward");
    }
    expect(card().querySelector("[data-priced-score]")!.textContent).toBe("At a 5% equity premium, today's profit held for ever is −17% of the price (64% at the record's median margin)");
    const record = card().querySelector("[data-priced-record]")!.textContent!;
    expect(record).toContain("operating profit −$50, −3.3% of sales");
    expect(record).toContain("The years and the growth are not formed: the last four quarters show an operating loss, so there is no profit for the record to carry forward.");
    expect(record).toContain("the debt is priced at 6.00% before tax (its own interest over its average debt)");
  });

  it("says so when the desk holds no market value", async () => {
    await open("MSFT", economicsStatements({}), "[data-priced-unread]");
    expect(card().querySelector("[data-priced-unread]")!.textContent).toBe("Not read for this company: the desk holds no market value for the company.");
    expect(card().querySelector("table")).toBeNull();
  });
});

describe("how the record is put in words", () => {
  const MARKET = { marketValue: 4000, treasury: { value: 4.12, date: "2026-11-05" }, cpi: 331.5 };
  const text = (cashflow: Record<string, Array<number | null>>) => pricedInRecordText(pricedInView(economicsStatements({ cashflow }), MARKET));

  it("gives capital of a dollar or more in dollars, names acquisitions and explains a never", () => {
    // capital spending 4,500 and 50 of businesses bought, less 375 of depreciation, on 500 of added sales: 8.35 dollars a dollar;
    // a dollar of added sales keeps 16 cents a year, worth about 2 dollars at 8.5%
    const record = text({ capex: [-80, -900, -900, -900, -900, -900], businessAcqDisposals: [null, null, null, -60, null, 10] });
    expect(record).toContain("each dollar of added sales took $8.35 of fixed capital (capital spending and acquisitions less disposals, less depreciation and amortization) and 12¢ of working capital.");
    expect(record).toContain("Where the table reads never, a dollar of added sales takes more capital than it is worth at that cost of capital: more years of the record add no value, and the price assumes a better business than the record shows.");
  });

  it("says freed where the added sales released capital", () => {
    // capital spending 50 against 375 of depreciation: 325 released on 500 of added sales
    const record = text({ capex: [-80, -10, -10, -10, -10, -10] });
    expect(record).toContain("each dollar of added sales freed 65¢ of fixed capital (capital spending, less depreciation and amortization) and took 12¢ of working capital.");
    expect(record).not.toContain("Where the table reads never");
  });
});
