// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one needs the Russell companies in the snapshot.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the business economics of a bank", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
  });

  it("are not formed, and the card says why", async () => {
    desk = await mountDesk("admin", "/desk/company/FHN", "Business economics");
    const card = () => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "Business economics")!;
    await waitUntil(() => !!card());
    expect(card().querySelector("[data-econ-unread]")!.textContent).toBe(
      "Not formed for banks, insurers, brokers, lenders, investment firms and real estate trusts: the sources of these measurements set financial companies aside, because debt is their raw material and not their financing.",
    );
    expect(card().querySelector("table")).toBeNull();
    // nor is the price read against statements the measurements leave out: that card is absent
    expect([...desk!.host.querySelectorAll("section.desk-card h2")].some((title) => title.textContent === "What the price assumes")).toBe(false);
  });
});
