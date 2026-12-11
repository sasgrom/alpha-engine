# Company Outlook — design record

A second view of the desk's company page: everything known today that bears on the company's next report, on a
timeline, with simple dependencies and the factors for and against. Owner's request of 2026-12-01. **Status: built
for AMD (page, builder and nightly refresh, 2026-12-01); the page's layout was redone for wide screens the same
evening (section 2, "Layout"); since 2026-12-02 the page is led by the forecast, the probability engine above all
signals, and its timeline zooms (section 10); the bell has two sides and corrected theses start as candidates
(section 11); the bar was tried as a gate (section 12) and is kept as information: every signal votes (section 13).** Company files: `docs/desk/outlook/<TICKER>.md`. **Version 1.1 is designed beside this one, which stays alive: `docs/desk/COMPANY_OUTLOOK_V1_1.md` (owner, 2026-12-02).**

## 1. The owner's decisions (2026-12-01)

- **The request:** "design a new view or page as a template for each company that will collect all analytics as a
  timeline similar to one we have in flow view ... show to the user all the factors that may influence company
  performance in the next forecasted period, provide simple to understand dependencies, positive and negative
  factors. each company will be different in its own way, company specific schema has to be built for each."
- **Two versions:** v1 displays the signals and analytics. v2 adds Claude's analysis: a write-up and likelihood
  scenarios, designed and tested separately.
- **Target:** the next report's results against expectations; the price reaction is shown as history.
- **Every factor we have goes in:** "macro, rumors, analytics voice, fundamentals engine, releases, twits, news
  analysis, money flows, holdings, and all the signals from the research tab that we tested".
- **Refuted ideas are re-examined, not dropped:** "we will treat refuted ideas as not failed but rather not
  correctly applied, critically review, make corrected thesis and test design, previous test showed me that broad
  all company tests were not carefully designed trying to establish general dependence rather than trying to
  discover what actually works for each specific company."
- **Pilot:** AMD, then CVX, then JPM, one by one.
- **Placement:** a second view on the company page. **Audience:** the owner only.
- **Display:** "comprehensive collection with simple to understand ui, we can always change that."
- **Analysts:** start with what we hold. **Rumor flag in the news reader:** yes, now.
- **Reading historical news with API credits:** perhaps in a month, "only if that helps and proves to be useful".

## 2. The design

**The chain.** Every factor sits at one of four stages:

World (macro, industry, customers, rivals) → Business (segments, costs, balance sheet) → Results (the report,
guidance) → Market's view (analysts, options, flows, holders, crowd).

**The company file is a list of theses.** A thesis is one sentence with:
- its stage and its reason (the company's own words, or our own test);
- the data series that measures it, or "not collected";
- what it speaks to: the figure, the surprise against expectations, the report-day reaction, or the price before
  the report.

**Every factor is one card:**
- today's reading in a plain sentence, with its age;
- for, against or neutral, and how unusual the reading is against the company's own history;
- its record at this company: tested or not, result, sample, control;
- its sources.

**Three levels:** one screen (the chain with counts for and against, and the timeline) → a stage's cards → one
card's chart, test and sources. The counts are unweighted.

**Layout (owner, 2026-12-01 evening).** The owner's words on the first layout: "desk kpi tiles are way too big on
this page and in the way, page layout does not allow for very common wide screens (i have 3584x2240), too much empty
space, needs redesign". The page since then:
- **No stat tiles.** The period ahead is one line of facts beside the title: next report, guided revenue, EPS beats,
  last report, and today's balance over all theses. On a past day the line shows the quarter then open and what
  followed.
- **The whole width of the screen.** While the page is shown, the desk's 1,360-pixel column limit is lifted for the
  header, the banner, the page and the footer together (`Outlook.css`, first rule). The other desk pages keep the
  column.
- **The timeline runs across**, and its height follows the height of the screen, so the board stays in sight on a
  short one.
- **The chain is a board:** one column per stage, left to right in the order of the chain. A column's head (name,
  counts, balance bar) stays in sight while its cards scroll. The theses are cards in their stage's column; inside a
  column wider than 840 pixels they stand two abreast. A switch filters the board by reading (for, against, neutral,
  no reading), and one button opens or closes every card.
- **Below the board:** the segment mix sits at the foot of the Business column; the re-examined signals and the data
  not yet held share the last row.
- Four columns from 1,500 pixels of width, two below that, one below 860.

**The timeline:**
- the price with report markers and outcomes (surprise, reaction);
- one strip per factor family, by week, blue for and red against, grey where we were not yet collecting;
- the road ahead of today, to the next report: peers' reports, Fed and CPI days, other dated events;
- a click on any date shows the whole page as known that day.

**The as-of file.** The builder writes one file per company of dated items; the page filters it to the chosen day.
The same file is v2's input. Daily copies are kept from the first day, because Claude's knowledge of history up to
mid-2026 makes a replay on past quarters unfair; the clean test is forward.

## 3. Re-examining the tested signals

For each entry of the Research ledger (`src/desk/evidence.ts`): what the broad test asked, what it could not see,
the corrected thesis for this company, and its test.

What the earlier tests did not cover: company-specific drivers aimed at the company's own figures. Both the pooled
tests and the 440-company run used one generic factor list and the price as the only target.

**Safeguards against chance** (one company has about 50 to 100 reports):
- a thesis is written before its test;
- every test has a time-shift control;
- companies sharing a mechanism are tested together (oil producers, banks);
- a pass is a candidate until the forward record confirms it.

## 4. Factor families and what we hold

| Family | Held | History |
|---|---|---|
| Macro | FRED rates, oil, dollar, credit; scenarios; prediction markets; sanctions list | decades; markets since 2026-11 |
| Customers, rivals, peers | all Russell 1000 statements; report calendar; measured peers | 2006 on |
| Fundamentals | statements as first filed; classic factors; balance-sheet exposure | 2006 on |
| Engine | the factor-influence run per company | test quarters 2024 on |
| Releases and guidance | guidance, reported figures, adjusted EPS, reactions | 2003 on; Haiku figures 2020 on |
| Filings | 8-K events with item numbers; filing tone; report dates | 1994 on |
| Capital actions | buybacks, dividends, splits, debt | 2000 on |
| Analysts | consensus EPS per quarter; analyst news | consensus long; news since 2026-11-25 |
| News and rumors | stories read by the local model; rumor flag to add | since 2026-11-25 |
| Crowd | Stocktwits, hourly | since 2026-11-05 |
| Money flows | volume against usual; buy and sell split; ETF share creations | 2025-08; 2026-03; 2026-11 |
| Short side | daily short-sale share; short interest | 2018-08 on |
| Holders | 13F funds, named investors, activists, insiders (Form 4), politicians | 2006 on |
| Options | daily chains; option history | 2026-10-31; 2019 on |
| Price behaviour | momentum, reversal, 52-week range, overheating guard, seasons | 2000 on |

**Not held:** analysts' ratings, targets and estimate revisions; revenue consensus; earnings-call transcripts;
segment revenue as a series; industry unit data; suppliers' monthly sales. A new outside source needs the owner's
go (AGENTS.md section 6).

## 5. Steps

1. AMD: inventory and thesis file — **done 2026-12-01; the owner's go the same day** ("go on, no data drivers
   indicate as todo or coming and what needs to be done for it").
2. AMD's tests in the lab — **done 2026-12-01** (results: `docs/desk/outlook/AMD.md` section 6). The re-examination
   cards for the Research ledger (section 3) are **not written yet**; the ledger's ideas are in AMD's file as
   company-level theses with their tests.
3. The builder and the page for AMD — **done 2026-12-01** (`/desk/company/AMD/outlook`, owner only).
4. Round two on AMD — **done 2026-12-01** (owner: "go on with the corrected theses, not done items, full build on
   amd"):
   - seven corrected theses for the surprise and the reaction, committed before their tests (lab d2483a8);
   - the re-examination of the Research ledger (lab `src/outlook/ledger.json`; shown on the page);
   - segment revenue read from the releases, the move options priced before each report, Fed, CPI and jobs days;
   - the nightly job `desk-outlook-refresh` (05:40) with a daily copy of each file for the forward test.
   - Result: none of the corrected theses beats its control (`docs/desk/outlook/AMD.md` section 7).
5. CVX, then JPM.
6. v2: design and test, a separate plan.

**Done on 2026-12-01 after the owner's "full stack of facts" and "yes" to the new sources:** TSMC's monthly sales
(W7), the export-rule notices (W4), worldwide PC shipments (W12), and the linked-companies lane (section 7).
PC shipments are the first thesis to hold against the surprise: with revenue against the guided midpoint, +0.68
over 24 reports, 4% of time shifts as strong. It is a candidate, one of about fifty tests.

**Still to do for AMD** (each is on the page under "Not held yet"): console units (Sony's SEC filings give them only
in slide images; its investor-relations PDF would be a new source); a history of analysts' ratings and
targets; the change in short interest between reports; the PC segment lines of Intel, HP and Dell.

## 6. How it is built

1. **The thesis file** of a company: lab `src/outlook/companies/<TICKER>.json`. Each thesis names its kind (how it
   is measured), its direction, the outcomes it is tested against and, where data is missing, what has to be done.
2. **The signals export** (filing tone and Stocktwits from the app database, read-only):
   `npx tsx C:\dev\alpha-engine-lab\src\outlook\export_signals.mts <cik>` from the main repo.
3. **The build:** `python -I src/outlook/build_outlook.py <TICKER>` in the lab writes
   `D:/research/alpha-engine/outlook/o1/<TICKER>.json`.
   - The spine is one row per report: revenue, guided midpoint, consensus, the report-day reaction and the stretch
     before it, both beyond the S&P 500 fund.
   - Each thesis gives one observation per report, known before it; running readings inside a stretch are kept for
     the timeline but do not count for the record.
   - Sign: by the observation's place among the company's own earlier values (top or bottom 40%), or by its own
     sign where zero is the natural middle (a habit, a change, a guided step).
   - Record: Spearman rank correlation with the outcome, beside the time-shift control (random relabelling for the
     seasonal pattern, which repeats under a shift of four).
4. **The copy for the desk:** `npx tsx scripts/build-desk-outlook.mts` checks each file (schema, stages, and that no
   observation is dated after the report it speaks to) and writes `worker/.runs/desk-outlook/<cik>.json`.
5. **The page:** `src/desk/pages/company/Outlook.tsx`, served by `desk.companyOutlook` (owner only). A click on a
   past week sets `?asof=` and the page reads as of that day.

**Nightly:** the job `desk-outlook-refresh` (05:40, `scripts/refresh-desk-outlook.mts`) runs steps 2 to 4 for every
company that has a thesis file, and the build keeps the day's copy under
`D:/research/alpha-engine/outlook/o1/daily/<date>/`. It refuses an uncommitted lab `src/outlook`; a company whose
build fails is skipped and the job ends in error.

## 7. Linked companies: a full stack of facts

Owner (2026-12-01): "full stack of facts so that we dont have to come back to partial filled company (sec forms,
releases, news, twits, prices, volume etc)".

A **linked company** is one a company's outlook names as a driver and that is outside our universes: for AMD, TSMC
(its foundry) and Sony (its console customer). The list is `worker/research-universe-linked.json`. A linked company
is collected in its own lane and is **not** a registry company: several pipelines treat every registry row outside
the Russell list as an S&P 500 member, so adding foreign filers to the registry needs its own careful step.

| Fact | Collector | Where | State on 2026-12-01 |
|---|---|---|---|
| SEC forms (every filing listed; 6-K and 20-F documents saved, which hold the releases) | job `linked-filings-refresh` (04:50), `worker/linked-filings-fetch.mts` | `D:/research/alpha-engine/linked/edgar/<cik>/` | first download since 2006 running |
| News | the per-company news feeds, asked on every pass (`worker/news-feeds.mts`) | the news archive | from the next company run |
| Stocktwits | job `linked-stocktwits-hourly` (:35), `worker/linked-stocktwits.mts` | `D:/research/alpha-engine/linked/stocktwits/` | running since 2026-12-02 00:12 UTC |
| Prices and volume, history | copied from the Stooq dump we hold (`D:/stooq data 102726/d_us_txt.zip`) | `D:/research/alpha-engine/linked/prices/<TICKER>.stooq.csv` | 5,450 sessions each, 2005-02-25 to 2026-10-26 |
| Prices and volume, from then on | `worker/schwab-history-backfill.mts --universe research-universe-linked.json --out D:/research/alpha-engine/linked/schwab-history` | that folder | **blocked: the Schwab refresh token expired between 2026-11-30 13:20 and 2026-12-01 04:29 PT; needs the owner's sign-in** |
| Export-control rules (a driver, not a company) | job `export-rules-daily` (05:20), `worker/export-rules-fetch.mts` | `D:/research/alpha-engine/macro/export-rules/` | 286 rules since 2018, 26 naming advanced chips |

**Series read from the linked filings** (lab `src/outlook/linked_series.py`):
- TSMC's monthly net revenue: one row per month, kept only where the report's sentence and its table agree; the
  first report of a month wins. It feeds AMD's thesis W7.
- Sony's console units: **not readable** from its SEC filings, which state them only in slide images. Its
  investor-relations supplemental PDF would be a new source.

**PC shipments** (`D:/research/alpha-engine/macro/pc-shipments/`, its README section 9): the lab's
`src/outlook/pc_shipments.py collect` runs inside the nightly refresh. For every finished quarter since 2022Q3
without an IDC row it asks IDC's public press-release index for the releases of the 60 days after the quarter's end
and keeps the worldwide PC release only if it passes every check. There is no day window (the first version had one,
with the seven-release listing page; the owner asked why, and the index made both unnecessary). `backtest` found
all 17 quarters since 2022Q3 by itself, each equal to the row held. Quarters before 2022Q3 are not on IDC's present
site; they came from archive copies by hand.

**A corrected thesis** carries `round: 2`, the id it corrects and its ledger entry; it is committed to the lab before
its test is run, so the order is on record.

## 8. The call: the first probability engine (rule c1, 2026-12-01; replaced on 2026-12-02 by section 10)

**The decision.** Owner: "continue with company outlook , whats next? probability engine?" My proposal, and the
owner's answer "run all per your recommendation":
1. The engine first; Claude's write-up on top of it second.
2. Three calls for the report ahead: revenue size against its usual, EPS beat, and the stock's reaction by scenario.
3. The pooling rule is also run on the 50 research companies with the theses that need no company knowledge, each
   company with its own record, only to judge the rule.
4. A paid source of revenue estimates: I gave no recommendation, so nothing was bought; the question stays open.

**The three calls** (each a probability, made before the report):
- **A. Revenue lands further above the guided midpoint than usual:** above the median of the company's earlier
  landings. For AMD "above or below guidance" is no question (above in 24 of 25 reports, usually by +3.9%).
- **B. Adjusted EPS beats consensus.**
- **C. The stock ends the report day up against the S&P 500.**

**The rule** (the full text is the head of lab `src/outlook/engine_call.py`):
- Only what was known before a report is used for that report.
- A call starts from the company's own rate over its earlier reports, and is made once eight of them carry the
  outcome.
- A thesis votes on the calls it was written to speak to (its targets), once it has twelve earlier reports with both a
  reading and the outcome.
- Its vote is the rate at which the outcome followed its present reading in those reports, pulled toward the base
  rate as if eight more reports at that rate had been seen, expressed as a shift of the odds. A neutral reading does
  not vote, and a thesis never votes against its own statement.
- Theses of one family share one vote (their mean). The call is the starting rate moved by the sum of the families'
  votes.
- The stock's call starts from the results scenarios (weak: no EPS beat; usual: a beat with revenue no further above
  guidance than usual; strong: a beat with revenue further above), each with the rate at which the stock was up in
  the earlier reports of its kind; the theses that speak to the reaction vote from there.
- The record: every past report called in order; the Brier score (the mean squared gap between the call and what
  happened; lower is better) against the plain starting rate's; the control is every time shift of the readings.

**The order of the commits** (the protocol of the theses, applied to the rule):
- lab 4f20eeb: the rule and the generic thesis list, with tests on made-up reports only, before any run;
- lab 3bbc1fa: the outlook build with the call, and the breadth test with its pass and fail conditions, before
  the breadth run;
- lab 4374d3e: the second breadth run declared, before it was started.

