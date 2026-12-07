// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, type MountedDesk } from "../../desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

describe("the forward record for a member", () => {
  it("is not asked for: a member outside the research audience lands on Today", async () => {
    desk = await mountDesk("user", "/desk/research/forward-record");
    expect(desk.calls).not.toContain("desk.outlookForward");
    expect(desk.host.querySelector("[data-forward-counts]")).toBeNull();
    expect(desk.host.querySelector("h1")?.textContent).not.toBe("Forward record");
  });
});
