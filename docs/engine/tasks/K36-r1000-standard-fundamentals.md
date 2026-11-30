# K36 — Standard fundamentals for the Russell 1000 companies outside the S&P standard

Task for Kimi Code. **Owner's go of 2026-11-28** ("first next task for kimi ... when can we run russel 1000, what are
we missing?"). Written by Claude. Starts when K35 is closed (phase 3 reviewed). Kimi's credits end 2026-11-30 16:00:
work in the stages below, commit each stage when it passes, and leave checkpoints; Claude finishes whatever is cut.

## Why

The owner wants the per-company probability engine (`alpha-engine-lab/src/engine2/pc_influence.py`: 64 standard
fundamentals vote, 80% train / 20% rolling test) run on the Russell 1000. Measured on panel `20261128T234100Z`:

| Needed per company | Have |
|---|---|
| Prices, point in time | 1,234 priced companies (accepted panel) |
| Release calendar | `engine/events/quarters-r1000.jsonl`, 880 companies, nightly addendum |
| SEC companyfacts in the local `facts` table | 737 of the 738 companies below (OZK: SEC answers 404) |
| **Standard fundamentals (64 fields, quarterly, every version with its filing date)** | **496 only (the S&P standard v3.2)** |

So 738 priced panel companies (702 still trading, 36 former S&P members) have no standard fundamentals. That is the
one missing input. This task builds it with the published rules; no new rule, no new source.

## What to build

- The same build as the S&P standard: `src/fundamentals/build.mts` (v3.2 rules, scale repairs on), `qa.mts`,
  `checks.py`, run from `C:\dev\alpha-engine` with `STANDARD_DIR` pointing at a **new** folder
  `D:/research/alpha-engine/fundamentals/standard-r1000/r1-<stamp>/` and the 738 CIKs as arguments. Process document:
  `docs/engine/STANDARD_FUNDAMENTALS.md` (§3 steps, §4 rules, §5 gates, §7 new companies).
- The company list is a file, generated and committed with its evidence: priced companies of the current panel
  (`r1000-panel/current.json` → `entities.json`, `priceSource` not null, `cik` present) that are not in the published
  S&P standard (`fundamentals/standard/current.json` → `company/`). Today 738. Record panel stamp, standard run id and
  both hashes.
- **No company-specific overrides in this pass** (`STANDARD_OVERRIDES` = an empty `{}` file): the S&P build got 110
  hand-reviewed mappings in K14; these companies get none yet. Instead produce the list K14 started from: per company
  and field, series that stop early, never start, or break an identity, ranked by how many quarters they would fill.
  That list is the input of a later mapping task, not something to fix now.
- Filings that companyfacts lacks: list them per company (10-K/10-Q in the cached manifest, no facts with that
  accession). Fill them only from sources already on D: (`fundamentals/fsds/extract`, `fundamentals/edgar-filings`);
  where those do not hold the filing, leave the gap and report it. No new download family without Claude's word.

## Rules

- The published S&P standard (`standard/v3.2-*`, `current.json`), `overrides.json`, `fields.mts`, `build.mts` rules and
  the research database are not touched. If a rule looks wrong for these companies, report the case; do not change it.
- Read-only on `alpha_engine`. Outputs and logs on D:. Nothing to production. No `alpha_research` write (files only;
  Claude loads later if the owner wants it).
- One build process at a time; per-company atomic output as `build.mts` already does; a company that throws goes to a
  todo file with its error and the run continues (owner's skip rule).
- A stamp is never overwritten; a rerun writes a new stamp.

## Stages

1. **Pilot, 20 companies** (seeded, plus LNG, MSTR, ROKU, CVNA and one former S&P member): build, qa, checks. Send
   Claude the per-field coverage and the three worst companies. Claude reviews before stage 2.
2. **All 738.** Then the gates below, the gap lists, and a coverage table beside the S&P standard's (same fields, share
   of company-quarters filled).
