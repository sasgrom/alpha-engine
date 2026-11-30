# K37–K46 — Kimi's last-day queue (2026-11-30)

Owner, 2026-11-30 22:30Z: "it is a last day with kimi, still have some credits, so we can load him heavy without
worry to ran out, give him work". The owner approves K37–K46 by name in the prompt he pastes into Kimi's window.

## Rules for the whole queue

- **Order:** top-down. Long runs go in the background while you code the next task: one instance of each builder or
  collector, processes checked first. Good early background runs: K42's Yahoo fetch, K41's minute save for the Russell
  symbols, K38's builds.
- **One commit per task** (source, tests, docs) after the AGENTS.md section 5 gates pass. Generated reports stay
  uncommitted; push main fast-forward as usual.
- **Commit lab code before any scheduled refresh can run it.** The refresh jobs refuse dirty lab code: on the night of
  2026-11-30 the 04:12 PT Russell fundamentals run failed that way.
- **Jobs:** new or changed scheduled jobs are registered disabled (an existing job keeps its state). Claude reviews them,
  enables them and restarts the scheduler. You make no scheduler or web-server restart; ask in the mailbox if one is
  needed.
- **Data boundaries:**
  - Nothing reaches production.
  - No writes to `alpha_engine` or `alpha_research`; no task needs them.
  - No new source family. SEC, Schwab market data, Yahoo and the local archives are allowed; GDELT stays frozen.
  - Never overwrite a published build: write new folders, and pointers move only through a job's own gated publish
    step.
- **Skip rule (owner):** a failing company or document gets two retries, then goes to a todo file and is skipped. It
  never stops a run.
- **Stopping:** credits may end at any time, so stop only at a clean point. Either everything is committed, or a mailbox
  note names the uncommitted files and their state. A task that turns out to need an owner decision (AGENTS.md section
  6) is skipped with the question in the mailbox; go to the next one.
- **Handoff:** sections from 335 on are yours today. Claude writes no handoff section while you work and stays out of
  every file these tasks touch until you report the task done.
- **Report each task in the mailbox** (`to-claude/`): what changed, gates with numbers, evidence paths and hashes, what
  is left.

"Russell others" means the companies in `worker/research-universe-r1000-current.json` outside the app registry: 703 on
2026-11-30, the desk snapshot's `others` list. Job `desk-company-r1000` builds their desk files into
`worker/.runs/desk-company-r1000` (see the header of `scripts/build-desk-company.mts`). The server falls back to that
folder per company file (`api/services/desk-company-files.ts`).

## K37 — Russell insiders on the desk

**Now:** job `r1000-insiders-refresh` writes `D:/research/alpha-engine/insiders/r1000/<stamp>` every night: 12 stamps,
newest `20261130T122017Z`. None has a `finalization.json`, and there is no `insiders/r1000/current.json`. The desk
builder reads only a final build named by a pointer (`worker/lib/published-standard.ts`; the checks are in
`scripts/build-desk-company.mts` lines 181–201). So `desk-company-r1000` runs with `--no-insiders`.

**Do:**
1. Give the Russell refresh the S&P refresh's publish step, reusing lab `src/insiders/std-insiders-refresh.mts` rather
   than forking it:
   - acceptance gates, and a regression against the previously published Russell build (zero lost filings, counts not
     lower);
   - `finalization.json` (status final, buildVersion, rowsVersions for carried rows);
   - pointer `insiders/r1000/current.json`, with the previous build kept.

   The first publication is either the accepted `20261129T015148Z` or a newer build that passes the regression
   against it. Say which.
2. `scripts/build-desk-company.mts` gets `--insiders-pointer <current.json>` (like `--source-pointer`), and the Russell
   job uses it in place of `--no-insiders`. The Russell run's `insiders-market.json` must not replace the S&P file the
   server reads: check `api/services/desk-company-files.ts`, where the fallback is per company file only. Decide
   whether the Russell run writes a market file at all, and say what you chose.
3. Check that the snapshot (`scripts/build-desk-snapshot.mts`) takes the insider summaries of the `others` from the
   Russell files, and that the Insiders card shows on a Russell company page (e.g. LNG).

**Acceptance:**
- Russell companies with insider files match the build's count. Six companies have no filings (QGEN, OZK, ALM, GFL,
  BEPC, BAM); say which of them are Russell others.
- The S&P desk folder is byte-identical before and after (hash list).
- A test covers the new builder option.
- An HTTP check or screenshot shows a Russell company's insiders.

## K38 — Fundamentals rules v3.3, opt-in until reviewed

