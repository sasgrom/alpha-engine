# Company Outlook v1.1 — design record

Version 1 of the outlook (`docs/desk/COMPANY_OUTLOOK.md`: the forecast, the report ahead, the expected fundamentals)
stays as it is and keeps running. Owner, 2026-12-02: "do not delete this version of forecasting, let it stay fully
alive. we create v1.1 with changes we are designing." **Status: design; one measurement made on AMD; nothing of v1.1
is on the page.**

## 1. What v1.1 is to be

The owner's proposal of 2026-12-02 (`COMPANY_OUTLOOK.md`, section 18): the signals forecast the report's figures; a
map trained on the same period takes figures to the price; the probability engine merges the voices; no signal votes
twice. What the price answers to at AMD, by its own 70 reports, is the surprise in earnings against what was
expected: a beat does nothing on the median report day, meeting or missing the consensus is punished.

Where v1.1 lives: lab `src/outlook/v11/`, files under `D:/research/alpha-engine/outlook/v11/`. Nothing of v1 reads
them, and nothing here changes v1's files, rules or page.

## 2. Step one: when does the price take in a report's news? (set-up a2)

**The owner's question:** "should we test the day range when the marketcap absorbs the information from the
fundamental factors: we take release data and step backwards to find the moment when the impact is the biggest -
that is the time market still does not know price it in yet, from that point known we can start design of the
forecast, first we need to know what do we know on that day".

**The set-up** (lab `src/outlook/v11/absorption.py`; a1 in aff353b before its run, a2 in d948145 and a3 in c5d668b, each before its run;
a2 changes only the count of section 3, a3 adds the check of the figures below):
- On AMD alone, every report one row (70 reports, prices to 2026-12-01).
- Six news figures of a report, unknown before it. Three against what was expected: EPS against the consensus,
  revenue against the guided midpoint, the step guided for the quarter after. Three figures themselves, each on the
  same quarter a year earlier: revenue, EPS, gross margin.
- The clock runs backwards from the report in sessions; session 0 is the first whose close comes after the
  publication. Eleven stretches, from the quarter before the previous report to twenty sessions after this one. A
  stretch's move is the stock's total return less the S&P 500 fund's.
- Counted: the rank correlation of the news with each stretch's move, and the share of time shifts of the news at
  least as strong (in brackets; ** marks 5% or less).
