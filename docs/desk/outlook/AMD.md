# AMD — outlook file

Status: **written 2026-12-01; the owner's go the same day ("go on, no data drivers indicate as todo or coming and what
needs to be done for it"); first tests run 2026-12-01 (section 6).** Design: `docs/desk/COMPANY_OUTLOOK.md`. The
machine-readable file the builder reads is the lab's `src/outlook/companies/AMD.json`; the page is
`/desk/company/AMD/outlook`.

The theses below were written before any of their tests was run. That order is the point: a thesis found by
searching the data cannot be tested on the same data.

## 1. The period ahead

- **Quarter in progress:** the fourth quarter of 2026, ending 2026-12-26.
- **Next report:** early February 2027 (last year's fourth-quarter report came on 2026-02-03).
- **The company's own outlook** (release of 2026-11-03, accession 0000002488-26-000188): "For the fourth quarter of
  2026, AMD expects revenue to be approximately $17 billion, plus or minus 3%. ... Non-GAAP gross margin is expected
  to be approximately 55%."
- **Last report** (third quarter of 2026): revenue $13,377M, up 45% on the year; "revenue exceeding the high end of
  our guidance".

## 2. How the company earns its money

From the annual report for 2025 (10-K filed 2026-02-04, accession 0000002488-26-000018) and the release of
2026-11-03.

| Segment | Revenue 2025 | Share | Third quarter 2026 | Share |
|---|---|---|---|---|
| Data Center | $16,635M | 48% | $8,546M | 64% |
| Client | $10,640M | 31% | $2,949M | 22% |
| Gaming | $3,910M | 11% | $773M | 6% |
| Embedded | $3,454M | 10% | $1,109M | 8% |
| Total | $34,639M | | $13,377M | |

Client and Gaming are one reportable segment since the first quarter of 2025; the company still prints both lines.

- **Customers:** "Large multi-national public cloud service providers and hyperscale private data centers directly
  and indirectly purchase a substantial portion of our data center-focused products". No customer reached 10% of
  revenue in 2025 or 2024.
- **Rivals:** "In the Data Center segment, we compete primarily against Intel Corporation (Intel) and Nvidia
  Corporation". "Our primary competitor in the supply of CPUs and APUs is Intel."
- **Supply:** "We utilize Taiwan Semiconductor Manufacturing Company Limited (TSMC) for the production of wafers
  for our HPC, FPGA and adaptive SoC products".
- **Where it bills:** United States 33%, China including Hong Kong 22% ($7,751M), Taiwan 15%, Singapore 12%.
- **Export rules:** about $440 million of inventory and related charges in 2025 "associated with the U.S.
  government export control on AMD Instinct MI308 Data Center GPU products".
- **Seasons:** "our net revenue has been generally higher in the second half of the year than in the first half".

## 3. What we hold for AMD (counted 2026-12-01)

| Family | What | Count | From | To |
|---|---|---|---|---|
| Prices | daily sessions, as traded | 6,767 | 2000-01-03 | 2026-11-27 |
| Fundamentals | quarters, 64 fields, as first filed | 70 | 2009-06-27 | 2026-09-26 |
| Classic factors | 16 factors (accruals, momentum, yields, ...) | 558 points | | |
| Report calendar | quarters with a first publication time | 103 | 2001-05-15 | 2026-11-03 |
| Filings | 367 8-K, 78 10-Q, 25 10-K, amendments | 505 | 2001-04-24 | 2026-11-03 |
| Guidance g1.2 | statements (revenue 38, expenses 28, margin 25) | 171 | 2007-01-23 | 2026-11-03 |
| Guidance g2 (candidate) | statements (growth 37, margin 35, revenue 29) | 120 | 2020-04-28 | 2026-11-03 |
| Reported figures r1 (candidate) | releases read by Haiku | 27 | 2020-04-28 | 2026-11-03 |
| Adjusted EPS a8 | release rows | 98 | | |
| Consensus EPS | quarters, each with an estimate | 123 | 1996-03-31 | 2026-09-30 |
| Filing tone | readings of filings | 459 | 1994-02-14 | 2026-11-04 |
| Insiders, Form 4 | transaction lines (1,476 sales, 19 purchases) | 6,406 | 2006-01-03 | 2026-11-17 |
| Funds, 13F | quarters of tracked funds' books | 24 | 2020-12-31 | 2026-09-30 |
| Options, history | yearly files | 8 | 2019 | 2026 |
| Options, chains | daily captures | 31 | 2026-10-31 | 2026-12-01 |
| Short selling | daily short-sale files; short interest twice a month | | 2018-08 | 2026-11 |
| Trading | sessions against usual; buy and sell split from 2026-03-13 | 130 | 2026-05-27 | 2026-11-30 |
| Stocktwits | hourly readings (volume, labels; 417 with tone) | 510 | 2026-11-05 | 2026-12-01 |
| News | stories listed; 99 with AMD as the subject | 400 | 2026-11-23 | 2026-12-01 |
| Politicians | entries in the politicians file | 12 | | |
| Engine | factor-influence run: 53 scored reports, 11 in the test | | | |

Notes on the counts:
- **News is one week deep.** Of the 99 stories about AMD, 50 are notes on holders' stakes, 15 commentary, 13
  stock-move recaps and 6 analyst items. One of the 6 is a holder's stake note typed as an analyst item.
- **Insiders in the last year:** 7 sellers, $412M sold, of which $379M under a 10b5-1 plan; no purchases.
- **Funds in the third quarter of 2026:** 262 tracked holders; 136 bought and 122 sold, net −$0.68B.
- **Measured peers** (daily moves together, beyond the market): LRCX 0.54, KLAC 0.50, AMAT 0.50, RMBS 0.48, MU 0.47.
  Industry funds: SMH, SOXX, XSD.
- **Balance sheet:** debt $1.6B, interest covered 47 times.

**Not held, and what has to be done for each** (shown on the page under "Not held yet"):
- **W4 Export rules cut China sales and force charges.** The Commerce Department's export-rule notices are not collected. To do: collect the Federal Register notices of the Bureau of Industry and Security (a public source; needs the owner's go as a new source) and date each rule that names advanced chips.
- **W5 The PC market sets Client revenue.** PC unit shipments are not collected; the stand-ins are whole-company revenues. To do: a quarterly series of PC shipments (the research firms publish it by press release) and the PC segment lines of Intel, HP and Dell from the SEC data sets.
- **W6 The console cycle sets Gaming revenue.** Console sales are not collected. To do: Sony's and Microsoft's quarterly console units (Sony states them in its quarterly results, filed with the SEC on form 6-K), and AMD's own Gaming revenue line as a series.
- **W7 Supply limits what can be shipped in a ramp.** TSMC's monthly sales are not collected. To do: read them from TSMC's monthly form 6-K at the SEC (a source we already use), about the 10th of each month.
- **M1 Clusters of analyst downgrades or upgrades before a report lean the reaction.** Analysts' ratings, price targets and estimate revisions are held only as news since 2026-11-25. To do: a history source for ratings and targets (a new source, the owner's choice), or wait for our own news history to grow.
- **M7 Heavy trading with net buying before a report precedes a positive reaction.** The buy and sell split starts on 2026-03-13, so only three reports have it. The record builds with each report.
- **M8 A crowd already loud and bullish leaves less room for a rise.** Stocktwits readings start on 2026-11-05, after the last report. The first test is the report of February 2027.
- **M9 The balance of new business, contract and legal news leans the guidance.** News is collected since 2026-11-25 only. The record builds with each report; reading the older news archive is a later option.
- **Segment revenue as a series.** Read the segment lines from the SEC financial statement data sets on D: (to verify that they carry them), or from each release.
- **Revenue consensus and estimate revisions.** The consensus we hold is EPS only, one final figure per quarter. A source with revenue estimates and revision history is the owner's choice.
- **Earnings-call transcripts.** Not collected. A source is the owner's choice.

