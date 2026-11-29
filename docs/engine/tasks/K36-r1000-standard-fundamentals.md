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