**AMD, first run** (43 theses; today's numbers are of 2026-12-01):

| Call | AMD's own rate | With the votes, today | Past reports scored | Score: engine / plain rate | Time shifts as good |
|---|---|---|---|---|---|
| A revenue above usual | 32% (5 of 17) | 39% | 9 | 0.383 / 0.382 | 39% |
| B EPS beat | 67% (47 of 70) | 72% | 62 | 0.242 / 0.232 | 43% |
| C the stock up | 38% (26 of 70) | 26% (the scenarios alone: 42%) | 62 | 0.266 / 0.255 (scenarios alone 0.261) | 43% |

At AMD no call beats the plain rate. The revenue call has nine scored reports: the guidance history starts in 2020,
"usual" needs eight landings and the start needs eight outcomes. Scenarios for the report ahead: strong 31% (the
stock was up in 3 of 4 earlier reports of that kind), usual 41% (3 of 8), weak 28% (3 of 23).

**The rule on the research companies, first run** (lab `engine_breadth.py`; folder
`D:/research/alpha-engine/outlook/engine-breadth/20261202T043635Z/`). The generic list is 19 theses of AMD's file
whose kind needs no knowledge of the company (`companies/_generic.json`). 48 of the 50 companies were built; two were
skipped for a build error since fixed (lab f7a2caa). A company counts for a call with 20 or more scored reports. The
rule passes on a call only with a lower pooled score and more companies won than lost by a sign test at 5%:

| Call | Companies | Reports | Score: engine / plain | Better / worse | Sign test | Verdict |
|---|---|---|---|---|---|---|
| A revenue above usual | 7 | 268 | 0.2257 / 0.2329 | 6 / 1 | 0.125 | not shown |
| B EPS beat | 15 | 880 | 0.1871 / 0.1903 | 7 / 8 | 1.0 | not shown |
| C the stock up | 46 | 2,803 | 0.2625 / 0.2567 | 9 / 37 | below 0.001 | **fails** |

What it says:
- **The stock's call fails.** The votes of the theses that speak to the reaction make it worse than the plain rate
  in 37 of 46 companies. The scenarios alone score 0.2568, the same as the plain rate: the EPS call moves too little
  to change them.
- **Revenue and EPS:** the pooled scores are slightly ahead of the plain rates (3.1% and 1.7%), on too few companies
  to show it. EPS consensus is collected for 16 of the 50 so far (173 companies in all on 2026-12-01).

**Second run** (declared in lab 4374d3e before it started; 2026-12-02 04:47Z to 05:06Z; folder
`D:/research/alpha-engine/outlook/engine-breadth/20261202T044759Z/`): rule c1 unchanged, same conditions, on the 156
companies with EPS consensus that are outside the research 50 and so untouched by the first run. All 156 were built:

| Call | Companies | Reports | Score: engine / plain | Better / worse | Sign test | Verdict |
|---|---|---|---|---|---|---|
| A revenue above usual | 18 | 734 | 0.2237 / 0.2225 | 6 / 12 | 0.24 | not shown |
| B EPS beat | 144 | 8,486 | 0.1830 / 0.1859 | 70 / 74 | 0.80 | not shown |
| C the stock up | 145 | 8,604 | 0.2630 / 0.2569 | 37 / 108 | below 0.001 | **fails** |

What the two runs say together:
- **The stock's call fails twice**, by the same margin (2.3% and 2.4% worse than the plain rate). The scenarios alone
  score 0.2571 against 0.2569: no gain from the results chain either.
- **The revenue call's small lead in the first run did not repeat** (3.1% ahead on 7 companies, then 0.5% behind on 18).
- **The EPS call is 1.7% and 1.6% ahead of the plain rate in the pooled score in both runs, and wins in half of the
  companies.** By the conditions fixed beforehand that is not shown. A description added after the fact, not one of
  those conditions: resampling the 144 companies, the pooled score is ahead in 99.3% of the draws (middle 95% of the
  lead: 0.3% to 2.9%), so the lead is small and not the work of a few companies; it is large at some (BKR, CRM,
  EQIX, DXCM, ETN) and slightly negative at many.
- **A caution on that lead:** the plain rate is the average of all earlier reports, and one of the voting theses is
  the company's recent habit of beating. The lead may be no more than a base rate that follows recent years. A next
  version has to be set against a plain rate over recent reports before the lead is credited to the theses.
- The companies whose consensus is still to be collected (about 330 of the S&P 500, due by mid-December) are the
  fresh ground for a next version's test.

**Known limits of c1**, for a next version (each change committed before its run, and tested on companies the
change was not drawn from):
- "Usual" is the median of all earlier landings, so it drifts where a company's margin over its guidance changed for
  good (Apple: the outcome came in 6 of 39 reports).
- The theses that speak to the reaction should not vote on the stock's call.
- The stock's reaction answers to what the market expects for revenue and the next guide; we hold EPS consensus only.

**On the page:** a band under the title. For each call the company's own rate leads and the engine's number follows
with how its record at this company stands. The votes and the record open on request. On a past day the band shows
the call made before that report and what happened. The band is a candidate: the first call that counts is the
report ahead. Since 2026-12-02 the two runs on other companies are not shown on a company's page and do not judge its
call (section 9).

## 9. Owner's direction of 2026-12-02: one engine above the signals, a forecast the chart shows

Received after the first version of the call. The design that answers it was agreed the same day and is built: section 10.

- **Version one is not finished.** Claude's write-up (version two) waits.
- **The probability engine is not one factor among the others.** It is the tool that brings every signal's vote to
  one calculated value. Every signal votes up or down; its own record is the input, in the way of the owner's note
  (`docs/Вероятностный подход.pdf`; section 5 of `docs/engine/PER_COMPANY_ENGINE.md`), "much like and in addition to"
  the fundamentals factors: the error rates e+ and e− of each signal are counted in the training stretch, stored, and
  kept up to date report by report through the test stretch and onward.
- **The "Through time" graph does not say what it predicts.** It needs zoom (one year, year to date, the last quarter,
  a way into any past stretch) and the prediction drawn with what then happened. The owner's proposal: the forecast as
  a price bell spread into the future, like the options-implied range of the company page, but in probability bands
  and leaning to the more probable side by the engine's calculation, where the present bell is the same up and down.
- **Tests on other companies do not judge a company.** "If the drug works on mice does not guarantee it working on
  cows or human ... I want to experiment on the patient himself first." A test is described before it is run (what is
  counted, on whom, what each outcome would mean) and reported with its figures, not as a one-line verdict. The two
  runs of rule c1 on other companies stay in this record; the page no longer shows them and no longer strikes a call
  because of them (main, 2026-12-02).

## 10. The forecast: the probability engine in the note's form (rule n1, 2026-12-02)

**The owner's answers to the design (2026-12-02):**
1. What the bell forecasts: "in the point of time like after the new release (beginning of quarter) into the future,
   not fixed span, up to next quarter, potentially longer!?"
2. The fundamentals: "current fundamental concepts stay as they are (we select the best correlated then they come to a
   single decision) and with all new the signals you just gathered we can run as a separate instance of probability
   engine or add these factors to the original engine run."
3. Zoom: the first five of the ideas offered (presets, a stepper by report, an overview strip, dragging, exact dates).

**What was chosen where the owner left a choice:** the signals run as a separate instance of the probability engine;
the fundamentals engine is untouched and its single decision is one voter in that instance, so everything still comes
to one number. The record is also given without that vote. The longer reach is the report after the next one, counted
and shown beside the main number.

**The rule** is lab `src/outlook/engine_note.py` (its header is the rule, nine points), committed before its first
run (lab 922379e). In short:
- The question at the close of a day: will the stock close higher after the next report than it closed today?
- A quarter's stretch runs from its opening point (the first session after the day the report before was published) to
  the last session before its own report. The forecast made at the opening point is the quarter's own; every later
  session has its forecast too.
- Voters: the theses of the company's file and the fundamentals engine's decision. A vote is the voter's latest
  reading for the quarter, made public before the day: up, down, or none.
- A case: the opening point and every fifth session of a past quarter's stretch, with whether the close after that
  quarter's report was above that day's close. The cases of a quarter weigh one quarter together.
- Each voter's record is counted as the note counts it: e+ = the share of the falls before which it said up, e- = the
  share of the rises before which it said down, both smoothed. Nobody is left out and nothing is clipped: a voter
  whose record runs against its statement pushes the other way.
- The number: the note's formula from 50%, with an exponent 1/k per voter (k from the voters' dependence within the
  rises and within the falls, measured where both voted), as agreed on 2026-11-14.
- Training, then rolling: the first 80% of the quarters are the training stretch; each later quarter uses every
  quarter before it. The counts in force in each quarter are kept in the file (`forecast.counts`). No forecast is made
  inside the training stretch.
- The bell: the width is the options' own (the at-the-money implied volatility of the bucket that holds the target
  day, by the company page's rule); the lean is the engine's: the bell's middle is moved until the engine's share of
  the bell lies above the day's close. Bands: half of the outcomes, and 8 in 10.
- The record and the control were fixed in the rule before the run: opening forecasts, weekly forecasts, leans of ten
  points or more, how often the bands held, and the same walk with all votes moved together in time.

**Built:** lab `engine_note.py`, `forecast.py` (the walk over the company's quarters and the file's block), tests;
the builder takes the readings on the way through the whole history for it. Main: contract `OutlookForecast`, the
file's checks, the forecast band and the timeline (`Outlook.tsx`, `outlook-logic.ts`). The three-call band of rule c1
and the weekly strips are gone from the file and the page; `engine_call.py` and `engine_breadth.py` stay in the lab
as the record of section 8.

**The page.** Under the title, the forecast: the number in words that say what it is the chance of; the same number
as a price (the middle of the bell and its two bands); what moves it today, family by family, as factors on the odds;
its record at this company with the figures. "How it is made" opens every voter with its e+, e-, the quarters counted,
k, its push and how its pushes did in the test. Then the timeline, three lanes over one time axis: the price with the
bell ahead of it (and, for each past quarter in view, the bell of its opening day with the price that followed running
through it); the engine's number day by day, with what the stock then did at each report; one strip per family
colored by its push on the number. Zoom: this quarter, year to date, one year, three years, all; a stepper that shows
one quarter whole and reads the page as of its opening day; a strip of the whole history with a window to drag or
stretch; dragging across the chart; exact dates; each zoom can be taken back. A click on a day reads the whole page
as of that day, with the forecast as it stood and what followed.

**First run at AMD** (2026-12-02; log `D:/research/alpha-engine/outlook/logs/build-AMD-n1-first.log`). 69 quarters;
55 training (July 2009 to May 3, 2023), 14 test (from May 3, 2023); 900 cases, 182 of them in the test quarters; 33
voters, 21 voting today.

| What | Figure |
|---|---|
| Today (last close $463.70, to about Feb 3, 2027) | 65% that it closes higher; the report after that: 54% |
| The same as a price | middle $513 (+10.6%); half of the outcomes $429 to $612; 8 in 10 $366 to $718 |
| Weekly forecasts, test quarters | right way in 106 of 182 (58%); mean squared miss 0.2483 against 0.2500 for a coin and 0.2524 for always saying the training share of rises (52%) |
| Control | 19% of the 62 time shifts of the votes do as well (their median miss: 0.2685) |
| Leans of ten points or more | 71 of 119 went that way |
| Opening forecasts | right in 7 of 14; miss 0.2578 |
| The report after next | worse than a coin: 0.2945; right in 77 of 169; openings 3 of 13 |
| Without the fundamentals engine's vote | 107 of 182; miss 0.2586; 34% of shifts as good |
| Bands | the half band held the close after the report in 45% of the test cases, the 8-in-10 band in 66%; without the lean 46% and 69% |

What this says, and what it does not:
- The engine is **ahead of a coin by a little, within what time shifts give** (the rule's own wording for these
  figures). Fourteen quarters can show only a large effect; the record grows with every report.
- The weekly forecasts do better than the opening ones: at a quarter's opening seven to eleven voters vote, later
  about twenty.
- **The bands are too narrow as drawn.** The options' width held 8 in 10 of the outcomes only 66% of the time: AMD
  moved more than its options priced over these stretches (four test quarters rose more than 55%). The lean does
  not make the bands hold more often. A width taken from the company's own past moves is the first thing a next
  version should try; it is a change of rule and is written before it is run.
- **The longer reach has nothing yet.**
- Voters whose record runs against their own statement (on the page, "against its own statement"), the larger ones:
  a stretched valuation (B8), the Data Center share (B9), the option skew (M15), the guided gross margin (B2), the
  crowd (M8, two quarters only). Each is a thesis to look at again.
- The largest single push today is the fundamentals engine's decision (its record here: eight test quarters).

**Not done:** a record for the signals without history (news, analyst items, rumors, the crowd, the buy and sell
split); a second version of the rule; CVX and JPM; Claude's write-up, which waits until this version is settled.

## 11. The two-sided bell and candidates (rules n2 and n3, 2026-12-02)

**Owner (2026-12-02), on the two things proposed after the first run:** "go ahead with both, describe the set-up
first". The set-up was described before anything ran: the bell's width from the company's own past moves beside the
options (two yardsticks, three bells compared on the same test forecasts, the one closest to its claims drawn), and
four corrected theses for the four whose record on the stock ran the other way, with the caution that they were
written knowing the record and "count from the February 2 report on".

**Rule n2: the bell** (lab `engine_note.py` point 8, committed before its run, lab 003ad4d). The engine's share of
the bell still lies above the day's close. The size of each side is the company's own: every past case's move from
its day to the close after its report, in widths of its own day; the rises size the upper side and the falls the
lower one. It is learned on the training quarters and updated after every report, like e+ and e-. Two yardsticks
were run: the options' width of the day, and the stock's own volatility over the last 63 sessions. The page draws the
bell whose two bands held closest to one half and 8 in 10 over the test cases (the two gaps added).

| The bell, over AMD's 182 weekly test forecasts | Half band held | 8-in-10 band held | Without the engine's lean | Off its claims by |
|---|---|---|---|---|
| The options' width, the same on both sides (rule n1) | 45% | 66% | 46% and 69% | 20 points |
| AMD's own rises and falls, against the options' width of their day | 44% | 71% | 46% and 76% | 15 points |
| AMD's own rises and falls, against the stock's own volatility of their day | 45% | 74% | 47% and 80% | 11 points: drawn |

- The two-sided bell on the stock's own volatility is the closest and is the one drawn. Without the engine's lean it
  holds what it claims (47% and 80%); with the lean it holds a little less. The lean, as good as the number is today,
  does not make the bands hold more often.
- It is wide today: AMD's last 63 sessions ran at 92% a year, against 63% priced by the options. For the report of
  about February 3, 2027: middle $530 (+14%), half of the outcomes $406 to $677, 8 in 10 $297 to $889.

**The four corrected theses** (lab `companies/AMD.json`, round 3, committed with rule n2 before their run). The
engine reads every thesis as a vote on the stock's path to the report; these four were written about something else
(two about the gross margin figure, one about the size of the report-day move, one about the report-day reaction), so
the page now says "the stock went the other way" instead of "against its own statement". Restating a direction changes
nothing in the number, since the record decides the push; each correction therefore measures something else or reads
under a sharper condition.

