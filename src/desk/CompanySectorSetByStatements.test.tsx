// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one gives the Russell company another industry.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { bankFigures, bankSectorSet } from "./sector-sets-fixture";
import { SECTOR_SETS } from "./sector-sets";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("a financial company of another industry that the bank set reads", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
    DESK_DATA.bankIndustry = "Asset Management & Custody Banks";
    // no equity at the latest quarter: no price to book is formed
    DESK_DATA.sectorSet = bankSectorSet(bankFigures({ figures: { equity: [100, null] } }));
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
    DESK_DATA.bankIndustry = null;
    DESK_DATA.sectorSet = null;
  });

  it("is said to be read as a bank by its own statements, and gets no price to book without an equity figure", async () => {
    desk = await mountDesk("admin", "/desk/company/FHN", "Bank measures");
    const card = () => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "Bank measures");
    await waitUntil(() => !!card()?.querySelector("table"));
    expect(card()!.querySelector("[data-sector-by-statements]")!.textContent!.trim()).toBe(SECTOR_SETS.bank.byStatements);
    expect(card()!.querySelector("[data-sector-score]")!.textContent).toBe("Return on equity, last four quarters: 114% · CET1 ratio: 10.9%");
  });
});
