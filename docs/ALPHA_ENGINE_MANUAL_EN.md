# Alpha Engine — Manual

State of the platform on **2026-12-04**. This manual replaces every earlier edition: the six-stage "ALPHA-BAYES-MOE"
roadmap, the iteration logs and the old factor and scoring logic are gone, because none of it passed an
out-of-sample test. What is described here is what runs and what has been measured. The Russian edition
(`docs/ALPHA_ENGINE_MANUAL.md`) has the same content; `docs/LLM_CONTEXT.md` is the compact version for agents.

Where the details live:

| Question | Source of truth |
|---|---|
| Rules for any agent working here | `AGENTS.md` |
| What happened in each work block, newest state | `docs/KIMI_CODE_HANDOFF.md` (sections 1–300 archived in `docs/archive/KIMI_CODE_HANDOFF-1-300.md`) |
| Every scheduled job, its command, input and output | `docs/OPERATIONS.md`, generated from `contracts/operations.ts` |
| The owner's parked "later" items | `docs/TODO.md` |
| A standard's own rules | `docs/engine/STANDARD_*.md` and the standard's folder on D: |
| A research result | the lab's `docs/findings-*.md`, each with its script and commit |
| What each desk page lacks | the notes at the foot of the page (`src/desk/devnotes-data.ts`) |
| The signal ledger | `/desk/research` (`src/desk/evidence.ts`) |

---

## 1. What the platform is

Alpha Engine is the owner's private research desk for US equities: the S&P 500 and the Russell 1000. It does four
things:

1. **Collects public data on the home machine**: SEC filings, market data, short interest, macro series, prediction
   markets and news. Raw answers are kept as received, each with the time we first saw it.
2. **Builds standards from that data.** A standard is a versioned, gated dataset with a written rule set: prices as
   traded, fundamentals as first filed, insider trades, guidance and others. Each is built point in time, so that
   any figure can be read as it was known on a past day.
3. **Shows it on the desk** (`/desk`), a web application for the owner and a few reviewers. It covers markets,
   companies, news, ownership, money flows, research results and operations.
4. **Tests ideas**, each with a test fixed in advance and the owner's portfolio rule as the yardstick. A result is
   reported in figures, not as a one-line verdict.

**The finding so far:** no public input tested here beats holding the index after costs. That covers reported
figures, guidance, consensus, insiders, 13F, short interest, options, macro, price patterns, tone, quality rules,
the literature's published anomalies and several prediction engines. The value of knowing the next quarter is
large: the "foresight ceiling" in section 6.2. Our estimates of the next quarter from public data are already in
the price. The open problem is an input the market does not have on the decision day.

Nothing on the desk is a recommendation. The platform places no orders and holds no accounts.

---

## 2. The machine and how it runs

### 2.1 Hardware and disks

- **One Windows 10 home machine** runs everything: the web server, the scheduler, MySQL, the local models (Ollama on
  the GPU) and every collector.
- **C:** is a small SSD. It holds code, MySQL and the app's runtime state (`worker/.runs/`). Keep the outputs, logs
  and temporary files of long jobs off it. Large sorted database reads write sort files on C:.
- **D:** is the large external drive with the archives and standards: `D:\research\alpha-engine\...`. It can
  disconnect. AGENTS.md section 3.1 is the protocol. A missing D: is an interruption, never an empty cache: stop,
  keep the partial state, and resume from checkpoints after the remount is verified.
- MySQL stays on C: until backup and restore are tested.

### 2.2 Processes

| Process | How it runs | Rule |
|---|---|---|
| Web server | `node dist/boot.js` on port 3000, started hidden by `worker/home-server-hidden.vbs` | exactly one; restart = kill the `node dist\boot.js` process and its cmd parent, then run the .vbs again |
| Scheduler | Windows task `AlphaEngine-Operations-Scheduler` → `worker/operations-scheduler.mts` | exactly one; the lock `worker/.runs/operations-scheduler.lock` holds its pid; a 15-minute watchdog restarts a dead one |
| MySQL | Windows service | databases `alpha_engine` (the app) and `alpha_research` (research) |
| Ollama | local GPU models | the news reader `gemma4:12b`, `num_ctx` 32768; the guidance refresh starts and stops it itself |

After a code change to the server: `npm run build`, then restart the web server. Never run the dev server
(`npm run dev`) beside the production server.

### 2.3 Remote access and security

- The desk is served on the owner's tailnet only, with Tailscale Serve (machine `alpha-desk`,
  `https://alpha-desk.tail4e6355.ts.net`). It is not open to the internet (no Funnel).
- The perimeter (`api/services/perimeter.ts`) accepts local sockets only; Tailscale Serve connects from 127.0.0.1.
  Machine routes (`/api/worker/*`, `/api/prices-import/*`, `/api/oauth/*`) are not reachable through the proxy.
  Writes must be same-origin, with CSP and HSTS set. The client address is the **last** `X-Forwarded-For` entry.
- Sign-in: a login guard counts failures by address and name. Sign-up is closed unless `SIGNUP_OPEN=1`. Sessions
  live in `user_sessions` (30 days; use `authenticateSession`). The second factor is TOTP (`/desk/security`;
  reset with `npx tsx scripts/reset-second-factor.mts <username> --yes`). Security events go to
  `worker/.runs/security-events.jsonl` and appear on Operations; 10 failed sign-ins in an hour raise a banner.

### 2.4 Accounts and what each sees

| Level | Who | Sees |
|---|---|---|
| Owner (`admin` role) | the owner; Claude's desk account `claude` (id 14) for its own checks | everything, including the Company Outlook, the Engine page, Operations and Admin |
| NDA reviewer | a signed-in user who accepted the agreement | plus the research products: model readings of news, briefs, option fields, consensus |
| Member | a signed-in user | markets, companies, news headlines, ownership, flows, the ledger |

### 2.5 Production is off

A cloud deployment existed earlier. On **2026-11-13** the owner said: "no pushes to prod, it was just a temp dev
online". No job pushes anything to production. The gate in `worker/lib/prod-push.ts` stays closed unless the owner
sets `OPERATIONAL_PUSH=1` himself. The owner's later ideas (a display-only online server, an iPhone app) are plans
only and would need his explicit word.

### 2.6 Repositories

| Repository | Path | Holds | Delivery |
|---|---|---|---|
| Main | `C:\dev\alpha-engine` | the app (`api/`, `src/desk/`), contracts, collectors and builders (`worker/`, `scripts/`), the scheduler, documents | GitHub `main`, fast-forward pushes after the gates |
| Lab | `C:\dev\alpha-engine-lab` | research code (Python and TypeScript): standards' builders, tests, engines, findings documents | local Git, no remote; **commit before a scheduled run**, the refresh jobs refuse an uncommitted lab |

Stack: React 19, TypeScript, Vite 7, Tailwind, three.js (the Flows hall), Hono and tRPC 11, Drizzle ORM on MySQL,
Vitest 4. Research: Python with numpy, pandas, scipy, statsmodels and scikit-learn.

### 2.7 Databases

- **`alpha_engine`**, the app's database. It holds users, sessions, the second factor, reviewer access, messages,
  the company registry, watchlists (`user_universe`) and the readers' holdings (`portfolio_holdings`, since
  2026-12-09). It also holds the price and fact tables that collectors fill, and the old tables of the earlier
  design. Research reads it only (MySQL user `alpha_research` has SELECT).
  Schema changes need the owner. No `db:push --force`, no drops; inserts at most 500 rows a batch.