| New | Corrects | What it reads | Its own record at AMD | In the engine, alone beside the others |
|---|---|---|---|---|
| B10 | B8, stretched valuation | Only while the multiple is stretched: revenue growth speeding up (for) or slowing (against) | +0.21 with the stock's stretch before the report over 64 reports; 16% of time shifts as strong | right in 96 of 182 (miss 0.259) |
| B11 | B9, Data Center share | The change in Embedded's share of revenue less Gaming's | +0.07 with the change in gross margin over 14 reports; 92% of shifts as strong | 102 of 182 (0.255) |
| R8 | B2, guided margin | Non-GAAP gross margin less the guided figure, last four reports (read from each release's reconciliation table; 23 of the last 30 releases print it) | +0.19 with the report-day reaction over 23 reports; 23% of shifts as strong | 96 of 182 (0.256) |
| M16 | M15, option skew | The skew only in the top or bottom fifth of its own history, read the other way round | the figures of M15 (+0.14 with the reaction over 31 reports; 33%) | 108 of 182 (0.245) |

Without any of them the weekly record is 106 right of 182 (miss 0.2483). **With all four voting at once it falls to
90 of 182 (0.2716; 53% of time shifts as good).** None of the four beats its control on its own outcome. Three of them
make the number worse in the test quarters and one (M16, which votes rarely) leaves it about where it was.

**Rule n3: candidates** (lab eac16bc, committed before its run; a change made after the run of n2 and for the reason
that run gave). A thesis written after the engine's first run is a candidate. Its record is counted and shown like any
other's; it votes in the number from the first quarter whose opening point comes after the day it was written. The
four are candidates until the report of about February 2, 2027. The page gives the record with them voting from the
start, and each alone beside the others. With n3 the number and its record are those of section 10 (65%; 106 of 182).

**What this run says about the engine itself.** Four voters with no more than a weak record were enough to take the
weekly record below a coin. The note's formula gives every voter the push its counted record implies, and a short or
weak record still implies a push of a tenth or so in log-odds; a dozen of those add up to noise as large as the
signal. The correction agreed on 2026-11-14 (a voter votes only if its skill beats its own time-shifted control in
the training stretch; `docs/engine/PER_COMPANY_ENGINE.md` section 5, point 3) was left out of rule n1 because the
owner asked for every signal to vote with its record as the input. Whether to bring that bar in, or a stronger pull to
no effect for short records, is the next decision; it is a change of rule and is the owner's.

**Also built for this:** the non-GAAP gross margin of each release (`outlook_lib.adjusted_gross_margin`), the
at-the-money implied volatility in the option features, per-thesis dead zones and percentile bands.

## 12. The bar (rule n4, 2026-12-02)

**Owner (2026-12-02),** offered the bar, a stronger pull to no effect for short records, or no change: "go with 1,
describe the set-up first". The set-up was described before anything ran: what the bar is, that the control applies
it too, what is counted, and what each outcome would mean (a better record: the bar stays; a worse one, or almost
nobody passing: no single signal stands out, and the choice is the owner's).

**The rule** (lab `engine_note.py` point 5, committed before its run, lab 0ca7867). In each quarter a voter votes
only where its record is stronger than chance gives: the size of its skill 1 - e+ - e-, whichever way it points, may
be reached by at most 5% of its own time shifts over the known cases, and it must have voted in at least 8 quarters of
them. The bar is set anew every quarter, with the counts; a voter under it keeps its counts and moves nothing. The
control of the record sets the bar anew on the moved votes. The floor of 8 quarters was added while the tests were
written: without it a clean record of two quarters passed, against what the owner had been told.

**First run at AMD** (log `D:/research/alpha-engine/outlook/logs/build-AMD-n4-first.log`):

| | With the bar (rule n4) | Every signal voting (rule n3) |
|---|---|---|
| Today, for the close of about 2027-02-03 | 45% | 65% |
| Signals that vote today | 2 of the 21 with a reading | 21 |
| Weekly test forecasts that point somewhere | 146 of 182 | 182 of 182 |
| Of those, the right way | 79 (54%) | 106 (58%) |
| Mean squared miss (a coin: 0.250) | 0.2587 | 0.2483 |
| Time shifts that do as well | 71% of 62 | 19% of 62 |
| Leaning ten points or more, and right | 21 of 36 | 71 of 119 |
| At the opening of each quarter | pointed in 1 of 14, wrong | right in 7 of 14 |

- **Who passes.** Today: M6 (the short side; 3% of its time shifts as strong), B8 (a stretched valuation; 0%, its
  record running the other way) and W8 (long interest rates; 3%, no reading today). Over the 14 test quarters: B8 in
  13, W8 in 10, M6 in 2, B9 in 1, nobody in 1. **Three of 37 signals is about what a bar of 5% passes by luck alone
  (about two).**
- **The bar made the record worse.** B8 passes on its training record (the stock rose after most of its "stretched"
  readings up to 2023) and in the test quarters its pushes pointed the right way in 59 of 143 forecasts; W8's in 59
  of 87, M6's in 10 of 12. One voter whose pattern did not carry over is enough to sink a number made of two or three.
- **Read with section 11:** adding four weak voters sank the unfiltered number, and filtering down to the few that
  pass sank it too. Neither version shows, over these 14 quarters, more than chance gives. What does hold is the
  bell's size: under the bar's number the two-sided bell on the stock's own volatility held its half band 45% and its
  8-in-10 band 79% of the time (the options' bell: 46% and 68%).
- The fundamentals engine's decision is under the bar (13% of its shifts as strong, eight quarters of record), so
  the number with the bar is made without it.

**On the page** (as told beforehand): the number with the bar, the number and the record with every signal voting
beside it, each signal against the bar in the table, and who was over it in the test quarters.

**For the owner to decide:** keep the bar; go back to every signal voting; or show no lean until one has earned its
place. Each is a version of the rule, written before it runs.

## 13. Every signal votes; the bar is information (rule n5, 2026-12-02)

**Owner (2026-12-02),** after the bar's run and given three ways on (every signal voting; keep the bar; no lean
until one has earned its place): "go with 1".

**Rule n5** (lab 2362fd2, committed before its run): the vote of rule n3. Every voter votes, a candidate from the
first quarter after its writing day. Each voter's standing against the bar is still worked out every quarter and
shown, and the figures of the bar used as a gate stand beside. The bell is the two-sided one of rule n2.

**The run at AMD** (log `D:/research/alpha-engine/outlook/logs/build-AMD-n5-first.log`) gives the figures of
sections 10 to 12 again, as it must: 65% that AMD closes higher after the report of about 2027-02-03 than its last
close; weekly test forecasts right in 106 of 182, a mean squared miss of 0.2483 against 0.25 for a coin, 19% of 62
time shifts as good ("ahead of a coin, within what time shifts give"); with only the signals over the bar voting, 45%
today and 79 right of 146, 0.2587, 71%. The bell drawn holds its half band 45% and its 8-in-10 band 74% of the time.

**Where the engine stands at AMD after one day of runs** (rules n1 to n5, each written before it ran):
- The number: a small lead over a coin that time shifts of the votes reach about one time in five. Not shown to be
  more than chance; not worse than a coin either.
- Adding four corrected theses at once made it worse; so new theses start as candidates.
- Letting only the signals with a standout record vote made it worse; so the bar is information.
- No single signal held stands out at AMD: three of 37 are over a bar of 5%, about what luck gives.
- The bell's size holds: each side as large as AMD's own past rises and falls against its own volatility.
- What can change the picture is new information with a record of its own, and the reports ahead: the signals read
  only since November 2026 (news, analysts' items, rumors, the crowd, the buy and sell split) have no history yet.

## 14. The why of a topic (owner, 2026-12-02)

**The request:** "i think individual view lookd very nice, i would like to see the "WHY" explanation for each signal
topic, clickable on its name description ex. crowd would show the twits, polymarket etc., macro, holders, flows etc
would give brief easy to digest snapshot of the decision matrix, some in heat map, some in graph etc".

**First version, built from what the file already holds** (`FamilyWhy` in `Outlook.tsx`): a topic's name is a link
beside the strips and in "What moves it today". It opens a panel under the timeline:
- what the topic does to the number today (or on the day the page is read as of);
- every signal of the topic: its reading in words, what its vote does to the odds, its record in plain counts
  ("before the rises it had said up 60% of the time, before the falls 42%"), and where it stands against the bar;
  the stories behind a reading where the thesis carries them; what has to be done where it has no data;
- the decision matrix: one row per voting signal, one column per report since the test stretch began, under a row
  with what the stock did from the quarter's opening to after its report. A filled square is a vote the stock then
  followed, a hollow one a vote it did not follow; blue is up, red is down.

**The data behind a topic** (owner, 2026-12-02: "go ahead with crowd and macro, then the rest"; lab `topics.py`,
main `TopicViews.tsx`). The file carries, per topic, a short list of views of the data its signals read, as it stands
on the build day; the panel draws them under the signals and the matrix. A view is a line, signed bars, odds, a list,
a small heat table or labelled figures. They are displays and feed nothing into the engine. Built for AMD:

| Topic | Views |
|---|---|
| Crowd | The Bullish share of the labelled Stocktwits messages over the seven days to each day, from the sampled history and from the hourly readings the crowd thesis itself reads (two samples of one stream: on 2026-12-02 they said 82% and 67%); how loud the stream is; the ten newest messages |
| Macro | The prediction markets' odds for the next Fed decision; the path they put the Fed's upper bound on; their figures for the month's consumer prices and for a recession; the ten-year Treasury yield with the change since the last report |
| Holders | The funds that opened and closed a position in each of the last eight quarters (heat table); the share of the stock the tracked funds hold; insiders' sales outside trading plans by month |
| Money flows | Net buying as a share of each day's dollar volume (bars); the volume against the usual |
| Short side | Short sales as a share of volume over the twenty sessions to each day, against its own middle |
| Options | Implied volatility and the put-less-call skew through time; the move options priced for each report against the move the stock made (heat table) |
| Customers and rivals | The named companies' capital spending and revenue on a year earlier by calendar quarter, and how the market took their reports (heat tables) |

**The remaining eight topics** (owner, 2026-12-02: "go ahead with the remaining 8 topics"; lab 77d0e62, 9a760b3).
Every topic of the page now has a builder, and a lab test holds that. Each view draws what the topic's own theses
read:

| Topic | Views |
|---|---|
| Fundamentals | Revenue on the quarter before by fiscal year and quarter (the seasonal thesis; over AMD's last six years the second-half quarters grew 9.1% on average, the first-half 4.6%); the growth rows the costs and inventory theses read; each segment's share of revenue; gross margin as reported and as the release printed it; market value over the last four quarters' revenue through five years |
| Guidance | What the company guided with its last report, in the release's own words; revenue against the guided midpoint report by report (above it in 19 of AMD's last 20); non-GAAP gross margin against its guided figure, in points; the guided margin beside the printed one; the step guided for the next quarter beside the report-day move |
| Capital actions | The diluted share count; cash spent on buybacks against pay given in shares, by quarter; the 8-K reports of completed acquisitions and disposals, each with a link to the filing |
| Fundamentals engine | The per-company engine's own run: its probability with every factor voting and under its noise bar, its record on the test quarters; its lean in each test quarter over what the stock then did; the ten factors that push hardest today, as shares of all the pushing |
| Analysts | Adjusted EPS less the consensus, report by report, in cents; the stories the local model typed as analysts' items, with the direction it read |
| News and rumors | The balance of the counted stories by day and kind (positive less negative); the counted stories; the unconfirmed reports; what the feed holds |
| Filings | The tone score of each earnings release; the report date against a year earlier, in days; the 8-K reports other than results, with links |
| Price behaviour | The stock's total return less the S&P 500 fund's over two years; before each report and on it: the 20 sessions before, the whole stretch since the report before, the report day, with the stretch now running as the last column |

What came with them:
- **A way into every topic.** The timeline had a row only for a topic with a vote on record, so News and rumors (its
  signals have no history yet) could not be opened. Every topic that has a signal now has its row (`topicRows` in
  `outlook-logic.ts`); a topic without a record keeps an empty strip.
- **A heat row may carry its own colour scale** (`limit` on a row), where the rows of one table differ in size (a
  guided step of 27% beside a report-day move of 1%). A table of more than nine columns takes two places of the grid.
- **A day in a list carries its year** (the acquisitions list runs back to 2005). A plain number shows two decimals
  under ten, one under a hundred, none above.
- **Left out on purpose:** the cash-flow line for businesses bought. The standard holds it for some of AMD's quarters
  only (it is empty for the quarter in which the 8-K of 2025-03-31 reported a completed acquisition), so a chart of
  it would mislead.
- **A disagreement found on the way:** for the report of 2026-11-03 the release printed adjusted EPS of $2.09
  (checked in the release text) and Alpha Vantage holds $1.84 for the same quarter, against its consensus of $1.68.
  Settled the same day: section 15.

Not built: the views as they stood on a past day (they show the build day). The news views cover the days the feed
has been read (from 2026-11-25); the older headlines collected for AMD are not read yet.

## 15. The consensus has to be on the basis of the figure it is set against (2026-12-02)

**The question** (owner, 2026-12-02: "find out which eps figure the consensus is comparable with ... please explain
what that means"). "Earnings per share" is not one number. A company reports the figure the accounting rules give
(AMD, quarter to 2026-09-26: $1.46) and an adjusted one that leaves out items it calls unrelated to the running of
the business (stock-based pay, amortization of acquired intangibles, this quarter a $1.1 billion change in the value
of warrants issued to customers): $2.09. Analysts forecast one particular definition, and a consensus is the average
of those forecasts. A reported figure is comparable with a consensus only when both use the same definition. Set
against another definition, the difference shows how far the two definitions lie apart and says nothing about a
surprise.

**What was found.** Three sources for AMD's last four quarters (reported / consensus):

| Quarter to | The release, adjusted | Alpha Vantage | Yahoo |
|---|---|---|---|
| 2025-12-27 | 1.53 | 1.53 / 1.32 | 1.53 / 1.324 |
| 2026-03-28 | 1.37 | 1.37 / 1.29 | 1.37 / 1.295 |
| 2026-06-27 | 1.66 | 1.66 / **1.35** | 1.66 / 1.608 |
| 2026-09-26 | 2.09 | **1.84 / 1.68** | 2.09 / 1.945 |

- Yahoo holds the release's own figure in all four quarters, so its consensus is for that figure.
- Alpha Vantage agrees with Yahoo to the cent in the first two quarters. In the last one both of its figures are
  about 25 cents lower than Yahoo's: it holds another definition of EPS there, on both sides. In the quarter before,
  only its estimate is 26 cents lower: its row mixes the two definitions.
- The 25 cents are about the size of either of two items AMD leaves out of its adjusted figure (stock-based pay 31
  cents a share, amortization of acquired intangibles 32 cents, each before tax). Which of them Alpha Vantage's
  source now counts is not established, and nothing below depends on it.
- A check that does not rest on either source: the company guided revenue up 13% for the quarter to 2026-09-26 after
  an adjusted EPS of 1.66; a consensus of 1.68 for the same figure would have expected no growth in earnings.

**What had gone wrong on the page.** It set the release's figure against Alpha Vantage's estimate: a beat of 41 cents
(24%) for the last report and 31 cents (23%) for the one before. On one basis the beats are 14 cents (7%) and 5
cents (3%), in line with revenue landing 3% above the guided midpoint in both quarters.

**The rule** (lab `outlook_lib.consensus_pair`, c20bdc7, written and committed before its run):
1. A source's consensus is on the release's basis where the source's own reported figure is the release's, within a
   cent. Yahoo is asked first, then Alpha Vantage.
2. Where no source holds the release's figure, or we hold no release figure, the pair is one source's own two
   figures (Alpha Vantage's, else Yahoo's): never a mix of two bases.
3. A report row says where its estimate came from (`estimateFrom`), and carries the other source's estimate where
   two passing sources are more than two cents apart.

The desk's earnings history applies the same rule to every report since December 2021 (since 2026-12-05,
`worker/lib/earnings-history.ts` consensusPair): the release's figure is the EPS the figures standard f1 read from
that release, its adjusted EPS first, then its GAAP EPS, so a GAAP-only report is compared too.

**What it changed at AMD** (file before and after, same day):

| | Before | After |
|---|---|---|
| Report rows changed | | 4 of 70 (the four quarters Yahoo holds) |
| Beat, report of 2026-11-03 | 41.0 cents | 14.5 cents |
| Beat, report of 2026-08-04 | 31.0 cents | 5.2 cents |
| Beat, reports of 2026-05-05 and 2026-02-03 | 8.0 and 21.0 cents | 7.5 and 20.6 cents (Yahoo's estimate has more decimals) |
| Reports above the consensus, last eight | 6 | 6 |
| The forecast (rule n5) | 65%, 106 of 182 weekly forecasts right, control 19% | the same; every voter's vote and record unchanged |
| Theses whose record against "EPS against consensus" moved | | 14 of 47; the largest: R8 rank correlation +0.25 to +0.16, R7 +0.05 to -0.04; no verdict changed |

The steady-beat thesis (R2) counts how many of the last four reports beat the consensus, so its reading and vote are
the same.

**Yahoo holds four quarters only.** `src/outlook/yahoo_estimates.mts` in the lab saves Yahoo's answer once a day
for each company with a thesis file (one request; `scripts/refresh-desk-outlook.mts` runs it before the build; a
failure leaves the saved answers). Since 2026-12-02 (owner: "1. yes") the nightly job `yahoo-estimates-daily`
(`worker/yahoo-estimates.mts`, 05:22) does the same for every S&P 500 company of the desk, and since 2026-12-05 for
the other Russell 1000 companies (after the S&P 500), so the consensus and its revisions are kept day by day for all
of them from that day on. A company reporting in another currency (Spotify, in euros) keeps its answer, but the
desk shows no consensus figures for it. The answers are kept under `D:/research/alpha-engine/estimates/yahoo/lookups/`,
so a quarter stays known after Yahoo drops it. Each day's answer also carries the estimates for the quarters ahead
as they stood that day (for the quarter to 2026-12-31 on 2026-12-02: 2.93, from 38 analysts).

**Limits.**
- For quarters before the four Yahoo held on 2026-12-02 there is no second source. A row like the quarter to
  2026-06-27 (Alpha Vantage's reported figure right, its estimate on another basis) cannot be told apart there. At
  AMD the earlier beats are small (0 to 3 cents in the eight reports published in 2024 and 2025), which is what one
  basis gives; that is an observation, not a check.
- The same error may sit in other companies' Alpha Vantage rows. The earlier check of 25 companies
  (`estimates/alphavantage/checks/`) found Alpha Vantage's reported figure equal to the release's adjusted one in
  about nine of ten comparable quarters; it could not check the estimates. The consensus study (c1) and any rerun of
  it read Alpha Vantage's own pairs and have not been re-examined for this.

## 16. The report ahead: a forecast of the report's own figures, and what analysts expect (2026-12-02)

**The request** (owner, 2026-12-02: "add report forecast and expected eps."). The outlook's first target was "the
next report's results against expectations" (section 1). Since the engine forecasts the stock (section 10), the page
had no forecast of the report's own figures, and its header showed no expected EPS.

**The rule** (lab `src/outlook/report_forecast.py`; r1 in f9ef3f1, r2 in 06ad6ca, each committed before its run):
- **Two questions about the report ahead:** does revenue land further above the company's guided midpoint than usual,
  and does adjusted EPS land further above the analysts' consensus than usual. "Usual" is the middle of the last
  eight landings. "Than usual", because a company that guides low lands above nearly every time (AMD: in 24 of its 25
  guided quarters); what is open is whether the report beats the company's own habit.
- **The vote** is the engine's own (section 10), counted against this outcome: the same signals, the same e+ and e-,
  training on the first 80% of the quarters and rolling after. It is made where 25 quarters have an outcome.
- **The bell** is the spread of the last eight landings around their middle, in the figure's own units. It leans by
  the vote only where the vote's record is ahead of a coin; the vote's number and record are shown either way.
- **The record:** the vote on the test quarters with its time-shift control; the bell on every report that had one,
  each built from the reports before it.

**Two runs, both shown.** The first run of r1 showed two flaws, and r2 corrects them:

| | r1 (first run) | r2 (current) |
|---|---|---|
| The bell's sizes come from | every earlier report | the last eight reports |
| EPS, 8 in 10 between | $1.75 and $6.57 | $2.93 and $3.25 |
| Revenue, 8 in 10 between | $16.73B and $18.48B | $17.40B and $18.15B |
| Revenue bell: landings inside the half band / the 8-in-10 band | 3 and 9 of 13 | 7 and 13 of 17 |
| EPS bell: landings inside the half band / the 8-in-10 band | 43 and 50 of 58 | 27 and 45 of 59 |
| The bell leans by the vote | always | only where the vote is ahead of a coin |

r1's EPS bell was wide because the EPS landing is measured against the price, and AMD's price in 2009 to 2016 was
two to eleven dollars against more than four hundred today.

**AMD, the report of about February 2, 2027** (built 2026-12-02):

| | Revenue | Adjusted EPS |
|---|---|---|
| Expected | $17.00B guided (analysts: $17.06B, 36 of them) | $2.93 consensus (38 analysts; $2.65 a month ago; 19 raised and 2 cut in 30 days) |
| The habit (middle of the last eight landings) | 4.2% above the midpoint | 8 cents above the consensus |
| At the habit | $17.72B | $3.01 |
| Half of the outcomes | $17.50B to $17.94B | $2.95 to $3.07 |
| 8 in 10 | $17.40B to $18.15B | $2.93 to $3.25 |
| Reports with the figure / with an outcome | 25 / 21 | 70 / 66 |
| The signals' vote | none: 21 quarters with an outcome, the vote needs 25 | 68% on a landing above the habit |
| The vote's record, 14 test quarters since May 2023 | | right in 90 of 182 weekly forecasts; mean squared miss 0.300 against 0.250 for a coin; 92% of 59 time shifts do as well; at the openings right in 4 of 14: no better than a coin so far |
| So the bell | stands on the habit | stands on the habit; the vote does not lean it |

The revenue vote starts by itself once 25 guided quarters have an outcome (four more reports).

**Expected EPS** (`period.consensus`, lab `outlook_lib.yahoo_trend`): Yahoo's newest saved look-up gives, for the
quarter not yet reported, the consensus EPS and revenue with their spread and the number of analysts, the EPS
consensus of 7, 30, 60 and 90 days before, and how many analysts moved their estimate in 30 days. The page's header
shows the expected EPS with where it stood a month before.

**The page** (`TheReport` in `Outlook.tsx`, under the forecast): one column a figure. The figure at the habit in
large type, in words against what is expected; the bell as a bar (the 8-in-10 band, the half band inside it, the
middle, and what was guided or expected as a dashed mark); the vote with its record, or why there is none; how the
bell has done. "The last reports" opens a table of the last twelve reports: expected, came in, landed, the habit
then, above or below it, where it fell against the bell, and what the vote said. On a past day the card shows what
was expected for the report then ahead and what followed.

**Limits.**
- The EPS landing is measured against the price, as the page's "surprise" is. Over years in which the price moves a
  great deal, cents and share-of-price drift apart; eight reports is a short enough window for that not to bite.
- Eight landings make a coarse bell: four on each side.
- The history of the consensus before 2026-12-02 is one final EPS figure per quarter; revisions and revenue consensus
  are held only from that day on.

## 17. Expected fundamentals: the engine on them, and the figures on the page (2026-12-02)

**The request** (owner, 2026-12-02: "should we run probability engine on the expected fundamentals, calculate future
derivative values, pe, intrinsic value, etc, what ever is computable, nowcast forecast"). Three steps were proposed
and the owner said "do all three": the ceiling on the company itself; the same with what was knowable; the expected
figures shown on the page.

**The rule** (lab `src/outlook/expected_engine.py`, rule x1, committed in d254d43 and 74cad50 before its run). The
frame is the forecast's own (section 10): the same question, quarters, weekly forecasts, counts and time-shift
control. Only the voters differ. A fundamentals voter is one figure of the quarter whose report ends the stretch,
read as the fundamentals engine reads it: its change on the same quarter a year earlier, ranked against the
company's trailing 20 such changes; above the middle it votes up, below it down.
- **Run A, the ceiling:** every figure of the quarter's own report (the 64 standard fields) and the multiple on its
  revenue vote from the quarter's opening, as if the report were known in advance.
- **Run B:** revenue, gross profit and the multiple only, with their real values.
- **Run C, what was knowable:** the same three from what was public before the day: the guided midpoint times one
  plus the usual landing; that revenue times the guided margin less the gap between the printed and the reported
  margin; the day's market value over four times that revenue.
- **Run D, for information:** the forecast's own signals with run C's three added from the first day.
- **Not in the runs:** earnings per share. No expectation of them was known at a quarter's opening: the company
  stopped guiding its expenses, analysts' estimates by day are held only from 2026-12-02, and a quarter's final
  consensus was not known when it opened.
- **What each outcome would mean** was written in the rule before the run (its point 7).

**AMD, first run** (14 test quarters since 2023-05-03, 182 weekly forecasts; a coin's mean squared miss is 0.250):

| Run | Signals voting | Weekly forecasts right | Mean squared miss | Time shifts doing as well | Openings right | In words |
|---|---|---|---|---|---|---|
| The forecast as it is (rule n5) | 22 today | 106 of 182 (58%) | 0.248 | 19% of 62 | 7 of 14 | ahead of a coin, within what time shifts give |
| A: the whole report known in advance | 57 | 78 of 182 (43%) | 0.342 | 100% of 62 | 5 of 14 | no better than a coin so far |
| B: revenue, gross profit, the multiple, known in advance | 3 | 105 of 182 (58%) | 0.257 | 65% of 62 | 7 of 14 | no better than a coin so far |
| C: the same three, as they could be expected | 3 | 109 of 181 (60%) | 0.243 | 5% of 62 | 7 of 13 | ahead of a coin, beyond what time shifts give |
| D: the forecast's signals with C's three added | 41 | 110 of 182 (60%) | 0.245 | 18% of 62 | 6 of 14 | ahead of a coin, within what time shifts give |

How I read it:
- **The ceiling fails.** With the whole report known in advance the engine does worse than a coin, and every time
  shift does as well. Fifty-seven figures voting at once, each with a thin record, give an overconfident number; the
  same happened when weak signals were added to the forecast (section 11). By the rule's own reading, expected
  figures then cannot be expected to tell the direction either.
- **The three knowable figures come out ahead, at the edge.** Run C is right in 109 of 181 and
  3 of 62 time shifts do as well, just inside the 5% line. Its forecasts sit close to one half: of the 13 that
  leaned ten points or more, 3 went that way. One run of four passing at 5% is not rare. It is a candidate
  result, to be confirmed by the reports ahead, and the outcome the rule did not foresee (C ahead while A and B are
  not).
- **Added to the forecast** (run D) the three move it from 106 to 110 right of 182, within what time shifts give.
- **The owner's decision (2026-12-02):** the three do not become voters of the forecast: "they should not vote
  twice". His reading of the runs and his proposal for the engine's structure are in section 18.
- **Today** the three alone give 58% that the stock closes higher after the next report. They do not vote in
  the page's number: by rule n3 a signal written after the engine's first run is a candidate.

**The expected figures on the page** (lab `expected_views.py`; displays, no vote). From Yahoo's newest saved
look-up, at the last close:

| | Last four quarters | Quarter to Dec 26 | Quarter to Mar 27 | Fiscal 2026 | Fiscal 2027 |
|---|---|---|---|---|---|
| Revenue | $45.44B | $17.06B | $19.10B | $52.23B | $95.77B |
| Adjusted EPS | $6.65 | $2.93 | $3.30 | $8.09 | $17.61 |
| Price over earnings | 69.7 |  |  | 57.3 | 26.3 |
| Market value over revenue | 17.0 |  |  | 14.7 | 8.0 |
| Earnings over revenue | 24% | 29% | 29% | 26% | 31% |

The table on the page also carries the growth on a year earlier, the analysts' range and number, where the EPS
estimate stood 30 and 90 days before, and how many analysts raised and cut.

**Intrinsic value is shown as arithmetic on stated assumptions, never as one figure.** Earnings reach the analysts'
figure for the second fiscal year, grow for four more years, the share is then priced at a multiple of that year's
earnings, and that price is brought back to today at a required return. Two views lay the assumptions out as grids:
- the yearly growth today's price assumes, for required returns of 8, 10 and 12% and closing multiples of 15, 20
  and 25 (at 10% and 20 times: 21% a year after fiscal 2027);
- what a share would be worth at a required return of 10% for growth of 0, 10, 20 and 30% a year (at 20 times:
  $217 (-53%), $318 (-31%), $450 (-3%), $620 (+34%)).

**The page** (`TheExpected` in `Outlook.tsx`, under "The report ahead", shown for today only): the views, then the
table of the four runs with the rule's reading in words, then today's three readings with what each vote does. A new
view kind, `table` (written cells), joins the six of section 14.

**Limits.**
- The company had guided the quarter's revenue before it opened in 37 of the 69 quarters (14 of the 14 test
  quarters), so run C's record in training rests on about two dozen quarters.
- Run A is one way of reading the report (each figure against its own trailing year-on-year changes). It says this
  reading does not tell the direction at AMD; it does not say the report holds no information.
- The valuation grids depend wholly on the required return, the closing multiple and the growth assumed.

## 18. The owner's proposal: forecast the figures, then map them to the price (discussion, 2026-12-02)

Nothing in this section is built. It records the proposal, what of it we already hold, and what AMD's own reports say.

**The owner's words.** "judging by test market prices future into the price well ahead of time, so when the numbers
perform as promissed or even better nothing happens, however when they drop, even tiny bit downward pressure is
huge, sometimes panic sell off ... we were running correlation of fundamentals to the future marketcap, hohwever the
hypothesis doesnot stand in real market. fundamentals already correlated, already priced in not only at the time of
the 10k,q release but at the guidance release and if im not mistaken even some time earlier. should we train the
dependencies on the data current to the press release, basicaly quarter end data (comes out 45 days after q-end) to
quarter end marketcap, then forecast engine: use guidance, later 10k,q data to predict next fundamentals
(regression, fortune teller, etc -> can be constantly worked on, updated) and only then using the trained model
calculate the probability of up/down. in this setup current probaility engine merely merges the disparate voices
according to their strength into one easy to digest and act upon value, and real forcasting engine (all success
depends on that part) is the part we tweak and update, we use signals to forecast its outputs, not the marketcap."

**The proposal in three parts.**
1. A map from fundamentals to the price, trained on the same period (the quarter's figures against the market value
   of that quarter), not on a later one.
2. A forecasting engine for the next figures, fed by guidance, filings and the signals. This is the part that is
   worked on and improved.
3. The probability engine merges voices by their strength. Signals forecast the figures; they do not vote on the
   price as well.

**What is the same as the pooled engine of November** (lab `src/engine2/walk`, memory of 2026-11-16 to 11-18; 451
companies learned together): it had the same two stages, a nowcast of the next quarter's figures and one map from
figures to the window's return. What it found:
- the map pays when it is given the real next-quarter figures (rank correlation with the return +0.13; with the
  surprise against expectation +0.15);
- the nowcast forecast the figures well (revenue 0.89 with guidance) and earned nothing (+0.004), and a forecaster of
  the revenue miss reached 0.41 against the miss and about zero against the return: the part of a report that can be
  forecast from public inputs was already in the price;
- on one company alone (Apple) not even the real figures could be used: too few reports.

**What is different in the proposal.**
- The map is trained on the same period. The owner's formula of 2026-11-10 set the change in market value against
  the factor's change of the period before; this one sets it against the factor's change of the same period.
- Signals have one job, to forecast the figures. Today most of the 47 theses vote on the price with a record counted
  against the price.
- It is asked of the company itself, with the company's own outside signals (customers' spending, a supplier's
  monthly sales, unit shipments). The November nowcast had none of those.

**What AMD's own reports say** (70 reports; the report-day move is beyond the S&P 500):

| Adjusted EPS came in | Reports | Stock rose on the day | Median move | Fell 5% or more |
|---|---|---|---|---|
| above the consensus | 47 | 23 | 0.0% | 13 |
| on the consensus to the cent | 12 | 1 | -6.5% | 8 |
| below the consensus | 11 | 2 | -11.1% | 8 |

- A beat does nothing on the median day; meeting or missing is punished. This is the owner's observation in AMD's
  own figures.
- Rank correlations: EPS against consensus with the report-day move +0.37 (70 reports), with the stock's stretch
  before the report +0.03. Revenue growth on the year (the figure itself) with the report-day move +0.13.
- Revenue landing above or below the company's usual made no difference on the day (mean -1.3% against -0.9%; 21
  reports).
- So at AMD the price answers to the surprise in earnings against what was expected, on the day, and little to the
  figure itself. Run A of section 17 gave the engine the figures' year-on-year changes and failed; the same report
  read as a surprise would not have.

**Design points for the discussion.**
- The map should be in changes and surprises, not in levels of market value against levels of figures: both grow
  over the years and any two such series fit each other.
- The window that holds one piece of news is report to report (one report and one new guidance inside), not quarter
  end to quarter end.
- With a map of this shape the chain is: P(up) = the sum over outcomes of P(outcome) times P(up given the outcome).
  For AMD: P(up | beat) 49%, P(up | on consensus) 8%, P(up | below) 18%. Even a certain beat gives a coin; the
  worth of the forecaster is in the chance of a report that does not beat.
- The forecaster is then scored on its own target each quarter (did the report beat?), which has far less noise
  than the stock, and a signal's record is counted there.
- What is missing for that at AMD: analysts' figures by day (held from 2026-12-02 only), and what the street expects
  the next guidance to be.

## 19. The template on two more companies: Chevron and JPMorgan (2026-12-02)

The owner: "lets stick with v1 forecast, and do 2 other companies per plan, we need to check how well template would
scale to other companies". Lab 97ba034 and f6acc43 (thesis files, written before their first build), a510e50 (set-up
m3, written before its run).

**What was built.** Chevron (30 theses) and JPMorgan (31): the template's general theses, reworded from AMD's file,
and each company's world theses from its 2025 10-K. Chevron: Brent's quarter average on a year earlier, WTI on the
quarter before, oil's move between reports, the revenue and report-day moves of ExxonMobil, ConocoPhillips,
Occidental and EOG. JPMorgan: the fed funds rate, the yield curve, the VIX, the high-yield spread (over the quarter
and between reports), the ten-year yield and the revenue of five other large banks. One new thesis kind,
`series_growth` (a FRED series over the quarter so far against a year or a quarter earlier); the rate theses' words
now name the series they read.

**What carried over without work:** every general kind read on both companies (insiders, funds, short sales,
options, filings, tone, prices, valuation); both outlook files passed the desk's checks and show on the page.

**What did not:**
- No revenue guidance at either company, so the guidance theses, the report-ahead revenue bell and the expected
  fundamentals' run C are empty. A bank has no gross margin.
- JPMorgan had no analysts' consensus before 2025 (Alpha Vantage had not reached it). The Alpha Vantage job now
  fetches companies with an outlook file first; JPMorgan's history comes with the run of 2026-12-03.
- The fundamentals engine's reading (B7) exists only for AMD.
- ExxonMobil's history sits under its new CIK (2115436); found by the first build, corrected before any result.
- The high-yield spread from FRED goes back only three years.

**The world theses describe the figures.** Chevron: Brent's quarter average against revenue growth on the year,
rank correlation 0.95 (no time shift as strong); WTI against the quarter before, 0.83; the peers' revenue, 0.77;
oil's move between reports against the stock's, 0.37. JPMorgan: the ten-year yield's move against the stock's,
0.41; the rate, curve and VIX theses show nothing beyond their controls on revenue.

**Version 1's forecast at each company** (its own test quarters; money as in set-ups m2 and m3: $100,000, bills
when out, 2 basis points per side):

| Company | Test from | Weekly right | Openings right | Shifts as good (direction) | v1 followed, APR | Holding, APR | Deepest fall, v1 / hold | Shifts as good (money) |
|---|---|---|---|---|---|---|---|---|
| AMD | 2023-05-03 | 106 of 182 | 7 of 14 | 19% | +108.1% | +62.4% | -37% / -63% | 0% |
| CVX | 2023-01-30 | 97 of 193 | 6 of 15 | 15% | +8.9% | +10.0% | -12% / -21% | 32% |
| JPM | 2023-01-17 | 114 of 194 | 11 of 15 | 5% | +16.0% | +26.8% | -14% / -24% | 39% |

- **It does not carry.** At Chevron v1 is a coin and loses to holding; at JPMorgan it points the right way more often
  than a coin (at the 5% edge) and still loses 11 points a year to holding, being out of a rising stock half the
  time. Neither money result is beyond its time shifts.
- **What it does at all three is cut the falls** (Chevron -12% against -21%, JPMorgan -14% against -24%, AMD -37%
  against -63%), at the cost of return where the stock rose.
- **AMD's result reads as AMD's.** Its theses and rule were written with its history in view; on two companies whose
  theses were written before their first build, the forecast followed earns less than holding. The forward record
  decides AMD; the template, as it stands, is not a money rule.

## 20. The report calendar's addendum, a report not yet filed, and the forward record (2026-12-06)

**What was wrong.** The build read the pinned release calendar only (`engine/events/quarters-*.jsonl`). The pin
holds a quarter once its 10-Q or 10-K was filed by the pin's last day: 2026-11-05 for the research 50, 2026-11-10 for
the rest of the S&P 500. A report whose filing came later was unknown to the outlook. On 2026-12-06, 55 of the 498
files stood a report behind (reports first published between 2026-10-02 and 2026-12-03, NVIDIA's of 2026-11-17 among
them): their forecast still spoke of a report that had landed, and the theses that read other companies' reports
(AMD's customers) did not see those reports.

**The correction (lab 1153d3b).**
- `outlook_lib.calendar` reads the pinned calendar and its nightly addendum
  (`engine/events/addendum/quarters-new.jsonl`, rebuilt at 05:15 inside the guidance refresh). A pinned quarter is
  never replaced; an addendum row within ten days of a held quarter is skipped; a missing addendum stops the build
  (the D: protocol), it is not read as empty.
- The figures a release printed come from the published figures build
  (`engine/release-read/figures-merged/current.json`).
- **A report published and not yet filed** (no 10-Q or 10-K in the standard fundamentals) keeps its row, marked
  `unfiled`, with the revenue its release printed (`revenueFrom: "release"`) and no statement figures. The page moves
  to the next quarter at once; the theses that read the statements have no reading until the filing, and the page
  says so under "Last report".
- A report published before the open reaches the calendar the next morning, so the evening file of its reaction day
  still stands on the report before.

**Checked before the rebuild** on 14 companies built into a trial folder
(`D:/research/alpha-engine/outlook/trial-20261206/`):
- Chevron, JPMorgan and Microsoft came out equal to the digit (forecast and record).
- AMD's forecast moved from 0.5154 to 0.5242: the two customer theses now read NVIDIA's report of 2026-11-17, and
  one news thesis read later news. Nothing else changed.
- The nine companies that stood a report behind now show the next quarter, its guidance and its consensus: NVIDIA
  0.5843 to 0.3504 (not filed yet: revenue $115.844bn as the release printed it; 17 voters instead of 21), Applied
  Materials 0.2119 to 0.2754, Keysight 0.3597 to 0.3509, Ross Stores 0.4193 to 0.339, Hormel 0.554 to 0.4039,
  Salesforce 0.4111 to 0.4521, Analog Devices 0.6125 to 0.5482, Air Products 0.5356 to 0.5655, Freeport-McMoRan
  0.2862 to 0.4937.
- All 14 files pass the desk's checks. The whole universe was rebuilt the same night, together with the option
  readings of section 21; its result is given there.

**The forward record.** Since 2026-12-02 the evening build writes one line per company to
`D:/research/alpha-engine/outlook/forward/<day>.jsonl`: the forecast as made, never rewritten. From 2026-12-07 a line
also carries the report it stood on (`lastReport`), the open quarter's end, the company's base rate (`base`: the
share of its training cases that rose) and the lab commit that built it (`code`).

**Scoring rule f1** (lab `docs/forward-score-f1-2026-12-06.md`, committed before any line was scored;
`src/outlook/forward_score.py`):
- A line is resolved at the close of the reaction session of the first report published after the close of the
  line's price session: rose when that close is above the price session's, as in the forecast's own test.
- Kept out and counted in their own rows: lines built a report behind; reports whose reaction session was 2026-12-04
  or earlier (on the desk when the rule was written); repeats of a price session (weekend builds).
- Units of a company's report: its first line, a line a week (the headline; each report counts once) and the line
  of the eve.
- Measures: the share that rose, the share that went the forecast's way, the mean squared miss beside a coin's
  (0.25) and the base's, the leans of ten points or more, the two bands, the forecasts by size.
- Controls: each price session's forecasts shuffled among that session's companies 2,000 times (does the forecast
  tell companies apart); the mean forecast beside the share that rose by month, with no verdict.
- The followed account, from lines built on 2026-12-07 or later: a sleeve per company, in the stock when the
  forecast is above one half and in 3-month Treasury bills when below, 2 basis points a side, against holding the
  same companies from the same closes; 500 shuffles.
- **Read as a verdict only on 2027-03-01, 2027-06-01, 2027-09-01 and 2027-12-01.** Under 200 reports: too few to
  read. "Ahead forward" needs all three: a miss below the base's and below a coin's, at most 5% of the shuffles as
  good, and the followed account above holding. Anything else: no edge shown forward. Each reading is frozen
  (`forward/score/f1/readings/<date>.json`) and logged as one try (family `forward-f1`).

**First score, 2026-12-06** (after the rule's commit): 2,335 lines over five days, 467 companies; 937 repeats, 150 a
report behind, 9 before the rule (7 reports: 5 went the forecast's way; miss 0.2362 against the base's 0.2219);
1,239 on record, all open; no report has landed. The first are due on 2026-12-08 (AutoZone), 12-09 (Casey's,
Lululemon, Synopsys), 12-10 (Adobe, Broadcom, Ciena) and 12-11 (Costco).

**Where it runs.** The evening job `desk-outlook-universe` (18:30): the universe build with `--record`, the copy of
the outlook files, then `python -I src/outlook/forward_score.py` in the lab
(`D:/research/alpha-engine/outlook/forward/score/f1/current.json`) and `scripts/build-desk-outlook-forward.mts`,
which checks the score (the counts add up, each unit counts a report once, shares are shares) and writes
`worker/.runs/desk-outlook/forward-score.json` for `desk.outlookForward` and the page Research > Forward record
(owner). A score that fails leaves the outlook files copied and the desk's earlier score in place, and ends the job
in error.

## 21. Option readings from both chain archives, read by rule c4 (2026-12-06)

**What was wrong.** The outlook read the option history (to 2026-10-28) and the research 50's archived Schwab chains
(from 2026-10-31). The chains of the rest of the S&P 500, archived every evening since 2026-11-11
(`D:/research/alpha-engine/schwab-sp500/chains/`), were not read: for the 448 outlook companies outside the research
50 the skew thesis had no reading for the open quarter and the bell's width fell back on the stock's own volatility.
Checking the readings showed three defects in how a chain was read, for the research 50 as well:
- a contract nobody bids for was read as a quote;
- the skew's put and call were taken from different expiries;
- a closing quote too wide to hold a volatility was read as one.

**The correction (lab `8aa351a`, `6649999`, `2d6ac01`).** `outlook_lib.option_features` lays both archives over
the history (a session the history holds is not replaced; where both archives hold a session the research lane's
capture stands). A chain is read once: the reading is kept per company in
`D:/research/alpha-engine/outlook/cache/chain-buckets/` by the file's size and time and by the rule's name.

**Rule c4, how a chain is read.** A contract counts when it is a standard one, has a bid above zero with an ask not
below it, and an implied volatility above zero. Schwab fills the volatility and the delta of a contract nobody bids
for with figures that are not quotes.
- **Skew** per bucket of days to expiry: the put nearest a delta of -0.25 less the call nearest +0.25, each within ten
  delta points of its quarter.
  - Both come from one expiry: the nearest expiry of the bucket that offers the two.
  - A contract is read only when its quote pins its volatility within two points: half the spread over the
    contract's vega. A closing quote of 1.70 / 3.30 on a vega of 0.21 leaves the volatility open by almost four
    points either way, more than the skew it is to measure.
  - Where no expiry of the bucket offers the two, there is no reading.
- **At the money** (the bell's width): the call and the put nearest the price among strikes within 5% of it and
  quotes no wider than their own middle (the desk's rule for these chains).
- A contract that expired before the session forms no bucket.

**Measured before each step** on 858 chains of 33 S&P 500 companies (2026-11-11 to 2026-12-06) and all 1,595 chains
of the research 50:
- **A contract nobody bids for.** Read as before, 26 of 829 S&P 500 skews one to three months out lay beyond 30 points
  (General Mills -0.98 where the rule reads -0.04) and 42 of 732 at 8 to 30 days (General Mills -1.97 where the rule
  reads -0.02). Without such contracts: 1 of 785 and 7 of 643.
- **One expiry.** Taken anywhere in the bucket, the put and the call came from two expiries in 670 of the research
  50's 1,047 sessions with a reading one to three months out and in 735 of 1,033 at 8 to 30 days (S&P 500 sample: 189
  of 513 and 146 of 427). The reading then lay more than a point of volatility from one expiry's own in 525 and 637
  sessions (186 and 149). Microsoft on 2026-12-04 read -0.5 points where each of its expiries reads +2 to +3.
- **A quote that pins its volatility.** Outside the most liquid names the closing quotes at a quarter delta are wide:
  Ross Stores on 2026-12-04 read between -5.3 and +6.6 points across its eight expiries from 12 to 103 days out.
  The measure is how far the reading moves from one evening to the next, one to three months out:

  | Rule | S&P 500 sample: readings | median / 9 in 10 within | Research 50: readings | median / 9 in 10 within |
  |---|---|---|---|---|
  | Any expiry, a bid (c2) | 513 | 2.1 / 8.4 points | 1,047 | 1.6 / 6.0 points |
  | One expiry (c3) | 513 | 1.9 / 7.7 | 1,047 | 1.3 / 4.6 |
  | One expiry, pinned within 2 points (c4) | 156 | 1.0 / 2.9 | 934 | 1.1 / 3.2 |
  | Pinned within 1.5 points | 86 | 1.1 / 3.3 | 823 | 1.0 / 3.0 |
  | Pinned within 1 point | 33 | 1.6 / 5.3 | 662 | 1.0 / 2.9 |

  - The bar was set before the figures: the loosest condition at which the sampled S&P 500 companies' reading moves
    no more than the research 50's does under one expiry (1.3 points), with a reading at a third of the companies or
    more. Two points meets it: 23 of the 33 sampled companies keep a reading on some evenings, and none of the 11
    with six readings or more moves by more than three points at the median (7 of 31 did).
  - On one evening (2026-12-04, all 466 chains) 147 companies have a skew one to three months out where 435 had one
    without the condition; at 8 to 30 days 73 where 386 had. The rest have no reading: their quotes do not hold one.
- **Not taken:** the condition that a quote be no wider than its own middle, for the skew. It left 9 of 31 sampled
  companies with a median change above three points where 10 of 32 stood.

**Checked on 12 companies** built into trial folders, each against the same company built without the change:
- **The research 50** (their chains were read before, by the earlier reading):
  - Forecast unchanged at AMD, Chevron and NVIDIA. The skew reads 6.5 points where it read 5.0 (AMD), -0.5 where
    +1.5 (Chevron), +2.5 where -0.1 (NVIDIA).
  - Microsoft's skew reads +3.0 points where it read -0.5, JPMorgan's 3.7 where 4.7. Both now stand in the middle
    of the company's own range and cast no vote: Microsoft 0.6003 to 0.6103, JPMorgan 0.3917 to 0.3991.
- **Outside the research 50** the bell's width now comes from the options (volatility a year; by the stock's own
  before): Keysight 0.59 to 0.45, Analog Devices 0.68 to 0.47, Hormel 0.37 to 0.25, Ross Stores 0.31 to 0.29, Air
  Products 0.21 to 0.22, Prudential 0.24 to 0.26, General Mills 0.36 to 0.44 (its report is two weeks out).
  - A skew reading for the open quarter, and so one more vote: Keysight 0.3509 to 0.3035, Analog Devices 0.5482 to
    0.5162, Ross Stores 0.339 to 0.3523, Air Products 0.5655 to 0.5662.
  - Hormel has no skew its quotes can hold: no vote, the forecast stays at 0.4039.
  - General Mills and Prudential already had a reading from October's history; their forecast is unchanged.
- The in-sample records change only in the weeks since November that now have an option reading (at Keysight two
  more weeks take the bell's width from the options: 125 to 127).

**The universe rebuilt** (2026-12-07 06:45Z to 08:07Z, lab `2d6ac01`, eight at a time, no forward line written).
- **Built:** 496 of the 498 template companies. Okta and Everpure (P) have no company file in the standard
  fundamentals and were on the evening's to-do list too; Vylor (VYLR), the third on it, now has its first file.
  AMD, Chevron and JPMorgan were built with the same code and no daily copy (their copies of the day for version
  two stay as written that morning). 499 files, all readable, all from this run.
- **Served:** 498. AES is refused by the desk's check (today's bands collapse) and keeps the evening's copy. AES and
  Bio-Techne have no price after 2026-12-01 and closed within cents of one price for weeks before; PTC still does.
  Their options price a volatility of 0.03%, 5.5% and 6.0% a year. That is how a stock under a cash offer trades
  (not checked against the news). The readings are what the chains say; nothing was changed for them.
- **The calendar:** 55 files take their last report from the addendum; 11 of those reports are published and not
  yet filed.
- **The bell's width** comes from the options at 466 of the 467 files with a forecast (32 files have none).
- **The skew thesis (M15):** 201 companies have a reading from a chain of 2026-11-28 or later, 92 from a chain of
  2026-11-11 to 11-27 (no quotes that hold a skew since), 81 still stand on the option history's last reading of
  October, 125 have none.
- **Against the evening's forward line of 2026-12-06** (467 companies, the same price session, built before either
  correction): 240 forecasts are equal to the digit and 60 moved by more than 0.05.
  - The 53 companies with a report from the addendum: none equal, the median move 0.093, 37 above 0.05. The largest:
    Tyson 0.339 to 0.6975, Moderna 0.3974 to 0.6764, NVIDIA 0.5843 to 0.3504.
  - The other 414: 240 equal, 23 above 0.05. The largest: PPG 0.4598 to 0.2899, Netflix 0.4972 to 0.3469, Oracle
    0.4167 to 0.552.
- **The three largest outside the addendum,** each built at the three lab commits (before, calendar only, both;
  `D:/research/alpha-engine/outlook/trial-20261206-explain/`). The files built before reproduce the evening's line
  to the digit, so nothing else moved between the two builds.
  - PPG: the whole change is the skew thesis. It stood on the history's last reading (6.7 points) and now reads 0.1
    points on 2026-12-04; its push on the forecast went from +0.41 to -0.33.
  - Netflix (research 50): the skew read 7.3 points with a put and a call from two expiries and reads 0.8 by rule
    c4 on the same evening; the push went from +0.27 to -0.36.
  - Oracle: 0.4167 to 0.472 by the calendar (a peers thesis reads a later report and casts no vote), to 0.552 by
    the options: the skew reads +5.2 points on 2026-12-04 where the thesis stood on -7.3 of October's history.
- **Where today's skews stand.** Of the 190 chain readings with a place among the company's own earlier quarters,
  156 lie below the 40th percentile and 86 below the 10th (median 0.13); the thesis votes for a better reaction at
  151 companies and for a weaker one at 14. Most of it is the market's level, not the rule:
  - by the option standard o1 (one expiry at a time, 453 companies) the median company's skew was 3.1 points before
    August 2026 and 1.0 from August to October; the Schwab chains of November and December read 1.4 by the desk's
    reading without the quote condition;
  - the quote condition does not move the level: on the 1,309 captures the desk reads both ways the median is 1.9
    points with it and 1.9 without;
  - rule c4 reads a little lower than the desk's reading on the same companies (116 with both: 0.8 against 1.2
    points; the desk's is brought to 30 days, c4 takes the nearest expiry of one to three months).

**Not changed.**
- The option history itself (2019 to October 2026, `options-iv-features`, built by `worker/lib/option-features.ts`)
  took the skew's two contracts anywhere in a bucket, with no condition on their quotes, and was not rebuilt. A
  thesis's place among its own earlier quarters compares a reading by rule c4 with that history; for a thinly traded
  option name the history is noise (Hormel: over its last 60 readings the median change from one to the next is 34
  points; Keysight 1.6, General Mills 1.7, Microsoft 0.6).
- The move the options priced for a past report (`implied_move`) still reads the option history, which ends in
  October 2026.
- The desk's own skew (Implied volatility, Volatility) is read per expiry by `worker/lib/option-reading.ts` and was
  never read across expiries. The option standard o1 it continues holds one per-expiry series from 2019 to today;
  reading it in the outlook in place of the bucket features is the next step, and a change of the option theses'
  measure, so it is written down before it is built.
- **The day a report is dated by** (found while checking the rebuild; the pinned calendar's rule, not corrected
  here). The calendar dates a quarter by its first 8-K with item 2.02. For some companies that filing is a notice
  published weeks before the report: Tesla's deliveries, AbbVie's and Regeneron's research charges, the oil
  companies' price notes. In the S&P 500 sets, 223 of the 7,386 quarters ending 2023 or later have two such filings
  two weeks or more apart (94 companies; Tesla and AbbVie 15 quarters each, Diamondback 14, Occidental 13,
  Regeneron 11, Apollo 9), and the calendar takes the first in all 223. On 2026-12-07 twelve files date their last
  report more than 20 days before the desk's report day (Freeport-McMoRan 2026-10-02 against 10-27; AbbVie,
  Regeneron, Diamondback, Apollo, APA, Emerson, EOG, Kimberly-Clark, Occidental, Marvell, Veeva). For those
  quarters the reaction, the surprise and the forward record's day of resolution are taken on the earlier day.
  Corrected on 2026-12-07 by rule d1: section 22.

## 22. The day a report is dated by: rule d1, and the release reading it stands on (2026-12-07)

**What was wrong.** The release calendar pairs a quarter with every 8-K of item 2.02 accepted between the quarter's
end and its 10-Q or 10-K, and dates the quarter by the first of them. For some companies the first is a notice
published weeks before the report (section 21, last point): 223 of the 7,386 S&P 500 quarters ending 2023 or later,
and the last report of twelve companies on 2026-12-07. In those quarters the reaction, the surprise, the stretch
before the report, the guidance given with it and the forward record's day of resolution stood on the notice's day.

**The rule** (lab `docs/report-day-d1-2026-12-07.md`, written with its measurements and committed in lab `02edc44`
before it was built; code `src/outlook/report_day.py`; read by `outlook_lib.calendar` since lab `646cc0b`). A filing
*prints* a measure when the release reading holds an accepted figure of it from that filing; the *bottom line* is
diluted EPS or net income.
- One earnings filing in the quarter: its acceptance time.
- Two or more: the first that prints the quarter's bottom line; without one, the first that prints any figure of
  the quarter; without one, the last.
- No earnings filing: the time of the 10-Q or 10-K, as before.
- A filing accepted after the next quarter's period end is a later quarter's release and does not date the quarter
  (the amendment below).
- A quarter the addendum holds with an inferred period end (its 10-Q or 10-K is not filed) enters the calendar once
  one of its filings prints diluted EPS or net income of any period. Until then the company's report is awaited:
  the file stays on the earlier quarter, and its notes name the filing held back (shown under "Not held yet").
- The release figures of a quarter (the printed revenue, the adjusted EPS) are the chosen filing's own.
- The pinned calendar files and the addendum are not changed: the outlook picks the day when it reads them.

**Measured** against Alpha Vantage's report dates (a third party's copy, used as a check and nowhere else): the
pinned quarters ending 2012 or later that have such a date, 15,949 of 294 companies. A rule agrees when its day is
within one day of that date. The table is `python -I src/outlook/report_day.py measure` on the figures as they
stand after the repair of the reading below (`figures/20261207T103513Z`).

| Rule | all 15,949 | two or more filings, 957 | two weeks or more apart, 498 |
|---|---|---|---|
| The calendar: the first filing | 94.4% | 29.5% | 4.8% |
| The last filing | 98.0% | 88.8% | 93.2% |
| The first filing the reading calls an earnings release | 96.5% | 64.2% | 52.0% |
| The first filing printing revenue or diluted EPS | 97.5% | 81.7% | 75.5% |
| The filing with the most figures | 98.4% | 95.9% | 95.6% |
| **d1** | 98.1% | 91.5% | 91.2% |

- The rule document's own table was measured before the build, on the figures of the night before the repair: d1
  98.1%, 91.7%, 91.4%; the reading's own label 96.9%, 71.4%, 60.8%. After the second reading the label agrees less,
  which is why the rule reads what a filing prints and not what the reading calls it.
- "The most figures" agrees more than d1 and was not taken. It follows the formal release after a pre-announcement,
  and it can move a quarter's day when a later filing arrives. d1 states one fact of the data: the day the
  quarter's bottom line was first public.
- Of d1's 44 misses among the 498, 39 are filings before the formal release that print the quarter's EPS or net
  income (Hartford, Entergy, Air Products, Honeywell, Ecolab, American Express): the result was public that day.
  In 5 the rule's day is after Alpha Vantage's.
- Over all 27,216 pinned quarters ending 2012 or later: one earnings filing 24,651, none 1,019, the bottom line
  decides 1,508, another figure 4, nothing printed 34. The day differs from the calendar's in 1,028 quarters of 261
  companies, by 14 days or more in 749; 280 of them among the 7,386 ending 2023 or later.
- The edge, replayed on those 7,386 quarters as if each were not filed yet: 3,391 need no test (the 10-Q or 10-K
  came the same day), 3,814 enter on d1's day, 3 enter on an earlier day and move later, 178 wait for the 10-Q or
  10-K (97 of them fourteen days or more). Before the repair 204 waited.

**What the check uncovered in the release reading.** The waits were reports whose bottom line the reading did not
hold. The cause was the cached file a filing had been read from, in three forms:

| What had been read | filings | S&P 500 | Russell |
|---|---|---|---|
| A page of the XBRL viewer (`R1.htm`), cached as the exhibit because it is larger than the release | 636 | 238 | 398 |
| The short release, where a larger document of the filing holds the figures (an investor letter) | 102 | 102 | 0 |
| The 8-K's cover page: the release was never fetched | 191 | 181 | 10 |

- **The fetchers** (main repo): `worker/lib/exhibits.ts` knows a viewer page by its name and never selects one;
  `worker/edgar-fetch.mts` leaves it out of the largest-document pick; `worker/edgar-release-exhibits.mts` asks
  again for a filing whose only cached exhibit is a viewer page, and adds the filing's largest other document when
  it is larger than every selected one.
- **The reader** (lab `src/engine/release_read/read.py`, `e57cddf`, `68a3511`): a viewer page is not an exhibit,
  by its name or, for the older single exhibit file, by the SEC's header at its head; that older file is read
  beside the named exhibits only when it is larger than each of them. A filing without an exhibit is read from its
  own document only after the fetch step has asked the SEC for exhibits.
- **Read again.** `read.py reread --run <run> --apply` finds the readings made from other files than the reader
  takes now and queues them; the earlier reading stands until the second arrives. 929 filings of run `full-1` were
  read again by Haiku 5.5 through the Batch API for $0.59 (ledger $146.38), after 648 + 298 files were fetched from
  the SEC (`full-1/fetch/20261207T092015Z`, `...T093133Z`).
  - 294 now print diluted EPS or net income (209 S&P 500, 85 Russell), 60 another figure, 91 statements only; 461
    are still empty (notices, and filings without a release); 23 keep their shape. The reader calls 599 of the 929
    earnings releases, 125 before.
  - Not read: Toll Brothers 2005-12-08 (the answer ran past the reader's length), Kratos 2010-04-12 and 2015-03-12
    (no exhibit text), one Russell filing of 2016-05-05 the SEC answers 404 for.
- **The guidance regression** compared statements by their place in a filing, so a second reading with one
  statement fewer (L3Harris 2019-07-01, NRG 2020-07-30, Diamondback 2024-02-12) would have refused every later
  build. Since lab `7f8a5be` the statements of a filing read again since the published build are replaced and
  counted; any other missing statement still fails the build. The build of 10:30Z: 41 replaced, 0 lost; g3
  528,809 to 530,114 statements, the reported figures 87,432 to 87,508 quarters.
- **Six S&P 500 companies had never been read.** The bulk reading took its S&P list from guidance g1.2, built
  before the calendar's file of the six companies added later: Welltower 100 earnings filings, Target 98,
  Tapestry 92, Hasbro 91, Parker-Hannifin 91, T. Rowe Price 35 (507, from 2005 on). Since lab `d70b176` the
  nightly queue also takes every filing of the pinned S&P calendar that no run holds.
  Read on 2026-12-07 (one batch of 510 filings, $0.78; the night's build `20261207T140553Z`): 508 releases of the six
  are in g3 with 2,574 statements, 2,513 of them about a period ahead (Parker-Hannifin 926, Welltower 665, Tapestry
  557, Target 200, Hasbro 142, T. Rowe Price 84); the reported figures hold 87,591 quarters.

**The amendment: a late filer's window** (found by the desk's own check of the rebuilt files; written into the rule
document in lab `73b2a5e` before its code, `c996f8b`). A 10-Q or 10-K filed months late leaves the pairing window
open, and later quarters' releases fall into it: Super Micro's quarters ending 2018-09-30 to 2019-06-30 are each
paired with every release up to 2019-11-14. With no figure read, the rule's "last filing" dated four quarters by
that one release, and the desk refused the file (an observation dated after its quarter's report).
- The quarter's earnings filings are those accepted by the next quarter's period end; a later one is a later
  quarter's release. When every filing of the quarter is that late, all are kept.
- Of the 39,015 pinned quarters, 49 have such a later filing; the day of 15 changes. Alpha Vantage holds a date for
  5 of them: the rule agreed in none, the amended rule in 3. The table above is unchanged.
- In the outlook's files six rows change: Super Micro's five (2018-09-30 to 2019-06-30, and 2024-09-30) back to
  their own releases, Kraft Heinz 2019-03-30 from 2019-08-08 to 2019-06-07.
- A report published after the next quarter's period end is dated by an earlier filing of its quarter (AES's fourth
  quarter of 2006): a known miss.

**The build's five bars** (rule document, sections 5 and 8).
1. The lab's outlook tests: 215 pass.
2. Tesla, AbbVie, Freeport-McMoRan, Occidental, Regeneron, Apollo: the last report within a day of the desk's.
3. 23 companies without a moved quarter: every difference from the night before traced to a moved quarter of a
   company they read, to a release figure taken from the report's own filing, or to the night's newer inputs.
4. The night's addendum: 11 unfiled quarters, each in the calendar with a filing that prints its bottom line; none
   held back. The newest report day against the desk's own (`lastEarnings`): 494 of 499 within a day. The five:
   - Berkshire Hathaway: the 10-Q was accepted Monday 2026-11-09 for a Saturday release; no item 2.02 filing.
   - Vivmark Residential: no item 2.02 filing (its 8-K of 2026-11-05 carries items 2.01 and 9.01); dated by the
     10-Q of 11-09.
   - Atmos Energy and Expeditors: our 8-K of 2026-11-04 and 11-03 prints the result; the desk's later day (11-16,
     11-18) is Schwab's.
   - UDR: the filing of 2026-10-21 prints the quarter's EPS and net income before the full report of 11-02; the
     rule's known miss.
5. The universe rebuilt (2026-12-07 10:39Z to 12:08Z; AMD, CVX and JPM with the same code), against the files of
   the night before on the same price session:
   - 499 files, all readable; the desk serves 498 (AES is refused as before: no price since 2026-12-01, its
     merger closed 2026-12-02).
   - The last report's day changed at 19 companies: the twelve above and COR, EBAY, EQT, JKHY, PRU, SMCI, TSLA
     (Tesla 2026-10-02 to 10-21, Freeport 10-02 to 10-27, Marvell 11-02 to 12-01, Veeva 11-05 to 12-03).
   - 1,244 of 32,307 report rows carry another day, in 290 companies; 332 files say so in their notes. No report
     is awaited.
   - Of 467 forecasts, 70 are equal to the digit (none in a company with a moved row). 278 changed in a company
     with a moved row of its own (median change 0.015), 119 in a company without one (median 0.0027). 33 moved by
     more than 0.05, every one in a company with a moved row of its own; 17 crossed one half.
   - The largest: Tesla 0.4654 to 0.7103, Regeneron 0.5955 to 0.7443, Super Micro 0.5818 to 0.4414, HPE 0.5127 to
     0.6395, Hormel 0.4039 to 0.5224.
   - AMD 0.5242 to 0.4736: its quarters ending 2012-09-29, 2015-06-27 and 2022-09-24 moved from the warning's day
     (2012-10-11, 2015-07-06, 2022-10-06) to the report's (10-18, 07-16, 11-01); the macro, fundamentals and
     guidance families lost weight. Chevron 0.5901 to 0.6041 (28 quarters moved from an earlier item 2.02 filing
     to the report: 26 from 2008 to 2014, 2023-12-31 and 2026-03-31). JPMorgan 0.3991 to 0.4009 (no quarter
     moved).
   - The forward score: 2,335 lines, 937 repeats, 148 a report behind (150 before), 11 set apart as resolved before
     the rule (9 before), 1,239 on record, none resolved. Rule f1 is unchanged and carries a dated note; no line
     had been written by the new code when the day changed.

**Not changed, and known misses.**
- The pinned calendar files, the addendum builder, the desk's own report dates, the Russell 1000 calendar.
- Version two's notebooks read the pinned files' own days for peers' reports.
- The consensus studies c1 and nb1: their rerun on the full estimates archive will read the calendar by d1.
- A pre-announcement that prints the quarter's EPS or net income is the report's day (39 of 498 above). AMD's
  three warnings print neither in our reading, so those quarters are dated by the report.
- A quarter with one earnings filing keeps it, even when that filing is a notice and the report came under
  another item or only with the 10-Q.
- A report the reading holds no bottom line from waits for its 10-Q or 10-K at the edge.
- The nightly SEC cache (`worker/edgar-fetch.mts`) still passes over a release smaller than 20 KB whose name has no
  "99"; the reading's own fetch step asks for it the same night.
- The local GPU reader (guidance g1.2, g3's second reader) reads every cached exhibit file of a filing, the viewer
  pages cached before 2026-12-07 among them.

## 23. The Outlook reads guidance g3: whole revenue by name, a growth guide on its named base (2026-12-07)

**What was wrong.** The Outlook still read the reading's candidate of 2026-12-01 and, for a release it lacks, the
g1.2 standard; the desk has read g3 since 2026-12-05 (section 22). The switch uncovered two faults in how the
Outlook turns statements into a quarter's guided revenue:
- A growth guide was read on the same quarter a year earlier whatever it said. AMD guided against the quarter
  before from 2010 to 2017: for the quarter ending 2012-09-29 the release says "decrease 1 percent, plus or minus 3
  percent, sequentially" on 1,413 million dollars, about 1,399 million, and the row said 1,673 million. g3 holds
  more than twice the growth statements, so the first build with the switch alone made it worse and was taken back.
- A figure filed as revenue is often a narrower measure. AMD's row for 2013-09-28 took 1,300 million from "break
  even at an operating income level of $1.3 billion of quarterly revenue"; Marriott's rows held fee revenue,
  ServiceNow's and Workday's subscription revenue, Crown Castle's site rental revenue.

**The rules** (lab `docs/outlook-guidance-g3-2026-12-07.md`, each written with its measurement and committed before
its code; `src/outlook/growth_guide.py`, `outlook_lib.usable_guidance`, `guided_growth`, `guided_revenue`; lab
`df734d0`, `b9b093c`).
1. The Outlook reads the published g3 alone. A missing pointer stops the build. Rows only the local reader holds
   (`local_only`) are not used.
2. A statement filed as revenue or revenue growth is read only when its measure is the company's whole revenue by
   name: every word of the reader's name of it is in a fixed list of plain words (revenue, sales, net, total,
   consolidated, reported, the words of direction, size, period and of a guide) or in the company's own name. The
   check stands where the statements are read, so every reader follows: the report rows, the guide given with a
   report, the open quarter's guide, the report ahead, the expected fundamentals and the guidance view.
3. A growth guide becomes a guided revenue only where the quarter has no revenue level guided, on the base its
   words name: the quarter before ("sequentially", "quarter over quarter", a named quarter that is the one
   before) or the same quarter a year earlier ("year over year", "last year", a named quarter or year a year
   before; also when no base is named). A guide against another period (2019, in 2021 and 2022) or against two
   bases is not read. The earliest readable statement is taken; the base's revenue must be positive.
4. A report row keeps how it was guided (`guidedBasis`: `level`, `year`, `quarter`), and the page's "Guided
   revenue then" says so.

**Measured** on the live files and g3 before the code (set-up document, sections 7.1 and 7.5).

| Rows guided by a revenue level, by the name of the measure | rows | within 5% | within 10% | beyond 25% |
|---|---|---|---|---|
| whole revenue | 4,242 | 80% | 94% | 46 |
| another measure (40 companies) | 311 | 19% | 32% | 139 |

| A growth statement turned into revenue | rows | on the year before: within 5% / 10% | on the quarter before |
|---|---|---|---|
| names the year before | 348 | 82% / 92% | 27% / 53% |
| names no base | 260 | 75% / 91% | 44% / 67% |
| names the quarter before | 88 | 21% / 42% | 71% / 91% |
| is of another measure (store, comparable, organic, currency) | 603 | 65% / 89% | 42% / 65% |
| names another period, or two bases | 15 | not read | not read |

**The build's four bars.**
1. The lab's outlook tests: 228 pass.
2. Ten companies built before and after on one g3 build (AMD, CVX, JPM, INTC, BKNG, CSGP, RF, VEEV, WDAY, MAR): of
   687 report rows the guided revenue differs in 165. Each was rebuilt from the statement files under both readings;
   both reproduce the files in every row and every difference has its cause. AMD 38 rows (its sequential guides),
   Booking 26 (growth guides only g3 holds; landing rows 1 to 26), Intel 14, Marriott 55 (fee revenue, none now),
   Workday 24 (subscription revenue, none now; its landings beyond 10% from 16 to 0). Chevron and JPMorgan are
   identical but for the new field.
3. The universe rebuilt 14:20Z to 15:40Z on the night's g3 (`20261207T140553Z`), against the files of the morning
   on the same price session:
   - 499 files; the desk serves 498 (AES refused as before). Okta and Everpure have no standard fundamentals file,
     as before.
   - Of 32,307 report rows the guided revenue differs in 1,586, in 163 companies, each traced: a level only g3
     holds 326; a growth guide only g3 holds 281 (62 on the quarter before); the old level was of another measure
     245; the old growth guide is not read now 225 (another measure 214); the old level was the local reader's
     alone 157; the old level is no usable statement of g3 211; another value or release 108; another growth
     statement or base 33. One row could not be rebuilt and was read by hand: Truist 2025-06-30, where the old
     conversion multiplied a year-ago revenue the standard holds as negative.
   - Rows guided now: by a level 4,277, by a growth guide on the year before 641, on the quarter before 89.
   - Rows with a landing: 4,576 before (within 5% of the guide in 77%, within 10% in 92%), 4,978 after (80%, 94%).
     After, by basis: level 80% and 94%, the year before 79% and 92%, the quarter before 72% and 91%.
   - The open quarter's guide: gained at CoStar (986 million); lost at Corning (core sales), Marriott (fee
     revenue), ServiceNow and Workday (subscription revenue) and Truist (taxable-equivalent revenue).
   - Of 467 forecasts 454 are equal to the digit and 13 changed, none by more than 0.05.
     - Guidance moved one: AMD, 0.4736 to 0.4286. Its guidance family's push fell from 0.067 to 0.002: the margin
       thesis B2 now has 38 quarters of record where it had 23, and the landing habit R1 61 where it had 23 (its
       rank correlation 0.57 to 0.40); the inventory thesis B3 and the customer thesis W9 read guides too.
     - Three report days moved by rule d1, because the six companies of section 22 are now read: Parker-Hannifin
       2013-06-30 (2013-08-13 to 08-06), Hasbro 2013-09-29 (10-31 to 10-21), Tapestry 2017-12-30 (the same day,
       17:04 to 06:45); their forecasts moved by 0.009, 0.001 and 0.002.
     - Nine companies have one of them as a peer: Stanley Black & Decker +0.015, Xylem -0.013 (0.5083 to 0.4954),
       Illinois Tool Works -0.008, IDEX -0.006, Lululemon +0.004, Nike -0.003, Grainger +0.003, Pentair -0.001, 3M
       -0.0004.
     - No thesis of the 498 template files observes a guided figure: there the landing is a second target of two
       theses' records and takes no part in the forecast. The switch changes what those pages show (the guided
       revenue of each report, the report ahead, the expected fundamentals, the guidance view), not their forecast.
   - The forward score is unchanged (2,335 lines, 1,239 on record, none resolved). Lines built from this evening on
     carry the lab commit that built them, as rule f1 provides for a change of the code under the same rule.
