// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one names the Russell company a bank.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { bankFigures, bankSectorSet } from "./sector-sets-fixture";
import { SECTOR_SETS } from "./sector-sets";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("a bank's measures on the company page", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
    DESK_DATA.bankIndustry = "Regional Banks";
    // the harness's First Horizon is worth $11B: equity of $8.8B at the latest quarter makes a price to book of 1.25
    DESK_DATA.sectorSet = bankSectorSet(bankFigures({ scale: 8e7 }));
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
    DESK_DATA.bankIndustry = null;
    DESK_DATA.sectorSet = null;
  });

  it("stand in their own card above the business economics, each line with its definition and each empty cell with its reason", async () => {
    desk = await mountDesk("admin", "/desk/company/FHN", "Bank measures");
    const cards = () => [...desk!.host.querySelectorAll("section.desk-card")];
    const card = (title: string) => cards().find((node) => node.querySelector("h2")?.textContent === title);
    await waitUntil(() => !!card("Bank measures")?.querySelector("table") && !!card("Business economics")?.querySelector("[data-econ-sector-set]"));
    const bank = card("Bank measures")!;
    expect(bank.querySelector("[data-sector-score]")!.textContent).toBe("Return on equity, last four quarters: 114% · CET1 ratio: 10.9% · price to book: 1.25×");
    expect([...bank.querySelectorAll("thead th")].map((node) => node.textContent)).toEqual(["Measure", "2025", "Last 4 quarters"]);
    expect([...bank.querySelectorAll("tbody[data-sector-group]")].map((node) => [node.getAttribute("data-sector-group"), node.querySelectorAll("tr[data-sector]").length])).toEqual([["earnings", 5], ["returns", 2], ["credit", 6], ["funding", 2], ["capital", 4]]);
    const cells = (key: string) => [...bank.querySelectorAll(`tr[data-sector="${key}"] td`)];
    expect(cells("efficiency").map((node) => node.textContent)).toEqual(["50.0%", "50.0%"]);
    expect(cells("lossCoverage").map((node) => node.textContent)).toEqual(["22.50×", "26.00×"]);
    expect(cells("loansToDeposits").map((node) => node.textContent)).toEqual(["73.5%", "75.3%"]);
    // the capital ratios at each period's end, from the FR Y-9C; the rows the company does not report are left out
    expect(cells("cet1").map((node) => [node.textContent, node.getAttribute("title")])).toEqual([
      ["10.6%", "10.60% on Dec 31, 2025, from the company's FR Y-9C of that quarter as the Federal Reserve's files hold it now"],
      ["10.9%", "10.90% on Sep 30, 2026, from the company's FR Y-9C of that quarter as the Federal Reserve's files hold it now"],
    ]);
    expect([...bank.querySelectorAll('tbody[data-sector-group="capital"] tr[data-sector]')].map((node) => node.getAttribute("data-sector"))).toEqual(["cet1", "tier1", "total", "leverage"]);
    // an empty cell says why, a row's name carries the regulator's definition
    expect(cells("noncurrentToLoans").map((node) => [node.textContent, node.className, node.getAttribute("title")])).toEqual([
      ["1.2%", "num", "Fiscal year to Dec 31, 2025, first reported Feb 20, 2026"],
      ["—", "num e-none e-trailing", "Four quarters to Sep 30, 2026: no figure, the company's SEC facts give no total of loans 90 days or more past due and still accruing at the period's end"],
    ]);
    expect(bank.querySelector('tr[data-sector="returnOnEquity"] th')!.getAttribute("title")).toBe(SECTOR_SETS.bank.groups[1].lines[0].about);
    const note = bank.querySelector("[data-sector-note]")!.textContent!;
    expect(note).toContain("Measurements, not signals:");
    expect(note).toContain("Not read: the margin on earning assets");
    expect(note).toContain("Read from SEC companyfacts (each company's own XBRL facts, the nightly cache); the latest figures were filed on Nov 3, 2026.");
    expect(bank.querySelector("[data-sector-capital-note]")!.textContent).toContain("Regulatory capital from the FR Y-9C of FIXTURE BANK HOLDING COMPANY (Federal Reserve id 1000001, linked by its tax number), read from the Federal Reserve's FR Y-9C bulk files");
    // a company of a bank industry is not said to be read by its statements
    expect(bank.querySelector("[data-sector-by-statements]")).toBeNull();
    // the card stands above the business economics, which points at it
    const order = cards().map((node) => node.querySelector("h2")?.textContent);
    expect(order.indexOf("Bank measures")).toBe(order.indexOf("Business economics") - 1);
    expect(card("Business economics")!.querySelector("[data-econ-unread]")!.textContent!.trim().endsWith("not their financing. This company is read by the card above: bank measures.")).toBe(true);
  });
});
