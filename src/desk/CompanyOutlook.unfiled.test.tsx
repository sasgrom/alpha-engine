// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
beforeEach(() => {
  DESK_DATA.outlookUnfiled = true;
});
afterEach(() => {
  desk?.unmount();
  desk = null;
  DESK_DATA.outlookUnfiled = false;
});

describe("the company outlook after a report whose 10-Q is not filed yet", () => {
  it("says that the theses reading the statements wait for the filing", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => (desk!.host.textContent ?? "").includes("Last report"));
    const last = [...desk.host.querySelectorAll(".desk-ol-facts > div")].find((fact) => fact.querySelector("span")?.textContent === "Last report")!;
    expect(last.querySelector("em")?.textContent).toMatch(/^\d+ days ago · its 10-Q or 10-K is not filed yet: the theses that read the statements wait for it$/);
  });
});
