# Standard fundamentals — how the series are built, checked and kept

The owner's order of 2026-11-12:
- **Step 1:** turn every company's raw SEC XBRL facts into one merged quarterly series per standard field, with typical names.
- **Step 2:** normalization, on his instructions.

This document is the process for step 1. With it, the build can be repeated for new quarters and for new companies, and the mistakes made on the way are not made again.

- **Code:** the lab repository `C:\dev\alpha-engine-lab\src\fundamentals\` and `tools\fundamentals\`.
- **Data:** `D:\research\alpha-engine\fundamentals\`.

## 1. What the series are

- **Fields:** 64 per company, named on the old database's (Tiingo's) statement codes, plus `goodwill` and `buybacks` (`fields.mts`). Each field lists the XBRL tags that carry it, in order of preference.
- **Tag expressions:** `A+B-C`, a sum of signed parts; `-Tag` negates; `custom:Name` is the company's own extension tag; `member:Member:Tag` (in overrides.json) is a standard tag's fact under exactly one member of one axis (section 24).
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
  - A statement that prints revenue both before and after excise (assessed) taxes gives the revenue after them, the smaller line (rule p2, section 22).
  - **Default:** when a filing prints some of the field's tags but none gives a usable value, no main-list tag is substituted. `STANDARD_STATEMENT_FALLBACK=1` explicitly permits the main list in that case; an empty printed set always uses the main list. Only the K36 all-company runner sets this option. The ordinary S&P refresh does not.
  - **R1000 component totals, off by default:** `STANDARD_COMPONENT_TOTALS_R1000=1` adds only the reviewed actual-total extension tags and disjoint component sums in `component-revenue.mts`. A component sum requires all its parts on the same income statement and direct-quarter values; it is never added to a total. A printed direct total takes precedence over year-to-date subtraction. Q4 may use the existing same-basis cross-tag calculation only from an actual total, with a prior total or the reviewed old lease component. There are no company-specific overrides and no ADC scale/basis repair. The K36 `--all` runner enables this option; the ordinary S&P refresh and the scheduled R1000 command leave it off. For an explicit reviewed R1000-only build, use `std-fundamentals-refresh.mts --r1000 --r1000-component-totals --no-publish --no-desk`; the flag is included in the R1000 input fingerprint and rejected without `--r1000`.
- **Banks:**
  - Revenue = net interest income + non-interest income (`derive`, `compete`).
  - It may replace a tag listed in `parts` (fee or lease revenue), and a figure read from a note where the statements print net interest income and non-interest income (rule p1, section 21); never a bank's own total line.
  - The first version took interest income + non-interest income (gross) for 13 financial companies.
- **Impossible values:** for fields marked `positive` (total assets and share counts), a zero or negative value is passed over for the next tag. Examples: a share class with 0 shares on the cover page; negative weighted shares from year-to-date differences.
- **Company-specific tags (`overrides.json`):**
  - **Order:** per company and field, tags tried either as a fallback (the default: only where the field's own tags give nothing) or first (a standard tag with another scope for that company), optionally limited to a range of quarter ends. An entry read first that gives a fourth quarter's year but not its nine months pairs that year with the nine months under the tags of the quarter before, ahead of the field's own tags (section 24).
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
  - PulteGroup's debt before 2026 holds only a small component. Corrected in the v3.3 builds from 2026-12-10 (section 12, known limits).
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
- **Listed-class per-share facts.** Only the exact FSDS `ClassOfStock` axis of the reviewed listed class is read: Visa Class A, Hershey Common Stock, KKR Common Stock, Berkshire Equivalent Class B and Constellation Class A, and since 2026-12-11 Baker Hughes Class A, Clearway Class C, ADT Common Stock, Coca-Cola Consolidated Common Stock (member `CommonClassUndefined`, from its 2020 filings on) and Ares (Class A in its 2019-2023 filings, Class A and non-voting common stock together from 2024 on). Classes are never added together. The data sets hold these five companies' EPS for classes only. For Clearway, ADT, Coca-Cola Consolidated and Ares they also hold each class's own share count, which is a part of the company's shares, so these four are read for EPS only (`LISTED_CLASS_PER_SHARE_ONLY`) and their share-count fields keep their own sources. A listed class may carry several names over the years, and a company its own per-share tags: Ares files its EPS on the partnership-unit tags (`NetIncomeLossPerOutstandingLimitedPartnershipUnitBasicNetOfTax` and the diluted one), read for its class and, for the quarters to March 2020 that companyfacts holds without a class, through its entry in `overrides.json`. Each addition was built against a control with the same settings, the same minute: Baker Hughes (lab `ec04c78`) eps +20 quarters and epsDil +12, one changed; Clearway and ADT (lab `7c6ff4e`) eps +44 and epsDil +51, seven of Clearway's 2016-2017 diluted figures changed from a derived figure to the filed one; Coca-Cola Consolidated (lab `f61017a`) eps +21 and epsDil +21; Ares (lab `68aca39`) eps +39 and epsDil +43, four of 2014-2015 changed from a derived figure to the filed one. Each added or changed value equals its filing except three that the comparison cannot match to a filing (Clearway and ADT), nothing was removed or broken, and the other listed-class companies rebuilt unchanged. The fourth quarters of Coca-Cola Consolidated and of Ares from 2020 stay empty: their 10-Ks file no quarter per-share figure and no class count is read. Published 2026-12-11 by the night's gated refreshes (S&P `v3.3-20261211T115711Z`, Russell `r1-v3.3-20261211T113725Z`; nothing removed or broken). Since section 26 (2026-12-11) a listed class's facts are also read from the newest filings' own XBRL until the data sets hold them, so the quarters to September 2026 (October at Coca-Cola Consolidated) hold the class's EPS; twelve more companies' classes are read since then, and a per-share figure is not derived from a class's count where the class's figure is not net income over it. The five companies' fourth quarters of 2025 still hold no EPS. Berkshire has no filed diluted Class B EPS/share count in this source, so those cells remain missing. Class facts are tie-out readable by `checks.py` and `compare.py`.
- **A listed class's per-share figure on another scale (rule c2, lab `7c6ff4e`).** A class's per-share fact that equals another filing's per-share figure for the same class and period (basic, diluted or both) times a thousand or a million, either way, with the same sign and within 0.5%, is that figure on another scale. It is put back by that factor when the other figure lies within 30 times of the median size of the company's listed-class per-share facts and it does not, and it is listed in `v33-repairs.json` (`listed_class_scale`). Clearway's 10-K for 2020 gives its 2019 quarters' Class C EPS a million times over (-60,000 for -0.06); those four facts are the only ones in all listed classes. The data sets hold no net income and share count of the class in the same filing to judge such a figure by (the scale step of v3.2), so another filing's figure is the yardstick. A figure that no other filing gives stays as filed.
- **A per-share figure without a class on another scale (rule c3, 2026-12-11, lab `1fa8847`).** Rule c2 for the plain EPS facts (`EarningsPerShareBasic`, `EarningsPerShareDiluted`, `EarningsPerShareBasicAndDiluted`), which the scale step of v3.2 judges only against net income and the weighted shares of the same filing. The three tags of a period are one yardstick (the basic figure settles the diluted one). A fact more than 30 times from the median size of the company's plain EPS facts is put back by a thousand or a million when another filing gives the same period's figure on the usual scale within 0.5%; the repair is the filing's own digits rescaled, and it is listed in `v33-repairs.json` (`per_share_scale`). The yardstick filing may be the later one: it settles the unit, not the figure. A figure that no other filing gives stays as filed. Section 27.
- **A share count on another scale (rule c4, 2026-12-11, lab `ea0c558`).** Rule c3 for the weighted counts and the count outstanding; a count is never put back below a million shares. Since c4, rules c2 to c4 measure only against a figure as filed (never one the scale step put back), and a filing's unit settled by another filing puts back the filing's other figures off the scale by the same factor (`unitOfFiling`). Section 28.

A full-value removal is accepted by the review runner only when it names a recorded annual-mislabel repair or, since 2026-12-08, a debt field that waits for its statement (`debt_tags_unconfirmed`, section 12), or, since 2026-12-11, a listed class's per-share figure no longer derived from the class's count (`listed_class_not_derived`, section 26); all other removals and every broken filing match stop the run. `v33-repairs.json` and each changed company file carry accessions, source values and rule evidence. QA, filing checks and comparison are required for both candidate universes, and the point-in-time gate over 2,000 audited reads for the Russell. v3.3 is not a model, factor or production promotion.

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
  - **Company entries, 2026-12-10** (lab `594dd46`, `e55205b`). Four S&P companies' refused statements are read by entries in `overrides.json`. In a candidate build against a control, only debt changed, and each value equals the debt lines its statement prints. Published by the nightly refresh in `v3.3-20261210T112422Z` (regression passed: nothing removed, nothing broken):
    - PulteGroup from 2022-09-30. Its Financial Services debt line moved from `LineOfCredit` to an own tag. Ten quarters had no debt, and the year-ends 2022-2025 held 31-77m, the unconsolidated entities' debt. The revolving credit facility is added where it is printed (319m at 2022-09-30).
    - CME from 2009-06-30. Performance bonds and guaranty fund contributions are not debt. 67 quarters had no debt, zero or the short-term line alone.
    - MetLife from 2025-12-31. The notes of its collateralized financing entities (own tag) count as debt, as with other companies' debt of consolidated investment entities. Its debt was 0.29-0.46bn against 20-22bn.
    - W. R. Berkley from 2025-03-31. Its 10-Qs swap the tags of the subordinated debentures and of other liabilities. Five quarters had no debt; its 10-Ks are read by the rule.
  - **Left.** Since 2024, 22 more S&P companies and 54 Russell companies have refused quarters whose debt is missing or comes from identities. Most of these lines are repurchase agreements, securitization vehicles and consolidated funds, and whether they belong in debt is a definition question. Some are plain misses, such as Avis's AESOP debt and CenterPoint's securitization bonds.
- `debtNonCurrent` taken from its identity (long-term debt less its current maturities) can be of another scope. PulteGroup's year-ends from 2021 hold 31-77m: the 10-K's `LongTermDebt` there is the unconsolidated entities' debt, and its balance sheet is unclassified. Seven more S&P companies have such a figure under a quarter of the debt their statement prints (HST, RJF, BXP, PLD, ESS, KKR, WELL). An entry cannot yet empty a field.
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

## 14. The statement's own lines, company by company (2026-12-08)

**The problem.** The desk's card "What the price assumes" needs capital spending and depreciation for every year of a company's record. On 8 December 56 S&P companies outside finance lacked one of them in some year (AMD, Exxon, Cisco, Marriott, Intuitive Surgical). A company that moves a line to its own extension tag, or to a standard tag the field does not list, leaves the field empty from then on. Pre-tax income had the same gap where section 13's rule cannot apply (McDonald's and Oracle file the line under their own tags).

**Company entries** (lab `src/fundamentals/overrides.json`, the mechanism of section 9). For every company-field still empty in the latest quarters, the SEC data sets' presentation table gives the statement's line, its printed label and its tag. The entry reads that tag, and its evidence names the filings, the labels and the figures. On 8 December 78 entries were added and one changed, at 75 companies (S&P and Russell): depreciation 42, capital spending 23, pre-tax income 12, operating income 1. The file holds 161 companies and 189 entries (94 and 111 before). The Russell standard reads the entries since lab `eff2b69`; its point-in-time gate lists the reads apart (`overrideReads`). `overrides.test.mts` refuses a company or a field named twice: JSON.parse keeps only the last block, and a second block for Ralph Lauren dropped its revenue entry of 2010-2011 in a candidate before the diff caught it.

**Traps, and how the entries meet them.**
- **A line that changes scope.** AMD's 10-K for 2024 prints the amortization of acquisition-related intangibles apart from "Depreciation and amortization"; before it one line held both. Marriott's 10-K for 2024 adds the depreciation classified in reimbursed expenses and restates 2022 and 2023 on that wider basis, while the 10-Qs before it keep the narrower one. A quarter's figure is a year-to-date difference, so quarters whose two figures would come from the two bases stay unread: AMD 2023 to the third quarter of 2024, Marriott the fourth quarter of 2023 to the fourth of 2024, GameStop's fourth quarter of fiscal 2025 (the 10-K's year less the 10-Qs' nine months is −0.3m). An entry ends inside a fiscal year only at such a break; otherwise it starts and ends with whole years (Ingersoll Rand's depreciation and amortization lines from 2021: the 10-Qs of 2020 split depreciation between cost of sales and administration, the 10-K for 2020 prints one line).
- **A sum that would count a line twice.** AMD's first reports for 2023 and 2024 carry the combined line beside a separate amortization figure in the notes, so a sum would double it; the entry adds the two lines only from the quarter the statement prints them apart.
- **Sign.** Avis files its vehicle depreciation with either sign over the years: `magnitude` (section 9). From its 10-K for 2024 AES files, beside the cash-flow line "Depreciation, amortization, and accretion of AROs" (`DepreciationAndAmortization`), the same figures negated under `DepreciationAmortizationAndAccretionNet`, off the statement; that tag is in the field's list and was read first, so every quarter from 2025 held a negative depreciation (2025 Q1: −337m) and EBITDA a fraction of itself (−17m for 657m). The statement's tag is read first from 2024 (lab `86e3e0d`); 2025's quarters sum to the 10-K's 1,457m.
- **Entries dropped after the check:** Axis Capital (the line's figures turn negative in quarters where the statement's are not) and F&G (the tag holds another line in some filings). Range Resources' pre-tax tag carried lines labelled income from operations before 2014: the entry starts there.
- **A standard tag of another scope read first** (`use: first`):
  - ConocoPhillips filed its proceeds from asset dispositions under `PaymentsForProceedsFromProductiveAssets` from 2022 to 2024, a tag in the capital spending field's own list: 2022 Q1 showed +2,332m of capital spending (the quarter's proceeds) instead of −3,161m, nine quarters wrong. Its line "Capital expenditures and investments" (its own tag) is read first from 2022.
  - American Electric Power's line is "Construction Expenditures" (`PaymentsForConstructionInProcess`, since 2009). The field's tags read its purchases of existing plants: "Acquisitions of Assets" to 2009 (70m in the nine months to 2009-09-30, against construction of 2,123m) and "Acquisitions of Generation Facilities" from 2024 (1,315m in the first half of 2026, against 5,606m); 2010 to 2024 had none. `PaymentsForConstructionInProcess` is no general capital spending tag (18 companies print it, most for buildings built for others or development costs), so it is AEP's entry, not the field's.
  - Dominion prints "Plant construction and other property additions (including nuclear fuel)" under its own tag from 2020 Q2. Companyfacts holds `PaymentsForProceedsFromProductiveAssets` for 2024 to 2026 Q1 at figures the statement does not print (2024: 12,427m against the line's 12,198m); 2020 Q2 to 2023 had none. Read first from 2020 Q2, the quarters sum to the 10-Ks' 6,020m for 2020, 10,211m for 2023 and 12,198m for 2024.
- **A name that looks standard.** Lockheed Martin's "Depreciation and amortization" line was filed to the third quarter of 2025 under `DepreciationAndAmortizationIncludingDiscontinuedOperations`, its own element (the data sets give the filing itself as the tag's version), so the entry writes it `custom:`. Sysco's own tag is spelt two ways (`...andAmortization...of...` to fiscal 2024, `...AndAmortization...Of...` in fiscal 2025): the entry lists both.
- **One line, two tags, and a part left out.** CME prints "Depreciation and amortization" and "Amortization of purchased intangibles" in every year since 2009 (10-K for 2009: 126.3m and 125.1m). The field read the first line alone to 2019 (2019 Q3: 41.4m for 121.2m), and from 2020 the 10-Qs tag that line `Depreciation` and the 10-Ks `DepreciationAndAmortization`, so the fourth quarters were empty. The entry reads the two lines' sum first in every year; in the 10-Qs from 2020 it finds nothing and the field's own `Depreciation` plus amortization answers. Semtech's 10-Qs tag its line `DepreciationDepletionAndAmortization` and its 10-Ks an own tag (the right-of-use amortization apart): the entry reads the 10-K's line, and the first three quarters keep the field's tag.
- **Russell companies' lines** (lab `c7f0a65`). Essential Utilities tags its whole capital spending `PaymentsToAcquireBuildings` from its 2019 10-Qs (the 10-K for 2018 gave 495.7m under the field's tag, the 10-K for 2019 the same figure under the new one, and 550.3m for 2019); its 8-K of 2026-03-25 carries American Water's figures under its registrant and is never read (no 10-K or 10-Q). Commerce (BigCommerce until 2025) filed its capital spending under `PaymentsToAcquireMachineryAndEquipment` to 2024. Crown Holdings tags its line `OtherDepreciationAndAmortization` (2024: 448m, the depreciation of 297m and the amortization of 151m its 10-K also gives).
- **Two lines that later become one.** Willis Towers Watson printed "Additions to fixed assets and software for internal use" (its own tag) and "Capitalized software costs" to 2024; its 10-K for 2025 prints one line, "Additions to fixed assets and software", and gives 2024 as their sum (245m). The entry adds the two lines for 2020 to 2024. Delta's entry adds its flight equipment and its other property (2026: 1,458m and 1,413m in the second and third quarters).

**The newest quarter needs the newest filing's own XBRL.** SEC's companyfacts never holds a company's own tags, and the data sets hold a filing only after the quarter it was filed in. So every entry that reads an own tag lacked the newest quarter for up to three months: on 8 December 36 of the 52 such fields at 50 S&P companies (Conoco's capital spending, Phillips 66's, Intuitive Surgical's depreciation, McDonald's pre-tax income, Apache's revenue). Before, the build read a filing's own XBRL only when neither source held it, and skipped it once companyfacts did.
- `edgar-own-tags-fetch.mts` (a step of both refreshes after the usual fetch): for each company whose entries read own tags in open quarters (`ownTagCompanies`, `own-tags.mts`, 3 tests), every 10-K/10-Q companyfacts holds, filed from the first day of the newest data-set quarter on and not in the data sets, is saved with SHA-256 evidence (`meta.purpose` "own tags"). A filing that fails is tried twice more, then skipped and listed in the step's output. First S&P run: 39 filings; the other 11 companies' newest filings were saved already (combined registrants companyfacts lacks) or are in the data sets (Oracle).
- `build.mts` reads only the own tags from a filing companyfacts holds (`ownTagRows`); the standard tags stay companyfacts', with its dates. When the data sets take the filing in, it is read there.
- **Russell** (lab `41203e1`): its newest filings are the approved scope of 42 (section 11), so the own-tag filings go to an archive of their own, `edgar-filings-r1000-own-tags` (`EDGAR_OWN_TAGS`), and the fingerprint lists each by the hashes of its meta and rows. First run: 17 filings for 17 companies, 32 values of the newest quarter.
- **Candidate against the published build** (77 companies: those with own-tag entries, those with saved filings, Conoco; every field compared): nothing removed; values added for the newest quarter at 37 companies (capital spending 7, depreciation 8, pre-tax income 6, cost of revenue 8, debt 2, interest 2, revenue 1, operating income 1, with the fields derived from them); changed: Conoco's nine quarters, CrowdStrike's depreciation of the quarter to 2026-10-31 (27.2m, a partial line on the standard tag, becomes 215.6m, the entry's three lines, as in the quarters before), Lennar's cost of revenue of the quarter to 2026-08-31 (now less its charitable contribution, as its entry's first expression reads every other quarter), and Devon's cost of revenue of 2025 Q3 as restated in the 2026 Q3 10-Q (2,479m, its parts taken from two filings, becomes 2,470m, all from the newest).

**A cash-flow tag filed only for whole years.** A company may tag a line one way in its 10-Qs and another in its 10-K: Arista's 10-Ks put capital spending on `PaymentsToAcquireProductiveAssets`, its 10-Qs on `PaymentsToAcquirePropertyPlantAndEquipment`; Alliant's, WEC's and Rockwell's 10-Ks do the same. A tag filed only for whole years gives no quarter by itself, so the build never listed it, and the fourth quarter stayed empty every year. Since lab `f84417d` such a tag (`annual` in `build.mts`) answers the fourth quarter's year-to-date difference across two tags (the x path of section 4), after every other tag, under three conditions, each set by a trial that failed without it:
- a cash-flow field only: an income statement is regrouped between 10-Q and 10-K (Waste Management's 10-K for 2012 split the "Operating" costs its 10-Qs filed into "Cost of services" and other lines: a fourth quarter of 1,110m for about 2,200m);
- the tag is a line the 10-K prints on the face of its cash-flow statement (the data sets' presentation table): a note's figure can be of another scope (Marriott's 10-K for 2014 printed "Depreciation, amortization, and other" at 148m; its notes' depreciation plus amortization of intangibles made 199m, a fourth quarter of 83m instead of 32m; Yum's lease revenue against nine months of total revenues made a quarter of −4.2bn);
- the fourth quarter's own year only (Kraft Heinz's 2015 third quarter took a nine-month tag against a six-month one).

The candidate against the published S&P build (every field): versions added capital spending 35, free cash flow 41, currency effect 41, dividends 12, and the other cash-flow lines at 33 companies; nothing taken away: 31 later versions of an unchanged value now come with the 10-K that first reported it, a year earlier; changed: Globe Life's net change in cash in the fourth quarters of 2016-2018, where the sum of the sections lacked the currency effect (2018: 33.9m becomes 43.6m, the 10-K's year of 2.5m less the nine months' −41.1m). The statement labels of the two tags were compared for all 147 values: the same line, worded alike or reworded ("Purchases of property, equipment and intangible assets" in Arista's 10-Ks).

**A change of registrant inside a fiscal year.** Exxon Mobil's new holding company (CIK 2115436) filed its first 10-Q for 2026-06-30; the 10-Q for the first quarter was the old registrant's (34088, `XOM_PRE`). The successor's first year-to-date figures (six months) had nothing to be differenced with, so its whole cash-flow statement of 2026 Q2 was empty (11 fields: operating cash flow, capital spending, dividends, buybacks...).
- Since lab `f84417d` the predecessor's 10-Qs of the successor's first fiscal year join the successor's rows (`predecessorSeamFilings`, `rules-v33.mts`, tested); the quarter they define keeps the predecessor as its registrant. Exxon gains 2026 Q2 (capital spending −6,527m = 12,997m less the first quarter's 6,470m). Exxon is the registry's only predecessor pair.
- The published build then showed a fault of the merge itself, there since the pair was joined: a successor's comparative of a quarter the predecessor reported was taken as a later version even under another line. Read alone, the new registrant's 10-Qs give 2025's cash only with restricted cash and its equity only with the noncontrolling interests (2025-03-31: 18,512m for 17,036m; 269,806m for 262,720m, the difference being the 7,086m of noncontrolling interests), so cash and equity of 2025's first three quarters carried a later figure of another line. Since lab `cc0a54d` such a comparative is a later version only under the predecessor's line and only where the value moves, as in one company's build (`mergePredecessorHistories`, tested). The six versions of another line are listed in the merge's repair record (`otherLineVersions`); 84 repeats of an equal value are gone; no quarter's value changes.

**On the desk.** The statements page says where a line read under a company's own tag comes from: "the line the statement prints, under the company's own XBRL tag AmortizationOfIntangibles", or, in a sum, names which parts are the company's own.

**Known limits.**
- No consolidated figure: Valero (by entity, its Diamond Green Diesel venture apart), Freeport-McMoRan (by segment, from 2026 Q2) and Antero Midstream (from 2021 Q3) tag capital spending only with a dimension; CMS Energy's 10-Ks for 2023 to 2025 tag it only by kind of spending (ongoing and the Covert plant purchase), so its fourth quarters are empty. None is summed into a total (section 12's rule for dimension-only debt).
- No line at all: Airbnb's cash-flow statement prints neither capital spending nor depreciation; Coinbase and AppLovin print no capital spending line in the later years, Royal Gold and Royalty Pharma none in any year, ACADIA none in five quarters of 2023 and 2024 and Doximity none in two of 2025 and 2026; Erie Indemnity prints no depreciation line, Royalty Pharma none before 2024. Nothing is inferred from an absent line.
- A line of a wider scope: Bentley Systems and Patterson-UTI print depreciation only together with impairments; Okta's own line holds accretion too (fiscal 2022: 108m against depreciation of 12.1m and amortization of 69m), and its `OtherDepreciationAndAmortization` starts with fiscal 2024. None is read as depreciation.
- Aptiv's 2026 Q2 and S&P Global's 2026 Q3 capital spending: the 10-Q restated the year on a new basis (a spin-off), so neither basis gives the quarter. Resideo, Middleby, Driven Brands and Etsy likewise: their newest 10-Qs restated the year (Resideo's nine months: 64m of depreciation, against about 150m before).
- A negative fourth quarter of depreciation, the 10-K's year on another basis or scope than the nine months before it: DuPont 2025 (−125m; its 2026 10-Qs restate 2025's first quarter at 160m against the 293m first filed), Teleflex and Nexstar 2025, Nordson's fiscal 2025 (−33.2m). The field reads them as filed; a sign gate for lines of one sign is the next rule (under v3.3 a value it removes must be listed in the build's repair record, or the refresh refuses the build).
- Vivmark Residential's 10-Q for 2026-09-30 renamed its own tags (capital spending under `PaymentsForCapitalExpenditures`; its cost lines' tags are absent): cost of revenue and capital spending of that quarter wait for the data sets.
- On the evening of 8 December the card "What the price assumes" lacks the years and the growth for 21 of the 957 companies outside finance because capital spending or depreciation is not read in some year of the record (64 of 922 before this round): AMD, S&P Global, AppLovin, Marriott, Airbnb, Valero, Freeport-McMoRan, Coinbase, CMS Energy, Erie Indemnity and Aptiv in the S&P 500; Okta, Royalty Pharma, Royal Gold, Bentley Systems, Antero Midstream, Etsy, Doximity, Patterson-UTI, ACADIA and Driven Brands among the other Russell companies.

**Published 2026-12-08.** Each by the gated refresh, its regressions 0 removed and 0 broken. S&P: `v3.3-20261208T221551Z` (lab `02552b8`), `v3.3-20261208T224232Z` (`63ec733`), `v3.3-20261208T233014Z` (`f84417d`), `v3.3-20261208T235143Z` (`cc0a54d`), `v3.3-20261209T000304Z` (`ee99263`), `v3.3-20261209T004851Z` (`72ea2bb`, section 15) and `v3.3-20261209T011229Z` (`86e3e0d`, AES). Russell: `r1-v3.3-20261208T222453Z` (`eff2b69`) stopped at the point-in-time gate (four reads of company entries that its audit could not repeat) and was not published; then `r1-v3.3-20261208T225205Z` (`41203e1`), `r1-v3.3-20261208T233845Z` (`f84417d`), `r1-v3.3-20261209T001628Z` (`c7f0a65`) and `r1-v3.3-20261209T005703Z` (`72ea2bb`), each passing the gate. The Russell desk files and the company profile were rebuilt by hand after the last.

## 15. A 10-Q that names an earlier quarter, and a period end after the filing (2026-12-08)

**The problem.** A quarter's number is the one its filing gives itself (the dei fiscal period that companyfacts carries). Some 10-Qs name an earlier quarter than they report: Essential Utilities' 10-Q for 2021-06-30 says "Q1" and reports six months; Honeywell's for 2021-09-30 (0000773840-21-000065) says "Q2" and reports nine, as do AT&T's and PPL's for the same quarter. The build then took the quarter's fiscal year as starting with the quarter itself, so the cash-flow statement, which is filed year to date only, had nothing to be differenced with: the quarter's operating cash flow, capital spending, depreciation and every other cash-flow line stayed empty, and with them every four-quarter figure that runs through the quarter. Counted by the spacing from the last fiscal year end, the published builds of 8 December held 24 such quarters at 21 S&P companies and 33 at 25 Russell companies; 21 and 22 of them had no operating cash flow (at 19 companies each), 15 and 13 of those since 2021.

**The rule** (v3.3, lab `72ea2bb`; `filedQuarterNumber` and `filingYtdQuarters` in `rules-v33.mts`, tested). A 10-Q labelled an earlier quarter than its own year to date is the quarter its year to date spans. The year to date is the longest span that at least five of the filing's own figures ending at its period end cover from the day after the last fiscal year end filed before it (within a week, for 52-53-week years), counted in whole quarters (within a quarter of a quarter, so 12-, 13- and 16-week quarters count). Two limits, each set by a case:
- a span from another day is a mis-dated context, not a year to date: Bio-Techne's 10-Q for 2017-09-30, its first fiscal quarter, dates its three months from 2017-01-01, and a first candidate without the condition made it a third quarter;
- a label later than the figures is kept: the fiscal year start then comes from the last year end anyway (AEP's 10-Q for 2021-03-31 says "Q3" and reads right).

A company that changed its fiscal year keeps a label its figures agree with (Deckers 2014), which the spacing between year ends would have got wrong. The build's index counts the quarters renumbered per company (`relabelled`).

**A filing's period end is never after the day it was filed** (`filingPeriodEnd`). A filing's period end is the latest day at least three of its figures end on. AES's 10-Q for 2025-03-31, filed 2025-05-01, also carries contexts ending 2025-09-30, so the quarter took that end: 2025-03-31 had no quarter of its own, and the first three quarters of 2025 no cash flows.

**Published against the builds before** (every field of every company; each publish equals its candidate value for value):
- S&P (`v3.3-20261209T004851Z` against `v3.3-20261209T000304Z`): 20 quarters at 19 companies renumbered (Honeywell, AT&T, PPL, Biogen, Blackstone, Skyworks, PPG, Stanley Black & Decker, PTC, AES twice, Incyte, Regency Centers, Labcorp, Take-Two, Arch Capital, VeriSign, Yum, Interactive Brokers, NXP). Operating cash flow is added at 23 quarters, capital spending at 22 and the other cash-flow lines with them. Changed: where a field had read a three-month note figure into the empty statement, the statement's line replaces it (Biogen's depreciation of 2022 Q2: 67.2m, the note's depreciation alone, becomes 134.8m; its stock compensation of −58.0m becomes 55.7m). Stanley Black & Decker's version of 2014-06-28 from its 10-K filed 2017-02-15, a copy of 2015's second quarter (revenue 2,866.9m, net income 227.2m), is now refused by the year-shift rule, which compares quarters of the same number. AES gains its quarter of 2025-03-31 (operating cash flow 545m, capital spending −1,254m, revenue 2,926m) and the cash flows of the next two quarters (976m and 1,297m). After the rule the spacing test finds three such quarters: Deckers' two of 2014 and Amcor's 10-Q for 2019-03-31, filed before its merger, in which no five figures span a year to date from the last year end.
- Russell (`r1-v3.3-20261209T005703Z` against `r1-v3.3-20261209T001628Z`; the point-in-time gate passed, 1,993 of 2,000 reads equal, the other 7 equal to the published build's or the company entries' inputs): 22 quarters at 19 companies renumbered (Houlihan Lokey, MSA Safety and Service Corporation twice; Essential Utilities, Crown Holdings, Wiley, Brunswick, Louisiana-Pacific, ICU Medical, Simpson Manufacturing, Euronet, Pioneer Natural Resources, RB Global, Knight-Swift, Ubiquiti, Antero Midstream, Revolution Medicines, YETI and Playtika once). Operating cash flow and capital spending are added at 27 quarters. Changed: stock compensation and depreciation read from the statement instead of a three-month note (RB Global, Wiley, YETI, Revolution Medicines, ICU Medical). A figure that first came a year later as a comparative now comes from the quarter's own 10-Q: Houlihan Lokey's net income of 2021-09-30 (112.9m, known from 2021-11-05 instead of 2022-11-03) and Simpson's stock compensation of 2021-06-30 (3.7m from 2021-08-06; the comparative a year later gave 3.3m). By the period-end limit Ionis's 10-Q for 2025-06-30, filed 2025-07-30 with contexts ending 2025-12-31, has its own quarter again instead of standing at 2025-12-31 as a second quarter, and three quarters of 2025 gain their cash flows; Euronet gains its quarter of 2011-12-31 (its weighted shares of 2012's fourth quarter, differenced by days, move by 0.004%). After the rule the spacing test finds 11 such quarters at 6 companies: ten read with their cash flows, two each at V.F., Under Armour, e.l.f., Kyndryl and Oshkosh in the year each changed its fiscal year end (as Deckers), and Virgin Galactic's 10-Q for 2017-09-30, filed while it was a blank-check company.

**Published 2026-12-08.** S&P `v3.3-20261209T004851Z`, Russell `r1-v3.3-20261209T005703Z` (lab `72ea2bb`); each equals its candidate value for value.

## 16. Two filings that store a line with opposite signs, and a successor's first quarter (2026-12-08)

**The problem.** A quarter a company files only inside a year to date (every fourth quarter, and the cash-flow quarters) is the difference of two year-to-date figures of one tag. Some filers store a line as a positive amount in one filing and with the statement's minus sign in the next, so the difference adds the two instead of subtracting them. Walt Disney's 10-K for fiscal 2024 stores its interest expense at −2,070m, its 10-Q for nine months at 1,538m: the fourth quarter came out at −3,608m. Crown Castle's 10-Ks store dividends paid below zero and its 10-Qs above: 2024's fourth quarter read 4,778m received instead of 680m paid. General Electric's buybacks of 2016's fourth quarter read 40,725m received; Chevron's capital spending of 2008's second quarter 13,423m (its 10-Qs of 2009 stored the first quarter's comparative at −4,452m and the six months' at 8,971m). The four quarters through such a quarter do not sum to the year the 10-K gives.

**The rule y1** (v3.3, lab `7561096`; `oneWayYtdDifference` in `rules-v33.mts`, tested). For the lines that go one way (capital spending, depreciation and amortization, dividends, buybacks, interest expense, cost of revenue, selling and administrative costs, research and development, preferred dividends), when the two year-to-date figures of one tag have opposite signs, each counts by its magnitude on the tag's own sign (a payment, an expense: above zero), whichever filing erred: Disney's fourth quarter is 532m, Crown Castle's 680m paid, Chevron's 4,519m spent. The four quarters through the year's last then sum to the 10-K's year. Each such quarter is listed in the repairs (`one_way_ytd_sign`, with both figures and their filings). Three limits, each set by a case:
- not stock pay: a reversal of accrued awards turns a quarter negative in fact, and can turn a year to date (Emerson Electric's quarter to 2020-03-31, −38m);
- not a tag that nets two things and so goes either way: payments less proceeds, and depreciation net of the accretion of investment discounts, which insurers and asset managers file below zero in most quarters (of the 15 quarters since 2023, Ameriprise in 15, W. R. Berkley in 14, KKR in 11);
- not a part of a longer expression of a company's own entry: NextEra's capital spending is its own lines less the proceeds of nuclear fuel and other items, whose parts net either way; a first candidate that read each part this way removed NextEra's capital spending for whole years.

**Tried and left out: refusing a quarter that goes the other way.** With both figures of one sign, a year smaller than its nine months gives a quarter below zero: DuPont's 10-K for 2025 gave depreciation and amortization of 647m for the year after it spun off Qnity, its 10-Q for nine months 772m with Qnity; Kosmos Energy's 10-K for 2024 gave 0 for the tag its 10-Q for nine months filled with 772m; Honeywell's capital spending of 2026-09-30. Candidates that refused such quarters removed 126 S&P and 144 Russell company-quarter values (with the fields formed from them), and they stay as the filings give them, for two reasons:
- some are real: National Fuel Gas's purchased gas was 228.7m for nine months of fiscal 2025 and 213.4m for the year; CVS's repurchases of 2023 stood at 2,018m for the first quarter and 2,016m for six months;
- a quarter formed by difference makes the four quarters through it sum to the 10-K's year, and refusing it empties every four-quarter sum that runs through it: Intuit's 10-Ks for fiscal 2022 to 2025 give a year of capital spending 10m to 17m below the nine months (fiscal 2023: 210m against 220m), and refused, those fourth quarters would have emptied its trailing free cash flow for four years. A bound on the size of a turn did not separate the cases either: against a usual quarter of the year so far, Intuit's turns run from 14% to 45%, National Fuel Gas's is 20%, DuPont's depreciation 48%.

The next step for them is a fourth quarter paired with nine months restated on the year's basis: DuPont's 10-Q for 2026-09-30 restates nine months of 2025 at 488m, a fourth quarter of 159m.

**A successor's first quarter starts the day after the predecessor's last** (lab `b4420ff`; `mergePredecessorHistories`, tested). Exxon Mobil's history joins its predecessor's (CIK 34088) and the new registrant's (2115436). The successor's own build had no quarter before 2026-03-31 and started it at its end less 91 days, on 2025-12-31, the predecessor's last day; no four quarters through it were contiguous, so every trailing-year and year-ago read was empty and the company page's profile read volatility only. The joined history now applies the build's own rule: a quarter 56 to 133 days after the one before starts the day after it (the merge repair lists it in `startFixedEnds`). Only Exxon Mobil's merged history had such a quarter in either set. Its candidate moved that one start and nothing else; the four quarters through 2026-09-30 read revenue of 396,627m (82,308m, 85,138m, 116,017m and 113,164m, each equal to its filing), net income of 40,622m and operating cash flow of 70,589m.

**Against the published builds** (every version of every field):
- S&P (candidate against `v3.3-20261209T011229Z`): 252 company-quarter lines at 75 companies are counted by magnitude; the latest value changes at 149, earlier versions only at the other 103. Nothing is removed and no filing match breaks; every changed version lies in such a company-quarter or a field formed from it (free cash flow, EBIT, EBITDA, issuance less repurchase of equity, net income to common and earnings per share), and no quarter's first value comes later. Since 2019, 31 repairs at seven companies: Crown Castle's dividends of the fourth quarters of 2023 to 2025 (679m, 680m and 465m paid instead of 4,767m, 4,778m and 3,695m received), Disney's interest expense of the fourth quarters of fiscal 2023 to 2026 (501m, 532m, 416m and 527m instead of −3,445m, −3,608m, −3,208m and −3,285m), Starbucks' buybacks.
- Russell (candidate against `r1-v3.3-20261209T005703Z`): 210 company-quarter lines at 78 companies; the latest value changes at 129. Nothing removed, no filing match broken, every changed version inside such a company-quarter. Since 2019, 50 repairs at 20 companies: Corteva's dividends of the fourth quarters of 2020 to 2022 (97m, 102m and 107m paid), Owens Corning's interest expense of the fourth quarters of 2024 and 2025 (60m and 64m instead of 356m and 448m), Cheniere's cost of revenue of 2023's fourth quarter (1,285m instead of 1,427m), Interpublic's buybacks.

**Published 2026-12-09** in the builds of section 18, S&P `v3.3-20261209T091315Z` and Russell `r1-v3.3-20261209T093215Z`.

## 17. A filing that writes a line with the other sign, and twelve companies' interest expense (2026-12-08)

**The problem.** Rule y1 mends a quarter formed from two year-to-date figures of opposite signs. A figure filed below zero stays as filed, and some filers turn a line's sign from one filing to the next: H&R Block's 10-Q for the quarter to 2026-09-30 gives interest on borrowings of −15.538m, and −17.402m for the same quarter a year before, which its 10-Q of 2025-11-06 gave as 17.402m. Sarepta's 10-Qs turn the sign every year or so; RBC Bearings' 10-Qs from 2025-10-31 store the interest expense below zero; Becton Dickinson's 10-Q for the quarter to 2012-06-30 gives depreciation and amortization of −383.559m for nine months.

**The rule y2** (v3.3, lab `69a0f5a`; `filingSignFlips` in `rules-v33.mts`, tested). A filing whose comparative stands below zero at about the magnitude an earlier filing gave above zero for the same span (within a tenth, since a restatement may come with the turn, or a thousand dollars of rounding) writes the line with the other sign. Its figures under that tag below zero count by magnitude; those above zero stay as filed. It applies to the one-way lines of rule y1 and to their own tags, whose amounts the taxonomy counts above zero:
- a field's single tags count as one line, and the earlier figure is looked for under the same tag first, else under another of them: Fortive's 10-Q for the quarter to 2025-06-27 gives −38.7m for 2024's second quarter under InterestExpense, which its 10-Q of 2024-07-24 had given as 38.7m under InterestExpenseNonoperating;
- filings are taken in filing order, each compared with the figures as turned before it: Sarepta's 10-Q for 2026's first quarter repeats 2025's at −4.503m, which the rule had turned to 4.503m, so it is turned as well;
- a filing that mixes signs keeps its figures above zero: Crown Castle's 10-K for 2019 gives interest on debt below zero for each quarter in a note and above zero for the years; Intercontinental Exchange's 10-Q for the quarter to 2015-06-30 gives 2014's repurchases at −645m, which its 10-K had given as 645m, and the six months' at 399m;
- a filing that also repeats a figure with the earlier sign (within a tenth) is left as filed, and so is a figure below zero whose filing repeats nothing with the other sign: Vertiv's net interest for 2026's first quarter, −4.4m, Kraft Heinz's "interest expense/(income)" of −31m for the quarter to 2026-06-27, Transocean's −20m for 2026's second quarter (its six months 256m against 276m for the first) are what the filings give;
- figures under 20,000 dollars are not compared.

Each turned filing is listed in the repairs (`filing_sign_flip`: the tag, the filing, the ends of its figures below zero, the comparative and the earlier figure it was set against), and each company's quarters whose value read a turned figure, directly or in a year-to-date difference, in one `filing_sign_flip_reads` repair. The Russell point-in-time gate counts both as repaired quarters. A first version that only the turn changed (the new value is the old one with the other sign) is a broken filing match the refreshes authorize (`unauthorizedV33Broken`): the quarter's end lies within five days of a turned end, or the company's entry for the field takes magnitudes; any other broken match still fails the regression check.

**Three companies' interest expense from the statement's own line** (overrides.json):
- Baxter: the field read InterestExpenseNonoperating from the quarter to 2024-09-30 on, a figure no statement prints (−10m to −18m a quarter in the 10-Qs; the 10-Q for 2025-03-31 gave it as 81m for that quarter). The statement's own line is "Interest expense, net" (InterestIncomeExpenseNonoperatingNet, filed negated: −64m for the quarter to 2026-06-30); 2024's four quarters on it, 78m, 86m, 87m and 90m as restated for Kidney Care, sum to the 10-K's 341m. Read first, negated, from 2024; 2023 and earlier keep the gross expense the filings gave (508m for 2023 against 439m net).
- TD SYNNEX: the field read the interest on borrowings in a note (InterestExpenseDebt) to the 10-Q for 2021-08-31 and nothing after, until the 10-K for fiscal 2025 began to file InterestExpenseNonoperating at 356.608m for the year but below zero for the quarters after it. The statement's line "Interest expense and finance charges, net" (−97.841m for the quarter to 2026-05-31, −356.608m for fiscal 2025) is read first, negated, from the fourth quarter of fiscal 2021, the first after the merger with Tech Data.
- LKQ: stores its interest expense below zero since the filings of 2023 (InterestExpense at 72.078m for 2021 in the 10-K for 2021, −72m for the same year in the 10-K for 2022; InterestExpenseNonoperating from the 10-K for 2024, −55m for the quarter to 2026-06-30). The statement's line "Interest expense" is read by magnitude from 2022.

**Nine companies whose statements print interest only on a net line, or under the operating tag** (overrides.json, lab `77a3b72`, read where the field's own tags give nothing). Without an interest expense and without an operating income line, EBIT (pre-tax income + interest expense) and EBITDA could not be formed, and the company page's quality score and the price card's operating figures were missing for them:
- the statement's net line, negated (interest expense net of interest income): Baker Hughes ("Interest expense, net", InterestIncomeExpenseNet), Emerson (from fiscal 2012; its 10-Qs for 2011's second and third quarters stored the line above zero), Nike ("Interest (income) expense, net": net interest income from fiscal 2024 to 2026, so the field is below zero in those years), News Corp (net income to fiscal 2017 and again from fiscal 2025), Textron (from 2022's fourth quarter; gross interest expense before), Sotera Health, and Eastman ("Net interest expense": EBIT then equals the statement's own "Earnings before interest and taxes");
- the gross line under InterestExpenseOperating, the tag CNH and Elanco moved to from the 10-K for 2024.

Each sign was checked on the statements: the net line stands below zero where the label says expense in every filing, and where it changes sign (Nike, News Corp) the statement ties to pre-tax income on the filed signs (Nike: all 29 spans of the data sets that print its lines). Rule y1 leaves the net interest tags to their filed signs, as it leaves payments less proceeds (`NET_ONE_WAY_TAGS`): a net line goes either way, and a year to date may legitimately turn (News Corp's 10-Q for 2025-03-31: 1m of income for the quarter, 2m of expense for nine months).

**Against the y1 candidates** (every version of every field): rule y2 changed 127 company-quarter lines of the one-way fields at 19 S&P companies (256 with EBIT, EBITDA, free cash flow and the other fields formed from them) and 137 at 23 Russell companies (328); none was left without a value. Against the published builds, 29 S&P and 19 Russell first values that equalled their filing's figure now differ, each the same figure with the other sign, in a turned filing's quarter or under a magnitude entry. The nine entries then add interest expense at 239 S&P company-quarters of five companies and 117 Russell company-quarters of four (717 and 350 lines with EBIT and EBITDA); nothing else changes.

**Published 2026-12-09** in the builds of section 18, S&P `v3.3-20261209T091315Z` and Russell `r1-v3.3-20261209T093215Z`.

## 18. A fourth quarter whose nine months are first filed a year later; three companies' fourth quarters (2026-12-08)

**The problem.** A fourth quarter is the 10-K's year less the nine months as known when the 10-K was filed. A registrant whose first quarterly report came after its first annual report has no nine months by then: Medline's 10-K for 2025 (2026-02-25) gives the year, and its nine months of 2025 first appear as the comparative in its 10-Q for the quarter to 2026-09-27. The same happens to a line the quarterly reports tagged otherwise until a later 10-Q repeated it under the 10-K's tag (Valero's capital spending of 2024). The fourth quarter stayed empty, and with it every four-quarter sum through it: for a new registrant, its latest trailing year. Of the 207 fourth quarters missing at 87 companies in the published builds (a third quarter and the next first quarter present), 42 had both figures under one tag with the nine months filed later.

**The rule y3** (v3.3, lab `9362d98`; `lateComparativeFact` in `rules-v33.mts`, tested). For a fourth quarter that nothing else answers (no tag of the field, no pair across two tags, no company entry), the year pairs with the first figure for the nine months filed after it, within the pairing window of 400 days, from a filing whose own period ends a year after the nine months (the next year's comparative), unless that filing restated broadly against what was known on the year's day (the same test as for any pair). The quarter is known from the later filing's day, never before. Each such quarter is listed in the repairs (`late_comparative`: the tag, both figures and both filings).

**Tried and left out: the rule for every quarter.** A first candidate paired any quarter this way and ahead of the other reads. It moved 6,578 S&P first versions earlier, 698 with another value, nearly all second and third quarters of 2009-2011: the first XBRL 10-Qs gave figures the next year's comparatives corrected (Waters' repurchases of 2009's second quarter came out with the other sign), and 97 latest values changed where another tag already answered (ONEOK's debt flows of 2025's fourth quarter). Hence the last pass, and the fourth quarter only.

**Three companies' fourth quarters** (overrides.json, read where the field's own tags give nothing), each checked against the filings' own sums:
- Estée Lauder: the 10-K for fiscal 2026 gives the year's net earnings (182m) under ProfitLoss and as net earnings to common, not under NetIncomeLoss, which its 10-Qs use; read as net earnings to common from fiscal 2026. Fourth quarter −116m; the quarters 47m, 162m, 89m and −116m sum to the year.
- Viatris: the 10-Ks give the year only as ProfitLoss (no non-controlling interests), the 10-Qs the nine months only as net earnings to common; its entry gains ProfitLoss, and the year pairs with the nine months across the two tags: fourth quarters of −765.6m (2023), −516.5m (2024) and −340.1m (2025).
- Casey's: every 10-K since fiscal 2020 files "Income before income taxes" under IncomeLossAttributableToParent (fiscal 2026: 937.023m; tax 222.575m; net income 714.448m), the 10-Qs under the usual tag. Fourth quarters from fiscal 2023, each the 10-K's year less the 10-Q's nine months: fiscal 2026 213.126m, less tax 50.442m, is the quarter's net income of 162.684m.

**Against the candidates before it** (every version of every field; the rule and the three entries together):
- S&P: the rule formed 752 company-quarter figures at 309 companies. 98 company-quarter lines gain a value (with the fields formed from them), 1,104 gain an earlier first version (the quarter known from the later 10-Q instead of the next 10-K), the same value in all but 108, where a later filing restated the quarter: Intercontinental Exchange's fourth quarter of 2013 is first 733m of revenue, then 654m as its 10-K for 2014 restated 2013. Five latest values change: issuance less repurchase of equity takes the repurchases the rule formed (Charles Schwab's fourth quarter of 2025: 15m before, −2,750m with its 2,765m of repurchases), and Hewlett-Packard's interest expense of fiscal 2012 (two tags of different scope: 248m on one tag instead of 214m across the two). Nothing is removed and no first version comes later.
- Russell: 1,039 figures at 404 companies; 164 lines gain a value, 1,345 an earlier first version (213 with another value), five latest values change (all issuance less repurchase of equity or a total formed from the rule's lines), nothing removed, no first version later.
- The latest four quarters become complete for 18 field-years at eight S&P companies (Estée Lauder's and Viatris's net income, Casey's, Royal Caribbean's, Ford's and Texas Pacific Land's EBIT, Church & Dwight's operating cash flow, CRH's depreciation) and 47 at seven Russell companies (Medline, Versant, SharkNinja, Central Bancompany, Pinnacle Financial, QuantumScape, Rocket Lab: revenue, net income, cash flows and the rest of their first fourth quarter). None loses one.

**Gates** (candidates `lcsp3` and `lcr1c` against the published `v3.3-20261209T011229Z` and `r1-v3.3-20261209T005703Z`): QA and checks clean; no value removed; the 29 S&P and 19 Russell broken filing matches are rule y2's turns, all authorized; the regression simulation passes; the Russell SQL audit (10,707 queries) and point-in-time gate pass, 6 reads explained (four by the v3.3 rules, two equal to the published build), none unexplained.

**Still missing** (by neither): a 10-K that gives the year only by dimension (L3Harris's revenue for 2025 as product and service revenue, with no total), a 10-K that restated the year's own basis (Honeywell's and Occidental's 10-Ks for 2025: the pairs for that quarter are refused by section 4's restated basis; the next step is the nine months restated on the year's basis), new registrants whose year came in a Form 10 (FedEx Freight), and companies' own fiscal calendars (RBC Bearings' 2022, Vroom's fresh start in 2025).

**Tried and left out (2026-12-11): a pair refused for its basis, kept when the next year's 10-Q gives the nine months again unchanged.** Trex's 10-K for 2025 restated 2024 (cost of sales 16.23m lower), so section 4 refuses its year less the nine months of 2025 as filed in its 10-Q; its 10-Q of 2026-11-04 gives those nine months again unchanged. The candidate paired such a year with its nine months from that later 10-Q's day (the fourth quarter only, the last pass, as rule y3), and refused it as well when a filing after the year's report gave another of the year's earlier figures (a quarter, the half) with another value: Applied Digital's 10-K for fiscal 2025 gave the year's revenue as 144m, less than its nine months of 177m, and its next 10-Qs gave the first quarter and the half again as 35m and 71m (first filed as 61m and 125m), which without that test made a fourth quarter's revenue of −33m. Against a control built the same minute, the S&P gained one value (Newmont's currency effect on cash of 2016's fourth quarter) and an earlier first version for 31 company-quarter lines: 19 with the same value, 9 that the next 10-K restated slightly (Sherwin-Williams' 2018, Nike's fiscal 2013 and GE's 2011: by at most 2%, or $0.1m), and 3 wrong, as the next 10-K showed: Weyerhaeuser's depreciation of 2016's fourth quarter 84m (the next 10-K gave the year so that the quarter is 137m) and the EBITDA formed from it, and Sempra's preferred dividends of 2019's fourth quarter −106m (later 35m). On the day of the later 10-Q nothing tells these from Trex: the year's own figure was the one off the basis. The gain is a quarter known some four months before the next 10-K pairs it; one wrong figure in ten is too high a price, so the rule is left out (the patch is kept in `D:\research\alpha-engine\fundamentals\review-late-basis\y3-extension-withdrawn.patch`). Trex's fourth quarter of 2025 forms when its 10-K for 2026 gives the year again, unless that report restates the year.

**Published 2026-12-09.** By the gated refreshes, run on request once lab main moved to `1fc4003` (fundamentals code `9362d98`), together with rules y1 and y2 (sections 16 and 17): S&P `v3.3-20261209T091315Z` (regression: nothing removed; its 29 broken filing matches are rule y2's turns, authorized) and Russell `r1-v3.3-20261209T093215Z` (19 such matches; the point-in-time gate passed, 1,993 of 2,000 reads equal and 5 differences explained, none unexplained; verification passed). Each equals its candidate value for value apart from the night's new filings, which only add: S&P 151 figures, the quarters of Dell to 2026-10-30, Lululemon to 2026-11-01 and Casey's to 2026-10-31; Russell 271 figures, the quarters to 2026-10-31 of UiPath, GameStop, Ollie's, Samsara and Sunbelt Rentals (also its quarter to 2025-10-31, the new 10-Q's comparative), and nine figures of GameStop's three quarters before.

## 19. Open: revenue figures the forecast scripts found (2026-12-10)

**What this is.** The forecast scripts (lab `src/engine2/figures/forecast_scripts.py`, set-up `docs/forecast-scripts-ib2-2026-12-10.md`) read every filed version of the quarterly revenue of every company on the desk: 66,355 quarters of 1,174 companies in the builds `v3.3-20261209T115118Z` and `r1-v3.3-20261210T080935Z`. Reading them company by company showed figures that are not the quarter's revenue. Nothing in the standard is changed by this section: it is the list, for a rule to come. Every figure and filing date is in `D:\research\alpha-engine\engine\figures\ib2\standard-revenue-findings.json`. The forecast scripts guard themselves (changes 1 and 9 of their section 11); every other reader still gets the figures as they stand.

**Later versions the scripts leave out: 59 at 30 companies.** A later version beyond three times the first filed figure that does not stand within three times of the company's newest first reported quarter at its own filing date:
- a part of the revenue: Salesforce, nine quarters from 2012-01-31 to 2014-10-31, each with a version of 37.6m to 95.1m filed 2015-03-06 beside a first figure of 632m to 1,384m;
- a figure below zero: General Dynamics 2017-12-31 (−7,078m filed 2018-10-24 beside 8,277m), PPG 2017-12-31 (−7,580m beside 3,682m), News Corp 2018-06-30 (−6,274m beside 2,693m), Lululemon 2011-07-31 (−212.3m beside 212.3m), and one each at Wintrust, Brighthouse and White Mountains, two at Assured Guaranty;
- other units: MKS 2017-03-31 and 2018-03-31 (437,153m and 554,275m beside 437.2m and 554.3m), FactSet's four quarters of fiscal 2018 (0.33m to 0.35m beside 329m to 346m), Iridium 2017-03-31 and 2018-03-31 (81,773m and 89,742m beside 104.4m and 119.1m);
- zero: Commerce Bancshares (three quarters of 2013), Churchill Downs (three), Cheniere (two), Alaska Air (one);
- another figure: General Electric 2015-12-31 and 2016-12-31 (2,585m and 2,649m beside 30.5bn and 30.2bn), Intercontinental Exchange 2017-12-31 (227m beside 1,439m), Entergy 2016-12-31, KBR 2012-03-31, Camden's two quarters of 2018, IREN 2025-09-30;
- versions that may be a recast the scripts' rule does not recognise: Liberty Media's four quarters of 2012, Knight-Swift's first two of 2017, MSG Knickerbockers' three of 2018 and 2019, Roivant 2024-06-30, Sphere Entertainment 2020-12-31;
- and the quarter's own revenue, left out because the first filed figure is in other units (below): IES two, Kimberly-Clark two, Southwest one.

**A later version that is the quarter recast: 112 versions at 35 companies.** The year-ago quarter filed again after a spin-off, a merger or a business sold (DuPont 2018-19, ConocoPhillips 2011-12, ITT 2011, Murphy Oil 2012-13, Erie 2014-15, Aimco 2019-20, T-Mobile 2012-13, EchoStar 2022-23, TDS 2024-25). The standard holds each as a version of the quarter and does not say that the perimeter changed. A few of the 112 are the quarter's own revenue after a first figure that was not (BankUnited, Vici, Net Lease Office Properties, Salesforce 2015-01-31: below). 18 are neither: versions in other units at Agree Realty (seven), IES (six) and Southwest (two), the year's revenue in a quarter's place at Labcorp 2014-03-31 (6,011.6m, the sum of the year's four quarters) and Tractor Supply 2020-12-26 (10,620.4m, the same), and another figure at Salesforce 2014-01-31 (3,894.8m beside 1,145.2m).

**A first filed figure in other units: 9 quarters at 5 companies.** Southwest 2011-06-30 and 2011-09-30 (0.0041m and 0.0043m first; 4,136m and 4,311m later), Kimberly-Clark 2009-03-31 and 2010-03-31 (0.0045m and 0.0048m filed 2010-05-07; 4,493m and 4,835m filed 2010-05-14), IES 2013-06-30 and 2013-09-30 (0.12m each; 121.6m and 123.8m filed 2014-01-06), BankUnited 2011-03-31 and 2012-03-31 (0.18m and 0.17m filed 2012-05-10; 176.6m and 174.2m filed 2013-02-25), Agree Realty 2012-12-31 (0.0096m; 9.3m filed 2014-03-07). Counting later versions too, 31 quarters at 8 companies hold positive versions 500 times apart.

**A first filed figure below zero, with the quarter's revenue as a later version: 14 quarters at 8 companies.** Wintrust's fourth quarters of 2011 to 2015, 2023 and 2024 (−477.7m to −1,561.5m first; 169.6m to 638.6m later), MDU 2024-12-31 (−1,528.5m; 535.5m filed 2026-02-20), Coeur 2011-12-31 (−527.4m; 246.9m), RenaissanceRe 2010-12-31, A. O. Smith 2010-12-31, Freedom Holding 2022-03-31, and the same figure with the other sign at MGIC 2010-06-30 (−406.4m; 406.4m) and Lululemon 2012-07-29 (−282.6m; 282.6m). In all 59 quarters at 30 companies are first filed below zero (AGNC 12, Wintrust 7, Assured Guaranty 3, Brighthouse 3); whether the others are the filed line itself was not checked.

**A first filed figure of zero where the company had revenue.** 304 quarters at 33 companies are first filed as zero, most of them at a company before its first sales or a shell before its merger (Viking, Iovance, Madrigal, Vertiv, WillScot). Not so: Commerce Bancshares, zero in 39 quarters between 2014-03-31 and 2026-09-30 while its 31 other quarters hold a median of 265.7m (read from its statement's lines by rule p1, section 21); and single quarters inside a series, each with the quarter's revenue as a later version: Eaton 2012-09-30 (3,950m), Medtronic 2015-01-23 (4,318m), Baker Hughes 2017-06-30 (3,010m), Perrigo 2013-09-28 (933.4m), Primo Brands 2024-09-30 (1,305.1m).

**A first filed figure that is another figure.** Salesforce's quarter to 2015-01-31 (5,113.0m first, which is not the year's revenue either; 1,444.6m filed 2016-03-07; the quarter before it 1,383.7m), Net Lease Office Properties 2023-12-31 (175.0m first; 46.4m filed 2025-02-27; the quarters beside it 43.1m and 44.0m), Vici 2017-12-31 (11.5m first; 187.6m filed 2019-02-14). By the same test (the first figure stands with none of the quarters on either side, a later version with most of them) 26 quarters at 20 companies in all, the below-zero and zero quarters above among them.

**A later version taken from another element: 378 of 10,201 later versions, at 107 companies (found the same day, after the paragraphs above).** A later version of a quarter's revenue filed under another element than the quarter figure first reported in the same filing: it is another line, not that quarter restated (Hasbro). 276 of the 378 stand more than 0.005 (log) from the version before, at 86 companies; most often Murphy Oil (16), Aimco (13), Cheniere, VF, Starbucks and Crown Castle (8 each). The forecast scripts do not read them (set-up ib2, amendment 13a); the standard still holds them as versions.

**The cause of Salesforce's first figure.** The 5,113.0m first filed for the quarter to 2015-01-31 (above) is the year's `SalesRevenueServicesNet` less three quarters of professional services.

**Quarters with no year-ago revenue known before their report: 82 quarters at 56 companies.** Each holds enough earlier quarters for the scripts' record, yet no year-ago revenue is known before the eve of its report, so it is not scored. In 40 of them the year-ago quarter's first version is dated after that eve (the standard formed the quarter from a later filing); the others hold a year-ago revenue of zero or no year-ago quarter.

## 20. Interest expense under the 2024 taxonomy's operating line (2026-12-11)

**The problem.** 348 companies of the published builds (S&P and Russell together) held no interest expense in any of their last four quarters. 76 of them file their interest expense under InterestExpenseOperating, most from their filings of 2024 on: the banks, card issuers and brokers (JPMorgan's InterestExpense ends with the quarter to 2024-03-31 and its InterestExpenseOperating runs from the comparatives of 2022 to the quarter to 2026-09-30), Realty Income, Invitation Homes, Quest Diagnostics, Jack Henry, Coherent. The field read InterestExpense, InterestExpenseNonoperating, InterestExpenseDebt and InterestAndDebtExpense, so those quarters stayed empty, and with them EBIT (pre-tax income + interest expense) and EBITDA. Two companies had company entries for the tag (CNH and Elanco, section 17); the bank revenue identity already read it.

**The change** (lab `637b2ba`, `fields.mts`, tested in `fields.test.mts`). InterestExpenseOperating is a tag of the field, after the general and non-operating lines and before the note tags. A first candidate put it last, behind the note tags: at Fifth Third the quarters to 2024-06-30 and 2024-09-30 kept InterestAndDebtExpense at 2m, while its 10-Q prints "Total interest expense" as InterestExpenseOperating, 1,233m and 1,248m. With the statement's line ahead of the note tags, four companies' quarters move from a note tag to the line their statements print as interest expense: Fifth Third, Aflac (49m to 50m a quarter, InterestExpenseDebt before), Equitable (InterestAndDebtExpense: 63m to 62m for 2024's second quarter, 60m to 55m for its third) and TPG (InterestExpenseDebt: 7.1m to 8.5m for 2023's second quarter).

**Against controls built the same minute** (every version of every field; candidates `review-intexp/sp-b` and `r1-b`): only interest expense, EBIT and EBITDA change. S&P: 286 quarters of interest expense added at 31 companies (269 EBIT, 259 EBITDA); 19 changed at six companies, each an earlier first version of the same value (Eaton, Brown & Brown, LyondellBasell and CrowdStrike filed InterestExpenseOperating in their reports of 2024 and early 2025, and the same figures under InterestExpenseNonoperating a year later) or a note tag replaced as above. Russell: 718 added at 84 companies; 54 changed at twelve, the same ways, besides one earlier first version that a later report restated (22.548m, later 22.474m) and one company's quarters read under the operating tag at the same value. Nothing removed or broken (compare.py). The last four quarters of interest expense become complete at 30 S&P companies and 52 other Russell companies. The added quarters continue each company's earlier figures (JPMorgan 24,356m for the quarter to 2024-03-31, then 25,767m; Bank of America 22,253m, then 23,152m).

**Not changed.** 146 of the 348 filed a net line since 2025-06 (InterestIncomeExpenseNonoperatingNet, interest expense less interest income), which is not the field's gross figure; seven companies read such a line through their entries (section 17). Others give no quarter of their own under the field's tags: W. W. Grainger, Altria and AutoZone file InterestExpenseNonoperating with no three-month figure.

**Published** the same morning: the scheduler's Russell run (`r1-v3.3-20261211T130544Z`, its point-in-time gate passed) and an S&P refresh run by hand (`v3.3-20261211T131829Z`), each with nothing removed or broken.

## 21. A bank's revenue read from a note: rule p1 (2026-12-11)

**The problem.** A bank's revenue is net interest income + non-interest income (the identity, `derive` with `compete`). The identity replaced a tag only when the tag carries a part of the field (fee or lease revenue, `parts`). Where a bank's income statement prints no revenue line, the statement-line rule (section 4, Revenue) has no printed tag to keep to, and a Revenues figure from a note stood as the quarter's revenue:
- Zions prints net interest income and total noninterest income and no revenue line. From its 10-Q for 2024-09-30 on, it files only its customer-related fees under Revenues, in a note (161m for that quarter; the field read RevenuesNetOfInterestExpense, 742m to 777m, before). Nine quarters stood at 158m to 192m; the identity gives 792m to 1,137m (the quarter to 2026-06-30 holds 269m of securities gains).
- Commerce Bancshares files Revenues of zero in its 10-Qs: 39 quarters first filed as zero from 2014-03-31 to 2026-09-30, and later versions of zero for three quarters of 2013 (section 19).
- Northern Trust's fourth quarters of 2009 to 2011 were the 10-K's year of Revenues less nine months of Revenues from the 10-Qs, which filed it on a fully taxable-equivalent basis (28.8m above net interest income + non-interest income over 2010's nine months): 867.3m for 2010's fourth quarter against 896.1m on one basis (net interest income 918.7m − 696.7m, non-interest income 2,729.0m − 2,054.9m).

**The rule** (lab `73ef562`, `build.mts` with `statement-selection.mts`, tested in `statement-selection.test.mts`). A competing identity also replaces a value read from a note, when it is larger by more than 0.1% (`NOTE_ROUNDING`):
- every filing the value was read from is held by the SEC's data sets, and at least one of them does not print its tag on its income statement (`noteFigureGivesWay`);
- every filing the identity's figures come from prints their tags there;
- a filing after the newest one the data sets hold reads as that one (`statementLinesAt`), so the newest quarter is judged by the company's last statement in the data sets; an earlier filing they do not hold, and a company they hold nothing of, is not judged;
- a tag named by the company's own entry in overrides.json stays; a value within 0.1% of the identity is the same figure, rounded (Associated Banc-Corp's Revenues stand 1 thousand below it in five quarters).

**Tried and left out.**
- Judging the value by the statement of the day it is read on, not of the filings it came from: American Express's quarter to 2017-03-31 took the restated 8,709m on 2018-04-25 (right: that 10-Q prints net interest income 1,502m and non-interest revenues 7,207m for it), then fell back to 7,889m on 2018-07-24, when no filing restated it.
- Taking a filing the data sets do not hold as printing nothing: in the Russell build, whose data sets hold none of the S&P companies' filings, State Street's quarter to 2023-09-30 became 2,985m against the 2,691m its statement prints as total revenue (its NoninterestIncome is total fee revenue, 2,361m, and that quarter's 294m loss on securities sales stands outside it), its fourth quarters of 2019 and 2020 became 9,784m and 9,996m, and Citigroup's and Morgan Stanley's later versions moved by up to 0.9bn. Synovus, whose filings the data sets do not hold either, keeps its note's figures for 2019 to 2024 (about 200m a quarter against about 500m); it is in neither published standard.

**Against controls built the same minute** (every version of every field; `review-bankrev/sp-p3` and `r1-p3`): only revenue changes. S&P: four values at two companies, Northern Trust's three fourth quarters and BNY's quarter to 2015-09-30, which gains the 3,812m its 10-Q of 2016-11-08 prints as total revenue (net interest revenue 759m and fee and other revenue 3,053m, restated from 3,036m). Russell: 51 values at two companies, Commerce Bancshares (42 quarters, none left at zero) and Zions (nine). Nothing added, removed or broken. First Horizon's 407m for its quarter to 2026-09-30 stays: it is the quarter's revenue (net interest income 683m, non-interest income −276m).

**Published** by the next gated refreshes: the commit changes the code fingerprint, so both rebuild.

## 22. Revenue after excise taxes: rule p2 (2026-12-11)

**The problem.** A distiller's, brewer's or tobacco company's income statement prints its sales, the excise taxes on them and its net sales after the taxes. The statement-line rule (section 4, Revenue) took the largest line printed, the sales before the taxes, while the companies' releases and the analysts give the net sales: the forecast scripts' revenue for Brown-Forman's quarter to January 2027 stood at $1.40bn against the analysts' $1.06bn. Since 2018 these statements tag the two lines with RevenueFromContractWithCustomerIncludingAssessedTax and RevenueFromContractWithCustomerExcludingAssessedTax:
- Brown-Forman's 10-Q for 2026-07-31: sales 1,181m (including), excise taxes 270m, net sales 911m (excluding); Constellation Brands' for 2026-05-31: 2,590.4m, 157.7m, 2,432.7m.
- Philip Morris printed both until its 10-Q for 2023-03-31 (revenues including excise taxes 19,318m, net revenues 8,019m) and only the net revenues after it: its series fell from about 20bn to about 9bn a quarter in 2023 with no change in the business.
- Molson Coors tags its sales of 3,604.4m (10-Q for 2026-06-30) as excluding and its net sales of 3,096.5m as including.

Before 2018 the same companies printed the net figure under other tags or not at all: Brown-Forman's "Net sales" on SalesRevenueGoodsNet included the excise taxes printed on the next line until 2016, Philip Morris's "Net revenues" on SalesRevenueNet included them until 2017, and Constellation Brands printed its net sales on its own SalesRevenueNetOfExciseTaxes. Boston Beer prints its net revenue under Revenues and its revenue before the taxes under the including element.

**The rule** (lab `4425ae4`, `build.mts` with `statement-selection.mts`, tested in `statement-selection.test.mts`):
- where the statement prints both assessed-tax elements, the revenue is the smaller of the two, whichever element carries it (`afterAssessedTaxes`); equal figures leave the statement-line rule's choice (eight Russell quarters at three companies tag one figure with both);
- a filing newer than the SEC's data sets is read with the company's newest statement in them (`statementLinesAt`, as in rule p1), so the newest quarter does not fall back to the sales before taxes (a first candidate did: Brown-Forman's 10-Q filed 2026-12-03 and Constellation Brands' filed 2026-10-07 put six quarters each back at the sales before taxes);
- the quarters before the statements printed both elements take company entries in overrides.json, each with its statement lines as evidence: Brown-Forman to 2018-04-30 and Philip Morris to 2017-12-31 (the excluding element where a later filing restated the quarter, else SalesRevenueGoodsNet or SalesRevenueNet less ExciseAndSalesTaxes), Constellation Brands to 2018-02-28 (the excluding element, else its own SalesRevenueNetOfExciseTaxes), Molson Coors from 2018-06-30 to 2021-03-31 (its net sales on the including element), Boston Beer throughout (Revenues).

**Left open.**
- Molson Coors before 2018-06-30: its 10-Qs put the sales before taxes under SalesRevenueGoodsNetExcludingExciseAndSalesTaxes and the net sales under SalesRevenueGoodsNet, its 10-Ks the other way round, so no tag gives the net sales in both. Those quarters stay as they were: the first three of a year net as first filed, the fourth and the later versions before the taxes.
- Altria prints its net revenues including excise taxes and the taxes as a cost below the cost of sales, with no line after them: its revenue stays the statement's line (the forecast scripts' $5.82bn against the analysts' $5.18bn for the quarter to December 2026). Refiners and retailers whose revenue includes excise taxes (Valero, Murphy USA) print no line after them either.

**Against controls built the same minute** (every version of every field; `review-bankrev/sp-p2f` and `r1-p2f`): only revenue changes. S&P: Brown-Forman's 70 quarters (2009-07-31 to 2026-10-31; 2026-07-31 911m, 2016-07-31 661m against 856m) and Constellation Brands' 69 (2009-08-31 to 2026-08-31), every quarter of each, and Philip Morris's 60 from 2008-06-30 to 2023-03-31 (its later quarters were net already; 2022-06-30 7,832m against 20,409m first filed). Russell: Molson Coors's 34 quarters from 2018-06-30 (2026-06-30 3,096.5m against 3,604.4m) and Boston Beer's 55 from 2011-03-26 (51 first versions move; 2026-06-27 568.3m against 607.8m). The Russell build also moves Brown-Forman, Philip Morris and Constellation Brands through their entries only (its data sets hold no S&P company's filings); they are published from the S&P build. Nothing added, removed or broken.

**Published** by the next gated refreshes: the commit changes the code fingerprint, so both rebuild.

## 23. Interest expense on the statement's own line, and Raymond James's pre-tax income (2026-12-11)

**The problem.** After section 20, 275 companies of the published builds (S&P and Russell together) still held no interest expense in any of their last four quarters. Most print interest only on a net line (interest expense less interest income) or print none (section 20, "Not changed"). Nineteen print a line their statement calls interest expense under an element the field does not read, so the field, and with it EBIT (pre-tax income + interest expense) and EBITDA, stopped where the company changed element or never began:
- a net element, stored below zero, for a line the statement calls "Interest expense", with interest income on its own line or none: Sysco (InterestIncomeExpenseNet from the 10-Q for 2014-09-27, InterestIncomeExpenseNonoperatingNet later: −160m for the quarter to 2024-12-28), Advance Auto Parts, Advanced Drainage Systems, Nextpower (formerly Nextracker, from its 10-K for fiscal 2024), MACOM (from its 10-Q for 2023-12-29), Macerich (from 2023's second quarter);
- InterestExpenseBorrowings: Welltower (from the 10-K for 2024; InterestExpenseDebt before) and OneMain (in every filing since 2013: the field never held its interest expense);
- InterestExpenseOther: Voya Financial and Brandywine Realty (from 2020), and Penske Automotive's "Other interest expense" (from the 10-Q for 2022-09-30; its own element from 2012 before that);
- InterestExpenseDebtExcludingAmortization: CubeSmart (from the 10-Q for 2019-09-30) and First Industrial (from the 10-K for 2020);
- InvestmentIncomeInvestmentExpense: SBA Communications's "Interest expense" since the 10-Q for 2013-09-30, after its own element in the 10-Q for 2013-06-30: the field had nothing for SBA after the quarter to 2013-03-31;
- the company's own element: NextEra Energy (in every filing: the field never held its interest expense), Sterling Infrastructure, Extra Space Storage (from 2024), Rithm Capital ("Interest expense and warehouse line fees", from 2022);
- Southern Copper prints the interest incurred as "Interest expense" with "Capitalized interest" below it; the expense is the first less the second, as other companies' InterestExpense is.

Raymond James's "Pre-tax income" stands on its own elements since the 10-K for fiscal 2019. The field's tags gave the same figures from another part of the filings until the quarter to 2025-06-30 and nothing after, so its pre-tax income, income tax rate and EBIT stopped there.

**The change** (overrides.json, lab `4db6ae3`). An entry per company reads the line where the field's own tags give nothing (`fallback`), each with two filings' lines as evidence:
- Voya, Brandywine and Macerich from the quarter their filings moved to the element (Brandywine's 10-K for 2018 used InterestExpenseOther for a financing obligation's interest); MACOM and Nextpower from the first quarter whose filing puts the gross line on the net element (their filings before put a net "interest income (expense), net" there: MACOM 0.602m of income for the quarter to 2022-12-30, Nextpower 18.307m for the quarter to 2023-12-31);
- the lines printed beside the interest expense stay out of it, as they did before the companies changed element: the amortization of financing costs (Brandywine, CubeSmart, First Industrial, SBA, Extra Space), non-cash interest (SBA, Extra Space), floor plan interest (Penske), the interest of consolidated investment entities (Voya);
- NextEra's line moves with more than its debt: 1,817m for the quarter to 2024-09-30, 26m for the quarter to 2023-09-30, −1,929m for the quarter to 2026-09-30, and below zero in five other quarters since 2016 (−421m for the quarter to 2021-03-31, −725m for 2024's fourth). It is read as filed, by magnitude for the filings to 2010-06-30, which stored it below zero (−204m for the quarter to 2009-09-30, 204m in the 10-Q of a year later). The quarter to 2022-12-31 is left out: the 10-K gives 585m for the year against −100m for nine months, and rule y1 (section 16) would count both by magnitude, 485m, where the filings give 685m;
- the newest filings' own elements are read from their XBRL, fetched by the refreshes' own step (`edgar-own-tags-fetch.mts`): Raymond James's 10-K for fiscal 2026, and the 10-Qs for the quarter to 2026-09-30 of Extra Space, SBA, Rithm and Penske.

**Against controls built the same minute** (every version of every field; `review-bankrev/sp-ctl8` and `sp-ie3`, `r1-ctl8` and `r1-ie3`, MACOM and Nextpower again in `r1-ctl9` and `r1-ie4` after their entries took a start date): only interest expense, EBIT, EBITDA and Raymond James's pre-tax income change, and nothing is removed.
- S&P: interest expense added at 196 company-quarters of five companies (NextEra 72, SBA 54, Sysco 52, Extra Space 10, Welltower 8), EBIT and EBITDA at 198 each with Raymond James's; Raymond James's pre-tax income at six quarters (the fiscal fourth quarters of 2024 and 2025, 760m and 731m, the year less the three quarters, and the four quarters of fiscal 2026, 728m to 862m) and its quarter to 2019-09-30 first known a year earlier at the same 354m.
- Russell (the companies the Russell standard publishes): interest expense added at 493 company-quarters of fourteen companies (Southern Copper 74, Sterling 58, OneMain 57, Penske 57, Advanced Drainage 54, Advance Auto Parts 42, CubeSmart 29, Voya 27, Brandywine 27, First Industrial 24, Macerich 14, MACOM 10, Nextpower 10, Rithm 10), EBIT at 449, EBITDA at 420 (CubeSmart and Macerich print no pre-tax line); three of Sterling's quarters of 2015 first known a year earlier, from its own element (0.382m against 0.400m for the quarter to 2015-03-31).
- Each series read quarter by quarter: it continues the company's earlier figures where the field had them (Welltower 139.05m for the quarter to 2024-09-30, then 154.469m; Voya 41m, then 40m; Penske 11.575m, then 11.689m), and stays above zero except NextEra's quarters above and one of Sterling's fourth quarters (−0.034m for 2012: the year 0.944m against 0.976m for nine months).
- The last four quarters of interest expense become complete at the five S&P companies and thirteen of the fourteen Russell companies (MACOM's fourth quarter of fiscal 2025 stays empty: its 10-K gives the year under InterestExpenseNonoperating, and no quarter is formed from it); EBIT's at four of the five S&P companies and Raymond James (Welltower's fourth quarter of 2025 has no pre-tax income) and at ten Russell companies.

**Left open.**
- Caterpillar prints its interest expense on two lines under a product dimension (Financial Products 362m, the rest 135m, for the quarter to 2026-06-30), which no entry reads. Read since section 24.
- AAON's line was "Interest expense, net" until 2025 and is "Interest expense" from the 10-K for 2025, on the same net element.
- Cinemark Holdings files with its subsidiary as co-registrant from 2022, and its pre-tax income, income tax, operating income, assets, equity and operating cash flow stand only under the co-registrant members, which companyfacts and the data-set extract do not keep: those fields stop in 2022.
- Extra Space Storage's fourth quarters of 2019 and 2020 read a note's InterestExpenseDebt (5.7m and 4.5m) where the statement's year less its three quarters gives 44.8m and 41.0m: the 10-Ks of those years put the statement's line on the company's own element (spelled with a small "of") and the 10-Qs on InterestExpense, while the note's element gives both the year and the nine months; an entry on the company's element, which holds only the year, forms no quarter, and the note's figure is read. Read since section 25.
- Real estate trusts whose statements print no pre-tax line (Alexandria, BXP, Simon Property, Federal Realty, Invitation Homes; Digital Realty prints its income tax but no line before it) hold no pre-tax income.

**Published** by the next gated refreshes: the commit changes the overrides, an input of both, so both rebuild.

## 24. A line filed only under one member of a dimension; Caterpillar's, General Motors' and Exelon's interest expense (2026-12-11)

**The problem.** Three S&P companies' interest expense was missing or wrong, and with it their EBIT and EBITDA:
- Caterpillar never had a figure. Its statement prints "Interest expense excluding Financial Products" below operating profit, on its own element to the 10-Q for 2020-06-30 and from the 10-Q for 2020-09-30 only under the member AllOtherExcludingFinancialProducts of the product axis (InterestExpense, from the 10-Q for 2024-06-30 InterestExpenseNonoperating). companyfacts and the data-set rows the build read hold no fact with a dimension.
- General Motors' series stopped at 2014: from the 10-Q for 2015-03-31 its "Automotive interest expense" line is filed only under the Automotive member (its 10-Ks for 2017-2019 give the year on its own element). Its fourth quarters of 2011-2014 were wrong: the 10-Qs file the automotive line without a dimension, the 10-Ks the automotive year under the member and, without a dimension, the year's total with GM Financial's interest, so each fourth quarter was that total less the automotive nine months: 339m, 416m, 832m and 1,530m where the automotive quarters were 135m, 133m, 117m and 104m.
- Exelon's stopped at the quarter to 2021-03-31: from the 10-Q for 2021-06-30 its "Interest expense, net" line stands on InterestExpenseBorrowings.

**The change** (lab `9344f24`):
- **Member lines.** An entry in overrides.json may name `member:<Member>:<Tag>`: a standard tag's fact under exactly one member of one axis, the member as the data sets write it (no prefix, no "Member" at the end), on any axis (General Motors' 10-Ks for 2011 and 2012 put it under BusinessSegments, the later filings under BusinessGroup). It is read from every data-set filing (`memberConcept`, `own-tags.mts`) and from the newest filings' own XBRL: `edgar-filings-parse.py` now keeps the facts under one member apart as `members` in rows.json, with the dimension written as the data sets write it, and `edgar-own-tags-fetch.mts` takes the companies whose open entries read a member line. A member one filing gives with two amounts (on two axes) is left out (`singleValued`). A fact with two dimensions is never read.
- **A fourth quarter of an entry read first.** Where an entry read first (`"use": "first"`: the field's own tags are of another scope where it answers) gives a fourth quarter's year but not its nine months, the quarter is that year less the nine months under the tags of the quarter before (the x path), before the field's own tags pair a year of the other scope; each of the year's filed versions is tried, the latest first, as the y path does (a later 10-K that gives the year again as a comparative stands more than 400 days after the nine months). A three-month figure the field's own tags give for the quarter stays as it was read.
- **Entries** (each with two filings' lines as evidence):
  - Caterpillar (read where the field's own tags give nothing): its own element, then the member on InterestExpense and InterestExpenseNonoperating. Financial Products' interest expense (FinancingInterestExpense under the member FinancialProducts, 362m for the quarter to 2026-06-30) is a cost of that business above operating profit and stays out, as Ford's financing arm's does (Ford's field reads "Interest expense on Company debt excluding Ford Credit").
  - General Motors: the fourth quarters of 2011-2014 read first from the Automotive member (one entry per quarter end); from 2015 the member on InterestExpense and InterestExpenseNonoperating, then its own element AutomotiveInterestExpense, where the field's own tags give nothing.
  - Exelon: InterestExpenseBorrowings from 2021-04-01, where the field's own tags give nothing; "Interest expense to affiliates" (6m a quarter) stays on its own line, as before.

**Parser check.** On 18 Russell 10-Qs held both in the filings archive and in the data sets of 2026q2 and 2026q3, every fact the data-set extract holds under one member (2,946) came out of the parser with the same dimension text and value; the parser keeps 5,395 more that the extract leaves out.

**Against controls built the same minute** (every version of every field; `D:\research\alpha-engine\fundamentals\review-member`, `sp-ctl2`/`sp-mb2`, `r1-ctl2`/`r1-mb2`): only interest expense, EBIT and EBITDA change, at these three companies, and nothing is removed.
- S&P: interest expense added at 143 company-quarters (Caterpillar 74 from 2008-06-30, General Motors 47 from 2015-03-31, Exelon 22 from 2021-06-30), EBIT at 143, EBITDA at 141. General Motors' four fourth quarters of 2011-2014 change (2014: 1,530m to 104m, its EBIT 3,818m to 2,392m); that of 2011 is known from the 10-K for 2011 (2012-02-27) instead of a year later.
- Russell: the companies it publishes do not change. Its build also holds Exelon, an S&P member it does not publish.
- Each series read quarter by quarter: Caterpillar from 70m to 129m for the quarter to 2026-09-30 (its 10-Q of 2026-11-04, read from the filing's XBRL); General Motors from 110m for the quarter to 2015-03-31 to 162m for the quarter to 2026-09-30 (likewise); Exelon from 390m for the quarter to 2021-06-30 to 587m, its quarters of 2021 later 318m, 318m and 317m as its 2022 filings restated them (Constellation Energy, separated in February 2022, moved to discontinued operations). No value below zero.
- The last four quarters of interest expense, EBIT and EBITDA are complete at all three (EBIT for the quarter to 2026-09-30: Caterpillar 4,349m, General Motors 4,105m, Exelon 1,470m).
- A first candidate let the fourth quarters of 2011-2013 of General Motors fall back to the old figures from the next 10-K on (it gives the year again as a comparative, more than 400 days after the nine months): hence each of the year's versions is tried. It also read Boston Beer's fourth quarters of 2010 and 2011 across its tags where the 10-Ks give the three months (the same figures): hence a three-month figure stays.

**Left open.**
- NVR's interest expense (about 7m a quarter against some 330m of pre-tax income) stands under segment members whose names changed several times since 2010, with a total only in some filings.
- Ares files its interest expense only by consolidated entity (the consolidated funds, the company under a second dimension, the eliminations), with no total.

**Published** by the next gated refreshes: the commit changes the build, the parser and the overrides, inputs of both.

## 25. Extra Space Storage's fourth quarters of 2019-2022 (2026-12-11)

**The problem.** Extra Space's 10-Ks for 2019-2022 filed three of the statements' lines on other elements than its 10-Qs, so the fourth quarters of those years were wrong, missing or known only a year late:
- "Interest expense": the 10-Ks on the company's own element InterestExpenseExcludingAmortizationofDebtDiscountPremium (a small "of"; from the 10-K for 2023 a capital "Of", the element the entry of section 23 reads), the 10-Qs on InterestExpense. The field paired a note's InterestExpenseDebt instead: 5.701m, 4.492m and 0 for the fourth quarters of 2019-2021, where the statements give 44.810m, 41.016m and 45.578m. The fourth quarter of 2022 (72.922m) was known only from the 10-K for 2023, which gave 2022 again on InterestExpense.
- "Income before equity in earnings and dividend income from unconsolidated real estate entities and income tax expense": the 10-Ks for 2021 and 2022 on IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest, the 10-Qs on IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments, the only pre-tax element the company's field reads. The fourth quarter of 2021 had none, that of 2022 came a year late.
- "Depreciation and amortization": the 10-Ks for 2020-2022 on OtherDepreciationAndAmortization, the 10-Qs' income statements on DepreciationDepletionAndAmortization (their cash-flow statements on OtherDepreciationAndAmortization). The fourth quarters of 2020 and 2021 had none, that of 2022 came a year late.

**The change** (overrides.json, lab `b6ceed2`; no code):
- Interest expense: the fourth quarters of 2019-2022 read first from the small-"of" element (one entry per quarter end), the year less the nine months under the quarter before's tags (section 24's rule). The capital-"Of" entry of section 23 now starts at 2023-01-01, where it already read.
- Pre-tax income: the 10-Ks' element where the field's own tags give nothing, from 2021-12-31 to 2022-12-31 (the year less the nine months across the two elements: 279.027m and 213.896m).
- Depreciation and amortization: OtherDepreciationAndAmortization where the field's own tags give nothing, from 2020-12-31 to 2022-12-31 (the year less the nine months on that element: 56.739m, 62.194m, 79.920m).

**Against a control built the same minute** (every version of every field; `D:\research\alpha-engine\fundamentals\review-exr`, `sp-ctl2`/`sp-exr2`): only Extra Space changes, and nothing is removed. Interest expense changes at four fourth quarters (2022's known from the 10-K for 2022 instead of a year later, same figure); pre-tax income added for 2021 and 2022's known a year earlier; depreciation and amortization added for 2020 and 2021 and 2022's known a year earlier; EBIT changes at 2019 and 2020 (125.889m to 164.998m, 167.929m to 204.453m), is added for 2021 (324.605m) and known a year earlier for 2022; EBITDA likewise (2019: 180.630m to 219.739m; added for 2020 and 2021). The fourth quarters sit with the quarters around them (interest 44.8m between 46.9m and 44.4m, 41.0m between 42.2m and 40.7m; 2021's 45.6m and 2022's 72.9m as rates and debt rose).

**Left open.**
- Extra Space's capital spending, debt flows and acquisitions have holes in 2019-2022; a real estate trust's capital spending has no single statement line, and they were not worked.
- Cinemark Holdings (section 23): in the raw data sets of 2019q1, 2021q1, 2023q1, 2025q1 and 2026q2 it is the only one of our companies whose key lines stand only under a co-registrant member (Hawaiian Electric's 10-K for 2018, two lines). Reading it would take a data-set extract that keeps the co-registrant rows (a new extract of every quarter since 2022) and a build that reads them for filings companyfacts holds; not done for one company.

**Published** by the next gated refreshes: the commit changes the overrides, an input of both.

## 26. Twelve more listed classes, the newest filings' class facts, and per-share figures not derived from a class's count (2026-12-11)

**The problem.**
- Twelve more companies' statements give EPS only for a class of stock, so the field had no filed EPS for them (or only figures derived from net income): Tyson Foods' and Erie Indemnity's Class A beside a Class B with other EPS, Shift4's Class A beside its Class C (the same EPS), Brookfield Asset Management's Class A beside its Class B, the Class A of Hamilton Lane, Planet Fitness, GoDaddy, Ryan Specialty, Carvana, AST SpaceMobile and X-Energy (the only class they give EPS for), and Discovery's Series A, B and C common stock (one member) beside its Series C preferred stock, to 2021.
- A listed class's facts were read only from the data sets, so the quarters a 10-Q or 10-K of the last months gave (to September 2026) held no class EPS until the SEC's next quarterly data set.
- The fourth quarters' EPS is derived as net income to common over the weighted share count. Where the count is a listed class's, that is the class's EPS only if the class's figure is net income over its own count. It is not at Visa: its fiscal fourth quarters' basic EPS came out 9-63% above the year's figure less its three quarters' (2025: 3.00 for 2.63; the split year 2014 aside), and for 2010 at 1.57 where the 10-K for 2011 gives the class's figure as 1.06.

**The change** (lab `eeaa18b`):
- **Twelve listed classes** (`LISTED_CLASS_BY_CIK`). Tyson, Erie, Shift4 and Brookfield Asset Management are read for EPS only (`LISTED_CLASS_PER_SHARE_ONLY`): their class's count is a part of the company's shares.
- **The newest filings.** `edgar-own-tags-fetch.mts` fetches the listed-class companies' newest 10-Qs and 10-Ks (twenty: ten S&P, ten Russell), and the build reads a listed class's facts from a filing's own XBRL (the parser's `members`, section 24) as it reads the data sets' rows, until the data sets hold the filing (`listedClassFactConcept`).
- **Restatement guard.** A filing's restatement (the `broad` test) is measured on its lines without a class: the class's few per-share and share-count facts, the same in every filing, thinned it out, and Carvana's 10-K for 2019, which restated the nine months of 2019, passed for a filing that did not (its net income to common for the fourth quarter of 2019 came out -20.483m for -41.133m in a first candidate).
- **Not derived from a class's count** (`LISTED_CLASS_NOT_DERIVED`). Measured over the quarters in which a class files the figure and the count (median of net income over the class's count, divided by the filed figure): basic EPS of Visa 1.29, Hershey 1.33, Constellation Brands 1.12 and Discovery 1.21; diluted EPS of Discovery 0.89, Ryan Specialty 0.57 and Hamilton Lane 0.77. The other listed classes' figures are net income over the class's count within 1.5% (median). Carvana's 10-K counts its diluted shares for a year with the exchange of its LLC units where its 10-Qs' nine months do not (2025: 224.3m against 144.1m), so a fourth quarter's count derived from the two (462m) is no count of that quarter (its diluted EPS would be 1.85, where the year less the nine months gives 4.63). For these the figure is not derived where the share count is the class's; a quarter whose count is not the class's is derived as before. Each quarter so left empty is listed (`listed_class_not_derived` in `v33-repairs.json`), and that record authorizes the removal of a value published before (`unauthorizedV33Removals`).

**Against controls built the same minute** (every version of every field; `D:\research\alpha-engine\fundamentals\review-exr`, `sp-ctl5`/`sp-nd5`, `r1-ctl5`/`r1-nd5`): only EPS, diluted EPS and the two weighted share counts change, at the listed-class companies; no filing match breaks, and the refresh's gate accepts every removal.
- S&P (eleven companies): 385 values added (basic EPS 159, diluted 93, weighted shares 65 and 68), 76 changed, 16 removed: Visa's basic EPS of fifteen fiscal fourth quarters (2009-2025) and Constellation Brands' of the fourth quarter of fiscal 2010, each listed. Two more fourth quarters lose their derived first version and keep the class's filed figure: Visa's of fiscal 2010 (1.57 derived; the 10-K for 2011 gives 1.06) and Constellation's of fiscal 2011 (1.52; 1.36).
- Russell (eleven companies): 536 added (168, 163, 103 and 102), 42 changed, none removed.
- Every added or changed class figure read directly equals its filing's (S&P: basic EPS 186, diluted 113, weighted shares 58 and 60; Russell: 169, 169, 85 and 85). The others are fourth quarters derived from net income over the class's count or the class's count for a fourth quarter (the year less the nine months).
- Visa's fourth quarter of fiscal 2026 now has its diluted EPS (3.19; the year's 12.34 less the three quarters' 9.15 gives 3.19), not its basic one.

**Left open.**
- Carvana's 10-Q for 2023-09-30 files its diluted EPS without a class as 7.05, the basic figure; its class's diluted figure in the same filing is 3.60. The field's own tags come first, so 7.05 stands.
- Hershey's 10-Qs of 2009-2011 file the weighted share counts in thousands (166,624 for 166.6m); the scale step leaves its basic counts as filed (it repaired the diluted ones of 2008-2010), and the Russell build derives EPS from them (205 for 0.21 in the quarter to 2010-07-04).

**Published** by the next gated refreshes: the commit changes the build, the rules and the fetch, and the fetched filings are inputs of both.

## 27. A per-share figure without a class on another scale: rule c3 (2026-12-11)

**The problem.**
- The scale step of v3.2 judges a per-share figure only against net income and the weighted shares of the same filing. A filing that gives no such pair for the period, typically a comparative quarter, leaves a figure filed a thousand or a million times over as it stands, and it became a later version of the quarter's EPS.
- Dexcom's 10-K for 2013 gives its 2012 quarters a million times over (-210,000 for -0.21), Intercontinental Exchange's 10-Ks give comparative quarters in millions (2.27 filed as 2,270,000), Bloom Energy's 10-Qs of 2025 give some in thousands (-100 for -0.1), and so do Coherent and Hartford once or twice.
- Section 26 left these open.

**The change** (lab `1fa8847`, `perShareScaleSlips` in `rules-v33.mts`, after rule c2 in `build.mts`).
- Rule c2's test, shared now (`scaleSlipsOf`), applied to the plain EPS facts. The three tags of a period are one yardstick: Intercontinental Exchange's diluted 2,270,000 is put back to 2.27 by its basic 2.28 of the 10-Q (within 0.5%).
- A fact more than 30 times from the median size of the company's plain EPS facts is put back by the factor (a thousand or a million, either way) that brings it within 0.5% of another filing's figure for the same period, where that figure lies within 30 times of the median. The repair is the filing's own digits rescaled, never the other filing's figure.
- A figure that no other filing gives stays as filed. So does a figure whose only yardstick is itself far from the median: Halliburton's 10-Q for 2021-09-30 gives its third quarter of 2020 as -20,000, and the first filing's -0.02 is under a thirtieth of the company's usual figure (about 1).
- Each repair is listed in `v33-repairs.json` (`per_share_scale`, with the yardstick filing). A filing match the repair changes (the field's value equalled its filing's, now the filing's figure rescaled) is authorized by the record at the refresh gate (`unauthorizedV33Broken`), as is a rule c2 repair's.

**Against controls built the same minute** (every version of every field; `D:\research\alpha-engine\fundamentals\review-exr`, `sp-ctl6`/`sp-c3`, `r1-ctl6`/`r1-c3`):
- Only basic and diluted EPS change. No value is removed.
- S&P: 43 repairs at five companies (Intercontinental Exchange 24, Bloom Energy 8, Dexcom 7, Coherent 2, Hartford 2; 33 by a million, 10 by a thousand). 34 company-quarters change (17 basic, 17 diluted): 54 later versions that held the figure on another scale go, because the figure put back equals the version before it, and 12 versions are changed. compare.py finds 6 filing matches changed, all authorized by the repairs.
- Russell: 138 repairs at 21 companies (74 by a million, 64 by a thousand), among them the same five and Sprint, PacWest, Hill-Rom, Euronet, WellCare, Nektar, Timken, Molina, Mirati, Crane NXT, Hecla, Halozyme, Equitable, Energizer, Empire State Realty and Catalent. 110 company-quarters change at 20 companies (51 basic, 59 diluted): 169 versions go, 28 are changed. compare.py finds 9 filing matches changed, all authorized.
- Lab tests: rules 26 under vitest (two new: the Dexcom and Intercontinental Exchange cases, and the gate's authorization).

**Left open.**
- Stanley Black & Decker's filing of 2022-01-31 gives share counts in the EPS lines (150,330,000 for 0.89): no power of ten makes them the EPS, so they stay, and its 10-K of 2022-02-22 gives the quarters again.
- Share counts on another scale that the scale step leaves, all 2008-2013: Hershey (basic), Genuine Parts (its income before 2015 is filed as ProfitLoss, which the scale step does not read as an anchor), Agilent, Corpay, Loews and Alexandria.

**Published** by the next gated refreshes.

## 28. A share count on another scale: rule c4; as-filed yardsticks and the filing's unit (2026-12-11)

**The problem.**
- The scale step of v3.2 repairs a share count only against the count that net income over EPS implies, in the same filing and in the filings around it.
  - Genuine Parts files its income for 2009-2015 as ProfitLoss, so the scale step has no anchor. Its filings of 2011-2013 give the weighted counts in thousands (155,147 for 155,147,000).
  - Hershey's basic counts of 2010-2011 were stopped by the tag's record guard.
  - Agilent gave counts in millions in 2009-2011 (348), Ashland in 2021 and 2025-2026 (61, 46), and MDU Resources in thousands in 2007-2010.
- A fourth quarter derived from such a count came out absurd: Genuine Parts' 2011 at 867.53, Hershey's (Russell) at 205.29, MDU's at 386.88.
- Worse, it could come out plausible and wrong when only one of the two counts it is derived from was on another scale. Ashland's fourth quarter of fiscal 2026 showed -0.0877, where the 10-K's year less the nine months gives 0.09 - 0.43 = -0.34.

**The change** (lab `ea0c558`, cherry-picked from `774bd50` on `listed-bkr`; `shareCountScaleSlips` in `rules-v33.mts`, after rule c3 in `build.mts`).
- **Rule c4.** Rule c3's test is applied to the share counts: the three weighted-count tags and `CommonStockSharesOutstanding`; the weighted counts of a period are one yardstick.
  - A count more than 30 times from the median size of the company's counts is put back by a thousand or a million (either way) when another filing gives the same period's count within 0.5% on the usual scale.
  - A count is never put back below a million shares. Otherwise, for a company whose filings mostly gave thousands, its correct count would be taken for the slip.
  - A split never matches: it restates a count by its own ratio, never by a thousand.
  - Each repair is listed as `share_count_scale`.
  - The refresh gate authorizes a filing match the repair changes, as for rules c2 and c3 (`unauthorizedV33Broken`, now also for `shareswa`, `shareswaDil` and `sharesBasic`).
- **As-filed yardsticks (rules c2 to c4).** A yardstick is another filing's figure as filed, never one the scale step put back.
  - Brighthouse Financial had 100,000 shares at 2016-12-31, held by MetLife before the August 2017 spin-off, as all three of its 10-Ks file it.
  - The scale step put two of those three figures to 100,000,000, because its anchor, net income over EPS for 2016, implies the spin-off's 119.9 million shares.
  - A first candidate of rule c4 then put the third filing's 100,000 to 100,000,000 as well. With as-filed yardsticks, it stays.
- **The filing's unit (rules c2 to c4).** When another filing has settled the unit for some of a filing's figures, by one factor only, the filing's other off-scale figures are put back by the same factor where it brings them onto the scale.
  - These repairs are listed with `unitOfFiling: true` and no yardstick of their own.
  - Genuine Parts' 10-Q for 2012-09-30 gives the quarter's count and the nine months' in thousands. Only the quarter's is given again by a later filing, and the fourth quarter's count is derived from the nine months'.
    - A first candidate without this pass turned the fourth quarter of 2012 from 1,034 into 0.2593, plausible and wrong; with it the figure is 1.034, the figure the build derives from the 10-K for 2013.
  - The same pass completes rule c3's repairs: Intercontinental Exchange's other quarters of 2012-2014 (2,040,000 for 2.04), Dexcom's fourth quarter of 2013 (-40,000 for -0.04), Euronet's of 2010, Nektar's of 2021 and Mirati's of 2013.

**Against controls built the same minute** (every version of every field; `D:\research\alpha-engine\fundamentals\review-exr`, `sp-ctl9`/`sp-c4c`, `r1-ctl9`/`r1-c4c`; controls on lab main with rule c3):
- Only the weighted counts, the count outstanding, basic EPS and diluted EPS change. No value is removed.
- **S&P: nine companies.**
  - Rule c4: 62 repairs (Genuine Parts 18, Agilent 18, Hershey 16, Everest 3, Datadog 3, Monster 2, Alexandria 2).
  - Rule c3: 60 repairs, 43 before (Intercontinental Exchange 40, Dexcom 8, Bloom Energy 8, Coherent 2, Hartford 2).
  - 60 company-quarters change (weighted counts 19 and 19, EPS 10 and 10, outstanding 2): 15 versions added, 36 changed, 33 slipped later versions gone.
  - compare.py: removed 0; 18 filing matches changed, all authorized.
- **Russell: 27 companies.**
  - Rule c4: 170 repairs at 24 companies, among them Ashland 48, MDU Resources 20, ZimVie 14 and Iovance 5.
  - Rule c3: 161 repairs, 138 before.
  - 180 company-quarters change: 36 versions added, 100 changed, 100 gone.
  - compare.py: removed 0; 9 filing matches changed, all authorized.

**Fourth quarters checked against each company's year less its nine months** (companyfacts):

| Company and quarter | Before | After | Year less nine months |
|---|---|---|---|
| Ashland, fiscal 2026 | -0.0877 | -0.3478 | 0.09 - 0.43 = -0.34 |
| Ashland, fiscal 2021 | 0.1848 | 0.7715 | 3.63 - 2.90 = 0.73 |
| ZimVie, 2024 | -0.1079 | -0.4261 | -0.94 + 0.51 = -0.43 |

- Genuine Parts' fourth quarter of 2012 is 1.034 from the first 10-K, where it was 1,034.
- Hershey's quarters of 2010-2011 (Russell) are 0.2053, 0.7049 and 0.5729, where they were 205, 705 and 573.
- MDU's first quarter of 2009 is -1.87, where it was -1,871.
- Agilent's fourth quarter of fiscal 2008 now has its EPS (0.6469, none before), and its fourth quarter of fiscal 2009 is known from the first 10-K (2009-12-21), a year earlier than before.

**Left open.**
- Corpay's counts of 2010 (33,988 and 80,880): their only yardsticks are the scale step's repairs.
- Brighthouse's 100,000 shares of 2016, which the scale step itself took for a slip in two filings.
- Hershey has 5 latest counts still off the scale, Agilent 2 and Loews 2. NVIDIA, Chipotle, Berkshire and Expand Energy are on another scale through splits and share classes, as filed, which is right.
- The lab commit's message names Corpay among the repaired companies and counts 16 Russell companies outside the S&P. The candidate's record shows no Corpay repair and 17 such companies.

**Published** by the next gated refreshes.