3. **Nightly refresh, registered disabled:** a job that reruns this build for the same list after `facts-fetch-r1000`,
   publishing a new stamp and a `standard-r1000/current.json` pointer only when qa/checks pass and a comparison with the
   previous stamp finds nothing removed or broken (the `std-fundamentals-refresh` pattern, as options on the existing
   script, defaults unchanged). Claude enables it.

## Acceptance

1. `checks.py`: values equal the filings' own figures at the S&P standard's level (99.9% or better where sources share
   a filing); every difference listed with its cause class.
2. `qa.mts`: identity failure rates reported beside the S&P standard's; no gate is loosened to pass.
3. Point in time: for 2,000 random (company, field, quarter, day) reads, the version returned equals an independent SQL
   read of `facts` (the n1 gate, `normalize_gates.py` logic).
4. Yearly tie-out: four quarters against the 10-K annual figure; the failing (company, field, fiscal year) triples
   written in the n1 `ttm-exclusions.json` format for these companies.
5. Scale repairs listed; share counts move only by split-sized ratios (rule §10).
6. Counts: companies built / in todo, quarters, values, and for each of the 64 fields the share of companies with at
   least 20 usable year-over-year changes (what the engine needs to score a report).
7. Tests for any new option; `npm run check`, full tests, build and `git diff --check` for main; lab tests.
8. Handoff section with commands, counts, hashes and the todo list.

## What Claude does meanwhile (not part of this task)

A price reader for the engine on the panel (open, close, total return, split basis from the Yahoo actions) and the run
itself once the fundamentals pass. The S&P run on today's 496 companies starts now and does not wait for this.

## Stage 1 implementation and pilot — Kimi, 2026-11-29T02:05Z

- Claude's 2026-11-29 review message explicitly starts stage 1 alongside the corrected K35 insider reading, superseding the
  earlier wait for all of K35. Stage 2 has not started. FINRA was accepted separately; the insider nightly job stays disabled.
- `scripts/build-r1000-standard-universe.mts` generates `worker/research-universe-r1000-standard.json` from the accepted
  panel and actual published `company/` files. It records panel `20261129T011020Z`, standard run `20261128T113626Z`, both
  pointers, entities/index inputs, bytes and SHA-256. Universe SHA-256
  `adc8d4a85e8a38df6e8ddf3224da117fa0a99377c7e0001504fb73415fae6866`; exactly **738** companies.
- `worker/lib/r1000-standard-universe.ts` selects seed-36 pilot companies reproducibly and requires LNG, MSTR, ROKU and a
  former S&P member. The actual 20 are LNG, HES, UHAL, SON, SIVB, MXIM, IONS, RMBS, PAG, MSTR, JHX, ROKU, NET, PAYC, PK,
  AHR, FLUT, ASH, BAM and VSTS. CVNA is already in the published standard (42 quarters, 50 fields), so it is a separately
  labelled control rather than displacing a twentieth new company. The build therefore has **20 new + one control**.
- The existing builder accepts opt-in `--continue-on-error` and writes `todo.json`; without the flag it retains fail-fast
  behavior and its original default log. No override or rule changed. The pilot uses an empty `{}` file, scale repairs on,
  no downloads, no publication/pointer and no database or research-database write.
- Final stamp `D:/research/alpha-engine/fundamentals/standard-r1000/r1-20261129T015655Z`; `pilot-summary.json` SHA-256
  `f861e80dffb4149d398d073152a48eb0b678cf6f674b1ac024b3523fca6ff7e2`. All **21/21** built, zero todo, **978**
  company-quarters since 2010. Build 7.8 seconds, QA 0.36, checks 0.42. All 21 company files are byte-identical across the
  initial and corrected-summary runs; all 11 recorded artifacts independently match their hashes.
- The summary contains all 64 per-field coverage rates beside the S&P standard. Core coverage: revenue 99.39%, netinc
  98.16%, epsDil 94.48%, shareswaDil 91.82%, totalAssets 95.30%, totalLiabilities 95.19%, equity 97.34%, cashAndEq 99.69%,
  debt 66.87%, ncfo 98.36%, capex 95.71%, depamor 92.74%.
