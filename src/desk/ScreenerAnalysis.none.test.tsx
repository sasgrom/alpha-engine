// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
beforeEach(() => { DESK_DATA.noAnalysis = true; });
afterEach(() => {
  desk?.unmount();
  desk = null;
  DESK_DATA.noAnalysis = false;
});

const headers = () => [...desk!.host.querySelectorAll("thead th")].map((cell) => cell.textContent?.trim());
const note = () => desk!.host.querySelector("[data-analysis-note]")?.textContent ?? "";

describe("the Screener before the analysis file is built", () => {
  it("keeps the columns, leaves them blank and says the file is not built", async () => {
    desk = await mountDesk("user", "/desk/screener?view=analysis", "3 of 3 companies");
    await waitUntil(() => note().includes("has not been built yet"));
    expect(headers()).toContain("Magic rank");
    const apple = [...desk.host.querySelectorAll("tbody tr")].find((row) => row.querySelector(".desk-ticker")?.textContent?.startsWith("AAPL"))!;
    const cells = [...apple.querySelectorAll("td")].map((cell) => cell.textContent?.trim());
    expect(cells[headers().indexOf("Buffett")]).toBe("—");
    expect(cells[headers().indexOf("F-score")]).toBe("—");
    // the screens are listed without counts
    const options = [...(desk.host.querySelector('select[aria-label="Reference screens"]') as HTMLSelectElement).options].map((option) => option.textContent);
    expect(options).toContain("Magic formula");
    expect(desk.host.querySelector(".desk-screen-reference")).toBeNull();
  });

  it("lists no company for a reference screen it cannot form", async () => {
    desk = await mountDesk("user", "/desk/screener?ref=magic", "0 of 3 companies");
    await waitUntil(() => note().includes("has not been built yet"));
    expect(desk.host.querySelector(".desk-screen-reference")).toBeNull();
    expect(note()).toContain("those columns and the reference screens are empty");
  });
});
