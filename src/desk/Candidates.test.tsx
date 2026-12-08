// @vitest-environment jsdom
import { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { DESK_DATA, mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const click = (desk: MountedDesk, label: string) => {
  // a label ending in " ·" names a segment by its start (the index filter's labels carry their counts)
  const button = [...desk.host.querySelectorAll("button")].find((node) => (label.endsWith(" ·") ? node.textContent?.startsWith(label) : node.textContent === label));
  if (!button) throw new Error(`no button ${label}`);
  act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
};
const cells = (row: Element) => [...row.querySelectorAll("td, th")].map((cell) => cell.textContent);

describe("the release reading", () => {
  let desk: MountedDesk | null = null;
  // the snapshot carries the Russell companies outside the S&P 500 (LAMR) for every mount: the query cache is the file's
  beforeAll(() => { DESK_DATA.russellFollowed = true; });
  afterAll(() => { DESK_DATA.russellFollowed = false; });
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });

  it("sets each release's figures beside the filed figure and the desk's adjusted EPS on the company page", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Release reading");
    await waitUntil(() => desk!.host.querySelector("[data-candidate-figures]") !== null);
    expect(desk.calls).toContain("desk.companyCandidates");
    const rows = [...desk.host.querySelectorAll("[data-candidate-figures] tbody tr")];
    // newest first: a release not read yet, the one read, one without text
    expect(rows.map((row) => row.querySelector("td")?.textContent)).toEqual(["Dec 1, 2026", "Oct 30, 2026", "Jul 31, 2026"]);
    expect(rows[0].textContent).toContain("Not read yet: the nightly reading takes it next.");
    expect(rows[2].textContent).toContain("The filing has no exhibit text to read.");
    const read = [...rows[1].querySelectorAll("td")].slice(2);
    expect(read.map((cell) => cell.textContent)).toEqual(["$114,500Mconfirmed", "$1.64differs: 10-Q $1.46", "$1.70desk $1.62", "$24,000Mwithin 1%: 10-Q $24,100M"]);
    expect(read[0].getAttribute("title")).toContain("10-Q/10-K: $114,500M filed Nov 1, 2026");
    expect(read[0].getAttribute("title")).toContain("Release-table parser (k12.1): $114,500M");
    expect(read[2].getAttribute("title")).toContain("The desk today (reader a8): $1.62, graded confirmed");
  });

  it("lists g3's guidance of each release with the readers that found each row", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Release reading");
    await waitUntil(() => desk!.host.querySelector("[data-candidate-figures]") !== null);
    click(desk, "Guidance g3 by reader");
    await waitUntil(() => desk!.host.querySelector("[data-candidate-guidance]") !== null);
    const rows = () => [...desk!.host.querySelectorAll("[data-candidate-guidance] > tbody > tr")];
    // core measures: a release only the local reader has read so far, then the release both read
    expect(cells(rows()[0])).toEqual(["Dec 1, 2026", "Sep 26, 2026", "local reader", "1", "0", "0", "0", "1"]);
    expect(cells(rows()[1])).toEqual(["Oct 30, 2026", "Sep 26, 2026", "Claude Haiku and local reader", "3", "2", "1", "1", "0"]);
    act(() => (rows()[1].querySelector("button") as HTMLButtonElement).click());
    const found = () => [...desk!.host.querySelectorAll(".desk-candidate-pairs tbody tr")].map((row) => cells(row).slice(0, 4));
    expect(found()).toEqual([
      ["revenue, GAAP", "Q4 FY2026", "$108 to 112 billion", "both readers"],
      ["gross margin, adjusted", "Q4 FY2026", "47%", "both readers"],
      ["capexscope: segment", "FY2027", "$1,483 to 1,497 million", "Claude Haiku only"],
      ["eps", "Q4 FY2026", "$0.32", "local reader only · left out"],
    ]);
    // a row the desk leaves out is muted
    expect(desk.host.querySelectorAll(".desk-candidate-pairs tbody tr")[3].className).toBe("desk-muted");
    click(desk, "Found by one reader");
    expect(cells(rows()[1])).toEqual(["Oct 30, 2026", "Sep 26, 2026", "Claude Haiku and local reader", "1", "0", "1", "1", "0"]);
    // the release stays open while the filters change
    click(desk, "All measures");
    expect(found().map((row) => row[2])).toContain("at least $0.27");
  });

  it("shows the totals and leads each company to its page", async () => {
    desk = await mountDesk("admin", "/desk/research/release-reading", "Reported figures against the 10-Q/10-K");
    expect(desk.calls).toContain("desk.candidatesSummary");
    const tabs = [...desk.host.querySelectorAll(".desk-subnav a")].map((link) => link.textContent);
    expect(tabs.slice(-2)).toEqual(["Release reading", "Forward record"]);
    const figures = [...desk.host.querySelectorAll("[data-candidates-figures] tbody tr")].map(cells);
    expect(figures[0]).toEqual(["Revenue", "74,163", "60,845", "57,927 · 95.2%", "2.1%", "2.7%", "13,318"]);
    expect(figures[3]).toEqual(["Adjusted EPS", "54,495", "none filed", "—", "—", "—", "54,495"]);
    const merged = [...desk.host.querySelectorAll("[data-candidates-merged] tbody tr")].map(cells);
    expect(merged[0]).toEqual(["Revenue", "56,717", "16,193", "11,809"]);
    expect(merged[3]).toEqual(["Adjusted EPS", "0", "53,889", "none filed"]);
    const guidance = [...desk.host.querySelectorAll("[data-candidates-guidance] tbody tr")].map(cells);
    expect(guidance[0].slice(1)).toEqual(["210,000", "70,000", "60,000", "30,000", "79,000 · 1,000"]);
    const text = desk.host.textContent ?? "";
    expect(text).toContain("f1 holds 87,414 quarters of 1,380 companies");
    expect(text).toContain("the release's figure agrees to the cent in 78.3% of 11,133 quarters, 85.8% from 2020");
    expect(text).toContain("The reading cost $145.93 so far");
    expect(text).toContain("about $7.87 a year");
    const companies = () => [...desk!.host.querySelectorAll("[data-candidates-companies] tbody tr")];
    // most figure differences first; a company on the desk opens its page at the release-reading section, one that is not stays text
    expect(companies().map((row) => row.querySelector("td")?.textContent)).toEqual(["CVX", "AAPL", "LAMR"]);
    expect(companies()[1].querySelector("a")?.getAttribute("href")).toBe("/desk/company/AAPL#release-reading");
    expect(companies()[0].querySelector("a")).toBeNull();
    click(desk, "Most rows only the local reader found");
    expect(companies().map((row) => row.querySelector("td")?.textContent)).toEqual(["CVX", "AAPL", "LAMR"]);
    // the index filter reads the desk snapshot's memberships: CVX, not on the desk today, is in no list
    expect(companies()[1].querySelectorAll("td")[1].textContent).toBe("S&P 500 · Russell 1000");
    click(desk, "S&P 500 ·");
    expect(companies().map((row) => row.querySelector("td")?.textContent)).toEqual(["AAPL"]);
    click(desk, "Russell 1000 ·");
    expect(companies().map((row) => row.querySelector("td")?.textContent)).toEqual(["AAPL", "LAMR"]);
    expect(companies().map(cells)[1]).toEqual(["LAMR", "Russell 1000", "89 · 1 no text", "172 of 173", "0", "—", "173", "0", "0", "0", "173"]);
  });

  it("takes the old address to the page", async () => {
    desk = await mountDesk("admin", "/desk/research/candidates", "Reported figures against the 10-Q/10-K");
    expect(desk.host.querySelector("h1")?.textContent).toBe("Release reading");
  });
});
