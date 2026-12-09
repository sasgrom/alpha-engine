// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one serves the bank without a report.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { bankFigures, bankSectorSet } from "./sector-sets-fixture";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("a bank that files no FR Y-9C", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
    DESK_DATA.bankIndustry = "Regional Banks";
    DESK_DATA.sectorSet = bankSectorSet(bankFigures({ scale: 8e7 }), null);
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
    DESK_DATA.bankIndustry = null;
    DESK_DATA.sectorSet = null;
  });

  it("shows no capital group and says why", async () => {
    desk = await mountDesk("admin", "/desk/company/FHN", "Bank measures");
    const bank = () => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "Bank measures");
    await waitUntil(() => !!bank()?.querySelector("table"));
    expect([...bank()!.querySelectorAll("tbody[data-sector-group]")].map((node) => node.getAttribute("data-sector-group"))).toEqual(["earnings", "returns", "credit", "funding"]);
    expect(bank()!.querySelector("[data-sector-cet1]")).toBeNull();
    expect(bank()!.querySelector("[data-sector-capital-note]")!.textContent).toBe(" No regulatory capital ratios: no FR Y-9C report from 2013-03-31 to 2026-09-30 carries the company's tax number (12-3456789): it files no holding company report with the Federal Reserve.");
  });
});
