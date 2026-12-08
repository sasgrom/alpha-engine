// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one needs years of statements.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { ECONOMICS_WITH_LAST_QUARTERS, economicsStatements } from "./economics-fixture";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("a company's business economics", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    // the fixture's company with a thin year (2021), a loss year (2022), a loss too small to show (2023) and a balance sheet without a debt figure (2024)
    DESK_DATA.statements = economicsStatements({ ...ECONOMICS_WITH_LAST_QUARTERS, income: { netinc: [152, 10, -20, -0.4, 216, 232] }, balance: { debt: [500, 500, 500, 500, null, 500] } });
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.statements = null;
  });
  const card = () => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "Business economics")!;
  const line = (key: string) => card().querySelector(`tr[data-econ="${key}"]`)!;
  const figures = (key: string) => [...line(key).querySelectorAll("td")].map((cell) => cell.textContent);
  const open = async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Business economics");
    await waitUntil(() => !!card()?.querySelector("table"));
  };

  it("shows each measure by fiscal year and for the last four quarters, in its groups", async () => {
    await open();
    expect(desk!.queried.find((call) => call.procedure === "desk.companyStatements")?.input).toEqual({ cik: 320193 });
    expect([...card().querySelectorAll("thead th")].map((cell) => cell.textContent)).toEqual(["Measure", "2020", "2021", "2022", "2023", "2024", "2025", "Last 4 quarters"]);
    expect(card().querySelector("thead th.e-trailing")!.getAttribute("title")).toBe("The four quarters to Mar 31, 2026");
    expect([...card().querySelectorAll("tr.desk-econ-group")].map((row) => row.textContent)).toEqual([
      "Return on equity, and where it comes from", "Return on the capital in the business", "Reinvestment and growth", "Cash", "Working capital, in days",
    ]);
    expect([...card().querySelectorAll("tbody[data-econ-group='capital'] th[scope='row']")].map((cell) => cell.textContent)).toEqual([
      "Return on invested capital", "The same without goodwill and intangibles", "Return before tax", "Operating margin", "Capital turnover", "Tax rate", "Return on the capital added, three years",
    ]);
    expect(figures("roic")).toEqual(["—", "16.8%", "17.6%", "18.4%", "19.1%", "—", "20.4%"]);
    expect(figures("roicTangible")).toEqual(["—", "27.1%", "27.8%", "28.5%", "29.1%", "—", "30.3%"]);
    expect(figures("operatingMargin")).toEqual(["20.0%", "20.0%", "20.0%", "20.0%", "20.0%", "20.0%", "20.1%"]);
    expect(figures("capitalTurnover")).toEqual(["—", "1.05×", "1.10×", "1.15×", "1.20×", "—", "1.26×"]);
    expect(figures("incremental")).toEqual(["—", "—", "—", "—", "40.0%", "—", "—"]);
    expect(figures("revenueGrowth")).toEqual(["—", "10.0%", "9.1%", "8.3%", "7.7%", "7.1%", "8.5%"]);
    expect(figures("cycle")).toEqual(["—", "99", "96", "94", "92", "90", "89"]);
    expect(figures("ownerEarnings")).toEqual(["$132", "−$15", "−$50", "−$35", "$176", "$187", "$192"]);
    // the factor rows sit under the return they multiply to
    expect(line("netMargin").className).toBe("desk-econ-part");
    expect(line("roe").className).toBe("");
    // the formula and its source are the row name's hover
    expect(line("roic").querySelector("th")!.getAttribute("title")).toContain("equity + debt − cash and marketable securities (Damodaran's return on capital, 2007)");
    expect(line("ownerEarnings").querySelector("th")!.getAttribute("title")).toContain("Buffett, 1986 letter");
  });

  it("gives an empty cell its reason, a loss its colour and a figure on a base near zero only 'over'", async () => {
    await open();
    const cells = (key: string) => [...line(key).querySelectorAll("td")];
    expect(cells("roic")[0].getAttribute("title")).toBe("Fiscal year to Dec 31, 2020: no figure, the statements do not hold the same quarter a year before");
    expect(cells("roic")[5].getAttribute("title")).toBe("Fiscal year to Dec 31, 2025: no figure, the statements give no debt figure the standard reads whole");
    expect(cells("roic")[5].className).toBe("num e-none");
    expect(cells("roic")[6].getAttribute("title")).toBe("Four quarters to Mar 31, 2026");
    expect(cells("roic")[6].className).toBe("num e-trailing");
    expect(figures("netMargin")).toEqual(["15.2%", "0.9%", "−1.7%", "0.0%", "15.4%", "15.5%", "15.6%"]);
    expect(cells("netMargin")[2].className).toBe("num e-loss");
    expect(cells("netMargin")[3].className).toBe("num");                                                // a loss of 0.03% of revenue reads 0.0%
    expect(figures("conversion")).toEqual(["92.1%", "over 1,000%", "—", "—", "83.3%", "81.9%", "82.5%"]);
    expect(cells("conversion")[1].getAttribute("title")).toBe("Fiscal year to Dec 31, 2021: 1,500%, on a base near zero");
    expect(cells("conversion")[2].getAttribute("title")).toBe("Fiscal year to Dec 31, 2022: no figure, a loss");
    // a negative cycle or reinvestment is a direction, not a loss
    expect(cells("reinvestment").every((cell) => !cell.className.includes("e-loss"))).toBe(true);
  });

  it("sums up the return on invested capital and says how the figures were read", async () => {
    await open();
    expect(card().textContent).toContain("Published measurements of the business, each fiscal year and the last four quarters, from the company's own statements as first reported");
    expect(card().querySelector("[data-econ-score]")!.textContent).toBe("Return on invested capital, last four quarters: 20.4% · median of 4 fiscal years: 18.0%");
    const note = card().querySelector("[data-econ-note]")!.textContent!;
    expect(note).toContain("Measurements of the business, not a signal: their sources make no return claim for them, and none has been tested here as a reason to buy.");
    expect(note).toContain("Operating income is the line the company files.");
    expect(note).toContain("The capital in the business is shareholders' equity plus debt, less cash, current investments and long-term marketable securities, taken at the start of the year");
    expect(note).toContain('Where a figure reads "over 1,000%" its base is near zero and the figure says only that');
    expect(note).toContain("The statements give no debt figure the standard reads whole in 2024: no capital is formed from such a balance sheet");
    expect(note).toContain("Owner earnings subtract all capital spending");
  });
});
