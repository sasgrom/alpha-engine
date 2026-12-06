# Standard 13F — point-in-time institutional holdings

K16 builds standard institutional holdings from the fund books, not from the app's legacy `fund_holdings` table.
The research tables are provisional until Claude accepts them. Nothing here changes app pages, signals, production,
`alpha_engine` data, or the legacy table.

- **Code:** `C:\dev\alpha-engine-lab\src\thirteenf\` in the lab repository.
- **Inputs:** `D:\research\alpha-engine\fund-books\`, the standard price build loaded in the research database (p1.1 for k16.5, p1.20261122 for k16.6, p1.20261129 for k16.9), and final standard fundamentals v3.1.
- **Artifacts:** `D:\research\alpha-engine\fund-books\std\` (build `k16.5`, loaded and final) and `D:\research\alpha-engine\fund-books\std-k16.6\` (build `k16.6` with the September 2026 quarter, files only; section 10) and `D:\research\alpha-engine\fund-books\std-k16.9\` (build `k16.9`: the fetched history from mid-2020 and fund families, files only; section 11) and `D:\research\alpha-engine\fund-books\std-k16.10\` to `std-k16.14\` (files only, sections 12 to 16; the desk reads `std-k16.14` since 2026-12-06).
- **Tables:** `alpha_research.std_13f_filings`, `std_13f_positions`, `std_13f_company_quarters`, `std_13f_builds` (k16.5).
- **Unit tests:** thirty-four deterministic `node:test` cases in `src/thirteenf/model.test.mts` and five on the build's inputs in `src/thirteenf/build-inputs.test.mts`, plus eighteen fund-book matching and standard-price-basis regressions in `worker/lib/fund-books-matching.test.ts`.

## 1. One filing reader and one set of book decisions

`reader.mts` imports `readInfoTable`, `readCoverPage`, `filedCusip`, `valueUnit`, and the other filing primitives from
`worker/lib/thirteenf-table.ts`. `books.mts` imports `mergeFiledParts`; flow guards import `reportingChange` from
`worker/lib/fund-flows.ts`. The main repository's implementations are executed, not reimplemented in the lab.

The builder reads the books' per-filing checkpoints, `manifest.json` mapping decisions and quarter files. A CUSIP's
company comes from those price-level decisions, resolved to the company's SEC CIK before any synthetic price key.
Share classes retain their CUSIP identity and a `main`/`secondary` label; the checkpoints do not preserve a literal
class name such as A or B. A secondary class also carries the residual `classFactor = bookClassFactor / splitFactor`.
Other share-count conversions are resolved from each position's own filed price rather than hidden in `classFactor`.

K16.5 repairs successor-CUSIP matching in the main books. For an unmatched security with fewer than six tested quarters,
the first quarter with at least three distinct funds is retained as `firstQualifiedQuarter`. The transition quarter `t0`
is the first quarter at or after that point with evidence of a succession: a matched predecessor falls to at most half its previous
holders; at least 60% of the new security's holders held that predecessor; and those shared funds account for at least
80% of the predecessor's former holders. The predecessor is the company's widest matched security in the preceding
quarter. The new security's filed price divided by the standard as-traded close must be within 2% of one of the
company's own split-index factors from `t0` onward. Exactly one company may qualify; ambiguous candidates are listed
but not matched. Early adopters therefore cannot anchor the transition before the predecessor actually declines.
Principal-only instruments are excluded, while a genuine share security is retained if an isolated row is marked PRN.
`securities.successors` records both coverage ratios, the price ratio, both quarter dates, and both CUSIPs.

The 80% predecessor-coverage guard rejects coincident prices and shared index-fund holders: QIAGEN's `N72482156` had
101 of 132 holders overlapping Amcor's old CUSIP, but those were only 61.21% of the predecessor's 165 holders. It is
not an Amcor successor. The genuine `G0250X149` has 141/171 successor overlap and 141/165 predecessor coverage;
Carnival's `G2004J103` has 200/208 and 200/218 respectively. Book share factors now use the same standard as-traded
close and company-specific split-index candidates as K16, not generic split snapping or a stale fitted factor.

A small lab extension reads only the fields missing from the original checkpoints: underlying put and call shares and
confidential-omission flags. These live in atomic per-filing `filing-detail` checkpoints keyed by the original raw and
cover hashes and the fund-book reader version. On a first read, the raw XML and cover must reproduce every checkpoint
position, value and cover field. A mismatch stops the build; it is not silently accepted as a new filing.

## 2. Filing table

`std_13f_filings` has one row per filing read by the books, including amendments, cover-only tables and filings that do
not form a book. It retains:

- fund CIK, manager, period, accession, form, manager, signature date and amendment kind;
- filing date, EDGAR acceptance time when available, and `availableFrom`;
- dollars per filed value unit and shares per filed share unit, with the decision basis;
- declared rows/value, rows/value actually read, covered value, mapped position count, and separate put/call values;
- totals verdict, cover-page-only, confidential-treatment, partial-table and used-in-book flags.

An amendment labeled `NEW HOLDINGS` that repeats at least 80% of the preceding book is marked
`whole_report_new_holdings`, because the shared merger replaces rather than adds that book. Explicit restatements are
`restatement`; genuine additions are `addition`. Cover-page copies do not form books. `isConfidentialOmitted` stays
flagged on the filing, but a complete public table (for example Capula's 1,029 rows) is used; no values are invented
for the omitted confidential positions.
An incomplete or unreadable-unit book remains listed in the gate report rather than becoming a fabricated zero book.

The positions sum to the table value by construction of the shared reader. `valueReadUsd` covers the whole table,
whereas `coveredValueUsd` covers only company-mapped shares and options. Their difference is therefore explicit:
unmapped securities and principal-amount rows are not silently assigned to a company. `totalsAgree` compares the raw
rows and values with the cover, allowing a documented thousandfold cover/table unit difference. Other differences
stay visible as `rowsDiffer`, `valueDiffers`, `noTable` or `partTable`.

## 3. Filing positions and share bases

`std_13f_positions` has one row per filing, company and CUSIP share class. Values are converted to dollars, but the
filed share count is never overwritten with an adjusted count. Put and call underlying shares and their values have
separate columns; they are not added to shares held.

Standard prices provide an as-traded close and `splitIndex`. For period `p`:

```text
splitFactor(p) = splitIndex(today) / splitIndex(p)
splitAdjustedClose(p) = asTradedClose(p) / splitFactor(p)
positionFactor = nearestLog((value / sharesFiled) / (splitAdjustedClose(p) × classFactor), tolerance = ±40%)
sharesToday = sharesFiled × positionFactor
mainClassSharesToday = sharesToday × classFactor
```

The candidate set contains only distinct values of `splitIndex(today) / splitIndex(t)` for sessions `t` from the
period end through today. Thus a company with no later split has only `{1}`; Lam at 2024-09-30 has `{1, 10}`. Generic
split products are forbidden. When prices are unavailable, the candidates are the cumulative products of the company's
own later split events. Share-class conversion remains a separate multiplier.

`positionFactor` is the candidate nearest the filed-price ratio in log terms, accepted only when
`|log(filedRatio / candidate)| <= log(1.4)`. Candidate sets are cached per company and period during the build. This
allows ordinary price movement between the period end and the fund's valuation date without turning it into a false
split. A match is labeled `filed_price`; an unclean ratio keeps the period-end split factor and is labeled
`assumed_period_end`. When that factor is 1, the label is `no_split_factor`, not a newly derived split. A zero or
unusable price also uses the period-end factor with the `assumed_period_end` label. A filing already on the new basis
therefore gets factor 1, not another split multiplier. The filed-basis columns remain the historical evidence. Company
aggregates use main-class-equivalent shares for comparability across CUSIPs; options remain outside holders and shares held.

When a company has no standard-price series, `priceBasisSource` is `events (no standard price series)` and the split
factor is the product of that company's split ratios in `events.json` strictly after the period. The `sharesBasic`
basis factor is `eventFactor(filed)`. RIVN is the only such company in this build: its entry has
empty split, distribution and dividend lists, so its factor is an evidenced 1, not an assumption. Its first price date
still comes from the app history for the listing exclusion; no app close is substituted into the standard-price gate.
When a series exists but the requested date precedes its first split-index point, the same event rule applies and is
labeled `events (before standard price span)`. Such positions are not dropped merely because the index starts later.

Per-filing units are decided from cross-filing price medians, not from the calendar alone. The pre-2023-thousand /
2023-dollar convention supplies an explicitly labeled fallback only when there is no price reference. Three unresolved
unit cases stay out of books. The gate report compares the complete unit counts and unresolved list with the books'
manifest.

## 4. Availability and company quarters

Every company-period has up to two rows: `deadline`, meaning **as known at the first trading session after the filing
deadline**, and `plus_10`, exactly ten sessions later. The deadline is the period end + 45 calendar days, moved to the
next session when that day is a weekend or holiday. For 2026-06-30, the deadline is Friday 2026-08-14 and `knownAt` is
Monday 2026-08-17. A kind whose session is not yet in the calendar is deferred as `not_yet_known`, never assigned an
invented future session.

`availableFrom` is the first session whose 09:30 ET open comes after `acceptanceDateTime`. Acceptance before the open
can therefore enter that same session; an acceptance after the open enters the next session. With only a filing date,
the old session-after-filing-date rule remains. A filing enters a row only when its `availableFrom <= knownAt`, so a
deadline-evening acceptance is not incorrectly treated as a trade one session later.

The merger runs independently for each row kind. A later amendment cannot enter that row or replace the original
filing retrospectively. A filing without a verified date or next session is excluded rather than assigned an assumed
availability day. Every field, including the shares denominator, is selected using the row's own `knownAt`.

Each row contains holders, filed-basis and today's-basis main-class shares, covered value, the ten largest holders'
share, continuing-fund shares bought/sold, and flow-exclusion counts. `fundsFiled` is the number of usable books
available by this `knownAt`; `fundsInBook` is the number in the complete period book. `coverage` is their ratio, so the
denominator cannot be confused with the previous quarter's fund count.

### Shares outstanding

The denominator is final v3.1 `sharesBasic`, selecting the latest quarter not after the period and the latest version
filed by `knownAt`. Its count is returned to today's share basis, so a filing after a split already uses the new basis:

```text
sharesOutstanding(today) = sharesBasic × splitIndex(today) / splitIndex(filed)
percentOfSharesOutstanding = 100 × mainClassSharesToday / sharesOutstanding(today)
```

The raw filed count (`rawValue`) is tested before any basis factor is applied. A cover-derived count below 1,000,000
shares is not a credible consolidated denominator for this 500-company universe, even if a later split would make the
adjusted value exceed that floor. Those cases leave the percentage null and are listed with their filed source and basis factor in
`denominator-exclusions.json`; they are not presented as ownership above 100%. Missing denominators also leave the
percentage null. Values above 100% remain visible with the count, filing provenance,
largest-holder percentage and a reason: issued rather than outstanding shares (notably Boeing and Tyler), one-class or
one-listing denominators, or an unresolved possible fund double-count. No denominator is substituted to make the
percentage look reasonable.

### Trading versus reporting changes

Continuing funds have a book at both periods of the same row kind, after newly reportable and mass-reporting funds
are excluded. `entries` counts continuing funds that hold the company now but not before; `exits` is the reverse.
`breadthChange = (entries − exits) / continuingFunds`, the Chen–Hong–Stein breadth measure. A full exit therefore
remains visible even when the company has zero current holders. The old `newFunds` and `exitedFunds` fields are gone;
whole-book presence remains in `fundsFiled`, `fundsInBook` and `coverage`, not mislabeled as trading.

Flows use split- and class-corrected shares at each period's own `knownAt`. The following are excluded and listed in
`flow-exclusions.jsonl`, with per-company reason counts in the table:

- a reporting change identified by the existing `reportingChange` guard (mass moves, absorbed accounts, partial books);
- a manager whose aggregate book crosses the $100 million reporting threshold from below; a single large stock purchase
  by an already reportable manager is **not** excluded;
- a recent listing, using the standard-price first date within 183 days;
- an evidenced predecessor/successor conversion and a CUSIP-only share-class conversion with no net position change.

## 5. Filing dates and the only permitted network path

`alpha_engine.fund_quarters` is read-only and supplies filing dates already known there. For other accessions,
`dates.mts` first reads `data.sec.gov/submissions/CIK##########.json`. The recent list contains only the latest 1,000
filings, so an unresolved accession is then looked up in the `filings.files` pages (since k16.9):