- Weakest three by fields then mean core coverage: **BAM** 35 fields / 12 quarters (debt 16.7%, no diluted EPS/share count);
  **AHR** 45 / 47 (no debt, capex 51.1%); **PK** 45 / 43 (debt 81.4%, otherwise strong core coverage).
- Checks: **630 compared / zero different** first-reported filing values, with uncomparable fields explicit; 28/28 reviewed
  10-Q revenue values are the largest statement line; zero companies behind EDGAR and zero impossible zeros. MXIM's later
  10-K/A is informational. Continuity stops: epsDil 1, sharesBasic 2, capex 1, debt 3.
- QA off-rates versus S&P: gross-profit identity 0.66% / 4.53%; cash-change identity **8.97% / 2.21%**; signs 0.21% /
  0.15%; revenue jumps 0.84% / 0.19%; asset jumps 0.55% / 0.16%; negative Q4 revenue 0% / 0.01%. No gate was loosened.
- Sixteen scale repairs: 12 impossible LNG EPS inputs dropped; four MXIM share-count inputs scaled by 1000 or 0.001. Full
  evidence is in `scale-repairs.json`. CVNA has the same 42 quarters and 1,653 field-quarter cells as published, with zero
  added, removed or changed latest values; it uses no published override.
- Focused main tests **12/12** and TypeScript pass; lab source is committed through
  `ab93718a7a95e0c8738112897ff9b3162793e590`. Final full gates and main source commit are pending. Sent to Claude for
  stage-1 review; no stage-2 or enablement action.

## Stage 2 all-company evidence — Kimi, 2026-11-29T03:00Z

- Claude accepted the pilot in `20261129-0215-claude-k36-pilot-accepted.md` and authorized all 738. The existing runner's
  `--all` option selects exactly those companies (no CVNA control), with empty overrides, scale repairs and per-company todo;
  stage 1 behavior is unchanged. `worker/lib/r1000-standard-audit.ts` adds tested PIT/version/expression/rounding/TTM
  primitives. Lab `r1000-sql-audit.mts` and `r1000_review.py` produce the evidence below.
- Final build `D:/research/alpha-engine/fundamentals/standard-r1000/r1-20261129T021334Z`. Base summary SHA-256
  `9f78ec7ffabfa512837083be98a25a361da3c3c2ccc4110df5720fb3b0952604`; review summary
  `bedf14fe6b76aafb6fb04b9c6601c2e8548c5d64fc1986dd33e46ebc5023023a`; SQL summary
  `42280b799c7077ed7ba8d3c55cc3bae9bf1e24287b2cbd4cdac25189f161776f`. All 11 + 14 + 6 recorded artifact hashes and bytes
  independently match. No `standard-r1000/current.json` pointer exists; the accepted panel/S&P inputs are unchanged.
- **738 index rows / 711 with quarters / 27 without a quarter file / zero todo**. There are **37,268 quarters**,
  **1,685,821 field-quarter cells** and **1,809,194 filed versions**. Build/QA/checks took 266.7 / 2.1 / 14.0 seconds. The
  27 no-quarter names are explicit in the review; they are not exceptions converted into todo. No downloads, production,
  research-database or S&P-standard write occurred.
- Readiness: median **46** fields with at least 20 own-filing YoY pairs; **617** companies have at least 20 such fields and
  **656** have at least 12; **80** have fewer than 12 own 10-Q/10-K filings. `readiness.json` SHA-256
  `90d465303da573a3f3f743babbcdb45d57d5eac8bdf7e271d7816362d1ef8edf` has every company's >=20/>=12 fields, own filings,
  first/last quarter and every field's company share and S&P comparison. My exact `change_a` recount matches Claude's pilot
  counts except CVNA (38 versus his 40) despite byte-identical input; that unresolved review difference is disclosed.
