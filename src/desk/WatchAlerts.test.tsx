// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
});

const lines = (host: HTMLElement, kind: string) => [...host.querySelectorAll(`[data-alert="${kind}"]`)].map((node) => node.textContent ?? "");

describe("the watchlist's alerts", () => {
  it("shows the owner a followed company's report with its guidance and its insiders' purchases, joined by filing day", async () => {
    desk = await mountDesk("admin", "/desk/watchlist", "1 followed");
    const host = desk.host;
    await waitUntil(() => lines(host, "insider").length > 0 && lines(host, "reported").some((line) => line.includes("Guided")), 3000);
    const reported = lines(host, "reported");
    expect(reported).toHaveLength(1);
    expect(reported[0]).toContain("AAPL");
    expect(reported[0]).toContain("first reaction +3.1%");
    expect(reported[0]).toContain("Guided rev.");
    const insider = lines(host, "insider");
    expect(insider).toEqual([expect.stringContaining("bought $375K on the market in 2 purchases")]);
    expect(insider[0]).toContain("filed Nov 6");
    expect(host.querySelector('[data-alert="insider"] a[href="/desk/insider/1214128"]')).not.toBeNull();
    expect(desk.queried.find((call) => call.procedure === "desk.watchInsiderBuys")?.input).toEqual({ ciks: [320193] });
  });

  it("counts the alerts on the Today page's watchlist card", async () => {
    desk = await mountDesk("admin");
    const host = desk.host;
    await waitUntil(() => [...host.querySelectorAll('a[href="/desk/watchlist"]')].some((link) => /\d alerts? · Manage/.test(link.textContent ?? "")), 3000);
  });
});
