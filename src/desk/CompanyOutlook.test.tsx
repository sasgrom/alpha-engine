// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { mountDesk, waitUntil, type MountedDesk } from "./desk-test-harness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the company outlook, for the owner", () => {
  let desk: MountedDesk | null = null;
  afterEach(() => {
    desk?.unmount();
    desk = null;
  });
  const text = () => desk!.host.textContent ?? "";
  const card = (id: string) => desk!.host.querySelector(`#thesis-${id}`)!;

  it("shows the period ahead as a line of facts, every thesis in its stage with its lean, and what is not held", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => text().includes("Customers' spending leads revenue"));
    expect(desk.calls).toContain("desk.companyOutlook");
    // the period ahead
    expect(text()).toContain("Next report~Jan 28");
    expect(text()).toContain("79 days");
    expect(text()).toContain("Guided revenue$123Bgross margin about 47%");
    expect(text()).toContain("EPS beat consensus3 of 4last reports");
    // no stat tiles on this page: the facts are one line beside the title, with today's balance over all stages
    expect(desk.host.querySelector(".desk-kpi")).toBeNull();
    const facts = [...desk.host.querySelectorAll(".desk-ol-facts > div")].map((fact) => fact.textContent);
    expect(facts).toHaveLength(5);
    expect(facts[4]).toBe("Reading today1 for · 1 against1 neutral · 1 no reading · of 4 theses");
    // the chain: one column per stage, with the stage's counts and each thesis as a card with its lean
    const world = [...desk.host.querySelectorAll(".desk-ol-stage")].find((node) => node.querySelector("h3")?.textContent === "World")!;
    expect(world.querySelector(".desk-ol-tally")?.textContent).toBe("1 for0 against0 neutral1 no reading");
    expect([...desk.host.querySelectorAll(".desk-ol-stage h3")].map((title) => title.textContent)).toEqual(["World", "Business", "Results", "Market's view"]);
    expect([...world.querySelectorAll(".desk-ol-card")].map((thesis) => [thesis.id, thesis.querySelector(".desk-ol-lean")?.textContent])).toEqual([["thesis-W1", "For"], ["thesis-W6", "To do"]]);
    // a card: the reading with its date, and the record beside its control
    expect(card("W1").textContent).toContain("ForW1Customers' spending leads revenue");
    expect(card("W1").textContent).toContain("Customers' spending rose 12% on a year earlier. As of Nov 1.");
    expect(card("W1").textContent).toContain("heldWith revenue growth on the year: rank correlation +0.41 over 40 reports; 3% of time shifts as strong.");
    expect(card("B2").textContent).toContain("Against");
    expect(card("B2").textContent).toContain("too few reports (9)");
    // a driver without data says what has to be done, on its card and in the list
    expect(card("W6").textContent).toContain("To do. Console sales are not collected.");
    const gaps = [...desk.host.querySelectorAll(".desk-ol-gaps li")].map((item) => item.textContent);
    expect(gaps[0]).toContain("W6 · The console cycle sets Gaming revenue. Console sales are not collected.");
    expect(gaps.at(-1)).toContain("Revenue consensus.");
  });

  it("marks a corrected thesis, re-examines the tested signals and shows the segment mix", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => text().includes("The tested signals, re-examined"));
    expect(text()).toContain("Corrected after the first tests: 1 of the 4 theses; each was written before its test.");
    expect(card("M9").querySelector(".desk-ol-round")?.textContent).toBe("corrects W1");
    const entries = [...desk.host.querySelectorAll(".desk-ol-ledger section")];
    expect(entries.map((entry) => entry.querySelector("h3")?.textContent)).toEqual(["What next quarter's figures would be worth", "Short interest"]);
    expect(entries[0].textContent).toContain("It could not seeIt measured the prize, not a way to reach it.");
    expect([...entries[0].querySelectorAll("button")].map((button) => button.textContent)).toEqual(["W1held", "M9no record yet"]);
    expect(entries[1].textContent).toContain("No company thesis yet.");
    // a chip opens its thesis below
    await act(async () => { entries[0].querySelector("button")!.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(card("W1").textContent).toContain("Measured by");
    // the segment mix of the newest quarter
    const legend = [...desk.host.querySelectorAll(".desk-ol-seg-legend li")].map((item) => item.textContent);
    expect(legend.slice(0, 2)).toEqual(["Products60%$60.00B", "Services40%$40.00B"]);
  });

  it("opens a card on the board: the company's own words, the past readings and the stories", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => text().includes("Customers' spending leads revenue"));
    expect(card("W1").textContent).not.toContain("Measured by");
    await act(async () => { card("W1").querySelector("button")!.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(card("W1").textContent).toContain("“A few customers buy a substantial portion of our products” — Annual report for 2025");
    expect(card("W1").textContent).toContain("Measured byCustomers' capital spending against a year earlier");
    expect(card("W1").textContent).toContain("Speaks tothe figures, the surprise");
    expect([...card("W1").querySelectorAll(".desk-ol-calls > div:first-child i")].map((mark) => mark.className)).toEqual(["for", "against"]);
    const head = card("M9").querySelector("button")!;
    await act(async () => { head.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(card("M9").textContent).toContain("Apple signs a supply contract · Example Wire · Nov 9 · positive · unconfirmed");
  });

  it("filters the board by reading, and opens or closes every card at once", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => text().includes("Customers' spending leads revenue"));
    const press = async (label: string) => {
      const button = [...desk!.host.querySelectorAll(".desk-ol-board-tools button")].find((node) => node.textContent === label)!;
      await act(async () => { button.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    };
    const shown = () => [...desk!.host.querySelectorAll(".desk-ol-card")].map((thesis) => thesis.id.replace("thesis-", ""));
    expect(shown()).toEqual(["W1", "W6", "B2", "M9"]);
    await press("Against");
    expect(shown()).toEqual(["B2"]);
    // a stage with no thesis reading that way says so; its counts stay those of the whole stage
    const world = [...desk.host.querySelectorAll(".desk-ol-stage")].find((node) => node.querySelector("h3")?.textContent === "World")!;
    expect(world.textContent).toContain("No thesis of this stage reads that way.");
    expect(world.querySelector(".desk-ol-tally")?.textContent).toBe("1 for0 against0 neutral1 no reading");
    await press("No reading");
    expect(shown()).toEqual(["W6"]);
    await press("All");
    await press("Open all");
    expect(card("W1").textContent).toContain("Measured by");
    expect(card("B2").textContent).toContain("Measured by");
    await press("Close all");
    expect(card("W1").textContent).not.toContain("Measured by");
  });

  it("shows the call: the company's own rates, the engine's numbers with their standing, and the scenarios", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => text().includes("The call for the report ahead"));
    const tile = (key: string) => desk!.host.querySelector(`.desk-ol-call[data-call="${key}"]`)!;
    // a call that cannot be made yet says so
    expect(tile("A").textContent).toBe("Revenue lands further above guidance than usualNo call yet: fewer than eight earlier reports carry this outcome (0).no past calls yet");
    // the company's own rate leads; the engine's number follows with how its record stands
    // a call whose rule failed its test across companies says so, whatever this company's own record
    expect(tile("B").textContent).toBe("EPS beats consensus67%AAPL’s own rate · 47 of 70 reportsWith the theses’ votes: 72%the rule fails across companies: use the plain rate");
    expect(tile("B").querySelector(".desk-ol-call-engine .failed")?.textContent).toBe("With the theses’ votes: 72%");
    expect(tile("C").querySelector(".desk-ol-call-engine .failed")).toBeNull();
    expect(tile("C").textContent).toBe("The stock is up on the report day, beyond the S&P 50038%AAPL’s own rate · 26 of 70 reportsWith the theses’ votes: 31% · the scenarios alone 41%better than the plain rate");
    expect(tile("C").querySelector(".desk-ol-verdict")?.className).toContain("held");
    expect(tile("B").querySelector(".desk-ol-verdict")?.className).not.toContain("held");
    // the scenarios: odds from the calls, and what followed in the earlier reports of each kind
    expect([...desk.host.querySelectorAll(".desk-ol-scenarios tbody tr")].map((row) => row.textContent)).toEqual(["EPS beats72%23 of 47", "EPS does not beat28%3 of 23"]);
    expect(desk.host.querySelector(".desk-ol-scenarios")?.textContent).toContain("Usual: revenue +3.0% against the guided midpoint.");
    // the votes and the record open on request
    expect(text()).not.toContain("raises the odds");
    const more = [...desk.host.querySelectorAll("button")].find((button) => button.textContent === "The votes and the record")!;
    await act(async () => { more.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(tile("B").textContent).toContain("Customers and rivals raises the odds 1.27 times (W1)");
    expect(tile("B").textContent).toContain("1 thesis reads for or against without a record that backs a vote.");
    expect(tile("B").textContent).toContain("Called before each of 62 past reports: score 0.242 against 0.232 for the plain rate (the mean squared miss; lower is better). 43% of time shifts of the readings score as well. Of 22 calls ten points or more from the plain rate, 9 leaned the right way.");
    expect(tile("C").textContent).toContain("No thesis moves this call today.");
    expect(tile("C").textContent).toContain("score 0.210 against 0.250 for the plain rate and 0.240 for the scenarios alone");
    const tests = [...desk.host.querySelectorAll(".desk-ol-call-breadth")].map((line) => line.textContent);
    expect(tests).toHaveLength(2);
    // the second test covers other companies; a call with no counted company is left out of its line
    expect(tests[1]).toBe("The same rule on 156 other companies that have EPS consensus: The stock is up on the report day, beyond the S&P 500: not shown either way (score 0.257 against 0.257 plain over 8604 reports; better in 73 of 145 companies).");
    expect(tests[0]).toBe(
      "The rule on 50 research companies (the theses that need no knowledge of the company; each company with its own record): "
      + "EPS beats consensus: fails (score 0.200 against 0.190 plain over 900 reports; better in 2 of 16 companies). "
      + "The stock is up on the report day, beyond the S&P 500: not shown either way (score 0.250 against 0.260 plain over 3000 reports; better in 29 of 50 companies).");
  });

  it("reads as of an earlier week: the quarter then open, what was public by then, and what followed", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook?asof=2026-10-27", "The chain");
    await waitUntil(() => text().includes("Reading the page as of"));
    expect(text()).toContain("Quarter then openTo Sep 26");
    expect(text()).toContain("What followed: the stock−2.0%");
    expect(text()).toContain("Reading that day");
    // the call the rule made before that report, with what happened
    expect(text()).toContain("The call before the report of Oct 29, 2026");
    const tile = (key: string) => desk!.host.querySelector(`.desk-ol-call[data-call="${key}"]`)!;
    expect(tile("A").textContent).toContain("No call was made before this report.");
    expect(tile("B").textContent).toContain("66%AAPL’s own rate before that reportWith the theses’ votes: 70%it happened");
    expect(tile("C").textContent).toContain("With the theses’ votes: 30%it did not happen");
    expect(desk.host.querySelector(".desk-ol-scenarios")?.textContent).toContain("The scenarios are shown for the report ahead of today.");
    expect(card("W1").textContent).toContain("AgainstW1");
    expect(card("W1").textContent).toContain("Customers' spending fell 3% on a year earlier. As of Aug 5.");
    expect(card("M9").textContent).toContain("Nothing was known that day");
    const back = [...desk.host.querySelectorAll("button")].find((button) => button.textContent === "Back to today")!;
    await act(async () => { back.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    await waitUntil(() => !text().includes("Reading the page as of"));
    expect(card("W1").textContent).toContain("ForW1");
  });

  it("offers the outlook from the company page where a file exists", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Key statistics");
    await waitUntil(() => desk!.host.querySelector(".desk-views") !== null);
    expect([...desk.host.querySelectorAll(".desk-views a")].map((link) => [link.textContent, link.getAttribute("href")])).toEqual([["Overview", "/desk/company/AAPL"], ["Outlook", "/desk/company/AAPL/outlook"]]);
  });
});