- **`alpha_research`**, the research database (owner's permission of 2026-11-12, AGENTS.md 3.2). Claude may
  create, alter and drop tables there. It holds the standards' tables: `std_prices`, `std_insider_*`,
  `std_13f_*`, fundamentals v3.1 and others. Connection: `RESEARCH_DATABASE_URL` (never printed).
- Most standards are files on D:, not tables. The desk reads files built from them.

### 2.8 Language models

| Model | Where | Used for |
|---|---|---|
| `gemma4:12b` (Ollama) | home GPU | reading news items (subject, event, direction, novelty); briefs for followed companies |
| local model (Ollama) | home GPU | the second reader of guidance g3: the S&P 500 releases to 2026-11 (the g1.2 reading) and the new S&P releases nightly |
| Claude Haiku 5.5 (Batch API) | Anthropic API, key `ANTHROPIC_RESEARCH_API_KEY` only | reading every earnings release: reported figures (f1) and guidance (g3); run `full-1` for the history, run `live` for new releases nightly (at most $3 a night) |
| Claude Opus 5.5 (headless) | the owner's subscription | the Outlook v2 analysts (research, AMD) |

Never use `ANTHROPIC_API_KEY` or `ant auth login`. LLM keys never reach the browser, logs or files.

---

## 3. The desk, page by page

The desk lives at `/desk`. The classic view was deleted on 2026-11-24. Every page ends with its notes: what it
does not have yet, and what could be better with what we are short of. Ctrl K (⌘K) searches companies, pages, the
factor wiki's definitions, the method library's cards and lines and, for the owner and NDA reviewers, the research
record's measured results; the owner's search also finds this manual's sections.

Every page shows every company we hold (1,201 on 2026-12-08: the S&P 500, the Russell 1000 and former Russell
members still listed). An index is a filter, never a separate list: Today, Markets, Screener and the research pages
carry one Index control (All companies, S&P 500, Russell 1000), kept in the address (`?index=`) and in the browser;
All companies is the default. The S&P 500 members come from the cached constituents table, the Russell 1000's from
the iShares Russell 1000 fund's latest quarterly holdings (N-PORT); the company page shows a company's indexes. A
new index (the Russell 2000) is new member data, not new pages.

| Page | Route | Who | What it shows |
|---|---|---|---|
| Today | `/desk` | all | the market header (live prices in the session, else the last close), watchlist, macro card (each series' change against the period before, its trend, and its next publication from FRED's release calendar where the calendar gave the series' past publications; CPI as inflation), next report dates (announced by the company, from Yahoo, or projected from its own calendar and marked ~), what each just-reported company did to its revenue and EPS guidance (read before the next session's open; a report read without a change says "no change"; owner and NDA reviewers), latest filings, briefs for followed companies (owner and NDA reviewers) |
| Markets | `/desk/markets` | all | the map of every company we hold, or of the index's members, sized by market value and colored by the period's return or the move on the last report (owner and NDA reviewers also: implied against realized volatility, implied volatility in its year; a company without a reading stays grey), intraday paths from five-minute snapshots, sectors |
| Bonds | `/desk/bonds` | all | the Treasury curve today, a month and a year before, its slopes and how often they were below zero since 2000; TIPS yields and breakeven inflation; the 30-year mortgage rate's gap over the 10-year; Moody's and ICE corporate yields and spreads, ICE's by rating; federal finances (the deficit over twelve months and by fiscal year, debt to GDP, interest payments against defense spending); Treasury auctions (since 2026-12-10, rule ta1: the latest auction of each of eighteen regular bills, notes, bonds, TIPS and floating-rate notes with its high yield or rate against the series' auction before, its bid-to-cover and the shares of the competitive award taken by indirect bidders and left with the primary dealers against the average of the six auctions before; a row picked shows the series' bid-to-cover since 2000 and the shares since 2008; the auctions announced and not yet held; from the Fiscal Data API of the Bureau of the Fiscal Service, refreshed each weekday evening); a bond calculator (price, yield to maturity, durations, convexity, the price change for a yield move). Rule bd1: FRED's current values, rebuilt each morning |
| Screener | `/desk/screener` | all | every company we hold with standard fundamentals, Schwab market values, our own beta (since 2026-12-08 Welch's: the slope of three years of daily total returns on SPY's, the newest sessions weighing most and each day's return bounded between −2 and +4 times SPY's; of seven rules it forecast the next year's slope best, lab set-up be1) and dividend yield (the last twelve months' dividends a share of today over the last close, without payments above a tenth of the price) (the Index filter: all, S&P 500 or Russell 1000; dollar volume for every company); debt over operating income (the last quarter's total debt over the four quarters' operating income, since 2026-12-08); next report date; Figures: Place in sector shows each figure as the share of the sector's companies it beats; range filters on any figure (from and to, ends included; a company without the figure is left out) and the sort are kept in the address, so a screen can be linked; Save screen keeps a named screen in this browser; Columns: Analysis (since 2026-12-08) reads the company page's cards for every company at one close, by the cards' own modules: red flags, the quality score, Buffett's rules, return on equity and on invested capital, operating margin, cash conversion, price to book, today's profit against the price, EV / EBIT, Greenblatt's return on capital and rank, Graham's list, growth, P/E to growth and Piotroski's score (rebuilt after the evening's closes and after the morning's company files; descriptions, not signals); Reference screen forms one of seven published screens over every company we hold (the magic formula, the Acquirer's Multiple, a high F-score among the cheapest fifth, Graham's list, a P/E at half the growth rate, Buffett's three rules stacked, the avoid list) and prints the record of its rule as published beside its own record from the first logged close (rule r1, `docs/engine/REFERENCE_SCREENS.md`: one line a session, written the evening of the close and never rewritten; members held at equal weight and formed monthly, beside every company we hold at equal and market-value weight; a description, never a test); † beside a quarter marks a company that distributed a tenth of its value or more inside its four quarters: no figure sets the price against them; since 2026-12-09 the analysis view also shows the estimated rating and the refinancing burden (the interest added a year by refinancing two years of maturities, over operating income) of the Debt and refinancing card, rule rf1 |
| News | `/desk/news` | all; readings for owner and NDA | stories of the last 24 h to 3 days, by publication time, deduplicated across outlets; scope (our companies, watchlist, all); the model's reading and filters for owner and NDA; an "Unconfirmed" mark from the outlet's own wording |
| Company | `/desk/company/:ticker` | all; some cards owner and NDA | price (as traded and adjusted) with a trading strip; statements from standard fundamentals v3.3 (a share count or per-share figure filed in the wrong units is shown corrected and marked u when one power of ten settles it, else named with the reason); adjusted EPS as the release printed it (the table reader a8, else Claude Haiku's reading f1 for a quarter a8 did not read); earnings card (reaction timed by the release, consensus for owner and NDA; for owner and NDA also the move the options priced on the eve and for the next report, from the S&P 500 chains since 2026-11-11); earnings history (every release since December 2021: the first reaction and the move to the next report against SPY, chart and table; for owner and NDA each report's EPS against the analysts' consensus, Yahoo's, else Alpha Vantage's, on the figure the release printed, with the reaction after a beat and after a miss); guidance (g3, the company's own figures: revenue and EPS against what it then reported, a fiscal year's GAAP EPS against the 10-K; the GAAP margins, income, operating expenses and tax rate and the cash measures against the filed statements; adjusted figures, EBITDA and growth as guided, without a year's figure that is a part of the year or a quarter's column; each figure says which reader found it); insiders (each name opens the person's record at `/desk/insider/:cik`: every company, role and trade of the last six years); fund holders (13F k16.14) by quarter from mid-2013, with the share of the stock they hold (of the listed classes' shares where a company has an unlisted class, as Nike's class A; of the weighted-average basic shares where a company files no usable total count; a second listed class, as HEICO's or Brown-Forman's class A, counted with the main one), for the S&P 500 and the other Russell 1000 companies; short interest; measured peers; news card with the brief; filings and a release reader; in the Risk and returns card, the share's measured reactions to the 10-year yield, oil, the dollar and the high-yield spread beyond the market's own move (three years of days, a description; none for a company with fewer than 250 sessions); Buffett's eight rules (a description, not a vote); the red flags card (five published warning signs: Beneish's manipulation score, growth in net operating assets, net share issuance, asset growth and volatility; each with its reading, when it is raised, its history by quarter since 2019 and what leaving its companies out of each index did on our data) and the quality profile (five published readings ranked inside the sector and their mean, beside the result of holding the higher-scored companies), for every company with standard fundamentals and prices as traded (1,159 of 1,201); a description beside its own tests, not a vote; the bank measures card (for banks and for other financial companies whose deposits fund half their assets or more, 47 companies: the ratios the Federal Reserve prints for every bank holding company, each fiscal year and the last four quarters, from the company's own XBRL facts at SEC, each period from its first report: net interest income, noninterest income and expense, the provision and net income over average assets, the return on equity with the price to book, the efficiency ratio, the net loss rate, earnings coverage of net losses, the allowance and nonaccrual loans against loans, loans against deposits and assets; each row carries the regulator's definition and an empty cell its reason; a line is left empty where the facts do not give a figure or give two that stand apart; the regulatory capital ratios (common equity tier 1, tier 1, total capital and tier 1 leverage under the standardized approach; common equity tier 1 under the advanced approaches and the supplementary leverage ratio where the company reports them) at each period's end from the holding company's own FR Y-9C, as the Federal Reserve's files hold it now (later amendments included), rule rc1; Bread Financial, Sallie Mae and TFS Financial file no such report; measurement, not a signal and not tested); the business economics card (each fiscal year and the last four quarters from the statements as first reported: the return on equity and its three factors, the return on invested capital after tax on the capital at the start of the year, the same without goodwill and intangibles and before tax, operating margin, capital turnover, the year's own tax rate, the return on the capital added over three years, the reinvestment rate and the growth it supports, cash conversion, owner earnings as a floor and the days of inventory, receivables and payables; every formula read at its published source and named on the row; an empty cell gives its reason; measurement, not a signal and not tested; not formed for financial companies: banks, insurers, brokers, lenders, investment firms and real estate trusts; a company of those two sectors that sells a service for a fee, as a payment network, an exchange, an insurance broker or a real estate services firm, is read, and the card says by whose reading); the Debt and refinancing card (since 2026-12-09, rules rf1 to rf4: the principal the latest 10-K tags as due in each of the next five years and after, read from SEC's companyfacts or, where the company tags the table only for a kind of debt or a part of the group, from the filing's own XBRL when that part covers at least half the debt at that date and does not run above it, the card naming the part; where the 10-K tags no table but tags its notes one by one, each note in the year it matures (its tagged maturity date, else the date or year its name gives, a year spelled out in words included; a note tagged under two names counted once) when the notes so placed hold at least half the debt and run no more than 5% above it; where the 10-K tags neither, the table read from the text of its debt notes by Claude Haiku 5.5, its printed schedule or else its notes with their maturities, each figure quoted from the text and checked by code against the line it quotes, the maturity against a maturity date the text prints, and the table taken only when it holds 0.9 to 1.1 times the debt at the 10-K's date (the filing's own totals or the standard fundamentals'; where the notes print no scale, the one scale at which it does), the card saying it was read and by which model (a reading counts for the 10-K it was read from; a refused reading is named with its reason); an untagged year left blank; a company that took over a predecessor's registration reads the predecessor's last 10-K until it files its own; a company without debt at its last quarter gets one line saying so; the rate paid, interest expense of the last four quarters over the last quarter's debt; interest coverage, operating income over interest expense; an estimated rating from that coverage by Damodaran's table of January 2026, the large firms' cut-offs at a market value of $5 billion or more, the smaller firms' below, labelled as estimated and not formed for financial or real estate companies; that grade's ICE BofA effective yield today; and the interest added a year by refinancing the next two years' principal at that yield instead of the rate paid, with its share of operating income, not formed where the rate paid stands above the yield; a table more than a quarter apart from today's debt and interest on finance leases are flagged; measurement, not a signal and not tested); the What the price assumes card (the market value split into today's profit held for ever and the value still to be created, then the years the company's own five-year record must go on and the sales growth it needs over five and ten years to fill the rest, at equity premiums of 4, 5 and 6% over the 10-year Treasury yield; Rappaport and Mauboussin's price-implied expectations, each definition read at the authors' source; a description of the price, not a forecast, not a signal and not tested; every company is priced as risky as the market; not formed for financial companies, as on the business economics card); the Investors' rule sets card (seven published rule sets read on the company's own statements beside Buffett's rules: Graham's list for the enterprising investor, Lynch's price-to-growth checks, Greenblatt's magic formula ranked among the companies we hold, Piotroski's F-score, the measures Fundsmith prints for its own portfolio, Dorsey's ten-minute test and Fisher's fifteen points; each line gives what the source asks and what the company shows, coloured only where the source gives a number, and each set gives the record of its rule; descriptions, not signals: none of these rules has a record above the index since 2010 and none was tested here; the books were read in reproductions, and each reading of ours is named in the line's hover; Greenblatt's rank is not formed for financial companies, real estate trusts and utilities, Fundsmith's comparison not for financial companies and real estate trusts); a company whose price was adjusted by a tenth or more for distributions (a spin-off or a special distribution) since the first of its last four quarters ended says so in its head and forms no P/E and no card figure that sets the price against those quarters, until four quarters end after the day; for owner and NDA the Options card and the price chart's options cone (every company we hold with listed options, from its latest evening chain), the implied volatility (30 days against 21-session realized, its rank in the year, the 30/60/91-day term and the skew; since 2019 for the S&P 500, since 2026-11-30 for the other Russell companies, which have no rank until they have 100 readings; the sessions between the last DoltHub day of the history and a company's first Schwab evening, late October to mid-November 2026, are read from DoltHub's chains by the desk's own rule) and the option chain, of the latest evening or an earlier one; for the owner the Forecast script card (since 2026-12-10, lab set-up ib2 with its amendments and sections 13 and 14, job `desk-forecast-scripts` each morning; section 6.3): the estimate of the next quarter's revenue in dollars, net income to common and diluted EPS beside the analysts' figures, and how each is built: the start, which is the first of three that the company gives (its guidance of the quarter's revenue in dollars: the midpoint times the company's usual landing against its own midpoints, the median of its last 8, or the midpoint as stated before 4 landings; else another statement of its newest release: the growth it stated for the quarter, or the revenue or the growth it stated for the year less the quarters already reported, moved by the company's usual landing against that kind of figure, and only of the kinds that had been closer than the record by marks set before the test; else the record of its own earlier quarters, with the growth of the quarter before, which the fit reads), the start's row saying what was stated and when, for a year what is reported and what is left for the quarter, and the landing; under the build, what else the company has said of the quarter, each with the figure it gives and why it is not the start; then every call with its reading, the weight it has earned on this company's earlier quarters that started from the same kind of source (a statement of the quarter, a statement of the year, the record) and where the weight comes from (the outside measures of its kind of business, 36 kinds; what the reports of its industry's and its sector's other companies said about the same quarter; insiders; short sales; funds; the share's own move against the market); a part is marked trained (fitted on this company's earlier quarters; a call is weighed only after 8 earlier calls whose record stands apart from chance), stated (the company's guidance or statement, the analysts' figure) or on trial (shown with its reading, without weight); a company with fewer than 20 earlier quarters has a revenue estimate where it has said something that is read; where the last report restated its own year-ago quarter (a business sold, spun off or bought, or another measure since), the record's growth is taken on this quarter's year-ago revenue restated the same way, and the card shows the growth like for like with both year-ago figures (16 companies on 2026-12-10; Honeywell: $5.18bn on $5.10bn as restated, where $9.76bn was filed); a caution where the revenue estimate stands more than a quarter away from the analysts' figure (a merger or a spin-off the company has not yet reported on, or another measure of revenue: 52 companies on 2026-12-10); no margin, net income or EPS for a company whose net income stood above its revenue in two or more of its last 8 quarters (50 companies; until 2026-12-11 any one quarter stopped it, 102 companies), and none made from such a quarter as an input (5 more); below, the measures with what is published of the quarter so far, and the company's own record of earlier estimates against the reported figures, revenue in dollars, quarter by quarter, with a letter beside a quarter that started from guidance (g) or from another statement (s); an estimate reads only what was usable before its day; on 2026-12-10: 1,079 companies with a revenue estimate (680 from the record, 193 from guidance, 206 from another statement), 935 with EPS |
| Company Outlook | `/desk/company/:ticker/outlook` | owner | the forecast for the next report (section 6.4), the bell, the zoomable timeline of every signal, each thesis with its record, the "why" of each topic with its data, the report ahead and expected fundamentals |
| Research (ledger) | `/desk/research` | all | every signal family, its question, its status and the measured figures (section 6.2) |
| Earnings | `/desk/research/earnings` | all; consensus for owner and NDA | reports with the reaction (timed by the release since 2026-12-04; ² marks an untimed two-session window), the drift after, EPS against consensus, for owner and NDA the move the options priced on the eve (at-the-money straddle to the first expiry after the reaction; since 2026-11-11, for the other Russell companies since 2026-11-30), reports coming up with their priced move; seasons by sector (every release of the companies we hold, or of the index chosen, since December 2021 by the quarter it reports on: median reaction, usual move against the sector's own, move to the next report beyond the market); for owner and NDA, analysts and the price by sector (set-up al1, since 2026-12-11: inside each sector and calendar quarter, the rank correlation of the six-month move against SPY before a report with its surprise against the final consensus, its mean over the quarters against a bar set before the run, and the same beyond the beat habit; the quarters by which the sector's median twelve-month move leads the consensus and the reported EPS, with bootstrap brackets; a sector opens its lead profile, its quarters and its industries; built by hand with `scripts/build-analyst-lag.mts`) |
| Guidance | `/desk/research/guidance` | owner and NDA | changes of guidance (raised, cut, first figures) with the release's words, every company we hold with the index as a filter: revenue and EPS by default, and margins, operating income and expenses, net income, EBITDA, the tax rate, cash flows, capital spending and revenue growth (a margin's, rate's or growth's change in points); a change of more than 25% (5 points) counts when the release names its earlier figures itself and is marked "check" when it does not; per-share figures from before a split are shown on the shares after it; each company's record of reported revenue and EPS against its guided midpoint, for all periods or quarters and fiscal years apart; guidance g3 as of its last nightly build |
| Volatility | `/desk/research/volatility` | owner and NDA | every company's 30-day implied volatility from the evening chain against 21-session realized (the companies we hold with listed options, the index as a filter), its rank in the year, the term and the skew, by sector; position sizing. The skew is shown only where the closing quotes pin the volatility of each contract within two points (half the spread over the vega; since 2026-12-06): 68 of 498 companies on 2026-12-04 |
| Macro | `/desk/research/macro` | all | the macro readings as on Today; the measured share reaction of every S&P 500 and Russell 1000 company the Russell panel prices (1,181) to the 10-year yield, oil, the dollar and the high-yield spread: the slope of its daily return on the day's change of the series beyond the market's own move, over the last three years, stated for a round move (+50 bp, +10%, +2.5%, +50 bp), with the count beyond two errors against chance and the reading of the three years before; beside it the market's own reaction (SPY on the four series alone, also read without the spread, which the three years before do not have) and, on request, each share's whole move with the market's part in it (since 2026-12-07); a description of the past, not a forecast (weekly, job `macro-reactions-weekly` after the Russell panel); the rate sensitivity of the balance sheet for every company we hold, with the index filter (since 2026-12-08: total debt and cash of the last reported quarter, operating income and interest expense of the last four quarters from the standard fundamentals; the cost of a +0.5, +1 or +2 point move if all debt repriced at once, and its share of operating income, an upper bound); exposure evidence (rates, debt that reprices, the dollar) and scenarios for the 50 research companies, where every filing figure is an upper bound and the share reaction beside it is the same measured reaction scaled to the chosen move |
| Ownership | `/desk/research/ownership` | all | insider trades from the insider standard, institutional holdings by sector; short interest of every S&P 500 and Russell 1000 company from FINRA's last 24 settlements (share of shares split-corrected, days to cover, change over two weeks and three months, the year as a sparkline) and the median company's share against the most shorted tenth's, settlement by settlement; institutional accumulation: every covered company ranked by the change in the funds' shares over a quarter or four (index-like books apart from the active funds, buyers and sellers, positions opened and closed, the return since the filings), from the fund books behind Flows |
| Library | `/desk/research/library` | all | the method library (`/methods`, since 2026-12-08: every method the company cards and the reference screens run, on one page: red flags, quality profile, business economics, what the price assumes, Buffett's rules, the seven investors' rule sets, the bank measures, the reference screens, the portfolio rules and, last, the factor definitions; each line is listed by the card's own module (`src/desk/method-library.ts` runs the card modules over a statements file with no figures, so the page cannot state another rule than a card runs), with the source read and its link, our reading where it departs, the record of the rule as published, what the data cannot answer and where it shows on the desk; the red flags' levels of the day and the results of our tests a1 and q1 come from the profile file in the cards' own sentences; search by measure, rule or author), the volatility handbook and the factor definitions; beside each definition, for the owner and NDA reviewers, what the research record measured (the lab's two factor tests: monthly rank correlation with the next month's return across S&P 500 members as they were, and with each member ranked inside its sector, all 22 entries; of 73 measures two reach a t of 2 across members and none inside sectors; `scripts/build-factor-evidence.mts` writes `src/desk/factor-evidence.ts`) |
| Release reading | `/desk/research/release-reading` | owner | every earnings release's figures against the 10-Q/10-K (and the merged figures f1), guidance g3 by the reader that found each row, the reading's cost, one line per company; every company page ends with the same view release by release |
| Forward record | `/desk/research/forward-record` | owner | the Company Outlook's forecast scored forward (section 6.4): each evening's forecast of every company we hold resolved as its report lands (the S&P 500 set of the record's first week is also scored on its own, behind a switch), by a rule written before any forecast was scored; the record in three units of a company's report (its first forecast, a forecast a week as the headline, the eve's) with the miss against a coin and the company's own base rate and against shuffles of the forecasts among companies, an account that follows the forecast against holding, the forecasts by size, the reports due and landed, what is kept out and why, and the four reading dates of 2027 |
| Flows | `/desk/flows` | all | the money map (13F holdings by company and sector, quarter by quarter from Q3 2020; the S&P 500 and the other Russell 1000 members the funds hold; rebuilt nightly after new reports), the 3D hall of fund flows, people (leaders of the largest filers), how it trades (dollar volume against the usual day), net buying estimated from intraday bars, politicians (House and Senate reports), insiders, activists (Schedule 13D) |
| Engine | `/desk/engine` | owner | version 1 of the engine traced step by step: build, validate, restart; sealed outcomes are withheld |
| Watchlist | `/desk/watchlist` | all | one list per user: S&P 500, Russell 1000 and research companies; Alerts for the followed companies: reports of the next 14 days and the last 7, the last session's moves of three times the usual daily move or more (three months of closes) and 52-week extremes, insider purchases outside trading plans filed in the last 30 days, guidance changes outside a report (owner and NDA reviewers); Today's watchlist card counts them |
| Portfolio | `/desk/portfolio` | all | (since 2026-12-08) any list read as one portfolio: your holdings (since 2026-12-09; the list the page opens on when you have a lot), the watchlist, a list the reader types (tickers with optional amounts; kept in the browser only), an index list or a reference screen's members; weights by the owner's portfolio rule (size, cap 10%, the rest of a list too short for the cap in cash), plain size, equal shares, the holdings' value ("As held") or the typed amounts; the card Your holdings keeps the reader's lots in the desk's database (table `portfolio_holdings`, one row a lot: the ticker, the shares as the broker shows them, the lot's cost, the day bought, an account name and a note; added, changed and removed on the card, a removed lot keeps its row) and shows each lot's shares on today's basis (a split of the standard prices after the day the shares were typed is applied; a spin-off after it is named, its shares added by hand), cost a share, price, value, gain and gain on the cost, whether a sale would be long-term (held more than a year from the day after the purchase) and the last year's dividends on today's shares, with the totals; set beside a comparison list (the Index control, at the owner's rule): companies, the ten largest and the number of equal holdings as concentrated, active share, the beta and the move with the 10-year yield, oil, the dollar and the high-yield spread (the weighted whole moves of the measured share reactions, set-up m1, beside SPY's own; cash does not move), dividend yield, sectors, the weight in the companies that raise each red flag, the holdings with their weight against the comparison list, quality place, flags, Buffett's rules, estimated rating and next report, and the comparison list's largest companies not held; the estimated credit (since 2026-12-09: the list's weight by the grade of the rating its interest coverage earns in Damodaran's table, beside the comparison list, with the weight below BBB and the weight whose refinancing of two years adds more than 5% of operating income a year); the risk over three years (the list at today's weights held every day over the last 756 sessions of the Russell 1000 panel, set-up lr2: volatility a year, how far apart from the comparison list and from SPY, the worst day, the worst 21 sessions and the largest fall, each beside the comparison list and SPY, and each holding's and each sector's share of the list's variance; no return of the list is stated, because today's weights favour the companies that have risen); under it the portfolio rules: nine rules of the portfolio literature, each with what its source measured, the source's link and what our own accounts and tests found (the index account against SPY, the quality tilt q1, volatility-managed exposure v1, tax-loss harvesting t1); descriptions, not advice |
| Operations | `/desk/operations` | owner | scheduler state, every job's last run and log, each job's runs over 30 days with their logs, the queue, health banner, security events, the daily reports |
| Messages | `/desk/messages` | all | one private thread between each user and the owner |
| Security | `/desk/security` | all | second factor and open sessions |
| Admin | `/desk/admin` | owner | accounts, reviewer access, logs, the manuals (this file, the Russian edition, LLM context) |

The desk reads **files**, not live queries: the snapshot (`desk-snapshot`, after the daily bars; `desk-snapshot-live`
in the session), the earnings history (`earnings-history`, after the snapshot), the option history (`option-history`, after the snapshot), company files (`desk-company-statements` nightly), news files, outlook files, flows files. When a
page looks stale, check the file's own date first (section 5.5).

---

## 4. Data: sources and standards

### 4.1 The rules every dataset follows

- **Point in time.** Every value carries when it became available (`availableFrom`, the filing's acceptance time,
  the first-seen time). A test may only use what was available on its decision day. No future data, no
  retrospective smoothing, no revised figures in the past.
- **As first filed.** Fundamentals keep the first filed value and every later restatement separately.
- **Raw as received.** Collectors store raw answers on D: before any parsing, with hashes and manifests.
- **Gates before publishing.** A standard is rebuilt into a new dated folder, checked by its own gates, compared
  with the published build (nothing lost, counts not lower) and only then pointed to by `current.json`.
- **Skip, don't stop** (owner): a failing company or document gets two retries, goes to a to-do file and is
  skipped; one bad item never stops a run.
- **Primary sources going forward** (owner, 2026-12-03): new data comes from the government or the company itself;
  third-party copies serve history only.
- **A new collector is run over the past first** (owner, 2026-12-01): it must find and reproduce what we already
  hold. Any self-imposed limit must be justified or removed; look for the source's own index first.
- **Depth follows the model** (owner, 2026-12-02): a narrow data discrepancy gets "which figure is correct" and no
  more; depth goes where it improves the prediction model.
- **Check the data's own dates.** A job that says "done" says nothing about freshness. The Operations page's Sources
  card shows each source's newest day and how many of the list's companies it covers (with a quarter ended in the 135
  days before the build, with insider trades, with a short-interest reading at the newest settlement …).

### 4.2 Sources

| Source | What we take | Cadence | Where |
|---|---|---|---|
| SEC EDGAR | filings index and documents (10-K, 10-Q, 8-K and exhibits, proxy, 13D/13G), companyfacts, Forms 3/4/5, 13F, N-PORT, quarterly financial statement data sets 2009q1–2026q3 | nightly (02:00 S&P, 02:40 Russell; companyfacts 23:30 and 23:50) | `worker/cache/edgar/`, D: archives |
| Schwab Market Data | quotes of all series every 5 minutes in the session; daily bars; option chains (S&P 500 and funds, research 50); 1- and 5-minute history saved weekly | weekdays | `D:\research\alpha-engine\schwab*` |
| Tiingo (owner's old dump) | as-traded daily prices, splits and dividends 2000-01 to 2024-04 | historical | `D:\research\alpha-engine\prices\tiingo-2021\` |
| Stooq | adjusted daily history (total-return reference) | historical | `D:\stooq data 111126\` |
| Yahoo | corporate actions, the split calendar, sector profiles, analysts' consensus (EPS and revenue for the quarter, the next quarter and two fiscal years, with the EPS estimate as it stood 7, 30, 60 and 90 days earlier and the counts of analysts raising and cutting it) and announced report dates | nightly or weekly | D: |
| Alpha Vantage | final EPS consensus per quarter back to 1996 (research only) | daily | D: |
| FINRA | short interest (twice a month) and daily short-sale volume | daily | D: and `worker/.runs/` |
| FRED and ALFRED | macro series with vintages (22 core, 35 sector-template and 33 bonds-view series); DTB3 bills | daily | `D:\research\alpha-engine\macro\` |
| Treasury Fiscal Data | Treasury auction results since 1979 (both tables of "Treasury Securities Auctions Data": each security's high yield or rate, bid-to-cover, bidder groups' awards), with the time the archive first saw each result | weekdays 17:20 | `D:\research\alpha-engine\treasury\auctions\` |
| OFAC, Federal Register | sanctions events, export-control rules | daily | D: |
| Kalshi, Polymarket | prediction-market odds (Fed, CPI and others) | daily 16:15 | D: |
| News | wires, SEC current 8-Ks, per-company feeds (Google News, Nasdaq, Seeking Alpha, Yahoo), Investing.com, Fed/BLS/BEA releases; English only; GDELT static files (Claude's own attempt, owner's exception) | every 5 minutes to every 3 hours, since 2026-11-25 | `D:\research\alpha-engine\news\` |
| Stocktwits | messages for a few tickers and linked companies | hourly | D: |
| House and Senate | members' transaction reports | nightly | D: |
| ETF share counts | daily creations and redemptions of funds | hourly | D: |
| DoltHub | option history 2019-02 to 2026-10, 510 tickers | historical | D: |

Schwab access is market data only: no orders, accounts, balances or positions. **The Schwab refresh token
expires** and then every Schwab job stops silently (a whole session was lost on 2026-12-01). Check the Schwab jobs'
last runs early; only the owner can sign in again.

**Only a session's own evening capture is its option chain** (since 2026-12-07). Schwab values a chain when it is
fetched: a contract's implied volatility and delta are worked out from the quotes the file holds against the
stock's price and the days to expiry of that moment.
- The fetch's morning runs (04:00 and 04:30) write a full set of chains on any UTC date that holds none: the
  morning after a missed evening, and until 2026-12-07 every Sunday and Monday (since 2026-12-08 they run Tuesday to
  Saturday only). Such a file carries the last close's bids and asks to the cent, valued again.
- Measured on Monday 2026-12-07 against the Friday evening, 171 companies: the at-the-money volatility 8 to 30 days
  out read 3.4 points off at the median (a tenth of them 6.3 and more). On the desk that morning the nearest week
  read 10 points off at the median; AMD showed 114% for the evening's 60%.
- Every reader (the desk's option features and volatility history, the Outlook) takes a chain only when the
  archive's manifest lists it as a complete capture made from 16:00 New York time on and its newest quote is of
  that same day. A session whose evening run was missed has no chain; on a Monday morning the desk keeps Friday
  evening's figures. Of the 13,767 chains archived for the Outlook's 499 companies, 5,276 are not read.
- The Options card's 20-session volatility is the desk's own (Schwab's one-month price history holds fewer than 21
  closes in a month with a holiday, and then gave none for any company). Since 2026-12-08 the desk's volatility, on
  the Screener, the company page and this card, is Yang and Zhang's over the last 20 sessions' daily bars (the
  overnight move, the move from the open, the high and the low): of six estimators it forecast the next month's
  variance best (lab set-up vo1, 237 months from 2007). The Volatility page and the implied-volatility history keep
  the option standard's 21-session figure from the closes.
- The option standard o1 was built before the rule and is final: its sessions 2026-10-30, 11-03, 11-04 and 11-10
  (research 50) and 2026-11-11 (all companies) come from later captures.

**A live price counts only when its last trade is of the session** (since 2026-12-07). A share that has left the
market keeps answering with its last price: AES and Bio-Techne (mergers closed 2026-12-02) and DoubleVerify (last
trade 2026-11-27) were shown during sessions under the session's date.
- A quote whose last regular-session trade is of another New York day adds no close. The company keeps its last
  close and its date, gets no returns and is left out of breadth, like any series behind the session.
- Before the open every quote still holds the close of the session before, so the desk stays on the last session
  until shares trade.
- A company whose shares have not traded for seven sessions has left trading: its company page says "No trade
  since" with the date, no next report is projected, and the Outlook makes no forecast for it
  (`docs/desk/COMPANY_OUTLOOK.md` section 25).

### 4.3 Standards

| Standard | Version | Where | Refresh |
|---|---|---|---|
| Prices as traded (S&P) | p1 (dividend fix p1.20261124) | `D:\research\alpha-engine\prices\std\`, `alpha_research.std_prices` | weekly, Sunday 02:00, gated |
| Fundamentals, S&P | rules v3.3 since 2026-12-01 | `D:\research\alpha-engine\fundamentals\standard\current.json` | nightly 03:12, gated |
| Fundamentals, Russell outside the S&P | r1-v3.3 | `...\fundamentals\standard-r1000\current.json` | nightly 04:12 |
| Normalized fundamentals | n1: point-in-time trailing-twelve-month panel, 39 codes, month ends 2009-01 to 2026-10 | `...\fundamentals\normalized\n1\` | by hand |
| Insiders, S&P and Russell | i1.1: Forms 3/4/5 from 2006, owner groups, amendments, persons | `...\insiders\std\current.json`, `...\insiders\r1000\current.json`, `std_insider_*` | nightly (S&P Mon–Sat 03:35, Russell 04:00); database load Sunday 04:10 |
| Guidance | g3: both readers of every earnings release joined, S&P 500 and Russell 1000 as one set (87,976 releases, 532,684 statements, 441,936 in the guidance view) | `...\guidance\g3\current.json` | nightly: submit 03:20, build 05:15 |
| Reported figures | f1: per company-quarter, the release's figure and the 10-Q/10-K's, each with the day it became public (87,592 quarters, 1,380 companies) | `...\engine\release-read\figures-merged\current.json` | nightly with g3 |
| 13F holdings | k16.5 tables; k16.14 (history from mid-2013, 416 filers holding about 86% of all 13F value, fund families counted once, the S&P 500 and the other Russell 1000 companies, another listed class of a company counted share for share with its main one, older CUSIPs before a reverse split or a name change, the balance sheet's count of the listed classes where a company has an unlisted class, the weighted-average basic shares where a company files no usable total count or one of one class, to September 2026) as files, read by the company page | D:, `std_13f_*` | by hand |
| Fund books (Flows) | the quarter-end books of the 358 tracked funds from their filed 13F tables, and the flows between quarters | `...\fund-books\`, `worker\.runs\desk-flows\` | nightly 21:30: new reports, books, flows |
| Release calendar | p1: earnings releases with exact acceptance times, to 2026-11-12; pinned, never rerun | `D:\research\alpha-engine\engine\events\` | after it, the nightly SEC cache and the calendar addendum |
| Russell 1000 price panel | the pointer's panel (on 2026-12-06: `20261207T015204Z`, 9,299 sessions from 1990-01-02 to 2026-12-04, 1,234 companies priced), total-return closes | `...\engine\r1000-panel\current.json` | weekly, Sunday 06:30 |
| S&P 500 membership as it was | from N-PORT holdings of the Vanguard 500 fund, 2019-09 to 2026-06; the fable1 test bed extends it to 2005 with former members | `...\engine\fable1\data\` | by hand |
| Options | o1.20261114 (final): per company and session the 30-, 60- and 91-day at-the-money implied volatility, 25-delta skew, term slope and 21-session realized volatility, 2019-02 to 2026-11-13 (DoltHub, then Schwab) | `alpha_research.std_option_daily` | by hand; the desk carries it forward each evening from the Schwab chains (`option-history`, the same reading) |
| Consensus pairing | rule `consensus_pair`: the consensus is taken from a source whose own reported figure equals the release's (Yahoo first) | lab | nightly Yahoo look-up kept on D: |

**Guidance g3 and reported figures f1** (owner, 2026-12-05: one standardized set for every company we follow; the
S&P 500 and the Russell 1000 are a filter column, not separate standards):
- **Two readers.** Claude Haiku 5.5 read every earnings release, 2003 to today (S&P 39,768, Russell 48,208;
  $147.31 in all). The local GPU reader read the S&P 500 releases to 2026-11 (the g1.2 reading). Filings without
  cached text were fetched from the SEC first (`worker/edgar-release-exhibits.mts`).
- **g3 joins them per release.** Claude Haiku's rows are the base. A local row confirms a base row when it has the
  same signature, the same period, values and unit with overlapping words, or the same values for the same measure
  and period. A row both found is confirmed (108,547); a row only Claude Haiku found stays (122,235; by hand 23 to 24
  of 25 right); a row only the local reader found is kept with flag `local_only` and left out of the guidance view
  (69,443; by hand about half wrong: another unit or period, results, sensitivities, assumptions). 232,027 rows come
  from releases only Claude Haiku read (the Russell companies, and six S&P 500 companies first read on 2026-12-07:
  Welltower, Target, Tapestry, Hasbro, Parker-Hannifin, T. Rowe Price). Every row lists its `readers`.
- **The desk** reads g3 since 2026-12-05: the company's own revenue and EPS (scope company), 344 S&P and 471 Russell
  companies with guidance. Companies g1.2 had and g3 lacks were g1.2's misreads (copper pounds and gold ounces as
  revenue, currency sensitivities as EPS, net income as revenue).
- **How the desk compares two releases** (`worker/lib/desk-company.ts`, `worker/lib/guidance-earlier.ts`, since
  2026-12-06). Per-share guidance from before a split is divided by the split's ratio, up to the day the reported
  figure was filed (or the period's latest release until then): CrowdStrike's $4.88 to $4.96 of June 2026 is $1.22 to
  $1.24 after its 4-for-1 split, so August's $1.25 to $1.26 is a raise of 2%. Equal figures after that are a repeat,
  not a change. Where a release names its earlier figures ("up from $1.21 to $1.25", "previously", a table's
  earlier column), the desk reads them from the statement's words: if they are the ones the release before gave,
  the change is the company's own account; if they are others (a release in between not read, another definition),
  the change is measured from the release's own. In the standard itself, a per-share figure written in cents and
  read as dollars is divided by 100 (flag `cents`, 245 statements of 50 companies).
- **Period labels written compactly** (since 2026-12-07, `docs/engine/STANDARD_GUIDANCE.md` section 2). "Q4FY27",
  "FY’26" with a typographic apostrophe, "FQ3'23", "1Q06E", "fiscal '18" and "2H07" are put in the parser's own
  spelling before the period is read, and a text that names several two-digit fiscal years ("FY26 to FY28") is
  several periods, not the first of them. 1,026 statements gained a period (PTC's yearly guidance, written "FY’26",
  alone 793; Everpure's guidance for its open quarter, written "Q4FY27").
- **A period written as a date alone** (since 2026-12-11, `docs/engine/STANDARD_GUIDANCE.md` section 2). A
  statement whose period is only a date ("December 31, 2026") takes its kind from the release table the date
  heads: the period words of the date's own cell, else of the short heading lines just above it ("Fourth Quarter
  Outlook", "Year Ended", "Three Months Ending"). Without such a heading the date is read as before, as the year.
  Entegris's quarter outlooks had been read as years (its fourth-quarter operating margin of 23.0% to 23.7%, held as
  the year's, left 32.2% for the quarter in the forecast script); 17 statements moved to a quarter, 15 kept the year.
- **f1** joins the figures each release printed (revenue, GAAP diluted EPS, net income, adjusted EPS) with the
  10-Q/10-K figures of the standard fundamentals: against the filing, revenue 95.3%, GAAP EPS 98.0% and net income
  96.5% confirmed. Per figure: the release value with its acceptance time, the first and latest filed values, and
  the point-in-time history `known`. Its adjusted EPS fills the guidance record's quarters the table reader a8 did not
  read (since 2026-12-05: 679 S&P and 1,817 Russell periods; where both read a quarter they agree to the cent in 98.3%
  of 12,635).
- **Nightly** (jobs `std-guidance-g3-submit` and `std-guidance-g3-refresh`, lab
  `src/research/guidance/std-guidance-g3-refresh.mts`): new earnings filings from both calendar addenda join the run
  `live`, missing texts are fetched, Claude Haiku reads them on the Batch API (at most $3 a night; about $8 a year);
  the later job collects, builds g3 (gates, then no statement lost against the published build: a local row that
  became a reader of the same statement's other row is counted as merged, and only by that number may a count fall),
  moves the pointer, rebuilds f1, the release-reading desk files and the desk's company files.


Known limits worth remembering:

- Russell fundamentals: `known-defects.json` in the build. A component sum never replaces a printed total.
- K12.1 release-table figures: engine use must apply `engine/checks/k12-review/quarantine-k121.json`.
- SEC fiscal labels (`fy`/`fp`) in companyfacts are unreliable; key on period end dates.
- Alpha Vantage estimates can be on another EPS basis than the release (AMD's beats read 41 and 31 cents, really
  14.5 and 5.2); the pairing rule handles it.
- Before 2019-10 the S&P test bed's members are today's members by date added (survivors) unless the fable1 former
  members are used.

---

## 5. Jobs and operations

### 5.1 The scheduler

- One execution lane; it ticks every 15 seconds. Jobs run one at a time, FIFO, with dependencies (`dependsOn`).
  - A child starts when every parent has succeeded and has finished since the child's own last run (and within 48
    hours), and no parent is itself about to run. A child of several parents therefore waits for the slowest
    one's run of the day: macro scenarios start after the day's Macro Transmission Atlas.
- **The registry** is `contracts/operations.ts`: 112 jobs (78 scheduled, 24 manual, 2 paused, 7 blocked, 1 frozen).
  The enabled state and cron overrides are in `worker/.runs/operations-config.json`. The scheduler reads the
  registry at start, so a new command needs a restart. A cron in the config row overrides the registry's; edit one
  row atomically.
- **State:** `worker/.runs/operations-state.json` (current job, queue, last runs, next runs, heartbeat). Each run
  has its own log, `worker/.runs/<start in ms>-<jobId>.log`. The file reaches the disk before it replaces the old
  one. If it is missing or does not read at start, the scheduler rebuilds each job's last run from the run history
  and reads only the commands not yet handled; an unreadable file is kept beside it. (On 2026-12-08 the file did not
  survive a hard reset, and the scheduler queued again all 49 commands ever given by hand.)
- **Run history:** every finished run (done, failed, stopped, a failed preflight, a run a restart interrupted) is one
  line in `worker/.runs/operations-runs/YYYY-MM.jsonl` (`worker/lib/operations-history.ts`). Runs before 2026-12-05
  were read back from their logs by `scripts/backfill-operations-runs.mts` (start and end, no result). The Runs tab
  shows each job's last 30 days (runs, failures, usual length, newest results) and its earlier runs with their logs.
- **Times are Pacific.** Several crons per job are separated by `;`.
- **To run a job by hand**, queue it through the Operations page or the scheduler's command queue, so its
  dependents follow. Never start a second copy of a running collector.
- `docs/OPERATIONS.md` is generated: `npx tsx scripts/build-operations-doc.mts`.

### 5.2 A day (Pacific time)

| Time | What runs |
|---|---|
| 23:30, 23:50 | companyfacts, S&P and Russell |
| 02:00 | EDGAR filings → desk company files, the activists' map; Sunday: standard prices |
| 02:20–02:50 | EX-99 cache, guidance refresh, Russell filings, Russell calendar addendum |
| 03:00–04:12 | companyfacts snapshot → research series; fundamentals (03:12); insiders (03:35, Mon–Sat) → insiders' map; Congress reports → politicians' map; Russell insiders (04:00); insider database load (Sunday 04:10); Russell fundamentals (04:12) → red flags and quality profiles of every company → the Screener's analysis columns, once the morning's company files are built too (no log line) |
| 04:00–04:30 | Schwab catch-up fetches if the evening run was missed (their chains are not read as a session's: section 4.2) |
| 04:50–06:40 | linked companies, 13F (Mon, Thu 05:00), export controls, Yahoo estimates (05:22), FRED (05:30) → macro card, sector series, bonds series (05:45) → bonds view → debt and refinancing (after the morning's company files), OFAC, outlook files (05:40), macro QA, split calendars, FINRA (06:25), Russell panel (Sunday 06:30), Alpha Vantage (06:40) |
| 06:40–13:20 weekdays | live prices every 5 minutes → desk snapshot with live prices |
| 07:20 | daily operations report (Monday 07:45: weekly coverage) |
| 16:10 | Schwab S&P 500 and funds fetch |
| 16:15 | prediction markets |
| 16:35 | Schwab Russell prices |
| 16:45 | Schwab research-50 fetch (chains) → snapshot → Feature Lab; then every company's option features from the evening's chains and daily bars (after both fetches) → desk snapshot → the Screener's analysis columns and the reference screens' line for the session, earnings moves, earnings history and option history, "how it trades", UI rebuild |
| 17:20 | Treasury auction results (weekdays) → the bonds view's auctions card |
| 18:30–01:30 | outlook files of every company we hold, in slices of 25 minutes every half hour → the day's forward record → its score (Forward record page) |
| 21:30 | new 13F reports of the tracked funds → fund books → fund flows (Flows pages) |
| all day | news wires every 5 minutes, the model reads every 10, company feeds six times a day, ETF share counts and Stocktwits hourly |

A session counts as complete at 16:00 Pacific. The market run should be done by 17:15; otherwise the health banner
says so.

### 5.3 Health

- **The banner** (`desk.opsHealth`, owner only) shows a dead scheduler, a scheduled job's own failure and a late
  market run.
- **The daily operations report** (`npx tsx scripts/build-daily-operations-report.mts`) checks the scheduler
  heartbeat, Schwab captures per ticker, manifests and lineage hashes.
- **A close conflict** in the daily bars stops the job rather than overwrite a stored close. Settle it with
  evidence (`npx tsx worker/schwab-daily-bars.mts --accept-close TICKER:DATE:PRICE` after a second source agrees),
  then queue the job so its dependents run.

### 5.4 Restarts

- Web server: kill `node dist\boot.js` and its cmd parent, then `wscript worker\home-server-hidden.vbs`. Check that
  exactly one server listens on 3000.
- Scheduler: prove it is dead (lock, heartbeat, process list), then start the task
  `AlphaEngine-Operations-Scheduler`. A start while one runs exits at once.

### 5.5 "Is X current?"

Read X's newest record, not the job's status. Useful files: `worker/.runs/desk-company/index.json`
(`filingsAsOf`, `insidersAsOf`, versions), the standards' `current.json`, the EDGAR cache manifests
`worker/cache/edgar/<cik>/manifest.json`, and the snapshot's own dates. Say which layer is late.

---

## 6. Research: method and what is known

### 6.1 Method

- **A test is fixed before it runs.** Its set-up (claim, data, period, measure, what counts as a pass) is written
  in the script's header and committed before the first run. Results are reported in figures with their samples;
  a follow-up that is not the pre-registered test says so.
- **The owner's portfolio rule** (2026-11-30) is the yardstick for anything that would be traded: $10M at index
  weights, at most 10% in one company, rebalanced quarterly on the 20th of February, May, August and November,
  2 bp a side, cash in Treasury bills (DTB3), against SPY. The harness is lab
  `src/engine2/portfolio/harness.py`; its index account reproduces SPY within 0.44% a year (tracking error 0.5%).
  Every summary carries the account's volatility, its correlation with SPY in falling months and its volatility
  drag.
- **Inside sectors.** A tilt keeps each sector's index weight and moves weight inside it, so a sector bet is not
  mistaken for stock picking.
- **Controls:** 200 random lists of the same shape (sector-matched); a pass needs the account above the index and at
  most 5% of controls at or above it. Placebos (a planted factor, scrambled readings, a month six away) where they
  apply.
- **The trial log** (`D:/research/alpha-engine/engine/trials.jsonl`, lab `src/engine2/portfolio/trials.py`) counts
  every try. The best of many tries is judged by the deflated Sharpe ratio (Bailey and López de Prado 2014), in
  annual units. On 2026-12-04: 50 tries (10 logged plus 40 earlier families); the luck bar for an annual Sharpe
  ratio is 0.67, and the best try (seasonality, 0.43) has a deflated value of 0.26 against 0.95 needed.
- **Test on the company first** (owner, 2026-12-02): other companies do not judge a company's page. Describe a
  test's set-up before running it.
- **Touch calls** ("the stock reaches X before Y within N sessions"): the bar is the chance a driftless price with
  the implied volatility of that day gives, not the stock's past rate (2026-12-04).
- **Survivorship.** A test on today's members must use the membership as it was on each day; a monthly price model
  that made 8% a year did so only on later index joiners.

### 6.2 The ledger: what has been measured

Statuses: **reference** (a yardstick), **candidate** (weak, unconfirmed), **risk** (measures size or risk, not
direction), **none** (nothing beyond noise).

| Family | Status | Key figures |
|---|---|---|
| Foresight ceiling: next quarter's real figures fed in | reference | the 20 best-ranked made 27.6% a year against 15.6% for the index (late 2019–2026); rank correlation with the next quarter's return against the sector +0.12, +0.15 for the surprise against guidance and our estimate; knowing the next EPS surprise for certain is worth +1.3–1.5% a year in large companies |
| Low share of short sales in daily volume | candidate | the less-shorted half of each sector +1.25% a year (t 1.7); Russell outside the S&P: leaving out the most-shorted fifth +0.99% (t 1.8); parked as an engine input (`docs/TODO.md`) |
| Discretionary insider selling before a report | candidate (reaction only) | 32,418 S&P releases: rank correlation with the reaction −0.029 (t −5.1), about 0.2% a report; not since 2021; parked as an engine input |
| First reaction to a release | none | the 50 research companies' effect did not repeat on 440 others (−1.2 per 1,000 in log score) |
| Guidance raised or lowered | none | priced on the day (+0.9% / −1.5%), no drift (t 1.0) |
| Earnings against consensus | none | the day's reaction follows the surprise (0.28, t 25), no drift over 60 sessions (t 1.3); the predictable part of the surprise moves no price |
| The price before a report against its surprise (al1) | candidate (the surprise, not a return) | 422 S&P 500 companies, 29,925 reports 2006–2026: the six-month move against SPY ranks with the surprise against the consensus inside consumer discretionary (0.121, t 6.4), industrials (0.096, t 5.8) and financials (0.076, t 4.2), beyond the beat habit and in both halves; information technology 0.017 (t 1.0), nothing in the other seven sectors; all sectors together 0.035 (t 4.5); the sector's price leads the consensus by one to three quarters and the reported EPS by the same or one less (no clear lead in utilities, staples and health care); analysts follow the price, and the surprise it foretells is priced (c1) |
| Reported figures | none | small after-report pattern (cost growth leans against the next weeks, −0.04 to −0.05); traded, it lost 0.2–0.7% a year |
| Value, quality, Buffett's rules | none | b1: outside four sectors each rule beat the index by 0.3–2.9 points, inside sectors the stacked rule beat its sector in 2 of 7 (a tech lean, not picking); gross profitability + book/market inside sectors −0.58% a year (t −0.44, 128 of 200 controls at or above) |
| Companies to avoid: published warning signs (a1) | none confirmed | each index without the members a sign flags, against 200 random exclusions of the same count per sector, November 2019 to December 2026: asset growth paid in the S&P 500 (+0.41 points a year, 9 of 200 controls at or above) and not in the Russell 1000 (+0.27, 23 of 200), so it is not confirmed; the manipulation score, growth in net operating assets, net issuance, two or more signs, the put-call spread and the report reaction stayed within what random exclusions give; leaving out the most volatile tenth cost 1.0–1.6 points a year |
| One combined quality tilt (q1) | none | the mean of five published readings ranked inside the sector, sectors at index weight: the higher-scored half −1.81 (S&P 500) and −1.61 (Russell 1000) points a year, the highest fifth with a holding band −1.96 and −1.35; most random choices did better |
| Tax-loss harvesting on the index account (tax-harvest t1) | tax only, no return of its own | the $10M S&P 500 account held as share lots, November 2019 to December 2026, at the top federal rates (an assumption): against short-term gains realised elsewhere harvesting added 1.82 points a year as the account stands and 1.25 once sold, under the wash-sale rule 0.92 and 0.53; the lawful form against long-term gains elsewhere +0.07 and −0.29, and for an account standing alone +0.14 and −0.01; $3.90M of losses harvested in seven years, $2.16M of them in 2020 |
| Net share issuance | none | least issuance inside sectors +1.12% a year (t 0.81, 27 of 200 controls at or above) |
| Same-month seasonality | none | +1.53% a year (t 1.13, 10 of 200 controls: at the bar); the follow-up across members: IC −0.69 (t −0.71) in 2019–2026, and the placebo month did as well earlier; deflated Sharpe 0.36 |
| Announcement premium (expected reporters) | none | +0.52% a year (t 0.21, 107 of 200) |
| Momentum, industry momentum, reversal, patterns | none | momentum inside sectors −0.9% a year; industry momentum −0.20% (t −0.16); short-term reversal real but small (−0.013), no gain over the index |
| Maker-191 (trend + pullback rule) | none | net +0.30% a trade, profit factor 1.14 (2019–2026), but −0.24% a trade (t −3.6) against holding the same members over the same days; the dip alone beats the rule in every period |
| Insider purchases (opportunistic, Cohen-Malloy-Pomorski) | none | −1.97% a year (t −0.46, 48 of 200); routine buyers too few to test |
| Institutions (13F) | none | changes in holders and net buying: every t below 1.2 |
| Short interest | none | no link with the next month (−0.3 per 100) |
| Options: implied against realized volatility | risk | forecasts size well (rank IC 0.796 against 0.667), not direction |
| Option readings and direction | none | skew and priced-in moves predict no return |
| Volatility-managed market exposure | risk | cap 1.0: alpha +1.42% a year (t 1.12), +1.95% then −0.15% in the halves; worst fall −10% against −24% at the same Sharpe ratio |
| Bond-market timing (bill rate, 10-year yield, term spread, Baa less Aaa, real yield) | none | set-up bs1 (2026-12-09): only the 10-year yield forecast next month's premium better than the past average (R² +0.34%, Clark-West t 1.42, short of 1.645); $10M held in SPY or bills by each forecast ended at $33.5–60.9M against $60.3M for the same rule on the past average and $89.0M for SPY held, 2010–2026 |
| Overheating guard, stops, trend exits | risk | cut falls, cost 0.4–3.9% a holding period |
| Macro (FRED readings, rates pass-through, Fed, CPI) | none | nothing beyond chance for the market, sectors or companies; exposure only |
| Prediction markets (the owner's timing grid) | none for timing | version 2: five of seven topics at chance; the Fed odds pass the placebo but do not beat buying at every meeting; CPI was a 2022–23 effect; puts on the down calls lose after costs |
| Tone of filings and releases | none | 10-K text change: +0.4 per 100 (t 0.5), the wrong sign; GDELT news tone is concurrent (same week t 4.2), no timing edge; release tone t1 (30,788 releases, 2010–2026): a better-sounding release than the last four is followed by a slightly weaker drift (−0.010, t −1.47) |
| Volume and flows | none | no daily volume measure ranks the next week or month beyond reversal |
| Frontier-model analysts' touch calls (AMD) | none | squared miss 0.287 (J, 30 calls) and 0.263 (H, 15) against 0.247 and 0.233 for the implied-volatility bar |
| The prediction engines | none | section 6.3 |

### 6.3 The engines

| Engine | What it is | Result |
|---|---|---|
| Version 1 | release-driven Bayesian vote on the 50 research companies | its release effect did not repeat on 440 other S&P companies; its account on the 50 made 21.4% a year against 24.6% for holding them |
| Per-company engine | one model per company over its own history | AMD's factor page looked good (8 of 11), but 440 S&P companies 51.7% against control 51.3%, 467 Russell 50.3% against 51.0%; never steps out of a stock (= holding) |
| Pooled engine | one model over all companies | pays only when fed the real next quarter ($1.528M against $1.453M for holding, on $1M over about 2.5 years); the surprise against expectation is the better target (ceiling 0.153 against 0.121) |
| Company Outlook v1 (rule n5) | every thesis of one company votes, in the owner's e+/e− form, into one probability and a two-sided bell for the next report | AMD: 65% up for the next report; ahead of a coin in 106 of 182 weekly forecasts, within what time shifts of the votes give by chance; the template on Chevron and JPMorgan, followed, lost to holding (+8.9 against +10.0 and +16.0 against +26.8% a year) |
| Company Outlook v1.1 | signals forecast the figures, a same-period map takes figures to the price, the engine only merges | AMD: the surprise is taken in on the report day only; knowing the quarter's 10-Q figures at its end gives nothing in any week; knowing beat-or-not would give +3.8% a quarter against +0.7% holding. The forecaster of "the report fails to beat", made on the eve, was measured on 2026-12-06 (AMD, then 295 S&P 500 companies) and fails: it tells the outcome (the reports it flags miss 43.6% of the time against 22.4%) and the price already has it (they react 0.25% better than the rest, not worse); insider selling and the short-sale share add nothing to it. The same test repeats on the full estimates archive |
| Outlook v2 analysts | headless Opus 5.5 analysts reading AMD's own timeline (news register, reaction library, Stocktwits, Fed odds), point in time and sealed | storytellers and the living analyst called the quarters wrong; path analyst G's end side 2 of 6; touch analysts H, I and J lost to the implied-volatility bar; J's committed calls were its own rate stated louder |
| Indicator books ib1 (2026-12-10) | revenue and the EPS surprise of 142 companies from the outside measures of their kind of business (33 books), each company fitted on its own earlier releases; lab `docs/findings-indicator-books-2026-12-10.md` | revenue miss 0.0848 → 0.0781 in log growth (skill 7.9%), closer in 53.1% of quarters, under its bar of 55%; tells slightly more than the record about the EPS surprise (+0.064 by quarter, t 3.2); not paid on the report day (+0.06% a release, t 1.0) nor before it |
| Forecast scripts ib2 (2026-12-10; the Forecast script card of the company page) | the next quarter's revenue in dollars, net income and EPS of every company we hold that has standard fundamentals (1,168): the company's guidance of the quarter times its usual landing; else what else it has said (the growth stated for the quarter, the year's revenue or growth less the quarters reported), in the seven classes that had been closer than the record by marks set before the test; else the record of its own quarters (on the year-ago revenue as the last report restated it, where that report restated its own year-ago quarter); else, for a company with fewer than 20 quarters of its own, the quarter before's growth carried on (since 2026-12-11, section 20); all moved by the calls that have earned a weight on that company (outside measures of 36 kinds of business, the reports of its industry and its sector, insiders, short sales, funds, the share's move); the margin starts from the EPS the company stated (the quarter's; the year's at its last quarter, less what its three quarters reported earned; the quarter's on its own basis), in the five of six classes that passed the declared marks, each share count on the share basis of the statement's day (a quarter whose count the standard does not hold takes the one its net income and EPS imply, since 2026-12-11, section 23), else from the record, else from the quarter before's margin carried on; a margin is stopped where net income stood above the revenue itself in two of the last eight quarters (since 2026-12-11, section 21: one such quarter, most often a one-off amount, no longer stops it, and no figure is made from it as an input); the gross and the operating margin (gross profit and operating income in dollars) the same way, each from what the company stated of it (the quarter's margin or operating income on the reported basis or its own, with its usual landing; the year's operating margin at its last quarter), in the eight of eighteen classes that passed the same marks, else from their own record, else from the quarter before's; a margin in percent is read as its figures are printed (with a percent sign a margin, with points a change; since 2026-12-11, section 18), and a change in points against the year-ago quarter or the year before is shown as what else the company said: none of its sixteen classes has yet the 100 quarters the marks ask for; a quarter the company has released and not yet filed is read from its release and the next quarter is estimated; each night's estimates are kept and held against the figures once the quarter is reported (the forward record); accuracy only, no return test (owner, 2026-12-10); lab `docs/forecast-scripts-ib2-2026-12-10.md`, findings `docs/findings-forecast-scripts-2026-12-10.md` | on the eve of the report, 37,737 quarters since 2014, a miss in log points counted at most 0.40: the record of the company's own quarters misses the reported revenue by 0.078 on average, the script by 0.070 (medians 0.043 and 0.036); a quarter guided in dollars by 0.027 against the record's 0.073 (4,762 quarters; with the 261 that start from the midpoint alone, 58% land within 2% of the reported revenue and 86% within 5%); a quarter that starts from another statement by 0.046 against 0.062 (2,600 quarters at 371 companies; within 2% in 44%, within 5% in 73.5%); a quarter of which nothing said is read by 0.0787 against 0.0798 (30,114 quarters; within 2% in 27%, within 5% in 55%): there the outside measures help where they call (+9%), the industry's reports too (+6%), the sector's a little (+4%), and insiders, short sales, funds and the share's move do not (−0.5% to −3%); of the ten classes of statement seven passed the declared marks and three did not (the year's revenue or growth with several quarters still to come once the company has four landings, and the year's growth with several quarters to come taken as stated): those are shown on the card and not used; a statement on another base or measure than the filed revenue is read as it is worded (growth of 2021–22 stated against 2019 at the airlines, a same-store line at three property companies, "net revenue"), which is why the airlines and the apartment landlords lose with it; after a report that restated its own year-ago quarter (1,066 quarters at 339 companies) the record on the base restated the same way misses by 0.098, on the base as filed by 0.170; the margin, 35,814 quarters in points of revenue counted at most 0.25: the record 0.052, the script 0.049 (0.052 before the company's EPS was read); the 7,125 quarters at 443 companies that start from the EPS the company stated 0.051 to 0.036; net income the record 0.0548, the script 0.0513 (0.0544 before); of the six classes of statement of EPS five passed and one failed (the quarter's EPS on the company's own basis before four landings); a split between a share count's report and a statement put 27 past figures off by its ratio until the counts were put on one share basis; no call improves the margin; EPS against the analysts: the record alone is closer than the consensus in 57% of 16,880 releases and the calls add nothing; the record itself was held against three variants (its inputs cut, the year-ago step added, both): the best is 0.9% closer, under the 2% declared for a change, so the record stays, and on average it is no closer than the growth of the quarter before taken as it is; the gross margin, 24,887 quarters: the record 0.0216, the script 0.0210, the 1,069 that start from a statement 0.0266 to 0.0133; the operating margin, 29,770 quarters: 0.0447 and 0.0440, the 1,443 that start from a statement 0.0406 to 0.0250; gross profit in dollars 0.0407 to 0.0359 and operating income 0.0486 to 0.0471 (points of revenue); a year's operating margin read from a quarter's outlook table (Entegris) put the quarter far off until the guidance standard read such a period from its table's heading (2026-12-11); a company without 20 quarters of its own record, on those quarters: the quarter before carried on misses revenue by 0.087 and the net margin by 0.054, a fit of the record on every company's quarters by 0.117 and 0.062 (18,843 and 19,181 quarters; not used); the margin carried through its season (the year-ago quarter's, moved by the quarter before's change on its own year-ago quarter) by 0.071 against 0.055 (15,732 quarters; closer at Airbnb, farther across the companies; not used); with the quarter before carried on, 56 more companies have a revenue estimate (1,135 of 1,137) and 89 more net income and EPS (1,034); with a margin no longer stopped by one quarter beyond the revenue, the 2,456 net margin quarters at 326 companies it gains miss by 0.113 of revenue, a margin of nought by 0.155 and the quarter before carried on by 0.117 (hard quarters: 0.051 where an estimate stood before), and 47 more companies have net income and EPS (1,081 and 1,076); the EPS a company states on its own basis, put on today's share basis and moved by where its statements landed, is closer than the analysts' consensus in 60% of 2,881 quarters and on the median, and farther on the mean, so it is not used (section 22); the forward record holds no reported quarter yet (1,137 awaited on 2026-12-10) |

v1 stays fully alive (owner); v1.1 and v2 are built beside it, not instead of it.

### 6.4 The Company Outlook page

- **Who:** the owner only. **Coverage:** AMD, Chevron and JPMorgan have hand-written thesis files; every other
  company we hold is built from 36 sector templates, nightly: the S&P 500 since 2026-12-02, every company of the
  desk's registry (1,197 thesis files, the Russell 1000 companies outside the S&P 500 included) since the evening of
  2026-12-08 (rule u1, lab `docs/outlook-universe-u1-2026-12-08.md`: an index list is a filter, never a boundary).
  - **A company our S&P standards hold no file of** is read from the Russell 1000 standards, source by source (rule
    j1, lab `docs/outlook-joiners-j1-2026-12-07.md`), and its page says so in a note. Its prices are the prices as
    traded from Yahoo's daily chart, checked session by session against the Russell panel (rule j2, lab
    `docs/outlook-prices-j2-2026-12-08.md`, weekly job `std-prices-r1000-weekly`): 686 companies have a file; 15 have
    none (14 whose two sources disagree on more than five sessions, one the two never price on the same session since
    2005) and stand in the build's to-do with the reason.
  - **Peers** are the five largest companies of the same sub-industry among all the companies a fundamentals
    standard holds; a company whose sub-industry came from Yahoo takes the GICS sub-industry of a hand-written table.
  - **The nightly build runs in slices** of 25 minutes every half hour from 18:30 to 01:30 local, so the other jobs
    run between them; the slice that finishes the day writes the forward record.
- **Forecast rule n5:** every signal votes; the bar (5%) is shown for information only. With only the signals over
  the bar voting, AMD's record got worse (rule n4, withdrawn).
- **The bell** has two sides, each as wide as the company's own rises and falls against its volatility. In AMD's
  test quarters the half band held the close 45% of the time and the 8-in-10 band 74%.
- **New theses are candidates** (rule n3): written after the engine's first run, they are counted and shown, and
  vote only from the first report after they were written.
- **Report ahead** (rule r2) and **expected fundamentals** (rule x1) are shown as bells and grids of stated
  assumptions; they do not vote.
- The records on the page are in-sample: the theses were written before their tests but on the company's whole
  history.
- **The report calendar** the Outlook reads is the pinned one with its nightly addendum (since 2026-12-06; before
  that a report whose 10-Q or 10-K was filed after the pin's last day, 2026-11-05 or 11-10, was unknown to it, and 55
  of 498 files stood a report behind). A report that is published while its 10-Q or 10-K is not filed yet keeps its
  row with the revenue the release printed; the theses that read the statements wait for the filing, and the page
  says so.
  - **A release the pinned calendar lists without a quarter.** A calendar pinned between a release and its 10-Q or
    10-K lists the release as a filing and holds no quarter for it, and no later night brings that release again.
    Since 2026-12-07 the addendum places it like a new release (`worker/lib/calendar-addendum.ts`). The Russell
    calendar, pinned 2026-11-24, had three: P, Driven Brands and Core & Main. The S&P calendar had none.
  - **The report's day** (rule d1, since 2026-12-07; lab `docs/report-day-d1-2026-12-07.md`). The calendar files
    date a quarter by its first 8-K with item 2.02, which for some companies is a notice weeks before the report
    (Tesla's deliveries, AbbVie's and Regeneron's research charges, the oil companies' price notes). The Outlook
    takes the first of the quarter's item 2.02 filings that prints its diluted EPS or net income in the release
    reading; without one, the first that prints any figure of the quarter; without one, the last. A filing
    accepted after the next quarter's period end is a later quarter's release (a company that files its 10-Q
    months late) and does not date the quarter.
  - Against Alpha Vantage's report dates (15,949 quarters ending 2012 or later) the rule's day is within a day in
    98.1%, and in 91.2% of the 498 quarters whose filings lie two weeks or more apart, where the first filing
    agrees in 4.8%.
  - A pre-announcement that prints the quarter's EPS or net income is the report's day by this rule. A report
    published under another item of the 8-K is dated by its 10-Q or 10-K.
  - A report not filed yet enters the calendar once the reading holds its diluted EPS or net income (of any
    period). Until then the page stays on the earlier quarter and names the filing it is waiting on.
- **Guidance** the Outlook reads is the standard g3 alone (since 2026-12-07; lab
  `docs/outlook-guidance-g3-2026-12-07.md`). Rows only the local reader holds are not used.
  - A statement counts as revenue guidance only when its measure is the company's whole revenue by name: plain
    words (revenue, sales, net, total) and the company's own name. Subscription, fee, site-rental, comparable-store
    and organic figures are other measures. On 4,553 guided quarters, revenue landed within 10% of a guide named as
    whole revenue in 94%, and of a guide named otherwise in 32%. Initials joined by an ampersand are one word of a
    name (since 2026-12-07): Coinbase's "S&S Revenue", its subscription and services revenue, is another measure,
    and "AT&T" is the company's own name.
  - A growth guide becomes a guided revenue only where no revenue figure was guided for the quarter, and on the
    base its words name: the quarter before ("sequentially") or the same quarter a year earlier (also when no base
    is named). A guide against another period, or against two bases, is not read. The page says which base a
    guided revenue stands on.
  - A company that guides only a narrower measure for the open quarter (Workday and ServiceNow subscription
    revenues, Marriott gross fee revenues, Corning core sales, Truist taxable-equivalent revenue) shows that guide
    under its own name in the page's header and in the guidance view. Nothing reads it: it is not a revenue guide.
- **Option readings** come from the option history to 2026-10-28 and after it from Schwab's archived evening chains
  (the research 50's from 2026-10-31, the rest of the S&P 500's from 2026-11-11), by one rule, c5, since 2026-12-07
  (lab `docs/outlook-options-c5-2026-12-07.md`; `docs/desk/COMPANY_OUTLOOK.md` section 24):
  - a contract nobody bids for is not a quote;
  - the skew is the put nearest a delta of -0.25 less the call nearest +0.25 of the same expiry, each within ten
    delta points of its quarter and each with a quote that pins its volatility within two points (half the spread
    over the vega). It is read this way from the history's raw quotes as from the chains; where the quotes are too
    wide there is no skew (64% of the history's 610,034 snapshots hold one in some bucket; on the evening of
    2026-12-04, 264 of the 495 chains did, 169 of them in the two buckets the skew thesis reads). The skew theses
    read the newest snapshot that holds one among those at most seven days old;
  - the at-the-money volatility (the bell's width) comes from strikes within 5% of the price;
  - the move priced for a report is the at-the-money straddle of the first expiry after it, over the close of the
    last snapshot before it; after the history's end it comes from the chain of that evening;
  - beside it the page shows the report's own part of that straddle: the straddle less the ordinary days to its
    expiry, each at the price the next expiry puts on a day. On 12,202 reports it follows the move made better
    than the straddle (rank correlation inside a company 0.097 against 0.057). No thesis reads it: the thesis on
    the priced move sets a reading with the priced move on top against a record with it at the bottom, and the
    own part's noise leaned that record the stated way in all nine companies of the trial;
  - only a session's own evening capture is a chain (section 4.2).
- **The forward record** (page Research > Forward record). Each evening's forecast is kept as made since 2026-12-02
  (`D:\research\alpha-engine\outlook\forward\<day>.jsonl`, never rewritten) and scored by rule f1, written on
  2026-12-06 before any forecast was scored (lab `docs/forward-score-f1-2026-12-06.md`):
  - a forecast is resolved at the close of the report's reaction session, on the forecast's own definition (the
    close higher than the close of the forecast's day);
  - kept out and counted: forecasts built a report behind, reports that landed by 2026-12-04 (on the desk when the
    rule was written) and weekend repeats;
  - the headline unit is a forecast a week, each company's report counting once; beside it the first forecast and
    the eve's;
  - the miss is set against a coin (0.25), the company's own base rate and 2,000 shuffles of the forecasts among
    companies; an account follows the forecast from 2026-12-07 (stock above one half, Treasury bills below, 2 basis
    points a side) against holding the same companies;
  - the figures fill in every evening and are read as a verdict only on 2027-03-01, 06-01, 09-01 and 12-01: under
    200 reports "too few to read"; "ahead forward" needs a miss below the base's and a coin's, at most 5% of the
    shuffles as good, and the account above holding. Each reading is frozen and logged as one try.
  - First score, 2026-12-06: 2,335 forecasts of 467 companies over five days; 937 repeats, 150 a report behind, 9
    before the rule; 1,239 on record, none resolved yet.

### 6.5 Where the research code lives (lab)

| Path | What |
|---|---|
| `src/prices/` | standard prices |
| `src/fundamentals/` | standard fundamentals, the refresh, n1 |
| `src/insiders/` | insider standard and refresh |
| `src/research/guidance/`, `engine/guidance-pass2.py` | guidance standard and exhibit text |
| `src/engine/release_read/` | the Claude Haiku release reader (rules v4) |
| `src/engine2/portfolio/` | the portfolio harness, survey tests, trial log, volatility-managed test |
| `src/engine2/walk/`, `src/engine2/consensus/` | pooled engine, consensus and insider studies |
| `src/engine2/rules/`, `src/engine2/text/` | Maker-191, release tone |
| `src/engine2/figures/` | forecast scripts (set-up ib2: `forecast_scripts.py`, the 36 books of outside measures `books/ib2.json`, the forward record's scorer `forward_score.py`, the record comparison `record_models.py`, the quarter-end measurement `quarter_end_rule.py`) and the indicator books ib1 |
| `src/outlook/` | Company Outlook v1 (`topics.py`, builders), `v11/`, `v2/` (analysts, grader, touch bar) |
| `docs/findings-*.md` | the findings, one document per study |

Test beds: fable1 (`D:\research\alpha-engine\engine\fable1\data`: prices, membership, entities, 2005-02 to
2026-11), the Russell panel, the n1 panel, the release calendar.

---

## 7. Working rules (summary; AGENTS.md is binding)

- Never modify `api/lib/`, `api/kimi/`, `.env`, infrastructure scripts or credential files. Never read or print
  `.env` or the Schwab token file.
- No production pushes, applies or deployments. No schema changes or data deletion in `alpha_engine` without the
  owner. `alpha_research` is Claude's to change.
- One web server on 3000, one scheduler, one instance of each collector.
- GDELT is frozen for every agent except Claude's own attempt (owner, 2026-11-25).
- English in code, UI and tests. The Russian manual is the sanctioned Russian artifact.
- Gates before a commit: `npm run check`, `npm test -- --run` (from PowerShell; with load use `--maxWorkers=6`),
  `npm run build`, `git diff --check`. Never commit while the full suite runs. Update the handoff in the same or a
  related commit. Commit source separately from generated data.
- Commit the lab before a scheduled refresh runs its code.
- Report figures, not verdicts; never claim fresh collection before the data proves it.
- Messages to the owner are short progress lines and summaries.

---

## 8. Open items

- **Owner's parked items** (`docs/TODO.md`): the low short-sale share and discretionary insider selling as engine
  inputs. Both were measured on 2026-12-06 and not carried; they stay listed until the test has run on the full
  estimates archive.
- **Waiting for the owner:** the Zacks history files (owner: "no yet"); paper trading (deferred until an edge is
  proven).
- **Not built:** as-traded standard prices for the Russell companies outside the S&P 500 (K39; their prices come
  from the weekly corrected panel and Schwab's daily bars); a nightly job for the table reader a8 (K43; run by hand,
  and the release reading f1 fills the quarters it has not read).
- **Data gaps:** news, Stocktwits, analysts' items and the buy/sell split of trading have no history before
  November 2026 (trading: March 2026). Analysts' estimates: Yahoo keeps four quarters of consensus and each night's
  answer is saved whole (S&P 500 since 2026-12-02, the Russell 1000 since 2026-12-05; 1,184 of 1,198 companies carry
  an EPS consensus). Each saved answer holds the EPS estimate as it stood 7, 30, 60 and 90 days earlier and the counts
  of analysts raising and cutting it, so a test of revisions needs no other source; it needs a season of reports after the
  archive's start, the first being January and February 2027. Its set-up is to be written then, before its run.
- **Outlook inputs:** the thesis on the move options price for a report (M2) reads a straddle that steps at the
  end of the option history: the chains hold weekly expiries, and on the nine reports both sources read their
  straddle is 0.87 of the history's. M2 takes no side in the forecast; its record after October 2026 is to be read
  with that step until a season of reports stands on the chains alone.
- **Pruned on 2026-12-06:** the Kimi bridge (its MCP server, command protocol, live executor and paused job; AGENTS.md
  section 8). The file mailbox `worker\.runs\bridge\` stays on disk as a record. Every server procedure is called by a
  page (checked the same day; `ping` is kept for health checks).

---

## 9. Glossary

| Term | Meaning |
|---|---|
| Availability, as known | the moment a value became public; tests use only values available on their decision day |
| Standard | a versioned dataset with written rules, gates and a published pointer |
| Pointer | `current.json` in a standard's root; it moves only through the gated publish step |
| Gate | a check a build must pass before it is published |
| Research 50 | the 50 companies of `research-universe-50.json`, with option chains and the oldest pipeline |
| fable1 | the S&P test bed with former members, 2005–2026 |
| Foresight ceiling | what knowing the next quarter's real figures would have paid; the yardstick |
| Owner's portfolio rule | $10M at index weights, cap 10%, quarterly, bills on cash, against SPY |
| Controls | random lists of the same shape; a result must beat 95% of them |
| Deflated Sharpe ratio | the chance a best result is real after counting all tries |
| Touch call | "reaches X before Y within N sessions"; judged against the implied-volatility race chance |
| Thesis | a written company-specific claim on the Outlook, with its reading and its record |
| Bell | the Outlook's two-sided distribution of the price after the next report |
| Release session | the session in which a report's release falls; sets the reaction window |
| Consensus pair | a consensus taken only from a source whose own reported figure equals the release's |
