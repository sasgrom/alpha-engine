// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one has no 13F standard file.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the ownership card of a company the 13F standard does not cover", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.noHolders = true;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.noHolders = false;
  });

  it("shows the fund books' latest quarter instead of saying no fund holds it", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Ownership");
    await waitUntil(() => desk!.host.querySelector("[data-fund-books]") !== null, 3000);
    const text = desk.host.querySelector("[data-fund-books]")!.textContent ?? "";
    expect(text).toContain("Funds holding (Jun 30, 2026)3");
    expect(text).toContain("Value held$1.40T");
    expect(text).toContain("Bought less sold in the quarter+$10.00B");
    expect(text).toContain("BlackRock$420B");
    expect(desk.host.textContent).not.toContain("report no holding");
  });
});