4. AMD by hand against the releases' sentences: 2011-10-01 "increase 10 percent ... sequentially" on 1,574 million,
   1,731.4 million; 2012-09-29 as above, 1,398.9 million (it landed 9.3% under: the company warned on 2012-10-11);
   2014-12-27 "decrease 13 percent ... sequentially" on 1,429 million, 1,243.2 million; 2016-06-25 "increase 15
   percent ... sequentially" on 832 million, 956.8 million; 2013-09-28 "increase 22 percent ... sequentially" on
   1,161 million, 1,416.4 million.

**Not changed, and known limits.**
- After a spin-off, a merger or a change to continuing operations a growth guide refers to the year before as
  restated, and the standard fundamentals hold it as reported (Baxter 2015, Emerson 2023, Illinois Tool Works
  2013-2014, DuPont 2018). The landing's own guard removes only the extreme rows.
- A statement of another measure is not turned into a revenue even where it is the quarter's only guide (a retailer
  guiding comparable sales). A measure within a per cent of whole revenue under another name is not read either:
  Truist's taxable-equivalent revenue, Corning's core sales (within 10% in all 23 of its rows).
- The word list is fixed; a new way of naming whole revenue is not read until the list holds it.
- The guide given with a report (the next quarter's, `guidedGrowth`) reads revenue levels only.
- 110 whole-revenue growth statements of 45 companies print a dollar level in the same sentence while the standard
  holds no level statement of that release (AMD 2018-09-29: "$1.7 billion ... 7 percent year-over-year"; the row
  reads 1,758 million on the year before).
- The option readings are unchanged; they are the next step (the manual's open items).

**A narrower measure on the page (the same day, display only; lab `f7fed95`, `5d3cc57`, `c5598bf`).** After the
switch five companies that guide only a narrower measure for the open quarter showed no guide at all, and the
guidance view listed none of those guides. They are shown under the reader's own name of the measure and read by
nothing:
- the header's guided figure (`period.guidedOther`, only where the quarter has no whole-revenue guide): Workday
  "Guided subscription revenues" 2.6 billion, ServiceNow the same 4.25 billion, Marriott "gross fee revenues" 1,608
  million, Corning "core sales" 5.25 billion, Truist "Revenue-TE" 5.35 billion. Across the 499 files 82 open
  quarters hold a whole-revenue guide and these five a narrower one only;
- the guidance view's "What the company guided with its last report": a row for each name and period after the
  company's own metrics of that period; a growth figure is left out where the level of the same measure and period
  is listed; at most three such rows, beside the six of the company's own metrics.
- Corrected on the same view: a figure in percent of a metric guided as an amount is its growth. Corning's release
  reads "grow core EPS approximately 36% year over year to a range of $0.96 to $1.00", and the row read "Earnings
  per share 36%"; now the amount stands before its growth, and a growth given alone is labelled as growth.
- Check: the six companies built before and after on the same inputs differ only in `period.guidedOther` and the
  guidance view's rows; their forecasts are equal to the digit. The five files were rebuilt by hand; the other
  files take the two view corrections at their next build.

## 24. Option readings by one rule over the history and the chains: rule c5 (2026-12-07)

**What was wrong.**
- Rule c4 (section 21) read the archived chains only. Before November 2026 the outlook read the option history's
  stored bucket features, whose skew took its two contracts from any expiry of a bucket with no condition on their
  quotes. The skew theses (M15, M16) therefore set two different measures side by side across 2026-10-28.
- The skew thesis read the newest snapshot also when it held no skew, although one a day or two older held one.
- The move the options priced for a report ended with the history: 51 reports after 2026-10-28 had none.
- A chain's session was the New York day of its newest quote, and of several files of one session the last stood.
  A Sunday file stood for Friday and a pre-market file for its morning's session, each with the vendor's
  volatilities worked out again at that hour (manual section 4.2; handoff 455).

**Set-up first.** Lab `docs/outlook-options-c5-2026-12-07.md`, committed before its code (`9f0424a`), with three
dated amendments made before any universe build (its sections 6.1 to 6.9) and the results in its section 7.

**Rule c5.**
1. **The skew** is read by rule c4 from the option history's raw rows as from the chains
   (`outlook_lib.history_skews`, one function `quarter_delta_skew` for both): the put nearest a delta of -0.25 less
   the call nearest +0.25 of one expiry, each within ten delta points of its quarter and each with a quote that
   pins its volatility within two points.
   - Measured on the history's 610,034 snapshots of 510 companies: the stored feature moves 1.4 points from one
     snapshot to the next and 3.1% of its readings lie beyond 30 points; rule c4 on the raw rows moves 0.8 points,
     leaves 0.4% beyond 30 points, stands at the same level and holds a reading on 64% of the snapshots. The
     option standard o1's 30-day skew is no steadier than the stored one (1.5 points, 3.1%).
2. **The skew theses** read the newest snapshot that holds a skew among those at most seven days old.
3. **The bell's width** is unchanged: the at-the-money volatility from strikes within 5% of the price.
4. **The move priced for a report** (`impliedMove`, `moveRatio`) stays the at-the-money straddle of the first
   expiry on or after the reaction session, over the close of its snapshot: the newest snapshot at most ten days
   before the report, from the history's raw rows and after the history's end from the chain of that session.
   Thesis M2 reads it as before.
   - **The report's own part** is carried beside it (`pricedOwn`, `ownRatio`) and shown, read by no thesis. The
     straddle also holds the ordinary days to its expiry; they are taken out at the price the next expiry puts on
     a day. With `s1`, `s2` the two straddles and `d1`, `d2` the days from the snapshot to their expiries:
     `total = (s1 / 0.8)^2`, `later = (s2 / 0.8)^2`, `daily = (later - total) / (d2 - d1)`,
     own part `= 0.8 * sqrt(total - daily * (d1 - 1))`.
   - No own part where no next expiry holds a straddle, where it prices no more variance than the first, or where
     nothing is left. Nothing stands in for it.
   - On the page: the row "Of it, for the report itself" of the view "The move options priced for each report, and
     the move the stock made", and a sentence of M2's facts.
5. **Only a session's own evening capture is a chain:** the archive's manifest lists it as a complete capture made
   from 16:00 New York time on, and its newest quote is of that same day (`outlook_lib.evening_capture`; the
   cache of chain readings takes the rule name c5). Of the 13,767 archived chains of the 499 companies, 5,276 are
   not read.

**Why the own part is shown and not read.**
- As a measure of the report's move it is the better one. On the 12,202 reports with a priced move (2019-06 to
  2026-10), by the days from the reaction session to the straddle's expiry (0 to 2, 3 to 7, 8 to 14, 15 or more):

  | | reports read | move made over the move priced (median) | rank correlation with the move made | the same inside a company |
  |---|---|---|---|---|
  | the bare straddle | 12,202 | 0.64, 0.67, 0.54, 0.46 | 0.300 | 0.057 |
  | ordinary days at the stock's 21-session volatility | 11,375 | 0.70, 0.80, 0.71, 0.67 | 0.307 | 0.063 |
  | ordinary days at the price of the next expiry (the rule) | 11,615 | 0.72, 0.81, 0.74, 0.71 | 0.325 | 0.097 |

  The history holds about four expiries a snapshot, so the first expiry lies eight days or more after the report
  in 93% of the reports. The stock's own volatility was the first choice and failed at AMD: after the fall of
  April 2025 the ordinary days alone came out above the straddle, and after the jump of 2025-10-06 the own part
  was under a third of it. By the next expiry the two reports read 0.0814 and 0.0850.
- As the bottom of M2's ratio it is not fit. M2 says a larger priced move than usual is followed by a smaller move
  against the priced one: its reading has the priced move on top, its record has it at the bottom, so whatever
  noise the priced move carries leans the record the stated way. The own part is the difference of two variances
  and carries more noise. In the ten-company trial on the own part, the record moved the stated way in all nine
  companies that have one (Chevron -0.072 to -0.406, verdict "held"; Apple 0.230 to 0.011; JPMorgan 0.182 to
  -0.214), by 0.19 on average. So `impliedMove` and `moveRatio` stayed the straddle's.

**The seam.** Reports from 2026-10-01 (480): the history reads a straddle for 427 and an own part for 404 (own
part over the straddle 0.73 at the median, first expiry 17 days out); the chains for 50 and 48 (0.93, four days
out, since they hold weekly expiries). On the nine reports both sources read, the chain's straddle is 0.87 of the
history's and its own part 1.12. M2's readings after October 2026 therefore run lower against the same usual
move; M2 takes no side in the forecast.

**Checks.**
- The lab's outlook tests: 238 passed.
- Ten companies built before and after on the same inputs (AMD, CVX, JPM, AAPL, ROST, AOS, XYL, WDAY, HRL, DE):
  every differing leaf lies in the option theses, the options views, the report rows' priced fields, the forecast,
  the report forecast or the expected figures' run of the forecast's voters. Outside them one leaf differs at
  Apple and at JPMorgan, a count of news items that follows the feed between the two builds.
  - 257 report rows held a priced move before; 255 keep the same straddle, and the November 2026 reports of AMD
    and Apple are now read from the chain of the last evening before the report (AMD 0.0911 for the history's
    0.1047 six days earlier). Four more rows gain a priced move after the history's end; 247 of the 261 rows hold
    an own part.
  - M15's readings: between 82 and 215 a company after, 94 to 217 before; the thinly quoted lose the most (A. O.
    Smith 196 to 150, Xylem 171 to 132, Hormel 193 to 171), and of the shared readings 63% to 100% keep their
    sign.
  - Forecasts: unchanged at AOS, HRL, JPM and WDAY; the others move by at most 0.024 (ROST 0.3107 to 0.3346).
