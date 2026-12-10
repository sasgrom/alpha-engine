// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import type { DeskOptionHistory } from "@contracts/desk-company";
// one role for the file: the signed-in user is cached between mounts (the member view is in DeskApp.member.test.tsx)
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { pts, seriesPoints, standingText } from "./pages/company/ImpliedVolatility";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const stat = (root: Element, label: string) => [...root.querySelectorAll(".desk-stat")].find((node) => node.querySelector("span")?.firstChild?.textContent === label) ?? null;

describe("the company's implied volatility", () => {
  it("states today's reading, its place in the year and the term, and draws both lines", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Place in its year's range");
    const card = desk.host.querySelector("[data-implied-volatility]")!;
    // 24.0% now, 22.8% five readings before
    expect(stat(card, "Implied, 30 days")!.querySelector("strong")!.textContent).toBe("24.0% · +1.2 in five readings");
    // (24.0 − 15.0) / (37.5 − 15.0) = 40% of the year's range
    expect(stat(card, "Place in its year's range")!.querySelector("strong")!.textContent).toBe("40%");
    expect(stat(card, "Place in its year's range")!.textContent).toContain("15.0% to 37.5% over 210 readings · middle of its year · above 45% of them");
    expect(stat(card, "Implied − realized")!.querySelector("strong")!.textContent).toBe("−2.7%");
    expect(stat(card, "Term: 30 · 60 · 91 days")!.querySelector("strong")!.textContent).toBe("24.0% · 23.2% · 22.8%");
    expect(stat(card, "Term: 30 · 60 · 91 days")!.textContent).toContain("falling: the near term is priced higher");
    expect(stat(card, "Skew, 25 delta")!.querySelector("strong")!.textContent).toBe("+2.4");
    // implied and realized lines, and the seam where Schwab's chains take over
    const paths = [...card.querySelectorAll("svg path")].map((node) => node.getAttribute("d") ?? "");
    expect(paths).toHaveLength(2);
    // seven readings each; a line breaks where readings are more than ten days apart (the fixture's are quarters apart)
    expect(paths.every((d) => d.startsWith("M") && (d.match(/[ML]/g) ?? []).length === 7)).toBe(true);
    expect(card.textContent).toContain("Schwab chains →");
    // AAPL's Options card offers the chain already: this card does not repeat it
    expect([...card.querySelectorAll("button")].some((button) => button.textContent === "Open the option chain")).toBe(false);
    expect([...desk.host.querySelectorAll("button")].filter((button) => button.textContent === "Open the option chain")).toHaveLength(1);
    expect(desk.calls).toContain("desk.companyOptionHistory");
  });

  it("shows nothing for a company without option readings", async () => {
    desk = await mountDesk("admin", "/desk/company/NVDA", "Key statistics");
    await waitUntil(() => desk!.calls.includes("desk.companyOptionHistory"));
    const titles = () => [...desk!.host.querySelectorAll(".desk-card h2")].map((node) => node.textContent);
    await waitUntil(() => !titles().includes("Implied volatility"));
    expect(titles()).toContain("Key statistics");
  });
});

describe("implied volatility helpers", () => {
  it("names where a reading stands in its year", () => {
    expect(standingText(0.85)).toBe("high for its year");
    expect(standingText(0.2)).toBe("low for its year");
    expect(standingText(0.5)).toBe("middle of its year");
    expect(standingText(null)).toBe("");
  });

  it("writes a change in points, with no minus sign on a change that rounds to nothing", () => {
    expect(pts(0.012)).toBe("+1.2");
    expect(pts(-0.0123)).toBe("−1.2");
    expect(pts(-0.0001)).toBe("±0.0");
    expect(pts(null)).toBe("—");
  });

  it("keeps the readings of the chosen range, counted back from the latest session", () => {
    const history = { sessions: ["2019-03-01", "2025-11-09", "2025-11-11", "2026-11-10"], iv30: [0.3, 0.2, 0.21, 0.24], rv21: [null, 0.18, 0.19, 0.267] } as unknown as DeskOptionHistory;
    expect(seriesPoints(history, "1y").map((point) => point.date)).toEqual(["2025-11-11", "2026-11-10"]);
    expect(seriesPoints(history, "3y")).toHaveLength(3);
    expect(seriesPoints(history, "all")[0]).toEqual({ date: "2019-03-01", iv: 0.3, rv: null });
  });
});
