// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one follows a second company.
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the watchlist with a Russell 1000 company outside the S&P 500", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
  });

  it("lists a followed Russell company with its price and page, and finds Russell companies to follow", async () => {
    desk = await mountDesk("admin", "/desk/watchlist", "2 followed");
    const row = [...desk.host.querySelectorAll("tbody tr")].find((node) => node.textContent?.includes("LAMR"))!;
    expect(row.querySelector("a")?.getAttribute("href")).toBe("/desk/company/LAMR");
    expect(row.textContent).not.toContain("outside the covered companies");
    expect(row.textContent).toContain("$100.00");
    const input = desk.host.querySelector('input[aria-label="Follow a company"]') as HTMLInputElement;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "First Horizon");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    // the search reaches the other Russell companies
    expect([...desk.host.querySelectorAll(".desk-menu button .desk-ticker")].map((node) => node.textContent)).toEqual(["FHN"]);
  });

  it("shows the followed Russell company with its price on the Today page", async () => {
    desk = await mountDesk("admin");
    // the watchlist's card of the company (the map and the movers show it too, every company being on Today)
    const tile = [...desk.host.querySelectorAll('a.desk-card[href="/desk/company/LAMR"]')].find((node) => node.textContent?.includes("Lamar"));
    expect(tile?.textContent).toContain("$100.00");
    expect(tile?.textContent).not.toContain("Outside the index");
  });
});
