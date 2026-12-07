// @vitest-environment jsdom
// Its own file: the query cache is shared by the mounts of one test file, and this one needs the Russell companies in the snapshot.
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "../../desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the measured share reactions of the Russell 1000 companies outside the S&P 500", () => {
  let desk: MountedDesk | null = null;
  beforeEach(() => {
    DESK_DATA.russellFollowed = true;
  });
  afterEach(() => {
    desk?.unmount();
    desk = null;
    DESK_DATA.russellFollowed = false;
  });

  const rows = () => [...desk!.host.querySelectorAll("[data-macro-reactions] tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent ?? ""));
  const tickers = () => [...desk!.host.querySelectorAll("[data-macro-reactions] tbody tr .desk-ticker")].map((item) => item.textContent);
  const firstCount = () => desk!.host.querySelector("[data-macro-reaction-counts] .desk-kpi-value")?.textContent;
  const press = async (label: string) => {
    const button = [...desk!.host.querySelectorAll("button")].find((item) => item.textContent?.trim() === label);
    expect(button, label).toBeTruthy();
    await act(async () => { (button as HTMLElement).click(); });
  };

  it("reads the other list alone and both lists together", async () => {
    desk = await mountDesk("admin", "/desk/research/macro", "Measured share reaction");
    await waitUntil(() => !!desk!.host.querySelector("[data-macro-reactions]"));
    // the S&P 500 view does not count the Russell companies
    expect(firstCount()).toBe("2 of 3");
    await press("Other Russell 1000");
    expect(firstCount()).toBe("2 of 2");
    // Lamar -0.10 a point of yield = -5.0% for half a point; First Horizon +2.5%, with no earlier window
    expect(tickers()).toEqual(["LAMR", "FHN"]);
    expect(rows()[0][1]).toBe("Real Estate");
    expect(rows()[0][2]).toBe("−5.0%");
    expect(rows()[0][6]).toBe("−6.0%");
    expect(rows()[1][2]).toBe("+2.5%");
    expect(rows()[1][6]).toBe("—");
    await press("Both");
    expect(firstCount()).toBe("4 of 5");
    expect(tickers()).toEqual(["LAMR", "AAPL", "FHN", "NVDA"]);
  });
});
