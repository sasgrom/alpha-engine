// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and the owner's mount reads the guidance.
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const lines = (host: HTMLElement, kind: string) => [...host.querySelectorAll(`[data-alert="${kind}"]`)].map((node) => node.textContent ?? "");

describe("the watchlist's alerts for a member", () => {
  it("gives a member the report and the purchases without the guidance readings", async () => {
    desk = await mountDesk("user", "/desk/watchlist", "1 followed");
    const host = desk.host;
    await waitUntil(() => lines(host, "insider").length > 0, 3000);
    expect(lines(host, "reported")[0]).not.toContain("Guided");
    expect(desk.calls).not.toContain("desk.guidanceRecent");
  });
});
