# AMD — outlook file (draft for the owner's review)

Status: **draft of 2026-12-01, not reviewed, nothing tested.** Design: `docs/desk/COMPANY_OUTLOOK.md`.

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

**Not held:**
- Segment revenue as a series. Each release prints it; the SEC data sets on D: may carry it (to verify).
- Revenue consensus. The consensus we hold is EPS only, one final figure per quarter, with no revision history.
- Analysts' ratings and price targets before 2026-11-25.
- Earnings-call transcripts.
- TSMC's monthly sales, PC unit shipments, console sales.
- Notices of export rules (the Commerce Department's; we hold the Treasury's sanctions list only).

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
