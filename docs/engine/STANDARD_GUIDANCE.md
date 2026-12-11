# Standard guidance — what companies said about future periods, as point-in-time rows

The guidance standard holds every statement of guidance that a local language model read out of the earnings
releases of the index companies, with the period it speaks about, the numbers, the quote it rests on and the first
session it could be acted on. This document is the process, so that the build can be repeated and its limits are
known. The current build is **g1.2.20261122, final**.

- **Code:** lab `C:\dev\alpha-engine-lab\src\research\guidance\`: `build_guidance_std.py` (the build; its header is
  the authoritative list of rules), `fiscal_calendar.py` (fiscal labels and period ends), `load-mysql.mts` (loader).
- **Data:** `D:\research\alpha-engine\guidance\std\<UTC stamp>\`; the final build is `20261123T033803Z`.
- **Tables:** `alpha_research.std_guidance_releases`, `std_guidance_statements`, `std_guidance_rejected`,
  `std_guidance_builds`, keyed by `guidanceVersion`; a stored version is never replaced.
- **Used by:** the desk Company page (guidance history), the pooled engine's stage 1, the factor tests of
  2026-11-18 (lab `docs/findings-pooled-guidance-2026-11-18.md`).

## 1. Where the statements come from

1. **Releases.** The earnings releases of the release calendar (8-K item 2.02 exhibits, cached under
   `worker\cache\edgar\<cik>\`), one record per exhibit.
2. **Extraction (GPU).** A local model (`qwen3.5:9b`) read each exhibit's guidance passages and listed statements:
   measure, basis (GAAP, adjusted, not stated), period, low/high/point, unit, and the quote. The outputs are
   `guidance-pass2\results.jsonl`, `guidance-pass2-rest\results.jsonl` and `guidance-pass2-long\results.jsonl` (a
   long-context rerun of 4,041 exhibits the first pass may have read incompletely) under
   `D:\research\alpha-engine\engine\lab\data\engine\`.
3. **Validation at extraction.** A statement is kept only when its quote is in the release and its numbers are in the
   quote. The others are written to `rejected.jsonl` for audit and are not part of the standard.

The build itself uses no model and no network: it reads those result files, the standard session calendar, the
registry, SEC companyfacts (fiscal labels) and the EDGAR filing index (transition reports).

## 2. The rules of the build

- **Availability:** the first session whose 09:30 ET open follows the SEC acceptance time (the insider standard's
  rule); never a weekend. The sessions are the traded ones, then the sessions the exchange has scheduled in the ten
  days after the last of them (lab `src/research/guidance/exchange_calendar.py`, from 10 December 2026): its holiday
  rules and listed closures, which give every traded weekday since 2000 in the standard calendar, and are used only
  while they do (`build.json` `inputs.sessions.scheduled`). A release of the last evening is therefore dated to the
  next morning's session in the night's build; before, it stayed undated (null) until the session had traded, and was
  read by nothing for a night.
- **The release's own quarter:** its fiscal period end placed on the company's own 10-Q/10-K labels. SEC's fiscal-year
  labels are repaired first: whole-year naming changes are removed (NVDA, CRM, WMT and others around 2014; TJX 2019;
  STZ 2018; BBY 2020-2022), real fiscal-year changes stay, and before a transition report there is no label.
- **The statement's period:** read from its words on the same labels (`periodKind`, `periodFy`, `periodPart`,
  `periodHow`), and its last day (`periodEnd`: the period end of the 10-Q/10-K with that label, or counted on in
  quarters from the nearest one). `periodEnd` is the key for joining guidance to reported figures.
- **Period labels written compactly** (`fiscal_calendar.spelled`, since 2026-12-07; lab
  `docs/guidance-period-labels-2026-12-07.md`): before a period text is read it is put in the parser's own spelling.
  - A typographic apostrophe is the plain one ("FY’26", "Q2’09").
  - A quarter glued to its fiscal year is separated ("Q4FY27"); "FQ3" is the third quarter.
  - An estimate mark after a two-digit year is dropped ("1Q06E"); "fiscal '18" names the fiscal year; a half may carry
    a two-digit year ("2H07").
  - A text with several different two-digit fiscal years and no four-digit one is several periods (`multi`), like a
    text with several four-digit years ("FY’24 – FY’26").
  - Calendar-year labels ("CY21") stay unread: a calendar year is not the fiscal year of every company.
  - In g3 the rule gave a period to 1,026 statements that had none (PTC's yearly guidance, written "FY’26", alone
    793), read the year of 484 quarters from the text instead of inferring it from the release's own quarter, and
    made 100 statements that name several fiscal years `multi`.
- **A period written as a date alone** (lab `period_heading.py`, since 2026-12-11; lab
  `docs/guidance-period-headings-2026-12-11.md`). A statement whose period text is only a date ("December 31,
  2026") takes its kind from the release table the date heads, as both readers saw the release:
  - the quote's line, then the nearest line above it (at most 60 lines) holding the same date, which must be a table
    row with the date in a short cell (a date in a sentence belongs to the sentence);
  - the period words of the date's own cells, else of up to three short heading lines just above, holding no figure
    but years, dates, compact labels or footnote marks; one kind only ("Fourth Quarter Outlook", "Year Ended",
    "Three Months Ending").
  - The period is then "quarter ending <date>" or "year ending <date>", `periodHow` = `heading_<rule>`; without such a
    heading the date is read as before (a bare year is the fiscal year). Each lookup is in the build's
    `headings.jsonl`; the files read are hashed in `build.json` (`inputs.headings`).
  - Why: Entegris heads its outlook tables "Fourth Quarter Outlook" over a column dated "December 31, 2026"; g3 held
    those statements as the year's, and the forecast script started its fourth-quarter operating margin at 32.2%
    where the company stated 23.0% to 23.7%. Of 912 date-alone statements 32 find a heading: 17 move from a year to a
    quarter (Entegris 15, MonolithicPower 2), 15 confirm the year.
- **Timing:** forward, reported, earlier or undetermined against the release's own quarter. Only forward rows are
  guidance; the model sometimes listed results too.
- **Checks on the measure:** `metric_conflict` (the quote names another measure), `metric_unconfirmed`,
  `unit_mismatch`, `ffo_as_eps`, `low_above_high`, `reported_range` (a range for the quarter just ended).
- **Per-share figures written in cents** (`guidance_units.py`, since g3.20261207): a per-share statement whose every
  figure stands right before the word "cents" without a dollar sign, and whose reader kept the cents ("80 to 83 cents
  per share" read as 80 to 83), is divided by 100 and flagged `cents`: 245 statements of 50 companies (Microchip 33,
  Amcor 28, ONEOK 21, Southwest 16). A figure in dollars beside the word ("$0.25, or 25 cents") is left alone.
- **Duplicates** inside a release carry `duplicateOf`.
- **The rerun's rows** are added only when the first pass does not have them (the union rule); `runs_disagree` marks a
  slot for which the two extractions share no value.

**The guidance view** for research and for the page: `timing = forward`, `duplicateOf` null, none of the flags
`metric_conflict`, `metric_unconfirmed`, `unit_mismatch`, `low_above_high`.

## 3. The final build in numbers

| | |
|---|---|
| Release exhibits | 48,351 (27,716 with statements, 13,354 with none, 7,281 without guidance text) |
| Statements | 176,459 (156,546 from the first pass, 19,913 added by the rerun) |
| Guidance view | 157,031 |
| Rejected at extraction (audit only) | 128,969 |
| Timing | forward 162,638 · reported 6,548 · undetermined 6,478 · earlier 795 |
| Period kind | fiscal year 125,794 · quarter 43,619 · unknown 4,121 · several periods 2,001 · half 849 · year to date 75 |
| Release's own quarter labelled | 99.95% |
| Period end | from a filed period 136,735 · counted on 33,257 · none 6,467 |

Gates (`gates.json`, all passed): releases written equal releases read; one extraction version; no availability
before acceptance and none on a weekend; every company in the registry; statement ids unique; the release's own
quarter labelled for at least 95%; rerun keys known.

## 4. Loading

```powershell
npx tsx C:\dev\alpha-engine-lab\src\research\guidance\load-mysql.mts <build folder> <provisional|final> [--complete-verified]
```

Run from `C:\dev\alpha-engine`. Batches of 500; the output hashes are checked against `build.json` before writing;
every row is read back and compared with the files; the builds row is written last. The final load (2026-11-22):
353,779 rows, of which 353,626 equal exactly, 153 to the last digit of a double, none different or missing.

## 5. What it is not

- **Not every statement a release makes.** The model read guidance passages; a long release may be cut off
  (`window_cut_off` on 21,672 rows), which is why the rerun exists.
- **Not the outcome.** Revenue and GAAP earnings per share are compared with the filed statements (a fiscal year's
  GAAP EPS with the 10-K's figure as first filed, from SEC companyfacts: the standard fundamentals hold quarters). The
  desk also compares the GAAP margins, operating income, operating expenses, net income and tax rate and the cash
  measures with the standard fundamentals' first-reported figures (a fiscal year from its four quarters); adjusted
  figures, EBITDA and growth have no filed counterpart. Adjusted earnings
  per share, the commonest kind of earnings guidance (24,749 forward rows against 7,722 GAAP ones), have no filed
  counterpart: the reported adjusted figure is read from the releases' reconciliation tables by a separate reader
  (`scripts/build-adjusted-eps.mts`, handoff 217), and for a quarter that reader did not read, from Claude Haiku's
  reading of the release (the figures standard f1; the desk's rule is `mergeAdjustedActuals` in
  `worker/lib/desk-company.ts`, handoff 423).
- **Revenue basis labels are noise:** the same revenue series comes out labelled GAAP, adjusted or unlabelled from
  one release to the next. Treat revenue as one series; the basis matters for earnings per share only.
- **A quote can be right and the measure another:** segment revenue, a non-comparable definition. Consumers compare
  with the reported figure and treat a difference of more than half as another measure.
- **Per-share figures stand on the shares of their day.** A statement made before a split is on the old shares; the
  standard does not restate it. The desk does (`buildDeskCompanyGuidance`, handoff 447): every update of a period is
  put on the shares of the reported figure, or of the period's latest release until it is reported.
- **Not the change.** The standard holds what each release said; whether two releases' figures are the same guidance
  is the consumer's reading. The desk reads the earlier figures a release itself names (`worker/lib/guidance-earlier.ts`)
  and measures a change from them where they are not the ones it last read.
- **No analyst estimates.** This is the company's own guidance, not the market's expectation.

## 6. A new build

New releases need the extraction first (GPU; the owner's go), then `python -I build_guidance_std.py` from the lab
folder with `GUIDANCE_RERUN` set when a rerun file is to be merged. The build writes a new stamped folder; nothing is
overwritten. Compare its `gates.json` and counts with the previous build's, then load it as a new version.

The nightly refreshes (`std-guidance-refresh` for g1.2, `std-guidance-g3-refresh` for g3) compare a new build with the
published one before the pointer moves (`std-guidance-refresh-lib.mts`, `compareGuidanceBuilds`): no published
statement may be missing and no count may fall, except the statements of a filing read again.

**Merged, not lost** (since 2026-12-07). When a rule of the build makes two readings name the same period, the union
rule keeps one row where two stood, and the second reading's row is gone. Such a row is counted as merged when the
new build holds, in the same release, a row of the other reading with the same figures and the same measure (or one
of the two "other", or revenue and revenue growth, or one quote inside the other) that names the gone row's reader.
The statements count and the guidance view may fall by the merged number only, releases never; every other missing
statement refuses the build as before. The regression file names the count (`mergedStatements`).

**Duplicated, not lost** (since 2026-12-11). A published view row that the new build reads as a duplicate of another
row of its release (`duplicateOf` naming a row the build holds) leaves the view as every duplicate does. The
regression counts such rows (`duplicatedStatements`) and lets the guidance view fall by that many. The heading rule
gave MonolithicPower's two GPU-reader rows the period of the release reading's rows with the same figures: merged
in g3, duplicates in g1.2 (view 157,347 to 157,345).