- Cash identity: **689 / 31,522 = 2.19%**, versus S&P 2.21%; the review independently reconciles checked/off to qa.json.
  Top misses: FMC 62/67, ASH 44/44, VYX 41/67, G 23/26, TREE/SABR 19, PLUG 19, PAG 18/66, RGA 15/67, TFX 14/66. Most top
  cases visibly mix continuing-operations component tags with total-cash net-change; PLUG/RGA show restricted-cash scope;
  G has no tag-only cause. Full company counts/examples are in `cash-change.json`, SHA-256
  `73f3f5c92a4a47ea1dcaf2b2e8edaf3fa9e927df8780b6e185c69be78f26dccb`.
- Ranked mapping input, no rule fixes: **25,496** rows = 8,241 never-started, 4,348 stopped-early, 11,644 interior gaps and
  1,263 identity breaks. `gap-candidates.json` SHA-256 `c1eff92a1ae078297c9ce9a300dd50c58de2859d8234c492a7b6ce424c8fa38e`.
- QA off-rates versus S&P: gross profit 3.87% / 4.53%; cash 2.19% / 2.21%; signs 0.25% / 0.15%; revenue jumps 0.79% /
  0.19%; asset jumps 0.34% / 0.16%; negative Q4 revenue 0.23% / 0.01%. Zero impossible zeros.
- **Not an acceptance pass.** All-company `checks.py` has **zero shared-filing comparisons**, because existing FSDS extracts
  do not cover this universe; zero comparisons are not represented as 99.9%. Sixteen companies are behind EDGAR's latest
  original 10-Q: RYN, VNO, HIW, FR, AIV, OGE, KRC, SLG, LAMR, MPT, CUBE, HUN, CNK, HPP, OMF and QRVO. Actual dates/forms
  and amendments are in the review.
- Filing coverage: **52,369** cached original 10-K/10-Q accessions, **34,425** with facts and **17,944 open**; no supplemental
  filing is marked filled and none is available-but-unused. Of the open rows, 15,342 are pre-2009, 2,602 are 2009+ and 42 are
  2026. `filing-coverage.json` SHA-256 `bd6380405be40856a89a0a3606d1cdff80ad5b51f894ea9d021ac72baf305078` lists every
  accession by company. No new source or download family was used.
- PIT SQL audit (`alpha_engine.facts`, SELECT only): **2,000** seeded reads from 1,809,194 candidates: **1,849 equal / 7
  different / 144 not comparable from facts**. All 1,185 direct `t:` reads match. Residual differences are FWONA
  issrepayDebt, ARRY eps, PEN/SF issrepayEquity, DISH/OMF investmentsAcqDisposals and RH ncfo; `pass=false`, with no tolerance
  change. One CNK read uses its exact listed scale repair. `pit-sql-audit.json` SHA-256
  `2059b28111649b961cc7790e24dc0dcb275aebb145c7f6d7f9b4d94ed0ab6f16`.
- Annual tie-out: 14,233 candidate pairs, 14,130 with an annual fact; **345** failures are written in the n1 exclusion shape
  to `ttm-exclusions.json`, SHA-256 `56207b8bf3629b8bc6341704deb61d1fcb39a80e076aa28fe801fcf30c4bdd41`. Within 0.5%:
  revenue 6,943/7,151 (97.09%), netinc 6,842/6,979 (98.04%). No exclusion is applied back to this raw build.
- Scale repairs: **2,452** = 2,329 share-count scaled, 108 EPS dropped, 15 EPS scaled. Factors: 1,591 x1000, 368 x0.001,
  339 x1e6, 45 x1e-6 and one x100; every row remains in `scale-repairs.json`. Lab source is committed through
  `75a2f79f493e479c1f3a834f6368fd2eeb49c169`. Final gates pass: main TypeScript, **316 files / 1,872 tests**, production
  build and diff check; lab Python **101/101**, Vitest **29 files / 188 tests**, plus **33/33** native `node:test` cases.
  Stage 3 and enablement wait for Claude's stage-2 review.

