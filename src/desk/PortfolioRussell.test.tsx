// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one follows a second company.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the Portfolio page with a Russell 1000 company outside the S&P 500 followed", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
  });

  const squeeze = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();
  const table = (name: string) => [...desk!.host.querySelectorAll(`table[data-${name}] tbody tr`)].map((row) => [...row.querySelectorAll("td")].map((cell) => squeeze(cell.textContent)));

  it("sets the watchlist beside the index the reader chose, sector by sector, and names what it does not hold", async () => {
    desk = await mountDesk("admin", "/desk/portfolio?weights=size&index=sp500", "Portfolio rules");
    await waitUntil(() => (desk!.host.textContent ?? "").includes("7 of 8"));
    expect(desk.host.querySelector("[aria-label='Index'] [aria-pressed=true]")?.textContent).toBe("S&P 500 · 3");
    // Apple $5.1T and Lamar $12B at their sizes; Lamar is not in the S&P 500
    expect(table("holdings").map((row) => row.slice(1, 7))).toEqual([
      ["AAPLApple Inc.", "Information Technology", "99.77%", "10.00%", "+89.77", "$5.10T"],
      ["LAMRLamar Advertising", "Real Estate", "0.23%", "—", "+0.23", "$12.00B"],
    ]);
    expect([...desk.host.querySelectorAll("table[data-holdings] thead th")].map((cell) => cell.textContent)).toContain("S&P 500");
    expect(table("sectors")).toEqual([
      ["Information Technology", "", "99.8%", "30.0%", "+69.8 pts"],
      ["Real Estate", "", "0.2%", "0.0%", "+0.2 pts"],
      ["Cash", "", "0.0%", "70.0%", "−70.0 pts"],
    ]);
    expect(squeeze(desk.host.querySelector("[data-missing]")?.textContent)).toBe("Largest of the S&P 500 not held: NVDA 10.0%, MSFT 10.0%.");
    // Lamar has no row in the analysis file: it is read for no sign
    expect(table("flags")[0].slice(0, 3)).toEqual(["Earnings manipulation score", "0.0%", "100%"]);
    // the owner's build notes say what the page lacks
    expect(desk.host.querySelector(".desk-devnotes")?.textContent).toContain("Holdings are not stored");
  });
});
