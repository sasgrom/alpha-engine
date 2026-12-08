# Reference screens on the Screener (rule r1, fixed 2026-12-08)

Stage 3 of the strategy plan of 2026-12-08. The Screener forms seven published screens over every company we hold and
keeps each screen's own record from its first logged close. They are reference displays: every one of these rules
has a published record that failed after 2010 or a test of ours that did not confirm it. None is a signal, and the
record kept here is a description of what the rules did from here on, never a test (the factor test method,
`FACTOR_TEST_METHOD.md`, stands for that).

This document was written and committed before the first close was logged. The rules, the log and the method of
the record below are fixed as rule **r1**.

## 1. Where the figures come from

- **One file, one close.** `scripts/build-desk-analysis.mts` reads every company we hold (the desk snapshot's list,
  S&P 500 and the rest alike) and writes `worker/.runs/desk-company/analysis.json`: one row a company and the seven
  screens. Prices and market values are those of the snapshot's session; the file says which session, and whether
  the prices were live.
- **The company page's own modules.** Each figure is computed by the module that draws its card on the company
  page (`src/desk/analysis-screen.ts`), so the Screener and the page cannot read a rule two ways:
  red flags and the quality score (lab rule qf1, `company-profile.ts`), Buffett's rules (`quality.ts`), return on
  equity, return on invested capital, operating margin and cash conversion (`economics.ts`), today's profit held for
  ever against the price at a 5% equity premium (`priced-in.ts`), Greenblatt's two measures and rank
  (`magic-formula.ts`), Graham's list, the growth rate, the P/E over it and Piotroski's score (`rule-sets.ts`).
- **Statements as first reported**, four quarters ending at the last reported quarter, as on the cards.
- **A distribution inside the four quarters** (`src/desk/distributed.ts`). The Screener's file marks a company whose
  price was adjusted by 1.1 or more for distributions (spin-offs, special distributions) dated after the first of
  its four quarters ended: those quarters still hold what left. No figure then sets the price against them (P/E,
  the price lines of Graham and Lynch, Greenblatt's measures and rank, what the price assumes), and none sets it
  against a balance sheet older than the distribution (price to book, Graham's price test, Lynch's net cash). The
  mark lifts when four quarters end after the day. On the trial of 2026-12-08 six companies carried it (BDX, FDX,
  MIDD, MSGK, REZI, CTVA); before the mark Corteva's remainder stood at 5.7 times the operating income of the whole
  former company, among the thirty cheapest, and Middleby held place 2 of the magic formula.

## 2. The seven screens

Members are named among "the companies the rule can be read for" (the count the Screener prints beside the members).

| Key | Rule | Read among | Source | Record of the rule, as the banner gives it |
|---|---|---|---|---|
| `magic` | The best 30 places of Greenblatt's two ranks added (earnings yield on the enterprise value, return on working and fixed capital); companies level with a place share it | Companies outside finance, real estate and utilities with both measures | "The Little Book That Beats the Market", read in a summary and in Kreft's replication (2022) | The book: 23.8% a year in 1988–2009 against 9.5%; outside it the best tenth less the worst, 1.3% a month in 1987–2009 and 0.0% in 2010–2021; AAII's screen 1.3% a year in 2011–2025 against 12.1% |
| `acquirers` | The 30 lowest enterprise values over operating earnings; companies level with the thirtieth are kept | The same companies with an operating profit and an enterprise value above zero | Carlisle, the Acquirer's Multiple (the author's site) | The author's simulation, 1973 to early 2017: 17.9% a year against 10.2%; a study of four such formulas in 1963–2022 finds all "show performance decay" after 2000 |
| `piotroski` | A score of 8 or 9 of the nine signals | The fifth of companies with the highest book-to-market, with all nine signals read | Piotroski (2000) | The paper: high scores beat low by 23% a year in 1976–1996 among the cheapest fifth; replicated value-weighted 1967–2016: 0.29% a month, t 1.11; AAII's screen 0.7% a year in 2011–2025 |
| `graham` | Every one of the seven conditions passes | Companies with all seven read | "The Intelligent Investor", chapter 15, as GrahamValue reproduces it | AAII's revised screen: 7.3% a year in 2011–2025 against 12.1% |
| `lynch` | A P/E of half the growth rate or less | Companies with a P/E and a growth rate above zero | "One Up on Wall Street" (1989): "very positive" | AAII's Lynch screen: 2.2% a year in 2011–2025 against 12.1% |
| `buffett` | Net margin of 20% or more, long-term debt within four years of earnings, overhead under 30% of gross profit, at the latest fiscal year | Companies outside finance, energy, utilities and real estate with all three read | The video on Buffett and Clark's book; our set-up b1 (`BUFFETT_RULES.md`) | Our test b1: 1.5 points a year above the index without the four sectors (t 1.11), ahead of its own sector in 2 of 7 sectors |
| `avoid` | Raised by two or more of the four statement warning signs (manipulation score, growth in net operating assets, net share issuance, asset growth) | Companies read by at least two of the four | Lab rule qf1; our set-up a1, account "two" | Our test a1, carried in the file (S&P 500 and Russell 1000) |