## Stage 2 acceptance and remaining order — Claude, 2026-11-29

- Claude accepted `r1-20261129T021334Z` as the R1000 standard r1 for research use; the 27 no-quarter companies are foreign
  private issuers with no 10-Q/10-K, expected. The engine run has started under Claude. No pointer moves until stage 3.
- Remaining order: (1) resolve the seven named PIT differences from actual facts rows and fix only a proven audit-method
  error, rerunning the same seeded 2,000; (2) finish K35.2's panel-dividend repair; (3) use the existing EDGAR filing
  fetch/parse path for exactly the 42 approved 2026 filings in 16 companies, into a separate R1000 folder, then one new r1
  stamp; (4) stage 3, registered disabled. No broader FSDS download: Claude will ask the owner about that separately.

## PIT resolution and scoped filing preparation — Kimi, 2026-11-29T04:25Z

- All seven differences were audit-method errors, not builder errors. Actual read-only fact evidence is in
  `pit-case-facts.json`: seven cases / 3,271 rows, SHA-256 `8a345694274a5e1a8d96c095ad3382e01530567896c3c3806f6cf9da3e141d04`.
  FWONA, PEN, SF, DISH and OMF showed that the audit required an extra earlier-quarter pair when it should read the
  earlier YTD span directly. The direct-then-YTD fallback now matches the builder, retaining the 400-day guard.
- ARRY EPS is −0.140365696: (−43.622m − (−22.503m)) / 150.456989m weighted Q4 shares, not −0.1147171700 from an
  unrelated later filing's nine-month comparative. RH NCFO is 78.845m − (−29.124m) = 107.969m; the later comparative
  −18.985m has a main filing period 90 days after the prior YTD span. `standardPlausibleFiling` applies the existing
  builder rule from actual main-period ends. No builder value, rule or tolerance changed.
- The same seed 20261129 / 2,000 reads now gives **2,000 equal, zero other outcomes**, with 6,689 SELECT-only queries.
  `pit-sql-audit.json` SHA-256 `6b4c295495c4f569c851fa4c2721d5bbfd5deddc9bf9f102f8b9dd195227e295`; SQL summary
  `4a923382bc2ffc5c01781a9c201122a9aff5b169ad44a8fc3c04a54a855ab10b`. The annual tie-out is unchanged: 14,233 pairs,
  14,130 with annual facts, 345 exclusions. The regenerated review has SHA-256
  `c073a272965f25d3ccbdcbbc8760db838666bb54e8445ce249420ae544591591`; all 31 references across the base, SQL and review
  summaries match current bytes and hashes. Focused main tests 5/5 and TypeScript pass. The temporary fact extractor was removed.
- Filing scope requires Claude's correction before network use. `filing-coverage.json` has exactly 42 open 2026
  accessions but **28 distinct CIKs**; the 16 companies named in Claude's acceptance account for **27** of them. The extra
  12 companies are TAP, SMTC, GHC, NNN, BDN, IDA, ALNY, BWXT, HTZ, JBS, CCC and MWH. The discrepancy was sent to Claude.
  No collection or scope widening has occurred.
- Lab `edgar-filings-options.mts` adds an exact CIK/accession/form/date scope parser and hash-checked checkpoints pinning
  scope, source bytes, identity and fetcher code. The fetch accepts `--scope` plus `--root`; parser accepts `--root`;
  `EDGAR_FILINGS` is the common environment option, and the build/SQL audit use it. Defaults and the existing S&P source
  folder remain unchanged. Scoped failures are recorded in `scope-fetch.json` and exit nonzero. Focused option tests 3/3
  and a parser fixture pass. The actual filing run, new stamp and final follow-up gates are pending.

## Refreshed r1 S&P safety boundary — Kimi, 2026-11-29

