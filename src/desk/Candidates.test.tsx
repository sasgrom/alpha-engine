// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const click = (desk: MountedDesk, label: string) => {
  const button = [...desk.host.querySelectorAll("button")].find((node) => node.textContent === label);
  if (!button) throw new Error(`no button ${label}`);
  act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
};
const cells = (row: Element) => [...row.querySelectorAll("td, th")].map((cell) => cell.textContent);

describe("the release reading's candidates", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("sets r1's figures beside the filed figure and the desk's adjusted EPS on the company page", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Release reading: candidates for review");
    await waitUntil(() => desk!.host.querySelector("[data-candidate-figures]") !== null);
    expect(desk.calls).toContain("desk.companyCandidates");
    const rows = [...desk.host.querySelectorAll("[data-candidate-figures] tbody tr")];
    // newest first: a release after the run, the one read, one without text
    expect(rows.map((row) => row.querySelector("td")?.textContent)).toEqual(["Dec 1, 2026", "Oct 30, 2026", "Jul 31, 2026"]);
    expect(rows[0].textContent).toContain("Released after the reading run; not read yet.");
    expect(rows[2].textContent).toContain("The filing has no exhibit text to read.");
    const read = [...rows[1].querySelectorAll("td")].slice(2);
    expect(read.map((cell) => cell.textContent)).toEqual(["$114,500Mconfirmed", "$1.64differs: 10-Q $1.46", "$1.70desk $1.62", "$24,000Mwithin 1%: 10-Q $24,100M"]);
    expect(read[0].getAttribute("title")).toContain("10-Q/10-K: $114,500M filed Nov 1, 2026");
    expect(read[0].getAttribute("title")).toContain("Release-table parser (k12.1): $114,500M");
    expect(read[2].getAttribute("title")).toContain("The desk today (reader a8): $1.62, graded confirmed");
  });

  it("pairs g2's guidance with g1.2's, release by release", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Release reading: candidates for review");
    await waitUntil(() => desk!.host.querySelector("[data-candidate-figures]") !== null);
    click(desk, "Guidance (g2 against g1.2)");
    await waitUntil(() => desk!.host.querySelector("[data-candidate-guidance]") !== null);
    const rows = () => [...desk!.host.querySelectorAll("[data-candidate-guidance] > tbody > tr")];
    // core measures: a release after the run that only g1.2 read, then the release both read
    expect(cells(rows()[0])).toEqual(["Dec 1, 2026", "Sep 26, 2026", "not read", "1", "0", "0", "0", "1"]);
    expect(cells(rows()[1])).toEqual(["Oct 30, 2026", "Sep 26, 2026", "3", "2", "1", "1", "1", "0"]);
    act(() => (rows()[1].querySelector("button") as HTMLButtonElement).click());
    const pairs = () => [...desk!.host.querySelectorAll(".desk-candidate-pairs tbody tr")].map((row) => cells(row).slice(0, 5));
    expect(pairs()).toEqual([
      ["revenue, GAAPg1.2: revenue", "Q4 FY2026", "$108 to 112 billion", "$108 to 112 billion", "same"],
      ["gross margin, adjustedg1.2: other, adjusted", "Q4 FY2026", "47%", "47%", "same figure, other label"],
      ["capexscope: segment", "FY2027", "$1,483 to 1,497 million", "—", "only g2"],
    ]);
    click(desk, "Only differences");
    expect(cells(rows()[1])).toEqual(["Oct 30, 2026", "Sep 26, 2026", "2", "1", "0", "1", "1", "0"]);
    // the release stays open while the filters change
    click(desk, "All measures");
    expect(pairs().map((row) => row[2])).toContain("at least $0.27");
  });

  it("shows the totals and leads each company to its page", async () => {
    desk = await mountDesk("admin", "/desk/research/candidates", "Reported figures r1 against the 10-Q/10-K");
    expect(desk.calls).toContain("desk.candidatesSummary");
    const tabs = [...desk.host.querySelectorAll(".desk-subnav a")].map((link) => link.textContent);
    expect(tabs.at(-1)).toBe("Candidates");
    const figures = [...desk.host.querySelectorAll("[data-candidates-figures] tbody tr")].map(cells);
    expect(figures[0]).toEqual(["Revenue", "74,163", "60,845", "57,927 · 95.2%", "2.1%", "2.7%", "13,318"]);
    expect(figures[3]).toEqual(["Adjusted EPS", "54,495", "none filed", "—", "—", "—", "54,495"]);
    const guidance = [...desk.host.querySelectorAll("[data-candidates-guidance] tbody tr")].map(cells);
    expect(guidance[0].slice(1)).toEqual(["131,608", "64,551", "81.9%", "58.1%", "55,193", "11,666"]);
    const text = desk.host.textContent ?? "";
    expect(text).toContain("r1 agrees to the cent in 78.3% of 11,133 quarters, 85.8% from 2020");
    expect(text).toContain("The whole run cost $144.63. Since it, 59 S&P releases came in (2026-10, 2026-11, 2026-12)");
    expect(text).toContain("about $7.87 a year");
    const companies = () => [...desk!.host.querySelectorAll("[data-candidates-companies] tbody tr")];
    // most r1 differences first; a company on the desk opens its page at the candidates section, one that is not stays text
    expect(companies().map((row) => row.querySelector("td")?.textContent)).toEqual(["CVX", "AAPL", "LAMR"]);
    expect(companies()[1].querySelector("a")?.getAttribute("href")).toBe("/desk/company/AAPL#candidates");
    expect(companies()[0].querySelector("a")).toBeNull();
    click(desk, "Russell");
    expect(companies().map(cells)).toEqual([["LAMR", "Russell", "89 · 1 no text", "172 of 173", "0", "—", "—", "0", "0", "173"]]);
  });
});
