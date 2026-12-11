# LLM CONTEXT — Alpha Engine (state 2026-12-04)

Compact context for an agent starting a session. Binding rules: `AGENTS.md`. Full description:
`docs/ALPHA_ENGINE_MANUAL_EN.md` (Russian: `docs/ALPHA_ENGINE_MANUAL.md`). Newest work: the last sections of
`docs/KIMI_CODE_HANDOFF.md`. This file ages: verify live state (git log, git status, the data's own dates) before
acting. Earlier editions (ALPHA-BAYES-MOE stages, iteration logs, sandbox report) are discarded: unproven logic.

## 1. Identity

- Private research desk of one owner for US equities (S&P 500, Russell 1000). Home machine only. No orders, no
  accounts, no production.
- Pipeline: collect raw public data point in time (D:) → gated standards (files on D:, some tables in
  `alpha_research`) → desk files → web desk `/desk` → pre-registered tests in the lab.
- Result to date: no public input beats holding the index after costs. Open problem: an input the market lacks on
  the decision day.
- Kimi Code ended 2026-11-30. Claude does all work. The Kimi bridge was removed 2026-12-06 (AGENTS.md 8); the file
  mailbox `worker/.runs/bridge/` is a record only.

## 2. Hard rules (short form; AGENTS.md wins)

- NEVER: modify `api/lib/`, `api/kimi/`, `.env`, infra scripts, credential files; read/print `.env` or
  `D:/research/alpha-engine/schwab/token.json`; push to production (owner 2026-11-13; `OPERATIONAL_PUSH` stays
  unset); `db:push --force`; drop/alter `alpha_engine` tables; insert >500 rows a batch; run a second web server,
  scheduler or collector copy; send GDELT requests (exception: Claude's own attempt); use `ANTHROPIC_API_KEY` or
  `ant auth login` (Claude API = `ANTHROPIC_RESEARCH_API_KEY` only); Schwab orders/accounts/positions.
- MAY (Claude): create/alter/drop tables and write rows in `alpha_research` (≤500 rows a batch); run existing
  collectors/builders; fix bugs, add tests, commit and fast-forward push `main` after gates.
- Gates: `npm run check`; `npm test -- --run` (PowerShell only; under load `npx vitest run --maxWorkers=6`);
  `npm run build`; `git diff --check`. Never commit while the full suite runs. Update the handoff in the same or a
  related commit. Commit attribution line from the session's system reminder.
- Owner's standing rules: v1 of the Outlook stays fully alive; test on the company first; describe a test's set-up
  before running it (pre-registered header, committed first); report figures, not verdicts; commit the lab before
  a run; primary sources going forward; a failing item gets 2 retries then a to-do file and is skipped; no owner
  details to outside services; never raise licensing; English in code/UI/tests; messages to the owner are short
  progress lines and summaries.
- Ask the owner before: production anything, `alpha_engine` schema/data deletion, storage migration, credentials,
  new external services or plugins, GPU lanes or long extractions, promoting a model, history rewrites.

## 3. Machine

| Item | Fact |
|---|---|
| OS | Windows 10; shells: PowerShell (vitest), Git Bash (`/tmp` ≠ `C:/tmp`; use drive paths inside scripts) |
| C: | small SSD: code, MySQL, `worker/.runs/`; keep long-job outputs/logs/temp on D: |
| D: | external archive `D:\research\alpha-engine\...`; may disconnect → AGENTS.md 3.1 (stop, keep partial state, verify remount, resume checkpoints) |
| Web server | `node dist/boot.js`, port 3000, started by `wscript worker\home-server-hidden.vbs`; restart = kill it and its cmd parent, rerun the .vbs |
| Scheduler | task `AlphaEngine-Operations-Scheduler` → `worker/operations-scheduler.mts`; lock `worker/.runs/operations-scheduler.lock`; 15-min watchdog |
| MySQL | service; `alpha_engine` (app; research has SELECT only; the app itself connects as root) and `alpha_research` (`RESEARCH_DATABASE_URL`) |
| Ollama | `gemma4:12b` news reader, `num_ctx` 32768; guidance refresh starts/stops Ollama itself |
| Remote | Tailscale Serve, tailnet only: `https://alpha-desk.tail4e6355.ts.net` |
| Security | `api/services/perimeter.ts` (local sockets; client IP = LAST X-Forwarded-For), login guard, sessions table (`authenticateSession`), TOTP, `worker/.runs/security-events.jsonl`; sign-up closed |
| Claude's desk login | user `claude` (id 14, admin); `worker/.runs/local-admin/browse.mts`, `element.mts` sign in for real and screenshot; password never in files or memory |

## 4. Repositories and stack

- Main `C:\dev\alpha-engine` (GitHub `main`): `api/` (Hono + tRPC 11, Drizzle/MySQL), `src/desk/` (React 19, Vite 7,
  Tailwind, three.js), `contracts/`, `worker/` (collectors, scheduler, builders), `scripts/`, `docs/`.
- Lab `C:\dev\alpha-engine-lab` (local Git, no remote): standards' builders, tests, engines, `docs/findings-*.md`.
  Python runs with `python -I`; lab scripts add their own folder to `sys.path`.
- Desk reads files, not live queries: snapshot (`desk-snapshot`, `desk-snapshot-live`), company files
  (`scripts/build-desk-company.mts` → `worker/.runs/desk-company/`), news, outlook, flows files.
- Index lists are filters, never boundaries (owner, 2026-12-05 and 2026-12-08). The snapshot holds every company
  (`companies` + `others`, 1,201); each carries `indexes` (`sp500` from external_cache idx-sp500, `r1000` from the
  newest quarter of the iShares Russell 1000 N-PORT membership on D:), with breadth and sectors per filter in
  `views`. Pages read `deskCompanies(snapshot, filter)` / `useIndexFilter()` (`src/desk/data.ts`, URL `?index=`,
  localStorage `alpha-desk-index`, default `all`); never test registry absence or `others` for Russell membership.
- Access levels: `ctx.user.role === "admin"` (owner, claude) → everything; `ctx.reviewerAccess?.acceptedAt` (NDA
  reviewers) → research products (news readings, briefs, option fields, consensus); signed-in → the rest.
  `adminQuery` for Outlook, Engine, Operations, Admin.

## 5. Desk routes (`src/desk/DeskApp.tsx`)

`/desk` Today · `markets` · `screener` · `news` · `company/:ticker` · `company/:ticker/outlook` (owner) · `research`
(signal ledger, `src/desk/evidence.ts`) · `research/earnings` · `research/guidance` · `research/volatility` ·
`research/macro` · `research/ownership` · `research/library` (+ `/methods`, `/volatility-handbook`, `/factors`) ·
`research/release-reading` (owner; figures vs 10-Q/10-K, g3 rows by reader; files `engine/release-read/desk/current.json`) · `flows` ·
`engine` (owner) · `watchlist` · `portfolio` · `operations` (owner) · `messages` · `security` · `admin` (owner; manuals). Page
notes: `src/desk/devnotes-data.ts`. Manuals bundled by `npx tsx scripts/gen-manuals-content.mts` →
`api/services/manuals-content.ts`.

## 6. Standards and data (pointer = `current.json`; moves only through gated publish)

| Name | Version / state | Location | Refresh (Pacific) |
|---|---|---|---|
| Prices as traded, S&P | p1 (Tiingo to 2024-04 + Schwab line a×S+b, Stooq-decided events; dividends fixed p1.20261124) | `prices/std/`, `alpha_research.std_prices` | Sun 02:00 |
| Fundamentals S&P | v3.3 since 2026-12-01 | `fundamentals/standard/current.json` (research DB keeps v3.1) | 03:12 |
| Fundamentals Russell ex-S&P | r1-v3.3 | `fundamentals/standard-r1000/current.json` | 04:12 |
| Normalized fundamentals | n1, PIT TTM, 39 codes, month ends 2009-01..2026-10, today's 500 | `fundamentals/normalized/n1/panel.parquet` | by hand |
| Insiders | i1.1, Forms 3/4/5 since 2006 | `insiders/std/current.json`, `insiders/r1000/current.json`, `std_insider_*` | S&P Mon–Sat 03:35, Russell 04:00, DB load Sun 04:10 |
| Guidance | g3 (owner 2026-12-05: one set, index = filter): Haiku `full-1`+`live` base joined with the local GPU reading; rows carry `readers`; confirmed 108,547, Haiku-only 122,235 (kept), local-only 69,443 (flag `local_only`, out of view), 532,252 statements of 87,979 releases (build `20261207T224324Z`; the nightly queue takes every filing of the pinned S&P calendar no run holds, a filing read again replaces its statements in the build's regression: `docs/desk/COMPANY_OUTLOOK.md` section 22); desk reads it (company scope) and compares two releases on one share basis and by the earlier figures the release itself names (`worker/lib/guidance-earlier.ts`, since 2026-12-07); per-share figures written in cents are divided by 100 in the standard (flag `cents`); compact period labels (Q4FY27, FY’26, 1Q06E, 2H07) are put in the parser's spelling before they are read and several two-digit fiscal years in a text are several periods (since 2026-12-07, `docs/engine/STANDARD_GUIDANCE.md` section 2); a period text that is a date alone takes its kind from the release table the date heads ("Fourth Quarter Outlook" over "December 31, 2026"; lab `period_heading.py`, since 2026-12-11, `headings.jsonl` in the build: Entegris's quarter outlooks had been read as years); the refresh's regression counts a row that became a reader of another row as merged, not lost, and a view row that became a duplicate of another row of its release as duplicated (`duplicatedStatements`, since 2026-12-11) (section 6 there); g1.2 (`guidance/std`, 02:25) still runs as the local reader's feed | `guidance/g3/current.json` | submit 03:20, build 05:15 |
| Reported figures | f1: per company-quarter release figure (+acceptance) and 10-Q/10-K first/latest + PIT `known`; 87,592 quarters, 1,380 companies; rev 95.3% / EPS 98.0% / NI 96.5% confirmed (build `20261207T224810Z`) | `engine/release-read/figures-merged/current.json` | with g3 |
| 13F | k16.5 tables (`std_13f_*`); k16.14 files to Sept 2026, history from mid-2013, 416 filers (~86% of 13F value), fund families, S&P and Russell companies with share of stock (other listed classes and older CUSIPs counted; the listed classes' balance-sheet count where a class is unlisted; weighted-average basic shares where no usable or a one-class cover count; desk) | D: | by hand |
| Release calendar | p1, PINNED (never rerun; leave `worker/lib/edgar.ts` alone, new listing code in `edgar-listing.ts`) | `engine/events/filings-*.jsonl` | addendum nightly 02:50; since 2026-12-07 it also places a release the pin lists without a quarter (Russell pin 2026-11-24: P, DRVN, CNM) |
| Russell panel | `20261207T015204Z` (2026-12-06), 1990..2026-12-04, TRC/TRO/close/volume/chain | `engine/r1000-panel/current.json` | Sun 06:30 |
| Share reactions to rates, oil, dollar, credit | m1, a description and not a signal: per company OLS of the daily total return on SPY and the day's change of DGS10, DCOILWTICO, DTWEXBGS (with the next session's: noon rate) and BAMLH0A0HYM2, Newey-West 2 lags, last 756 sessions; 1,181 companies; since 2026-12-07 also `marketOwn` (SPY on the four series alone, the same window without the spread, the three years before) and per company `whole` (the same regression without the market term: the share's whole move); lab `src/research/macro/macro_reaction.py` | `macro/reactions/current.json`; desk file `worker/.runs/desk-company/macro-reactions.json` (Macro page, company Risk card) | after the Sunday panel (`macro-reactions-weekly`) |
| Red flags and quality profile | qf1, a description beside its own tests: five warning signs (Beneish M > −1.78 with all eight indices; highest tenth by growth in net operating assets, net share issuance, asset growth, 252-session volatility) and five quality readings ranked inside the sector (cash-based operating profitability, issuance, NOA growth, EBITDA/EV, volatility) with their mean; every registry company read at the panel's last session and on the tests' quarterly days since 2019-11 (1,159 read, 793 scored; financials and real estate get issuance and volatility only); lab `src/engine2/portfolio/company_profile.py` on `measures.py`; tests a1 (`avoid_filters.py`) and q1 (`quality_tilt.py`) run by hand | `engine/profile/current.json`, test files `engine/portfolio/{avoid-a1,quality-q1}*.json`; desk file `worker/.runs/desk-company/company-profile.json` (company page) | nightly after the Russell fundamentals refresh (`company-profile-daily`) |
| Business economics | measurement, no test and no vote: per fiscal year and for the last four quarters, ROE = net margin × asset turnover × leverage (CFA ratio set, average balances); return on invested capital = operating income × (1 − the year's own tax rate) over equity + debt − cash, current investments and long-term marketable securities at the START of the year (Damodaran 2007), also without goodwill and intangibles (Mauboussin-Callahan 2014) and before tax = margin × turnover (Nissim-Penman 2001); three-year incremental return; reinvestment rate and the growth it supports (Damodaran); cash conversion (free cash flow / net income); owner earnings with all capital spending subtracted (a floor; Buffett 1986); days of inventory, receivables, payables (trade payables tags only) and the cycle. Operating income = the filed line, else the standard's pre-tax income + interest. No figure from a missing line: no debt figure → no capital (922 companies outside finance at the latest period, 8 December 2026: ROIC 621, before tax 823; 17 without a whole debt figure, 52 without pre-tax income, 48 without operating income). Financial companies left out (`isFinancialCompany` in `src/desk/economics.ts`: the Financials and Real Estate sectors but for four industries that sell a service for a fee: transaction and payment processing, financial exchanges and data, insurance brokers, real estate services; those 35 companies are read since 2026-12-08, our reading of Damodaran's "Valuing Financial Service Firms" (2009), said on the card; a company of the two sectors with no industry on record stays out; lab rule qf1 still goes by the sector) | none: computed in the page by `src/desk/economics.ts` from the desk statements file (`desk.companyStatements`); definitions verified in `strategy-research/research_notes/Evidence based investing strategies/gaps_business_economics_definitions.md` | with the statements file (nightly desk build) |
| What the price assumes | description, no test and no vote: Rappaport-Mauboussin price-implied expectations on the company's own statements. Steady-state value = the last four quarters' operating profit × (1 − tax rate) / cost of capital + cash and securities above 2% of sales − debt, as a share of the market value (also at the median margin of the record's years); market-implied forecast period = the years the record's drivers must hold, the profit level for ever after (plain perpetuity), read between whole years, at most 25; the sales growth needed over 5 and 10 years. Drivers from the longest record of 5 down to 3 years whose lines are all there: compound sales growth, the last four quarters' margin, the pooled book tax rate (else the last year's, else 21%), (capital spending + acquisitions less disposals − depreciation and amortization) and the rise in working capital for each dollar of added sales. Cost of capital = 10-year Treasury (DGS10) + a premium of 4, 5 and 6% for the equity (beta 1 for every company: the desk's beta is tested one year ahead only, and is negative for 75 of 1,186), own interest over average debt (else the Treasury yield) after tax for the debt, market-value weights. The Base Rate Book's sales-growth classes for scale. 922 companies outside finance on 8 December 2026: the split for 861, the years and growth for 527 (a number of years for 233, median 9.6; none needed 34; over 25 years 165; never 95). Financial companies left out, as for the business economics | none: computed in the page by `src/desk/priced-in.ts` and `src/desk/priced-in-math.ts` (the test repeats the authors' Domino's case) from `desk.companyStatements`, the snapshot's market value and `dashboard.macro`; definitions verified in `strategy-research/research_notes/Evidence based investing strategies/gaps_price_implied_expectations_definitions.md` | with the statements file (nightly desk build) |
| Investors' rule sets | description, no test and no vote: seven published sets on the company's own statements, each line with the source's rule, the company's figure and a verdict only where the source gives a number; each set with the record of its rule. A year = four quarters ending at the last reported quarter and the same quarters of earlier years, as first reported; earnings = diluted EPS on today's share basis (net income where no per-share figure at both ends); growth rate = compound earnings growth over 5 years (else 4 or 3). Graham (enterprising list, The Intelligent Investor ch. 15): P/E under 10, current ratio ≥ 1.5, debt ≤ 110% of net current assets, no deficit in 5 years, a dividend, earnings above 5 years before, price under 120% of net tangible assets. Lynch: P/E ÷ growth (≤ 0.5 passes, ≥ 2 fails), (growth + yield) ÷ P/E (≥ 2 passes, under 1 fails), growth 20–25%, net cash a share, debt to equity, buyback. Greenblatt: EBIT ÷ enterprise value and EBIT ÷ (net working capital + net PP&E) ranked among the companies we hold outside Financials, Real Estate and Utilities, ranks added, the best 30 pass. Piotroski: the nine F-score signals of the 2000 paper (equity issue read as no rise in shares outstanding). Fundsmith: ROCE (operating income ÷ (total assets − current liabilities)), gross margin, operating margin, cash conversion and interest cover against the fund's portfolio and the S&P 500 outside finance as the 2025 letter prints them. Dorsey: the ten-minute test (one number: ROE above 10%). Fisher: the fifteen points as a checklist, four lines read. Records: AAII's screens 2011–2025 price-only (Graham 7.3%, Lynch 2.2%, magic formula 1.3%, Piotroski 0.7%, Fisher 2.6% a year; S&P 500 price index 12.1%), the authors' own figures, later replications, Fundsmith 13.6% against 13.1% since November 2011 and behind the index each year 2021–2025. 8 December 2026: the card for 1,149 of 1,201 companies; magic formula ranks 697; all nine F signals for 591; no company passes all seven of Graham's conditions | none: computed in the page by `src/desk/rule-sets.ts` and `src/desk/magic-formula.ts` from `desk.companyStatements`, `desk.screen` (fields `ebit`, `currentAssets`, `currentLiabilities`, `netFixedAssets`, `shortInvestments` since 2026-12-08) and the snapshot's market values; rules verified in `strategy-research/research_notes/Evidence based investing strategies/gaps_investor_book_rules.md`, `practitioner_stock_screens.md`, `accounting_quality_scores.md`, `great_investors_processes.md` | with the statements and Screener files (nightly desk build) |
| Sector sets: bank measures | s1, measurement, no test and no vote: the Federal Reserve's holding-company ratio set (BHCPR; the FFIEC's UBPR and the FDIC's QBP define the same lines) per fiscal year and for the last four quarters: net interest income, noninterest income and expense, provision and net income over average assets; return on equity; efficiency = noninterest expense / (net interest + noninterest income); net loss rate = (charge-offs − recoveries) / average loans; earnings coverage = (pre-tax income + provision) / net losses; allowance, nonaccrual and noncurrent loans over loans; net loans over deposits and assets; price to book (market value / shareholders' equity) beside the return on equity. Figures from SEC companyfacts by chains of us-gaap elements (`worker/lib/sector-facts.ts`): 10-K and 10-Q filings only (an 8-K can carry another company's statements); a period is read from its first report (the earliest filing of its net income, or of total assets for a balance date; a figure counts when filed within 30 days of it; a later comparative is not read, because a later report may re-base the history); last four quarters = year + year to date − the same span a year earlier from one element; averages = the mean of the balance sheets filed in the period (the FDIC's method); in an `agree` chain two elements more than 2% apart give no figure (`apart`); provision = the filed line or net interest income − net interest income after the provision, none where the two stand more than 2% apart; loans before the allowance = the balance sheet's net loans + the allowance. Members: industries Diversified Banks, Regional Banks, Banks - Regional, plus every other Financials company that files net interest income and noninterest expense and whose deposits are at least half its assets at the last fiscal year-end (`isDepositFunded`). 2026-12-08: 47 companies (36 + 11; NU files IFRS, OZK has no facts file); total assets and equity agree with the standard fundamentals in all 492 and 467 periods compared, net income in 417 of 419; at the latest period ROE 44, efficiency 45, provision 37, net loss rate 29, nonaccrual 29. Regulatory capital (rule rc1, `worker/lib/fry9c.ts`, since 2026-12-09): the holding company's own FR Y-9C ratios at each period's end (CET1, tier 1, total capital, tier 1 leverage under the standardized approach; CET1 under the advanced approaches and the supplementary leverage ratio where reported), quarterly 2013-03..2026-09, from the Fed's bulk files on D: `research/alpha-engine/fry9c/` (Chicago Fed CSV to 2020-12, checked against its download manifest; NIC ZIPs from 2021-03, downloaded by hand: ffiec.gov refuses scripts, never work around it; the NIC copy carries later amendments: in 2021-03 1,971 financial items of 99 of 415 filers differ); a filer is linked by tax number (RSSD6191 = the SEC submissions' `ein`, cached in `fry9c/sec-ein.json`) in any quarter, else by legal name (present and former SEC names), then every report of that RSSD is read; a link holds when the median total-assets gap against the company's own balance sheets is ≤ 0.5%, and a single quarter more than 2% apart is not read (First Hawaiian 2014-15: the BancWest perimeter). 2026-12-09: 54 filers linked, 44 of the 47 bank-set companies (none for Bread Financial and Sallie Mae, parents of industrial banks, and TFS Financial, whose mutual holding company files); JPMorgan's 2024 and 2025 ratios equal its 10-K's to the tenth of a point. Not read: the margin on earning assets. No insurer or real estate trust set (a combined ratio and funds from operations are not plain facts) | `worker/.runs/desk-company/sector-sets.json` and `worker/.runs/desk-company/bank-capital.json` (`scripts/build-desk-bank-capital.mts`; both joined in `desk.companySectorSet`; the page forms the lines by `src/desk/sector-sets.ts`); sources in `strategy-research/research_notes/Evidence based investing strategies/gaps_sector_bank_ratios.md`, `gaps_sector_financial_firms.md`, `gaps_sector_insurers_reits.md` | nightly after the Russell companyfacts fetch (`desk-sector-sets`, then `desk-bank-capital`); a new FR Y-9C quarter is downloaded by hand into `fry9c/nic` |
| Bonds view | bd1, a description and not a signal (owner 2026-12-09, step 1 of the bond plan; the government finances panel, step 3, is part of it): the Treasury constant-maturity curve 1M..30Y on its newest day with all eleven yields and on the newest such days a month and a year before (none if no complete day within ten days of the target); 10Y−2Y and 10Y−3M slopes with the share of days below zero since 2000 and the current run; TIPS yields, breakevens (FRED's T5YIE/T10YIE, the 30-year as DGS30 − DFII30 on shared days) and the 5y5y forward; the 30-year mortgage rate less the 10-year's average over the seven days ending on the survey's date; Moody's seasoned Aaa/Baa less the 10-year since 2000; ICE BofA IG/HY OAS and effective yields by rating (FRED holds ICE from 2023-12-11 only); the federal deficit over twelve months (sum of the Monthly Treasury Statement's months, only where all twelve are held), fiscal-year deficit and interest outlays, debt and debt held by the public over GDP, NIPA interest payments ÷ defense spending; a daily measure keeps each week's last value as history and is ranked against its own days since its first period; every figure is FRED's current value of its period (macroPeriods), so the view is today's picture, not a point-in-time record. A calculator (`src/desk/bond-math.ts`): price, yield to maturity (bisection), current yield, Macaulay and modified duration, convexity, exact repricing for ±0.5/1/2 points, annual or semiannual coupons. 2026-12-09 first build: curve 2026-12-07 (10Y 5.01%, 2Y 4.79%), 10Y−2Y +0.18 at or above zero since 2024-09-06, 10Y TIPS 2.88% (above 99% of days since 2003), HY OAS 3.63, Baa−10Y 1.56 (above 4% of days since 2000), twelve-month deficit $2,112 bn to October 2026, debt 121% of GDP (Q2 2026), interest 1.08× defense (Q3 2026) | `worker/.runs/desk-company/bonds.json` (`scripts/build-desk-bonds.mts`, `worker/lib/desk-bonds.ts`, contract `contracts/desk-bonds.ts`; read by `desk.bonds`, page `/desk/bonds`); 33 FRED series in their own group `bonds` (`BOND_SERIES`, manifest `manifest-fred-bonds.json`) beside `all` and `sector` | daily: `macro-fred-bonds` 05:45, then `desk-bonds` after the three FRED refreshes |
| Treasury auctions | ta1, a description and not a signal (owner 2026-12-09, step 4 of the bond plan, Fiscal Data approved as a new source): both tables of the Fiscal Data API's "Treasury Securities Auctions Data" read whole each weekday (`auctions_query` 1979..mid-October 2026, kept "until spring 2027"; `treasury_securities_auctions_v2` from 2025-12-29; page[size]=10000; every value a string, "null" included) and merged into one archive keyed by CUSIP|issue date, the newer table's row read where both hold a security (all 347 shared auctions agreed on every field); `high` is the yield (notes, bonds, TIPS), the discount rate (bills, with the investment rate) or the discount margin (FRNs); results = a high (bid-to-cover only from 2000, the bidder split from 2008); the tables' record_date is the issue date, so each record keeps the time the archive first saw it and its results: the first capture (2026-12-10, 11,219 auctions, 11,215 with results) is the backfill, read from the second weekday after each auction, later results from the day after they were first seen (`resultsReadableOn`); raw tables gzipped per capture only when their SHA-256 changes. The bonds view's card: the latest auction of eighteen regular series (bills by the term auctioned, everything else by original term so reopenings sit with their series; CMBs and Treasury's small-value test auctions, offerings under $1 bn (twelve of $25 million, 2016-2025, seven of them CMBs, each announced and held the same day with only dealers bidding), in none) against the series' auction before (high) and the average of the six before (bid-to-cover, indirect and dealers' shares of the competitive award), the picked series' last eight auctions and its history since 2000, the auctions announced and not yet held. First build 2026-12-10: 10-year reopening 2026-12-08 4.977%, bid-to-cover 2.64 (six before 2.61), indirect 73.4%, dealers 4.0%; 30-year 2026-11-12 5.441%, 2.36 | archive `D:/research/alpha-engine/treasury/auctions/` (`worker/treasury-auctions-fetch.mts`, `worker/lib/treasury-auctions.ts`); desk file `worker/.runs/desk-company/auctions.json` (`scripts/build-desk-auctions.mts`, `worker/lib/desk-auctions.ts`, contract `contracts/desk-auctions.ts`; read by `desk.auctions`, Bonds page card) | weekdays: `treasury-auctions` 17:20, then `desk-auctions` |
| Debt and refinancing | rf1 with its maturity tables widened by rf2, rf3 and rf4 the same day, a description and not a signal (owner 2026-12-09, step 2 of the bond plan): the maturity table of the latest 10-K from companyfacts (LongTermDebtMaturitiesRepaymentsOfPrincipal… six years, else its rolling variant, else LongTermDebtAndCapitalLeaseObligations…; 10-K/10-KT only, each date from its first filing; only a table dated at the latest 10-K balance sheet counts; an untagged year stays null); rf2: where companyfacts hold none at that date, the latest 10-K's own XBRL instance (companyfacts keep only facts without dimensions, and many 10-Ks tag the table on one, GILD on LongtermDebtTypeAxis; job `debt-filings`, `worker/debt-filings-fetch.mts`, cache D:/research/alpha-engine/debt/filings, `worker/lib/debt-filing-facts.ts`): a table without dimensions is taken whole, else the facts on one dimension grouped by axis with the axis's members summed, an axis taken only when the debt at that date is known (the filing's own totals, else the Screener's last quarter) and its total is 0.5 to 1.15 times it, the largest such total winning; facts on two or more dimensions are not read; the card names the part (GILD: senior notes, $24.00 bn of $24.94 bn); rate paid = interest expense of the Screener's four quarters ÷ the last quarter's debt; coverage = operating income (else pre-tax + interest) ÷ interest expense; Damodaran's synthetic rating, January 2026 (`DEBT_RATING_BANDS` in `contracts/desk-company.ts`, large table at market value ≥ $5 bn), not formed for Financials (his financial table needs long-term interest only) or Real Estate (EBIT is after property depreciation: Ventas would read C); the letter grade's ICE BofA effective yield from the bonds file; refinancing = (year 1 + year 2) × (yield − rate paid), with its share of operating income, not formed where the rate paid is above the yield (interest holds finance leases, fees or deposits, or the market rates the company lower: MSFT's interest is mostly finance-lease interest); a complete table more than 25% from today's debt (a partial one only above) and finance-lease interest ≥ 5% of interest expense are flagged; rf3 (the same night): where the filing tags no table but tags its notes one by one on DebtInstrumentAxis, each note's amount at the balance sheet date (DebtInstrumentCarryingAmount, else LongTermDebt, SeniorNotes, SeniorLongTermNotes or UnsecuredDebt, else noncurrent + current, else the face amount last, because companies keep tagging the face of redeemed notes: OKE's 5.85% notes due 2026, face $0.6 bn, carrying 0) goes to the year of its DebtInstrumentMaturityDate (context with that axis only), else of the span its member name gives (DueYYYY, DueFiscalYYYY, DueMonth[day]YYYY, (Notes|Debentures|Bonds)YYYY at the end, years and days spelled out in words: BLK's …NotesDueTwoThousandTwentySeven), only when the whole span lies in one year of the table; a note tagged under two members, one naming its month (BLK's 4.60% notes due July 2027), counts once with the amount of the other; taken when the notes placed hold 0.5 to 1.05 times the debt, a year no note falls in reading zero; a company that has filed no 10-K of its own reads the 10-K of the registrant it took over (the standard fundamentals' mergedInto, `standardPredecessors` in `worker/lib/published-standard.ts`; XOM from CIK 34088); rf4 (the same night, owner: "yes, run all 359 and add rule rf4"): where the filing tags neither, Claude Haiku 5.5 reads the debt text blocks of the stored 10-K instance (lab `src/debt_read/read.py`, Batch API, key ANTHROPIC_RESEARCH_API_KEY, every request under 100K prompt tokens by the owner's rule: texts cut at 90,000 characters, largest prompt 23,099 tokens) and answers with the printed schedule, else the notes with maturity and amount, each with a verbatim quote; code takes a row only when its quote stands in the text, its amount in its quote (a dash or "zero" for 0, "$1.5 billion" at the table's scale), a note's amount in the first columns after its name or every note summing to the printed total, a schedule's amounts as a run of one row's cells under a header of its periods, and a note's maturity printed (in its quote or name, a statement "matures on/due/expires/terminates …" of that day or month, that day or month within 150 characters before or 350 after the note's name, a bare year only in such a statement near the name; a year alone in a fiscal year not ending in December is placed by the one month the text states for it near the name, the note's coupon counting as a piece of its name; a year that begins on or before the balance sheet date counts from the day after it, as an outstanding note matures later); any misread row refuses the company, a note whose maturity does not settle its year is left out, a year below zero refuses, and the table is taken at 0.9 to 1.10 times the debt at the balance sheet date, either the filing's own totals (with the undimensioned face amount) or the standard fundamentals' debt at that date from the desk's statements files (the desk's last quarter only where neither is known: AKAM's $7.57B there against $4.11B at its 10-K); where the notes print no scale and the model read the figures as dollars (the "(in thousands)" stands over the statements), the one scale, a thousandfold apart, at which the table holds that debt (MTD, WWD and 7 more); published to D:/research/alpha-engine/debt/footnote-read/published.json keyed by CIK, refusals with their reason in words; the build uses a reading only for the accession it was read from and checks the cover again (`worker/lib/debt-text-read.ts`); a company with debt 0 at its last quarter and no table shows one line, "No debt at …". First build 2026-12-09: 1,201 companies, 705 tables (95 apart), 555 ratings, 321 refinancing figures; with rf2 the same evening: 750 tables (45 from the 455 filings read; 383 companies tag none in either place, 27 only parts that do not fit the debt; 102 apart), 335 refinancing figures; with rf3 the same night: 777 tables (706 companyfacts, 45 filing tables, 26 from notes: BLK, LLY, OKE, TMUS, LMT, TXN …; XOM from its predecessor; 217 leave a year untagged; 105 apart), 359 companies tag none (133 of them owe $1 bn or more and print the schedule only as text), 25 only parts, 39 no 10-K balance sheet under US GAAP, 100 no-debt lines, 347 refinancing figures; with rf4 (round full-1: 262 companies sampled, 250 with debt text, $0.17 at batch prices): 899 tables, then 932 once the cover was set against the debt at the 10-K's own date (155 from text, 137 of them notes and 18 schedules, 39 set against the standard's debt and 9 scaled; 95 readings refused: 38 with a misread row, 29 placing no amount, 21 outside the cover (6 hold notes given only a year in a fiscal year not ending in December, the month printed nowhere: NVDA, AMAT, SWKS, KSS, DKS, CIEN; 5 schedules of a part of the debt: KMX, LAD, XYZ, STRL, CRBG; 6 leave out an instrument read without a maturity or over a span of years: INGM, KBR, VNOM, RJF, CG, TSCO; TEM and PHM list notes short of their debt (PHM $1.59 bn against $2.16 bn since the standard holds its debt, 2026-12-10; a refusal names the debt measure nearest the reading); 2 run above it: BYND, WULF), 6 debt unknown, 1 a negative year; 12 have no debt text), 415 refinancing figures, 148 apart (MetLife's table against its debt of $21.9 bn, known since 2026-12-10); a sample of 13 taken readings checked by hand against the texts, all right, and 7 planted misreads all refused; AT&T 2026 $8.65 bn + 2027 $8.95 bn, rate paid 4.68%, coverage 3.16 → A−, A yield 5.78%, +$194 M a year (0.8% of operating income) | `worker/.runs/desk-company/debt-refinancing.json` (`scripts/build-desk-debt.mts`, `worker/lib/debt-maturities.ts`, `worker/lib/debt-filing-facts.ts`, `worker/lib/debt-text-read.ts`, `worker/lib/debt-refinancing.ts`, `worker/lib/published-standard.ts`; read by `desk.companyDebt` (company page card after Business economics) and `desk.debtSummary` (Screener analysis columns Est. rating and Refinancing; Portfolio card Estimated credit and holdings column)) | daily: `desk-debt` after `desk-bonds`, `desk-company-statements`, `desk-company-r1000` and `debt-filings` (fetches each held company's latest 10-K instance once per accession) |
| Screener analysis and reference screens | r1 (fixed 2026-12-08, `docs/engine/REFERENCE_SCREENS.md`), description, never a test: `scripts/build-desk-analysis.mts` reads every company we hold by the cards' own modules (`src/desk/analysis-screen.ts`) at the snapshot's session and forms seven screens (`src/desk/reference-screens.ts`: magic 30 best places, acquirers 30 lowest EV/EBIT, piotroski 8–9 of 9 in the highest book-to-market fifth, graham 7 of 7, lynch P/E ≤ half the growth rate, buffett three rules stacked, avoid ≥ 2 of 4 statement signs). Log: one line a session, only from official closes (no `live` in the snapshot), only within 12 h of 21:00 UTC of the session's day, first line stands, never rewritten (`worker/lib/reference-screen-log.ts`). Record recomputed whole from the log: formed at the first logged close and at each month's last, equal weight, close as traded × shares from splits and distributions + cash dividends by ex-date, beside every company at equal and market-value weight; `jumps` = moves beyond −45%/+80% with no split or distribution on record (`worker/lib/reference-screen-record.ts`). Distribution mark: `DeskScreenCompany.distributed` when distributions dated after the first of the last four quarters adjust the price by ≥ 1.1 (`DESK_DISTRIBUTION_FACTOR`); then nothing sets the price against the four quarters (P/E, Graham's and Lynch's price lines, Greenblatt, what the price assumes) nor against a balance sheet older than the day (`src/desk/distributed.ts`); 6 companies on 2026-12-08; Honeywell's 2026-06-29 event is not carried as a distribution and a split in the price record (open) | `worker/.runs/desk-company/analysis.json` (`desk.analysis`, Screener `?view=analysis`, `?ref=<key>`); log `screens/reference-r1.jsonl` | `desk-analysis` after the evening desk snapshot (writes the line); `desk-analysis-statements` (`--no-log`) after the morning's company files and profiles |
| Method library | description only (strategy plan stage 3 part C, 2026-12-08): `/desk/research/library/methods` lists every method the company cards and the reference screens run (16 groups, 139 entries). Entries are derived, never restated: `src/desk/method-library.ts` runs the card modules (`economics.ts`, `quality.ts`, `rule-sets.ts`, `company-profile.ts`, `reference-screens.ts`; `sector-sets.ts` over a company with no facts) over a statements file with no figures (`SKELETON`) and takes their rows, rules and lines; `method-library.test.tsx` holds them equal to what the modules give a company with figures. Written there by hand only: each group's sentences, the source links (each read in the research of 2026-12-08) and the five entries of "What the price assumes" (`priced-in.ts` keeps its definitions in its header). The red flags' levels and the results of tests a1 and q1 come from the profile file through `desk.profileTests` (`profileFileTests`), in the sentences the cards use (`flagsTestNote`, `tiltTestNote` in `src/desk/company-profile.ts`). Ctrl K finds the groups and lines (`libraryEntries`; the module loads when the palette opens). The Factor wiki stays its own page; the library lists its entries last | none of its own (`worker/.runs/desk-company/company-profile.json` for the levels and tests) | none |
| Portfolio page | description, no test and no vote (strategy plan stage 5, 2026-12-08): `/desk/portfolio` reads any list as one portfolio: the reader's holdings (`list=held`, the default when the account has a lot), the watchlist, a typed list (kept in the browser under `alpha-desk-portfolio`), an index list or a reference screen's members (`list=held|watch|typed|all|sp500|r1000|ref-<screen>`), weighed by the owner's rule (`weights=capped`: size, cap 10% as `cap_weights` in the lab's harness.py, the rest of a short list in cash), `size`, `equal` or the reader's own amounts (`typed`: the holdings' value, labelled "As held", or the typed amounts), beside the desk-wide index filter at the owner's rule. Holdings (owner's decision 2026-12-09, DDL 035 `db/ddl/035_portfolio_holdings.sql`, applied locally by `scripts/apply-ddl-035.mts`): table `portfolio_holdings` in the app database, one row a lot (`userId`, `cik`, `ticker`, `account`, `shares` DECIMAL(20,6) as the broker shows them on `sharesOn`, a New York date set by the server, `costTotal` DECIMAL(20,2), `acquiredOn`, `note`, `removedAt`: a removed lot keeps its row). `api/services/portfolio-holdings.ts`: `checkHolding` (shares above zero to six decimals, cost to cents, a day bought not after today), `lotActions` (the company's actions file `actions/<cik>.json`: splits after `sharesOn` multiply the shares, a split on that day is taken as typed on the new basis; distributions after it are named; the last year's dividends a share of today); procedures `desk.holdings` (the effective user's lots, view-as included), `desk.holdingAdd` / `holdingUpdate` / `holdingRemove` (the signed-in account only, refused in view-as mode; reviewers' writes are refused by the middleware; a changed share count or company moves `sharesOn` to today; at most 1,000 open lots). Page: `src/desk/holdings.ts` (pure: `readLots` value = shares of today × the snapshot's close, gain over the cost, `longTermFrom` = the day after the first anniversary, IRS Publication 544; `heldValues` the weights' amounts; `holdingTotals`; `lotFromForm`) and the card `src/desk/pages/PortfolioHoldings.tsx`; tests `holdings.test.tsx`, `PortfolioHeld.test.tsx`, `api/services/portfolio-holdings.test.ts`. `src/desk/portfolio.ts` (pure): `capWeights`, `weigh`, `parseHoldings`, `concentration` (effective number = 1 / sum of squared weights of the invested part), `sectorSplit`, `activeShare` (half the sum of absolute weight differences, cash counted), `flagsHeld` / `flaggedWeight` (the analysis file's flags by weight), `macroStress` (weighted mean of the companies' m1 `whole` reactions for the round moves, over the holdings measured, times the invested share), `ofTheWhole` (the beta = the snapshot's betas the same way). Rules card and the method library's group "Portfolio rules": `src/desk/portfolio-rules.ts`, nine rules, each with the report's verified evidence and links and our own result (index account +0.44 points a year over SPY, tracking error 0.5; q1; volatility-managed v1; tax-harvest t1), figures typed from the lab's findings documents. Risk card (`src/desk/list-risk.ts`, pure): the list at today's weights held every day over the file's 756 sessions. A session's return = the weighted mean of the holdings with a return that session, times the invested share (the rest of the list stands in for a holding without one); a session is read when at least half the weight is priced in the list and in the comparison list; under 250 sessions there is no reading. Figures: volatility (daily standard deviation × √252), tracking error against the comparison list and against SPY, worst day, worst 21 sessions, largest fall from a high, each beside the comparison list and SPY, and each holding's and sector's share of the list's variance (the shares add to one). No return of the list is stated. The returns are lab set-up lr2 (`src/research/portfolio/list_returns.py`: the Russell panel's TRC by m1's rule for a day, plus the standard prices' `trIndex` for universe companies the panel does not hold; companies with a return in the last 21 sessions; the log of 1 + the return in units of 0.0001 as whole numbers; 1,202 companies on 2026-12-08), checked and packed into 16 bits a figure by `worker/lib/list-returns.ts`, which also unpacks them in the browser: no list is sent to the server. Test names: `portfolio-logic.test.tsx` and `PortfolioPage.test.tsx` (two test names that differ only by case are one file on Windows) | `desk.listReturns` (`worker/.runs/desk-company/list-returns.json`, lab pointer `engine/list-returns/current.json`); `desk.holdings` and its three writes (table `portfolio_holdings`); otherwise none of its own: `desk.snapshot`, `desk.analysis`, `desk.macroReactions`, the watchlist (`universe.list`) | the returns weekly after the Russell panel (`list-returns-weekly`, `scripts/build-list-returns.mts`); the rest with those files |
| Market beta | be1, a comparison of estimators that changed the desk's figure (2026-12-08, lab `src/research/analytics/beta_estimators.py`, findings `docs/findings-beta-be1-2026-12-08.md`): of seven rules (1, one- and three-year slopes, a third toward 1, Vasicek, Welch's band, Welch's band with age decay) the last forecast the next year's slope best on 19 non-overlapping years from 2007, mean squared error 16.6% below the one-year slope's, lower on 16 of 19. The desk's beta is that rule: `worker/lib/market-beta.ts` on the list returns file (lr2), each day's return bounded to −2..+4 times SPY's, WLS over 756 sessions with weight exp(−(2/256)·age), ≥200 returns in the newest 252; the snapshot builder reads it (`inputs.betaAsOf`), weekly with the file. "What the price assumes" keeps beta 1 (tested one year ahead only) | `engine/analytics/beta-be1.json` | with list-returns-weekly |
| Volatility of a share | vo1, a comparison of estimators that changed the desk's figure (2026-12-08, lab `src/research/analytics/volatility_estimators.py`, findings `docs/findings-volatility-vo1-2026-12-08.md`): of six estimators (20- and 60-session close, RiskMetrics, Parkinson, Yang-Zhang 20 and 60) on 237 non-overlapping months from 2007, by QLIKE against the next 21 sessions' realised variance, Yang-Zhang 60 and 20 tied (-24.5%, -23.8% against the 20-session close figure); the tie goes to 20. The desk's `vol20` and the option features' `rv20` are that rule: `worker/lib/volatility.ts` on the stored bars (the snapshot now reads open/high/low); a live close without a bar is not a session yet; a broken bar in the 20 gives none. The option standard's rv21 (Volatility page, implied-volatility history) is unchanged | `engine/analytics/volatility-vo1.json` | with the snapshot |
| S&P membership PIT | N-PORT (Vanguard 500) 2019-09..2026-06; fable1 test bed 2005-02..2026-11 with 113 former members | `engine/fable1/data/` | by hand |

All paths above are under `D:\research\alpha-engine\`. Sources: SEC EDGAR (filings, companyfacts, Forms 3/4/5, 13F,
13D, N-PORT, FSDS 2009q1–2026q3), Schwab market data, Tiingo dump, Stooq, Yahoo (actions, splits, sectors,
consensus, report dates), Alpha Vantage (EPS consensus to 1996), FINRA (short interest, daily short volume),
FRED/ALFRED, OFAC, Federal Register, Kalshi/Polymarket, news (since 2026-11-25), Stocktwits, House/Senate reports,
ETF share counts, DoltHub options 2019–2026.

## 7. Jobs

- Registry `contracts/operations.ts`: 136 jobs (103 scheduled, 24 manual, 1 paused, 7 blocked, 1 frozen). Config
  overrides `worker/.runs/operations-config.json`. State `worker/.runs/operations-state.json` (fsynced; a lost one is
  rebuilt from the run history, handled commands not replayed); logs
  `worker/.runs/<runId>-<jobId>.log`. `docs/OPERATIONS.md` is generated (`npx tsx scripts/build-operations-doc.mts`).
- One lane, FIFO, `dependsOn`; registry loaded at start (restart after adding a command); a config row's cron
  overrides the registry's. A child starts when every parent finished since its own last run and no parent is
  itself about to run (`dependenciesReady`, `aboutToRun`).
- Evening market run: 16:10 Schwab S&P → 16:35 Russell → 16:45 research 50 (chains) → option features and daily
  bars (after both fetches) → desk snapshot → Screener analysis with the reference screens' line. Live prices
  weekdays 06:40–13:20 every 5 min. Night chain 23:30–06:40 (section 5.2 of the manual).
- A chain is a session's only as its own evening capture (manifest `capturedAt` from 16:00 New York on, newest
  quote of that day; `worker/lib/earnings-moves.ts` `eveningCaptureDay`, `chainQuoteDay`; lab
  `outlook_lib.evening_capture`). The 04:00/04:30 catch-ups wrote chains on UTC dates without one (Sunday, Monday;
  they run Tuesday to Saturday only since 2026-12-08): the last close's quotes valued again by the vendor (8–30D
  at-the-money volatility 3.4 points off at the median).
  Never read "the latest capture". Desk option features: one file for every company
  (`scripts/build-option-features-sp500.mts`); it, `build-option-history.mts`, `build-earnings-moves.mts` and the
  chain dialog read three archives (schwab-sp500, schwab, schwab-r1000; the Russell one since 2026-12-08, evenings
  from 2026-11-30, no o1 history so no rank yet); the desk's RV20 comes from its own closes.
- Between a company's last o1 DoltHub session and its first Schwab evening (mostly 2026-10-29 to 2026-11-10) the
  option history reads DoltHub's own chains by the desk's rule r4 (2026-12-09, `scripts/build-option-bridge.mts`,
  a one-off file D:/research/alpha-engine/option-desk/dolthub-bridge.r4.json from the export
  options-iv-after-o1 of the Dolt clone fast-forwarded to 2026-12-08; o1's session mapping; iv60, iv91, the term
  slope and the put-call ratio left null). Against o1 on 2026-10-01..10-28 the 30-day reading agreed to a
  median 0.000 and 99% within 1.26 points (7,683 readings); 3,657 sessions bridged in 1,162 companies.
- A live price is a session's close only when its last regular-session trade is of that New York day
  (`withLiveClose`'s `tradedOn`, since 2026-12-07): a share that left the market keeps answering with its last
  price (AES, TECH, DV). Before the open the desk stays on the last session. No trade for seven sessions = the
  company has left trading: `leftTrading` in the snapshot and no projected report; no Outlook forecast (lab
  `forecast.left_trading`); `docs/desk/COMPANY_OUTLOOK.md` section 25.
- Close conflict in daily bars = exit 1 by design; settle with a second source:
  `npx tsx worker/schwab-daily-bars.mts --accept-close TICKER:DATE:PRICE`, then queue the job.
- Schwab refresh token expires → every Schwab job stops; check their last runs early; only the owner signs in.
- Freshness: read the data's own newest dates (`worker/.runs/desk-company/index.json`, pointers, cache manifests),
  never a job's "done".

## 8. Research method (lab)

- Pre-registered set-up in the script header, committed before the first run.
- Owner's portfolio rule (2026-11-30): $10M, index weights, cap 10%, quarterly on the 20th of Feb/May/Aug/Nov,
  2 bp a side, cash in DTB3 bills, vs SPY. Harness `src/engine2/portfolio/harness.py` (`Market()`, `run()` takes
  bool keep or float multipliers, `rdates=`, `monthly_dates()`; summaries carry volatility, falling-month
  correlation, volatility drag).
- Sector-neutral tilts; 200 sector-matched random controls; pass = above the index and ≤5% of controls at or above.
- Trial log `D:/research/alpha-engine/engine/trials.jsonl` + deflated Sharpe (`src/engine2/portfolio/trials.py`,
  `PAST_FAMILIES = 40`, annual units; `log_series(..., per_year=4, kind="coefficient")` for quarterly series). Log
  every new try. 2026-12-04: N 50, luck bar 0.67 annual Sharpe; best = seasonality 0.43, deflated 0.26.
- Touch calls: bar = implied-volatility race chance (`src/outlook/v2/touch_bar.py`), not the past rate.
- Survivorship: use membership as of each day (fable1).

## 9. What is measured (ledger `src/desk/evidence.ts`, LEDGER_REVIEWED 2026-12-04)

- **Reference:** foresight ceiling (real next quarter: top 20 27.6%/yr vs index 15.6%; rank corr +0.12, +0.15 for
  surprise vs expectation).
- **Candidates (weak):** low daily short-sale share (+1.25%/yr inside sectors, t 1.7); discretionary insider selling
  before a report (reaction only, −0.029, t −5.1, not since 2021). Both measured as engine inputs 2026-12-06 and not
  carried (`docs/TODO.md`, kept there until the full-archive rerun).
- **Candidate for the surprise, not a return (al1, 2026-12-11):** the six-month move against SPY before a report ranks with
  its surprise against the consensus inside consumer discretionary (0.121, t 6.4), industrials (0.096, t 5.8) and
  financials (0.076, t 4.2), beyond the beat habit and in both halves; IT 0.017 (t 1.0), the other seven sectors
  nothing; the sector price leads the consensus by 1-3 quarters. The surprise is priced (c1), so analysts follow the
  price. Lab `docs/findings-analyst-lag-2026-12-11.md`; desk card on the Earnings page (owner and NDA), rebuilt by
  hand with `scripts/build-analyst-lag.mts`; 422 of the S&P 500 so far, rerun when the archive is whole (~12-15).
- **Risk, not direction:** implied vs realized volatility (size); volatility-managed exposure (halves worst fall, no
  alpha: t 1.12); overheating guard and exits (cut falls, cost return).
- **None:** release reaction; guidance; consensus surprise (priced on the day); reported figures; value/quality;
  Buffett rules (tech tilt); net issuance; seasonality (at the bar, failed follow-up); announcement premium;
  momentum/industry momentum/reversal; Maker-191; opportunistic insider buys; 13F; short interest; option direction;
  macro; bond-market timing (bs1, 2026-12-09: Goyal-Welch tbl, lty, tms, dfy and the 10-year real yield, point in
  time; only lty beat the prevailing mean, R2_oos +0.34%, Clark-West t 1.42 < 1.645; every $10M SPY-or-bills account
  ended $33.5-60.9M against $60.3M for the prevailing-mean rule and $89.0M for SPY); prediction-market timing; filing tone; release tone (t1, wrong sign, t −1.47); GDELT tone; volume/flows; frontier-model touch calls; every engine;
  companies to avoid by published warning signs (a1: asset growth paid in the S&P 500 only, not confirmed; leaving
  out the most volatile tenth cost 1.0–1.6 points a year); one combined quality tilt (q1: −1.4 to −2.0 points a year
  in both indexes); tax-loss harvesting on the index account (tax-harvest t1: +1.82 / +1.25 points a year against
  short-term gains realised elsewhere, about half under the wash-sale rule; nothing against long-term gains or standing
  alone: a tool for one tax situation, not a portfolio rule).
- Findings of 2026-12-10: lab `docs/findings-indicator-books-2026-12-10.md` (ib1) and
  `docs/findings-forecast-scripts-2026-12-10.md` (forecast scripts ib2: how close the next quarter's figures are
  estimated; accuracy only, no return test).
- Findings of 2026-12-09: lab `docs/findings-bond-signals-2026-12-09.md` (bond-market signals, set-up bs1).
- Findings of 2026-12-08: lab `docs/findings-avoid-quality-2026-12-08.md` (a1, q1) and
  `docs/findings-tax-harvest-2026-12-08.md` (tax-harvest t1). The published-strategies research
  and its six-stage plan: `D:/research/alpha-engine/strategy-research/reports/Evidence based investing strategies.md`.
- Findings of 2026-12-04: lab `docs/findings-survey-tests-2026-12-04.md` (touch bar, Maker-191, harness fields,
  survey tests, volatility-managed, release tone, trial log).

## 10. Engines

- v1 (Bayesian vote, research 50): no edge outside the 50.
- Per-company: 51.7% vs control 51.3% (S&P), 50.3% vs 51.0% (Russell); never steps out.
- Pooled (`src/engine2/walk`): pays only with the real next quarter; target = surprise vs expectation.
- Company Outlook v1, rule n5 (lab `src/outlook/`, `topics.py`): every thesis votes in the owner's e+/e− form; AMD
  65% up, 106 of 182 weekly ahead of a coin (within chance); n3 new theses are candidates; bar 5% information only;
  AMD/CVX/JPM hand-written, every other registry company (1,197 files; Russell outside the S&P since the evening of
  2026-12-08, rule u1, lab `docs/outlook-universe-u1-2026-12-08.md`) from 36 sector templates, nightly in slices of
  25 minutes (18:30-01:30 local, day checkpoint, one outlook code per day: a hash of its own files and what they
  import; a lab commit elsewhere does not stop the day). Owner only.
  Rule j1 since 2026-12-07 (lab `docs/outlook-joiners-j1-2026-12-07.md`): a company the S&P standards hold no file of
  is read from the Russell standards source by source (readers take `joiner=`; peers too since u1). Prices by rule j2
  since 2026-12-08 (lab `docs/outlook-prices-j2-2026-12-08.md`, `src/prices/r1000_traded.py`, job
  `std-prices-r1000-weekly`): Yahoo's chart as traded, checked against the Russell panel; `outlook_lib.traded_rows`,
  a refused company raises `TradedPricesRefused` with the build's reason. Peers: five largest of the sub-industry
  among companies a fundamentals standard holds; an unreadable peer is left out and named. The forward score reports
  all companies and the first week's S&P set (`firstWeek`).
  Inputs since 2026-12-06: the pinned release calendar plus its nightly addendum (a published, unfiled report keeps
  its row: `unfiled`, `revenueFrom: "release"`); option readings from the option history to 2026-10-28, then both
  Schwab chain archives, by rule c5 since 2026-12-07 (lab `docs/outlook-options-c5-2026-12-07.md`): skew by rule c4
  from the history's raw rows as from the chains (inside one expiry, quotes that pin the volatility within two
  points, else no reading); the skew theses read the newest snapshot that holds one (7 days back); a report row's
  `impliedMove`/`moveRatio` = the straddle of the first expiry after the report (from a chain after the history's
  end), `pricedOwn`/`ownRatio` = its own part by the next expiry, shown, read by no thesis (M2's ratio artefact);
  chains only as evening captures (cache `outlook/cache/chain-buckets/` on D:, rule name c5).
  Report day = rule d1 since 2026-12-07 (lab `docs/report-day-d1-2026-12-07.md`, `src/outlook/report_day.py`, read
  by `outlook_lib.calendar`; `docs/desk/COMPANY_OUTLOOK.md` section 22): of a quarter's item 2.02 filings, the
  first that prints its diluted EPS or net income in the release reading (per-filing figures), else the first
  printing any figure of the quarter, else the last; a filing accepted after the next quarter's period end is a
  later quarter's release (a late filer) and is left out. The pinned calendar files still hold the first filing (a
  notice for TSLA, ABBV, REGN, FANG, OXY, APO); never read `firstPublicationEt` as the report's day. An unfiled
  quarter enters once a filing prints EPS or net income of any period; until then it is in `outlook_lib.awaited`
  and the page names the filing. `python -I src/outlook/report_day.py measure` reprints the agreement table.
  Guidance = g3 alone since 2026-12-07 (lab `docs/outlook-guidance-g3-2026-12-07.md`, `outlook_lib.usable_guidance`,
  `src/outlook/growth_guide.py`; `docs/desk/COMPANY_OUTLOOK.md` section 23): no `local_only` rows; a `revenue` or
  `revenue_growth` statement is read only when every word of its `metricText` is a plain revenue word or of the
  company's own name (subscription, fee, comparable, organic are other measures; initials joined by an ampersand
  are one word, `growth_guide.name_words`: Coinbase's "S&S Revenue" is another measure); a growth guide becomes a guided
  revenue only without a level guide, on the base its words name (`guidedBasis` `quarter` / `year`, also when no
  base is named; another period or two bases: not read). Never turn a growth guide into revenue on a fixed base.
  A narrower measure guided alone is display only (`outlook_lib.narrower_guidance`, `period.guidedOther`, the
  guidance view's rows under `measure_name`); no reader may take it.
- Forward record of v1 (rule f1: lab `docs/forward-score-f1-2026-12-06.md`, `src/outlook/forward_score.py`): the
  evening job `desk-outlook-universe` writes the day's forecasts, scores them and copies the score; page Research >
  Forward record (owner). Verdict readings ONLY on 2027-03-01, 06-01, 09-01, 12-01; under 200 reports "too few to
  read"; never change f1: a change is f2, written and committed before its first build.
- v1.1 (`src/outlook/v11`, `docs/desk/COMPANY_OUTLOOK_V1_1.md`): forecast figures → map to price; the report day is
  the whole answer. Forecaster of "fails to beat" on the eve measured 2026-12-06 (s1 AMD; nb1 295 S&P companies,
  lab `src/engine2/consensus/nonbeat_forecast.py`): tells the outcome (AUC 0.667), priced (flagged react +0.25%
  better); insider selling and short share not carried. Rerun on the full estimates archive (~2026-12-15).
- v2 analysts (`src/outlook/v2`, `docs/desk/COMPANY_OUTLOOK_V2.md`): headless Opus 5.5 on AMD; every analyst lost to
  simple bars.
- Forecast scripts ib2 (owner 2026-12-10: the goal is the next quarter's figures in dollars, company by company; no
  return test for now). Lab `src/engine2/figures/forecast_scripts.py`; set-up
  `docs/forecast-scripts-ib2-2026-12-10.md`: thirteen amendments (section 11), the record comparison (section 12,
  `record_models.py`), what else the company says (section 13), the end of the quarter not yet reported (section
  14, `quarter_end_rule.py`), net income from what the company says of its EPS (section 15; share counts on one
  share basis, 15.3; the third candidate and the judgement, 15.4), the report before its filing (section 16), the
  gross and operating margin (section 17), a margin beside its change and a change in points (section 18), the
  record of every company (section 19, not in use), the quarter before carried on (section 20; through its season,
  20.2, not in use), a margin stopped by two quarters beyond the revenue, not one (section 21), EPS on the analysts'
  basis from the company's own-basis statement (section 22, not in use); findings
  `docs/findings-forecast-scripts-2026-12-10.md`.
  Job `desk-forecast-scripts` each morning (`scripts/build-forecast-scripts.mts`, check
  `worker/lib/forecast-scripts.ts`; refuses uncommitted lab code); build and pointer
  `engine/figures/desk/current.json` (schema 2). Forward record: every run writes
  `engine/figures/ib2/forward/<stamp>.json`, and the wrapper's last step (`forward_score.py`) holds those estimates
  against the figures once the standard has the quarter, in `engine/figures/ib2/forward-score.json`: per company and
  quarter the newest estimate built before the figures were public (the calendar's release, else 17:00 ET of the
  filing day); a quarter is kept by the reported quarter's own end, before the report by its first day. Owner card
  on the company page: `src/desk/pages/company/ForecastScript.tsx`, `api/services/desk-forecast-script.ts`,
  `contracts/desk-forecast-script.ts`.
  Revenue = start + weighted calls. Start, the first the company gives: (1) the guidance midpoint of the quarter in
  dollars (g3, whole revenue only) times the company's usual landing (median of its last 8, the midpoint alone
  before 4); (2) since section 13, another statement of its newest release that speaks of the period's revenue (at
  most 200 days old): the growth stated for the quarter (`qg`), the year in dollars less the quarters reported
  (`yd`), the year's growth turned into dollars less the same (`yg`), each moved by the usual landing against that
  kind of figure, and only in the seven classes that passed the declared judgement (`SAID_IN_USE`: `qg` with a
  landing or as stated; `yd` and `yg` for the year's last quarter, either way; `yd` for an earlier quarter as
  stated); (3) the record (growth on the growth of the quarter before, at least 20 quarters). A statement marked
  non-GAAP or with one bound is not read. Start kinds: `guidance`, `guidance alone`, `quarter growth`, `year`,
  `year growth` (each also `... alone` = as stated, before 4 landings), `record`; row keys
  `eve:rev:said:<qg|yd|yg>`, live `statements` (each with `class`, `classInUse`). No class is tried again in another
  form: a change to section 13 is an amendment declared before its run.
  Calls: outside measures of 36 kinds of business (`books/ib2.json`), industry and sector reports of the same
  quarter, insiders, short sales, funds, the share's move; weighed per company on its earlier quarters that started
  in the same family (a statement of the quarter, a statement of the year, the record; 8 calls, t of 2). Scored on
  the dollar figure, a miss counted at most 0.40. The quarter not yet reported ends where its year-ago quarter and
  the one before it both ended on the last day of the same month: on that day again; otherwise the year-ago end plus
  the step the newest quarter made (`projected_end`, section 14). A later version of a quarter's revenue beyond three times the first is read only as a recast (within three
  times of the newest reported quarter at its date); a margin beyond 1 stops the margin estimate for 8 quarters and
  trains no fit; an input that is another quarter's figure (growth or margin of the quarter before, margin of the
  year-ago quarter) is read only once that quarter's report is published (row keys `prevPub`, `agoPub`). The
  guidance reader takes the standard's own view (no `local_only` statement).
  A base the company has left: where the report before restated its own year-ago quarter by more than 0.005 (log),
  the record's growth is taken on this quarter's year-ago revenue restated the same way (row key `eve:rev:carry`;
  live `carry`, `yearAgoRestated`; the card shows both bases). Not once that quarter is filed again, not after four
  restating reports in a row, not when the figure falls outside half to twice the quarter before. A later version
  under another element than the filing's own quarter figure is not read; a 10-K that cannot show its year-ago
  quarter leaves the restatement standing (row key `inherited`). Known limits: a perimeter first shown in a 10-K
  (the anniversary quarter takes a restatement it should not), a restatement of one quarter alone. A declared
  judgement binds: the third rule of amendment 13 failed its own and was withdrawn.
  Margin (section 15): start = the first that stands of the quarter's GAAP EPS stated (`eq`), the fiscal year's
  GAAP EPS at the year's last quarter less the net income its three quarters reported (`ey`), the quarter's EPS on
  the company's own basis (`ea`), each in its classes in use (`EARNED_IN_USE`: `eq:landed`, `eq:stated`,
  `ey:landed`, `ey:stated`, `ea:landed`; `ea:stated` failed the mean), else the record. The stated EPS times the
  newest diluted count (a year: the mean of its three quarters' counts), as a share of the revenue start, moved by
  the usual landing (median of the last 8, at least 4). Share counts on one share basis (15.3): the price
  standards' `splitIndex`; a count stands on the basis of the day it was first filed (n1's 60-day lead rule), a
  statement on the day its release was accepted; the script's EPS = net income over the newest count on today's
  basis; live `sharesOf` (the count's quarter), `sharesFiled`, `splitIndex`; the forward record holds EPS on the
  reported basis. Row keys `<day>:mar:said:<eq|ey|ea>`, live `earnings`; start kinds `eps`, `year eps`, `own eps`
  (each also `... alone`).
  Section 16: the live estimate reads what was usable on the day of the run; a quarter whose release is out and
  whose 10-Q or 10-K the standard does not hold yet is taken from the release (f1 `figures-merged`: revenue, net
  income to common, diluted EPS) as a provisional quarter (`previous.from` "release", `published`), and the target
  moves to the next quarter. Check 16.5 (two runs started together): the record unchanged; 14 provisional
  quarters on 2026-12-10 (A, AI, KEYS, HPE, AVGO, CNM, DE, KR, AMAT, COO, THO, ADBE, AZO, SNPS); DRVN (no f1
  release) and TOL (f1 without revenue) stay awaited.
  Section 17: the gross margin `gm` (grossProfit over revenue) and the operating margin `om` (opinc over revenue),
  each with its own record (as the net margin's), calls and live block (`grossMargin`, `operatingMargin`, with
  `yearAgo`, `unstable`, `statements`), gross profit and operating income in dollars on the revenue estimate
  (`grossProfit`, `operatingIncome`; record files `grossProfit`/`operatingIncome`, history `gm`/`om`). Starts:
  nine kinds of g3 statement (`gq` quarter's gross margin, `gy` the year's at its last quarter, `ga` the quarter's
  on the company's own basis; `oq`, `oi` (dollars), `oy`, `oz` (year, dollars), `oa`, `ob` (own basis, dollars));
  a margin stated as a change is not read (`stated_change`), and a figure beyond 0.25 of the newest published
  quarter's margin is dropped. Classes in use (`STATED_IN_USE`, judged in 17.1 by the marks of section 13):
  `gq:landed`, `ga:landed`, `oq:landed`, `oi:landed`, `oy:landed`, `oy:stated`, `oa:landed`, `ob:landed`. Row keys
  `<day>:<gm|om>:said:<kind>`. Second candidate (17.2, beside the first's code): nothing outside the two figures
  moves; gross margin 24,887 quarters 0.0216 to 0.0210 (the 1,069 that start from a statement 0.0266 to 0.0133);
  operating margin 29,770 quarters 0.0447 to 0.0440 (1,443: 0.0406 to 0.0250); gross profit in dollars 0.0407
  record, 0.0359 script; operating income 0.0486 and 0.0471. A provisional quarter holds neither line. The
  forward scorer holds gross profit and operating income against the first filed lines. First registered build
  with sections 16 and 17: the job of 2026-12-11 05:58 PST (lab main `c71f298`).
  Section 18 (lab `3279877`, judged in 18.4 against section 17's code started together): a statement of a margin
  in percent is read as its figures are printed (`printed_as`): with a percent sign a margin, with points a change,
  otherwise the words rule of section 17 (1,635 statements more read as margins). On the quarters it moves: gross
  margin 500 quarters 0.0203 to 0.0185, operating margin 1,084 quarters 0.0379 to 0.0376 (medians lower too); it
  stays. A change in points (`CHANGE_OF`, eight kinds `gc` `gx` `gd` `ge` `oc` `ox` `od` `oe`: quarter against the
  year-ago quarter or, said sequential, the quarter before, as first reported; a year against the year before's four
  quarters, read at its last quarter; GAAP and own basis): basis points, or percent printed with points, or nought
  said flat (amendment 18.2a); not read when the words name another calendar year or the quote both bases. 1,865
  read; no class reaches 100 quarters, none in use (shown on the card as "also said"). Live keys `change`, `base`,
  `baseEnd`, `baseMargin`. Overall: gross margin 0.0210, operating margin 0.0439; today a gross margin from a
  statement at 45 companies, an operating margin at 85. Entegris's period: fixed in the guidance standard
  (heading rule, below), reaches the engine with the first g3 build on lab code `a8a21df` or later.
  Sections 19 and 20 (lab `e3a96d3`, `b403637`, `f9e6974`, `a0e1834`, `f6949d2`): a company without a statement in
  use and without 20 quarters of its own record. 19: the record's model fit each month on every company's quarters
  published before the month (`POOLED`, row keys `<c>:<p>:pooled`, a pre-pass over the universe) stood farther
  than the quarter before carried on in every figure (revenue 0.1165 against 0.0865 on 18,843 quarters; net margin
  0.0619 / 0.0537; gross 0.0299 / 0.0238; operating 0.0625 / 0.0493); `POOLED_IN_USE` empty. 20: the start is the
  quarter before's own growth or margin (`CARRIED`, start kind `quarter before`, `CARRIED_IN_USE` all four),
  declared on section 19's tables, so its test is the forward record; on the history revenue 0.0918 (14,278
  quarters), net margin 0.0568, net income 0.0557 (the own record on its quarters 0.0779, 0.0523, 0.0548). Through
  the peer and sector calls (`others_miss` reads other companies' start misses) estimates elsewhere moved, closer
  (revenue 0.0666 to 0.0647 on 7,822 quarters); skill over the record 0.1052 to 0.1104 (revenue), 0.0633 to 0.0663
  (net income). Today revenue at 1,135 of 1,137 companies (56 carried), net income at 1,034, EPS at 1,029. 20.2:
  the year-ago margin moved by the quarter before's change on its own year-ago quarter (`SEASONAL`, row keys
  `<c>:<p>:seasonal`) failed each margin (net 0.0709 against 0.0549 on 15,732 quarters; closer only where the
  season is strong, Airbnb); `SEASONAL_IN_USE` empty. Card: start "the quarter before, carried on", told mark c.
  Section 21 (lab `ccff7f8`, judged in 21.1 against 20.3's code started together): a margin (net, gross, operating)
  is stopped where two or more of the last eight quarters stood beyond the revenue (`MARGIN_STOP` 2; any one before),
  and no record, call, pooled, seasonal or carried figure is made from an input beyond it (`sane_inputs`). Gained on
  the eve: 2,456 net margin quarters at 326 companies, 0.1128 against a margin of nought 0.1553 and the quarter before
  0.1175 (gross 218, operating 1,336; each stays). Moved elsewhere (calls weighing the gained quarters, landings,
  other companies' start misses): 4,485 net margin quarters, mean 0.05271 to 0.05278, median 0.02938 to 0.02893. Today
  net income and EPS at 1,081 and 1,076 companies (47 more: GILD, KHC, PINS, TTWO, ZM, MPWR); 50 still stopped, 5
  without (the quarter before beyond the revenue: ALNY, ETSY, AM, BAM, FISV). Page: `unstable` only where it stops,
  `beyond` the count; card note and "No ... estimate" text for an input beyond the revenue.
  Section 22 (lab `481150b`, judged in 22.1): EPS on the analysts' basis from the company's own-basis statement (`ea`,
  on today's share basis, with its usual landing over the price; row key `<c>:eps:said:ea`) against the consensus:
  `ea:landed` 2,881 quarters at 101 companies, closer in 60% and on the median (0.000445 / 0.000541) but 1.3% farther
  on the mean (0.000999 / 0.000986): fails; `ea:stated` fails; `EPS_SAID_IN_USE` empty. Net income stated in dollars:
  measured, not built (421 GAAP quarters at 47 companies without an EPS statement beside them).
  Section 23 (lab `e13e114`, judged in 23.1): a quarter without a share count takes net income to common over
  diluted EPS (one filing day, |EPS| >= $0.25, within 0.8-1.25 of the shares outstanding or the count before):
  401 quarters at 93 companies; the net margins it moves stand closer (eve 999 quarters: mean 0.0393 -> 0.0384,
  median 0.0186 -> 0.0183); in use. EPS on an implied count today: HSY, LYB, REG, SJM, BKR, CBSH (card
  `sharesImplied`, statements `countImplied`).
  Left without a figure: those 55 companies, the surprise against the analysts before 20 quarters.
  Registered run 2026-12-10 with section 15 (build `20261210T180037Z`, 1,168 companies; earlier builds of the
  day: `20261210T154034Z` sections 13 and 14, `20261210T150959Z` section 13, `20261210T132643Z` thirteen
  amendments, `20261210T115651Z` ten, `20261210T112419Z` nine): on the eve, 37,737 quarters, record 0.0779,
  script 0.0697 (0.0710 before section 13);
  guided in dollars 4,762 quarters 0.0732 to 0.0271; another statement 2,600 quarters at 371 companies 0.0621 to
  0.0456; record starts 30,114 quarters 0.0798 to 0.0787 (measures +9%, industry reports +6% and sector reports +4%
  where they call; insiders, short sales, funds, the share's move: no gain); the 1,066 quarters whose record takes a
  restatement: 0.0976 with it, 0.1699 on the base as filed. Margin (points of revenue, capped 0.25), 35,814
  quarters: record 0.0523, script 0.0493 (0.0523 before section 15); the 7,125 quarters at 443 companies that start
  from a stated EPS 0.0506 to 0.0356; net income 0.05481 record, 0.05134 script (0.05441 before); 1,713 quarters
  gain a margin; the calls still add nothing to the margin. The quarter not yet reported: 1,079 revenue estimates
  (680 from the record, 193 from guidance in dollars, 206 from another statement), 945 with net income, 940 with
  EPS (the margin from a stated EPS at 258), 52 far from the analysts; forward record 0 scored, 1,137 awaited.
  Limits of section 15: no figure without a revenue start (net income not held in dollars); a year's statement
  that does not fit its quarters as first reported (Honeywell 2026: continuing operations, -$1.08 a share against
  the analysts' $2.45); three companies' share count is old: ARES and CWEN (EPS for listed classes, shares outstanding of all classes, so the implied count is refused), ADT (EPS under $0.25 since 2024); BKR and COKE read on their listed class's EPS since 2026-12-11. Read and left as limits: growth
  stated against an older year (airlines 2021-22 on 2019), a same-store line or "net revenue" worded like the
  revenue, a year on another perimeter (Modine), one row read two ways (Camden). The record against three variants (inputs cut at their percentiles, the year-ago
  step added, both; rule declared before the run): the best is 0.9% closer, under the 2% that would change it, so
  the record stays; cut inputs are worse on average (-1.7%); the record is no closer than the growth of the quarter
  before taken as it is (0.0774 both on 33,552 quarters). Candidates run with `--out DIR` and publish nothing.
  Compare two runs only when they were started together: the engine reads the desk snapshot (price, analysts'
  figures, report date) and the analysts' archive, and their own jobs rewrite both through the day.
  ib1 before it (indicator books, 142 companies): revenue skill 7.9%, closer in 53.1% (bar 55%), not paid.

## 11. Traps worth knowing

- Vitest fails under Git Bash: run from PowerShell.
- `tsx -e` is CJS: ESM-only packages (eld) need a `.mts` script.
- SEC companyfacts `fy`/`fp` unreliable: key on period end dates (lab `fiscal_calendar.Calendar`).
- Alpha Vantage EPS basis can differ from the release: use `consensus_pair`.
- Yahoo report times at exactly midnight UTC = date without a time.
- Alpha Vantage's limit notice echoes the key: mask it in logs.
- Bare class `table` in the desk = Tailwind `display:table`: prefix class names.
- The owner's screen is 3584×2240: pages must use the width; no big stat tiles.
- A refresh refuses an uncommitted lab: commit the lab first.
- A lab run with a pool of processes imports its file again from disk: never edit `forecast_scripts.py` while a
  run of it is in progress.
- Long DB loads never go in the weekday lane (the insider load takes ~2.5 h).
- `public/reports/*` and `research/engine/*.summary.json` are rewritten by jobs: not hand-edited, committed only as
  reviewed data deliveries.
