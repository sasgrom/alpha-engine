// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
// one role for the file: the signed-in user is cached between mounts (the member view is in DeskApp.member.test.tsx)
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const stat = (root: Element, label: string) => [...root.querySelectorAll(".desk-stat")].find((node) => node.querySelector("span")?.firstChild?.textContent === label) ?? null;
const click = async (button: Element) => {
  const { act } = await import("react");
  await act(async () => (button as HTMLButtonElement).click());
};

describe("the company's earnings history", () => {
  it("sums up the record and draws every report", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Reports measured");
    const card = desk.host.querySelector("[data-earnings-history]")!;
    expect(stat(card, "Reports measured")!.querySelector("strong")!.textContent).toBe("3");
    expect(stat(card, "Usual move")!.querySelector("strong")!.textContent).toBe("3.1%");
    expect(stat(card, "Rose on the report")!.querySelector("strong")!.textContent).toBe("2 of 3");
    expect(stat(card, "After a fall, to the next report")!.querySelector("strong")!.textContent).toBe("+9.6% median of 1");
    // the record against the analysts' consensus: one beat, one miss, and the reaction after each
    expect(stat(card, "Beat the consensus")!.querySelector("strong")!.textContent).toBe("1 of 2");
    expect(stat(card, "Reaction after a miss")!.querySelector("strong")!.textContent).toBe("\u22127.3% median of 1");
    // three reactions above, three moves to the next report below (the latest still running)
    expect(card.querySelectorAll("svg rect")).toHaveLength(6);
  });

  it("lists the reports in a table, the running move marked and an untimed release named", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Reports measured");
    const table = [...desk.host.querySelectorAll("button")].find((button) => button.textContent === "Table" && button.closest(".desk-card")?.querySelector("h2")?.textContent === "Earnings history")!;
    await click(table);
    const rows = [...desk.host.querySelectorAll("[data-earnings-history] tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent));
    expect(rows).toHaveLength(3);
    expect(rows[0].slice(0, 7)).toEqual(["Nov 5, 2026", "after the close", "1.85 vs 1.77", "+$0.08", "+3.1%", "+0.4%", "+1.2% running"]);
    // Alpha Vantage's own pair is marked, and the release's own figure is named on the cell
    expect(rows[1].slice(2, 4)).toEqual(["1.41 vs 1.44 ³", "\u2212$0.03"]);
    const cell = desk.host.querySelectorAll("[data-earnings-history] tbody tr")[1].querySelectorAll("td")[2];
    expect(cell.getAttribute("title")).toBe("Alpha Vantage's own figures: 1.41 reported against 1.44 expected, on its own definition (the release printed 1.57)");
    expect(desk.host.querySelectorAll("[data-earnings-history] tbody tr")[0].querySelectorAll("td")[2].getAttribute("title")).toBe("Consensus 1.77 (Yahoo) against the release's adjusted EPS of 1.85; Alpha Vantage held 1.74");
    expect(rows[2].slice(1, 4)).toEqual(["time not known ²", "—", "—"]);
    expect(rows[1][8]).toBe("+9.6%");
  });

  it("shows nothing for a company without a measured history", async () => {
    desk = await mountDesk("admin", "/desk/company/NVDA", "Key statistics");
    const titles = () => [...desk!.host.querySelectorAll(".desk-card h2")].map((node) => node.textContent);
    await waitUntil(() => !titles().includes("Earnings history"));
    expect(titles()).toContain("Key statistics");
  });
});

describe("the earnings seasons by sector", () => {
  it("sets each sector's usual move against its own over all seasons, and waits for running moves", async () => {
    desk = await mountDesk("admin", "/desk/research/earnings", "Seasons by sector");
    await waitUntil(() => desk!.host.querySelector("[data-earnings-seasons] tbody tr") !== null);
    const rows = () => [...desk!.host.querySelectorAll("[data-earnings-seasons] tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent));
    // Q3 2026: Information Technology 6.8% against its median 5.4% of the two seasons, more than a quarter above
    expect(rows()[1]).toEqual(["Information Technology", "140", "55%", "+0.4%", "6.8% ▲", "5.4%", "+0.2%", "running · 5 of 140 done"]);
    // 50 of 900 moves to the next report done: the season's figure waits for half of them
    expect(rows()[0][7]).toBe("running · 50 of 900 done");
    const { act } = await import("react");
    const select = desk.host.querySelector<HTMLSelectElement>("select[aria-label='Season']")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, "2026-06-30");
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(rows()[0].slice(1, 2)).toEqual(["1,200"]);
    expect(rows()[0][7]).toBe("+1.1% · 1,180");
    // the page's index filter reads the seasons of the Russell 1000's members
    const russell = [...desk.host.querySelectorAll("button")].find((button) => button.textContent?.startsWith("Russell 1000 ·"))!;
    await click(russell);
    expect(rows()[0].slice(0, 2)).toEqual(["All sectors", "1,150"]);
    expect(desk.host.textContent).toContain("Every earnings release of 1,004 Russell 1000 companies");
  }, 15_000);
});
