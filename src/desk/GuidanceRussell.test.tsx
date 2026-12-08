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

  it("reads every company we hold by default and filters the same record by the index lists", async () => {
    desk = await mountDesk("admin", "/desk/research/guidance", "Changes of guidance");
    const changes = () => [...desk!.host.querySelectorAll("[data-guidance-changes] tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent?.trim()));
    await waitUntil(() => changes().length > 0);
    const press = async (label: string) => {
      const button = [...desk!.host.querySelectorAll("[aria-label='Index'] button")].find((item) => item.textContent?.startsWith(`${label} ·`)) as HTMLButtonElement;
      await act(async () => button.click());
    };
    const select = desk.host.querySelector("select[aria-label='Measure']") as HTMLSelectElement;
    // the measure list counts the list's changes: Lamar's capital spending is among every company's
    const capex = () => [...select.options].find((option) => option.value === "capex")?.textContent;
    expect(capex()).toBe("Capital spending · 1");
    await press("S&P 500");
    expect(capex()).toBe("Capital spending · 0");
    await press("Russell 1000");
    expect(capex()).toBe("Capital spending · 1");
    await act(async () => {
      select.value = "all";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(changes().map((row) => [row[1], row[2], row[6], row[7]])).toContainEqual(["LAMR", "Capital spending", "about $1.2B", "+9.1%"]);
    await press("S&P 500");
    expect(changes().map((row) => row[1])).not.toContain("LAMR");
  });
});