- What each outcome would mean was written before the run (the module's point 5).

**AMD: news against what was expected**

| Stretch | EPS against the consensus (70) | Revenue against the guided midpoint (25) | The step guided for the quarter after (25) |
|---|---|---|---|
| The quarter before | -0.03 (75%) | +0.01 (88%) | +0.09 (75%) |
| Previous report's day | +0.13 (31%) | +0.12 (62%) | -0.05 (96%) |
| To −40 | -0.11 (40%) | -0.30 (8%) | +0.23 (29%) |
| −40 to −20 | +0.13 (33%) | +0.01 (96%) | +0.22 (38%) |
| −20 to −10 | -0.07 (68%) | +0.23 (38%) | -0.20 (29%) |
| −10 to −5 | +0.01 (91%) | +0.04 (88%) | +0.08 (62%) |
| −5 to −1 | +0.14 (23%) | +0.04 (71%) | +0.19 (33%) |
| Report day | +0.37 (0%) ** | +0.30 (4%) ** | +0.17 (46%) |
| Day after | -0.05 (65%) | -0.29 (12%) | -0.06 (75%) |
| +1 to +5 | +0.01 (91%) | +0.16 (54%) | +0.07 (88%) |
| +5 to +20 | +0.15 (28%) | -0.22 (35%) | -0.02 (100%) |
| The whole, start to +20 | +0.14 | -0.00 | +0.24 |

**AMD: the figures themselves, on a year earlier**

| Stretch | Revenue on a year earlier (66) | EPS change on a year earlier (66) | Gross margin change on a year earlier (66) |
|---|---|---|---|
| The quarter before | +0.14 (28%) | +0.18 (25%) | +0.33 (0%) ** |
| Previous report's day | +0.11 (25%) | +0.17 (11%) | +0.18 (17%) |
| To −40 | +0.01 (89%) | -0.05 (60%) | -0.04 (71%) |
| −40 to −20 | -0.04 (75%) | +0.06 (71%) | +0.19 (12%) |
| −20 to −10 | +0.16 (15%) | +0.10 (51%) | +0.10 (40%) |
| −10 to −5 | +0.16 (22%) | +0.07 (65%) | +0.12 (37%) |
| −5 to −1 | +0.12 (28%) | +0.12 (32%) | -0.11 (43%) |
| Report day | +0.13 (17%) | +0.08 (42%) | +0.05 (77%) |
| Day after | -0.00 (97%) | +0.05 (71%) | -0.13 (26%) |
| +1 to +5 | +0.12 (43%) | -0.01 (98%) | +0.26 (5%) ** |
| +5 to +20 | -0.10 (52%) | +0.12 (28%) | +0.09 (45%) |
| The whole, start to +20 | +0.16 | +0.17 | +0.36 |

**How it reads, by the rule written before the run.**
- **The earnings surprise sits on the report day and nowhere before.** +0.37 on the day, with no time shift as
  strong; every stretch before the report is within its control, the last four sessions included
  (+0.14). The market does not have it before the report. A forecast of it made on any earlier day would be
  ahead of the price; what is open is whether it can be forecast.
- **Revenue against the guided midpoint** shows on the report day too (+0.30), at the edge of its control, on 25
  reports.
- **The guided step has no day we can measure.** No stretch is beyond its control.
- **The figures themselves: no day we can name.** In set-up a2 the gross margin's change on a year earlier lined up
  with the stock's move in the quarter before the previous report (+0.33), and I read that as the market pricing the
  figure three to six months early. The owner objected the same day: "correlation to 2 quarters ago cannot be true
  only a coincidence because we had normalized data to the rate change and it happens to be similar to the 2 quarters
  before, raw magnitude should be better?" Set-up a3 (lab c5d668b, written before its run) tests it: how much each
  figure repeats its own earlier value, and the same figure measured on the quarter before.

| Figure | Repeats its value one report earlier | Two earlier | With the stock in the quarter before the previous report | On the report day |
|---|---|---|---|---|
| Revenue on a year earlier | +0.84 | +0.59 | +0.14 (28%) | +0.13 (17%) |
| EPS change on a year earlier | +0.68 | +0.26 | +0.18 (25%) | +0.08 (42%) |
| Gross margin change on a year earlier | +0.34 | +0.22 | +0.33 (0%) | +0.05 (77%) |
| Revenue on the quarter before | +0.23 | -0.31 | +0.18 (15%) | -0.07 (53%) |
| EPS change on the quarter before | +0.20 | -0.20 | +0.06 (55%) | +0.04 (79%) |
| Gross margin change on the quarter before | -0.16 | -0.11 | +0.24 (4%) | -0.02 (90%) |

  - **For revenue and EPS the objection holds.** On a year earlier they repeat themselves from report to report
    (+0.84 and +0.68); measured on the quarter before, nothing shows in the earlier stretches beyond the control.
  - **For the gross margin a weaker line-up is left** (+0.24 on the quarter before, a figure that does not repeat
    itself). It is at the edge of its control, and of the 99 cells of the whole table 6 are at 5% or under, where
    chance alone gives about five. It is not counted as a finding.
  - **Raw magnitudes would not help.** A raw level repeats itself even more than its change: revenue and EPS at 0.94
    from one report to the next, gross margin at 0.78. What takes the repetition out is the step from the quarter
    before, or the gap against what was expected.
- **What stands:** the earnings surprise against the consensus is taken in on the report day and not before. For the
  figures themselves the table cannot say when the price takes them in.

**Limits.** One company: a rank correlation under about 0.25 on 70 reports (0.4 on 25) cannot be told from chance.
The shares of a stretch mean little where the whole is weak (revenue against the guided midpoint: the whole is
-0.00).

## 3. What we know, and when

For each signal of AMD's outlook file: how many days before the report its reading for the quarter is first known,
and when its vote last turns (medians over the 14 test quarters, reports from 2023-05-03 on; the file keeps every
reading on the way from there).

| When | Signals |
|---|---|
| At the quarter's opening, about 90 days before the report, and not changing after | B1, B11, B2, B3, B4, B5, B7, B9, M13, M4, M6, R1, R2, R4, R7, R8, W1, W3, W4, W5 |
| Read every week from the opening on (in brackets: days before the report at which the vote last turned) | W7 (84), B8 (83), B10 (83), M3 (76), M12 (47), M16 (47), W8 (38), W11 (27), M11 (13), M14 (11), M8 (10), W10 (8), M15 (2) |
| Arriving later (in brackets: days before the report) | W9 (69), W12 (24), R6 (21), W2 (12) |
| No dated reading, or known only on the report's eve | B6, M1, M10, M2, M5, M7, M9, R3, R5, W6 |

- By about twelve days before the report every signal we hold has its reading; the last to arrive are Intel's
  report (W2), the report date (R6) and the quarter's PC shipments (W12).
- What we do not hold for any past day: the analysts' consensus as it stood that day (kept from 2026-12-02 on), and
  what the street expected the next guidance to be.

## 4. Which data arrives when, and what each is for (AMD's own calendar)

Over AMD's last twenty reports the press release came 38 days after the quarter's end, a little after the close
(16:16 Eastern), and the 10-Q or 10-K was filed the next day.

| Data | When it arrives | What it is for |
|---|---|---|
| The press release: the quarter's results | 38 days after the quarter ends, after the close | The outcome. The stock answers to it that evening and the next session, and the forecast is scored against it. Its figures are also where the next quarter starts from. |
| The guidance, in the same release | The same moment | What to expect of the quarter that has just begun: revenue and gross margin. With the company's habit of landing above its own midpoint it gives the expected figures. |
| The 10-Q, and once a year the 10-K | The next day at AMD; at other companies up to about six weeks after the quarter's end | The detail the release does not print: the balance sheet, the cash flows, inventory, the share count, the notes. Its headline figures are a day old, so it is not news to the price. It feeds the forecast of the next quarter and the history of the standard fundamentals; the 10-K also gives the customers and risks a company's thesis list is written from. |
| The analysts' consensus | Every day (kept from 2026-12-02) | What the market expects. The surprise is the release against it. |
| Outside signals: a supplier's monthly sales, the quarter's PC shipments, the reports of customers and rivals, export rules | Through the quarter; the last about twelve days before the report | To forecast whether the report beats what is expected. |
| The market's own data: price, options, trading, short sales, insiders, the crowd, news | Every day | Voices about the stock itself, which the probability engine merges. They do not forecast the figures. |
| The funds' holdings (13F) | 45 days after each calendar quarter | Slow background on who holds the stock. |

In order, for one quarter:
1. **The evening of a report:** the last forecast is scored against the release, and the new guidance sets what to
   expect of the quarter that has begun.
2. **The next day:** the 10-Q brings the detail (inventory, costs, shares) for the forecast of that quarter.
3. **Through the quarter:** the outside signals move the forecast of the report; the consensus says what the market
   expects.
4. **One to two weeks before the report:** everything we will ever know is known; the forecast of the surprise is
   final.
5. **The evening of the report:** the outcome.

## 5. What follows for the design (for discussion)

- **The target is the surprise, and the day can be late.** Since the earnings surprise is not in the price until the
  report, the forecast does not have to be early to be ahead. It can be made a few sessions before the report, when
  everything we will ever know is known, and also at earlier days to see how early it holds.
- **The figures themselves are not a target for the price** as far as AMD's reports can show: no stretch carries
  them beyond what chance gives.
- **Not built:** the forecaster of the surprise, the map from the surprise to the price, the chain into one voice.
