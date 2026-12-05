// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one needs the Russell companies in the snapshot.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("splits and dividends of a Russell company outside the S&P 500", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
  });

  it("names Yahoo's corporate actions as the source", async () => {
    desk = await mountDesk("admin", "/desk/company/LAMR", "Splits and dividends");
    await waitUntil(() => desk!.host.textContent?.includes("Yahoo's corporate actions to") ?? false);
    const text = desk.host.textContent ?? "";
    expect(text).toContain("From Yahoo's corporate actions: every change to the share basis and every cash dividend");
    expect(text).toContain("Mar 1, 2021 (price factor 1.500)");
    expect(text).toContain("Yahoo's corporate actions to Nov 20, 2026: this company has no standard prices yet.");
    expect(text).not.toContain("Standard prices to");
  });
});
