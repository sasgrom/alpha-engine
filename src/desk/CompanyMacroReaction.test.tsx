// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("a company's measured reactions to rates, oil, the dollar and credit", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });
  const card = () => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "Risk and returns")!;
  const block = () => card()?.querySelector("[data-macro-reaction]");
  const stat = (channel: string) => block()!.querySelector(`[data-channel="${channel}"]`)!;

  it("states each reaction for the round move, greys the ones inside two errors and gives the three years before, the whole move and the market's own", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Risk and returns");
    await waitUntil(() => !!block());
    expect(desk.queried.find((call) => call.procedure === "desk.companyMacroReaction")?.input).toEqual({ cik: 320193 });
    expect(block()!.textContent).toContain("in a straight line from 728 sessions to Nov 25, 2026 · a description of the past, not a forecast");
    // -0.04 a point of yield: -2.0% for half a point; the three years before -0.06 a point = -3.0%
    // with the market: -0.04 + 1.1 x -0.036 = -0.0796 a point, -4.0%; the market itself -0.036 a point, -1.8%
    expect(stat("rates").textContent).toBe("10-year yield +50 bpbeyond two errors (t −3.1) · three years before −3.0%with the market −4.0% · the market itself −1.8%−2.0%");
    expect(stat("rates").querySelector("[data-whole]")!.getAttribute("title")).toBe("The share's whole move on such a day: the same regression without the market's return (t −5.1). The market itself: SPY on the four series alone (t −5.1).");
    expect(stat("rates").querySelector("strong")!.className).toBe("desk-down");
    expect(stat("oil").textContent).toBe("Oil +10%beyond two errors (t −2.4) · three years before +0.1%, inside two errorswith the market −0.7% · the market itself −0.2%, inside two errors−0.5%");
    // the dollar's slope has a t of 0.5: shown, but grey
    expect(stat("usd").textContent).toBe("Dollar +2.5%inside two errors (t +0.5) · three years before −0.5%, inside two errorswith the market −0.9%, inside two errors · the market itself −1.0%+0.2%");
    expect(stat("usd").querySelector("strong")!.className).toBe("desk-muted");
    // the spread has no earlier window
    expect(stat("credit").textContent).toBe("High-yield spread +50 bpbeyond two errors (t −2.6)with the market −6.7% · the market itself −4.7%−1.5%");
    expect(block()!.querySelector("a")!.getAttribute("href")).toBe("/desk/research/macro");
    // the reactions have their own window: they stay when the price chart shows one day
    const oneDay = [...desk.host.querySelectorAll("button")].find((button) => button.textContent === "1D")!;
    act(() => oneDay.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    await waitUntil(() => card().textContent?.includes("Choose a range of one month or longer") ?? false);
    expect(stat("rates").querySelector("strong")!.textContent).toBe("−2.0%");
  });
});