Our readings, said in each screen's banner:

- **Magic formula.** EBIT is the operating income the company files, else pre-tax income plus interest expense.
  Enterprise value is market value plus debt less cash and current investments. Excess cash is not taken out of the
  working capital: the book's own treatment was not read at the source.
- **Acquirer's Multiple.** Read at the author's site on 2026-12-08 (acquirersmultiple.com, the formula page and
  the book's exhibits): enterprise value = market cap + preferred equity + minority interests + total debt − cash
  and equivalents; operating earnings = revenue − (cost of goods sold + selling, general and administrative +
  depreciation and amortization), built from the top of the income statement down; a company without operating
  earnings above zero is not ranked; each screen names 30 stocks. Here it is the same EBIT and enterprise value as
  the magic formula's: the statements carry no preferred equity and no minority interests apart. Carlisle's screens
  left out financial companies and utilities until February 2022 and have carried them since; here they stay out,
  with real estate trusts, as for the magic formula.
- **Piotroski.** Book-to-market is shareholders' equity at the last balance sheet over the market value; the fifth is
  formed among all companies with a price to book, and its lowest book-to-market is printed. "No equity issued" is
  read as the shares outstanding not rising (Chen and Zimmermann's reading).
- **Graham.** The debt test is read on all debt and the price test on equity less goodwill and intangibles; AAII's
  screen, whose record is given, reads long-term debt and book value.
- **Lynch.** The growth rate is the compound growth of diluted earnings per share over five years (four or three
  where the statements hold no more); Lynch means his own judgement of the company. AAII's screen, whose record is
  given, adds six conditions (no financial companies, growth under 50% a year, and four more). A growth rate from
  earnings near zero makes the ratio small: on the trial 32 of the 69 members grew faster than 50% a year, and 18
  were financial companies or real estate trusts.
- **Buffett.** The three rules as the company page's card reads them, at the latest fiscal year. Test b1 read them
  point in time from four-quarter sums among S&P 500 members.
- **Avoid.** The volatility sign is a price reading and is not counted.

## 3. The log

`D:/research/alpha-engine/screens/reference-r1.jsonl`, one line a session
(`worker/lib/reference-screen-log.ts`):

- every screen's members and the count of companies it was read among;
- the close as traded and the market value of every company whose last price is that session's;
- when the line was built and when the statements behind it were built.

Rules of the log:

1. A line is written only from official closes: a snapshot with live prices is read, marked provisional and never
   logged.
2. A session is logged on the evening of its close only, within 12 hours of 21:00 UTC of its day. The nightly SEC
   fetch and the morning's company files come later, so the members of a line know what was on file at the close.
   A session missed that evening has no line.
3. The first line of a session stands. A line is never rewritten, and a session older than the last one is refused.
4. A broken or out-of-order line stops the reader and the writer. The log is never repaired by code.
5. The log lives on D:. A drive that is away stops the build, for reading as for writing (AGENTS.md 3.1); nothing
   is started over on C:. A log that holds fewer sessions than the desk's file was last built from stops it too.

Two scheduler jobs run the builder: `desk-analysis` after the evening's desk snapshot (it writes the line), and
`desk-analysis-statements` after the morning's company files and profiles (it refreshes the rows and logs nothing).

## 4. The record (method fixed before the first close was logged)

`worker/lib/reference-screen-record.ts`, recomputed whole from the log at every build:

- A screen is **formed** at the first logged close and then at the last logged close of each calendar month.
- Its members are held at **equal weight** from that close to the next formation's close (for the open month, the
  newest logged close). No costs.
- A member's return is its close as traded at the end, times the shares a split or a distribution turned one share
  into, plus the cash dividends with ex-dates after the start and up to the end, over its close at the start
  (the desk's `actions/<cik>.json`). On one day a split or a distribution counts before a dividend.
- A member without a close at the end keeps its last logged close (a company that stopped trading).
- A formation without a member returns nothing and is counted; a screen no company has passed at any formation is
  said to have held nothing, not to have returned zero.
- Beside each screen, by the same method: **every company we hold** with a close, at equal weight and at the weights
  of their market values at the formation.
- A move of one holding period beyond −45% or +80% with no split or distribution on record is counted (`jumps`) and
  printed, to be checked.

One method for all seven, so the screens can be read beside each other. It is not each author's own holding rule
(Greenblatt buys two or three stocks a month and holds each a year; Carlisle's book simulation rebalances its 30
stocks to equal weight every month, and his site's test of the screens held 30 stocks for a year).

## 5. Trial build (2026-12-08, live prices, nothing logged)

1,201 companies, 1,174 with statements, the 10-year Treasury yield at 5.01% (2026-12-04).

| Screen | Members | Read among |
|---|---|---|
| Magic formula | 30 | 693 |
| Acquirer's Multiple | 30 | 650 |
| High F-score among the cheapest fifth (book-to-market from 0.705) | 12 | 79 |
| Graham's enterprising list | 0 | 742 |
| P/E at half the growth rate | 69 | 555 |
| Buffett's three rules stacked | 32 | 520 |
| Avoid list | 75 | 887 |

## 6. Limits

- **Short.** The record starts with the first logged close. The banner says "far too short" until a screen has
  twelve monthly formations, and no reading of it is a result.
- **Not a test.** No costs, no capacity, equal weight, one method for rules with different holding periods, and the
  companies we hold instead of a point-in-time index. A rule is tested by the factor test method in the owner's
  $10M set-up, with its set-up committed before the run.
- **Corporate actions arrive late.** The S&P companies' actions follow the standard prices and the others Yahoo's
  weekly archive. Until a split is on file a member shows a fall, and until a dividend is on file it is missing;
  the record is recomputed whole at every build, so a late action corrects it. The count of unexplained moves
  catches a split of 2 for 1 or more, not a 3 for 2.
- **A distribution the price record does not carry as one is not seen.** Honeywell's file holds one distribution of
  factor 0.9535 on 2026-06-29 and no split, while its filed share count fell from 633.7 to 316.9 million between
  the quarters to March and June 2026 and its quarterly revenue from 9.7 to 5.0 billion dollars in the quarter to
  September. Read as a spin-off and a reverse split on one day (our reading, not checked at a filing), the mark
  misses it and its per-share history is on two bases. To be corrected in the price standard.
- **A merger paid in shares** is not marked: the four quarters then hold less than the company the price is for, so
  such a company looks dear, not cheap.
- **Prices of the session only.** The analysis columns are read at the last official close; a company page reads
  the same rules at the newest price.

## 7. Changing the rule

A change to a screen's rule, to the log's rules or to the record's method starts a new rule (r2) with its own log
file; r1's log is kept and never rewritten. A correction to one of the company page's modules changes the members
from the next line on and is noted here with its date.

| Date | Change |
|---|---|
| 2026-12-08 | Rule r1 fixed. The distribution mark was added on the first trial, before any line was logged. |