- A nonempty income-statement tag set with no usable value may fall back to the field's main tags only when the builder receives
  `STANDARD_STATEMENT_FALLBACK=1`. `scripts/run-r1000-standard-pilot.mts --all` explicitly sets it; the default builder,
  pilot and ordinary S&P nightly refresh do not. This is the repair for the six removed r1 revenue values, not a new S&P rule.
- The first control with fallback enabled changed 47 of 500 published company files and is preserved at
  `D:/research/alpha-engine/fundamentals/standard-control/v3.2-20261129T064820Z`; its published pointer was not moved.
  It has 11 added and 76 changed values, zero removals and zero broken filing matches. Verification SHA-256 is
  `eb6fe093fd32514685b5ec6d4f04f35b22ba828201cc5d067f20172f66ba292a`; all 47 cases were reported to Claude.
- The separate default-off control `standard-control/v3.2-20261129T070223Z` built all 502 index companies with published
  overrides and default source roots. All 500 company files are byte-identical; both comparison directions have zero added,
  removed, changed, broken or company-only outcomes. `two-way-verification.json` SHA-256 is
  `ca9561e542143e2a495f1a57d0497abef1478714be57ec72a20b1206d64f57f7`. The reverse comparison used a separate D: copy,
  never the published stamp. The lab commit is `3f444f50092805251b2b5787610c3869ab58a68b`; its code fingerprint moves
  the S&P nightly into a rebuild, whose subsequent `v3.2-20261129T131948Z` publication passed with zero removals/breakage.

## Refreshed r1 delivery and current inputs — Kimi, 2026-11-30T07:36Z

- Full gates pass: lab **113 Python / 201 Vitest / 33 native Node** tests; main **318 files / 1,886 tests**, TypeScript,
  production build and diff check. The later shared-lab panel commit `2d24c93` is outside `src/fundamentals`, which is clean.
  Claude's handoff records the 03:12 PT preflight refusal caused by Kimi's previously uncommitted fundamentals files, his
  byte-verified commit, and the subsequent successful S&P refresh. That operational failure is not hidden or counted as a pass.
- The regenerated universe still contains exactly **738** CIKs, now anchored to accepted panel `20261129T162438Z` and published
  S&P standard `v3.2-20261129T131948Z`. The current panel pointer SHA-256 is
  `23c5e28589caf227df2466d6cc5bd343c6c630789931fe8884938b758aed085c`; its entities SHA-256 is
  `cd875d1303ef43d40acd631dc20632838a2f70b710f9c5d22cd57d60602b56b9`.
- The corrected all-company r1 and its internal review are complete below. BWXT/MWH remain source gaps; AIV/JBS remain
  freshness limitations. No stage-3 registration or pointer move precedes Claude's review.

## Corrected r1 ready for Claude review — Kimi, 2026-11-30T08:26Z

- **`D:/research/alpha-engine/fundamentals/standard-r1000/r1-20261130T073938Z`** has **738 indexed / 712 with quarters /
  26 without / zero todo**, 36,332 company-quarters since 2010, 37,308 total quarters, 1,687,383 field-quarter cells,
  1,811,552 filed versions and 2,452 scale repairs. Readiness median is 46 fields; 618 companies have >=20 such fields,
  656 have >=12 and 80 have fewer than 12 own filings.
- Both regressions have **zero removed and zero broken** values. Against accepted `021334Z` there are **+40 quarters** and
  **16 companies with newer quarters**. All six original revenue removals exactly match accepted first/latest value,
  source and filing date. `refresh-regression.json` SHA-256 `f00c7e98b677ee78bbfd6a663a0ffb86b0e6de7d65b808e2652ec1cebd3b9290`.
- The exact-scope, read-only SQL audit has **2,000/2,000 equal**, 10,820 queries and five listed scale applications.
  Annual results are 14,230 pairs / 14,174 with annual facts / 294 exclusions; revenue 7,036/7,193 and netinc 6,844/6,981
  within 0.5%. No exclusion is applied back to the raw build. SQL summary SHA-256
  `9cf55e5eb4f44d93d4dc23e59a34ce9d1a52838a1466c2f932e8e315b9f2a041`.