## 4. Theses

Each thesis says what it **speaks to**: the *figure* (revenue, margin, EPS), the *surprise* (the figure against
guidance or consensus), the *reaction* (the stock on the report day), or the *price before* the report.

### World

- **W1. Customers' data-center spending leads Data Center revenue.**
  - Why: the customers quote in section 2.
  - Measured by: capital spending of MSFT, GOOGL, META, AMZN and ORCL, as first filed. In the last eight quarters
    MSFT and META reported before AMD every time, GOOGL and AMZN six times of eight.
  - Speaks to: figure, then surprise.
  - Test: the change in their summed spending, known before AMD's report, against AMD's revenue change and against
    revenue minus AMD's guidance midpoint.
- **W2. Rivals read the same market first or last.**
  - Why: the rivals quotes in section 2.
  - Measured by: Intel's results and guidance (5 to 12 days before AMD in all of the last eight quarters); Nvidia's
    (about ten weeks before, so stale by AMD's report).
  - Speaks to: figure and reaction.
  - Test: Intel's revenue surprise against its own guidance, then AMD's. Direction fixed before the test: the same
    sign (shared demand), not the opposite (share gain).
- **W3. The chip cycle shows first in equipment and memory.**
  - Why: "The semiconductor industry is highly cyclical and has experienced severe downturns."
  - Measured by: guidance direction of the measured peers (MU reports about five weeks before AMD); share
    creations of SMH, SOXX and XSD.
  - Speaks to: figure and price before.
- **W4. Export rules cut China sales and force charges.**
  - Why: the export quote and the China share in section 2.
  - Measured by: news typed legal and regulatory. The rule notices themselves are not collected.
  - Speaks to: figure (charges) and reaction.
- **W5. The PC market sets Client revenue.**
  - Why: Client was 31% of 2025 revenue; "Our primary competitor in the supply of CPUs and APUs is Intel."
  - Measured by: Intel's results; HPQ and DELL revenue as proxies. PC unit data is not collected.
  - Speaks to: figure.
- **W6. The console cycle sets Gaming revenue.**
  - Why: "Our revenue from our semi-custom System-on-Chip (SoC) products is dependent upon our semi-custom SoC
    products being incorporated into customers' products and the success of those products."
  - Measured by: nothing we hold. Listed so that the page shows the gap.
- **W7. Supply limits what can be shipped in a ramp.**
  - Why: the TSMC quote; "We have long-term purchase commitments and prepayment arrangements with some of our
    suppliers."
  - Measured by: AMD's own inventory. TSMC's monthly sales are not collected.
  - Speaks to: figure.
- **W8. Long interest rates move the price, not the results.**
  - Why: debt is small (interest covered 47 times), so rates work through the valuation of a growth stock.
  - Measured by: the ten-year Treasury yield; Fed-decision and CPI days inside the window; prediction markets.
  - Speaks to: price before.

### Business

- **B1. Second halves are stronger.** Why: the seasons quote. Measured by: revenue by fiscal quarter. Speaks to:
  figure.
- **B2. Gross margin follows the mix.**
  - Why: Data Center rose from 48% of revenue in 2025 to 64% in the third quarter of 2026, and the company guides
    non-GAAP gross margin each quarter.
  - Measured by: gross profit over revenue; the guided margin (g2).
  - Speaks to: figure and surprise.
- **B3. Inventory built ahead of a guided ramp is followed by higher revenue; built without one, by charges.**
  - Why: the company ramps new products each year, and booked $440M of inventory charges in 2025.
  - Measured by: inventory growth against revenue growth, split by whether the guidance midpoint is above the last
    quarter's revenue.
  - Speaks to: figure.
- **B4. Expenses grow slower than revenue.**
  - Why: the CFO on 2026-11-03: "demonstrating the significant operating leverage in our business model".
  - Measured by: operating expenses over revenue; guided expenses (g1.2 holds 28 statements).
  - Speaks to: figure (EPS).
- **B5. Buybacks against share awards decide the share count.** Measured by: buybacks, stock-based pay, diluted
  shares. Speaks to: figure (EPS).
- **B6. Acquisitions step the revenue and the costs.** Why: ZT Systems, bought on 2025-03-31 for $4.4 billion.
  Measured by: acquisition cash flows; 8-K item 2.01. Speaks to: figure.
- **B7. The factor-influence engine's reading.**
  - Measured by: its live probability that the stock rises to the next report: 68% with every factor voting, 44%
    under the noise bar.
  - Record at AMD: 8 of 11 test quarters right (every factor voting), 4 of 11 (noise bar). In the all-company run
    51 companies did as well, with 58 expected by chance.
  - Speaks to: price before.
- **B8. Stretched valuation makes a miss cost more.** Measured by: the classic valuation factors against AMD's own
  history. Speaks to: reaction size.

### Results

- **R1. Revenue lands in the upper half of the guided range.**
  - Why: "revenue exceeding the high end of our guidance" (2026-11-03).
  - Measured by: guided midpoints (g2) against reported revenue (r1), 2020 on.
  - Speaks to: figure and surprise.
- **R2. A steady small beat of consensus EPS; the size of the beat moves the stock.** Measured by: 123 quarters of
  consensus and reported EPS. Speaks to: surprise and reaction.
- **R3. The new guidance matters more than the quarter.** Measured by: the next quarter's guided midpoint against
  the quarter just reported. Speaks to: reaction.
- **R4. A change of tone in a filing precedes the next surprise.** Measured by: 459 tone readings, 1994 on. Speaks
  to: surprise.
- **R5. Unscheduled 8-Ks between reports mark material news.** Measured by: 367 8-Ks with their item numbers.
  Speaks to: price before.
- **R6. A report date set later than usual precedes a weaker report.** Measured by: 103 report dates; date
  announcements in the news from 2026-11-25. Speaks to: surprise.

### Market's view

- **M1. Clusters of analyst downgrades or upgrades before a report lean the reaction.** Measured by: analyst news
  from 2026-11-25. No test is possible yet.
- **M2. When options price a larger move than AMD's usual report-day move, the move comes in smaller.** Measured
  by: option history 2019 on; daily chains. Speaks to: reaction size.
- **M3. Insiders selling outside a plan between reports precede a weaker reaction.**
  - Measured by: Form 4 lines with the plan flag, 2006 on.
  - General test: about 0.2% per report across the S&P; mixed since 2021.
  - Speaks to: reaction.
- **M4. Funds opening and closing positions lean the next quarter.** Measured by: 13F entries and exits, known 45
  days after the quarter. Speaks to: price before.
- **M5. Named investors and politicians.** Measured by: their filings. Context; no thesis of direction yet.
- **M6. A low share of short sales in daily volume precedes a better stretch.** Measured by: daily short-sale
  share over 60 sessions. General test: a weak candidate. Speaks to: price before.
- **M7. Heavy trading with net buying in the three weeks before a report precedes a positive reaction.** Measured
  by: volume against usual; the buy and sell split (from 2026-03-13 only). Speaks to: reaction.
- **M8. A crowd already loud and bullish before the report leaves less room for a rise.** Measured by: Stocktwits
  hourly since 2026-11-05. No test is possible before February 2027.
- **M9. The balance of new business, contract and legal news in the quarter leans the guidance.** Measured by:
  news readings from 2026-11-25.
- **M10. Rumors.** Unconfirmed reports of deals, customers or delays. The news reader does not flag them yet.
- **M11. A strong run into the report leaves less room on a beat.** Measured by: the return over the 20 sessions
  before each of 103 reports. Speaks to: reaction.

## 5. What to expect from the tests

There are 33 theses. At the usual 5% level one or two would pass by chance alone. Each test therefore carries a
time-shift control, and a pass counts as a candidate until the forward record confirms it.

## 6. Results of the first theses (built 2026-12-01)

Each record is the rank correlation of the thesis's reading before each report with what followed, over AMD's own
history. The control is the same reading moved in time by every whole number of reports; the percentage is the share
of those shifts at least as strong. "Held" means 5% or fewer; "leaned" means 20% or fewer.

| Thesis | Today | Record at AMD |
|---|---|---|
| W1 Customers' data-center spending leads Data Center revenue | for | Data Center revenue growth on the year: +0.20 over 13, control 83%: not beyond the control; revenue growth on the year: +0.34 over 66, control 11%: leaned the stated way; revenue against the guided midpoint: +0.38 over 25, control 50%: not beyond the control |
| W2 Intel reads the same market a week earlier | pending | revenue against the guided midpoint: -0.03 over 21, control 85%: not beyond the control; the report-day reaction: -0.09 over 51, control 46%: not beyond the control |
| W3 The chip cycle shows first in equipment and memory | for | revenue growth on the year: +0.55 over 64, control 2%: held; the stock's stretch before the report: -0.09 over 64, control 65%: not beyond the control |
| W4 Export rules cut China sales and force charges | against | the report-day reaction: +0.00 over 19, control 100%: not beyond the control; revenue growth on the quarter before: -0.04 over 19, control 89%: not beyond the control |
| W5 The PC market sets Client revenue | for | revenue growth on the year: +0.47 over 66, control 3%: held |
| W6 The console cycle sets Gaming revenue | to do | no data |
| W7 Supply limits what can be shipped in a ramp | for | revenue growth on the year: +0.29 over 66, control 18%: leaned the stated way; revenue against the guided midpoint: -0.03 over 25, control 100%: not beyond the control; EPS against consensus: -0.12 over 70, control 44%: not beyond the control |
| W8 Long interest rates move the price, not the results | neutral | the stock's stretch before the report: +0.04 over 69, control 66%: not beyond the control |
| B1 Second halves are stronger | for | revenue growth on the quarter before: +0.23 over 69, control 5%: leaned the stated way |
| B2 Gross margin follows the mix | against | the change in gross margin: +0.50 over 23, control 0%: held |
| B3 Inventory built ahead of a guided ramp is followed by higher revenue | for | revenue growth on the quarter before where the company guided up: -0.09 over 17, control 88%: not beyond the control; the change in gross margin where it did not guide up: too few reports (7) |
| B4 Expenses grow slower than revenue | for | EPS against consensus: -0.19 over 64, control 32%: not beyond the control |
| B5 Buybacks against share awards decide the share count | for | EPS against consensus: +0.09 over 65, control 67%: not beyond the control |
| B6 Acquisitions step the revenue and the costs | neutral | context |
| B7 The factor-influence engine's reading | for | within chance |
| B8 A stretched valuation makes a miss cost more | against | the report-day reaction: -0.00 over 66, control 94%: not beyond the control; the size of the report-day move: -0.25 over 66, control 31%: not beyond the control |
| R1 Revenue lands above the guided midpoint | for | revenue against the guided midpoint: +0.57 over 23, control 27%: not beyond the control |
| R2 A steady beat of consensus EPS; the size of the beat moves the stock | for | EPS against consensus: +0.34 over 68, control 8%: leaned the stated way |
| R3 The new guidance matters more than the quarter | neutral | known on the report day |
| R4 A change of tone in the release precedes the next surprise | neutral | EPS against consensus: +0.10 over 62, control 31%: not beyond the control; revenue against the guided midpoint: -0.12 over 23, control 64%: not beyond the control |
| R5 Unscheduled 8-Ks between reports mark material news | neutral | context |
| R6 A report date later than last year's precedes a weaker report | pending | EPS against consensus: +0.24 over 66, control 14%: leaned the other way; the report-day reaction: +0.21 over 66, control 5%: ran the other way |
| M1 Clusters of analyst downgrades or upgrades before a report lean the reaction | neutral | no history yet |
| M2 When options price a larger move than usual, the move comes in smaller | neutral | the report-day move against the move options priced: +0.22 over 28, control 22%: not beyond the control |
| M3 Insiders selling outside a plan between reports precede a weaker reaction | neutral | the report-day reaction: +0.02 over 69, control 78%: not beyond the control |
| M4 Funds opening and closing positions lean the next stretch | against | the report-day reaction: +0.39 over 19, control 17%: leaned the stated way |
| M5 Named investors and politicians | neutral | context |
| M6 A low share of short sales in daily volume precedes a better stretch | against | the stock's stretch before the report: -0.22 over 32, control 16%: leaned the stated way |
| M7 Heavy trading with net buying before a report precedes a positive reaction | neutral | no history yet |
| M8 A crowd already loud and bullish leaves less room for a rise | against | the report-day reaction: too few reports (1) |
| M9 The balance of new business, contract and legal news leans the guidance | neutral | no history yet |
| M10 Rumors | neutral | context |
| M11 A strong run into the report leaves less room on a beat | neutral | the report-day reaction: -0.06 over 70, control 67%: not beyond the control |

**What the first theses say:**
- **Three hold, and all three speak to the figure:** the chip cycle and the PC market track AMD's revenue growth, and
  the guided gross margin tracks the reported one.
- **Five lean the stated way:** customers' spending, the season, the EPS beat habit, funds' entries and exits, and
  the short-sale share.
- **One runs the other way:** a later report date went with a better reaction, not a worse one.
- **Nothing aimed at the surprise or at the report-day reaction beats its control.** On the report day itself, the
  size of the EPS surprise and the reaction do move together (rank correlation +0.36 over 70 reports).
- **Options (M2), now tested on the option history:** Over 28 reports with option history, the report-day move was 0.68 times the move options had priced on average; it was smaller than priced in 20 of them.

**Found on the way:** for the quarter to 2026-09-26 Alpha Vantage gives reported EPS of 1.84; the release printed
2.09 (non-GAAP). The outlook uses the release's figure where we hold it.

## 7. Round two: the corrected theses (written 2026-12-01, before their tests)

The first run left the surprise and the reaction unexplained. Each thesis below corrects an earlier one and says
what the earlier test could not see. They were committed to the lab (d2483a8) before any of them was computed.

- **W9. Nvidia's quarter, reported after AMD guides, tells where AMD's quarter lands.** Corrects W2. The broad peers test asked whether any earlier peer's news moves any company; it could not see which peer shares the buyers. Nvidia sells to the same data-center customers and reports about three weeks after AMD gives its guidance. Measured by: nvidia's revenue against its own guided midpoint, in the report it gives between AMD's guidance and AMD's report.
- **W10. How the market took the customers' and rivals' reports carries over to AMD's.** Corrects W2. A peer's reaction is the market's own reading of the shared demand, which a revenue figure cannot give. Measured by: the average report-day move (beyond the S&P 500) of Microsoft, Alphabet, Meta, Amazon, Intel, Nvidia and Micron at their reports since AMD's last one.
- **W11. Customers' spending that speeds up after AMD guides lifts the landing.** Corrects W1. The level of customers' spending held for the figure but not for the surprise: everyone knows the level when AMD guides. What can still surprise is the change after the guide. Measured by: the year-on-year growth of the customers' capital spending as it stood before AMD's report, less as it stood when AMD gave its guidance.
- **B9. A rising Data Center share lifts gross margin.** Corrects B2, which tested the company's own guided margin. This asks the mix itself: Data Center rose from 48% of revenue in 2025 to 64% in the third quarter of 2026. Measured by: the change in Data Center's share of revenue in the last reported quarter, from the segment lines of each release.
- **R7. The bigger the step the company guides, the further revenue lands above it.** Corrects R1, which showed the habit (revenue above the guided midpoint in 24 of 25 reports) but not its size. A company in a ramp guides with more caution. Measured by: the guided revenue for the quarter against the revenue of the quarter before.
- **M12. The stock's own stretch before the report already carries the surprise.** Corrects M11, which asked whether a run-up hurts the reaction. Across the market about half of the news is priced while the quarter runs; this asks whether AMD's stretch tells the size of its surprise. Measured by: the stock's move from the last report to now, beyond the S&P 500.
- **M13. The reaction to one report is partly taken back at the next.** Corrects the reaction entry of the ledger, which found no drift after a report across the market. This asks the company's own pattern from one report to the next. Measured by: the report-day move at the last report, beyond the S&P 500.
- **W12. PC shipments in the quarter lead Client revenue.** Corrects W5, which could only use the whole revenue of Intel, HP and Dell as stand-ins. The research firms publish worldwide PC unit shipments about ten days after each quarter ends, three weeks before AMD reports; Client was 31% of AMD's 2025 revenue. Measured by: worldwide PC unit shipments of the quarter against a year earlier (IDC's figure, else Gartner's), from their press releases.
- **M14. Heavy trading on rising days before a report precedes a positive reaction.** Corrects M7, which needs the buy and sell split of intraday trading and so has only three reports. Daily bars give a coarser reading of the same idea for the whole history: whether the heavy days were rising days. Measured by: over the 15 sessions before the report: the share of dollar volume traded on days the stock rose, less one half, weighted by how heavy the trading was against the year before.
- **M15. Puts priced dearer than calls before a report precede a weaker reaction.** Corrects M2, which reads the size of the move options price and so cannot lean either way. The broad test asked whether option readings at the release give the direction across all companies; this asks whether AMD's own skew, set against its own past, leans its report. Measured by: the implied volatility of the put a quarter out of the money by delta less that of the matching call, for options one to three months out (else one to four weeks), on the last option snapshot before the report, against the company's own earlier values.

| Thesis | Today | Record at AMD |
|---|---|---|
| W9 Nvidia's quarter, reported after AMD guides, tells where AMD's quarter lands | pending | revenue against the guided midpoint: -0.16 over 25, control 58%: not beyond the control; EPS against consensus: +0.16 over 53, control 31%: not beyond the control |
| W10 How the market took the customers' and rivals' reports carries over to AMD's | pending | the report-day reaction: -0.08 over 69, control 59%: not beyond the control; EPS against consensus: -0.05 over 69, control 66%: not beyond the control |
| W11 Customers' spending that speeds up after AMD guides lifts the landing | neutral | revenue against the guided midpoint: -0.08 over 25, control 75%: not beyond the control; EPS against consensus: +0.16 over 67, control 17%: leaned the stated way |
| B9 A rising Data Center share lifts gross margin | for | the change in gross margin: -0.08 over 14, control 62%: not beyond the control |
| R7 The bigger the step the company guides, the further revenue lands above it | for | revenue against the guided midpoint: +0.21 over 24, control 39%: not beyond the control; EPS against consensus: +0.05 over 24, control 78%: not beyond the control |
| M12 The stock's own stretch before the report already carries the surprise | against | EPS against consensus: +0.03 over 69, control 79%: not beyond the control; revenue against the guided midpoint: -0.08 over 25, control 71%: not beyond the control |
| M13 The reaction to one report is partly taken back at the next | neutral | the report-day reaction: -0.17 over 69, control 15%: leaned the stated way |
| W12 PC shipments in the quarter lead Client revenue | pending | Client revenue growth on the year: +0.49 over 13, control 33%: not beyond the control; revenue growth on the year: +0.41 over 50, control 14%: leaned the stated way; revenue against the guided midpoint: +0.68 over 24, control 4%: held |
| M14 Heavy trading on rising days before a report precedes a positive reaction | neutral | the report-day reaction: -0.11 over 70, control 38%: not beyond the control; EPS against consensus: +0.01 over 70, control 97%: not beyond the control |
| M15 Puts priced dearer than calls before a report precede a weaker reaction | against | the report-day reaction: +0.14 over 31, control 33%: not beyond the control; EPS against consensus: -0.04 over 31, control 90%: not beyond the control |

**What round two says:**
- **None of the corrected theses beats its control.** Two lean the stated way: customers' spending that speeds up
  after the guide goes with a larger EPS surprise (W11), and a reaction is partly taken back at the next report (M13).
- **Nvidia's quarter does not tell AMD's landing** (W9), and neither do the peers' own reactions (W10).
- **The stock's stretch before the report does not carry AMD's surprise** (M12).
- **The size of the guided step does not tell how far revenue lands above it** (R7).
- **The Data Center share** (B9) has only 17 quarters of segment lines so far.
- **PC shipments (W12), the first thesis to hold against the surprise:** Client revenue growth on the year +0.49 over 13 reports, control 33% (not beyond the control); revenue growth on the year +0.41 over 50 reports, control 14% (leaned the stated way); revenue against the guided midpoint +0.68 over 24 reports, control 4% (held).
  The thesis was committed (lab cfb1b8b) before the shipment series existed. It is one of about fifty tests, so it
  is a candidate until the reports ahead confirm it. IDC's figure for the quarter comes about ten days after the
  quarter ends, three weeks before AMD reports.

**Drivers that gained data after the first run** (their theses were written on 2026-12-01, before the data):
- **W4 export rules:** 22 rules naming advanced chips since 2022, among the Bureau of Industry and Security's rules in the Federal Register. A rule counts when its title or summary names chips; the 2020 rules on Huawei do not, and are not counted.
- **W7 TSMC's monthly sales** (243 months from its SEC 6-K reports, a month kept only where the report's
  sentence and table agree): revenue growth on the year +0.29 over 66 reports, control 18% (leaned the stated way); revenue against the guided midpoint -0.03 over 25 reports, control 100% (not beyond the control); EPS against consensus -0.12 over 70 reports, control 44% (not beyond the control).
