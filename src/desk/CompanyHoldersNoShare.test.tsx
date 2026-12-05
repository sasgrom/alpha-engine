// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one needs holders without share counts.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("fund holdings of a company without a share count in the 13F standard", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.holdersWithoutShare = true;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.holdersWithoutShare = false;
  });

  it("says why the share of the stock is missing, from the standard's evidence, and still charts the shares bought less sold", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Fund holdings by quarter");
    const history = [...desk.host.querySelectorAll("section.desk-card")].find(node => node.textContent?.startsWith("Fund holdings by quarter"))!;
    expect(history.querySelector("[data-holders-no-share]")?.textContent).toContain("Not known for this company. No share count filed within 400 days of the quarter: the latest known then is of the quarter to 2009-12-31");
    // each quarter's dash carries the same reason
    expect(history.querySelector("td[title^='No share count filed within 400 days']")?.textContent).toBe("—");
    expect(history.querySelectorAll("[data-holders-share] rect[data-bar]")).toHaveLength(0);
    expect(history.textContent).not.toContain("the share of the stock is the figure to compare");
    expect(history.querySelectorAll("[data-holders-net] rect[data-bar]")).toHaveLength(2);
  });
});