- By hand from the raw rows, without lab code: AMD's skew on three snapshots and the priced move of five reports,
  four from the history and the November 2026 report from the chain captured on the evening of 2026-11-02
  (straddle 0.091145, next expiry 0.103247, own part 0.084445): each the file's to the digit.

**The universe (built by hand 2026-12-07 18:00Z to 19:29Z, lab `main` `726647c`; no forward line written).**
- 499 files before and after, every one rebuilt (496 of 498 by the universe build, OKTA and P fail as in every
  run; AMD, Chevron and JPMorgan by their own builders). The files before are the morning's build of the same
  day, kept in `D:/research/alpha-engine/outlook/trial-20261207-options/o1-before`.
- The two builds are not on the same inputs: between them the day's Alpha Vantage batch gave 24 companies a
  consensus history, and their analyst voters changed with it. They are counted apart.
- **Priced moves.** 12,417 report rows before, 12,457 after; 12,404 keep their straddle and none is lost.
  - 40 rows in 40 companies gain one, every one a report answered from 2026-11-12 to 2026-12-04 and read from a
    chain; 38 hold an own part.
  - 9 are now read from the chain of the last evening before the report, before from the history's last
    snapshot of 2026-10-28.
  - 4 older rows changed because the close lay exactly half way between two strikes (CTSH, DOW, FANG, FIS): the
    earlier reader took whichever came first, the rule takes the lower.
  - 11,857 rows hold an own part, 0.73 of the straddle at the median.