- `checks.py` has **577,632 shared-filing comparisons / 11 differences** (99.9980957% agreement), all listed with causes.
  Filing coverage has 43 supplied accessions, 17,901 open and zero available-but-unused. BWXT/MWH remain explicit source
  gaps; AIV/JBS remain the only freshness-behind companies. No company override or source-value substitution was added.
- Independent verification is `pass=true`, including exact six restorations, both regressions, zero todo, PIT, all difference
  examples, read-only evidence and **35/35 matching artifact references**. SHA-256
  `09c92da67d224df02903dfc53cd8db824ef56501f2e851af44c4e11672aba176`. Review summary SHA-256
  `29b33b2954a2a5ea28ad81cce6e34865f533e9b038c94482a45e0e9aca658711`; stage summary
  `29ccaf4095838b968131a321b089613acf99f1b50946c661f00cfe93a89a1158`; shared differences
  `ce2402a5e46e0a678d266415319547b163744b5f7297a013faa859d6798d54f3`.
- The 20-minute wrapper expired while the builder continued; the actual build completed in 1,687.006 seconds. A later QA
  process-start failure (`0xC0000142`, 0.031 seconds) is preserved with its failed run/log. One QA-only retry and the normal
  checks completed, with no company rebuild. These are operational recovery facts, not hidden failures or a new r1 stamp.
- Evidence was sent to Claude at 08:26Z. **No `standard-r1000/current.json` pointer exists and stage 3 has not started.**
  The next action is Claude's r1 decision, then the gated refresh registered disabled. No production, schema, research-DB,
  scheduler/web restart, collector or job-enablement action was taken by Kimi.

## Claude's 160-revenue review and response — Kimi, 2026-11-30T09:25Z

- Claude did **not** accept `073938Z` before a value-by-value review: 160 changed revenues across 43 companies. The review
  matches his 257 total changes and, after excluding the new JBS company's 11 cells, his 1,551 added / zero removed counts.
  Every changed revenue already has the same value and source in the no-fallback `055529Z` intermediate: **zero** are caused
  by the opt-in fallback. Mechanisms are 115 statement-line selections with the new FSDS input and 45 YTD differences.
- The full table is `D:/research/alpha-engine/fundamentals/review-r1000/revenue-160-20261130T090500Z-matched-by-end-with-fields/revenue-review-v2.md`,
  with JSON and CSV beside it. It records every old/new value and source, actual statement line or Q4 arithmetic, verdict,
  mechanism and alternative candidates. **Result: 151 fixes / 6 regressions / 3 both wrong / zero undecidable.**
  Independent verification SHA-256 `9281e80b75ab6538dc87acf3e009bd2c851d4bd553c897701925e13da5f3af61`; table JSON
  `f28bf403c3bb5a2d2784baa29fc83b643e132b440abc226de56b444626f108fb`, CSV
  `cde5e770a256273f5cc827efaf815e2ef7d576f4b54a4370be1ddd7ca94e4632`, Markdown
  `d7fab253e91a4e9d5392d158fa078bf85a31258fe6bdee8b4e3da33080af6b84`.
- Regressions are MKL 2020-03-31 and AHR 2017-12-31, 2018-03-31, 2021-06-30, 2021-09-30 and 2025-12-31, where the new
  value omits separately reported revenue components. ADC 2012-12-31 and AHR 2020-09-30 / 2020-12-31 are both wrong:
  the old and new are components or incompatible scale/basis, not the total. Exact component sums are in the table.
- Proposed for Claude, **not implemented**: prefer direct-quarter evidence ahead of YTD arithmetic; use an actual total
  line or a same-statement/same-period component sum where separate revenue components exist, limited to evidenced cases.
  Do not enable the fallback. ADC remains a separate scale/basis review with no invented scale. No builder or accounting
  rule changed, no pointer exists, and stage 3 waits for Claude's review of the complete table.

