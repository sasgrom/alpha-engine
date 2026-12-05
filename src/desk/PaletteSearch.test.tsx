// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { definitionEntries, evidenceEntries, findEntries } from "./CommandPalette";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { SIGNAL_FAMILIES } from "./evidence";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

describe("one search across companies, pages, definitions and results", () => {
  const entries = [
    { id: "a", title: "Short interest", text: "the share of shares sold short", path: "/a" },
    { id: "b", title: "Insider trades", text: "purchases and sales; short-swing profits", path: "/b" },
    { id: "c", title: "Momentum", text: "twelve months less the last", path: "/c" },
  ];

  it("puts a title match first, needs every word, and nothing for a single letter", () => {
    expect(findEntries(entries, "short", 5).map((entry) => entry.id)).toEqual(["a", "b"]);
    expect(findEntries(entries, "short sold", 5).map((entry) => entry.id)).toEqual(["a"]);
    expect(findEntries(entries, "s", 5)).toEqual([]);
    expect(findEntries(entries, "short", 1).map((entry) => entry.id)).toEqual(["a"]);
    // a definition opens its entry of the factor wiki; a result its card on the Signals page
    expect(definitionEntries([{ key: "accruals", name: "Accruals", shortHint: "", wiki: "", formula: "" }])[0].path).toBe("/desk/research/library/factors#accruals");
    expect(evidenceEntries(SIGNAL_FAMILIES.slice(0, 1))[0].path).toBe(`/desk/research#${SIGNAL_FAMILIES[0].id}`);
  });

  it("finds a measured result for the owner and opens its card on the Signals page", async () => {
    desk = await mountDesk("admin");
    const host = desk.host;
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
    });
    const input = host.querySelector<HTMLInputElement>("[cmdk-input]")!;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setValue.call(input, "13F");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await waitUntil(() => [...host.querySelectorAll("[cmdk-group-heading]")].some((heading) => heading.textContent === "Measured"), 3000);
    const item = [...host.querySelectorAll("[cmdk-item]")].find((node) => node.textContent?.includes("Institutional accumulation (13F)"));
    expect(item).toBeTruthy();
    await act(async () => { (item as HTMLElement).click(); });
    await waitUntil(() => host.querySelector("#institutions") !== null, 3000);
    expect(host.querySelector("#institutions")!.className).toContain("desk-signal-target");
    // the owner's search also reads the manual and opens it at the section
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }));
    });
    const again = host.querySelector<HTMLInputElement>("[cmdk-input]")!;
    act(() => {
      setValue.call(again, "scheduler");
      again.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await waitUntil(() => [...host.querySelectorAll("[cmdk-group-heading]")].some((heading) => heading.textContent === "Manual"), 3000);
    const section = [...host.querySelectorAll("[cmdk-item]")].find((node) => node.textContent?.includes("Restarting the scheduler"));
    await act(async () => { (section as HTMLElement).click(); });
    await waitUntil(() => host.querySelector("#restarting-the-scheduler") !== null, 3000);
    expect(desk.calls).toContain("admin.manualContent");
  });
});

describe("the manual in the search", () => {
  it("lists the manual's second and third level sections, each opening the manual at its heading", async () => {
    const { manualEntries } = await import("./CommandPalette");
    const entries = manualEntries("# Manual\n\n## Daily operations\n\nThe scheduler runs the jobs.\n\n### Restarting the scheduler\n\nOnly when no job runs.\n\n#### Deep detail\n\nNot listed.", "engine-manual-en");
    expect(entries.map((entry) => [entry.title, entry.path])).toEqual([
      ["Daily operations", "/desk/admin?tab=manuals&manual=engine-manual-en#daily-operations"],
      ["Restarting the scheduler", "/desk/admin?tab=manuals&manual=engine-manual-en#restarting-the-scheduler"],
    ]);
    expect(findEntries(entries, "scheduler", 5).map((entry) => entry.title)).toEqual(["Restarting the scheduler", "Daily operations"]);
  });
});