- **The skew thesis.** 92,629 readings before, 76,609 after. Of the 1,499 records of the three option theses
  1,205 keep their verdict; 292 of M15's changed, most between "not beyond the control" and its neighbours.
  - The reading that stands today is 0 to 3 days old in 296 companies (163 before) and 25 days or older in 7
    (107 before); 130 hold none (127).
- **Forecasts.** Of 467: the same in 107, moved by more than 0.02 in 121 and by more than 0.05 in 30 (median
  0.0078, largest 0.1633, Quanta 0.4911 to 0.3278).
  - Where only the option voters' own readings differ (423 companies): more than 0.05 in 21.
  - Where the consensus changed (24): more than 0.05 in 8.
  - The 30 are listed with M15's vote and push on both sides in the lab document's section 7.5.
- **The desk copy:** 498 served. AES is skipped as before this step (its last close is of 2026-12-01 and the
  bands of its forecast collapse into one another).

**Known limits.**
- **An old skew can stand and vote.** A thesis's reading today is the last checkpoint of the open quarter that
  holds one, and rule c5 looks seven days back at each checkpoint. A company whose chains seldom hold a skew keeps
  an earlier checkpoint's: 52 of M15's 310 votes stand on a reading older than ten days (118 of 305 before).
  - Microchip is the largest. Of its 17 evening chains since 2026-11-11 one holds a skew 31 to 90 days out
    (2026-11-17: the put at 50, delta -0.171, volatility 69.2; the call at 65, delta 0.316, volatility 57.6; 11.6
    points, higher than in every earlier quarter). It stands from the checkpoint of 2026-11-20 and votes with
    the largest push of the universe (0.499); the forecast went from 0.3588 to 0.4818.
  - Left as it is: how long a reading stands is the forecast's rule (n5) for every thesis. A change of it is a new
    rule with its own set-up.
