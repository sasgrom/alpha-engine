# Company Outlook v1.1 — design record

Version 1 of the outlook (`docs/desk/COMPANY_OUTLOOK.md`: the forecast, the report ahead, the expected fundamentals)
stays as it is and keeps running. Owner, 2026-12-02: "do not delete this version of forecasting, let it stay fully
alive. we create v1.1 with changes we are designing." **Status: design; two measurements made on AMD
(sections 2 and 5) and the forecaster of the report that does not beat measured at AMD and on 295 companies
(section 7: it fails); nothing of v1.1 is on the page.**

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

## 5. The ceiling: the walk from the quarter's end with its own report known (set-up w1)

**The owner's question (2026-12-02):** "so if we do again the nowcast like in example below extrapolated to full
history, whats the celing in forecasting? ex. on mar28, 2026 we use prob engine (and keep walking every session until
the end of q2, jul27) with data from may 6 - that should show us how gradual and when market sences the
fundamentals".

**The set-up** (lab `src/outlook/v11/ceiling_walk.py`, ed8bc03, written before its run):
- On AMD alone. Each of its 70 quarters with a release is one walk, from the first session after the quarter's end
  to the last session of the quarter after ("jul27" in the example is read as June 27, the second quarter's end).
- The release cuts the walk in two. **Before the release** (19 sessions at the median over all the quarters, about 25
  over the last twenty): will the stock close higher after the release than today? **After the release**
  (43 sessions): will it close higher at the next quarter's end than today?
- From the first day of the walk the engine is given what nobody has yet. **Run F**, the owner's example: the
  64 standard figures of the quarter's own 10-Q or 10-K, read as the fundamentals engine reads them. **Run S**,
  beside it and not in the example: the release against what was expected (EPS above the consensus or not; EPS and
  revenue further above what was expected than their usual).
- Version 1's probability engine, unchanged, with counts from earlier quarters only: the first 25 quarters train, and
  each of the 45 later ones (quarters ending 2015-09-26 and later, "since 2015" below) is forecast from all the
  quarters before it. A forecast is made on a part's first day and every fifth session after.
- What each outcome would mean was written before the run (the module's point 7).

**AMD, before the release** (the stock rose in 25 of the 45 quarters)

| | Run F: the quarter's figures known | Run S: the release against expectation known |
|---|---|---|
| First-day forecasts right | 24 of 45 | 24 of 45 |
| Weekly forecasts right | 100 of 211 | 121 of 211 |
| Miss (a coin: 0.25) | 0.314 | 0.264 |
| Time shifts doing as well | 95% of 63 | 54% of 63 |
| Following the first-day forecast, mean a quarter (holding: +6.8%) | -5.1% | +6.6% |

**AMD, after the release, to the next quarter's end** (the stock rose in 28 of 44)

| | Run F | Run S |
|---|---|---|
| First-day forecasts right | 19 of 44 | 24 of 44 |
| Weekly forecasts right | 178 of 380 | 192 of 380 |
| Miss (a coin: 0.25) | 0.288 | 0.253 |
| Time shifts doing as well | 92% of 62 | 23% of 62 |
| Following the first-day forecast, mean a quarter (holding: +11.8%) | -1.3% | +0.1% |

**Before the release, by week of the walk** (forecasts right of those made)

| Week | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Run F | 24 of 45 | 20 of 45 | 19 of 44 | 22 of 42 | 11 of 26 | 4 of 9 |
| Run S | 24 of 45 | 24 of 45 | 25 of 44 | 25 of 42 | 17 of 26 | 6 of 9 |

On version 1's last 14 quarters, before the release: run F 7 of 14 on the first day and 34 of 75 weekly; run S
5 of 14 and 36 of 75.

**How it reads, by the rule written before the run.** Neither run is ahead before the release, which was written
down as: "this engine cannot use even the report itself over the weeks before it at this company; the worth of the
report is in the report day alone".
- **Knowing the quarter's own figures 39 days early gave nothing.** Run F is worse than a coin, and following it
  lost 5.1% a quarter where holding made 6.8%.
- **No week shows the market sensing the figures.** A gradual sensing would show as forecasts right in the first
  weeks and fading as the price catches up. They are at a coin from the first week on, so there is nothing to fade.
- **After the release nothing is left**: no drift to the next quarter's end in either run.

**A plain count beside it** (lab `src/outlook/v11/walk_count.py`, e38ec21, count c1; made after the walk's run to
read its result, with no engine). AMD's 70 reports by how they came out against the consensus; in each cell the
reports on which the stock rose, and the median move (the stock's own move, close on close):

| The report | Reports | Quarter end to the eve of the release | The report day | After it, to the next quarter's end |
|---|---|---|---|---|
| EPS above the consensus | 47 | 30 of 47, +3.5% | 23 of 47, -0.1% | 26 of 46, +4.8% |
| On the consensus to the cent | 12 | 9 of 12, +6.6% | 2 of 12, -6.3% | 7 of 12, +6.7% |
| Below the consensus | 11 | 6 of 11, +2.3% | 2 of 11, -13.0% | 5 of 11, -2.6% |

- **Before the release the stock does not know how the report will come out.** It rose into the report in
  30 of 47 quarters that then beat the consensus, 9 of 12 that only met it and 6 of 11 that missed.
- **The whole answer comes in one session.** On the report day a beat is a coin (23 of 47); a report on the
  consensus or below it falls (4 of 23 rose).
- **After it, nothing more.** The mean move to the next quarter's end is +9.0%, +9.5% and +7.6% in the three
  groups.

**The ceiling of knowing beforehand whether the report beats the consensus** (holding the stock when it will, short
when it will not; mean a quarter, beside holding throughout):

| Stretch | All 70 reports: right | long or short | holding | Since 2015 (45): right | long or short | holding |
|---|---|---|---|---|---|---|
| Quarter end to after the release | 43 of 70 | +7.0% | +3.5% | 24 of 45 | +6.6% | +6.8% |
| The report day alone | 42 of 70 | +3.9% | -0.8% | 29 of 45 | +3.8% | +0.7% |
| Quarter end to the eve of the release | 38 of 70 | +2.8% | +4.0% | 23 of 45 | +2.4% | +5.6% |
| After the release, to the next quarter's end | 37 of 69 | +3.1% | +8.9% | 25 of 44 | +4.1% | +11.8% |

- **The ceiling is the report day**: +3.8% a quarter against +0.7% for holding since 2015 (+3.9% against -0.8% over
  all the reports), from one session a quarter, and with the outcome known for certain. Only stepping out of the
  stock for the reports that will not beat gives +2.2% against +0.7%.
- **From the quarter's end there was a ceiling once, and none since 2015**: +7.0% against +3.5% over all the
  reports, +6.6% against +6.8% since. In these years the stock rose into reports that then only met the consensus
  (8 of 11), and the report-day fall took back what the way up had added. Nine of the eleven misses came before
  the autumn of 2015.
- Run S of the walk comes to the same figures as this count (24 of 45, +6.6% against +6.8%).

**Limits.** One company and 45 forecast quarters: fewer than about 29 right of 45 cannot be told from a coin. The
ceiling for the figures is this engine's reading of them (64 voters by sign, each with a thin record); another
reader could do better, but section 2 found no stretch in which the figures themselves line up with the price
either. The consensus of the older quarters is the source's final figure before the report.

**The same walk as money (set-up m1).** The owner, 2026-12-02: "lets run test again with $100,000 budget, on the
previous setup, then compare apr%". Lab `src/outlook/v11/walk_money.py` (4c6fa02, written before its run): $100,000
in each account; a run followed means in AMD when its number is above one half and in Treasury bills when below,
changed at each forecast; the "known" accounts step out (or go short) only when the report will not beat the
consensus. Close to close on the total-return index, cash at the 3-month bill rate, 2 basis points per side.

| Account | Since 2015-09-28: end | APR | Deepest fall | Changes | Since 2023-07-03: end | APR |
|---|---|---|---|---|---|---|
| AMD held | $29,438,691 | +66.9% | -65.5% | 0 | $421,933 | +53.9% |
| The S&P 500 fund held | $488,161 | +15.3% | -33.7% | 0 | $179,764 | +19.2% |
| Treasury bills | $128,720 | +2.3% | 0% | 0 | $116,167 | +4.6% |
| Run F followed (the 10-Q's figures known from the quarter's end) | $618,466 | +17.8% | -55.0% | 63 | $178,362 | +18.9% |
| Run S followed (the release against expectation known from the quarter's end) | $5,663,815 | +43.9% | -54.5% | 45 | $185,232 | +20.3% |
| Known: out for the reaction session when the report will not beat | $63,733,194 | +78.9% | -60.9% | 26 | $551,579 | +66.7% |
| Known: short for the reaction session when the report will not beat | $117,494,287 | +89.0% | -60.9% | 26 | $706,042 | +79.5% |
| Known: out from the quarter's end through the reaction session | $37,622,956 | +70.6% | -60.8% | 25 | $371,667 | +48.1% |
| Known: short from the quarter's end through the reaction session | $30,048,034 | +67.2% | -60.8% | 25 | $289,482 | +37.5% |

The first period ends on 2026-11-04 (the reaction session of the last report); the second is the walk's last 14
quarters.
- **Following either run loses to holding by a wide margin**: 17.8% and 43.9% a year against 66.9%. Being out of a
  stock that rose about 290-fold costs more than any forecast at a coin can earn back.
- **The ceiling is the report day**: knowing for certain, stepping out for one session a quarter lifts 66.9% to
  78.9% a year (53.9% to 66.7% since 2023), and going short instead to 89.0%. Thirteen sessions in eleven years make
  that difference.
- **Stepping out from the quarter's end is worth less, and since 2023 it loses** (48.1% against 53.9%): the stock rose
  into reports that then only met the consensus.

**Strategies that use only what was public (set-up m2, control c2).** The owner, 2026-12-02: "you pick whatever
strategy you want and do the way you see fit, show me results". Lab `src/outlook/v11/realistic_money.py` (58ac1de,
written before its run) and `money_control.py` (78293cb, written after m2's run and before its own). $100,000 in each
account, bills when out, 2 basis points per side, close to close; every decision from what was public at that close.

| Account | Since 2015-09-28: APR | Deepest fall | Since 2023-05-03: APR | Deepest fall | Control |
|---|---|---|---|---|---|
| AMD held | +65.5% | -65.5% | +62.4% | -63.0% | |
| The S&P 500 fund held | +14.9% | -33.7% | +19.5% | -18.8% | |
| Treasury bills | +2.3% | 0% | +4.6% | 0% | |
| Version 1's forecast followed (in when its number is above one half) | | | **+108.1%** | **-37.2%** | 0 of 178 time shifts as good (their median +38.3%) |
| Out for every report session | +65.6% | -65.5% | +78.4% | -53.6% | ahead of holding in 8 of 12 years; the gain is 2024-2026 |
| Out for the report session when the engine says "will not beat" | +71.9% | -65.5% | +67.8% | -53.6% | random report sessions as good: 14.8% and 65.6% |
| Trend: in above the 200-session average | +40.0% | -52.9% | +42.6% | -46.4% | |
| Calm: less AMD when it is more volatile than usual | +55.7% | -63.9% | +52.9% | -63.1% | |

- **The report-day rule is luck.** Its engine was right on 30 of 45 reports where "it will always beat" is right on
  32; of the 20 reports it flagged, 9 did not beat (of 13 that did not). Random report sessions do as well 14.8% of
  the time since 2015 and 65.6% since 2023.
- **Out for every report session** ties holding since 2015; its gain since 2023 is AMD's last three years of
  punished reports, and in other years it lost heavily (2016: 133 points behind).
- **The price rules give up return for a shallower fall**: trend +40.0% against +65.5%, its deepest fall -52.9%
  against -65.5%.
- **Version 1's forecast is the one strong result, and it is not clean.** It was out of AMD in 19 stretches (312 of
  898 sessions), over which AMD fell 56.7%; in, AMD rose twelve-fold. No time shift of its pattern does as well, and
  without its two best-timed stretches it still multiplies the account by 1.34. But rule n5 and its theses were
  written on 2026-12-01 and 2026-12-02 with this whole period in view, and n5 was chosen over n4 on this record. Some
  exits are a coin's edge: on 2026-11-04 the number was 0.4989 on a new quarter's first day, and AMD fell 17.3% the
  next session. The test that settles it is the forecast's record from 2026-12-02 on, which nobody has seen.

## 6. What follows for the design (for discussion)

- **The target is the report against the consensus, on the report day.** Both measurements agree: the price does
  not have the outcome before the report (section 2: no stretch before it; section 5: the stock rises into beats,
  meets and misses alike) and has all of it one session later.
- **The forecast that pays is of the report that fails to beat.** Since 2015 a beat does little on the day
  (18 of 32 rose, median +2.1%); a report on the consensus or below it is punished (2 of 13 rose, median
  -6.3% on the consensus).
- **What is real so far:** the only account that used public information and beat holding beyond its control is
  version 1's forecast, and that result is in-sample (section 5, set-up m2). Its forward record decides.
- **What it can add at most, at AMD:** a perfect forecaster stepping out for the reaction session lifts 66.9% a year
  to 78.9%; anything less than perfect earns part of those twelve points, and a wrong step out costs the session's
  move (set-up m1).
- **It does not have to be early.** There is no way up to catch: a forecast made on the eve of the report, with
  everything we will ever know (section 3), loses nothing against one made at the quarter's end.
- **A nowcast of the figures is an input, not a target.** Knowing the whole 10-Q early told the engine nothing
  about the price. The figures matter through one comparison only: the reported figure against what was expected.
- **Not built:** the map from the surprise to the price, the chain into one voice. The forecaster of the surprise
  was built and measured on 2026-12-06 (section 7): it tells the outcome and the price already has it.

## 7. The forecaster of the report that does not beat (set-ups s1 and nb1, 2026-12-06)

The owner's go of 2026-12-06 ("go on to the rest: 4, 5, 6 - i agree to your best recommendations"). The company
first, then the companies together; both set-ups were written and committed in the lab before their first run
(`docs/findings-nonbeat-2026-12-06.md`; code `src/outlook/v11/surprise_forecast.py` and
`src/engine2/consensus/nonbeat_forecast.py`). The two inputs parked in `docs/TODO.md` were measured in both.

### 7.1 AMD (set-up s1)

- **The forecast:** at the close before the reaction session, the report will or will not beat the consensus. Rule
  n5 as in set-up m2: the first 25 reports train, 45 are forecast, 13 of them did not beat.
- **Voters:** m2's five (the last report's outcome, the habit, the last margin, the run-up, the company's own
  guidance) and two new ones.
  - Insider sales: owner groups that sold in the open market outside a 10b5-1 plan, on Form 4 lines public after
    the previous report's publication day and at least a day before this one's.
  - Short share: FINRA's daily short volume over total volume in the 60 sessions before the eve, set against the
    middle of the same figure at the company's earlier reports.
- **Pass, said before the run:** right more often than "it will always beat" (32 of 45), and at most 5% of random
  report sessions doing as well as stepping out where it says "not".

| Forecaster | Right of 45 | Said "not" / right | Since 2015 a year (sessions out) | Random sessions as good |
|---|---|---|---|---|
| Holding | | | 65.1% | |
| Five voters (m2, reproduced) | 30 | 20 / 9 | 71.4% (20) | 14.8% |
| Five and insider sales | 29 | 19 / 8 | 69.3% (19) | 24.3% |
| Five and the short share | 29 | 17 / 7 | 71.9% (17) | 12.9% |
| All seven (s1) | 28 | 18 / 7 | 68.8% (18) | 26.5% |

- **It fails both parts.** Each new voter costs the five-voter forecast one report.
- The voters alone: insiders sold before 29 of the 45 reports, and 9 of those did not beat (4 of the 16 without
  sales); a high short share came before 6 misses of 19, a low one before 1 of 10.

### 7.2 The S&P 500 companies collected so far (set-up nb1)

- **Data:** 20,394 releases of 295 companies (tickers A to MDLZ), 2005 to 2026, Alpha Vantage's estimate and
  reported figure, dated by our release calendar; 28.2% did not beat.
- **Forecaster:** a logistic regression refitted each calendar year on the releases before it. Inputs: the habit and
  the price (share of the last eight that did not beat, the last outcome, the last four surprises, the 60-session
  return against SPY, the previous reaction), then the selling groups, then the short share against the middle of
  all companies that day.
- **Measures:** whether the outcome can be told (area under the curve); whether the price has it (each quarter the
  fifth of releases with the highest numbers is flagged; their mean reaction less the rest's).
- **Pass, said before the run:** the flagged reports react 0.25% worse than the rest or more, t of -2.5 or lower;
  an input is carried when it moves that gap down with a t of -2.0 or lower.

| Forecaster | Releases | Area under the curve | Did not beat: flagged / rest | Reaction: flagged / rest | Gap (t) |
|---|---|---|---|---|---|
| Habit and price, 2012 to 2026 | 15,769 | 0.667 | 43.6% / 22.4% | +0.41% / +0.17% | +0.25% (2.29) |
| With insider sales | 15,769 | 0.667 | 43.5% / 22.4% | +0.42% / +0.16% | +0.25% (2.38) |
| Habit and price, 2021 to 2026 | 6,665 | 0.685 | 39.5% / 17.6% | +0.20% / +0.10% | +0.10% (0.61) |
| With the short share | 6,665 | 0.689 | 39.6% / 17.5% | +0.29% / +0.07% | +0.22% (1.21) |
| With both | 6,665 | 0.688 | 39.4% / 17.6% | +0.26% / +0.08% | +0.18% (1.07) |

- **It fails.** The outcome can be told: the flagged fifth fails to beat twice as often as the rest. The price has
  it: the flagged reports did not react worse, they reacted 0.25% better.
- **Why:** where a miss is expected it costs half as much, and a beat pays twice as much.

  | | Did not beat | Beat |
  |---|---|---|
  | Flagged fifth | -1.08% | +1.57% |
  | The rest | -2.16% | +0.81% |

- **The inputs:** insider sales add +0.008% to the gap (t 0.37), the short share +0.12% (t 1.26), both the wrong
  way. Insider selling goes with fewer misses (rank correlation -0.030) and still a slightly lower reaction
  (-0.026, as in test i1); the short share goes with more misses (+0.066) and a lower reaction (-0.036).
- **Checked:** an independent recount of the first row from the stored releases gives the same 15,769 releases
  and +0.246% (t 2.29); AMD's 45 reports carry the same outcome, selling groups and short share in both programs.
- **Limits:** today's members, 295 of about 500; the same code on the full archive (about 2026-12-15) is the
  confirmation and one more try. The better reaction of the flagged reports is the opposite of the rule written
  down, one of five tries here: not a finding.

### 7.3 What follows for the design

- **The first link does not pay as drawn.** "Will it beat the consensus" can be forecast from public data and is
  already in the price. What moves the price on the report day is the report against the consensus and the
  company's habit together.
- **Neither parked input is carried.** Each keeps its small direct relation with the reaction; neither improves a
  forecast of the report. No portfolio run follows: the forecaster yields no list to hold.
- **Still open:** the confirmation on the full archive; version 1's own forward record from 2026-12-02 (section 5).
