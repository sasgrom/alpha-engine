// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("a company's red flags and quality profile", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });
  const card = (title: string) => [...desk!.host.querySelectorAll("section.desk-card")].find((node) => node.querySelector("h2")?.textContent === title)!;
  const flag = (name: string) => card("Red flags").querySelector(`tr[data-flag="${name}"]`)!;
  const cells = (row: Element) => [...row.children].map((cell) => cell.textContent);
  /** A sign's row: its name, when it is raised, the reading, the state, the test's figures and the test's verdict. */
  const sign = (name: string) => {
    const [head, reading, state] = [...flag(name).children];
    const test = flag(name).querySelector("td.desk-profile-test")!;
    return [head.firstChild!.textContent, head.querySelector("[data-rule]")!.textContent, reading.textContent, state.textContent, test.querySelector("[data-test-figures]")!.textContent, test.querySelector("[data-verdict]")!.textContent];
  };
  const open = async (ticker: string) => {
    desk = await mountDesk("admin", `/desk/company/${ticker}`, "Quality profile");
    await waitUntil(() => !!card("Red flags"));
  };

  it("lists every sign with its reading, when it is raised and what leaving its companies out of an index did", async () => {
    await open("AAPL");
    expect(desk!.queried.find((call) => call.procedure === "desk.companyProfile")?.input).toEqual({ cik: 320193 });
    const flags = card("Red flags");
    expect(flags.textContent).toContain("Published warning signs, read from the statements to Sep 26, 2026 and the prices to Dec 4, 2026");
    expect(flags.querySelector("[data-profile-count]")!.textContent).toBe("0 of 5 raised");
    // the sign's own history sits in its row, the test's verdict after it
    expect([...flags.querySelectorAll("thead th")].map((cell) => cell.textContent)).toEqual(["Sign, and when it is raised", "Reading", "State", "Since Nov 2019", "Tested"]);
    expect(sign("mscore")).toEqual(["Earnings manipulation score", "raised above −1.78", "−2.52", "clear", "S&P 500 +0.02 · Russell 1000 +0.06", "no use shown"]);
    expect(sign("issuance")).toEqual(["Net share issuance", "raised in the highest tenth of 1,122 companies, from +5.0%", "−1.6%above 38% of companies", "clear", "S&P 500 +0.26 · Russell 1000 +0.05", "no use shown"]);
    expect(sign("assetGrowth")).toEqual(["Asset growth", "raised in the highest tenth of 887 companies, from +39.2%", "+12.6%above 72% of companies", "clear", "S&P 500 +0.41 · Russell 1000 +0.27", "not confirmed: paid in the S&P 500 only"]);
    expect(sign("vol")).toEqual(["Volatility", "raised in the highest tenth of 1,125 companies, from 72.2%", "24.9%above 15% of companies", "clear", "S&P 500 −1.62 · Russell 1000 −1.10", "no use shown"]);
    // the full result of a test is the verdict cell's title
    const tested = flag("assetGrowth").querySelector("td.desk-profile-test")!.getAttribute("title")!;
    expect(tested).toContain("Left out of an index, points a year: S&P 500 +0.41 · Russell 1000 +0.27.");
    expect(tested).toContain("S&P 500: without the flagged members 15.41% a year against 14.96% for the index (t 0.30); 5% of 200 random exclusions");
    expect(tested).toContain("Russell 1000: without the flagged members 15.27% a year against 14.51% for the index");
    expect(flag("mscore").children[0].getAttribute("title")).toContain("Beneish 1999");
    expect(flags.querySelector("[data-mscore-parts]")!.textContent).toBe(
      "The score's indices (1 = unchanged from a year before): receivables to sales 0.96 · gross margin 0.96 · asset quality 0.98 · sales growth 1.15 · depreciation rate 0.93 · overhead to sales 0.94 · accruals to assets −3.2% · leverage 0.87",
    );
    // the history: one mark a sign and quarterly day; net operating assets were flagged in February 2023
    const marks = [...flags.querySelectorAll("tr[data-flag] [data-profile-history]")].map((line) => [...line.querySelectorAll("i")].map((mark) => mark.className));
    expect(marks).toEqual([["h-clear", "h-clear", "h-clear"], ["h-clear", "h-raised", "h-clear"], ["h-clear", "h-clear", "h-clear"], ["h-clear", "h-clear", "h-clear"], ["h-clear", "h-clear", "h-clear"]]);
    expect(flags.querySelector("[data-profile-history] i.h-raised")!.getAttribute("title")).toBe("Feb 17, 2023: raised");
    // the note is written from the tests: no sign paid in both indexes, and the volatile companies did better
    const note = flags.querySelector("[data-profile-note]")!.textContent!;
    expect(note).toContain("Tested on our data, November 2019 to December 2026, in the owner's $10M portfolio rule: each index without the members a sign flags, against 200 random exclusions of the same count per sector.");
    expect(note).toContain("By the rule written before the run a sign has to pay in both indexes; none did.");
    expect(note).toContain("In these years the companies flagged by volatility returned more than the companies read, in both indexes.");
    expect(note).toContain("Flagged by two or more statement signs: S&P 500 −0.04 · Russell 1000 +0.19 points a year, no use shown.");
    expect(note).toContain("A description of the company, not a forecast.");
  });

  it("ranks the five quality readings inside the sector and shows the score since the tests began", async () => {
    await open("AAPL");
    const quality = card("Quality profile");
    expect(quality.textContent).toContain("Five published readings, each ranked among the 161 companies of Information Technology with all five (100 = best)");
    expect(quality.querySelector("[data-profile-score]")!.textContent).toBe("Score 67 · 28th of 161");
    expect([...quality.querySelectorAll("tr[data-part]")].map(cells)).toEqual([
      ["Cash-based operating profitability", "53.7%", "94"], ["Net share issuance", "−1.6%", "65"], ["Growth in net operating assets", "+5.0%", "40"],
      ["EBITDA over enterprise value", "3.4%", "38"], ["Volatility", "24.9%", "99"],
    ]);
    expect((quality.querySelector('tr[data-part="vol"] .desk-profile-bar i') as HTMLElement).style.width).toBe("99%");
    expect(quality.querySelector('tr[data-part="vol"] .desk-profile-rank')!.getAttribute("title")).toBe("Better than or level with 99% of the sector's scored companies");
    expect(quality.querySelector('tr[data-part="cbop"] th')!.getAttribute("title")).toContain("Ball, Gerakos, Linnainmaa and Nikolaev 2016");
    expect(quality.querySelector("[data-profile-trend]")!.textContent).toContain("Score 80 on Nov 19, 2019, 67 now · lowest 61, highest 80");
    const note = quality.querySelector("[data-profile-note]")!.textContent!;
    expect(note).toContain("holding each sector's higher-scored half made −1.81 points a year against the S&P 500 (92% of random choices did as well or better) and −1.61 points a year against the Russell 1000");
    expect(note).toContain("Neither paid. The profile describes the business against its sector; it has not been a reason to buy.");
  });

  it("marks the signs a company raises", async () => {
    await open("NVDA");
    const flags = card("Red flags");
    expect(flags.querySelector("[data-profile-count]")!.textContent).toBe("3 of 5 raised");
    expect(sign("mscore").slice(0, 4)).toEqual(["Earnings manipulation score", "raised above −1.78", "−0.40", "raised"]);
    expect(sign("dnoa").slice(0, 4)).toEqual(["Growth in net operating assets", "raised in the highest tenth of 882 companies, from +21.4%", "+133.7%above 99% of companies", "raised"]);
    expect(sign("assetGrowth").slice(2, 4)).toEqual(["+127.6%above 98% of companies", "raised"]);
    expect(flag("dnoa").children[2].className).toBe("pf-raised");
    expect(flag("issuance").children[2].className).toBe("pf-clear");
    expect(flag("dnoa").children[2].querySelector("svg")).not.toBeNull();
    expect(flags.querySelector("[data-mscore-parts]")!.textContent).toContain("asset quality 1.62 · sales growth 1.83");
    expect(flags.querySelector("[data-mscore-parts]")!.textContent).toContain("accruals to assets +18.3%");
    // the growth that raises the signs is also the weak reading of the profile
    expect(cells(card("Quality profile").querySelector('tr[data-part="dnoa"]')!)).toEqual(["Growth in net operating assets", "+133.7%", "1"]);
    expect(card("Quality profile").querySelector("[data-profile-score]")!.textContent).toBe("Score 56 · 62nd of 161");
  });

  it("says why a sign or the score could not be formed", async () => {
    await open("MSFT");
    const flags = card("Red flags");
    expect(flags.querySelector("[data-profile-count]")!.textContent).toBe("0 of 3 raised");
    expect(sign("mscore").slice(2, 4)).toEqual(["—", "not read"]);
    expect(flag("mscore").children[2].getAttribute("title")).toBe("no score: the filed lines do not give depreciation rate");
    expect(flags.querySelector("[data-mscore-parts]")!.textContent).toContain("depreciation rate — · overhead to sales 0.95");
    // one day of history: no row of marks
    expect(flags.querySelector("[data-profile-history]")).toBeNull();
    const quality = card("Quality profile");
    expect(quality.querySelector("[data-profile-unscored]")!.textContent).toBe("No score: cash-based operating profitability and EBITDA over enterprise value cannot be read from the filed lines or the prices.");
    expect(quality.querySelector("tr[data-part]")).toBeNull();
    expect(quality.querySelector("[data-profile-note]")!.textContent).toContain("Neither paid.");
  });
});