- **Two universe builds hours apart do not isolate a code change:** the consensus batch, the news feed and the
  crowd's messages move between them. A trial folder with both sides built one after the other does (the ten
  companies above).
- The own part is off where the nearer days are priced unlike the days between the two expiries; where two
  expiries are held, 4.6% of the history's reports get none.
- The option standard o1 is not rebuilt (`docs/engine/STANDARD_OPTIONS.md` section 13).

## 25. A company that has left trading (2026-12-07)

**What was wrong.**
- AES and Bio-Techne closed their mergers on 2026-12-02 (each an 8-K with items 2.01, 3.01, 3.03 and 5.01; trading
  was suspended before that day's open). DoubleVerify last traded on 2026-11-27, Kenvue on 2026-10-30.
- The vendor's quote of such a share keeps answering with its last price. During sessions the desk's live snapshot
  took that price as the session's provisional close, so AES, Bio-Techne and DoubleVerify stood under the session's
  date, with their returns over a week, a month and a year measured to it.
- All four kept a projected next report (AES 2027-02-02, Bio-Techne 2027-02-03, DoubleVerify 2027-01-29, Kenvue
  2027-02-16), and AES and Bio-Techne a forecast for it.

**Rule.**
1. **A live price is a session's close only when its last regular-session trade is of that New York day**
   (`worker/lib/desk-snapshot.ts` `withLiveClose`, `tradedOn`). Otherwise the company keeps its last close and that
   close's date and gets no returns, like any series behind the session. Before the open every quote still holds
   the close before, so the desk stays on the last session until shares trade.
2. **A company whose shares have not traded for seven sessions of the market has left trading.**
   - The desk snapshot marks it (`leftTrading`, `LEFT_TRADING_SESSIONS`): it keeps its last close and its history,
     no next report is projected, and its company page says "No trade since" with the date.
   - The Outlook makes no forecast for it (lab `forecast.left_trading`, the sessions of SPY's standard prices); its
     file carries a note with the last day traded.
   - Seven and not fewer: a halt of a few sessions is not a departure, and in the lab a company's newer bars wait
     for the weekly build of the standard prices after a split, up to five sessions.
3. **The forward record** is unchanged (rule f1). A company without a forecast writes no line. AES and Bio-Techne
   each hold one line on record, of the price session 2026-12-01, built on the evening of 2026-12-02; their later
   lines repeat that session. A line whose company never reports again stays open and is counted as open.

**Checks.**
- The live snapshot of 20:00Z in the session of 2026-12-07: live prices for 1,197 series (1,200 before). AES and
  Bio-Techne stand at 2026-12-01, DoubleVerify at 2026-11-27, each without returns.
- The live snapshot of 20:09Z marks Kenvue (`leftTrading`, no next report); its company page shows "No trade since
  Oct 30". AES, Bio-Techne and DoubleVerify are 4 to 6 sessions behind and keep their projected report until the
  seventh.
- Lab trial of three companies (`D:/research/alpha-engine/outlook/trial-20261207-left`): Kenvue's file carries the
  note (it had no forecast before either); Bio-Techne and Microchip are the live files' to the digit (0.8233 and
  0.4818). AES and Bio-Techne reach seven sessions on 2026-12-10.
- Tests: the desk snapshot (a live price last traded on another day; a company seven sessions behind against one
  six behind), the lab's outlook tests (239 passed).

## 26. A company that joined the index after the S&P standards were made: rule j1 (2026-12-07)

**What was wrong.**
- The universe build failed for two of the 498 template companies in every run: Okta (CIK 1660134) and P, Everpure,
  the former Pure Storage (CIK 1474432). Both joined the S&P 500 after the list of companies in the hand-built S&P
  standards was set, so the builder found no file of theirs in any of its five sources: the report calendar, the
  standard fundamentals, the standard prices, the insider standard and the fundamentals engine's own registry.
- The Russell 1000 standards, built by the same rules for the members outside that list, hold all five for both.

**Rule j1** (lab `docs/outlook-joiners-j1-2026-12-07.md`, written before its code; two addenda the same day, each
before the build it governs).
1. A company for which an S&P standard holds no file is read from the Russell standard of the same kind, source by
   source, decided by the missing file alone (`outlook_lib.joiner`, the readers' `joiner=`).
   - Calendar: `quarters-r1000.jsonl` and its nightly addendum, through the same code as the S&P calendar (rule d1,
     the addendum's pairing, an awaited quarter).
   - Fundamentals and insider forms: the company file of the published Russell standard.
   - Expected figures: the fundamentals engine on the same Russell fundamentals.
2. **Prices come from the Russell panel only where its close is the close as traded** (`outlook_lib.panel_rows`).
   The reader refuses a company with:
   - a split (a split index other than 1 on any day of the Russell insider price input);
   - a chain start of its own in the panel (a split day, an identity break, an excluded bar). The panel numbers a
     chain anew at every unpriced session too, so a step equal to the count of unpriced sessions is only a hole:
     the hole stays unpriced and the file names it;
   - a cash payment (a session whose total return is not its close's). The panel's close of a company that pays
     can stand moved by a payment on the sessions before it: measured on Kenvue (0.21 on 847 days), Costco (30.00
     on 9 days before its special dividend of 2026-11-24) and AES (0.064 on 13 days).
3. A company the S&P standards hold is never read from a Russell source, and a peer or a customer is never read by
   j1: only the company itself.
4. A refused company goes to the run's to-do with the reader's own sentence as the reason
   (`sectors/build_universe.py`, `reason`).
5. The file says in a note which sources it was read from, and names a hole in its prices.

**The report calendar's addendum: a release pinned without its quarter** (`worker/lib/calendar-addendum.ts`).
- P's first trial file stood a report behind. P reported the quarter to 2026-11-01 on 2026-11-18. The Russell
  calendar was pinned on 2026-11-24, after that release and before its 10-Q, so the release is listed as a filing and
  no quarter holds it. The addendum took only filings newer than the pin: no later night brought the release again,
  and the quarter stayed unknown until its 10-Q.
- The addendum now places such a release like a new one (a quarter with an inferred period end, replaced by the
  paired row once the report is filed), when its report could still be outstanding on the calendar's last day: the
  release falls in the 120 days after the next period end, and that period end lies no more than 120 days before
  the calendar's last day.
- Result: the Russell addendum holds 32 quarters (29 before): P, Driven Brands (the quarter to 2026-09-26, its
  release of 2026-11-03) and Core & Main (to 2026-11-01, an item 2.02 filing of 2026-11-10). The S&P addendum is
  unchanged (55 quarters, every row equal).
- Left alone on purpose: the last release of a company that filed no report after it. The Russell calendar lists
  eight, filed from October 2020 to January 2026 (Comerica, TreeHouse Foods, Splunk, WeWork, American Campus
  Communities, Alexion, Eaton Vance, Livongo). Without the bound the rule would have added them as quarters whose
  report is awaited forever.

**Checks** (lab `docs/outlook-joiners-j1-2026-12-07.md`, section 8).
- **Nothing else moved.** Ten companies of the S&P standards (AMD, AAPL, XOM, KO, UNH, BA, NEE, AMT, HRL, NTAP)
  built before and after the change: 609,315 values, every one equal but the build time.
- **The price reader against the standard prices** (`tools/outlook-joiners-j1/price_reader_check.py`, panel
  `20261207T015204Z`).
  - 496 companies are in both sources. The reader refuses 227 for a split and 219 for a cash payment and reads 50.
  - On 90,946 shared sessions since 2019 the close differs by more than half a cent on 4 days in 2 companies:
    Rivian on 3 days by one cent, ON Semiconductor on 2026-12-04 (66.39 against the standard's 66.364, its newest
    bar). The day-to-day total return differs by more than a basis point on 11 days in the same two. No session
    is in one source only.
  - Before the cash-payment condition the reader read 269 companies: 873 days in 5 companies differed, 869 of them
    by a cash payment.
- **The two companies against the app's daily bars.** The panel's close equals Schwab's on every session of both
  (2,802 for P, 2,429 for Okta; the panel is built from that history, so this shows the reading, not a second
  source). Stooq's close, a second source, equals Schwab's to half a cent on 2,797 of 2,797 sessions for P and on
  2,412 of 2,424 for Okta; the twelve differ by one to four cents (2017, 2018, 2025, 2026).
- **The two companies by hand.**
  - Okta: 39 reports, each with its reaction. The last one, the quarter to 2026-10-31: published
    2026-12-01T16:02:42, the acceptance time of its 8-K `0001660134-26-000086`; revenue 834,000,000, and the release
    says "Total revenue was $834 million". Close of 2026-12-04: 228.41, the app's Schwab bar.
  - P: 44 reports, each with its reaction. The last one the file holds, the quarter to 2026-08-02: published
    2026-08-26T16:06:26 (8-K `0001474432-26-000084`); revenue 1,185,898,000, and the release's statement prints
    1,185,898 thousand. Close of 2026-12-04: 112.41, the app's Schwab bar.
  - P's price history has one hole of five sessions (2026-04-17 to 2026-04-23): Schwab's daily history holds no
    bar for them. They stay unpriced and the file says so.
- **P's file is a report behind, and says so.** With the addendum's fix the Russell addendum holds the quarter to
  2026-11-01 as a release whose report is awaited, and P's file carries the note "The item 2.02 filing of
  2026-11-18 prints no result of the quarter ending about 2026-11-01 in our reading: that quarter's report is
  awaited". The nightly release reader takes that release next; until its figures are held, P's lines of the forward
  record are lines "a report behind" by rule f1 and are kept apart.
- **Live** (2026-12-07 21:26Z): both built by the nightly builder's own command (`build_universe.py --only OKTA,P`,
  2 of 2, nothing to do). Okta: 76% that it closes higher after its next report (target 2027-03-04); P: 53%
  (target 2027-02-25); both equal to the trial files. The desk serves 500 files (498 before; AES is skipped as
  before, its bands collapse). The pages `/desk/company/OKTA/outlook` and `/desk/company/P/outlook` open signed in
  with no page or API error.
- **Tests.** Lab: 255 outlook tests pass, fifteen new for the readers (`test_joiners.py`) and one for the to-do's
  reason. Main repository: two new for the addendum (`worker/lib/calendar-addendum.test.ts`, 12 pass).

**Not built by j1.** A later joiner that has split or pays a dividend: most do. It goes to the run's to-do with the
reader's sentence, and needs its closes as traded checked first (another step, not done; the Outlook page's note
says so). Since 2026-12-08 such a company is priced by rule j2 (section 28), and the panel reader is gone.

## 27. P's release read, period labels written compactly, and a measure named by its initials (2026-12-07)

**P's file is current.**
- The release of 2026-11-18 (`0001474432-26-000110`) was read on 2026-12-07, with the two others the addendum's fix
  had placed (Driven Brands `0001628280-26-069090`, Core & Main `0001856525-26-000096`), by the nightly jobs' own
  commands queued by hand: `std-guidance-g3-submit` at 21:49Z, `std-guidance-g3-refresh` from 21:58Z to 22:16Z
  (0.0037 USD). Every one of the 48,517 earnings filings of the pinned Russell calendar is now in a reading run.
- P's file holds 45 reports (44 before). The quarter to 2026-11-01: published 2026-11-18T16:06:52; revenue
  1,459,791,000 (the release prints "Total revenue 1,459,791", in thousands), 51.4% above the year before (the
  release: "Total revenue growth of 51% year-over-year"); adjusted earnings per share 0.86; reaction on 2026-11-19
  +6.7%. Its 10-Q is not filed yet: the row says so and its revenue is the release's.
- The note "that quarter's report is awaited" is gone. The forecast is for the report of about 2027-02-24: 33% that
  the share closes higher after it. The 53% of section 26 was a number for a quarter already reported.

**Period labels written compactly** (guidance standard; `docs/engine/STANDARD_GUIDANCE.md` section 2, lab
`docs/guidance-period-labels-2026-12-07.md`, written before its code).
- Found on P: the release guides "Q4FY27 | Revenue | $1.50B to $1.52B", and the open quarter showed no guided
  revenue. The standard held the statement with no period: its parser finds a quarter and a fiscal year by word
  boundaries, and "Q4FY27" has none between them.
- The rule puts such labels in the parser's spelling before they are read ("Q4FY27", "FY’26" with a typographic
  apostrophe, "FQ3'23", "1Q06E", "fiscal '18", "2H07") and reads a text with several two-digit fiscal years as
  several periods. In g3 (build `20261207T224324Z`) 1,026 statements gained a period.
- The Outlook, measured: the eleven companies of its universe with a revenue or revenue-growth statement whose
  period moved were built twice with everything else equal, the guidance pinned to the build before and after.
  - Nine (Broadridge, Hewlett Packard Enterprise, L3Harris, PTC, PayPal, Synopsys, Constellation Brands, Veeva,
    Western Digital): no leaf of the file differs.
  - P: seven report rows gain a guided revenue (the quarters to 2024-05-05, 2024-11-03, 2025-02-02, 2025-08-03,
    2025-11-02, 2026-02-01 and 2026-05-03; revenue landed 1.0% to 5.3% above each), and the open quarter shows its
    guide: 1.51 billion. The quarter's end is the standard's 2027-02-01 where the file counted 2027-01-31. The
    forecast of the price is the same number.
  - Coinbase: one report row gained a guided revenue that is not the company's revenue (next point).

**A measure named by its initials** (lab `docs/outlook-guidance-g3-2026-12-07.md`, section 10, written before its
code; `growth_guide.name_words`).
- Coinbase guides "S&S Revenue | $550-$630 million": subscription and services revenue. The name check of section 23
  reads a name word by word and holds the single letters "s" and "t" as plain words, so "S&S Revenue" passed as the
  company's whole revenue. The open quarter showed a guided revenue of 590 million beside a consensus of 1,283
  million, and two report rows carried such a figure (605 and 540 million against 1,220 and 1,216 reported).
- The rule: one to three letters, an ampersand and one to three letters are one word of a name, plain only when the
  company's own name holds it ("AT&T"). Longer words around an ampersand are read one by one, as before.
- Of 63,189 forward statements of g3 filed as revenue or revenue growth, three change: Coinbase's three.
- Coinbase built with the name check as before and as now, everything else equal: 14 leaves differ. The two report
  rows lose the figure, the open quarter has no guided revenue and shows "S&S Revenue", 590 million, under its own
  name (`period.guidedOther`, section 23), and the guidance view lists it after the company's own metrics. AT&T
  (58,447 leaves) and AMD (77,284 leaves) built the same way: none differs but the build time.

**The refresh's regression after a rule of the build changes** (`docs/engine/STANDARD_GUIDANCE.md` section 6).
- The first g3 build with the label rule was refused: 459 statements of the published build were missing. All are
  rows of the local reader that stood beside Claude Haiku's row of the same statement only because the two readers
  wrote the period differently ("FY’09" and "FY'09"); with one spelling the build's own union rule keeps one row
  and names both readers on it.
- The regression now counts such a row as merged when the same release holds the other reader's row with the same
  figures and measure, naming the gone row's reader. Counts may fall by the merged number only; every other missing
  statement refuses the build as before. Published with 459 merged and none lost.
- The local-reader standard g1.2 was tried with its own inputs before its nightly job: 4 statements gone, all 4
  merged; without the rule that job would have refused its build from tonight on.

**Live** (2026-12-07).
- g3 build `20261207T224324Z` published at 22:47Z by the scheduler's job (queued by hand; gates and regression
  pass); figures f1 `20261207T224810Z`, 87,592 quarters; the desk's company files rebuilt (PTC's guidance record
  149 periods, 134 before; P's 102, 75 before).
