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

  it("shows the forecast: one number from every vote, the same number as a price, what moves it and its record here", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => text().includes("The forecast"));
    const band = desk.host.querySelector(".desk-ol-fc")!;
    const block = (name: string) => band.querySelector(`.desk-ol-fc-${name}`)!.textContent;
    // the number, in words that say what it is the chance of
    expect(block("number")).toBe(
      "AAPL closes higher after its next report57%than its last close of $220.00, at the close of about Jan 29, 80 days on"
      + "At the quarter's opening on Oct 30: 48%. The stock has moved +1.9% since."
      + "For the report after that one: 52%.");
    expect(band.querySelector(".desk-ol-fc-big strong")?.className).toBe("up");
    // the same number as a price: the middle of the bell and its two bands, from the last close of $220
    expect(block("bell")).toBe(
      "The same as a priceMiddle of the bell$226+2.5%Half of the outcomes$205 to $248−7% to +13%8 in 10$188 to $270−14% to +23%"
      + "The width is the options' own (30% a year); the lean is the engine's. In the test quarters the half band held the close 45% of the time and the 8-in-10 band 70%.");
    // what moves it: each family's votes as a factor on the odds, largest first
    expect([...band.querySelectorAll(".desk-ol-fc-moves li")].map((row) => row.textContent)).toEqual(["Customers and rivals raises the odds 1.27 times", "Guidance raises the odds 1.07 times"]);
    expect(block("moves")).toContain("2 of 3 signals vote; one with no record yet moves nothing.");
    // its record at this company, with the figures behind the words
    expect(block("record")).toBe(
      "Its record at AAPLahead of a coin, within what time shifts give"
      + "Tested on the 6 quarters since Jul 31, 2026, one forecast a week: it pointed the right way in 47 of 80 (59%)."
      + "Mean squared miss 0.243 against 0.250 for a coin; 15% of 20 time shifts of the votes do as well."
      + "At the opening of each quarter: right in 4 of 6. Leaning ten points or more: 19 of 30 went that way.");
    expect(band.querySelector(".desk-ol-fc-record .desk-ol-verdict")?.className).not.toContain("held");
    // no verdict drawn from other companies is on the page
    expect(text()).not.toContain("across companies");
    // how it is made opens on request: every voter with its counts, its vote and its push
    expect(band.querySelector(".desk-ol-fc-table")).toBeNull();
    const more = [...band.querySelectorAll("button")].find((button) => button.textContent === "How it is made")!;
    await act(async () => { more.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    const rows = [...band.querySelectorAll(".desk-ol-fc-table tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent));
    expect(rows[0]).toEqual(["W1Customers' spending leads revenueCustomers and rivals", "up", "30%", "40%", "10 falls · 14 rises", "1.2", "raises the odds 1.27 times", "13 of 20"]);
    // a voter whose record runs against its own statement pushes the other way, and the table says so
    expect(rows[1]).toEqual(["B2Gross margin follows the mixGuidance", "down", "60%", "55%", "4 falls · 5 rises", "1.0", "raises the odds 1.07 timesagainst its own statement", "3 of 8"]);
    // a signal that does not vote is listed, quietly
    expect(rows[2].slice(1)).toEqual(["—", "50%", "50%", "0 falls · 0 rises", "1.0", "—", "—"]);
    expect(band.querySelector(".desk-ol-fc-table tbody tr:nth-child(3)")?.className).toBe("quiet");
    expect(band.textContent).toContain("The counts come from the 24 training quarters (Feb 1, 2019 to May 2, 2025) and are updated after every report since, 6 so far.");
    expect(band.textContent).toContain("For the report after next (the longer reach): no better than a coin so far: pointed the right way in 30 of 66 weekly forecasts, a mean squared miss of 0.271 against 0.250 for a coin; 70% of 20 time shifts do as well.");
    expect(band.textContent).toContain("Without the fundamentals engine's vote: ahead of a coin, within what time shifts give: pointed the right way in 45 of 80 weekly forecasts");
    // a voter's id opens its card on the board
    await act(async () => { band.querySelector(".desk-ol-fc-table tbody button")!.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(card("W1").textContent).toContain("Measured by");
  });

  it("zooms the timeline by preset, by report and by date", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => desk!.host.querySelector(".desk-ol-zoom") !== null);
    const zoom = () => desk!.host.querySelector(".desk-ol-zoom")!;
    const button = (label: string) => [...zoom().querySelectorAll("button")].find((node) => node.textContent === label) as HTMLButtonElement;
    const press = async (label: string) => { await act(async () => { button(label).dispatchEvent(new MouseEvent("click", { bubbles: true })); }); };
    const dates = () => [...zoom().querySelectorAll<HTMLInputElement>("input[type=date]")].map((input) => input.value);
    // five presets; one year is the first view, cut to the first day the page holds and running past the forecast's target
    expect([...zoom().querySelectorAll(".desk-seg button")].map((node) => [node.textContent, node.getAttribute("aria-pressed")])).toEqual(
      [["This quarter", "false"], ["Year to date", "false"], ["1 year", "true"], ["3 years", "false"], ["All", "false"]]);
    expect(dates()).toEqual(["2026-07-31", "2027-02-06"]);
    await press("This quarter");
    expect(dates()).toEqual(["2026-10-23", "2027-02-06"]);
    expect(button("This quarter").getAttribute("aria-pressed")).toBe("true");
    // the stepper: today is in the open quarter, so there is no later report to step to
    expect(zoom().querySelector(".desk-ol-step span")?.textContent).toBe("Quarter to Dec 26, 2026");
    expect(button("Later report").disabled).toBe(true);
    // one step back: the quarter before, whole, and the page read as of its opening day
    await press("Earlier report");
    await waitUntil(() => text().includes("Reading the page as of"));
    expect(text()).toContain("Reading the page as of Jul 31, 2026");
    expect(text()).toContain("The forecast as it stood on Jul 31, 2026");
    expect(zoom().querySelector(".desk-ol-step span")?.textContent).toBe("Quarter to Sep 26, 2026");
    expect(dates()).toEqual(["2026-07-31", "2026-11-13"]);
    expect(button("Earlier report").disabled).toBe(true);
    expect([...zoom().querySelectorAll(".desk-seg button")].every((node) => node.getAttribute("aria-pressed") === "false")).toBe(true);
    // the forecast of that opening day, and what followed over the whole quarter
    expect(desk.host.querySelector(".desk-ol-fc-number")?.textContent).toContain("62%than its close of $200.00 that day, at the close of Oct 30, 2026");
    expect(desk.host.querySelector(".desk-ol-fc-number")?.textContent).toContain("What followed: the stock closed +8.0% from that day, inside the half band.");
    // exact dates
    const setDate = async (index: number, value: string) => {
      const input = zoom().querySelectorAll<HTMLInputElement>("input[type=date]")[index];
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      await act(async () => { setter.call(input, value); input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); });
    };
    await setDate(0, "2026-09-01");
    expect(dates()).toEqual(["2026-09-01", "2026-11-13"]);
    // a stretch shorter than two weeks is widened to two weeks
    await setDate(1, "2026-09-05");
    expect(dates()).toEqual(["2026-09-01", "2026-09-15"]);
    // each zoom can be taken back
    await press("Zoom back");
    expect(dates()).toEqual(["2026-09-01", "2026-11-13"]);
    // forward again: the open quarter, and the page back to today
    await press("Later report");
    await waitUntil(() => !text().includes("Reading the page as of"));
    expect(dates()).toEqual(["2026-10-23", "2027-02-06"]);
    expect(zoom().querySelector(".desk-ol-step span")?.textContent).toBe("Quarter to Dec 26, 2026");
  });

  it("reads as of an earlier week: the quarter then open, what was public by then, and what followed", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook?asof=2026-10-27", "The chain");
    await waitUntil(() => text().includes("Reading the page as of"));
    expect(text()).toContain("Quarter then openTo Sep 26");
    expect(text()).toContain("What followed: the stock−2.0%");
    expect(text()).toContain("Reading that day");
    // the forecast as it stood that day, with what followed
    expect(text()).toContain("The forecast as it stood on Oct 27, 2026");
    expect(desk.host.querySelector(".desk-ol-fc-number")?.textContent).toBe(
      "AAPL closes higher after the report then ahead58%than its close of $212.00 that day, at the close of Oct 30, 2026"
      + "For the report after that one: 54%.What followed: the stock closed +1.9% from that day, inside the half band.");
    expect([...desk.host.querySelectorAll(".desk-ol-fc-moves li")].map((row) => row.textContent)).toEqual(["Customers and rivals raises the odds 1.22 times", "Guidance raises the odds 1.13 times"]);
    expect(desk.host.querySelector(".desk-ol-fc-moves")?.textContent).toContain("What moves it that day");
    // the timeline opens on that day's quarter
    expect([...desk.host.querySelectorAll<HTMLInputElement>(".desk-ol-zoom input[type=date]")].map((input) => input.value)).toEqual(["2026-07-31", "2026-11-13"]);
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