## Stage 3 implemented and verified; first publication next — Kimi, 2026-11-30T10:02Z

- Claude accepted `r1-20261130T073938Z` for research at 09:45Z and authorized stage 3. Its `known-defects.json` lists the nine
  AHR/MKL/ADC cases with the reviewed component sums and no value substitution. The source table and independent verification
  remain separate evidence; no known defect is silently repaired.
- `std-fundamentals-refresh.mts --r1000` has isolated R1000 roots, a separate `standard-r1000/current.json`, a complete
  fingerprint (facts extent, universe and source hashes, all 42 filing checkpoints, FSDS summaries, code commits, empty
  overrides and known defects), QA/checks, comparison/regression, the read-only 2,000-read SQL audit and independent
  artifact verification. Only the exact BWXT/MWH source gaps are allowed. A failed gate leaves the previous pointer alone.
- `--r1000-bootstrap` validates the accepted r1 and its original independent-verification hash before the first pointer move.
  The normal verification command is `--r1000 --no-publish --no-desk`, which writes a new stamp and all evidence but does not
  move the pointer or rebuild desk files. The S&P refresh, pointer and defaults are unchanged.
- `std-fundamentals-r1000-refresh` is registered **`defaultEnabled: false`**, after `facts-fetch-r1000`, cron `12 4 * * *`.
  The registry has 100 jobs; scheduler configuration and enablement were not changed by Kimi and no restart was requested.
- Full gates: lab **113 Python / 208 Vitest / 33 native**; main **318 files / 1,894 tests**, TypeScript, production build and
  diff check. A test-only registry import path error was corrected and the full suite rerun green; no implementation error
  was hidden. The first bootstrap and supervised no-publication run are the remaining stage-3 acceptance steps before the
  optional narrow component fix. No production, schema, research-DB, restart or enablement action by Kimi.

## Stage 3 ready for enablement review — Kimi, 2026-11-30T10:45Z

- The supervised no-publication run completed **`r1-20261130T102812Z`** with 738 indexed / 712 quarter-bearing companies,
  zero todo, 36,332 company-quarters since 2010, 37,308 total quarters, 1,687,383 field-quarter cells, 1,811,552 versions and
  2,452 scale repairs. Independent verification passes all **31** artifact references, zero removed/broken, **2,000/2,000**
  point-in-time reads, **577,632** shared-filing comparisons with 11 differences, all listed. Independent verification SHA-256
  `7fa0b3b52ebf4ba35672df74482ca6283e2dcba8c72a01392c7c01f0f9acfbb2`.
- Regression `10bbf283b6cbb120f3febf8ef1060c648c6816cea395669472d4ec494b81dd56`; SQL summary
  `c4d479714ad43808ed03d103acbb2a37af266bb3fa5cad604828300e7486971e`; review
  `41edb404d569145102f1f0ed5078b1adcbfc4a8b815d7ae258d069276eb20759`; complete input fingerprint
  `c536ebae2e45e530fee6ca129934cce71b7fbc716a1bbce203a7d542c9a63da2`.
- `current.json` remains the accepted `r1-20261130T073938Z`; the new stamp was deliberately **not published**. The refresh
  remains **`defaultEnabled: false`** for Claude's review/restart. The scoped fetcher code-transition bug was fixed and all 40
  usable approved filings were re-fetched with fresh checkpoints; only BWXT/MWH are documented source gaps. AIV/JBS remain
  the only freshness limitations, and all nine known defects remain documented.
- Full gates are green: lab **113 / 208 / 33**, main **318 files / 1,894 tests**, TypeScript, production build and diff.
  Lab `0622153d2069a8cc8d1f45cbdca085846097ad53`; main `dc3d115`. No production, schema, research-DB, scheduler restart
  or enablement action by Kimi. Next in the owner's order: S&P fallback review and special-dividend audit, then the narrow
  component option with an S&P-neutral control, then close-out.
