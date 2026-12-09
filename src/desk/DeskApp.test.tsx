// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { mountDesk, OPS_HEALTH, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("desk view for the owner", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("opens on Today with the brief, the owner's navigation and no development leftovers", async () => {
    desk = await mountDesk("admin");
    const nav = [...desk.host.querySelectorAll(".desk-nav a")].map((link) => link.textContent);
    expect(nav).toEqual(["Today", "Markets", "Bonds", "News", "Screener", "Research", "Flows", "Watchlist", "Portfolio", "Engine", "Operations"]);
    const text = desk.host.textContent ?? "";
    expect(text).toContain("Nvidia");
    expect(text).toContain("Your watchlist");
    expect(text).toContain("10-year Treasury");
    // the macro rows: the trend, and the next publication from FRED's release calendar where it fits the series
    const rate = desk.host.querySelector("[data-macro=DGS10]")!;
    expect(rate.querySelector("svg[role=img]")?.getAttribute("aria-label")).toBe("10-year Treasury: the last year");
    expect(rate.textContent).toContain("Next Nov 9");
    expect(rate.textContent).toContain("+0.02 pt");
    expect(desk.host.querySelector("[data-macro=CPIAUCSL]")?.textContent).toContain("Next Dec 10 (November)");
    expect(desk.host.querySelector("[data-macro=UNRATE]")?.textContent).toContain("Next not in FRED's calendar yet");
    for (const leftover of ["Legacy", "ALPHA-BAYES", "Stage 1", "D27", "Mission Control"]) expect(text).not.toContain(leftover);
    expect(desk.host.querySelector(".desk-root")?.getAttribute("data-theme")).toMatch(/^(light|dark)$/);
    // the slow dashboard counters are never requested by the desk
    expect(desk.calls).not.toContain("dashboard.stats");
    // the owner sees the build notes of the page, collapsed
    expect(desk.host.querySelector(".desk-devnotes summary")?.textContent).toContain("Build notes");
    // healthy operations: no banner
    expect(desk.host.querySelector(".desk-banner[role=alert]")).toBeNull();
  });

  it("says when the closing prices were updated (live prices: DeskLive.test.tsx)", async () => {
    desk = await mountDesk("admin");
    expect(desk.host.querySelector(".desk-eyebrow")?.textContent).toMatch(/Close · updated \d{1,2}:\d{2}/);
    expect(desk.host.querySelector(".desk-footer")?.textContent).toMatch(/Market data through .* · updated \d{1,2}:\d{2}/);
  });

  it("puts failed collection in a banner the owner cannot miss, with a link to Operations", async () => {
    OPS_HEALTH.alerts = [
      { level: "error", code: "market-run-missing", text: "The market run of 2026-11-12 has not completed: prices and the desk were last rebuilt 2026-11-12 05:00 Pacific." },
      { level: "warning", code: "push-failed", text: "Production upload failed for Schwab REST daily snapshot; local data is up to date." },
    ];
    try {
      desk = await mountDesk("admin");
      await waitUntil(() => !!desk!.host.querySelector(".desk-banner[role=alert]"));
      const banner = desk.host.querySelector(".desk-banner[role=alert]")!;
      expect(banner.className).toContain("ops-error");
      expect(banner.textContent).toContain("The market run of 2026-11-12 has not completed");
      expect(banner.textContent).toContain("Production upload failed");
      expect(banner.querySelector("a")?.getAttribute("href")).toBe("/desk/operations");
    } finally {
      OPS_HEALTH.alerts = [];
    }
  });

  it("shows the signal ledger with its evidence status and today's readings", async () => {
    desk = await mountDesk("admin", "/desk/research", "First reaction to an earnings release");
    const text = desk.host.textContent ?? "";
    expect([...desk.host.querySelectorAll(".desk-subnav a")].map((link) => link.textContent)).toEqual(["Signals", "Earnings", "Guidance", "Volatility", "Macro", "Ownership", "Library", "Release reading", "Forward record"]);
    expect(text).toContain("Candidate, not yet confirmed");
    expect(text).toContain("Measured: nothing beyond noise");
    expect(text).toContain("Highest 12-month return skipping the last month");
    expect(desk.host.querySelectorAll(".desk-signal").length).toBeGreaterThanOrEqual(12);
  });

  it("shows what the funds bought and sold by sector from the fund books, not the old 13F table", async () => {
    desk = await mountDesk("admin", "/desk/research/ownership", "Institutions by sector");
    await waitUntil(() => (desk!.host.textContent ?? "").includes("Bought less sold"));
    const rows = [...desk.host.querySelectorAll("section, .desk-card")].find((node) => node.querySelector("h2, h3")?.textContent === "Institutions by sector")?.querySelectorAll("tbody tr") ?? [];
    expect([...rows].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent))).toEqual([
      ["Information Technology", "$3.00T", "$70.00B", "$30.00B", "+$40.00B"],
      ["Energy", "$1.00T", "$20.00B", "$40.00B", "−$20.00B"],
    ]);
    expect(desk.host.textContent).not.toContain("Dry-run excess");
  });

  it("prices a coming report on Today from the latest evening chain", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-11T18:00:00Z"));
    try {
      desk = await mountDesk("admin", "/desk", "Coming up");
      const card = [...desk.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "Coming up")!;
      const nvda = () => [...card.querySelectorAll(".desk-list-row")].find((row) => row.textContent?.includes("NVDA"));
      await waitUntil(() => nvda()?.textContent?.includes("±9.1% implied") ?? false);
      expect(nvda()!.querySelector(".desk-badge")?.getAttribute("title")).toContain("straddle to Nov 20");
    } finally {
      vi.useRealTimers();
    }
  });

  it("says on Today what each just-reported company did to its guidance", async () => {
    desk = await mountDesk("admin", "/desk", "Just reported");
    const card = [...desk.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "Just reported")!;
    await waitUntil(() => !!card.querySelector("[data-guidance='AAPL']"));
    const row = (ticker: string) => [...card.querySelectorAll(".desk-list-row")].find((item) => item.querySelector(".desk-ticker")?.textContent === ticker)!;
    // the revision dated to the report, not the one of May
    expect(row("AAPL").querySelector("[data-guidance]")!.textContent).toBe("Guided rev. +2.5%");
    expect(row("AAPL").querySelector("[data-guidance]")!.getAttribute("title")).toBe("Revenue FY 2026: $400.0B to $410.0B → $410.0B to $420.0B (+2.5%)");
    expect(row("NVDA").textContent).toContain("Guided EPS −10.0%");
    // a report without new figures says nothing; the subtitle says what the list shows
    expect(row("MSFT").querySelector("[data-guidance]")).toBeNull();
    expect(card.textContent).toContain("what each did to its guidance");
    expect(desk.host.querySelectorAll("section.desk-card a a")).toHaveLength(0);
  });

  it("lists reports with the reaction, the surprise against consensus and the move since", async () => {
    // "Coming up" counts from today: hold the clock at the fixture's session (only Date, timers stay real)
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-11T18:00:00Z"));
    try {
      desk = await mountDesk("admin", "/desk/research/earnings", "Median reaction");
      const text = desk.host.textContent ?? "";
      expect(text).toContain("Reported in 14 days3");
      expect(text).toContain("continued");
      // AAPL beat its consensus by 14 cents; the other two have no consensus
      expect(text).toContain("+$0.14");
      expect(text).toContain("1.85 vs 1.71");
      expect(text).toContain("Beat the consensus100%");
      expect(text).toContain("1 beat · 0 missed of 1");
      expect(text).toContain("Coming up · 30 days");
      // an announced date carries no ~ and names its session; a projected one keeps the ~ and its basis
      expect(text).toContain("Thu, Nov 19in 8 days · announced · after the close");
      expect(text).toContain("~Wed, Nov 18in 7 days · from last year");
      expect(text).toContain("2.40+4.3% in 90 days");
      // the owner sees what each report did to the guidance, the period opening the release
      const reportedCard = [...desk.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "Reported")!;
      await waitUntil(() => (reportedCard.textContent?.includes("Rev. FY 2026") && reportedCard.textContent.includes("moved 0.62×")) ?? false);
      const guided = [...reportedCard.querySelectorAll("tbody tr")].find((row) => row.textContent?.includes("AAPL"))!;
      expect(guided.textContent).toContain("Rev. FY 2026 +2.5%");
      // the day before the report date counts (a release before the open); a company with no change shows a dash
      expect([...reportedCard.querySelectorAll("tbody tr")].map((row) => row.querySelectorAll("td")[5].textContent)).toEqual(["Rev. FY 2026 +2.5%", "EPS FY 2026 −10.0%", "—"]);
      // the fixture's guidance file reads to Nov 10, after these reports: a report from that day on would say "not read yet"
      expect(reportedCard.textContent).not.toContain("not read yet");
      // what the options priced on the eve, and how far the stock went against it
      expect(guided.textContent).toContain("±5.0%moved 0.62×");
      const loaded = desk.host.textContent ?? "";
      expect(loaded).toContain("Moved more than the options priced0 of 1");
      expect(loaded).toContain("median 0.62× the priced move");
      // a coming report priced from the latest evening chain: NVDA's straddle to Nov 20
      const coming = [...desk.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === "Coming up · 30 days")!;
      const nvda = [...coming.querySelectorAll("tbody tr")].find((row) => row.textContent?.includes("NVDA"))!;
      expect(nvda.querySelectorAll("td")[3].textContent).toBe("±9.1%");
      expect(guided.querySelector('a[href="/desk/company/AAPL?read=0000320193-26-000099"]')?.textContent).toBe("Rev. FY 2026");
    } finally {
      vi.useRealTimers();
    }
  });
});
