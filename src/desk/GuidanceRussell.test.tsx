// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one needs the Russell companies in the snapshot.
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the Guidance page's list of companies", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
  });

  it("shows the Russell 1000 companies outside the S&P 500 as a filter of the same record", async () => {
    desk = await mountDesk("admin", "/desk/research/guidance", "Changes of guidance");
    const changes = () => [...desk!.host.querySelectorAll("[data-guidance-changes] tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent?.trim()));
    await waitUntil(() => changes().length > 0);
    const button = [...desk.host.querySelectorAll("[aria-label='Companies'] button")].find((item) => item.textContent === "Other Russell 1000") as HTMLButtonElement;
    await act(async () => button.click());
    const select = desk.host.querySelector("select[aria-label='Measure']") as HTMLSelectElement;
    // the measure list counts the list's changes: Lamar's capital spending only
    expect([...select.options].find((option) => option.value === "capex")?.textContent).toBe("Capital spending · 1");
    await act(async () => {
      select.value = "all";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(changes().map((row) => [row[1], row[2], row[6], row[7]])).toEqual([["LAMR", "Capital spending", "about $1.2B", "+9.1%"]]);
    // the counts follow the list and the measure: one raise in the last 90 days, Lamar's
    expect(desk.host.textContent).toContain("Raised, last 90 days1");
  });
});