- P and Coinbase rebuilt by the nightly builder's own command (22:55Z and 23:05Z, each 1 of 1) and copied for the
  desk: 500 files served, AES skipped as before.
- Tests: lab outlook 256 passed (one new), the parser's 6, the refresh library's 12 (three new).

## 28. Every company we hold, with the index lists as filters: rules j2 and u1 (2026-12-08)

The owner, 2026-12-08: "snp 500 is just a filter, just like russel 1000, we will be adding more companies like russel
2000 and so on ... can we roll out all companies we have and index 500 or 1000 and the rest apply only as filter".
Both rules were written and committed in the lab before their code (`docs/outlook-prices-j2-2026-12-08.md`,
`docs/outlook-universe-u1-2026-12-08.md`).

**Prices as traded for the companies p1 holds no file of: rule j2** (`src/prices/r1000_traded.py`).
- Yahoo's daily chart, as traded with its split and dividend events, is checked session by session against the
  Russell 1000 panel, on the total return and on the level, within 0.5%. A session that fails is left unpriced and
  the company's file names it; a company with more than five failing sessions gets no file and goes to the to-do with
  the counts.
- Build `20261208T041148Z`: 686 files and 15 to-dos (14 whose sources disagree on more than five sessions, one with no
  session priced by both since 2005). Weekly job `std-prices-r1000-weekly` after `r1000-panel-weekly`; the manifest
  names the lab commit and refuses an uncommitted one.
- The Outlook reads it through `outlook_lib.traded_rows`. A refused company raises `TradedPricesRefused`, whose text is
  the build's reason. The j1 panel reader (`panel_rows`, `PanelCloseNotAsTraded`) is gone.
- Okta and P built with j2 prices for 2026-12-07: Okta's chance 0.6909, equal to its line of the forward record built
  with the panel's closes; P's 0.3263 against 0.3257. P's five unpriced sessions (2026-04-17 to 04-23) stay unpriced:
  the panel holds no bar for them.

**One universe: rule u1.**
- `compose.py` writes a thesis file for every company of the desk's registry without a hand-written one: 1,197 files,
  699 of them new. NIQ has none (the registry holds no sub-industry for it).
- A company whose sub-industry came from Yahoo's profile takes the GICS sub-industry of `sectors/yahoo_gics.json`
  (one row per Yahoo industry, written by hand before any file was composed); a GICS sub-industry with no template
  takes the template of the nearest business in its industry group, by a row added to `templates.json`.
- Peers: the five largest of the same sub-industry among all registry companies a fundamentals standard holds (the
  S&P 500 only before). 316 of the 498 S&P files have a changed peer list; their next lines carry the new code stamp.
  A peer is read by rules j1 and j2 as a company is; a peer we hold no file of is left out and named in the notes.
- 27 composed companies have no file in either fundamentals standard (foreign filers such as Spotify, Qiagen, Nu; Bank
  OZK, which files with the FDIC). Their builds fail with that reason in the to-do; they stay in the registry.
- Option chains: the Russell lane (`schwab-r1000/chains`) is read under the S&P and research lanes, which stand where
  they hold the same session.

**The nightly build in slices.**
- One company (A) takes 71 seconds alone: the engine note's control 35, the forecast's record 23, the reports 22 (the
  parts overlap). Eight workers ran the 498 S&P companies in 90 minutes and held the scheduler's one lane; 1,197 would
  hold it for about 3.75 hours.
- `build_universe.py --slice-minutes 25 --record`: a run builds the day's unbuilt companies for at most 25 minutes and
  ends; every finished company is a line of the day's checkpoint (`outlook/logs/universe/days/<day>/done.jsonl`). The
  job runs every half hour from 18:30 to 01:30 local (15 slices, 6.25 hours), so other jobs run between slices.
- A day begins with the first slice from 18:30 local and keeps the local date as its name after midnight. The first
  slice stamps the outlook's code: a hash of the files of `src/outlook` and of the lab files they import (1,297 files
  on 2026-12-11), each read with its line ends as one; a slice that finds another stops with an error. A lab commit
  that leaves those files alone does not stop the day (amended 2026-12-11; until then every lab commit did, lab
  `c7f3d1f` and `6038acc`). A day that already has a forward record
  is never built again. A day unfinished twelve hours after it began is abandoned: no record is written, and the job
  ends in error.
- The slice that finishes the day writes the forward record; the main repository's wrapper then copies the files for
  the desk and scores the record, as the single run did. A partial or idle slice ends the job without error.

**The forward record** (lab note of 2026-12-08 to rule f1, written before the first line of a company outside the
S&P 500). Each measure and reading is reported over all companies and over the record's first week's set (lines of
2026-12-02 to 2026-12-07, the S&P 500 it began with). The Forward record page switches between the two.

**Trial** (lab `19764b5`, the sliced builder's own command, 18 companies from the S&P and the Russell 1000): 17 built,
Under Armour refused by j2 (947 failing sessions on the total return), median 66 seconds a company.
