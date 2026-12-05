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

  it("says why the share of the stock is missing and still charts the shares bought less sold", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Fund holdings by quarter");
    const history = [...desk.host.querySelectorAll("section.desk-card")].find(node => node.textContent?.startsWith("Fund holdings by quarter"))!;
    expect(history.querySelector("[data-holders-no-share]")?.textContent).toContain("Not known for this company: the 13F standard takes the shares outstanding from the standard fundamentals of the S&P 500 members");
    expect(history.querySelectorAll("[data-holders-share] rect[data-bar]")).toHaveLength(0);
    expect(history.textContent).not.toContain("the share of the stock is the figure to compare");
    expect(history.querySelectorAll("[data-holders-net] rect[data-bar]")).toHaveLength(2);
  });
});
