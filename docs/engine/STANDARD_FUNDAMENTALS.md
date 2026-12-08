# Standard fundamentals — how the series are built, checked and kept

The owner's order of 2026-11-12:
- **Step 1:** turn every company's raw SEC XBRL facts into one merged quarterly series per standard field, with typical names.
- **Step 2:** normalization, on his instructions.

This document is the process for step 1. With it, the build can be repeated for new quarters and for new companies, and the mistakes made on the way are not made again.

- **Code:** the lab repository `C:\dev\alpha-engine-lab\src\fundamentals\` and `tools\fundamentals\`.
- **Data:** `D:\research\alpha-engine\fundamentals\`.

## 1. What the series are

- **Fields:** 64 per company, named on the old database's (Tiingo's) statement codes, plus `goodwill` and `buybacks` (`fields.mts`). Each field lists the XBRL tags that carry it, in order of preference.
- **Tag expressions:** `A+B-C`, a sum of signed parts; `-Tag` negates; `custom:Name` is the company's own extension tag.
- **Identities:** used when no tag gives a value (for example gross profit = revenue − cost of revenue).
- **Quarters:** the company's own fiscal quarters, from its 10-Q/10-K period ends, plus the year of comparatives before its first XBRL filing. 52/53-week years and 12/16-week quarters align.
- **Values:** as filed, in original units. Flows are three-month figures:
  - the filed three-month figure, or year-to-date differences;
  - Q4 = the full year − nine months;
  - weighted share counts are differenced by days.
  - Nothing is scaled, smoothed or split-adjusted: that is step 2.
- **Point in time:** every version a filing gave is kept, as `[filed date, value, source]`.
  - Each quarter also carries the EDGAR acceptance time of its own 10-Q/10-K (US Eastern), so a test knows whether it came out before or after the close.
  - Source labels:
    - `t:` a three-month figure;
    - `y:` year-to-date differenced;
    - `x:` two tags' year-to-date figures across a tag switch;
    - `dN:` an identity;
    - `t:face:…` the borrowings lines a balance sheet prints, added (section 12).
- **One history across a change of registrant:** for example ExxonMobil's predecessor CIK 34088 is joined onto 2115436 (`TICKER_PRE` in the universe file).

## 2. Sources, and what each lacks

| Source | What it gives | What it lacks |
|---|---|---|
| SEC companyfacts (the local `facts` table, collector `worker/facts-fetch.mts`, daily) | Standard-tag facts of every filing, with exact period dates | Company extension tags. Many filings: in Nov 2026, 21 companies' recent 10-Qs (combined-registrant utilities and REITs, Citigroup), and new 10-Qs for one to two weeks (32 companies behind EDGAR on 2026-11-12). |
| SEC financial statement data sets (`fsds-fetch.mts`, `fsds-extract.py`; quarterly ZIPs since 2009) | Every number on the face of every 10-K/10-Q, extension tags included. The statement line each number sits on and its label (PRE). Acceptance time to the second (SUB). Co-registrant and axis/member rows. | Notes. The current quarter (a quarter is posted after it ends). Exact period dates (rounded to month ends). |
| The filing's own XBRL (`edgar-filings-fetch.mts`, `edgar-filings-parse.py`) | Filings neither source holds yet, with exact dates and extension tags | Only what is fetched: the latest 10-Q/10-K of a company by default, or an exact reviewed accession scope |

The build merges them in this order:
1. **companyfacts** first; it keeps its exact dates.
2. **SEC data sets,** for filings companyfacts lacks.
3. **The filing's own XBRL,** for filings neither holds.

Where two sources share a filing they give the same numbers. `checks.py` verifies this over every quarter.

## 3. The steps, with commands

Run from `C:\dev\alpha-engine` unless noted. Raw data stays on D:, and every step is resumable.

Sizes on 2026-11-12:

| Folder | Size |
|---|---|
| `fsds\raw` | 5.4 GB |
| `fsds\extract` | 2.5 GB |
| `edgar-filings` | 200 MB |
| one build (`standard\vN`) | about 65 MB |

| # | Step | Command | Time | Output |
|---|---|---|---|---|
| 1 | companyfacts into the local `facts` table | existing scheduler job `facts-fetch-daily` / `sp500-facts-daily` | daily | MySQL `facts` |
| 2 | SEC data sets: download | `npx tsx C:/dev/alpha-engine-lab/src/fundamentals/fsds-fetch.mts` | 23 min the first time, then one file a quarter | `fsds\raw\YYYYqN.zip`, `manifest.json` (SHA-256) |
| 3 | SEC data sets: our companies | `python -I C:/dev/alpha-engine-lab/src/fundamentals/fsds-extract.py [quarter …]` | about 35 s a quarter; two processes on different quarters may run at once | `fsds\extract\<quarter>\<cik>.json` and `_summary.json` |
| 4 | The newest filings missing from both | `npx tsx …/edgar-filings-fetch.mts`, then `python -I …/edgar-filings-parse.py` | a minute | `edgar-filings\<cik>\<accession>\` (instance, header, `meta.json`, `rows.json`) |
| 5 | Build | `npx tsx …/build.mts [cik …]`, output folder `STANDARD_DIR` (default `standard\v2\`) | about 4 min for 502 companies | `company\<cik>.json`, `index.json`, `coverage.json`, `build.log` |
| 6 | QA | `npx tsx …/qa.mts` (same `STANDARD_DIR`) | 1 min | `qa.json`: coverage, identities, signs, jumps |
| 7 | Checks against the filings and EDGAR | `python -I …/checks.py <standard dir>` | 2 min | `checks.json` |
| 8 | Compare with the previous build | `python -I …/compare.py <previous dir> <new dir>` | 2 min | `compare-<previous>.json` |
| 9 | Review workbook | `python …/tools/fundamentals/review-workbook.py <out.xls> <dir> <previous dir>` (`XLWT_PATH` = a folder holding xlwt) | 1 min | `.xls` |

Step details:
- **Step 5 company errors:** the default remains fail-fast. `--continue-on-error` is the explicit K36 opt-in: a company that throws is recorded in the new build's `todo.json`, listed as `status: "todo"` in `index.json`, and the remaining companies continue; a successful run writes zero todo. A stamp is never overwritten.
- **Step 3 checkpoints:** a quarter is reused only when its summary matches the extractor's code hash, the ZIP's SHA-256 and the company list. Changing the company list, or the script (Git's CRLF conversion counts as a change), re-extracts every quarter, about 45 minutes.
- **Step 4:** by default fetches the latest EDGAR 10-Q/10-K of a company (from the companyfacts collector's manifest) when its accession is in neither source. For a reviewed R1000 refresh, `--scope <json>` selects exactly its `filings` rows (`cik`, `ticker`, `accessionNo`, `filingDate`, `form`), and `--root <D:folder>` keeps them separate from the S&P archive. A scoped checkpoint pins scope, identity, instance/header hashes and fetcher code; scoped failures are retained in `scope-fetch.json` and make the command fail. Pass the parser the same `--root`. Set `EDGAR_FILINGS` to that folder for `build.mts` and `r1000-sql-audit.mts`; without any of these options the original paths and latest-filing behavior are unchanged. For the separately completed R1000 SEC statement-data extract, set `STANDARD_FSDS=D:/research/alpha-engine/fundamentals/fsds/extract-r1000` for `build.mts`, `checks.py`, `compare.py` and the SQL audit. The default remains `fsds/extract`; an explicit root must exist on D:, and a partial extraction is never an input.
- **Steps 3–8:** read only, apart from their own outputs.
- **Production:** no step writes to MySQL production. Loading into MySQL is section 8.

## 4. The rules inside the build (`build.mts`)

- **Calendar:**
  - A filing's main period is the latest duration end it reports with at least three concepts.
  - Filings within 10 days are one quarter.
  - The quarter number comes from the filing's fiscal period, or else from the spacing to the next fiscal year end.
- **Same-basis year-to-date differences:** the earlier year-to-date figure is taken as known when the later one was filed, and filed within 400 days before it. Without this, a full year restated years later for a spin-off was set against an old nine-month figure, which gave COP, FE and EXC negative fourth quarters.
- **Restated basis (added after K14 Stage A):** a filing that restates broadly stands on a new basis. Examples: a business moved to discontinued operations, or a merger that replaces the history. For share counts, a stock split does the same. Its year-to-date figure is not differenced with an earlier filing's figure on the old basis when that would move the quarter by more than 5% of its value.
  - **Broad:** at least 15% of the filing's prior-year figures that were reported before have moved by more than 2%, sign flips aside.
    - In a sample of 47 companies' filings, 76% move under 5% and 8% move 20% or more.
    - Typical values: BAX's Q3 2024 10-Q 49%, WMB's 2011 10-K 20%.
    - A line moved between two tags is not broad: UNP's Q2 2019 10-Q moved 720m of its 2018 repurchases to a second tag, which is 1%.
    - Share counts skip this test, because a split moves only the share figures. Instead their own change must be one a split explains: 1.2 to 60 times either way.
  - **The tag itself moved:** this is read from a figure the filing shares with earlier filings. That is the span itself when the figure is a comparative reported before, otherwise the same span a year earlier. Look under the same tag, or else under another single tag of the field (the name before a rename).
    - The restatement, scaled to the earlier figure's span, stands for the gap between the bases.
    - Changes within 0.5% count as rounding.
    - A gap of a thousand or a million times is a scaling slip in one of the filings, not a restatement. GRMN's and WRB's 10-Ks gave weighted shares in thousands.
  - **When the pair is refused:** only when the earlier filing is known to stand on the old basis. Its own shared figure, read under the same tag as the later filing's comparison, must equal the one known before it.
    - If the earlier filing restated as well, both stand on the new basis.
    - If it shares no figure, its basis is unknown and the pair is kept.
  - **Plausible figures only:** a year-to-date figure counts only from a filing whose own period ends at the span's end, or one to three years after it. GD's Q3 2011 10-Q tags its nine months' dividends as the full years 2010 and 2011. Taken as an earlier full year, that would have looked like a restatement.
  - **Effect:** the quarter then waits for a pair on one basis, usually next year's comparatives. Until then it has no value.
  - **Examples:**
    - WMB's Q4 2011 revenue, −17m: the 2011 10-K's full year on continuing operations after the WPX spin-off, minus nine months with WPX. It now first appears from the 2012 10-K, at 2,103m.
    - BAX's Q3 2024 capex: Kidney Care moved to discontinued operations in the Q3 10-Q. The first version was −22m; it is now −134m, from the 2025 comparatives.
    - JCI (the former Tyco, CIK 833444), FY2015 Q4 revenue: after the 2016 merger, the 10-K carries Johnson Controls' history. Its FY2015 minus Tyco's nine months gave a quarter of 29,782m. That version is now refused; the quarter keeps Tyco's 2,505m.
- **Mislabelled periods:** a quarter equal to its own full year in the same filing, while another quarter of that year is not zero, is set aside. This applies to steady income and cash-flow tags only.
  - 577 figures in 63 companies, for example HSIC 2019 and NiSource Q4 2024–2025.
  - The first version also dropped Apple's legitimate $53M interest expense. The fix was to require a year of 300+ days and another nonzero quarter.
- **Tag order per company:**
  - Tags filed for four quarters or more come first; rarely used tags only fill gaps.
  - Then the year-to-date figures of two tags across a tag switch.
  - Then identities.
- **Revenue:**
  - It takes the largest revenue tag, because some companies use plain `Revenues` for net revenue (C.H. Robinson since 2018).
  - It takes that largest only among the tags the filing prints on its income statement. A bigger "revenue" in the notes (Republic Services' revenue before eliminations, utilities' revenue including pass-through taxes, Hasbro) is not the statement's revenue.
  - **Default:** when a filing prints some of the field's tags but none gives a usable value, no main-list tag is substituted. `STANDARD_STATEMENT_FALLBACK=1` explicitly permits the main list in that case; an empty printed set always uses the main list. Only the K36 all-company runner sets this option. The ordinary S&P refresh does not.
  - **R1000 component totals, off by default:** `STANDARD_COMPONENT_TOTALS_R1000=1` adds only the reviewed actual-total extension tags and disjoint component sums in `component-revenue.mts`. A component sum requires all its parts on the same income statement and direct-quarter values; it is never added to a total. A printed direct total takes precedence over year-to-date subtraction. Q4 may use the existing same-basis cross-tag calculation only from an actual total, with a prior total or the reviewed old lease component. There are no company-specific overrides and no ADC scale/basis repair. The K36 `--all` runner enables this option; the ordinary S&P refresh and the scheduled R1000 command leave it off. For an explicit reviewed R1000-only build, use `std-fundamentals-refresh.mts --r1000 --r1000-component-totals --no-publish --no-desk`; the flag is included in the R1000 input fingerprint and rejected without `--r1000`.
- **Banks:**
  - Revenue = net interest income + non-interest income (`derive`, `compete`).
  - It may replace only a tag listed in `parts` (fee or lease revenue), never a bank's own total line.
  - The first version took interest income + non-interest income (gross) for 13 financial companies.
- **Impossible values:** for fields marked `positive` (total assets and share counts), a zero or negative value is passed over for the next tag. Examples: a share class with 0 shares on the cover page; negative weighted shares from year-to-date differences.
- **Company-specific tags (`overrides.json`):**
  - **Order:** per company and field, tags tried either as a fallback (the default: only where the field's own tags give nothing) or first (a standard tag with another scope for that company), optionally limited to a range of quarter ends.
  - **Periods:** a field may have several entries, one per range of quarter ends (`from`/`until`; the ranges must not overlap). Each quarter uses the entry for its own quarter end. When the build pairs year-to-date figures across a tag change, it reads each figure with its own quarter's entry. So the fourth quarter after a rename pairs the new tag's full year with the old tag's nine months. End an entry inside a fiscal year only at a rename. If an entry leaves a line out on purpose for some quarters, the later quarters of that year must come from `y:` (one expression, differenced), never from such a pairing; check the sources.
  - **Magnitude:** `"magnitude": true` counts each fact by its absolute value before any year-to-date difference; the expression's signs apply after. It is only for lines that are outflows in every filing of the range, such as capex payments, where filings store the sign either way.
  - **Evidence:** every entry carries the statement line and the values that tie.
  - **Example:** General Dynamics' cost of sales since 2020 is tagged only by product and service, so it is `CostsAndExpenses-GeneralAndAdministrativeExpense`.
  - **Example:** NextEra's capex is on its own tags, renamed four times since 2009, so it has one entry per name period, with magnitude:
    - 2009 – Q3 2010: `CapitalExpendituresOfFPL`, then `…OfFpl`.
    - Q4 2010 – 2020: `…OfPublicUtility`.
    - 2021: the FPL and Gulf Power segment tags.
    - 2022 onward: `…OfFPL` again.
- **Pairing two tags across a rename must keep the scope** (`x:` path, added 2026-11-13 for v3.1). On lines that keep one sign (capex, D&A, dividends, buybacks, stock pay, interest, cost lines), the build refuses a pair when:
  - the later tag's year-to-date pace is more than three times the earlier tag's; or
  - the last quarter turns the line's sign.
  A zero year-to-date passes (a first dividend in the fourth quarter is ordinary). Lines that swing by nature (cash-flow totals, currency effects, earnings) are not tested. Better a gap than a value of another scope:
  - Ventas' 10-K reports only the broader `PaymentsToAcquireProductiveAssets`, which includes acquisitions (2,530m), against its 10-Qs' "other capital expenditures" (194m for nine months). The pair made a Q4 of 2,336m.
  - Other pairs made CME's fourth-quarter D&A negative every year from 2020 to 2025.

## 5. Acceptance gates

Every new build is accepted only when all of these hold.

| Gate | Tool | Threshold | v2 (2026-11-12) | v3-base (2026-11-13) | v3.1 (2026-11-13, final) |
|---|---|---|---|---|---|
| Our first-reported values equal each filing's own numbers (same tag, period, duration) | `checks.py` | at least 99.98% for every field; each difference explained | 99.98–100%. The 23 differences are filer mislabels the data sets copy (NiSource, Tractor Supply, Kinder Morgan and others), Mosaic's 2013 fiscal-year change, and J.B. Hunt's rounded duplicate. | unchanged | unchanged |
| Latest filing = EDGAR's latest 10-Q/10-K | `checks.py` | 0 companies behind | 0 | 0 | 0 (TECH's amendment is information) |
| Revenue is the income statement's largest printed revenue line | `checks.py` | not below the previous build | 96.1%; 2.2% bank identity (no total line); 1.1% not printed (44 companies) | unchanged | 96.58% |
| No regression against the previous build | `compare.py` | 0 broken filing matches; removals only of impossible or mixed-basis values; every change explained | — | against v3-mech: broken 0; removed 125, all quarters whose only value mixed two bases (17 of them split-affected share counts) | against v3: broken 0. Removed 44, all wrong scope or sign of the `x:` path and their dependants. Changed: the review's corrections only (CrowdStrike D&A, Amcor weighted shares, Fiserv Q3 2026 cost of revenue, Kimco 2025 capex). Host Hotels' debt: 44 values added and 15 changed; 58 of them equal the filings and one has no filing line to compare. |
| QA identities, signs, jumps | `qa.mts` | not worse than the previous build | gross profit identity off 4.8%; cash change off 2.2%; signs off 0.2% | counts off, v3-mech → v3-base: gross profit 536 → 516, cash change 630 → 623, signs 259 → 244, revenue jumps 61 → 58, asset jumps 48 → 48, negative Q4 revenue 4 → 1 | gross profit 510, cash change 622, signs 243, revenue jumps 58, asset jumps 48, negative Q4 revenue 1 |
| Coverage per field from 2010 | `qa.mts` | not below the previous build, except the removals the compare gate explains | revenue 98.7%, net income 98.4%, total assets 98.4%, operating cash flow 99.1%, capex 91.1%, debt 83.1% | at most 0.02 points lower (the 125 removals) | at most the 44 removals lower |

**Review of v3 and the final build v3.1 (2026-11-13).** The owner delegated the workbook review to Claude.
- **Method:** every K14 value set against the company's neighbouring quarters. 47 added values sat more than three times away from their neighbours' median, and each was read with its evidence. Suspects were checked against the SEC facts.
- **Real, not errors:** most outliers are one-off losses (GPC 2020, TJX 2020, Booking 2017 and 2020-22, Viatris 2025, International Paper 2025-26), seasonal lines (Atmos' gas cost, which ties to the filed year-to-date) or uneven capex.
- **Corrected in v3.1** (lab `a6d62b4`):
  - Ventas' Q4 capex (the scope test above);
  - Fiserv's Q3 2026 cost of revenue, which included a 6,452m goodwill impairment (8,789m → 2,337m);
  - CrowdStrike's D&A, where a partial standard tag in the 2026 10-Q outranked the three-line sum;
  - Kimco's 2025 capex (zeros → 52–116m);
  - Amcor's fiscal-2026 weighted shares (1.5–10m → 463m);
  - Host Hotels' debt from 2008.
- **Known and left:**
  - PSA's capex versions filed in 2023 for Q2 2022 and Q2 2023 mix a restated, narrower line with the old first quarter. The first versions are right; the later ones are not.
  - PulteGroup's debt before 2026 holds only a small component.
  - Baxter's interest (gross against net) and ITW's 2008 dividends: their wrong fourth quarters (Baxter 2024 and 2025, ITW 2008) are now gaps.
  - **Erratum found by K16:** Chipotle's `sharesBasic` for 2022-03-31 is 27,962 shares, a thousand-scale slip of the `d0` identity between 28.03m and 27.8m. The K16 tables exclude it (raw counts under 1m). A later build appends the corrected version; v3.1 is final, so stored values are never overwritten.
  - All are step-2 or follow-up items.
- **Status:** v3.1 is loaded into `alpha_research` as the **final** build of step 1. All 110 K14 entries are marked reviewed.

## 6. Lessons learned (do not repeat)

- **companyfacts drops filings and lags.**
  - Its downloads for 21 companies lacked months of 10-Qs, most of them combined-registrant filers.
  - New 10-Qs were missing for 1–2 weeks after the collector had re-downloaded.
  - The collector recorded success anyway. Always check freshness against EDGAR's filing list (`checks.py`).
- **The SEC data sets round dates to month ends.**
  - Take the exact period end from the instance file's name (`nvda-20260726_htm.xml`), matching only real dates; other 8-digit numbers occur in names.
  - Otherwise use the nearest end the company is known to use, within 16 days.
  - The data sets write per-share amounts with the unit `USD`, not `USD/shares`.
- **A filing may tag one number twice at different precision** (a summary table in billions next to the statement in units). Keep the most precise; SEC does.
- **Filers mislabel periods** (a full year tagged as a quarter). The data sets copy such mistakes: a difference against them is not automatically ours.
- **Some totals are only tagged by part.** General Dynamics' cost of sales since 2020 exists only by product and service. Use an identity of tagged lines, or an override.
- **A company may store the same tag with either sign in different filings.** NextEra's 2010 10-K stored FPL capex as +2,605m and NEER investments as −2,899m. Its 2011 10-K stored both as positive outflows. No signed expression fits both years; `magnitude` does, and the 2010 quarters then sum to the 10-K's 5,846m. Use it only where every part is an outflow in every filing of the range; a "payments for (proceeds from)" line that can turn into a net inflow needs its own range or no magnitude.
- **Filers mislabel the fiscal period of a 10-Q as "FY"** (BXP's 2026 Q1 and Q2, DIS 2022, TMUS 2020 and 7 others). The build ignores "FY" on a 10-Q and numbers the quarter from the spacing to the fiscal year end.
- **An amendment is not a newer quarter.** TECH's 10-Q/A counted as "behind EDGAR" although companyfacts held it; the freshness gate counts original filings only.
- **A tag with a standard-looking name may be the company's own.** GE's `InterestAndOtherFinancialCharges`, SLB's `InterestIncomeAndOther`, TMO's `RestructuringAndOtherCostsIncomeNet` and OXY's `TransportationAndGatheringExpense` are extension elements. In the data sets their `version` is the filing's accession, not `us-gaap/…`, and companyfacts (us-gaap only) never has them. Write them as `custom:Name`; read the version column before calling a concept "missing from companyfacts".
- **Banks have no total-revenue line on the face of the statement**, so a check by label sees a fee line. Their revenue is the identity.
- **The largest tag is not always the statement's figure.** Take the largest among the lines the statement prints.
- **Restatements:** never set a restated year against an old nine-month figure (same-basis rule).
- **A restatement inside the year mixes bases too.** A spin-off or a business moved to discontinued operations restates the comparatives in the very filing whose year-to-date figure is then set against the previous quarter's figure on the old basis. That gave negative fourth-quarter revenues (WMB 2011, JCI 2012, AES 2017) and a capex of 22m instead of about 130m (BAX Q3 2024). A filing filed within 400 days is not enough: compare a figure both filings share.
  - The check must also look under the field's other tags, because companies rename tags around the same time (BAX's capex).
  - It must not treat "no shared figure" as "same basis": WMB's 2010 filings flipped the sign of capex on both sides of a pair that was right.
  - It must ask whether the filing restated broadly, not only whether one tag moved. UNP moved part of its 2018 repurchases to another tag. A one-tag test refused a correct pair, and a weaker tag then gave 0.
  - It must ignore mislabelled contexts, which look like restatements (GD's nine months tagged as full years).
  - It must ignore scaling slips, which also look like restatements: GRMN's 2018 10-K gave weighted shares in thousands (188,6xx). The test refused the right Q4 values of 2018 and 2019 until a slip of a thousand times was excluded, and share counts were held to split-sized changes.
  - Read the refused pairs before trusting a rule like this: `SHOW_REFUSED=1` prints each refused pair and each implausible figure.
  - What it cannot see is a first XBRL year with nothing earlier to compare: A. O. Smith's Q4 2010 revenue stays at −166m until the 2011 comparatives give 370m.
- **Share counts are not one thing** (found by the market value tie-out against the old database, `docs/engine/STANDARD_PRICES.md` gate 6, 2026-11-13). They are step-2 items:
  - Some filers tag the year-end count of shares *issued* as `CommonStockSharesOutstanding`. Boeing's 10-Ks give about 1.36 times the outstanding count; Tyler Technologies is similar.
  - The filed count covers one class or one listed company where market value needs all of them (Visa, UPS, Comcast, Mastercard, Berkshire; Carnival's two companies).
- **Built server:** code bundled into the server (`dist/boot.js`) must not take the repository root from `import.meta.dirname`.
- **WebFetch cannot read SEC's PDF documentation.** Save it and read it with the PDF reader.
- **Windows:** Git's CRLF conversion changes a script's hash. Do not let it touch `fsds-extract.py` without expecting a full re-extraction.

## 7. New quarters, and new companies

**New quarters (incremental):**
- **Daily:**
  - the companyfacts collector (scheduler);
  - for filings EDGAR lists that companyfacts lacks, step 4 (fetch and parse the filing's XBRL).
- **Once a quarter,** when SEC posts the new data-set file (early in the next quarter): step 2 (only the new file is fetched) and step 3 (only the new quarter is extracted).
- **Then:**
  1. Rebuild (step 5; about 4 min for all companies).
  2. Run QA, checks and compare against the stored version (steps 6–8).
  3. Load only the new and changed rows into MySQL (section 8).
- **What a rebuild changes:** new quarters, and new versions of old quarters (restatements, kept as versions). Old versions never change.

**New companies (historical upload):**
1. Add them to the universe file and let the companyfacts collector fetch them.
2. Re-run step 3: the company list changed, so all quarters are re-extracted, about 45 minutes.
3. Run steps 5–8.
4. Review the new companies' gaps (series that stop, own tags) and add `overrides.json` entries with evidence.
5. Load them.

## 8. Keeping the series in MySQL

The cleaned series become static MySQL data: computed once, then extended with new quarters.

- **Where:** the local research database `alpha_research`, through `RESEARCH_DATABASE_URL`. Its user has all rights there and read-only access to `alpha_engine`.
- **Permission:** the owner's, of 2026-11-12, AGENTS.md section 3.2.
- **Lab code:**
  - `src/research-db.mts`: the connection and inserts of at most 500 rows.
  - `src/research-db-check.mts`: who, grants, a write round trip.
  - `src/fundamentals/load-mysql.mts`: the loader.

**Loading a build:**
```
npx tsx C:/dev/alpha-engine-lab/src/fundamentals/load-mysql.mts <build dir> <build version> <provisional|final> [--replace]
```
- **Modes:**
  - `--replace` empties the tables and loads the build. It is allowed only while every stored build is provisional.
  - Otherwise it appends: only versions not stored yet are inserted. A stored version whose value differs stops the load, because a stored value is never updated; restatements arrive as new filed versions.
- **After loading:** every table is counted, and 2,000 random values are read back and compared with the build.
- **Build record:** each load stores the lab commit, the SHA-256 of the data-set manifest and of `overrides.json`, and the acceptance gates' numbers.

**Example, point in time:** each company's revenue for every quarter, as known on 2024-06-30.
```sql
SELECT f.cik, f.quarterEnd, f.value
FROM std_fundamentals f
JOIN (SELECT cik, quarterEnd, MAX(filed) AS filed FROM std_fundamentals
      WHERE field = 'revenue' AND filed <= '2024-06-30' GROUP BY cik, quarterEnd) k
  ON k.cik = f.cik AND k.quarterEnd = f.quarterEnd AND k.filed = f.filed