- **W6 console units:** still without data. Sony's SEC filings state them only in slide images.

**New data built for round two:**
- **Segment revenue** for 17 quarters (2022-06-25 to 2026-09-26), read from each
  release's segment table and accepted only where the segments add up to the revenue as first filed. The two layouts
  AMD has used are both read; the segments before mid-2022 were different ones and are not read.
- **The move options priced** before 28 reports: the at-the-money straddle of the first expiry after
  the report, over the close, on the last option snapshot before it.
- **Fed, CPI and jobs days** on the road ahead, from the closing days of the prediction markets we collect.
- **Worldwide PC shipments** by quarter: 101 first-print rows (IDC 2014 to 2026 complete; Gartner 2013 to 2026
  without 2024Q1 and 2026Q2), each read from a saved page and quoted word for word
  (`D:/research/alpha-engine/macro/pc-shipments/README.md`). Most pages are archive copies; three IDC rows come
  from press reprints. The series is updated by hand each quarter: there is no collector for it yet.
- **Linked companies:** TSMC's and Sony's SEC filings since 2006, their Stocktwits messages and news from
  2026-12-01, and twenty years of daily prices and volume (`docs/desk/COMPANY_OUTLOOK.md` section 7).

**Today, over all 43 theses:** 13 for, 8 against, 21 neutral, 1 to do.

**Where this leaves AMD.** What can be read ahead of an AMD report is the figure: revenue follows its industry, and
the company's own guidance is accurate and cautious (revenue above the guided midpoint in 24 of 25 reports). What
cannot yet be read is how far it lands above the guide or how the stock takes it. The sources not yet tested are the
ones whose history starts in 2026 (news, analysts, rumors, the crowd, the buy and sell split) and the drivers not
collected (TSMC's monthly sales, console and PC units, export rules).
