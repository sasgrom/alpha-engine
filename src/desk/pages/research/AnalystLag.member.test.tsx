// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, type MountedDesk } from "../../desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

describe("analysts and the price, by sector, for a member", () => {
  it("is not asked for by a member, whom the research pages send to the Today page", async () => {
    desk = await mountDesk("user", "/desk/research/earnings");
    expect(desk!.calls).not.toContain("desk.analystLag");
    expect(desk!.host.querySelector("[data-analyst-lag]")).toBeNull();
  });
});
