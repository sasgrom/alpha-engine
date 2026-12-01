// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the company outlook, for a member", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("is the owner's: a member is told so and nothing is asked of the server", async () => {
    desk = await mountDesk("user", "/desk/company/AAPL/outlook", "The outlook is for the owner");
    expect(desk.calls).not.toContain("desk.companyOutlook");
    expect(desk.calls).not.toContain("desk.outlookCompanies");
    expect(desk.host.querySelector(".desk-views")).toBeNull();
  });
});
