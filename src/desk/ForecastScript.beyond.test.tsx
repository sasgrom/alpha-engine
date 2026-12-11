// @vitest-environment jsdom
import { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const pick = (desk: MountedDesk, label: string) => {
  const button = [...desk.host.querySelectorAll("#forecast-script button")].find((node) => node.textContent === label);
  if (!button) throw new Error(`no button ${label}`);
  act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
};
const note = (desk: MountedDesk, label: string) =>
  [...desk.host.querySelectorAll("[data-forecast-tiles] .desk-kpi")].find((item) => item.querySelector(".desk-kpi-label")?.textContent === label)?.querySelector(".desk-kpi-note")?.textContent;

describe("the forecast script of a company with one quarter beyond its revenue (set-up ib2, section 21)", () => {
  let desk: MountedDesk | null = null;
  // the query cache is the file's, so this state has a file of its own
  beforeAll(() => { DESK_DATA.forecast = "beyond"; });
  afterAll(() => { DESK_DATA.forecast = "full"; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("estimates the margin and says the record leaves that quarter out", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    pick(desk, "Net margin");
    await waitUntil(() => desk!.host.querySelector('[data-forecast-build="margin"]') !== null);
    expect(desk.host.querySelector('[data-forecast-beyond-note="margin"]')!.textContent).toBe(
      "Net income stood beyond the revenue itself in 1 of this company's last 8 reported quarters: the record leaves that quarter out (set-up ib2, section 21).",
    );
    expect(note(desk, "Net income to common")).toBe("Year-ago quarter: 24.0%");
  });

  it("makes no figure from a quarter before beyond the revenue, and says so", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Forecast script");
    await waitUntil(() => desk!.host.querySelector("[data-forecast-build]") !== null);
    pick(desk, "Operating margin");
    await waitUntil(() => desk!.host.querySelector('[data-forecast-beyond="operating"]') !== null);
    expect(desk.host.querySelector('[data-forecast-beyond="operating"]')!.textContent).toBe(
      "No operating margin estimate: operating income stood beyond the revenue itself in the quarter before, which the record reads, and no figure is made from such a quarter (set-up ib2, section 21); no statement of the company that the script uses stands for this quarter.",
    );
    expect(note(desk, "Operating income")).toBe("No estimate: operating income stood beyond the revenue itself in the quarter before");
  });
});