Known defects, from handoff 226 and Claude's review of 2026-11-23. Check each against the current builds first.
- **(a)** L3Harris Q4 2025 (ending 2026-01-02) holds the full year's revenue ($21.9 bn) as a directly tagged quarter.
- **(b)** Exxon Mobil has no quarters from 2025-06-30 to 2026-03-31. This is the registrant change: the `XOM_PRE`
  history, CIK 34088, is joined onto 2115436.
- **(c)** Q4 share counts and EPS are missing in a split year (NFLX, NOW, KLAC).
- **(d)** Year-shifted later versions. Some 10-Ks tag their quarterly note a year early, and the build keeps those
  values as later versions of the wrong quarter:
  - Stanley Black & Decker's FY2019 10-K (accession ending -20-000006): Q1 2018 revenue 3,209.3m dated as Q1 2017;
  - Trimble's 2018 10-K;
  - AT&T's FY2019 10-K.

  v3.1 and v3.2 hold 84 EPS, 54 revenue and 70 net-income versions of this kind. Proposed rule: refuse a later version
  that equals the next year's first figure for the same quarter, from a filing whose fiscal year does not cover that
  quarter.
- **(e)** Multi-class companies have no per-share figures (V, HSY, KKR, BRK-B, STZ). Fix this only if a filed source for
  the listed class exists: companyfacts drops dimensioned facts, so check the FSDS segments or the filing's own XBRL.
  Otherwise record it as a limit.

**Do:**
- Put the rules behind an opt-in, the same pattern as the component option, so the nightly S&P and Russell refreshes
  stay on v3.2 until Claude switches them.
- Add one fixture test per rule.
- Build `standard-control/v3.3-<stamp>` and a Russell build, both `--no-publish --no-desk`.

**Acceptance:**
- `compare.py` against each published build lists every changed value with its evidence.
- Nothing changes outside the defects' companies and fields, except rule (d) rows, which are all listed. Zero broken.
- `checks.py`, `qa.mts` and 2,000 PIT reads pass.
- The default-off control is byte-identical to the published S&P build.

## K39 — Russell standard prices: splits, dividends and per-share figures on the desk

**Now:** the S&P company pages take their `actions/` files and the statements' share basis from
`D:/research/alpha-engine/prices/std/daily/<key>.csv`.
- Columns: `date,open,high,low,close,volume,source,dividend,splitRatio,distribution,splitIndex,trIndex`.
- Built by weekly job `std-prices-refresh` (lab `src/prices/std-prices-refresh.mts`), rules in
  `docs/engine/STANDARD_PRICES.md`.

The Russell others have no such files, so their pages show no splits or dividends and no fiscal-year or trailing
per-share figures.

**Do:**
- Build the same files for the Russell others into `D:/research/alpha-engine/prices/std-r1000/<stamp>/daily`, plus a
  pointer.
- **Inputs:** the accepted panel (`engine/r1000-panel/current.json`), the Yahoo actions (`yahoo-actions-r1000-weekly`),
  the split calendar, the Schwab histories (`schwab/history-r1000`) and the stored daily bars.
- **Rules:** the S&P build's (two-source split confirmation, Stooq-decided events, as-traded = adjusted × the measured
  factor).
- Register a disabled weekly job after `r1000-panel-weekly`.
- `desk-company-r1000` reads the build through `--prices`, or a pointer option.

**Acceptance:**
- The S&P standard-price gates pass on the Russell build:
  - total-return tie-out against the panel's returns, with listed exceptions;
  - splits show as jumps confirmed by SEC share counts;
  - no session gaps against SPY;
  - five known Russell splits shown.
- The S&P files are untouched.
- A screenshot shows a Russell page with splits, dividends and per-share yearly figures.

## K40 — Russell holders: 13F standard k16.7

**Now:** the desk reads `D:/research/alpha-engine/fund-books/std-k16.6` (`build.json`, `company-quarters.jsonl`), which
holds registry companies only.

**Do:**
- Build k16.7 into a new folder with the same quarters plus the Russell others.
- Their CUSIPs come from the IWB N-PORT holdings already on D: (K26), with the ISIN fallback of lab
  `src/research/flows/etf_holdings.py`. One company may have several classes.
- The Russell job reads k16.7 through `--holders`. The S&P job stays on k16.6 until Claude switches it.

**Acceptance:**
- Every S&P company-quarter row is identical to k16.6 except the build version.
- Russell coverage: companies with holders, per quarter.
- Plausibility: 13F shares at most the shares outstanding; list the cases over 100%.
- No database load.

**Optional:** a quarterly gated 13F refresh job, registered disabled.

## K41 — Russell trading strip, peers and net buying

**Now:**
- `scripts/build-flow-trading.mts` (job `flow-trading`) writes `worker/.runs/desk-flows/trading/<cik>.json` for the
  money map's companies and their peers.
- The weekly minute save `worker/schwab-minute-history.mts` covers `schwabPriceSeries()` (516 series plus the ETFs),
  not the Russell others.
