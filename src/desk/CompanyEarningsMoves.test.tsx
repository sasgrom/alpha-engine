// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const stat = (label: string) => [...desk!.host.querySelectorAll(".desk-stat")].find((node) => node.querySelector("span")?.textContent === label) ?? null;

describe("the company Earnings card against what the options priced, for the owner", () => {
  it("sets the last report's move against the eve's straddle, with the company's record", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Against what the options priced");
    expect(stat("Against what the options priced")!.querySelector("strong")!.textContent).toBe("priced ±5.0% · moved 0.62× that");
    expect(stat("Against what the options priced")!.getAttribute("title")).toContain("the straddle to Nov 6, 2026 cost 5.0% of the price");
    expect(stat("Reports that moved more than priced")!.querySelector("strong")!.textContent).toBe("1 of 2 since Jul 30 · median 0.86×");
  });

  it("prices the coming report from the latest evening chain", async () => {
    desk = await mountDesk("admin", "/desk/company/NVDA", "Options price for the next report");
    await waitUntil(() => stat("Options price for the next report") !== null);
    expect(stat("Options price for the next report")!.querySelector("strong")!.textContent).toBe("±9.1% · to Nov 20 (10 days)");
    expect(stat("Against what the options priced")).toBeNull();
  });
});
