// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "../../desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const text = (host: HTMLElement, selector: string) => host.querySelector(selector)?.textContent ?? "";

// a file of its own: the desk keeps a query's answer between mounts
describe("the method library for a member, without the profile file", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.noStatements = false;
  });

  it("says that the tests' results are not on file, and shows no level of its own", async () => {
    DESK_DATA.noStatements = true;
    desk = await mountDesk("user", "/desk/research/library/methods", "Every published method read on a company's own statements and price");
    const host = desk.host;
    await waitUntil(() => text(host, '[data-our-test="flags"]').includes("not on file"));
    expect(text(host, '[data-our-test="tilt"]')).toContain("The tests' results are not on file.");
    expect(host.querySelector('tr[data-entry="flag-mscore"] [data-rule]')).toBeNull();
    expect(host.querySelector('tr[data-entry="flag-mscore"] [data-test]')).toBeNull();
    // the lines themselves need no file
    expect(text(host, 'tr[data-entry="flag-mscore"]')).toContain("Earnings manipulation score");
    expect(host.querySelectorAll("[data-method]")).toHaveLength(15);
    // the owner's build notes are not a member's, and the Library lists the page for everyone
    expect(host.querySelector(".desk-devnotes")).toBeNull();
    desk.unmount();
    desk = await mountDesk("user", "/desk/research/library", "Research · methods, full records and tools");
    expect(desk.host.querySelector('a[href="/desk/research/library/methods"]')).not.toBeNull();
  });
});
