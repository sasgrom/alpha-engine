// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one needs the file to be missing.
import { afterEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, type MountedDesk } from "../../desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the measured share reactions before their file is built", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.empty = false;
  });

  it("says so and shows no table", async () => {
    DESK_DATA.empty = true;
    desk = await mountDesk("admin", "/desk/research/macro", "The measured reactions have not been built.");
    expect(desk.calls).toContain("desk.macroReactions");
    expect(desk.host.querySelector("[data-macro-reactions]")).toBeNull();
    expect(desk.host.querySelector("[data-macro-reaction-counts]")).toBeNull();
  });
});
