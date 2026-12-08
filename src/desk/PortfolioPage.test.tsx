// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { unpackListReturns } from "../../worker/lib/list-returns";
import { LIST_RETURNS, MACRO_REACTIONS, SNAPSHOT, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";
import { fmtPct } from "./format";
import { listRisk } from "./list-risk";
import { macroStress, weigh, type Portfolio } from "./portfolio";
import { PORTFOLIO_RULES } from "./portfolio-rules";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// one data state for the whole file: the fixture's three companies (all Information Technology), Apple followed

let desk: MountedDesk | null = null;
afterEach(() => {
  desk?.unmount();
  desk = null;
  try { globalThis.localStorage?.removeItem("alpha-desk-portfolio"); } catch { /* no store */ }
});

const squeeze = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();
const kpi = (label: string) => {
  const tile = [...desk!.host.querySelectorAll("[data-portfolio-kpis] .desk-kpi")].find((node) => node.querySelector(".desk-kpi-label")?.textContent === label)!;
  return [squeeze(tile.querySelector(".desk-kpi-value")?.textContent), squeeze(tile.querySelector(".desk-kpi-note")?.textContent)];
};
const table = (name: string) => [...desk!.host.querySelectorAll(`table[data-${name}] tbody tr`)].map((row) => [...row.querySelectorAll("td")].map((cell) => squeeze(cell.textContent)));
const pressed = (label: string) => desk!.host.querySelector(`[aria-label='${label}'] [aria-pressed=true]`)?.textContent;
const ready = () => waitUntil(() => (desk!.host.querySelector("table[data-stress] tbody tr td:nth-child(2)")?.textContent ?? "—") !== "—" && (desk!.host.textContent ?? "").includes("7 of 8") && Boolean(desk!.host.querySelector("table[data-risk]")));
const weights = (portfolio: Portfolio) => portfolio.lines.map((line) => ({ cik: line.company.cik, weight: line.weight }));
const pct = (value: number, digits = 1) => fmtPct(value, digits, false);

describe("the Portfolio page", () => {
  it("reads the watchlist under the owner's rule: a short list keeps the rest in cash", async () => {
    desk = await mountDesk("user", "/desk/portfolio", "Portfolio rules");
    await ready();
    expect(desk.host.querySelector(".desk-header a[href='/desk/portfolio']")?.textContent).toBe("Portfolio");
    expect((desk.host.querySelector('select[aria-label="List"]') as HTMLSelectElement).value).toBe("watch");
    expect(pressed("Weights")).toBe("Size, 10% cap");
    expect(squeeze(desk.host.querySelector("[data-weighting-about]")?.textContent)).toContain("none above 10% of the whole");
    // Apple alone: 10% under the cap, 90% in cash
    expect(kpi("Companies")).toEqual(["1", "90.0% in cash under the cap"]);
    expect(kpi("Ten largest")).toEqual(["10.0%", "largest AAPL 10.0% · as concentrated as 1.0 equal holdings"]);
    // against the three companies we hold, capped at 10% each (70% cash): half of 0.1 + 0.1 + 0.2
    expect(kpi("Active share")).toEqual(["20.0%", "against the companies we hold at size weights with the 10% cap"]);
    // a slope of 1.1 on a tenth of the whole; the comparison list is three tenths invested
    expect(kpi("Market slope")).toEqual(["0.11", "on SPY's daily return over three years · All companies 0.33"]);
    expect(kpi("Dividend yield")).toEqual(["0.40%", "of the holdings · 100% of them read"]);
    expect(kpi("With a red flag")).toEqual(["0.0%", "of 10% read · All companies 10.0%"]);
    // Apple is the only holding: every move of the list is Apple's
    expect(table("sectors")).toEqual([["Information Technology", "", "10.0%", "30.0%", "−20.0 pts", "100.0%"], ["Cash", "", "90.0%", "70.0%", "+20.0 pts", "—"]]);
    expect(table("holdings").map((row) => row.slice(0, 11))).toEqual([["1", "AAPLApple Inc.", "Information Technology", "10.00%", "10.00%", "0.00", "100.00%", "$5.10T", "67", "0", "7 of 8"]]);
    expect(desk.host.querySelector("[data-holding=AAPL] td:nth-child(6)")?.className).toBe("num desk-flat");
    expect(squeeze(desk.host.querySelector("[data-missing]")?.textContent)).toBe("Largest of all companies not held: NVDA 10.0%, MSFT 10.0%.");
    // a member sees no build notes
    expect(desk.host.querySelector(".desk-devnotes")).toBeNull();
  });

  it("reads every company we hold at its size: weights, sectors, flags held and the moves with the four series", async () => {
    desk = await mountDesk("user", "/desk/portfolio?list=all&weights=size", "Portfolio rules");
    await ready();
    expect(pressed("Weights")).toBe("Size");
    expect(kpi("Companies")).toEqual(["3", "Every company we hold"]);
    // 1 / (0.3835² + 0.3233² + 0.2932²) = 2.96
    expect(kpi("Ten largest")).toEqual(["100.0%", "largest AAPL 38.3% · as concentrated as 3.0 equal holdings"]);
    expect(kpi("Active share")[0]).toBe("70.0%");
    expect(kpi("Market slope")[0]).toBe("1.10");
    expect(kpi("With a red flag")).toEqual(["32.3%", "of 71% read · All companies 10.0%"]);
    const risk = listRisk(weights(weigh(SNAPSHOT.companies, "size")), weights(weigh(SNAPSHOT.companies, "capped")), unpackListReturns(LIST_RETURNS))!;
    const carried = (cik: number) => pct(risk.shares.get(cik)!, 2);
    expect(table("sectors")).toEqual([["Information Technology", "", "100.0%", "30.0%", "+70.0 pts", "100.0%"], ["Cash", "", "0.0%", "70.0%", "−70.0 pts", "—"]]);
    expect(table("holdings").map((row) => row.slice(0, 11))).toEqual([
      ["1", "AAPLApple Inc.", "Information Technology", "38.35%", "10.00%", "+28.35", carried(320193), "$5.10T", "67", "0", "7 of 8"],
      ["2", "NVDANvidia", "Information Technology", "32.33%", "10.00%", "+22.33", carried(1045810), "$4.30T", "—", "2 of 3", "1 of 6"],
      ["3", "MSFTMicrosoft", "Information Technology", "29.32%", "10.00%", "+19.32", carried(789019), "$3.90T", "—", "—", "—"],
    ]);
    expect(desk.host.querySelector("[data-holding=NVDA] [title='Raised: earnings manipulation score, asset growth · 3 of 5 read']")).toBeTruthy();
    expect(desk.host.querySelector("[data-holding=AAPL] a")?.getAttribute("href")).toBe("/desk/company/AAPL");
    // every company is held: nothing of the comparison list is missing
    expect(desk.host.querySelector("[data-missing]")).toBeNull();
    // Nvidia raises two signs; Apple is read for all five, Microsoft for none
    expect(table("flags")).toEqual([
      ["Earnings manipulation score", "32.3%", "71%", "10.0%", "NVDA 32.3%"],
      ["Growth in net operating assets", "0.0%", "71%", "0.0%", "—"],
      ["Net share issuance", "0.0%", "38%", "0.0%", "—"],
      ["Asset growth", "32.3%", "71%", "10.0%", "NVDA 32.3%"],
      ["Volatility", "0.0%", "38%", "0.0%", "—"],
    ]);
    // the moves are the weighted whole moves of the fixture's reactions; SPY's own stand beside them
    const reactions = new Map(MACRO_REACTIONS.companies.map((row) => [row.cik, row]));
    const own = macroStress(weigh(SNAPSHOT.companies, "size"), reactions), other = macroStress(weigh(SNAPSHOT.companies, "capped"), reactions);
    const stress = table("stress");
    expect(stress.map((row) => row[0])).toEqual(["10-year yield +50 bp", "Oil +10%", "Dollar +2.5%", "High-yield spread +50 bp"]);
    expect(stress.map((row) => row[1])).toEqual([fmtPct(own.rates.value, 1), fmtPct(own.oil.value, 1), fmtPct(own.usd.value, 1), fmtPct(own.credit.value, 1)]);
    expect(stress.map((row) => row[2])).toEqual([fmtPct(other.rates.value, 1), fmtPct(other.oil.value, 1), fmtPct(other.usd.value, 1), fmtPct(other.credit.value, 1)]);
    // +50 bp of yield: Apple −3.98%, Nvidia +1.02%, Microsoft −2.48% at 38.35%, 32.33% and 29.32%; the capped list is 30% invested
    expect(stress[0]).toEqual(["10-year yield +50 bp", "−1.9%", "−0.5%", "−1.4 pts", "−1.8%", "100%"]);
    expect(squeeze(desk.host.querySelector("[data-stress]")?.closest("section")?.querySelector(".desk-card-head p")?.textContent)).toContain("728 sessions to Nov 25, 2026");
    // a difference that rounds to nothing is neither up nor down; the figures' dates stand in the cards' heads
    expect(desk.host.querySelector("[data-sectors] tbody tr td:nth-child(5)")?.className).toBe("num desk-up");
    expect(squeeze(desk.host.querySelector("[data-flags]")?.closest("section")?.querySelector(".desk-card-head p")?.textContent)).toContain("as read at the close of Nov 20, 2026");
    expect(squeeze(desk.host.querySelector("[data-holdings]")?.closest("section")?.querySelector(".desk-card-head p")?.textContent))
      .toBe("Every company we hold, largest first, at the close of Nov 10, 2026. Active = the weight here less the weight in the companies we hold at size weights with the 10% cap.");
  });

  it("reads how the list moved over the sessions on file: volatility, how far apart, the worst spans and who carried it", async () => {
    desk = await mountDesk("user", "/desk/portfolio?list=all&weights=size", "Portfolio rules");
    await ready();
    const risk = listRisk(weights(weigh(SNAPSHOT.companies, "size")), weights(weigh(SNAPSHOT.companies, "capped")), unpackListReturns(LIST_RETURNS))!;
    const head = desk.host.querySelector("[data-risk]")!.closest("section")!;
    expect(head.querySelector("h2")?.textContent).toBe("Risk over three years");
    expect(squeeze(head.querySelector(".desk-card-head p")?.textContent)).toContain("over the 260 sessions from Dec 1, 2025 to Aug 17, 2026. A description of the past, not a forecast");
    expect([...desk.host.querySelectorAll("table[data-risk] thead th")].map((cell) => cell.textContent)).toEqual(["Measure", "This list", "All companies", "SPY"]);
    const rows = table("risk");
    expect(rows.map((row) => row[0])).toEqual(["Volatility a year", "Apart from SPY a year", "Apart from all companies a year", "Worst day", "Worst 21 sessions", "Largest fall from a high"]);
    // SPY's made-up figures are a sine of 70 units of 0.0001: a standard deviation near 0.0049 a day, 7.9% a year
    const spy = LIST_RETURNS.spy.map((value) => Math.expm1(value * LIST_RETURNS.unit));
    const mean = spy.reduce((sum, value) => sum + value, 0) / spy.length;
    const volatility = Math.sqrt((spy.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (spy.length - 1)) * 252);
    expect(pct(volatility)).toBe("7.9%");
    expect(rows[0]).toEqual(["Volatility a year", pct(risk.list.volatility), pct(risk.comparison.volatility), "7.9%"]);
    // the comparison list is the same three companies, 30% invested: it moves less, and so stands further from the list
    expect(risk.comparison.volatility).toBeLessThan(risk.list.volatility * 0.4);
    expect(rows[1]).toEqual(["Apart from SPY a year", pct(risk.apart.market), pct(risk.apart.comparisonMarket), "—"]);
    expect(rows[2]).toEqual(["Apart from all companies a year", pct(risk.apart.comparison), "—", "—"]);
    expect(rows[3]![1]).toBe(`${fmtPct(risk.list.worstDay.value, 1)}${new Date(`${risk.list.worstDay.date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}`);
    expect(rows[4]![3]).toContain(fmtPct(risk.market.worstMonth.value, 1));
    expect(rows[5]![1]).toContain(fmtPct(risk.list.fall.value, 1));
    expect(rows[5]![1]).toContain(" to ");
    // Nvidia's made-up moves are the largest: it carries most of the list's variance at a third of the weight
    expect(risk.shares.get(1045810)!).toBeGreaterThan(0.5);
    expect(squeeze(desk.host.querySelector("[data-risk-carriers]")?.textContent))
      .toBe(`Half of the list's moves were carried by 1 of its 3 holdings. Largest shares: NVDA ${pct(risk.shares.get(1045810)!)} (weight 32.3%), AAPL ${pct(risk.shares.get(320193)!)} (weight 38.3%), MSFT ${pct(risk.shares.get(789019)!)} (weight 29.3%).`);
    // every holding has every session: nothing stands in and every session is read
    expect(desk.host.querySelector("[data-risk-read]")).toBeNull();
    expect(desk.host.querySelector("[data-risk-sessions]")).toBeNull();
    expect(desk.host.querySelector("table[data-holdings] thead th[title^='The share of the list']")?.textContent).toBe("Risk share");
  });

  it("reads a reference screen's members at equal shares", async () => {
    desk = await mountDesk("user", "/desk/portfolio?list=ref-magic&weights=equal", "Portfolio rules");
    await ready();
    expect(pressed("Weights")).toBe("Equal");
    expect(kpi("Companies")).toEqual(["2", "Reference screen: Magic formula"]);
    expect(table("holdings").map((row) => row.slice(1, 4))).toEqual([["AAPLApple Inc.", "Information Technology", "50.00%"], ["NVDANvidia", "Information Technology", "50.00%"]]);
    expect(squeeze(desk.host.querySelector("[data-missing]")?.textContent)).toBe("Largest of all companies not held: MSFT 10.0%.");
    // a screen without a member
    desk.unmount();
    desk = await mountDesk("user", "/desk/portfolio?list=ref-graham", "This list holds no company");
    expect(desk.host.textContent).toContain("The screen has no member at the last close");
    expect(desk.host.querySelector("[data-portfolio-kpis]")).toBeNull();
  });

  it("reads a typed list with the reader's amounts and keeps it in the browser", async () => {
    desk = await mountDesk("user", "/desk/portfolio?list=typed", "This list holds no company");
    expect(desk.host.textContent).toContain("Type tickers in the box above");
    const box = () => desk!.host.querySelector('textarea[aria-label="Typed list"]') as HTMLTextAreaElement;
    const type = (value: string) => act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(box(), value);
      box().dispatchEvent(new Event("input", { bubbles: true }));
    });
    type("aapl 60\nMSFT, 40\nZZZ 5");
    await ready();
    expect(squeeze(desk.host.querySelector("[data-typed-read]")?.textContent)).toBe("2 companies read · not among the companies we hold: ZZZ");
    expect(pressed("Weights")).toBe("As typed");
    expect(table("holdings").map((row) => row.slice(1, 4))).toEqual([["AAPLApple Inc.", "Information Technology", "60.00%"], ["MSFTMicrosoft", "Information Technology", "40.00%"]]);
    expect(kpi("Companies")).toEqual(["2", "Your typed list"]);
    // an amount missing: the list falls back to the owner's rule and says what would weigh it by the amounts
    type("AAPL 60\nMSFT\nNVDA");
    expect(squeeze(desk.host.querySelector("[data-typed-read]")?.textContent)).toBe("3 companies read · give every company an amount to weigh the list by your amounts");
    expect(pressed("Weights")).toBe("Size, 10% cap");
    expect([...desk.host.querySelectorAll("[aria-label='Weights'] button")].map((node) => node.textContent)).toEqual(["Size, 10% cap", "Size", "Equal"]);
    // the text stays in this browser: the next visit starts from it
    desk.unmount();
    desk = await mountDesk("user", "/desk/portfolio?list=typed", "3 companies read");
    expect(box().value).toBe("AAPL 60\nMSFT\nNVDA");
  });

  it("lists the portfolio rules, each with what its source measured, the sources and our own accounts and tests", async () => {
    desk = await mountDesk("user", "/desk/portfolio", "Portfolio rules");
    const rules = [...desk.host.querySelectorAll("table[data-rules] tbody tr")];
    expect(rules.map((row) => row.getAttribute("data-rule"))).toEqual(PORTFOLIO_RULES.map((rule) => rule.key));
    expect(rules).toHaveLength(9);
    const tax = rules.find((row) => row.getAttribute("data-rule") === "tax-losses")!;
    expect(tax.querySelector("th")?.textContent).toBe("Harvest tax losses only against gains realised elsewhere");
    expect(tax.textContent).toContain("1.08% a year after tax");
    expect(tax.textContent).toContain("for an account standing alone harvesting added at most 0.14 as it stands and nothing once sold");
    expect([...tax.querySelectorAll("a")].map((link) => [link.getAttribute("target"), link.getAttribute("href")])).toEqual([["_blank", "https://rpc.cfainstitute.org/research/financial-analysts-journal/2020/empirical-evaluation-tax-loss-harvesting-alpha"]]);
  });
});