- first every page within ten days of its signed date, the page whose range holds the date first. A report signed
  just after one page's last filing is usually in the next page: until k16.8 only the oldest candidate page was read,
  so Vanguard's February reports were never found.
- Then the pages of the year in the accession number (`0000834237-22-008654` was filed in 2022). BlackRock Inc. signed
  its December reports on the period's last day and filed them in February.
- A cached recent list older than a report it lacks is fetched once more. "Older" means the report was signed within
  ten days of the list's newest filing, or later. The old file and its meta move to `submissions/superseded/`, named
  by their fetch time; nothing is deleted.

The requests follow these rules:

- at most one recent-list request per missing fund (two when its cached list is older than a report it lacks) and
  one request per page per run, with no hidden retry;
- serialized requests at least 210 ms apart, below five requests a second;
- the same declared User-Agent as the existing EDGAR collectors;
- successful answers and their hashes cached in `D:\research\alpha-engine\fund-books\submissions\`;
- no older-filing downloads and no other endpoint.

The cached submissions list and dated pages supply `filingDate` and `acceptanceDateTime` when the accession is present.
Anything still unresolved is listed with its reason and excluded from company-quarter aggregation. Request URLs,
statuses, cache hits and unresolved reasons are recorded in `build.json`; credentials and request headers are never logged.

## 6. Acceptance gates

| Check | Rule and evidence |
|---|---|
| 1. Cover totals | Every filing receives the books' totals verdict. Counts must match the rebuilt manifest; differences retain their reasons. |
| 2. Raw re-read | Ten deterministic random filings are re-read from raw XML and cover pages. Positions, shares, values, option shares and cover fields must match. |
| 3. Price levels | `(value ÷ filed shares) ÷ (splitAdjustedClose × classFactor × positionFactor)` must be within 2% for at least 98% of **priced** position value. Unpriced value is reported separately with its share of the total and reason; it neither passes nor fails the gate. Every exception is in `price-outliers.jsonl`, largest values first for review. |
| 4. Latest-book tie and corrections | For 2026-06-30, the **full-book** holders, today's-basis shares and value per company should equal the quarter file. With `normalized = filedRatio / chosenFactor`, classes are **basis** (within 2%), **valuation difference** (over 2% through 40%, with only one candidate that close to the filed ratio or only one candidate overall), **pricing anomaly** (over 40% from every candidate), and **books error** (the reference factor is absent from the company's own candidates). Basis, valuation differences and books errors are explained; a pricing anomaly is accepted only under 1% of that fund's today's-basis, main-class-equivalent shares of the company. A larger anomaly fails, even if the reference factor is also invalid. `latest-corrections.json` carries fund, accession, company, filed shares/value, implied and actual closes, candidates, chosen and book factors, normalized ratio, class and acceptance verdict. Only book-forming accessions supply evidence. Known-at rows remain a separate coverage figure; late filings are in `late-funds.json`. |
| 5. Ownership outliers | Every percentage above 100% is in `percent-outliers.json` with its denominator evidence and reason. |
| 6. Legacy comparison | For the same period, report app `fund_holdings` value/companies beside the standard value/companies and the app's declared fund-quarter value. Documentation only. |
| 7. Database load | Batches are at most 500, table counts equal the artifacts, and 2,000 deterministic random rows read back identical. |
| 8. Dates, timing and breadth | The target is zero unresolved accessions. Any residual source gap must have an explicit reason and stay excluded; `unresolvedComplete=false` is never hidden and no date is invented. `absence-summary.json` records every absent fund-period by row kind with its reason and value. `coverage` reports both row kinds, including `not_yet_known`. `holder-drops.json` has the ten largest one-period holder drops and per-fund reasons. `breadth-evidence.json` reports each period's spread of `breadthChange` and its descriptive Pearson correlation with `(sharesBought − sharesSold) / sharesOutstanding`; this is not a signal evaluation. |

A build with checks 1–4 or 8 failing is marked `failed` and cannot be loaded. Checks 5 and 6 are disclosure gates, not a
reason to delete outliers or mix the legacy data into the standard series.

## 7. Batched research-database load

`load-mysql.mts` accepts only `provisional`. It first verifies the build status, exact lab code commit, table columns,
row counts and artifact SHA256 hashes. It refuses to replace any final build. With `--replace`, only the four K16 tables
are truncated and rebuilt; there is no schema change in `alpha_engine` and no production write.

K16.4's migration is limited to the provisional research table: it adds `rowKind`, `continuingFunds`, `entries`, `exits`
and `breadthChange`, removes the old `newFunds`/`exitedFunds` fields, and includes `rowKind` in the company-quarter
identity. The migration runs only after the provisional replacement has been authorized and cleared, never against a
final build or an `alpha_engine` table.

The loader streams JSONL rather than holding the position table in memory. Each insert of at most 500 rows is its own
autocommitted statement, avoiding a single multi-million-row rollback. Counts are checked after insertion, then 100
filings, 1,700 positions and 200 company quarters are selected by a fixed seed and compared column by column with the
artifacts. JSON objects are compared by recursively sorted keys, with array order preserved: MySQL may return a JSON
object's keys in a different order without changing its content. Only after all 2,000 rows match is the build row
written, with the code commit, input hashes, gate results and table counts. A failure before that row leaves the
partial tables unmarked by a build; `--replace` clears them for the corrected rerun. `load-report.json` is the final
load evidence.

## 8. Running and recovery

Run from the main repository so the research connection reads its configured environment without printing it:

```powershell
npx tsx scripts/build-fund-books.mts
npx tsx --test C:\dev\alpha-engine-lab\src\thirteenf\model.test.mts C:\dev\alpha-engine-lab\src\thirteenf\build-inputs.test.mts
npx tsx C:\dev\alpha-engine-lab\src\thirteenf\build.mts --out D:\research\alpha-engine\fund-books\std-k16.9 --build-version k16.9 --prices-build p1.20261129
npx tsx C:\dev\alpha-engine-lab\src\thirteenf\load-mysql.mts D:\research\alpha-engine\fund-books\std k16.5 provisional --replace
```

Each build goes into its own folder. The builder refuses a folder that already holds a finished `build.json` (its
defaults name the k16.5 folder), so an accepted build is never written over; a folder without one holds at most an
interrupted run, whose filing-detail checkpoints are reused when their hashes match.

Prices come from the one standard price build the research database holds (the price loader swaps whole tables, and
the weekly refresh replaces the build), read from that build's own folder (`sourceDir`) with the corporate-events file
it was made from (named in the folder's `refresh-inputs.json`; the reconciled events of 2026-11-13 for p1.1).
`--prices-build` pins the expected version, so a refresh between two runs stops the build instead of mixing prices.
`build.json` records the price build row, its folder, the events file and their hashes. The latest-quarter checks
(tie-out, corrections, late funds, the app comparison) use the books manifest's last quarter (lab `9e86c73`; until
then they named 2026-06-30 and the prices p1.1).

Commit the lab code before building: `build.json` and `std_13f_builds` must name the exact code commit, and the loader
refuses an uncommitted-code mismatch. A later code fix requires a new build and load, not a hand-edited artifact.

The D: drive can disconnect and remount. A missing or unreadable archive is not an empty cache. Stop; do not initialize
an alternate C: cache or redownload completed filings. Atomic filing-detail checkpoints are reusable only when their
schema, reader and raw/cover hashes match. `.tmp` files are not completion evidence. After remount, verify the archive
and raw-cache realpaths, free space, representative hashes and active process list, then resume the same command. The
complete artifacts replace their predecessors only after the build finishes; the database build row is written only
after all load checks pass. A failed load leaves no build row and is replaced only after the cause is fixed. Preserve
failed reports and the last verified checkpoint in the handoff.

On Windows, stopping a shell wrapper may leave nested `node` loaders alive. Inspect the actual matching process tree,
stop only the verified stale loader processes, and confirm both zero matching processes and no writer database session
before replacement. Never kill unrelated Node or web-server processes. Check `std_13f_builds` independently: its missing
build row proves that a stopped load did not finish. Avoid expensive full-table counts of a knowingly partial load when
this marker and the process/session evidence are sufficient.

## 9. Current evidence

The fund-book rebuild reused all 7,221 cached filings, covering 6,509 fund-quarters. Its latest full quarter,
2026-06-30, has 307 funds and 493 companies, $60.57tn filed and $43.50tn covered. Standard prices p1.1 has 2,891,701
bars; final fundamentals v3.1 has 1,664,739 values. The standard build's gate and table counts are taken from
`std\gates.json`, `std\build.json` and `std\load-report.json`, not inferred from these input totals.

Build `k16.5` at lab commit `7691057a99b90728b34930b5d0cd7fa08d6f91e7` was generated at
2026-11-14T01:31:19.445Z. It has 7,221 filings, 2,394,388 positions and 24,600 company-quarter rows across
`deadline` and `plus_10`. Main books codeVersion is `054992dfd00a`. Unit counts and the three unresolved unit cases
match the fund-book manifest, and zero positions lack a split factor. The successor list contains exactly
`G0250X149` from `G0250X107` (Amcor) and `G2004J103` from `143658300` (Carnival), with the full overlap and price
ratios in section 1; the ambiguous list is empty. The pre-load gates report:

- Cover totals: 6,665 agree, 46 thousandfold, 199 row-count differences, 193 value differences, 116 cover-only and two
  partial tables, exactly matching the manifest. Ten random raw re-reads have zero mismatches.
- Price levels after normalizing by each position's own factor: $614,860,013,040,614 of $624,783,659,097,464 priced
  value is within 2%, **98.411667%**. Unpriced value is $301,089,711,931 (0.04817% of all position value), kept outside
  the denominator. The largest-first exception file has 79,905 priced and 8,150 unpriced rows. Generic split products
  do not repair positions for companies without those splits.
- Full-book corrections: **zero differences** across the 493 companies, with zero basis, valuation, books-error,
  pricing-anomaly, unclassified or rejected rows. The full-book holders, today's-basis shares and values tie exactly.
- Latest availability: `deadline` at 2026-08-17 has 301/307 books (98.0456%); `plus_10` at 2026-08-31 has all 307
  (100%). Sixteen later filings remain separately listed.
- Ownership: 187 above-100% rows across the two row kinds have reasons. Another 191 raw filed counts below 1,000,000
  shares are excluded with null percentages and filed evidence, rather than used as denominators.
- Legacy comparison: the app has 370 companies and $17,199,558,833,123 held against $32,126,221,264,865 declared;
  the standard series has 493 companies and $43,500,918,032,637 covered against $60,574,814,607,781 filed.
- Date resolution used 190 cached submissions lists and 53 cached dated pages, resolved 618 accessions from recent
  lists and 78 from dated pages, and made **zero new requests** on the final build. The first dated-page backfill made
  53 requests, each selected by signed date and below five requests per second. Five residual SEC metadata gaps remain
  explicitly excluded (`unresolvedComplete=false`), with exact page evidence in `unresolved-date-evidence.json`; no
  filing or acceptance date is invented.

`latest-corrections.json` is accepted with an empty difference list. These reviewed examples remain explicit in the
books and stored positions; none is repaired with a generic split factor.

| Case | Corrected evidence |
|---|---|
| CrowdStrike, fund 9631 / 000000963126000026 | Raw filed price selects factor 1 from `{1,4}`. Cross-filing correction converts the valuation to the pre-split basis; factor 4 then restores 155,024 today's-basis shares. Basis selection follows this correction, exactly as in the lab. |
| Amcor, fund 1456670 / 000091228226001061 | 110,626 filed and today's-basis shares at factor 1, not 22,125 from a second consolidation. |
| Thermo Fisher / 883556102 | Every stored position uses the company's actual factor; none receives generic 1.5. |
| Arista, fund 2057170 / 000205717026000021 | The 1,369-share anomalous row keeps factor 1 with normalized price 1.652401738, not generic 4. Its anomalous price remains in the exception evidence. |
| DuPont, fund 310051 / 000119312526342342 | 90,557 filed and today's-basis shares at factor 1, not a generic one-third factor. |
| Amphenol, fund 1632972 / 000121465926008573 | 526,268 shares at factor 1 and normalized price 1.005631505; the reference book now ties without a correction class. |

### Absence and holder drops

The 498 absence records across both row kinds total $26,306,903,071,012 of book value. Every record carries a reason;
late records include sessions (or calendar days when the session is outside the calendar) and availableFrom. The 18
`not_filed` records are prior books with no current-period filing, not unresolved EDGAR metadata.

| Reason | Fund-periods | Value |
|---|---:|---:|
| `late` | 459 | $26,186,217,097,636 |
| `not_filed` | 18 | $0 (prior-book reason, not metadata failure) |
| `cover_page_only` | 16 | $0 |
| `unresolved_unit` | 5 | $120,685,973,376 |

The five accessions still absent from SEC metadata have exact page evidence in `unresolved-date-evidence.json`:
JPMorgan 2021-02-11 (`CIK0000019617-submissions-043.json`), 2022-02-10 (`...-037.json`), 2024-05-10 (`...-017.json`);
Goldman Sachs 2023-11-14 (`CIK0000886982-submissions-011.json`); Morgan Stanley 2024-08-16
(`CIK0000895421-submissions-011.json`). Their original cover metadata is preserved, but no filing date is inferred.

The ten largest one-period holder drops are below. Reason counts are included per affected fund, with the previous
period's value. `position_no_longer_reported` means the fund has a current book but not that company; it is not a
missing-date explanation.

| Period / kind | Company | Holder drop | Reason counts |
|---|---|---:|---|
| 2024-09-30 / plus_10 | SMCI | 33 | 40 position_no_longer_reported; 1 not_filed; 2 late |
| 2024-09-30 / plus_10 | LRCX | 32 | 34 position_no_longer_reported; 1 not_filed; 2 late |
| 2024-09-30 / deadline | SMCI | 28 | 36 position_no_longer_reported; 8 late; 1 not_filed |
| 2024-09-30 / deadline | LRCX | 26 | 31 position_no_longer_reported; 7 late; 1 not_filed |
| 2022-09-30 / deadline | NKE | 24 | 17 late; 11 position_no_longer_reported |
| 2022-09-30 / deadline | BLK | 24 | 17 late; 10 position_no_longer_reported |
| 2022-09-30 / deadline | DIS | 23 | 17 late; 13 position_no_longer_reported |
| 2022-09-30 / deadline | CVNA | 23 | 24 position_no_longer_reported; 7 late |
| 2022-09-30 / deadline | BMY | 22 | 18 late; 9 position_no_longer_reported |
| 2022-09-30 / deadline | LYB | 22 | 15 late; 13 position_no_longer_reported |

The successor-driven mass losses are gone. At plus_10, CCL moves from 218 holders in 2026-03 to 208 in 2026-06, and
AMCR from 172 to 175. At the deadline the corresponding moves are 215 to 205 and 170 to 173. The remaining SMCI and
Lam drops are not CUSIP transitions; the reviewed raw examples contain no position. Full reason and value detail is in
`holder-drops.json`; all absence records are in `absence-summary.json`.

### Breadth evidence

At 2026-06-30, 493 companies have a breadth reading. The deadline spread is min −0.045614, median 0.003509, max
0.098246; plus_10 is min −0.047619, median 0.003401, max 0.095238. Correlation with net shares bought divided by
shares outstanding is **0.122976** at deadline and **0.114232** at plus_10 (474 observations each). Across periods
with at least 20 observations, the lowest correlation is −0.092793 for 2025-03-31/deadline and the highest is
0.786792 for 2021-06-30/plus_10. These are descriptive correlations after the successor repair, not predictive or
alpha evidence.

Lam Research now uses factor 1 for both reviewed post-split positions. In particular, accession 000093041324003070 has
16,081,071 filed shares and 16,081,071 today's-basis shares, rather than the reviewed K16.2 result of 160,810,710 after
an erroneous factor 10. The implied price is $72.860010 against the $81.61 today's-basis period close, a 0.892783 ratio
whose nearest company candidate is 1. Aggregate ownership is:

| Period / row kind | K16.2 ownership | K16.3 ownership | K16.5 ownership |
|---|---|---|---|
| 2023-09-30 / deadline | 55.914303% | 55.914303% | 56.201068% |
| 2023-09-30 / plus_10 | — | — | 58.179799% |
| 2024-09-30 / deadline | 49.854553% | 49.846493% | 55.761094% |
| 2024-09-30 / plus_10 | — | — | 56.330033% |

The aggregate change after better date coverage is distinct from the factor correction: the 16,081,071-share position
still uses factor 1. Earlier K16.1 ownership figures were 559.143028% and 483.380925%. Evidence files are
`lam-k16.1-before.json`, `lam-k16.2-after.json`, `lam-k16.3-after.json` and `lam-k16.4-after.json`.

Chipotle 2022-03-31 is excluded by the raw-count denominator check. Frozen v3.1 contains exactly 27,962 shares filed
2022-04-28 through `d0:sharesBasic` (about 27,960, rather than the adjacent quarter's 28,031,948). Applying factor 50
would produce 1,398,100, but the raw 27,962 is below the floor. `sharesOutstanding`, `percentOfSharesOutstanding` and
`percentAbove100` are consequently null; this is an exposed input erratum, not a 41,704% ownership observation.

The complete ownership list is `percent-outliers.json`. Its ten largest rows are all Bloom Energy, with the same
10,570,841-share v3.1 denominator. They remain visible for class-scope and possible fund-duplication review; no split
factor or replacement denominator is used to make them look reasonable.

| Period / row kind | Institutional shares | Ownership | Largest fund's ownership |
|---|---:|---:|---:|
| 2023-06-30 / plus_10 | 89,745,433 | 848.990473% | 224.370994% |
| 2023-06-30 / deadline | 86,917,251 | 822.235913% | 224.370994% |
| 2022-12-31 / plus_10 | 77,569,608 | 733.807348% | 189.202051% |
| 2022-12-31 / deadline | 76,294,340 | 721.743331% | 189.202051% |
| 2023-03-31 / plus_10 | 74,357,853 | 703.424193% | 196.708455% |
| 2023-03-31 / deadline | 73,599,381 | 696.249059% | 196.708455% |
| 2022-09-30 / plus_10 | 72,070,616 | 681.786965% | 195.946141% |
| 2021-12-31 / plus_10 | 66,551,086 | 629.572292% | 195.228014% |
| 2021-12-31 / deadline | 64,890,671 | 613.864791% | 195.228014% |
| 2022-03-31 / plus_10 | 64,753,144 | 612.563787% | 203.063881% |

Artifact SHA256 values before the database load:

- `build.json`: `ee53ee7e98ccf7b8a47d25a31e85b9f991bd13fbbdab936a70bcf2200bdbcbad`
- `gates.json`: `2bb0b90a3660b6f1cb2c39e6bab5a976d96dab2b5c19ee571e636031eba04244`
- `latest-corrections.json`: `5fc91c0ee2dde8a16541a0ef30fa8ba40203d47b65e4ca9503f175af9b44dc6e`
- `filings.jsonl`: `e1f9718d418161488cf23463f44b4dece7607c3c756cc0382eabb88e6f35baef`
- `positions.jsonl`: `579398d856588d807dfb5a5b851b81971bcf58618b5f493790ff2fec77613422`
- `company-quarters.jsonl`: `00a5176e114467322d6a3edfaf38d02a39cf41410fbb30d7734be3081f28f6eb`
- `percent-outliers.json`: `af81e45db910dce28e7ec3c06b2dd930138aa0859afb87b5c388dfe8191f9e56`
- `denominator-exclusions.json`: `55f7d11ed26005d7d7823248874fecf8ef3dc908a02f9cec31d2e0a49c2470ac`
- `absence-summary.json`: `34b1843e1768ef2c7ceac34dea140eb375a3193a1f587c6cab040a05f179d9af`
- `holder-drops.json`: `8d353e01a6642b47029035e8bf67ba3747b6e6baef72249f3853d583e77d1811`
- `breadth-evidence.json`: `7438b6cfa959d65a7b3ea146501a3372aa7592513a3b1d36799cdba0b01cd8e3`
- `unresolved-date-evidence.json`: `25e5d920be879865de69714d554af134d4e8e09915d309e9d374cc1e2ed25290`
- Main `manifest.json`: `506bf5fc2d921c83fa382019532227ed95c64ec550c88e3a15b16f4ad7ac05d6`
- Main `quarters/2026-06-30.json`: `99d681860c562c8270fb546048396d7693f905ea6100f876123a68098050c230`


`load-report.json` confirms the provisional load completed at **2026-11-14 01:55:13** with 7,221 filings,
2,394,388 positions and 24,600 company quarters. It inserted **2,426,209** data rows in batches of at most 500 and
read back 2,000 rows using seed 1601 with zero mismatches. The single `std_13f_builds` row is provisional and names
exact code commit `7691057a99b90728b34930b5d0cd7fa08d6f91e7`.

An independent read-only post-check repeated the three table counts and build-row checks, verified that every stored
row is `k16.5`, and compared another 2,000 rows (100 filings, 1,700 positions and 200 company quarters) against the
artifacts using seed **1603**, explicitly excluding the loader's seed-1601 IDs. It found **zero mismatches**. It
confirmed the new breadth fields, removal of newFunds/exitedFunds, the `(cik,period,rowKind,knownAt)` identity,
12,082 deadline rows and 12,518 plus_10 rows. Successor holder rows, Amcor/Carnival positions, factor examples, Lam's
factor-1 positions, Chipotle's two null percentage rows, all 187 above-100% rows, the top ten Bloom Energy rows and
all ten largest holder drops match. Both latest correlations (**0.12297568559380777** and **0.11423200390083306**)
were independently recomputed from stored rows. Evidence: `independent-postcheck.json`, recorded at
2026-11-14T01:56:01.643Z.

The earlier unmarked load was replaced rather than delivered. The final artifact was rebuilt after the basis-map and
CrowdStrike correction-order fixes, then loaded through the standard loader with its own read-back. The initial
missing-build-row evidence is preserved separately as `independent-postcheck-initial-missing-build-row.json`.

- `load-report.json` SHA256: `c7aee667f91f7d447a361b4cfd34e841db89bf7e58df0e9012f62a3905e1eb54`
- `independent-postcheck.json` SHA256: `7c575884db8855fe25c0756f1d647e8a72b6d98b954fa3cdeb8bbd65788b42f5`

## 10. k16.6: the September 2026 quarter (2026-11-23)

Owner, 2026-11-22, on the September quarter among the open points of the company page: "go on with best solution".

**Inputs.**
- The fund books, rebuilt 2026-11-23 03:52 local after a manual 13F refresh of the top 300 funds (the scheduled
  refresh covers 30). Books code `054992dfd00a`, unchanged. 28 quarters to 2026-09-30; September has 304 funds and
  108,602 positions in 500 companies, $59.70tn filed and $43.50tn covered. `manifest.json` SHA256
  `1293d13c1dccb3d3759f767dbb3cd27e9dcadf8b599c201d6637c5b45192681c`, `quarters/2026-09-30.json`
  `f8292cb1959674aecaba1613b4c6a48344a3fe92efef46f21f8b0220ecbf8564`.
- Standard prices `p1.20261122`, the weekly refresh of 2026-11-22 (sessions to 2026-11-20), with its own events file.
  That file adds SANDISK's 8-for-1 split of 2026-11-20. Final fundamentals v3.1.

**Build.** `D:\research\alpha-engine\fund-books\std-k16.6`, lab `9e86c730a2d8dc59e103782a342538746a38449f`,
generated 2026-11-23T12:17:55.847Z: 7,480 filings, 2,514,735 positions, 25,433 company quarters. No network
request: 623 accessions resolved from cached submissions lists, 78 from cached dated pages. `build.json` SHA256
`a72b68ab028938db0b15e2b0c1f3c2a4e80daad1ecf654e5e103adcbdfe5f35b`, `gates.json`
`768dd9119281770f2419815ddb0b01e3168f709c24f54c37eaa9258ff5a8e3ad`.

**Gates**, all passed (k16.5 in brackets):
- Cover totals agree with the manifest; ten random raw re-reads have zero mismatches.
- Price levels: 98.367% of $663.55tn priced value is within 2% (98.412% of $624.78tn). Unpriced value is 0.026% of
  all position value (0.048%).
- Full-book corrections: zero differences across 500 companies (493).
- Latest availability: `deadline` at 2026-11-17 has 302 of 304 September books. Four funds' filings came later: New
  York State Common Retirement Fund and Allworth Financial on 2026-11-18, Brookfield on 2026-11-19, and American
  Century's date is unresolved. September's `plus_10` rows are not yet known: their day falls after the last price
  session.
- Ownership: 192 above-100% rows with reasons (187); 194 small denominators excluded (191).
- Dates: six residual SEC metadata gaps, each with its reason (five).
- Two September fund quarters have no table in the cache and are left out (CIKs 1374170 and 1767640), as are k16.5's
  eight without a table and three with an unresolved unit.

**What changed in the quarters k16.5 also has** (24,600 company quarters in both, 22,616 identical):
- Seven more companies. After 2026-11-14 the app's company list gained Target, Hasbro, Parker-Hannifin, Welltower,
  T. Rowe Price and Tapestry, and Enlight Renewable Energy now matches by price levels. Their positions add about
  1,000 to 1,400 per quarter. Exxon's new holding-company CUSIP (30233Q108) is matched as the successor of
  30231G102, which gives two more holders in June 2026.
- SANDISK: shares on today's basis, shares outstanding and flows are eight times larger in all its quarters (the split).
- Rivian: the price basis comes from its own standard series now (38 rows; before, from the events file only).
- One fund at the edge of the reporting-change rule (`reportingChange`, section 4), Capula Management:
  - its number of holdings goes from 105 at 2021-03-31 to 212 at 2021-06-30 (209 in k16.5), more than doubling, so
    that quarter now counts as a reporting change;
  - in 2025-03-31, 58 of its 97 continuing holdings grew past 1.5 times (59.8%, under the 60% line; 58 of 96 in
    k16.5), so that quarter no longer does.
  - The fund leaves the flows of 2021-06-30 and returns to those of 2025-03-31. The continuing-fund count and breadth
    of every company in those two quarters move by one (about 1,900 rows).

**Not loaded.** The research tables hold k16.5, final: the loader keeps one build and refuses to replace a final one.
k16.6 was used from its files by the desk Company page (`scripts/build-desk-company.mts`) until k16.9 replaced it
(section 11). Loading it next to k16.5 needs tables keyed by build version, a change for the owner to approve.

## 11. k16.7 to k16.9: the fetched history and fund families (2026-12-05)

**Why.** k16.6 was built from books that lacked older reports of some of the largest filers. The share of a company's
stock held by the funds therefore jumped when a filer's history began. At the deadline row, AAPL went from 32.6%
(2023-06) to 38.2% (2023-09), when BlackRock Inc.'s reports appear, and from 43.3% (2024-12) to 52.1% (2025-03), when
Vanguard's appear. The median company's share rose 7.5 and 10.2 points in those two quarters.

**Inputs.**
- The 13F history since 2020-06-30 was fetched for every tracked fund: `scripts/fetch-13f-cache.mts --all-cached
  --since 2020-06-30` covered 358 of 358 funds and 9,268 filings. It added 571 new tables; 8,697 were already cached,
  0 had no table and 0 failed.
- The fund books were rebuilt the same day (code `054992dfd00a`, unchanged). They hold 28 quarters, 2019-12-31 to
  2026-09-30. `manifest.json` SHA256 is `13b540e6136ebf6a595ff468406481f5758097bbd25045ce6dfdd967b47c5733`; September
  (`quarters/2026-09-30.json`, `c0c2acc3ae438619e3df404d9c731ca01a0f49127361647ee78ab735519aaa85`) has 345 funds and
  188,603 positions in 1,037 companies.
- Standard prices are `p1.20261129` with the events file of their refresh folder; fundamentals are v3.1 final.

**Code** (lab):
- `43f2ca1`, fund families. The main repository's `FUND_FAMILIES` (`worker/lib/fund-flows.ts`) reads a manager's
  successor filers as one fund: BlackRock 2012383 with BlackRock Inc. 1364742, and Vanguard 102909 with the seven
  entities that file from 2026-03.
  - Holders, the top-ten share and the flows (continuing funds, entries, exits, breadth, shares bought and sold) count
    a family once (`familyRows`, `books.mts`), so a manager filing under a new CIK neither leaves nor enters.
  - Filings, positions, `fundsFiled`, `fundsInBook` and `coverage` stay per filer.
  - `build.json` records the families and the hash of `fund-flows.ts`.
- `0b3c924`, scope. The books follow every company of the app's registry, which includes the Russell 1000 since
  2026-11-30. A security whose company is outside the standard fundamentals' companies and has neither standard
  prices nor an events record is left out: 510 securities of 509 companies, listed in `build.json`
  `inputs.outOfScope`. The latest-quarter tie-out compares the standard's own companies; 73,989 positions of the
  books' September quarter fall outside.
- `dbf2918` and `4820dfc`, filing dates (section 5): every page near the signed date, then the pages of the
  accession's year, and a stale recent list fetched again. Four regression tests.

**Builds.** k16.7 and k16.8 are kept on D: but are not used.
- k16.7 (`std-k16.7`, lab `0b3c924`) passed every gate, yet the median company's share held fell 18.5, 16.8, 11.9
  and 7.4 points in the December quarters of 2020 to 2023. Vanguard's February reports had no date: they were looked
  for in the older candidate page.
- k16.8 (`std-k16.8`, lab `dbf2918`) still fell 9.2, 7.3 and 1.6 points in December 2020 to 2022. BlackRock Inc.
  signed its December reports on 31 December and filed them in February, outside the ten-day window.
- k16.9 (`std-k16.9`, lab `4820dfc`, generated 2026-12-05T15:21:05Z) is the build the desk reads:
  - 9,271 filings, 2,809,505 positions and 26,887 company quarters (13,475 deadline and 13,412 plus_10 rows);
  - 528 companies over 28 quarters, 2019-12-31 to 2026-09-30;
  - no network request: earlier runs had fetched the missing pages and recent lists (209 requests: 173 by k16.7,
    17 by k16.8 and 19 by a check of the remaining gaps);
  - `build.json` SHA256 `f74863f6eafd9f9c96fa39f4156ae82b17ebb2d164fa13b3411085d3d79ed622`, `gates.json`
    `88fcfa5aa97d754aed8e6f9a2926437d4d9b56e7ef16fa1663b3e32c7a4c055f`, `company-quarters.jsonl`
    `e6ec866a3d7a98bf1cba9c4c8be23fbd3dddee50c4d2aa0425b5a4c53cd098eb`.

**Gates (k16.9)**, all passed:
- Cover totals agree with the manifest; ten random raw re-reads have zero mismatches.
- Price levels: 98.578% of $799.12tn priced value is within 2%.
- Unpriced value is 0.669% of all position value ($5.38tn), against 0.026% in k16.6:
  - $5.13tn belongs to 28 companies outside the S&P 500 standard that have an events record but no standard price
    series. They are former S&P 500 members, now in the Russell 1000 (VFC, CE, POOL, CAG, KMX …), so their shares are
    on today's basis from the events only.
  - $0.26tn belongs to six standard companies without an as-traded close within ten days.
- Full-book corrections: zero differences across 528 companies.
- Ownership: 226 above-100% rows with reasons; 194 small denominators excluded.
- Dates: four residual gaps, all reports not used in a book: three JPMorgan reports replaced by whole-report
  amendments, and one Goldman Sachs report. The absences are otherwise late filings (518, e.g. Norges Bank's
  year-late reports and State Street's 2022-09 report one day late), cover pages, partial tables and unresolved
  units.

**What changed.**
- The median company's quarterly change in the share held has no jump at a filer's start any more. In the two
  quarters where k16.6 jumped (2023-09 +7.5 points, 2025-03 +10.2) it moves −0.4 and −0.5. The 2022-09 drop (−5.0)
  and the 2022-12 rise (+6.1) come from State Street's report, filed one day late, and are in k16.6 too (−5.1, +6.0).
- AAPL's deadline rows run from 43.2% (2022-09, State Street's late report) to 57.2%, with no step at a filer's
  start.
- Flows in the families' transition quarters now count them, e.g. AAPL 2024-09: 250.3M shares bought against 185.1M
  in k16.6.
- The 28 former members now have holders rows. Their share of the stock is null: their share counts would come from
  the S&P 500's standard fundamentals. The desk card says so.

**Not loaded.** The research tables keep k16.5, as for k16.6 (section 10). The desk's S&P and Russell company files
read k16.9 by default since 2026-12-05 (`--holders`).

**Not done:** the Russell 1000 companies outside the S&P 500 with no events record. These are the 509 companies left
out above; the books hold them, and the Ownership card shows their latest quarter from the books. They need a share
basis (the Yahoo corporate actions the desk now uses, checked against filed share counts) and share counts from the
Russell standard fundamentals: task K40, not started.

## 12. k16.10: the Russell companies and the history from 2013 (2026-12-05)

**Why.** k16.9 held the S&P 500 standard's companies from late 2019. The Russell 1000 companies outside the S&P 500
had no share of their stock held by the funds (task K40), and the funds' reports before mid-2020 had never been
downloaded.

**Inputs.**
- The 13F history since 2013-03-31 was fetched for every tracked fund (`scripts/fetch-13f-cache.mts --all-cached
  --since 2013-03-31`, run `fetch/20261205T154101Z`): 358 of 358 funds and 18,064 filings. It added 8,537 tables;
  9,287 were already cached, 240 filings had no XML table and none failed.
- BlackRock's separate filers. Until the fourth quarter of 2016 BlackRock Inc.'s own report held only 16 smaller
  affiliates (about $70bn). Six subsidiaries filed for themselves: BlackRock Advisors (1086364), BlackRock Fund Advisors
  (1006249), BlackRock Group (1003283), BlackRock Institutional Trust Company (913414), BlackRock Investment Management
  (1305227) and BlackRock Japan (1085635). From the first quarter of 2017 BlackRock Inc. filed one combination report
  for 39 managers ($1.82tn), and the six stopped. Their reports, 2013-06-30 to 2016-12-31, were fetched (run
  `fetch/20261205T224421Z`: 105 filings, 99 tables). The main repository's `FUND_FAMILIES` reads them as BlackRock
  (2012383).
- **Fund books.** They were rebuilt with code `c17beb39d6df`:
  - 17,923 filings in 55 quarters, 2013-03-31 to 2026-09-30.
  - Securities are matched by price levels on a standard company's as-traded close (÷ its period factor), then on
    Schwab history, then on Yahoo's chart closes with the distributions Yahoo lists among its splits undone. That last
    step matched six companies: AD, CTVA, MSGK, NLOP, TXCP and VISN. 1,195 of 1,204 companies are matched.
  - `manifest.json` SHA256 is `d4c9dde5250ec34187885a2d96f5c2163493d57c10205d8c296987af5d048147`.
  - September (`quarters/2026-09-30.json`, `e3cfd209d4f6e110e134fb2eaea17820527f30df206b0f6ccf5ff280663e110d`) has
    345 funds and 212,381 positions in 1,191 companies.
- **Other inputs.**
  - Standard prices `p1.20261129` and fundamentals v3.1 final, for the S&P 500.
  - For the Russell companies: the Russell standard fundamentals (`r1-v3.3-20261205T132155Z`, v3.3 rules) and Yahoo's
    corporate actions (`r1000-actions-2026-11-29T153721756Z`).

**Code** (lab):
- `12504a8`, the Russell 1000 companies outside the S&P 500 standard (K40):
  - Their share basis comes from Yahoo's corporate actions. Each split is checked against the filed share counts, as
    the desk checks it, and a contradicted split is a distribution.
  - Their shares outstanding come from the Russell standard fundamentals; the 28 former S&P members on the price
    build's events take their counts from there too.
  - A company with neither is left out with its reason.
- `1f1b38e`, two changes:
  - The split check is the desk's shared `checkedYahooActions`, which reads every filed count.
  - A share count of a quarter more than 400 days before the 13F quarter is left out with its reason (`build.json`
    `inputs.shareCountMaxAgeDays`). These are multi-class companies that stopped tagging a total: BRK's last count is
    2011's, PINS's 2019's.
- `77aa8b0`: `--books` reads a trial fund-books folder.
- `06d7e2d`: positions of companies without a standard price series are counted per company
  (`unpriced-companies.json`), not as one outlier row each. A rehearsal over 2013-2026 had run out of memory holding
  millions of them.
- `22eefc0`, filing dates: a report the recent list's page index does not find is looked for in every other cached
  page of the fund, with no request. The SEC renumbers its pages, so a page cached at another time holds another
  range. This found 21 of the 25 undated reports of 2013-2020.
- The build needs `NODE_OPTIONS=--max-old-space-size=12288`.

**Build.** `std-k16.10` (lab `22eefc0`, generated 2026-12-05T23:15:43Z):
- 17,923 filings, 8,112,221 positions and 106,687 company quarters (53,623 deadline and 53,064 plus_10 rows);
- 1,170 companies over 55 quarters;
- 6 EDGAR requests;
- `build.json` SHA256 `cb4d8b810219dfbe706c11565d57d5d5e18810470d1d74fb867712d95dcff182`, `gates.json`
  `3da2e5002618b9d7cb01a81931177f26a5c767ef5a7b088d28ff7c836ba546b4`, `company-quarters.jsonl`
  `a9bb3dc1993c3c2404b01941a284dc9f7a5aad9bce042f2cc9f1a0c3accfd9d4`.
- In the latest quarter, 1,026 of 1,169 companies have a share of the stock.
- The Yahoo split checks: 99 agree, 1 contradicted, 1 differs, 18 unchecked.
- 633 companies are on Yahoo's share basis and 596 have Russell standard share counts.
- 29 securities of 25 companies are outside both standards (e.g. SPOT, NU) and are listed in `inputs.outOfScope`.

**Gates (k16.10)**, all passed:
- Cover totals agree with the manifest; ten random raw re-reads have zero mismatches.
- Price levels: 98.490% of $1,137.79tn priced value is within 2%.
- Unpriced value is 9.61% of all position value ($120.94tn): the 670 companies without a standard as-traded series
  (`unpriced-companies.json`), almost all Russell companies on Yahoo's split basis.
- Full-book corrections: zero differences across 1,168 companies at the latest quarter. The 1,168 point-in-time
  differences are the ten funds whose September reports came after `knownAt` (2026-11-17).
- Ownership: 216 above-100% rows with reasons. 3,853 denominators are excluded: 193 counts below one million shares
  and 3,660 counts more than 400 days old.
- Dates: four residual gaps, the same reports as k16.9 (three JPMorgan reports replaced by whole-report amendments,
  one Goldman Sachs report). Absent fund periods: 1,118, of which 989 are late filings.

**What changed.**
- The median company's quarterly change in the share held has no jump at a filer's start. The largest moves are State
  Street's report, filed one day late in 2022-09 (−4.8 and +6.0 points), as in k16.6 and k16.9.
- The first attempt, `std-k16.10-attempt1` (kept, not used), lacked BlackRock's six filers. The median share held rose
  8.7 points in 2017-03, when their holdings moved into BlackRock Inc.'s report; with them the rise is 1.5 points.
- The median company's share held is 49.6% at 2013-06 and 73.5% at 2026-09.
- **March 2013 is thin.** Only 25 of the tracked funds' 250 reports and amendments for it carry an XML table; the
  earliest was filed 2013-05-22. Its deadline row has no book and its plus_10 row has 4 of 23. The desk shows quarters
  with at least 60% of the usual number of reports, so it starts at 2013-06.

**Coverage, measured.** The tracked funds were chosen by their size today, so a manager that later merged into one of
them, or that stopped filing, is absent in early years.
- The SEC's Form 13F data sets (year-end ZIPs on D:, `fund-books/sec-13f-datasets`) give every filer's total. Units
  were checked by the median filed price per share, then against the filer's own history.
- On that basis the tracked filers hold 67.2% of all 13F value at 2013-09, 72.0% at 2016-12, 74.5% at 2020-12, 80.1%
  at 2025-09 and 81.3% at 2026-06.
- Part of the rise in the share held is therefore the list, not the market. Janus Capital, OppenheimerFunds,
  TIAA-CREF and Eaton Vance are among the absent early filers.
- T. Rowe Price (Associates 80255 and Investment Management 1897612, up to $1.1tn) and Amundi are not tracked at all.
  52 untracked filers held $50bn or more at two year-ends or at the latest.

**Not loaded.** The research tables keep k16.5. The desk's S&P and Russell company files read k16.10 by default since
2026-12-05 (`--holders`).

**Not done:**
- The 52 large untracked filers. Their reports are to be fetched, the links between predecessor and successor filers
  checked on their cover pages, and the result built as k16.11.
- Multi-class share counts. A company that stopped tagging a total count has no share of the stock after 400 days.
- The S&P 500 share counts still come from fundamentals v3.1. v3.3, which the desk reads, puts counts filed in
  thousands back on their scale; Apple's 2014-03 count of 861,745 is one of the 193 small-denominator exclusions.

## 13. k16.11: the 52 large filers and their successor links (2026-12-06)

**Why.** k16.10's tracked filers held 67% of all 13F value in 2013 and 81% in 2026 (section 12), so part of the rise
in the share held was the list. T. Rowe Price, Amundi and Janus Henderson were not tracked at all. The S&P 500 share
counts still came from fundamentals v3.1.

**Inputs.**
- The 52 untracked filers that held $50bn or more at two year-ends or at the latest were fetched since 2013-03-31
  (`scripts/fetch-13f-cache.mts --ciks …`, run `fetch/20261205T232822Z`): 52 of 52 filers, 2,189 filings, 2,150 new
  tables, 2 already cached, 37 without an XML table. Six SEC server errors (HTTP 502) were retried; none failed.
- **Double counting.** A filer that names another as an other included manager reports the holdings they share; the
  other files the rest. Over 292 checks (every pair where one filer names another that also filed, at the first and the
  last common quarter), at most 0.05% of the named filer's lines repeat in the naming filer's table (same CUSIP and share
  count). Adding the filers does not count a holding twice.
- **Successor links.** The main repository's `FUND_FAMILIES` reads a filer's book as another's when the book moves into
  the other's report from the next quarter, a cover page says so (the successor names the predecessor as an other
  included manager, or the predecessor named the successor) and the totals add up. An acquired manager that kept filing
  until its owner's report took it in counts too: the family is the book. Twelve were added, each checked on the cover
  pages:
  - T. Rowe Price Associates (80255) and T. Rowe Price Investment Management (1897612), which reports part of the old
    book since 2022-09 ($791bn in 2022-06; $610bn + $125bn in 2022-09);
  - Nuveen, LLC (1871926) since 2025-03, Nuveen Asset Management (1521019) before, which includes TIAA-CREF Investment
    Management (887793) and Teachers Advisors (939222) since 2019-06;
  - Raymond James Financial (720005) since 2024-12: Raymond James & Associates (1084208, $164bn) and Raymond James
    Financial Services Advisors (1462284, $75bn) before ($269bn after);
  - UBS Group (1610520) since 2014-12, UBS AG (1114446) before (the same three included managers, $136bn then $143bn);
  - Pictet Asset Management Holding (1993888) since 2023-09: Pictet Asset Management Ltd (1291274) to 2021-06, then
    Pictet Asset Management SA (1361570), each including the one before;
  - Amundi (1330387) since 2021-06, Amundi Asset Management US, formerly Pioneer (1102598), before;
  - Russell Investments Group (1692234) since 2016-12, Frank Russell Co (721204) to 2016-03 (76 of the 94 included
    sub-advisers the same; neither filed for the two quarters between);
  - Bank of America (70858), which includes Managed Account Advisors (1418660) since 2015-09 ($308bn + $121bn, then $402bn);
  - Janus Henderson (1274173), which includes Janus Capital Management (812295) since 2017-06 ($14bn + $122bn, then $146bn);
  - Morgan Stanley (895421), which includes Parametric (932859) since 2022-06 and Eaton Vance (1076598) since 2022-12;
  - JANA Partners Management (1998597) after JANA Partners (1159159) in 2023, and DME Capital Management (1489933)
    after Greenlight Capital (1079114) in 2024.
  - Not linked, because no cover page names them: OppenheimerFunds (728889) into Invesco in 2019-06 and Putnam
    (1421578) into Franklin in 2024-03. The desk flows mark both acquirers' quarters as reporting changes. Charles
    Schwab Investment Advisory (1501902) is empty from 2024-06, and no cover page says where its $73bn went.
- **Fund books**, code `c17beb39d6df` unchanged: 20,075 filings of 416 filers in 55 quarters, 17,919 fund-quarters;
  1,195 of 1,204 companies matched. `manifest.json` SHA256 `7fc5f317b71701fcc56ae4e3bce3a6f5f095ea50629a635428201f5b1b974a56`.
  September (`quarters/2026-09-30.json`, `9e46d28570a5238f8f452be073fd97a92b196647c46f0212620650b409879053`) has 370
  funds and 227,419 positions in 1,191 companies.
- **Desk flows** (code `df67c16fe29c`): 53 flow quarters, 2013-09-30 to 2026-09-30, 385 funds, 1,191 companies.
- **S&P 500 share counts** come from the published standard fundamentals (`fundamentals/standard/current.json`, v3.3,
  folder `v3.3-20261205T113739Z`, index SHA256 `889ba6f9b39353d11f966f38e10129c97215e5f923d30d394d05e7ad6aa801df`), the
  counts the desk reads. 484 of 500 companies have one. `--sp-fundamentals-v31` keeps the database's v3.1.
- Other inputs as k16.10: standard prices `p1.20261129`, the Russell standard fundamentals and Yahoo's actions.

**Code** (lab):
- `00778a8`: the S&P 500 share counts from the standard's pointer; `build.json` `inputs.fundamentalsBuild` records the
  pointer, folder, rules, fingerprint, index hash and the number of companies with counts.
- `6fcb2da`: the price-level gate weighs a position whose filed price is more than three times the close at its value at
  the close (`gateWeight`), as the books lower such a value. Amundi Pioneer's original September 2019 report filed
  dollar rows inside a report in thousands (restated in full in February 2020); at filed weights those rows alone weigh
  $4.8tn. The gate also records the coverage at filed weights.

**Build.** `std-k16.11` (lab `6fcb2da`, generated 2026-12-06T02:39:34Z):
- 20,075 filings, 9,270,894 positions and 106,698 company quarters (53,629 deadline rows); 1,170 companies over 55
  quarters; no EDGAR requests.
- `build.json` SHA256 `2b19ef6e809dd3845fa056d9ae28544bb0c8377e817579e4c320cf2b2e9bb0e4`, `gates.json`
  `d544de35eddd41e802e0d54810d55c3c78dd9b18537b702755902b1b91b084e1`, `company-quarters.jsonl`
  `6f3ee349707888d2ad9754619dd4eb345f9c109d489511a5f5eb93821abe8336`.
- In the latest quarter, 1,026 of 1,169 companies have a share of the stock.
- The first attempt, `std-k16.11-attempt1` (lab `00778a8`, kept, not used), failed the price gate at 97.956%. Its
  company quarters are byte-identical to the build's.

**Gates (k16.11)**, all passed:
- Cover totals agree with the manifest; ten random raw re-reads have zero mismatches.
- Price levels: 98.441% of priced value is within 2% at gate weights; 97.956% at filed weights. 2,142 positions are
  priced more than three times the close: $6.26tn filed, $0.16tn at the close.
- Unpriced value is 9.73% of all position value: the 670 companies without a standard as-traded series.
- Full-book corrections: zero differences across 1,168 companies at the latest quarter; the 1,168 point-in-time
  differences are the twelve funds whose September reports came after `knownAt` (2026-11-17).
- Ownership: 426 above-100% rows with reasons. 3,781 denominators are excluded: 121 counts below one million shares and
  3,660 counts more than 400 days old.
- Dates: the same four residual gaps as k16.10. Absent fund periods: 1,300, of which 1,110 are late filings.

**What changed against k16.10.**
- The median company's share held is 56.6% at 2013-06 and 77.7% at 2026-09 (k16.10: 49.6% and 73.5%). At 2013-09 it is
  58.8% (51.2%). The rise over the thirteen years is 21.1 points instead of 23.9.
- 29 company quarters gained a share of the stock and none lost one. Apple's 2014-03 is 49.5%: v3.3 puts its count,
  filed in thousands, back on its scale. 72 fewer counts fall below one million shares.
- Above-100% rows rose from 216 to 426 with the same denominators: more funds hold more of the same small and mid-sized
  companies (Wingstop 2017-06: T. Rowe Price 3.4 million and Waddell & Reed 1.2 million of 29 million shares).
- T. Rowe Price ($576bn) and Nuveen ($215bn) filed their June 2019 reports one day late. The median company's share held
  in the deadline rows falls 2.6 points in 2019-06 and rises 3.0 in 2019-09; the plus_10 rows hold both reports. State
  Street's late 2022-09 report still moves the deadline rows (−4.7 and +5.8 points).

**Coverage, measured** as in section 12, with the 416 cached filers: 75.7% of all 13F value at 2013-09, 79.7% at
2016-12, 82.2% at 2020-12, 85.3% at 2025-09 and 86.1% at 2026-06 (`fund-books/sec-13f-datasets/coverage-416-20261206.log`).
No untracked filer held $50bn or more at two year-ends or at the latest.

**Not loaded.** The research tables keep k16.5. The desk's S&P and Russell company files read k16.11 by default since
2026-12-06 (`--holders`): 499 S&P companies and 670 Russell companies have holders, 584 of the Russell companies a share
of the stock.

**Not done:**
- 16 S&P companies have no share count in fundamentals v3.3 (META, ABNB, DASH, LEN, TSN, RDDT, TKO, CVNA, XYZ, EL, RL,
  ERIE, UHS, MKC, HRL, STZ), so no share of the stock. The standard has their weighted-average basic shares but no
  total count.
- Multi-class share counts: a company that stopped tagging a total count has no share of the stock after 400 days.
- The hall's leaders table has no entry for T. Rowe Price, Amundi or Janus Henderson.

## 14. k16.12: the weighted-average basic shares and the issuers' other listed securities (2026-12-06)

**Why.** A share of the stock needs the company's share count. k16.11 read only the cover count (`sharesBasic`: shares
outstanding at the quarter end, else the filing's cover). In the latest quarter, 143 of 1,169 companies had no share of
the stock. They had no count at all, a count older than 400 days, or one under a million shares. Sixteen S&P 500
companies have no cover count in the standard at all (Meta, Airbnb and DoorDash print one count per class and no
total). The same standards hold each quarter's weighted-average basic shares (`shareswa`, the denominator of basic EPS),
which count every class.

**Rule** (lab `model.mts` `chooseShareDenominator`):
1. **The cover count first**, as before: of a quarter at most 400 days before the 13F quarter, and at least 1,000,000
   shares.
2. **Else the weighted-average basic shares** of the latest quarter known by `knownAt`, under the same age and size
   rules. Two conditions apply:
   - The latest filing that gave both a valid cover count and a weighted average must show them within 15% of each
     other. Otherwise one counts a class and the other all classes.
   - The funds' shares must come to at most 150% of the weighted average. Otherwise it is in another class's units,
     like Berkshire's class A equivalents.
   - Evidence for the band: over 56,478 quarters that have both counts, the median ratio of the weighted average to the
     cover count is 0.9999. 94.0% are within 5% and 96.8% within 15%.
3. **Neither** count is used when the funds also hold another listed security of the company's issuer that the books do
   not count with the company, worth 5% or more of the matched value in that period's SEC 13F data set. Examples are
   U-Haul's non-voting Series N and HEICO's class A. Dividing the funds' holdings of one class by the company's total
   would read too low.
   - The scan (lab `src/thirteenf/unmatched-classes.py`) reads every Form 13F data set on D:, 16 periods from 2013-09 to
     2026-06. A period uses the latest scan at or before it, else the earliest.
   - It lists every other CUSIP of the matched securities' 6-character issuer prefix with an equity issue number (two
     digits in places 7 and 8). It must be held by 10 or more reports, matched to no company, and its title must not be
     a note, preferred share, warrant, right, unit or depositary receipt.
   - Output: `fund-books/sec-13f-datasets/unmatched-listed-20261206.json`, SHA256
     `f7cea81418afa468557242c6c76a9b51aae308bd45f477e6f45e9cd4cefd300e`. It holds 165 listed securities; 15 companies
     are at 5% or more in at least one period.
   - The scan is keyed to the matched securities (`matchedSecuritiesSha256` `63f6314a89ce…`), so a books rebuild that
     matches the same securities keeps it valid.
   - A first scan (`unmatched-listed-20261206-attempt1.json`, kept, not used) counted convertible bonds that some filers
     report as shares. Nvidia's 2014 convertible weighed 29 times its stock.
4. Every row of `denominator-exclusions.json` now states its `kind`, the cover count's state (`coverState`), the
   weighted average tried (with the overlap and the percent) and the unmatched security. The kinds are:
   `weighted_average_used`, `stale`, `small`, `weighted_average_disagrees`, `weighted_average_above_150` and
   `unmatched_listed`. A company row whose count is the weighted average has a `sharesOutstandingSource` beginning
   "weighted-average basic shares (no usable cover count)".

**Code** (lab): `fc31118` (the rule, the exclusion rows, four tests) and `9ccd9cc` (the scan's issue-number rule, four
data sets at a time). Main repository: the desk's `holdersShareNote` reads the kinds, and the holders card shows the
note on a known share too.

**Build.** `std-k16.12` (lab `9ccd9cc`, generated 2026-12-06T04:14:13Z), inputs as k16.11:
- 106,698 company quarters (53,629 deadline rows).
- `build.json` SHA256 `e1ce198adf841206bb5a4fbae9e6e54f9bced6a0ce23a20f8a9a24ae8ace38d4`, `gates.json`
  `94dde06e42adcee7c552af1263479042cb341d0e1ac0c10a68559929a6b64492`, `company-quarters.jsonl`
  `a61a534e16a3524ca30cf8b3bae7af1f63b8a65cc56850a17f8b8324e56096a5`, `denominator-exclusions.json`
  `5e7dc1f87b262a37d4127204708d69515c001b4c9cbcba3a35d0186c15827122`.
- Company quarters by outcome (both row kinds): 94,218 cover count, 7,866 weighted average, 2,874 no count, 712
  weighted average refused for disagreeing, 12 refused above 150%, 565 another listed security, 392 stale, 59 small.

**Gates**, all passed. They are k16.11's figures except check 5:
- Price levels: 98.441% at gate weights, 97.956% at filed weights.
- Full-book corrections: zero differences.
- Dates: four residual gaps; 1,300 absent fund periods.
- Check 5: 443 above-100% rows with reasons (426 in k16.11) and 9,606 exclusion rows, which now include the 7,866 rows
  the weighted average stands in for. The 17 new above-100% rows divide by a weighted average that lags shares issued
  during the quarter: Peloton 2019-09 (its listing), WillScot 2017-12 and Knight-Swift 2017-09 and 2017-12 (mergers),
  and Carvana 2021-06 and 2022-06, PBF 2013-06 and Shoals 2021-06 to 2021-12.

**What changed against k16.11.**
- **Deadline rows:** 51,306 of 53,629 have a share of the stock (47,433 in k16.11).
  - 3,977 rows of 160 companies gained one.
  - 104 rows of 6 companies lost one, through the other-listed-security rule. HEICO has 47 quarters from 2015 and
    Brown-Forman 38 from 2013, both through their class A. Citigroup lost 8 from 2016-12 to 2019-09: funds still report
    its CUSIP from before the 2011 reverse split, 6% to 8% of the value. U-Haul lost 4 (Series N, 2022-12 to 2023-09).
    SL Green lost 4 (2021-12 to 2022-09) and Outfront 3 (2024-12 to 2025-06): funds hold a CUSIP the books do not match.
- **Latest quarter:** 1,135 of 1,169 companies have a share (1,026).
- **The sixteen S&P 500 companies**, 14 of which now have a share. At 2026-09: Meta 59.7%, Airbnb 56.3%, DoorDash
  77.2%, Lennar 75.1%, Reddit 63.7%, TKO 72.7%, Carvana 81.6%, Block 66.2%, Estée Lauder 57.1%, Ralph Lauren 56.0%,
  Universal Health 78.8%, McCormick 84.6%, Hormel 38.0%, Constellation 72.8%. Tyson and Erie have no weighted average in the
  standard either (both report per-class figures).
- **Companies whose cover count went stale** (Visa, Mastercard, Comcast, Ford, Nike, UPS and others) also have a share
  again. It is of all classes: for Nike and UPS, whose unlisted class A is large, it is lower than the listed class's.
- **Refused:** the weighted average disagreed with the cover count at 13 companies (AFRM, AOS, BRK-B, BROS, CHTR,
  DKS, ECHO, HEI, LYFT, NXT, QS, RNG, VICR). It came to over 150% at OKLO, OPEN and QS.
- **Medians:** the median share held is 58.3% at 2013-09 and 76.7% at 2026-09 (58.8% and 77.7%). Apple, Nvidia and
  Microsoft are unchanged.

**Desk.** `scripts/build-desk-company.mts` reads k16.12 since 2026-12-06:
- S&P: 499 companies have holders; 488 have a share in the latest quarter, 29 of them from the weighted average.
- Russell: 670 companies have holders; 631 have a share in the latest quarter, 81 of them from the weighted average.
- The research tables keep k16.5.

**Not done:**
- The other listed classes are not counted in the books: HEICO and Brown-Forman class A, U-Haul Series N, News Corp
  class B, Zillow class A, Under Armour class A, Liberty's series, and Comcast's class A Special and Google's class C
  before 2015. The books' class rule matches a class whose price moves with the main one at a fixed ratio; these trade
  at a varying premium. Counting them, one share for one share, would give these companies a share of the stock again.
- Qiagen's new CUSIPs since 2024, Outfront's in 2024-12 and SL Green's in 2021-12 are not matched, so their holders
  read low.
- A weighted average lags the period-end count after a listing, a merger or a large buyback.
- Tyson and Erie have no count of either kind in the standard.

## 15. k16.13: other listed classes, older CUSIPs and Russell successors in the fund books (2026-12-06)

**Why.** k16.12 left the share of the stock empty where funds also hold another listed class that the books do not
count (HEICO, Brown-Forman, U-Haul, Zillow, News Corp, Under Armour). Looking at those classes showed a second gap:
some companies' holdings stopped or started at a CUSIP change. Outfront had no holders from 2014 to 2024, Enovis
(Colfax) none before 2022, and Service Properties and Gates almost none in September 2026.

**The books** (main repository: `scripts/build-fund-books.mts`, `worker/lib/fund-books-matching.ts`,
`worker/lib/thirteenf-table.ts`). Four additions; each new match is listed in the build log.
1. **Another listed class of the same issuer** (stage 2c), counted one share for one share. The security must:
   - be an equity issue (two digits in places 7 and 8 of the CUSIP) under the issuer prefix of a company's main security;
   - be filed under a share-class title (no note, preferred share, warrant, right, unit or depositary receipt);
   - have filed prices between half and twice the main security's in every tested quarter but one;
   - move with the main security within 10% from one tested quarter to the next in at least 85% of the steps, over at
     least four tested quarters;
   - fit exactly one company.

   The one quarter outside the band is an event: Under Armour's class A stood at twice its new class C at 2016-03,
   when each class A share still carried the class C share distributed in April. 23 classes match: Brown-Forman,
   HEICO, Under Armour and Zillow class A; Lennar, News Corp, Constellation, Bio-Rad and Liberty Global class B; Liberty
   Global class C; Comcast's class A Special; Google's class C before 2015; U-Haul's Series N; McCormick's voting
   stock; CBS's class A to 2019 (Paramount Skydance); NRG Yield's class A (Clearway); Liberty Media's series C of the
   Formula One group, before and after 2023, and of the Liberty Live group, before and after 2025; GCI Liberty's
   series C; a second New Providence Acquisition security (AST SpaceMobile); Qiagen's 2024 CUSIP. These
   positions are `secondary` in the standard and keep the period's split factor: a class at a premium or discount
   must not read as a split (lab `f112c09`).

   Left out:
   - Molson Coors class A (up to twice the class B, steps above 10%);
   - ViacomCBS's and Paramount's class A, 2020 to 2025 (up to 2.13 times the class B);
   - Liberty Global's 2023 class B (12 quarters, steps above 10%);
   - the LiLAC and SiriusXM tracking stocks, which move on their own.
2. **An old CUSIP retired at a reverse split** stands at a whole fraction of today's close (a fortieth at a 1-for-40).
   These fractions now count as exact levels, for equity issues only: a convertible note's price per dollar of
   principal can stand at one (Elevance's notes stay a share class). New matches:
   - DowDuPont for DuPont, the same registrant: 2017-09 to 2019-03, $620bn of holdings; DuPont's 1-for-3 reverse
     splits of 2019 and 2026 make a DowDuPont share a ninth of today's;
   - Beyond Meat (1-for-30), Ginkgo (1-for-40), Vroom (1-for-80), Paysafe (1-for-12) and Synta for Madrigal (1-for-35).
3. **Older CUSIPs of Russell companies on Yahoo's closes.** Yahoo's closes, with its listed distributions undone,
   were tried only for companies Schwab's history found no security for. They are now also tried for an older security
   of a company the Schwab levels did match. Outfront's CUSIP until 2024 stands 2% off Schwab's history; Colfax's
   predates it. Yahoo keys a history by today's ticker, which can carry another company's prices, so an older security
   counts only when:
   - it carries the company's issuer prefix, or the name the filers give it is one of the company's former names at
     the SEC (the event calendar's submissions files, `issuerFormerName`: the first two distinguishing words agree, an
     abbreviation counting); and
   - it was widely held beside the company's own securities in at most two quarters.

   12 count:
   - by issuer prefix: Outfront to 2024, Colfax (Enovis), Oasis (Chord), Aimco's two CUSIPs before 2020, and the
     Formula One group's series A before 2023;
   - by former name: Centennial Resource Development (Permian Resources), JDS Uniphase (Viavi), Springleaf (OneMain),
     Lion Biotechnologies (Iovance), NRG Yield (Clearway) and New Providence Acquisition (AST SpaceMobile).

   8 are refused:
   - Legacy Healthcare Realty: the continuing company is Healthcare Trust of America, whose own CUSIP the books do not
     match before 2022;
   - Computer Sciences (DXC), Howard Hughes Corp (Howard Hughes Holdings), Cott and Primo Water (Primo Brands) and
     RADA (Leonardo DRS): other registrants;
   - Harbinger and HRG Group, traded beside the old Spectrum Brands stock that the Schwab levels match to Spectrum
     Brands.
4. **Successors for the Russell companies.** A short new CUSIP that takes over the predecessor's funds was found
   only for standard (S&P) companies. A Russell company now uses the closes its securities were matched on, on today's
   split basis, so the new CUSIP is one of today's shares. New:
   - Gates (2026-09), Service Properties (2026-09, after its 1-for-5), Ascendis's ordinary shares replacing its ADSs
     (2026-06) and Sunbelt Rentals (2025-12);
   - SL Green's 2021-12 CUSIP, a standard company that the Russell path reached.

The books match 1,432 securities (1,403 for k16.12): 1,323 by price levels, 43 by the map, 18 on Yahoo's closes, 17
share classes, 23 other listed classes and 8 successors. The flows were rebuilt from them (385 funds, 1,193 companies).

**The standard** (lab `src/thirteenf/model.mts` `chooseShareDenominator`, lab `dbb4575`). The share of the stock must
divide by every class the books count. When the books count another listed class of the company in a quarter, a valid
cover count gives way to the weighted-average basic shares of every class if the latest filing that gave both counts
shows the cover count to be of one class: the weighted average more than 15% above it. The age, size and 150% rules of
section 14 apply. Otherwise the cover count stays. HEICO's cover count is its common stock, 55 million of about 139
million shares. A first build without this rule (kept as `std-k16.13-attempt1`) gave HEICO 106% to 179% of that count
in 44 quarters, and no share was shown.

**Scheduled run.** The first scheduled `fund-books` run (2026-12-06 06:32Z) ran out of Node's default 4 GB heap.
`fund-books` and `fund-flows` now run as `npx tsx --max-old-space-size=12288 …`; tsx passes the flag on to Node.

**Scan.** `unmatched-classes.py` over the books above:
`fund-books/sec-13f-datasets/unmatched-listed-20261206-k1613.json` (SHA256 `2aaaa9bdd5ae7adde2d114fb7598b45480effc17440167c80ea62edca935a3d3`, matched securities `34af02182473…`).
A scan of an intermediate build is kept as `…-k1613-attempt1.json`, not used. The companies still at 5% or more in a
period:
- Liberty Media (the SiriusXM and Braves tracking stocks, 2016 to 2023);
- Liberty Live (2023-12);
- Citigroup (its CUSIP from before the 2011 reverse split, 2016-12 and 2018-12);
- Qiagen's CUSIPs of 2025 and 2026.

**Build.** `fund-books/std-k16.13` (`std-k16.13-build-20261206.log`, 2026-12-06 08:14Z, lab `dbb4575`). Every gate
passed:
- 9,364,544 positions (9,270,894 for k16.12) and 107,352 company quarters (106,698);
- price coverage 98.41% (98.44%);
- the latest tie-out holds 1,169 companies with no difference;
- check 5: 448 above-100% rows (443) and 9,595 exclusion rows (9,606), 20 of them `unmatched_listed` (565).

`build.json` `bcce41be…`, `company-quarters.jsonl` `ccf1068e…`, `gates.json` `8bd8b941…`.

**Result, deadline rows against k16.12:**
- 53,953 rows (53,629): 324 new, none gone. The new rows are the older securities' quarters: Outfront 40, Enovis 35,
  Aimco 30, Chord 30, Formula One 30, Beyond Meat 29, Permian Resources 23 and others.
- 51,866 rows have a share of the stock (51,306). 560 rows gained one and none lost one. The most: Under Armour 51,
  HEICO 47, Zillow 46, News Corp 44, Outfront 43, Brown-Forman 40, Enovis 35, Liberty Global 31.
- The share moved by more than one point in 78 rows. The class now counted raised it: Lennar by 2.5 points in 2026-09
  (class B), Brown-Forman by 2.4 to 3.8 points.
- Latest quarter: 1,144 of 1,169 companies have a share (1,135). The median share moved by at most 0.3 points in any
  quarter (2015-12); it is 58.4% in 2013-09 and 76.7% in 2026-09.
- Examples for 2026-09: HEICO 65.4% (2016-06: 44.1%), Under Armour 72.4%, Zillow 54.5%, News Corp 66.7%, Brown-Forman
  39.9%, U-Haul 29.5%, Liberty Media's Formula One group 70.4%, Outfront 90.4% (2014-12: 87.8%), DuPont 71.0% (2017-09,
  as DowDuPont: 59.1%).

**Left as they are:**
- **Enovis 2022-03 (192%).** Colfax's 1-for-3 reverse split of April 2022 came with the ESAB spin-off. Yahoo lists the
  two as one factor, 0.581, which the Russell split check treats as a distribution. The share basis before April 2022
  is therefore Colfax's own. The shares are three times today's count, and so are the counts they divide by. In
  2022-03 alone, the count (December 2021, restated in May 2022) is already on the new basis.
- **Beyond Meat 2025-12 (160%).** Its debt exchange of October 2025 multiplied the shares after the September count.
- **HEICO 2013-06 to 2014-12.** No valid cover count, and the weighted average disagrees with the last cover count (it
  is of one class).

All three show no share on the desk, with the reason.

## 16. k16.14: the listed classes' count, Qiagen's chain of CUSIPs and Enovis's split (2026-12-06)

**Why.** Until k16.13, the share of the stock divided the funds' shares by a count of every class whenever one was
filed. At a company with an unlisted class, the funds can hold only the listed shares, so a count of every class makes
their share read too low: Nike's class A, held by the Knight family and Swoosh LLC, is not listed; Nike showed 57.1% in
2026-09. Two smaller items from the k16.13 list were also done here: Qiagen's CUSIPs of 2025 and 2026, and Enovis's
reverse split of April 2022.

**The count by class** (lab `src/thirteenf/class-counts.mts`, read only). From every 10-K and 10-Q in the S&P 500 and
Russell 1000 extracts of the SEC financial statement data sets (142 quarter extracts, 64,749 filings), the counts at
the filing's own balance sheet date:
- `CommonStockSharesOutstanding` and `CommonStockSharesIssued` with one `ClassOfStock` member, alone or with the
  `EquityComponents` member `CommonStock` or `CommonStockIncludingAdditionalPaidInCapital`. A filing with none of
  these falls back to rows whose only member is an `EquityComponents` member (Nike's 2013 10-K);
- the weighted-average basic shares of the quarter and of the year ending that day, without a member and per
  `ClassOfStock` member.

24,393 filings of 873 companies give a count by class:
`fund-books/class-counts/class-counts-20261206.json` (SHA256 `d7d6143eee8dd73bc80210fa20872912749ad52181fc491453776dca7ad5c652`).

**The class each held security is** (lab `src/thirteenf/class-titles.py`). Its source is the title of class the filers
give each equity CUSIP in the 16 SEC Form 13F data sets (64,191 issues, shares only):
`fund-books/class-counts/class-titles-20261206.json` (SHA256 `2a842f9f0f43d884a285ba385672d5060336920821e81399121916ddc4404106`).
`classLetter` (lab `model.mts`) reads the titles:
- A letter is read from "CL A", "CLASS B" or "CAP STK CL C". A security gets that letter when at least a quarter of its
  rows carry a lettered title and 95% of those name the same letter.
- A security is the company's unlettered common stock when at most 2% of its rows carry a lettered title.
- Otherwise its class is unsettled, and the company's quarter gets no count by class.

Of the 1,401 matched securities, 230 are lettered, 1,146 are unlettered common stock and 25 are unsettled.

**The rule** (lab `listedClassVersions`, `chooseShareDenominator`; lab `d8861a5`, `f31d7f5`). A balance sheet's
members are read as classes:
- `CommonClassA`, `CommonStockClassA`, `ClassACommonStock` and the capital-stock forms read as a letter;
- `CommonStock`, `CommonStockNoClass` and the like read as the unlettered common stock;
- any other member (`NonvotingCommonStock`, `SeriesA…`) leaves the filing unused.

A filing counts for a quarter when all of these hold:
- every member has a class, and no class appears twice;
- every class the funds' books hold in the quarter is among them;
- all the classes together are within 3% of the weighted-average basic shares. The average is taken in this order:
  the quarter's; the sum of the classes' own averages; the standard's count of the quarter filed by then; the year's.

The 3% check rules out:
- issued counts that include treasury shares (Ford, Hershey, Regeneron);
- an Up-C's class B, which has no share of the earnings;
- a class missing from the balance sheet.

Outstanding counts come first; issued counts count only when they pass the same check.

The listed classes' count is the sum of the classes the books hold. It is selected like the other counts: the latest
known by the row's date, on today's share basis, at most 400 days old and at least 1,000,000. It is used:
- **first,** when the balance sheet counts a class the books do not hold (Nike's class A; Alphabet's class B; UPS's
  class A; Estée Lauder's, Ralph Lauren's, Airbnb's and Meta's class B);
- **as a stand-in,** when every class is held and no other count is usable (HEICO's common stock and class A in
  2013–14, before its cover counts are usable);
- **not at all,** when a valid cover count is of a later quarter and is not within 10% of that balance sheet's count of
  every class. Such a cover count is the listed class's own count, or the classes have changed since. Optimum's class A
  was 287 million in December 2025 and 164.5 million on its September 2026 cover, after about 200 million shares were
  retired. A first build without this condition is kept as `std-k16.14-attempt1`; it gave Optimum 34.2% instead of 59.7%.

The rule is also not applied when the funds' shares exceed 150% of the count (another unit). Its reason row in
`denominator-exclusions.json` is kind `listed_classes_used`, with the classes listed and unlisted, the count of every
class and the outcome. The source of the count used begins with `listed classes (balance sheet count by class)`.

**Qiagen** (main repository: `scripts/build-fund-books.mts`, `worker/lib/fund-books-matching.ts`). Qiagen's synthetic
share repurchases give its share a new CUSIP each time:
- N72482123 to 2024;
- N72482149 from 2024-03;
- N72482206 from 2025-03;
- N72482156 from 2026-03.

The successor stage could not link them, for two reasons:
- **Price gate.** The company's closes stand about 5% off the funds' filed prices before 2026, which failed the 2% gate.
  A successor now also passes when its filed price is within 2% of the predecessor's own filed price in the same
  quarter, from the funds that still filed the old CUSIP: the same share under a new number.
- **No chain.** The predecessor had to be the quarter's main security. When none was held, it is now the company's
  matched security with the most filers in the quarter before (never a class at a fixed ratio, such as Berkshire's
  class A). A second successor pass runs after the listed classes (stage 3b), up to five rounds, until no new link is
  found.

New matches:
- N72482149, now a successor (it was matched as another listed class);
- N72482206 and N72482156;
- IAC's CUSIP of 2020–21 (44891N109), linked to People Inc. (IAC Holdings, CIK 1800227). The funds' filed names say
  it is IAC's.

The books match 1,435 securities, with 22 other listed classes and 12 successors. The flows have 385 funds and 1,194
companies.

A drop of about 5% in the funds' shares remains at each Qiagen change: the repurchase consolidates the shares. Funds
show it as selling (2025-03: 95 sellers against 48 buyers). Qiagen is outside the standard's companies, so it has no
company-quarter rows.

**Scan.** `unmatched-classes.py` over these books:
`fund-books/sec-13f-datasets/unmatched-listed-20261206-k1614.json` (SHA256 `884b2e119ef3a80ef62c7660221da5d78f136ebd3660929b09f623f2691524ee`).
Qiagen's CUSIPs are gone from it. Three companies remain at 5% or more in a period: Liberty Media, Liberty Live and
Citigroup.

**Enovis** (main repository `worker/lib/desk-company.ts` `splitsInDistributions`, read by the lab's Russell share
basis). Yahoo lists Colfax's 1-for-3 reverse split and the ESAB spin-off of April 2022 as one factor, 0.581. A
distribution of Yahoo's now holds a whole-number split when both of these are true:
- every share count filed before its day and restated after it (with no other event between) moved by more than 25%;
- all those moves round, within 2%, to the same split.

Colfax's December 2021 basic shares were filed as 156,249,234 and restated as 52,083,078. That is a 1-for-3, leaving
a distribution of 1.743 for ESAB. Enovis's 2022-03 share is 64.0% (192% in k16.13).

**Build.** `fund-books/std-k16.14` (`std-k16.14-build-20261206.log`, 2026-12-06 13:33Z, lab `f31d7f5`). The inputs
were refreshed since k16.13: prices p1.20261206, S&P fundamentals `v3.3-20261206T113109Z`, Russell
`r1-v3.3-20261206T094454Z`. Every gate passed:
- 9,365,086 positions (9,364,544 for k16.13) and 108,523 company quarters (107,352). The rows added are the September
  2026 quarter's plus_10 rows (1,169; their date, 2 December, is now inside the books) and People Inc.'s two rows of
  2021-03 (IAC's CUSIP of 2020–21);
- price coverage 98.41%;
- the latest tie-out holds 1,169 companies with no difference;
- check 5: 498 above-100% rows (448) and 11,008 exclusion rows (9,595), 6,500 of them `listed_classes_used`.

`build.json` `f983f226…`, `company-quarters.jsonl` `45172359…`, `gates.json` `3e193401…`,
`denominator-exclusions.json` `cb75dfca…`.

**Result, deadline rows against k16.13:**
- 53,954 rows (53,953); 52,165 have a share of the stock (51,866).
- 3,230 rows of 128 companies divide by the listed classes' count, 90 of them in 2026-09.
- 306 rows gained a share, most of them where no count was usable before: Erie 42, Vicor 42, RingCentral 41, Charter
  37, EchoStar 20, ADT 19, Boston Beer 18, Lyft 18, QuantumScape 15, Affirm 11, Tyson 8, HEICO 7 (2013-06 to 2014-12,
  31.5% to 40.7%), Enovis 1.
- 2,434 rows moved by more than one point, at 124 companies. For 2026-09:

  | Company | k16.13 | k16.14 |
  |---|---|---|
  | Nike | 57.1% | 70.4% |
  | UPS | 54.5% | 62.0% |
  | Meta | 59.7% | 69.1% |
  | Alphabet | 57.5% | 62.0% |
  | Airbnb | 56.3% | 78.9% |
  | Estée Lauder | 57.1% | 83.8% |
  | Ralph Lauren | 56.0% | 89.1% |
  | Dolby | 58.7% | 92.3% |

- The median share of the latest quarter is 77.1% (76.5%), and 1,136 of 1,169 companies have a share (1,128).
- Lower shares, where the old count was from before an IPO: Robinhood 2022-03 (55.6% to 17.4%, a count of June 2021),
  QuantumScape 2022, Chime 2025-09 (86.3% to 16.9%), CrowdStrike 2020-03, Pinterest 2019-09, Duolingo 2022.
- 27 rows now stand above 100%, against a count of the listed class that is older or narrower than the funds' shares:
  - Hyatt 2025: 104% to 108% of its class A;
  - Dropbox 2026: 107% to 115%;
  - SPAC quarters of Virgin Galactic (2018–19) and AST SpaceMobile (2021), whose balance sheets leave out the class A
    shares subject to redemption;
  - AMC 2017-03, against a class A count from before the Carmike merger and the February 2017 offering;
  - single quarters of RingCentral, PBF, Workday, Twilio, CrowdStrike, Snowflake and UL Solutions.

  The desk shows no share for these rows, with the reason.

**Left as they are:**
- **Tyson, Constellation Brands, Coca-Cola Consolidated and Warner Bros. Discovery.** They file per-class issued
  counts only, with the treasury shares in them, so the 3% check rejects them (Tyson's class A: 378 million issued,
  282 million on average). Tyson has a share only in 2015–16, when its issued count passed.
- **A listed class's count carried for up to 400 days** when the later balance sheets give no class counts (Molson
  Coors 2024-12 to 2025-06, from June 2024). Falling back to the newer count of every class would lower Estée Lauder,
  Universal Health and Workday by 20 to 40 points in their quarters between annual reports. That is a larger error.
- **Beyond Meat 2025-12 (160%)**, as in k16.13.
