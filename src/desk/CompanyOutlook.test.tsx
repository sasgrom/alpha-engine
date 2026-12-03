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
    // what analysts expect for the quarter ahead, with where the consensus stood a month before
    expect(text()).toContain("Expected EPS$1.8030 analysts · $1.70 a month ago");
    // no stat tiles on this page: the facts are one line beside the title, with today's balance over all stages
    expect(desk.host.querySelector(".desk-kpi")).toBeNull();
    const facts = [...desk.host.querySelectorAll(".desk-ol-facts > div")].map((fact) => fact.textContent);
    expect(facts).toHaveLength(6);
    expect(facts[5]).toBe("Reading today1 for · 1 against1 neutral · 1 no reading · of 4 theses");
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
    // a corrected thesis written after the engine's first run is a candidate, and its card says since when
    expect(card("M9").querySelector(".desk-ol-round")?.textContent).toBe("corrects W1 · candidate since Nov 8");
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
      // beside it, what the number would be with the bar deciding who votes
      + "With only the signals over the bar voting: 52%."
      + "For the report after that one: 52%.");
    expect(band.querySelector(".desk-ol-fc-big strong")?.className).toBe("up");
    // the same number as a price: the middle of the bell and its two bands, from the last close of $220. The bell
    // has two sides, each as large as the company's own moves have been: it reaches further up than down
    expect(block("bell")).toBe(
      "The same as a priceMiddle of the bell$227+3.0%Half of the outcomes$204 to $251−7% to +14%8 in 10$186 to $297−16% to +35%"
      + "Each side is as large as AAPL's own rises and falls have been, measured against the stock's own volatility of their day (now 40% a year). "
      + "The engine's share of the bell lies above the close. In the test quarters the half band held the close 45% of the time and the 8-in-10 band 70%.");
    // what moves it: each family's votes as a factor on the odds, largest first
    expect([...band.querySelectorAll(".desk-ol-fc-moves li")].map((row) => row.textContent)).toEqual(["Customers and rivals raises the odds 1.27 times", "Guidance raises the odds 1.07 times"]);
    // every signal with a reading votes; the bar is information
    expect(block("moves")).toContain("2 of 3 signals vote; one with no record yet moves nothing. 1 of them is over the bar.");
    // its record at this company, with the figures behind the words
    expect(block("record")).toBe(
      "Its record at AAPLahead of a coin, within what time shifts give"
      + "Tested on the 6 quarters since Jul 31, 2026, one forecast a week: it pointed the right way in 47 of 80 (59%)."
      + "Mean squared miss 0.243 against 0.250 for a coin; 15% of 20 time shifts of the votes do as well."
      + "At the opening of each quarter: right in 4 of 6. Leaning ten points or more: 19 of 30 went that way."
      // the record with the bar deciding who votes stands beside
      + "With only the signals over the bar voting: right in 31 of the 60 forecasts that point anywhere; mean squared miss 0.256; 70% of 20 time shifts do as well."
      // a candidate is named with the day it starts to vote, and what the record would be with it voting
      + "One candidate does not vote yet (M9): written after the first run, it votes from the first report after Nov 8. With it voting from the start: right in 44 of 80.");
    expect(band.querySelector(".desk-ol-fc-record .desk-ol-verdict")?.className).not.toContain("held");
    // no verdict drawn from other companies is on the page
    expect(text()).not.toContain("across companies");
    // how it is made opens on request: every voter with its counts, its vote and its push
    expect(band.querySelector(".desk-ol-fc-table")).toBeNull();
    const more = [...band.querySelectorAll("button")].find((button) => button.textContent === "How it is made")!;
    await act(async () => { more.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    const rows = [...band.querySelectorAll(".desk-ol-fc-table tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent));
    expect([...band.querySelectorAll(".desk-ol-fc-table thead th")].slice(0, 9).map((cell) => cell.textContent)).toEqual(["Signal", "Vote", "e+", "e−", "Counted over (quarters)", "The bar", "k", "Its push", "In the test"]);
    // each signal against the bar: over it, with the share of its own time shifts that are as strong
    expect(rows[0]).toEqual(["W1Customers' spending leads revenueCustomers and rivals", "up", "30%", "40%", "10 falls · 14 rises", "over2% of its time shifts as strong", "1.2", "raises the odds 1.27 times", "13 of 20"]);
    // a voter under the bar votes all the same; after its readings the stock more often went the other way, so it
    // pushes the other way, and the table says so
    expect(rows[1]).toEqual(["B2Gross margin follows the mixGuidance", "down", "60%", "55%", "4 falls · 5 rises", "under44% of its time shifts as strong", "1.0", "raises the odds 1.07 timesthe stock went the other way", "3 of 8"]);
    expect(band.querySelector(".desk-ol-fc-table tbody tr:nth-child(2)")?.className ?? "").not.toContain("quiet");
    // a candidate is listed quietly: its counts, no push in the number, and what its vote would do
    expect(rows[2].slice(1)).toEqual(["—", "50%", "50%", "0 falls · 0 rises", "undera record of under one quarter: too short", "1.0", "candidatewritten Nov 8; voting, it would move nothing", "—"]);
    expect(band.querySelector(".desk-ol-fc-table tbody tr:nth-child(3)")?.className).toBe("quiet");
    expect(band.textContent).toContain("A thesis written after the engine's first run is a candidate");
    // the bar, in words, and who was over it in the test quarters (the open quarter is not one of them)
    expect(band.textContent).toContain("The bar: a signal is over it where its record is stronger than chance gives.");
    expect(band.textContent).toContain("at most 5% of those shifts may be as strong, over at least 8 quarters of votes");
    expect(band.textContent).toContain("It is shown for information: every signal votes, since with only the signals over the bar voting the record was worse.");
    expect(band.textContent).toContain("Over the bar in the 1 test quarters: W1 in 1. With 3 signals, about 1 would pass by luck alone.");
    expect(band.textContent).toContain("With the candidate voting from the start: no better than a coin so far: pointed the right way in 44 of 80 weekly forecasts, a mean squared miss of 0.252 against 0.250 for a coin; 40% of 20 time shifts do as well. Each alone beside the others: M9 right in 44 of 80 (miss 0.252).");
    // the bells the rule tried over the same forecasts, and which one the page draws
    const bells = [...band.querySelectorAll(".desk-ol-fc-bells tbody tr")].map((row) => [...row.querySelectorAll("td")].map((cell) => cell.textContent));
    expect(bells).toEqual([
      ["The options' width, the same on both sides", "44%", "62%", "45% and 66%", "24 points"],
      ["The company's own rises and falls, measured against the options' width of their day", "44%", "67%", "45% and 74%", "19 points"],
      ["The company's own rises and falls, measured against the stock's own volatility of their daydrawn on the page: the closest to its claims", "45%", "70%", "47% and 79%", "15 points"],
    ]);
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

  it("shows the report ahead: where revenue and EPS land by the company's habit, the bell, and the signals' vote with its record", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => text().includes("The report ahead"));
    // the owner's order: the forecast, then the stock through time, then the report ahead and the expected figures
    const titles = [...desk.host.querySelectorAll(".desk-card-head h2")].map((title) => title.textContent);
    const at = (name: string) => titles.indexOf(name);
    expect(at("Through time")).toBeGreaterThan(-1);
    expect(at("Through time")).toBe(at("The report ahead") - 1);
    expect(at("Expected fundamentals")).toBe(at("The report ahead") + 1);
    const band = desk.host.querySelector(".desk-ol-rf")!;
    expect(band.textContent).toContain("rule r2, fixed before its run");
    const [revenue, eps] = [...band.querySelectorAll(".desk-ol-rf-figure")];
    // revenue: the figure at the usual landing, in words against the guided midpoint, with the analysts' own figure beside
    expect(revenue.querySelector("h3")?.textContent).toBe("Revenue");
    expect(revenue.querySelector(".desk-ol-rf-big")?.textContent).toBe("$125.46BBy its habit AAPL's revenue lands 2.0% above the midpoint the company guided, $123.00B (the middle of its last 8 reports). Analysts expect $124.10B (28 of them).");
    expect([...revenue.querySelectorAll("dl > div")].map((row) => row.textContent)).toEqual(["Half of the outcomes$124.23B to $126.69B", "8 in 10$123.62B to $127.92B"]);
    // the bell as a bar: the 8-in-10 band, the half band inside it, the middle, and what was guided at the band's edge
    const bar = revenue.querySelector(".desk-ol-rf-bar")!;
    expect([...bar.querySelectorAll("i")].map((mark) => mark.className)).toEqual(["outer", "inner", "middle", "base"]);
    expect(bar.querySelector(".base em")?.textContent).toBe("guided");
    // too few guided quarters for a vote: said, with the reason; and how the bell has done
    expect(revenue.querySelector(".desk-ol-rf-vote")?.textContent).toBe("The signals' vote: none yet. 8 quarters have an outcome; the vote needs 25.");
    expect(revenue.textContent).toContain("of the 4 reports that had one, each built from the reports before it, 2 landed inside the half band and 3 inside the 8-in-10 band.");
    // EPS: against the consensus, in cents; the vote is shown with its record, and a vote no better than a coin does not lean the bell
    expect(eps.querySelector(".desk-ol-rf-big")?.textContent).toBe("$1.85By its habit AAPL's adjusted EPS lands 5 cents above the analysts' consensus, $1.80 (the middle of its last 8 reports). 30 analysts; $1.70 a month ago; 12 raised and 1 cut their estimate in 30 days.");
    expect(eps.querySelector(".desk-ol-rf-vote")?.textContent).toBe(
      "The signals' vote: 62% on a landing above the habit (2 voting). Its record at AAPL: no better than a coin so far It was right in 48 of 100 weekly forecasts over 8 test quarters, with a mean squared miss of 0.290 against 0.250 for a coin; 90% of 20 time shifts do as well. So the bell does not lean on it.");
    // the last reports, newest first: what was expected, what came, the landing against the habit and against the bell
    expect(band.querySelector("table")).toBeNull();
    const more = [...band.querySelectorAll("button")].find((node) => node.textContent === "The last reports")!;
    await act(async () => { more.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    const tables = [...band.querySelectorAll("table")];
    expect(tables).toHaveLength(2);
    const cells = (table: Element) => [...table.querySelectorAll("tbody tr")].map((row) => [...row.children].map((cell) => cell.textContent));
    expect(cells(tables[0])).toEqual([
      ["Sep 26, 2026reported Oct 29", "$98.00B", "$102.00B", "+4.1%", "+2.0%", "above", "inside the 8-in-10 band"],
      ["Jun 27, 2026reported Jul 30", "$98.00B", "$100.00B", "+2.0%", "+3.0%", "below", "inside the half band"]]);
    expect(cells(tables[1])).toEqual([
      ["Sep 26, 2026reported Oct 29", "$1.60", "$1.62", "+2¢", "+7¢", "below", "outside both bands", "60% above"],
      ["Jun 27, 2026reported Jul 30", "$1.60", "$1.70", "+10¢", "+5¢", "above", "inside the half band", "55% above"]]);
  });

  it("shows the expected fundamentals: the figures and what follows from them, the engine's runs on them, and today's three readings", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => text().includes("Expected fundamentals"));
    const band = desk.host.querySelector(".desk-ol-xf")!;
    expect(band.textContent).toContain("what the engine makes of the report's figures at AAPL (rule x1, fixed before its run)");
    // the views: a plain table of written cells (wide: it has five columns) and a heat table
    const figures = [...band.querySelectorAll(".desk-ol-view")];
    expect(figures.map((figure) => figure.className.replace("desk-ol-view ", ""))).toEqual(["kind-table wide", "kind-heat"]);
    // never a bare utility name such as "table", which Tailwind turns into display: table
    expect(figures.every((figure) => !figure.classList.contains("table"))).toBe(true);
    expect([...figures[0].querySelectorAll("thead th")].map((cell) => cell.textContent)).toEqual(["", "Last four quarters", "Quarter to Dec 26", "Quarter to Mar 27", "Fiscal 2026", "Fiscal 2027"]);
    expect([...figures[0].querySelectorAll("tbody tr")].map((row) => [...row.children].map((cell) => cell.textContent))).toEqual([
      ["Revenue", "$400.00B", "$124.10B", "$98.00B", "$420.00B", "$450.00B"], ["Price over earnings", "33.0", "", "", "30.1", "27.5"]]);
    expect(figures[0].querySelector("p")?.textContent).toBe("What analysts expect is Yahoo's look-up of 2026-11-10.");
    // the runs: one row each with its record; only a run that stands beyond its time shifts is not greyed
    const rows = [...band.querySelectorAll(".desk-ol-xf-runs tbody tr")];
    expect(rows.map((row) => [...row.children].map((cell) => cell.textContent))).toEqual([
      ["The report known in advance: every figure of it, and the multiple on its revenue", "40", "26 of 60 (43%)", "0.342", "100% of 20", "no better than a coin so far"],
      ["The report known in advance: revenue, gross profit and the multiple only", "3", "35 of 60 (58%)", "0.257", "65% of 20", "no better than a coin so far"],
      ["What was knowable: the same three from the company's guidance and its usual landing", "3", "36 of 59 (61%)", "0.243", "5% of 20", "ahead of a coin, beyond what time shifts give"],
      ["The forecast's own signals with those three added from the first day", "6", "36 of 60 (60%)", "0.245", "18% of 20", "ahead of a coin, within what time shifts give"]]);
    expect(rows.map((row) => row.className)).toEqual(["quiet", "quiet", "", "quiet"]);
    // what the runs say, in the rule's own reading: the ceiling fails, so the knowable three's pass is a candidate result
    expect(band.textContent).toContain("With the whole report known in advance the engine is not ahead of a coin at AAPL");
    expect(band.textContent).toContain("With the ceiling itself failing, that is a candidate result, to be confirmed by the reports ahead.");
    // today: the number from the three alone, and each reading with what its vote does
    expect(band.querySelector(".desk-ol-xf-now p")?.textContent).toBe("From the three expected figures alone, today: 58% that AAPL closes higher after its next report. They do not vote in the forecast above.");
    expect([...band.querySelectorAll(".desk-ol-xf-now li")].map((row) => row.textContent)).toEqual([
      "Expected revenue of $125.46B ($123.00B guided and the usual landing of +2.0%) is +25% on a year earlier. It votes up; by its record at AAPL that raises the odds 1.26 times.",
      "No expected gross profit can be made: a guided margin and the last release's printed margin are both needed. It has no vote.",
      "Market value is 7.2 times four quarters of the expected revenue. It votes up; by its record at AAPL that lowers the odds 1.04 times."]);
    expect(band.textContent).toContain("The company had guided the quarter's revenue before it opened in 20 of the 30 quarters, and in 6 of the 6 test quarters.");
  });

  it("leaves the expected fundamentals out on a past day: they are today's figures", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook?asof=2026-10-27", "The chain");
    await waitUntil(() => text().includes("The report then ahead"));
    expect(desk.host.querySelector(".desk-ol-xf")).toBeNull();
  });

  it("shows, on a past day, what was expected for the report then ahead and what followed", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook?asof=2026-10-27", "The chain");
    await waitUntil(() => text().includes("The report then ahead"));
    const [revenue, eps] = [...desk.host.querySelectorAll(".desk-ol-rf .desk-ol-rf-figure")].map((node) => node.textContent);
    expect(revenue).toBe("RevenueExpected then: $98.00B (the midpoint the company guided); by its habit $99.96B.What followed: $102.00B, above the habit, inside the 8-in-10 band.");
    expect(eps).toBe("Adjusted EPSExpected then: $1.60 (the analysts' consensus); by its habit $1.67. The signals' vote at the quarter's opening: 60% on a landing above the habit.What followed: $1.62, below the habit, outside both bands.");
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

  it("opens a topic's why: what it reads, what each reading is worth, and its decision matrix", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL/outlook", "The chain");
    await waitUntil(() => text().includes("The forecast"));
    expect(desk.host.querySelector(".desk-ol-why")).toBeNull();
    // the topic's name in "What moves it today" is the way in (beside the strips it is the same name)
    const link = [...desk.host.querySelectorAll(".desk-ol-why-link")].find((node) => node.textContent === "Customers and rivals")!;
    await act(async () => { link.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    const why = desk.host.querySelector(".desk-ol-why")!;
    expect(why.getAttribute("aria-label")).toBe("Why: Customers and rivals");
    expect(why.querySelector("header div")?.textContent).toBe("Customers and rivalsToday this topic raises the odds 1.27 times. Each signal below votes with its own record at AAPL.");
    // every signal of the topic: its reading, what its vote does, and its record in plain counts
    const signals = [...why.querySelectorAll(".desk-ol-why-signals article")].map((node) => node.textContent);
    expect(signals).toHaveLength(2);
    expect(signals[0]).toBe(
      "ForW1Customers' spending leads revenue"
      + "Customers' spending rose 12% on a year earlier. As of Nov 1."
      + "Its vote raises the odds 1.27 times. Before AAPL's rises it had said up 60% of the time, before its falls 30% (24 quarters counted). Against the bar: over, 2% of its time shifts as strong.");
    // a signal without data says what has to be done
    expect(signals[1]).toBe("To doW6The console cycle sets Gaming revenueTo do. Console sales are not collected. To do: read them from the makers' quarterly reports.");
    // the decision matrix: the stock in each quarter, and under it each voting signal's vote
    const table = why.querySelector(".desk-ol-why-matrix table")!;
    expect([...table.querySelectorAll("thead th")].map((cell) => cell.textContent)).toEqual(["Quarter to", "Sep 26", "Dec 26"]);
    const stock = [...table.querySelectorAll("tr.stock td")];
    expect(stock.map((cell) => [cell.textContent, cell.className])).toEqual([["+8%", "up"], ["open", ""]]);
    const votes = [...table.querySelectorAll("tbody tr:not(.stock)")];
    expect(votes.map((row) => row.querySelector("th")?.textContent)).toEqual(["W1 Customers' spending leads revenue"]);
    // before the report of the quarter to Sep 26 it said down and the stock rose: a hollow red square; in the open
    // quarter it says up, with nothing to compare yet
    expect([...votes[0].querySelectorAll("td i")].map((mark) => mark.className)).toEqual(["against missed", "for"]);
    expect(votes[0].querySelector("td i")?.getAttribute("title")).toBe("W1, quarter to Sep 26: down; the stock went the other way");
    // the data behind the topic: one figure a view, each kind in its own form
    const figures = [...why.querySelectorAll(".desk-ol-view")];
    expect(figures.map((figure) => [figure.className.replace("desk-ol-view kind-", ""), figure.querySelector("figcaption")?.textContent])).toEqual([
      ["line", "Customers' capital spending on a year earlier"], ["bars", "Net buying by day"], ["odds", "The Fed's decision of 2026-12-09"],
      ["list", "The newest messages"], ["heat", "Funds in and out"], ["facts", "Inflation and recession, as the markets price them"]]);
    expect(figures[0].querySelector("p")?.textContent).toBe("Five customers, from their own reports.");
    // a chart of two lines says which is which, with each one's newest value
    expect([...figures[0].querySelectorAll(".desk-ol-view-legend li")].map((row) => row.textContent)).toEqual(["Spending growth: 12%", "A second reading: 8.0%"]);
    expect(figures[1].querySelector(".desk-ol-view-legend")).toBeNull();
    // odds: a bar and a percentage each; under one percent says so
    expect([...figures[2].querySelectorAll("li")].map((row) => row.textContent)).toEqual(["A cutunder 1%", "No change1%", "A rise99%"]);
    // a list: the moment, the author's tag, the text (a link where there is one)
    expect([...figures[3].querySelectorAll("li")].map((row) => row.textContent)).toEqual(["Nov 10, 03:20 UTCBullishThieves always come in the night.", "Nov 9, 2026A story", "Nov 8, 2026negativeA suit is filed"]);
    // a tag that names a side takes its colour: the author's own label, or the direction a story was read in
    expect([...figures[3].querySelectorAll("em")].map((tag) => tag.className)).toEqual(["up", "down"]);
    expect(figures[3].querySelector("a")?.getAttribute("href")).toBe("https://example.test/story");
    // a heat table: a cell a column, blank where nothing is held
    expect([...figures[4].querySelectorAll("tbody tr")].map((row) => [...row.children].map((cell) => cell.textContent))).toEqual([["Opened", "6", "3"], ["Closed", "-5", ""]]);
    // the table's scale is 10 and the second row carries its own of 5: a 6 is strong on the first, a 5 on the second
    expect([...figures[4].querySelectorAll("tbody td")].map((cell) => cell.className)).toEqual(["strong", "", "strong", ""]);
    expect(figures[5].textContent).toContain("Consumer prices for November 2026, on the month before-0.10%give or take 0.10 points");
    // a signal's id opens its card on the board; Close shuts the panel
    await act(async () => { why.querySelector(".desk-ol-why-title button")!.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(card("W1").textContent).toContain("Measured by");
    const close = [...why.querySelectorAll("button")].find((node) => node.textContent === "Close")!;
    await act(async () => { close.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(desk.host.querySelector(".desk-ol-why")).toBeNull();
    // a topic whose signals have no record yet says so
    const guidance = [...desk.host.querySelectorAll(".desk-ol-why-link")].find((node) => node.textContent === "Guidance")!;
    await act(async () => { guidance.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
    expect(desk.host.querySelector(".desk-ol-why header div")?.textContent).toContain("GuidanceToday this topic raises the odds 1.07 times.");
    // a topic without data views shows its signals and its matrix only
    expect(desk.host.querySelector(".desk-ol-why .desk-ol-view")).toBeNull();
    expect(desk.host.querySelector(".desk-ol-why-signals article")?.textContent).toContain("Its vote raises the odds 1.07 times (the stock went the other way). Before AAPL's rises it had said up 45% of the time, before its falls 60% (9 quarters counted). Against the bar: under, 44% of its time shifts as strong.");
  });

  it("offers the outlook from the company page where a file exists", async () => {
    desk = await mountDesk("admin", "/desk/company/AAPL", "Key statistics");
    await waitUntil(() => desk!.host.querySelector(".desk-views") !== null);
    expect([...desk.host.querySelectorAll(".desk-views a")].map((link) => [link.textContent, link.getAttribute("href")])).toEqual([["Overview", "/desk/company/AAPL"], ["Outlook", "/desk/company/AAPL/outlook"]]);
  });
});