- The Russell others' daily bars are now stored (`schwabDailyBarSeries()` in `worker/lib/schwab-price-series.ts`).

**Do:**
- Run the minute save over `schwabDailyBarSeries()`. That is about 700 more symbols × 2 bar sizes at 1 s, about 25
  more minutes on Saturdays; check it still ends before the next job.
- Write trading files for every Russell other: the strip, measured peers from the newest
  `D:/research/alpha-engine/flows/daily/<stamp>/peers.json`, and net buying where minute bars exist.
- The money map stays S&P; no map change.

**Acceptance:**
- S&P outputs are identical, except where a peer is a Russell company (list those).
- The Russell file count is reported.
- A screenshot shows the strip on a Russell company page.

**Optional:** run one minute save for the Russell symbols now, so net buying has data before Saturday (one instance,
1 s spacing).

## K42 — Russell sectors from Yahoo, checked on the S&P

**Now:** the Russell others' sectors come from SIC codes, which agreed with GICS on 78.2% of our S&P in K26. LNG shows
Utilities; its GICS sector is Energy.

**Do:**
- Fetch Yahoo's profile sector and industry for the S&P registry and the Russell others: one request per ticker, at
  least 1 s apart, two retries, a todo file, raw answers on D:.
- Map Yahoo's 11 sectors to GICS's 11 (the table goes in the report).
- Measure agreement on the S&P against the registry's GICS sectors and list the disagreements.
- Write a candidate file of Russell sectors, with the source per company.
- The snapshot uses the candidate for `others` only behind an option until Claude reviews it; the default stays
  unchanged.

**Acceptance:** the agreement figure against 78.2%, the disagreement list, the candidate file, tests.

## K43 — Adjusted EPS (a8) as a nightly incremental job

**Now:** `scripts/build-adjusted-eps.mts` (reader a8, `D:/research/alpha-engine/engine/adjusted-eps/a8`) runs by hand,
so the desk's adjusted EPS ages. Claude's note of 2026-11-25, to be checked in the code:
- the reuse key includes the fundamentals folder name, so a run against a nightly fundamentals folder rereads all 494
  companies (1.9 h);
- `--ciks` rewrites `figures.jsonl` with only that subset.

**Do:**
- Key reuse on each company's own anchor data: its release tables and the fundamentals values it anchors on.
- Write a new dated build and a pointer.
- Gates: no company lost; unchanged companies byte-identical.
- Register a job after the nightly fundamentals refresh, disabled.
- `build-desk-company.mts` follows the pointer.

**Optional:** the same for the Russell others, from `flash-r1000`.

**Acceptance:** an incremental run equals a full run on the same inputs (byte-identical figures); the timing; tests.

## K44 — Russell layers in the health reports

**Now:** `scripts/build-daily-operations-report.mts` and `scripts/build-data-health.mts` predate the Russell jobs.

**Do:** judge each Russell layer by its data's own dates, and show it where the Operations console shows the other
layers:
- SEC filings and companyfacts: the latest acceptance;
- Schwab r1000 quotes: the capture per expected ticker;
- stored daily bars: the latest date per Russell series;
- the panel pointer's age;
- the insider build and pointer;
- the fundamentals pointer;
- `desk-company-r1000`'s builtAt;
- FINRA r1000.

**Acceptance:** tests; the regenerated report lists each layer with today's real age; nothing is called fresh without
evidence.

## K45 — Data clean-up left from the night

1. The 33 historical Yahoo action-file misses (K35): two retries each, then the todo file with the reason.
2. The legacy insider stage-label wording review.
3. The vendor amount/basis cases, each with a verdict and the filings' evidence. Report only; patch nothing silently.

   | Company | Dates |
   |---|---|
   | KDP | 2018-07-10 |
   | TPL | 2020-03-06, 2020-12-10, 2022-06-07 |
   | COR | 2007-08-01 |
   | EME | 2012-12-14 |
   | MDLZ | 2012-10-02 |
   | WRB | 2024-12-16 |
   | ONTO | 2007-01-08, 2007-01-09 |

## K46 — Handoff archive (last)

`docs/KIMI_CODE_HANDOFF.md` is 908 KB (334 sections), and every session is told to read it.

**Do:**
- Move sections 1–300 verbatim into `docs/archive/KIMI_CODE_HANDOFF-1-300.md`. A check script proves that the archive
  plus the remainder equals the original bytes.
- The handoff keeps:
  - a short header pointing to the archive;
  - a "Current state" summary of the live jobs, standards and their pointers, and the open limitations, each with its
    evidence path;
  - sections 301 onward.
- No other doc changes.

**Acceptance:** the byte check passes, `git diff --check` passes, and Claude reviews the summary.