WHERE f.field = 'revenue';
```

**Tables:**

`std_fundamentals`, one row per company, field, quarter and filed version:

| Column | Type / meaning |
|---|---|
| `cik` | INT |
| `field` | VARCHAR(32) |
| `quarterEnd` | DATE |
| `filed` | DATE |
| `value` | DOUBLE |
| `source` | VARCHAR(160), the source label |
| `buildVersion` | VARCHAR(16) |

Primary key: `(cik, field, quarterEnd, filed)`. Index: `(field, quarterEnd)`.

`std_fundamental_quarters`, one row per company quarter:

| Column | Meaning |
|---|---|
| `cik` | |
| `quarterEnd` | |
| `quarterStart` | |
| `fiscalYear` | |
| `fiscalQuarter` | |
| `filed` | |
| `acceptedAt` | DATETIME, US Eastern |
| `form` | |
| `registrant` | |

Primary key: `(cik, quarterEnd)`.

`std_fundamental_companies`: ticker, name, predecessor, first and last quarter. `std_fundamental_fields`: statement, kind, unit, meaning, tags, identities.

`std_fundamental_builds`, one row per load:

| Column |
|---|
| `buildVersion` |
| `createdAt` |
| `codeCommit` |
| `inputs` (JSON: data-set manifest hash, companyfacts as-of date, overrides hash) |
| `gates` (JSON: the section 5 numbers) |

**Gates before a final load:** section 5. Production only through a reviewed migration and the owner's reviewed sync.

## 9. Company-specific mappings (K14)

K14 followed the statement line, not the tag name alone. For each stopped series the last good filing supplied the statement, line order and printed label; later filings supplied the replacement tag or a signed identity. Every override records its filing evidence and stays unreviewed. Fallbacks fill only missing values; `first` is used only when the existing tag has the wrong scope. Ranges separate renames and scope changes, and `magnitude` is limited to one-way outflows whose stored sign flips.

The final set has 94 companies and 110 entries, adding 2093 company-quarter values. Direct changes total 180, with 6 original-vintage additions; dependent identities account for 82 more. The full normalized table and every changed value are in `mapping-report.md` / `mapping-report.json`.

Patterns found:
- Standard-tag renames: capex moved to `PaymentsToAcquireOtherProductiveAssets`, `PaymentsToAcquireFurnitureAndFixtures`, `PaymentsForSoftware`, `PaymentsToAcquireMachineryAndEquipment` and company extension tags. Interest, depreciation and weighted-share counts also needed exact alternate names.
- Totals tagged only by part: General Dynamics' cost of sales is `CostsAndExpenses-GeneralAndAdministrativeExpense`; RTX, Verizon, Lennar, Waters and C.H. Robinson use similar operating-cost identities. Some other companies need the pretax/non-operating reconciliation instead.
- Own extension tags with standard-looking names: GE interest and insurance/benefit lines, SLB interest and other income, TMO restructuring, OXY transportation/gathering, PACCAR borrowing expense, NextEra's capex and interest lines, Fiserv's acquisition amortization, and many real-estate debt/capex lines. They must be written `custom:Name`.
- Scope differences: casinos need gross revenue before 2018 (LVS, MGM, WYNN, including `SalesRevenueGoodsGross` and `HotelAndCasinoRevenueGross`); NI uses total regulated operating revenue through 2024 Q3; CPT uses property lease revenue; VICI needs total revenue rather than lease-only revenue; RL and RTX need the consolidated total rather than component sums.
- Debt identities: current and non-current notes, secured/unsecured debt, senior/subordinated notes, FHLB advances and lines of credit are summed only when every component is explicitly a borrowing. Securities-lending balances and accrued interest are excluded.

Traps and guardrails:
- The same custom tag can change sign convention across filings. Magnitude normalizes only true one-way outflows; it is not applied to net proceeds or other income.
- The SEC data sets round dates to month ends and per-share units to USD, while companyfacts supplies exact dates and USD/shares.
- A filing can be present in companyfacts while an extension fact is absent. The data-set `version` column, not the name, distinguishes an extension from a us-gaap fact.
- BXP's 10-Q was labelled `fp=FY`; the committed build now derives the quarter from period spacing, which fixed ncfo without an override. TECH's amendment is listed separately from freshness failures.
- Federal Realty's 2019 capex omitted development/redevelopment; four existing quarters were corrected. Illumina's 2022 Q1 debt omitted non-current term and convertible notes and changed from $499m to $1,740m.
- NextEra's Gulf Power acquisition is present only in Q1 2019. It is excluded there; Q2-Q4 2019 and 2020-2021 include Gulf capex through YTD differencing, with Q2-Q4 2019 forced to `y:`.
- WRB's 2026 net-proceeds line would put a positive value in the capex sign check, so its mapping stops at 2025 Q4. NiSource's revenue override stops at 2024 Q3 because later presentations caused extreme jumps. These bounds preserve QA.
- Financial companies' pretax income is not operating income. Multi-class share counts and dimension-only debt are not consolidated into invented totals. No zero debt, share count, capex or interest is inferred from an absent line.

Counts and gates are in `delivery-report.md`. Remaining continuity gaps and their reasons are in `remaining-stops.md`.

## 10. v3.2: share counts and earnings per share back on their scale (2026-11-23)

Owner, 2026-11-22, on the out-of-scale share figures the company page found in v3.1: "go on with best solution".

**The problem.** Some filings give a share count in thousands or millions while tagging it as a plain count
(McDonald's 10-Ks from 2023: weighted shares "732.3"; ConocoPhillips' 10-Qs 2016-2021: thousands; Coca-Cola 2018:
"4265"; AIG 2009: 135 trillion), and a few give earnings per share in another unit (Halliburton 2020-2021:
"-1,910,000"). v3.1 took such facts as filed, and the quarters derived from them (Q4 = year - nine months, weighted by
days; EPS = net income / shares) were wrong with them.

**The rule** (lab `src/fundamentals/scale.mts`, 9 tests in `scale.test.mts`, applied by `build.mts` before anything
else; `SCALE_REPAIR=0` builds without it):
- The yardstick is scale-free: net income / filed earnings per share of the same filing and period is the share
  count that filing itself implies. Its median over nearby periods (±200 days; the filing's own pairs first) is the
  anchor, and at least two pairs from other filings must exist nearby.
- A share count 30 times or more off its anchor is multiplied by a thousand or a million (either way) when that
  brings it within 1.5 times of it, and only when the tag's own record says the same: at least four facts of the tag
  agree with their anchors, the filed value is 30 times or more off the tag's nearest agreeing facts (within three
  years) and the repaired value is not. A tag always far from the anchor is another share class (Berkshire's class B),
  not a slip; a run of filings that gives income on another scale (ICE's first year as a new registrant) leaves the
  share counts fitting their own record.
- An earnings-per-share fact 30 times or more off net income / the weighted shares of the same filing is judged only
  when the share count is confirmed by a second count (a shares-outstanding fact of the filing, or the other
  filings' implied count, within 3 times) and the income by another filing's income for the same period. It is
  rescaled by 100 or 1,000 (either way) when that fits within 1.5 times, else dropped, so the build derives it.
- Every change is listed in `scale-repairs.json` and in each company file (`scaleRepairs`).

**The build.** `D:\research\alpha-engine\fundamentals\standard\v3.2` (code: lab `6c8de69`), and beside it
`v3.2-control`, the same code and the same facts with the repair off. Both were built 2026-11-23 03:20-03:33 local.
2,018 facts repaired in 132 companies: 1,923 share counts rescaled, 7 earnings-per-share facts rescaled, 88 dropped.

**Gates** (v3.2 against its control):

| Gate | Result |
|---|---|
| Scope (`compare.py`) | only `sharesBasic`, `shareswa`, `shareswaDil`, `eps`, `epsDil` changed; every other field of every company is identical |
| Departures from a filing | 408 values no longer equal their filing's number, every one an exact rescale of it: 258 ×1,000, 101 ×1,000,000, 29 ÷1,000, 20 ÷1,000,000 |
| Removed values | 6, all wrong (Hershey Q4 2010 diluted shares 230,856 and EPS 587; Datadog Q4 2019 shares 295,022 and EPS 3.02) |
| QA (`qa.mts`) | identical; coverage of diluted EPS 97.68% → 97.70%, of diluted shares 95.95% → 96.00% |
| Checks against the filings (`checks.py`) | EPS equal to the filing 12 and 13 times fewer (the rescaled or dropped facts, now derived); one new difference, Public Storage Q3 2009: ours 1.00 against a filed 0.01, the ×100 repair that net income / shares confirms |
| Share figures 3 times or more off their company's level (every version) | 1,044 in the control, 190 in v3.2 |
| On the company page | figures marked out of scale 197 → 24; fiscal-year EPS equal to the 10-K: basic 95.9% → 96.0%, diluted 91.6% → 91.7% |

**Residuals, listed:**
- 14 share figures are off their company's level only in v3.2. Most were there before and stand out now that their
  neighbours are repaired (Corpay 2010 in thousands, Hershey 2011, EchoStar's 2023 quarters restated after the DISH
  merger). Three are new wrong later versions: Fifth Third Q4 2010 and Q4 2011 diluted shares (3.1 and 3.6 billion
  against about 0.8 billion; the repaired annual figure was paired with another wrong fact, a "6,000,000") and
  Everest Q4 2019 basic shares (159.7 million against about 40 million). First reports are not affected.
- A share count far off with no thousand or million factor that fits is kept as filed; dropping such facts when
  the filing's own pairs give the anchor is the next refinement.
- The fiscal-year check of the company page compares with the 10-K's own annual fact: 33 of its 35 diluted-share
  years more than 20% off are unit slips in that annual fact itself.

**Where it is used.** The desk Company page reads v3.2's files. The research database keeps v3.1: its tables hold
one value per company, field, quarter and filing date, so the loader's append stops on any changed value and refuses
to replace a final build. Loading v3.2 there needs tables keyed by build version, a change for the owner to approve
with the research code that reads them.


## 11. v3.3 review rules, opt-in and unpublished (2026-11-30)

`STANDARD_RULES_V33=1` enables the v3.3 rules in `build.mts`. Every refresh builds under the published build's rules (`refreshRules` in `std-fundamentals-refresh-lib.mts`): v3.2 until the owner switches, so the scheduled S&P and Russell commands stay v3.2. The option is fingerprinted.

- **Review candidate:** `std-fundamentals-refresh.mts --rules-v33 --force --no-publish --no-desk` (add `--r1000` for the Russell). S&P candidates go to `fundamentals/standard-control/v3.3-<stamp>`, Russell candidates to `standard-r1000/r1-v3.3-<stamp>`.
- **The switch (owner's go, taken 2026-12-01):** the same command without `--no-publish --no-desk`, once for the S&P (it rebuilds the desk files) and once with `--r1000`. A v3.3 build that passes every gate is published with rules v3.3. The scheduled commands carry no flag and follow the published v3.3 from then on. The Russell universe script accepts a v3.3 S&P pointer.
  - **S&P** `standard/v3.3-20261201T125614Z` was published after the night's v3.2 builds. It has 365 repairs (231 year-shifted, 132 split-year Q4 shares, LHX 1, XOM 1). It removed exactly the authorized LHX annual amount and broke nothing. The desk reads "v3.3 of 2026-12-01".
  - **Russell** `standard-r1000/r1-v3.3-20261201T130934Z` has 402 repairs and removed or broke nothing. The point-in-time gate listed one read: BILL D&A Q4 FY2022, which equals the published v3.2 build. The independent verification passes all eight checks.
- **Going back:** point `current.json` at the last v3.2 build again. Its folder stays on D:, since nothing is pruned.
- **Claude's review, 2026-12-01** (`D:/research/alpha-engine/fundamentals/review-v33/20261201-claude-review.md`): rule (d) compared per-share values within a dollar. It is fixed to the cent (lab c1d4544), and both candidates were rebuilt and pass. Open before the switch: an independent check of the listed-class EPS against the release reader's diluted EPS.

**Russell gates (2026-12-01, lab 7afdeab).**

- **Point-in-time gate.** The SQL audit rebuilds 2,000 sampled reads with v3.2 logic and has limits of its own: cover-page shares without their scale repair, EBITDA parts summed another way. "2,000 of 2,000 equal" therefore failed unchanged builds by chance (the scheduled refresh of 2026-12-01 failed on one JBS read that equals the published build's). `r1000-pit-gate.mts` lets a read that is not equal pass in two cases:
  - its value equals the published build's read of the same field, quarter and day;
  - in a v3.3 build, it lies in a company-quarter a v3.3 rule repaired, or it reads a listed-class fact.

  Each such read is listed in `pit-gate.json`. An audit error, a read that differs from both the audit and the published build, or more than 20 explained reads fail the gate. The independent verification recomputes the gate.
- **Universe lineage.** The universe recorded the bytes of the S&P and panel pointers, so every S&P publish stopped the Russell refresh until the universe was regenerated by hand. Now it is stale only when the current panel and S&P standard select other companies (by CIK).

The rules and their evidence are:

- **Annual amount on a quarterly context.** A direct revenue fact is set aside only when its own filing's annual product and service facts add exactly to that amount. This catches L3Harris Q4 2025 (ending 2026-01-02), whose Q4-dated row carries $21.865bn, the annual product-plus-service total. No replacement value is invented; the quarter stays missing until a supported calculation exists.
- **Registrant transition.** The predecessor history continues through the successor's first own filing, not merely the successor's first comparative. Overlapping successor comparatives become later versions of the predecessor quarter. ExxonMobil therefore retains CIK 34088's Q2 2025 through Q1 2026 and merges the new registrant's later comparatives instead of losing those quarters.
- **Split-year Q4 weighted shares.** When the existing restated-basis guard identifies a split-sized change, the earlier weighted-share YTD figure is put on the later filing's share basis by the measured ratio before the day-weighted Q4 subtraction. This fills NFLX, NOW and KLAC's Q4 shares and permits their existing net-income-to-common identity to derive Q4 EPS. It is not a split adjustment of the stored historical values.
- **Year-shifted later versions.** For revenue, net income and EPS only, a later 10-K version is refused when the filing's fiscal year does not cover the quarter and the value equals the next fiscal year's corresponding quarter value known before that filing. First-filed values are retained, and the next year's own later versions remain intact. Every removal is listed in `v33-repairs.json`.
- **Listed-class per-share facts.** Only the exact FSDS `ClassOfStock` axis of the reviewed listed class is read: Visa Class A, Hershey Common Stock, KKR Common Stock, Berkshire Equivalent Class B and Constellation Class A. Classes are never added together. Berkshire has no filed diluted Class B EPS/share count in this source, so those cells remain missing. Class facts are tie-out readable by `checks.py` and `compare.py`.

A full-value removal is accepted by the review runner only when it names a recorded annual-mislabel repair or, since 2026-12-08, a debt field that waits for its statement (`debt_tags_unconfirmed`, section 12); all other removals and every broken filing match stop the run. `v33-repairs.json` and each changed company file carry accessions, source values and rule evidence. QA, filing checks and comparison are required for both candidate universes, and the point-in-time gate over 2,000 audited reads for the Russell. v3.3 is not a model, factor or production promotion.

## 12. Debt read from the balance sheet's own lines (2026-12-08)

**The problem.** The three debt fields (`debtCurrent`, `debtNonCurrent`, `debt`) were read by a list of tags and by identities over them. A company's borrowings sit under many tags, its own included, and a tag reported in the notes is not always a line of the statement. The tag rule gave no total for one company-quarter in six in the S&P and more than one in four in the Russell. Where it gave one, the figure could be of another scope:
- Realty Income: 1.4bn in a quarter whose balance sheet prints 30.7bn.
- Con Edison: 350m against 25.7bn (its long-term debt line is tagged `LongTermDebtFairValue`).
- Ball: a combined-debt tag of 2m against 7,012m on the balance sheet.
- IBM: "current maturities + short-term borrowings" counted one line twice.

**The rule** (lab `src/fundamentals/face-borrowings.mts`, 27 tests; part of the v3.3 rules). SEC's data sets say which lines a filing prints on the statement itself, with each line's tag, label and place. So debt is read there first:

- **What is read.** Every 10-K and 10-Q of the data sets: the liabilities side of its balance sheet, line by line. The build writes the sums as fact rows `face:Borrowings`, `face:BorrowingsCurrent` and `face:BorrowingsNoncurrent`. The three debt fields read them before any tag (source `t:face:…`).
- **Which lines count.**
  - A line under one of the listed borrowings tags (`BORROWINGS_TAGS`, 86 tags).
  - A line under any other tag, mostly a company's own, when its label is made of borrowings words alone ("Long-term borrowings", "Senior notes and other debt") and the tag's own name says borrowings. A debt label on `AccountsPayableAndAccruedLiabilitiesCurrent` is a slip of the filing (PPG 2013), not a line to count. Equity, deposits, repurchase agreements and Federal Home Loan Bank lines are never read this way.
- **Which section a line belongs to.** A listed tag that names its section decides it. For any other line the label's own words come first ("current portion of", "less current maturities", "due after one year"), then the line's place between the statement's totals.
- **No double count.**
  - A printed total stands for the lines it adds.
  - A line that equals the line above it less the deduction lines between them ("Less: debt issuance costs", a hedge adjustment) covers the upper line: the net figure is the one counted.
  - A whole-debt line that equals all the other lines together is their total.
- **When the reading is refused.** The tag rules then stand as before. The cases:
  - the statement prints a borrowings line that neither test knows ("unlisted line": debt of consolidated funds, trust preferred securities, a line that mixes borrowings with other liabilities);
  - a line's amount is given only by a dimension;
  - a printed total does not add up;
  - the presentation lacks the statement's own totals.
- **No zero is inferred.** A statement without a borrowings line is recorded as "no line" and no value is written.
- **Parts stay as first shown.** The first statement that gives a date decides which of the three parts are read there. A later filing may restate them and never brings a part in.
- **Evidence.** Each company file lists every filing read (`faceBorrowings`): status, lines, sums, and how many borrowings tags the filing reports outside the lines read.

**Filings the data sets do not hold yet** (the newest quarter, and a few holes in history):

- **Carried over.** The filing is read by the lines of the company's latest data-set statement before it, with the filing's own amounts under those tags (`continueFaceBorrowings`). This is done only when nothing says the lines changed:
  - every line's tag is reported again;
  - no listed borrowings tag appears that the earlier filing did not report;
  - no line was read by its label (a company's own tag has no amounts outside the data sets).

  An annual report's notes are fuller than a quarter's, so for a 10-K the tags of the annual report before it count as known too.
- **Not carried over: each field must be confirmed.** A debt field is read by the tags and identities there only if they gave the statement's own figure for that field at the company's statement before, within 0.5% or $1m. A field they missed waits for the filing's statement. A total read as the sum of its parts waits with a part it takes. The company file marks the filing (`withheld`), and `v33-repairs.json` records each waiting field as `debt_tags_unconfirmed` with both figures. The refresh accepts these removals and no others.

**Tests** (2026-12-08, both standards' companies, before any publication).

History: 64,483 balance sheets of 10-K and 10-Q filings.

| Reading | Filings |
|---|---|
| read | 52,938 |
| no borrowings line | 5,252 |
| refused: unlisted line | 4,880 |
| refused: dimension only | 1,097 |
| refused: total does not add up | 136 |
| refused: no value | 134 |
| refused: incomplete statement | 46 |

Against the first-reported total of the published build, the readings are the same 40,186 times and give a figure where there was none 5,741 times. They are higher 5,491 times (2,505 of them by over 20%) and lower 1,330 times (69 by over 20%). The lower cases reviewed (ICE, Chevron, Lumentum, Incyte, Teradyne, Best Buy, Biogen, Houlihan Lokey) are the statement's printed lines; the tags had counted a line twice or held another scope. Lines read by label: 240 distinct labels in 176 companies.

Coverage, the builds with the rule against the builds before (share of company-quarters with a value):

| Field | S&P | Russell |
|---|---|---|
| `debt` | 84.1% → 89.6% | 71.3% → 82.3% |
| `debtCurrent` | 69.4% → 74.2% | 53.7% → 58.5% |
| `debtNonCurrent` | 79.8% → 84.3% | 68.5% → 75.2% |
| companies with a total in 90% of quarters or more | 343 → 377 | 312 → 384 |
| totals read from the statement | 83% | 78% |
| totals changed / added / removed | 4,672 / 1,863 / 19 | 4,607 / 4,051 / 17 |

No other field changes, and no filing match breaks. Every removal is a recorded waiting field.

Carry-over, tested by building the S&P without a data-set quarter and comparing with the statement's own reading:

| Quarter withheld | Filings | Carried | Carried and equal to the statement | Not carried |
|---|---|---|---|---|
| 2026 Q3 (10-Qs) | 466 | 368 | 367 (ADP differs by $1m) | 98 |
| 2026 Q1 (mostly 10-Ks) | 498 | 389 | 383 | 109 |

Without the previous annual report's tags the 10-K test carried 274.

Confirmation, on the 64 uncarried 10-Qs of the first test whose statement the full build reads: the tags gave 156 figures there, 30 of them wrong (not within 0.5% of the statement). With the rule 118 right figures are served and 8 wrong ones; 22 wrong and 8 right figures wait. Two stricter variants were simulated on the same filings: all three fields wait when one is missed, and the tags' source must also be the same. They served 23 and 12 fewer right figures than the per-field rule, and one wrong figure fewer.

Newest filings on 2026-12-08: the S&P has 509 filings outside the data sets (392 carried, 117 not) and the Russell 671 (519 and 152). The total debt of 16 S&P and 17 Russell newest quarters waits.

**Published 2026-12-08** by the gated refreshes, lab `ef83217`: S&P `standard/v3.3-20261208T150235Z` (15:10Z) and Russell `standard-r1000/r1-v3.3-20261208T151400Z` (15:26Z). Both repeat the candidates' counts above. Russell: the SQL audit rebuilt 1,999 of 2,000 sampled reads; the other one equals the build before (Universal Display's depreciation of 2023-09-30), so the point-in-time gate passed with one explained read, and the independent verification passed 8 of 8.

**Russell gates.** The SQL audit (`r1000-sql-audit.mts`) rebuilds `t:face:…` reads by writing the rule a second time: which filing, which date, which parts, known on which day, from the data-set statements and SQL's amounts. It shares only the reading of one statement with the build. A trial over 2,000 debt reads alone (of 82,038) rebuilt every one. Without this, each such read would count as "not comparable" and spend the gate's 20 explained reads.

**Known limits.**
- A refused statement keeps the tag rules, with their faults.
- A second line printed under the same tag with a dimension is not seen. Corebridge prints "Debt of consolidated investment entities" under `LongTermDebt` with a member: the reading gives 9,368m against the company's own total of 15,363m.
- A line read by its label cannot be carried over, so such a company's newest quarter is read by confirmed tags or waits.
- The confirmation looks back one statement. A tag that stops being reported between two quarters passes it (Qualcomm, Darden and Biogen in the test).
- **Next step:** read the newest filings' balance sheets from the filing's own XBRL presentation, the way the data sets are read. That ends both the carry-over and the wait.

**On the desk.** The company page shows the statement's figure with the note "added from the borrowings lines the balance sheet prints". A total of the short part alone is no longer marked partial when the statement was read. A quarter whose statement prints no borrowings line, in a filing whose notes report none, counts no debt (`noBorrowings`). A total that waits shows "n/a" with its reason (`debtWaits`).

## 13. Pre-tax income filed under another tag (2026-12-08)

**The problem.** `ebt` was read by three tag expressions, all named "…BeforeIncomeTaxes…". A number of companies file the same line of their income statement under a standard tag with another name, in every quarter or in some years. The field was then empty, and `ebit` and `ebitda` with it: 9.6% of company-quarters in the S&P and 9.5% in the Russell, and 83 of the 922 companies outside finance at the latest period. Examples: Procter & Gamble, Costco, Intuit, Illinois Tool Works, Dover, PayPal, Trane, Phillips 66.

**The rule** (lab `src/fundamentals/fields.mts`, `preTaxByTie`, 9 tests; source label `d0:ebt`). Where none of the three expressions gives a value, a figure under one of these tags is read as the pre-tax income, and only if it passes a test of the filing's own arithmetic:

- **Tags tried, in this order.**
  - `IncomeLossIncludingPortionAttributableToNoncontrollingInterest`
  - `IncomeLossAttributableToParent`
  - `IncomeLossFromContinuingOperationsBeforeIncomeTaxesDomestic`, only when no `…Foreign` figure is filed beside it (with one, the usual sum has already answered)
- **The test.** The figure less the period's tax expense must equal the period's income after tax. Where the filing reports equity-method income, the figure less tax plus that income may equal it instead (Kimberly-Clark and Conagra show it after the tax line).
- **Which income after tax.** The line that includes non-controlling interests when the filing gives one (`ProfitLoss`, `IncomeLossFromContinuingOperationsIncludingPortionAttributableToNoncontrollingInterest`). Only without one, the company's own share (`NetIncomeLoss`, `IncomeLossFromContinuingOperations`). A figure that ties to the parent's line alone while a whole line exists is refused.
- **Tolerance.** Two units of the figures' own rounding: $2m for figures in millions, $200,000 in hundred thousands, $2,000 in thousands, $2 otherwise.
- **What cannot pass.** A figure that is the net income itself, filed under one of these tags (seen at three companies): it less tax is not the net income.
- `ebit` (pre-tax income + interest expense) and `ebitda` follow as before.

**The rule's tags are read apart.** A first build that simply listed the new tags among the rule's inputs changed other fields at eleven S&P companies (depreciation, cost of revenue, operating cash flow, a whole extra quarter at one). The cause: every tag the build reads also takes part in finding each filing's period end, the comparative quarters and the breadth of a restatement. So a rule may now be marked `apart`: its tags are loaded beside the build's rows and answer that rule's lookups alone (`tagsReadApart`). `tagsRead()`, and with it the calendar, the comparatives, the restatement tests and the Russell SQL audit's own copy of them, stays as it was. The test `pre-tax-tie.test.mts` holds the five apart tags and that none of them is in `tagsRead()`.

**Test over the filings** (2026-12-08, every 10-K and 10-Q period of both standards' companies in companyfacts, before any build):

| Tag | Figures that pass | A usual pre-tax tag filed beside | Same figure | Different |
|---|---|---|---|---|
| `IncomeLossAttributableToParent` | 1,719 | 452 | 452 | 0 |
| `IncomeLossIncludingPortionAttributableToNoncontrollingInterest` | 1,805 | 632 | 501 | 131 |
| `…BeforeIncomeTaxesDomestic` alone | 1,992 | 148 | 141 | 7 |

The 131: Raymond James (75), whose usual tag leaves out the non-controlling interests' share, and Conagra (56), whose usual tag leaves out equity-method earnings. The 7 are two small filers. Refused: 128 figures that tie only to the parent's line while a whole line exists, and the net-income figures of three companies.

**Candidate builds against the published builds** (every field of every company compared):

| | S&P | Russell |
|---|---|---|
| `ebt`, company-quarters with a value | 90.4% → 92.4% (+668) | 90.5% → 92.1% (+600) |
| `ebit` | 69.5% → 71.3% (+590) | 66.6% → 67.7% (+415) |
| `ebitda` | 65.1% → 66.7% (+536) | 60.9% → 62.0% (+406) |
| quarters read by the rule, companies | 726 at 37 | 651 at 34 |
| companies that gain a full last year of pre-tax income | 20 | 19 |
| quarters that gain an earlier first version | 58 | 51 |
| values removed; other fields changed | 0; 0 | 0; 0 |

- **Earlier first version.** In those quarters the usual tag was first filed a year later, as a comparative. The quarter now starts with the figure of its own filing, on that filing's day, and the later figure follows as a restatement. The two are the same in 49 and 42 of the quarters. Where they differ, the later filing also restates the quarter's tax expense, net income or discontinued operations (Kimberly-Clark 2024: 577m first, 461m after a business moved to discontinued operations; Dell 2021, EchoStar 2019, Bath & Body Works 2020-21, DXC 2017, Perrigo 2016).
- **Russell SQL audit.** Run over every read of the rule in the candidate, not a sample: 691 of 691 rebuilt from SQL.
- **S&P companies with a full last year now:** DOV, ITW, ES, PG, PNW, PHM, INTU, NVR, COST, DECK, ON, CRL, NI, BR, TT, PSX, PYPL, LITE, CVNA, MRVL.

**Known limits.**
- A company that files the line under its own tag is not read: McDonald's and Oracle have no quarterly pre-tax income. That needs the statement's own lines, as section 12 does for debt.
- Still short of a full last year outside finance: 11 S&P companies and 30 Russell companies.
- Scope. The figure read includes the non-controlling interests' share, and equity-method income where the statement shows it before the tax line. A company whose usual tag has another scope (Raymond James, Conagra above) can carry both scopes in its history, each in the quarters where it was the one filed.
- The rule needs the period's tax expense and an income after tax. A quarter without either stays empty.

**On the desk.** The company page shows the figure with the note "the company's own figure, filed under another XBRL tag: it less tax expense is the period's income after tax" (source `tie:ebt`), not as a computed one.

**Published 2026-12-08** by the gated refreshes, lab `e20802e`: S&P `standard/v3.3-20261208T154555Z` (15:53Z) and Russell `standard-r1000/r1-v3.3-20261208T155441Z` (16:05Z). Both repeat the candidates' counts above, with no value taken away and no other field changed. Russell: the SQL audit rebuilt 1,997 of 2,000 sampled reads; the other three equal the build before (Annaly's depreciation of 2015-06-30, Clearway's investing cash flow of 2015-12-31 and Herbalife's operating cash flow of 2010-12-31), so the point-in-time gate passed with three explained reads, and the independent verification passed 8 of 8.
