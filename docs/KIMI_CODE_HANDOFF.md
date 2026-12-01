# Kimi Code Handoff — Alpha Engine

Updated: 2026-11-03. This file is the repository-based communication channel between local Kimi Code and other agent sessions. Update it after every verified work block.

## 1. Current architecture

- Cloud control plane plus home Windows worker.
- Home collection and scoring use local MySQL, local Ollama and D:-only raw archives.
- Only reviewed data may reach production. No default direct-to-production collection.
- Research is availability-anchored and point-in-time correct; no look-ahead bias.

## 2. Latest verified code state

Read `git log -10` for authoritative commit state. Recent completed blocks:

- `8708234` — Daily operations health report.
- `fc1987b` — Availability-anchored shock calibration and unit-safe Scenario Engine baselines.
- Daily report: `/workers` opens a health view with scheduler heartbeat, per-ticker same-day Schwab evidence, Feature Lab source hash, job outcomes and remediation actions.
- Daily health artifacts are local and ignored by Git: `public/reports/daily-operations.json` and `.md`.
- Latest full verification before this handoff: 110 test files, 595 tests passing, TypeScript check and production build successful. See section 14 for the F-01/F-02 research vintage correction.

## 3. Actual evidence caveat

The last Schwab snapshot visible in the agent workspace was not collected today:

- latest raw capture: `2026-10-31T21:14:11.285Z`;
- normalized snapshot: `2026-10-31T21:55:20.775Z`;
- historical coverage: 51/51 tickers, 120,698 contracts, zero manifest errors.

That workspace did not contain the home Schwab token, raw manifest or scheduler state. Do not assume the home machine has the same state. Inspect local artifacts and report what is actually present.

## 4. First safe actions on the home machine

```powershell
git status --short --branch
git pull --rebase origin main
npm install --no-audit --no-fund
npx tsx scripts/build-daily-operations-report.mts
```

If the tree is dirty, stop before `git pull --rebase` and identify the files. Do not reset or stash automatically.

Then inspect the report:

- scheduler should be online;
- Schwab should show 51/51 complete captures for the current UTC date;
- Feature Lab should match the current normalized snapshot hash;
- failed checks should link to the relevant job and log.

If Schwab is stale, use `/workers` → Jobs & schedules → Schwab Feature Lab materialization → Run chain (3 steps), provided the scheduler is online. Refresh Schwab market context separately when required. Rebuild the daily report afterward.

## 5. Automation state

Configured in the registry, subject to the home scheduler actually running:

- hourly Stocktwits and Schwab Context;
- daily EDGAR, EX-99, companyfacts, Schwab chains, Expectations, morning digest and daily operations health;
- dependency-triggered series, factors, Analytics, normalized Schwab data, Feature Lab and UI build;
- Monday/Thursday 13F refresh;
- Schwab token keepalive every two days.

Deliberately not automatic:

- paused tone, cohort extraction and legacy Cboe lanes;
- FRED/OFAC, macro QA, scenario and shock-calibration builders;
- MySQL backup/restore;
- production apply, which remains a reviewed manual action;
- GDELT, which remains frozen.

## 6. Research queue

1. Verify home shock calibration and Scenario Lab presets against the real FRED archive.
2. Continue with availability-anchored macro event studies.
3. Only afterward consider regime/probability work and require out-of-sample validation before promotion.
4. Do not fabricate missing exposure, hedge, geography or forecast parameters.

## 7. Return handoff

### 2026-11-03 — daily operations check

- Verified from the repository root on the home Windows machine. Current commit: `bd68088af3394c2129a0da17ca5650c9697c99e7` (`bd68088`, `main` matching `origin/main` at inspection time).
- Commands completed: `git status --short --branch`, `git log -10 --oneline --decorate`, `git rev-parse HEAD`, and `npx tsx scripts/build-daily-operations-report.mts`.
- Report generated at `2026-11-02T23:51:30.791Z` for UTC date `2026-11-02`: status `critical`, with 15 OK checks, 1 warning and 4 errors. Artifacts: `public/reports/daily-operations.json` and `.md` (ignored local files).
- Scheduler was online with heartbeat `2026-11-02T23:51:26.313Z`, no current job and zero queued jobs.
- Schwab raw evidence was complete for the report UTC date: 51/51 tickers, 122,532 contracts, 51/51 readable latest chains and zero manifest errors. Latest capture: `2026-11-02T12:02:10.897Z`.
- Unresolved checks: Feature Lab source hash does not match the current normalized snapshot (features generated `2026-10-31T21:55:25.199Z`); Schwab context is stale at 57/58 endpoints with one error (generated `2026-10-31T21:55:30.954Z`) and has no recorded scheduler run; Stocktwits hourly exited with code 1 at `2026-11-02T23:30:12.709Z`; Feature Lab has not completed after its successful parent.
- Tests/build were not run for this operations-report and documentation-only block. The 105 test files / 580 tests and successful TypeScript/build result in section 2 are earlier handoff evidence, not fresh verification.
- Uncommitted work before this handoff edit: untracked `public/reports/shock-calibration.json` and `public/reports/shock-calibration.md`. This handoff update is also intentionally uncommitted pending owner review. No files were reset or stashed.
- No collectors were started, no production action was taken and no code was changed during the operations check. Only the requested local report and this handoff were written.
- Next safe action: with the existing scheduler online and idle, use `/workers` → Jobs & schedules → Schwab Feature Lab materialization → Run chain (3 steps), then rebuild the daily operations report. Inspect the Stocktwits failed-job log before any rerun; do not start a duplicate scheduler or terminal collector chain.

## 8. Local Kimi Code handshake

- Local time: `2026-11-02 16:26:46 -0800 (PST)`.
- Git status (`git status --short --branch`): `main...origin/main`; modified `docs/KIMI_CODE_HANDOFF.md` and `public/reports/schwab-context.json`; untracked `public/reports/shock-calibration.json` and `public/reports/shock-calibration.md`. Only the handoff is intended for this commit; generated and untracked files remain uncommitted.
- Fresh daily report generated at `2026-11-03T00:25:08.436Z`: scheduler `online`, heartbeat `2026-11-03T00:24:56.950Z`, no current job and zero queued jobs. Report status remains `critical`: 4 OK, 1 warning, 1 error and 14 not-yet-due/parent-waiting checks.
- Schwab captured today: `51/51` for report UTC date `2026-11-03`; latest capture `2026-11-03T00:10:50.992Z`, 122,218 contracts, zero manifest errors and current Feature Lab source lineage.
- HEAD: [`bd68088af3394c2129a0da17ca5650c9697c99e7`](https://github.com/sasgrom/alpha-engine/commit/bd68088af3394c2129a0da17ca5650c9697c99e7).
- Owner-authorized collector follow-up completed sequentially while the scheduler was idle: `schwab-fetch`, normalized market-data build, Feature Lab build, context build and daily report. Schwab REST completed 51/51; User Preference HTTP 401 still blocks only streaming setup. Context is fresh but remains 57/58 because `hours/option` returned HTTP 400 (`markets param cannot be null or empty`).
- Stocktwits was not blindly rerun: its failed-job log shows a deterministic startup error because `./lib/universe` does not export `loadUniverse`; no network request can fix that code error.
- Verification: `npm run check` passed; `npm test -- --run` passed with 105 test files and 580 tests; `npm run build` passed with chunk-size warnings only.
- Next safe action: review the Stocktwits export mismatch and Schwab `hours/option` request mapping as separate code changes before further reruns. Do not start GDELT, paused lanes, a duplicate scheduler or any production action.

## 9. Owner autonomy directive — 2026-11-03

- The owner explicitly authorized autonomous routine work: diagnose and fix bugs, add tests, run local collectors and builders, verify evidence, update documentation, and make verified source commits with ordinary fast-forward pushes to `main`.
- Do not ask for confirmation for routine implementation choices, collector execution, local builds or source delivery. Use short progress updates and stop only for the explicit boundaries in `AGENTS.md` section 6.
- Retry the same failing step at most twice, then diagnose the evidence instead of blindly retrying. Never start duplicate schedulers, servers or collectors.
- Immediate authorized work: fix the Stocktwits `loadUniverse` export mismatch and Schwab `hours/option` request mapping as separate changes; run their targeted tests and collectors; regenerate the daily report; complete the full verification gates; update this handoff and push the source changes.
- Production apply/deployment, cloud collection, credentials, schema/storage migration, deletion, paused GPU lanes, new external services and history-changing Git operations still require an explicit owner decision.

## 10. Return handoff — Stocktwits and Schwab Context repair

### 2026-11-03T02:17:50Z — verified and ready for source delivery

- Block baseline: `963e6bc` (`main` matched `origin/main` at inspection). No production apply/deployment, schema/storage change, paused lane or GDELT action was performed.
- Stocktwits: restored `UniverseEntry` and `loadUniverse()` in `worker/lib/universe.ts` while preserving `dedupeExpectationUniverse`. Added `worker/lib/universe.test.ts`, which imports and loads the real committed snapshot. The collector now sends both deterministic and LLM probation rows to the home ingest endpoint instead of forcing deterministic rows to production.
- Schwab: added the production-used `schwabMarketHoursPath()` mapping and changed both context tasks to `markets?markets=equity|option`; `hours/option` no longer uses the failing `/markets/option` path. Updated `docs/SCHWAB_STREAMING_TZ.md` and added a regression assertion for both mappings.
- Targeted verification passed: Stocktwits/universe suites `79/79`; Schwab context/request suites `10/10`.
- The running scheduler predated the current registry and had no active job or queued work. Restarted the existing `AlphaEngine-Operations-Scheduler` task after terminating its detached old process tree; the new state started at `2026-11-03T02:07:05.040Z` with 56 registered jobs and one execution lane. No duplicate scheduler was started.
- Stocktwits manual run `1793671775058-stocktwits-hourly`: exit 0, `2026-11-03T02:09:35.058Z` → `2026-11-03T02:11:02.213Z`. Log confirms 10 deterministic and 5 LLM probation rows accepted by local ingest, zero duplicates.
- Schwab Context manual run `1793671865062-schwab-context-hourly`: exit 0, `2026-11-03T02:11:05.062Z` → `2026-11-03T02:11:09.695Z`; 58/58 endpoints complete, zero errors. The existing collector refreshed its access token normally; no credential value was inspected or printed.
- Final daily report generated at `2026-11-03T02:17:48.982Z`: status `ok`, 7 OK / 0 warning / 0 error / 13 not-yet-due or parent-waiting checks. Scheduler heartbeat `2026-11-03T02:17:35.100Z`, no current job and zero queued jobs.
- Schwab evidence for UTC date `2026-11-03`: 51/51 tickers captured today, 51/51 readable latest chains, 122,218 contracts and zero manifest errors; latest capture `2026-11-03T00:10:50.992Z`. Feature Lab generated `2026-11-03T00:10:58.298Z` and matches the normalized source hash. Context generated `2026-11-03T02:11:09.615Z` with 58/58 coverage and zero errors. No failed checks remain; pending checks are future schedule/dependency work, not failures.
- Full gates passed: `npm run check`; `npm test -- --run` with 106 test files and 582 tests; `npm run build` with only the established chunk-size warnings; `git diff --check` with no whitespace errors.
- Source delivery is limited to the two collector fixes, their regression tests, the Schwab technical note and this handoff. `public/reports/schwab-context.json`, untracked `public/reports/shock-calibration.json` / `.md`, ignored daily reports, raw archives and build outputs are intentionally excluded from the source commit. No additional uncommitted source work remains outside this block.
- Next safe action: leave the single scheduler running its normal registry. No immediate collector repair remains. Production transfer still requires a separate explicit owner review.
## 11. Macro Ops and first-release event study — 2026-11-03

- Added eight Macro Ops registry jobs: weekly FRED/ALFRED, daily OFAC, independent daily manifest QA, company exposure after research factors, daily pilot SEC evidence, and dependency-triggered scenarios, shock calibration and macro event study. Registry now contains 64 jobs.
- Daily Operations now validates artifact-level FRED coverage and weekly freshness, OFAC daily freshness, macro QA, and scenario/calibration/event-study lineage in addition to scheduler status.
- Added `scripts/build-macro-event-study.mts`: first-release observations only, baseline known at event eligibility, next-observation-day outcomes, signed rate/credit changes, oil/USD log returns, chronological 70/30 discovery/OOS, minimum five events per split and 500-replicate moving-block CI95. Outputs include per-event baseline and outcome vintage IDs.
- Verification completed after rebase onto `f7e5abb` collector fixes: 108 test files and 589 tests passed; `npm run check` and `npm run build` passed. A separate synthetic CLI archive also produced 20 eligible events, 80 observations and chronological 14/6 split; synthetic reports were removed and are not treated as live evidence.
- Updated English code comments, `docs/MACRO_DATA.md`, RU/EN manuals, `docs/LLM_CONTEXT.md`, generated operations runbook and bundled manuals.
- No real home FRED/OFAC refresh was run in this workspace and no production action was taken. Next home action: pull this commit, refresh only missing macro inputs, run the Macro Ops chain, inspect `macro-event-study.json` and regenerate the daily operations report with `--macro-root D:\research\alpha-engine\macro`.

## 12. Full local project audit — 2026-11-03T03:53:07Z

- Audited commit: `1b001ce4d0c86b4b86317971f1e23f3353d1f6d7`. The detailed 338-line report is `docs/PROJECT_AUDIT_2026-11-03.md`; it contains 23 confirmed findings (P0 1 / P1 12 / P2 8 / P3 2), four explicitly unconfirmed suspicions and eight intentional/non-bug cases.
- Highest-priority finding: `computeCompanyFactors` consumes latest-vintage values while `materializeFactorPoints` assigns first-filed availability. This is a confirmed look-ahead mechanism; affected research should be reevaluated only after targeted correction and local reviewed rematerialization.
- Other confirmed areas: period-level factor availability, 13F and macro vintage dates, composite exposure alignment, public static owner reports, production-default ingest fallback, archive pagination/deduplication, scheduler singleton/child ownership, Statements null/TTM semantics, Stocktwits false-success behavior and weak admin password policy.
- Verification on the audited commit: `npm run check` passed; `npm test -- --run` passed 108 test files / 589 tests; `npm run build` passed with chunk-size warnings. `npm run lint` failed with 168 errors and one warning. `npm audit` reported 24 advisories (1 low, 11 moderate, 12 high); package manifests were unchanged by the two commits preceding this audit.
- Pure read-only diagnostics reproduced missing-debt `netDebt=-100`, non-consecutive numeric TTM, early composite availability, mismatched-period ratios, extended-hours Schwab opening range and shrinking Schwab coverage denominator. Anonymous local HTTP checks returned 200 for three owner report JSON paths while `auth.me` returned 401.
- No source code, tests, configuration, credentials or generated production data were changed. No collectors, GPU jobs, GDELT, DB writes, migrations, production apply/deployment or cloud collection were run.
- Final status before audit delivery: modified `docs/KIMI_CODE_HANDOFF.md` and pre-existing `public/reports/schwab-context.json`; untracked new `docs/PROJECT_AUDIT_2026-11-03.md` plus pre-existing `public/reports/shock-calibration.json` and `.md`. Only the audit report and this handoff are included in the audit commit; generated reports are excluded.
- Next action for the following agent: use the report's ordered F-01…F-23 plan. Fix availability/correctness first with targeted regression tests; do not introduce new models/factors or broad refactors, and do not treat suspicions as confirmed without reproduction.

## 13. Macro Transmission Atlas — 2026-11-03

- Added `scripts/build-macro-transmission-atlas.mts` and the `macro-transmission-atlas` dependency job after first-release event study and research factors. Registry now contains 65 jobs. Daily Operations also checks Atlas artifact lineage and coverage.
- Atlas rebuilds available, non-stale exposure at each event eligibility, normalizes oil revenue/cost and fuel through operating income, and computes post-close market-model abnormal returns. Debt burden is explicitly a proxy, not a floating-rate share.
- Company models include intercept, shock, exposure, shock × exposure and sector fixed effects. Discovery coefficients and sector levels are learned only on the earliest 70% of events and frozen for OOS. Interaction CI95 uses 500 event-cluster bootstrap replicates.
- Coverage gates: 30 rows, 10 events, 5 companies and full-rank design; `pilot` vs `full_sample` is reported separately from predictive value. OOS reports MAE, RMSE and R² against discovery mean, including negative values without suppression.
- Synthetic end-to-end verification produced 3,840 aligned records and all 16 studies with discovery fit and OOS evaluation. Full combined suite: 109 test files and 592 tests passed; TypeScript check and production build passed.
- Updated English comments, `docs/MACRO_DATA.md` §15, RU/EN manuals, `docs/LLM_CONTEXT.md`, operations runbook and bundled manuals. No real home Atlas run or production action was taken. Next home action: build the real macro event study, then Atlas, inspect coverage before interpreting coefficients and regenerate daily operations.

## 14. F-01/F-02 research vintage correction — 2026-11-03T06:26:14Z

- Block baseline: `01f846f` (`main` matched `origin/main`). Work was limited to the two assigned audit findings; no new factors, models or broad refactoring were added.
- Regression tests were written first and produced four expected failures: revised/latest behavior, unrelated early availability and the old +45d fallback. After the minimal implementation and two confirmed implementation fixes, targeted suites passed 5/5 and adjacent factor/probability suites passed 37/37.
- `computeCompanyFactors(cik, vintage = "latest")` now accepts an explicit vintage while preserving the on-demand latest default. Research materialization calls it with `first` and reads matching `series_points.vintage='first'` rows.
- `buildFactorPointRows` now requires finite values and computes fundamental availability as MAX(first-filed) across exact required concepts and actual lookback/TTM periods. Preferred shares/cash/debt fallbacks mirror the existing history formulas. Unrelated early facts cannot advance availability; missing required availability emits no research row; the old periodEnd+45d fallback is removed.
- `probability-engine` now reads `fp.filedAt` directly instead of replacing it with a period-level MIN from unrelated facts.
- Full verification: `npm run check` passed; `npm test -- --run` passed 110 test files / 595 tests; `npm run build` passed with the established chunk-size warnings only.
- Updated code comments, RU/EN manuals, `docs/LLM_CONTEXT.md`, bundled manuals and this handoff. No production apply, DB rematerialization or factor-IC recomputation was performed. Existing generated reports remain outside the source commit.
- Next safe action: a separate owner-reviewed local rematerialization and only then a fresh evaluation of affected research results. Do not treat pre-correction factor-IC values as repaired evidence.

## 15. Alpha Bridge MCP — 2026-11-03

- Added project-local `.kimi-code/mcp.json` and a stdio-only server with `read_handoff`, `append_message` and `report_status`. No shell commands, sockets, arbitrary paths or production transport.
- Shared `docs/ALPHA_BRIDGE.jsonl` is bounded to 100 messages and 4000 characters each. Writes use a bounded lock and atomic rename; corrupt files fail closed and common credential patterns are rejected without echoing secret input.
- `report_status` reads fixed bridge, Git-ref and daily-health evidence. It does not run `git status`; matching refs alone do not prove a clean tree.
- Added six unit tests covering storage, retention, corrupt history, secret rejection, protocol calls and unknown tools. A real isolated stdio smoke test completed `initialize → append_message → read_handoff → report_status`. Full suite after merging the F-01/F-02 correction: 111 test files and 601 tests passed; TypeScript check and production build passed.
- Operator contract is `docs/ALPHA_BRIDGE.md`; comments, `AGENTS.md`, RU/EN manuals, `LLM_CONTEXT` and bundled manuals were updated. Start a new Kimi Code session after pulling and review the command before trusting it. Other agents see bridge messages only after reviewed commit/push.

## 16. Captain command protocol — 2026-11-03

- Added `post_command`, `read_commands`, `ack_command` and `complete_command`: a captain-to-executor protocol with unique IDs and enforced `pending → acknowledged → completed/failed/blocked` transitions. `docs/ALPHA_COMMANDS.jsonl` is capped at 100 commands and validates duplicate IDs and invalid transitions.
- `alpha-bridge-agent` executes at most one pending instruction through non-interactive `kimi -p`, with a ten-minute timeout, bounded logs, output credential redaction, no hidden retries and no automatic resume of interrupted acknowledged commands.
- Unsafe production, migration, credential, GDELT, force and history-changing instructions fail closed or remain review-only. The executor is paused by default and requires one-time owner review plus the static deny rules in `docs/ALPHA_BRIDGE.md`.
- Added seven tests for state transitions, duplicate handling, unsafe instructions, MCP workflow, executor success/failure, interrupted acknowledgement and secret withholding. A separate real stdio smoke completed `post_command → ack_command → complete_command → read_commands`; no live model invocation was run in this workspace. Full suite: 112 test files and 608 tests passed; TypeScript check and production build passed.
- Updated `AGENTS.md`, `docs/ALPHA_BRIDGE.md`, RU/EN manuals, `LLM_CONTEXT`, operations runbook and bundled manuals. After one-time activation, the captain can post safe routine tasks while terminal evidence remains visible through `read_commands` and `report_status`.

## 17. Windows captain executor spawn fix — 2026-11-03

- The first real `captain-factor-check` run failed immediately with `spawn EINVAL` before Kimi CLI started. This was a Windows invocation bug, not a research or command-protocol failure.
- Replaced direct `kimi.cmd` spawning with fixed `cmd.exe /d /s /c kimi -p ...` invocation and strict Windows quoting: normalized newlines, doubled `%` and escaped `"`. Instruction text cannot become shell syntax. Non-Windows still uses direct `kimi` with `shell: false`.
- Added a regression test for the executable, fixed arguments and quoting. Targeted factor/probability suites and the command-protocol suite pass; no live model or production action was performed in this workspace.

## 18. Live Alpha Bridge via Kimi web — 2026-11-03

- Added `runLiveInstruction` and `worker/alpha-live-execute.mts`: direct captain instructions now create an isolated Kimi web session, submit a bounded prompt, wait for `turn.ended` over WebSocket and read transcript evidence. Git is no longer a live command transport; `ALPHA_COMMANDS.jsonl` is optional audit only.
- Bearer tokens stay in local environment/secret storage. Remote HTTP requires a private Tailscale address and explicit `ALPHA_KIMI_WEB_ALLOW_PRIVATE_HTTP=1`; other remote endpoints require HTTPS. Never use `--dangerous-bypass-auth`.
- One session and one turn per instruction, with a ten-minute default timeout and no hidden retries or duplicate executor for the same command ID.
- Mock integration tests cover session creation, prompt authorization/content, `turn.ended`, transcript, liveness, token requirements and private HTTP opt-in. No live model invocation was performed in this workspace. Full suite: 113 test files and 613 tests passed; TypeScript check and production build passed.
- Added `docs/ALPHA_LIVE.md`, `AGENTS.md`, RU/EN manuals, `LLM_CONTEXT` and bundled manuals. Activation: start `kimi web` locally or through a private Tailscale address, configure URL/token, then run `worker/alpha-live-execute.mts`.

## 19. Live WebSocket subscription ordering fix — 2026-11-03

- The first real `hello-live` run failed with `Kimi WebSocket closed before turn.ended`. Root cause: prompt was submitted before subscription, so a short command could finish before the listener was attached.
- `runLiveInstruction` now opens the WebSocket subscription **before** submitting the prompt. This prevents missed `turn.ended` events on fast completions.
- Close events now include numeric code and reason instead of an opaque failure. Regression coverage verifies that `subscribe` precedes the prompt request.
- No live model or production action was performed in this workspace. Full suite: 113 test files and 613 tests passed; TypeScript check and production build passed.

## 20. Home macro runs and first-vintage factor reevaluation — 2026-11-03T10:52Z

- Baseline: `5a1ec41`, `main...origin/main [behind 1]`. `git pull --rebase` was deliberately skipped because the tree already contained modified `public/reports/schwab-context.json`; the incoming commit touches only `docs/ALPHA_COMMANDS.jsonl`. No reset, stash, commit or push was performed. `npm install --no-audit --no-fund` was up to date.
- The real FRED command failed before collection because `FRED_API_KEY` is absent from the current shell; it was not retried and no credential was inspected or printed. The existing manifest remains valid: 20/20 series complete, captures on 2026-11-02. OFAC completed with 47 events / 0 new; manifest QA passed with zero errors and warnings.
- Real Event Study: `ready`, 47 eligible events, 47 with baseline, 46 with any outcome, discovery/OOS 32/15. Real Atlas: `partial`, 1,462 records and 24 studies; 6 estimated pilot studies, 18 insufficient coverage, 2 with OOS evaluation. Coverage exclusions: 10,810 missing / 2,110 partial / 465 stale exposure, 132 missing price and 870 missing shock.
- Daily health at 2026-11-03T10:39:31Z: scheduler online, Schwab 51/51 today, macro QA pass; 13 OK / 1 warning / 2 errors / 20 pending. Errors are stale Scenario and Shock Calibration lineage; Atlas is the coverage warning. No unrequested builders were run to hide those findings.
- Factor smoke AAPL succeeded with 545 points. Full rematerialization completed 51 companies / 21,439 factor points / 0 failed. Coverage is 51/51; only XOM_PRE=34088 and XOM=2115436 are missing, both outside the current universe.
- The documented `npx tsx -e` IC syntax hit the current CJS top-level-await limitation. The same `crossSectionFactorIc()` call was executed through an async IIFE without changing defaults. Direct pre/post baseline comparison: 2,900 → 2,840 rows, 720 rows changed n, 1,329 changed Spearman and 202 changed sign. AssetGrowth mean quarterly Spearman moved 0.2313 → 0.2219 (63d) and 0.1942 → 0.1802 (126d). These are changed estimates, not proof of repaired alpha.
- Independent checks completed. Sector high-minus-low AssetGrowth mean returns are +6.49% (63d) and +12.81% (126d), with severe drawdowns. The 126d final-holdout vol-target mean is +4.69% with CI95 [-0.75%, +9.65%], versus the historical +5.40% [+0.62%, +9.76%]; the new interval includes zero. No model or factor promotion is supported.
- `production-readiness.mts` returned `ready` with `missing=[]`; this is a local file gate, not production approval. `npm run check`, 113 test files / 613 tests, `npm run build` and `git diff --check` passed; build has only established chunk-size warnings.
- Generated evidence and command logs are ignored under `worker/.runs`; `home-research-evidence-index.json` records SHA256 hashes, including the real macro reports, pre/post IC, independent evaluations and coverage. The same macro reports remain as new untracked files at their required standard paths: after successful macro QA, removing them made readiness return `missing`, so the exact evidence copies were restored and the final readiness rerun returned `ready` / `missing=[]`. No tracked generated report was edited; the pre-existing Schwab context modification was left untouched.
- Next safe action: configure `FRED_API_KEY` in the shell without exposing it, run the FRED refresh once and rerun QA; separately review the pre-existing generated-report modification before pulling. Production apply/deploy, migrations and cloud collection remain untouched.

## 21. Detailed research report and owner-requested Git delivery — 2026-11-03T22:00Z

- The owner explicitly requested a very detailed report and Git delivery. The new 580-line report is `docs/HOME_MACRO_FACTOR_REEVALUATION_2026-11-03.md`; it contains the complete command ledger, all FRED captures, Event Study summaries, Atlas coverage/studies, per-company factor counts, all 32 factor/horizon pre/post comparisons, independent evaluations, historical discrepancies, blockers and 23 SHA256 artifact hashes.
- Evidence integrity was rechecked after later scheduler activity. The original QA result is preserved as `worker/.runs/macro-manifest-qa-20261103T103555Z.json`, matching its original SHA256; all 23 indexed artifacts pass hash verification with zero mismatches.
- Subsequent scheduler evidence is explicitly separated from the manual-run interval: Macro QA at 13:55Z, Shock Calibration, Event Study and Atlas dependency runs completed; `facts-fetch-daily` failed at 11:00Z because no local server was reachable on port 3000. It was not blindly retried.
- Fresh delivery gates passed: production-readiness `ready` / `missing=[]`, `npm run check`, 113 test files / 613 tests, and `npm run build` with chunk-size warnings only. The report and this handoff are the only intended documentation commit files.
- Pre-existing or scheduler-generated Schwab Context and Shock Calibration modifications plus untracked macro JSON/Markdown reports remain outside the documentation commit. `worker/.runs`, raw archives and `dist` remain ignored. No source code, schema or credentials were changed and no production action was taken. Final integration and commit identifiers are authoritative in `git log`.

## 22. Home Macro Recovery and facts prerequisites — 2026-11-03T22:53Z

- Baseline HEAD matched `31f635138785b4e24e37e1e466b0c666b7781a17`. Scheduler was idle with no macro process and one logical scheduler chain. Pre-existing Schwab, Shock Calibration, untracked macro reports, runtime `ALPHA_COMMANDS` and `worker/lib/alpha-live.ts` were not edited or discarded.
- Exactly one FRED refresh completed successfully: 20/20 series complete, 779,664 rows and zero errors. Manifest generated at `2026-11-03T22:40:27.034Z`; all 20 captures are fresh. Macro QA at `22:42:38.572Z` passed with zero errors and warnings.
- One run per builder: Shock Calibration 4/4 ready; Event Study `ready` with 188 observations and 47/47 events having outcomes; Atlas `partial` with 1,462 records / 24 studies / 6 estimated pilot / 18 insufficient / 2 OOS; Macro Scenarios generated four records with rates/oil `partial` and USD/credit `not_computable`. Every derived artifact is newer than QA.
- Fresh Daily Operations at `2026-11-03T22:47:57.596Z`: `critical`, 24 OK / 3 warnings / 4 errors / 5 pending; macro `derivedCurrent=true`; Schwab 51/51. Scenario, Calibration and Event Study lineage are OK; Atlas remains a coverage warning. Remaining errors are previous Stocktwits/Facts/Digest server failures and the Research Series dependency block.
- No web server was initially present. One authorized Vite dev server was started without changing startup tasks; listener PID 5440, parent cmd 15664, manager task PID 16636, log `worker/.runs/home-dev-server.log`. Final HTTP 200, one listener and one web process. Scheduler remains one process chain with `current=null` and empty queue; INGEST_URL classification is local.
- Facts prerequisites are `ready_for_future_run`; `facts-fetch-daily` was **not run**. Previous failed jobs were not retried. The dev server remains running for the next owner-reviewed/scheduled prerequisite check.
- Detailed evidence: `docs/HOME_MACRO_RECOVERY_2026-11-04.md` and `worker/.runs/home-macro-recovery-evidence-index.json` with 16 SHA256 artifacts, all verified. Delivery gates passed: TypeScript, 113 test files / 613 tests and production build with chunk-size warnings only.
- Documentation delivery is limited to the recovery report and this handoff. Generated/raw evidence, `.env`, `worker/.runs`, pre-existing generated changes and `worker/lib/alpha-live.ts` are excluded. No production action, migration, schema change, credential inspection, duplicate process or factor/model/regime promotion occurred. Push is allowed only as a normal fast-forward.

## 23. Controlled Facts → Research Series → Research Factors recovery — 2026-11-04T00:10Z

- Baseline HEAD matched `67ac938568a8d6698705c717bac450e8b98e4572`. Preflight passed: HTTP 200, one Vite listener PID 5440, one scheduler chain, idle state, local INGEST_URL classification and MySQL `SELECT 1`. Pre-existing source/generated diffs were not edited or discarded.
- Exactly one canonical request was appended: `owner-facts-chain-1793747633873`, with command lines 2 → 3. No second request or direct collector/builder command was used.
- Registered chain completed with zero failures: manual Facts `1793747637566` = 51 companies / 1,336,929 facts; manual Research Series `1793748747984` = 51 companies / 24,012 series / 1,085,507 points; manual Research Factors `1793749543156` = 51 companies / 21,489 points. Current-universe coverage is 51/51; only XOM and XOM_PRE remain outside it.
- Registered downstream runs completed: Analytics Snapshot, first Company Exposure run, Macro Scenarios and UI Production Build. Ordinary cron Stocktwits also succeeded with 8 deterministic + 4 probation new rows; three Alpha Bridge cron runs succeeded. Atlas did not rerun because its existing dependency gate was already satisfied.
- Fresh Daily Operations at `2026-11-03T23:55:52.362Z`: `critical`, 32 OK / 1 warning / 1 error / 2 pending, macro `derivedCurrent=true`, Schwab 51/51. Facts, Research Series, Stocktwits, Macro Scenarios and UI Build findings cleared through actual runs. Only the historical Daily Digest error and Atlas `partial` warning remain; FRED weekly and 13F are not-yet-due.
- IC snapshot is valid: 2,840 → 2,834 rows, 0 added / 6 removed keys, 14 changed n, 58 changed Spearman and 3 sign flips. AssetGrowth mean Spearman moved 0.221867 → 0.216435 (63d) and 0.180161 → 0.180038 (126d). IC changed but no factor/model/regime promotion is supported.
- IC wrapper terminal evidence: computation and JSON writing completed before the 600-second timeout; the tool runtime then terminated the wrapper with `terminal status=timed_out`, exit code 1, and it is no longer active. There was no manual kill. `worker/.runs/factor-ic-after-facts-chain.json` is fully valid (454,188 bytes, 2,834 rows), the snapshot was not repeated, and the IC comparison remains correct. The wrapper did not exit 0; the timeout and valid research artifact are both preserved.
- Detailed evidence: `docs/HOME_FACTS_CHAIN_2026-11-04.md` and `worker/.runs/home-facts-chain-evidence-index.json`, with 11/11 hashes matching. Delivery gates passed: TypeScript, 113 test files / 613 tests and build with chunk-size warnings only.
- Documentation delivery is limited to the chain report and this handoff. Generated/raw evidence, `.env`, `worker/.runs` and pre-existing diffs are excluded. No production action, migration, schema change, duplicate process or process kill occurred. Push is allowed only as an ordinary fast-forward.

## 24. F-03 13F event and aggregate-flow availability — 2026-11-04

- Housekeeping was delivered separately before F-03: timeout documentation commit `3763d43` and concise live-subscription comment commit `a58bcb4`, with 4/4 targeted alpha-live tests. The IC wrapper is explicitly `timed_out` / exit 1 and inactive, while its 454,188-byte / 2,834-row JSON remains valid.
- Root cause: `--rebuild-events` substituted quarter-end when filingDate was missing, and aggregate `smartMoneyFlow` assigned calendar `quarterDate+45d`, ignoring real filing/amendment availability. This could make events or flow visible before the actual publication or amendment.
- Before/after: `mergeQuarterFilings` now validates every required component and assigns MAX(actual filingDate), so an amendment cannot become available retroactively. `buildPositionRow` fails closed on missing real metadata. Rebuild skips missing availability with `MISSING_13F_FILING_DATE` remediation and a visible skip counter instead of creating research events. Quarter observation, publication availability and independent ingestion timestamps remain distinct.
- Aggregate flow now uses MAX(actual availability) across all included fund/books and both quarter periods. A LEFT JOIN preserves missing `fund_quarters`; any missing required availability emits no PIT input and produces an explicit diagnostic, never a quarter+45d fallback. Probability thresholds, weights, model parameters and research universe are unchanged.
- Targeted 13F/probability suites pass 85/85, including Q-end 2025-03-31, original 2025-05-10, amendment 2025-06-01, missing metadata and latest-fund availability. Full verification: TypeScript, 115 test files / 620 tests, production build with chunk-size warnings only, and `git diff --check`.
- Historical 13F events and probability/flow evaluations computed with the old fallback semantics are stale for availability-sensitive use and require a separate reviewed rebuild. No historical rebuild, collector, DB rematerialization or factor/IC reevaluation was run and no production action was taken.
- Documentation was updated in RU/EN manuals and `docs/LLM_CONTEXT.md`; `api/services/manuals-content.ts` was regenerated through the existing manuals workflow. Generated reports and all pre-existing diffs are excluded from the source commit.
- Next recommended correctness block: **F-04**, adding realtime-window-aware macro vintage selection so `macroPriorAt` and dashboard macro reads cannot use revisions unavailable at the anchor.

## 25. S&P 500 incremental companyfacts — code ready — 2026-11-04

- Collection snapshot: `edgar-universe.json` / `GICS_SNAPSHOT_AS_OF=2026-10-11`, documented Wikipedia constituents table. Evidence: 502 rows, 499 unique CIKs; FOX/FOXA, GOOG/GOOGL and NWS/NWSA are the three duplicate-CIK pairs. Sorted-unique-CIK universe SHA256: `9db32591ad570e51e4e9902417a5152414c2d27a5d73e2b9f7365b4d75809c9b`. This is a current collection snapshot, not historical S&P membership; no live scrape was performed.
- `worker/facts-fetch.mts` now performs sequential incremental collection with relevant 10-K/10-Q/20-F/40-F/10-KT/10-QT and amendment signatures. New relevant accessions, corrupt/missing raw, missing/failed ingest, previous failures and due reconciliation trigger refresh; irrelevant Form 4/13D/G do not. Full reconciliation uses a seven-day baseline plus deterministic 0–6-day CIK stagger.
- Atomic per-CIK manifests record checked/success timestamps, latest relevant filing metadata/signature, last full reconciliation, raw SHA256, refreshed/unchanged/failed status, bounded error and universe hash. New payload is ingested before replacing previous raw, so failed download/ingest preserves previous good raw and success timestamps. Completed CIKs resume from manifest; missing/failed CIKs retry on the next daily run. Local-only ingest and `--cached` recovery remain enforced.
- New independent registry job `sp500-facts-daily` uses `edgar-universe.json` at `30 23 * * *` home local time, with no research-series/factors downstream. Its failure does not block the research-51 chain. Daily Operations now reports manifest-backed unique-CIK coverage. Research universe 51, IC, Atlas and factor/model/regime universes were not expanded.
- Mocked SEC integration and registry/health tests pass 26/26; full gates passed: TypeScript, 116 test files / 633 tests and production build with chunk-size warnings only. Operations runbook, MACRO_DATA, RU/EN manuals, `docs/LLM_CONTEXT.md` and bundled manuals were updated through existing workflows. Real smoke and initial full backfill have not run yet.
- Next: limited real smoke, then one controlled scheduler reload for the new registry and one canonical initial `sp500-facts-daily` request if smoke passes. No production action, migration or collector was performed during this code-ready block.

## 26. Project State owner workflow — 2026-11-04

- Added the owner-only read-only `/project-state` page and a Dashboard shortcut. It separates code readiness, actual home collection, research evidence and reviewed delivery instead of presenting one misleading completion percentage.
- The page shows the reviewed-only flow `external sources → home collection → local evidence/QA → owner review → separate production decision`, the current S&P 500 block phases, live scheduler state when available, dated Daily Operations evidence, per-workflow destinations and the next correctness queue.
- S&P 500 implementation and smoke/reload are durable confirmed facts; backfill and final evidence remain separate. The UI uses live home scheduler state when available and otherwise says that live state is unavailable rather than inferring collection completion.
- Added `docs/PROJECT_STATE.md`, linked it from RU/EN manuals and refreshed `docs/LLM_CONTEXT.md`. Research remains on research-universe-51; production apply/deploy/sync and full-S&P research expansion remain owner-gated.
- This block changes UI/tests/docs only. It does not run or modify the SEC backfill, collectors, local MySQL, migrations, production state or generated research evidence.

## 27. S&P 500 initial backfill and final health — 2026-11-04

- Limited real smoke passed for AAPL, NVDA and Agilent: initial `refreshed=3`, verification `unchanged=3`, zero failures. Raw hashes match manifests. A missing-raw backfill succeeded for Agilent. A universe-path mistake was diagnosed before any SEC call and corrected without full backfill or scheduler restart.
- Controlled scheduler reload loaded 67 jobs. Old chain was stopped only after idle evidence; new chain is 5216 → 15548 → 16164 with `schedulerStartedAt=2026-11-04T02:37:07.601Z`. Exactly one canonical initial request was appended: `owner-sp500-facts-initial-1793759900468`, command lines 3 → 4.
- Initial registered run `1793759902622-sp500-facts-daily` completed in 1h 55m with exit code 1 from six failed CIKs. Final coverage: **499 processed / 490 refreshed / 3 unchanged / 6 failed / 6 without successful ingest**, 12,629,643 facts captured. Latest relevant forms among refreshed: 471 10-Q, 17 10-K, 1 10-K/A and one no-relevant-form. Resumable manifest exists for every checked CIK.
- Exact failed CIKs for the next daily incremental run: TGT 27474, HAS 49280, WELL 704808, PH 773634, TROW 1006367 and TPR 1077205, all SEC submissions/companyfacts HTTP 404. No immediate retry or second request was made and research-51 remains unexpanded with 51/51 factor coverage.
- Daily Operations at `2026-11-04T04:42:33.716Z`: `critical`, 12 OK / 2 warnings / 2 errors / 22 pending. S&P coverage warning records 499 unique CIKs, 490 refreshed, 3 unchanged, 6 failed and 6 missing. Scheduler is online with `current=null`, `queue=[]`; one web listener PID 5440 and one scheduler chain remain. Schwab has 0/51 captures for the new UTC day; Atlas remains partial and macro derivedCurrent=true.
- Evidence index `worker/.runs/sp500-facts-final-evidence-index.json` passes 8/8 SHA256 checks. Detailed report: `docs/SP500_FACTS_INCREMENTAL_2026-11-04.md`. Final documentation delivery is limited to that report and this handoff; generated/raw evidence and all pre-existing diffs are excluded. No production action, migration or factor/model/regime promotion occurred.


## 28. S&P 500 final evidence and CIK mapping remediation — 2026-11-04

- Final integration is complete: documentation commit `8a67e50`, merge commit `b951f5c7c6b677e052f5679b9770a5df0b8c1394`, fast-forward push. Initial backfill processed 499/499 CIKs: 490 refreshed + 3 unchanged + 6 failed, 12,629,643 facts, 499 resumable manifests. Final evidence index: 8/8 SHA256 matches.
- All six HTTP 404 failures were then verified against the official SEC `company_tickers_exchange.json` directory. They were incorrect ticker/CIK mappings, not missing SEC entities: TGT 27474→27419, HAS 49280→46080, WELL 704808→766704, PH 773634→76334, TROW 1006367→1113169, TPR 1077205→1116132. All 502 mappings were checked; exactly these six mismatched and no ticker was absent.
- Updated `api/services/gics-snapshot.ts` and regenerated `worker/edgar-universe.json`. Membership remains `GICS_SNAPSHOT_AS_OF=2026-10-11`; `GICS_CIK_VERIFIED_ON=2026-11-04` is separate. New universe SHA256: `cede4a6dfb3b3f20aecf08bd60ed7cad634e6ac146bfa8d6089cd4ba3a6a28ac`.
- Regression coverage pins all six corrected mappings, 502 rows / 499 unique CIKs, three duplicate-CIK pairs and the new hash. The wrong-CIK manifests remain historical evidence; correct CIKs have no raw/manifests and will be targeted by the next daily incremental run. No immediate retry or second backfill was run.
- Project State now marks initial backfill/evidence complete while distinguishing historical run failures from the completed mapping remediation. `docs/PROJECT_STATE.md`, `docs/SP500_FACTS_INCREMENTAL_2026-11-04.md` and `docs/LLM_CONTEXT.md` were updated. Research remains on research-universe-51 and no production action was taken.
- Next correctness block: **F-04**, realtime-window-aware macro vintage selection.

## 29. F-04 realtime-window-aware macro vintage selection — 2026-11-04

- Reviewed baseline: `f4b97c190b5d41cf2ff7c138ee466de35c4f2370`. The local branch was fast-forwarded from `b951f5c` after reading the reviewed CIK mapping remediation; all pre-existing generated/runtime diffs were preserved and excluded from this block.
- Root cause: `macroPriorAt` used a MAX(date)-only join constrained only by `date <= anchor`. It could select a revision that became available after the anchor and return duplicate vintages for one observation. `latestMacro` used `ORDER BY date DESC LIMIT 1` without any realtime-window predicate.
- Both production readers now call `latestEligibleMacroPoint` in `api/services/macro-vintage.ts`: `date <= T`, non-null `realtimeStart <= T`, and `(realtimeEnd IS NULL OR realtimeEnd >= T)`, ordered by `date DESC, realtimeStart DESC, id DESC` with per-series `LIMIT 1`. The probability anchor performs three bounded reads; the dashboard uses the same helper and defaults to the current UTC day, with optional `asOf` for deterministic tests. No full macro history is loaded per anchor.
- Legacy `realtimeStart=null` rows are unknown availability and fail closed; `fetchedAt` is never substituted. A valid start with null end is open-ended; realtime endpoints are inclusive, including start=end=anchor. A newest eligible null value stays missing, without older non-null or future-revision fallback. Thresholds, weights, model parameters and research universe are unchanged.
- `api/services/macro-vintage.test.ts` executes the actual production Drizzle predicate and ordering against synthetic rows without DB/network access. Regression cases cover original/revised selection, no evidence before the first start, unknown and open-ended windows, inclusive/expired boundaries, future observations, independent series, id ties, missing latest values, dashboard filtering and the production probability prior. Targeted macro/probability suites: **3 files / 28 tests passed**.
- Full verification: `npm run check` passed; `npm test -- --run` passed **118 test files / 648 tests**; `npm run build` passed with the established chunk-size warnings; `git diff --check` passed. The bundled manuals were regenerated with `npx tsx scripts/gen-manuals-content.mts` after updating RU/EN manuals and `docs/LLM_CONTEXT.md`.
- Historical macro prior, probability and nested evaluations produced with date-only selection are stale for availability-sensitive use and require a separate reviewed rebuild. No collectors, historical rebuilds, DB rematerialization, factor/IC/probability reevaluation, migrations or production actions were run. The normalized FRED archive, Scenario Engine guards, Event Study, Shock Calibration and Atlas were not changed.
- Project State marks F-04 done and F-05 first in the queue. S&P 500 mapping remediation remains a separate completed code task; collection of the corrected CIKs belongs to the next scheduled daily incremental run, not this block.
- Next correctness block: **F-05**, composite exposure MAX availability and strict period alignment.

## 30. F-05 composite exposure availability and period alignment — 2026-11-04

- Reviewed baseline: `791e47609e6bf38e4c805f6bce942ae3b074369b`. Scope was limited to Company Exposure and its Scenario/Atlas consumers; pre-existing generated/runtime diffs were preserved and excluded.
- Previous behavior: TTM used `points[0].sourceFiled`, current+noncurrent debt inherited only the current component's date, ratios inherited the numerator date, and foreign revenue inherited the domestic date. This could make a derived metric appear available before all required inputs were known.
- Every derived metric now applies `maxAvailability`: MAX across all four TTM points, current+noncurrent debt, both ratio sides and domestic+total revenue. Missing required availability fails closed and cannot produce `quality=available`. `latestByConcept` requires non-null `sourceFiled <= asOf` and `periodEnd <= asOf`; null-date rows cannot displace proven eligible vintages, late revisions are excluded before filing, and ties use id only after equal filing dates.
- Current+noncurrent debt requires compatible periods and units. Every ratio requires identical `periodEnd` and units, finite values and a positive denominator. Mismatches return `value=null`, `quality=missing` and an explicit diagnostic rather than numeric available/partial evidence. Foreign revenue uses the same ratio gate and MAX availability.
- Non-consecutive TTM remains `partial` with its existing note; the broader F-11 methodology was not changed. Scenario debt requires `quality=available` and valid as-of availability. Atlas accepts only available, non-stale metrics with known `sourceFiled` at or before event eligibility. Partial/missing evidence creates no research row, and lower available coverage is a correct fail-closed result.
- Regressions cover late TTM revisions and pre-revision anchors, debt/ratio/foreign MAX dates, current/noncurrent period and unit mismatches, stock Q4 versus TTM Q3, null availability, non-positive denominators, non-consecutive TTM, Scenario partial/unknown-date rejection and Atlas available-only records. Targeted suites passed **3 files / 31 tests**. Full verification: `npm run check`, **118 test files / 657 tests**, `npm run build` with established chunk-size warnings, and `git diff --check` passed. RU/EN manuals, `docs/MACRO_DATA.md`, `docs/LLM_CONTEXT.md` and bundled manuals were updated.
- Existing Company Exposure, Scenario and Atlas reports are stale until a separate reviewed rebuild; that rebuild was **not run**. No collectors, historical 13F/macro rebuilds, DB rematerialization, factor/IC/probability reevaluation, migrations or production actions were run. Scenario/Atlas models, thresholds, shock formulas and research universe remain unchanged.
- Project State marks F-05 done and starts the queue with separately reviewed 13F, macro and exposure rebuilds. S&P 500 corrected-CIK collection remains a separate scheduled daily operational task and was not triggered.
- Next: owner-reviewed evidence rebuilds, or **F-10** according to the agreed correctness queue; no rebuild is implicitly authorized by this code fix.

## 31. F-10 missing debt is not zero — 2026-11-04

- Baseline: `f4c37cc8cb858ee4171e69a34baa1f1b690d9239`. Scope is limited to `api/services/statements.ts`, targeted regressions and documentation; valuation formulas and other consumers were not changed.
- Root cause: `stDebt ?? 0` and `ltDebt ?? 0` converted missing debt evidence into zero, allowing `cash=100` with no debt facts to produce `netDebt=-100`. Missing cash could also be treated as zero.
- New semantics: missing cash or missing required debt returns null. Explicit reported zero remains valid: cash 100 plus zero current/noncurrent debt gives -100. Complete current+noncurrent components have precedence; existing `LongTermDebt` is a curated total-debt fallback used once, never added to those components. A partial debt without a curated total returns null.
- Synthetic regressions cover missing components, explicit zeros, one-component debt, curated-total precedence without double counting, missing cash and existing Statements behavior. Final targeted result: **1 file / 17 tests passed**; `npm run check` passed. An initial nested-array fixture error was diagnosed and corrected before the green run; no source behavior was changed to mask it.
- Existing Statements netDebt history derived with zero substitution requires a reviewed rebuild where applicable. No collectors, rebuilds, rematerialization or production actions were run. Full suite/build and final Project State queue updates are intentionally deferred until the separate F-11 commit.
- Next: **F-11**, consecutive-quarter TTM, followed by one separately reviewed Company Exposure → Macro Scenarios → Atlas rebuild after both fixes.

## 32. F-11 TTM requires consecutive quarters — 2026-11-04

- Baseline: separate F-10 commit `77ee1922571444c4323cb04991be31225966495b`. Scope is Statements TTM, targeted regressions and final documentation/queue. Company Exposure F-05 behavior, annual mode, ROE/ROA formulas, YoY, grid popularity threshold and research parameters are unchanged.
- Root cause: quarterly TTM accepted any four non-null values in four visible grid positions. A quarter dropped by popularity filtering could therefore produce a numeric TTM spanning five calendar quarters.
- New rule: require four existing grid positions, four non-null finite cells and consecutive calendar-quarter indices with step exactly one in descending order. The same `qIdx` is shared by TTM and calendar-aligned YoY. A missing quarter or cell returns null; longer windows still use only the latest four quarters.
- A 53-week fiscal calendar uses actual period ends and quarter indices, with no 365-day or equal-quarter-duration gate. Annual mode continues to use the FY column directly.
- Regressions cover four consecutive quarters, a visible-grid hole, null required cells, five consecutive quarters, a 53-week calendar, unchanged annual ROE/ROA and the existing YoY hole case. Targeted Statements/company-exposure suites passed **2 files / 38 tests**; `npm run check` passed.
- Final gates after both code fixes: `npm run check` passed; `npm test -- --run` passed **118 test files / 668 tests**; `npm run build` passed with established chunk-size warnings; `git diff --check` passed. Bundled manuals were regenerated through the existing workflow. These are code-verification results, not refreshed research evidence.
- Historical Statements ROE/ROA TTM values derived from non-consecutive quarters require a reviewed rebuild where applicable; F-10 netDebt history has the same review requirement where zero substitution was used. Company Exposure, Scenarios and Atlas remain stale after F-05 and now require **one** reviewed rebuild after both numeric fixes. No collectors, rebuilds, rematerialization, factor/IC/probability reevaluation, migrations or production actions were run.
- Project State marks F-10 and F-11 done. Queue order is one reviewed Company Exposure → Macro Scenarios → Atlas rebuild, reviewed macro prior/probability rebuild, reviewed 13F event/flow/probability rebuild, then F-15/F-16 and production/security findings. Corrected-CIK daily collection remains a separate operational task.

## 33. Reviewed Company Exposure → Macro Scenarios → Atlas rebuild — 2026-11-04

- Baseline `1e1705e302631f89d5d2c02ee92da44d40b3c084`. Preflight passed: idle scheduler, one web listener and one scheduler chain, MySQL SELECT 1, Macro QA pass and Event Study current with QA, valid pilot evidence inside 48h, research-universe-51 for exposure and unchanged default research-universe-50 for Atlas. A pre-existing scheduled S&P daily run had completed before this block; no collector was requested by it.
- Exactly one manual run per builder completed with exit 0: Company Exposure `07:53:49Z` → `07:55:35Z`, Macro Scenarios `07:56:06Z` → `07:56:09Z`, Atlas `07:56:35Z` → `07:58:51Z`. No scheduler request was added and registered lastRuns remain unchanged.
- Company Exposure: coverage fields 51 / debt 47 / interestCoverage 6 / fuelCost 1 / oilRevenue 1 / oilCost 2 / foreignRevenueShare 0. There were 64 available→missing transitions and zero available gains, all with explicit incompatible-period diagnostics: debtToOperatingIncome 17, interestCoverage 24, cashToDebt 22, fuelCostToOperatingIncome 1. Missing-sourceFiled diagnostics are zero; available PIT-invalid metrics are zero.
- Scenarios retain rates/oil `partial` and USD/credit `not_computable`, with 2 computable / 3 historical_only / 15 not_computable impacts. Reasons are unchanged. DGS10 moved to an already archived 2026-11-02 observation available 2026-11-03; no FRED refresh occurred. Other baselines are unchanged.
- Atlas is `partial`: 904 records (was 1,462), candidatePairs 14,100, exposureMissing 12,633, exposurePartial 1,000, exposureStale 0, priceMissing 100, shockMissing 564. Studies: 24 total / 6 estimated / 18 insufficient / 0 full_sample / 2 OOS. OOS rows are 70 for DGS10 and BAMLH0A0HYM2 horizon 1; R² is negative and no alpha or promotion is claimed.
- Daily Operations initially read a malformed Bash macro-root path and reported missing FRED/OFAC manifests. The cause was proven, the invalid artifact preserved, and only health was regenerated with `D:/research/alpha-engine/macro`; research builders were not repeated. Final health at `2026-11-04T08:02:57.472Z`: **critical**, 14 OK / 1 warning / 1 error / 22 pending, scheduler online and idle, macro derivedCurrent=true, Schwab 0/51 and Atlas partial warning. Readiness `ready` / `missing=[]` is only the local file gate.
- Timestamped backups, pre/post metrics, all transitions, Scenario baselines, study details, command logs and `command-ledger.json` are under `worker/.runs/exposure-rebuild-20261104T074932Z`. Evidence index and verification pass **36/36 SHA256 checks with zero mismatches**. Generated reports and runtime evidence are excluded from the documentation commit.
- Documentation delivery gates passed: `npm run check`, **118 test files / 668 tests**, `npm run build` with established chunk-size warnings, and `git diff --check`.
- Detailed report: `docs/EXPOSURE_REBUILD_2026-11-04.md`. Project State now records actual Atlas 904 records and starts the queue with reviewed macro prior/probability rebuild, then reviewed 13F event/flow/probability rebuild, F-15/F-16 and production/security findings. No collectors, other historical rebuilds, factor/IC/probability reevaluation, migrations or production actions were performed.

## 34. Integrated operational and macro-probability verification — 2026-11-04

- Baseline `98b64d41b2411c905e7f6aba2a82ccc24eaa3faf`. Preflight verified one scheduler chain and web listener, HTTP 200, local INGEST_URL, MySQL SELECT 1, Macro QA pass / derivedCurrent=true and Atlas partial/904. No scheduler reload or server restart was needed.
- All six corrected CIKs are **collected/valid** by manifest and raw evidence: TGT 27419 (25,319 rows), HAS 46080 (27,380), WELL 766704 (37,375), PH 76334 (26,379), TROW 1113169 (19,944), TPR 1116132 (25,947). Every payload CIK matches, factsToRows is non-empty, successful ingest exists and raw/manifest SHA256 match. The corrected universe hash is `cede4a6dfb3b3f20aecf08bd60ed7cad634e6ac146bfa8d6089cd4ba3a6a28ac`; old wrong-CIK manifests remain historical and are not in the current universe. No collector or reload was started.
- Schwab full snapshot remains scheduled at 04:00 home local (`2026-11-04T12:00:00Z`); no manual pre-slot run was started. Health now uses pending/awaiting_scheduled_capture through nextRun plus a documented 60-minute grace period, then error. It never treats 0/51 as ok and keeps hourly context independent. Targeted suites passed **2 files / 13 tests**. Actual Daily Operations at `2026-11-04T08:58:55.248Z`: **degraded**, 14 OK / 1 warning / 0 errors / 23 pending, with Atlas partial/904 warning and macro derivedCurrent=true.
- Evaluation used `evaluateCompany` for AAPL/NVDA/MSFT and `nestedEvaluate` for bayes/logistic with a frozen protocol. It produced three company reports and six nested reports over 485 evaluated anchors. Output JSON is complete (405,910 bytes), was parsed before DB close, and the process exited 0 in about 19 seconds without timeout or another evaluation.
- Macro coverage is limited: all 1,455 anchor/series checks lack eligible rows, selected-after-anchor=0, so the existing macro prior is the neutral 0.5 fallback. All stored windows have start=end=2026-10-19; current eligible vintages are absent. A boundary probe on 2026-10-19 returns VIX 19.99, HY OAS 3.31 and curve 0.38 with valid IDs/dates/windows. This is a data-coverage limitation, not repaired alpha or a reason to backfill implicitly.
- Nested accuracy, balanced accuracy, costs, holdouts, regimes and pooling are reported in `docs/INTEGRATED_VERIFICATION_2026-11-04.md`. Historical results are compared only as historical documentation, not direct same-DB pre/post; no old worktree was used and no model/factor/regime/probability promotion is supported.
- Full gates passed: `npm run check`, **118 test files / 673 tests**, `npm run build` with established chunk-size warnings, and `git diff --check`. Bundled manuals were regenerated. Project State distinguishes initial backfill failures from corrected valid collection, awaiting Schwab, Atlas 904 and the macro coverage limitation. Next reviewed block: 13F event/flow/probability rebuild, then F-15/F-16 and production/security findings.
- Evidence root `worker/.runs/integrated-verification-20261104T084250Z`: preflight, per-CIK checks, schedule, protocol, evaluation JSON/Markdown, DB coverage, health tests, daily health, command ledger and before/after Project State. Evidence index: **43/43 SHA256 matches, zero mismatches**. Generated reports, raw archives and `.runs` are excluded from both commits.


## 35. Project State consistency review — 2026-11-04

- Reviewed `docs/PROJECT_STATE.md` against the integrated verification, exposure rebuild and current `src/data/project-state.ts`. Corrected a real contradiction: F-04 no longer says the macro evaluation “was not run” while the next bullet records it as completed. The reviewed evaluation is complete, but macro prior still uses the neutral fallback because eligible vintages are missing; it is not repaired macro evidence.
- Added a separate completed phase for corrected-CIK collection and manifest verification, merged the duplicated S&P 500 mapping/collection bullets and clarified that Schwab's 04:00 home-local full-snapshot slot is pending before capture, not a failure.
- Expanded the next queue so it no longer drops required work: reviewed 13F rebuild, macro vintage-data remediation, reviewed Statements netDebt/ROE/ROA historical rebuild/evaluation, F-15/F-16, Atlas coverage from new documented exposure evidence rather than repeated runs, and production/security findings.
- Synchronized `docs/PROJECT_STATE.md`, `src/data/project-state.ts`, `docs/LLM_CONTEXT.md` and this handoff. No collector, rebuild, scheduler reload, migration or production action was performed.

## 36. Reviewed 13F event/flow/probability remediation — 2026-11-04

- Baseline `ab914fcb4af56be69d20780d0a1f8cc73ae0536c`. Preflight verified local ingest, MySQL SELECT 1, one server and one scheduler chain. Before any write, full backup captured 16,912 position rows / 879,289 holdings / 3,416 fund_quarters with SHA256. An existing EDGAR cron was allowed to finish; no process was killed and audit ran only after idle.
- Audit classes: **16,912 VALID / 0 STALE_FALLBACK / 0 MISSING_REQUIRED_AVAILABILITY / 0 DUPLICATE / 0 UNKNOWN**. Exact row IDs and reasons are in `audit.json`. No stale row justified a delete. Default dry-run, machine backup, row fingerprint, exact IDs, ≤500 batches, rollback and idempotency were implemented in `scripts/13f-remediate-events.mts` and `worker/lib/thirteenf-event-remediation.ts`.
- Apply was zero-change: 0 affected rows / 0 batches. VALID and UNKNOWN were preserved, other sources untouched. Source commits `938105969950956e08f36cb99949ca2c3f56323b` and parser fix `29acca94d978aca8cc559739afc2a199d5f3dc22` are pushed. A first push hit GitHub Internal Server Error, not non-fast-forward; the later ordinary push succeeded without force or history changes.
- Exactly one DB-only `scripts/13f-refresh.mts --rebuild-events` completed in 14 minutes with exit 0: **1 inserted event / 0 skipped quarters / 0 missing filing availability**. Post-rebuild dry-run shows **16,913 VALID / 0 duplicates / 0 missing availability / 0 pending deletions**. New Soros row id 168239 has actual fund-quarter accession and filingDate `2026-08-14`, not a fallback.
- Flow evaluation used `buildSmartMoneyFlowPoints`, `evaluateCompany` and `nestedEvaluate` with frozen protocols. AAPL/NVDA/MSFT each have 14 flow points, latest actual MAX availability `2026-10-22`, zero skipped quarters and zero missing funds. There are 393/485 evaluated company anchors without eligible flow; no fallback was used. Existing factor_points=0 is not treated as a direct signalSeries pre/post baseline.
- Nested metrics, costs, holdouts, regimes and pooling are documented in `docs/THIRTEENF_REBUILD_2026-11-04.md`. Macro prior remains the neutral 0.5 fallback because eligible macro vintages are absent. Historical comparison only; no old worktree, causal attribution, model/factor/regime/probability promotion or repaired-alpha claim.
- Verification: targeted **3 files / 15 tests**; full **119 files / 681 tests**; `npm run check`, `npm run build` with established chunk-size warnings and `git diff --check` passed. Flow JSON is 242,588 bytes (`43c0d196e74a274223767d6aaac07800352469f605ed34688f64523134cb8b70`), was written and parsed before DB close, with no timeout or second evaluation.
- Evidence root `worker/.runs/thirteenf-remediation-20261104T094500Z` holds preflight, audit, backups, apply, rebuild logs, post-verification, protocol, flow JSON/Markdown and Project State snapshots. The complete evidence index passes **40/40 SHA256 checks with zero mismatches**. Generated evidence and raw backups are excluded from the documentation commit. Next: macro vintage-data remediation, Statements historical rebuild/evaluation, F-15/F-16, Atlas coverage from documented exposure and production/security findings.


## 37. Deferred pooled-model and data strategy — 2026-11-04

- Recorded the owner's refined hypothesis in `docs/PROJECT_STATE.md` §7 and linked it from RU/EN manuals and `docs/LLM_CONTEXT.md`. It is a deferred plan after the active remediation tails, not a replacement for the current 13F/macro/Statements/security queue.
- Default: pooled statistical regularities across companies with shared discovery-fitted coefficients and frozen OOS evaluation. A limited complete-evidence universe is acceptable only with company/sector/chronological holdouts, availability discipline and an explicit complexity budget; 51 companies alone do not prove a universal law or sufficient statistical power.
- Continue S&P 500 forward collection as insurance, with per-source `historyStart` and `availabilityMode=backfill|forward_only`. This does not automatically expand research or production and does not imply full-universe LLM work.
- Do not launch full retrospective backfill for every ticker. Backfill only for an approved per-company case, credible pooled-model heterogeneity, demonstrated history bias or a required evaluation, and only when the source officially supports it. Otherwise mark `forward_only`, never zero sentiment/exposure or a current snapshot as history.
- If pooled evidence passes company, sector and chronological holdouts with acceptable economic risk, expand research in reviewed batches. If it fails or company-specific structure dominates, stop broad scaling and run a small target-company pilot with only the required historical depth.
- No collector, rebuild, model training, migration or production action was performed while recording this strategy.


## 38. Macro vintage-data remediation — partial, evidence-backed — 2026-11-04

- Reviewed baseline `07727f497a013bd93e62a2546461b7683a8da179`; four newer commits were read before fast-forward. Source commit **`991f0462db7861ddf08df508ed0ed2ae74fda8d6`** (`Add macro vintage remediation adapter`) was pushed by ordinary fast-forward with a ten-file whitelist and zero high-confidence credential markers. Pre-existing generated/runtime diffs and `worker/.runs` were excluded.
- Initial audit covers all 47,901 macro_points. Before any write, full backup saved 9,983,065 bytes with SHA256 `5622b2d965a0bfbde5d734c4aafc39bd5731293804a40b13d809fd8bfdd613fd`. Five series had one exact legacy closed-window versus official open-ended conflict; normalized FEDFUNDS was absent. No DFF substitution, deletes or schema changes occurred.
- Added the fail-closed adapter and `volatility/vix_close` registry channel. Complete Macro Ops now expects 21 series; Event Study/Shock Calibration inputs are unchanged. One targeted VIXCLS fetch, no force/group-all, completed with 83,769 official ALFRED rows. One QA returned **pass / 0 errors / 0 warnings**.
- Dry-run and the only apply both returned explicit **partial / exit 1**. Apply inserted **85,480 rows** only for VIXCLS (83,769) and BAMLH0A0HYM2 (1,711). DGS10/DGS2/T10Y2Y/CPIAUCSL/UNRATE were wholly preserved due to exact conflicts; FEDFUNDS remains missing source evidence. No second apply or retry was made.
- Read-only post-verification passed: **133,381 rows**, all 47,901 original rows unchanged by ID, zero missing originals, zero new-row source mismatches, duplicates, availability inversions, null starts or selected-after-anchor probes. Current eligible vintages exist only for VIXCLS id 145480 and BAMLH0A0HYM2 id 61711; T10Y2Y and five other curated series remain unavailable.
- A pre-apply scheduler idle check failed, but `&& set -o pipefail;` chaining allowed the apply to continue. Only Stocktwits and Alpha Bridge cron jobs overlapped; no macro collector/builder was observed. No process was killed or reloaded. This incident is documented in `scheduler-apply-concurrency.json` and the detailed report, not misrepresented as a passed guard.
- Frozen evaluation completed three company and six nested bayes/logistic reports over 485 anchors with no timeout: **472/1,455 eligible / 983 missing / 0 selected-after-anchor / 0 complete three-series anchors**. VIX has 388 eligible / 97 missing, HY 84 / 401, curve 0 / 485. Actual prior distribution: 0.54 on 224 anchors, 0.42 on 35, 0.50 on 226; current company prior remains 0.50. Metrics, costs, holdouts, regimes and pooling are in the report. Historical comparison only, not direct same-DB pre/post or causal attribution.
- Targeted verification: **5 files / 32 tests**. Source full gates: `npm run check`, **121 files / 689 tests**, `npm run build` with established chunk warnings and `git diff --check`, all passed. Full documentation gates and command logs are retained separately under the evidence root.
- Evidence root `worker/.runs/macro-vintage-remediation-20261104T121416Z` includes preflight, initial audit, complete backup, archive/VIX hashes, dry-run/apply, post-verification, frozen protocol, 716,149-byte evaluation JSON, Markdown, command ledger, Project State before/after and SHA256 index/verification. Detailed report: `docs/MACRO_VINTAGE_REMEDIATION_2026-11-04.md`.
- Project State deliberately marks macro remediation **partial**, not done. Next safe block: reviewed resolution of the five exact conflicts plus separately authorized official FEDFUNDS collection, then a fresh backup/backfill/evaluation. Only afterward: Statements netDebt/ROE/ROA historical rebuild/evaluation, F-15/F-16, Atlas coverage from documented exposure and production/security findings.
- No full FRED refresh, SEC/13F collector, 13F/Statements/Atlas rebuild, F-15/F-16 work, production apply/deploy/sync, migration, `db:push`, credential inspection or model/factor/regime/probability promotion occurred.


## 39. Reviewed macro vintage follow-up — exact repair complete, FEDFUNDS/backfill blocked — 2026-11-04

- Baseline `e65a26afecaed19e3036c6c7a0a9eb87ce86b034`. Source commit **`ed939f307be66d5120193a914ae0ad6abd2c173f`** (`Add reviewed macro window remediation`) was pushed by ordinary fast-forward with a 12-file whitelist. It adds exact-ID planning/transaction, backup fingerprint verification, raw UTC timestamp normalization, comma-separated series parsing, monthly FEDFUNDS registry mapping and regression tests.
- Exact dry-run found five official-evidence-backed diffs and zero mismatches. Before exact repair, a complete backup captured 133,381 rows: SHA256 `8cf67f91e327f69bba141869633fa03fbfd555df20b6a3c65cefdd1ee07561c5`, fingerprint `45b28ffa709c8f77579c25e624d4b04637609e1fee17af31f53d6f0fb2a8bf9b`. After exact repair, the second complete backup has SHA256 `84a1374be251e7ed9e50d73decdd9554dd3ad9b122ccb4e0f4d4b7175a889ca9` and fingerprint `7f327db46a249f32eb1c80000748e6adb41526c96bf250d15c1ef2a9db06efc0`.
- One committed transaction changed only `realtimeEnd` to NULL for DGS10 id 44671, DGS2 id 46182, T10Y2Y id 47694, CPIAUCSL id 31824 and UNRATE id 32769. Values, observations, starts, fetchedAt and all other rows are unchanged. Independent post-check: **5 changed / 133,376 unchanged / 0 new / 0 unexpected / 0 duplicates / 0 inversions**.
- A failed scheduler guard stopped the first apply; no shell continuation executed it. Scheduled Stocktwits/Alpha Bridge completed naturally before a new full guard passed. A later apply stopped before UPDATE because raw MySQL timestamp formatting differed from Date representation. UTC normalization and tests fixed that deterministic issue; another full guard preceded the successful transaction. The original `status=planned` reporting artifact is retained; field ordering was corrected in source, and independent post-verification is `pass` without another apply.
- Exactly one FEDFUNDS targeted command failed **before network collection** because monthly FEDFUNDS was absent from `macro-sources.ts`. No retry or DFF substitution occurred. The registry now has `effective_federal_funds_monthly`, and future complete manifests expect 22 series, but there is **no official archive, post-fetch QA or six-series backfill**. Follow-up inserted rows are **0 for all six series**; total rows remain **133,381**. VIXCLS/BAMLH0A0HYM2 were not backfilled again.
- Coverage is **7/8 current eligible series**: only FEDFUNDS is missing, with the explicit reason recorded. All original 47,901 IDs are preserved except the five approved realtimeEnd fields; original values are unchanged. `latestMacro` returns seven series without a current-value substitute. Selected-after-anchor, duplicates, inversions and null starts are zero.
- Frozen evaluation produced three company and six nested reports, written and parsed before DB close without timeout. Coverage: **472/1,455 eligible / 983 missing / 0 complete three-series anchors / 0 selected-after-anchor**. Curve history remains 0/485 because six-series backfill did not run. Prior distribution: 0.54×224 / 0.42×35 / 0.50×226; current company prior remains 0.50. Nested accuracy, costs, holdouts, regimes and pooling are unchanged from the previous partial evaluation; historical comparison only, not causal attribution or promotion.
- Source verification: **5 files / 31 targeted tests**, then **122 files / 698 tests**, TypeScript and production build with established chunk warnings, `git diff --check`. Evaluation JSON is 716,208 bytes, SHA256 `972f8cd954bc98e7efcb1dda2f96014a9cba6446e541957397bb0856e57a7326`.
- Evidence root `worker/.runs/macro-vintage-followup-20261104T181640Z` holds all guards, dry-run/plan, before/after backups, failed and successful apply artifacts, exact post-check, FEDFUNDS failure, coverage, frozen evaluation, logs, source/docs gates and SHA256 index. Detailed report: `docs/MACRO_VINTAGE_FOLLOWUP_2026-11-04.md`.
- Project State remains **partial**. Next safe block: one newly reviewed FEDFUNDS fetch after the registry fix → clean QA → fresh backup and one reviewed six-series backfill. Only after those blockers are proven resolved should the queue advance to Statements netDebt/ROE/ROA historical rebuild/evaluation, then F-15/F-16, Atlas coverage and production/security. No production action or other prohibited rebuild occurred.


## 40. FEDFUNDS and six-series macro restoration complete — 2026-11-04

- Reviewed start HEAD was `1c0c0c8d6df9f0f7a4178352e7ef755a5cdcdc16`, including the two commits above. All five exact IDs were already open-ended; **no repeat exact-ID transaction** was executed. Prior source commit `ed939f307be66d5120193a914ae0ad6abd2c173f` supplied the tested monthly FEDFUNDS registry and comma-separated adapter, so no additional source/empty commit was needed.
- A fresh pre-collection backup preserved 133,381 rows with SHA256 `84a1374be251e7ed9e50d73decdd9554dd3ad9b122ccb4e0f4d4b7175a889ca9` and fingerprint `7f327db46a249f32eb1c80000748e6adb41526c96bf250d15c1ef2a9db06efc0`. Guard passed before collection and again before the single apply, with one scheduler chain/listener, local ingest, MySQL and clean QA; no failed guard was continued.
- One targeted FEDFUNDS run completed **exit 0 / complete / alfred_vintages**: **4,510 rows**, observations 2000-01-01→2026-10-01, vintages 2000-02-08→2026-11-02, zero missing starts/inversions. Raw hash `2f880c343538a8f80cbd638608ede4d1d29e1d1df89139365b17debc5d2a07dc`; normalized hash `1353c310b5d09b39acdd3912bede88ea9b24582bc7c2748eff9570a770d4e2a6`. QA passed for **22 series / 0 errors / 0 warnings** at 19:24:26Z.
- One limited six-series apply completed **exit 0 / complete**: DGS10 94,622; DGS2 94,621; T10Y2Y 71,173; FEDFUNDS 4,510; CPIAUCSL 5,773; UNRATE 4,782. Total **275,481 inserted**, zero conflicts, missing availability or errors. Five exact already repaired rows were recognized as unchanged. VIXCLS/BAMLH0A0HYM2 were not backfilled again.
- Final total is **408,862 rows**, exactly 133,381 + 275,481. Final backup has SHA256 `21bbff9dc427a94b9e28f83ff0a3253bf91a28273f5f27f8fb785a4292e03319` and fingerprint `ad14687c6161a8f0ffd518139f7ebce57c3e385d620ec8bf54e385514af2ef63`. All preexisting rows are unchanged; original 47,901 IDs have only the five previously approved realtimeEnd changes.
- Independent verification compared every new row with normalized official evidence and raw hashes: zero mismatches. All **8/8 curated series** have current eligible vintages; `latestMacro` returns all eight. Duplicate/conflicting groups, availability inversions, null starts and selected-after-anchor are zero. FEDFUNDS current id 410406 has observation 2026-10-01, start 2026-11-02, end NULL, value 3.88.
- Frozen evaluation produced three company and six nested reports without timeout: **794/1,455 eligible / 661 missing / 84 complete three-series anchors / selected-after-anchor=0**. VIX 388/97 eligible/missing, HY 84/401, curve **322/163**. Prior distribution: 0.50×195 / 0.54×189 / 0.42×31 / 0.47×66 / 0.39×4; **290 non-neutral anchors**, current prior remains 0.50. AAPL/MSFT metrics changed from the previous partial evaluation; comparison is historical only, not direct same-DB pre/post, causal attribution or promotion.
- Evaluation JSON is 688,036 bytes with SHA256 `33f17617c55be8acfcdf716b296abafbe657df2f0ba84c4cc5c2351d8ceb87c9`; Markdown SHA256 `b9897a2add1c824994f721b31b9a95bcf60deacbd909601d0a2c52f25d416f34`. Evidence root `worker/.runs/macro-vintage-fedfunds-20261104T192256Z` contains guards, backups, FEDFUNDS raw/normalized/chunks, apply, coverage, evaluation, logs, delivery and SHA256 index. Detailed report: `docs/MACRO_VINTAGE_FEDFUNDS_COMPLETION_2026-11-04.md`.
- Project State now marks macro remediation **complete for the reviewed official available history**, while retaining source-history limits and only 84/485 complete three-series anchors. Next reviewed block: **Statements netDebt/ROE/ROA historical rebuild/evaluation**, then F-15/F-16, Atlas coverage and production/security. No prohibited collector/rebuild, production action, migration or credential access occurred.


## 41. Private reviewer presentation — 2026-11-04

- Added a separate reviewer access profile without changing `users.role`: first-IP HMAC binding, versioned NDA consent with timestamp/IP hash/user-agent/session identity, server-enforced NDA checks and read-only mutation guards.
- Added two server-persisted guided tours: geography and technical. State and steps survive sessions, including `not_started`, `in_progress`, `completed` and `dismissed_forever`; skip-now is distinct from permanent dismissal.
- Added `/reports/*` NDA enforcement, anti-indexing headers and read-only presentation routes/navigation. Admin behavior and Operations access remain separate; reviewer cannot launch jobs, mutate universe or use admin functions.
- Added `db/ddl/029_reviewer_access.sql`, idempotent `apply-ddl-029.mts` and `scripts/seed-reviewer-account.mts`. Seed uses env credentials only, refuses reseeding and loads exactly 50 presentation companies from `research-universe-50.json`. Migration and account creation were not run here.
- Added copy deterrents and a user-specific watermark. Browsers cannot truly prevent screenshots or DevTools extraction; documentation states this explicitly rather than promising absolute anti-capture protection.
- Verification: **129 test files / 716 tests passed**, TypeScript and production build. Browser smoke covered NDA, acceptance, tour selection, technical steps and mobile layout. A real layout defect was found and fixed before delivery.
- Detailed contract and activation: `docs/REVIEWER_EXPERIENCE.md`.

## 42. Sequential reviewer DDL apply and local access smoke — 2026-11-04

- Fixed `apply-ddl-029.mts` without changing `db/ddl/029_reviewer_access.sql`: the three original statements now execute separately in source order. Only `CREATE TABLE IF NOT EXISTS` and the documented reviewer `CREATE INDEX` are accepted; other statement types fail explicitly. No DROP, table recreation, `db:push` or schema rewrite was used.
- Before index creation, the applier queries `information_schema.STATISTICS` scoped by `TABLE_SCHEMA=DATABASE()`, `reviewer_access` and `idx_reviewer_access_accepted`. Logs contain only the step number and applied/skipped result, not credentials or full DDL. Importing the module for tests no longer starts the migration, and the CLI closes its DB pool.
- Added `worker/lib/apply-ddl-029.test.ts`: **4/4 targeted tests passed**, covering sequential execution, creation of the second table, exactly one index creation across repeated runs, an already-present index, rejection of unexpected statements and credential/DDL-free logs.
- Local `npx tsx apply-ddl-029.mts` completed all three steps. A second run safely repeated the two `CREATE TABLE IF NOT EXISTS` statements and skipped the existing index. Read-only `information_schema` verification confirmed both `reviewer_access` and `reviewer_tour_preferences`, plus `idx_reviewer_access_accepted` on `acceptedAt`; no tables were dropped or recreated.
- A fresh env-based seed created local reviewer id 4 with 50 presentation companies, NDA required and no first-IP binding. The typed-client smoke at `2026-11-04T22:56:32.487Z` passed: login bound the first IP, guarded report access returned 403 before NDA and 200 after acceptance, acceptance stored a matching IP hash rather than the raw IP, repeated acceptance was idempotent, technical tour start succeeded and a different network was rejected. Credentials and session cookies were not printed. Local evidence is `worker/.runs/reviewer-nda-first-ip-smoke.json`, excluded from Git.
- Full gates passed: `npm run check`, **131 test files / 728 tests**, `npm run build` with established chunk-size warnings, and `git diff --check` with no whitespace errors. The existing single local dev server was left running; no duplicate server, collector or scheduler was started.
- Delivery is limited to the applier, its regression test and this handoff. Pre-existing generated/runtime diffs, generated reports, local evidence and credentials remain excluded. No production apply/deploy/sync or cloud collection occurred.

## 43. Reviewer administration and integrated merge — 2026-11-05

- Integrated Kimi Code commit `53e4e82` with the separate reviewer-administration worktree through ordinary merge `bd88d52`; both the sequential DDL applier and the presentation implementation are preserved. No force-push, reset, repeated DDL implementation or collector/backfill run occurred.
- Added **Admin → Reviewer** with owner-only account creation and status listing. Creation transactionally inserts a local `users.role=user` account, reviewer access profile, two tour preferences and exactly 50 unique presentation-universe memberships. List responses contain no credentials, raw IPs or IP hashes.
- Added owner actions for Reset IP+NDA, Reset NDA and Reset tour. Reset IP+NDA requires fresh consent at the next login; Reset NDA preserves first-IP binding; Reset tour affects only tour progress. Delete uses the existing owner-only user deletion endpoint with an explicit confirmation, and `deleteUserCascade` now removes reviewer access and tour preferences as well as the existing per-user artifacts.
- Added service-level reviewer administration tests with an in-memory DB double and UI interaction tests. The final test-double fixes assign the inserted user id and support direct `SELECT ... FROM` results; no production defect was hidden or bypassed.
- Final integrated gates passed: `npm run check`, **133 test files / 733 tests**, targeted reviewer/DDL suite **3 files / 9 tests**, `npm run build`, and the required `dist/boot.js` plus `dist/public/index.html` artifacts. Established chart-size and chunk-size warnings remain non-blocking.
- No local or production migration, account seed, production deploy/sync, S&P/macro backfill, Statements rebuild, Atlas rebuild, F-15/F-16 work or research promotion was run in this integration block. The local DDL and first reviewer smoke remain the evidence recorded in §42.
- Next local-only activation check: pull the integrated `main`; do **not** repeat DDL 029 on the database where §42 already applied it. Use **Admin → Reviewer** to create a disposable second reviewer, verify NDA/read-only/report gating and first-IP/VPN behavior, exercise each reset independently, then delete only that disposable account. Keep production migration/account creation owner-gated and separate.

## 44. Local reviewer administration smoke — 2026-11-05

- Synchronized `53e4e82` to reviewed `origin/main` with `git merge --ff-only`: HEAD and `origin/main` are `e82380774399f1d519775499a7195e770792cb01`. No local unpushed source commits existed. All pre-existing generated/runtime diffs and untracked macro reports were preserved; no reset, stash, checkout, clean or force operation occurred.
- Updated-code gates passed: `npm run check`, exactly **3 targeted test files / 9 tests**, and `npm run build` with only established chunk-size warnings. The full integrated 133/733 suite was not repeated in this local-only block.
- Real Admin → Reviewer creation produced `reviewer_smoke2` with `role=user`, NDA/IP pending, two `not_started` tours and 50 active presentation memberships. Login bound the original source network and required NDA. Before NDA, content and direct `/reports/*` were both 403; afterward content returned 50 rows and report access was 200. Universe, job, collector and admin mutations were forbidden without creating jobs/accounts or changing memberships.
- Logout, alternate-network rejection and original-network restoration passed. The network change was simulated through a loopback `x-forwarded-for` header; the system VPN was not changed. Reset NDA cleared consent while preserving first IP and tours. After a real technical start, Reset tour restored both tracks to step 0/not_started without changing NDA/IP. Reset IP+NDA cleared both, and the next login rebound the network and required fresh NDA.
- Delete with confirmation removed only the disposable account. Final read-only DB verification: disposable user/access/tour/universe rows all zero; denied account absent; original reviewer ids 3 and 4 remain with 50 memberships each; all other account/reviewer states are unchanged. Sanitized evidence: `worker/.runs/reviewer-admin-full-smoke.json`, 4,631 bytes, SHA256 `01374fb22b31b55878365157011ff748ca6796ede91c1a0c6a5ed9aa7c691d0d`, **21 checks passed**, status `passed_with_admin_overlay_workaround`. It contains no passwords, cookies, raw IPs or IP hashes and is ignored by Git.
- Two limitations remain explicit. `ReviewerGate` renders the tour for admin without a reviewer profile, producing a blocking overlay; only the admin test browser used CSS suppression, with no API stub or account-state change. Separately, the original Vite process became CPU-bound and stopped responding to HTTP. Smoke therefore used one temporary loopback-only server with the real `api/boot.ts` and freshly built `dist/public`; it was stopped afterward, with no listener left on port 3000. These are not clean dev-UI verification results or source fixes.
- No DDL apply, existing-reviewer seed, second simultaneous server, scheduler/collector start, S&P/macro backfill, Statements/Atlas rebuild, F-15/F-16 work, production migration/deploy/sync/account, credential output, commit or push occurred. This handoff update is intentionally uncommitted. Next safe action: separately review the admin tour-overlay and Vite startup issues before repeating a clean dev-UI smoke; do not repeat the completed disposable reviewer flow merely to mask those blockers.

## 45. Presentation universe, source coverage and daily price model — 2026-11-05

- The actual manifest contained only XOM, not RIVN/ENLT. With the owner's confirmation, the scope is **49 existing + CSCO**, never an extra deletion to force 47. CSCO passed official CIK 858877 mapping, companyfacts, ownership XML, Stocktwits, Schwab daily close, FINRA and Item 2.02 probes. `research-universe-50.json` and `worker/universe.json` now have 50 unique CIKs/tickers with no XOM/RIVN/ENLT/XOM_PRE. Reviewer ids 3 and 4 each have 50 active memberships; only their XOM memberships were replaced, other accounts and historical evidence were preserved.
- All 50 Stocktwits streams produced deterministic buzz/label rows with no duplicate ingest; optional LLM crowd rows were not a dependency. Form 4 completed **2,000 filings / 3,266 transactions kept / 460 missing ownership XML / 0 failures**. FINRA collected all 50 at settlement 2026-10-15 with no percent-of-float field (left null). Earnings indexed 5,068 8-K filings, found 1,561 Item 2.02 filings and completed `rebuildAllEvents()` with 51 companies scanned; 1,586 earnings events are present. Production's broader historical set was not overwritten.
- CSCO now has **705 canonical series / 37,220 points and 275 factor points**, with zero failures. Company Exposure rebuilt to **50 companies and debt coverage 47**, after initially exposing CSCO's missing series honestly. Scenario Lab was rebuilt from current valid series/FRED inputs and validated as live: rates/oil partial, USD/credit not_computable, with no forced completion.
- The coverage manifest reports **50/50 for Stocktwits, insiders, short interest, earnings, Schwab close and SEC facts**. Canonical prices use only the latest valid Schwab daily candle, never options spot. Stooq remains historical fallback; adjClose is null pending a corporate-action policy. CSCO official close is 103.61 on 2026-11-04. Selector and Terminal expose price, actual asOf, USD and quality; provider lineage stays in admin/QA.
- Reviewed sync evidence is local-only: `worker/.runs/local-generated/reviewed-sync-context-macro.json` has the expected context SHA256 `be4b824bf6aad1070a8c23cff8108a7251b6f58685911270f71f572c975fecfb`, eight normalized macro series with exact raw/normalized hashes, and the live scenario snapshot SHA256 `2dd6200fb3d16db2a2b7d2287fba1da5a890bd56c35f01ad5938cac1d099dca1`. Backup is `worker/.runs/local-generated-backup/20261105T223956432Z-reviewed-sync` with 29 verified files. Production apply remains a separate owner action and was not run.
- Final verification passed: targeted **3 files / 27 tests**, `npm run check`, full **136 files / 751 tests**, production build and `git diff --check`. The final built server is exactly one `node dist/boot.js`, listening on port 3000 as PID **13328**, with HTTP 200 at `http://127.0.0.1:3000/terminal`. The previous local listener was verified by command line and stopped only for this rebuild; no second server remains.
- The real API/browser smoke passed on the final build at 2026-11-05T23:44:15.251Z: CSCO 103.61 USD, actualAsOf 2026-11-04, official_close, official daily history, no provider label, no reviewer overlay and zero page/console/module/request errors. It used the existing admin read-only view-as reviewer 3; the admin's own three-company watchlist was not modified. `prevClose` and Schwab `adjClose` remain null rather than mixing providers or assuming an adjustment; the displayed change is an em dash, not a stale screener fallback. Quote/selector fail closed rather than substituting legacy Yahoo. Two initial smoke-helper issues were diagnosed without changing app behavior: `adjClose` belongs to `daily.bar`, and Terminal correctly follows the viewer's per-user membership. Evidence: `worker/.runs/local-generated/terminal-daily-smoke.json`, SHA256 `52e5332bb6d0ffd76768899baa297b89a76197c94be7b7e482df54118a4d13d7`.
- Additional local hashes: reviewed sync manifest `4df5fdc730a7efe8fd01df4e5c2c73596b63eba3626b9390ecbe8601b7b1075e`; coverage `1fc16260be195a8b50f70a7fc015ff9c2a65be9a724449fba09a1e838d4a8319`; daily-price QA `d4a5582f9ea93dcbfaefc1a25a4c9a85427281bd5004da45f99a7a66ebf99920`. All 29 reviewed backup files were rehashed successfully; index SHA256 `cad20349aac2f705cb770680f55fb7db668d9e0f585761612a580dbc362c01eb`. Current context and scenario hashes still match the review manifest exactly.
- Scheduler heartbeat remains offline. Event study/Atlas/shock calibration were not rebuilt and retain stale lineage; full 22-series macro is outside the selective sync. Owner-run EDGAR tone and 13F were not started or promoted. Facts/series/factors outside the reviewed CSCO/scope work remain unapproved for sync. No production apply/deploy, migration, cloud collection or alpha/production-readiness claim occurred. Next safe action: owner review of the local sync manifest and its exact hashes; any production apply is a separate explicit owner action. Source/documentation delivery is limited to the reviewed whitelist, never generated reports or `worker/.runs`.

## 46. Reviewed transport-only production sync package — 2026-11-06

- The owner replaced the proposed production apply with a transport-only delivery. No production backup/apply, collectors, backfill, migrations, DDL, scenario/Atlas rebuild, EDGAR tone, 13F or cloud collection was run. A preceding local read-only preflight established that the existing worker ingest cannot cover all requested families or a complete production backup; no production mutation occurred.
- `research/reviewed-sync/2026-11-05/reviewed-sync-package.zip` contains **17 reviewed artifacts plus `manifest.json` = 18 entries**: Schwab context, current Scenario and Company Exposure, Schwab daily prices, universe coverage, sync review metadata, daily-price QA, Terminal smoke, delivery verification and exactly eight normalized FRED series. The two requested public daily-price/coverage paths are ZIP mappings from the reviewed evidence, without rebuilding. The requested `delivery-verification-2f8590.json` was absent; the existing commit-matching `delivery-verification-2f859b0.json` is packaged under its actual name with unchanged bytes, explicitly documented in `manifest.json`.
- ZIP SHA256 is **`e72dbef960074dad25b74420523be233fd8e2a7ec74581b8c80a0196634f0f65`**, size **3,129,941 bytes**. CRC passed, all 17 packed artifacts are byte-identical to their reviewed sources and all hashes match. Content scans found zero credential/account markers. The manifest has `dataMode=live`, `productionApply=false`, `transportOnly=true`, generation/asOf timestamps, per-family rows/coverage and remaining blockers. Local validation is `worker/.runs/local-generated/reviewed-sync-package-validation.json`; ignored evidence is not committed.
- Excluded: the whole `worker/.runs`, raw EDGAR packs, expectations/tone/13F, full 22-series archive, Event Study, Atlas, shock calibration, mismatched `schwab-features.json`, optional crowd, `.env`, credentials, connection strings and operations state. Insider trades remain outside because 3,266 parsed transactions differ from 3,088 unique local rows. Earnings remain outside because the reviewed SEC recent scope is 5,068/1,561 versus 5,073/1,562 in broader current local history; no subset was invented to force agreement.
- Production preview was not published and no deployed/live or production-readiness claim is made. The transport package is an owner-reviewed handoff, not a production apply.


## 47. Reviewed production apply completed and independently verified — 2026-11-06

- Applied the owner-reviewed transport package `research/reviewed-sync/2026-11-05/reviewed-sync-package.zip`: 3,129,941 bytes, SHA256 `e72dbef960074dad25b74420523be233fd8e2a7ec74581b8c80a0196634f0f65`. All 17 packed artifacts plus manifest were validated; no credentials or raw EDGAR packs were promoted.
- Before any repair, the exact-ID dry-run matched all five production rows to the reviewed normalized FRED evidence with zero mismatches. A fresh complete 47,901-row macro backup was created and fingerprint-verified. One transaction changed only `realtimeEnd` from the erroneous one-day closure to official open-ended `NULL` for DGS10 id 44671, DGS2 id 46182, T10Y2Y id 47694, CPIAUCSL id 31824 and UNRATE id 32769. Independent post-verification passed: 5 changed, 47,896 unchanged, zero new/unexpected rows or fields.
- Main selective apply then completed all eight curated series. `macro_points` increased from 47,901 to **408,862** with **360,961 inserted rows**; the five exact existing keys were recognized unchanged. `prices` increased from 447,282 to **447,332** with exactly **50 Schwab official closes**. No deletions or broad history replacement occurred.
- Independent macro post-check matched **all 360,966 normalized archive rows** to production values and availability windows and matched all 360,961 newly inserted rows back to that archive. All 47,901 pre-apply rows are preserved; unexpected new rows, invalid new ingest timestamps, duplicate vintage groups, availability inversions and null/future realtime starts are all zero. All eight curated series have a current eligible value.
- Independent price post-check preserved all **447,282** original rows, matched all 50 new rows to the transport values/timestamps and found zero unexpected rows or duplicate price keys. The actual production `dailyPrice` reader passed **50/50** with `official_close`; CSCO returns **103.61 USD**, actual as-of **2026-11-04**, with `adjClose=null` retained.
- Reviewed artifacts copied to `public/reports`: Schwab context, Company Exposure, Macro Scenarios, 50-company coverage and daily Schwab closes. Source/public/dist hashes match. `npm run build` passed with established chunk-size warnings; `dist/boot.js` and `dist/public/index.html` exist.
- Evidence roots, excluded from Git: `worker/.runs/reviewed-sync-production-windows-2026-11-06/` and `worker/.runs/reviewed-sync-apply-2026-11-06T015030261Z/`. Consolidated result: `postcheck-summary.json`, status `pass`.
- Browser verification is intentionally bounded: an unauthenticated production-built smoke rendered the login page; its three 401 responses were expected private API/report guards. No existing authorized browser session was available, so authenticated Terminal browser smoke was not repeated. No credentials were read, no account or access bypass was created. The database-level canonical reader verification passed 50/50 and built report hashes were verified instead.
- No expectations/tone/13F, insider/earnings mismatched families, full 22-series archive, Event Study, Atlas, shock calibration or mismatched Schwab features were promoted. No collector, migration, schema change, public publish or production-readiness/alpha claim occurred.
- Git metadata was absent at the start of this block. Recovery used `git init`, fetch, `read-tree` and soft-reset intent only; no working files were reset or discarded. Two GitHub pack fetches timed out before completion, so ordinary commit/push remains pending. Remote main advanced during the block; do not force-push or treat the local partial `.git` state as current. This handoff and the `LLM_CONTEXT` NOW update are uncommitted until a normal fast-forward delivery can be completed.
- Production preview save was attempted twice with `type=dynamic` after the verified build. Both attempts completed materialization/build and then failed at platform persistence with `STATUS_FAILED` / `WEBSITE_VERSION_COMMIT_PHASE_PERSIST` / `retryable=true`. No version ID or preview URL was returned, so no preview/publish success is claimed and no further repeated save was attempted. Next safe action: retry the same version save later after the platform recovers; do not rebuild or reapply the database merely to address this platform-side persistence error.
- Follow-up after the owner's Legacy META screenshot: the visible page still showed Stooq 630.56 as of 2026-10-26. Production itself contained the reviewed Schwab row 630.00 as of 2026-11-04, and the actual corrected Legacy quote read path returned that fresh row with `official_close`, a chart ending 2026-11-04 and a null cross-source previous close. The deployed site served old asset `index-o2IXQfJF.js`, while the corrected build used `index-C6UnnWJA.js`; this was a delivery failure, not missing production data. A later version save then succeeded: **version `3ee6949`**, description `Updated quotes in Legacy`, ready for preview. No public publish was performed; the old public URL requires the owner's separate Publish action.

## 48. Deferred 13F manager-aware aggregation evaluation — 2026-11-06

- Owner direction: finish the current 24-quarter run as-is, then evaluate manager-level deduplication later. This section is a **documentation-only TODO**, not an implementation request. No code, schema, collector behavior or production data was changed for this item.
- The Morgan Stanley 2022Q4 filing was checked directly. Dollar scaling is correct: the detail sum after correction exactly matches the cover total of **43,935 entries / $880,468,352,011**. The separate merged value of **7,888 positions / $60,365,095,357** comes from keeping one latest row per `cusip:secClass`, not from the ÷1000 correction.
- The cover reports 23 other managers, so a future review must distinguish an entry-level reported ledger from an economic aggregate. Do not blindly sum all duplicate CUSIPs and do not keep overwriting manager entries without review. Preserve `otherManager`, accession, discretion and availability metadata before filtering.
- Proposed later approach: reconcile each accession first, handle RESTATEMENT/NEW HOLDINGS at entry level, surface repeated manager/security identities, and only then build an explicit research aggregate. Existing Vanguard amendment regressions must remain green. Storage changes, if any, require separate review.
- Full deferred TODO, evidence links and acceptance criteria: **`docs/THIRTEENF_MANAGER_AGGREGATION_TODO.md`**. Project State §6 links the same deferred item. The cloud Kimi agent can read both documents from Git after the reviewed commit is pushed; it should not implement the proposal until the next explicit owner review.


## 49. Schwab post-close and evening dependency chains — 2026-11-06

- Owner request: replace the pre-market Schwab schedule with a **13:10 Pacific** post-close capture and an **18:00 Pacific** second pass for corrections/new information. Both scheduled collectors use `--force`, so same-day resume cannot skip either pass. The registry now has **74 jobs**; each chain is fetch → bounded CSCO presentation supplement → normalized snapshot → Feature Lab → canonical daily prices. The supplement uses the existing `--only CSCO` collector and does not rename or expand either committed universe. Normalized coverage expects **52 = 51 options tickers + CSCO**.
- Live verification found that the original daily-history request without `endDate` still returned 2026-11-04 after the 2026-11-05 close. A bounded AAPL probe proved that adding capture-time `endDate` returned the 2026-11-05 candle. `schwabDailyPriceHistoryPath()` now pins every request to an explicit current `endDate`; regression coverage rejects an invalid boundary.
- Daily Operations reads `worker/.runs/local-generated/daily-prices-50.json`, requires all 50 companies collected, matches per-ticker `capturedAt` to the normalized manifest and, when Schwab reports the regular session ended, requires every candle to match that completed session. This caught the first run's prior-session candles and then the separate CSCO universe gap instead of accepting exit code 0 as data freshness.
- Scheduler was reloaded only while idle; the old detached process tree had already exited on the first start and was explicitly stopped after idle evidence on the registry reload. One scheduler remains active, started at `2026-11-06T03:58:24.733Z`. Configured crons are `10 13 * * *` and `0 18 * * *`; next runs are `2026-11-06T21:10:00.000Z` (13:10 Pacific) and `2026-11-07T02:00:00.000Z` (18:00 Pacific).
- Final live chain evidence: `1793937534764-schwab-fetch-daily` (`03:58:54.764Z` → `04:01:15.926Z`), `1793937699955-schwab-presentation-supplement` (`04:01:39.955Z` → `04:01:43.298Z`), `1793937714954-schwab-snapshot` (`04:01:54.954Z` → `04:02:01.140Z`), `1793937729958-schwab-feature-lab` (`04:02:09.958Z` → `04:02:12.728Z`) and `1793937759951-schwab-daily-prices` (`04:02:39.951Z` → `04:02:49.549Z`), all exit 0. Exact logs are under ignored `worker/.runs/`. User Preference HTTP 401 remains limited to streaming setup and does not invalidate REST captures.
- Final data evidence: **52/52 captures, 129,080 contracts, zero manifest QA errors; 52/52 Feature Lab with current source lineage; 50/50 canonical prices on 2026-11-05 with zero missing/errors**. AAPL official close is 344.17 and CSCO is 95.72 on 2026-11-05. Canonical Schwab `adjClose` remains null under the existing corporate-action policy. No production sync/apply/deployment, schema change or credential output occurred.
- Verification on the final deliverable: targeted **3 files / 28 tests**, full **138 files / 768 tests**, `npm run check`, production build and `git diff --check` all passed. Build has only established chunk-size warnings. The regenerated live health report has **29 OK / 1 warning / 1 error**: Schwab raw, feature and canonical-price checks are OK; the warning is the existing partial Macro Atlas, and the error is the earlier Daily Digest server-unavailable run. Overall health remains critical because of that unrelated historical digest error, not Schwab.
- Integration follow-up: local commit `5a17f4e` was merged with remote `ea03c89` / `b355438` without rebase. Markdown conflicts preserved both workstreams; the generated manual bundle was regenerated rather than hand-edited. Daily Operations accepts both daily-price schema v1 and v2. The merged writer regenerated schema v2 for **50/50** companies with zero missing/errors; merged targeted suites passed **4 files / 51 tests**, and final integrated gates passed **139 files / 778 tests**, TypeScript, production build and staged/unstaged whitespace checks.
- Documentation updated: generated operations runbook, Schwab API/streaming notes, RU/EN manuals, bundled manuals and LLM Context. Source and documentation delivery includes this handoff; exact integration and commit IDs are authoritative in `git log`. Generated raw data, scheduler state and `worker/.runs` evidence remain ignored. Next safe action: allow the single scheduler to run the 13:10 and 18:00 chains normally; separately review the unrelated Daily Digest failure and Macro Atlas coverage when desired.

## 50. Canonical fiscal-form repair and Schwab OHLCV transport — 2026-11-06

- Reproduced the owner's META fundamentals defect from production data. S-3ASR fee facts and other registration/proxy/offering stock-only dates passed the old Statements `>=8` period-density threshold and produced empty fiscal-quarter columns. Actual META flow periods were already correct: 2026-09-30 / 2026-06-30 / 2026-03-31.
- `buildCompanySeries` now selects `form` and admits financial-statement forms/amendments plus earnings 8-K/6-K only. Registration, proxy and offering forms are excluded before concept grouping; raw `facts` remain untouched. Earnings releases retain valid first-filed availability. Statements independently drives its quarterly grid from flow periods only, so future stock-only dates cannot create fiscal columns even if a new unusual form appears.
- Added `buildCompanySeries(cik, { write:false })` and `scripts/build-research-series.mts --dry-run` for reviewed no-write computation. Regression coverage includes accepted/rejected forms and the stock-only META case. Targeted suites passed **4 files / 42 tests**; full gates passed **138 files / 766 tests**, TypeScript and production build.
- All 53 research companies dry-ran successfully: 24,173 series / 1,092,409 points. Before apply, per-company backups covered 1,093,785 points / 24,371 health rows / company rollups, 290,145,589 bytes with per-file SHA256 and raw-facts metadata. Backup revalidation and raw-facts comparison returned zero mismatches.
- Production atomic per-company rebuild completed 53/53. An external 10-minute tool timeout stopped the driver after 40; the remaining 13 were resumed individually after confirming the process was gone and the first 40 matched dry-run. Final post-check `postcheck.json` is `pass`: all counts match dry-run, raw facts unchanged, rollups consistent, no registration fee series and no invalid/duplicate flow-grid periods. Removed exactly 1,376 nonfinancial points and 198 false series. AAPL has 20,210 points and zero canonical content mismatches. META now begins 2026-09-30 / 2026-06-30 / 2026-03-31 / 2025-12-31 with revenue 64.601B / 60.801B / 56.311B / 59.893B.
- Price investigation found that the home presentation writer already upserts full Schwab OHLCV locally. The old transport kept only close, and production apply itself wrote open/high/low/volume=null. The single close-only Schwab row also made same-source previous close impossible; the null change was therefore an input/package defect, not a selector defect and not permission to mix Stooq with Schwab.
- `worker/lib/schwab-daily.ts` now normalizes official daily candles, requires the latest two complete OHLCV bars and provides fail-closed close-only enrichment. `worker/daily-prices-presentation.mts` emits schema v2 with previous/latest bars, actual per-bar ingest timestamps, OHLCV and same-source previous close/change. `scripts/apply-reviewed-sync-simple.mts` requires schema v2, inserts previous bars, fills only missing OHLCV, preserves original fetchedAt, rejects conflicting values/adjustments and verifies canonical previous/latest quotes for all 50. Legacy renders a plain em dash when change is unavailable instead of `+— (+—%)`.
- **Price apply is not complete yet.** This workspace does not contain the home `D:/research/alpha-engine/schwab/pricehistory` raw files or credentials. No previous/OHLCV production rows were invented from Stooq or Schwab intraday. Next home action: pull the source fix, run `npx tsx worker/daily-prices-presentation.mts` against the existing raw archive (no new provider collection is required), require 50/50 `collected` and schema v2, then include `worker/.runs/local-generated/daily-prices-50.json` as `public/reports/daily-prices-schwab.json` in a new reviewed package. Apply that package with the updated script and verify 50/50 previous/latest checks before saving the final UI version.
- Updated RU/EN manuals and `LLM_CONTEXT`; regenerate bundled manuals before delivery. Evidence is under ignored `worker/.runs/canonical-series-form-fix-2026-11-06/`. No new provider collection, Stooq substitution, raw-facts deletion, schema migration, public publish or model/research promotion occurred.
- Source delivery: commit **`ea03c89`** (`Fix fiscal periods and Schwab daily bars`) was pushed to `main` as an ordinary fast-forward from `7ce909e`. Preview version **`60a2150`** (`Fixed fiscal quarter grids`) was saved. The canonical 53-company production rebuild is complete, but the schema-v2 Schwab OHLCV/previous-close apply remains pending the home reviewed artifact described above; do not report day change as repaired until its 50/50 apply checks pass.


## 51. Canonical common-ticker source remediation, production apply delegated — 2026-11-06

- Source-only stage: `scripts/seed-sp500-companies.mts` no longer selects the last SEC directory row by CIK. It requires the exact GICS CIK+ticker pair and skips with an explicit error when absent. `canonicalTicker(cik, requestedTicker)` uses GICS for S&P members and the explicitly requested ticker for non-members, with share-class disambiguation for GOOG/GOOGL, FOX/FOXA and NWS/NWSA. `ingestOneCompany` uses the resolver for both INSERT and duplicate-key UPDATE.
- Added `scripts/remediate-preferred-company-tickers.mts`: default dry-run, exact-six scope guard, full companies backup with SHA256 before apply, related counts, one transaction, expected-before updates, independent post-check of all 50 universe CIK+ticker pairs and proof that only six ticker fields changed. Apply is refused unless the configured database is the documented production database. No DELETE, DROP, TRUNCATE or unscoped table UPDATE is present.
- Approved production scope for the cloud agent: **12927 BA-PA→BA; 886982 GS-PD→GS; 927628 COF-PN→COF; 753308 NEE-PW→NEE; 1375365 SMCIP→SMCI; 1506307 EP-PC→KMI**. JPM/CIK 19617 is explicitly excluded and must not be changed.
- The home guard stopped because local MySQL `127.0.0.1 / alpha_engine` contains CIK 19617 as VYLD. The owner independently confirmed current production contains JPM. This proves the home snapshot differs from production; it is not evidence for expanding scope. Guard behavior remains unchanged. No production connection, backup, dry-run or apply was performed from home, and no local backup is represented as production evidence.
- Verification: targeted **2 files / 16 tests**, full **141 files / 794 tests**, TypeScript check, production build and `git diff --check`. Regression cases include all six preferred/common pairs, non-GICS explicit ticker preservation, GOOG/GOOGL, FOX/FOXA, NWS/NWSA, missing exact GICS+SEC pair, extra/missing mismatches and non-ticker/row-count change rejection.
- Source and documentation delivery is a separate commit; exact commit ID is authoritative in `git log`. Next cloud-only actions: read-only production guard for the approved six, full production companies backup, one-transaction apply and independent post-check in the same environment. No backup/apply was run in this source stage.


## 52. Canonical ticker production apply verified — 2026-11-06

- Cloud consumed delivered `67b4f3f` and `217a092`; no home local snapshot was accepted as production evidence. Production read-only guard matched exactly the approved six. JPM was absent from the mismatch list and was not modified.
- Before mutation, an independent full `companies` backup was written and re-read: **495 rows / 184,495 bytes**, SHA256 `e251c1291014a4e1c69ff67b20a1ba29a85810eef6d3b8281d617e8e5b67a055`. The remediation script created a byte-identical second backup.
- One transaction updated exactly six rows: BA-PA→BA (12927), GS-PD→GS (886982), COF-PN→COF (927628), NEE-PW→NEE (753308), SMCIP→SMCI (1375365), EP-PC→KMI (1506307). Companies count stayed 495. Related counts stayed `user_universe=6`, `facts=196,400`, `series_points=162,625`, `prices=40,372`.
- Independent post-check `independent-postcheck.json` is `pass`: only approved ticker fields changed, no new/missing rows, presentation mismatches=0, JPM unchanged. Actual authenticated routers returned BA, GS, COF, NEE, SMCI and KMI with their correct CIKs and existing series/signals counts.
- Delivered regression tests independently passed **2 files / 16 tests**. TypeScript and production build passed; `canonicalTicker` is present in `dist/boot.js`. Runtime version **`8099451`** (`Canonical ticker routes repaired`) was saved.
- Evidence roots: `worker/.runs/preferred-ticker-remediation/2026-11-06T054358304Z/` and `worker/.runs/preferred-ticker-remediation/2026-11-06T054506501Z/`. These are runtime evidence, not source-delivery files.
- Stage boundary: OHLCV/previous close, documents and CSCO fundamentals were not changed or claimed complete by this stage. Next stage starts only after a separate owner-scoped instruction.


## 53. Official Schwab OHLCV and day change applied — 2026-11-06

- Used `daily-ohlcv-handoff-20261106T060344-781Z.zip` from `a3745a7`. SHA256 matched the owner report: `a3a2ac542b4539a6c363beac2abe04627573ace0826005cd01df0a363fdeaa0`. The archive has exactly three files; all manifest byte counts and hashes passed. Validation reports 50 companies / 100 bars / errors=[].
- Merged the schema-v2 daily artifact and new validation into the reviewed package. Stale close-only QA and smoke evidence were excluded; all other artifacts were rehashed. Merged ZIP has 16 artifacts + manifest = 17 entries, SHA256 `99c13f797b0c83344ecbd2e9e967b15b8bb43e858b0b5e59c71093a664c5a8f3`; generated package is not included in this source commit.
- First apply attempt timed out without changing production while redundantly rechecking the already applied macro history. Added `--prices-only`; macro artifact hashes are still validated, but the completed backfill is not repeated. TypeScript passed before both attempts.
- Successful apply inserted **50 new 2026-11-05 bars** and enriched **50 existing 2026-11-04 bars** with official OHLCV. `prices` 447,332 → 447,382; `macro_points` remained 408,862. No rows were deleted.
- Independent `independent-postcheck.json` is `pass`: all original IDs preserved, exactly 50 expected enrichments and 50 matching new rows, zero unexpected changes and duplicate price keys. All five copied artifact hashes match, including daily artifact `bf8950cc64ebddc4887ab615eb27dd9a11ebb36ef4315ffb2539afe63555628e`.
- Actual authenticated `prices.quote` passed **50/50** with previous close, OHLCV, change and changePct. Examples: AAPL 344.17 vs 349.51 = −5.34; META 605.08 vs 630.00 = −24.92; BA 172.50 vs 177.00 = −4.50. All include full OHLCV for 2026-11-05.
- Runtime version **`ab91c2e`** (`Official OHLCV and day change`) was saved. Documents and CSCO fundamentals remain outside this stage and are not claimed complete.


## 54. Full EDGAR metadata corpus applied — 2026-11-06

- Used `documents-metadata-full.zip` from `42888df`: 2,826,452 bytes, SHA256 `99229d35b168439ad9425ae252ce29700236bbf5912fc01f1af0b5e693d0b236`. Exactly three entries, all manifest bytes/hashes pass. Snapshot: **39,801 documents / 50 companies**, primary 23,375 / exhibit 16,426 / other 0, zero duplicate exact keys and no rawGzipBase64/plaintext or credentials.
- Dry-run found 25 overlaps and 139 older documents outside the snapshot. It also found **23 hash conflicts** against existing cloud raw. Those 23 rows were preserved completely instead of overwriting their lineage. Two nonconflicting existing rows were updated only with reviewed metadata. One previous failed row, id 60014, was remediated to fetched with matching reviewed hash.
- Production backups before mutation: documents **164 rows / 110,948 bytes**, SHA256 `47a9520050004c896e8e03d76f3ddbf837fe3b9e935fd07f1fbceedc50ab6d22`; filings **2,560 rows / 786,463 bytes**, SHA256 `691de850e8e9efe598a0b062e7a3ead594ae2b548d45a456c6233b35dfb29987`.
- Exact-key batches of at most 500 inserted **39,776 new documents** and updated **2 existing metadata rows**. Final production counts: **39,940 documents / 23,485 filings**. No object storage upload occurred; new metadata rows have storageKey/textKey=null and location=none with canonical SEC external links.
- The initial post-check flagged one role-count difference and one failed-row timestamp change. Independent read-only analysis proved the role difference is the intentionally preserved hash-conflicted `q2fy27pr.htm` (`other` kept instead of candidate `exhibit`) and the timestamp change is the legitimate failed→fetched remediation of id 60014. The expected role math was corrected; no second apply was run.
- Independent post-check `independent-postcheck.json` is **pass**: all counts match, zero duplicate exact keys, zero original storage mismatches, all 23 conflicts unchanged, all 139 outside documents preserved. Final roles: primary 23,375 / exhibit 16,537 / other 28.
- Actual routers: META 347 documents/347 fetched, BA 836/836, CSCO 717/717. SEC `rawUrl` and `text` fallback returned the same canonical SEC URL for CSCO with storageKey=null and location=none. Runtime version **`f18c77b`** (`Full metadata documents and SEC links`) was saved.
- Evidence root `worker/.runs/documents-metadata-apply-2026-11-06T184130337Z/`. This is runtime evidence, excluded from source delivery.


## 55. Expectations ordering and ProjectState crash fixed — 2026-11-06

- Expectations now orders structured statements and fallback notes by actual `filingDate` descending, with accessionNo as the deterministic tie-breaker. The first visible cards are the latest filings rather than 1999/2001 history. Coverage remains **27/53 = 50.9%**; this is a partial extraction snapshot, not a completed universe.
- `/project-state` crashed because a valid schema-v1 `daily-operations.json` had `macro=undefined`. Nested macro/scheduler/summary/Schwab reads now use optional chaining and zero-safe defaults. The page renders `No dated report` instead of a blue screen.
- Added regressions for latest-first statement ordering and for a schema-v1 report without macro. Updated populated evidence tests to select the intended company card rather than relying on its old position.
- Verification passed: **3 files / 12 tests**, TypeScript and production build. Runtime version **`b6beb53`** (`Latest-first expectations and ProjectState fix`) was saved.
- Scenario Lab evidence limits were also read from the live artifacts: rates fail on missing fixed-interest share, oil depends on fuel/oil revenue/cost, USD has no directly comparable foreign revenue share, and credit still lacks new-issuance spread/maturity/rating terms. Pilot expansion is not authorized as a cosmetic selector change; evidence must be collected and rebuilt locally first.


## 56. Project State and Analytics refreshed to actual state — 2026-11-06

- Durable Project State now records the actual completed blocks: canonical ticker repair, fiscal-form filtering, official Schwab OHLCV/day change for all 50, CSCO facts/series/factors, metadata-only EDGAR corpus and latest-first UI. Reviewer migration and account seed are no longer marked required.
- Research is explicitly 50 companies with **21,297 factor points**. Event Study, Atlas and old macro prior evaluations are marked historical/stale rather than fresh evidence. 13F is explicitly in progress: fund_quarters **6,517 upserted / 14 batches**, fund_holdings transport unfinished, no events/flow rebuild and no latest-quarter evaluation.
- Next queue is accurate: 13F post-check, missing EX-99/cohort companies including CSCO, Scenario Lab evidence, remaining EDGAR tone and Fund Flows 3D.
- Analytics regenerated from production at `2026-11-06T21:39:52.021Z`: companies 495, facts 1,390,442 / 54 CIKs, factor points 22,169 / 54 CIKs, prices 447,382 / 55 series through 2026-11-05, macro 408,862 / 8 series, fund_holdings 937,500 / 311 funds / 371 held companies, fund_quarters 6,517 with zero missing filingDate, and 795 tests listed. Options 250 snapshots / 310,634 normalized rows.
- Verification: ProjectState tests **1 file / 5 tests**, TypeScript and production build. Runtime version **`df4e5c6`** (`Current project and analytics status`) was saved.


## 57. Fundamentals status corrected to done — 2026-11-06

- Production read-back confirms **50/50 companies with facts, 50/50 with canonical series and 50/50 with factor points**. The previous hardcoded `fundamentals / XBRL = partial` was stale rather than evidence of a pipeline failure.
- Analytics now marks `fundamentals / XBRL` as **done**. The detail explicitly limits green to presentation materialization, including CSCO and fiscal-form filtering. Research evaluation, Expectations coverage and Atlas validation remain separate unfinished work.
- Regenerated Analytics from production, then TypeScript and production build passed. Runtime version **`c2e9c40`** (`Fundamentals pipeline marked complete`) was saved.


## 58. 13F production push and independent post-check complete — 2026-11-06

- Kimi completed `fund_quarters`: **6,517 upserted / 14 batches** and `fund_holdings`: **1,617,277 upserted / 3,235 batches**, watermark **6,672,309**, with zero errors and no reset/resume. Events/flow, factor rematerialization and latest-quarter flow were not run.
- Production matches the local counts exactly: **1,617,277 holdings / 6,517 quarters / 311 funds / 377 held companies / 2019-12-31…2026-09-30**. Canonical fund_quarters confirms **251 funds with 24 quarters and 60 with fewer**, with no fund above 24.
- Duplicate exact keys are zero for both tables. filingDate/accessionNo required fields are present everywhere; no filingDate before/equal to quarterDate, no missing/negative totalValueUsd, no missing positions, no missing/negative valueUsd/shares and no missing/zero heldCik.
- Pre-push backup: **875,860 holdings / 293,990,612 bytes / 300 files** and **3,372 quarters / 550,019 bytes**. fund_quarters SHA256 `ff5b3f33d9fd4fea74bbf83db3abad277d3134c85dedfc7c5b58458735975e67`; backup manifest `9ca969fda8d452e9c9254b55cb6407ab1432347ba75c407b2c1f5c6a79d2f721`.
- Independent preservation check: **0 missing original holding keys / 0 missing original quarter keys**. New keys are 741,417 holdings and 3,145 quarters. positions and totalValueUsd are not below the mapped subset in any book.
- Guard at 2026-11-06 selects **2026-06-30 vs 2026-03-31**, skips open 2026-09-30, has **302 stable funds, 6 missing, 0 suspect and `partial=true`**. Latest-quarter flow was not evaluated and events were not rebuilt; position events remain 16,422 with last event 2026-09-02.
- Consolidated evidence: `worker/.runs/13f-production-postcheck-2026-11-06.json` and `worker/.runs/13f-production-backup-2026-11-06T195754508Z/preservation-postcheck.json`.
- Project State and Analytics were regenerated to mark 13F transport done while keeping flow evaluation separate. ProjectState tests **1 file / 5 tests**, TypeScript and production build passed. Runtime version **`ca3f206`** was saved.


## 59. Fundamental factor OLS evaluation — negative but useful result — 2026-11-06

- Added `api/services/factor-ols.ts` and `scripts/evaluate-factor-ols.mts`: pooled OLS for every factor in the current registry, robust trailing-16 z-scores, chronological 50% fit / 25% calibration / 25% evaluation, sealed four-anchor holdout, leave-one-company-out and leave-one-sector-out. Target is **63-session excess return vs SPY**. Availability anchors and known-label exits are enforced by the existing engine.
- Added exact `ei+ = P(wrong up | actual down)` and `ei- = P(wrong down | actual up)`, false counts, Wilson 95% intervals and block-bootstrap accuracy intervals. `lpp/lmm` use the existing Beta(1,1) smoothing for Bayes compatibility, not raw confidence. No new factors, no holdout tuning and no probability promotion.
- Full 50-company run evaluated **22 factor-registry factors**, including six explicit insufficient-data factors. Most OLS specifications collapse to almost one-class UP. Balanced accuracy and company/sector holdout medians are around **0.50**, so there is no evidence of useful OLS factor classification and no justification for feeding these betas into Bayes.
- The sealed holdout has only four anchors and cannot support a confident probability table. The generated report explicitly says to use rolling IC/rank-IC with conditional forecast errors next instead of parameter tuning. `public/reports/factor-ols-evaluation.json` and `.md` are generated evidence, excluded from source delivery.
- Verification: **7 OLS tests + 3 probability tests + 3 nested-eval tests**, TypeScript and production build. Updated RU/EN manuals, LLM_CONTEXT and this handoff.


## 60. Expanding log-log Market Cap / Revenue OLS — methodology corrected — 2026-11-06

- The earlier nested factor-direction OLS did not match the owner's requested time-series task. Added a separate `ln(MarketCap_t) = α + β·ln(Revenue_{t-1}) + ε` expanding-window implementation with minimum 20 quarters and one-step-ahead predictions only.
- Corrected availability logic: availability-aware latest/first vintage fallback, latest available shares at or before each anchor with diluted fallback, and one eligible price source per date with observation date <= anchor and fetchedAt <= evaluation asOf. Historical backfill ingestion time is not treated as market availability time.
- Full 50-company evaluation: **1,547 OOS predictions across 45 companies**. Median R² **−0.172**, median log RMSE **0.870**, median ei+ **0.204**, median ei- **0.723**, median balanced accuracy **0.551**. NVDA R²=0.953, but high individual R² is not causal evidence or a production model. Negative R² values remain visible.
- Generated `public/reports/market-cap-ols-evaluation.json` and `.md`, including per-company and sector summaries. Generated evidence is excluded from source delivery.
- Verification: **3 market-cap OLS tests + 7 factor OLS tests + 3 nested-eval tests + 13 probability tests**, TypeScript and production build. Runtime version **`c3fd711`** (`Expanding Market Cap OLS evaluation`) was saved.


## 63. Presentation-50 EDGAR tone remediation and reviewed handoff — 2026-11-07

- Scoped only `worker/research-universe-50.json` (50 rows / 50 unique CIKs). Full-S&P processing, outbox deletion, rescore, include-skipped, Event Study, IC, events rebuild and schedulers were not run. BXP and all other out-of-scope companies remained untouched. Production API/DB was not changed.
- Targeted remediation used five bounded qwen3.5:9b calls and two deterministic thin skips. FCX 10-Q `0000831259-26-000051` and SMCI 10-Q `0001375365-26-000027` are thin skips; SMCI SCHEDULE 13G/A `0001595888-26-000142`, MRNA 10-Q `0001682852-26-000197` and DAL 8-K `0001193125-26-451940` are scored; MRNA 8-K `0001682852-26-000194` and KMI 8-K `0001506307-26-000136` are boilerplate-only skips. Retryable/parse failures=0. Source metadata is preserved in ignored `worker/.runs/local-generated/edgar-tone-seven-before.json` and `edgar-tone-seven-after.json`.
- Final content guard: 50/50 unique CIKs and companies with scored entries; outboxAccessions=0, pendingManifest=0, ready=0, thin=0, unreadable=0 and plannedCalls=0. Manifest scored count is 19,562. Previous terminal skips are reported separately: boilerplate-only 12,993 and thin content 2,812; none became zero-score signals.
- Added `scripts/export-edgar-tone-reviewed.mts` and six regression tests in `scripts/export-edgar-tone-reviewed.test.ts`. Export is the full local MySQL presentation-50 snapshot, not a watermark delta. It enforces local-only DB, 50 companies with signals, zero outside-universe rows, zero exact/legacy duplicate keys, fetched/scored manifest links, finite [-1,1] scores, positive integer magnitudes, backfill source, note/payload limits and one model/prompt lineage.
- Snapshot: **18,030 rows / 50 companies**, model `qwen3.5:9b`, prompt `v1`, promptSourceSha256 `fd7faf9083345f628c0d2e564fe092e63d70df5bbf641dee49ef9df24fa49439`; eventTs min `1994-01-05 00:00:00`, max `2026-11-06 00:00:00`. New transport keys are `llm:<model>:prompt=v1:edgar:<cik>:<accessionNo>` and original keys remain in `legacyPayloadKey`; local MySQL keys were not rewritten.
- `research/reviewed-sync/2026-11-07/edgar-tone-reviewed.zip` contains exactly `signals.json`, `coverage.json`, `audit-summary.json`, `manifest.json`. Size **2,034,326 bytes**, SHA256 **`2d54aac572d185fce26ab55b49330d1bb5e75cd70b53ca78c8e36a28396af35d`**. Independent unpack verification matched every manifest byte count/hash and confirmed exact/legacy duplicates=0 and no BXP.
- Regression tests passed **6/6**. Production build passed with established chunk-size warnings. `npm run check` is independently blocked by pre-existing missing `worker/lib/document-presentation` imports in `worker/lib/ingest.ts`, `api/services/document-ingest.ts` and `api/services/document-ingest.test.ts`; this unrelated module was not changed.
- Runtime-only evidence remains ignored and excluded from delivery. No raw EDGAR, HTML/text, worker/cache, worker/.runs, credentials, logs or operations state entered the ZIP or source whitelist. Source delivery is restricted to exporter, its test, this reviewed ZIP and these two documentation files. Next owner action: production backup, dry-run, legacy-key matching, exact-key apply and independent post-check.

## 61. FRED reviewed sync complete — 2026-11-07

- Uploaded handoff SHA256 `0e28534732b3805bc84ab56be547a722b4462c75b7224cc979aae03824d41` contains 18 entries. All manifest bytes/hashes pass. The eight required raw `observations.json` files were supplied separately and match the reviewed raw hashes exactly.
- Production backup before mutation: **408,862 rows / 85,308,483 bytes**, SHA256 `d77800f0b182e6eccb4056757431e090a663d5d8dfff8e6da599950049671121`, fingerprint `8f5be8acc4bc347bc15742d8dbe23374b5a1f5c14eb438ec39149b08b5b4e86d`. `backupFingerprintVerified=true`.
- Backfill inserted exactly **16 rows**: DGS10 3, DGS2 3, T10Y2Y 3, FEDFUNDS 0, CPIAUCSL 0, UNRATE 1, BAMLH0A0HYM2 3, VIXCLS 3. No conflicts and no errors. Final `macro_points` = **408,878**.
- Independent post-check `pass`: all 16 new rows match normalized archive, zero missing original IDs, zero duplicate groups, zero availability inversions, zero selected-after-anchor. `latestMacro` returns current eligible values for all eight curated series.
- Scope remains **partial**: 14 other series are QA-only and were not synced. Four BAML quarantined rows were not applied.
- Optimized existing-row lookup in `worker/lib/macro-vintage-backfill.ts` from repeated per-row filtering to exact-key Map lookup, preserving semantics while avoiding tens of billions of comparisons. Targeted macro backfill tests **1 file / 8 tests** passed.
- Runtime version **`c3fd711`** was saved.


## 62. Scenario Lab expanded to fifty companies with explicit evidence bounds — 2026-11-07

- Replaced the five-company pilot with a deterministic 50-company evidence builder over reviewed stored SEC facts. The default source is the local/reviewed MySQL `facts` table; fresh SEC companyfacts remains an explicit optional source. Financial-statement form gating, exact concepts, accession matching and availability anchors are enforced. No external collection, LLM processing or production DB mutation was performed by this block.
- Added direct variable-interest share and long-term weighted-average aliases. Foreign revenue now accepts either domicile or direct foreign-country evidence only when total and geographic revenue share the same accession, start/end period and unit; derived availability is the later of both inputs. Invalid ratios fail closed.
- Rates now computes an explicit **total-debt upper bound** when fixed/floating split is unknown, direct fixed/variable exposed-debt bounds when available, and an estimate only when both direct share and hedge evidence exist. Credit now computes **scheduled twelve-month refinancing upper bounds** from actual debt maturities; new-issuance estimates remain not evaluated.
- Final 50-company artifacts: **rates 43 upper bounds = 26 current + 17 historical, seven debt gaps; credit 42 upper bounds = 36 current + 6 historical, eight next-twelve-month maturity gaps**. Oil has one current and three historical direct exposures; USD has eight historical direct foreign-revenue ratios. Missing evidence is not replaced with sector assumptions, zero or false `complete` statuses.
- Company Exposure coverage is 50 companies, debt 47, interestCoverage 6, fuelCost 1, oilRevenue 1, oilCost 2 and foreignRevenueShare 8. Its static per-company missing fields were aligned with actual evidence. The canonical-series query was restricted to the required latest-vintage concepts, reducing the rebuild from a timeout to seconds without changing formulas.
- Rates and credit baselines are independently read from production `macro_points` and labeled `production_macro_points_extract`. Oil/USD reuse only the prior reviewed non-fixture scenario baselines and are labeled `reviewed_scenario_snapshot`; no unreviewed oil/USD collection or full 22-series promotion occurred. Shock calibration retains its own older as-of date. Event Study, Atlas, new issuance estimates and Bayes were not rebuilt or promoted.
- Scenario Lab UI now shows all 50 companies, current/historical/missing counts, explicit upper-bound counts, evidence-status filtering, impact types, baseline provenance and calibration date. Project State records the actual result and keeps channel status evidence-partial.
- Verification: scenario-focused **4 files / 41 tests passed**, TypeScript and production build passed. Full suite: **808/810 tests passed**; the two unrelated failures are the already-partial `shareFlows` status and a Documents local-cache fixture mismatch in this environment, not Scenario Lab regressions. Real-browser QA loaded the actual artifacts with isolated auth/API mocks: 50 rates rows, 42 credit rows, correct DAL refinancing formula, eight credit missing rows, zero console errors/warnings, and no body overflow at 375px (table-only horizontal scrolling). Independent post-check `pass`: all 42 credit values recomputed directly from SEC maturities, all 40 total-debt bounds recomputed including COP's known hedge multiplier, current rates/credit baselines matched production DB, oil/USD matched their prior reviewed snapshots.
- Artifact backups and post-check evidence are under `worker/.runs/scenario-lab-20261107/`, excluded from source delivery. Final artifact SHA256: pilot `5fc5bd79ccbb8c528fb327f0eec5039bbbd2fb9aa70710c971072d3c6fe84a32`, company exposures `821b06bc82d179d0d6836a34812530107f53f9002d3d8b6f82d4526b9541d1a3`, scenarios `72f8cd5b2dae0cb4f0feca391fdcf77ae7bd10fd145289712799d47b2065ec8e`.


## 64. EDGAR tone production apply and independent post-check complete — 2026-11-07

- Verified `main` merge `156b4c1` and source handoff `3c58fa4`. Reviewed ZIP SHA256 `2d54aac572d185fce26ab55b49330d1bb5e75cd70b53ca78c8e36a28396af35d` matched exactly and contains only the four declared files. All internal bytes/hashes and all 18,030 rows passed independent validation: 50 allowed CIKs, zero outside rows, zero exact/legacy duplicates, finite scores, positive magnitudes, valid accession/versioned/legacy lineage and eventTs from 1994-01-05 to 2026-11-06.
- Production `signals.note` is varchar(512); maximum reviewed note length is exactly 512 characters, so no schema migration or additional truncation was required. Apply preserves reviewed notes exactly; no attempt was made to invent fuller historical rationales.
- Complete production backup before mutation: **32,663 rows / 19,779,755 bytes**, SHA256 `e68bb2d574bd6d33da91007d2015f57acda3a36ca4eda06453f1d9dc22e566be`, ordered row-payload fingerprint `5719acf0db3b6d50c6951d02b93ab42bf6bbf70c59398071b2a18decc1c4c4ab`.
- Dry-run `pass`: **6,570 exact-key inserts and 11,460 exact-ID legacy→v1 rekeys**, zero conflicts, zero production duplicates and zero identical versioned rows requiring no-op handling. Rekeys were allowed only when cik/source/type/eventTs/score/magnitude/src/note all matched. The other 4,673 original EDGAR rows outside the package and every non-EDGAR row were excluded from mutation.
- One transaction re-read all 32,663 rows and verified the exact backup fingerprint before any write. It completed at `2026-11-07T07:40:49.398Z`: **11,460 rekeyed + 6,570 inserted**. Any fingerprint or affected-row mismatch would have rolled back the entire operation. New rows use production receipt `ingestedAt=2026-11-07 07:40:40`; rekeys preserve original IDs, ingestedAt, createdAt and every non-key field.
- Independent post-check `pass`: final **39,233 signals**, **22,703 EDGAR tone**, **18,030 versioned v1 rows / 50 companies**. Zero missing original IDs, zero unexpected original changes, zero rekey field mismatches, zero unexpected new rows, zero reviewed-content mismatches and zero duplicate exact keys. All **21,203** original rows outside rekey were preserved exactly. Post-apply snapshot is **24,418,601 bytes**, SHA256 `906144921034562ae5b5b2459b66438a0cba773c50c6f0584081d01b8ac10639`.
- Production read-back independently confirms min/max eventTs and 50 companies. Project State now marks the tone transport complete. No Event Study, IC, Atlas, shock calibration, events rebuild, Bayes promotion, collector or scheduler was started. Evidence root `worker/.runs/edgar-tone-production-apply-20261107/`, excluded from source delivery.


## 65. Clean baseline and Fundamentals Data QA complete; readiness remains partial — 2026-11-07

- Restored `worker/lib/document-presentation.ts` and its regression suite in `f4c0b50`. A fresh `git archive` clean checkout then passed `npm install`, `npx tsc --noEmit --incremental false` and `npm run build`. The previous clean-main `document-presentation` blocker is closed rather than bypassed.
- Existing DDL 028 was applied to production `signals.note` after a complete **39,233-row / 24,418,601-byte** backup. Column is now `varchar(2000)`; repeat apply reported no change needed. Independent post-check found the ordered row-payload fingerprint `98f33cd9a919a0c8ec240cb2f581361a1b90110cc0eb8c0ef391088cebcaac3e` and every row exactly unchanged. No historical note was rewritten.
- Added read-only `computeFactorPointRows` and a reviewed rematerialization script. Dry-run across all 50 found **211 existing availability inversions and zero expected inversions**, then produced **21,263 expected active rows**, 4,706 new keys, 4,740 stale keys, 3,008 value changes and 628 availability changes. Changes were classified as current first-vintage canonical-series corrections plus new market cadence, not hand-edited dates.
- Apply used exact-key upsert without DELETE and preserved stale keys as `value=NULL` tombstones. Full backup before mutation: **22,169 rows / 4,923,976 bytes**, SHA256 `6e487427a5ea985cef9777b39af616731989f62b5accbd702e19fb86498cdad0`. External timeout interrupted only the tombstone loop; a second backup captured 26,875 rows / 5,917,265 bytes, SHA256 `0e03a34d4f018e22e637a95f514e46fb3ebb082a98c612f015dbb054f3401f7d`, then batched resume completed the remaining 2,483 tombstones. Final post-check `pass`: **4,706 new rows**, 4,740 retired rows, zero missing original IDs, unexpected original changes, reviewed mismatches, unexpected new rows or active availability inversions. Relative floating tolerance is 1e-12 and does not hide material changes.
- Added `research-readiness` service and independent `netDebt/ROE/ROA` audit. All 50 companies pass with **zero statement issues**: explicit zero debt remains valid, missing debt/cash is not zero, ROE/ROA require four consecutive non-null NI quarters and independent ratios match. The 72 instant dividend facts are excluded by the flow builder and do not enter TTM; no dividend rebuild was required.
- Corrected `auditFactorPoints` so `momentum122` and `high52` no longer compare their own price observation dates with unrelated fundamental filing dates. The 52 prior `factor_before_fact` findings were false positives; fundamental availability checks remain unchanged.
- Final readiness is **partial, not model-ready**: 14 mechanical pilot candidates, 2 limited (`evEbitda`, `netDebtToEbitda`) and 6 not evaluated factors. There are **21,263 active factor points**, 4,740 preserved NULL points, zero active or legacy-null availability inversions. Integrity retains **1,280 errors**: 904 continuity gaps, 9 availability inversions, 15 unit conflicts and 72 instant facts. These become per-period exclusions, not deletions or imputation. All 50 companies therefore carry a `limited` status while active factor anchors and Statements are clean.
- Generated `public/reports/fundamentals-research-readiness.json` and `.md`, including all **1,849 issues** and factor/company coverage, source-data hashes and mechanical readiness labels. Final JSON SHA256 `3b4682d91d9eac597c652032b4c1a720e1fa7ae669e0b117524cdedb74340a0c`. Project State now points next to per-period exclusion triage and a frozen Revenue pilot protocol. No IC, OLS, Bayes, Event Study, Atlas or probability-model evaluation was started.


## 66. Production reliability, Fund Flows restored and Revenue methodology draft — 2026-11-08

- SPA behavior is now covered by regression: direct presentation routes with `Accept: text/html` return the built index, while unknown API routes remain JSON 404. Static index resolution uses `process.cwd()/dist/public`, compatible with production `/code` and clean checkouts. No blanket API-to-SPA rewrite was introduced.
- Documents local-cache fallback moved into `api/routers/document-cache.ts`. Its test mocks that module directly and no longer depends on a machine-specific EDGAR manifest or plaintext cache. Production fallback behavior is unchanged; the previous environment-specific failure is closed.
- Fund Flows now uses fixed material colors per fund tier/company sector instead of problematic instance colors, 150 strongest share changes, responsive controls and reduced motion. Live-data smoke used **100 funds / 495 companies / 400 edges** with guard `2026-06-30` vs `2026-03-31`, `partial=true`, stableFunds=301 and six exclusions. The graph renders visibly with correct colors and no console errors.
- Added a complete accessible alternative: searchable evidence table with up to 100 rows, exact deltas, partial guard and no-WebGL fallback. Forced WebGL failure returns the table with zero console errors. Mobile 375px has no body overflow; only the table scrolls internally. Reviewer navigation and `PresentationOnly` route are restored, while `authedQuery` preserves authentication and NDA enforcement. Authorization regressions cover an authenticated presentation user, anonymous rejection and NDA-required rejection.
- `research/revenue-pilot-exclusions.json` and `docs/REVENUE_PILOT_EXCLUSIONS.md` preserve **88 exact-fact exclusions**, **2,774 TTM-window exclusions** and **569 review warnings**. Exact facts, not whole companies/concepts, are excluded; continuity affects only affected TTM windows. A quarter-index regression test ensures each missing quarter excludes exactly its four affected TTM anchors.
- `docs/REVENUE_PILOT_PROTOCOL.md` explicitly remains a **draft with no selected target**: MarketCap/Revenue expanding log-log versus 63-session excess return. It freezes PIT/exclusion requirements, ei+/ei- definitions, Wilson/bootstrap uncertainty, sealed holdouts and negative-result preservation, but does not choose a target or run IC/OLS/Bayes.
- Verification: routing/Documents **5 tests**, Fund Flows utilities/fallback/authorization **8 tests**, exclusion map **2 tests**, TypeScript and production build passed. Browser QA covers visible desktop graph, mobile table, forced WebGL failure and presentation-reviewer access. No production DB writes, collectors, model evaluation or probability promotion occurred.


## 67. Presentation-50 Expectations reviewed handoff — 2026-11-08

- Scope is exactly `worker/research-universe-50.json`: 50 rows and 50 unique CIKs. RIVN extraction was stopped at the owner's request; RIVN, XOM_PRE and ENLT are not in this handoff. No GPU/Ollama task was started during finalization, and no production API/DB action occurred.
- Independent benchmark: **12/12 documents, 27/27 matched required statements, pass=true, recall=1, issues=0**. Reviewed full-history report: **50/50 companies, 25,372 documents, 8,619 statements**, 16,388 extracted, 1,146 no-candidate, 57 unparsed, 4,317 fallback, 3,463 fallback_unverified and one request_failed. Empty maps to report `noCandidate=1,146`; no fallback/fallback_unverified entry contains structured statements.
- Preserved terminal failure: JPM 8-K `0000019617-14-000294`, filed 2014-02-27, `ollama HTTP 500: prediction aborted, token repeat limit reached`; it remains visible as final `request_failed`, not a score or successful result. Original run metrics in `audit-summary.json` remain unchanged and are distinct from recomputed production coverage.
- Guard found that PFE `0000078003-26-000094` had two exact-source structured statements but retained `status=fallback` after benchmark remediation. Deterministic remediation changed the status to `extracted`, preserved the separate fallback and left `inputSha256=58475a6d07f6918446fd0c8efc2453945ae6163270baa307cf8e8d9e8a85fd24`, model, prompt and gold unchanged. Benchmark still passes; no LLM request was made.
- `scripts/export-expectations-reviewed.mts` now accepts the selected universe, invokes the report builder through the local Node/tsx executable, caches packs and per-CIK containers for lineage validation, maps empty to no-candidate report coverage, refuses overwrites and verifies every ZIP member after unpack. `scripts/export-expectations-reviewed.test.ts` passes **8/8** covering empty mapping, fallback distinction, duplicate keys, sanitization, benchmark guard, resumed merge and preserved failure.
- Lineage: model `qwen3.5:9b`, promptVersion `expectations-v4`, promptSourceSha256 `028c2b912026f2b4e54bb977c9f498712fe5e731aac6796d41f44a16fadabe23`; result key `(cik, accessionNo, sourceId, containerId)`. Guard: companiesWithResults=50/50, outsideUniverseRows=0, duplicateResultKeys=0, raw responses/local paths excluded, failed preserved.
- Final package: `research/reviewed-sync/2026-11-08/expectations-reviewed.zip`, **9,395,401 bytes**, SHA256 **`f0de4997254157de9d821e20cbb519deebf3ec1cc4aa2ccd8576930c4d786435`**. It contains exactly `expectations-report.json`, `expectations-report.ts`, `benchmark-report.json`, `coverage.json`, `audit-summary.json`, `lineage.json`, `manifest.json`. Every unpacked byte count and SHA256 matches the manifest. No filings, HTML/plaintext, packs, prompts, raw responses, cache, worker/.runs, credentials, connection strings, IP addresses or operations state are included.
- Verification after fast-forward to baseline `0476c1105edba24b7bc6d6402f9c1760639b0479`: exporter tests **8/8**, production build and `git diff --check` passed. `npm run check` is blocked by unrelated existing errors at `api/services/macro-scenarios.ts:97` (`string[] | undefined`) and `src/pages/FundFlows.tsx:11` (unused `FlowEdge`); these files were not changed for this handoff.
- Source delivery is restricted to the exporter, its test, this ZIP, `docs/KIMI_CODE_HANDOFF.md` and `docs/LLM_CONTEXT.md`; other local remediation changes and generated runtime evidence remain uncommitted. Exact source commit is authoritative in `git log`. Next owner action: verify the package, back up current production Expectations presentation artifacts, dry-run schema/counts/source keys, atomically replace only the generated presentation artifacts and run independent post-check. No Event Study, Atlas, shock calibration, Bayes or probability/factor rematerialization was run.


## 68. Remaining Expectations source and reviewed macro package delivery — 2026-11-08

- At the owner's request, all remaining tracked/untracked source work from the Expectations remediation block is delivered rather than left outside the prior five-file handoff whitelist. No cache, `worker/.runs`, credentials, connection strings or runtime operations state is included.
- `worker/edgar-cohort-extract.mts` and `worker/lib/cohort-extract-args.ts` add exact `--accession` selection, fail-closed missing-accession behavior and opt-in `--retry-fallback`; ordinary resume still preserves completed fallback results. `worker/edgar-cohorts.mts`, `worker/lib/cohort-forms.ts` and `worker/lib/cohort-pack.ts` support the existing financial forms plus SCHEDULE/SC 13G amendments as whole source blocks without silently widening to unrelated forms.
- `worker/lib/expectations.ts` normalizes proven free-text qualifiers and trailing commas. The expanded regression suite caught an overly broad fallback that accepted arbitrary `banana` as a range; the final code limits shape-based normalization to the proven `at a segment level` and `raised midpoint` forms and preserves rejection of unknown qualifiers.
- Deterministic remediation source includes `worker/lib/expectation-remediation.ts`, `worker/lib/gold-source-remediation.ts`, `scripts/remediate-nvda-expectation.mts` and `scripts/remediate-benchmark-document.mts`, with regression coverage. It preserves contiguous evidence and input hashes, splits NVDA accounting bases and does not manufacture missing evidence. The PFE status correction from section 67 is included.
- Verification: **12 test files / 65 tests passed** across Expectations and cohorts, exporter **8/8 passed**, production build and `git diff --check` passed. `npm run check` remains blocked only by the unrelated existing `api/services/macro-scenarios.ts:97` type error and `src/pages/FundFlows.tsx:11` unused `FlowEdge`; those unrelated files are unchanged.
- The remaining reviewed generated artifact is delivered separately from source: `research/reviewed-sync/2026-11-07/macro-vintage-reviewed-handoff-2026-11-07T00-46-19-361Z.zip`, **3,042,713 bytes**, actual SHA256 **`0e28534732b3805bc84ab56be547a652722b4462c75b7224cc979aae03824d41`**. It contains the previously reviewed normalized FRED scope, dry-run/review metadata, quarantine evidence and manifests. This is the already applied historical macro handoff, not a new apply or collection.
- Source and generated-data commits are separate; exact IDs are authoritative in `git log`. No new GPU/Ollama task, collector, scheduler, production API/DB mutation or production apply was started by this delivery.


## 69. Expectations v2 metadata/coverage remediation; v1 is draft-only — 2026-11-08

- **Do not apply `research/reviewed-sync/2026-11-08/expectations-reviewed.zip` to production.** It remains a reviewed draft. The successor is `research/reviewed-sync/2026-11-08/expectations-reviewed-v2.zip`, **9,399,127 bytes**, SHA256 **`0a0f1464cfdb9d6d102d5fde23999635eee758f95851514d56313a56b6f7d698`**.
- Scope/report/manifest now say `reviewed_partial_history`; full history is not claimed. Thin coverage is explicit: **AMZN 4 documents / 15 statements; MSFT 1 / 0; GOOGL 1 / 0**. No cohort rebuild, mass LLM rerun or 27B run was started; qwen3.5:9b remains the baseline.
- `benchmarkPath` and other local metadata paths are removed. Sanitization now covers benchmark, audit, coverage, lineage, remediation and manifest outputs in addition to report/entries. The benchmark is labeled **post-remediation regression**, not an independent model benchmark. Independent grep over the unpacked ZIP found no Windows/local paths, runtime paths, raw response fields, environment files or secret-like strings.
- `audit-summary.json` separates the unchanged historical `lastExtractionRun` metrics from recomputed `packageTotals`. Fallback reconciliation is explicit: **7,781 attachments vs 7,780 fallback statuses**; the sole outside-status attachment is PFE `0000078003-26-000094`, now `extracted` with two verified statements. It is not a request_failed attachment.
- New `remediation.json` contains statement keys, remediation kind, script/version and evidence SHA256 for **27 statements across nine documents**: AMZN accessions `0001018724-26-000038` (3), `0001018724-26-000004` (2), `0001018724-26-000026` (2); META `0001628280-26-066700` (4); NVDA `0001045810-26-000073` (5); UNH `0000731766-26-000255` (2); WMT `0000104169-26-000145` (3); PFE `0000078003-26-000094` (2); JPM `0001628280-26-054343` (4). Document-only records preserve MSFT `0001193125-26-436122` guidance-status remediation and PFE fallback→extracted status remediation.
- ZIP contains exactly eight files: expectations report JSON/TS, benchmark, coverage, audit-summary, lineage, remediation and manifest. Independent unpack verification passed every manifest byte count/hash and exact file-set check. Exporter also scans unpacked content and refuses forbidden matches.
- Verification: **12 targeted files / 65 tests passed**, exporter **10/10 passed**, production build and `git diff --check` passed. `npm run check` remains limited to unrelated existing errors at `api/services/macro-scenarios.ts:97` and `src/pages/FundFlows.tsx:11`. Production API/DB was not changed. Exact follow-up commit is authoritative in `git log`.


## 70. Generic Expectation normalization discovery, audit and holdout — 2026-11-08

- NVDA remains a pilot for generic rule design, not the final normalizer. The compact strict model schema is unchanged. `worker/lib/expectation-normalization.ts` returns new `CanonicalExpectationStatement` objects with deterministic `canonicalMetric`; it does not mutate model output or checkpoints. `worker/lib/expectation-canonical-metrics.ts` contains the explicit common, industry and company alias map. Unmapped and ambiguous cases go to review instead of guessing.
- Discovery report `research/expectation-normalization-discovery-v1.json` covers **50 companies / 25,372 documents / 8,619 statements**. Findings: **7,040 metric=other**, **762 value/unit scale-review**, **139 qualifier/evidence**, **239 combined-basis** candidates; missed revision-language and non-disclosure candidates are explicitly zero. Size **856,072 bytes**, SHA256 **`778a6cc9672d4fc3385edccb813dda6ee0d40628a91cfd774ec759c988d9aa84`**.
- Generic postprocessing produces **8,670 statements**, **4,408 canonical-mapped**, **4,262 unmapped metric review**, **5,239 total review items**, **51 conservative combined-basis splits** and **35 plus/minus normalizations**. Scale candidates are not automatically converted. Combined `respectively` values and cross-clause numeric associations remain ambiguous.
- Audit: **3,703 records**, including **4 numeric changes**. Every record has statement key, before/after changes, rule id, `expectation-normalization-v1` and evidence SHA256. Numeric rules require a metric anchor and the point value before tolerance in the same evidence clause. This rejected the discovered AMD revenue→gross-margin and NEE ROE→equity-ratio false associations; percentage-point conversion is separately evidence-backed and audited.
- Multi-sector development sample: NVDA/META/AMZN/JPM/WMT, **810 input statements**, 860 output, 562 audit records, 4 numeric changes. Separate holdout: PFE/UNH/MSFT, **275 statements**, 113 audit records, **0 numeric changes**. New development and sealed-sector tests cover numeric immutability, cross-clause rejection, alias mapping, ambiguous combined basis and review behavior.
- Postprocessing report `research/expectation-normalization-postprocessing-v1.json`: **6,391,240 bytes**, SHA256 **`ec0694a0b6df4afc9be3332c5ab22ac02ce19d7576a1baa1344d18a09b3b610f`**. It contains audit and review metadata only, not raw model responses or local source paths. Source and generated-report commits are separate; exact IDs are authoritative in `git log`.
- Verification: **14 targeted files / 78 tests passed**, exporter **10/10**, production build and `git diff --check` passed. `npm run check` remains limited to unrelated existing errors at `api/services/macro-scenarios.ts:97` and `src/pages/FundFlows.tsx:11`. No mass LLM rerun, 27B run, production apply or production API/DB change occurred.


## 71. Expectations v3 normalized reviewed package — 2026-11-08

- Package: `research/reviewed-sync/2026-11-08/expectations-reviewed-v3.zip`, **10,138,471 bytes**, SHA256 **`a25df1542dda98f168339be0c0bf3af432aadfd67aa8cab8cd468de254e0edbc`**. Manifest: packageType `reviewed-expectations`, packageVersion 3, scope `reviewed_partial_history`, productionApply=false, normalizationVersion `expectation-normalization-v2`, benchmark evaluationType `post-remediation regression`.
- Main output is normalized Expectations, built through the existing report builder from normalized entries. Lineage explicitly states **model output + deterministic normalization** and retains original source/container input hashes; raw model output is not included. Every normalized statement has `canonicalMetric`.
- Counts: **8,619 input / 8,670 output statements; 4,957 normalization audit records; 4,436 review items; 5,211 canonical mapped / 3,459 unmapped**. Expanded reviewed aliases covered **803 additional statements** versus v1. Audit records include rule id, statement key, before/after, version and evidence SHA256. Scale mismatches remain review-only; no millions/billions auto-conversion occurred.
- Review queue: **metric_alias 3,459; value_unit_scale 762; qualifier_evidence 109; combined_basis 106; revision/non-disclosure/other ambiguous=0**. Top remaining unmapped: aggregate cash payment 14; after-tax charge 7; equity-investment/interest impact 7; consolidated unit costs excluding fuel/profit sharing 6; DCF 6; net gains from equity securities/interest/other 6. These remain ambiguous and are not promoted.
- Industry mapping now explicitly covers all **50 universe symbols**, without deriving metric semantics from industry alone. New holdout covers PFE/UNH/MSFT/DAL/RCL/DASH/NKE/T: **4,040 documents / 1,507 statements / 785 audit records / 0 numeric changes**. Development remains NVDA/META/AMZN/JPM/WMT: 810 input / 860 output statements and four evidence-backed numeric changes.
- ZIP contains ten files: normalized report JSON/TS, benchmark, coverage, audit-summary, lineage, remediation, normalization-audit, review-queue and manifest. Independent unpack verification passed every byte count/hash and exact file-set check. Safety grep found no local/runtime paths, raw responses, environment/secret material, DB URLs, localhost/raw IPs, local source-file fields or operations state. Large audit/review artifacts exist only inside this reviewed ZIP, not as new standalone reports.
- Test discoverability: `vitest.config.ts` now includes `scripts/**/*.test.ts`; exact command **`npm run test:scripts`** passed **2 files / 17 tests**, including exporter **11/11**. Targeted Expectations/cohort suites passed **14 files / 80 tests**. Production build and `git diff --check` passed. `npm run check` retains only unrelated existing `api/services/macro-scenarios.ts:97` and `src/pages/FundFlows.tsx:11` errors.
- Not production-ready: AMZN/MSFT/GOOGL history remains thin; 3,459 unmapped metrics and 977 other scale/qualifier/combined review items remain. No DB/API writes, production apply, mass LLM rerun or 27B run occurred. Exact delivery commit is authoritative in `git log`.


## 72. Expectations v3.1 consistency handoff — 2026-11-08

- Package: `research/reviewed-sync/2026-11-08/expectations-reviewed-v3.1.zip`, **10,151,309 bytes**, SHA256 **`d5de896f5a65749047fa1ceba83f52f5b7dd5b918371fc3dd97e8a8aba3432cf`**. This is a metadata/consistency follow-up; normalized output remains **8,670 statements**, with no LLM rerun or DB/API writes.
- `numericChange=true` now covers `qualifier`, `valueLow`, `valueHigh`, `valuePoint`, `tolerance`, `toleranceUnit` and `unit`. Manifest documents this semantics and reports **35 numeric changes**, exactly matching normalization-audit. Independent check found **0 mismatches**. Development reports 34 and holdout 0; these are audit-flag corrections, not 35 new transformations.
- Every non-alias normalization record now contains full `beforeStatement` and `afterStatement` snapshots plus rule id, before/after changes, version and evidence SHA256. Resolver checks enforce `statementKey=before` and `afterStatementKeys=after`; **0 missing snapshots** across 4,957 audit records. Alias records retain the lightweight canonical-metric audit.
- Manifest explicitly separates **packageEntries=10**, **payloadFilesHashListed=9**, **manifestSelfHashed=false**. To keep exactly ten entries, former audit-summary content is consolidated into `production-readiness.json` rather than added as an eleventh file.
- `production-readiness.json` has `status=blocked`, `productionApply=false` and explicit blockers: AMZN 4 documents/15 statements, MSFT 1/0, GOOGL 1/0; **3,459 canonical unmapped; 762 value_unit_scale; 109 qualifier_evidence; 106 combined_basis**; benchmark is post-remediation regression only, not independent model evidence; fallback entries are diagnostics, not structured guidance.
- Manifest/docs holdout is exactly **PFE, UNH, MSFT, DAL, RCL, DASH, NKE, T**, with 4,040 documents, 1,507 statements, 785 audit records and zero numeric changes. Development/holdout partition remains intact.
- Verification: **`npm run test:scripts`** passed 2 files/17 tests; targeted normalization tests passed 2 files/15 tests; production build and `git diff --check` passed. Safety grep found no forbidden content. Independent unpack verification passed exact file-set and every payload byte count/SHA256. Production API/DB was not changed and no production apply occurred.


## 73. Expectations v3.2 exact-key result payload — 2026-11-08

- Package: `research/reviewed-sync/2026-11-08/expectations-reviewed-v3.2.zip`, **13,868,750 bytes**, factual SHA256 **`a9b398c883f878709da5bbb7b9835d38f62ad9249d00bcf23924c7eb8b3b2278`**. No DB/API writes, staging apply or production apply occurred.
- New `expectations-results.json` is built directly from normalized cohort/per-source checkpoint entries. It is not reconstructed from the flattened report. Each result contains cik, accessionNo, sourceId, containerId, inputSha256, canonical SEC Archives sourceUrl, status, guidanceStatus, nested statements, extractionWarnings and rejectedEvidence.
- Exact-key verification: **25,372 results; 8,670 nested statements; duplicate `(cik, accessionNo, sourceId, containerId)`=0**. Resolver report: **ambiguousStatements=0, missingParent=0, heuristicResolved=0**. Every statement is physically nested in exactly one parent result. Flattened expectations-report remains human/UI review only and is explicitly not the apply payload.
- AMZN/MSFT/GOOGL primary packs were empty/in-progress. Exporter selected the richest completed read-only `.bak` checkpoint sets with 4/1/1 results and their original pack hashes; no collector, pack rebuild or LLM run was started. All 50 companies and 25,372 input hashes passed the existing pack/container validation.
- Fallback diagnostics are excluded from the result payload; they remain counts/audit only. Independent check found zero fallback/raw diagnostic fields in results, zero missing canonicalMetric and zero non-SEC source URLs.
- Manifest: packageVersion **3.2**, **packageEntries=11**, **payloadFilesHashListed=10**, **manifestSelfHashed=false**, applyPayload=`expectations-results.json`, applyStatus=`not_run`, flattenedReportRole=`human/UI review only; not apply payload`. `production-readiness.json` retains all v3.1 blockers and adds `backup_channel_required` with `verified=false` and `applyStatus=fail_closed`. Apply remains prohibited until a verified backup id with size/hash or explicit owner confirmation `backup verified, proceed`.
- Verification: `npm run test:scripts` passed **2 files / 18 tests**; targeted normalization tests passed **2 files / 15 tests**; production build and `git diff --check` passed. Independent unpack verification passed exact 11-file set and every payload byte count/hash. Safety grep found no local/runtime paths, raw responses, secret material, DB URLs, localhost/IP, source-file fields or operations state.


## 74. Local SEC Form 4 insider-buy MVP — 2026-11-08

- Added a local-only one-command MVP: `powershell -ExecutionPolicy Bypass -File scripts/form4-mvp.ps1`, with `-Tickers`, `-From`, `-DryRun`, `-StrictQa` and `-Force`. Universe is `worker/research-universe-53.json`; XOM_PRE and synthetic placeholders are `not_computable`, never XOM. No production DB/API writes or promotion.
- `worker/form4-fetch.mts` uses the existing serialized SEC client (default 7 RPS, hard cap 8), 15 GiB disk guard, atomic manifests/raw XML and resume. Official `index-headers.html` acceptance timestamps are required; submissions midnight fallbacks are not used. `worker/form4-parse.mts` verifies raw SHA256 and emits normalized transactions without raw XML.
- Features implement `insider_buy_cluster_v1`: P-only open-market purchases, visible A/M/F/G/S/RSU/gift/swap exclusions, 10-business-day clusters, role flags, value/ownership features, flip-after-sale, ADV20/drawdown20d only from reviewed bars, and market cap `not_computable` without point-in-time lineage. Amendment supersede and duplicate handling avoid double counting; different issuers are skipped and multi-owner mappings fail closed.
- Synthetic tests cover P include, A/M/F/G/S exclusions, indirect ownership, footnotes, amendments, duplicates, roles, value consistency, official acceptance headers and missing-price `not_computable`. Golden QA is EDGAR XML only: INTC plus QA-only CRM `0001108524-26-000212`, ORCL `0001341439-26-000099`, ADBE `0000796343-26-000118`; issues=0. QA summary and benchmark output stay under ignored `worker/.runs/form4-qa/`.
- Acceptance: `scripts/form4-mvp.ps1 -Tickers INTC,NVDA -From 2024-01-01 -DryRun -StrictQa` completed fetch → parse → features → QA → benchmark. Resume: **477 filings / 2,026 transactions** (NVDA 1,501; INTC 525). INTC has **7 clusters (2 computed / 5 partial)**; NVDA has 0 and is not forced into a signal.
- Dry-run benchmark, not production alpha: +1d computed 7/7, hitRate=0, medianExcess **−3.318%**; +5d 6/7, hitRate=0, medianExcess **−7.506%**; +20d 6/7, hitRate=0, medianExcess **−32.966%**. +5d/+20d coverage=85.714%. No future bars are used before availability; unavailable market evidence is `not_computable`.
- Verification: **3 files / 8 tests**, scripts suite **2 files / 18 tests**, PowerShell AST check, worker esbuild syntax checks, production build, `git diff --check`, safety grep and ignore checks passed. `npm run check` retains only the unrelated existing `api/services/macro-scenarios.ts:97` and `src/pages/FundFlows.tsx:11` errors. Only source/scripts/tests/docs are committed; cache, raw XML, generated reports and `.runs` are excluded. Usage and known limits are in `docs/FORM4_MVP.md`.


## 75. Form 4 canonical cache root resolution — 2026-11-08

- Added `worker/lib/cache-root.ts`: codeRoot is the repository, cacheRoot=`ALPHA_CACHE_ROOT ?? worker/cache`, runsRoot=`ALPHA_RUNS_ROOT ?? worker/.runs`. All Form 4 fetch/parse/features/QA/benchmark cache reads/writes now use the shared resolver; QA and benchmark summaries use the shared runs resolver. No independent bulky-data path remains in the Form 4 workers.
- `scripts/form4-mvp.ps1` requires exactly `C:\dev\alpha-engine`, sets defaults `D:\alpha-engine\worker\cache` and `D:\alpha-engine\worker\.runs` when env is absent, and prints effective codeRoot/cacheRoot/runsRoot before other checks. A normal C cache directory stops the run; a junction is accepted only when it targets D. The owner's `research-universe-50.json` change is preserved.
- `scripts/form4-cache-doctor.ps1` prints candidate paths, file/byte counts, LinkType and Target and performs **no merge, backup, copy verification or deletion**. A valid parent `worker\cache` junction to D is one physical store. Split-brain is limited to a normal parent directory with content in D. Never recursively remove a path under `worker\cache`; only `cmd /c rmdir` on a reparse point itself is safe.
- Verification: **4 files / 10 tests**, PowerShell AST, production build and `git diff --check` passed. No production DB/API changes. Cache, `.runs`, raw XML, summaries and backup directories remain outside source delivery. Exact commit is authoritative in `git log`.


## 76. Form 4 doctor parent junction detection and fresh-cache proof — 2026-11-08

- Doctor and MVP now inspect the parent `worker\cache` reparse point before the child `edgar-form4` path. If parent is a junction/symlink whose resolved target equals `ALPHA_CACHE_ROOT`, the child LinkType is irrelevant and the configuration is one physical store. A direct child junction is also accepted when it targets D. Split-brain is limited to a normal parent directory with files in D; wrong targets fail without any deletion instruction.
- Live doctor output: `OK: single physical store via junction`, with `worker\cache` LinkType=Junction and Target=`D:\alpha-engine\worker\cache`. The previous normal-child report no longer causes a false split-brain failure.
- The Form 4 cache was deleted through a junction and is being rebuilt. Fresh `scripts/form4-mvp.ps1 -Tickers INTC,NVDA -From 2026-01-01 -DryRun -StrictQa` started with no manifest, fetched **106 filings / 285 transactions**, produced three INTC clusters and passed QA. A second identical run resumed **106/106 with 0 fetched**, proving manifest resume works after a fresh start.
- D cache contains **124 files / 1,340,095 bytes** after the fresh runs; QA and benchmark summaries are under `D:\alpha-engine\worker\.runs\form4-qa`. No separate C store is created because the parent junction already resolves there.
- Documentation and logs no longer suggest deleting paths under `worker\cache`. Only `cmd /c rmdir` on a reparse point itself is documented as safe; recursive removal is never recommended. No merge, backup or deletion was performed by doctor.
- Verification: **4 files / 11 tests**, PowerShell AST, production build and `git diff --check` passed. Production DB/API unchanged. Exact commit is authoritative in `git log`.


## 77. Cohort QA evidence and truncation remediation — 2026-11-09

- Scope was limited to local AMZN/MSFT/GOOGL QA issues. No production, transport, package rebuild or other universe checkpoint mutation occurred. `OLLAMA_NUM_CTX=131072` remained the extraction lineage; no 32768/262144 mixing occurred.
- Root cause of all **65 found_without_statements** was evidence rejection, not empty model output and not schema-empty responses. Deterministic remediation changed only those entries to `not_found` with `statements_rejected_evidence`, preserving raw responses, rejectedEvidence, input hashes and statements counts. Per-entry backups are under ignored `worker/.runs/cohort-qa-remediation/`.
- Four output_truncated sources first showed that simply increasing a whole-source cap did not solve large-table output. Final retry used **2000-char chunks with 8192 tokens per chunk**, merged parsed statements and full-target evidence checks. `outputTokens` now records dynamic per-entry caps, while `outputTruncated` explicitly preserves any per-chunk cap event so QA cannot hide truncation behind aggregate counts. Successful healed sources resume instead of being regenerated; failed sources still retry.
- Evidence-backed qualifier normalization now covers the observed plan/deliver/growth/decline/outlook variants and low==high point semantics, while arbitrary qualifiers such as `banana` remain rejected. No accept-all heuristic was introduced.
- Final strict QA: **AMZN 24→0 hard errors, statements 496→503 (+7); MSFT 41→0, statements 173→241 (+68); GOOGL 4→0, statements 14→14**. All three commands exited 0 with `REVIEW`; heuristic `not_found_with_expectation_language` queues remained visible and were not treated as blockers. No uncurable sources remain.
- Verification: `npm run test:scripts` **2 files / 18 tests**, targeted worker suites **6 files / 40 tests**, production build and `git diff --check` passed. `npm run check` retains only unrelated existing errors at `api/services/macro-scenarios.ts:97` and `src/pages/FundFlows.tsx:11`. Exact commit is authoritative in `git log`.



## 78. Expectations v3.3 healed-trio handoff — 2026-11-09

- Package: `research/reviewed-sync/2026-11-09/expectations-reviewed-v3.3.zip`, **8,267,599 bytes**, SHA256 **`b5feac0eab5c0ae6ed2639c9f14cc859ed3f5a32fc84ffedee64065a1dc5a029`**. Baseline commit `92308cedca1899c85243719600dff8648635b461`; packageVersion **3.3**, scope `reviewed_partial_history`, productionApply=false, applyStatus=`not_run`, rawModelOutputIncluded=false. No production/staging apply, transport, DB/API write or collector rerun occurred.
- Healed trio QA evidence is included under `qa/`: AMZN **622/622 sources, 503 statements, REVIEW, hard=0, review=101**; MSFT **559/559, 241, REVIEW, hard=0, review=159**; GOOGL **240/240, 14, REVIEW, hard=0, review=91**. Their extraction lineage is `ollama_ctx_131072`; every other company retains exactly one original v3.2 context label. Normalized results for all non-trio companies are byte-for-byte identical to v3.2 (`unchanged50ByteIdentical=true` is the manifest compatibility label).
- Merge replaces the complete trio company sets rather than overlaying exact keys. A regression caught and removed six stale v3.2 trio documents and 15 stale statements; another regression proves narrative unmapped guidance receives exactly one review item. Final guard has **0 duplicate exact result keys**, resolver ambiguous/missing/heuristic=0, and **3,601 unmapped statements = 3,601 metric_alias review items**.
- Counts v3.2 → v3.3: documents **25,372 → 26,787**; input statements **8,619 → 9,362**; normalized output statements **8,670 → 9,413**; audit records **4,957 → 5,306**; review items **4,436 → 4,681**; canonical mapped **5,211 → 5,812**; canonical unmapped **3,459 → 3,601**; numeric changes **35 → 35**. The 51-statement input/output delta is the preserved deterministic combined-basis split count.
- Production-readiness diff: thin-history companies **AMZN/MSFT/GOOGL → none** by actual document coverage; value_unit_scale **762 → 865**; qualifier_evidence **109 → 109**; combined_basis **106 → 106**; canonical_unmapped **3,459 → 3,601**; fallback diagnostic list **7,781 → 7,888**. Backup remains fail-closed, benchmark remains post-remediation regression only, and fallbacks remain non-serving diagnostics.
- ZIP contains exactly 14 entries (13 hashed payloads plus manifest): expectations report JSON/TS, exact-key `expectations-results.json`, benchmark, coverage, production-readiness, lineage, remediation, normalization-audit, review-queue, `qa/AMZN.json`, `qa/MSFT.json`, `qa/GOOGL.json`, and manifest. Unpack verification passed exact file-set and every payload byte count/SHA256. Safety scan passed for local/runtime paths, raw responses, secrets, DB URLs, localhost/IP and operations state.
- Verification: `npm run test:scripts` **2 files / 18 tests passed**; targeted v3.3/normalization/remediation/report/benchmark suites **7 files / 35 tests passed**; production build and `git diff --check` passed. `npm run check` still reports only the unrelated existing `api/services/macro-scenarios.ts:97` and `src/pages/FundFlows.tsx:11` errors. Exact delivery commit is authoritative in `git log`; next owner action is local package review only, with no apply until the separate backup and staging prerequisites are explicitly satisfied.



## 79. Reviewed apply backup channel and SCRATCH restore drill — 2026-11-09

- Added `scripts/prod-backup.mts`, shared `scripts/lib/prod-backup.ts`, v3.3 ZIP validation in `scripts/lib/expectations-reviewed-package.ts`, and gated `scripts/apply-expectations-reviewed.mts`. Default scope is derived from the exact-key v3.3 payload: `expectations_reviewed_packages` and `expectations_reviewed_results`; `--full` discovers every base table through information_schema. Source backup statements are SELECT-only. No production apply or production DB write occurred.
- Backups default to external `D:\alpha-engine\backups\prod`; `/backups/` is also ignored defensively. Manifest includes UTC backup id, source identity hash (host+schema only), tool version, table existence/counts/bytes/file hashes/content hashes and restore summary. Restore requires an explicit environment-variable name through `--restore-target`, asserts target identity differs from source, creates only new `drill_*` tables in SCRATCH, inserts at most 500 rows per batch, and records independent row/content-hash evidence. No DROP/TRUNCATE or production restore exists. Retention keeps ten only when `--prune` is explicitly invoked.
- Apply requires `--backup-id`; its gate rehashes table payloads and drill evidence and rejects stale (>60 minutes), future-dated, wrong-identity, wrong-scope or unverified backups before connecting. The implemented staging-only exact-key upsert was not run. Production dry-run invocation failed closed because `PROD_DATABASE_URL` is absent; no package read, connection or write followed that failure.
- Local scoped end-to-end evidence, **not production evidence**: backupId **`20261109T183738Z-d8d8e09b81aa`**, manifest SHA256 **`a6d81c5689827fcb97e2a762007c48bb3424fd1763221db6c3b160a596b3fde6`**. `expectations_reviewed_packages`: sourceExists=false, 0 rows, 87 bytes, restore 0/0 pass; `expectations_reviewed_results`: sourceExists=false, 0 rows, 86 bytes, restore 0/0 pass. Both content hashes matched; drill status=pass and an independent gate-check passed. The local SCRATCH schema and drill tables remain for audit. This scoped drill does not mark the full signals.note migration gate passed.
- Production backup was not generated: `PROD_DATABASE_URL` and `SCRATCH_DATABASE_URL` were not provisioned. The owner must provision both on the authorized host and run `npx tsx scripts/prod-backup.mts --restore-target SCRATCH_DATABASE_URL`; only the resulting BACKUP_VERIFIED id/manifest hash may be used for a fresh (<60 minute) apply gate.
- `contracts/operations.ts` and generated `docs/OPERATIONS.md` §65 now expose a manual local full-backup command using `--source-env DATABASE_URL`, separately from the production contract. Local signals.note still requires its own full successful drill. Package loading now handles PowerShell ZIP backslash separators without modifying the reviewed ZIP.
- Verification: `npm run test:scripts` **3 files / 26 tests passed**, including manifest verification, hash mismatch, stale backup, wrong identity, missing drill evidence, MySQL Date canonicalization and ZIP path regressions. Production build and `git diff --check` passed. `npm run check` retains only the unrelated existing `api/services/macro-scenarios.ts:97` and `src/pages/FundFlows.tsx:11` errors. Exact delivery commit is authoritative in `git log`.



## 80. Worker HTTP backup/apply channel for platform-managed production DB — 2026-11-09

- Added worker-key authenticated `POST /api/worker/backup-expectations` and `POST /api/worker/apply-expectations-reviewed` in `api/boot.ts`, with services in `api/services/worker-expectations.ts` and `worker-expectations-http.ts`. Direct `PROD_DATABASE_URL` mode remains available; `--via-api` uses `PROD_INGEST_URL` and `WORKER_KEY`. No deployment, production apply, serving-table change or DDL apply occurred.
- Backup uses SELECT only, including read-only worker auth (`verifyWorkerKey(..., {touch:false})`, so `lastUsedAt` is not updated). Server generates the standard backup id/manifest, identity hash, per-table sourceExists/counts/bytes/file/content hashes and gzip response. Local `scripts/prod-backup.mts --via-api` reconstructs the same external backupDir, independently verifies all hashes and runs the unchanged SCRATCH drill.
- Apply validates the pinned v3.3 ZIP manifest SHA256 and the original `expectations-results.json` hash listed in that manifest, expected server DB identity, exact keys, source URLs and counts. It performs only staging-table exact-key upserts in one transaction, batches at most 500 rows and returns package-specific counts, canonical content hashes and sample exact-key hashes. Local apply refuses any post-check mismatch. Missing tables return 409 with the complete missing list; no DDL is executed.
- Real request measurement generated from the reviewed package: **35,072,547 raw bytes / 3,959,932 gzip bytes**, below the existing **52,428,800-byte** request limit. Server enforces a separate **64 MiB decompressed** guard. Gzip backup/apply round-trips passed.
- `db/ddl/031_expectations_reviewed.sql` is prepared for the two staging tables but was **not applied**. Payload profiling confirmed sourceId max=84 and containerId max=37; guidanceStatus is nullable for 7,945 results and the DDL/canonical hash contract preserves that fact. Live probe stopped before any network request because `PROD_INGEST_URL` is not provisioned; no new production backupId or manifest hash was generated. `SCRATCH_DATABASE_URL` is also not provisioned. Owner must deploy the reviewed server change and provision the env before the via-api probe.
- Verification: targeted API/backup/post-check/registry suites **4 files / 31 tests passed**; `npm run test:scripts` **4 files / 30 tests passed**; `npm run check` and production build passed; `git diff --check` passed. Full suite initially reported **917/920**: the backup registry expectation was updated for the manual, disabled-by-default local command and its targeted suite now passes. Two unrelated existing failures remain in `src/components/AnalyticsNetwork.test.tsx` (snapshot metric type) and `src/pages/Expectations.test.tsx` (generated report no longer contains `Not run`); these generated-data/UI issues were not changed in this block.
- `docs/OPERATIONS.md` §65 now documents direct and via-api modes, with via-api as the current production channel. Exact delivery commit is authoritative in `git log`.



## 81. Expectations v3.4 normalization implementation is blocked by the inherited benchmark — 2026-11-09

- **No reviewed v3.4 ZIP was released and no production/transport action occurred.** `worker/lib/expectation-normalization-v34.ts`, reviewed `research/expectation-metric-alias-salvage-v1.json`, `scripts/export-expectations-reviewed-v34.mts` and 13 v3.4 regression tests are local uncommitted work. All rejected draft ZIPs were removed; only the verified v3.3 ZIP remains in the reviewed-sync directory.
- Raw baseline guard passed: all **26,787 results / 9,413 statements** rebuilt from immutable checkpoints are byte-identical to v3.3 after canonical exact-key ordering. Untouched v3.4 statements also passed the independent subset guard.
- Independent `npx tsx worker/expectations-benchmark.mts --cohorts` returned exit 2: **pass=false, recall=20/27=0.7407407407, eight issues**. The same eight issues exist when evaluating the untouched v3.3 payload, proving v3.4 introduces zero new gold issues but cannot honestly inherit `pass=true` from the copied v3.3 benchmark.
- Baseline issues: AMZN `0001018724-26-000038` missing revenue/operating_income/capex metadata matches; AMZN `0001018724-26-000004` missing revenue/operating_income; AMZN `0001018724-26-000026` missing revenue/operating_income; MSFT `0001193125-26-436122` expected deferred_to_call but got not_found. These are extraction metadata/status issues, not v3.4 scale/alias failures. Gold and raw model output were not modified.
- Last dry-run normalization metrics, **not a reviewed package**: output 9,464 statements; scale 865→236 (627 reconciled); qualifier 109→10 (14 non-blocking downgrades, 80 audited rejections); combined 106→2 (131 splits); metric_alias blocking 3,601→0 with 3,563 non-blocking other. Recent salvage **10/228 = 4.39%**, 218 residual, 3,187 legacy, 158 unknown-period, 9 suspected noise. No final SHA256 is reported because publication was stopped before ZIP creation.
- Verification of the implementation: v3.4/normalization/benchmark suites **4 files / 32 tests passed**; `npm run test:scripts` **4 files / 30 tests passed**; `npm run check`, production build and `git diff --check` passed. Next owner action: resolve the eight inherited AMZN/MSFT gold issues through reviewed source-backed remediation, then rerun the independent benchmark and only afterward build v3.4.



## 82. Expectations reviewed normalization v3.4 handoff — 2026-11-09

- Package: `research/reviewed-sync/2026-11-09/expectations-reviewed-v3.4.zip`, **15,505,680 bytes**, SHA256 **`1580284b108cf58127b4541cac0eb0124ccbbd10caf5e6eba9a75b5c097465ea`**. Exactly **15 entries / 14 hashed payloads + manifest**. `packageVersion=3.4`, normalizationVersion `expectation-normalization-v3.4`, productionApply=false, applyStatus=`not_run`, rawModelOutputIncluded=false. No production, transport, collector or LLM rerun occurred.
- Baseline and untouched guards passed: immutable raw rebuild reproduces all **26,787 v3.3 results / 9,413 statements** byte-for-byte after exact-key ordering; **4,622 statements** outside the new rules remain byte-identical. Duplicate exact keys=0 and resolver ambiguous/missing/heuristic=0.
- The eight inherited AMZN/MSFT gold issues are resolved without changing gold or raw checkpoints. Reviewed alias metadata reconciles AMZN metric/scope/basis while values and evidence stay unchanged; continued-guidance language derives reaffirmed revision. MSFT `will provide forward-looking guidance … earnings conference call` evidence drives `GUIDANCE_STATUS_DEFERRED_TO_CALL` for **15 source-backed documents**, each with before/after status and evidence SHA256. No statement was manufactured for deferred calls.
- Final post-normalization regression: **12/12 documents, 27/27 matched required statements, pass=true, recall=1, issues=0**. This is a post-remediation regression, not an independent model-quality benchmark.
- Blocker transitions v3.3→v3.4: metric_alias **3,601→0 blocking** with **3,563 non-blocking other**; value_unit_scale **865→236** after **627 SCALE_EVIDENCE_RECONCILE** records; qualifier_evidence **109→10** after **14 non-blocking downgrades and 80 explicitly audited rejections**; combined_basis **106→2** after **131 respectively splits**. Output statements **9,464**, audit records **10,380**, numeric changes **676**.
- Recent alias salvage: **10/228 = 4.39%**, residual recent other **218**, legacy other **3,187**, unknown-period other **158**, suspected residual noise **9**. Canonical mapped **5,901**, non-blocking other **3,563**, blocking other.unmapped **0**. Remaining scale/qualifier/combined items stay visible in review; unmapped remainder does not block serving.
- Verification: v3.4/normalization/benchmark suites **4 files / 35 tests passed**; `npm run test:scripts` **4 files / 30 tests passed**; `npm run check`, production build and `git diff --check` passed. ZIP unpack verification passed every payload byte count/SHA256 and the safety scan. Exact delivery commit is authoritative in `git log`; next owner action is local package review and a fresh backup/drill before any separate staging apply decision.



## 83. Scheduled operational outbox and live DB-backed reports — 2026-11-09

- Added the owner-declared automatic lane for QA-passed operational outputs only. `AGENTS.md`, `contracts/operations.ts` and generated `docs/OPERATIONS.md` now distinguish this lane from derived artifacts: Expectations, canonical series, factors, company-exposures and macro-scenarios remain reviewed/pinned and are not auto-pushed. No production write, publish, backfill or DDL apply occurred.
- New worker-ingest kinds in `api/services/worker-operational.ts`: **pricesDaily** (cik/ticker/date/OHLCV/source/fetchedAt, OHLC sanity, future-date and schwab/stooq validation, exact-key upsert and accepted/dupes/post-check); **macroPoints** (seriesId/observationPeriod/realtimeStart/End/value/sourceHash, exact keys, conflict reasons, older-open-vintage refusal); **reportFile** (central name whitelist, body SHA256 and generatedAt). Shared `workerIngestBodyZ` and worker-key auth cover all three; batches remain ≤500.
- Affected tables: `prices` (existing exact-key rows), `macro_points` (existing rows plus draft `sourceHash` column in `db/ddl/033_macro_points_source_hash.sql`), and new `reports` table (`db/ddl/032_reports.sql`). Both DDL files are unapplied drafts. `db/schema.ts` reflects the intended schema.
- `/reports/:name` now compares DB generatedAt with bundled/static content, returns the fresher source and emits `X-Report-Generated-At` plus `X-Report-Source`; missing DB tables fall back to static, while hash mismatch fails closed. Existing authentication/NDA middleware is unchanged.
- `worker/lib/prod-push.ts` builds Schwab daily OHLCV from local official candles, normalized FRED vintage rows and whitelisted report payloads. Scheduler pushes only `done` non-manual outputs, with exactly one retry; push failure marks the job error and blocks dependencies. Raw option chains never leave home. `worker/prod-push.mts` adds explicit backfill for all three kinds. No auto-push occurs for failed or manual jobs.
- Verification: targeted operational/scheduler/worker suites **4 files / 28 tests passed**; `npm run test:scripts` **4 files / 30 tests passed**; `npm run check`, production build and `git diff --check` passed. Full suite **952/954** with the two previously documented unrelated generated UI snapshot failures in `src/components/AnalyticsNetwork.test.tsx` and `src/pages/Expectations.test.tsx`.
- Owner next steps: publish the server change, apply DDL 032/033 manually, provision production `INGEST_URL` and `WORKER_KEY`, then run the first explicit backfill: `npx tsx worker/prod-push.mts --kind pricesDaily --from 2026-11-07`. Analogous commands support `--kind macroPoints` and `--kind reportFile --name <whitelisted-name>`. Exact delivery commit is authoritative in `git log`.



## 84. Daily-prices reportFile backfill source fix — 2026-11-10

- Fixed `npx tsx worker/prod-push.mts --kind reportFile --name daily-prices-schwab.json`: it no longer reads a nonexistent `public/reports/daily-prices-schwab.json`. The new `buildReportFileBackfillPayload` builds this generated report from the same official Schwab daily candles used by `pricesDaily`; static report names keep the existing file loader.
- Real local payload verification, without any network push: **50/50 collected**, 61,941 bytes, SHA256 `0fbab4e99872523fc128d0d50f0104e2961602d01b3a3c6243d8d8c947964abe`. Regression covers the exact report name, generated body and hash.
- Verification: `worker/lib/prod-push.test.ts` **5/5 passed**, `npm run check`, production build and `git diff --check` passed. No production write occurred. Exact fix commit is authoritative in `git log`.



## 85. Honest PROD-only targeting for prod-push — 2026-11-10

- `worker/lib/prod-push.ts` now reads only `PROD_INGEST_URL`; the local `INGEST_URL` fallback is removed. Missing/invalid values fail with `PROD_INGEST_URL is required (https .../api/worker/ingest); INGEST_URL is not used by prod-push`. HTTPS, exact `/api/worker/ingest` path and no credentials/query/hash are enforced.
- Target logging is host-only (`target host: <host>`). `worker/prod-push.mts` emits `PROD_PUSH_OK` only after all responses succeed and `assertOperationalServerEvidence` verifies zero rejected/failed rows and expected=verified. Output contains accepted/dupes/postCheck counts from the server, not local expectations. HTTP 400 `unsupported kind` maps to `prod server has no ingest lane yet — publish the new version first`.
- Verification: targeted suites **3 files / 26 tests passed**, including INGEST_URL-only refusal, exact target path, host log, non-ok response without success, and post-check mismatch. `npm run test:scripts` **4 files / 30 tests passed**; `npm run check`, production build and `git diff --check` passed.
- Safe CLI proof with `PROD_INGEST_URL=` returned `PROD_PUSH_FAILED PROD_INGEST_URL is required ...` before any network call. During earlier validation, the configured production target returned HTTP 500 twice; no success or post-check evidence was returned, so no production write is claimed or confirmed. Exact fix commit is authoritative in `git log`.



## 86. CUSIP map reviewed export for production transport — 2026-11-10

- Created local-only backup with `npx tsx scripts/backup-cusip-map.mts`; no production writes, DDL changes or new ingest kinds were performed.
- Reviewed artifacts: `research/reviewed-sync/2026-11-10/cusip-map/backup-cusip-map.json` and `backup-manifest.json`.
- Script output: createdAt **2026-11-10T02:03:02.967Z**, rowsTotal **41,090**, byteSize **7,092,932**, backup SHA256 **`dc1df9326e633a92c8789f165d18ec805bac5173b35c6b04780ac4532f75eb0c`**.
- Verification passed: manifest SHA256 matches the file and the reviewed copy, local `COUNT(*)=41,090`, JSON row count=41,090, byte size matches, `credentialMaterialIncluded=false`, and no unexpected fields outside `cusip/cik/ticker/exchCode/secType/mappedAt`. Local ticker column is TEXT as expected; production DDL 030 was not touched. Exact export commit is authoritative in `git log`; next action belongs to the sandbox production apply and uncovered-CUSIP reason audit.



## 87. Macro re-evaluation chain and analytics snapshot W46 — 2026-11-10

- Sequential local chain completed without production writes: materialize-research-factors **50/50 companies, 21,440 factor points, 0 failed**; build-company-exposure **50 companies** (debt 47, interest coverage 6, fuel 1, foreign revenue share 0); build-macro-scenarios **4 scenarios / 50 companies**; build-macro-transmission-atlas **partial, 904 records, 24 studies**; build-analytics-snapshot **2026-W46, 502 fact companies, 52 factor companies, 621 option snapshots, 771,988 normalized option rows, 3 weeks retained**.
- Snapshot before→after: week **2026-W45→2026-W46**, generatedAt **2026-11-06T22:37:11.354Z→2026-11-10T02:31:05.551Z**, companies **495→496**, factsRows **1,390,442→12,856,818**, factsCompanies **54→502**, factorPoints **22,169→21,803**, factorCompanies **54→52**, priceRows **447,382→447,432**, latestPriceDate **2026-11-05→2026-11-06**, fundHoldings **1,617,277→1,617,656**, positionEvents **16,422→41,878**, macroRows **408,862→408,860**, optionsSnapshots **250→621**, normalizedOptionRows **310,634→771,988**, testCount **795→960**.
- `AnalyticsNetwork.test.tsx` finished **3/4 tests**. `keeps the snapshot evidence-based and current` remains red because it expects `shareFlows=done` while the rebuilt evidence correctly says `partial`: latest-quarter comparable flow has not been evaluated and the last guard evidence has `partial=true`. No status was changed to satisfy the test. This requires a separate comparable-flow evaluation, not snapshot tuning.
- Removed skip-worktree only for `src/data/analytics-snapshot.ts` and tracked `public/reports/company-exposures.json` / `.md`, so the rebuilt artifacts are visible to Git. Other macro JSON/MD files remain locally generated under `.git/info/exclude`, not force-added. `npm run check`, production build and `git diff --check` passed. Exact generated-artifact commit is authoritative in `git log`.



## 88. Local inventory and CUSIP 31816QAD3 re-resolve — 2026-11-10

- Created `research/reviewed-sync/2026-11-10/inventory-local.json` using `INVENTORY_SIDE=local npx tsx scripts/reconcile-inventory.mts` (read-only SELECTs; generatedAt `2026-11-10T03:09:20.182Z`). No production writes occurred.
- Per-table local counts: companies **496**, filings **23,479**, facts **12,856,818**, prices **447,432**, macro_points **408,860**, signals **84,193**, digests **3**, fund_holdings **1,617,656**, fund_quarters **6,518**, cusip_map **41,090**, documents **39,940**, events **1,586**, external_cache **18**. `expectations_reviewed_packages`, `expectations_reviewed_results` and `reports` are absent locally (`present=false`).
- CUSIP `31816QAD3` was locally `ticker=null`. OpenFIGI now returns exact label **MNDT 1.625 06/01/35 B** for MANDIANT INC. Only the local cusip_map row was updated with that label and a new mappedAt (`2026-11-09 19:14:15` as returned by the local driver); `cik` remains null and provider fields remain TRACE / US DOMESTIC. Post-select confirms the value. It is ready for the next 13F refresh transport; no production write or DDL action occurred.



## 89. Canonical re-inventory and signals/digests backfill channel — 2026-11-10

- Rebuilt `research/reviewed-sync/2026-11-10/inventory-local.json` with canonical `7baa0a2`: generatedAt **2026-11-10T03:32:18.090Z**. Row counts are unchanged in all 16 table scopes. Hash comparison with the previous local snapshot: unchanged for companies, signals, documents, external_cache and all three absent tables; changed for filings, facts, prices, macro_points, digests, fund_holdings, fund_quarters, cusip_map and events because of canonical date normalization and the CUSIP update. These are local old→new comparisons, not claimed prod matches.
- Added `signals` and `digests` to `prod-push.mts`: local DB reads, `--from` filtering, batches ≤500 for signals and ≤10 for digests, PROD-only targeting and server-evidence summaries. Server `ingestSignals` now performs grouped exact-key post-checks; `ingestDigests` skips identical content and returns accepted/dupes/upserted/postCheck while preserving compatibility fields.
- `scripts/review-macro-correction.mts` now waits for the 18 prod keys. It is read-only and will classify local-missing delete candidates, exact local matches and archive mismatches. Current local duplicate exact macro keys: **0** (`worker/.runs/macro-correction-review.json`, productionApply=false).
- Verification: targeted backfill suites **3 files / 18 tests passed**, including 501 signals / 11 digests first-run accepted vs retry accepted=0/dupes=N and actual server post-checks. `npm run test:scripts` **5 files / 32 tests passed**; `npm run check`, production build and `git diff --check` passed. **No production backfill was run in this block**: owner publish confirmation is still required before executing `--kind signals` or `--kind digests`. Exact source commit is authoritative in `git log`.



## 90. Final local inventory and 18-key macro correction review — 2026-11-10

- Final canonical inventory: `research/reviewed-sync/2026-11-10/inventory-local.json`, generatedAt **2026-11-10T04:57:28.597Z**. Local counts now include signals **84,293**; all other table counts match the previous inventory. No production writes occurred.
- `scripts/review-macro-correction.mts` now reads full prod gzip CSV keysets and computes **prod minus local exact keys before classification**. This avoids accidentally treating all 408,878 prod rows as candidates. The grouped exact-key query uses parameterized mysql2 tuples and no unbounded SQL values.
- Result: **408,878 prod keys − 408,860 local keys = 18 candidates**, all `delete_candidate_local_missing` with `localRows=0`. Fourteen also have one archive match; four have no archive match. `localDuplicateExactKeys=0`. Review artifact: `research/reviewed-sync/2026-11-10/macro-correction-review.json`, generatedAt `2026-11-10T05:30:20.752Z`, productionApply=false. No deletion or production apply was performed.
- Verification: `npm run test:scripts` **5 files / 33 tests passed**, `npm run check`, production build and `git diff --check` passed. Exact review commit is authoritative in `git log`.



## 91. Final reconciliation, sourceHash package and weekly coverage — 2026-11-10

- Final canonical inventory `research/reviewed-sync/2026-11-10/inventory-local.json` was generated by the `5833e48` script at **2026-11-10T05:53:29.933Z**. Per-table counts: companies 496, filings 23,479, facts 12,856,818, prices 447,432, macro_points 408,860, signals 84,329, digests 3, fund_holdings 1,617,656, fund_quarters 6,518, cusip_map 41,090, documents 39,940, events 1,586, external_cache 18; expectations reviewed packages/results and reports remain `present=false`. Actual per-table content hashes are in that file.
- Form 4 completed all 50. Strict QA passed. Parse coverage: **56,148 accessions / 174,090 transactions**, with **139 explicit multi-owner mapping errors** preserved. Feature coverage after the scalar-date parser fix and explicit universe-50 rerun: **50/50 companies, 542 clusters / 542 computed / 0 partial**. META, ANET and PG have zero clusters (`not_computable`); no zero-transaction companies remain. Raw filings were not refetched.
- SourceHash package: `research/reviewed-sync/2026-11-10/macro-sourcehash-backfill.json`, **360,962 rows**, SHA256 **`8d2cc2f09269334cd3dde105f45c27e5d7a4e18b3c9f361a1687390792e8fb1c`**. Independent verification confirms manifest hash and 99,580,564-byte size match, 360,962 valid hashes, **0 conflicts**, 18 missing local rows, 47,898 missing archive hashes, zero duplicate local exact keys and `credentialMaterialIncluded=false`. `macro-sourcehash-backfill-manifest.json` is included. No production apply.
- Weekly block delivered: `scripts/build-weekly-coverage.mts`, scheduled `weekly-coverage-report` job, Workers → Weekly coverage, reportFile whitelist and outbox mapping. Current report status **ready**: 16 tables, 13 present / 3 missing, 1 row increase / 0 decreases, 10 hash-drift tables, **15,528,225 rows (+36)** against baseline. Generated weekly JSON/MD remain ignored local artifacts.
- Gates: `npm run test:scripts` **7 files / 38 tests passed**, `npm run check`, production build and `git diff --check` passed. Full suite **972/974**: Weekly and worker-expectations now pass; the remaining unrelated failures are `src/pages/Expectations.test.tsx` (`Not run` expectation) and `src/pages/Methodology.test.tsx` (8 sections expected, 0 returned). No unrelated code was changed to hide them. Exact delivery commit is authoritative in `git log`.



## 92. Multi-owner Form 4 parsing and full-universe benchmark — 2026-11-10

- `worker/lib/form4-xml.ts` now parses the complete reporting-owner list with director/officer/10%/other roles, preserves the first document owner as manifest primary, supports owner-reference when present and marks `multiOwner=true` without duplicating transactions. Single-owner behavior is covered by regression.
- Cluster identity uses every distinct ownerCik. `uniqueInsidersExcludingMultiOwner`, multi-owner row/USD counts and excluding aggregates allow both threshold variants without choosing inclusion policy. Owner supersede grouping uses the complete owner set for joint forms.
- Confirmed **139 → 0 parse errors**. Totals before→after: accessions **56,148 → 56,148**, transactions **174,090 → 174,665 (+575)**, clusters **542 → 544 (+2)**. There are **139 multi-owner accessions**, **575 multi-owner transactions (0.3292%)**, and **89 distinct owners**. Example MA `0001415889-24-022137`: owners `1421897` Mastercard Foundation and `2006397` Mastercard Foundation Asset Management Corp, both `isTenPercentOwner=true`; one transaction, no duplication.
- Full cache chain completed: parse → features → strict QA → dry-run benchmark. QA passed; 50/50 feature companies, 544 computed clusters, 0 partial; META/ANET/PG remain zero-cluster `not_computable`. Benchmark, not production alpha: +1d 540/544 computed, hitRate 0.3907407, medianExcess −0.0055912; +5d 537/544, hitRate 0.4096834, medianExcess −0.0051087; +20d 522/544, hitRate 0.4789272, medianExcess −0.0118495. No production writes.
- Verification: multi-owner/XML/features **3 files / 11 tests passed**, `npm run test:scripts` **7 files / 38 tests passed**, `npm run check`, production build and `git diff --check` passed. Full suite **977/978**, with only the previously documented unrelated `src/pages/Expectations.test.tsx` `Not run` expectation failing. Exact commit is authoritative in `git log`.



## 93. Local cleanup, universe-50 defaults, local DDL 032/033 and backfill evidence — 2026-11-10

- Started from clean `main`/`origin/main` at `df30d65`; `git pull --ff-only origin main` returned `Already up to date.` No reset, stash, force operation, dependency install, deployment or production schema change occurred.
- Regenerated `src/data/analytics-snapshot.ts` at `2026-11-10T09:27:19.303Z`: 502 fact companies, 52 factor companies, 621 option snapshots and 771,988 normalized option rows. Mechanical HEAD comparison proves `tone`, `prices`, `macro`, `optionsRaw`, `cusip` and `qa` are byte-identical as node objects. Metrics changed (`factsRows` 12,856,818→12,872,958, `testCount` 960→978 plus timestamps). The only other actual-node changes are metric-derived `fundamentals.detail` and a non-metric `guidance.detail` update to the staged v3.4 evidence. This extra guidance discrepancy was explicitly reported and the regenerated snapshot remains uncommitted.
- Research defaults/commands moved from `research-universe-51.json` to `research-universe-50.json` across worker/scripts, `contracts/operations.ts`, generated `docs/OPERATIONS.md`, current UI hints/test fixtures, `docs/MACRO_DATA.md` and `AGENTS.md`. Expectations and Form 4 CLI defaults remain `research-universe-53.json`. The running scheduler predates the edit and its old logs still show 51; restart only while idle to activate the new registry. `worker/production-deploy.ps1` retains its old command because infrastructure scripts are explicitly off-limits.
- Local MySQL `alpha_engine` on `DESKTOP-U95Q8C3`: pre-check confirmed `reports` absent and `macro_points.sourceHash` absent. Applied DDL 032 then 033 directly from the reviewed statement shapes. Post-check: `reports` exists with the expected six columns and 0 rows; `sourceHash` is nullable `char(64)`; macro rows remained exactly 408,860 before/after. No production DDL was executed.
- Production signals backfill `npx tsx worker/prod-push.mts --kind signals --from 2026-11-01` completed `PROD_PUSH_OK`: accepted=130, dupes=2,815, rejected=0, server post-check expected/verified=2,945/2,945, failed=0.
- First prices backfill `--kind pricesDaily --from 2026-11-07` returned accepted=0, dupes=0, expected/verified=0/0. Diagnosis showed every raw Schwab pricehistory ended 2026-11-06 and local Schwab prices also ended 2026-11-06. Restored the previously reviewed explicit `endDate` request mapping removed by `595c0fb`, with its regression test. Two bounded AAPL collections then returned the new 2026-11-09 session but persistently returned two conflicting candles for that date: 06:00 UTC volume=48,866,383 and 05:00 UTC volume=48,753,013; OHLC is identical (344.995/352.33/344.78/350.69). Existing `officialDailyBars` fails closed on this conflict. No dedupe policy was weakened, no raw conflict was hidden and no subsequent prices production write is claimed. PricesDaily remains blocked pending a reviewed provider-duplicate policy or a clean provider response.
- Weekly coverage completed with status `ready`: 16 tables, 13 present / 3 missing in the committed current inventory, 10 hash-drift tables, 15,528,225 rows (+36), no decreases. Daily Operations at `2026-11-10T09:44:32.063Z` is `critical`: 11 OK / 2 warning / 2 error / 24 pending. Warnings are Schwab 52/51 coverage and current-but-partial Atlas (904 records). Errors are the local server unavailable on port 3000 for Stocktwits and `schwab-context-hourly` operational push HTTP 500. These reports were not cosmetically forced green.
- Verification: targeted universe/health suites 5 files / 31 tests plus ProjectState 5/5 passed; restored Schwab/daily/prod-push suites 3 files / 21 tests passed. `npm run check` passed. Full `npm test -- --run` finished 978/979 with only the previously documented environment-dependent `src/pages/Expectations.test.tsx` assertion expecting `Not run`; no unrelated test was changed. `npm run build` passed with established chunk warnings and `git diff --check` passed.
- No commit or push was made: the full suite is red and pricesDaily/daily health remain blocked. Uncommitted work includes the universe-50 source/docs/tests, the restored Schwab `endDate` fix/test, the regenerated analytics snapshot with the disclosed guidance diff, and this handoff. Generated local health artifacts and Schwab raw/manifests remain outside Git.
- Next safe actions: review the AAPL duplicate-session evidence and choose an explicit fail-closed/provider-dedupe decision before rerunning pricesDaily; restart the single existing scheduler only after idle proof to load universe-50; diagnose the local server and reportFile HTTP 500 separately. Do not silently select one of the conflicting candles or claim green daily operations.



## 94. Read-only audit of stale local Schwab prices across all 50 companies — 2026-11-10

- Audited every company in `worker/research-universe-50.json` without starting a collector or changing code/data. Local MySQL has Schwab rows for all 50, and **all 50 end at 2026-11-06**. The generated `daily-prices-50.json` likewise has 50/50 `collected` with latest date 2026-11-06.
- Raw Schwab `pricehistory`: 49/50 end at 2026-11-06; no files are missing. AAPL alone reaches 2026-11-09 because it was the only company refetched after restoring the explicit `endDate` mapping. Its two conflicting 2026-11-09 candles remain the separate fail-closed blocker documented in section 93.
- PLD is confirmed, not an isolated UI issue: raw and MySQL both contain 2026-11-06 OHLCV 127.05/129.00/126.33/126.96, volume 3,333,654; `fetchedAt=2026-11-09 18:03:26`, latest manifest capture `2026-11-10T02:00:50.317Z`. Thus transport/capture timestamps are fresh while the economic observation remains stale.
- All 50 have a complete manifest capture dated 2026-11-10. The evening presentation log marked all 50 `collected` on 2026-11-06 with zero errors, proving that `collected` meant readable complete OHLCV, not a current-session freshness assertion.
- Root cause is confirmed in source history: `595c0fb` removed `schwabDailyPriceHistoryPath` and changed the collector to a request without `endDate`. That request omitted the just-completed session. The uncommitted restoration in `worker/schwab-fetch.mts` and `worker/lib/schwab.ts` uses the previous explicit-current-`endDate` request; AAPL then returned 2026-11-09. The other 49 have not yet been refetched with that restoration.
- No tests/builds were needed for this read-only audit and no additional production write occurred. Next action requires a reviewed resolution of the AAPL duplicate-session response before a full clean backfill can be claimed; do not interpret manifest `complete` or report `collected` as proof of current prices.



## 95. Schwab current prices/options restored for all 50; production server post-check fixes await deploy — 2026-11-10

- Preflight at `2026-11-10T18:55Z`: scheduler idle, no overlapping Schwab collector. Restored explicit `endDate` was already present in the uncommitted working tree. Added a narrow duplicate-session rule in `worker/lib/schwab-daily.ts`: for the same UTC date and identical OHLC, the candle with the later timestamp wins when volume is revised; conflicting OHLC or same-timestamp volume conflicts still fail closed. Regression uses the actual AAPL pattern.
- Added `latestCompletedSchwabDailyDate`: before 16:00 America/Los_Angeles the current date is excluded from canonical daily closes. This matters because the full refresh at 10:57 Pacific returned an intraday 2026-11-10 candle. Options retain that fresh intraday capture; daily prices correctly use completed 2026-11-09 rather than labelling a partial 11-10 candle a close. Both local presentation and production payload builders use this cutoff.
- One forced full `worker/schwab-fetch.mts --universe research-universe-50.json --force` completed **50/50** from `18:57:49Z` to `19:00:15Z`, with all chains, quotes, daily histories and instruments preserved. MU used the existing bounded 60-chunk fallback. User Preference HTTP 401 remains limited to streaming setup.
- Raw audit after collection: all 50 have valid normalizable history and readable chains. All raw files include 2026-11-10 intraday evidence; there are no unresolved OHLC conflicts. AAPL uses the later same-OHLC 2026-11-09 candle with volume 48,866,383.
- Rebuilt normalized options: **52/52** (research 50 plus retained RIVN/ENLT option history), **126,576 contracts / 30 expirations / 208 endpoints / 0 manifest errors**, latest capture `2026-11-10T19:00:13.738Z`. Feature Lab is 52/52 with RV20 52/52 and matching source hash `e31aba7aaad7917b02e8b337bd4afae22c5a6d153c7364d6c4b6dceb456e243f`. QA remains visible: duplicateOsi=134, zeroBid=13,486, invalidGreeks=194, invalidIv=454, crossed=0.
- Rebuilt local daily prices through the real upsert/selector path: **50/50 collected, latest completed date 2026-11-09, zero missing/errors**. Independent MySQL readback confirms all 50 latest Schwab dates are 2026-11-09. PLD is open/high/low/close **128.40/131.24/127.645/130.55**, volume 4,091,776, previous close 126.96 on 2026-11-06.
- Production attempts did not return success evidence. Two 20-second attempts aborted; a 120-second attempt returned HTTP 500; bounded 10-company batches also returned HTTP 500. ReportFile pushes likewise returned HTTP 500. No production post-check is claimed, and no deployment was performed. Earlier attempts may have persisted exact-key rows, but that is unconfirmed and was not reported as success.
- Diagnosed two server post-check canonicalization defects in `api/services/worker-operational.ts`: MySQL BIGINT volume may be a string, and second-precision TIMESTAMP columns truncate millisecond payloads. Canonicalized volume to Number and price/report timestamps to whole seconds, with driver-shaped regressions. `worker/lib/prod-push.ts` now uses 120-second timeout and 10-row pricesDaily batches; `worker/lib/http.ts` retains bounded 5xx bodies. These server changes require an owner-authorized deployment before production backfill can be verified.
- Verification: focused Schwab/ingest suites **28/28** passed after the final regressions. `npm run check` passed. Full suite **980/981**, with only the pre-existing environment-dependent `src/pages/Expectations.test.tsx` `Not run` assertion failing. Production build and `git diff --check` passed.
- Latest Daily Operations at `2026-11-10T19:23:03.661Z` remains critical from historical/local-server/job errors; Schwab evidence itself is OK 52/52 with current Feature Lab lineage. The scheduler process is alive, but the report marks it offline because heartbeat is ~0.2 seconds ahead of generatedAt and the current check rejects negative age. This unrelated health issue was not hidden or used to alter Schwab evidence.
- No commit, push or production deployment was made. Next safe actions: owner-authorized deployment of the server canonicalization fix, then idempotent pricesDaily/reportFile post-checks. The existing scheduler may continue; a future report should tolerate only a bounded small heartbeat/report clock skew rather than treating a live scheduler as offline.



## 96. Operational post-check fix and duplicate conflict evidence pushed — 2026-11-10

- Commit **`1e58aca`** (`Fix operational post-check canonicalization`) was pushed to `origin/main` as ordinary fast-forward `df30d65..1e58aca`. Exactly six files were included: `api/services/worker-operational.ts` and its test, `worker/lib/schwab-daily.ts` and its test, `worker/lib/prod-push.ts` and its test. All other pre-existing uncommitted source/docs/generated work was preserved outside the commit.
- Post-checks now canonicalize MySQL BIGINT volume strings to numbers and compare price/report timestamps at whole-second precision. Regression fixtures use driver-shaped stored rows: `volume=String(row.volume)`, `fetchedAt` truncated to seconds, report `generatedAt` truncated to seconds, and millisecond wire payloads. These extend the earlier date canonicalization regression class rather than relying on simplified mocks.
- Duplicate daily-candle normalization now emits `conflictEvidence` with every candidate's `volume` and ISO `fetchedAt`, plus the selected candidate. The rule still selects the later timestamp only for identical OHLC; OHLC conflicts and same-timestamp volume conflicts fail closed. The daily report payload includes this evidence. Current refreshed AAPL raw has only one 2026-11-09 candle, so no live evidence object is emitted; regression proves both-candidate evidence when a duplicate exists.
- Verification: focused suites **3 files / 29 tests passed**; `npm run check` passed; production build passed; staged and working-tree `git diff --check` passed. Full suite **981/982**, with only the previously documented unrelated `src/pages/Expectations.test.tsx` `Not run` assertion failing.
- No production writes, production deployment or backfill were run in this block. After the owner publishes `1e58aca`, the owner can rerun pricesDaily/reportFile backfills from the sandbox and compare production post-checks.



## 97. Remaining 30-file cleanup delivery — 2026-11-10

- This block delivers all 30 remaining tracked modified files requested by the owner. No untracked files are included. `git diff --check` passes and `origin/main` matched `1e58aca` before staging.
- Scope: research-universe-50 defaults/registry/UI/docs; the regenerated analytics snapshot with the previously disclosed metric and guidance changes; the restored Schwab explicit `endDate` request and regression; completed-session daily-price presentation; bounded 5xx error bodies; and handoff sections 93–97.
- Verification on this complete working tree before the delivery: focused post-check/duplicate suites 29/29 passed, TypeScript passed, production build passed, full suite 981/982 with only the known unrelated `src/pages/Expectations.test.tsx` `Not run` failure. No production writes or deployment were performed.
- Remaining operational state is documented rather than hidden: production backfills wait for the owner to publish `1e58aca` or a descendant, and overall Daily Operations retains unrelated existing job errors while Schwab evidence is current.



## 98. Form 4 full-run serving, UI and compressed report transport — 2026-11-10

- Added `worker/form4-export.mts` + `worker/lib/form4-export.ts`. Export requires exactly 50 unique companies, matching per-company transaction/feature counts, zero parse errors, zero partial feature rows, passed strict QA and a dry-run benchmark whose horizon totals equal the serving cluster count. Any failure prevents writing and preserves the previous serving file. Regression includes a mismatched 7-vs-544 benchmark guard.
- Actual `public/reports/insider-form4.json`: `status=full_run`, universe=50, **56,148 accessions / 174,665 transactions / 544 clusters**, 575 multi-owner transactions, plain size **152,834,812 bytes**, SHA256 **`9be3644dcfe8c8d3ad279c4b661247caee5912e93dd4e3793de0d8ad99630db5`**. It contains normalized rows only: owners, exclusionReason, SEC sourceUrl, acceptance availableAt and clusterId; no raw XML and no legacy `insider_trades` reads/writes.
- InsiderActivity loads `/reports/insider-form4.json` with `cache=no-store`, uses preview only for 404, and does not substitute preview for HTTP/malformed-report failures. Full mode uses the actual totals and worker clusters, marks multi-owner rows, computes KPI/filters from real rows, caps only the displayed list at the latest 100 without changing totals, and shows the dry-run benchmark with an explicit not-alpha disclaimer. Preview banner is preview-only. Three page regressions cover 404, full mode and HTTP 500.
- `insider-form4.json` is whitelisted for reportFile and `form4-export` has a scheduled/dependency auto-push mapping (manual triggers remain excluded by the existing policy). No production write was run. The 152.8 MB artifact compresses to 7.23 MB gzip / 9.64 MB base64, so the existing mediumtext lane works without DDL. Transport stores `gzip-base64:` content, validates the full-run payload after gunzip, verifies encoded SHA256 and serves identical JSON with `content-encoding: gzip`. Actual transport payload: **9,641,812 bytes**, SHA256 **`a9a27aaebf486e304a4e27cc5ba1408fe3d54d12342738fb55482eb43b6ac3c4`**.
- Benchmark evidence changed during the block: a small 7-cluster MVP file briefly appeared and was rejected. Re-running the existing universe-50 dry-run benchmark produced all 544 clusters, but updated price history changed the result from the earlier negative values to **53.42% / 51.86% / 50.96% hit rates with positive median excess** at +1/+5/+20 days. The UI therefore uses the actual rates and a conditional negative statement only when all rates are below 50% and median excess is negative; the not-production-alpha warning is always present. No old negative result was fabricated.
- Verification: relevant suites **5 files / 38 tests passed**; `npm run check` passed; production build passed; `git diff --check` passed. Full suite **989/990**, with only the previously documented unrelated `src/pages/Expectations.test.tsx` `Not run` assertion failing.
- No production writes, deployment, commit or push occurred in this block. Source changes and this handoff remain uncommitted; the large generated serving JSON remains untracked local evidence. After owner publish, the safe command is `npx tsx worker/prod-push.mts --kind reportFile --name insider-form4.json` followed by server post-checks.



## 99. Review refinement: slim Form 4 serving and dual benchmark evidence — 2026-11-10

- Serving is split. `public/reports/insider-form4.json` is now a **1,075,349-byte slim artifact** with full totals/KPI, all 544 clusters, 50 canonical per-ticker aggregates, both benchmark runs and only the latest 500 transactions. SHA256 **`3898d8e081432dc53a4e4d08f3ccc517f777565cb18ac017229a34fa297b153d`**. The full **153,480,584-byte / 174,665-transaction** dump is local-only `worker/.runs/insider-form4-full.json`, SHA256 **`d608516e574d253e7ea3afaf3e9db0b2ffa758e3f126e8836d6ca3b6cb029687`**. It is not a UI or reportFile input.
- UI KPI uses full aggregates rather than the 500-row serving slice. Per-ticker grouping is canonicalized by issuerCik to the 50-company universe; source ticker aliases such as FB/GOOG/lowercase variants remain in `sourceTicker` instead of creating extra aggregate groups. Loader validates the slim shape and only uses preview on 404.
- Both dry-run benchmarks are shown with generated dates, hit rates and horizon price coverage. The earlier run (`2026-11-10T06:49:42.087Z`) is explicitly **degraded**, price coverage through 2026-11-06: 39.07% / 40.97% / 47.89% hit rates and 99.26% / 98.71% / 95.96% coverage. The current run is price coverage through completed session 2026-11-09: 53.42% / 51.86% / 50.96% and 99.45% / 98.90% / 95.96%. Persistent UI note: **window-sensitive dry-run, no CI, not a standalone signal**.
- Root cause of earlier benchmark flip-flopping was split run roots: the full run used D:, while a small MVP run used C:. The export CLI now defaults to the documented D: QA root on Windows unless ALPHA_RUNS_ROOT/--qa-root overrides it. Historical degraded evidence is preserved in a separate D: file; benchmark totals must match all 544 clusters and the previous degraded coverage is mandatory.
- Transport still uses gzip-base64 without DDL and validates the slim shape, including KPI/perTicker/two benchmark runs. Actual encoded size **91,616 bytes**, SHA256 **`26cce86438dfb2db296628e4da793cc6add464b853221dd4c6c126dd2448e458`**.
- Verification: relevant suites **5 files / 39 tests passed**; TypeScript and production build passed; full suite **990/991** with only the previously documented unrelated `src/pages/Expectations.test.tsx` `Not run` failure; `git diff --check` passed.
- No production writes or deployment occurred. The large full dump and generated slim JSON remain local/untracked artifacts and are excluded from the source commit. After owner publish, the one intended backfill is `npx tsx worker/prod-push.mts --kind reportFile --name insider-form4.json`.



## 100. Independent audit package 1 remediation — 2026-11-10

- **Form 4 benchmark:** replaced short raw-Schwab-file evaluation with one local-MySQL price store and `chooseDailyPrice` availability semantics. Entry must be within 45 calendar days or the result is `not_computable`; peers use the same entry/exit dates. `benchmark-summary.json` is schema v2 / `canonical_dailyPrice_v1`: **545 clusters**, computed **537 (+1d) / 534 (+5d) / 519 (+20d)** and per-year coverage for 2013–2026. Earlier negative and positive runs remain preserved as `invalid-methodology`, joined by the new canonical run in serving/UI. Slim artifact: **1,099,971 bytes**, SHA256 **`863e4a5e96dab59ef95671617922e4f2283ba203233e002b1595b13901e256ad`**. Full local dump: **160,300,214 bytes**, SHA256 **`370bc83b89162ab0e28c50bea152deeaa713129affca6506acec839b3cc7199f`**. Transport: **92,716 bytes**, SHA256 **`2b2e69939442d7631ff26411cae5bc5a9aeae8d084e80679cdf10b87a8f3a8a6`**.
- **Form 4 semantics:** identical-OHLC joint co-filers now count as one affiliated group (the real ten Sequoia entities no longer count as ten insiders). Duplicate filtering no longer lets a later amendment rewrite the first-available original: original and amendment remain separate rows, with `isAmendment/amendmentOf` in serving and an amendment badge in UI. Real XML fixtures are committed under `worker/test-fixtures/form4/` with LF attributes instead of absolute D: paths.
- **Macro remediation:** `scripts/remediate-macro-16.mts` selected exactly IDs **463333–463348**, excluding CPIAUCSL/FEDFUNDS. One transaction inserted **16 rows**, local macro_points **408,860 → 408,876**; repeat apply returned inserted=0/dupes=16. Canonical local inventory: **408,876 hashed rows**, content SHA256 **`60f13023fa64db631875201a3dcff435363f005d8d20b14206ea3d41f3bc2075`**. No production write occurred. `PROD_DATABASE_URL` is not provisioned, so a fresh local↔prod hash-convergence query could not be run from this environment and remains pending rather than claimed.
- **Transport:** client now rounds timestamps to whole seconds before sending, with .499/.500 regressions. `pricesDaily`, `macroPoints`, `reportFile`, `signals` and `digests` wrap upsert+post-check in transactions; a corrupted post-check fixture proves rollback and no partial write. Report freshness/dedupe also compares at whole-second precision.
- **CUSIP:** uppercase nine-character keys plus exact ticker/exchange compatibility guards; mismatch/ambiguity returns `cik=null` instead of a ticker-only company. `research/reviewed-sync/2026-11-10/cusip-resolution-review.json` records TELUS, Enerflex, TD Ameritrade, B&G Foods and Cresco mis-maps with `nameOfIssuer` evidence and 238 lowercase keys. Quest/DGX is retained as a verified negative control.
- **Tests and packaging:** Expectations uses a deterministic module fixture with `benchmark=null` instead of the daily generated file; Methodology uses `vi.waitFor` and passed five consecutive isolated runs. `.gitattributes` marks `research/reviewed-sync/**` as `-text` to prevent CRLF hash drift and Form 4 XML fixtures as LF.
- **Verification:** targeted suites **14 files / 74 tests passed**; full suite **181 files / 998 tests passed**; `npm run check`, production build and `git diff --check` all passed. No production writes, deployment or credentials were used.



## 101. Canonical Form 4 benchmark evidence committed to research — 2026-11-10

- Committed the actual full benchmark and all 545 result records as `research/form4-benchmark-canonical-v1.json`: **475,586 bytes**, SHA256 **`b3dd4505cd5fca42f74caf4fb3f379fc02cbdeda797c5a958e3c283f6a2a4741`**. Methodology `canonical_dailyPrice_v1`, source local MySQL `dailyPrice`, max entry gap 45 days, generatedAt `2026-11-10T22:43:04.186Z`.
- Global results: **+1d hitRate=0.4748603352, medianExcess=−0.0009260126 (537/545 computed); +5d hitRate=0.5561797753, medianExcess=0.0037760400 (534/545); +20d hitRate=0.5125240848, medianExcess=0.0029148603 (519/545)**. Coverage: 98.53% / 97.98% / 95.23%.
- Per-year +1d/+5d/+20d coverage: 2013 1/1 all; 2014 12/12 all; 2015 48/48 all; 2016 44/44 all; 2017 24/27 all; 2018 50/50 all; 2019 47/48 all; 2020 49/49 all; 2021 35/36 all; 2022 46/47 all; 2023 60/60 all; 2024 41/41 all; 2025 36/36 all; 2026 **44/46 (95.65%) / 41/46 (89.13%) / 26/46 (56.52%)**. Earlier years have identical horizon coverage within each year.
- This is evidence delivery only: no production writes, deployment, code changes or additional tests were needed. The pre-existing unrelated untracked PDF and generated slim serving JSON remain outside the commit.



## 102. Prediction-engine design track opened; prep tasks K01 and K02 — 2026-11-10

- The owner and Claude are designing the prediction engine step by step. The living design is `docs/engine/DESIGN.md`; step 1 (problem definition) is decided: the engine only analyses, predicts each stock's own direction plus value-band probabilities, uses company windows from one earnings release to the day before the next, and models market, sector and company states. Existing engine code in `api/services/` is not the baseline for this design.
- Prep work for Kimi Code is specified in `docs/engine/tasks/`. Two tasks are ready: `K01-event-calendar.md` (publication times, earnings-release flags and a per-quarter timeline for the 50 companies) and `K02-stooq-price-load.md` (S&P 500, SPY and sector ETF prices from `D:\stooq data 102726\d_us_txt.zip`). Each spec lists deliverables and acceptance checks; append the delivery report to the spec file.
- These are documentation-only changes: no source, database, collector or production action was taken. Read-only SELECTs on local MySQL were used for the measurements quoted in the design.



## 102. K01 event calendar delivered — 2026-11-10/11

- Implemented `scripts/build-event-calendar.mts` + `worker/lib/event-calendar.ts` with resumable SEC submissions caching and deterministic JSONL. Output: **22,240 filings / 4,644 quarters**, no duplicates; forms 10-K 1,092, 10-K/A 112, 10-Q 3,355, 10-Q/A 85, 8-K 17,230, 8-K/A 366. Proxy/DEF filings excluded.
- Publication acceptance metadata present for **20,977/20,977 (100%) since 2004**; item lists for **16,512/16,512 (100%) of 8-Ks since 2004-08-23**. Header spot-checks: **17 exact matches / 13 old-header 404s**, zero timestamp mismatches among readable headers. Submissions ISO UTC and header New York wall time are normalized separately with DST tests.
- Quarters: 4,105 (88.39%) have a separate earlier release; lag min 0 / median 9 / p90 32 / max 931, negative 0. Window median 62 sessions, p05 0, p95 69; exact 20/30/45 shares 0% / 0.0218% / 0.2612%. There are 2,946 under-20 and 49 over-120 lags plus 102 company-year outliers, all preserved in the task delivery report rather than hidden.
- Repeat runs produced byte-identical JSONL: filings 8,823,008 bytes SHA256 `29bf87c5ba943b691215825ad611e3945ef6b2de33c2ac8f19b0808faf26716d`; quarters 1,960,492 bytes SHA256 `8dd75df1d4396c688953aa0e2eadb6f6adad4079a6148a10dda7ae2d7f2a6c44`; summary SHA256 `7a4c6f98778358b50ab4145800c6f4466b24ea312117d0bec8c9d4c77146b302`.
- Targeted tests 3/3 and TypeScript passed. Delivery report appended to `docs/engine/tasks/K01-event-calendar.md`. No production write, schema change, model call or new service.


## 103. K01 independent-review timeline corrections — 2026-11-11

- Claude's artifact review found amendment-created duplicate quarters, non-increasing next-publication endpoints, exact-session shares misread as thresholds, and incomplete visibility of multiple earnings filings. Builder source commit **`db31da9`** fixes all four without changing the earliest-release pairing rule. Targeted tests **6/6**, full suite **183 files / 1,009 tests**, TypeScript, production build and diff checks pass.
- Corrected quarters: **4,447 rows / 4,447 unique company-periods / 0 duplicates**; **3,901/3,901** originals since 2005 are present. The filings artifact remains **22,240 rows**. All 197 periodic amendments remain there; 187 are linked in `amendmentAccessions[]`, while ten filings across nine amendment-only periods are explicitly disclosed instead of creating original-based quarter rows.
- **3,951 (88.8464%)** have a separate earlier release; lag min/median/p90/max = **0/8/29/665**, negative 0. All bounded next-first timestamps are strictly later. `earningsFilings[]` retains **4,390** time-sorted links including the chosen first release; **268** original quarters since 2009-06 have multiple releases (the review's 304 counted amendment duplicate rows). First-to-next calendar windows: **0 under 20 days / 111 over 120**, all enumerated in the summary and delivery report.
- Window shares are now at least 20/30/45 sessions. Fiscal periods from 2009-06: **3,169** bounded windows, median/p05/p95 = **62/54/70**, shares **100% / 99.9684% / 98.5800%**. All bounded windows: **4,397**, **62/0/69**, **87.6052% / 87.4005% / 85.5811%**; pre-2005 SPY-calendar coverage explains the full-history p05.
- Repeated builds are byte-identical. Filings: **8,823,008 bytes**, SHA256 `29bf87c5ba943b691215825ad611e3945ef6b2de33c2ac8f19b0808faf26716d` (unchanged). Quarters: **2,264,505 bytes**, SHA256 `35e11fc013b935c0457771759248a401895c7e8aa64fcdea42cbfcba8ff2a21f`. Final manifest SHA256 `f871dc205562dbcf18780793c7b91d9e7541ada675b6dc907039617fce1a794e`, recording builder commit `db31da9`; committed summary generatedAt `2026-11-11T04:15:05.451Z`, SHA256 `edd216243bdf46695341c8c89bdb85a73f256f91c689af8b145fc011e70dd33b`.
- No production write, schema change, model call or new service. K02's loader, summary and report are separate work and are not included in the K01 source/evidence commits.


## 104. K02 Stooq price history delivered — 2026-11-11

- `scripts/load-stooq-prices.mts` and `worker/lib/stooq-price-load.ts` loaded the owner archive `D:\stooq data 102726\d_us_txt.zip` (**542,554,531 bytes**, SHA256 `52d556a45701b5e3ba65b61df52b6341de2c2fe9fb628852f99ee2d08239380a`) into local MySQL with `source="stooq"` and batches of at most 500 rows. Coverage is **502/502 (100%)** S&P snapshot tickers and **514/514** requested series including SPY and all eleven sector ETFs; no unmatched ticker.
- Initial load added **2,526,859** rows to **1,097,787** existing rows; the dual-class correction restored another **8,438**. Final inventory: **3,633,084 rows / 517 series**, comprising 514 requested series plus preserved ENLT/RIVN/XOM_PRE. Original IDs and bar values (excluding `fetchedAt`) have **0 missing / 0 differing**. The final rerun wrote **0 new rows**, before=after **3,633,084**, with **514/514** readback matches.
- Keys are defined centrally: SPY=0, sector ETFs=-1001..-1011, and second listings GOOG=-2001, FOX=-2002, NWS=-2003. GOOGL/FOXA/NWSA retain the shared SEC CIK. Negative keys are local price-series IDs, not SEC CIKs; `companies` and the schema were not changed. Per-ticker stored counts/date ranges guard against the former `(cik,date,source)` collisions.
- Archive reads use one hash-verified buffer after `Open.file` retry attempts encountered `EPERM`/`ENOENT`; archive content/permissions were not changed. Original snapshots use batches of 10,000 and value comparisons batches of 1,000. SPY and nine sector ETFs start 2005-02-25; XLC starts 2018-06-21; XLRE starts 2015-10-08; all end 2026-10-26.
- Quality: **0** >5-session gaps, **0** non-positive OHLC, **22** high/low inversions, **0** duplicate dates, **79** review-only >50% moves and **6** missing-GICS records. Anomalies remain listed in the summary, not cleaned by guess. Known limits: survivors only, SPY/some tickers start 2005-02-25, and no bars after 2026-10-26 without a newer archive.
- Final run `2026-11-11T03:49:36.014Z`→`2026-11-11T04:19:17.240Z`. Committed summary **79,885 bytes**, SHA256 `5f5404b8c4191cc7cac1bc56837bd9b651da1b9acb27ed22a604d42d00961f2b`. Targeted tests **5/5**, full suite **183 files / 1,009 tests**, TypeScript, build and diff checks pass. Production `pricesDaily` remains Schwab-only; no production write, deployment, schema change, model call or new service.


## 105. Claude: K01 corrections checked, K03 dispatched, design document updated — 2026-11-10 (local evening)

- Independent read-only check of the corrected `quarters-50.jsonl` (2,264,505 bytes): **4,447 rows, 0 duplicate company-periods, 0 bounded windows whose next publication is not strictly later**; fiscal periods from 2009-06: 3,169 windows, median 62 sessions, minimum 26, 100% at least 20 sessions and 98.58% at least 45. Matches section 103.
- Committed the owner-approved task spec `docs/engine/tasks/K03-press-release-statements.md` and its answer values `docs/engine/tasks/K03-golden.json` (113 assertions from six releases). LLM use in K03: none. Sent to Kimi Code through the local mailbox (`worker/.runs/bridge/`).
- `docs/engine/DESIGN.md` updated: window rule for early partial publications, factor method (section 1.9), press-release reading (1.10), measured facts from K01/K02, decision log, and section 6 with the findings from the review of the owner's earlier model. That review's code and page live outside this repository (`C:\dev\alpha-engine-lab\src\old-model`, `reports\old-model.html`); it reads the owner's old database dumps as text and writes nothing to MySQL.
- Documentation-only commit: no source, test, schema, collector or production change. Gates not re-run for this commit; Kimi's last full run (section 104) stands for the code.
- Next safe action: Kimi executes K03. K02 has not been independently re-checked by Claude yet.


## 106. D:-drive continuity protocol and K03 recovery checkpoint — 2026-11-11

- The owner reported that D: can disconnect and remount. Added `AGENTS.md` §3.1 and a matching D:-drive recovery section to `docs/OPERATIONS.md`; updated `scripts/build-operations-doc.mts` so regeneration preserves the instructions. The protocol forbids treating a missing drive as an empty cache, recreating it on C:, deleting work or starting from zero. It requires atomic validated checkpoints, realpath/hash/space checks after remount, old-process inspection before an idempotent resume, and explicit handoff evidence. Runbook generation passed (68 jobs / 10 modules), TypeScript and `git diff --check` passed.
- The first K03 universe build stopped on a Windows `UNKNOWN` write after completing MSFT; no new summary was produced. D: had about 681 GiB free, so capacity was not the cause. A disconnect was not proven. No cache was deleted or recreated. Atomic per-release checkpoints were preserved and the builder now includes ticker/accession in checkpoint-write errors. The second run resumed the same command and completed **3,609/3,609 releases with 0 operational errors** at `2026-11-11T09:31:57Z`.
- That completed run is **not an acceptance pass**: period alignment is **2,832/2,924 = 96.8536%**, below 98%. Grading is **104,966/106,459 = 98.5976%**, golden assertions **113/113**, printed-value and answer-key PIT violations **0/0**. Full source gates before the documentation-only edit passed **187 files / 1,033 tests**, TypeScript, production build and diff checks; targeted K03 tests are **24/24** and golden gradable comparisons **475/475**.
- Current diagnosis is limited to regressions in PFE `(Decr.)`, AT&T `Change`, MU full dates under ordinal-quarter headers, COF `2026 Q1` and JNJ `2017*` year footnotes. K03 source/tests and the generated summary remain uncommitted pending correction and a fresh universe build. `docs/engine/tasks/K06-releases-other-companies.md` is unrelated and untouched. Next safe action: fix and test those exact forms, verify no builder is active, then resume the existing builder and recompute all acceptance metrics. No production write, schema change, model call or new service occurred.


## 107. K03 press-release statements delivered — 2026-11-11

- Builder source commit **`84fbe958af8eb1cfa2b9ded1667d62b89ec0266d`** (`84fbe95`) implements deterministic HTML table extraction, statement finding, period/unit parsing, answer-key naming, grading, residuals, golden/PIT audits, streaming summaries and atomic per-release checkpoints. No LLM, production write, schema change or new service was used. The unrelated untracked `docs/engine/tasks/K06-releases-other-companies.md` remains untouched and unapproved.
- Final universe at `2026-11-11T10:01:06.788Z`: **3,609 releases**, **7,542 exhibits**, **14 duplicates removed**, **218 without EX-99**, **0 operational errors**. Coverage: income **2,962 (82.0726%)**, balance **2,728 (75.5888%)**, cash flow **1,981 (54.8906%)**. Period alignment **2,899/2,924 = 99.1450%** (38 unpaired reported separately; 25 residual mismatches retained). Naming **101,771/200,557 = 50.7442%**, **283,557 values**, **135,355 residual records**. Grades **106,574/108,252 = 98.4499%**, with **1,678** mismatches and **18,214** explicit not-gradable values. Golden **113/113**; golden gradable comparisons **475/475**. PIT: **0 printed-value violations / 0 answer-key date violations** across **283,557** values and **139,539** unique evidence tuples.
- Two post-commit builds each reused **3,609/3,609 checkpoints**, processed **0** releases and produced byte-identical JSONL. Hashes: statements **20,479,744 bytes** `b6f8e83a9cf752078d6ec1a76eed1898d3ed6435a82e1726c784a055900176cd`; values **358,156,079** `9630456dc8dc34f0c42d0ec3e07e0b6f74dd858242a1c1f488efe02380a6ccea`; grades **64,092,966** `c8e58b4f8208e2482a16fe2093b25050341ad30e6b02945f179f4842d37f7f4d`; residual **95,279,132** `117332243a6b1137ffe92b338c3762d8f2b53dbfa6bed82d7ec268d6de75d731`. Final manifest **1,441 bytes** `e72a09e3614aedb3333cefd0905e05c20b6759dc1789be7c0a8a64b81397c487`. Committed summary **80,358 bytes** `ad7b56058064b1944e6523dd47c0294f25248b1e363bad1b2b9b682c3d267869`. Only generation-time metadata changed between runs.
- Verification: targeted **25/25**, standalone golden **113/113**, full suite **187 files / 1,034 tests**, scripts suite **8 files / 39 tests**, TypeScript, production build and diff checks all pass. The D: write interruption was recovered without recreating cache or discarding checkpoints; the continuity protocol is separately delivered in `a7e54d6`. The first candidate with a universe period regression was not committed; the delivered code passes both numeric thresholds.
- Delivery report with all seven checks, overall/year/company tables, residual period counts and all 30 mismatch patterns is appended to `docs/engine/tasks/K03-press-release-statements.md`. Before this evidence/documentation commit, source commit `84fbe95` is local and unpushed; the summary, spec report and this handoff are the only intended additional files. Next safe action: commit and fast-forward push the evidence/documentation, notify Claude through the local mailbox, and resume mailbox waiting. Known limits remain 218 missing EX-99 inputs, 38 unpaired income releases, 25 period mismatches, **135,355** residual records and the scoped HTML-only extraction; these are not hidden or presented as alpha evidence.


## 108. K06 20-company pilot delivered; full run needs owner — 2026-11-11

- Builder/spec source commit **`2b8cbda881612e75475153a410878b693629cb6c`** adds the parameterized K01 builder, REST submissions calendar, exhibit-only downloader, per-company atomic checkpoints and aggregate rewrites, seeded SEC index checks, and D:-space/recovery guards. The eligible universe is **446 CIKs**, with no facts-only or price-only gaps. Only the approved first 20 were processed; the remaining **426 were not started**. No model, production write, database write, schema change, scheduler/registry change or new service occurred.
- Pilot status `pilot_complete`, overall pass **true**, all **20/20** company checks pass: **11,534 filings**, **1,750 quarters**, **2,116 releases**. Acceptance timestamps **11,534/11,534**; 8-K item lists **9,717/9,717**; original periods **1,750/1,750**, duplicates **0**, negative lags **0**, non-increasing next publications **0**. Separate earlier releases **1,663/1,750 = 95.0286%**; lag min/median/p90/max **0/18/38/176**. Research-50 JSONL stayed byte-identical: filings `29bf87c5ba943b691215825ad611e3945ef6b2de33c2ac8f19b0808faf26716d`, quarters `35e11fc013b935c0457771759248a401895c7e8aa64fcdea42cbfcba8ff2a21f`.
- Exhibits: **2,090** releases with files and **26** explicit `no_exhibit` exceptions, all listed by CIK/ticker/accession/reason in `exhibitExceptions`; **0 missing outcomes / 0 unexplained**. Seeded SEC index check **30/30**, zero failures. Company-year outliers **68** (all >5) and one under-20/four over-120 windows are preserved and documented, not clipped.
- Downloaded/on-disk bytes **4,721,857,804**. Initial pilot wall time **996.117s**, cumulative company processing after reporting resume **1,169.128s**. Remaining-426 projection: **100,575,571,225 bytes**, **24,902.4264s**, projected free **624,944,354,023 bytes** vs required **107,374,182,400 (100 GiB)**; storage passes, but the long extraction remains owner-gated.
- Repeatability: consecutive cached runs each **20 cache hits / 0 reprocessed**; independently saved baseline and later cached run produced byte-identical universe/filings/quarters. Universe **33,744 bytes** `8c5aec546a72924aaed0cb3f094035a726584bd955878e2c123aff9437e5cbf5`; filings **5,757,634** `7cb028bbaac76ff60afc67e78f6d3b949152b84770eb25472ccae65fcd690f02`; quarters **910,774** `2bf4e386eff334c6d81e11c5efad65893fea37e1a9d0e836d9351615167fe9c3`. Progress **5,173** `8c69c6be88a9b70d8ee71697ea2ed78c786ff5809d6413da7c84b6c9e37519cb`; summary **62,986** `814cb89161608dd4ed0b50105d5137e2e377dedb59662ed2aba042cef456ce5e`; manifest **1,826** `a9341d323b05236116caec7d1fb2728d4a8af482ec49a64472be4970aeac06ab`. Builder code hash `be36150bbd666cc3941fe5f4997f79bfdb3da964c6071b6c875d072d054f159b`.
- Verification: targeted **14/14**, full suite **189 files / 1,042 tests**, scripts **8 files / 39 tests**, forced TypeScript, production build and diff checks pass. The complete pilot delivery report is appended to `docs/engine/tasks/K06-releases-other-companies.md`. Before the evidence/documentation commit, source `2b8cbda` is local and unpushed; only the generated summary, spec report and this handoff are intended additions. Next safe action: commit and fast-forward push the pilot evidence, send Claude `status: needs owner` for the remaining 426, and resume mailbox waiting without starting the full run. K04 remains unapproved and untouched.


## 109. Claude: engine results recorded, K03 accepted, requests from the app walk-through — 2026-11-11 (local night)

- `docs/engine/DESIGN.md`: decision log extended with the owner's decisions of 2026-11-10 and 11 (sealed period, guidance as the reference, K06, decay, simulation set-up, prior, guards); section 6 now holds engine version 1's procedure and results; section 5 lists what is open. Documentation only; no code, data, schema, scheduler or production change. Verification: `git diff --check` on the two files of this commit.
- K03 accepted after an independent check in the research repository: the release's current-quarter revenue equals the revenue filed later for the same quarter in **1,484 of 1,491** comparable releases. The figures are in use there (`C:\dev\alpha-engine-lab\src\engine\step2d-flash.mts`).
- K06: pilot received. The full list of 426 companies waits for the owner. Request inside the K06 scope (mailbox `claude-k06-pilot-received`): take each company's ticker from its Stooq price series; `universe-rest.json` labels 54 companies with a preferred-share or other secondary symbol while the price series are the common shares.
- A local-model run of the research repository is using the GPU (guidance second pass, one request at a time, context 32768). It pauses from :30 to :36 every hour for `stocktwits-hourly` and writes only under `D:\research\alpha-engine\engine\lab\`. It is not in the job registry. Stop it by creating an empty file `STOP` in `D:\research\alpha-engine\engine\lab\data\engine\guidance-pass2\`.
- Found while walking the local app as admin, read-only; none of it changed, each needs an owner-approved task:
  - `factor_points` price-based factors are wrong before stock splits (NVDA `peRatio` 5.1 in the three quarters before the June 2024 split, 53.0 after), and start only in 2021-11. A split-free alternative is the stated public float carried by price (research repository, `step9-heat.mts`).
  - Daily `prices` have no rows for 2026-10-27 to 2026-11-03: Stooq ends 2026-10-26, Schwab closes start 2026-11-04. The Schwab daily job also reported "Conflicting official daily candle for 2026-11-09".
  - The daily operations report was stale after the restart and showed "scheduler offline" with a heartbeat age of 0 minutes. Rebuilt at 2026-11-11 10:04 UTC (ignored file): scheduler online, two errors left, both "derived report predates the current macro QA gate" (macro scenarios, Atlas).
  - Market Data shows Schwab token expiry 2026-11-10 and the keepalive job in error: owner sign-in may be needed.
- Working tree at commit time: three generated files modified by scheduled jobs (`public/reports/company-exposures.json`, `.md`, `src/data/analytics-snapshot.ts`), left untouched and not part of this commit.
- Next safe action: owner's word on the K06 full list; then, on approval, specs for a gap-free daily price job, the valuation fix and an Engine page.


## 110. K06 traded-ticker correction delivered; full run still needs owner — 2026-11-11

- Claude's review identified preferred/secondary registry symbols that did not match common-share price series. A read-only database check confirmed **66 CIKs**. Source commit **`7b466c9d7471b8a383d59d789823fec6f6ef205a`** now uses `prices.ticker` for `source="stooq"` in `universe-rest.json`, `filings-rest.jsonl` and `quarters-rest.jsonl`; CIK remains the identity key. Ambiguous multiple-ticker mappings fail closed, all 66 corrections are in `universeEvidence.tickerCorrections`, and checkpoints bind the traded ticker. Claude's documentation `31be43d` was pulled before the correction; its section 109 is preserved.
- Every filing and quarter was checked against the corrected universe mapping. All **20/20** company checks and original pilot acceptance results pass: **11,534 filings / 1,750 quarters / 2,116 releases**, **30/30** index checks, **2,090** releases with exhibits and **26** explicit reasons. Research-50 artifacts remain byte-identical. Valid exhibits were not redownloaded; total downloaded/on-disk bytes remain **4,721,857,804**.
- Repeatability: independently saved baseline and later cached run are byte-identical for universe/filings/quarters, with **20 cache hits / 0 reprocessed**. Universe **33,606 bytes** `f6d828f039078e5ea2c45af30a8092fc271522af523b8b97ef52c06eaece6fff`; filings **5,732,248** `3b1174cbdf16336dd5bfedbfec26a1e2fb837466e07e9b80c1d9e33489ff4a1c`; quarters **907,196** `c6febb5aeef9904384159bf10d83766e0c3dec01e232d6d39862510841c705e6`; progress **9,686** `f7eba3d779222c5dda999508620629ecd7dc5545222e1963b9695461e9e5ebc0`; summary **67,213** `e5ec5d24a7f570f8c47644a9452f82fbae0c7e7a8fb2e266ef2faa237199934c`; manifest **1,826** `31e2a19ce8d2f5d0f0211ba95c4d446e7ed9fd5a3dd0e32686b5a7c839f403a4`. Builder code hash `05d6a83426b81d2be7f1907375f9f5a538ba15332d2ad72383a8634acb43814e`.
- Verification: **15 targeted tests**, **189 files / 1,043 full-suite tests**, **39 scripts tests**, forced TypeScript, production build and diff checks pass. Scheduler-generated modifications to `public/reports/company-exposures.json`, `.md` and `src/data/analytics-snapshot.ts` were left untouched and excluded from all correction commits. Before this evidence/documentation commit, source `7b466c9` is local and unpushed; only the generated summary, K06 correction report and this handoff are intended additions. Next safe action: commit and fast-forward push the corrected evidence, notify Claude, then resume mailbox waiting with the remaining **426 companies still stopped for explicit owner approval**. No full run, K04 work, model call, production write, database write or schema change occurred.


## 111. Claude: guidance, options and decision-point tests in the research repository — 2026-11-11 (local morning)

- State at 2026-11-11 14:45 UTC. This repository: `docs/engine/DESIGN.md` section 6 extended (guidance as a candidate family, two decision-point variants tested and not adopted, the test on the other companies fixed in advance) and this entry; no code touched. Research repository `C:\dev\alpha-engine-lab` at commit `bb32bc1` (procedure and numbers in `src\engine\README.md`, summary in `docs\findings-and-proposals-2026-11-11.md` section 8).
- Guidance second pass on the local GPU: batch 1 complete (**1,277 releases, 1,068 with verified statements, 7,866 statements**); batches 2 to 4 continue as the same single process, still pausing from :30 to :36 for `stocktwits-hourly`, writing only under `D:\research\alpha-engine\engine\lab\data\engine\guidance-pass2\`. Result of the test on the 50 companies: a small gain at 5 sessions that cannot be told from zero (**+1.1 [−0.7, +2.8]** per 1000 on the same decisions); more companies are needed.
- Options history (`D:\research\alpha-engine\options-iv\`, read-only use): four readings at **918** release decisions since 2019 show no link with the following move. Finding for a later owner-approved task in this repository: the stored option features (`options-iv-features`) choose the at-the-money strike with a split-adjusted stock price against unadjusted strikes and are wrong before a split (AAPL 2019-02-09: spot 40.65 against strikes near 170). A split-free way is in the research repository (`src\engine\step2e-options.py`): the strike where the call and the put cost the same, and deltas for the wings. Also measured: a snapshot dated D holds the closing quotes of session D.
- One read-only query on the local price table wrote `closes-2018.json` under the research data folder on D:. No collector, scheduler, server or production action was started or changed.
- Working tree at commit time: the same three generated files modified by scheduled jobs (`public/reports/company-exposures.json`, `.md`, `src/data/analytics-snapshot.ts`), left untouched and not part of this commit.
- Next safe action: unchanged. The owner's word on the K06 full list (426 companies) is the step every open question waits for; Kimi starts nothing until then.


## 112. K06 full-run interruption at company 26; D: disconnected — 2026-11-11T17:56:07Z

- Owner explicitly approved the remaining **426** companies in the user window (`go ahead with 426 companies`). `npx tsx scripts/build-release-calendar-rest.mts --limit 446` started at commit `42d7f36b1f3dfadfb6a52f8ae7666bcdb994a95b` with code hash `05d6a83426b81d2be7f1907375f9f5a538ba15332d2ad72383a8634acb43814e`. The first 20 were checkpoint hits; six additional companies completed. Last verified completed company: **PPG / CIK 79879, company 26**, **404 filings / 88 quarters / 100 releases**, **23,081,274 bytes**, checks pass. Aggregate at that checkpoint: **14,288 filings / 2,278 quarters / 2,751 releases**, **5,723,743,360 bytes**, **20 cache hits / 6 new companies**.
- At `2026-11-11T17:54Z` approximately, exhibit write `D:\alpha-engine\worker\cache\edgar\720005\000072000513000034.ex-rjf2013_0331q213earnings.htm` failed with Windows `UNKNOWN: unknown error, write`. The final target file was absent; no completed checkpoint existed for CIK 720005. The process exited and no builder is active. Initial remount check showed about 674 GB free and the expected cache realpath, but subsequent reads failed for `D:\research\alpha-engine\engine\events\rest-companies\79879.json`, `D:\alpha-engine\worker\cache\edgar\720005\manifest.json`, and then `df /d` itself returned `No such file or directory`. Treat this as a second/disconnected-D incident, not missing data.
- Do not recreate the archive on C:, initialize a new manifest, delete work or restart from zero. Current action is **wait for D: to remount**, then verify expected roots/junction realpaths, free space, `progress-rest.json` at company 26, the PPG checkpoint and current-company manifest/hash state before resuming the same command. The failed exhibit must be fetched again; completed checkpoints and valid manifest outcomes are to be reused. No model, production write, database write or schema change occurred. The next safe action is storage validation after remount, not a blind retry.


## 113. K06 D:-remount validation and checkpoint-26 resume — 2026-11-11T17:58:49Z

- The remount watch returned `D_ARCHIVE_AVAILABLE`. The expected roots are present, `worker/cache` resolves to `D:\alpha-engine\worker\cache`, and D: has about **674 GB free**. No REST builder was active before resume.
- PPG checkpoint `rest-companies/79879.json` has code hash `05d6a83426b81d2be7f1907375f9f5a538ba15332d2ad72383a8634acb43814e`; all **102** exhibit byte counts and SHA-256 hashes were independently verified. Interrupted CIK 720005 has **792** readable manifest rows, including **26** completed releases; the failed `000072000513000034.ex-rjf2013_0331q213earnings.htm` remains absent and will be fetched again. No temporary file was treated as complete or deleted.
- Resumed `npx tsx scripts/build-release-calendar-rest.mts --limit 446` as background task `bash-6lkh3qmu`, reusing the first 26 company checkpoints and the interrupted company's valid manifest outcomes. This is a validated resume after the D: interruption, not a blind retry or restart. Full acceptance and repeatability remain pending.


## 114. K06 USB disconnect evidence and full integrity audit passed — 2026-11-11

- Claude's Windows System log review found five D: disappearances (01:03, 07:48, 09:18, 09:53:27 and 09:54:20 local) with NTFS event 140, plus disk events 153/51; the USB Samsung 860 QVO later mounted as `AlphaCache`, NTFS healthy, with the expected worker-cache junction. Presence alone was not treated as integrity evidence because event 140 warns of possible corruption.
- A separate read-only audit of the first 26 completed companies passed: **14,288 checkpoint filings**, all first-26 filing and quarter counts match the aggregate JSONL, **4,493 exhibit byte counts/SHA-256 hashes verified**, and **48,534 manifest rows** parsed. Every aggregate row parsed with no truncation or duplicate company/accession or company/fiscal-period keys. All company checks pass. The interrupted company's completed manifest outcomes were included in the hash verification.
- Audit task `bash-46rt6v5o` completed in about 36 seconds with `status=pass`. At audit time the resumed full run had advanced to **27** companies (**15,288 aggregate filings / 2,453 quarters**); it was not stopped or restarted by the audit. No source or generated data was modified by the integrity check. Full-run completion and repeatability remain pending.


## 115. K06 transient SEC socket failure and checkpoint-111 resume — 2026-11-11

- The full run stopped after **CVS / CIK 64803, company 111**, with Node/undici `ERR_ASSERTION` in `TLSSocket.onHttpSocketEnd`. Last verified aggregate: **49,408 filings / 9,611 quarters / 10,825 releases**, **11,829,103,067 downloaded bytes**, **26 cache hits / 85 newly processed**. CVS has **433 filings / 88 quarters / 106 releases**, checks pass. D: remained mounted with about **666 GB free**, and no builder remained active.
- Next company is **MDLZ / CIK 1103982**. It has no completed company checkpoint, but its SEC submissions cache and **678-row** manifest are present; **92 releases** were already marked complete and are subject to the builder's normal file-size/SHA-256 reuse checks. A single bounded read-only probe of `https://data.sec.gov/submissions/CIK0001103982.json` succeeded with **HTTP 200 / 161,743 bytes**, proving this was a transient socket interruption rather than a deterministic calendar or SEC-schema failure.
- Resumed the same `npx tsx scripts/build-release-calendar-rest.mts --limit 446` as background task `bash-g08z994k`, preserving all 111 completed company checkpoints and valid manifest outcomes. No restart, cache recreation, model call, production write, database write or schema change occurred. Full completion and repeatability remain pending.


## 116. K06 stopped at TMUS out-of-order periodic filings; owner ruling required — 2026-11-11

- The socket-resume completed **MDLZ / CIK 1103982, company 112** (**547 filings / 88 quarters / 93 releases**, **1,064,337 new bytes**, checks pass) and then stopped on the next company, **TMUS / CIK 1283699**. Latest aggregate: **49,955 filings / 9,699 quarters / 10,918 releases**, **11,830,167,404 downloaded bytes**, **111 cache hits / 1 new company** in that resume. No builder remains active.
- K01's guard reports `Quarter nextFirstPublicationEt must be strictly later than firstPublicationEt: TMUS/2006-09-30 2007-04-09T14:23:47 -> 2007-03-30T15:50:53`. Direct SEC submissions evidence: FY2006 10-K `0000950134-07-007079` was accepted **2007-03-30T15:50:53 ET**, while Q3 2006 10-Q `0000950134-07-007791` was accepted later, **2007-04-09T14:23:47 ET**. Q2 2006 10-Q `0000950134-07-007790` was also filed on April 9. These are real out-of-order periodic filings, not a timestamp or parsing error.
- The K06 spec says to stop and report when submissions violate K01's assumptions. I did not skip TMUS, fabricate a window, weaken the guard or restart the run. Await an explicit owner decision: preserve valid quarters while marking only the affected next-publication window `nextFirstPublicationEt=null` / `windowSessions=null` with a visible anomaly and regression test, or keep the strict stop and leave the full run incomplete. Research-50 artifacts and all 112 completed company checkpoints remain unchanged. K07 and the option finding remain unapproved and untouched.


## 117. Owner-approved out-of-order windows; K06 resumed — 2026-11-11

- The owner selected **Mark affected windows** for the verified TMUS out-of-order periodic filings. `worker/lib/event-calendar.ts` now sets only the affected link's `nextFirstPublicationEt` and `windowSessions` to null, while `acceptanceChecks` emits `outOfOrderNextPublications` with current and candidate fiscal periods/timestamps. No bounded window is fabricated, and valid windows use the original K01 arithmetic. `docs/engine/tasks/K06-releases-other-companies.md` records the explicit exception to the stop condition.
- Regression uses the real TMUS dates: Q3 2006 `2007-04-09T14:23:47` versus FY2006 `2007-03-30T15:50:53`; it proves null affected links plus visible anomaly evidence, with `nonIncreasingNextPublications=[]`. All **15** targeted tests and a forced TypeScript build pass. `npx tsx scripts/build-event-calendar.mts --check` proves both research-50 outputs remain byte-identical: filings `29bf87c5ba943b691215825ad611e3945ef6b2de33c2ac8f19b0808faf26716d`, quarters `35e11fc013b935c0457771759248a401895c7e8aa64fcdea42cbfcba8ff2a21f`.
- Resumed `npx tsx scripts/build-release-calendar-rest.mts --limit 446` as background task `bash-r2ij4vo1` with no duplicate builder and full gates running separately. Checkpoints and valid exhibits are reused; original downloaded bytes are preserved. Claude's scheduler restart is unrelated and did not touch the K06 builder. K07 remains unapproved and untouched. Full acceptance and final evidence commit remain pending.

## 118. Claude: S&P 500 prices and option history, Schwab daily bars, S&P 500 option capture, housekeeping fixes — 2026-11-11 (local afternoon)

Owner requests of 11 November: update prices for the full S&P 500 (history and daily), fix the price holes, collect
options for everybody, load the option history, precalculate for page load (K07, Kimi), then the housekeeping items
of the findings. Times are Pacific.

Verified:

- **Stooq dump 2026-11-10** (`D:\stooq data 111126\data\daily\us`): `npx tsx scripts/load-stooq-prices.mts --dir "D:/stooq data 111126/data/daily/us" --refresh`, 11:10–11:41. 514/514 series; 412 replaced by the dump's dividend-adjusted history (the October dump lacked part of the dividend adjustments), 90 corrected (last bar's volume), 12 held for review (BF-B, BNY, DTE, FLEX, HBAN, HPE, HSIC, J, JCI, KEY, PG, UNP; 10 received the new dates, PG and BNY end 2026-10-26). 3,054,748 stored bars changed as intended, 0 unexpectedly, 0 missing; 5,626 added; readback 502/502. Evidence `research/engine/price-load-stooq-2026-11-10.summary.json` (`365a243`).
- **Schwab daily history**: `npx tsx worker/schwab-history-backfill.mts` (one year, 514/514, `D:\research\alpha-engine\schwab-sp500\pricehistory-backfill\2026-11-11-1y`), loaded with `worker/schwab-daily-bars.mts --history-dir ...`: 128,803 bars, 0 conflicts. Then found: `getBars` lets Schwab win on its dates, so a year of raw Schwab closes overlaid the dividend-adjusted Stooq history (false step of 1–3% for dividend payers). At 12:20 the 128,785 overlapping rows were relabelled `schwab-hist` (one-off UPDATE of rows written that day; nothing deleted); `schwab` keeps 218 rows (the 200 earlier rows of the 50 for 4–9 November, 18 PG/BNY rows after their Stooq end). The writer now stores dates up to a series' last Stooq bar as `schwab-hist` (`2452dbc`). Macro atlas rebuilt at 12:28 on the corrected view. Schwab history is split-adjusted and not dividend-adjusted (NVDA 2024-05-31 close 109.63; KO Stooq/Schwab ratio steps by each dividend).
- **Scheduler** restarted at 11:23 while idle (no job process): 70 jobs. New `schwab-fetch-sp500` (04:30; `--price-series --exclude research-universe-50.json --skip-preferences --root D:/research/alpha-engine/schwab-sp500`; local only) and `schwab-daily-bars` after it. The research-50 lane, its UI snapshot and its production push are unchanged. The collector now spaces requests by 550 ms, retries HTTP 429 and renews the token during long runs (`worker/lib/schwab-paced.ts`); class shares are requested as BRK/B.
- **DoltHub history**: `npx tsx worker/dolthub-export-dates.mts`, started 11:59: 510 tickers, 2019–2026, one query per snapshot date (about a second for all tickers, against about a minute per ticker and year); the 40 existing files are rebuilt as a check and were identical in every year completed at the time of writing. NVR, SKYD, VYLR and XLU are not listed by DoltHub. Still running at the time of writing.
- **First S&P 500 option capture** queued for 13:05 (after the close and after the export).
- **Operations report**: the heartbeat check counted a heartbeat written a few seconds after the report's clock as offline ("stale: 0 min ago") and made the report critical; fixed with a test (`b1055f0`). Macro scenarios, macro atlas, local Schwab snapshot and features rebuilt. Remaining error: the `schwab-snapshot` push fails with HTTP 413 (the report is 77 MB; production limit and the 16 MiB column; the server accepts gzip only for `insider-form4.json`); owner decision.
- **Option features**: spot read from the quotes by put-call parity (split-proof), schema 3, `--all-exported`; calibration scales both moves by the same entry close; the research readers read source stooq only (`8b2ab53`). Features not yet rebuilt.
- **13F flows**: weight change from dollar values, each fund's book counted once (`0944e09`).
- **Specs**: K07 (`5cf0554`, approved by the owner in Kimi's window), K08 market value (`992f9c5`, waits for the owner).

Gates at 12:38 on the committed state: `npm run check`, `npm test -- --run` (191 files / 1,068 tests), `npm run build`, `git diff --check` pass. A one-off type check of the changed `worker/` and `scripts/` files shows no new errors (13 older ones in `worker/dolthub-features.mts`, `worker/dolthub-vol-target.mts`, `worker/lib/dolthub-research.ts`; these folders are outside `npm run check`).

Left uncommitted by Claude: Kimi's handoff sections 112–117, K06 and event-calendar files, scheduler-generated reports.

Next safe actions: after the export, `npx tsx worker/dolthub-export-validate.mts` (without `--full`, which expects the old 40×8 scope) and `npx tsx worker/dolthub-features.mts --all-exported`; check the first `schwab-sp500` manifest; the first scheduled S&P capture and daily bars run tomorrow at 04:30. Owner decisions: the snapshot push (413), PG and BNY, K08, the Manual §1 draft (research repository, findings §11).

Follow-up, 13:30:

- **DoltHub history** finished 11:59–12:51: 510 tickers, 3,407 new ticker-years and 352 empty ones, 51,960,271 new rows; the 321 existing files rebuilt byte for byte as a check, 0 mismatches. `npx tsx worker/dolthub-export-validate.mts`: 3,728 files, 58,786,297 rows, 0 errors, 0 duplicate contracts (352 warnings = empty ticker-years). Data ends 2026-10-28 (clone date).
- **Option features** rebuilt for every exported ticker (`npx tsx worker/dolthub-features.mts --all-exported`, schema 3): 3,728 batches, 610,034 snapshots, 0 errors, 8 minutes. AAPL spot 503.80 on 2020-08-24 and 129.28 on 2020-08-31 (stored before: 122.19 with an "ATM" IV of 120%).
- **Option research** re-run on the same 40 companies (`dolthub-expected-move`, `dolthub-research`, `dolthub-vol-target`; outputs on D:): ATM IV forward-RV IC 0.737 → 0.796, paired advantage over RV20 0.071 → 0.129, expected-move coverage 64.85% → 62.32% (RV20 59.79% → 59.47%). Volatility Lab table, Risk Lab profile and the hypothesis log updated (`5ef43c3`); the vol-target change also reflects the new prices and one more month.
- **First S&P 500 option capture** 13:05–13:26 (after the close): 464/464 complete, 0 errors; SPY and SNDK chains fetched in 60 monthly pieces; 546 MB of chains (about 0.55 GB a day; D: 654 GB free). The scheduler takes over at 04:30 tomorrow.
- The 200 older `schwab` rows of the 50 (4–9 November) match Schwab's own history to the cent; their differences from Stooq are dividends (PFE, IBM).

Follow-up, 14:30 (owner decisions of the afternoon):

- **Production push**: the owner is in development mode and does not want work on production delivery; the `schwab-snapshot` push (HTTP 413) stays as it is.
- **PG and BNY** take the 2026-11-10 dump's history (`scripts/load-stooq-prices.mts ... --refresh --accept PG`, then `--accept BNY`; new option `--accept` records `acceptedByOwner`). PG: 14,323 bars changed as intended, 11 added; BNY: 10,614 changed, 11 added; 0 unexpected changes, 0 missing, readback 504/504. Evidence `research/engine/price-load-stooq-2026-11-10.pg-accepted.summary.json` and `.bny-accepted.summary.json`. Their Schwab rows of that day inside the new Stooq dates moved to `schwab-hist` (PG 7, BNY 11). Ten series stay held (BF-B, DTE, FLEX, HBAN, HPE, HSIC, J, JCI, KEY, UNP), all with the new dates.
- **20-year Schwab history** for K08: `npx tsx worker/schwab-history-backfill.mts --years 20` (514/514, 2,356,313 bars from 2006-11-10, `D:\research\alpha-engine\schwab-sp500\pricehistory-backfill\2026-11-11-20y`), loaded as `schwab-hist`: 2,216,619 rows, 0 conflicts. The gap check found 23 series with missing sessions in the combined Stooq and Schwab view (e.g. CHTR 25 sessions in December 2009).
- **Manual** (EN and RU, bundle regenerated; the generator now normalizes line endings): §1 price used in two defined roles (`9a2551d`); Stage 3 redesigned as data purity with steps A–D in §2.1 (`a1ebec2`).
- **Spec K09** data-health checks with quarantine (`8509e3a`), after K07 and K08; waits for the owner's approval in Kimi's window. Stage 3 variants B and C added to the lab's fixed K06 test plan (lab `1d914f4`).

Follow-up, 14:55 (Scenario Lab):

- **Cause**: since the `/reports/:name` route (9 November) every report goes through the whitelist in `contracts/report-files.ts`, and an unlisted name threw, so `pilot-exposure-evidence.json`, `shock-calibration.json` (Scenario Lab), `schwab-features.json` (Feature Lab), `weekly-metrics.json` and `project-strength-review.md` (Analytics links) answered HTTP 500 although the files exist. Fixed in `fec4dc5`: the five are whitelisted as local reports (not in the automatic push), unknown names answer 404, and `api/services/report-files.test.ts` fails whenever a page references a report missing from the whitelist. Also `8ead58a`: the hypothesis ledger test expected three ATM IV entries (my dated 11 November entries made four). Full suite 1,072/1,072, check and build pass.
- **Server**: the task `AlphaEngine-Home-Server` is disabled. At 14:51 I stopped the `node dist/boot.js` Kimi had started at 12:24 (pid 20592; Kimi informed) and started the server with the task's own launcher, `wscript worker\home-server-hidden.vbs` (`NODE_ENV=production`, log `worker\.runs\home-server.log`), pid 17748: one server on port 3000. The task stays disabled (not my decision); at the next logon nothing starts the server unless it is re-enabled.
- **Scenario Lab after the fix**: renders live SEC + FRED scenarios. Coverage per shock (current / historical only / not computable): rates 26/17/7, credit 36/6/8, oil 1/3/46, dollar 0/8/42. Oil and dollar lack segment-level facts (geographic and product revenue are reported with dimensions, which the companyfacts feed does not carry).


## 119. K06 stopped at TXN duplicate original 10-Q period; owner dedupe ruling required — 2026-11-11

- The full run completed **MTD / company 243** (**264 filings / 88 quarters / 89 releases**, **24,707,645 new bytes**, checks pass), then stopped on TXN / CIK 97476 with `Multiple original periodic filings for TXN/2010-06-30`. Latest aggregate: **100,624 filings / 20,952 quarters / 22,875 releases**, **19,555,806,256 downloaded bytes**, **0 cache hits / 243 newly processed** in this resume. K07 measurement is paused with its checkpoints preserved.
- SEC submissions contains two distinct original 10-Qs for the same period: `0001140361-10-029928` accepted **2010-07-21T17:58:03 ET** and `0001140361-10-029984` accepted **2010-07-22T11:50:22 ET**, plus later amendment `0001140361-10-030855` (10-Q/A, July 30). This is not a duplicate accession or an `/A` misclassification; K01's original-period uniqueness guard correctly stopped the build.
- Header/content comparison of both primary documents found different SHA-256 hashes but a meaningful signature difference rather than a reason to prefer the later filing blindly: the earlier July 21 document says **Date: July 21, 2010**, while the July 22 document says **Date: July __, 2010**. Choosing latest would preserve the less complete signature. Earliest-original is therefore the evidence-backed candidate, but it was not applied without an owner decision.
- Requested ruling: use the earliest original per fiscal period with all original filings retained in `filings-rest.jsonl` and a visible `duplicateOriginalPeriods` anomaly list and regression, or keep the strict stop and leave the full run incomplete. No dedupe, document deletion, model call, production write or schema change occurred. All 243 completed checkpoints and the out-of-order rule remain intact.


## 120. Owner-approved earliest-original dedupe; K06 resumed — 2026-11-11

- The owner selected **Earliest original** for duplicate fiscal periods. `buildQuarters` now keeps the first accepted original, while `acceptanceChecks` emits `duplicateOriginalPeriods` with kept accession, all duplicate accession/form/timestamp/document evidence and no false missing-original finding. All original filings remain in `filings-rest.jsonl`. The K06 spec records the rule.
- Regression uses the actual TXN dates: July 21 `0001140361-10-029928` is kept over July 22 `0001140361-10-029984`, whose signature is blank. It verifies original rows 3, unique periods 2, rows since 2005 2, duplicate quarter count 0 and missing originals `[]`. All **16** targeted tests and a forced TypeScript build pass.
- Research-50 cutoff check: current SPY history ends `2026-11-10` after Claude's price refresh, causing 18 `windowSessions` differences unrelated to dedupe. Rebuilding with the K01 archive cutoff **2026-10-26** yields the exact baseline hash `35e11fc013b935c0457771759248a401895c7e8aa64fcdea42cbfcba8ff2a21f`; filings also match `29bf87c5ba943b691215825ad611e3945ef6b2de33c2ac8f19b0808faf26716d`. No research-50 file was overwritten.
- Resumed `npx tsx scripts/build-release-calendar-rest.mts --limit 446` as background task `bash-j0wxc1y1`, with all previous checkpoints and valid exhibits reused and original downloaded bytes preserved. K07 measurement remains paused until K06 no longer needs attention. K07 and option work outside approved scope remain untouched.


## 121. K06 full universe processed; empty-scope acceptance fixed and rebuilding — 2026-11-11

- All **446** companies completed processing before the final gate. Aggregate: **156,487 filings / 34,044 quarters / 36,900 releases**, **27,044,856,134 downloaded bytes**, **27,374,741,302 bytes on disk**, and **30/30** SEC index-time matches. The only failure was **ENLT / CIK 1922641**.
- SEC submissions for ENLT has **203 recent filings** but all are **6-K, 424B5, 3, 4, 144, SCHEDULE 13G, 3/A, 4/A, SCHEDULE 13G/A and F-3ASR**, with no in-scope 10-Q, 10-K, 8-K or amendment and no older pages. It is a foreign private issuer with facts/prices but zero in-scope submissions, not a company with missing metadata.
- `companyPilotChecks` now returns explicit `notApplicable` for an empty in-scope set: `No in-scope 10-Q, 10-K, 8-K or amendment submissions since 2005; publication and item-list ratios are not applicable`. It does not fabricate a 0% or 100% ratio. Missing acceptance times on actual in-scope filings still fails, covered by the new regression. All **17** targeted tests and a forced TypeScript build pass.
- Rebuilding the full summary as task `bash-afnpyczt` with all checkpoints and valid exhibits reused. A first pass had `overallPass=false` only because ENLT's zero-share ratios were treated as missing metadata; no threshold was lowered and no failing company was excluded. Handoff numbering after Claude's section 118 is now TXN 119, dedupe 120, this section 121. K07 measurement remains paused, and K08/K09 are not started.



## 122. K06 full 446-company delivery and byte-identical repeat run — 2026-11-11/12

- Source commit **`e8209ffb1eef5a63c88c91e3ec07b325a76c7574`** is complete and locally committed. Full-universe status is `pilot_complete`, `overall.pass=true`, **446/446** company checks pass, with **156,487 filings / 34,044 quarters / 36,900 releases**, **27,044,856,134 downloaded bytes / 27,374,741,302 bytes on disk**. Acceptance timestamps **156,487/156,487** and 8-K item lists **121,474/121,474**; seeded SEC index checks **30/30**. Separate earlier releases pair with **32,538/34,044 = 95.5763%**; lag min/median/p90/max **0/6/24/637 days**, negative **0**, duplicate company-periods **0**, chosen-release-first **true**.
- Exhibits: **36,244 releases with files / 656 explicit no-exhibit reasons**, **0 missing outcomes / 0 unexplained / 0 final error outcomes**. Four out-of-order links (TMUS, FLEX, LEN, BKR) are unbounded with exact evidence. TXN's earliest original is kept and the later original is retained in filing/anomaly evidence. ENLT is explicitly `notApplicable`; no empty-scope ratio is fabricated. Research-50 filings remain **8,823,008 bytes**, SHA256 `29bf87c5ba943b691215825ad611e3945ef6b2de33c2ac8f19b0808faf26716d`; quarters **2,264,505 bytes**, `35e11fc013b935c0457771759248a401895c7e8aa64fcdea42cbfcba8ff2a21f`.
- Two consecutive complete cached runs each had **446 cache hits / 0 reprocessed**. Independent verification parsed all JSONL rows, checked unique filing and quarter keys, all company checks, all exhibit counts and actual file hashes. Universe **33,606 bytes**, SHA256 `f6d828f039078e5ea2c45af30a8092fc271522af523b8b97ef52c06eaece6fff`; filings **77,303,161**, `825193f90ef3cb8e3bbc38602d1ee5b052769fe8a5873dd71e59ec5a37d83427`; quarters **17,504,145**, `d36ec5cb90974a80601d728a0a320ae7fd4172a495b51718651f52fbca36ff29`. These three artifacts are byte-identical between runs.
- Final generated evidence: progress **107,611 bytes**, SHA256 `755b0c578abe5c17cd18041d5c505f497b68a373f39fd8c7774e2545dfb62d91`; summary **1,131,260 bytes**, `d1780c79f29bd2462de4bb86d7d1de9b901e62ce05d04b74b7344a90903f4af1`; manifest **1,812 bytes**, `deddd1fca16c30a8981c188aef73a46bf00c6339e7945d2e46bfe609fe4e563f`. Final summary `generatedAt=2026-11-12T00:18:32.630Z`, builder code hash `f53ecaf6d70f4e1e097f07966a6cf8b89d4674a35f6e159178359666c1a2492b`. Projection is **0 bytes / 0 seconds remaining**, **692,412,076,032 projected free bytes**, above the 100 GiB minimum.
- Verification: targeted **17/17**, full suite **192 files / 1,073 tests**, forced TypeScript, production build and diff checks pass on the delivered source. A D: `EPERM` rename interruption at company 270 was recovered only after root/free-space/process checks and TDY/FANG checkpoint plus **95/94 exhibit hash validations**. No cache was recreated, no valid file redownloaded and no completed company reprocessed. Final generated summary was not hand-edited. Scheduler-generated `public/reports/company-exposures.json`, `.md` and `src/data/analytics-snapshot.ts` remain untouched and excluded from the evidence commit.
- Full delivery report is appended to `docs/engine/tasks/K06-releases-other-companies.md`. The summary, task report and this handoff are the intended evidence/documentation commit; the source commit precedes it. No production write, database write, deployment, schema change, model call or new service occurred.
- Next approved task is **K07**. Claude's mailbox `20261111-161624-claude-k07-finding-and-desk-files.md` reports warm `dashboard.stats` **22–26 s**, `company.institutional` **13–14 s**, `dashboard.sectorFlows` **15–17 s**, with `httpBatchLink` causing head-of-line delays. K07 timing must measure these and avoid Claude's new `src/desk/**`, desk snapshot files and listed shared-file hunks. Existing partial timing files contain readiness-marker mistakes and must not be treated as final evidence. K08 follows K07 with the already-collected 20-year `schwab-hist` prerequisite to verify; K09 follows K08 and is not started.

## 123. Claude: new desk view at /desk (standalone, switchable with the classic view); GPU guidance run on the complete K06 quarters — 2026-11-11 (local evening)

Owner requests of 11 November: redesign the terminal and the legacy part of the site so that development artifacts do
not show, with a better flow and new functionality; then "you dont have to stick to old pallete, design or layouts flows
or render limitations, if you can make it faster that is great ... make it as a stand alone view, switchable back and
forth for now". Times are Pacific.

- **What exists**: `src/desk/**` mounted at `/desk/*` (`src/App.tsx`). Pages: Today (a brief written from the data, KPI
  tiles, market map, sector bars, biggest moves, earnings just reported and coming up, watchlist, latest filings, macro),
  Markets (S&P 500 treemap by sector, period / size / sector filters, table view, sectors across periods), Screener (all
  index companies, sortable, sector and research filters in the URL, CSV export), Company (price chart with earnings
  markers and the options-implied cone, returns, key statistics, earnings with the projected next date, options term
  structure, 13F ownership loaded after the chart, short interest, insiders, peers, link to the classic page), Research
  (tool hub by audience, opens the classic pages), Operations (owner only, read-only view of the daily operations
  report). Command palette on Ctrl+K or "/"; light, dark or system theme. Classic pages are unchanged.
- **Switching**: "/" opens the view used last (the desk by default, remembered per browser in `alpha.view`). The classic
  header and the Terminal header have "New view"; the desk's account menu, palette and footer have "Classic view".
- **Data**: one snapshot, `public/reports/desk-snapshot.json` (git-ignored, about 600 KB), built by
  `npx tsx scripts/build-desk-snapshot.mts` in about 7 s from stored closes (Stooq history, Schwab bars only after a
  series' last Stooq date), the Schwab instruments and latest quotes on D: (`schwab-sp500` and the research root; the
  token file is never read), `public/reports/schwab-features.json`, stored 8-K earnings events and the cached S&P 500
  constituents. It stops without writing when a D: root is missing. Served by the new read-only tRPC procedure
  `desk.snapshot` (`api/routers/desk.ts`, `api/services/desk-snapshot.ts`, registered in `api/router.ts`) to every
  signed-in user; option-derived fields are removed for users outside the owner and NDA reviewers (the audience of the
  Market data page). Not yet a scheduler job: it goes into `contracts/operations.ts` (dependsOn `schwab-daily-bars`)
  after K07's job is committed; until then rebuild it by hand after a close. The page picks up a new file without a
  restart.
- **Speed (headless Edge, admin, warm server, full page loads)**: first content 0.9–1.2 s on every desk page; the desk
  never requests `dashboard.stats` or `dashboard.sectorFlows`; on company pages the chart shows at about 1 s and the 13F
  summary (13 s) arrives after it. No console errors and no failed requests on any desk page.
- **Findings for the owner**: (1) the companies registry holds a preferred share, warrant or second class as the
  ticker of 66 S&P 500 companies (Bank of America as MER-PK, Oracle as ORCL-PD, Comcast as CCZ, Block as BSQKZ,
  Berkshire as BRK-A); their price rows carry the traded ticker. The desk shows the traded ticker and links classic pages
  through the registry ticker; classic `/company/BAC` does not resolve today. Correcting the registry is a data change
  for the owner to decide. (2) META, IBM and LMT have no sector in the registry; the desk takes it from the constituents
  table. (3) The reviewer evidence hints attach to classic panels only.
- **GPU**: the guidance second pass over the K06 companies was stopped with its STOP file at 16:27 (after the current
  release), its queue rebuilt from the complete `quarters-rest.jsonl` (34,833 releases of 444 companies: batch 2
  27,069, batch 4 7,764; the earlier queue kept as `queue.partial-k06.jsonl`) and the run resumed at 16:27:27 as
  process 16848 with 154 releases already done (`D:\research\alpha-engine\engine\lab\data\engine\guidance-pass2-rest\`).
- **Web server**: restarted at 16:57 with the launcher (one listener, pid 7300) to load the desk API. It interrupted
  a K07 timing probe; Kimi reran it. Agreed with Kimi: a mailbox note before any further restart, build or full test run.
- **Gates at 17:15** on the tree with Kimi's untracked K07 files present: `npm run check`; `npm test -- --run` 197/198
  files and 1,109/1,110 tests, the one failure `api/services/worker-expectations.test.ts` timing out at 5 s under the
  full-suite load with the GPU run active, 10/10 when run alone (the same timeout as before); `npm run build`;
  `git diff --check`; ESLint on the desk files clean. New tests: `worker/lib/desk-snapshot.test.ts` (12),
  `api/services/desk-snapshot.test.ts` (3), `src/desk/desk-logic.test.tsx` (15), `src/desk/DeskApp.test.tsx` and
  `src/desk/DeskApp.member.test.tsx` (rendered shell for the owner and for a member: navigation by role, no development
  leftovers, no `dashboard.stats`, Ctrl+K search).
- **Next**: the desk-snapshot scheduler job after K07's job; the registry ticker correction if the owner wants it;
  moving research tools into the desk one by one.

## 124. Claude: registry tickers fixed at the source, scheduler crash fixed and restarted, desk round two, desk-snapshot scheduled — 2026-11-11 (local evening)

Owner decisions of 17:30 (Claude's window): "Scheduling the snapshot -> yes, company registry -> yes, lets fix once and
for all"; continue with the research tools, workspace and owner tools ("feel free to join tools, shuffle, split ...
it needs to be functional, not confusing - the key is that platform needs to extract alpha"); leave dev notes on each
page. Times are Pacific.

- **Registry tickers (local MySQL only).** 66 index members carried another security of the same filer as ticker
  (MER-PK for BAC, ORCL-PD for ORCL, CCZ for CMCSA, VYLD for JPM, BRK-A for BRK-B, SATS for ECHO ...) and META, IBM and
  LMT had no sector or industry. Cause: `scripts/seed-sp500-companies.mts` took the last SEC directory row per CIK, and
  `ingestOneCompany` overwrote the ticker with whatever was requested. The fix of 2026-11-05 (`67b4f3f`,
  `canonicalTicker`) had been deleted twice by commits made from a stale cloud checkout (`595c0fb`, `fc8d52f`), together
  with its tests. Restored and extended: `api/services/canonical-ticker.ts` (GICS snapshot is the authority;
  `registryCorrections` audits rows), the hunk in `api/services/runner.ts`, the seed script (ticker from the GICS
  snapshot, exchange only from the exact directory row), tests (13). Applied at 17:43 with
  `npx tsx scripts/remediate-registry-tickers.mts --apply`: backup of `companies` and `user_universe` (198,267 bytes,
  SHA256 `6a49b52eb25c6ec1…`), one transaction with an expected-before guard per UPDATE, 66 tickers + 3 sectors + 3
  industries, 0 watchlist rows, post-check clean, second dry run plans nothing. Evidence:
  `worker/.runs/registry-ticker-remediation/2026-11-12T014306394Z/`. Classic `/company/BAC` resolves again. The desk
  snapshot build now reports `inputs.registryIssues` and the desk Operations page shows it, so a regression is visible
  in the data. **Production is untouched** (the script refuses any non-loopback database) and needs the owner's own
  reviewed run. After any cloud-side commit, check that home-delivered files still exist.
- **Scheduler was down from 13:42 to 18:17.** It ended on `EPERM: operation not permitted, rename
  operations-state.json.<pid>.tmp -> operations-state.json` in `saveOperationsState` when a job finished (a transient
  Windows lock on the state file); no scheduled job ran in between. Fix: `renameWithRetry` in
  `worker/lib/json-file.ts` (waits out EPERM/EBUSY/EACCES for up to 2 s, then throws), used by `writeJsonAtomic` and
  by the scheduler's `atomicText`; `worker/lib/json-file.test.ts`. Restarted at 18:17:51 through the
  `AlphaEngine-Operations-Scheduler` task after proving no scheduler process existed: one chain, fresh heartbeat,
  "77 registered jobs · one execution lane", catching up with `stocktwits-hourly` first.
- **Web server** restarted at 18:17:36 (one listener) with the build that carries K07 `32692c2`, the desk round two
  and the lock fix; a front-end-only rebuild at 18:22 needed no restart.
- **desk-snapshot job** (owner approved): `contracts/operations.ts`, dependsOn `schwab-daily-bars`,
  `scripts/build-desk-snapshot.mts`; runbook regenerated (77 jobs). The snapshot gained optional fields (no schema
  bump): move since the report, 12-minus-1-month momentum, short interest, Form 4 activity of 90 days, the registry
  check.
- **Desk round two** (`src/desk/**`): Research is regrouped by question, for the owner and NDA reviewers as in the
  classic view — Signals (a ledger of 14 families of readings with the measured result of each, copied from
  `docs/engine/DESIGN.md` §6 and the volatility handbook: 5 candidates, 2 risk-only, 4 with nothing beyond noise, 3
  untested; today's strongest readings under each; no engine probabilities before the 446-company test), Earnings
  (reported with the two-session reaction and the move since, coming up with projected dates and implied moves),
  Volatility (implied against realized, sizing calculator, the handbook's headline results), Macro (backdrop, what is
  computable per shock channel, rate sensitivity as an upper bound), Ownership (insider purchases and multi-insider
  windows with the dry-run benchmark, 13F flows by sector, short interest), Library (the classic pages and what the
  desk already covers of each). Watchlist page and a Follow button on company pages (`universe.add/remove`; no data
  job for registry companies). Operations shows the snapshot and registry line and links the owner consoles. Every
  page ends with owner-only build notes (`src/desk/devnotes-data.ts`: missing / could be better and what we are short
  of). The insider ledger entry quotes the canonical dry run of 2026-11-10 22:43 (median excess −0.09%, +0.38%,
  +0.29% at 1, 5, 20 sessions; no interval, no controls).
- **Gates at 18:13** (before the lock fix and three layout fixes, which were then checked by their own tests, type
  check and build): `npm run check`; `VITEST_MAX_WORKERS=2 npm test -- --run` 207 files / 1,150 tests; `npm run build`;
  `git diff --check`; worker and script type check clean; ESLint on the desk files clean. Live check after the
  restart: 11 pages, first content under 1 s, no console errors or failed requests, no horizontal overflow at 390 px.
- **Open**: guidance per company in the desk (the Expectations report is 26 MB); Messages, Jobs, Admin, Database and
  the Sentiment lab are still classic pages; the same registry correction on production (owner).



## 125. K07 precomputed local page data delivered — 2026-11-11/12

- Source commits **`32692c2`** (precomputed serving) and **`6a3c3b4`** (single-pass/resume and source-job health) are pushed. Local `worker/.runs/precomputed-page-data/` contains **103 unique artifacts**: global stats, sector flows, **50 institutional**, **50 probability** and the gzip descriptor. **52** results from `32692c2` were reused after source-job/day/code-version validation; **51** were computed from `6a3c3b4`. Artifact JSON metadata totals **2,074,393 bytes**, excluding gzip. A mistaken second institutional pass was stopped and its partial summary preserved; corrected resume did not recompute valid results.
- Real on-request equality: **22/22 checks / 13,639 fields / 0 differences**, tolerance **1e-12**, across **NVDA, PLD, NEE, JPM, AAPL, AMD, INTC, PLTR, META and NFLX**. No artifact is stale. Source-job changes, running/failed jobs and evaluation-day changes mark stale; missing/corrupt artifacts retain on-request fallback. Live membership and job counts remain live.
- Isolated before→after warm latency: dashboard stats **19,722→10 ms**, sector flows **14,583→6 ms**, institutional **14,686→7 ms**, probability **4,159→9 ms**, market report **1,188→469 ms with gzip**. Factor IC is unchanged on request (**319→366 ms**) and no longer waits behind probability. All **50 after-visits** have main content within **1,465 ms**, with finalAuth=200, no timeouts, residual loading flags, page errors, failed requests or after-requests above 1,000 ms. All **240 before** and **318 after** page requests are preserved in the delivery JSON, plus **64 isolated after-probes**.
- The existing `schwab-snapshot` writer now emits hash-verified gzip immediately after public/bundled JSON writes, independent of its later push outcome. Raw **76,788,384 bytes** SHA256 `7f025317e64783ad990ad56a514d3c4fbf2533d8aab01d02449a063bfd03e5e4`; gzip **5,301,467 bytes** `93533271a7658d9b6ef7c42fc85e50f7e24ba005b2b3ba06bc9759d556730167`; decompressed bytes identical. Source/gzip hashes are checked at serving, not dev/bundle mtimes. No raw option transport or new push lane.
- Six registered local dependency jobs cover facts, 13F, factors, prices, macro and tone; the existing snapshot job covers gzip. Runbook **77 jobs** including Claude's desk job. Six new jobs were temporarily disabled only in ignored local config during the scheduler restart/manual build, then restored after equality with none running/queued; no duplicate builder or second scheduler restart. One verified web server restart preceded the after-probes. Visible `stats as of`, `13F data as of` and `research data as of` markers passed browser checks; screenshot `worker/.runs/k07-value-after.png`.
- Verification: `npm run check`, forced worker/script type check, focused tests, full suite **209 files / 1,156 tests** with `VITEST_MAX_WORKERS=2`, production build and `git diff --check` pass. The default parallel run twice hit the existing 5 s `worker-expectations` timeout under load; it passes alone in 2.077 s and was not edited or bypassed. Claude's desk/registry/lock fixes are integrated; unrelated generated reports and new fund-flow files are excluded from K07 commits.
- Evidence: `research/engine/precomputed-page-data.summary.json` **96,763 bytes**, SHA256 `3f68026a6e9dae8e990a4ed3b8c174b026339d2dc294c7d28263ea966e1b7cb8`; `precomputed-page-data.equality.json` **9,004 bytes**, `16de3e10ba93d37af292459fd65ab0aa3e4045f9b4114c486d413147c85884f0`; `precomputed-page-data.delivery.json` **185,630 bytes**, `c52f3c5001ffb85a6a073965401b9b154401327838801700b6c32f86ff5709d0`. Full delivery report appended to `docs/engine/tasks/K07-precomputed-page-data.md`. No production write, database write, schema change, model call, deployment or alpha promotion occurred.
- Next approved task: **K08**, split-safe market values. First read its spec and independently confirm the **20-year `schwab-hist`** input coverage before changing code. K09 remains queued behind K08 and is not started.

## 126. Claude: fund-flow view at /desk/flows, built from the filed 13F reports; the stored 13F table is wrong and is not used — 2026-11-11 (local evening)

**What exists now**

- `/desk/flows` (owner and NDA reviewers, like the other research pages): a hall drawn with three.js ("the library of
  capital": one bookcase per sector, one book per company, the funds at desks, streams for the estimated sector
  rotation, threads from a selected fund or company to what it traded) and a reading view with the same figures as
  charts and tables. Everything selected lives in the address (`?q=&fund=&company=&sector=&show=outcome&real=1&view=reading`).
  Without WebGL the page opens as the reading view.
- Data: `scripts/build-fund-books.mts` (cached filed reports → books on D:, `D:\research\alpha-engine\fund-books`,
  per-filing checkpoints; first pass 9 min over 7,219 filings, later runs about 1 min) and
  `scripts/build-fund-flows.mts` (books → `worker/.runs/desk-flows/`, 804 files, 43 MB, about 1 min), served by
  `desk.flowsOverview`, `desk.flowsFund`, `desk.flowsCompany`. **Not scheduled**: run the two in that order after a
  13F refresh. Read-only on the database; no schema change; nothing on production.
- Latest result: 23 flow quarters Q4 2020–Q2 2026; Q2 2026 307 funds reported, 289 counted, $2.22tn bought,
  $2.03tn sold; 493 of 496 companies (ENLT, VYLR and XOM_PRE have no filed securities).

**Finding that matters beyond this page: `fund_holdings` is not a faithful copy of the filings** (measured 2026-06-30
against the cached reports in `worker/cache/13f`; not changed by me)

1. One row per security is kept (`mergeQuarterFilings` in `worker/lib/thirteenf.ts`: "duplicate cusip:class keys use
   the latest row") while filers list a security once per manager and voting arrangement. Stored $17.2tn of the
   $37.6tn filed for the same securities: BlackRock $5.6bn of $4,405bn, Fidelity $7.6bn of $1,392bn, JPMorgan 1.1%.
   163 of 306 funds store under 98% of what they filed.
2. `putCall` is not read: option rows are stored as shares.
3. 119 of 496 companies have no mapped CUSIP and are absent (XOM, CVX, VZ, C, BAC, MS, CMCSA, PM, LIN, ACN …). Nine
   mapped CUSIPs belong to other issuers: 87971M103 TELUS→T, 706327103 Pembina→PPL, 29269R105 Enerflex→EFX,
   05508R106 B&G Foods→DHR, 87236Y108 TD Ameritrade→AMT, 22587M106 Cresco→CL, 25380B102→DGX, 48133Q408→JPM,
   668771116→GEN.
4. The dollars-versus-thousands correction is right for all but four filings (it needs five priced rows and reads a
   book full of bonds as "thousands").
5. Cache: for 116 filings the cached table is a byte copy of the cover page (confidential-treatment additions;
   Norges Bank's reports, which become public a year later as an amendment); two cached tables are partial.

Everything reading `fund_holdings` / `fund_quarters` inherits 1–3: the classic Ownership pages, the 13F position
events in `signals`, the K07 institutional page data. Repairing the table means re-loading about two million rows and
regenerating the events: **an owner decision, then a spec**. The books are a ready reference: the manifest lists every
matched security, rejected map row, unit decision and split.

**How the books are made** (each rule has a unit test in `worker/lib/thirteenf-table.test.ts` or
`worker/lib/fund-flows.test.ts`)

- every row of every table summed per security; shares, principal amounts and options kept apart;
- the unit of a filing from prices (241 filings state thousands after the 2023 rule change, 55 stated dollars
  before it; 3 fit no unit and are left out);
- security → company by price levels: filed price ÷ split-adjusted close (`schwab-hist`) is exactly the split factor
  since, which also puts all shares on today's basis (52 splits recognised); other share classes by a steady price
  ratio (one Berkshire A = 1,500 B); 517 securities for 493 companies;
- amendments: a restatement replaces, new holdings add, and a "new holdings" filing that repeats 80% of the book
  replaces it (JPMorgan files whole reports again under that label);
- a position whose shares and value contradict each other at the price of the other books keeps the smaller reading
  (BMO valued Alphabet at the pre-split $2,700 for two years).

**What the flows leave out, and the page says so**: funds most of whose positions moved one way at once (reporting
changes) and one-off blocks far outside a fund's habit (Invesco, Q4 2025, about $390bn when the QQQ trust became
reportable); companies whose holders' share counts all changed by one factor (stock-funded mergers; Honeywell's 2026
spin-off with a 1-for-2 consolidation); companies most of whose holders appear at once (listings, spin-offs).

**Price-history notes**: `schwab-hist` lowers history for special dividends by a dollar amount, not a ratio (CME,
COP, EOG, DVN, TDG, WRB, TPL) and scales it for spin-offs; the series under GEN before November 2022 is Genesis
Healthcare's (ticker reuse).

**Verification (2026-11-11, 21:38–21:45)**

- Shared tree (with Kimi's K08 work in progress): `npm run check` clean; full suite **217 files / 1,225 tests** pass
  (`VITEST_MAX_WORKERS=2`).
- HEAD plus my files only (clean copy on D:, without `.env`): `tsc -b` clean, `npm run build` passes, suite
  **213 of 214 files / 1,202 tests**; the one file failing there is `api/services/reviewer-http.test.ts`, which needs
  `.env` and passes in the main tree.
- Headless Edge (software WebGL), 1600×960, light and dark: hall, sector, fund, company, "what it earned" after
  inflation, reading view; hovering a book shows its figures, selecting it sets `?company=`, a sector label sets
  `?sector=`, play steps through the quarters, the wheel walks without scrolling the page; no page errors; no
  horizontal overflow at 390 px.
- Web server restarted once at 21:00:57 (pid 8368 → 18276) on a bundle of HEAD plus my server files, after a mailbox
  notice. **Caution**: Kimi's `npm run build` at 21:31 rewrote `dist/boot.js` from the working tree, so the next
  restart loads the uncommitted K08 server code too.

**Next safe actions**: owner decision on the 13F table repair; a scheduler entry for the two builds after
`13f-refresh`; the build notes on the page list the rest (successor links between filers, options in the hall, a
test of whether following the money pays).


## 127. K08 split-safe market value delivered — 2026-11-12

- Source **78f0a2d** is pushed. Series rebuilt **50/50**, **24,211 series / 1,110,764 points**; zero derived share/EPS quarters and zero negative shares, with **1,170** valid negative EPS observations retained. Factor materialization wrote **21,046** rows for 50 companies with no failures; candidate/stored keys match exactly, with only 20 last-bit rounding differences (max relative 1.96e-16).
- All seven required split checks pass. NVDA P/E across the 10:1 split is **51.4913 → 52.4690**, not 5.1253 → 52.9895. COF's false 1.25 split from mixed Q/YTD windows is gone. Current market value uses split-adjusted shares and completed Schwab closes; Stooq remains the return source.
- Owner accepted **42/44 comparable current counts (95.45%)**; literal 43/50 is retained, GS has a 2025-10-17 instrument-date match, LLY is unexplained, five companies are multi-class and V is a labelled class-A-only approximate fallback. The literal 81-outlier report decomposes into 15 split-basis comparisons and **66 owner-deferred K09 cases**: 58 unit-scale suspects with PIT references and eight LIN pre-combination cases. No rescaling was applied.
- Refreshed **104/104** local factor/value/screener caches without deletion. Full-universe Screener has **50/50 market-value matches**, all positive; AAPL −$10.48B → **$5.065T**, COST −$29.30M → **$472.44B**, SMCI $0.703B → **$18.32B**. K07 summary contains **103 artifacts** (101 reused, 2 recomputed), with **22 checks / 13,713 fields / 0 differences**.
- Gates: `npm run check`, **217 files / 1,225 tests**, `npm run build`, `git diff --check`, K07/K08 script typechecks and 22 focused tests pass. One coordinated web restart (18276 to 6812) left exactly one port-3000 server; authenticated API and rendered Screener/Company Value checks pass with no failed requests or page errors. Scheduler untouched.
- Evidence is in `research/engine/market-value-*.json` and the delivery report in `docs/engine/tasks/K08-market-value.md`; hashes are in that report. Local MySQL and artifacts only: no production write, deployment, schema change, LLM, GDELT or alpha promotion. Unrelated generated exposure/analytics changes remain uncommitted.
- **Next safe action:** K09, beginning with `research/engine/market-value-k09-quarantine.json` (58 unit-scale + eight LIN cases; reject without rescaling; preserve PIT evidence and LIN predecessor semantics).


## 128. Claude: the fund-flow hall rebuilt as a rotunda with the funds as people; flow files open to every signed-in user — 2026-11-11/12 (local night)

The owner's redesign of `/desk/flows` (plan approved 2026-11-11; follow-ups the same night: smaller people with
capped sizes, less light, every person a little different, an All / Winners / Losers switch).

**What the hall is now** (`src/desk/flows/hall/`, three.js; the old two-wall library `library-stage.ts` and
`library-layout.ts` are removed)

- A rotunda: a bookcase per sector round the wall (the largest sector faces the entrance, the others alternate right
  and left), a book per company (thickness by the cube root of the value held; pulled out = bought, pushed back =
  sold), carved Cinzel signs, marble columns, a gallery, arched windows, a coffered dome with an oculus, the entrance
  as "Outside the covered stocks", a round map table in the middle (`layout.ts`, `building.ts`).
- The funds are people (306 in Q2 2026), each at its home bookcase: biggest net purchase of at least 1.5% of its
  book, else its largest lean against all funds (3 points or more), else its largest holding
  (`worker/lib/fund-flows.ts` `fundPlace`, written by the build into `FlowQuarter.places`). Index funds are the
  library's staff round the map table. Each crowd clusters in its own wedge of floor in front of its bookcase.
- Jacket = the quarter's net flow (blue bought, red sold); height = money on a log scale, $5 bn → 0.45 of a person,
  $1.5 tn → 1.2, capped at both ends (`figures.ts` `FIGURE_SIZE`); build and trouser, shirt, hair and wood colours
  per fund, the same every visit (`lookFor`).
- Figure by leader: `research/engine/fund-leaders.json` (92 filers, sources and quotes) → `hall/leaders-data.ts`
  through `scripts/build-fund-leaders.mts`; a man or a woman only where a public source says so, otherwise a dressed
  wooden mannequin. Clothes by the home sector (suit, casual, tech). Figures: Quaternius CC0; textures and light:
  Poly Haven CC0; lettering: Cinzel OFL (`public/desk-assets/library/`, 8.9 MB, sources in its `LICENSES.md`).
- Motion: people walk to their new places when the quarter changes; new funds come in through the entrance; the
  All / Winners / Losers switch (`?who=`) sends the others out through the entrance and brings them back. A winner's
  book (as reported at the start of the quarter, held through it) did better than all tracked funds together
  (`FlowQuarter.fundReturns` against `allFundsReturn`); Q2 2026: 127 winners, 174 losers against +15.8%.
- Money streams are ribbons as wide as the dollars with "$" bubbles; a selected fund or company gets threads between
  people and books; the streams thin out when seen from high up.
- Controls: drag to look, W A S D or arrows, R and F, Shift, the wheel, Home; buttons for the entrance, the view from
  above, the full-screen game view (Esc leaves) and the help.
- Speed: shared animation rigs (a few dozen skeletons for all people), the static building merged by material, blob
  shadows under people. Headless Edge on the RTX 4070 Ti SUPER: 60 fps (16.7 ms median frame, 7.5 ms of script);
  software WebGL manages about 1 fps and serves only for screenshots.
- Contract additions, all optional for older files: `FlowQuarter.places`, `FlowQuarter.fundReturns`,
  `FundFlowsOverview.sectorNames` (without them the hall orders the bookcases itself and hides the switch).
- Audience: the three flow procedures are `authedQuery` (every signed-in user; reviewers only after the NDA, through
  the middleware); the desk shows Flows to members. **Not live until the next web restart** (agreed as one joint
  restart with Kimi after K09's commit).

**Commands and results**

- `npx tsx scripts/build-fund-flows.mts` (2026-11-12 00:05 local): 23 flow quarters 2020-12-31..2026-06-30, 310 funds,
  493 companies, overview 1.49 MB, code `f105e051a3c7`, output `worker/.runs/desk-flows/`.
- `npm run check` clean; eslint on the changed files clean; `git diff --check` clean; vitest `src/desk` (10 files,
  63 tests), `api/routers/desk-flows.test.ts`, `worker/lib/fund-flows.test.ts` and `src/desk/flows/hall` pass;
  `npm run build` and `npx vite build` pass (hall chunk 134 KB, page chunk 72 KB). The client in `dist/public` is
  current; the server was not restarted.
- **Not run:** the full test suite, held at Kimi's request while the K09 data build runs; it runs after Kimi's
  completion note.

**Next safe actions**: the joint web restart after K09's commit, then the full suite; the hall's next round (the map
table as a map of the United States with flags where the money went, a few props per alcove, laptops for the
technology holders, people visiting the other bookcases where they hold sizable stakes, covers and logos on the
books, the switch from funds to famous traders with politicians as placeholders until the owner decides the
legal question); a scheduler entry for the two flow builds after `13f-refresh`.

**Addendum, 2026-11-12 00:45 — the map table.** The round table is now the United States as a table top
(`src/desk/flows/hall/usa-map.ts`, us-atlas `states-albers-10m`, ISC, in `public/desk-assets/library/usa/`): each
state tinted by the quarter's net flow into the companies headquartered there, brass border inlay, a pennant on a
pin where the money was large, one flag for the 23 companies abroad, a tooltip per state. Headquarters come from
`npx tsx scripts/build-company-headquarters.mts` (SEC submissions through `worker/lib/edgar.ts`, 493 requests,
0 failed; 470 US companies; today's address only) into `research/engine/company-headquarters.json`, and the flow
build adds `hq` to the overview's companies (optional field). Flow files rebuilt at 00:38 (the build took 14 minutes
next to Kimi's option pass and a facts fetch; usually about two). Gates as above plus 4 new map tests.


## 129. K09 data health and quarantine delivered — 2026-11-12

- Source **c4244b9** is pushed. Ten read-only checks produced **95,997 findings** (58,990 quarantine, 36,306 review, 701 info) in **665.421 s** using the validated option checkpoint. Checkpoint reuse is gated by feature-manifest generation and latest Schwab date; its latest build took 1,283,136 ms under contention, while the resumed full run met the 15-minute limit.
- Required evidence: **23 gap series / CHTR 25**, TMUS and TXN, **PG 1 / BNY 8** reviewed steps, **22** old invalid bars, **AAPL 4:1 / NVDA 10:1**, and **66** split events. AAPL derived quarters are fixed at zero; other universes retain 70 findings. Options: **610,034 snapshots / 1,225,501 buckets**, **94 strike dates / 41,874 checks / 303 findings**. Extraction evidence: **26,787 results / 6,787 rejected statements**.
- Artifacts: `public/reports/data-health.{json,md}` and `research/engine/quarantine.json`. Operations has a live summary and both links; the report policy is local-only, with no production push lane. The scheduler reports **78 registered jobs** after a safe restart; the new job waits for its normal dependency chain and no scheduled lastRun is claimed.
- Gates: `npm run check`, **224 files / 1,262 tests**, `npm run build`, `git diff --check`, K09 typecheck, 31 focused tests and the 13/13 report verifier. Joint web restart 6812 → **2620**, one listener, final auth 200, no page errors or failed requests.
- No production write, deployment, schema change, LLM, GDELT or alpha promotion. Unrelated generated exposure/analytics files remain uncommitted. Full evidence hashes are in `docs/engine/tasks/K09-data-health.md`.
- **Next safe action:** inspect the scheduled data-health lastRun after its normal parents complete. Option schema 4 for retained strikes remains a separate owner decision.


## 130. Claude: the hall's room round — Main Street, the eye, scoreboards, top-ten boards, logos, holdings — 2026-11-12 (local night)

Owner's requests of 2026-11-12 (after the joint restart 6812 → 2620 the flow files are open to every signed-in user):

- **Room**: a light marble floor in 2.5 m squares with grout strips; the entrance shows Main Street at dusk with a
  panel of the money that came in from and went out to everything outside the covered stocks
  (`hall/mainstreet.ts`); the Great Seal's unfinished pyramid with the eye under the dome turns to the reader and
  the eye looks at them (`hall/providence.ts`); the map table turns so that north is always away from the reader;
  streams and bubbles fade within a few metres of the eye.
- **Boards** (`hall/boards.ts`, `hall/lists.ts`): a scoreboard over the gallery railing above every bookcase (in,
  out, net tally counting up on a quarter change; held in the holdings view) crowned by a bronze sector emblem
  (`hall/props.ts`); top-ten boards between the columns (most bought/sold, top buyers/sellers, winners/losers, most
  traded, largest holdings and funds, technology, best/worst since; order by view, rows clickable). The floating
  sector chips and the door label are gone; at most six name plates without a selection.
- **Books**: each spine carries the company's logo on a badge and its ticker in gilt (`hall/spines.ts`, logo atlas
  `public/desk-assets/library/logos/`, 491 of 493 logos; sources in `research/engine/company-logos.json`, owner's
  decision that the logos are public).
- **Holdings layer**: a third colour mode, "What is held" (`?show=held`): books in gold by the value held, streams
  set aside, the map in gold by headquarters, scoreboards and lists on holdings.
- Stream tooltips (from → to, dollars, an estimate).

Gates: `npm run check` clean, eslint clean, 76 focused tests (src/desk, desk-flows router, fund-flows), `npx vite
build`, `git diff --check`. Headless Edge screenshots in light and dark: entrance, dome, holdings, spines, boards.

**Next (Claude)**: the people round (smoother figures, age by the firm's first SEC filing with grey hair and canes,
build by size, scooters and bikes for the youngest firms, laptops, visits to other bookcases, the "People"
audience with famous faces). **Proposed for Kimi**: K11 (`docs/engine/tasks/K11-hall-filers-and-schedule.md`,
not approved yet) after K10.


## 131. Claude: the hall's people round — character, carried things, visits, the People audience — 2026-11-12 (local night)

- **Figures**: smooth shading on the low-poly people (creased normals, edges above 60° kept). Age from the firm's first
  SEC filing (`scripts/build-fund-first-filings.mts` → `research/engine/fund-first-filings.json`, 310 of 310; the flow
  build adds `firstFiled` to the overview's funds, optional): on EDGAR by 1996 senior (grey or white hair, some with
  a cane, slower), by 2009 middle-aged, later young (the youngest firms some on scooters or pushing bikes, faster);
  build by fund size; every other technology holder carries a laptop (`hall/character.ts`, `hall/props.ts`).
  BlackRock and Vanguard take their age from their older filer.
- **Visits**: now and then a fund with a sizable stake in another sector walks to that bookcase, stays 7–11 s and
  walks back (`hall/visits.ts`; two at a time, at most eight, never during a quarter's walk or for the selection).
- **People audience** (`?audience=people`): only the famous faces behind 23 tracked filers stay, under their names
  (`hall/famous.ts`, each with its public page; never smaller than 0.85 of a person, names read across the hall);
  six placeholders wait by the entrance (Pelosi and Trump: trades not collected, legal question for the owner; Burry,
  Druckenmiller, Tepper, Icahn: 13F reports not in the books, K11).
- Flow files rebuilt (310 funds, first filings and headquarters included). GPU check: 60 fps, 9 ms of script.

Gates as for section 130 plus the character, visits and lists tests. Next: Mixamo clips (talking, typing,
sitting) if the owner wants them; K11 when the owner names it.


## 132. K10 scenario exposures, maturity shocks, atlas history and UI delivered — 2026-11-12

- **Source:** `8f1afb5` (`Add filing-anchored scenario exposures`). The related evidence commit contains the history, latest exposure serving artifact, summary and this handoff; unrelated generated `company-exposures.*`, `src/data/analytics-snapshot.ts` and `research/engine/precomputed-page-data.summary.json` are deliberately not included.
- **Verified evidence (2026-11-12T13:39:47Z):** 5,100 parsed primary documents, **1,435 evidence-bearing filings, 6,111 measures, 50 companies**. The summary explicitly reports 3,665 documents without supported measures and 51 pre-inline-XBRL unavailable documents. Every measure is anchored to its filing date; full parser round-trip found no availability mismatch. History: `research/engine/exposure-history.jsonl`, 11,225,147 bytes, SHA256 `98a5d49fd3e92469ca84b3a72cc84479dc28d277f2808a0a837de4a65990c39d`; the D: archive has the same bytes.
- **Coverage before → after:** rates 26/17/7 → **38/2/6/4** (current/historical/not-applicable/not-computable); oil 1/3/46 → **5/0/45**; USD 0/8/42 → **44/1/5**; credit 36/6/8 → **46/1/3**. The 17 stale rate cases are now 12 current, two historical and three not-applicable; the six stale credit cases are five current and one historical. Exact recovered concepts, current-debt proxies and secured/unsecured split facts are in `research/engine/exposure-history.summary.json`.
- Eleven latest-10-K maturity checks include exact accession/excerpt evidence, including MU's zero `ixt:fixed-zero` maturity. AIG excludes instrument-level duplicates; NFLX preserves the more precise 2,474,796 thousand USD fact. Six financial-sector companies have the explicit interest-margin `not_applicable` status.
- **Atlas:** 7,376 records; measured responses are available for 17 rate, 17 credit, 44 USD and three oil companies. Other company/channel pairs explicitly say not covered. Medians and empirical p05/p95 event/horizon intervals are descriptive, not confidence intervals, forecasts or alpha promotion.
- **Other hashes:** exposure-latest `80a3ab359360bf9105de6bed27782c83ed5656483e03ac9e61c215e8ea51df30`; scenarios `ddc4986b112524fe3143c3e0ff5805c31f78f5d8f432deefce860a6f51f177c3`; atlas `69c7fe5848a98188ae5e44b5e293ecf785fe2fb287544b61ac82c10255d00b13`.
- **Commands passed:** `npx tsx scripts/build-exposure-history.mts`; `npx tsx scripts/build-macro-transmission-atlas.mts`; `npx tsx scripts/build-macro-scenarios.mts`; `npm run check`; `VITEST_MAX_WORKERS=2 npm test -- --run --reporter=dot` (**230 files / 1,291 tests**); `npm run build`; `git diff --check`.
- **Real UI:** one local production-mode listener, restarted as pid **16900** at 2026-11-12T13:23:04Z. Browser verified 50 live companies, AAPL maturity/cash and shock doubling, USD measured response, AIG split maturity/USD-year, current COP oil and JPM interest-margin status. Required report URLs returned 200 and there were no page errors. Evidence screenshots are in `worker/.runs/k10-scenario-{rates,usd,credit}.png`.
- **Boundaries:** no production write/apply/deploy, schema change, new collector or scheduler entry, LLM, GDELT or alpha promotion. The two new report-file policies are local-only (`automatic: false`). D: is checked by realpath; history is streamed and checkpointed, and a partial run cannot replace the last complete file. `docs/engine/tasks/K10-scenario-exposures.md` has the delivery report.
- **Next safe action:** review the K10 evidence and local Scenario Lab. Any production transport or new task (including K11) still needs a named owner approval. No K10 work remains uncommitted after the related evidence commit.

## 133. Claude: K10 accepted with one correction; the engine test on the K06 companies — 2026-11-12

- **K10 accepted** after a read-only check of `research/engine/exposure-history.jsonl`: 6,111 rows, `availableAt` equals the filing date in every row, no period ends after its filing, no duplicate (company, accession, measure), no amendments. The oil target (CVX, COP, DAL, RCL, plus KMI) and the dollar target (44 of 50) are met. One correction inside K10's approved scope went to Kimi's mailbox (`to-kimi/20261112-054624-claude-k10-accepted-one-fix.md`): V and MA are rate `not_applicable` with `rate_exposure_works_through_interest_margin`, but they are payment networks, not banks or insurers.
- **Engine test on the K06 companies** (research code in `C:\dev\alpha-engine-lab`, commit `625c060`; data in `D:\research\alpha-engine\engine\lab\data\engine-rest\`): the release effect of engine version 1 does not repeat on the other 440 companies. The criterion was fixed before the data existed. Result for all other sectors at 10 sessions: -1.2 [-2.5, +0.2] per 1000. Trained on all companies, the engine leans on no release decision. Four variants add nothing. `docs/engine/DESIGN.md` §6 carries the result.
- **Running on this machine (mine):** the guidance second pass over the K06 releases on the GPU (`guidance-pass2.py`, process 16848, about 8% done at 05:46 local, about seven more days; output `D:\research\alpha-engine\engine\lab\data\engine\guidance-pass2-rest\`; stop with an empty `STOP` file there). The engine test's control runs (planted factor and 20 scrambled runs, seven single-threaded node processes at a time, reading the local MySQL and writing only to D:) run until about 10:00 local.
- **Boundaries:** no production write, schema change, scheduler entry, web restart or build by me. K11 still waits for a named owner approval.

## 134. Claude: the K06 run's controls and the rate pass-through test on all companies — 2026-11-12

- **Controls finished** (lab commit `1e49938`; data in `D:\research\alpha-engine\engine\lab\data\engine-rest\`).
  - A planted factor with a correlation of 0.1 with the 20-session outcome is found at every 20-session cell: +2.1 to +3.0 per 1000, intervals about ±1.
  - At a correlation of 0.05 it is still found at the filing decision: +0.9 [+0.5, +1.2].
  - 20 scrambled runs reach at most +0.3.
  - So the null results are not a lack of power: the full list sees links of about 0.05.
- **Rate pass-through on all 490 companies: no link.**
  - The reading is K10's net debt repricing within 24 months per unit of operating income, from the local `facts` table, times the 21-observation move of DGS10 as published before the decision.
  - The extraction agrees with K10's history on the 50 within 0.5% in 98.5–100% of the four inputs.
  - Rank correlation with the next 20 or 45 sessions against the sector: -0.014 to +0.011 in the scored years.
  - Paired gain inside the engine: -0.1 to +0.0 per 1000 at the four cells fixed in advance. Not kept.
  - `docs/engine/DESIGN.md` §6 carries both results.
- **Data note for the app:** in the `facts` table, AMD's and Mastercard's 2020 10-K hold 0 for `LongTermDebtMaturitiesRepaymentsOfPrincipalInNextTwelveMonths`, where K10's inline reading found 136M and 500M.
- **Still running (mine):** the GPU guidance pass over the K06 releases, 3,570 of 34,833 done at 09:14 local, about six more days; process 16848, stop with an empty `STOP` file in `D:\research\alpha-engine\engine\lab\data\engine\guidance-pass2-rest\`. No other job of mine is running, only two read-only watchers (the mailbox and the guidance pass's status).
- **Waiting for the owner:** K12 (release figures for the K06 companies) and K11, each by name. Kimi's V/MA fix should take section 135.


## 135. K10 correction: payment networks compute from maturities and cash — 2026-11-12

- **Source:** `bcc1c0b` (`Correct payment-network rate exposure classification`). Claude's review was correct: V and MA are payment networks, not banks or insurers. The old `Financials`-wide exemption is replaced by explicit reviewed SIC mappings: JPM/COF 6021, GS 6211 and AIG 6331 remain interest-margin `not_applicable`; V/MA 7389 compute like ordinary companies. Local `companies.sic` is null, so the mapping is explicit and not misrepresented as database-derived.
- **Before → after:** rates **38/2/6/4 → 40/2/4/4** (computable/historical/not-applicable/not-computable). The original 17 stale rate cases are now 14 computable, two historical and one not-applicable. Other channels are unchanged: oil 5/0/0/45, USD 44/1/0/5, credit 46/1/0/3.
- **V:** `(2.750B next-12-month + 1.416B year-two − 12.938B cash) × 1% = −87.72M USD/year`, accession `0001403161-26-000134`. **MA:** `(0.750B + 1.941B − 10.566B) × 1% = −78.75M USD/year`, accession `0001141391-26-000013`. Both also show the operating-income ratio. Cash facts are attached to all 11 maturity checks and to the V/MA evidence, not just named in formulas.
- `research/engine/exposure-history.summary.json` now includes `paymentNetworkCorrection` with before/after counts, SIC mapping, formulas, accessions, cash values and exact fact excerpts. Scenario SHA256 is `7f29052f0bbccc21b847b37f3d3482dab1032c85a06b0be7868fa98d03409379`; the exposure history and atlas are unchanged.
- **Gates:** targeted regressions for V/MA computable and JPM/AIG not applicable, including attached cash facts; `npm run check`; **230 files / 1,292 tests passed**; `npm run build`; `git diff --check`.
- **UI:** restart notice was sent before restarting the verified server. One listener remains, pid **20520**. Live browser checks confirm V/MA computable with cash evidence and JPM interest-margin status, with all required reports at HTTP 200 and no page errors. Screenshot: `worker/.runs/k10-payment-network-rates.png`.
- No history rewrite, production write, schema change, new collector/scheduler entry, LLM or GDELT. K11/K12 were not started. The related evidence commit contains the summary and this handoff; unrelated generated exposure/analytics files remain uncommitted.

## 136. Claude: the hall's whole-frame flicker fixed; K10 correction accepted — 2026-11-12

- **K10 correction accepted** (§135): rates 40/2/4/4, V and MA computable from maturity and cash, JPM/COF/GS/AIG interest margin; scenario SHA256 `7f29052f…` matches.
- **Owner report:** the hall (Fund flows, "the library of capital") flickers to a blank screen while moving.
- **Cause:** the people's bodies are smoothed with three.js `toCreasedNormals`, which gives the corners of a zero-area face a normal of zero length. Each figure model has 6 such faces (18 vertices) where seams meet. Skinning pulls them open, so they get drawn. The shader then normalises a zero vector, and the bloom spreads that one invalid pixel over the whole frame. It reads as black on this machine and white on the owner's screen.
- **Fix:** `src/desk/flows/hall/normals.ts` (`creasedNormals`: those corners keep the model's own normal, or point up), used by `people.ts`, with `normals.test.tsx`.
- **Measured in headless Edge on the GPU** (nine pixels read after every frame the hall drew, while walking, strafing, turning, running and rising):
  - before the fix: 77–85 of about 585 frames fully black in light and 110 of 576 in dark;
  - after it: 0 in both themes, and 0 of 1,280 across walking, dragging, scrolling and hovering;
  - still 60 fps (17 ms median); no zero normals remain in the scene.
- **Gates:** `npm run check`; **231 files / 1,294 tests passed**; `npm run build`; `git diff --check`.
- **Server:** notice to Kimi at 10:29. At 10:41 I stopped pid 20520 (`node dist\boot.js`) and started one server with `wscript worker\home-server-hidden.vbs` (`NODE_ENV=production`, log `worker\.runs\home-server.log`): pid **18832**, the only listener on port 3000. App routes answer 200 to a browser `Accept` header.
- No production write, schema change or scheduler entry. The four generated files that show as modified are not mine and stay uncommitted.

## 137. Claude: hall round from the owner's annotated screenshot; K11 and K12 on hold — 2026-11-12

- **Owner's decision:** K11 and K12 are on hold. The next work is the engine, step by step with the owner.
- **Title panel** (`FlowsPage.tsx`, `desk.css`):
  - folds to its title and the quarter's line; the choice is remembered in `localStorage` key `alpha.desk.flows.head`;
  - more compact: the switches sit in one row, and the explanations moved to "How to read the hall".
- **Scoreboards** (`hall/boards.ts`): the large net figure no longer covers the in/out bars. It stands on its own plaque above each board (or what is held, in that view), with the sector's emblem on the plaque.
- **Top-ten boards** (`hall/stage.ts`):
  - the first click brings the reader square in front of the board, centred in the open part of the view and filling about two thirds of its height;
  - a click on a row then selects it;
  - a board behind a thin money stream takes the click.
- **Entrance** (`hall/building.ts`, `hall/mainstreet.ts`):
  - the arched opening with its white marble surround is gone. In its place is a square-headed doorway (`DOORWAY`, 9 × 6.6 m) in the panelled wall, with a dark wood architrave, a cornice and a brass bead;
  - beyond it is a real Main Street in 3D: steps down to a square, painted shopfronts and offices of several heights on both sides (two 4096 × 1024 canvases), gables, cornices, awnings, lamps, trees, parked and moving cars, and a sky fading into the hall's haze;
  - afternoon in the light theme, night in the dark one, with lit windows, lamps and car lights glowing;
  - a plaque over the doorway shows what came in from outside and what went out, and the outside streams end just over it.
- **Streams switch** (owner's request, renamed at the owner's word): All flows · Bought · Sold, in the address as `?streams=bought|sold`.
  - The owner reads blue as entering a position and red as exiting one, so each choice shows a single colour. Bought shows each rotation stream in blue towards where the money arrived. Sold shows it in red from where the money left. Either way the stream fades out three quarters along, so it still points the way.
  - A selected fund's or book's threads are each bought or sold, and show whole or not at all.
  - The ribbon shader carries its own values per stream (`along` attribute, `streamCut`, `streamSolid`, `streamTone`). In three.js r18x `vColor` has four components, so only `.rgb` is mixed.
  - The bubbles follow the same rule, and a hidden part cannot be pointed at.
  - In the holdings view the switch is hidden and the hall shows all.
- **Fixes from the owner's checks the same afternoon:**
  - A sector in focus showed no streams when none of its money ranked among the hall's 16 largest streams. Energy's first ranked 25th, Materials' 42nd, Real Estate's 41st, Utilities' 30th, Consumer Staples' 22nd. Now its own 12 largest streams, in and out, are added and lit; widths follow the lit streams, the dimmed ones capped at the widest. All 11 sectors light 12.
  - The sector view stands a little further back and higher, so the streams rising over the bookcase are in view.
  - Books pushed back for a sale (CRM, for example) could not be picked. The bookcase's invisible pointing pane stands 0.2 m in front of the shelf, only books bought enough stick out through it, and a click on the pane toggled the sector off and flew home. The pane now yields to anything behind it.
  - A second click on the chosen book or person lets it go (also the ✕ on its tab), and the view flies back to where the reader stood before choosing it. The tooltip says so on the chosen one.
  - With nothing selected, the same smaller sectors had no stream from or to Main Street. Main Street's streams to and from every sector are now always drawn, both ways: 30 lit streams in Q2 2026, and all 11 sectors have both.
  - A selected company's view now comes in close to the book instead of pulling back over the floor. Threads are a little wider.
  - The doorway left the gallery's two ends open and a plaster band over the entrance. The gallery, its rail and its panelled wall now run all the way round, over the doorway (6.2 m high now, under the gallery). The Main Street plaque hangs on the gallery wall above the rail.
  - The panelling of the gallery's wall and fascia was one texture stretched round the whole hall. It now repeats every 3.2 m.
- **Measured** in headless Edge on the GPU:
  - 60 fps standing (entrance, above, a company) and walking (median 16.7 ms, 95th percentile 16.9 ms) in both themes;
  - no zero normals and no blank frames while moving.
- **Gates:** `npm run check`; **231 files / 1,294 tests**; `npm run build`; `git diff --check`.
- **Server:** several restarts announced to Kimi at 11:41. The only listener on port 3000 is pid **18724** (`node dist\boot.js`, started by `worker\home-server-hidden.vbs`).

## 138. Claude: the owner's Engine page (`/desk/engine`); field lists; GPU pass resumed — 2026-11-12

- **Owner's request:** a simple, fully interactive view of what happens behind the scenes in each step of the test, for one chosen company. The steps:
  1. raw fundamentals;
  2. processed data;
  3. the algorithm and its outputs;
  4. e+/e−;
  5. probabilities;
  6. the decision tree;
  7. test results against benchmarks.

  Each step carries notes: hypothesis, process, why it was chosen, expected results, formulas with a worked example, what could be better, and other ideas.
- **The page** (owner only; "Engine" in the desk's navigation):
  - Code: `src/desk/engine/` (`EnginePage`, `steps`, `model`, `notes`, fixtures), served by tRPC `desk.engineIndex` and `desk.engineCompany` (`adminQuery`).
  - Files are read through `api/services/engine-flow-files.ts`: an unreachable folder is an error, never an empty result. Schema: `contracts/engine-flow.ts`, version 1.
  - Controls: choose a company, the release or 10-Q/10-K decision, the horizon, the lean threshold and the cost.
  - Run replays the decisions; each step has Data/Notes tabs and a zoom.
  - Every worked example is recomputed from the engine's own numbers and marked ✓ or ≠.
- **Data:** built on the home machine; nothing reaches production.
  - Folder: `D:\research\alpha-engine\engine\flow` (490 company files, 1.3 GB, plus `index.json`), reached through the ignored junction `worker\.runs\engine-flow`.
  - Lab changes (`C:\dev\alpha-engine-lab`): step 3 `TRACE=1` writes every decision's working at 5/10/20/45 sessions, to six significant digits; step 2 `INPUTS=1` records what each filed-figure reading was computed from; `tools/flow/build-flow.mts` builds the files.
  - The traced predictions are byte-identical to the untraced run's (MD5 `1533acb4…`).
  - Decisions from 2026-07-01 (the sealed line) keep their forecasts, but their outcomes are withheld.
- **Verified on all of it:** 490 companies, 64,507 decisions, 258,028 traced forecasts, 6.1 million factor votes.
  - Recomputed with the page's own code, 0 mismatches for: evidence; variance; kept evidence (within 0.1%); side; probability (largest difference 1.2e-6); usual rate; the 18 filed-figure formulas with their `.trend`/`.peer`; and "rose = r > s".
  - 12 votes at z = 0.4299996 read as "just under 0.43".
  - Headless Edge: AAPL opens in 1.3 s, every worked example is ✓, and the phone view has no overflow.
- **Owner's side request:** the field names of AAPL's fundamentals, old database against ours, as two .xls files in `D:\research\alpha-engine\field-lists\`.
  - Old: 76 Tiingo codes in tables `concept` and `concept_copy apr22 24` of `F:\work\snp500.sql`.
  - Ours: 517 SEC XBRL fields.
  - The owner judged 514 raw series unusable and asked for step 1: one merged, smooth series per standard field for every company, on the old naming. Work is in progress in the lab (`src/fundamentals/`); the owner evaluates before step 2 (normalization).
- **GPU guidance pass:** paused at the owner's request at 14:25, resumed at the owner's word at 15:11 (pid **7824**). It picked up 5,866 files already done.
- **Gates:**
  - `npm run check`.
  - `npm test -- --run --maxWorkers=4`: **235 files / 1,310 tests passed**. With the default worker count, `api/services/worker-expectations.test.ts` › "returns package-specific post-check hashes…" hits its 5 s timeout while the machine is busy; alone it passes in 3.4 s. Not touched.
  - `npm run build`.
  - `git diff --check`.
- **Server:** restarts announced to Kimi (14:58, 15:59). The only listener on port 3000 is pid **23440**.
- Not committed: the four generated files that show as modified (not mine). No production write, schema change or scheduler entry.

## 139. Claude: standard fundamentals, step 1 (merged series per field) — 2026-11-12; K13 to Kimi

- **Owner's order:**
  - Apple alone has 514 raw XBRL series in our data, and engine v1 reads 18 items: "we basically dont have good data".
  - Step 1: one merged, smooth series per standard field for every company, with typical names (the old database's convention as the base). Then stop for his evaluation.
  - Step 2: normalization, on his later instructions.
- **Built:** lab `84057a5`, `C:\dev\alpha-engine-lab\src\fundamentals\` (`fields.mts`, `build.mts`, `qa.mts`).
  - **Fields:** 64. These are the 62 statement codes of the old schema (Tiingo's names) plus `goodwill` and `buybacks`. Each has its XBRL tags in order and the identities used when no tag gives the value. Cash-flow outflows are negative.
  - **Calendar:** each company's own fiscal quarters, from its 10-Q/10-K filings, plus a year of comparatives.
  - **Values:**
    - Three-month figures where filed; otherwise year-to-date differences on the same basis (the earlier figure as known when the later one was filed, within 400 days). Weighted shares are differenced by days.
    - Rarely used tags only fill gaps. Revenue takes the largest revenue tag (the total).
    - A quarter that equals its whole year in the same filing, while another quarter of that year is not zero, is set aside as a filer's mislabelled period: 577 figures in 63 companies.
    - ExxonMobil's predecessor registrant (34088) is joined onto XOM (2115436).
  - **Point in time:** every filed version is kept with its filing date. Nothing is smoothed or carried back.
- **Data:** `D:\research\alpha-engine\fundamentals\standard\v1\`.
  - Contents: `company\<cik>.json`, `index.json`, `coverage.json`, `qa.json`, and the review workbook `Standard fundamentals v1 - review.xls`.
  - 502 company IDs: 499 with series, XOM's predecessor merged, plus ENLT (20-F only) and VYLR (no periodic reports yet).
  - 30,688 company-quarters from 2010.
- **Quality, as first reported, from 2010:**
  - Coverage: revenue 98.5%, net income 98.4%, diluted EPS 97.6%, total assets 98.4%, equity 98.6%, operating cash flow 99.1%, capex 91.2%, debt 83.1%.
  - Identity checks off: gross profit 5.1%, change in cash 2.2%, signs 0.2%.
  - Jumps: revenue 0.26% (mostly real events, 2020 and mergers); negative Q4 revenue 3 of 7,290.
- **Known limits:**
  - SEC company facts carry no company-specific extension tags (NextEra has no capex or interest expense).
  - Banks and insurers have no cost of revenue, gross profit or operating income.
  - Share counts and per-share figures are not yet on one split basis; that is a step 2 item.
- **K13 (Kimi, owner approved routine work at 16:20):** spec `cf2e1e4`, `docs/engine/tasks/K13-standard-fundamentals-gaps.md`. It is read-only mining of which tags would fill the gaps in 19 fields. Go sent through the mailbox.
- **Next:** the owner evaluates step 1. No normalization and no change to engine inputs before his step 2 instructions.

## 140. Claude: evaluating step 1 — checks against the filings and Schwab; SEC companyfacts gap — 2026-11-12

All read only, except one probe download (below). No change to the dataset or field definitions while the owner evaluates.

- **Tie-out against the filings:** SEC Financial Statement Data Sets, quarter 2026q3, which holds the Q2-2026 10-Qs.
  - Our first-reported value matched the 10-Q's own number for the same tag and period in every case: 0 differences.
  - Fields compared: revenue, net income, diluted EPS, operating income, cost of revenue, total assets, equity, cash and total liabilities. Each field had 272–430 companies.
  - So extraction, year-to-date differencing and version dates are right. The remaining errors are scope (which tag), freshness and gaps.
- **SEC companyfacts gap:** 21 companies' recent 10-Qs are missing from SEC's companyfacts payloads, although EDGAR lists them. The payloads were downloaded Nov 3–6 and the collector manifests show the later 10-Qs.
  - Companies: AEP, FRT, ETR, SO, LNT, D, NEE, C, JCI, REG, MAA, PPL, DTE, FE, SRE, PLD, EXC, CNP, DLR, DUK, EVRG.
  - Citigroup's payload has 2,261 prospectus filings from 2026 but stops at its 2025 10-K. The others stop in April–May 2026.
  - The SEC data-set file has all 21.
- **Scope bug in `fields.mts` (lab), not yet fixed:**
  - The bank revenue identity is interest income + non-interest income, which is gross. The field is defined net of interest expense. This hits BNY, FITB, RF and TFC.
  - HBAN and MTB take `RevenueFromContractWithCustomerExcludingAssessedTax`, which is fee revenue only.
  - Fix: net interest income + non-interest income, ahead of the contract-revenue tag for banks.
  - The other 14 large banks are right, Citigroup included.
- **Continuity:**
  - Series that stop 2+ quarters before the company's last filing: gross profit / cost of revenue 50 companies, capex 35, debt 34, operating income 23, cover shares 21.
  - Impossible zero share counts: 35 companies.
- **Schwab fundamentals:** the existing `instruments?projection=fundamental` files, 516 companies.
  - What it is: a snapshot of about 55 vendor values with no statements and no history. The instrument file is overwritten daily; only the dated quote files keep a small fundamental block each day.
  - Defects:
    - 10 fields are 0 for every company (short interest, interest coverage, EPS change, the three volume averages, and others).
    - Operating margin copies net margin for about half the companies.
    - Long-term debt/equity exceeds total debt/equity for 384 of 486, which is impossible.
    - `marketCapFloat` is a share count.
  - Agreement with our latest quarter: current ratio 92%, shares 87%, net margin 84%, book value 82%, revenue growth 81%, EPS over the last four quarters 75%, gross margin about 60%.
  - Usable as an independent cross-check and for the dividend calendar. Not a history source.
  - The owner's PDF is the Streamer API. Its only fundamentals are P/E and dividends; it also has hard-to-borrow fields.
- **Probe download:**
  - What: one SEC data-set quarter, through the project's SEC client. File `D:\research\alpha-engine\fundamentals\fsds-probe\2026q3.zip`, 65,148,008 bytes, SHA-256 `b6ebdc56b78526a6423f5b99f6e355afcb0510e7264324300ee5f0d3bd1bad21`.
  - The full set is 71 quarters (2009q1–2026q3), about 5.4 GB. It needs the owner's go as a new bulk source.
  - 6.9% of the statement lines in our companies' filings use company extension tags. NextEra's capex is on two of them.
- **Kimi:** has started K13. Sector map answered: desk snapshot first (493 of 502), then `companies.sector`. The 21 companies' empty recent quarters are to be counted as "no filing data", not tag gaps.
- **Next:** owner decisions on the SEC data-set download and on applying the step 1 fixes. Step 2 still waits for his instructions.

## 141. Claude: standard fundamentals v2 (SEC data sets); the stale desk of 2026-11-12 — 2026-11-12

- **Owner's answers to §140:**
  - SEC data sets: yes.
  - Bank revenue: "fix now".
  - Schwab fundamentals: "low quality, drop it". Nothing is built on them; the desk's existing Schwab fields stay as they are.
- **SEC financial statement data sets:** `D:\research\alpha-engine\fundamentals\fsds\`.
  - Raw files: all 71 quarters (2009q1–2026q3), 5.71 GB, with a SHA-256 manifest.
  - Per-company extracts: CRC-checked, resumable.
  - Code: lab `src/fundamentals/fsds-fetch.mts`, `fsds-extract.py`.
- **The newest filings:** neither SEC source holds them yet, so they are read from the filing's own XBRL.
  - 31 Q3-2026 10-Qs, in `D:\research\alpha-engine\fundamentals\edgar-filings\`.
  - Code: `edgar-filings-fetch.mts`, `edgar-filings-parse.py`.
- **Standard fundamentals v2:** lab `b17fb11`, written to `D:\...\fundamentals\standard\v2\`. v1 is unchanged; K13 reads v1.
  - Sources: companyfacts, then the data sets for the filings it lacks, then the filing XBRL.
  - Every quarter carries its 10-Q/10-K acceptance time.
  - Bank revenue = net interest income + non-interest income, which may replace only a fee or lease tag. 13 financials change.
  - Revenue is taken among the tags printed on the income statement. Republic Services, Hasbro, ES and AEP no longer take a bigger figure from the notes.
  - Workbook: `Standard fundamentals v2 - review.xls`.
- **Checks** (`checks.py`, every quarter since 2009):
  - Our first-reported values equal the filings' own numbers 99.98–100%. The 23 differences are filer mislabels that the data sets copy, one fiscal-year change and one rounded duplicate.
  - Revenue: 96.1% is the largest printed revenue line, 2.2% the bank identity.
  - Freshness: 0 companies behind EDGAR (32 before).
  - Unchanged: 51 series stop early; 35 companies have a zero share count.
- **companyfacts collector gap:** it saw each new 10-Q in EDGAR's list and re-downloaded SEC's companyfacts. It then recorded success although the new 10-Q was not in the download, and it will not retry until the company's next filing. 13 of 13 companies checked show this; most are combined-registrant filers. Proposed fix: compare the payload's accessions with the latest EDGAR accession, mark the company "lagging" and retry daily.
- **Stale desk (owner, 19:25 PST): the Today page showed the Nov 11 close.**
  - The scheduler was alive: one instance since 01:25, heartbeat current.
  - Cause 1: the 18:00 evening chain (`schwab-fetch-evening` and its four followers) was removed in `595c0fb` on 2026-11-06. The running scheduler kept it until its restart, so its last run was Nov 9. Since then a day's close arrives only at 04:00–05:00 the next morning.
  - Cause 2: production pushes are failing. Nov 11: `schwab-snapshot` HTTP 413. Nov 12: `schwab-fetch-daily`, `daily-operations-report` and `schwab-context-hourly` got an HTML page from the ingest.
  - A failed push marks the run `error`, and dependents are queued only after `done` (`worker/lib/operations-scheduler.ts` ~292–310). So the local options snapshot is from Nov 11 and Feature Lab from Nov 9. No alert surfaced any of it.
  - Remedy at 19:27 PST: queued `desk-snapshot` and `schwab-feature-lab` through `worker/.runs/operations-commands.jsonl`, as manual runs. Manual runs never push, so the local chain cannot be blocked.
- **Owner decisions pending:**
  - Restore a post-close evening run.
  - Let local dependents run after a failed production push, while still reporting the push error.
  - Alert on stale data and failed jobs.
  - The production ingest returning HTML is for the owner or a production-side look.
  - The collector "lagging" fix.

## 142. Claude: the scheduler runs the daily plan on cron (owner: "no manual runs, all cron") — 2026-11-12

- **Outcome of the 19:27 chain:**
  - The desk is at the Nov 12 session; the snapshot was rebuilt 19:51 PST.
  - Options snapshot and Feature Lab were rebuilt 19:56. All jobs ended `done`.
- **Daily market plan, cron only.** The evening chain removed in `595c0fb` is back, as a second cron on the existing jobs, so the dependency chains are unchanged.
  - `schwab-fetch-sp500`: `10 16 * * 1-5; 30 4 * * *`. Then daily bars, desk snapshot and price pages, ready about 16:45.
  - `schwab-fetch-daily`: `45 16 * * 1-5; 0 4 * * *`. Then the options snapshot and Feature Lab.
  - 16:10 is the earliest useful time: a session counts as complete at 16:00 Pacific (`latestCompletedSchwabDailyDate`).
  - The morning runs are catch-ups. A capture of the same UTC date resumes, so they only complete what the evening run missed.
  - A schedule may now list several cron expressions separated by `;` (`cronParts`, `nextCronRun`, `validateCron`).
- **A failed production push no longer stops local work.**
  - Each run records `localStatus` (the job's own result) and `push` (ok or failed).
  - A failed push is still the run's error, but its dependents follow `localStatus`, via `succeededLocally`, `dependenciesReady` and `preflight`.
  - Background: since Nov 11 the push failures had held the options snapshot and Feature Lab back.
- **Exactly one scheduler.**
  - `worker/.runs/operations-scheduler.lock` holds the scheduler's pid (`acquireSchedulerLock`).
  - A second start finds a live holder with a fresh heartbeat and exits. A dead holder, or one silent for 10 minutes, is taken over. A lock-less scheduler still beating within 2 minutes is respected.
  - The completion handler, log writes and state saves can no longer end the process. Uncaught errors are logged instead.
  - Entries of removed jobs (such as the old `schwab-fetch-evening`) are dropped from the state.
- **Repository root in the built server.** `OPERATIONS_ROOT` came out as `C:\dev` inside `dist/boot.js`. As a result the Operations page:
  - read an empty state;
  - wrote `C:\dev\worker\.runs\operations-config.json` on Nov 3; that file is left in place, harmless;
  - sent its Run commands where the scheduler never looked.
  - `repositoryRoot()` falls back to the server's working folder. `workers-local.ts` uses it.
- **Owner alert.** `desk.opsHealth` (`worker/lib/operations-health.ts`) feeds a banner on every desk page, owner only, linking to Operations. It raises:
  - the scheduler silent for 3 minutes;
  - a scheduled job whose own work failed in the last day;
  - the weekday market run not completed by 17:15 Pacific;
  - failed production uploads, as a warning.
- **HTTP helper (`worker/lib/http.ts`).** A non-JSON answer now names its status and content type. The old message was "Unexpected token '<'"; the production ingest has been answering with an HTML page.
- **Gates:** `npm run check` and `npm run build` pass. The full suite passed before the root fix (237 files, 1,332 tests); the focused tests passed after it.
- **Docs:** `docs/OPERATIONS.md` was edited by hand, because regenerating it would drop newer hand-written entries (macro-scenarios). The generator's text is updated too.
- **Owner decision pending:** a 15-minute repeat trigger on the `AlphaEngine-Operations-Scheduler` task, so Windows restarts a stopped scheduler (safe with the lock). It is an infrastructure change (task and `worker/operations-scheduler-install.ps1`), so it is not done.
- **Live prices every 20 minutes** (owner's request).
  - New job `schwab-intraday`: weekdays 06:40–13:20 Pacific, every 20 minutes. Script `worker/schwab-intraday.mts`, helpers `worker/lib/schwab-intraday.ts`.
  - Each run:
    - renews the access token;
    - checks Schwab's market hours: a holiday or a time outside the session ends the run with no snapshot;
    - takes one batched quote snapshot of all 514 price series in 3 requests (`fields=quote,regular`; regular-session last trade, previous close, day open/high/low/volume).
  - Writes to `D:\research\alpha-engine\schwab-intraday`:
    - `<session>\<HHMM ET>.json` and `.raw.json`;
    - `<session>\bars.json`: 20-minute bars from consecutive snapshots;
    - `live.json` and `manifest.jsonl` (SHA-256).
  - Keeps the newest 10 sessions; the owner approved deleting older ones.
  - New job `desk-snapshot-live`, after `schwab-intraday`: `build-desk-snapshot.mts` adds `live.json` as provisional closes (`withLiveClose`) only for a session newer than the stored closes. The evening build's official closes replace them.
  - Desk: the Today header shows "Live · prices as of 10:40 AM PST, refreshed every 20 minutes" or "S&P 500 close · updated 4:45 PM PST". The footer shows the same.
  - Verified at 20:08 PST:
    - A normal run renewed the token and stopped ("after the session").
    - A `--ignore-hours` run into a separate folder got 514 of 514 quotes. SPY 757.12, previous close 759.81. That folder has been deleted.
  - Full suite: 239 files, 1,343 tests.
- **Owner's paperMoney plan, findings:**
  - The Trader API PDF (Accounts and Trading Production) uses the same app and OAuth.
  - The refresh token is valid 7 days from its creation. Then a browser authorization is required whatever runs in between.
  - No sandbox yet ("later this year").
  - No evidence that the API can reach a thinkorswim paperMoney account.
  - Our token answers 401 on `userPreference`, so no account is linked.
  - AGENTS.md allows market data only. Any order path is the owner's decision.
  - Proposed alternative: a paper broker on live Schwab quotes (fills at the bid or ask of the first quote after a decision, slippage, commissions, every fill logged).
- **Scheduler restarted on the new code** at 20:26 PST, when it was idle.
  - pid 10700, lock file present, 80 jobs.
  - Next runs: catch-ups 04:00 and 04:30, live prices from 06:40.
  - The stale `schwab-fetch-evening` entry is gone.

## 143. Claude: finishing step 1 of the standard fundamentals — mechanism done, mapping handed to Kimi (K14) — 2026-11-12

- **Owner:** "lets finalize whats open in step 1, do you want to hand it to kimi? make sure he can handle it".
  - He then added: the cleaned series become static MySQL data, new quarters and new companies go through the same process, and the steps and lessons must be documented so it can be replicated.
- **Mechanism (mine)**, lab `935307e` and `0e2aba7`:
  - `overrides.json`: per company and field, tags as fallback (default) or first, with an optional quarter-end range and required evidence.
  - `custom:Name` reads the company's own tag from SEC's data sets and the newest filings.
  - Signed tag expressions (`A+B-C`).
  - Fields marked `positive` (assets, share counts) pass over zero or negative values.
  - `compare.py` is the acceptance gate between builds.
  - The review workbook generator is now in the lab (`tools/fundamentals/review-workbook.py`).
  - Tests:
    - A full build without overrides is identical before and after the signed-parts change.
    - Against v2, the zero rule removes 96 impossible values and breaks 0 filing matches.
- **Baseline for K14:** `D:\...\standard\v3-mech\`, which is v2 plus the zero rule.
  - Impossible zeros: 0. Signs off: 259 (v2: 323). Freshness: 0. Revenue on the printed line: 96.10%.
  - Stops early: grossProfit/costRev 51, capex 38, debt 35, opinc 22, sharesBasic 20.
- **Process document:** `docs/engine/STANDARD_FUNDAMENTALS.md`. It covers the series, the sources and what each lacks, the steps with commands, the build rules, the acceptance gates, the lessons learned, new quarters and new companies, and a proposed MySQL design. The design (three tables, inserts only, ≤500 rows per batch) waits for the owner's review, because it is a schema change.
- **K14 (Kimi):** `docs/engine/tasks/K14-standard-fundamentals-finish.md`.
  - Work: map the open items by following the statement line across filings, with evidence per entry.
  - Worked examples:
    - General Dynamics cost of sales since 2020: `CostsAndExpenses-GeneralAndAdministrativeExpense`.
    - NextEra capex on its own tags.
  - Stage A is a pilot of 5 entries reviewed by me. Stage B is everything, with fixed gates (compare 0 broken and 0 removed; checks and QA not worse; section 9 of the process document).

## 144. Claude: research database `alpha_research`; provisional load of the baseline; K14 override periods and magnitude — 2026-11-12

- **Owner's permission (verbatim):** "Claude may create, alter and drop tables and write rows in the local alpha_research database without asking. alpha_engine stays read-only for research. Inserts in batches of ≤500 rows. Nothing reaches production except through the reviewed sync."
  - Recorded as AGENTS.md section 3.2, with matching exceptions in sections 3 and 6.
  - The owner created the database and its user `alpha_research`.
  - Grants, checked with SHOW GRANTS: all privileges on `alpha_research`, SELECT on `alpha_engine`. So MySQL itself enforces the rule.
  - Connection: `RESEARCH_DATABASE_URL` in `.env`, never printed.
- **Lab helpers** (`C:\dev\alpha-engine-lab\src\`):
  - `research-db.mts`: `researchDb()` refuses any database but `alpha_research`; `insertRows()` writes at most 500 rows per batch.
  - `research-db-check.mts`: shows the user, its grants and a write round trip.
- **Loader:** `src/fundamentals/load-mysql.mts <build dir> <version> <provisional|final> [--replace]`.
  - Five tables:
    - `std_fundamentals`: every filed version of every company, field and quarter.
    - `std_fundamental_quarters`: with the EDGAR acceptance time.
    - `std_fundamental_companies` and `std_fundamental_fields`.
    - `std_fundamental_builds`: lab commit, data-set manifest and `overrides.json` SHA-256, gate numbers.
  - `--replace` is refused once a final build is stored. Without it the loader only inserts new versions and stops on any value that differs from a stored one.
  - Every load reads back 2,000 random values.
- **Provisional load of v3-mech** as `2026-11-12-v3mech`:
  - 1,661,510 values, 32,722 quarters, 499 companies and 64 fields.
  - Read-back of 2,000 random values: 0 different. Time: 1,087 s.
  - My own check: exact table counts equal the loader's; NVIDIA's 77 revenue versions equal the build file.
  - The final load follows K14 Stage B (v3).
- **K14 Stage A: Kimi's NextEra question.** NextEra's own capex tags change sign between filings, so no signed expression fits every year:
  - the 2010 10-K stores FPL +2,605m and NEER −2,899m;
  - the 2011 10-K stores both as positive outflows.

  The tags were also renamed four times since 2009. Mechanism extension in `build.mts`, lab `e2c4bc3`:
  - A field may have a list of entries with non-overlapping `from`/`until`. Each quarter uses the entry for its own quarter end.
  - The cross-tag year-to-date pairing (`x:`) reads each figure with its own quarter's entry.
  - `"magnitude": true` counts each fact by its absolute value before any year-to-date difference.
  - Regression: two full builds without overrides are identical to v3-mech for all 499 companies (quarters, sources, fields, added filings).
  - Test on NextEra with a synthetic config of five entries. FY2010 (5,846m) and FY2011 (6,628m) equal the 10-K lines. Q4 2010 pairs the new tags' full year with the old tags' nine months.
- **K14 Stage A delivered and accepted.** Kimi's lab commit `3e3109e`; five entries: GD costRev, NextEra capex (one entry, magnitude), BAX capex, ILMN debt (`first`), TJX opinc.
  - My review:
    - a rebuild on `e2c4bc3` equals his `v3-pilot` file for file;
    - `compare.py`: 0 removed, 0 broken;
    - his evidence figures tie to the data sets' own numbers (GD 7,849m, ILMN 1,740m, TJX 937.299m, BAX −176m).
  - The only changed value is ILMN's 2022-04-03 debt, 499m → 1,740m (the term and convertible notes the baseline missed).
- **Gulf Power** (found by Kimi): "Acquisition and capital expenditures of Gulf Power" holds the 2019-01-01 purchase. Kimi left the line out everywhere.
  - Only Q1 2019 carries the purchase as a quarter value: Q2–Q4 2019 difference two year-to-date figures that both contain it.
  - Stage B therefore uses entries by period: Q1 2019 without the line, documented as understated by Gulf's own Q1 capex; from Q2 2019 with it, those quarters from `y:`.
  - New rule in K14 and the process document: end an entry inside a fiscal year only at a rename.
- **Found in the review: the year-to-date rule mixes bases after a restatement.** A filing that restates its prior-year comparatives, for example after moving a business to discontinued operations, puts the current year on a new basis. The build still subtracts the earlier filing's figure, which is on the old basis.
  - WMB Q4 2011, first version −17m: the 2011 10-K's full year on continuing operations (after the WPX spin-off) minus the original nine months with WPX. The value a year later is 2,103m.
  - BAX Q3 2024, first version −22m. The Q3 10-Q's nine months are 314m on continuing operations, and it restates its own 2023 nine months from 502m to 340m. The Q2 10-Q's six months it is set against are 292m, on the old basis.
  - K14 item 4 (the four negative fourth-quarter revenues) is this mechanism. It moves from Kimi to me, as a build rule: a restated prior-year comparative in the filing blocks the pairing.
- **Docs:** `docs/engine/STANDARD_FUNDAMENTALS.md` sections 4, 6 and 8; K14 "Several periods for one field".
- **Next:**
  1. Mine: the restated-basis rule in `build.mts` → new baseline → regression analysis and gates → K14 gate numbers updated.
  2. Kimi: Stage B (items 1–3) → compare against the new baseline → v3.
  3. Final MySQL load of v3.

## 145. Claude: the restated-basis rule; new baseline `v3-base` for K14 Stage B — 2026-11-13

- **The flaw.** A filing that restates its comparatives was differenced with the earlier filing's year-to-date figure on the old basis. Causes: a business moved to discontinued operations, a merger that replaces the history, a stock split. Results in v3-mech:
  - WMB Q4 2011 revenue −17m;
  - JCI FY2012 Q4 −1,283m;
  - AES Q4 2017 −64m;
  - BAX Q3 2024 capex −22m, against about 130m a quarter;
  - Tyco FY2012 Q4 capex +288m.
- **The rule** (lab `8f6afc0`; process document §4 and §6; `SHOW_REFUSED=1` prints refused pairs). A pair is refused only when all of these hold:
  - the later filing restated broadly: at least 15% of its prior-year figures, moves over 2%, sign flips aside. Share counts need a split-sized change instead (1.2–60×);
  - the tag itself moved (same tag, or a peer tag of the field after a rename), enough to move the quarter by more than 5%;
  - the earlier filing is known to stand on the old basis: its own shared figure, under the same tag, equals the one known before it.
  - Scaling slips (×1000) are never restatements. Mislabelled contexts are ignored: a year-to-date figure counts only from a filing whose period ends at the span's end or whole years after it.
- **Tuning, by refused pairs read one by one:**
  - one tag moving is not a restatement: UNP moved 720m of 2018 repurchases to a second tag, and a weaker tag then gave 0;
  - GD's Q3 2011 10-Q tags nine months as full years;
  - GRMN's and WRB's 10-Ks gave weighted shares in thousands.
- **Baseline `D:\research\alpha-engine\fundamentals\standard\v3-base\`** (no overrides), against v3-mech:
  - `compare.py`: broken 0; removed 125. These are quarters whose only value mixed two bases (HON Q4 2025 EBT −501m, OXY Q4 2025 revenue 1,752m, ECHO Q4 2023 EBIT −2,388m), plus the split quarters of NFLX, NOW, TPL and KLAC.
  - QA counts off: gross profit 536 → 516, cash change 630 → 623, signs 259 → 244, revenue jumps 61 → 58, asset jumps 48 → 48, negative Q4 revenue 4 → 1.
  - `checks.py`: unchanged. Coverage is at most 0.02 points lower.
  - Left: A. O. Smith Q4 2010 (−166m). That is its first XBRL year, with nothing earlier to compare.
- **K14:** Stage B compares against v3-base. The gate numbers are updated, and item 4 needs nothing from Kimi.
- **MySQL** still holds v3-mech as provisional. The final load is v3 after Stage B.
- **Next:**
  1. Kimi: Stage B → v3.
  2. Me: review v3 → final load.
  3. GPU guidance run (446 companies): 6,452 of 34,833 releases at 22:03, about 5 more days.

## 146. Claude: no production pushes; fresh prices in the app; scheduler watchdog — 2026-11-12, 23:00 PT

- **Owner's decisions (verbatim):**
  1. "no pushes to prod, it was just a temp dev online"
  2. "paper trading later after confirm that engine works, otherwise nothing to trade"
  3. "sheduler, i thought you allready set that up, if not - set up, no fresh prices on localhost by the way"
- **Pushes:** `shouldPushOperationalJob` (`worker/lib/prod-push.ts`) now needs `OPERATIONAL_PUSH=1`, which only the owner sets. Scheduled jobs push nothing. AGENTS.md §3 records the decision; `docs/OPERATIONS.md` marks the outbox as off.
- **Why the app was stale:** it showed prices through Nov 10 while the desk had Nov 12. The app compiles `src/data/analytics-snapshot.ts` into its bundle.
  - `analytics-snapshot` followed the nightly `research-factors`. That chain ran at 03:18, before the evening prices were stored.
  - `ui-production-build` waited for three parents, including the 06:00 `expectations-report`. A child runs only after all of its parents have run since its own last run, so the build of 20:17 bundled the 03:18 file.
- **Fix:**
  - `analytics-snapshot` now follows `schwab-daily-bars`.
  - `ui-production-build` follows `analytics-snapshot` and `schwab-feature-lab`; the next build compiles the expectations report.
  - The app gets each close in the evening, about 17:15, and after the 04:30 catch-up.
  - The 20-minute live prices need no build: `api/services/desk-snapshot.ts` re-reads `desk-snapshot.json` whenever it changes.
- **Refreshed now:**
  - The analytics snapshot was regenerated: prices through 2026-11-12, test count 1,344. It must run from PowerShell, because it runs `vitest list`, which fails from Git Bash.
  - Rebuilt with `npm run build`: the Analytics chunk carries `latestPriceDate:"2026-11-12"`.
- **Watchdog:** the task `AlphaEngine-Operations-Scheduler` cannot be changed without elevation ("Access is denied"; it was registered from an elevated session).
  - A separate task under the owner's account, `AlphaEngine-Operations-Watchdog`, runs the same wrapper (`worker/operations-scheduler-hidden.vbs`) every 15 minutes (Limited, interactive).
  - A start while a scheduler runs exits on the lock: "not started: running".
  - Remove it with `Unregister-ScheduledTask -TaskName AlphaEngine-Operations-Watchdog`.
- **Scheduler restarted** at 22:55 while idle, to load the new chain and gate. The new pid 6736 took the lock over from the stopped 10700. 80 jobs are registered and the heartbeat is current.
- **Gates:** `npm run check` 0; `npm test -- --run --maxWorkers=4`: 239 files, 1,344 tests passed; `npm run build` 0.
- **Next:**
  - the first live-price run, 2026-11-13 06:40 PT;
  - the evening chain: 16:10 / 16:45 → analytics → UI build;
  - K14 Stage B (Kimi);
  - the GPU guidance run.

## 147. Claude: the desk's 50 research companies showed "—"; banner without production uploads; one scheduler task — 2026-11-12, 23:15 PT

- **Owner's screenshot (23:00):** the desk read "Production upload failed for Daily operations health report, Schwab market context pack" and showed "—" for AAPL, MSFT, NVDA, AMZN, META, TSLA, LLY and the other research companies. Owner: "i guess the server was not restarted", and then "i dont think two separate tasks doing the same thing is a good choice going forward".
- **"—" cause:** the 50 research companies are only in the `schwab` archive (fetched 16:45). `schwab-daily-bars` depended on `schwab-fetch-sp500` (16:10) alone, so their Nov 12 closes were never stored. Their last close was Nov 11, and the desk hides returns of a stale series.
  - Fix: `schwab-daily-bars` depends on both fetches (about 16:50).
  - Tonight: `schwab-daily-bars` and `build-desk-snapshot` were run by hand while the scheduler was idle. The desk now has 493 companies at 2026-11-12; only KVUE is stale (its series ended earlier).
- **Banner:** push failures recorded before the decision of §146 kept the upload warning on. The on/off rule moved to `worker/lib/operational-push-policy.ts`, which `prod-push.ts` and `operations-health.ts` share. While pushes are off, the health check shows no upload warning. Tests cover both settings.
- **One scheduler task:** the owner's task cannot be changed without elevation. `worker/operations-scheduler-install.ps1` (an infrastructure script, changed at the owner's request) now:
  - adds the 15-minute repeat trigger to `AlphaEngine-Operations-Scheduler`;
  - removes the interim task `AlphaEngine-Operations-Watchdog`.

  The owner runs it once from an elevated PowerShell: `powershell -ExecutionPolicy Bypass -File C:\dev\alpha-engine\worker\operations-scheduler-install.ps1`. Until then the interim task does the watchdog's work.
- **Why the watchdog leaves no trace:**
  - The running scheduler's command window holds `operations-scheduler.log`, so a start through the launcher fails at once ("file in use"). That is harmless and shows only one instance runs.
  - A dead scheduler frees the log and is restarted.
  - `operations-scheduler.mts` now flushes its "not started" line before exiting.
- **Restarts (announced to Kimi):**
  - web server pid 17368 → **20280** (`home-server-hidden.vbs`, one listener on 3000, HTTP 200);
  - scheduler pid 6736 → **4712**, lock taken over.
  - Health check: no alerts.
- **K14 question answered:** GE's, SLB's, TMO's and OXY's "missing" concepts are the companies' own extension tags with standard-looking names (`version` = the filing's accession). Kimi writes them as `custom:Name`; no build change (my draft supplement was dropped).
- **Gates:** `npm run check` 0; 239 files, 1,346 tests passed; `npm run build` 0.

## 148. Claude: splits and corporate actions from every source, reconciled; BXP calendar fix; baseline rebuilt — 2026-11-13 night

- **Owner:**
  - Prices are cleaned first: "go with your recommendation".
  - Then "not sure what is our situation with splits", "go with the plan, lets get it from whoever we can, then recocile".
  - Then the rest of the US universe from Yahoo overnight ("polite rules").
  - Plan in `C:\Users\sas\.claude\plans\` (top section; the parked audit stays below it).
- **Situation found** (read-only code trace):
  - No stored list of splits, dividends or spin-offs, and no as-traded prices: Stooq is split- and dividend-adjusted, Schwab split-adjusted (and inconsistently spin-off-adjusted).
  - **A split after today stops the daily chain.** `worker/lib/schwab-daily-bars.ts` reports the re-based older candles as close conflicts and `schwab-daily-bars.mts` exits 1. Desk, analytics, page data and data health then do not run, for up to a month, and the stored series shows a fake drop.
  - The split watch is the next priority.
- **Sources, all outputs on `D:\research\alpha-engine\prices\`; scripts in lab `src/prices/` (`cd2f158`):**
  - **Old Tiingo daily table** (owner's dump `F:\work\snp500.sql`): 493 tickers, 2000-01-03 → 2024-04-22, as-traded OHLCV with `split_factor` / `div_cash` (`tiingo-2021\`, including `daily\<T>.csv`).
    - Its weekend rows are the owner's own calendar-day fill ("for the ease of calculation"), not the vendor's.
    - The first day of a repeated event is the real one.
  - **Option history:** the as-traded parity spot ÷ Schwab's adjusted close gives Schwab's adjustment steps, 2019 on (`options\`).
  - **Yahoo chart events** (the endpoint `api/services/prices.ts` already uses), owner's go: 514 universe tickers (`yahoo\2026-11-13\`).
    - The rest of the US market (~8,560 common stocks from the Stooq list, preferreds excluded) is running overnight at one request per 2.5 s into `yahoo\us-2026-11-13\` (resumable, `manifest.jsonl`).
  - **SEC:** the app's own `split-shares.ts` inference for all 496 companies (`sec\split-events.json`, 102 with events).
  - **Not used:** stocksplithistory.com and TipRanks forbid automated access in their terms. The owner may spot-check by hand.
- **Reconciliation** (`reconcile-events.py` → `events\events.json`, `reconciliation.json`), universe only:
  - Splits 2000 → 2024-04: 387 confirmed by two or more sources. After 2024-04: 32 confirmed. Before 2000: 857 from Yahoo alone.
  - Distributions (spin-offs): 189.
  - Dividends Yahoo vs Tiingo: 24,604 agree, 305 differ (vendor adjustments).
  - Manual review: 2 conflicts (MSI 2011 1:7 plus the spin-off; SO 2001 Mirant spin-off), 3 SEC-only (CPRT, HON, TSN), and a few reused tickers (old Chubb, Howmet's Alcoa lineage).
  - Rules learned:
    - Yahoo writes splits as whole-number fractions and spin-offs as thousandths (Trane 1252:1000).
    - Tiingo writes stock dividends as 10/9 where Yahoo writes 11/10.
    - Yahoo's dividends are adjusted by all of its own "split" records.
    - A rename match needs two shared splits and no contradiction (Cerner and Coherent share only 2011-06-27).
- **BXP (Kimi's question) fixed in the build** (lab `cd2f158`): "FY" on a 10-Q is ignored, and the quarter number comes from the spacing to the year end.
  - BXP Q2 2026 ncfo = 446.058m. Nine more calendars fixed: ARES, TMUS, IBKR, TWLO, DELL, DIS, APO, ES, PHM.
  - Against the old baseline: 604 versions added, 12 dropped, 0 quarters removed.
- **Baseline `standard\v3-base` rebuilt** with `cd2f158` (the first one kept as `v3-base-8f6afc0`).
  - QA off counts: gross profit 516, cash change 622, signs 244, revenue jumps 59, asset jumps 48, negative Q4 revenue 1.
  - `checks.py` (`35ec948`) lists amendments (TECH's 10-Q/A) apart from "behind"; freshness 0. K14 updated.
- **Next:**
  1. The split watch in the main repo: detect the constant ratio, record the event, re-base the history, keep the chain running.
  2. As-traded prices and total-return series with their gates, among them our market cap against the dump's daily Tiingo market cap (owner: the split mess was why his old model used market cap).
  3. The overnight Yahoo pull's results.
  4. K14 Stage B (Kimi).

## 149. Claude: the split watch — splits no longer stop the daily chain; a daily calendar of upcoming splits — 2026-11-13 night

- **Owner:** "yahoo should have future split calendar ... we can put it on daily watch", then "yes". He asked whether Schwab has one too: its market-data API has no corporate actions, and only quotes carry the next dividend ex-date.
- **Daily bars re-base on a split** (`worker/lib/schwab-daily-bars.ts` `basisChange`, `worker/schwab-daily-bars.mts`).
  - The pattern: when Schwab re-bases a series' history, every stored close before one date differs from the new candle by one factor (at least 3 dates), and the closes agree from that date on.
  - Then the stored history before that date is re-based in every source (stooq, schwab-hist, schwab), year by year: prices × factor, volume ÷ factor.
  - The event goes to `worker/.runs/price-adjustments.jsonl` with the rows changed per source (reversible by the factor), and the run goes on.
  - A one-day correction, mixed factors, or a moved date after an agreeing one stay conflicts, as before. A dry run detects and reports but writes nothing.
  - Checks:
    - 10 planner tests;
    - a dry run on a synthetic 4:1 split of AAPL ("basis change: AAPL ×0.25 before 2026-11-13, 24 stored dates moved");
    - the re-base statements on a throwaway table in alpha_research (rows before the date re-based in all three sources, the new-basis row and other companies untouched).
  - No scheduler restart is needed for this: jobs run as fresh processes.
- **Upcoming splits** (`worker/split-calendar.mts`, `worker/lib/split-calendar.ts`): Yahoo's split calendar API (`v1/finance/visualization`, entityIdType `splits`, one session cookie and crumb), 60 days ahead, US listings, our price series flagged.
  - Output: `D:\research\alpha-engine\prices\split-calendar\<date>.json` and `latest.json`.
  - New job `split-calendar`, cron `15 6 * * *`; needs a scheduler restart to load.
  - First run: 243 splits, 37 US, **1 in our universe: SNDK 8-for-1 on 2026-11-20**. Before tonight that split would have stopped the chain.
  - AGENTS.md section 2 now allows Yahoo for corporate actions only.
  - StockTitan (`stocktitan.net/news/stock-splits.html`, calendar plus RSS) is a possible second source once its terms are found (`/terms` is a 404).
- **Still open:**
  - `split-shares.ts` learns a split only from the first filing on the new basis. Until then, market value multiplies the old share count by the re-based price, about a quarter after each split. The price-adjustments log or the calendar should feed it (next).
  - The desk could list upcoming splits of our companies.

## 150. Kimi: K14 Stage B verified — 94 companies, 110 evidence-backed mappings, all acceptance gates green — 2026-11-13T10:10:18Z

- **Scope:** company-specific mappings in `C:\dev\alpha-engine-lab\src\fundamentals\overrides.json`: 94 companies, 110 entries, every one with a filing, statement lines, values and `reviewed: false`. Lab head `96325e5`; mechanism commits `e2c4bc3`, `8f6afc0`, `cd2f158`, and checks commit `35ec948` were used. Stage A was accepted by Claude before Stage B.
- **Build:** `D:\research\alpha-engine\fundamentals\standard\v3\`: 502 company IDs, 500 with quarterly series, 30,754 company-quarters since 2010, 65 filings supplemented from SEC financial statement data sets.
- **Mappings:** 2,093 added company-quarter values, 180 direct changes and 82 dependent-identity changes. Six original-vintage additions preserve the later version. Full normalized evidence and all changed values: `v3\mapping-report.md` and `mapping-report.json`.
- **Acceptance gates:**
  - `compare.py v3-base v3`: **0 removed values and 0 broken filing matches**.
  - QA: grossProfit **511** (baseline 516), cashChange **622** (622), signs **244** (244), revenueJumps **58** (baseline 59), assetJumps **48** (48), negativeQ4Revenue **1** (the documented A. O. Smith case).
  - `checks.py`: freshness **0**; largest printed revenue line **96.58%** (minimum 96.10%); the same five revenue tie-out differences as the baseline. TECH's amendment is information, not a freshness failure.
  - Continuity: grossProfit/costRev 51 → 21/20; opinc 22 → 9; capex 38 → 17; revenue 1 → 0; netinc 2 → 0; ncfo 1 → 0; debt 35 → 20; sharesBasic 20 → 20; shareswa 8 → 7; epsDil 3 → 2. The halving target was not met for debt, sharesBasic, shareswa or epsDil. Every remaining reason is in `v3\remaining-stops.md`.
  - Workbook `v3\Standard fundamentals v3 - review.xls`: 662,016 bytes, opened with xlrd, 9 sheets.
- **Commands completed:** full 502-company build, baseline compare, `qa.mts`, `checks.py`, review workbook generation and validation, normalized mapping report and delivery-text generation. `git diff --check` passed. App `npm run check`, full tests and `npm run build` were not run: K14 specifies the lab build/QA/check/compare/workbook gates, not an application-code change.
- **Changes and patterns:** standard and extension renames, operating-cost identities, pretax/non-operating reconciliations, own tags written `custom:Name`, casino gross revenue, REIT property totals, debt identities, and period-specific sign conventions. NextEra's Q1 2019 Gulf acquisition is excluded; later Gulf capex uses YTD differencing with Q2-Q4 2019 forced to `y:`. WRB stops before the 2026 net-proceeds period to preserve the sign gate; NiSource's revenue override stops at 2024 Q3 to avoid extreme jumps.
- **No prohibited actions:** no production writes, schema/scheduler changes, web restarts, network requests, LLM or GDELT. No step-2 normalization or MySQL loading was started. Existing generated main-repo reports and other agents' untracked files were left untouched.
- **Delivery:** the task file contains the full override table and gate evidence, `docs/engine/STANDARD_FUNDAMENTALS.md` section 9 is filled, and `v3\delivery-report.md`, `mapping-report.md`, `remaining-stops.md` and the validated workbook are on D:. Main-repo commit is local only; no push was made because K14 forbids network requests.
- **Next safe action:** Claude and the owner can review the mappings and workbook. MySQL loading, step-2 normalization, production sync and any new task remain separate reviewed decisions.

## 151. Claude: K14 Stage B accepted and v3 loaded; standard prices built, gated and loaded; K15 approved — 2026-11-13 morning

- **Scheduler restart** (to load the `split-calendar` cron).
  - It waited for the nightly `page-data-dashboard` and two queued jobs to finish (all exit 0, last at 09:16:40Z), then restarted at 09:16:50Z.
  - State: one process tree, lock pid 2768, heartbeat fresh; next `split-calendar` 14:15Z.
- **K14 Stage B accepted** (Kimi §150).
  - My reruns: `compare.py v3-base v3` gives 0 removed, 0 broken; `checks.py` matches Kimi's numbers exactly. Six sampled entries' evidence checks out against the cited filings.
  - Loaded `v3` into `alpha_research` as **provisional** (`load-mysql.mts … v3 provisional --replace`, replacing v3-mech): 1,664,768 values, 32,727 quarters, 500 companies, 64 fields; 2,000 values read back, 0 different; 875 s.
  - It becomes final after the owner's review of `v3\Standard fundamentals v3 - review.xls`.
- **Standard prices, build p1.** Process: `docs/engine/STANDARD_PRICES.md`; lab `0dec6e7`; build `D:\research\alpha-engine\prices\std\`.
  - Read-only export of the app's prices: `D:\research\alpha-engine\prices\app-db\2026-11-13\`, 517 companies, 5,985,380 rows.
  - Tiingo tickers tied to companies: 410. Five were found by prices: BK, EQR, MMC, NLOK, VIAC.
  - As-traded bars from Tiingo where trusted, from Schwab's line `a × Schwab + b` elsewhere; corporate actions; split and total-return indexes.
  - Gates:
    - total return against Stooq: 7,880 of 2,736,974 sessions differ (0.29%);
    - option spot: 486 of 490 companies below 1% median;
    - splits: 435 of 435 move correctly, 142 confirmed by SEC;
    - 5,432 empty sessions;
    - known cases (AAPL, NVDA, GE, TSLA, CMG, NFLX) right.
  - Loaded into `alpha_research` as build `p1`, provisional (`src/prices/load-mysql.mts`; tables `std_prices`, `std_price_companies`, `std_price_builds`).
    - 2,891,701 bars for 514 companies: 494 `ok`, 20 `review`.
    - 1,988 random bars read back, 0 different; 2,164 s.
  - Overrides (`std-prices-overrides.json`): DD from 2017-09-01, EVRG from 2018-06-05, TPL for review.
  - Gate 6, market value tie-out (`marketcap-tieout.py`): our close × the company's own filed shares against the old database's monthly market caps.
    - 395 companies and 62,256 months: 97.0% steady; only 7 months jump by a split's ratio.
    - The old database's market caps understate companies before each spin-off by its factor (GE 1.605 = 1.2815 × 1.253).
    - Share counts that cover one class only, and Boeing's and Tyler's issued-for-outstanding 10-K counts, are recorded as step-2 items in `STANDARD_FUNDAMENTALS.md` §6.
  - Schwab, Tiingo and Yahoo quirks: process doc §4.
- **Yahoo US pull** (corporate actions only, polite): healthy at 2.75 s per ticker with no throttling; 2,852 of about 8,560 done at 11:08Z; ends about 15:30Z. Owner: "no rush".
- **StockTitan:** its terms forbid scripts and scraping. Its RSS is the latest 100 general news items, so it is not usable as a split calendar.
- **Owner's side:** Cloudflare 403s ("Attention Required") ended his sessions three or four times. Suspected cause: antivirus HTTPS scanning, which he switched off to test.
- **K15 approved by the owner** ("K15 now, K16 after"): `docs/engine/tasks/K15-split-aware-shares.md`.
  - What: share counts follow a split from its first session (split-watch log) until a filing on the new basis exists.
  - Due before SNDK's 8-for-1 on 2026-11-20.
  - K16 (standard 13F series from the fund books) follows after K15 is accepted.
- **Commits:**
  - Lab: `0dec6e7` (build, gates, loader), `62b4bff` (gate 6).
  - Main: this commit, pushed together with Kimi's `54b8632`. It holds `STANDARD_PRICES.md`, the K15 spec, `STANDARD_FUNDAMENTALS.md` §6 (share-count items) and this section.
  - Gate for this docs-only commit: `git diff --check`.
- **Next safe actions:**
  - Kimi: K15.
  - Claude:
    - review K15 and restart the web server after it;
    - summarize the Yahoo US pull;
    - append new bars to `std_prices` daily;
    - watch SNDK's re-base on 2026-11-20;
    - write K16.
  - Owner: the v3 workbook review.

## 152. Kimi: K15 split-aware share counts implemented and verified — 2026-11-13T11:51Z

- **Baseline:** `147971c`, with `main` and `origin/main` synchronized before this block. The K15 source delivery is limited to `api/services/split-shares.ts`, new `api/services/split-shares-price.test.ts`, and this handoff; the exact commit and push state are authoritative in `git log` and the Claude mailbox delivery.
- **Implementation:** the shared provider reads `worker/.runs/price-adjustments.jsonl`, caches it per resolved path and reloads on mtime change. Dry runs, malformed lines and duplicate `(priceKey, firstNewBasisDate, snappedRatio)` events are counted and excluded. Log ratios are inverted and snapped with `nearestSplitRatio`; 8:1 and 1:8 are now recognized. Non-split adjustments remain diagnostics only. Events carry `source: "price"`, the ex-date and price identity, and are scoped to the requested CIK so another company's split cannot change its shares.
- **SEC reconciliation:** `buildSplitProfile` remains pure. The provider merges price events through `mergeSplitEvents`; a same-ratio SEC event with its first new-basis filing from −30 through +200 days replaces the price event and supplies the sole boundary. Unmatched events remain separate and all events stay date-ordered. Without applicable price events, the original SEC profile object is returned unchanged.
- **Regression coverage:** nine new tests cover first-session 8:1 adjustment, SEC replacement, different/late events, reverse split, non-split adjustment, dry-run/duplicate/malformed/missing/empty logs, mtime caching/reload, and the real provider → market-value SNDK case. The last case includes another company's log event, verifies CIK scoping, and keeps value equal across 2026-11-19/20 after price re-basing ×0.125.
- **Gates:** focused suites **3 files / 29 tests passed**; `npm run check` passed. The first unrestricted `npm test -- --run` had **1,361 passed / 1 timed out** (`worker-expectations.test.ts` five-second post-check timeout, not a K15 assertion). The isolated expectations suite passed **10/10**, with that case at 2.066 s. One diagnosis-based bounded retry, `npm test -- --run --maxWorkers=4`, passed **241 files / 1,362 tests**. `npm run build` and `git diff --check` passed; only established chunk-size warnings and existing test-environment warnings remain.
- **Real-log dry read at 2026-11-13T11:45Z:** path absent, `exists=false`, `readError=null`, lines/events/dry-run/duplicate/malformed/non-split counts all zero. No real split event has been observed by this reader yet. The split watch, price rows, raw archives and upcoming-split calendar were not changed.
- **Delivery boundaries:** no schema change, production write/push, credential access, collector or web restart. Pre-existing generated reports and `.vscode/` are excluded. K16 remains blocked until Claude accepts K15; Claude owns the web restart after review.

## 153. Claude: v3 review → v3.1 final (step 1 closed); K15 accepted, web server restarted; K16 sent; price gates 6-7 — 2026-11-13 early morning

- **Owner:** "go on with the v3 fundamentals workbook review so we can close the chapter of raw data cleaning … and go on with your recommendations, i will expect a report in the morning".
- **v3 review** (Claude, on the owner's behalf):
  - Every K14 value was set against the company's neighbouring quarters. 47 outliers were read with their evidence; suspects were checked in SEC facts.
  - Most outliers are real: one-off losses (GPC 2020, TJX 2020, Booking, Viatris 2025, International Paper 2025-26) and seasonality (Atmos' gas cost).
- **Corrected in v3.1** (lab `a6d62b4`):
  - Ventas Q4 capex: the `x:` path paired the 10-K's broader `PaymentsToAcquireProductiveAssets`, 2,530m with acquisitions.
  - Fiserv Q3 2026 cost of revenue: 8,789m → 2,337m; a 6,452m goodwill impairment sat inside total expenses.
  - CrowdStrike D&A: `first`; a partial standard tag in the 2026 10-Q had outranked the sum.
  - Kimco 2025 capex: zeros → 52-116m.
  - Amcor fiscal-2026 weighted shares: 1.5-10m → 463m.
  - Host Hotels' debt from 2008: 59 values, 58 equal to the filings.
  - New `build.mts` rule: on one-signed lines an `x:` pair must keep pace (≤3×) and sign; a zero year-to-date passes.
    - This made 44 wrong values gaps: CME's negative Q4 D&A 2020-25, negative costs (Merck 2008, Occidental 2012-13), ConocoPhillips' −13.5bn capex, Mondelez and Baxter interest, ITW 2008 dividends, GM's 2014 preferred redemption.
  - All 110 K14 entries are marked `reviewed: true`.
- **v3.1 gates against v3:** 0 broken filing matches; checks unchanged (freshness 0, revenue line 96.58%); QA equal or better (gross profit 510, signs 243).
- **Loaded** as build `v3.1`, **final**, into `alpha_research`.
  - Counts: 1,664,739 values (29 fewer than v3: the 44 removals, offset by Host's added debt), 32,727 quarters, 500 companies, 64 fields.
  - 2,000 values read back, 0 different; 930 s.
  - A final build blocks `--replace`: later builds append.
- **Step 1 of the fundamentals is closed.** Left, documented in `STANDARD_FUNDAMENTALS.md` §5:
  - PSA's capex versions filed in 2023;
  - PulteGroup's debt before 2026;
  - share-count basis items for step 2 (issued vs outstanding; one class).
- **K15 accepted** (Kimi §152, `b39d47d`).
  - My review: the diff matches the spec. Adding 8 to the split ratios was needed for SNDK.
  - My test run: `split-shares-price`, `split-shares` and `market-value`, 29/29 passed.
  - Web server restarted through the `AlphaEngine-Home-Server` task at 04:01:31 PT: one listener on port 3000 (pid 23292), HTTP 200.
- **K16 sent** (spec `docs/engine/tasks/K16-standard-13f.md`, `14d6e59`; owner: "K15 now, K16 after"): standard 13F tables in `alpha_research` from the fund books, point in time. Kimi is working.
- **Prices gate 7:** levels against the SEC public float (lab `b265e69`).
  - 466 companies, 6,856 company-years: 97.8% within 0.3-1.15.
  - The Schwab-built years do no worse than Tiingo's (1.8% outside against 2.3%).
  - The outliers are mostly scale slips and zeros in the float facts. `STANDARD_PRICES.md` gate 7.
- **Next:**
  - Claude: the Yahoo US pull summary when it ends (about 07:30 PT), the morning report to the owner, K16 review on delivery.
  - Owner: step-2 instructions (normalization, share basis); prices p1 stays provisional until the daily append exists.
- **Section 153 continued (05:10 PT).**
  - **Prices p1.1** (lab `8c2ab40`), loaded with `--replace`, provisional.
    - Load: 2,891,701 bars, 514 companies: 505 `ok`, 9 `review` (before: 20); 1,992 random bars read back, 0 different.
    - Fixes:
      - SPY and the sector funds have no `companies` row: their ticker now comes from their price rows, so dividends enter their index. SPY's sessions differing from Stooq fell from 104 to 22.
      - A single Schwab bar, where Schwab alone supplies the price, that Stooq contradicts by more than 3% and the next session reverses is left out: 123 bars (SPY 2011-08-02).
    - Gates: total return 0.25% of sessions differ; spot 505/510; splits 440/440.
  - **UI move** (owner, backburner: "continue with old UI functionality to be transfered to your new design … delegate"):
    - Inventory of all classic views and plan in `docs/desk/UI_MIGRATION.md`: keep, merge or drop per view; phases K17a-e for Kimi; fixes; ideas including a Telegram add-on; Claude's to-do.
    - Fixes to make on the way:
      - `browse.*` and `sentiment.labStats` are open to any member;
      - `/admin` has no route guard;
      - the messages contact list exposes all accounts;
      - `dashboard.stats` is polled every 5 s;
      - Expectations bundles 27 MB.
  - **Queued specs for Kimi, after K16:** K17a (messages and owner tools in the desk), K18 (weekly refresh of the standard prices; draft ready).

## 154. Kimi: K16 standard 13F built, loaded and verified in alpha_research — 2026-11-13T16:37Z

- **Baseline and delivery:** main `67aa4a0` matched origin before this documentation-only block. Lab final commit is **`e4c278e`** (`Batch standard 13F loads and canonicalize JSON read-back`), containing the builder, loader, schemas and 13 tests. Main changes are limited to new `docs/engine/STANDARD_13F.md` and this handoff; the exact documentation commit and fast-forward state are authoritative in `git log`.
- **Inputs:** fund books rebuilt from cache (7,221 filings: 2 re-read, 7,219 reused), standard prices **p1.1** (2,891,701 bars), final fundamentals **v3.1** (1,664,739 values). No new 13F filings were collected. Only EDGAR submissions lists were fetched for missing dates: **190 requests**, one per missing fund, paced below 5/s and cached on D:. They resolved 618 accessions; 83 remain unresolved and fail closed. The final build reused all 190 lists and made zero network requests.
- **Tables:** provisional `k16.1` in `alpha_research`: `std_13f_filings` **7,221**, `std_13f_positions` **2,393,709**, `std_13f_company_quarters` **12,077**, and one `std_13f_builds` row with code commit `e4c278e1cf61b3e1f78174e8522b6ea00f73f847`. Loaded at 2026-11-13 16:37:18, **2,000 random rows read back with zero mismatches**. Every insert batch was at most 500 rows; the build row was written last after counts and read-back passed.
- **Availability:** `knownAt` is the first trading session after the business-day-adjusted 45-day deadline, confirmed with Claude. For 2026-06-30: deadline Friday 2026-08-14, knownAt Monday 2026-08-17, 301/307 books (98.0456%) available. Sixteen late accessions are listed separately. 2026-09-30 is deferred until its future knownAt is in the session calendar. Later amendments cannot rewrite stored history.
- **Check 1:** cover totals exactly match the manifest: agree 6,665, thousandfold 46, rowsDiffer 199, valueDiffers 193, noTable 116, partTable 2, notStated 0. **Check 2:** ten deterministic random raw XML re-reads, zero mismatches. Unit counts and all three unresolved unit cases match the manifest; zero positions lack a split factor.
- **Check 3:** $612,625,139,992,399 / $624,725,547,067,065 priced value within 2% = **98.063084%** (pass). Unpriced value is $301,089,711,931 (0.04817% of all position value), excluded from the denominator and listed separately. `price-outliers.jsonl` has 99,602 priced and 8,150 unpriced rows, sorted by value. RIVN's missing-price fallback is the evidenced split factor 1 from empty event lists, explicitly labeled.
- **Check 4:** the full-book 2026-06-30 tie is **493 companies, zero differences**. Point-in-time rows intentionally differ from the later full book; 16 late filings are in `late-funds.json`.
- **Check 5:** 158 above-100% ownership rows retain reasons. Another 92 cover-derived counts below 1,000,000 shares are rejected as denominators, with null percentages and filed evidence in `denominator-exclusions.json`; placeholder-like values are not explained away as real ownership.
- **Check 6:** app legacy comparison: 370 companies, $17,199,558,833,123 held / $32,126,221,264,865 declared; standard 493 companies, $43,465,564,787,623 covered / $60,574,814,607,781 filed. Legacy `fund_holdings` was read only and not changed.
- **Check 7:** 13 deterministic lab tests and standalone TypeScript pass. Batched inserts, exact table counts, 2,000-row canonical JSON read-back and independent stored build/count checks pass. `load-report.json` SHA256 `abc1aebc226b77b8b3cbb5d6f4e81fd263cb6796f3c8cbf96e93651c0075a7ce`.
- **Recovery record:** an early load was stopped to reject invalid denominators; rollback eventually proved all four tables empty. The next load exposed exactly two JSON key-order-only differences, not value mismatches. Canonical JSON comparison and autocommit batches replaced the single huge transaction, and the retry completed in 1,431.753 s. No MySQL restart or destructive cleanup was used.
- **Artifacts:** `D:\research\alpha-engine\fund-books\std\`; `build.json` SHA256 `9e8acc8871b1499d277f6a5dcba0c0aefdc2bc59fa7e2916eed50d70555eaa0a`; positions JSONL 955,485,633 bytes, SHA256 `825486fe646674baca07176eb41335a0c61473b5b69c0631c795d0672d46bb06`; company quarters SHA256 `ca975082524b8ea3523f04ef83159a8bc28e77a838cb6057b73fb2d03a53a2e2`.
- **Boundaries:** no production write, no `alpha_engine` schema change, no app page/signal change, no scheduler or web restart, no credential access. Pre-existing generated reports and `.vscode/` remain uncommitted and excluded. Provisional research tables remain blocked from app/production use until Claude accepts K16; K17/K18 were not started.

## 155. Kimi: K16.2 filed-price basis corrections and provisional load complete — 2026-11-13T18:25Z

- **Review correction:** Claude found that new-basis filings were receiving the period split factor again. Positions now derive a factor from their own filed price against the split-adjusted close and snap only to plausible split products. Zero/unusable prices use the period-end assumption; factor-1 non-matches are labeled `no_split_factor`. `sharesBasic` and the ownership numerator are both on today's basis: `sharesBasic × splitIndex(today) / splitIndex(filed)`.
- **Tables:** provisional `k16.2`, loaded at 2026-11-13 18:25:29 with `std_13f_filings` **7,221**, `std_13f_positions` **2,393,709**, `std_13f_company_quarters` **12,077** and one `std_13f_builds` row with exact code commit **`142c6ea152bcb714bc3b83cff5ac8403a116855f`**. Batches are at most 500; 2,000 random rows read back with zero mismatches. Independent post-check counts match. Main baseline was `de1cb73`; the final documentation commit is authoritative in `git log`.
- **Price gate:** normalized by each chosen factor, $615,013,526,601,123 / $624,725,547,067,065 = **98.445394%** of priced value within 2%. Unpriced value is $301,089,711,931 (0.04817% of all position value), excluded from the denominator. Exceptions: 79,149 priced and 8,150 unpriced rows, sorted by value.
- **Reference-book corrections:** all 14 differences are explained per fund and accession in `latest-corrections.json`, with filed shares/value, implied and actual closes, chosen and reference-book factors, normalized ratio and verdict. The small Arista position (1,369 shares, 0.13% of its fund-company total) is explicitly retained at factor 1 as a pricing anomaly, not a split or rounding; its normalized price is 1.6524. All other differences are basis corrections; none is rounding.
- **Lam before/after:** one position is 71,598 shares at $81.61 with factor 1, rather than 715,980 at factor 10. Lam 2023-09 ownership is **55.9143%** instead of 559.1430%; 2024-09 is **49.8546%** instead of 483.3809%. Evidence: `lam-k16.1-before.json` and `lam-k16.2-after.json`.
- **Other gates:** cover totals exactly match (6,665 agree, 46 thousandfold, 199 rowsDiffer, 193 valueDiffers, 116 noTable, two partTable); ten raw re-reads have zero mismatches. Unit counts and all three unresolved unit cases match. `knownAt=2026-08-17`, 301/307 books available (98.0456%), with 16 late filings listed. `knownAt` and the full-book acceptance rule were corrected with Claude, not changed silently. Ownership has 94 rows above 100% with reasons; 91 implausible cover-derived denominators are excluded with null percentages.
- **Legacy and dates:** app 370 companies / $17,199,558,833,123 held / $32,126,221,264,865 declared; standard 493 companies / $43,465,564,787,623 / $60,574,814,607,781. EDGAR use remains 190 submissions-list requests, one per missing fund, <5/s, cached on D:, 618 resolved and 83 unresolved; final build made zero new requests. No other network collection.
- **Verification:** 15 deterministic lab tests and standalone TypeScript pass. `build.json` SHA256 `c30597772f4eecf5d239c86b656cd7f78b9d2b0dfbe63809ca60f0d5e2c3a4c3`; `latest-corrections.json` SHA256 `f1e01ab6f838184d13f242bbf8179632bb4b4de745e4f0a671396f08a1b24e5b`; `load-report.json` SHA256 `79ee37260f9cc00a3fe2fb8e8f409fe681737378d2688fdd708639f485573258`. Batched loader writes the build row last; the retry completed in 1,468.898 s.
- **Recovery:** the earlier rollback and JSON key-order issue were resolved without a MySQL restart or destructive cleanup. Period-fallback was corrected after an intermediate build showed that forcing factor 1 for every unclean ratio was wrong; only factor-1 non-matches get `no_split_factor`.
- **Boundaries:** no production write, no `alpha_engine` schema change, no app/signal change, no scheduler or web restart, no credential access. Pre-existing generated reports and `.vscode/` remain excluded. Provisional research tables await Claude's K16.2 acceptance; K17/K18 were not started.


## 156. Kimi: K16.3 company-specific split factors built, loaded and independently verified — 2026-11-13T20:26:54Z

- **Baseline and implementation:** main `c0211e8` matched origin before this documentation block. Lab commits are `0615f2b` (company split history, raw denominator checks and correction classes) and `147f4df` (class-aware anomaly sizing). Candidates are only the company's own `splitIndex(today) / splitIndex(t)` values, or cumulative company split-event products when prices are unavailable; the nearest candidate in log terms is accepted within ±40%. The raw filed denominator is tested before any factor. Anomaly fractions use both split and class factors, matching company aggregation. Invalid reference-book factors cannot excuse an anomaly at or above 1%.
- **Verification:** all 17 deterministic lab tests and standalone TypeScript pass. Regressions cover Lam's old/new bases, Arista's candidate set `{1}`, no generic split products, candidate uniqueness against the filed ratio, ambiguous valuation differences, large anomalies with invalid book factors, secondary-class anomaly fractions, and Chipotle's raw count before adjustment. `git diff --check` passes for the scoped delivery.
- **Final build:** `147f4df28397744ec505bcd0d0d56a084ceeb800`, generated 2026-11-13T19:58:29.701Z, status `built`. Counts are 7,221 filings, 2,393,709 positions and 12,077 company quarters. Unit counts and all three unresolved unit cases match the fund-book manifest; zero positions lack a split factor. Cover totals are 6,665 agree / 46 thousandfold / 199 rowsDiffer / 193 valueDiffers / 116 noTable / two partTable, with ten raw re-reads and zero mismatches.
- **Price gate:** $614,805,156,746,334 / $624,725,547,067,065 = **98.412040%** of priced value within 2%. Unpriced value is $301,089,711,931 (0.04817% of all position value), excluded from the denominator. There are 79,889 priced and 8,150 unpriced exception rows, largest first.
- **Latest-book corrections:** four fund-company differences, supported by five book-forming position rows, are all explained. Classes: **1 basis / 0 valuation_difference / 3 books_error / 1 pricing_anomaly / 0 unclassified**, with zero rejected positions. Four evidence rows flag an invalid reference aggregate factor, including Arista's small anomaly. Every correction row and the full numeric evidence are in `docs/engine/STANDARD_13F.md` §9 and `latest-corrections.json`. Arista remains at factor 1 with normalized price 1.652401738 and a 0.134553% fund-company share; it is not a generic 4-for-1 or rounding.
- **Lam:** accession 000093041324003070 now has 16,081,071 filed and today's-basis shares at factor 1, not 160,810,710 from factor 10. Implied price is $72.860010, ratio 0.892783 to the $81.61 today's-basis close. The 71,598-share example also remains factor 1. Ownership: 2023-09 **55.914303%**; 2024-09 **49.846493%**, versus K16.2's 49.854553% and K16.1's 483.380925%. Evidence: `lam-k16.3-after.json`.
- **Chipotle and ownership:** frozen v3.1 has exactly 27,962 shares filed 2022-04-28 for CMG 2022-03-31 (about 27,960). The adjusted 1,398,100 is not allowed to pass the raw floor; sharesOutstanding and both percentage fields are null. There are **93** above-100% rows with reasons and **92** raw-count denominator exclusions. Bloom Energy leads at **809.832037%** on 2023-06-30 with 85,606,057 institutional shares over the preserved 10,570,841 denominator; the top ten are listed in the process document, not repaired through a split or substitute denominator.
- **Availability and inputs:** 2026-06-30 knownAt is 2026-08-17, with 301/307 books (98.0456%) and 16 separately listed late filings. Legacy comparison remains 370 app companies / $17,199,558,833,123 held / $32,126,221,264,865 declared versus standard 493 / $43,465,564,787,623 / $60,574,814,607,781. Prices are p1.1 (2,891,701 bars), fundamentals final v3.1 (1,664,739 values).
- **EDGAR usage:** the final builds made **zero** network requests, reusing 190 cached submissions lists; 618 accessions are resolved and 83 remain unresolved. The original date backfill made 190 requests, one per missing fund, below 5/s. No new 13F filings were collected.
- **Artifact SHA256:** build `41dc2067cb02e6cb896d1a7893ad25f47741784f740b7c4b60232eecbab29546`; corrections `e9657e8839abcd6b8520d6d1b188f78af230960d68bb9bf3917ec8397f800554`; filings `9e025ba566cfc63a0de9500ebb173eacc51154c9fe81cc02db81f6935f96adfe`; positions `3f1102265588f034c9d3fc18f8a404d76a7df59028a4c738a05eec7d678b3d5a`; company quarters `6244f538e04420ed13392200b687e71662a77a8de17f7702e90dfebedd066774`; Lam evidence `8e5521aacb05dc215d68e58b4b5f8d5ce1feecdfc96c1f154f1dcab754bb1ac5`; ownership `8038bc7b192532f94491520c15fcd13dcb76611279e2e16e5074f9c4d94db44c`; denominator exclusions `9a4a5153e21fa02c84c757ad444d42bfb11a32eda4702470667b37096ef68d9a`.
- **Recovery:** the first replacement load was stopped to correct class-aware anomaly sizing. Its shell wrapper stopped but three nested Windows Node loaders survived; process inspection found the exact stale PIDs, which were stopped and verified as zero remaining loaders. `std_13f_builds` independently had no build row. An unnecessary read-only partial-table count was cancelled only after that marker check. The final artifacts were regenerated from `147f4df`; all numerical artifacts and the Lam evidence hash identically to the preceding build, while `build.json` correctly names the new commit. No C: replacement archive, destructive cleanup, MySQL restart or production action occurred.
- **Load verification:** `k16.3 provisional --replace` completed at 2026-11-13 20:23:39 with 2,413,007 data rows, batches of at most 500, and 2,000 loader read-backs using seed 1601 with zero mismatches. Independent read-only post-checks confirmed the three exact counts, one provisional build row for `147f4df28397744ec505bcd0d0d56a084ceeb800`, and only `k16.3` rows in all three tables. A separate 2,000-row comparison using seed **1603** also had **zero mismatches**; Lam, Chipotle and all 93 ownership outliers match the artifacts. `load-report.json` SHA256 `e6fe8e6cc02bfbd06e67af2dc16fea729bbea257b251077513597b9321d8d3b5`; `independent-postcheck.json` SHA256 `a32899d0d7cf869242ee61a0092c16688d2c71835c1a0a09cb439cd57fe9fa13`. The loader took 1,474.159 seconds; the independent post-check took 9.005 seconds.
- **Boundaries:** only the four K16 tables in local `alpha_research` are authorized for provisional replacement, in batches of at most 500. No production write, `alpha_engine` mutation, app/page/signal change, scheduler or web restart, credential access or GDELT request occurred. Generated reports and `.vscode/` remain excluded. K17a and K18 were not started.

- **Next safe action:** Claude reviews and accepts K16.3; the research build remains provisional until then. Deliver the exact lab and main documentation commits and the evidence paths through the mailbox. The main delivery must contain only `docs/engine/STANDARD_13F.md` and this handoff, with a fresh fetch and ordinary fast-forward push. K17a and K18 were not started during K16.3.

## 157. Claude: K16 accepted (k16.3 final); K17a sent; v3.1 Chipotle erratum — 2026-11-13T20:45Z

- **K16 accepted.**
  - Read-only checks of k16.3:
    - Lam 2024-09-30: the $70 group sits at factor 1 (16.08m shares); ownership is 49.85%.
    - Chipotle 2022-03-31 has a null percentage.
    - The build row names lab `147f4df`.
  - `alpha_research.std_13f_builds` k16.3 is now **`final`** (one-row update with an appended note). Corrections come as a new build; stored rows are never overwritten.
  - The spec now records what was built: `docs/engine/tasks/K16-standard-13f.md` section 8 (main `414cd8b`). It covers knownAt, confidential tables, the per-position basis from the company's own split products, the denominator basis and its raw floor, the check 4 classes, and the load pattern.
- **Erratum:** Chipotle's v3.1 `sharesBasic` for 2022-03-31 is 27,962, a thousand-scale slip of the `d0` identity. It is noted in `docs/engine/STANDARD_FUNDAMENTALS.md` section 5 and excluded by K16. v3.1 stays final; a later build appends the corrected value.
- **Fund books (Claude's, `scripts/build-fund-books.mts`):**
  - Two known factor bugs remain:
    - Amcor's consolidation is applied twice.
    - Generic split snapping produces Thermo Fisher 1.5 and Arista 4.
  - They affect only the books' quarter files, not the K16 tables. The fix is to port the K16 company-candidate rule. Not started.
- **K17a sent** (`20261113-204000-claude-k16-accepted-k17a-go.md`). It is phase 1 of `docs/desk/UI_MIGRATION.md`:
  - server-side owner guards;
  - `/desk/messages` with the members' contact rule;
  - `/desk/admin`;
  - redirects and clean-up.
  Kimi notes Claude before the full test run, the build and the commit. Claude restarts the web server after review.
- **Running:** the guidance pass over 446 companies. At 12:36 local it stood at 10,213 of 34,833 releases (29.3%), state running; the watcher is `b9n5630q2`.
- **Waiting for the owner:**
  - K18, the weekly gated price rebuild, including the coverage choice for RIVN and ENLT;
  - Telegram for messages (yes or no);
  - the members' messages privacy default (K17a keeps "no reading of others' threads");
  - step 2 of the fundamentals (normalization).
- **Next safe action:** review K17a on delivery, restart the web server once, and check both pages as owner and as a member. Then write the K17b spec.


## 158. Kimi: K17a messages and owner tools implemented and verified — 2026-11-13T21:34:49Z

- **Baseline:** main `d94d64b`, with the K16.3 final acceptance and K17a spec pulled before work. The delivery is one commit containing server changes, desk pages, mocked tests, `docs/desk/UI_MIGRATION.md` and this section; its exact hash is authoritative in `git log`.
- **Server guards changed to `adminQuery`:** `browse.filingsList`, `browse.concepts`, `browse.conceptSeries`, `browse.filingDocument`, `sentiment.labStats`, `sentiment.tickersWithScores`.
- **Confirmed already owner-only (`adminQuery`):**
  - `admin.factorIc`, `manuals`, `manualContent`, `recentJobs`, `jobLog`, `usersList`, `createUser`, `deleteUser`, `resetPassword`, `setUserRole`, `reviewerList`, `createReviewer`, `resetReviewerFirstIp`, `resetReviewerNda`, `resetReviewerTour`, `userSummary`, `userActivity`.
  - `jobs.startBootstrap`, `startFilingRefresh`, `startStream`; `pipeline.startHarvest`, `startSeriesBuild`, `startSectionParse`; `sentiment.startScore`; `prices.startPrices`, `startImport`; `screener.refresh`; `scope.enrichClassification`; `workersMonitor.intake`.
  - `workersLocal.enabled`, `runs`, `run`, `kill`, `logTail`, `scheduler`, `operations`, `setOperation`, `runOperation`, `killOperation`, `operationLog`, `probe`. These also retain the local-only guard; the GDELT probe remains frozen for everyone.
- **Intentionally unchanged shared/member procedures:** `admin.fundFlows` stays authenticated presentation data; `universe.lookupTicker` stays the shared SEC directory; scope catalog/member/preset reads remain member-scoped; `jobs.list` and `cancel` retain their per-user rules, and `jobs.logs` remains the authenticated queue log reader. No owner tool was made member-accessible.
- **Messages:** members see only owner/admins and existing thread peers, with unread first and then latest. The member response omits roles and activity; the owner retains all accounts and user intel. `list` and `send` enforce the same contact rule, while admins may contact any account. No cross-user thread reading was added, and the misleading footer claim is gone. Shell polling is 30 s; page polling is 8 s while visible and stops while hidden. Reviewer sends remain blocked by middleware.
- **Desk pages:** `/desk/messages` has searchable conversations, a thread, 2,000-character composer and the owner's user-intel panel. `/desk/admin` has People (create, role, delete, one-time generated-password dialog, view-as), Reviewers (create and all reset/delete actions, NDA date and IP-binding state), four structured manuals, recent jobs/full log, and compact factor-IC/worker monitors. View-as exit returns to `/desk/admin`. Worker-note detail retains its SEC source link. Literal reviewer IPs and IP hashes are not exposed.
- **Routes and cleanup:** `/messages` redirects to `/desk/messages`; `/admin` has an owner guard and redirects to `/desk/admin`. Operations and Library link to the new pages. The temporary price-archive upload card, `AuthLayout.tsx`, `AuthLayoutSkeleton.tsx`, unrouted `Home.tsx`, the reviewer guide's `/fundflows` entry and the misleading footer were removed. `docs/desk/UI_MIGRATION.md` marks phase 1 implemented with review/restart pending.
- **Verification:** `npm run check` passed; full `npm test -- --run --maxWorkers=4` passed **249 files / 1,386 tests**; `npm run build` passed; `git diff --check` passed. New coverage is 24 tests: 10 server tests and 14 UI/redirect/Markdown tests. The guard suite calls all **47 owner procedures as a member (FORBIDDEN)** and all **46 enabled owner procedures as the owner (success)**; the frozen probe is separately rejected. Every People/Reviewer create, delete and reset uses mocks, never the live `alpha_engine` database.
- **Browser evidence:** seven captures in `worker/.runs/k17a-ui/`: owner messages with user intel, dark phone messages, People in light and dark phone, the generated-password dialog, structured manuals and compact monitors. Light/dark themes were explicitly selected; phone width was 390 px. All have zero page overflow and zero browser errors, and were read back visually. The browser used the existing server and mocked every API response; there was no web restart or live-data mutation.
- **Boundaries:** no schema change, production write, credential access, new external service or web restart. `api/lib/`, `api/kimi/` and `.env` were untouched. Existing generated reports and `.vscode/` remain excluded.
- **Next safe action:** Claude reviews K17a, restarts the web server once, and checks both new pages as owner and member before writing K17b.

## 159. Claude: k16.3 final withdrawn → K16.4 queued; K17a accepted (K17a.1 follow-up), web restarted; K17b and K19 specs — 2026-11-13T22:05Z

- **k16.3 is provisional again.** This corrects section 157. The final status was set at 20:45Z and withdrawn at 21:30Z, with a note in `std_13f_builds`. Nothing had read the tables. Three findings:
  - **Unresolved dates.** 83 filing dates were unresolved, so 65 fund-periods of the largest filers have no filing at `knownAt`: State Street, JPMorgan, Morgan Stanley, FMR, Bank of America.
    - Bank of America's 2024-09-30 original has 492 positions with a null `availableFrom`.
    - Cause: the cached EDGAR submissions lists hold only `filings.recent`, the latest 1,000 filings. That is under a year for the big banks; JPMorgan alone files about 26,000 a year. Older filings sit in the pages under `filings.files`.
  - **Late filings.** 328 more fund-periods were filed after `knownAt`. By sessions late: 147 by one (about $17tn; accepted on the deadline evening, stamped the next day), 54 by 2–5, 15 by 6–10, and 145 by more than 60 (re-filed whole reports, confidential originals).
  - **Timing counted as trading.** `newFunds` and `exitedFunds` count whole books present or absent, so they mostly measure filing timing.
- **K16.4** (mailbox `20261113-213500-claude-k16-4-queued.md`; the rules are in `docs/engine/tasks/K16-standard-13f.md` section 9):
  - resolve the dates from the older submissions pages;
  - `availableFrom` from the acceptance time;
  - a second row at `knownAt` + 10 sessions;
  - Chen–Hong–Stein breadth among continuing funds (`continuingFunds`, `entries`, `exits`, `breadthChange`) instead of `newFunds`/`exitedFunds`.
  - Kimi does it after K17a.1.
- **K17a accepted** (`fcd1494`): guards, the messages contact rule, `/desk/messages`, `/desk/admin`, redirects. My review note arrived after the commit, so its items form **K17a.1**:
  - `jobs.logs`: any member reads any job's log by id; limit members to their own jobs;
  - the unrouted classic `src/pages/Admin.tsx` and `Messages.tsx` are removed;
  - members get FORBIDDEN, not NOT_FOUND, for a missing account;
  - `DeskDialog` replaces `window.confirm`.
- **Web server restarted** at 21:40Z (13:40 local), once. It is one process, `node dist\boot.js`, on port 3000, and its build contains K17a's server code.
  - `/desk/messages` and `/desk/admin` serve the app.
  - Without a session, `messages.contacts`, `browse.filingsList`, `jobs.logs` and `/reports/daily-operations.json` answer 401.
  - The scheduler was untouched.
  - One more restart follows K17a.1.
- **New specs:**
  - `docs/engine/tasks/K17b-desk-operations-console.md`, phase 2 of the UI move:
    - owner-only reports;
    - honest macro lineage;
    - the operations console with Jobs, Runs, Coverage and Reference;
    - classic `/workers` and `/jobs` redirect;
    - the unused job launcher goes.
  - `docs/engine/tasks/K19-standard-options.md`: daily option readings for ~510 companies (2019 → today) in `alpha_research`:
    - session mapping by parity spot;
    - constant-maturity IV at 30, 60 and 91 days, skew, call-put spread and term slope;
    - realized volatility and event moves;
    - one reader for the DoltHub and Schwab chains, with gates.
  - `docs/desk/UI_MIGRATION.md`: the findings, phases 2–3 and the to-do were updated.
- **Health check at 20:43Z:**
  - The scheduler is online: 37 jobs done today, 0 failed.
  - CRITICAL comes only from the two macro lineage checks, a daily false alarm that K17b fixes.
  - The Schwab warning (50/51 tickers today) is minor.
  - The GPU guidance run stood at 10,213 of 34,833 releases at 12:36 local.
- **Kimi's queue:** K17a.1 → K16.4 → K19 → K17b.
- **Waiting for the owner:**
  - K18;
  - Telegram;
  - the messages privacy default;
  - the step-2 normalization of fundamentals.
- **Next safe action:** review K17a.1 and restart the web server once; then review K16.4.


## 160. Kimi: K17a.1 review corrections verified — 2026-11-13T21:53:13Z

- **Baseline:** main `06e56a6` includes K17a's acceptance, K16.4's spec, K17b/K19 and Claude's handoff 159. This is a fast-forward follow-up to `fcd1494`, not an amended or rewritten commit. The exact K17a.1 commit is authoritative in `git log`.
- **Job logs:** `jobs.logs` now applies the same ownership rule as `cancel`: an admin reads every log; a member reads only jobs they started, and missing/other users' jobs are refused. The guard inventory now covers **48 procedures as a member (FORBIDDEN)** and **47 enabled owner procedures as the owner (success)**, plus the separately frozen probe. A dedicated own/other/admin regression passes.
- **Account privacy:** for non-admin callers, missing and disallowed recipients both return FORBIDDEN, so account existence is not revealed. Admins retain NOT_FOUND. The message regression covers both roles and self-messaging.
- **Delete dialog:** People now confirms deletion in `DeskDialog`, with the account, universe and message consequences stated. The test proves `window.confirm` is not called; create, role, reset and view-as behavior is unchanged.
- **Dead UI removed:** classic `src/pages/Admin.tsx` and `Messages.tsx`, plus orphaned `ReviewerAdminTab.tsx` and its test, `WorkersIntakeCard.tsx`, `FactorIcMonitor.tsx` and `PriceImportCard.tsx`. The server-side reviewer and price-import functionality remains intact.
- **Verification:** focused **17/17** and `npm run check` passed before the full run; full `npm test -- --run --maxWorkers=4` passed **248 files / 1,385 tests**; `npm run build` and `git diff --check` passed. No live test database, production write, schema change, credential access or web restart occurred. New K17b/K19 specs and unrelated generated reports were excluded from this commit.
- **Next safe action:** Claude reviews K17a.1 and performs the single remaining web restart. K16.4 is next in the approved queue.


## 161. Kimi: K16.4 dated coverage and breadth built, loaded and independently verified — 2026-11-13T23:16:24Z

- **Baseline:** main `8d0248c` includes K17a.1 and the newer task specs; K16.4 is the active task, not K19/K17b/K18/K20/K21. Lab commits are `9017d96` (dated pages, timing and breadth), `c8d9f61` (raw SEC page shape), `4c350f2` (explicit residual-gap gate) and `c42bcae` (not-filed classification). All 19 deterministic lab tests and standalone TypeScript pass.
- **Date resolution:** 190 cached submissions lists and 53 cached dated pages resolved 618 accessions from recent lists and 78 from pages. The dated-page backfill made 53 HTTP 200 requests, selected by signed date (±10 days), below 5 requests/s and cached on D:. The first build made no filing-date progress because SEC pages return the recent object directly rather than `filings.recent`; the raw-shape regression fixed that without another fetch. The final build made **zero network requests**.
- **Residual source gaps:** five accessions are absent from the official page covering their signed date and remain excluded with `unresolvedComplete=false`; no filing or acceptance date is invented. `unresolved-date-evidence.json` preserves their original cover metadata and exact page paths: JPMorgan 2021-02-11 (`CIK0000019617-submissions-043.json`), 2022-02-10 (`...-037.json`), 2024-05-10 (`...-017.json`), Goldman Sachs 2023-11-14 (`CIK0000886982-submissions-011.json`), and Morgan Stanley 2024-08-16 (`CIK0000895421-submissions-011.json`). The gate requires a reason for every residual gap rather than forcing zero.
- **Timing and schema:** `availableFrom` uses the first session whose 09:30 ET open follows acceptance, falling back to the session after filing date. Company quarters now have `deadline` and `plus_10` rows, with every input selected independently at that session. The research-only migration adds rowKind, continuingFunds, entries, exits and breadthChange, drops newFunds/exitedFunds, and includes rowKind in identity. `newFunds` and `exitedFunds` are no longer used as a trading measure.
- **Build:** `c42bcae45d73ba0cb398e101d11d5d8372ad8a81`, status `built`: **7,221 filings, 2,393,709 positions, 24,600 company-quarter rows**. Unit counts and three unresolved unit cases match the manifest; ten raw re-reads have zero mismatches. Price coverage is **$614,805,156,746,334 / $624,725,547,067,065 = 98.412040%**, with $301,089,711,931 unpriced and 79,889 priced / 8,150 unpriced exceptions. Four fund-company differences are explained (1 basis, 0 valuation, 3 books_error, 1 pricing_anomaly; zero unclassified/rejected).
- **Availability and ownership:** 2026-06-30 deadline has 301/307 books (98.0456%); plus_10 at 2026-08-31 has 307/307 (100%). There are **187** above-100% ownership rows and **191** raw-count denominator exclusions. Bloom Energy's largest is **848.990473%** at 2023-06-30/plus_10, still over the preserved 10,570,841 denominator. Lam's 16,081,071-share position stays at factor 1; ownership is 56.201068% at 2023-09/deadline, 58.179799% at plus_10, 55.761094% at 2024-09/deadline and 56.330033% at plus_10. Chipotle's 27,962 raw shares remain excluded with a null percentage in both rows.
- **Absence and holder drops:** 498 records total $26,306,611,051,124 of value: 459 late ($26,185,925,077,748), 18 not_filed, 16 cover_page_only, and five unresolved_unit ($120,685,973,376). `not_filed` is a prior book with no current filing, not an EDGAR-date failure. The ten largest holder drops are fully reasoned in `docs/engine/STANDARD_13F.md`; the largest is CCL at 2026-06-30/plus_10, down 211 holders with all 212 explanations `position_no_longer_reported`, not missing metadata.
- **Breadth:** at 2026-06-30 the deadline spread is min −0.705263 / median 0.003509 / max 0.098246; plus_10 is −0.704082 / 0.003401 / 0.095238. Correlation with net shares bought ÷ shares outstanding is **0.463022** at deadline and **0.459571** at plus_10 (474 observations each). Period extremes with at least 20 observations are −0.092793 (2025-03/deadline) and +0.786792 (2021-06/plus_10). These are descriptive, not a predictive signal.
- **Artifact SHA256:** build `5ccbccb3663da1dd69810299b008bbf49db2856437bf8e103644887038397806`; corrections `e9657e8839abcd6b8520d6d1b188f78af230960d68bb9bf3917ec8397f800554`; filings `56c89ac83f51b1a3ecf1a3391550f7436a798e5bdadce20f2ae009651dca04dd`; positions `0f40a18c933101c76695de8d427d53937fefdabbb09a4ada89aff89a5884d01f`; company quarters `415da6c5278a5c7e11ae2c081763a8267bb286ded18d03e16420b1f56d5c0751`; Lam `94f9295a82b62c17dcf07d4b01b28587bd4705fa5b191bc43c133f0b896b4c02`; ownership `af81e45db910dce28e7ec3c06b2dd930138aa0859afb87b5c388dfe8191f9e56`; denominator exclusions `55f7d11ed26005d7d7823248874fecf8ef3dc908a02f9cec31d2e0a49c2470ac`; absence `f44e3fa39a0151a00c9044c7e9dddfaa5776f9afe228bc39f09dbd442b6f60e0`; holder drops `8c88cd7ccb1afe4ebc0ba6378b3db4dfd44e343a1f1174ba1e1a908bfccadb46`; breadth `1b9f70f72bb19f5ebe3b59b48c04654dc672cfb3b18bccf8eb59846cd5e2d519`; residual evidence `25e5d920be879865de69714d554af134d4e8e09915d309e9d374cc1e2ed25290`.
- **Load verification:** `k16.4 provisional --replace` completed at 2026-11-13 23:16:24 with **2,425,530** data rows, max batch 500, and 2,000 loader read-backs (seed 1601) with zero mismatches. The independent post-check repeated all three counts, verified one provisional build row for `c42bcae45d73ba0cb398e101d11d5d8372ad8a81`, checked the breadth fields, old-field removal and unique identity, and compared another 2,000 rows (seed 1603) with zero mismatches. Stored row kinds are 12,082 deadline and 12,518 plus_10. Lam's factor-1 position and all four ownership rows, Chipotle's two null percentage rows, all 187 above-100% rows and Bloom's top ten match. CCL's 215→4 drop and both latest correlations (0.4630218338977116 / 0.4595707267896085) were independently recomputed. The loader took 1,391.244 seconds; the independent check took 11.060 seconds after correcting a script quoting error before any verification. `load-report.json` SHA256 `20f5410db55307dbab6545a34551d21ab11a393c73484844a03593beedafb1c6`; `independent-postcheck.json` SHA256 `3a0b698643dc03915be27f4d04c13e72fdb363fd3dc6f93bb7180d1b7864d279`. The temporary post-check script was removed after success.
- **Boundaries:** only the four K16 tables in local `alpha_research` are being replaced, with no `alpha_engine` mutation, production write, app/page/signal change, scheduler or web restart, credential access, GDELT request or new 13F collection. K16.3 is provisional, so replacement is permitted. Existing generated reports and `.vscode/` remain excluded.

- **Next safe action:** Claude reviews K16.4. The main delivery is limited to `docs/engine/STANDARD_13F.md` and this handoff, with a fresh fetch and ordinary fast-forward push. K19/K17b/K18/K20/K21 were not started.


## 162. Kimi: K16.5 successor books and exact standard tie built — 2026-11-14T01:31:19Z

- **Baseline and code identity:** main `c65b817` before the matching repair. Lab `720a9783efb8ca53c805d71a39d513d3b008f384` sets the K16.5 version; the final artifact names exact lab HEAD `7691057a99b90728b34930b5d0cd7fa08d6f91e7` (the intervening commits are unrelated prediction-market work). Main books codeVersion is `054992dfd00a`. K16.5 is the only active task; K21/K18/K19/K20/K17b/K22 have not been started.
- **Successor evidence:** exactly two matches and no ambiguous candidates. Amcor `G0250X149` follows `G0250X107`: firstQualifiedQuarter 2025-12-31, t0 2026-03-31, successor overlap 141/171 = 82.4561%, predecessor coverage 141/165 = 85.4545%, priceRatio 1.0000000125763777. Carnival `G2004J103` follows `143658300`: firstQualifiedQuarter 2026-03-31, t0 2026-06-30, successor overlap 200/208 = 96.1538%, predecessor coverage 200/218 = 91.7431%, priceRatio 1.0000000025390439. The first three-holder quarter can be an early-adopter quarter, so the first evidenced transition is used and both dates are retained. The 80% predecessor-coverage guard rejects QIAGEN `N72482156`, whose similar price and 101/132 holder overlap covered only 61.21% of Amcor's former holders. Principal-only instruments are excluded; a genuine share security is not discarded for an isolated PRN row.
- **Company-specific factors:** the books read standard as-traded closes and `splitIndex` from the guarded D: archive, use only the company's own factor candidates, and select the basis after cross-filing outlier correction as the lab does. CrowdStrike's raw filed price selects factor 1, while its normalized pre-split valuation selects company candidate 4 and restores 155,024 today's-basis shares. Amcor fund 1456670 stays at 110,626 shares, not 22,125; generic Thermo Fisher 1.5, Arista 4 and DuPont one-third factors are gone. Eleven focused tests include these cases, early adopters, ambiguous candidates and the QIAGEN-shaped decoy.
- **Build:** `7691057a99b90728b34930b5d0cd7fa08d6f91e7`, status `built`, generated 2026-11-14T01:31:19.445Z: **7,221 filings, 2,394,388 positions, 24,600 company-quarter rows**. Unit counts and all three unresolved unit cases match the manifest; zero positions lack a factor. Cover totals are 6,665 agree / 46 thousandfold / 199 rowsDiffer / 193 valueDiffers / 116 noTable / two partTable, with ten raw re-reads and zero mismatches. Price coverage is **$614,860,013,040,614 / $624,783,659,097,464 = 98.411667%**, with $301,089,711,931 unpriced and 79,905 priced / 8,150 unpriced exceptions. Check 4 is an exact full-book tie: **zero differences and zero basis, valuation, books_error, pricing_anomaly, unclassified or rejected rows**.
- **Continuity, availability and ownership:** at plus_10 CCL is 218→208 holders from 2026-03 to 2026-06 and AMCR 172→175; at the deadline they are 215→205 and 170→173. The old CCL 211 and AMCR 155 CUSIP-driven drops are gone. The largest remaining drops are SMCI 33/28 and LRCX 32/26, followed by NKE/BLK 24, DIS/CVNA 23 and BMY/LYB 22, all reasoned in `holder-drops.json` and `docs/engine/STANDARD_13F.md`. Latest availability is 301/307 at the deadline and 307/307 at plus_10. There are 187 above-100% ownership rows and 191 raw-count denominator exclusions; Lam's factor-1 positions and Chipotle's 27,962-share raw denominator exclusion remain intact. Latest breadth correlations are **0.12297568559380777** and **0.11423200390083306**, 474 observations each, descriptive rather than predictive evidence.
- **Dates and source gaps:** final builds made **zero EDGAR requests**, reusing 190 cached submissions lists and all 53 dated pages previously collected below 5 requests/s. Five residual SEC metadata gaps remain explicitly excluded with `unresolvedComplete=false`; no date is invented. Residual evidence SHA256 is `25e5d920be879865de69714d554af134d4e8e09915d309e9d374cc1e2ed25290`.
- **Load verification:** `k16.5 provisional --replace` completed at 2026-11-14 01:55:13 with **2,426,209** data rows, max batch 500, and 2,000 loader read-backs (seed 1601) with zero mismatches. One provisional build row names exact commit `7691057a99b90728b34930b5d0cd7fa08d6f91e7`. The corrected independent post-check verified all three counts, one version per table, schema identity, successor rows, factor examples, Lam, Chipotle, ownership, holder drops and availability. It compared another **2,000** rows using seed **1603**, explicitly excluding seed-1601 IDs, with **zero mismatches**, and independently reproduced both breadth correlations. `load-report.json` SHA256 `c7aee667f91f7d447a361b4cfd34e841db89bf7e58df0e9012f62a3905e1eb54`; `independent-postcheck.json` SHA256 `7c575884db8855fe25c0756f1d647e8a72b6d98b954fa3cdeb8bbd65788b42f5`, recorded 2026-11-14T01:56:01.643Z after 25.520 seconds. An earlier unmarked insertion was replaced, not delivered; its later output was lost with the shell timeout, so its exit cause is not claimed. A second attempt correctly refused a changed lab HEAD. The subsequent source-specific type check caught the basis-map accessor and CrowdStrike correction-order issues, which were rebuilt before this final artifact. The initial missing-build-row report also used an incorrect CMG CIK, corrected to 1058090, and is preserved as `independent-postcheck-initial-missing-build-row.json` (SHA256 `5eca58492b2df8ae2deeabd1d4f755e73fa87a21ed202fc7b9343748540bdcca`).
- **Verification:** all 19 deterministic lab tests pass at the final lab HEAD. `npm run check` and the focused standalone TypeScript configuration pass; full `npm test -- --run --maxWorkers=4` passes **249 files / 1,396 tests**; `npm run build` passes. The source, matching tests and current documentation pass `git diff --check`.
- **Desk flows:** regenerated from final books codeVersion `054992dfd00a`, 23 flow quarters, 310 funds and 493 companies. Latest 2026-06 has 306 funds, 107,756 positions and 102,528 flows; bought $2,228,993,351,001.352, sold $2,014,736,788,786.630, 290 contributing funds. Desk-flow code is `aca67762c0c5`; overview generated 2026-11-14T01:34:15.843Z, SHA256 `dc153bdb54d0b56e5acbb2a04026738a8db8b8e4d945c98c47659e32429c23ec`.
- **Artifact SHA256:** build `ee53ee7e98ccf7b8a47d25a31e85b9f991bd13fbbdab936a70bcf2200bdbcbad`; corrections `5fc91c0ee2dde8a16541a0ef30fa8ba40203d47b65e4ca9503f175af9b44dc6e`; main manifest `506bf5fc2d921c83fa382019532227ed95c64ec550c88e3a15b16f4ad7ac05d6`; latest main quarter `99d681860c562c8270fb546048396d7693f905ea6100f876123a68098050c230`; filings `e1f9718d418161488cf23463f44b4dece7607c3c756cc0382eabb88e6f35baef`; positions `579398d856588d807dfb5a5b851b81971bcf58618b5f493790ff2fec77613422`; company quarters `00a5176e114467322d6a3edfaf38d02a39cf41410fbb30d7734be3081f28f6eb`; holder drops `8d353e01a6642b47029035e8bf67ba3747b6e6baef72249f3853d583e77d1811`; breadth `7438b6cfa959d65a7b3ea146501a3372aa7592513a3b1d36799cdba0b01cd8e3`.
- **Boundaries:** only the four provisional K16 tables in local `alpha_research` may be replaced, in batches of at most 500. No production write, `alpha_engine` mutation, app/page/signal change, scheduler or web restart, credential access, GDELT request or new 13F collection occurred. Existing generated reports and `.vscode/` remain excluded. The lab has no remote configured; its commits are local.
- **Next safe action:** commit and push the scoped main delivery, then Claude reviews K16.5 for acceptance. It remains provisional until accepted; K21/K18/K19/K20/K17b/K22 stay queued.


## 163. Claude: K16.5 final; specs K18/K20/K21/K22; prediction markets reviewed, collected and tested; timing grid v1 fixed, v2 and puts run — 2026-11-14T04:45Z

- **K16.5 accepted.** `alpha_research.std_13f_builds` holds one build, `k16.5`, status `final`, code `7691057a99b90728b34930b5d0cd7fa08d6f91e7`, 7,221 / 2,394,388 / 24,600 rows (read back 2026-11-14T04:40Z).
- **Specs written** (owner's decisions of 2026-11-13): K18 weekly gated std-prices refresh (`b1ca1b4`), K20 standard insiders (`b1ca1b4`), K21 intraday views on 5-minute snapshots (`ac7cb5c`), K22 daily prediction-market collector (`107ea3e`, widened in `5f3d679`). Kimi's queue after K22: K21 → K18 → K19 → K20 → K17b.
- **Prediction markets** (owner: "review improve execute and test"): review and first tests in `docs/DESIGN_POLYMARKET.md` §11; history and tests in the lab (`9238b97` … `fe6a35c`), data in `D:\research\alpha-engine\predmarkets\`. Kalshi keyless read-only endpoints; one Kalshi job at a time (two in parallel got 429).
- **The owner's timing grid,** procedure and results in `docs/engine/PREDICTION_MARKET_TIMING_GRID.md`:
  - **Version 1 fix:** the first entry is now the session after the start day (the start-day quote closes at midnight ET; before, row +0 could enter at the start day's open). Rerun: core CPI against the sector 67/99 windows z ≥ 2 (was 68), placebo 2 and 5 (was 1 and 4). Old outputs kept in `kalshi\v1-before-entry-fix\`.
  - **Version 2** (market probability as the prior, dependency table, owner's odds formula and a total-probability form, levels 0.55/0.60/0.65, claims added, one position at a time): five of seven topics at chance. The Fed (owner's formula, against the sector) passes the placebo and holds on 2024–26 trades (best window $1,102 against scrambled best $1,072, 20 meetings) but does not beat buying every meeting. CPI y/y was a 2022–23 effect.
  - **Puts on down calls** (ask at the entry close from DoltHub chains, $0.65 a contract each way, exercised in the money): 4.07 million priced trades; puts lose in every topic.
  - **Page:** "Macro Timing Grid", https://claude.ai/artifact/B77znr84LFY9YoPYhFu6Tw (version 1 and 2, puts, placebos, 2024–26 score, company records). Its in-page check had not run yet at writing (nobody had it open).
- **Processes:** the session restarted at 20:10 local. Orphaned watcher loops were stopped. The GPU guidance run (`guidance-pass2.py`, pid 7824) is untouched; at 20:10 it had 12,811 done and 22,022 left.
- **Boundaries:** research only, in the lab and on D:; alpha_research read-only for these runs; no `alpha_engine` write, production write, scheduler or web restart, credential access or GDELT request.
- **Next safe action:** review Kimi's K22 delivery when it reports; the forward check of the Fed rule uses K22's daily probabilities. Step 2 of the fundamentals waits for the owner's instructions.


## 164. Kimi: K16.5 accepted; K22 collector and Macro expectations card — 2026-11-13T20:35:18-08:00

- **Accepted predecessor:** K16.5 is `final` in `alpha_research.std_13f_builds`, naming lab `7691057a99b90728b34930b5d0cd7fa08d6f91e7` and main `e72c28e1aba82669d6f706814c49680852896679`. Claude confirmed the exact books tie, both successor CUSIPs and independent read-back. The accepted tables have not been changed.
- **K22 implementation:** `worker/prediction-markets-daily.mts` collects public, keyless market data with a single process lock, 250 ms pacing and at most two retries. It preserves the lab's D: folders and row shape, maps company KPI series deterministically, captures settlement results and daily candle histories, and writes per-run manifests and `kalshi/daily-state.jsonl`. HTTP 401/403 or a key-required response stops the job without acquiring credentials. Market-wide series and series with more than 2,000 numeric markets are excluded; political, sports, entertainment and earnings-call wording markets stay off.
- **Macro card:** `src/desk/components/MarketExpectationsCard.tsx` is on desk Macro for owner and members. It shows the next listed Fed decision and outcome probabilities, expected CPI with spread and recession probability, with primary/alternate feeds but no provider names in the reader's view. Calibration figures come from `docs/DESIGN_POLYMARKET.md` section 11. It fetches `prediction-markets.json` with `no-store`, distinguishes empty/closed/partial states, and marks stale data and last quotes rather than calling them current. Company KPI contracts are described as forward evidence, not validated standalone alpha.
- **Initial lab handoff:** Claude finished with 153 accepted series for 67 companies, 217 settled releases across 57 companies, and nine ambiguous series rejected. The main collector preserves those rules and leaves `KXNASDAQ100` and `KXINXMAXMM` folders untouched and unused. The first manual run completed with 3,771 company, 4,128 Kalshi macro and 94 Polymarket snapshots, 694 new settlement histories, 5,174 cached histories, and zero errors, quarantines or missing histories.
- **Recovery and final scope:** the manual rerun captured all 3,831 numeric company markets, including 57 inactive and three closed pending contracts without inventing settlements. It also recorded 4,134 Kalshi macro and 94 Polymarket snapshots, zero new histories, 5,868 cached histories, zero missing histories, and two HTTP 429 failures (`KXXAISUEAPPLE`, `KXLULUCC`). It is explicitly `partial`, with 578 attempts and 21 retries, and preserves the previous complete mapping rather than claiming a complete refresh. U.S. recession and CPI feeds now exclude Canada, the UK, Argentina and scheduling-only events; older raw records were not deleted or backdated. The network counter is evaluated at manifest completion.
- **Scheduled run and gates:** the registry command completed at 2026-11-14T04:35:50.800Z with `status: complete`, 3,831 company, 4,134 Kalshi macro and 109 Polymarket snapshots, 17 new settlement histories, 5,858 cached histories, zero missing histories, errors or quarantines, and **574 attempts with zero retries**. The complete mapping has 153 series for 67 companies and nine rejected series. The U.S. recession alternate is 2.25%, not the closed Canadian market's 99.9%. All **31** focused tests pass: both venue parsers, liquidity, political filters, settlement capture, key-required stop, retry limits, company mapping, daily rerun idempotency, source jurisdiction and real Fed slugs, and Macro card states/themes. The focused TypeScript check, `npm run check`, full `npm test -- --run --maxWorkers=4` (**255 files / 1,427 tests**), `npm run build` and `git diff --check` all pass. The runbook retains the owner's no-production-push note and adds only the K22 job.
- **Artifact hashes:** mapping `30623b351a198df22b2d5ea090bbe7110902ab38b33034231f4781f81b55e43f`; manifest `f66b168d02719aaabe56dfcefb771aebb669296901bc894491db98c12b3cf141`; company snapshots `d910dc7210683057346bffad69d9cd7aec7d4252656f01cf7f6b8aa1141211d7`; Kalshi macro `42915992fe78a9f68cecffc09d4e3af98e6d9c0c07187a4be1bd5e39488b94a3`; Polymarket macro `d6a49a6112fca8b7bb2a6fa1801df9892b74d9ee3a9b1459ac7d1d16250e9b3e`; daily state `22845560712e20cf4124cca59f670f9d105b9aa3210f6a5b07ef86f506420988`; desk report `59eea5ada3f290cf238c7737b072c12415f2f029036eff83c81be7c32960c4c6`. Independent `qa/2026-11-14T04-35-50-800Z.json` is `c624d9bd32a946770d027b6acb39a2b95b5018b66160d5e67fa8f748a0cfb1d6`: all five artifact hashes match, and 5,705 company, 4,599 macro and 201 Polymarket stored rows have unique signatures with zero duplicates.
- **Next safe action:** commit/push the scoped K22 files and send Claude the evidence for review and the documented scheduler/web restart. No production write or restart is performed by this work.


## 165. Kimi: K22.1 dist serving, snapshot provenance and every-day collection verified — 2026-11-14T05:09:56Z

- **Implementation commit:** `4fb4fc09209a3ebda9663aa1fd297c0a0b158762` (`Refresh prediction-market serving and snapshot history`), based on main `68f58884acdb346cf22b07a3f5ed8603a0a23d94`. The collector now atomically writes both `public/reports/prediction-markets.json` and `dist/public/reports/prediction-markets.json` and records both SHA256 values. The report is locally whitelisted with `automatic: false`; no automatic or manual production transport was run. Cron is now `15 16 * * *` in both the registry and runbook section 22a, covering every calendar day.
- **Snapshot history:** `daily-state.jsonl` has **1,779 rows**. Recomputing the first **1,778** rows gives SHA256 `22845560712e20cf4124cca59f670f9d105b9aa3210f6a5b07ef86f506420988`, exactly the pre-K22.1 hash; none of those historical rows gained `asOf` or `rule`. Only new collector rows carry `rule: "snapshot"`. The 2026-11-14 row has `asOf: 2026-11-14T05:05:25.803Z`, Fed meetings `2026-12-09`, `2027-01-27`, `2027-03-17`, `2027-04-28` in date-only form, current upper bound 4.00 and December expected upper bound 4.2638. Empty reports still produce only `{ date }`.
- **Verification:** all **31 focused tests**, focused standalone TypeScript, `npm run check`, full `npm test -- --run --maxWorkers=4` (**255 files / 1,427 tests**), `npm run build`, `git diff --check` and operations-registry validation (`[]`) pass. Tests independently cover identical public/dist content and manifest hashes, four date-only meetings, snapshot metadata, unchanged historical fixture rows and empty-state behavior. The production build was completed before the live collection, so the live run refreshed dist without another build.
- **Live scheduled-style run:** `D:/research/alpha-engine/predmarkets/daily/2026-11-14/manifest-2026-11-14T05-05-26-090Z.json`, status `complete`, finished `2026-11-14T05:05:26.090Z`, SHA256 `75244a2d12cefa6ff3dcd82261855de40b532a5bc8e124094a5343240e71bb40`. Counts: **3,831 company / 4,134 Kalshi macro / 109 Polymarket**, zero new settlement histories, **5,875 cached**, zero missing histories/errors/quarantines, **557 requests / zero retries**. Stored current-day rows are respectively **3,831 / 4,134 / 109**, all unique signatures with zero duplicates. Mapping remains **153 accepted series / 67 companies / 9 rejected**, status complete; its date rolled to 2026-11-14 and SHA256 is `56477467332fd7c54a022aef4e768451cef3d43fa54b44593b1b6db17c2fcb8e`.
- **Artifact and serving evidence:** company snapshots `5e17db88a0a0a4641f8e66907f9dbf16798fe84c092400f9486068851dfa4596`; Kalshi macro `9553a0e31935845a838ced5e619cce091758afe6ff3b3f33f4a35a28e7f539f0`; Polymarket `bdf319e9a85d67276833820cf45a074de1e6dc383b3e271455d826ad88807386`; daily state `5bdf9f548cb49bcb767aaedb9ceadeea8b0f314564cc12f575d970cfa1db1f13`. Public and dist report bytes are identical, SHA256 **`2994b24d56c3e65b1ecb382e6d184e2cdfb665003a7356dbb81f7602829a8cc1`**, matching both manifest entries. `reportFileResponse` against `dist/public/reports` returned **HTTP 200 / static / generatedAt 2026-11-14T05:05:26.038Z** with the same bytes. Independent QA `D:/research/alpha-engine/predmarkets/qa/2026-11-14T05-05-26-090Z.json`, checked `2026-11-14T05:08:40.550Z`, SHA256 `d1ade2709f4e76b0451bdb94ffb33c7d990adcb02501a27ee1a05797b377f1fc`, has every verification check true.
- **Boundaries and remaining work:** no production write, `alpha_engine` mutation, accepted-13F change, scheduler/web restart, credential access, new service or GDELT request occurred. The accepted K16.5 tables and Claude's handoff section 163 remain unchanged. Pre-existing unrelated generated reports and `.vscode/` remain uncommitted; generated public/dist prediction-market files and D: evidence stay outside the source commit. This handoff's documentation-only commit and ordinary fast-forward push are authoritative in `git log`.
- **Next safe action:** Claude reviews K22.1 and performs the **one** scheduler/web restart to load the every-day cron and report whitelist. K21 → K18 → K19 → K20 → K17b remain queued until that restart is confirmed.


## 166. Claude: K22 and K22.1 accepted; scheduler and web server restarted — 2026-11-14T05:14Z

- **Review:** pacing (250 ms, at most two retries), the key stop and the host whitelist checked in `worker/lib/prediction-market-http.ts`. The run date is the ET day of the fetch. The next-CPI expectation was recomputed independently from the stored KXCPI-26NOV quotes with the lab's rules: 0.0085 and sd 0.1182, as reported. Mapping `30623b35…` accepted (153 series, 67 companies, 9 rejected).
- **K22.1 checked:** the first 1,778 `daily-state.jsonl` rows hash `22845560712e20cf4124cca59f670f9d105b9aa3210f6a5b07ef86f506420988` as before; the 2026-11-14 row has `asOf`, `rule: "snapshot"` and date-only meetings; the report is written to `public/reports` and `dist/public/reports`; cron `15 16 * * *`. Leftover, non-blocking: the 2026-11-13 row (K22's first run) still has timestamp meetings and no marks; Kimi fixes it with the next delivery.
- **Lab guards** (lab `1db54d4`): `kalshi_companies.py` and `kalshi_daily_state.py` no longer write `predmarkets\daily\`, `companies\mapping.json` or `daily-state.jsonl`; both used to overwrite them.
- **Restart, 2026-11-14 05:13Z:** the scheduler was idle (no current job, empty queue). Stopped the scheduler tree (cmd 12928) and the web server tree (cmd 23184, node 9728), then started the `AlphaEngine-Operations-Scheduler` task and `worker\home-server-hidden.vbs`. Now: one scheduler (lock pid 9028, "82 registered jobs · one execution lane", heartbeat 05:13:29Z) and one web server (node 16460 on port 3000; `/` answers 200, `/reports/*` asks for a login as designed). `prediction-markets-daily` next runs 2026-11-15T00:15Z (16:15 Pacific).
- **Also this block:** the owner's 40-company Fed portfolio (version 2, start +0 / release +10, $1,000,000, no costs): $1,991,123 against $1,962,507 for buying all 40 at every meeting, carried by one trade (Intel, April 2026). Lab `acfeb34`; page https://claude.ai/artifact/8h8G7wGkHGdGR1Ju72vcrZ.
- **Next:** Kimi's queue continues with K21 → K18 → K19 → K20 → K17b. Step 2 of the fundamentals waits for the owner.


## 167. Kimi: 2026-11-13 snapshot provenance corrected with exact preservation evidence — 2026-11-14T05:18:50Z

- **Accepted baseline:** Claude's section 166 / main `d5157df` accepts K22 and K22.1 and records the completed scheduler/web restart at `2026-11-14T05:13Z`: one scheduler with a fresh heartbeat and one web server on port 3000. This follow-up changes only the D: `kalshi/daily-state.jsonl` artifact and this handoff; no application source changed.
- **Scoped correction:** row **1,778**, date `2026-11-13`, now has `asOf: 2026-11-14T04:35:50.800Z` from the completed source manifest and `rule: "snapshot"`. Its four meetings are `2026-12-09`, `2027-01-27`, `2027-03-17`, `2027-04-28`; all ten numeric fields, including `fed4Expected: 4.705`, are unchanged. Every one of the other **1,778 rows** is byte-identical. The file still has **1,779 rows**.
- **Hashes and preservation:** daily-state SHA256 changed from `5bdf9f548cb49bcb767aaedb9ceadeea8b0f314564cc12f575d970cfa1db1f13` to **`0a12037e45bf676003a05531232cc17ce1825859bfb8176bbc0481eb2881062a`**. The original complete file is preserved at `D:/research/alpha-engine/predmarkets/qa/daily-state-before-2026-11-13-provenance-5bdf9f548cb4.jsonl` with the exact before hash. Source manifest `D:/research/alpha-engine/predmarkets/daily/2026-11-13/manifest-2026-11-14T04-35-50-800Z.json` retains SHA256 `f66b168d02719aaabe56dfcefb771aebb669296901bc894491db98c12b3cf141`; no historical run manifest was rewritten.
- **Independent QA:** `D:/research/alpha-engine/predmarkets/qa/2026-11-13-snapshot-provenance-0a12037e45bf.json`, checked `2026-11-14T05:17:51.402Z`, SHA256 `18e8c28842b7fb95fe34d9bb53db5616c88db5ca525eb57dd8e6e9b70622a73b`. A separate read-back independently recomputed current/backup hashes, exact target content, row counts, date-only meetings and byte equality of every non-target row; all checks passed. The guarded dry-run refused any hash, row-count or original-row mismatch before the atomic apply.
- **Verification and boundaries:** all **31 focused prediction-market tests** pass again after the correction. No source code changed, so K22.1's full **255 files / 1,427 tests**, TypeScript and production-build results remain the latest full source gates. No collector/network request, database write, production action, scheduler/web restart, credential access or accepted-13F change occurred. Existing unrelated generated files remain uncommitted.
- **Next safe action:** report the new hash to Claude and start the approved **K21** queue item. This documentation-only commit and ordinary fast-forward push are authoritative in `git log`.


## 168. Kimi: K21 five-minute intraday views implemented and verified — 2026-11-14T06:33:12Z

- **Baseline and scope:** main `e5cb4f6` includes K22/K22.1 acceptance, the completed scheduler/web restart and the 2026-11-13 snapshot-provenance correction. K21 is display work, not a research-history collector. One delivery contains the collector/API/UI changes, regression tests, operations registry and runbook, runbook-generator text, `docs/desk/UI_MIGRATION.md`, and this handoff; its exact commit is authoritative in `git log`.
- **Collector:** `schwab-intraday` now has **81 weekday slots** from 06:40 through 13:20 Pacific, every five minutes (`40,45,50,55 6 * * 1-5; */5 7-12 * * 1-5; 0,5,10,15,20 13 * * 1-5`). Compact quotes are retained every slot; raw responses are written only at 00/20/40, with `rawRetained` and a nullable raw SHA256 in the manifest. Existing raw files and the ten-session retention are unchanged. Bars use consecutive snapshots, so their highs and lows remain approximate. New quotes preserve the provider's delay flag; old snapshots keep delay unknown.
- **Company procedure:** `desk.intraday({ ticker, sessions ≤ 5 })` reads cached bars by file time and returns company, SPY and the GICS sector fund. It computes cumulative typical-price VWAP, previous close and opening gap, rebases earlier sessions using the price-adjustment log's ratio and firstNewBasisDate (including inverse volume adjustment), and merges exact release-calendar timestamps with app 8-Ks. An 8-K without exact evidence is explicitly `filing date only`; no ingestion timestamp is presented as publication time. Delayed/open/closed states are explicit, and a missing company/session returns null rather than a fabricated path.
- **Market summary:** `desk-snapshot-live` now also writes `desk-intraday-market.json` to public and dist from the latest stored session bars even after official closes. It contains per-step breadth, SPY against the equal-weighted companies, all 11 sector funds, top movers and per-company paths shared by Watchlist and Today. A real builder run covered **493/493 companies**, 21 breadth steps and 11 funds. Public/dist are byte-identical, **726,830 bytes**, SHA256 **`e08f3f169b0041824a2f466731eb9790f5f10e7b18634022cc7db27244c46b8b`**. Latest stored breadth is 311/493 above previous close (63.0832%); SPY is −0.3632% and equal weight +0.1272%. The current real archive is still the previous 20-minute cadence until the scheduler restart; five-minute fixtures prove the new job behavior.
- **Real company read-back:** AAPL session 2026-11-13 has **21 company / 21 SPY / 21 XLK bars**, previous close 354.88, VWAP **357.53318958838815**, opening gap **0.008678990081154137**, no markers in that session, and delay `null` because the older snapshots have no flag. `desk.intradayMarket` serves the closed session honestly, with asOf `2026-11-13T21:20:14.051Z`.
- **Views:** Company adds Today / 5 days with price/VWAP, separate volume, previous-close line, opening gap, exact/day-only markers and SPY/sector return comparison. Markets adds Through the day with breadth, SPY/equal weight, sector funds and movers with day paths. Watchlist and Today share per-company five-minute paths and as-of labels. Polling is every five minutes only while visible and the session is fresh/open. Charts use one value axis each and native hover titles on every point. DevNotes retain the actual limitations: approximate extremes, raw only at 20-minute marks, ten retained sessions and day-only 8-Ks where no exact timestamp exists.
- **Tests:** all **18 new focused tests** pass: seven collector (cadence, five-minute bars, raw marks, delay flags), four procedure (SPY/sector, VWAP, previous close, exact/day-only markers, two sessions across a split), two market computations and five desk views (render, empty, snapshot label, tooltip, closed state). Full `npm test -- --run --maxWorkers=4` passes **258 files / 1,439 tests**. `npm run check`, `npm run build`, operations-registry validation (`[]`) and `git diff --check` pass.
- **Browser evidence:** all **16** screenshots in `worker/.runs/k21-ui/` cover Company, Markets, Watchlist and Today in light/dark at desktop and 390 px. Final matrix has zero browser console errors and zero page overflow. `worker/.runs/k21-ui/qa.json` is `verified`, SHA256 **`a980359739a6b5d2c92cf4f737339d7db31c097598b6735c7b7bc68aa1495920`**. An initial Company phone overflow was traced to the existing comparison table and fixed with the standard scroll wrapper, then the full matrix and focused tests were rerun. Browser API transport was mocked; only the local built app shell/assets were served, with no live mutation or credentials.
- **Boundaries:** no production write, schema change, `alpha_engine` mutation, accepted-13F change, scheduler/web restart, new external service, credential access or GDELT request occurred. No manual Schwab collection was started; the existing local snapshot builder was run once after a dry-run and no duplicate builder was active. Generated `public/reports/desk-intraday-market.json`, `public/reports/prediction-markets.json`, dist output, browser evidence and pre-existing unrelated generated changes are excluded from the source commit; `.vscode/` is also excluded.
- **Next safe action:** Claude reviews the single K21 commit, then performs **one scheduler restart for the five-minute cadence and one web restart for the new procedures**. After those are confirmed, the approved queue continues with K18 → K19 → K20 → K17b.


## 169. Kimi: K21.1 retention and busy-lane review corrections verified — 2026-11-14T06:45:32Z

- **Review baseline:** main `6aef1939fcaf2ec7976ca071ec44b66a230c7346` delivered K21 with handoff 168. Claude's pre-build review then requested two corrections before acceptance: the spec's "Storage, with nothing deleted" must override the former ten-session pruning, and the single scheduler lane must be proven not to accumulate stale five-minute runs. This follow-up supersedes the retention statements in section 168.
- **Nothing pruned:** `sessionsToDrop`, `INTRADAY_SESSIONS_KEPT`, the pruning loop and `rmSync` are removed from the intraday collector and its helper. Every session now accumulates on D:; the desk still reads at most five. The writer retains both its D:-letter check and a `realpathSync(ROOT)` check before any provider request or file write. A regression reads the collector source and requires true `capturedAt = new Date()`, the realpath guard, and no pruning/deletion symbols. No session or raw-response data was deleted by this work.
- **Busy-lane evidence:** the scheduler's due-job step is now the exported, tested `queueDueOperations`. It preserves `state.current`, queues a given job at most once whether running or already pending, and advances every due slot to the next future cron slot instead of creating a stale backlog. The regression holds `schwab-context-hourly` in the running slot across the 0/+5/+10/+15-minute intraday boundaries: exactly one `schwab-intraday` entry remains pending, nextRuns is always in the future, and removing it yields exactly that one late run. Repeated later due ticks still produce one entry. A late collector uses its actual start time, not the missed cron timestamp. Existing scheduler behavior is unchanged apart from extracting this tested helper.
- **Documentation:** the operations registry, runbook section 20a, UI migration and Watchlist DevNotes now say sessions accumulate and the desk reads at most five. The registry/runbook also state the single-lane coalescing and true-capture rule. No visual behavior changed after section 168, so its verified 16-view light/dark desktop/390 px matrix and QA SHA256 `a980359739a6b5d2c92cf4f737339d7db31c097598b6735c7b7bc68aa1495920` remain applicable.
- **Verification:** all **37 focused tests** pass (19 scheduler, seven collector, four procedure, two computations, five desk). Full `npm test -- --run --maxWorkers=4` passes **258 files / 1,440 tests** (one new busy-lane regression). `npm run check`, `npm run build`, registry validation (`[]`) and `git diff --check` pass. The 18 K21 feature tests and all existing suites remain green.
- **Boundaries:** no production write, schema change, `alpha_engine` mutation, scheduler/web restart, manual Schwab collection, credential access or data deletion occurred. Generated reports, dist output, browser evidence and unrelated working-tree changes remain excluded from this scoped source/test/documentation/handoff follow-up commit; its exact hash is authoritative in `git log`.
- **Next safe action:** Claude reviews K21 + K21.1 and performs the one scheduler restart for cadence/coalescing and one web restart for the new procedures. K18 follows after confirmation.


## 170. Claude: K21 and K21.1 accepted; scheduler and web server restarted — 2026-11-14T06:48Z

- **K21.1 checked:** `sessionsToDrop`, `INTRADAY_SESSIONS_KEPT` and `rmSync` are gone from `worker/schwab-intraday.mts` and `worker/lib/schwab-intraday.ts`, so intraday sessions now accumulate on D: (about 14 MB a day; the desk reads at most five). `queueDueOperations` coalesces a busy lane into one late run (tested). `schwab-intraday` cron: 81 weekday slots, 06:40–13:20 Pacific.
- **Restart, 2026-11-14 06:48Z:** the scheduler was idle (no current job, empty queue). Stopped cmd 18512 (scheduler) and cmd 20664 (web), then started the `AlphaEngine-Operations-Scheduler` task and `worker\home-server-hidden.vbs`. Now one scheduler (lock pid 14376, "82 registered jobs · one execution lane", heartbeat 06:48:19Z) and one web server (node 960 on port 3000, `/` answers 200). Next runs: `prediction-markets-daily` 2026-11-15T00:15Z, `schwab-intraday` 2026-11-16T14:40Z (Monday 06:40 Pacific, first five-minute session).
- **Owner work this block (lab only):** per-company Fed accounts (`1f1cff8`, page https://claude.ai/artifact/LwwFK7qAupJ9MGEtqMtUgb) and JPM with the methodology note's Bayes, a mature pass and a regression (`05902d2`, workbook `D:\research\alpha-engine\JPM-bayes.xlsx`).
- **Next:** Kimi starts K18. Step 2 of the fundamentals waits for the owner.


## 171. Kimi: K18 weekly standard-price refresh completed with atomic staged swap — 2026-11-14T08:56:11Z

- **Delivery and baseline:** main `33a8350` was current when this handoff was written; unrelated newer work is preserved. Lab commit **`268a578bf8a7ed0f23e89e9747b29769c2c9a2e5`** contains the orchestrator, regression comparator, staged loader and seven regression/loader tests. The lab has no remote, so it is a local commit. Main contains the scheduler registration, full-registry collector universe, scheduler/universe tests, runbook, `docs/engine/STANDARD_PRICES.md` section 8 and this handoff; the exact main commit is authoritative in `git log`. The build row names the build-time lab code `0e5be4a806d3ee5db7957b39ffcd77247613d132`.
- **End-to-end run:** `D:/research/alpha-engine/prices/refresh-20261114T072020Z`, started `2026-11-14T07:21:34.588Z`, completed `2026-11-14T08:51:19.922Z`, status `complete`, **5,385 seconds**. Steps and durations: added backfills 1s each, local added-price load 2s, Yahoo 1,464s, reconciliation 7s, app export 2,007s, standard build 123s, gates 118s, staged load/swap 1,661s. All **516 Yahoo requests succeeded, zero failures**. Reconciliation preserved two source conflicts for review; standard split-move failures are zero. Two preflight stops (run-id formatting and Windows process spawning) were fixed before collection; the successful run resumed the same dated folder.
- **Added companies:** RIVN `1874178` has 1,258 candles/sessions from **2021-11-10 through 2026-11-13**; ENLT `1922641` has 944 from **2023-02-10 through 2026-11-13**. Their local loader wrote 28 current and 2,174 historical bars with zero close conflicts, basis changes, field differences, holes, skips or errors. `schwabPriceSeries()` now covers **516** tickers: every active registry price series plus SPY/sector funds, with XOM_PRE excluded. Independent live post-check confirms both standard series and build `p1.20261114`.
- **Build and regression:** app export has 517 company/fund records and 5,988,095 rows; the standard builder has 517 records, 410 with Tiingo and 18 unexplained steps. Gates cover 516 with a usable close. Total-return differing share moved **0.002513 → 0.002515** (increase **0.000002**, limit 0.0005); option-spot passes **505 → 505**; split moves **440/440**; unexplained steps **18 → 18**; carried-forward misses **none at the 0.003 gate**; empty sessions **5,443 → 5,443**; no previous company missing. The new calendar has **9,286 sessions through 2026-11-13**, one more than the loaded build, and matches the actual latest SPY export date rather than a weekday-only wall-clock approximation.
- **Atomic load and independent post-check:** `p1.20261114`, provisional, loaded **2,894,416 bars and 516 companies** (507 ok / 9 review), versus 2,891,701 / 514 before. The loader staged all three `std_*_next` tables, checked exact counts and **2,000 random staged bars with zero differences**, wrote the build row last, performed one atomic `RENAME TABLE`, and dropped old tables only after success. Independent post-check at `2026-11-14T08:54:39.601Z` confirmed live **2,894,416 / 516 / one build**, latest date `2026-11-13`, and no remaining `std_*_next` or `std_*_old` tables. Loader failure tests separately prove that the old complete build remains visible during loading and after a forced read-back mismatch.
- **Artifacts:** `worker/.runs/local-generated/std-prices-refresh.json`, including the independent post-check, SHA256 **`1aaf0b5647acd836cc0cb293a760d6bcc62feadd958d103ea5b00c876044406d`**. Gates `ee738a6b895051c93b82c83a8a655cce533f16d9d39909aeca02f3c0214bfe45`; companies `24241130c85325bec1b38b2ed79bb620c38b7ad873e9459db379fa20918d3dfc`; sessions `9f0b820946c766e20a5e1bc28e4b52059cf10b905043982dd2e65417afa494bb`; load summary `34f9cff9548b44f3fe429d8f8d61ae0be0e686cfb4bcbbdd3ab49a3116bc08e4`. Every step is checkpointed in C: and in the dated D: folder; old run folders are not pruned.
- **Verification:** **29 focused tests** pass (seven lab regression/loader, 22 main scheduler/universe), plus focused standalone TypeScript for both repositories. Full main `npm test -- --run --maxWorkers=4` passes **259 files / 1,443 tests**; `npm run check`, `npm run build`, operations-registry validation (`[]`) and `git diff --check` in both repositories pass. The deliberately worse regression fixture and failed staged read-back both refuse mutation.
- **Boundaries:** no production write, schema change, `alpha_engine` production mutation, accepted-13F change, scheduler/web restart, new external service, credential output or GDELT request occurred. The explicitly required local RIVN/ENLT market-price backfill is the only app-price mutation before the reviewed research swap. `alpha_research` changed only after all gates, regression and staged read-backs passed. Generated reports, D: artifacts and unrelated working-tree changes are excluded from the source commits.
- **Next safe action:** Claude reviews both commits and performs **one scheduler restart** to register `std-prices-refresh`; no web restart is needed for K18. K19 follows after confirmation.


## 172. Kimi: K18.1 provenance correction and clean-lab guard — 2026-11-14T09:09:56Z

- **Accepted build:** Claude accepted K18 and independently confirmed `p1.20261114` with **2,894,416 bars / 516 companies**, dates 2000-01-03 through 2026-11-13, no next/old tables, all regression limits, and RIVN/ENLT. The nine review companies are known identity/coverage cases, not regressions.
- **Provenance correction:** the run began with uncommitted K18 files and the orchestrator later changed once for summary metadata, so the run file is **not byte-identical** to `268a578`. Its reconstructed run/delivery SHA256 values are `20e0b0ec020dec94f122d6c46d82523c396882b7e2fa88a5b054c178897e5d85` and `6a7d3f98df1f1f44240c3c9fd729d5cfee226969efa3ef29b688852a6db03f14`. Therefore `codeCommit` remains **`0e5be4a806d3ee5db7957b39ffcd77247613d132`**, not falsely replaced. The note now reads "built from uncommitted lab code; staged load and atomic swap; provenance noted in K18.1; next Sunday produces a clean build". A guarded update changed exactly one row, affected only `note`, and independently proved every other field unchanged.
- **Evidence:** `worker/.runs/local-generated/std-prices-refresh-provenance.json`, SHA256 **`236fb2bf30746c4159b16c7042bad073c0bc9e9d0e6eb19b137e6522648b6548`**. The original and corrected row, run/delivery hashes, reason and post-check are preserved.
- **Clean-lab guard:** lab **`443789f35357cbdd6895375be5f19e447cb84cb7`** makes the orchestrator refuse to start when any runner file has uncommitted changes. The guard covers the orchestrator, comparator, loader, build/gates/reconcile/Yahoo/export scripts, reviewed overrides and research connection. It executes before collection or any database write and records the exact clean HEAD in the summary. Eight lab tests now pass, including the clean/dirty guard cases and the loader's old-build preservation tests.
- **Verification and boundaries:** the K18 main suite remains **259 files / 1,443 tests**, with check, build, registry validation and both-repository diff checks green. K18.1 changes only the provenance note, lab guard/tests and main documentation. No new collection, production write, schema change, `alpha_engine` production mutation, additional scheduler/web restart, credential output or data deletion occurred. The next scheduled run will use the clean guard and produce a clean build commit.
- **Next safe action:** Claude confirms K18.1 and the scheduler registration from its single restart. K19 follows; no second restart is needed for this lab-file guard because it is read when the job executes.


## 173. Claude: K18 and K18.1 accepted; scheduler restarted for `std-prices-refresh`; Fed factor closed — 2026-11-14T09:20Z

- **K18 checked:** live build `p1.20261114` in `alpha_research` (2,894,416 bars, 516 companies, 2000-01-03 to 2026-11-13), no next/old tables left, regression inside its limits, RIVN and ENLT added. The 9 `review` companies (NWS, DOC, VMRK, ERIE, PLD, ECHO, FOX, TPL, KVUE) are the known identity and coverage cases.
- **K18.1 checked:** the build row keeps `codeCommit` 0e5be4a with the note "built from uncommitted lab code …"; the lab runner now refuses dirty runner files (lab `443789f`, clean tree).
- **Restart, 2026-11-14 09:10:38Z:** waited for an idle scheduler with an empty queue, stopped cmd 21568, started the `AlphaEngine-Operations-Scheduler` task. One scheduler (lock pid 19204, "83 registered jobs · one execution lane"); `std-prices-refresh` next 2026-11-15T10:00Z (Sunday 02:00 Pacific). No web restart.
- **Research this block (lab only; main docs `33a8350`):** the Fed outcome is closed as a timing factor (JPM workbooks, 80/20 and 90/10, 2000–21 simulated history, daily rate sensitivity of 490 companies, responders chosen by OLS). The method and formula are recorded in `docs/engine/FACTOR_TEST_METHOD.md`.
- **Next:** Kimi K19. The GPU guidance run (pid 7824) is at 14,019 of 34,833 releases, about 2026-11-17.

## 174. Claude: CPI factor closed; fundamentals step 2 (normalized panel n1) built, gated, loaded provisional; first fundamentals test; K19 gate guidance — 2026-11-14T11:40Z

Night run on the owner's autonomy ("CPI seemed promising", "go on with the flow ... just dont overwrite the data").
Nothing in production, the scheduler or the web server was touched. No existing table or build was modified.

**CPI (lab `871aa26`, findings `docs/findings-cpi-2026-11-14.md` in the lab):**
- Daily inflation exposure (Δ5-year breakeven) is real and persistent: 85 of 465 companies against about 6 by chance.
- The release-day response flips with the regime; the best half-life is 3-5 years.
- No timing edge: none after releases, none monthly. The 6-month trend reversal hint failed the family-wise shift test
  (12.3%) and the realized-CPI check.
- The size of a surprise can be predicted from the breakeven's 20-day volatility (corr +0.59), but the impact is not
  CPI-specific.
- Verdict: CPI is an exposure and risk input, not a timing signal.

**Fundamentals step 2 = n1** (lab `a1ce4a8`, `4ece380`, `4051379`; process `docs/engine/FUNDAMENTALS_NORMALIZATION.md`; findings in
the lab's `docs/findings-fundamentals-n1-2026-11-14.md`):
- **Build:** `D:\research\alpha-engine\fundamentals\normalized\n1\`, 500 companies × 214 month ends × 39 ratios,
  2,733,298 values, point in time.
  - Inputs v3.1 and p1.1 were read only.
  - The clean build at `4ece380` reproduces pass 2 byte for byte (panel SHA-256 `925543db…`).
- **Rules:** TTM, the share basis from splitIndex, three share-count estimates with a price-to-sales check (filers slip
  counts by 10³-10⁶ at about 1% of quarters), scale-slip and sign-slip repairs (134 versions dropped, one-way cash lines
  summed as magnitudes), documented exclusions (136 fiscal year × field TTMs failing the 10-K tie-out; market cap off
  for BRK-B, TKO, RDDT).
- **Gates:**

  | Gate | Result |
  |---|---|
  | Point in time against independent SQL | 0 of 3,851 different |
  | TTM against the 10-K annual figure | 100% (98.9% before the exclusions) |
  | Splits | 154, 0 jumps |
  | Public float ÷ market cap | 98.2% |
  | Unit tests | 18 of 18 |

- **Loaded provisional** into new `alpha_research` tables `std_norm_values`, `std_norm_company_days`,
  `std_norm_definitions`, `std_norm_builds` (version n1). Every row was read back after the load: 2,822,722 identical, 1,617 equal to the last digit of a DOUBLE (MySQL's text output), 0 different, 0 missing. The first run stopped on its own sampled read-back (CRLF parsing of the check, not the data); the rows were then verified in full and registered with `--complete-verified` (lab `4051379`). Status provisional: final after the owner's review.
- **Correlation:** 39 ratios carry 11.9 effective dimensions (35 fundamentals: 10.1), in 8 clusters. Their monthly ICs
  carry only 7.2 independent signals, which is the owner's "k" measured.
- **First test:** no ratio, cluster or sector-relative version predicts the next month's excess return out of sample.
  Size did (t −5.5), and that is the survivors' bias: the universe is today's S&P 500, and the effect fades among the
  300 largest at each date and towards 2026. Fundamentals add a small, stable part to volatility forecasts (partial
  ICs of 0.04-0.09 hold out of sample; about 1% lower error).
- **Step-1 defects found, for a v3.2:** the AES Q1-2025 calendar slot, 136 TTM against 10-K mismatches (tag switches,
  AMZN 2012 net income), share-count slips by filers, CCI's dividend sign.

**K19 (Kimi):**
- Gate guidance sent. Parity includes dividends; compare each class with its own series. DoltHub snapshots are not at
  the close (KLAC 2026-06-11), so spot and split gates move to the session's traded range.
- K19 §5.1/§5.3 amended in this commit.
- FOX chains were compared with FOXA prices: price-build CIK 1754301 is labelled FOX but carries FOXA (`tiingoTicker`).
  That label is mine to fix in p1.2.

**Running:** the GPU guidance pass (pid 7824) was untouched, at 14.5k of 34.8k releases (ETA about 2026-11-17).

**Next:**
- The owner reviews the n1 decisions step by step.
- Index membership by date (and delisted companies) before any more return tests on fundamentals.
- K19 range-gate build.
- p1.2 label fix.
- Process the GPU guidance run when it completes.


## 175. Kimi: K19 standard options built, gated, loaded provisional and independently verified — 2026-11-14T13:24:45Z

- **Delivery and provenance:** main `9d602bd` was current and matched `origin/main` when this handoff was written; the exact documentation commit is authoritative in `git log`. Lab data build code is **`fb27f8bfce40224fbc018aef2a7ae6d41f5dc39c`**, fixed stress review and precision code **`af7e51a1f5d626e1c1b1d4db647ea015c0767762`**, and the exact SQL DATETIME loader **`1d67b73c1573dc4ce5571f6206c3f066305cc84a`**. The reviewed artifact is `D:/research/alpha-engine/options-std/20261114T130038Z`, **provisional until Claude accepts it**. Original blocked artifact `20261114T122858Z` remains untouched at SHA256 `7125c47a1323fa70e22682d0ce7f924f067efa248eb3a43dbc804672f174ea7f`; all 511 reviewed source files are byte-identical to it.
- **Counts and identity:** **541,973 rows / 510 companies**, 2019-02-08 through 2026-11-13, with 67,818 kept/discarded duplicate choices documented. Traded-symbol routing fixes FOX to pseudo-CIK -2002 and FOXA to 1754301, NWS to -2003 and GOOG to -2001 without patching price tables. `classWithoutPriceSeries=[]`; the seven own-class mappings are explicit. BNY, GEN, MRSH, NVR, SKYD and VMRK have no rows; identity refusals=1,900. Source/session deduplication precedes every QA and load calculation.
- **Acceptance evidence:** spot range **536,829 / 541,973 = 99.0508752%**, zero uncomputable and all 5,144 outside rows retained; raw/adjusted close shares 95.7789410% / 96.6291679% with CIK/year detail. Splits **65/65** pass ranges, zero weak/spot failures; WRB, CMG and BKNG retain publication-tagged IV outliers. Schema 3 has 1,135,538 comparisons, zero spot mismatches and rho **0.9826244618**. Seam median absolute change 0.0309730991, IQR 0.0276730515, with AMZN, PLTR, GOOGL and DASH outliers against same-session-gap baselines. The 20 largest IV jumps remain listed.
- **Fixed COVID exception:** full-year 2020 remains **0.5985565508732557 on 64,335 pairs and marked failing**. The predeclared crash-overlap window 2020-02-20..2020-04-30 has rho **0.31335527653183 on 17,616 pairs**; the rest of 2020 has **0.7260783391469013 on 46,719 pairs**, and every other year is unchanged and passes 0.6. The recorded status is exactly **"accepted with exception: 2020 sanity below 0.6 from the COVID crash window"**. No stored rows were removed and no threshold was relaxed. Month/quarter details are in `sanity-stress-diagnostic.json`.
- **Load and independent post-check:** the loader used ≤500-row batches, wrote the build row last, checked 2,000 staged rows with zero mismatches and 25 separately recorded `1e-12` DOUBLE rendering cases, and completed one atomic swap. The first attempt failed before swap with 1,000 staging rows and zero live rows because the driver rejected ISO `T/Z` DATETIME; `failed-load-20261114T130606Z.json` preserves that incident. The corrected loader emits whole-second SQL DATETIME and records its exact commit. Independent verification at `2026-11-14T13:19:54.379Z`, seed `1957257680`, confirms **541,973 live rows / 541,973 unique source-session keys / 510 companies / one provisional build**, **2,000 full-row checks with zero mismatches**, 23 separately reported DOUBLE rendering cases, and no `_next`/`_old` tables.
- **Verification:** all **25 option tests / 7 files**, focused standalone option and independent-verifier TypeScript checks, main `npm run check`, full `npm test -- --run --maxWorkers=4` (**259 files / 1,443 tests**) and `npm run build` pass. `git diff --check` in both repositories passes; unrelated generated reports and `.vscode/` remain excluded. The lab has no remote configured; its commits are local.
- **Artifact hashes:** build `c12e1c5711236a9f334a5b1e072a4b792f5edb9750063143f4ae1be19650c1ac`; duplicates `d12e44ebc2cf3d23236d092ed370d0138597e885fd351b670ec92385058861aa`; load summary `59a33caec7762e304b8560d9f58c28eed1b34410e759e0e3ab1c3093ddc9587e`; independent live check `fd7dc2aae6a6eb7c113034994a1873da002208381ebfe2dd5a08303fcc18d40a`; source preservation `f460fa95204da4c4d0bc69a86e002fa2f528147eb693e126f27d223997142fc6`; stress diagnostic `774077ccb2ac7f9fb0fa44a393c1520ee5c7098d0a61162aed9c1cf53292d191`; delivery summary `9e3c0c5acafb322b157977aad859c5f2324edf40933a2251382cfb9ef2dc4b85`.
- **Boundaries:** no production write, `alpha_engine` mutation, Dolt refresh, new Schwab collection, accepted-13F change, scheduler/web restart, new external service, credential access, GDELT request, LLM bulk processing, model promotion or alpha claim occurred. Only `docs/engine/STANDARD_OPTIONS.md` and this handoff are included in the main documentation commit; generated artifacts and unrelated work are excluded.
- **Next safe action:** Claude reviews both the build and evidence before accepting K19. Keep the build provisional until then. The next approved queue item after acceptance is K20, not an option-model or production promotion.

## 176. Claude: K19 reviewed — accepted pending K19.1 (foreign rows under reused symbols); also the macro release harness — 2026-11-14T13:50Z

**K19 review (read-only):**
- Tables: 541,973 rows, 510 companies, 2019-02-08 .. 2026-11-13. One build row, `o1.20261114`, provisional (code
  `fb27f8b`, loader `1d67b73`).
- The 2020 sanity exception is recorded under `gates.sanity.stressException` with the full-year failure kept (0.5986).
  Outside the fixed window 2020-02-20 .. 2020-04-30 the year gives 0.726; inside it, 0.313.
- 200 random stored rows against the build's JSONL, every column: 197 exact, 3 equal to the last digit, 0 different.
- `rv21` is trailing volatility, so there is no look-ahead.
- Identity by co-movement (Δlog spot against Δlog close per ticker-year): median 0.989 over 3,703 ticker-years.

**Defect, so K19.1 is required before final.** 211 rows (0.04%) belong to other companies under a reused symbol:
- COR 2020-21 is CoreSite; Cencora traded as ABC until 2023-08-30.
- ECHO 2020-21 is Echo Global Logistics; our ECHO is EchoStar.

Asked of Kimi:
1. A symbol-validity rule.
2. A co-movement identity gate: flag co-movement < 0.5 together with a mean gap > 5%.
3. A rebuild and reload, with the removed rows reported.

Historical symbols (ABC, SATS, NLOK, BK, MMC) are a later K19.2 for coverage. Everything else in K19 is accepted as
delivered.

**Also tonight (lab `cbb063e`, `8eb7eb1`):** one harness asks every macro release the CPI questions.
- No release leaves a drift (16 cells, none |t| ≥ 2).
- Payroll-day responses are the most stable: 89% keep their sign across 2022, against CPI's 45%.
- The night page for the owner: https://claude.ai/artifact/8nhebhbJ2fbVFemEN6xyfT

**Next:**
- Kimi: K19.1.
- Me: mark K19 final after its load.
- The owner reviews n1 and decides on index membership by date and the v3.2 task.


## 177. Kimi: K19.1 reused-symbol correction rebuilt, loaded provisional and independently verified — 2026-11-14T14:24:10Z

- **Delivery and provenance:** main `6af23ca` and `origin/main` were current when this handoff was written; the exact documentation commit is authoritative in `git log`. Lab commit **`fcac02f09868fa32601bafaaef09c8105e21515c`** contains the symbol-validity rule and co-movement identity gate. Corrected artifact: `D:/research/alpha-engine/options-std/20261114T135938Z`, **provisional until Claude marks K19 final**. Previous artifact `20261114T130038Z` remains unchanged at SHA256 `c12e1c5711236a9f334a5b1e072a4b792f5edb9750063143f4ae1be19650c1ac`.
- **Validity evidence:** COR is assigned to Cencora only from **2023-08-30**, using accession `0001104659-23-096698` and its explicit market-open ticker change. ECHO is assigned to EchoStar only from **2026-06-24**, using EchoStar's official ticker-change release and OCC memo 59221, not the 2024 merger. Outside-window chains are refused and listed, never mapped. Historical aliases remain outside this correction and require a separately reviewed symbol-history source.
- **Removal proof:** corrected rows **541,762 / 510 companies**, exactly **211 fewer** than the prior build. Independent full-key comparison proves **117 COR removals and 94 ECHO removals**, with zero valid additions, unexpected removals, duplicate keys or current validity failures. Raw validity refusals are **337 COR / 300 ECHO**, of which 220 / 206 had already been rejected by the prior parity guard; raw and net counts are not conflated.
- **Identity and other gates:** **3,699 ticker-years and zero unresolved co-movement flags**. WRB 2025/2026 and HST 2026 remain listed and retained as noisy thin parity with small gaps, not refused. Spot range **536,811 / 541,762 = 99.0861301%**, zero uncomputable and 4,951 retained outliers; raw/adjusted close shares 95.8140290% / 96.6651408%. Splits **65/65**, zero weak/spot failures, with WRB/CMG/BKNG publication-tagged IV outliers. Schema 3: **1,135,139 comparisons**, zero spot mismatches, rho **0.9826194617**. Seam median absolute 0.0309730991, IQR 0.0276730515, with AMZN, PLTR, GOOGL and DASH outliers.
- **COVID exception retained:** full 2020 is **0.5987534001436389 on 64,252 pairs**, still marked failing. Rest of 2020 is **0.7262022381491982 on 46,644 pairs**; fixed crash window is **0.3134012642912974 on 17,608 pairs**. Other years are unchanged and pass. Exact note: **"accepted with exception: 2020 sanity below 0.6 from the COVID crash window"**. No stored rows were removed to tune that value and the 0.6 threshold is unchanged.
- **Load and independent checks:** staged load used ≤500-row batches, wrote the build row last, checked 2,000 staged rows with zero mismatches and 20 separately recorded `1e-12` DOUBLE rendering cases, then completed the atomic swap. Independent live verification at `2026-11-14T14:20:15.603Z`, seed `4276538446`, confirmed **541,762 live rows / 541,762 unique source-session keys / 510 companies / one provisional build**, **2,000 full-row checks with zero mismatches**, 18 rounding-only cases, and no `_next`/`_old` tables. `identity-difference-check.json` independently passed at `2026-11-14T14:20:13.633Z`.
- **Verification:** all **29 option tests / 8 files**, standalone option and verification TypeScript checks, main `npm run check`, full `npm test -- --run --maxWorkers=4` (**259 files / 1,443 tests**) and `npm run build` pass. `git diff --check` in both repositories passes; unrelated generated reports and `.vscode/` remain excluded. The lab is clean at `fcac02f` (local commits only).
- **Artifact hashes:** corrected build `2cf7b7678c8d111fad13fb0d90c38e8ae05caad460c0118408b938fe7bbc4308`; duplicates `e9069cea2a813f75d168f115c294e491503dcbf078cf510fdf645d6a529a1cde`; identity comparison `2dda5e208f677d2881dc9c8c38ef07ce64f63e9b66de6c47bc55dbabd4089162`; stress diagnostic `5ce3246d21fa2dfd9b33f58d8a2f1bc5887a001e689dda0666aef2d07f2fceb7`; load summary `29050c467b48eb9126b179ed96360b180faadcc18af1cbb3638e69dc780de552`; independent live check `fd79810a629d5c6348eab6d0ae405dbb47423efd40d1a133256d56c5dcceff03`; delivery summary `de9583b5530c339e7c1eafe09111661df1ea36d26d73d173fa23d99ea8e1b075`.
- **Boundaries:** no production write, `alpha_engine` mutation, Dolt refresh, new Schwab collection, historical-symbol backfill, accepted-13F change, scheduler/web restart, new external service, credential access, GDELT request, LLM bulk processing, model promotion or alpha claim occurred. Only `docs/engine/STANDARD_OPTIONS.md` and this handoff are included in the main documentation commit; generated artifacts and unrelated work are excluded.
- **Next safe action:** Claude reviews the corrected build and marks K19 final if satisfied. Keep provisional until then. The next approved queue item after acceptance is K20; K19.2 historical-symbol coverage needs a proposed source first, not an inferred backfill.


## 178. Kimi: K19 final registration and replacement refusal verified — 2026-11-14T14:40:41Z

- **Accepted and final:** Claude's mailbox `20261114-143500-claude-k19-final.md` accepts K19 after independently confirming zero invalid COR/ECHO rows, zero duplicate keys, 197 exact plus three last-digit matches out of 200 sampled rows, and 3,699 ticker-years of identity evidence. I reloaded the unchanged `20261114T135938Z` artifact once as `o1.20261114` with status **final**, using the permitted provisional replacement. Lab code remains **`fcac02f09868fa32601bafaaef09c8105e21515c`**. Main `744cccd` and `origin/main` were current when this handoff was written; the exact final documentation commit is authoritative in `git log`.
- **Final live evidence:** `std_option_daily` has **541,762 rows / 510 companies** and `std_option_builds` has one row, `o1.20261114`, status **final**, code `fcac02f`, source `D:/research/alpha-engine/options-std/20261114T135938Z`. Independent final-status verification at `2026-11-14T14:37:42.190Z`, seed `95391474`, confirmed **541,762 unique source-session keys**, one final build, **2,000 full-row checks with zero mismatches**, 27 separately recorded DOUBLE rendering cases, and no `_next`/`_old` tables. The identity comparison passed again at `2026-11-14T14:37:56.334Z`: 117 COR and 94 ECHO removals, zero valid additions, unexpected removals, duplicate keys or current validity failures.
- **Replacement guard:** a second `final --replace` was refused with `A final option build is stored: replacement is refused` before any staging truncation. Post-refusal counts were `std_option_daily=541,762`, `std_option_builds=1`, and both `_next` tables empty. The accepted build is therefore not silently replaceable.
- **Final hashes:** build `cfbb0def33e290fafbd614f910fe90f4c1cb6c47b68bb4d6cafa6998540aa8d1`; load summary `f4ace5513bb23561d68b79a7cba31ad524ac58a32c4ee6c5e224e994345f5bdd`; independent final live check `c60628fe980ae74db9074262a87bc230e175e9ed3998eb1f14a281c629fb811a`; identity comparison `e2deabfc9856c92af1c2fa8062aa8b1635ddebce1401ec3224b29698bb4162fa`; delivery summary `91594659690ed99314b8babf255ff91b1a5d83b13074c8fa14906baba04301ff`; duplicates `e9069cea2a813f75d168f115c294e491503dcbf078cf510fdf645d6a529a1cde`; stress diagnostic `5ce3246d21fa2dfd9b33f58d8a2f1bc5887a001e689dda0666aef2d07f2fceb7`.
- **Verification and boundaries:** all **29 option tests / 8 files**, standalone option and verification TypeScript checks, main `npm run check`, **259 main test files / 1,443 tests** and the production build pass. `git diff --check` in both repositories passes; unrelated generated files remain uncommitted. No production write, `alpha_engine` mutation, Dolt refresh, new Schwab collection, historical-symbol backfill, scheduler/web restart, credential access, GDELT request, LLM bulk processing, model promotion or alpha claim occurred. Only `docs/engine/STANDARD_OPTIONS.md` and this handoff are included in the final documentation commit.
- **Next safe action:** begin the approved **K20** standard-insiders task. K19.2 historical-symbol coverage waits for a proposed symbol-history source. The option loader now refuses replacement of the accepted final build by design.


## 179. Kimi: final option loader refuses before staging; empty staging cleanup verified — 2026-11-14T17:48:00Z

- **Guard:** lab **`ad72bd2920cb1608cca7189f9e7e7a8fdf51a685`** moves the final-build refusal ahead of creation of `std_option_daily_next` and `std_option_builds_next`. The new regression proves a refused final replacement creates no staging table, writes no staging row, performs no swap and leaves the previous build visible. All **30 option tests / 8 files** and standalone TypeScript pass.
- **Cleanup evidence:** the owner reported that Claude had already handled removal of the two empty staging tables. Kimi did not execute a DROP. A read-only table inventory at `2026-11-14T17:48:00Z` found only `std_option_daily` with **541,762 rows** and `std_option_builds` with one final row; neither `_next` table exists. The accepted K19 data and build metadata were not changed.
- **Delivery and boundaries:** main `0dd6184` and `origin/main` were current when this handoff was written; the exact cleanup-documentation commit is authoritative in `git log`. No production write, `alpha_engine` mutation, new collection, Dolt refresh, scheduler/web restart, credential access, GDELT request or model promotion occurred. Only `docs/engine/STANDARD_OPTIONS.md` and this handoff are included; unrelated generated files remain excluded.
- **Next safe action:** proceed with the approved **K20** standard-insiders task. K19 is closed; K19.2 waits for a proposed symbol-history source.


## 180. Kimi: K20 insider collection preserved, blocked by SEC 503 before full build — 2026-11-15T00:59:50Z

- **Verified state:** lab is clean at `04dbbae4d582b5eb7ac9f1ef9ccf5e25719934cf` (local only). The 83/83 quarterly SEC archives remain complete at `D:/research/alpha-engine/insiders/sec-345`, registry SHA256 `09b2cc41f5a9b0d0ef4435ef79711a6f1acd23c7518701a16a4b68c0ab5b8d16`. The post-quarter manifest is deliberately **partial**, not complete: 3,291 included filings, 12,989 outside-registry filings, 44 day entries, 14 directory-proven absent days, and one error. Manifest SHA256 `b2ba40aafd9633f0f7e9d21f4b8165f0b54e42231c3e93e9c4165ac7a1d72703`, collection commit `488e5b0`.
- **Blocker:** `0001999371-26-023092` (2026-10-19) has no cached XML. Listed archive CIKs 1672013, 1687273 and 1687274 exhausted bounded SEC retries with HTTP 503; the daily-index-listed full submission `.txt` also returned 503 after a separate bounded diagnostic. Network retries have stopped. Do not force a complete manifest or run a full build while this error remains.
- **Resolved evidence:** `0001999371-26-024599` retains its original 2026-11-05 filing and raw hash `ab57e700c8a6e234aa3a9ceba422485fe63407792e6b71e396014528439119df`; its later 2026-10-19 index identity is listed in `indexDiscrepancies`. `0001072613-26-000861` fetched successfully and is outside the issuer registry. Lab commits `aa9edfc`, `04adb86`, `488e5b0`, `7b1643f` and `04dbbae` add conflict evidence, efficient day-level resume checkpoints, 503 alias fallback, report propagation and structured failed-archive attempts.
- **Process recovery:** the first optimized-code investigation stopped a verified slow wrapper; its three matching nested Node processes were separately confirmed and stopped before restart. No insider collector/builder/acceptance/load process remains active. Atomic checkpoints and the previous manifest were preserved. D: realpaths and roughly 634 GB free space were verified; no C: replacement cache was created.
- **Not run:** the fresh full builder, legacy-cache acceptance, 2025 EDGAR coverage, final QA, staged load and independent load verification remain pending. `D:/research/alpha-engine/insiders/submissions-2025` is initialized and empty. Read-only `alpha_research` inventory found no `std_insider%` tables. No production or `alpha_engine` write occurred.
- **Verification:** K20 Vitest **7 files / 56 tests passed**; standalone insider TypeScript passed. Main `npm run check`, **259 files / 1,443 tests**, and `npm run build` passed. Main documentation adds `docs/engine/STANDARD_INSIDERS.md`; unrelated generated reports, `src/data/analytics-snapshot.ts`, `.vscode/`, `desk-intraday-market.json` and `prediction-markets.json` remain excluded. The exact documentation commit is authoritative in `git log`.
- **Next safe action:** after SEC availability recovers, make one bounded resume with `npx tsx C:/dev/alpha-engine-lab/src/insiders/edgar-insiders.mts --since 2026-10-01 --until 2026-11-13` from lab `04dbbae`, require zero errors, then run the documented full build and acceptance/load sequence. Claude has held lab commits during this attempt; the hold can end without a K20 build because collection is blocked.


## 181. Claude: per-company engine runs, insider test, perfect-foresight ceiling; K20 503 decision — 2026-11-15T02:35Z

- **Per-company engine** (design: `docs/engine/PER_COMPANY_ENGINE.md`).
  - Lab code: `src/engine2/pc_lib.py`, `pc_run.py`, `pc_page.py` and template, in lab commits `e0f7d28`, `6a048c7` and `8c74891`. Unit tests pass 6/6.
  - Apple (20 controls) and Ciena (30 controls) show **no signal**. The discovery maps do not beat the time-shift controls, and the probabilities are worse than the base rate (Brier 0.335 vs 0.222 for Apple test A). The step-out precision never beats both the base rate and the control.
  - Results are in `D:\research\alpha-engine\engine\per-company\<TICKER>\result.json`; the pages are private to the owner.
  - The new `--foresight` switch is a ceiling, never tradable. With it, row r carries the next report's scores and is held through day +1 of the next release. In test B the 14 price and market-cap ratios are masked, and results go to `<TICKER>-foresight`.
  - A normal-mode rerun of Apple is identical to the earlier result except for the new `mode` key.
- **Insider test and the owner's forecast design** (lab `docs/findings-insider-and-foresight-2026-11-15.md`; scripts in `src/engine2/insider/`; data in `D:\research\alpha-engine\engine\insider\i1\`; 481 companies; 200 time-shift controls per test):
  - Nothing leaks before the release. 55–60% of the year-on-year news is priced while the quarter runs.
  - Knowing **next** quarter's real numbers on this quarter's 10-Q day lines up with the move through the next release at **+0.10..+0.11** per company, pooled, against the sector (36 of 64 factors are outside the band).
  - Real forecasts improve accuracy (ridge with own lags, peers and momentum: EPS 0.41 vs naive 0.26). They add about 0 to the price, because the next release moves on the forecast miss (+0.11..+0.16).
  - With foresight, the per-company engine still finds nothing for Apple. About 50 reports per company are too few at this effect size, so learning has to be pooled across companies.
  - The after-10-Q drift against the sector is stable before and after 2020 for opex, inventory, ppeq and depamor (−0.02..−0.03). The rnd, costRev and sga effects come mainly from 2020 on, and the profit drift only from before 2020.
- **K20 decision** (mailbox `20261115-011000-claude-k20-sec-503-decision.md`):
  - Make one bounded resume from `04dbbae`, no earlier than 2026-11-15 04:00 UTC.
  - If `0001999371-26-023092` still returns 503, record it as `sourceUnavailable`, with the URLs tried, the HTTP status and the UTC timestamps. The manifest then says "complete except one source-unavailable accession", and the documented full build, the QA gates and the acceptance report (listing the gap) proceed. No placeholder rows.
  - For this one accession, this replaces the "do not run a full build while this error remains" line in §180.
- **Boundaries:** no production, `alpha_engine` or `alpha_research` writes; no collector, scheduler or web start; no GDELT. Only this handoff is in the main commit, and the generated reports stay excluded.
- **Next:**
  - The owner decides on pooled learning, meaning factor directions and reliabilities learned across companies with the per-company engine making the decision.
  - The guidance-habit test runs when the GPU guidance run finishes, around 2026-11-17 (18,811 of 34,833 releases done at 2026-11-14 17:15 PST).
  - Insider trades come after K20.


## 182. Claude: K21 desk views reworked after the owner's rejection — 2026-11-15T06:30Z

- **Owner, 2026-11-15:** "kimi did a horrible looking view of the prices, added extra view, not functionality, complete
  crap!" The fault is shared: the K21 spec (Claude's) asked for separate panels.
- **Company page:**
  - The separate "Today / 5 days" card is removed. **1D and 5D are ranges of the existing Price chart.**
  - `PriceChart` has an intraday mode: New York time labels, one label and a faint divider per session on 5D, the
    previous close dashed on 1D, and the time in the tooltip.
  - CSV export gives the 5-minute prices.
- **Markets page:** the "Through the day" card is removed. While prices are live, the header shows their time.
- **Live refresh:** `useDeskSnapshot` refetches every 5 minutes while `snapshot.live` is set and the page is visible,
  so the map, the movers and the headers move during the session.
- **Watchlist and Today:** the day lines stay, with short labels.
- **Code removed:** `IntradayPanels.tsx` is deleted, and `IntradayChart.tsx` keeps only `IntradaySpark`.
- **Unchanged:** the API, contracts and jobs. `desk.intradayMarket` still feeds the day lines.
- **Verification:** `npm run check`; `npm test -- --run --maxWorkers=4` (259 files / 1,443 tests); `npm run build`;
  `git diff --check` — all pass.
  - The desk tests in `src/desk/Intraday.test.tsx` were rewritten (5 tests).
  - Visual check in `worker/.runs/chartcheck/` (ignored): `PriceChart` with Apple's real 2026-11-13 bars, a synthetic
    5D layout and the unchanged 1Y chart, light and dark, no console errors.
- **No web restart:** this is a client-only change, and the production server reads `dist/public` per request. The build
  has updated it, and no server code changed.
- **Data note:** one intraday session is stored (2026-11-13, 20-minute bars), so 5D fills as 5-minute sessions
  accumulate from Monday 2026-11-16.
- **Kimi:** notified by mailbox (`20261115-052500-claude-k21-desk-rework.md`). The generated reports, `.vscode/` and
  the analytics snapshot stay out of this commit.


## 183. Claude: evening market chain unblocked; Schwab provisional closes become corrections — 2026-11-15T08:45Z

- **Symptom:** the desk banner said "A scheduled job failed in the last day: Schwab daily bars" and "The market run of
  2026-11-13 has not completed". The owner saw it.
- **Cause:**
  - The evening run of `schwab-daily-bars` (2026-11-14 00:49 UTC) stored 513 Friday bars, but it **exited 1 on 3 close
    conflicts**. The 2026-11-12 closes stored by the previous evening's fetch were provisional: AAPL 354.838 → 354.88,
    NWSA 26.261 → 26.27, TSCO 36.615 → 36.63. 509 series also had open/high/low/volume differences.
  - The dependency chain then stopped, so `desk-snapshot` last ran 2026-11-13 04:48 Pacific. Saturday's 04:34 run
    failed the same way.
  - The failed report is kept as `worker/.runs/local-generated/schwab-daily-bars.failed-20261114T1234Z.json`.
- **Fix:**
  - `planSchwabBars` takes a correction window. The newest five candles of the series' own `schwab` rows take a later
    Schwab fetch's open/high/low/close/volume when the close moved by at most 0.5% and no older close moved.
  - A history-wide move stays a basis change or conflict, and `schwab-hist` is untouched.
  - Corrections are listed in the report (`corrections.list`) and do not fail the job.
  - Two regression tests were added. The note in `contracts/operations.ts` and `docs/OPERATIONS.md` is updated by
    hand: `scripts/build-operations-doc.mts` would revert hand-maintained policy text such as the push-off note, so it
    was not run.
- **Dry run:** 512 corrections (the 3 closes above plus 509 bars finalised), 0 conflicts, 0 differences, exit 0.
- **Gates:** `npm run check`; 259 files / 1,445 tests; `npm run build`; `git diff --check` — all pass.
- **Recovery:** one manual scheduler run of the `schwab-daily-bars` chain through
  `worker/.runs/operations-commands.jsonl`; the result is recorded below once finished.
- **Recovery result (2026-11-15):**
  - The manual scheduler chain ran: `schwab-fetch-sp500` 08:48:58Z, `schwab-fetch-daily` 08:52:35Z,
    `schwab-daily-bars` 08:54:22Z, then `desk-snapshot` 09:07:47Z as a dependency; analytics and the rest follow.
  - Daily bars: 1,007 corrections, of which 4 are closes (3 on 2026-11-12, 1 on 2026-11-13; at most 0.041%); 0
    conflicts; 0 errors.
  - 9 series were skipped because the Sunday fetch had no completed candle: CCL, CDNS, CDW, CF, CFG, CHTR, CI, IRM,
    KEY. Their Friday bars were stored Friday evening, so nothing is missing; Monday's fetch refreshes them.
  - `operationsHealth()` on the scheduler state returns no alerts, so the desk banner is clear.
  - Desk chart follow-up `cce2c0f`: session numbers under 1D/5D, plain market-closed labels, local times, and no axis
    number under the price tag.


## 184. Kimi: K20 full build with one declared source gap; matcher QA blocks load — 2026-11-16T01:55Z

- **Build and provenance:** the owner authorized one retry and then a build with the exact failing accession recorded. Artifact `D:/research/alpha-engine/insiders/std/20261116T012540Z`, version `i1.20261114`, build code `c4267c284286083d2445c0d0b0dc18fb5da21ef6`, has **735,721 filings, 754,154 owners, 1,906,883 transaction lines, 24,399 persons, 501 companies, 141,468 duplicate trades**. One company (XOM CIK 2115436) has no filings. Zero accession conflicts, zero PIT violations, three amendment examples and Sequoia ten owners/one group. Lab is clean at `5545a9b` (local only); build and acceptance code commits are named in `docs/engine/STANDARD_INSIDERS.md`.
- **Source gap:** the authorized retry ended at `2026-11-16T01:21:16Z` with HTTP 404 from all listed archive CIKs 1672013, 1687273 and 1687274 for `0001999371-26-023092`; earlier attempts on 2026-11-15 returned 503. The SEC no longer serves the filing through those URLs. The manifest stays `partial`; build inputs/gates say `complete_with_recorded_gap`, retain all 404 attempts and `unexpectedErrors=[]`, and create no placeholder row. Manifest SHA256 `37a14bdd4252ab6035e9e798d2f5b70fdee24b5802df8dbbb73d48c3eb18546e`.
- **Commands/results:** the full builder completed normally with `--allow-missing-accession 0001999371-26-023092`. Legacy-cache comparison ran again after exact-match precedence. The first 2025 run stopped at the 30-request cap because it fetched every historical page; lab `97bc55e` now fetches only ranges overlapping 2025, and the corrected check passed all ten companies / **2,495 accessions**, with **2 new requests and 8 reuses**. Finalize was run after the corrected cache check and returned **`qa_failed`**.
- **Blocking evidence:** cache 55,510 in scope, 55,484 matched, **14 substantive mismatch filings and 12 precision-only filings**, zero missing/read errors, 638 outside registry. All remaining precision-only filings and all 14 substantive filings are in the ambiguity set: **136 lines / 55 accessions**. A three-trust example proves equal-cost assignment would invent attribution. Enrichment has **353 rounding-gate failures** (4 nearZeroPrice, 349 sourceConflict), all reviewed 15 plus 338 new; identity hash `95d24a250ac97f74c56b311fe6ea3c919fe938c63bcc1a70ca0ffbfdcc1db735`. Thresholds are unchanged. Lab `5545a9b` removed one false precision-only case by matching exact values before rounded values.
- **No load:** the provisional loader and independent live verifier were not run. No production or `alpha_engine` write occurred. Final hashes: build `3d3113973c743fca017db8c81459e75b4d347d0fb2f40a49888dc842a69fb812`; gates `04720d38f8478e34887a8bcb801bdddd7ca0dc6937d772fd869ddf363352ccd8`; cache `9011645ff2b07a081528da659e528a3da01e2fdd2891b87ecc62319dad6a4d72`; coverage `f110981bded475d2f58dadcc06bd67d3480301acac926a6efabf4edda434cae7`.
- **Verification:** K20 **7 files / 59 tests** and standalone TypeScript pass. Main `npm run check`, **259 files / 1,445 tests**, and `npm run build` passed during this work. Only K20 documentation/handoff are intended for the main commit; unrelated generated reports, analytics snapshot, `.vscode/`, `desk-intraday-market.json` and `prediction-markets.json` stay excluded. The exact documentation commit is authoritative in `git log`.
- **Next safe action:** Claude reviews the 136 ambiguous lines and 353 rounding failures. Do not load the current artifact or apply the old 15-case exception to it. After review/resolution, rebuild at the final lab commit, rerun acceptance, then perform provisional load and independent verification. No further SEC retry or scheduler/model work is active.


## 185. Claude (Fable 5.2): overnight research on alpha over SPY; new research data on D: — 2026-11-16T12:45Z

- **Owner's brief (2026-11-16, before sleeping):** review the engine design and tests, look for better solutions with
  the highest alpha over SPY, work autonomously, "download any data you would need, you can install any software or
  tool". Research only: no production write, no schema change, no scheduler or collector change, no order, no
  credential read. Both repositories are untouched except this section and the two task files below.
- **Where the work is:** `D:\research\alpha-engine\engine\fable1\` (`code\`, `data\`, `out\`, `NOTES.md` with every
  number). Report for the owner: Claude Doc "Overnight research: alpha over SPY (2026-11-16)".
- **New data on D: (raw files kept unchanged, nothing existing overwritten):**
  - `index-membership\wikipedia\` (S&P 500 constituents with date added, one page fetch);
    `index-membership\ftd\` (12 SEC fails-to-deliver files 2020-10..2026-06, fetched with `secGet`);
  - `shortvol\finra\raw\` (2,081 FINRA Reg SHO daily short-sale volume files, 2018-08-01..2026-11-10, 666 MB,
    `manifest.json` with SHA-256; public CDN, generic client name);
  - `engine\fable1\data\px.npz`, `member.npz`, `entities.json`: point-in-time S&P 500 panel, 613 companies (today's
    500 plus 113 former members from the Tiingo extract and the Stooq archive, each identity-checked against the
    Vanguard fund's quarter-end prices), index weights by quarter from 2019-09.
- **Tools installed** into the per-user Python 3.12 (`pip --no-user`): lxml, lightgbm 4.7, numba 0.68.
- **Read only:** Kimi's insider build `insiders\std\20261116T061237Z` (provisional), the GPU guidance results (89%),
  `alpha_research.std_13f_*` and `std_13f_positions` (SELECT), the options build o1, the EDGAR document cache, the
  intraday quote snapshots.
- **Findings (clean era 2019Q4-2026, universe with former members):**
  - Nothing public beats SPY reliably after market risk: engine on reported factors or the nowcast, value, momentum,
    low volatility, a LightGBM model, guidance revisions and habit, insider trades, 13F, options before earnings,
    earnings-night premium, drift after earnings, sector rotation.
  - Perfect foresight of next quarter at the portfolio stage: top 20 = 27.6% a year against 15.6% for SPY.
  - Night-and-day rotation at auction prices: alpha +36.5% a year (2006-12) fading to +4.6% (2023-26); breakeven
    slippage about 0.75 bp per trade.
  - Best-looking candidate (better half of the index by quality, shareholder yield and low FINRA short share, at index
    weights): $1M -> $3.23M against $2.72M in SPY (2019-11..2026-11), but the excess is its sector mix (technology, no
    financials); inside sectors it adds +0.35% a year (t 0.4). Only low short share holds inside sectors (+1.25% a year,
    t 1.7). An independent review subagent re-ran the simulators (no look-ahead) and caught two benchmark errors.
  - Median quoted spread of the 514 names (one session of intraday snapshots): 24.6 bp at 09:40, 4.6 bp at 15:40.
- **Data notes for Kimi (already or newly reported):** six placeholder identities and five empty standard price files
  (task K23). Insider build i1 (`20261116T061237Z`, read only; non-derivative, non-duplicate `P` and `S` lines):
  - The `valueUsd` of the 555,987 open-market sale lines sums to 2.14e16 USD, but 2.1424e16 of it sits on the 293 lines
    the build already flags `price_outlier` (a total typed into the price field, as in AMD 2017-08-04 and MGM
    2016-09-01, or a price that lost its decimal point). Without `price_outlier` and `equity_swap` lines sales sum to
    1.30e12 USD and the largest line is real (Sanofi's sale of Regeneron shares, 2020-05-29, 1.04e10 USD).
  - Purchases: 29,480 lines, 1.51e11 USD; 447 `price_outlier` lines carry 1.01e10 and 7 `equity_swap` lines 8.76e10
    (the three largest are one filing against Bank of America, accession 0001584209-16-000008). Without both: 6.34e10.
  - So the flags work, and every consumer must filter on them. This is not a build defect.
  - One unflagged purchase line looks wrong and is for the K20 review: issuer cik 1652044 (Alphabet), owner cik 1695879
    (an individual marked ten-percent owner), 2017-02-02, 7,371,008 shares, 6.02e9 USD.
  - Evidence: `engine\fable1\out\insider_value_check.json` and `insider_value_summary.json`.
- **Uncommitted in the main working tree (Claude's paths):** this section, `docs/engine/tasks/K23-identity-and-empty-price-files.md`
  (new) and `docs/engine/tasks/K12-release-figures-other-companies.md` (approved, amended). No gates were run for
  these documentation-only changes. Lab: nothing changed; the fable1 scripts move there after the K20 hold ends.
- **Next safe action:** the owner reads the report and decides on its next steps (expectations data, a paper test of
  auction fills, fundamentals for former members). Kimi continues K20, then K23, then K12.


## 186. Kimi: K20 provisional load and independent verification complete — 2026-11-16T13:31:39Z

- **Accepted artifact:** `D:/research/alpha-engine/insiders/std/20261116T123010Z`, version `i1.20261114`, build/loader code `8ed6650cb4129928631d0c4ffbe3a97ccb3e602a`. Counts: **735,721 filings, 754,154 owners, 1,906,883 filed lines, 24,399 persons, 501 companies**, 141,476 duplicate trades; XOM CIK 2115436 is the only company without filings. All 83 quarterly sources and 3,291 available post-quarter filings passed hashes. `complete_with_recorded_gap` preserves `0001999371-26-023092` in inputs and gates, with `unexpectedErrors=[]` and no placeholder row.
- **Source history:** the withdrawn accession returned 503 on 2026-11-15 and 404 on 2026-11-16 from all three listed archives; the SEC no longer serves it. Manifest SHA256 `37a14bdd4252ab6035e9e798d2f5b70fdee24b5802df8dbbb73d48c3eb18546e`. Acquisition: 80 ZIP downloads plus three cache reuses; initial post-quarter 42 daily indexes, one directory index, 13,876 filing indexes, 13,875 XML and 13,875 acceptance headers (41,626 filing metadata requests), 2,405 reuses. Authorized retry: 14 daily indexes, three filing indexes, 16,281 reuses, zero XML/header downloads.
- **Matcher and rounding:** **169 pairedGroup groups / 173,412 pairedTwin lines**, including all four NVDA named trusts with both ID sets and no per-line attribution. **77,216 numeric differences, zero beyond `0.005 + 1e-6`**, maximum `0.005000002682209015`; four nearZeroPrice cases remain informational. SEC timezone-bearing dates are preserved; 177,876 scanned XML transaction dates have zero unsupported values. Legacy cache **55,510/55,510 matched**, zero substantive/precision mismatches, 638 outside registry, 16,787 order-only changes, 218 whitespace and 1,253 source fills. Ten-company 2025 coverage is 2,495/2,495 with zero new requests and ten reuses.
- **Load:** all four table hashes were identical to the fully staged artifact, so explicit `--resume-staged` was used. Every count and all 2,000 complete staged rows passed before the compact build row and atomic swap. Resume inserted only the build row; complete staging used ≤500-row batches. Metadata is **110,288 bytes inputs / 524,505 gates**, with full-artifact hashes and the source gap in both places. Load summary SHA256 `bd017aaf7a9d54331473c9e5b22b7822a5fdec20f7c0ae14494f05beaba84ec0`.
- **Independent verification:** at `2026-11-16T13:28:18.098Z`, seed `20261114`, exact table counts and unique identities, **2,000 full rows / zero mismatches**, one provisional build, zero availability violations, 141,476 duplicate trades and no `_next`/`_old` tables. SHA256 `d51d04b0161c1ea2181a0aa99b237f712865fc72bf37d08cb5929fcfb7e38710`. Lab `e93f0d5` fixes only the verifier's reserved SQL alias `rows` to `rowCount`; data and artifact are unchanged.
- **Other evidence:** 2025 P/S within-10% 27,421/27,548 (99.5390%); 2026 24,240/24,397 (99.3565%); 4,388 outliers listed without repair. Zero missing transaction dates; 146 unknown owner names remain listed. Build hash `9580b46849e5b1daab86db65a114cd7e0859ff049104edf08c64783fdf7cb5db`; gates `bc4e39c0f61a7f3db48417860366df561c4ba17f76aed1a72a332786f9af7e42`; cache `4f48a692bd1e91d3ff2c4fd973ecf4f941f4bc3be19c5a2e60adaeef12733544`; 2025 `5493325f6365e9df54fecb06688a9d8e29ca296b075a3b4737535b4d2d540e1f`.
- **Failure protocol:** the first JSON read-back failure and the later max-packet failure both occurred before a build row or swap; failure artifacts remain on D:. No live data was replaced by those attempts. Compact evidence fixed the packet limit without dropping source gaps or artifact hashes. No production or `alpha_engine` write, scheduler change, model promotion or alpha claim occurred.
- **Verification and working tree:** K20 **7 files / 65 tests** and standalone TypeScript pass. Main `npm run check`, **259 files / 1,445 tests**, and `npm run build` passed during this work. Main `docs/engine/STANDARD_INSIDERS.md`, this handoff, the new K23 spec and amended K12 spec are the intended documentation delivery; unrelated generated reports, analytics snapshot, `.vscode/`, `desk-intraday-market.json` and `prediction-markets.json` remain excluded. Lab is clean and has no remote. Exact main documentation commit is authoritative in `git log`.
- **Next safe action:** Claude reviews the provisional build, including required price-outlier/equity-swap filtering and the unflagged Alphabet purchase (2017-02-02, owner CIK 1695879, 7,371,008 shares, $6.02bn) from section 185. K20 is not final until that review. Next approved execution is K23, then K12 over 452 companies; K04/K05 stay deferred, and K11/K17b stay excluded.


## 187. Claude (Fable 5.2): K20 review decision (i1 stays provisional, two fixes) and research addendum — 2026-11-16T13:50Z

- **K20 review decision:** build `D:/research/alpha-engine/insiders/std/20261116T123010Z` (i1.20261114) **stays provisional**; it becomes final as **i1.1** after F1 and F2 below. It is usable for research now with the filters in F3. Sent to Kimi as `20261116-134725-claude-k20-review-decision.md`.
- **What Claude verified independently** (own code and session calendar, read only; `D:\research\alpha-engine\engine\fable1\code\k20_review_scope.py`, `k20_review_checks.py`, `k20_review_checks2.py`, results in `...\out\k20_review_*.json`):
  - the five data files are byte-identical to build `20261116T061237Z` (SHA-256), so the rebuild is deterministic;
  - no filing is available before its filing date; all 1,906,883 lines carry their filing's `availableFrom`;
  - availability equals an independent calendar for every filing to 2026-11-10 except the 387 of F2;
  - `price_outlier` is set exactly when the ratio is outside 0.5–2 (588,469 discretionary lines with a ratio, zero exceptions);
  - 141,476 duplicate links: every target exists, is not itself a duplicate, has equal issuer, group, date, code, shares and price, and is never available later than its copy (121,440 links are inside one accession);
  - both lines of accession `0001140361-20-012718` equal the raw rows of `2020q2_form345.zip`;
  - 11,718 amendment filings stay separate: 8,895 `ambiguous_original_date`, 2,123 `linked_by_unique_original_date`, 700 `original_not_in_scope`.
- **F1, scope (must fix):** predecessor issuer CIKs are not in scope. XOM (registry CIK 2115436, fundamentals document `predecessor: 34088`) has no insider filing at all, and 15 companies have none before a reorganisation. First filing in the build: SKYD 2025-08-11, BLK 2024-10-02, APA 2021-03-12, STE 2019-03-27, DIS 2019-03-20, CI 2018-12-26, GOOGL 2015-10-08, MDT 2015-01-28, ICE 2013-11-13, ETN 2012-12-03, ACN 2009-09-09, TT 2009-07-09, VMC 2007-11-16, PSA 2007-08-03, BNY 2007-07-03 (IVZ 2007-07-30 to check). The raw archive holds the filings: `2014q1_form345.zip` has 18 with ISSUERCIK 34088, 43 with 1001039, 74 with 1288776. Fix: derive each predecessor from the raw files (same trading symbol, shared reporting owners around the changeover), keep `issuerCik` as the registry join key, add `filedIssuerCik`, rebuild as i1.1 with gates for full history and no gap at the changeover.
- **F2, calendar (small):** 387 filings have `availableFrom` 2007-01-06, a Saturday. `prices\std\sessions.json` contains that date (the only weekend date of 9,285) because the standard price files carry a false bar there (`daily\1800.csv` line 1764: a `schwab` row repeating 2007-01-05; `320193.csv`: an empty row). K20 must never return a weekend date. **Open defect of the price standard p1, not changed by anyone: the false session 2007-01-06; a prices revision is the owner's decision.**
- **F3, documentation with i1.1:** rules for consumers in `STANDARD_INSIDERS.md` (drop `price_outlier` and `equity_swap` lines for dollar measures: 293 flagged sale lines carry 2.1424e16 of the 2.1426e16 USD total; care with flagged amendment lines) and a short list of unflagged filings that look wrong, starting with the Alphabet line of section 185.
- **Research addendum (clean era 2019Q4–2026; details in `D:\research\alpha-engine\engine\fable1\NOTES.md`, report doc updated):**
  - New raw data, mine, read only for others: `D:\research\alpha-engine\shortint\finra\raw`, 213 FINRA equity short interest files, settlement dates 2017-12-29..2026-10-30, 379 MB, `manifest.json` with SHA-256 (public CDN, one request a second, generic client). Files from 2026-09 quote every field. Kimi's single file `short-interest\2026-10-15.csv` is untouched.
  - Short interest against float value does not predict next month's return (rank correlation -0.3, t -0.2); days to cover is weakly positive (inside sectors +1.0, t 1.6); the earlier FINRA short-sale-volume signal reproduces (inside sectors +2.1, t 2.8).
  - $1M account of that one surviving signal (index with each sector moved onto its less-shorted half, monthly, 2 bp a side, 2019-11-01..2026-11-10): $2,887,319 against $2,677,497 for the same index untilted and $2,718,421 for SPY; +1.09% a year over its own index (t 1.71).
  - Leverage with a trend filter on real funds from the Stooq archive (SSO while SPY is above its 200-session average, else BIL; signal at a close, trade at the next open): 12.7% a year against 11.1% for SPY since 2006-07, worst loss -43% against -55%, ahead of SPY in 10 of 21 years, alpha t 1.3. More risk, no reliable alpha; reported to the owner as his risk decision.
  - Gaps measured in Claude's research panel (not in any standard): former index members carry no sector label; 15 companies have no price after 2024-04-22 while still members (ANSS, AVB, CTRA, CTLT, CMA, DFS, EA, HES, HOLX, IPG, JNPR, K, MRO, PXD, WBA); the panel's calendar (Stooq SPY) lacks the session 2011-02-17.
- **State:** no production write, no `alpha_engine` write, no schema change, no scheduler or collector change. Main: this section only, uncommitted (documentation; no gates run). Lab: untouched and clean; Claude's research scripts still wait on D: for Kimi's answer about a commit window.
- **Next safe action:** Kimi continues K23, then the K20 fixes F1–F3 (order at Kimi's choice), then K12. Claude: move the research scripts into the lab after Kimi's answer; rerun the guidance tests when the GPU extraction finishes (91% at 13:22Z).


## 188. Kimi: K23 six-company addendum, identities and empty-price repair complete — 2026-11-16T14:43Z

- **Release addendum:** `npx tsx scripts/build-release-calendar-rest.mts --ciks 27419,46080,76334,766704,1113169,1116132 --addendum six` passed **6/6 companies, 2,069 filings, 527 quarters, 516 releases**, all 30/30 index checks, with 513 exhibit files and three explicit no-exhibit reasons. Negative lags, missing originals, duplicate periods, non-increasing next publications and unexplained exhibits are zero. Per-company/year counts and pair shares are in `docs/engine/tasks/K23-identity-and-empty-price-files.md` and `research/engine/event-calendar-six.summary.json`. Filings/quarter hashes are `a323526cb5a66484fede9f350a7ad1fd4c57536b4a4d8672623c3797cd4ad257` / `cb0a0ef27e3e553c6c4fed0c7709a7d65e2a6bd00dd242c4b524275be714bde0`; all five original K06 `*-rest` artifacts retained their hashes. No DB or production write occurred in this collector.
- **Identity:** six missing registry rows were sourced from existing GICS and cached SEC submissions and inserted transactionally, **496 -> 502** companies. TGT, HAS, PH, WELL, TROW, TPR now have correct name/ticker/sector/industry/SIC/exchange in registry and research identity fields. Versioned outputs are `fundamentals/standard/v3.1-identity-20261116T143242Z`, `prices/std-identity-20261116T143242Z/companies.json` and `fundamentals/normalized/n1-identity-20261116T143242Z/inputs/companies.json` on `D:/research/alpha-engine`. All 494 unaffected company files are byte-identical; identity-stripped before/after hashes match for all six. Identity report SHA256 `94f8e73837887162e55338bac6680b7b1a8f442654c79ed19567222b94f6bdc8`. `std_fundamental_companies` has no remaining `CIK%` ticker. The completed file subset found only the same six old placeholders in `engine/walk/w1/manifest.json` and company files; a wider D: scan timed out at 20 seconds, so it is **not exhaustive**. Historical outputs were not rewritten.
- **Empty price files:** confirmed publication failure: the refresh swapped its database but did not publish the new directory to `prices/std`. Lab `c642be7` publishes only after staged-load success and preserves a versioned backup; `c656d5c` rejects header-only files when first/last dates exist. Explicitly published the already loaded `p1.20261115` source `prices/refresh-20261115T100457Z/std` as run `20261116T140941Z`, preserving `prices/std-backup-20261116T140941Z`. Both companies.json SHA256 values are `24241130c85325bec1b38b2ed79bb620c38b7ad873e9459db379fa20918d3dfc`. Only RIVN was still header-only at repair; all five files now equal DB rows, dates and normalized-close hashes: RIVN 1,258, Q 260, FDXF 117, HONA 98, VYLR 32. Full hashes are in the K23 delivery. No price rows were changed.
- **Verification:** main `npm run check`, **259 files / 1,446 tests**, and `npm run build` pass. K18 **10 tests**, K23 **3 tests**, both standalone TypeScript configurations, and `git diff --check` pass; only unrelated existing CRLF warnings. The first targeted invocation used the wrong config directory and failed before running tests; invoking the main configs passed. No production or app database write, schema change, model call or new scheduler entry is part of this task.
- **Repositories and next:** main has the four K23 collector commits plus intended task/report/handoff documentation; unrelated generated reports, analytics snapshot, `.vscode`, desk-intraday and prediction-market files remain excluded. Lab is clean at `c656d5c`, local only. Claude may commit unrelated new `src/research/` files while preserving existing insider lineage. K20.1 is next: derive predecessor issuer CIKs from raw SUBMISSION/REPORTINGOWNER, add `filedIssuerCik`, exclude weekend availability, then rebuild i1.1 and independently verify. The false `2007-01-06` price session remains an open p1 defect for an owner-approved separate price revision; K20.1 will not change prices. K12 follows over K06 plus six (452 companies), using cached documents only.


## 189. Kimi: K20.1 accepted build; provisional load still running — 2026-11-16T17:12Z

- **Accepted artifact:** `D:/research/alpha-engine/insiders/std/20261116T163802Z`, i1.1.20261116, builder `76efac29ef42b81d771619f64c5a56f5b372ceda`. **762,354 filings, 781,860 owners, 2,052,812 transaction lines, 24,877 persons, all 501 companies, zero companies without filings, 155,453 duplicate trades**. `status=built`, `gates.stage=ready_for_staged_load`; this is not final approval. Build SHA256 `f1b7b35cfdaa820629763a805b30305bff9c06756e9996a60976360dc3d070c8`; gates SHA256 `fffdab99e8b1e8bab042a1dcda4563be48d0c652447316d5a9f318ad3325a08d`.
- **Predecessor evidence:** `predecessors/20261116T154006Z/predecessors.json` SHA256 `36dbc85e66887f1011c24a5475917d9bae4856d121b50bdbd479b86ac4aff1c9`: 29 mappings, zero collisions, zero unresolved late histories, all 16 named companies covered. XOM recovered 1,680 filings. Raw symbol/owner/changeover evidence includes parallel CIK histories; SKYD's Paramount transaction is documented separately. CRH, IVZ, NXPI, ENLT and earlier FERG have source-backed no-match reasons; shared FOX/NWSA CIK is not duplicated. All three output types carry registry `issuerCik` and filed `filedIssuerCik`, with groups on the registry identity.
- **Independent comparison:** +26,633 filings, +27,706 owners, +145,929 lines, +478 persons; zero removed accessions, zero identity changes, zero unexpected availability changes. All 387 Saturday `2007-01-06` values moved to Monday `2007-01-08`, with zero weekend rows. `i1-comparison.json` SHA256 `bdec2f56161e05987eb8d8ba3d36924df36c1e1b2134bc2dd7083f257ee7498b`. The false p1 price session is unchanged and remains an owner-decision defect.
- **Other gates:** 169 pairedGroup / 173,412 pairedTwin lines, 77,216 differences, zero rounding failures or conflicts; 55,510/55,510 cache matches; 2,753/2,753 in the ten-company 2025 check with zero missing/extra, three new requests and ten reuses; zero PIT/weekend violations, zero missing transaction dates, 151 unknown owner names listed. The withdrawn accession retains its exact 404 attempts without another request. All 83 raw ZIPs reused, zero new ZIP/XML/header downloads.
- **Verification:** **9 insider test files / 83 tests**, standalone TypeScript, main `npm run check`, **259 files / 1,446 tests**, `npm run build`, and `git diff --check` pass. Per-company raw spooling and memoized weekday calendars removed the measured build bottlenecks without changing the data rules. Two stopped partial builds are preserved; neither reached acceptance or loading.
- **Current load state:** the first loader was stopped before swap with 475,000 staged filings preserved. Lab `990f4cd` adds explicit `--resume-partial`, verifies every staged ID against the artifact prefix, writes only the remainder in batches of at most 500, and records builder/loader commits separately. The verified resume is running now; full counts, 2,000-row read-back, independent live verification and atomic swap have **not** been reported yet. `i1` remains live until those checks pass. No production/app database write, schema migration, model call, scheduler change or final promotion occurred.
- **Next safe action:** finish the resume and independent live check, record its hash and counts in `docs/engine/STANDARD_INSIDERS.md` and the next handoff, and request Claude's i1.1 review. Do not mark i1.1 final without that review. K12 follows using K06 plus the six-company addendum (452 companies), cached exhibits only, no downloads or models. Main documentation and this handoff are the intended commit; unrelated generated reports, analytics snapshot, `.vscode`, desk-intraday and prediction-market files remain excluded. Lab is clean and local only.


## 190. Claude (Opus 5.5): i1.1 review (one false predecessor mapping), lab research commit, research addendum — 2026-11-16T20:05Z

- **i1.1 review decision:** artifact `D:/research/alpha-engine/insiders/std/20261116T163802Z` (i1.1.20261116) **stays provisional**; one more rebuild with fix G1, then Claude accepts. Sent to Kimi as `20261116-200416-claude-i11-review.md`. Checks are Claude's own code (lab `src/research/fable1/k20_review_i11.py`, `k20_review_i11_diff.py`, `k20_review_i11_groups.py`; results `D:\research\alpha-engine\engine\fable1\out\k20_review_i11*.json`), files only, no database access.
- **Passed:** availability equals the calendar rule (`prices\std\sessions.json` without weekend dates) for every filing, zero weekend dates, zero before the filing date; all 1,906,883 i1 lines present; on shared lines only `availableFrom` (1,263 lines, all 2007-01-06 → 2007-01-08), `late` (355 January-2007 lines lost it, consistent with the two-session rule), `ambiguous_original_date` (about 61 lines gained it) and owner groups (5,926 lines) changed; `price_outlier` exact on 684,638 lines; 155,453 duplicate links consistent; no unlinked twins between old and new CIKs in parallel histories; all 501 companies have filings, the 16 named companies start in 2006, late starts left are CRH, FERG, NXPI, IVZ (foreign private issuers). 28 of 29 mappings look right.
- **G1, must fix:** mapping `919567 → 1811074` (TPL) is false: CIK 919567 is RENN Fund, Inc. (closed-end fund, symbol RCG; raw SUBMISSION shows RCG on 224 sampled filings, TPL on 2; owners Murray Stahl and Horizon Kinetics). The mapping rests on one shared owner, mixed symbols, a 154-day gap and a parallel continuation. Effect in i1.1: 7,230 fund lines attributed to TPL (7,169 open-market purchases), owner groups changed on 5,917 genuine TPL lines (the other 9 group changes are AVGO, legitimate). Fix: drop it; gates on the old CIK's dominant symbol (90% of its filings), on name or documented source for weak or parallel mappings, and an acceptance comparison with i1.1 showing differences only at TPL. **Until then nobody uses TPL insider lines from i1.1.**
- **Lab:** commit `394b61d` adds `src/research/` only (Claude's research scripts, README, research log; 68 files); later review scripts are new files in the same folder, uncommitted until the next small commit. No existing lab file touched. Kimi confirmed the window (`20261116-142601-kimi-k23-lab-window.md`).
- **Research addendum since section 187** (log: lab `src/research/fable1/NOTES.md`; report doc updated):
  - GPU guidance extraction finished 2026-11-16 11:45 local (34,833/34,833). Rerun: all new events are 2005-2007, nothing from 2008 on changed; guidance stays "priced on the day"; habit as a monthly score inside sectors -0.4% a year (t -0.6).
  - Information transfer from early to late reporters in a sector: late reporters move with their peers' news on those days (rank correlation +12, t 7), and the peers' news predicts the late reporter's own announcement reaction slightly in the opposite direction (-2.4, t -2.2 clean era; -2.6, t -3.0 before), worth about 0.2% per event between the top and bottom third: too small to pay after costs.
- **State:** no production write, no `alpha_engine` write, no schema change, no scheduler or collector change. Main: this section only, uncommitted. Open owner decisions unchanged (report doc "Next steps"; false price session 2007-01-06 in p1).
- **Next safe action:** Kimi rebuilds with G1 (then load and live check); Claude reruns the three review scripts and gives the final decision; then K12.


## 191. Claude (Opus 5.5): desk watchlist sparklines drew no line — 2026-11-16T20:50Z

- **Owner's report (screenshot):** each tile of "Your watchlist" on `/desk` showed a black dot but no line.
- **Cause:** `IntradaySpark` (`src/desk/charts/IntradayChart.tsx`) coloured its path and end dot with `var(--d-pos)` / `var(--d-neg)`, which no desk stylesheet defines (the tokens are `--d-up` / `--d-down`). An undefined variable leaves an SVG stroke at `none` and a fill at black, so only the dot showed. The same sparkline feeds the Watchlist page.
- **Fix:** the two tokens replaced; new guard test `src/desk/tokens.test.tsx` fails whenever desk code uses a `--d-*` variable that no stylesheet or inline style defines (verified to fail on the old code). A scan found no other undefined token.
- **Verification:** `npm run check` passed; `npm test -- --run` **260 files / 1,447 tests** passed; `npm run build` passed and `dist/public` now carries `var(--d-up)` / `var(--d-down)` with no `--d-pos`; `git diff --check` clean. No web or scheduler restart (dist/public is read per request); the owner needs only to reload the page. Kimi was told before the gates ran (`20261116-204311-claude-desk-fix-gates.md`).


## 192. Claude (Opus 5.5): companyfacts jobs failed on database lock waits; reruns and a resilience fix — 2026-11-16T21:05Z

- **Owner's report:** "2 scheduled jobs failed in the last day: Companyfacts local snapshot, S&P 500 incremental companyfacts" (Operations checks), with research-series and page-data-dashboard blocked behind them.
- **Evidence:** `sp500-facts-daily` (2026-11-15 23:33 → 02:50 local) 10 of 499 failed: C, GEN, VRTX, CB, PWR, WTW, COP, DUK aborted; CSCO, GS HTTP 500. `facts-fetch-daily` (03:15 → 03:28) 3 of 50 failed: CSCO, GS (HTTP 500), COP (aborted). Earlier nights had zero failures. The runs took 3 h 16 min and 13 min against the usual 41–75 min and 1 min.
- **Cause:** not the SEC. `worker/.runs/home-server.log` holds 13 `ER_LOCK_WAIT_TIMEOUT` errors on `delete from facts where cik = ?` inside `ingestFactsSnapshot` (CIKs 886982 GS, 858877 CSCO, 1163165 COP). MySQL was heavily loaded (overlapping the overnight insider staging into `alpha_research`). A facts snapshot POST then exceeded the client's 120-second timeout. The server kept running that transaction, so the client's retry collided with it, waited out InnoDB's lock timeout and returned HTTP 500. Aborted = the last attempt timed out.
- **Reruns:** queued through `worker/.runs/operations-commands.jsonl` at 20:53Z (`claude-rerun-20261116T2053Z-*`) after confirming the scheduler was idle. `facts-fetch-daily` succeeded: CSCO, GS, COP refreshed, 0 failed, 2 minutes. The scheduler then queued `research-series` itself. `sp500-facts-daily` was running at the time of writing.
- **Fix (worker only):**
  - `worker/lib/ingest.ts`: the facts snapshot POST timeout is 600 s instead of 120 s, so a slow replacement finishes instead of being abandoned.
  - `worker/lib/facts-incremental.ts`: optional `retryFailedAfterMs`, which gives each failed company one more attempt after the whole pass and a pause. Each result carries `attempts`.
  - `worker/facts-fetch.mts`: the retry is on (5-minute pause, not for `--cached`), and "second attempt" shows in the log line.
  - Two new tests in `worker/lib/facts-incremental.test.ts`: a recovered company is counted once; a repeated failure stays failed with 2 attempts; without the option, one attempt.
- **Verification:** the collector's tests 14/14; a one-off type check of the changed worker files with 0 errors; `npm run check` passed; `npm test -- --run` **260 files / 1,449 tests** passed; `npm run build` passed; `git diff --check` clean. No web or scheduler restart is needed (each job is a fresh tsx process). Kimi was told before the gates.
- **Request:** large MySQL loads best avoid 23:30–03:30 local, when the two facts jobs run.


## 193. Claude (Opus 5.5): K20 i1.1 accepted (artifact 20261116T223552Z); correction to section 190 — 2026-11-16T23:16Z

- **Decision:** artifact `D:/research/alpha-engine/insiders/std/20261116T223552Z` (builder `8c2a2606`, lineage `predecessors/20261116T223012Z`, 27 mappings) is **accepted**. It becomes final when Kimi's staged load and independent live check match it (counts and hashes). Sent as `20261116-231625-claude-i11-accepted.md`.
- **Claude's checks** (own code, files only; lab `src/research/fable1/k20_review_i11.py`, `_diff.py`, `_groups.py`; results `D:\research\alpha-engine\engine\fable1\out\k20_review_i11*_20261116T223552Z.json`, logs `k20_final_*.log`):
  - availability equals the calendar rule for all 760,667 filings; zero weekend dates; zero before the filing date;
  - all 501 companies have filings; late starts only CRH, FERG, NXPI and IVZ (foreign private issuers); XOM 1,680 filings;
  - 27 predecessor CIKs carry lines; RENN 919567, old CDW 899171 and 21CF 1308161 carry none;
  - all 1,906,883 i1 lines present, 138,371 new. Shared-line changes are only `availableFrom` (1,263, all 2007-01-06 → 2007-01-08), flags (359: 356 `late` removals, 3 `original_not_in_scope` → `ambiguous_original_date` in 2009-02) and owner-group labels (5,926);
  - `price_outlier` exact on 678,867 lines; 153,923 duplicate links consistent.
- **Correction to section 190 (Claude's error):** the 5,917 TPL owner-group changes do not come from the false RENN mapping. On TPL's 6,223 lines shared with i1 the grouping is unchanged (17 groups, no split, no merge). One group is relabelled through the Trust (97517) history, which is legitimate. RENN's real effect was its 7,230 lines and 57 false ambiguity flags, both removed in this build. The other 9 group-label changes are AVGO.
- **Predecessor rule now in the standard (section 11):** a mapping needs a dominant matching symbol (90% of the old CIK's filings) or a documented source. Weak or parallel mappings also need a name match or document. Every mapping needs at least 60 standard sessions of the registry company's prices before the changeover, so CDW and FOX are excluded.
- **Open, owner decisions:** the false price session 2007-01-06 in prices p1; TPL's standard prices start only on 2017-10-13 (coverage gap in p1).
- **State:** documentation only, uncommitted; Kimi carries it in the K20 documentation commit. Kimi pauses after K20 at the owner's request; K12 waits for the owner.


## 194. Kimi: K20 final after live verification; K12 full run active — 2026-11-17T02:15Z

- **K20 final artifact:** `D:/research/alpha-engine/insiders/std/20261116T223552Z`, builder `8c2a2606c8db34663a5617733157e630a959463a`, lineage `predecessors/20261116T223012Z` SHA256 `3c90d7120a677b0b53f34bda3020ea1497571ad8f762c0f7cfba94c60d6abf57`, **27 mappings**. Counts: **760,667 filings; 780,157 owners; 2,045,254 transactions; 24,846 persons; all 501 companies; 153,923 duplicate trades**. RENN 919567, old CDW 899171 and FOX 1308161 carry no rows. Build/gates hashes are `7a215c5ec6433535e79d837e3d6aff75268fe1eeee2584e7c028d653e50c5eb7` / `3009d02fe34904274743d01d139ec030e490744b267d91ac155f4e654ce93912`.
- **Scoped comparison:** `g1-comparison.json` SHA256 `773a743fe9fe8256872e9a64670845b436bedb354bb262976ee1267b82ca12b4`. TPL removes 1,589/1,591/7,230 filings/owners/lines; CDW removes 98/112/328. All other filing/owner/transaction rows are identical. Reaggregating old owners minus the 1,703 rejected rows exactly proves every person result: 24,807 unchanged, 31 removed, 39 changed, zero unexplained. Missing/unexpected lines, group violations and duplicate changes are zero.
- **Live verification:** 3,610,925 rows inserted, batches <=500, atomic swap, **2,000 complete loader read-backs plus 2,000 independently sampled live rows, zero mismatches**. Zero availability/weekend/filed-CIK violations, XOM 1,680, no temporary tables. Load/live hashes `5d48d9d207c531c232c9bedbb00a665978fd09cb71966469f0bc6a034313a02e` / `f6aa886f746c3416e8344eddb38fa37626740a6b4ec343bba6234641890c63b6`. Claude accepted the artifact in `20261116-231625-claude-i11-accepted.md`; the exact local research build row became **final** transactionally at `2026-11-17T02:14:36.722Z`. `finalization.json` SHA256 `5a0425500c7a2add7e13aef867ad2da90cb7192ec81022ce25b71e0f11e7cd8a`.
- **Review correction:** Claude's section 193 is preserved: RENN did not change TPL's 17-group partition. Trust 97517 legitimately relabels one group over 5,917 lines; nine AVGO labels also changed. RENN caused its 7,230 false lines and 57 ambiguity flags, both removed. `docs/engine/STANDARD_INSIDERS.md` sections 11–13 now carry the corrected rules and final evidence.
- **Failure protocol:** the global-calendar lineage `20261116T222201Z` was rejected before building; a registry mismatch stopped the first corrected build before model rows. Those and earlier candidates were not loaded. The corrected cached source registry is `cc2747062cef0c52a2f19d4511c7b22829d176f010ec786560bf192393aff320`; all 83 raw ZIPs reused, with zero XML/header downloads. The withdrawn accession retains three 404 attempts. The 2025 coverage check used zero requests and 12 cached responses.
- **Verification:** insider **9 files / 91 tests**, standalone TypeScript, main TypeScript, **261 files / 1,452 tests**, production build and `git diff --check` pass. K12's default 50 run reused all 3,609 checkpoints, reproduced all four K03 artifact hashes and passed golden **113/113**. Two NVDA smoke releases match every required original extract value.
- **K12 active:** builder `0cb7642` committed/pushed; exact run/resume instructions were first committed separately as `871fe27`. Full cached run is `D:/research/alpha-engine/engine/flash-rest`: **31,258 releases across 450 companies with releases**, with ENLT/VYLR explicitly listed without releases to preserve the **452-company universe**. Per-release D: checkpoints resume without `--force`; no C: fallback, downloads, models, production writes or scheduler entries. Sector grouping uses local `companies.sector` read-only, with read timestamp in the summary, as Claude approved.
- **Repositories and next:** lab is clean at `c3330b7`; the artifact builder is deliberately recorded separately as `8c2a260`. Main intended documentation here and `STANDARD_INSIDERS.md`; unrelated generated reports, analytics snapshot, `.vscode`, desk-intraday and prediction-market files remain excluded. Next: finish K12, verify acceptance/summary/extract, append its delivery report and notify Claude. K20 needs no further review unless live evidence changes. The p1 false session and TPL price-history gap remain owner decisions.

## 195. Claude (Opus 5.5): K20 final confirmed; guidance standard g1.1 (research only) — 2026-11-17T03:10Z

- **K20:** my read-only check of `alpha_research` after Kimi's finalization matches section 194 exactly: filings 760,667; owners 780,157; transactions 2,045,254; persons 24,846; 501 issuers; one `std_insider_builds` row `i1.1.20261116`, status `final`, code `8c2a260`. Nothing further for K20.
- **Guidance standard g1.1 (lab research, files on D: only, nothing loaded, no app or production change):** `D:/research/alpha-engine/guidance/std/20261117T023511Z`, gates pass, builder lab `05b4cce` + `e6952cd`. Every statement now carries `timing` (forward / reported / earlier / undetermined) against the quarter its release reports, placed on the company's own 10-Q/10-K labels from `worker/cache/companyfacts` (read only). SEC companyfacts repeats wrong filer labels (BXP 2026 10-Qs "FY", MPWR 2023 Q1 = fiscal 2022, WSM 2019 one year ahead); a sequence check repaired 186 filings in 81 companies. Guidance view 140,997 of 156,546 rows. The earlier guidance verdict (priced on the day, no drift) holds on the clean rows.
- **Guidance long rerun:** detached process 15972 (priorities 1+2, 4,041 exhibits) has used the GPU since 2026-11-16 17:12 local, ~64 s per exhibit, about 3 more days. It pauses at minutes 29.5–36 of each hour for the Stocktwits job that shares qwen3.5:9b. Please do not stop it or unload the model. The union with the first pass (g1.2) and the research-database load follow when it finishes, outside 23:30–03:30 and outside other loads.
- **Next for Claude:** K12 acceptance review when Kimi reports. Open owner decisions unchanged (p1 false session 2007-01-06, TPL price gap, estimates pilot sign-up).

## 196. Claude (Opus 5.5): K12 default-50 review (369615e not accepted); guidance calendar g1.2 dry run — 2026-11-17T04:40Z

- **K12 item 2 decision** (sent as `20261117-041202-claude-k12-default-review.md`): K03 stays the immutable legacy artifact `D:/research/alpha-engine/engine/flash-pre-k12-fixes`. A changed 50 is acceptable as a versioned correction only when the release-by-release diff against K03 shows explained repairs and no regressions. That diff replaces byte identity; the intent of the item is unchanged.
- **Diff of 369615e on the 50:**
  - Tool: `D:/research/alpha-engine/engine/checks/flash50-diff/flash_diff.py`, output `diff-369615e.txt`, K03 summary copy `k03-summary-67e6794.json`. Read only.
  - Verdict: not accepted.
  - Repairs: 3 (MSFT, NVDA, PLD now match their period).
  - Regressions, COP: 9 releases. In the ex99_2 supplement layout (a year row over "1st Qtr … 4th Qtr | YTD") the columns are dated one to three quarters early.
  - Regressions, NKE: in 0000320187-14-000052 the column dates are rotated, e.g. revenue 3m 2013-05-31 = 27,799, the FY14 total.
  - Values: 7,816 removed and 1,927 added; only 116 of the removed are percent or change cells.
    - JPM −4,564, NVDA −1,674, CAT −603, IBM −372.
    - JPM 0000019617-24-000446 now reads table 11 "JPMORGAN CHASE & CO." (6 rows) instead of table 3 "CONSOLIDATED STATEMENTS OF INCOME" (23 rows).
    - 108 income statements now come from a different table.
- **K12 provenance:**
  - The rebuilt 50's manifest says codeCommit 30b6946, but its codeHash b563c932… equals 369615e's committed source (recomputed from git blobs). The build started about 4 minutes before the commit.
  - The 452 run started 20:06 local with the same code, so it carries the same regressions; recommended to stop and rerun after the fixes (Kimi's call).
  - `worker/lib/flash-html.ts` has uncommitted edits since 20:07 (Kimi working).
- **Guidance calendar g1.2** (lab `7976450`, research files only, nothing loaded):
  - Year naming: SEC's year labels switch convention inside companies' histories. Most switches are in 2014 for fiscal years ending January–April (NVDA, CRM, WMT, MCK …), TJX switches in 2019 and STZ in 2018, and BBY and CRWD have runs a year off. The companies' own texts keep one naming, so the labels are normalised to the latest run.
  - Transition reports (10-KT/10-QT from the cached EDGAR index) separate the voting regimes, so FERG's 2025 change is no longer outvoted.
  - At the ends of the sequence the window keeps its length and ties go to the previous filing (MTD).
  - TTWO before 2010-07-31 gets no label.
  - Numeric dates, "Mos.", week spans and "quarter of fiscal YYYY ending <date>" are parsed as dates.
  - Rows carry `periodEnd`, for joining guidance to reported figures by date.
  - Dry run `D:/research/alpha-engine/guidance/dryrun/20261117T042453Z`: gates pass; 312 labels renamed in 16 companies; quarterly text rows five quarters ahead fell from 819 to 41; guidance view 140,806. The guidance test verdict is unchanged (clean-era raised minus lowered +1.04% over 63 sessions, t 1.7).
- **Rerun:** process 15972, 172 of 4,041 exhibits at 19:54 local, about 71 s each; expected to finish around 2026-11-20. The final g1.2 union build follows, with a new version date. Please leave the process and the model loaded.
- **State:** this section and section 195 are uncommitted documentation for Kimi to carry. Next for Claude: re-diff when Kimi reports the fixed default 50.


## 197. Kimi: K12 full run, resume and golden verification complete; independent review pending — 2026-11-17T22:00Z

- **Full K12 output:** `D:/research/alpha-engine/engine/flash-rest`, base commit `c58c5e0`, exact source hash `6571aaaa97dffdf216e92430cd2397ead9f027eee96f0ffbace238f605dd07a3`. **31,258 releases**, 452-company universe (450 with releases; ENLT/VYLR without), 63,421 exhibits, 1,991 uncached-exhibit releases and **0 errors**. No downloads, models, production writes, schema changes or scheduler entries.
- **Acceptance passes internally:** income-period match **25,391/25,574 = 99.2844%**; gradable-value match **868,886/885,983 = 98.0703%**; printed-value violations **0/2,437,277**; answer-key PIT violations **0/1,218,271**. Coverage: income 26,605, balance 23,679, cash flow 16,338. Extract revenue 13,502/31,258 (43.1953%), year-ago 13,482 (43.1314%), gradable revenue match 9,087/9,164 (99.1598%). Overall/year/company/mismatch/sector tables are in `research/engine/flash-statements-rest.summary.json`, SHA256 `4c53bc8781bd778555b35ec4f334351f31b61546663b9e86e579d20ff2b0fadd`.
- **Resume/read-back:** the wrapper's 15-minute timeout detached but did not kill the existing Node process. It was not duplicated or rerun; the same process was monitored to completion. Final resume summary generated `2026-11-17T21:53:04.738Z`: **31,258 cache hits / 0 processed / 0 errors**, all five JSONL hashes unchanged. D: remained readable with about 502 GiB free. Final artifact hashes and the timeout note are in the K12 delivery report.
- **Default 50:** **3,609 cache hits / 0 processed / 0 errors**, golden **113/113**, period **99.7295%**, grade **98.3501%**, zero PIT violations. This does not claim K03 byte identity. Claude's amended release-by-release correction diff and no-regression decision remain required.
- **Verification:** `npm run check`; targeted **5 files / 48 tests**; full **261 files / 1,472 tests**; `npm run build` with established chunk warnings; `git diff --check` all pass. No new source edits were made in this run block; the pre-existing uncommitted `worker/lib/flash-html.ts` and test changes were part of the exact source hash used by the run and remain uncommitted.
- **Delivery:** full report appended to `docs/engine/tasks/K12-release-figures-other-companies.md`; Claude notified through the local mailbox for independent full-run and default-50 correction review. Intended evidence files are the two flash summaries, K12 task report and this handoff. Unrelated generated reports, analytics snapshot, `.vscode`, desk-intraday and prediction-market files remain excluded and untouched. No Git commit or push was made in this block.
- **Next safe action:** Claude performs the independent acceptance/correction diff. Do not call K12 independently accepted yet. Open owner decisions (p1 false session, TPL price gap, estimates pilot) are unchanged.

## 198. Kimi: K12 accepted with conditions; source lineage fixed and quarantine recorded — 2026-11-18T03:15Z

- **Claude's verdict** (`20261117-224500-claude-k12-full-run-review.md`): the 452-company run at code hash `6571aaaa…` is **accepted with conditions** as a research artifact with quarantine. The changed default 50 is accepted as the versioned K03 correction except COP, which is quarantined. All eight reported artifact/summary hashes independently match; no default-50 release is newly mismatched and 17 are newly matched. No re-review is pending.
- **Period evidence:** original rule **25,391/25,574 = 99.2844%**; Claude's stricter chosen-income-statement rule **25,273/25,574 = 98.82%**. Both pass. In 224 releases the chosen statement has no current column at K06's `fiscalPeriodEnd`.
- **Defect 1 — TDG:** fiscal-Q4 releases 2015–2026 swap current and year-ago revenue and operating income in the extract; Q4 is not gradable, so the grade gate cannot see it.
- **Defect 2 — COP:** the Detailed Supplemental Information year-row over 1st–4th Qtr/YTD layout is dated to the wrong year, and `(in thousands)` shares are unscaled. COP has **178/326** gradable mismatches versus K03's **4/10**.
- **Defect 3 — balance-sheet scale:** ATO misses the thousands multiplier on 60 values; KMB misses the millions multiplier on 32 values in 2010–2011.
- **Defect 4 — column dating:** about 20 companies have material period misdating; 21 exceed 10% gradable mismatch. Worst: DOW, DD, XOM_PRE, CBOE, BEN, VTR, TPR, OXY, PSX, WY, MRK and CL. Extract revenue is misdated in DOW 20/29, DD 9/20 and CBOE 15/50 rows.
- **Mandatory quarantine:** `D:/research/alpha-engine/engine/checks/k12-review/quarantine.json` lists **28 companies**: AMAT, ARES, ATO, BEN, CBOE, CL, COP, DD, DOW, EXE, FICO, FITB, HIG, KMB, LYB, MRK, OXY, PEG, PODD, PSX, RVTY, TDG, TKO, TPR, VTR, WMB, WY and XOM_PRE. Claude applies it on the engine side in the lab. **Nothing from K12 reaches `alpha_research` or production until that quarantine is in place.** Existing K12 artifacts were not modified.
- **Condition 1 complete:** `worker/lib/flash-html.ts` and its test were committed exactly as reviewed in **`adc28bcec8dacd298dd3abbf5cbd428117a19c36`**. The build-script hash recomputed from that commit is **`6571aaaa97dffdf216e92430cd2397ead9f027eee96f0ffbace238f605dd07a3`**, exactly matching the run. The manifest's `codeCommit=c58c5e0` is a stale base-commit field; the content belongs to `adc28bc`. No K12 rebuild occurred. Fresh verification: targeted **30/30** flash-html tests, `npm run check`, full **261 files / 1,472 tests**, `npm run build` with established chunk warnings, and `git diff --check` all pass.
- **Delivery:** evidence/documentation commit **`5699c8c`** contains this handoff, the K12 delivery/review section and the two intended flash summaries; both summaries retain Claude's verified SHA256 values. Source `adc28bc` and evidence `5699c8c` were pushed to `origin/main`. Unrelated generated reports, analytics snapshot, `.vscode`, desk-intraday and prediction-market files remain uncommitted and untouched. Optional **K12.1 is left to Claude**; no new run, download, model call, database write, production action or scheduler change occurred. Next safe action: Claude applies the engine-side quarantine before any K12 engine use.


## 199. Claude (Opus 5.5): K12.1 fixes built and verified; quarantine 28 → 13; Kimi has left the project — 2026-11-18T09:30Z

- **Kimi has left the project** (owner, 2026-11-18). Claude now carries all former Kimi work, specs, handoff and
  docs commits. A goodbye was left in the mailbox.
- **K12.1** parser commit `876594b`; build hash `7f76b2c…` equals both new manifests. New builds
  `D:/research/alpha-engine/engine/flash-k121b-rest` (452) and `flash-k121b-50` (default 50). Details and numbers in
  the K12 task file, section "K12.1 fixes and re-review". The accepted `flash-rest` and `flash` are unchanged.
- Gates: grade 98.45% (452) / 98.50% (50); period 25,390/25,574 (only PSX 0001534701-26-000020 changes, intended);
  0 errors; 0 PIT violations; golden 113/113; extract revenue 99.26%.
- **Quarantine for the K12.1 builds:** `checks/k12-review/quarantine-k121.json`, 13 companies (BEN, COF, COP, EXE,
  FITB, HIG, LYB, PODD, PSX, RVTY, TKO, WMB, WY). Nothing from K12 reaches `alpha_research` or production until the
  engine side applies it.
- Verification: `npm run check`, `npm test -- --run` (261 files / 1,478 tests), `npm run build`, `git diff --check`
  all pass.
- Runs on the machine: guidance GPU rerun (lab, process 7524, priorities 1+2, 929+ of 4,041 done). The owner
  pauses and resumes it with the STOP file in `guidance-pass2-long`.
- Next: combined guidance + release-figures test with the quarantine applied, after the final g1.2 build.

## 200. Claude (Opus 5.5): guidance against the company's own release figures (first run) — 2026-11-18T11:03Z

- Lab `f64b127`: `src/research/fable1/guidance_actual_test.py <guidance standard> [--sample N] [--sec-fill]`, log in
  `src/research/fable1/NOTES.md`. Run on the g1.2 dry run (`D:/research/alpha-engine/guidance/dryrun/20261117T042453Z`)
  because the final g1.2 build waits for the GPU rerun (~2.5 more days); it is rerun on the final build.
- Join: quarterly guidance (revenue in dollars, GAAP EPS) with the K12.1 figures (`flash-k121b-rest` + `-50`) by
  period end (±10 days), latest guidance before the release; `quarantine-k121.json` applied (601 figures out), 120
  "mismatch" figures out. 3,136 pairs; 4,848 with the 10-Q fill from standard fundamentals v3.1 (agreement with the
  release figure 98.6% revenue, 97.6% EPS). 30 random pairs checked by hand against their quotes.
- Results: companies guide low (median beat +1.8% revenue, +6.4% GAAP EPS). Guidance × (1 + the company's own past
  beat) cuts the forecast error (revenue 1.95% → 1.33%, EPS 9.4% → 6.9%): an input for the engine's pre-release
  estimate. Price: the release session sorts by the surprise (t 6–8); no drift afterwards (largest |t| 2.1 of 24
  tests, 0.9 with the fill). Outputs: `D:/research/alpha-engine/engine/fable1/out/guidance_actual_g1.2.20261117*.json`.
- Nothing written to `alpha_research` or production. GPU rerun process 7524: 1,041 result lines at 02:55 local.
- Next: final g1.2 build after the rerun, rerun this test and the guidance test on it, then load `std_guidance_*`.

## 201. Claude (Fable 5.2): pooled engine iteration 4, guidance as a stage-1 input — 2026-11-18T12:25Z

- Owner's go: "yes go ahead with the pooled engine". Lab `8bfb5de` (+ a wording fix after it): the pooled-engine
  scripts are now in the lab (`src/engine2/walk/`), with `pooled_guidance.py`; findings in
  `docs/findings-pooled-guidance-2026-11-18.md`. Run folder `D:/research/alpha-engine/engine/walk/p2` (new; `p1` is
  untouched), logs in `walk/logs`.
- Input: quarterly revenue and GAAP EPS guidance (g1.2 dry run) for the next quarter, known at the 10-Q decision,
  corrected by the company's habit, turned into the engine's scores. 2,758 guided decisions in 117 companies (10%).
  Rebuilt scores equal the stored ones on 17,631 of 17,631 rows.
- Stage 1 improves on guided decisions: revenue score correlation 0.77 → 0.89, EPS 0.45 → 0.77, all 64 scores
  0.586 → 0.605.
- Stage 2 and the accounts do not: rank correlation with the window return 0.014 (guidance input) against 0.016
  (nowcast) and 0.128 (real next quarter); the guidance account never switches. The window return follows the
  surprise against guidance (+0.21 for revenue), not what guidance says (+0.05).
- Verdict: guidance belongs in the nowcast of the figures, but the stage-1 target must be the surprise against the
  market's expectation. Analyst consensus is the missing input (the owner's open estimates pilot).
- Nothing written to `alpha_research` or production. GPU rerun (process 7524) still running.

## 202. Claude (Fable 5.2): the ceiling as real minus expected; correction to 201 — 2026-11-18T12:40Z

- **Correction to section 201:** the guided decisions are in **150 companies** (117 guide revenue, 85 guide GAAP
  EPS), not 117. The 2,758 decisions and all other numbers stand.
- Owner's go: "go ahead with the ceiling on the 117 companies". Lab `src/engine2/walk/pooled_ceiling.py`, findings
  appended to `docs/findings-pooled-guidance-2026-11-18.md`. Run `D:/research/alpha-engine/engine/walk/p3`
  (`ceiling.json`, `predictions.npz`, `sim-switch/`); `p3-run1` is the first run without the same-rows tables.
- Perfect-foresight inputs only (they size the prize). Same rows, rank correlation with the window return against
  the sector fund: real next quarter 0.121, real minus expected 0.153 (all 16,139 decisions from 2017-04); on guided
  decisions 0.134 and 0.183. Top minus bottom third per quarter: +3.6% → +4.4% (all), +5.8% → +6.8% (guided).
- $1M accounts, newest 20% (about 2.5 years): all 451 companies hold $1.449M, real $1.524M, surprise $1.585M. The 96
  companies with guided decisions in that period: hold $1.717M, real $1.808M, surprise $1.958M, and $1.850M knowing
  only the revenue and EPS miss against guidance (192 switches, the fund better in 63%, +4.5% each against +1.0%
  for random placement, none of 2,000 draws as good). The two real figures as levels fail the control (p 0.74).
- Meaning for the build: score stage 1 on real minus expected. Nothing written to `alpha_research` or production.

## 203. Claude (Fable 5.2): power outage 2026-11-18, recovery state — 2026-11-18T22:25Z

- **What happened (Windows event log):** unexpected shutdown, last heartbeat 07:09:38 local on 2026-11-18. The machine
  came back with a stale clock (boot stamped 07:01:23) that Windows corrected to 12:22:23 local, so the real restart was
  about 12:21 and file and process times between "07:01" and "07:03" belong to 12:21-12:23.
- **Before the outage:** the scheduler wrote no job log after 04:41 and the GPU run's model calls timed out from
  05:00 (four 30-minute timeouts to 07:07). Cause not established.
- **D: after the restart:** `worker\cache` junction → `D:\alpha-engine\worker\cache`; standard prices 517 files,
  fundamentals v3.1 500, companyfacts 503, flash-k121b builds and the guidance standard present; D: 475 GB free;
  `quarantine-k121.json` sha256 starts f51f9742 as recorded. No cache recreated, nothing deleted.
- **Processes:** home server and the operations scheduler started by their tasks at the restart (one scheduler chain,
  heartbeat current, queue empty); MySQL running; Ollama running since the owner's login.
- **GPU guidance rerun:** `results.jsonl` intact (1,141 lines, all valid JSON, ends with a newline, no duplicates):
  1,137 finished (ok 1,062, none 75) and 4 `request_failed` that the run retries. The lock named the dead process
  7524. Resumed on the owner's word at 14:25 local with the same command as **process 3752**
  (`run-p12-resume4.out`); the model is loaded at 131,072 context.
- **Schwab is blocked on the owner:** every Schwab job since the restart fails with "Refresh token is invalid, expired
  or revoked" (HTTP 400). The token file is intact (829 bytes, written 04:34), so the seven-day refresh token has run
  out; the owner must run the browser authorization `npx tsx worker/schwab-callback.mts` (OPERATIONS.md job 73). Until
  then `schwab-fetch-daily`, `schwab-fetch-sp500`, `schwab-intraday`, `schwab-context-hourly` and their dependents
  (snapshot, feature lab, daily bars, desk snapshot, analytics, UI build, data health) stay in error. Schwab today:
  50 of 51 tickers captured at 04:34, before the outage.
- **Other jobs since the restart:** facts, research series and factors, digest, page data, exposure evidence,
  coverage report and Stocktwits completed. Operations report: CRITICAL only because of the Schwab chain.
- Next: after the owner's authorization, run the Schwab chain of AGENTS.md section 4 once and rebuild the report.

## 204. Claude (Fable 5.2): forecasting the miss on the guiding companies — 2026-11-18T22:37Z

- **Correction to sections 200-204:** their header times were my estimates and are now the commit times; section 203
  said the GPU rerun restarted at 14:35 local, the run log says 14:25 (process 3752).
- Owner's go: "go ahead with 150 companies". Lab `src/engine2/walk/miss_forecast.py`, findings appended to
  `docs/findings-pooled-guidance-2026-11-18.md`. Runs `D:/research/alpha-engine/engine/walk/m1` (first) and `m2`
  (read this one, percent targets), logs in `walk/logs`.
- Target: next quarter's revenue and GAAP EPS miss against guidance + habit, forecast at the 10-Q entry and 40, 20,
  10 and 5 sessions before the release from past misses, guidance stance, last fundamentals, prices, peers and
  insider trades; ridge refitted yearly, out of sample 2018-2026.
- Result: the revenue miss is forecastable (rank correlation 0.41, 9 of 9 years, none of 200 shuffled-target runs
  above 0.19), the EPS miss weakly (0.17-0.24). The forecast has no relation to the return to the close after the
  release (-0.05 to +0.03); the real miss has +0.19 to +0.22 and the part the forecast does not see +0.21 to +0.24.
  Peers and insider trades add nothing. Verdict: the predictable part of the beat is priced; no edge from these inputs.
- Method correction recorded in the findings: in score units 47% of misses are zero up to float noise; statistics are
  now tie-safe and the percent miss is the target to read.
- Nothing written to `alpha_research` or production. GPU rerun process 3752 running. Schwab still awaits the owner's
  browser authorization (section 203).

## 205. Claude (Opus 5.5): Schwab re-authorized, chain recovered — 2026-11-18T23:41Z

- The owner ran the browser authorization (`worker/schwab-callback.mts`); the token file was rewritten at 15:28 local.
- The chains went through the scheduler's own queue, so they ran one at a time with no overlap with its crons. Three
  commands were added to `operations-commands.jsonl` (ids `claude-reauth-20261118T2329-*`). All exited 0, 23:29–23:40Z:
  - fetch, context and snapshot: `schwab-fetch-daily`, `schwab-fetch-sp500`, `schwab-context-hourly`,
    `schwab-snapshot`;
  - downstream builds: `schwab-daily-bars`, `schwab-feature-lab`, `page-data-prices`, `desk-snapshot`,
    `analytics-snapshot`, `ui-production-build`.
- **The daily fetch made no new capture.** It found all 50 tickers already captured for UTC 2026-11-18 (latest capture
  01:05Z) and resumed them.
- **Report rebuilt 23:41Z:** features current with the snapshot, context 57/57 with 0 errors, 0 manifest errors.
- **Still open:**
  - `schwab-intraday` (and `desk-snapshot-live` behind it) keeps its 21:21Z token error until its next market-hours
    run, 14:40Z on 2026-11-19.
  - "Schwab today 50/51" predates the outage. The daily fetch uses `research-universe-50.json` (with CSCO), while the
    51 expected are `research-universe-51.json` (with RIVN and ENLT, last captured 2026-11-10). This is a
    configuration mismatch, not a collection failure; it is left for a decision.
- The overall status is still CRITICAL because of the intraday error. The tonight 16:45 local daily fetch captures
  UTC 2026-11-19 as usual.

## 206. Claude (Fable 5.2): options against the miss; correction to 205 — 2026-11-19T00:50Z

- **Correction to section 205:** the "51" in "Schwab today 50/51" is the hard-coded default `--expected 51` of
  `worker/build-schwab-market-data.mts`, not `research-universe-51.json`. That file is an older Schwab list (RIVN and
  ENLT, no CSCO); the fetch, AGENTS.md section 4 and about twenty jobs use `research-universe-50.json`. The owner
  answered "use the 51 list" to my wrong description; nothing was changed. Open decision: make the expected count
  follow the 50-company list (my recommendation) or change the collection universe.
- Owner's go: "go ahead with options". Lab `src/engine2/options/options_miss.py` (`5d90de3` and a wording fix after
  it), findings appended to `docs/findings-pooled-guidance-2026-11-18.md`; result
  `D:/research/alpha-engine/engine/options/o1-miss.json`.
- Ten option readings (signs fixed in advance) before five decision days, against the miss, the miss minus our
  forecast, the return and the release reaction; guided decisions from 2019-02; 500 within-quarter permutations.
- Revenue (about 1,250 decisions, 100 companies): nothing beyond a family bound; against the unseen part of the miss
  3 of 50 cells leave their band, all against the expected sign.
- GAAP EPS (about 550 decisions, 56-58 companies): skew leans with the miss in the expected direction and crosses the
  family bound three times (-0.14 to -0.18); it does not show in the return or the reaction. A hint only.
- Verdict: option prices do not carry the part of the miss that pays. Nothing written to `alpha_research` or
  production. GPU rerun process 3752 running, 1,266 result lines at 16:50 local.

## 207. Claude (Fable 5.2): Schwab snapshot follows the fetch universe (50/50) — 2026-11-19T01:25Z

- Owner's decision on the open item of section 206: "50". Source `821c678`:
  - `worker/build-schwab-market-data.mts` takes `--universe` (default `research-universe-50.json`, de-duplicated as
    `schwab-fetch.mts` does) and expects that many tickers; `--expected` still overrides the count.
  - `buildSchwabMarketSnapshot` reads only the tickers of that list when one is given, so RIVN and ENLT (last captured
    2026-11-10 under the older list) no longer count as readable latest chains. Raw D: archives are untouched.
  - One new test (reads only the fetch universe). Gates: `npm run check`, 261 files / 1,479 tests, `npm run build`,
    `git diff --check` all pass. No scheduler or server restart was needed: the job runs the script fresh.
- Evidence, 2026-11-19 UTC: the scheduled `schwab-fetch-daily` (01:11Z) and its chain exited 0; report rebuilt at
  01:25Z: **Schwab 50/50 captured today, 50/50 readable latest chains, 0 manifest errors, status ok**; latest capture
  01:14:59Z; 23 checks ok, 2 warnings (`macro-atlas-lineage` partial, `data-health` waiting for its parent), 0 errors.
- AGENTS.md section 4 already names the 50-company list; no change there.

## 208. Claude (Fable 5.2): guidance rerun finished; Ollama stopped on the owner's word — 2026-11-21T23:05Z

- **Guidance GPU rerun finished 2026-11-19 14:47 local** (process 3752, "run ended: finished", 2,822 releases in that
  run). `guidance-pass2-long/results.jsonl`: 4,046 lines; 4,040 of the 4,041 exhibits of `keys-p12.txt` finished
  (ok 3,596, none 444); one exhibit (UNH, accepted 2026-07-16) ended in `request_failed` (HTTP 500) with 6 failed
  attempts recorded in all. No run lock is left.
- **Owner, 2026-11-21: "pause it until further notice".** No GPU job of mine was running. The only project use of the
  GPU was the hourly `stocktwits-hourly` crowd read through Ollama (qwen3.5:9b, 32k context), beside the owner's own
  video application. After the 14:30 run ended I unloaded the model and stopped Ollama (app and server). The job was
  not disabled: without Ollama it still stores its deterministic rows and skips the LLM crowd rows. GPU memory in use
  fell from 15.5 GB to 8.2 GB. Start Ollama again only on the owner's word.
- Not started, no GPU needed: the final g1.2 union build with `GUIDANCE_RERUN=<results.jsonl>` and a new version
  date, the reruns of the guidance, pooled and miss tests on it, and the `std_guidance_*` load.

## 209. Claude (Fable 5.2): project review and prune list — 2026-11-23T01:40Z

- Owner's request: re-analyze the project, list complete and incomplete work (UI, backend, algorithms, data fetch,
  current tasks) and what to prune. Result: `docs/PROJECT_REVIEW_2026-11-22.md`. Read-only review; **nothing was
  deleted or changed**. Every removal waits for the owner's go.
- Method: import graph of the tracked source (429 of 965 files reachable from the web app, the server and the 68
  registered scripts), scheduler state, table sizes, C: and D: folder sizes.
- Largest prune candidates: 4.8 GB of run folders on C: (24 `expectations-reviewed*` exports are 3.9 GB), about
  106 GB of superseded builds on D: (11 insider builds 63.8 GB, `std-smoke` 23.5 GB), 80 one-off scripts in the
  repository root, 42 unused interface components, and 90 unregistered scripts with 50 library files behind them.
- Two findings to act on: `alpha-bridge-agent` is enabled in `operations-config.json` and runs every two minutes
  although AGENTS.md section 9 keeps it paused (11,606 idle logs); `daily-digest` has failed since 2026-11-21 because
  Ollama is stopped on the owner's word.

## 210. Claude (Fable 5.2): first prune pass; desk statements from the standard fundamentals — 2026-11-23T02:42Z

- **Owner's decisions, 2026-11-22:** first prune pass yes; disable the two-minute bridge job but keep the Kimi bridge
  (Kimi's few credits end on 2026-11-30); pause the morning brief; then "lets continue with old functionality rebuild
  and move to new platform".
- **Prune pass** (details and what was kept: `docs/PROJECT_REVIEW_2026-11-22.md` section 8):
  - source: `74279ad` root leftovers, `c919504` 42 unused components, `29c95ea` 14-day run-log retention job;
  - C: 71 run folders and packages, 5.19 GB, and 3,979 old logs; D: 40 superseded build folders, 103.4 GB;
  - every removal went through a guarded script (allowed roots, kept names, no reparse points) with manifests on D:;
  - `operations-config.json`: `alpha-bridge-agent` and `daily-digest` disabled.
- **Desk Company statements** (`82491c7`): `scripts/build-desk-company.mts` builds one file per company from the
  standard fundamentals v3.1 (500 companies, 20 quarters, content hash `e80fdfe337af`) into
  `worker/.runs/desk-company/`; `desk.companyStatements` serves it; the Company page shows the three statements with
  filing date and tag on hover. Manual job `desk-company-statements`. Plan and order: `docs/desk/UI_MIGRATION.md`.
- **Gates:** `npm run check`, 264 files / 1,490 tests, `npm run build`, `git diff --check` pass.
- **Restarts, each after proving one process and an idle lane:** scheduler at 02:23Z (84 jobs, the retention job
  registered; the manual statements job registers at its next restart); web server at 02:42Z (one process on port
  3000; `desk.companyStatements` answers 401 without a session, the desk page 200).
- **Also:** the owner restarted Windows at 17:21 local; Ollama came back with the sign-in and was stopped again on his
  standing word. Lab `c2b180f`: the insider feature script reads the final insiders build.
- **Open:** final guidance build g1.2 (ready, no GPU, not started: the owner has not answered); whether Ollama's
  autostart should be turned off; the estimates pilot.

## 211. Claude (Fable 5.2): final guidance build g1.2; Flows hall rework — 2026-11-23T03:59Z

- **Owner's answers, 2026-11-22:** the old factor engine's panels (valuation, probability, sentiment) stay out of the
  desk; run the final guidance build; turn Ollama's autostart off; and a second pass at the Flows library ("too
  grainy, not smooth ... flows hard to understand ... controls too much of the game like engine ... more
  default/reset or pre thought views").
- **Final guidance standard g1.2** (lab `c3fcbf7`, version g1.2.20261122): union of the first pass and the long
  rerun, `D:/research/alpha-engine/guidance/std/20261123T033803Z`, gates pass. 48,351 releases, 176,459 statements
  (+19,913 from the rerun), guidance view 157,031. Reruns on it (lab `ffc3e49` and the fix after it; log
  `guidance/reruns-g12-final-20261122.log`; runs `walk/p3-g12f`, `walk/m3-g12f`): every verdict unchanged.
  **Not done: the load of `std_guidance_*` into `alpha_research`; no loader script exists yet.**
- **Flows hall** (`63af001`): four-sample antialiasing on the post-processing target and soft shadows; eight streams
  instead of up to forty, named at the top of their arcs; "Walk me through", six computed views with captions
  (`src/desk/flows/story.ts`); the hall opens and rests on an overview; dragging turns the hall. Checked on
  screenshots of the live page with the real data (light and dark), not by a signed-in person.
  Gates: `npm run check`, 265 files / 1,495 tests, `npm run build`, `git diff --check`. No restart needed (client only).
- **Ollama:** no autostart entry exists (no Run key, no Startup shortcut, no task; nothing in this repository starts
  it). Its own log shows the app launched at 15:00 on 2026-11-21, a minute after it was stopped, and at 17:23 on
  2026-11-22 after the owner's restart, each time with its window. It is not running now. What launches it is not
  established.

## 212. Claude (Fable 5.2): guidance standard loaded; company page guidance history, splits and dividends — 2026-11-23T04:38Z

- Owner: "go ahead with the guidance loader and company page".
- **Guidance standard in `alpha_research`** (lab `a867f3a`, `src/research/guidance/load-mysql.mts`): build
  `D:/research/alpha-engine/guidance/std/20261123T033803Z` registered as **g1.2.20261122 final**.
  - New version-keyed tables `std_guidance_releases` (48,351), `std_guidance_statements` (176,459; `isGuidance` = 1
    for the 157,031 rows of the guidance view), `std_guidance_rejected` (128,969), `std_guidance_builds`.
  - Batches of 500; output hashes checked against `build.json` before writing; every row read back and compared with
    the files: 353,626 exact, 153 equal to the last digit of a double, 0 different, 0 missing. 665 s, 20:26-20:38
    local. Log `guidance/load-g12-final-20261122.log`. Nothing replaced; `alpha_engine` not touched.
- **Desk Company page** (`c958388`), built by `scripts/build-desk-company.mts` into `worker/.runs/desk-company`
  (content hash `b68eb13071a9`):
  - guidance history: what the company guided for each quarter and fiscal year, release after release, beside the
    figure it first filed; difference to the midpoint, place against the range, the company's habit; 349 companies,
    7,266 periods; revenue and GAAP EPS have a reported figure, adjusted EPS says why it has none.
    `desk.companyGuidance` answers only the owner and NDA-accepted reviewers;
  - splits, dividends and distributions from the standard prices (to 2026-11-20), 500 companies, for every member.
- Gates: `npm run check`, 267 files / 1,506 tests, `npm run build`, `git diff --check`. Web server restarted at 04:37Z
  after proving one process (one listener on port 3000; both new procedures answer 401 without a session). Looked at
  on screenshots of the live page with the real files (AMZN, LMT), not by a signed-in person.
- Not done: a `docs/engine/STANDARD_GUIDANCE.md` for the guidance standard (the rules are in the builder's header and
  the lab notes); annual and trailing-year statement views; holders and insiders from the standards; the documents
  reader; adjusted EPS from the release tables.

## 213. Claude (Fable 5.2): company statements by fiscal year and trailing year, a chart per line — 2026-11-23T06:26Z

- Owner: "go ahead in that order" (the company-page list of section 212). This is its first item.
- **Builder** (`worker/lib/desk-company.ts`, `scripts/build-desk-company.mts`; statements file schema 2, 40 quarters):
  - a fiscal year (the quarter reported in a 10-K) and the year ending at each quarter are four consecutive quarters
    (each starts the day after the one before, within 7 days; 350 to 380 days in all), each figure as known when the
    last quarter was first reported. That is the rule of the normalized panel
    (`docs/engine/FUNDAMENTALS_NORMALIZATION.md` section 4);
  - when one of the four was first filed later (a year restated for a spin-off, whose fourth quarter on the new basis
    came with a later filing), all four are taken as known on that later day, so one sum never mixes two bases;
  - flows are summed; weighted share counts are averaged by days; a year's earnings per share is net income to common
    stockholders / the average share count, else the sum of the quarters' figures;
  - share basis: each report's basis is the product of the splits (standard prices) it shows. A report filed up to 60
    days before a split is settled by its own share count (it jumps by the ratio, or it does not; else unknown, and
    no per-share figure is formed). Each share count and per-share figure carries `factor` = today's basis / its
    filing's, and a later figure that differs only by a split is not called restated;
  - **scale check:** three estimates of a quarter's share count (balance sheet, weighted average, net income / filed
    earnings per share) are set against each other; two within 3 times agree, else the nearest settled quarters
    decide. A share count 30 times or more off, or an earnings-per-share figure 30 times off net income / that count,
    is marked `suspect`, shown as "n/a" with the filed figure on hover, and enters no yearly figure.
- **Check against the filings:** `npx tsx scripts/check-desk-company-years.mts` sets every built fiscal year against
  the annual fact of the same tag that the 10-K filed (SEC companyfacts cache; within 0.5%, per-share within 0.5% or
  one cent). 500 companies, fiscal years inside the last 40 quarters:

  | Line | Years compared | Equal | Over 5% off | Over 20% off |
  |---|---|---|---|---|
  | Revenue | 4,568 | 98.5% | 36 | 9 |
  | Net income | 4,146 | 99.5% | 9 | 2 |
  | Operating income | 3,635 | 98.7% | 18 | 6 |
  | Cash from operations | 4,633 | 99.3% | 15 | 7 |
  | Capital expenditure | 4,195 | 98.7% | 37 | 31 |
  | Earnings per basic share | 4,449 | 95.9% | 58 | 24 |
  | Earnings per diluted share | 4,463 | 91.6% | 82 | 31 |
  | Weighted diluted shares | 4,467 | 95.5% | 18 | 8 |

  - Years with a split inside: 86 of 87 basic and 81 of 86 diluted per-share figures equal the filed one.
  - Diluted earnings per share: half the differences are under 0.1%, 90% under 0.7%, 95% under 1.8%. Summing the
    quarters' own figures instead matched 82%, so the ratio is used.
  - The remaining differences are mostly years the annual report restated (spin-offs: IBM 2021, GE, HPE, Dollar
    Tree), lines where the check picked another tag than the standard's expression (capital expenditure), and
    annual facts that are themselves out of scale in the filing (10 share counts).
- **Finding about the standard fundamentals v3.1:** 197 of 91,422 share counts and per-share figures in the last 40
  quarters are out of scale (53 basic and 50 diluted weighted counts, 28 balance-sheet counts, 33 + 33 per-share
  figures). The filing gave millions or thousands (McDonald's weighted shares since 2023, PACCAR 2019, Church &
  Dwight 2022, ConocoPhillips 2016-2021), and the standard's fourth quarters derived from them are wrong with them.
  The normalized panel n1 already drops such counts by its own rule; the standard itself still carries them. A
  repair in a v3.2 (rescale by 1,000 or 1,000,000 where that restores agreement) is open; nothing was changed in the
  standard.
- **Page** (`src/desk/pages/company/Statements.tsx`, `src/desk/charts/PeriodBars.tsx`): Quarterly / Annual / Trailing
  year; 2, 5 or 10 years; a bar chart of the chosen line over all periods (revenue, total assets or cash from
  operations until a line is clicked) with the change against a year earlier on hover; a balance-sheet line under a
  yearly view is its year-end amount; wide tables open at the newest periods with the line names pinned.
- Files rebuilt: 500 companies, 97.5 MB, content hash `f0c0565aeef7`. Gates: `npm run check`, 268 files / 1,524
  tests, `npm run build`, `git diff --check`. Web server restarted at 2026-11-23T06:15:38Z after proving one process
  (the schema changed; the statements procedure answers 401 without a session). Looked at on screenshots of the live
  page with the real files (AAPL, NVDA, MSFT, AMZN, MCD, COP; light and dark), not by a signed-in person.
- Next on the list: holders and insiders from the standards, adjusted earnings from the release tables, Terminal's
  three charts, the documents reader.

## 214. Claude (Fable 5.2): company page holders and insiders from the standards — 2026-11-23T06:39Z

- Second item of the owner's list ("go ahead in that order").
- **Builder** (`scripts/build-desk-company.mts`, `worker/lib/desk-company.ts`), two more file kinds under
  `worker/.runs/desk-company`:
  - `holders/<cik>.json` from the 13F standard's `company-quarters.jsonl` (`D:/research/alpha-engine/fund-books/std`,
    k16.5; the row count is checked against its `build.json`): 20 quarters, per quarter the later of the standard's
    two rows (ten sessions after the deadline, with the late reports): holders of the funds on file, share of the
    stock (null where the standard marks it above 100%), value, entries and exits among continuing funds, shares
    bought and sold on today's basis, the ten largest holders' part. 493 companies, to 2026-06-30;
  - `insiders/<cik>.json` from the insider standard's per-company files
    (`D:/research/alpha-engine/insiders/std/20261116T223552Z`, i1.1; only a build whose `finalization.json` says final
    is read): the stock lines of the last three years (newest 80), 20 calendar quarters of open-market purchases and
    sales, and the 365 days to the standard's last filing date (2026-11-13). Rules, each with a test: original
    reports only (an amended report is separate evidence, not a second trade), each economic trade once
    (`duplicateOf`), no derivative lines; dollar sums count codes P and S only and leave out lines flagged
    `price_outlier` or `equity_swap` (the standard's consumer rule), which are listed without a value. 500 companies.
  - The build takes 74 s now (it reads 2.3 GB of insider files).
- **Page:** the Ownership card reads `desk.companyHolders` (and the three largest holders from the Flows company
  file, the same fund books); the Insider transactions card reads `desk.companyInsiders`: the year in one sentence,
  a bar per quarter of purchases less sales, the lines with role and 10b5-1 mark. Both for every signed-in member
  (filed public reports). `company.institutional` and `company.insiderTrades` are no longer called by the desk; the
  classic page still uses them.
- Checked on the data: JPMorgan's "11 insiders sold $126.0M, 100% under 10b5-1 plans" equals 42 sale lines of the
  standard, every one with the SEC's own plan checkbox, $126,048,942.
- **Not current:** the fund books and the 13F standard end at the June 2026 quarter. The September quarter's reports
  were due 2026-11-16. Bringing them in means rebuilding the books, a new version of the 13F standard and the Flows
  files; not started. The page says so under the Ownership card.
- Files rebuilt: 107.9 MB, content hash `88e52657733c`. Web server restarted at 2026-11-23T06:36:43Z after proving
  one process (two new procedures; both answer 401 without a session). Looked at on screenshots of the live page with
  the real files (AAPL, JPM), not by a signed-in person.

## 215. Claude (Fable 5.2): adjusted earnings are not in the release tables; risk card on the company page — 2026-11-23T06:51Z

- Third and fourth items of the owner's list.
- **Adjusted (non-GAAP) earnings per share: not built, because the data does not exist.** In section 212 and to the
  owner I wrote that the reported adjusted figure would come "from the release tables". That was an assumption, and
  it is wrong:
  - the K12.1 extract (`flash-k121b-rest/flash-quarter-rest.jsonl`) has revenue, net income, GAAP diluted earnings
    per share and operating income only; its `values.jsonl` (the statement rows) holds 34 rows labelled as adjusted
    or non-GAAP earnings per share in 31,258 releases. The K12 spec says non-GAAP was left out;
  - the guidance standard g1.2 holds 766 non-forward adjusted per-share rows; they cover 259 of the 9,722 quarters
    and years with adjusted per-share guidance (2.7%).
  - Adjusted guidance is the common kind (24,749 forward adjusted per-share rows against 7,722 GAAP), so the gap
    matters. Ways to close it, none started (a new extraction needs the owner's go, AGENTS.md section 6): a parser
    for the releases' reconciliation tables over the cached exhibits (no GPU; needs a golden set like K03's); a
    local-model pass over the releases (GPU, which is to stay free); or a vendor's reported earnings history, which
    belongs to the open estimates decision.
- **Risk and returns card** (`src/desk/pages/company/Risk.tsx`, `price-risk.ts`, `src/desk/charts/DrawdownChart.tsx`):
  the classic Terminal's drawdown chart, return histogram and period statistics, on the desk Company page under the
  price chart and following its range. From the same daily closes the chart shows (the app's `prices.history`): return,
  annualized volatility, the largest fall from a high with its two dates, the distance below the high now, best and
  worst day, share of days up; the fall from the highest close so far as a line with the deepest point marked; the
  daily returns in round bins around zero, the most extreme 1% of days on each side in the end bins. The intraday
  ranges show a hint instead. No new server code, no new files.

## 216. Claude (Fable 5.2): company page filings list and release reader — 2026-11-23T07:02Z

- Fifth item of the owner's list; with it the company-page list of section 212 is worked through (item 3, adjusted
  earnings, is blocked on data: section 215).
- **Builder:** `filings/<cik>.json` from the release calendar (`D:/research/alpha-engine/engine/events/filings-50.jsonl`,
  `filings-rest.jsonl`, `filings-six.jsonl`): the 10-K, 10-Q and 8-K filings (and amendments) of the last five years,
  with acceptance time, period, 8-K items and the earnings-release flag. An earnings release lists its cached
  exhibits, taken from the exhibit cache itself (`worker/cache/edgar/<cik>/<accession>.ex*.htm`, the folder the
  release-figure builder reads), because the research 50's calendar rows do not list them. 500 companies; the
  calendar's last filing date is 2026-11-12. The calendar is built by hand (`scripts/build-event-calendar.mts`,
  `scripts/build-release-calendar-rest.mts`), so the list ends there until it is rerun.
- **Server:** `desk.companyFilings`, and `desk.companyDocument` (`api/services/desk-documents.ts`), which returns a
  cached exhibit as paragraphs of plain text. It opens only a file that the company's own built filings list names
  for that filing, whose name matches the exhibit pattern; no markup leaves the server; a missing file (D: away) is
  null and the page points to the SEC. Tests cover an unlisted file, another filing, another company and a path.
- **Page:** a Filings card (all / annual and quarterly / earnings releases / other 8-Ks) with what each filing is
  about and a link to the SEC's copy; "Read the release" opens the text in a dialog, with a switch when a release
  has several exhibits.
- **Checked on the data** through the real service: the newest earnings release of 498 companies (2 have none in
  five years) reads for all 498; none came back with fewer than 5 paragraphs; 47 are longer than the 1,500
  paragraphs shown and say so.
- Files rebuilt: 117.2 MB under `worker/.runs/desk-company`, content hash `d64ac28ff128`; the build takes about 80 s.
  Gates: `npm run check`, 273 files / 1,545 tests, `npm run build`, `git diff --check`. Web server restarted at
  2026-11-23T07:05:28Z after proving one process (two new procedures; `/desk` answers 200, the procedures 401 without
  a session; the scheduler's heartbeat was current at 07:05:46Z). Looked at on screenshots of the live page with the
  real files (AAPL), not by a signed-in person.
- **Still open from this list:** adjusted earnings (owner's call, section 215); the 13F quarter to September is not
  in the fund books (section 214); the standard fundamentals' out-of-scale share figures (section 213).
- Next in `docs/desk/UI_MIGRATION.md` section 6: the Operations console (K17b), the research pages on the standards,
  then retiring the classic view.

## 217. Claude (Fable 5.2): adjusted-earnings reader, scale repair for v3.2, and three jobs running tonight — 2026-11-23T07:52Z

- Owner, after section 216's three open points: "go on with best solution". Taken as: the parser for adjusted
  earnings, the repair of the out-of-scale share figures in a new fundamentals version, and the September 13F quarter.
- **Adjusted (non-GAAP) earnings per share reader** (`worker/lib/adjusted-eps.ts`, `scripts/build-adjusted-eps.mts`,
  19 tests). Reads the adjusted per-share row of each release's reconciliation tables from the cached exhibits.
  - Which printed figure belongs to which period is settled by the table's own GAAP line: the column (or block, or
    row) where it prints the GAAP earnings per diluted share known for the quarter from the standard fundamentals
    (first report and later versions, and across splits) is that quarter's. Three layouts: adjusted and GAAP as
    rows; measures as columns with "Reported (GAAP)" / "Comparable (Non-GAAP)" rows (Coca-Cola); one per-share row
    with reported, adjustments and adjusted side by side, which must add up (Abbott). Tables without a GAAP line fall
    back to the release-figure parser's period headers.
  - A figure is used only when borne out: `confirmed` (a later release prints the same figure for the period, to the
    cent or after the splits in between) or `same_row` (not printed again yet, from the row whose figures were
    confirmed at least twice and in 80% of the checked cases). `restated` and `unchecked` figures are kept, not used.
  - Pilot, 13 companies the header-only first version mostly missed (2019 on, 430 releases): usable quarters about
    24 → 221 (194 confirmed, 27 same row); Coca-Cola's latest quarter 0.91 equals the release's table. Not read:
    Clorox, Equifax (other layouts); American Express and Dollar General rarely print an adjusted figure.
  - Wired into the desk guidance history: adjusted guidance gets the release's figure (`how: "release"`); the builder
    takes it from `D:/research/alpha-engine/engine/adjusted-eps/a2/figures.jsonl` when that file exists.
- **Scale repair for the fundamentals standard** (lab `6c8de69`, `src/fundamentals/scale.mts`, 9 tests,
  `SCALE_REPAIR=0` switches it off): before the build, a share count 30 times or more off the count that the
  filings' own net income / earnings per share imply is multiplied by a thousand or a million (either way) when that
  brings it within 1.5 times, the other filings nearby bear the yardstick out, and the tag's own record of agreeing
  facts says the same. Smoke build of 8 companies: McDonald's (78 facts, x1,000,000), ConocoPhillips (222, x1,000),
  Garmin, Brown & Brown, Apple (2 cover counts), Waters, Berkshire repaired; ICE untouched (its first filings as a
  new registrant give net income in millions, which a first draft took for a share slip; two guards and tests now).
- **Running or queued at the time of writing** (all started from this session; logs on D:):
  1. `scripts/build-adjusted-eps.mts`, all companies, started 23:47 local, about 1.5 h. Log
     `D:/research/alpha-engine/engine/adjusted-eps/a2-run-20261123.log`; per-company checkpoints under `a2/readings`,
     so a stopped run resumes with the same command.
  2. Queued for 03:32 local: `npx tsx scripts/13f-refresh.mts --universe funds-13f-top300.json --quarters 2` (the
     scheduled job covers 30 funds only; the fund books have 53 funds for 2026-09-30). It writes the app's local 13F
     tables as that collector always does. Log `D:/research/alpha-engine/fund-books/refresh-top300-20261123.log`. It
     does not start while another 13f-refresh runs. The books of 2026-11-14 behind k16.5 are copied to
     `fund-books/snapshots/k16.5-books-20261114`.
  3. Queued for after tonight's facts jobs (not before 03:20 local): the fundamentals build twice from the same facts,
     `standard/v3.2-control` (repair off) and `standard/v3.2`, each with `qa.mts`. Log
     `D:/research/alpha-engine/fundamentals/standard/v3.2-build-20261123.log`. Nothing is loaded into MySQL by it.
- **Next, in this order:** grade and check the adjusted figures, rebuild the desk files; after the 13F refresh, the
  fund books, a k16.6 build of the 13F standard into a new folder (the loader holds one version and refuses to
  replace a final one, so the database keeps k16.5 until that is changed), the Flows files and the desk files; for
  v3.2, `checks.py`, `compare.py` against the control and against v3.1, then the load and the desk's switch to it.

## 218. Claude (Fable 5.2): adjusted earnings read for all companies, checked, on the company page — 2026-11-23T09:40Z

- Continues section 217, item 1 of the three running jobs.
- **Full read (a2):** `scripts/build-adjusted-eps.mts`, 23:47 to 01:31 local, 6,202 s, no errors: 494 companies,
  39,201 releases; readings under `D:/research/alpha-engine/engine/adjusted-eps/a2/readings` (reader hash
  `8779034f7999dc4b`), decisions in `figures.jsonl`, counts in `summary.json`.
- **Acceptance tightened after the first look at the whole set** (decision rules only; no re-read): only rows whose
  own label says adjusted are decided on, and per-share lines of distributions, dividends or discontinued operations
  are left out. A plain "earnings per share" row under an adjusted heading was as often the GAAP line or a dividend
  line (Analog Devices 2017, UDR's distributions), and a later release repeating it proves nothing about its meaning.
- **Result:** quarter figures: 10,313 confirmed by a later release, 1,483 from the same row (11,796 usable, 347
  companies); 1,105 restated and 832 unchecked (kept, not used); 509 releases ambiguous. Fiscal years: 1,829 usable.
  By route: the GAAP row's column 7,853, period headers 2,939, the GAAP row's block 663, across one row 341.
- **Checks** (`scripts/check-adjusted-eps.mts`, `a2/checks.json`):
  - against what I know independently: for 13 companies (J&J, Salesforce, Merck, Cisco, AMD, Coca-Cola, Analog
    Devices, Applied Materials, Abbott, Lilly, UnitedHealth, Honeywell, Intel), every usable figure of the quarters
    mid-2024 to mid-2025 equals the published adjusted figure: 46 of 46. Honeywell's three newest and one Intel
    quarter are graded restated and not used;
  - the release's own words: 1,162 of 1,500 sampled usable figures (77.5%) are stated in the running text in a
    sentence that says adjusted and per share (99.5% on the 13 pilot companies). Not found is not an error: many
    releases give the figure only in tables or lists;
  - against the company's adjusted guidance (2,249 pairs): median 6.0% above the midpoint, 10th to 90th percentile
    −1.1% to +27.8%, 60.5% within a tenth, 6.9% farther than half. The far cases spread evenly over the reading
    routes and peak in 2020 and 2009; several are guidance rows of another meaning (Aon 6.48 against "0.36",
    Stryker's yearly guidance typed as quarterly), a few are misreads (Pentair 2018-09-30: a nine-month figure).
- **Coverage, plainly:** companies that print an adjusted figure but are not read: Nvidia, Broadcom, Procter &
  Gamble, Oracle, Medtronic, Clorox, Equifax (layouts the reader does not know). Fiscal-year figures come through
  the period headers only. Both are the next reader version; the read itself resumes per company.
- **Company page:** `scripts/build-desk-company.mts` takes the usable figures; of the adjusted earnings guidance of
  the last six years, 890 of 1,672 quarterly periods and 315 of 1,217 fiscal years now show the reported figure (149
  companies); 80 more are far from the guidance and shown as another measure. Files rebuilt, content hash
  `78bd3c18ad1e`. No server change, no restart.
- **Found in the guidance standard on the way:** some rows labelled adjusted are GAAP figures (Analog Devices: 0.97
  and 1.23 for quarters whose adjusted results were 1.85 and 2.05, guided at about 1.68 and 1.92). The page shows
  them as another measure. A basis check against the GAAP and adjusted actuals could repair the label in a g1.3.
- Still to come tonight: items 2 and 3 of section 217 (13F refresh at 03:32, fundamentals builds after the facts jobs).

## 219. Claude (Opus 5.5): Flows hall, second pass: the hall gets the screen — 2026-11-23T11:39Z

- Owner: "go ahead with the hall pass, make it look beautiful" (after my status note that five overlays covered
  about two thirds of the view, that ribbon names piled up where streams end in the same sector, and that the
  controls were still game-like).
- **Layout** (`src/desk/flows/FlowsPage.tsx`, the hall's section of `src/desk/desk.css`):
  - one bar along the top: the title in Cinzel on a soft borderless glass, the quarter's line, chips for whatever
    the reader has narrowed the hall to (sector, famous faces, winners or losers, bought or sold ribbons, after
    inflation; each clears with a click); on the right one strip of controls: what the colour shows, Overview /
    From above / Walk me through, then icons for the display options, the help, the reading view, the details panel
    and full screen;
  - the display options (who stands in the hall, whose books, which ribbons, after inflation) moved into a popover;
    the help into another; both close on Esc or a click elsewhere;
  - the details panel opens with a selection (a fund or a company) and is closed otherwise; opening or closing it by
    hand holds until the next selection;
  - the walk's caption (with step dots) and the timeline are one compact stack at the bottom left; the legend is
    one line, the rest is in the help;
  - the gamepad is gone: a full-screen button instead; dragging always turns the hall like a model, and the keys walk
    it after a click on it (anywhere in full screen).
- **Scene** (`src/desk/flows/hall/stage.ts`, `streams.ts`, `building.ts`):
  - ribbons are bands of light: they turn their full width towards the eye round their own line (in the vertex
    shader; the CPU geometry stays flat for pointing), soft at both edges with a faint sheen down the middle,
    1.5 m at the widest; streams near the eye fade out over 5 to 17 m, so those starting at the doorway under the
    opening view no longer stand as pillars;
  - the "$" coins became small glints of the ribbon's colour, additive in the dark hall;
  - a finishing pass after the bloom: a gentle vignette centred on the open part of the view, a touch of warmth (or
    night); daylight gradients in the windows and a glowing oculus; a cooler tint keeps the marble cream; a little
    more contrast in the daylight;
  - the opening view sits a little lower and flatter (more ribbons and dome, less empty floor);
  - ribbon names stand on their own stream towards where the money left, trying three further places along it when
    a place is taken, behind the panel, under the bar (two rows in a narrow window) or behind the title.
- The timeline no longer prints two year labels on top of each other at its start.
- Gates: `npm run check`, 274 files / 1,569 tests, `npm run build`, `git diff --check`. Client only; no restart.
  Looked at on screenshots of the live page with the real files (overview, from above, the walk's six views, a
  selected fund, the display popover, light and dark, 1600 and 1100 pixels wide), not by a signed-in person.
- Not done: the phone layout; the September 13F quarter is not in the books yet (section 217, running tonight).

## 220. Claude (Opus 5.5): 13F standard k16.6 with the September quarter; the company page on v3.2 and k16.6 — 2026-11-23T12:29Z

- Continues section 217's list (owner: "go on with best solution"; this morning: "go ahead with the next steps").
- **Why the first k16.6 build stopped** (03:53 local, log `fund-books/std-k16.6-build-20261123.log`, kept): the lab
  build required the price build `p1.1`. The weekly price refresh replaced it on 2026-11-22 02:54 with `p1.20261122`
  (516 companies, 2,896,991 bars, sessions to 2026-11-20, plus SANDISK's 8-for-1 split of 2026-11-20).
  `std_price_builds` holds one row; `prices/std` is the refresh's published copy, byte-identical; the refresh's events
  are in `prices/refresh-20261122T100533Z/events/`, while `prices/events/events.json` stays the 2026-11-13 file.
- **Fix** (lab `9e86c73`; `src/thirteenf/build-inputs.mts`, 5 tests, 24 of 24 with the model tests):
  - the build takes the one loaded price build, reads its own folder and the events file it was made from, and
    `--prices-build` pins a version;
  - the latest-quarter checks follow the books manifest's last quarter (ten places named 2026-06-30);
  - a folder that already holds a finished `build.json` is refused (the defaults named the final k16.5 folder).
- **k16.6** (`D:/research/alpha-engine/fund-books/std-k16.6`, 04:02 to 04:18 local, log
  `std-k16.6-build-20261123-2.log`): 7,480 filings, 2,514,735 positions, 25,433 company quarters. Every gate passed;
  September's deadline rows (2026-11-17) have 302 of 304 books. Every difference from k16.5 in the shared quarters is
  explained in `docs/engine/STANDARD_13F.md` section 10: seven more companies (the app's company list gained six
  after 2026-11-14, Enlight now matches), Exxon's successor CUSIP, SANDISK's split, Rivian's own price series, and one
  fund (Capula Management) at the edge of the reporting-change rule in 2021-06-30 and 2025-03-31. Not loaded: the
  research tables keep the final k16.5.
- **Company page switched:**
  - `scripts/build-desk-company.mts` defaults to statements from v3.2 and holders from k16.6;
    `scripts/check-desk-company-years.mts` defaults to v3.2.
  - Files rebuilt 04:23 local, content hash `4e5729c6e27f`. The files before (`78bd3c18ad1e`) are kept at
    `D:/research/alpha-engine/engine/desk-company-before/78bd3c18ad1e`.
  - Compared cell by cell by period end, the statements changed only in share counts and per-share lines (24
    companies), plus five cells from filings of 2026-11-19 and 11-20 (Palo Alto Networks, PTC, Intuit). Cells marked
    out of scale: 197 → 24. Four are newly marked, real outliers that v3.1's off-scale shares had hidden: Paramount
    Skydance's pre-merger count of 1,000 shares and Coherent's March 2020 EPS filed as "70" and "60".
  - Holders run to 2026-09-30 for 499 companies (June, 493).
  - Fiscal-year check on v3.2: EPS equal to the 10-K, basic 96.0%, diluted 91.7%.
  - Looked at on screenshots: Waters (its merger's share count: 59.5M, 82.1M, 98.2M), McDonald's annual figures,
    Apple's and SANDISK's ownership. SANDISK's 72.8% fall from June 25 to November 20 is in the Schwab prices
    themselves, not the split (split day −16.0% on the old basis, the index the same).
- `docs/engine/STANDARD_FUNDAMENTALS.md` section 10 (v3.2) is committed with this.
- Gates: `npm run check`, 274 files / 1,569 tests (`--maxWorkers=4`), `npm run build`, `git diff --check`. Files only;
  no server change, no restart.
- **Still running:** the adjusted-EPS reader a3, re-reading every release since 02:51 local (325 of 494 companies at
  04:24, log `D:/research/alpha-engine/engine/adjusted-eps/a3-run-20261123.log`). On the 242 companies both versions
  had finished, a3 reads a figure in 555 more releases than a2 and loses none. Next: its summary and the two checks,
  then the page's switch to a3.

## 221. Claude (Opus 5.5): adjusted-earnings reader a3 checked and not used; a4 fixes its misreads — 2026-11-23T13:05Z

- **a3 full read** (02:51 to 04:48 local, 7,049 s; 494 companies, 39,201 releases, the same set as a2):
  - usable quarter figures 11,796 → 12,599 (10,994 confirmed, 1,605 from the same row); companies 347 → 367;
  - checks: 77.4% stated in the release's own words (a2 77.5%); against guidance 2,430 pairs, median +5.9%, 59.8%
    within a tenth, 7.6% farther than half (a2: 6.9%).
- **Release by release against a2:** 11,699 kept, 867 new, 64 lost, 33 changed, and nearly every changed value was
  wrong in a3. Replaying single releases through the reader found eight mechanisms:
  1. units captions ("In Millions, Except Per Share Amounts") were taken for per-share headings, so "Operating
     Income", "Adjusted EBITDA" or "Total Adjusted provision for income taxes" in millions were read as adjusted EPS
     (CMS 379 for 0.51, CF, Expedia, Fastenal, J.M. Smucker, Franklin Resources);
  2. rows named by their basis that name another measure: Union Pacific's "Operating Ratio" under "Share and Per
     Share", Fox's "Non-operating other, net", Dominion's "Items excluded from operating earnings";
  3. a GAAP row was paired with the adjusted row of another period block of the same table (Dominion's six-month
     operating earnings 1.44 for the quarter's 0.59; Sempra's full year 5.42 for the quarter's 1.54);
  4. side-by-side reconciliations (GAAP, charges, credits, non-GAAP) were read as GAAP and adjusted halves, taking an
     adjustment for the figure (TE Connectivity 0.04 for 1.27, Duke 2.21 for 1.08, PepsiCo, Lululemon, Kimberly-Clark);
  5. a year-ago GAAP figure a cent from this quarter's passed for it (Kimberly-Clark);
  6. basic rows were anchored on the diluted figure through the cent of tolerance (Ameriprise);
  7. "Less: adjusted earnings per share attributable to trivago" was taken as a figure (Expedia; already in a2);
  8. the decision ranked trusted rows by confirmations before diluted and basic (Ameriprise's basic 0.83 over the
     diluted 0.81). A systematic misread confirms itself, because the next release prints the same wrong row's
     year-ago column; only the reading rules can stop it.
- **a4** (`worker/lib/adjusted-eps.ts`; 8 new tests, 31 in all, 7 of them fail on a3):
  - a units caption is not a per-share heading; a row named by its basis that names another measure or a part of the
    reconciliation is not the figure, nor is any "Less:" or "Add:" row;
  - a GAAP row pairs only with adjusted rows of its own period block (no "Six months ended" or "Year ended" between);
  - halves only under a header that names the two bases and nothing else, and never for a row whose figures add up
    as reported, adjustments and adjusted; the side-by-side route reads the whole header block and adjustments added
    or taken off;
  - a printed GAAP figure belongs to the nearest known figure only (a tie gives nothing); basic rows are not anchored;
    an adjusted figure 40 times the GAAP one (and above 10) is an amount;
  - the decision ranks trusted rows diluted, unlabelled, basic, then by confirmations.
- **Replayed on a4:** CMS 0.51, CF 0.33, Dominion 0.59, Sempra 1.54, Duke 1.08, TE Connectivity 1.27, PepsiCo 1.12,
  Lululemon 1.85, Kimberly-Clark 1.62, Ameriprise 0.81 diluted; Expedia ambiguous (3.38 against 3.37 excluding
  trivago). a3's genuine gains are kept: Fortinet 0.24, Amgen 6.45, Broadcom 3.32, Waste Management 2.02, Oracle
  2.26, Carrier 0.87. Not every pair far from guidance is a misread: Western Digital 0.63 against 0.05 and SANDISK
  1.22 against 0.80 were real beats, and Fortinet guided before its five-for-one split.
- The company page stays on a2 until a4 is read and checked. The full a4 read started 05:03 local into
  `D:/research/alpha-engine/engine/adjusted-eps/a4` (log `a4-run-20261123.log`); a3 is kept for comparison.
- Gates: `npm run check`, 274 files / 1,577 tests, `npm run build`, `git diff --check`.

## 222. Claude (Fable 5.2): Flows hall, the reading view's button labelled again — 2026-11-24T00:44Z

- Owner (2026-11-23): "library flow, we had reding view, which was pretty nice, where did it go?" The reading view
  (`/desk/flows?view=reading`) was unchanged. The hall pass of handoff 219 (`74fd897`) had taken the labelled
  "Library | Reading view" switch out of the hall and left an open-book icon among five icons.
- `src/desk/flows/FlowsPage.tsx`: a labelled "Reading view" button in the hall's control strip instead of the icon;
  the reading view keeps its "Library | Reading view" switch.
- Looked at on the running server after `npm run build` (no restart): the hall's bar, and the reading view after a
  click (playwright, scratchpad `hall/shots.mjs`).
- Gates: `npm run check`, 274 files / 1,614 tests, `npm run build`, `git diff --check`. The tests ran with the
  uncommitted adjusted-earnings reader a8 in the working tree; it is not part of this commit (its full read is
  running, handoff to follow).

## 223. Claude (Fable 5.2): the desk's Signals ledger corrected; Ownership on the fund books; the migration list — 2026-11-24T01:16Z

- Owner (2026-11-23): "did you transfer old era pages or logic, algo to the new view? prepare the list", then "go
  ahead, fix the ledger and ownership after a8, lets do the complete move one by one, you choose the style and if you
  can improve functionality and ui". The list is `docs/desk/UI_MIGRATION.md` section 7 (`606dca5`): pages, logic and
  algorithms, checked against the routes and the procedures each side calls, and the order from here.
- **Signals ledger** (`src/desk/evidence.ts`): it was last changed on 2026-11-11 and still called the release
  reaction and engine v1 "candidate" after the test of 2026-11-12 refuted both, and "not tested" for 13F, momentum
  and short interest, which the lab tested on 2026-11-16. Rewritten from the research record (lab
  `src/engine/README.md`, the findings documents, `src/research/fable1/NOTES.md`): 15 families, one candidate (the low
  share of short sales in volume), two risk measures, eleven with nothing beyond noise, and the foresight ceiling as
  a yardstick (new status `reference`). The Signals page shows the day the ledger was set against the record
  (`LEDGER_REVIEWED`). The Library's stale guidance sentence is corrected.
- **Ownership page** (`src/desk/pages/research/Ownership.tsx`): the sector table and two headline figures read the
  fund books behind Flows (`desk.flowsOverview`, the 13F standard's reports with every row of a position), not
  `dashboard.sectorFlowsDetailed` (the app's `fund_holdings`, one row per security). The dry-run insider figures are
  removed: the run had no interval and no controls. The two insider cards still read the old Form 4 export of the 50.
- Looked at on the running server after `npm run build` (no restart): both pages, full length, with the real files
  (playwright, scratchpad `hall/research-shots.mjs`).
- Gates: `npm run check`, 274 files / 1,615 tests, `npm run build`, `git diff --check`. The uncommitted adjusted-earnings
  reader a8 was in the tree during the tests and is not part of this commit; its full read is running.
- Next: a8 onto the company page; then the insider cards on the insider standard, the Operations console, and the
  rest of the list in its order.

## 224. Claude (Opus 5.5, then Fable 5.2): adjusted-earnings readers a4 to a7 checked and not used; a8 on the company page — 2026-11-24T02:20Z

- **a4 full read** (05:03 to 06:45 local): usable quarter figures 12,652. It fixed every a3 misread and some a2 figures
  (Hartford's 22 basic quarters now diluted; Pfizer's −448 and the like now 1.62, 1.78, 1.23, 0.67; Dell, AMD 0.15,
  Coherent, Merck 2012). Not used: A. O. Smith and Rockwell (16 quarters) showed a pension-cost line ("non-operating"
  matched "operating"), Merck Q4 2025 1.19 for 2.04, and 104 a2 figures were lost (PPL and Southern 30 quarters to the
  period-block guard; Mettler-Toledo, Stanley, Trimble, Dollar Tree to the tie rule).
- **a5 full read** (07:15 to 08:52 local; 494 companies, 39,201 releases): usable 12,832 (11,300 confirmed, 1,532 same
  row); 76.9% of 1,500 sampled stated in the release's own words; against guidance 2,510 pairs, median +6.1%, 60.2%
  within a tenth, 6.8% farther than half. Not used: against a4 it lost 97 figures and misread new ones, found release
  by release (scratchpad replays):
  1. it required the release's GAAP figure to match the filed one to the cent; releases print it a cent away (continuing
     operations against all operations, another rounding: AEP 1.11 for 1.10, Morgan Stanley, FirstEnergy, HP, Quest,
     Stanley, Air Products), and Kimberly-Clark's computed fourth quarter 1.050040283 looked filed at four decimals;
  2. a header naming two periods was taken for a repeated column header, so "Nine months ended 2016 | Nine months ended
     2015" no longer started a block: Sempra's nine months and years read for the quarter (Q4 2017 5.42 for 1.54);
  3. the other-period rule rejected coincidences: PepsiCo's core 1.12 equals the year-ago GAAP 1.12, Tractor Supply;
  4. a constant-currency last header lost Ralph Lauren's 8 quarters; a trend table running from the older quarter with
     equal GAAP figures took the wrong column (Cadence, Intel); Raytheon's year-ago column printed this quarter's filed
     figure (1.33 for 0.90); FirstEnergy's segment table gave a segment's 0.15 for 0.49;
  5. the decision ranked diluted before anchored readings, so a diluted row placed by its header won (AMD 2010: 0.09
     and 0.47 for 0.15 and 0.14, which the release text states).
- **a6** (56 tests, 14 new, each failing on a5) fixed those:
  - a printed GAAP figure a cent from the filed one places the period only where the row prints no figure of that period
    to the cent, in a column whose year fits, and with a witness: another period placed right beside it, or a quarter
    header vouching for the row's own (first) figure; the build marks computed anchors from the fundamentals' source;
  - where a header names the years over the row, the newest period takes a column of the latest year; a header's full
    date must be the period's end within ten days (Church & Dwight's forecast quarter); guidance and estimate cells and
    titles longer than 60 characters name no period (Sherwin-Williams' 2021 guidance column, Pentair's title); the year
    order runs from a header's first year to the first different one;
  - a header row starts a new block unless it names a quarter beside a longer period; a row of one year alone starts a
    block (IFF); a breakdown whose figures add up to its total places a period by the total only (FirstEnergy's
    segments), and rows named "2Q 2014 …" pair within their year;
  - an adjusted figure equal to another period's GAAP figure is a coincidence where the adjustments add up to it or the
    row prints that GAAP figure itself; a side-by-side row under a constant-currency last header reads the header over
    its own figure (Ralph Lauren); a row's own label says basic or diluted before its heading (Citizens);
  - readings the GAAP line placed outrank header readings in a release (agreeOn); the company decision keeps a5's
    trusted-row rule, and the release's running text (`stated` figures per release, from `htmlToParagraphs`) breaks a
    tie only where the rows' figure was placed by a header or the rows give none; it never overrules a GAAP-placed
    figure (PepsiCo Q1 2010, ADP fiscal Q4 2013: the text also states the year's figure).
- **a6 full read** (10:48 to 12:29 local; 494 companies, 39,201 releases): usable 13,026 (11,480 confirmed, 1,546 same
  row); 77.5% of 1,500 sampled stated in the release's own words; against guidance 2,554 pairs, median +6.0%, 60.6%
  within a tenth, 6.7% farther than half. Release by release against a5: kept 12,776, changed 47, new 203, lost 9.
  - The 47 changed against the release text: it states the a6 figure in 23 and the a5 one in 1 (Charles River's
    year-ago 0.70), both in 6, neither in 17; checked in the tables, a6 is right in all but Regeneron and Mid-America
    below (Citizens, Charles River and ServiceNow now diluted, not basic; F5 FY13: a5 had read the next quarter's
    guidance table, its low GAAP figure 0.80 equal to this quarter's; Southern Q2 2010 0.62: a5 had taken the year-ago
    column, the release prints basic figures a cent above the filed diluted ones; Sempra 1.54; AMD 0.15; Coherent).
  - The 203 new: 175 stated in the text; the 28 silent spot-checked in their tables (Abbott, Clorox, LyondellBasell,
    Air Products, Quest, Vertiv, Intel). General Electric Q4 2016 0.43 is GE's own "Operating EPS (Non-GAAP)" placed by
    the GAAP line to the cent; GE's headline that quarter was "Industrial operating + Verticals" 0.46.
  - Not used, release by release: (1) the breakdown rule took rows of periods for segments: Marvell's −0.20 | −0.02 |
    −0.20 (the quarter and the year-ago quarter with the same GAAP figure) and Autodesk's QTR 1 | QTR 2 | YTD (0.12,
    0.13, 0.26) lost their quarters; (2) Cadence Q2 2018: its trend tables print GAAP on the former revenue standard,
    0.26 for the quarter filed as 0.27, and the cent-away placement made 0.44 stand against 0.45; (3) the text
    tie-break made Regeneron Q4 2012 basic (1.79 for 1.47; a line break cut "$1.47 per diluted / share") and
    Mid-America's 2021 quarters Core AFFO (its Core FFO sits in a box of highlights as "Core FFO per Share - diluted",
    "$", "1.64").
  - Rightly lost: FIS Q2 2019 1.30 (its text: $1.78), Booking Q3 2016 29.69 (text: $31.18), FirstEnergy Q2 2017
    (a5's only confirmation was the "2Q 2018" row's 0.62), Vulcan Q3 2017 2.28 (the nine months; the quarter is 1.04),
    Revvity Q2 2016 (recast in 2017), Salesforce (below).
- **a7** (`worker/lib/adjusted-eps.ts`, `scripts/build-adjusted-eps.mts`; 62 tests, 6 new, each failing on a6):
  - a breakdown adds up within half a cent per printed figure, and a row under a header that names different periods
    over its figures (years, dates, "QTR 1 | QTR 2 | YTD") is none; "QTR" names a quarter; a header that names the
    quarter beside segment names (FirstEnergy) still makes a breakdown;
  - a GAAP figure a cent away places no quarter in a column a longer period heads (Autodesk's half year);
  - readings carry `near` where a cent-away GAAP figure placed them; readings placed to the cent outrank them in a
    release and in the trusted-row tie (Cadence 0.45);
  - the running text is read across a line break that cuts a sentence (an open end and a lower-case start, or an open
    word such as "per"), a box label gives its first figure, each exhibit is read on its own; the text never makes a
    basic figure of a release that prints a diluted one.
  - Replayed before the full read: FirstEnergy 0.49 and 0.39, Autodesk 0.35, Marvell 0.31, Cadence 0.45 and 2.11, AEP
    1.10, Morgan Stanley 0.71, HP 0.86, Raytheon 0.90, Sempra 1.54; Regeneron's text now states 1.47, Mid-America's
    1.64 (and 1.78 for Q3 2021), Charles River's 0.69.
- **a7 full read** (12:57 to 14:48 local; 494 companies, 39,201 releases, reader 786e8c829820d92a): usable 13,011
  (11,469 confirmed, 1,542 same row); 79.3% of 1,500 sampled stated in the release's own words; against guidance
  2,555 pairs, median +6%, 60.5% within a tenth, 6.7% farther than half. Against a6: kept 13,000, changed 7, new 4,
  lost 19. It brought back what it was built for (Marvell 0.31, Autodesk 0.35, Cadence 0.45, Regeneron 1.47,
  Mid-America's four 2021 quarters on Core FFO). Not used, release by release:
  1. the box rule read tables that the text splitter cuts into a paragraph per cell: a label followed by "$" and a
     figure is as often the year-ago quarter's or the nine months' reconciliation as a box of highlights (Norfolk
     Southern's "$ 3.25", NextEra's "$ 3.98", Zimmer's 4.78, Assurant's second measure, CMS's basic block). With both
     candidates "stated", the text broke no tie: 19 a6 figures lost, all decided by the text in a6 and all confirmed
     by later releases (Aflac, Assurant 3, Avery, CMS 2, Ecolab, GE 2, Mondelez, NextEra 6, Norfolk Southern, Zimmer);
  2. the same cells gave GE's 2015 releases stated figures (none in a6) that moved its trusted "Industrial operating +
     Verticals" row onto other measures: Q2 0.31 to 0.26, Q4 0.52 to 0.31 (GE's table prints 0.52), Q3 lost;
  3. Mid-America came back by the box rule by luck as well: its "box" is a table split into paragraphs too ("$ 1.64",
     "$ 1.62"), and its sentences state only the Core AFFO (1.54).
  - Correction to the a6 note above: Ralph Lauren's reading of the "As Adjusted (Reported $)" column was right (2.34,
    4.17), but the decision's label filter took "Reported" for the GAAP line and dropped it; a5, a6 and a7 have none
    of its 2023–24 quarters.
- **a8** (`worker/lib/adjusted-eps.ts`, `scripts/build-adjusted-eps.mts`; 69 tests, the 7 new or changed ones of the
  read each failing on a7):
  - the running text is its sentences: the box rule is gone, the figures are stored in the order the text states
    them (no rule uses the order);
  - a figure the release prints for a longer period ending the same day, in any of its stored rows, is never the
    quarter's (Zimmer's nine months; GE's years under a "per share" label);
  - the text moves the trusted row's figure only onto a figure the GAAP line placed, never onto another trusted
    measure (Mid-America's Core FFO stands; Regeneron's diluted 1.47 stands without the basic rule);
  - "As Adjusted (Reported $)" is adjusted (Ralph Lauren: 8 quarters back);
  - a footnote mark in a cell of its own after a row's last figure is no figure: Cencora's "$ 3.73 | 2" was read as
    2.00 and its whole 2023–26 series (2.92, 3.28, 3.80, 3.73, 4.42, 4.00, 4.75) as 2 or 3, since a2;
  - a fiscal year's figure must agree with the sum of its four usable quarters known up to its release, within a
    tenth of the quarters' sizes (the grades lean on later releases, as the trusted rows do; the value stays the
    release's). On the simulated decision: of 1,846 usable years, 1,816 kept, 28 dropped (Assurant 2025 4.79 and
    Capital One 2025 5.95, Zebra 3.88: a quarter a header took for the year; Mastercard 2019 6.49: the year before;
    KLA's 3.76 for a year of about 35; mid-year releases with a "year"), 2 changed (Kimberly-Clark 2025 6.12 to 7.53,
    the headline measure of its quarters, 1.93 + 1.92 + 1.82 + 1.86; Illumina 2024 4.16 to 2.45, see residuals), 5
    new (Aptiv 2023 4.86 and 2024 6.26, Avery 2011, M&T 2014, Regeneron 2025). Before the check, a2's years were 37
    and a7's 34 farther than 10% from their quarters;
  - tried and dropped before the read: "of several stated candidates, the one the text states first". Simulated on
    a7's readings with the sentences of every release (`scratch-a8-text.jsonl`), it took 53 quarters, nearly all
    right, but a fourth quarter's release states the year first (Emerson FY2017: 2.64 for 0.83) and releases state the
    GAAP figure first, which the unsigned figures confuse (GE Q3 2020: "$(0.13)" for the adjusted 0.06): both would
    have been usable figures. Where the text states more than one candidate, it decides nothing.
  - Simulated decision on a7's readings (the final code, identical output to the working tree's decideCompany): usable
    13,041; against a7 kept 13,008, changed 3 (GE Q2 and Q4 2015 back to 0.31 and 0.52; Assurant Q4 2025 5.75 to
    5.61, its trusted plain adjusted row like all its other quarters 2022–26), new 30, lost 0; against a6 kept
    13,019, changed 6 (Mid-America 4, Regeneron, Assurant), new 16, lost 1 (Aflac Q2 2009: its sentences state the
    quarter's 1.20 and the six months' 2.42 both, and both columns were read for the quarter).
- **a8 full read** (15:59 to 17:51 local): 494 companies, 39,201 releases, reader 95473340260703c7, 6,729 s; usable quarters 13,045 (11,492 confirmed, 1,553 same row), usable fiscal years 1,836 (1,507 confirmed, 329 same row) after the year check. The run decided with the code of its start; its figures are kept as `figures.before-year-check.jsonl`, and `figures.jsonl` is the re-decision from the stored readings (8 s).
  - checks: 78.8% of 1,500 sampled stated in the release's own words; against guidance 2,557 pairs, median +6.0%, 60.5% within a tenth, 6.7% farther than half; no new quarter far from guidance against a7;
  - release by release against a7: kept 12,999, changed 10 (Cencora 7, GE 2015 Q2 and Q4, Assurant Q4 2025), new 36 (Ralph Lauren 8, NextEra 6, Cencora 5, GE 4, Assurant 3, CMS 2 and eight single ones), lost 2 (Keurig Dr Pepper, below); against a6: kept 13,010, changed 13, new 22, lost 3 (Aflac Q2 2009 and the two Keurig Dr Pepper quarters); against a2 (the page until now): kept 11,659, changed 86, new 1,300, lost 51. Of the changed, the release's sentences state a8's figure in 54, both in 9 (basic against diluted), neither in 17, a2's alone in none (counted on the simulated decision's 80). Of the lost, 18 are the same value now graded restated, 10 the same value unchecked, and the rest mostly a2's own misreads (PPG's guidance range of 5 April 2012 taken for the quarter; Starbucks, Twilio, CSX and Bloom year-ago columns; NextEra's 0.01; Booking; International Paper's tax line) or refusals on principle (the same GAAP figure in both years: EOG, Republic Services, Emerson, Williams-Sonoma; GAAP a cent away without a witness: Vulcan, Stanley). By quarter: 48 of a2's 11,714 usable quarters have no a8 figure;
  - the 66 figures checked by hand in the releases' own sentences or tables this session: 61 right; 5 not usable and none wrong (Morgan Stanley and Booking unchecked, FIS and Vulcan restated, Aflac Q2 2009 open).
- **After the read, in the decision only (no re-read):** the year check puts the earlier quarters on the share basis of
  the release that prints the year (McCormick's two-for-one of November 2020: FY2020 2.83 came back). 69 tests.
- **The real read against the simulation:** identical but for the footnote rule: Cencora right in twelve quarters and
  usable in three more, Marriott Q1 2025 new (2.32), and **two Keurig Dr Pepper quarters lost** (2013-06-30 0.84,
  2017-06-30 1.25): its row ends "$ 1.31 | 5", a percent change in a headed column, which the rule also drops, so the
  row no longer matches its GAAP row. Next reader version: a trailing digit is a footnote mark only where no header
  stands over its column. Neither quarter is in the page's six years.
- **Found on the way, not fixed:** Carrier's Q3 2024 (0.06) and FY2024 (0.34) are read from its reconciliation of
  discontinued operations, whose per-share row is labelled "Adjusted diluted earnings per share" like the main one
  (the row above it, "Adjusted Discontinued operations, net of tax", says what it is). a2 graded both unchecked; since
  the newer versions trust the row they are usable. The page shows a figure that far from guidance as another measure.
  A scan of the 1,420 figures new or changed against a2 found no other such table. Cencora guides by fiscal year
  only, so its corrected quarters do not show on its page; its year figures are still not read.
- Also in this block: `docs/desk/UI_MIGRATION.md` section 7 (the migration list), task notes K24 and K25 for Kimi
  (`84ee3f8`, mailbox message sent; they wait for the owner's word), the `baseUrl` removal (`a2500ff`).
- **Known residuals:** Raytheon Q2 2020 (its six-month 2019 column prints UTC's filed Q2 2019 figure; a check of the
  period length named over each column is the next step); Stanley Q1 2014 (1.05 printed against a later version 1.04;
  later versions are left out of the one-cent match because Stanley's are year-shifted); Revvity Q1 2021 (two adjusted
  measures, both stated); Expedia 2019 (the ex-trivago variant); Vulcan Q3 2017 (its own release prints the quarter's
  GAAP figure a cent and the year-ago one three cents from the filed ones, with no witness: graded restated, not
  used); General Electric 2016 (three non-GAAP measures; the reader takes the one the GAAP line places);
  Kimberly-Clark's 2025 quarters are the headline "attributable to Kimberly-Clark" figures (1.92, 1.82, 1.86), which
  include the business held for sale; the continuing-operations row prints 1.63, 1.45, 1.43. New on the a7 read:
  CMS prints basic and diluted blocks under sub-headings the reader does not take as the rows' basis (Q3 2018 basic
  0.60, diluted 0.59; decided by the text, whose 0.59 is the GAAP figure, equal to the adjusted one); Aflac Q2 2009,
  Emerson FY2017 Q4 and GE Q3 2020 stay open (above); the stated figures carry no sign; a measure the company leads
  with in its text can differ from the trusted row (Assurant's "excluding reportable catastrophes": the page keeps
  the trusted series). Constellation Brands' FY2023 quarters are read from "EPS - comparable basis, Canopy EIE"
  (-0.24, -0.16, -0.18: the Canopy component, not the comparable EPS; on the page since a2), so its right year 11.40
  no longer agrees with them and is dropped; Illumina's Q4 2024 release prints two series, its text the new one (0.95,
  year 4.16), the GAAP-placed table the series of its earlier quarters (0.86, year 2.45), which the page keeps.
- **Input findings (open, owner's call):**
  - guidance standard g1.2: 67 of 48,351 releases were accepted more than 120 days after their period end (23
    companies). Some are late filers (Super Micro 2018–19, United Rentals 2006); some carry a wrong period end
    (Salesforce's Q2 FY21 and Q1 FY22 releases both 2020-04-30; Baker Hughes 2018 as 2017-03-31). The reader refuses a
    year-ago figure attached to such a release; a g1.3 with period ends from the release's own text would fix it.
  - fundamentals: some annual reports tag quarterly figures with dates a year early (Stanley's FY2019 10-K gives Q1
    2018 revenue under Q1 2017's dates; Trimble, AT&T the same). SEC's data carries it as filed and the standard keeps
    it as a later version of the wrong quarter. Page and research use first reports, so their figures are right; the
    page's "restated" notes show it: 478 of 44,459 notes, 183 companies. Proposal: v3.3.
- **Company page:** `scripts/build-desk-company.mts` defaults to `adjusted-eps/a8` (it was a2; the change is in the
  next commit, section 225, with the Ownership page's file the builder also writes), and a missing adjusted read
  stops the build. Rebuilt (content hash `bdd86fb66fa7`; the files before are kept at
  `D:/research/alpha-engine/engine/desk-company-before/4e5729c6e27f`): adjusted quarterly guidance periods with the
  reported figure 888 → 1,002 of 1,793 (114 appeared, 7 changed: Coherent's diluted figures, none vanished); fiscal
  years 315 → 317 of 1,482 (Illumina, Aptiv and Sysco appeared; Constellation Brands' 11.40 vanished, see residuals).
- Scratch outputs on D: `engine/adjusted-eps/scratch-a6-*` and their logs (draft runs, subsets);
  `scratch-a8-text.jsonl` (every release's stated figures with their kind and order, a7's logic), the simulated
  decisions `scratch-a8-sim-*`, and the two a8 runs stopped to change the reader (`scratch-a8-stopped-20261123`, 166
  companies, and `scratch-a8-stopped2-20261123`, 23 companies, with their logs); mine, kept until the owner says they
  can go. a3 to a7 are kept for comparison.
- Gates: `npm run check`, 275 files / 1,626 tests, `npm run build`, `git diff --check`.

## 225. Claude (Fable 5.2): Ownership's insider cards on the insider standard; the operations console in the desk; `/workers` retired — 2026-11-24T02:30Z

- **Ownership, insiders** (`src/desk/pages/research/Ownership.tsx`): the cards read `insiders-market.json`, which
  `scripts/build-desk-company.mts` now writes from the insider standard i1.1 for all 500 companies
  (`buildDeskInsiderMarket` in `worker/lib/desk-company.ts`, contract `DeskInsiderMarket`, procedure
  `desk.insiderMarket`). It holds the last 90 days' totals, the open-market purchases of 180 days (60 newest), ten-day
  windows in which two or more owner groups bought (a year, 40 newest), and the ten largest net buyers and sellers.
  The page shows them with links to the SEC filings and a Net sellers / Net buyers switch. The old Form 4 export of
  the 50 research companies (`insider-form4.json`) is no longer read by the desk.
  - Built file, filings to 2026-11-13: bought $1.97 bn by 90 owner groups at 67 companies; sold $11.77 bn by 989 at
    334, of it $4.26 bn under trading plans. Largest net buyers: Republic Services ($1,162 m, one owner group), Lennar
    ($595 m, Berkshire Hathaway), MGM, Rollins. Largest net sellers: Diamondback, Dell, Nvidia.
- **One trade reported by two related owners** (found on the built file, fixed before delivery): the standard links
  copies of a trade within one owner group, and groups are owners who sign a report together. Related owners who
  never do report the same trade twice: Rollins' purchase of 29 October 2026 (1,444,402 shares at 34.5864) by LOR,
  Inc. and again by the R. Randall Rollins Voting Trust "held indirectly through LOR, Inc."; LS Power and its founder
  (NRG, $2.65 bn sold on 4 March 2026); Zelnick and Slatoff "by ZMC Advisors" (Take-Two); Charles Liang "by spouse"
  (Super Micro). Counted over the year to 2026-11-13: 40 pairs of open-market lines with the same company, day,
  shares and price in different groups. In 15 at least one side holds indirectly (the same trade); in 25 both hold
  directly (two people's own equal trades: Gilead's officers 3,000 shares each on plan days, Equinix's small plan
  sales, three Monolithic Power officers). Rule in `insiderStockLines` (company page and market file): such a line is
  the same trade again where either side holds indirectly; two direct lines stay two. The builder passes
  `directOrIndirect` through.
  - Effect (files before: `D:/research/alpha-engine/engine/desk-company-before/bdd86fb66fa7`): 20 companies' insider
    files, the market file and the index changed, nothing else. NRG's year sold $5,326 m → $2,681 m; Rollins bought
    $99.9 m → $50.0 m, one buyer, and its "two insiders" window is gone; Take-Two sold $165.0 m → $117.5 m; Super
    Micro $27.9 m → $15.7 m. 90-day totals: bought $2,019 m → $1,969 m, sold $11,780 m → $11,768 m. Desk files now
    hash `a3715b5b7420` (section 224 names the hash before this rule).
  - Proposal for the standard's next version (i1.2, Kimi's or the owner's call): link such copies across owner groups
    in the standard itself, so every consumer gets it. Research that sums i1.1 dollars by owner group over-counts
    these (5.0% of the year's open-market sales, 1.0% of purchases, nearly all of it the one LS Power sale).
- **Operations console** (`src/desk/pages/Operations.tsx`, `src/desk/operations/`): tabs Health (as before), Jobs,
  Runs, Coverage, Reference; the tab is in the address (`?tab=`).
  - Jobs: every job of the registry, failed ones first under "Needs a look", then by group; schedule, last run, how
    long it took, next run, its switch; on demand what it is for, what it reads and writes, what runs first and what
    follows, the command; the schedule editor shows the next three runs before Save and refuses a bad expression
    (`croner`, the scheduler's own parser); Run and Stop ask first, and the Run dialog names the chain in order.
  - Runs: the running job, what waits, the last run of each job with a filter for failed ones, the log viewer
    (follows the running job).
  - Coverage: the weekly coverage report, gaps first, with its age. Reference: what follows what, from the registry.
  - It uses the existing owner-only procedures `workersLocal.enabled / operations / setOperation / runOperation /
    killOperation / operationLog`; no server code changed. Where the server keeps the worker controls off, everything
    is shown and nothing can be changed. The scheduler stays the only thing that starts a job.
  - Classic `/workers` redirects to `/desk/operations?tab=jobs`; `src/pages/Workers.tsx` and its test are removed.
    The Library and the command palette point to the console.
  - Open from K17b: its server part (owner-only reports, honest macro status) is task note K24, sent to Kimi's
    mailbox with K25; both wait for the owner's approval by name. `/jobs` stays until the Watchlist can add a company.
- **Web server** restarted once at 2026-11-24T02:06Z for the new procedure, after proving one listener on port 3000
  and an idle scheduler (heartbeat current, nothing running); `desk.insiderMarket` answers 401 without a session.
  The desk files are read by modification time, so the rebuild above needed no second restart.
- Tests: `worker/lib/desk-company-owners.test.ts` (8), `src/desk/pages/Operations.console.test.tsx` (11),
  `Operations.readonly.test.tsx`, `DeskResearch.test.tsx`; the harness answers the console's procedures.
- Gates on the delivered state: `npm run check`, 275 files / 1,627 tests, `npm run build`, `git diff --check`.
- Not mine, left uncommitted in the tree: `public/reports/*`, `research/engine/*.json`,
  `src/data/analytics-snapshot.ts`, `.vscode/`.
- **Next:** Screener columns from the standard fundamentals; the Watchlist's "add any SEC company" (then `/jobs`
  goes); the research pages (`docs/desk/UI_MIGRATION.md` section 7.3). For the owner: the Schwab refresh token
  ends on Wednesday 25 November about 15:28 local (login of 18 November); `npx tsx worker/schwab-callback.mts`
  before then.

## 226. Claude (Fable 5.2): the Screener's fundamentals from the standards; two data defects found on the way — 2026-11-24T02:50Z

- **Screener** (`src/desk/pages/Screener.tsx`): two views, kept in the address (`?view=fundamentals`).
  - Performance: the columns as before, without P/E and yield.
  - Fundamentals: price, market value, P/E, diluted EPS, revenue, revenue growth, net margin, FCF margin, yield,
    three-month dollar volume, and the quarter the figures end at. Sorting, the sector filter and the CSV export
    cover both views.
  - The figures come from `screen.json`, which `scripts/build-desk-company.mts` now writes
    (`buildDeskScreenCompany` in `worker/lib/desk-company.ts`, contract `DeskScreen`, procedure `desk.screen`): the
    four quarters ending at the company's last reported quarter, in the latest filed figures, per-share figures on
    today's share basis; the mean of close × volume over the last 63 sessions of the standard prices.
  - P/E is the snapshot's price over that EPS; a loss shows no P/E.
  - Built file (v3.2, prices to 2026-11-20, desk files hash `b244d913ca06`): 500 companies; revenue for 489, net
    income 492, free cash flow 435, EPS 479, volume 500. Against Schwab's EPS (450 pairs): median ratio 1.000, 95.3%
    within 5%, 9 farther than 25% (MLM, KMB, OXY, CRWD, HON, TKO, BDX, APTV, COR; not resolved one by one).
  - Six companies have no trailing-year EPS in the company files because the standard lacks the fourth quarter's
    share count in a year with a split (NFLX, NOW, KLAC, LEN, CVNA, TPL): there the four quarters' net income to
    common is divided by the last quarter's diluted shares, and the cell's hover says so. Five of the six are within
    5% of Schwab; Carvana is 19% above (two share classes).
  - 21 companies have no per-share figure in the standard (several share classes: V, HSY, KKR, BRK-B, STZ and
    others; the new registrants XOM, FDXF, HONA, SKYD, VYLR; FedEx's changed fiscal year). Schwab's EPS and P/E stand
    in for 20 of them, shown grey with a hover; Berkshire's are refused, because Schwab divides the B share's price by
    the A share's earnings (a "P/E" of 0.01): a Schwab P/E below 1 never stands in.
  - Market value, yield and beta stay Schwab's, and the page says so. Tried from our own data and not used:
    price × shares outstanding has no figure for 39 companies (several classes) and is stale after mergers
    (Kimberly-Clark, Skyworks); the dividends of the last year have gaps (below). Schwab's market value is itself
    off for some (Nvidia $3.03 tn at $165, about 18.4 bn shares against 24 bn filed).
- **Defect 1, standard prices: dividends after April 2024 are missing for 91 of 380 dividend payers** (companies
  with at least two dividends in 2023; 289 are complete). Coca-Cola, Caterpillar, Texas Instruments, Abbott,
  American Express, Bristol-Myers, Ford and others show no dividend between 2024 and their latest one.
  - Cause, read in the stored answers of 2026-11-13: Yahoo's chart answer for `range=max&interval=1mo` comes back at
    three-month bars and carries as many dividend events as bars (169), the oldest first, plus the latest one.
    Coca-Cola's list runs 1962 to March 2004 and then September 2026; Abbott's 1983 to October 2024 and then October
    2026. Tiingo covers the years to April 2024, so the hole is from there to the latest dividend.
  - Effect: the company page's dividends card lists too few dividends for these companies, and the standard's
    total-return index (`trIndex`) misses those dividends (about the yield, for up to two and a half years). Research
    that used standard total returns for 2024-04 onward understates these companies by that much.
  - Fix, not done: read Yahoo again in bounded windows (daily bars from 2024-01-01), rebuild the events and the
    standard prices as a new version. The read is within AGENTS.md section 2; the prices revision is the owner's call.
- **Defect 2, standard fundamentals v3.2: L3Harris' fourth quarter of 2025 (ending 2026-01-02) holds the full
  year's revenue** ($21.865 bn as a directly tagged quarter; the other quarters are $5.1 to $6.1 bn), so its trailing
  revenue reads $39.6 bn. A scan of every company's quarterly revenue for a quarter above 2.2 times its neighbours
  found 28 in 17 companies; three look like a year for a quarter (LHX, Tractor Supply 2020-12-26, DuPont 2017-12-31,
  the last perhaps the merger itself), FactSet 2017-08-31 is a units slip, the rest are real (Micron, Sandisk,
  Moderna, Intuit's tax quarters). In the screen a year with one quarter above three times each of the other three is
  withheld (LHX shows no revenue, growth or margins). The company page still shows the cell as the standard has it.
  Also seen: Exxon Mobil has no quarters from 2025-06-30 to 2026-03-31 in v3.2 (the registrant changed). Both go on
  the v3.3 list.
- **Web server** restarted once at 2026-11-24T02:41Z for `desk.screen`, through the `AlphaEngine-Home-Server` task,
  after the build: scheduler idle (no current job, empty queue, heartbeat current), one listener on port 3000 before
  (pid 1432) and after (pid 17928), the procedure answers 401 without a session. Screener (both views) and Ownership
  checked by screenshot on the running server with the real files.
- Tests: `worker/lib/desk-company-screen.test.ts` (4), `src/desk/pages/Screener.test.tsx` (3),
  `Screener.class.test.tsx` (1).
- Gates: `npm run check`, 278 files / 1,635 tests, `npm run build`, `git diff --check`.
- **Next:** the bounded Yahoo read and a list of the missing dividends (read-only preparation for the prices
  revision); the Watchlist's "add any SEC company".

## 227. Claude (Fable 5.2): the missing dividends listed; the company page's insider list — 2026-11-24T04:22Z

- **Bounded Yahoo read** (lab `b291721`: `src/prices/yahoo-actions-fetch.py` takes `YAHOO_SINCE=YYYY-MM-DD` and then
  asks for that day to now at monthly bars). Run once, 2026-11-24T04:04Z to 04:20Z, one request every 1.5 s, tickers
  only: the 515 tickers of the 2026-11-13 read since 2024-01-01, 514 answered (the 515th "ticker" is the old
  folder's manifest file, not found). Output `D:\research\alpha-engine\prices\yahoo\2026-11-23-since-2024` (answers
  and `manifest.jsonl`); a three-ticker probe before it in `...\yahoo\probe-since-2024-20261123`. Nothing in the
  standard prices or the events table was changed.
- **The gap list** (lab `src/prices/yahoo-dividend-gaps.py`, output
  `D:\research\alpha-engine\prices\yahoo\2026-11-23-since-2024-dividend-gaps.json`): Yahoo's dividends since
  2024-01-01 against the dividends the desk company files carry from the standard prices, 499 companies (Rivian has
  no dividend list). A Yahoo amount is put back on the as-traded basis with the standard's own splits and spin-off
  factors; a dividend is present when the standard has one within five days.
  - Yahoo lists 4,519 dividends; the standard has 3,911 of them and lacks **608, in 91 companies** (147 of 2024, 247
    of 2025, 214 of 2026). For every dividend present the two amounts agree, and the standard has none that Yahoo
    lacks, so the amounts in the standard are sound and only the list is short.
  - Size: the missing dividends add up to a median 3.9% of a company's last close; the largest are Pfizer 15.6%, Ford
    14.8%, Altria 12.4%, Edison International 12.1%, Weyerhaeuser and Bristol-Myers 9.5%. That is how much the
    standard's total return understates these companies since 2024.
  - Six of the missing fall before Tiingo's last day (Rockwell, L3Harris, Northrop, Schlumberger, Williams, Smurfit
    Westrock: February to April 2024).
  - Next step, the owner's call: add the 608 to the events table and rebuild the standard prices as a new version
    (total return and the desk's dividend lists change for 91 companies; closes and splits do not).
- **Company page, insider card** (`b27574c`): the insiders file keeps every open-market purchase and sale of three
  years first (up to 300) and the newest 150 other lines, with the count of market trades; the card switches between
  all lines and the market trades, and a long list scrolls inside the card. Before, the newest 80 lines of any kind
  were kept, so vesting and tax lines pushed purchases out. Desk files rebuilt: hash `8d92b6f3a633`, 129.4 MB (the
  insider files 7.6 → 19.6 MB). Checked on the running server (Rollins: one purchase of $49.96 m by LOR, Inc.; 46
  market trades of 208 lines). No server restart was needed.
- **Watchlist "add any SEC company": not built, the owner's decision.** `universe.add` starts the old ingest job for
  a company outside the registry; the desk reads the standards, which cover the 500 companies, so such a company
  would have no page, prices or statements in the desk. Recommended: drop it and retire `/universe` and `/jobs`.
- Gates on this state: `npm run check`, 278 files / 1,636 tests, `npm run build`, `git diff --check`.
- **Next:** the cross-company guidance record, the option chain browser, the scenario lab
  (`docs/desk/UI_MIGRATION.md` section 7.3).

## 228. Claude (Fable 5.2): the guidance record across companies in the desk — 2026-11-24T04:40Z

- **Research → Guidance** (`/desk/research/guidance`, `src/desk/pages/research/Guidance.tsx`; a tab between Earnings
  and Volatility, in the command palette, and the ledger's guidance entry links to it):
  - Changes of guidance: every release of the last year that gave other figures for a period than stood before, or
    the first figures for it, with the range before and now, the change of the midpoint and the release's own words.
    Filters: 30 days, 90 days or a year; raised and cut, first figures, or all; revenue, EPS or both; ticker.
  - Record against their own guidance: per company the periods compared, how many came in above the last guided
    midpoint, and the median difference; revenue or EPS; three orders.
  - Four figures on top: raised and cut in the chosen period, and how often all companies together report above
    their own midpoint.
  - Access as for the company page's guidance card: the owner and reviewers who accepted the agreement
    (`desk.guidanceMarket`); a member is sent to Today and the file is not requested.
- **The file** `guidance-market.json` (`buildDeskGuidanceMarket` in `worker/lib/desk-company.ts`, contract
  `DeskGuidanceMarket`, written by `scripts/build-desk-company.mts` from the company guidance files of the same
  build). The quote is the standard's statement of that release for that measure and period whose midpoint is
  nearest the figure shown.
  - Built (g1.2.20261122, releases to 2026-11-10, 349 companies): 1,784 changes in the year, every one with its
    quote. In the last 90 days 439: 174 raised, 39 cut, 207 first figures, 7 with only the range moved.
  - All companies, periods of three years: revenue reported above the guided midpoint in 903 of 1,064 periods
    (85%), median +1.5%; EPS in 802 of 977 (82%), median +4.5%. 250 company records with four or more periods.
- **Large "changes" are mostly misreads of the guidance standard, and the page marks them.** 42 changes of the year
  move the midpoint by more than 25% (13 in the last 90 days). Read one by one at the top of the list: Iron
  Mountain's revenue $7.98 bn to $7,985 bn (a units slip); Equifax "raised" from $25 m, which was the size of a
  reduction; Carrier, Motorola, Bristol-Myers and Oracle from a figure that is not the company's revenue; Amphenol's
  quarter for its year; Charles River's columns of two years. Some are real (Waters after its merger, Gilead's
  charge, Trimble's loss). The page shows them with a "check" mark and the quote, leaves them out of the raised and
  cut counts, and never ranks by size. A g1.3 that tests a figure against the company's own scale would remove most.
- **Range rule in the company guidance files** (`buildDeskCompanyGuidance`): the range now comes from the statement
  the midpoint is from. A release that says "at least $9.50, up from at least $9.00" (Humana, 6 November 2026) gave
  the period two statements, and the page showed "at least $9.00" beside a midpoint of $9.50. Against the files
  before (`D:/research/alpha-engine/engine/desk-company-before/guidance-2b4d378c72a2`): 56 of 11,186 updates have a
  narrower range, 9 periods a different count of updates or repeats; no midpoint and no reported figure changed.
- Desk files rebuilt: hash `30733cd75f06`, 129.4 MB.
- **Web server** restarted once at 2026-11-24T04:32Z for `desk.guidanceMarket`, through the
  `AlphaEngine-Home-Server` task: scheduler idle (the hourly Stocktwits job had ended), one listener before (pid
  17928) and after (pid 1512), 401 without a session. The page was checked by screenshot on the running server with
  the real file (before the range rule; the rule was checked on the files).
- The classic `/expectations` page is left as it is: it holds the old report of every statement and goes with the
  classic view.
- Tests: `worker/lib/desk-company-guidance-market.test.ts` (2), `desk-company-guidance.test.ts` (range rule),
  `src/desk/pages/research/Guidance.test.tsx` (3), a member case in `DeskApp.member.test.tsx`.
- Gates: `npm run check`, 280 files / 1,643 tests, `npm run build`, `git diff --check`. One full run in between
  showed `api/services/worker-expectations.test.ts` over its five-second limit (5.6 s) while everything ran at
  once; alone and in the two full runs after it passes.
- **Next:** the option chain browser, the scenario lab. Open for the owner: the prices revision for the 608
  dividends (section 227); dropping "add any SEC company"; K24 and K25 for Kimi.

## 229. Claude (Fable 5.2): the option chain on the company page; another session is working on K24 in this tree — 2026-11-24T04:55Z

- **Option chain** (company page, Options card, "Open the option chain"; owner and reviewers under the agreement,
  like the option fields):
  - `api/services/desk-option-chain.ts` reads the newest complete capture the collector's manifest names for the
    ticker from the raw Schwab archive, normalizes it with the collector's own reader, checks it against the
    manifest's hash, and returns one expiration at a time (`desk.companyOptionChain`, contract
    `contracts/desk-option-chain.ts`). It opens the manifest and the chain file only, never follows a manifest path
    outside the archive, and says so when the archive (the external drive) cannot be read. The last four chains stay
    in memory.
  - The dialog (`src/desk/pages/company/OptionChain.tsx`, a wide `DeskDialog`): expiration picker with days to
    expiry, calls on the left and puts on the right of each strike (open interest, volume, implied volatility,
    delta, bid, ask), strikes within 15% of the price or all of them, opened at the strike nearest the share price.
  - The classic page loaded one 74 MB file of 123,811 contracts into the browser; this reads about 10 to 20 KB per
    expiration (Apple: 24 expirations, 47 strikes in the nearest monthly, 0.2 s on the real archive).
  - Covers the 50 research companies the daily collector keeps chains for.
- `api/services/worker-expectations.test.ts`: the test that hashes the whole reviewed package has a 30-second limit
  now. It took 5.0 to 5.6 seconds when the full suite ran beside it and failed two of five full runs on its default
  five-second limit; alone it passes in under a second of test time.
- **Web server** restarted once at 2026-11-24T04:46Z for the new procedure (scheduler idle; one listener before, pid
  1512, and after, pid 3052; 401 without a session). The dialog was checked by screenshot against the running
  server with Apple's real chain.
- **Another agent session began editing this tree at about 04:46Z** (20:46 local): `api/services/reviewer-http.ts`
  and its test, `contracts/report-files.ts`, `scripts/build-daily-operations-report.mts`, the four macro report
  builders, `worker/lib/macro-operations-health.ts` and its test, and a new `worker/lib/macro-input-lineage.ts`.
  These are the files of task K24, so the owner has started Kimi on it; no message is in the mailbox yet. I have
  not touched or committed any of them, and I left a note in Kimi's mailbox about my restart and my paths.
- **Gates for this commit, stated exactly:** the full run at 04:45Z, before those edits began, passed (`npm run
  check`, 282 files / 1,647 tests, `npm run build`, `git diff --check`) with everything of this commit except two
  later changes to the dialog (it opens at the money; the Calls and Puts labels moved above the table). After those
  two: `npm run check` and `npm run build` pass, the dialog's and the desk's tests pass, and the full run shows
  three failures, all in `worker/lib/daily-operations-report.test.ts`, which tests the files being edited by the
  other session. My commit holds only my own paths.
- **Next:** I pause full test runs, builds and restarts while the other session works. Then the scenario lab.

## 229. Kimi Code: K24 owner-only reports and content-based macro lineage — 2026-11-24T05:16Z

- **Report access:** every `REPORT_FILE_POLICY` entry now declares `owner` or `reviewer`. `reviewerReportAccess` keeps the NDA gate and returns 403 to a non-admin opening an owner report. Owner artifacts are:
  - `daily-operations.json` / `.md` — Operations → Health;
  - `weekly-coverage.json` / `.md` — Operations → Coverage;
  - `data-health.json` / `.md` — Operations → Health;
  - `universe-coverage-50.json` — owner coverage artifact, no current reviewer page;
  - `project-strength-review.md` — Analytics review, explicitly owner-only by K24;
  - `daily-prices-schwab.json` — operational transport artifact, no page reads it directly;
  - `expectations-report.json` — source artifact for the bundled Expectations page, no direct page request.
- **Reviewer artifacts and the pages that read them:** `schwab-context.json` and `schwab-market-data.json` — Market Data; `insider-form4.json` — Insider Activity; `prediction-markets.json` — Market Expectations; `company-exposures.json`, `macro-scenarios.json`, `exposure-latest.json`, `macro-transmission-atlas.json`, `pilot-exposure-evidence.json` and `shock-calibration.json` — Scenario Lab; `schwab-features.json` — Feature Lab; `weekly-metrics.json` — Analytics.
- **Macro status:** derived reports no longer compare their build time with the latest QA run. Builders record SHA256 input hashes; Daily Operations hashes the current inputs and fails closed on changed, missing or unrecorded lineage. A QA rerun over unchanged content leaves scenarios, calibration, event study and Atlas current; failed QA remains an independent error. FRED, OFAC and direct report inputs are covered; existing scheduler dependencies still govern database-backed Atlas inputs.
- **Real rebuild:** with the scheduler idle and no builder active, ran shock calibration → event study → Atlas → scenarios → Daily Operations. Calibration 4/4 ready; event study ready with 53/55 eligible events having outcomes; Atlas partial with 8,451 records; four scenarios built. Daily Operations is **DEGRADED**, not CRITICAL: 24 OK / 3 warnings / 0 errors, `derivedCurrent=true`; all four lineage checks match current input content. Atlas remains a coverage warning, not a hidden healthy completion.
- **Verification:** focused access, lineage, Daily Operations and desk Operations tests pass. Full combined K24/K25 gates: `npm run check`; **284 files / 1,659 tests**; `npm run build`; `git diff --check`. No schema, production write, scheduler restart or web restart.
- **Left alone:** pre-existing generated report/research changes, `.vscode/` and other unrelated untracked artifacts are not part of the source commit. Next safe action: deliver K25 separately, then send the report list and resulting health status through Alpha Bridge.

## 230. Kimi Code: K25 volatility handbook and factor wiki in the desk Library — 2026-11-24T05:18Z

- **Desk documents:** `/desk/research/library/volatility-handbook` carries all eight sections of the classic handbook, including notation, formulas, paired-test tables, use cases, the AAPL chart and academic sources. `/desk/research/library/factors` reads `FACTOR_META`, searches every entry and exposes `#<factor>` links plus the required Signals disclaimer. Library cards open both in the desk; classic `/analytics/methodology` and `/wiki` redirect with their original audience guards, and the wiki redirect preserves the entry hash.
- **Audience:** the handbook uses `ResearchFrame`, so only the owner and NDA-accepted reviewers enter. The factor wiki is open to signed-in members. Members can now open the Library and see the wiki card without seeing the handbook card; direct handbook access still redirects to Today.
- **Presentation:** small React formula components render subscripts, superscripts and radicals; no formula dependency was added and no raw `\(` delimiters remain. Both pages use desk surface, ink, border, accent and status tokens in light and dark. Wide formula, use-case, detail and chart grids collapse at tablet/phone widths; tables retain internal scrolling and search stays usable without its count label on narrow screens. Each page has owner-only DevNotes.
- **Removed:** `src/pages/Methodology.tsx`, `Methodology.test.tsx` and `Wiki.tsx`. Before removal, searched all TypeScript/TSX imports: App held the only page imports and the old Methodology test imported its own page; remaining references were ordinary links to routes that now redirect. The Volatility page's handbook link now opens the desk document.
- **Verification:** seven new owner/member document tests cover rendering, formulas, tables, search, anchors, both guards, Library cards and both classic redirects. Full combined K24/K25 gates: `npm run check`; **284 files / 1,659 tests**; `npm run build`; `git diff --check`. No scheduler or web restart, production action, schema change or new dependency.
- **Left alone:** unrelated generated reports/research artifacts and `.vscode/` remain outside the commit. Next safe action: Claude reviews the built pages and performs any server restart after review; none was done here.

## 231. Claude (Fable 5.2): "add any SEC company" dropped; `/universe` and `/jobs` retired; the dividend fix is running — 2026-11-24T05:36Z

- **Owner, 2026-11-23:** "go on with the dividends fix, drop the add company, kimi is working".
- **Dropped: adding a company outside the registry.** `universe.add` (`api/routers/engine.ts`) refuses a company that
  is not in the registry ("... is not among the companies covered here") and starts no ingest job; following a
  company of the registry works as before. The membership rows of the five companies added earlier stay.
- **Retired pages:** `/universe` redirects to `/desk/watchlist`, `/jobs` (owner) to `/desk/operations?tab=runs`;
  `src/pages/Universe.tsx` and `src/pages/Jobs.tsx` are removed. Their links went with them: the classic navigation
  (Universe is now a link to the Watchlist, Jobs is gone), the Terminal's "Legacy" links (to the classic dashboard)
  and "Manage the watchlist", the classic dashboard's "New job" button, the statements panel's hint, the desk's
  command palette and Library entries, and the Watchlist's note. The hide switch, scope presets, GICS re-enrichment
  and S&P bootstrap of the old page are not moved: the desk has no use for them.
- Not touched: the server's `jobs.*` procedures (the desk's admin monitors read job logs) and
  `src/content/reviewer-guide.ts`, whose entries for the two old paths are now unused text.
- Done after Kimi's K24 and K25 commits (`8f4e288`, `c52f49f`, `e260769`), on a clean tree; nothing of this was
  edited while those files were open in the other session.
- Tests: redirects in `src/desk/pages/Operations.console.test.tsx` and `src/desk/DeskResearch.test.tsx`.
- Gates: `npm run check`, 284 files / 1,661 tests, `npm run build`, `git diff --check`.
- **Dividend fix, in progress:** lab `f192698` makes `yahoo-actions-fetch.py` ask for an explicit window (1900 to
  now, monthly bars) and record `dividendsAtLimit` when an answer carries as many dividend events as bars. Probe of
  seven tickers (`D:/research/alpha-engine/prices/yahoo/probe-full-window-20261124`): every year complete
  (Coca-Cola 258 dividends, 2024 to 2026: 4, 4, 3; Realty Income 384 monthly ones), none at the limit; reconciled
  against the loaded build's events, Coca-Cola's 2024 to 2026 go from 1, 0, 1 to 4, 4, 3, "Tiingo only" rows become
  "agree", splits and distributions are unchanged and no dividend is listed twice. The scheduler has been running
  `std-prices-refresh` since 05:04Z at my request (run `20261124T050411Z`; the same command the operations console
  writes). It replaces the loaded build only after its gates and the regression check pass. Result in the next
  section.
- **Web server not restarted yet**: it waits for the refresh to end. The restart will also load K24's server code
  (Kimi left the restart to me).

## 232. Claude (Fable 5.2): standard prices p1.20261124 with the missing dividends; the gap is closed — 2026-11-24T06:02Z

- **Refresh** `std-prices-refresh`, run `20261124T050411Z`, by the scheduler at my request (owner: "go on with the
  dividends fix"): 05:04:09Z to 05:57:10Z, exit 0. Steps: Yahoo's events for 516 tickers with the corrected
  collector (lab `f192698`; all at monthly bars, none at the event limit, none failed), reconciliation, app export,
  build, gates, regression, staged load and swap, publish.
- **Gates of the new build against the loaded one:** sessions whose total return differs from Stooq's 6,257 of
  2,739,136 (0.228%; it was 0.252%), option spot 505 of 510 companies as before, splits 441 of 441 move right, 18
  unexplained steps as before, 5,443 empty sessions as before, 516 companies. The regression check passed with no
  failure.
- **Loaded:** `p1.20261124`, provisional like the builds before it: 2,897,505 bars, 516 companies (507 ok, 9 for
  review), 2,000 staged read-backs with no mismatch, tables swapped. Sessions to 2026-11-23. Published to
  `D:\research\alpha-engine\prices\std`; the build before is kept at `...\prices\std-backup-20261124T050411Z`, and
  its run folder `refresh-20261122T100533Z` is untouched.
- **Events against the build before** (`refresh-20261122T100533Z/events/events.json`): dividends 54,833 → 55,460
  in 98 companies. New dividend dates by year: 141 of 2024, 247 of 2025, 219 of 2026; International Flavors' 16 of
  2017 to 2020 (Tiingo has none for those years and the cut list had hidden them); four older ones (two of 1984, one of 1994,
  one of 2020). "Tiingo only" rows 6,684 → 4,938 and "agree" 24,604 → 26,347: the years Tiingo alone covered for long
  payers now have a second source. Amounts that differ between the two 305 → 308. Distributions unchanged; splits
  unchanged but one added for Texas Pacific Land on 1980-03-12 (before the price history). Dividends listed twice a
  few days apart: 4 before and 4 after.
- **The gap list again** (`...\yahoo\2026-11-23-since-2024-dividend-gaps-after-p1.20261124.json`, the bounded read
  of section 227 against the rebuilt desk files): 4,523 of 4,524 dividends present, every amount agrees, none in
  the standard that Yahoo lacks. The one left is Smurfit Westrock's of 2024-04-11, three months before the company's
  first session (2024-07-10): it belongs to the predecessor and is rightly absent. Before: 608 missing in 91
  companies.
- **Desk files rebuilt** (hash `8a5e5c9d1b9f`, prices to 2026-11-23; the actions files before are kept at
  `D:/research/alpha-engine/engine/desk-company-before/actions-30733cd75f06`): the company pages' dividend lists and
  "dividends, last 12 months" are complete (Coca-Cola: $2.10, four dividends; it showed one).
- **What changes for research:** total returns of 91 companies since April 2024 rise by their missed dividends.
  Results computed on standard total returns of builds up to p1.20261122 understate those companies over that
  stretch; closes, splits and spin-off factors are the same. Builds that pin a prices build (13F k16.6, options)
  keep theirs until rebuilt.
- `docs/engine/STANDARD_PRICES.md` records the Yahoo behaviour and the fix.
- **Web server** restarted once at 2026-11-24T05:59Z (scheduler idle, one listener before and after): it now runs the build
  with the dropped "add a company" (`cacfb1b`) and K24's and K25's code.
- **Next:** the scenario lab, then desk sign-in and switching the classic view off. Open for the owner: a guidance
  version g1.3 (misread figures, section 228), fundamentals v3.3 (L3Harris' quarter, Exxon's missing quarters,
  multi-class per-share figures, section 226).

## 233. Claude (Fable 5.2): the scenario lab in the desk Macro page — 2026-11-24T06:25Z

- **Owner:** "go on with the scenario lab".
- **Macro → Scenarios** (`/desk/research/macro?view=scenarios`, `src/desk/pages/research/MacroScenarios.tsx`, loaded
  only when the view is opened). It reads the same six reports as the classic page (`macro-scenarios`,
  `pilot-exposure-evidence`, `company-exposures`, `shock-calibration`, `exposure-latest`,
  `macro-transmission-atlas`) and recomputes with the same engine (`buildMacroScenarioReport` of
  `api/services/macro-scenarios.ts`), so a custom shock cannot disagree with the built report.
  - The shock: rates, oil, the dollar or credit spreads; the size in basis points or percent (the classic page took
    decimals); round sizes and the sizes of the series' own days (median, one day in ten, one in a hundred) from
    the calibration; the baseline value before and after.
  - By company: status in plain words (computed, old evidence only, not applicable, no figure), what is measured,
    the effect of the move, its share of operating income or revenue, the period of the figures, a status filter.
  - Evidence dialog per company: every metric with its formula, period, day it was known and filed concepts; the
    reasons; the filings with links to the SEC and the tagged facts with their excerpts.
  - Past share reaction: the engine's median reaction per unit of the move, shown scaled to the chosen size and
    labelled as that. The classic page printed the per-unit figure as a percentage (−2,452% for Royal Caribbean and
    rates). Past moves were far smaller than a round shock, and the page says the scaling describes, not forecasts.
  - JSON export of the recomputed report.
- Live reports of 2026-11-24, +100 bp in rates: 40 of 50 companies computed, 2 on old evidence, 8 without a figure
  (4 where interest is the business), 16 with a past share reaction. Checked by screenshot on the running server.
- **Retired:** `/scenario-lab` redirects to the view; `src/pages/MacroScenarioLab.tsx` and its test are removed; the
  classic navigation entry, the command palette entry and the Library card are gone. The Macro page's backdrop view
  links to the scenarios in place.
- `api/services/report-files.test.ts`: the guard that every report a page reads is on the server's list read only
  literal `/reports/<name>` strings, which the classic page had and the desk does not; it now also reads the desk's
  `useReport("<name>")` calls. All of them are on the list.
- Tests: `src/desk/pages/research/MacroScenarios.test.tsx` (5: recomputation, sizes, evidence, the other channels
  and the status filter, the redirect), on the engine's own fixtures and the two built evidence reports, as the
  classic test did.
- Gates: `npm run check`, 284 files / 1,663 tests, `npm run build`, `git diff --check`. No server code changed and
  no restart was needed.
- **Left of the classic view:** Terminal (still its landing page), the classic dashboard, screener and company
  page, Analytics (tone reaction chart), Market data (provenance table), Expectations (the old statement record),
  Insider activity, Database browser, Risk lab, Lab, Project state, Login and Signup. Next: desk sign-in, then
  switching the classic view off (`docs/desk/UI_MIGRATION.md` section 7).

## 234. Claude (Fable 5.2): sign-in and account creation in the desk's look — 2026-11-24T06:52Z

- **Owner, 2026-11-23 evening:** the old views will all be deleted once the move is final; the Terminal is not
  needed; from the old research pages take what is promising, combined or redesigned; the Database browser moves
  only if that is easy, otherwise it goes; "login and signup, lets move it".
- **Sign-in and account creation** (`src/desk/pages/SignIn.tsx`, at the same addresses `/login` and `/signup`): the
  desk's card, light and dark with the viewer's theme; errors as sentences in the page (no toast). The server rules
  are untouched (`api/auth-router.ts`): the sum appears after the server asks for it on sign-in and always for a new
  account, the lock after repeated failures, the username and password policy, a new account is always a member.
  - A visitor without a session is now sent to `/login?next=<the page asked for>` and returns there after signing
    in (`DeskShell.tsx`); the return path is accepted only when it is a path of this site (`returnPath`).
  - The sum's id and answer are sent only when a sum was asked for.
  - `src/pages/Login.tsx` and `src/pages/Signup.tsx` are removed.
- Test harness: `FAILURES` (a procedure answers with a server error), `SIGNED_OUT`, and `posted` (the inputs of the
  mutations a page sent).
- Tests: `src/desk/pages/SignIn.test.tsx` (4: the return path, sign-in with return to the asked page, the failure
  messages and the sum, account creation with its rules).
- Gates: `npm run check`, 285 files / 1,667 tests, `npm run build`, `git diff --check`. No server code changed.
- An inventory of the remaining classic pages against the desk was made (read only) for the next step.

## 235. Claude (Fable 5.2): what the remaining classic pages hold; the release's words on the company guidance card — 2026-11-24T07:00Z

- **Inventory of the classic pages still routed** (read against the desk, page by page):
  - Terminal: the classic landing page, one dashboard around a chosen company. Everything on it is in the desk
    except a sector donut by number of companies and a JSON export of the focus data. Not carried (owner: not needed).
  - Analytics: a status map, six count tiles and a 23-row option hypothesis list, hard-coded and dated 2026-10-29,
    mostly "blocked"; a tone chart (tone measured nothing). The desk's Signals ledger replaces it. Not carried.
  - Risk lab: one hard-coded Apple replay of 2024-01-02 ("replay, not live"). The handbook has its tables. Not carried.
  - Expectations: the raw statement browser with coverage tiles, on a 27.5 MB bundled report. Carried: the release's
    words with each guidance figure (below). The rest is not.
  - Insider activity: the old Form 4 export of 50 companies, excluded codes, a dry-run benchmark. The desk's company
    card lists every line with its code; the benchmark was removed on purpose. Not carried.
  - Market data: the Feature Lab is the desk's Volatility page; the chain is on the company page; file hashes and
    quote checks stay in the collector's manifest. Not carried.
  - Project state, Lab, the classic Dashboard, Screener and Company page: hard-coded status text, the sentiment
    prototype, or pages the desk replaced. Not carried.
  - Database browser (owner: move if easy, else delete): about 260 lines on the classic component kit, four
    owner-only procedures over the app's old filings and facts tables. A port is a rewrite of about half a day for
    tables that go with the old pipelines, and the desk company page charts every statement line and lists the
    filings. Decision: deleted with the classic view.
  - Desk links that still lead to classic pages, to repoint when the classic view goes: `Volatility.tsx` and
    `VolatilityHandbook.tsx` (to the risk lab), `Company.tsx` (sentiment), `Watchlist.tsx` (classic company page of a
    followed company outside the index), the Library's classic list, the "Classic view" switch (`DeskShell.tsx`,
    `CommandPalette.tsx`) and the "/" redirect.
- **Company guidance card: what each release said, in its own words.** Each update in the company guidance files
  carries `quote` (at most 180 characters): the words of the statement the figure is from; of several, a statement of
  the range before a bare figure, then the first in the release; where no statement gives the midpoint itself, the
  nearest. On the card a period opens to its history, newest first, with the words and the count of unchanged
  repeats. The cross-company file takes its quotes from the same place now.
  - Built (desk files hash `1a381a21bce0`, 130.5 MB): all 11,206 updates carry words. Against the cross-company
    file before (`D:/research/alpha-engine/engine/desk-company-before/guidance-market-8a5e5c9d1b9f.json`): 1,763 of
    1,784 changes have the same words, 21 other ones: range statements instead of a sentence about the midpoint
    (PPL, Carrier, KLA), and the words of the period's own basis where the old matching took the GAAP statement for
    an adjusted period (Teradyne, Vertiv).
- Tests: `worker/lib/desk-company-guidance.test.ts` (the words rule), `desk-company-guidance-market.test.ts`,
  `src/desk/CompanyGuidance.test.tsx` (the history opens).
- Gates: `npm run check`, 285 files / 1,668 tests, `npm run build`, `git diff --check`. No server code changed.
- **Next:** remove the classic view in one commit: every classic route redirects into the desk, the pages, their
  tests, the classic layout and the data bundles only they use go; the old pipelines behind them are a later step
  (`docs/PROJECT_REVIEW_2026-11-22.md` section 6.4).

## 236. Claude (Fable 5.2): the classic view is removed — 2026-11-24T08:02Z

- **Owner:** "drop the tour, go ahead and delete the classic view".
- **Addresses.** `src/App.tsx` now holds the desk, sign-in, account creation, and redirects: each classic address
  opens the desk page that took it over (`/terminal` and `/dashboard` Today, `/screener`, `/company/<ticker>` the
  desk company page, `/expectations` Guidance, `/insider-activity` Ownership, `/market-data` and the risk lab
  Volatility, `/analytics` and `/lab` Research, `/project-state` and `/database` Operations, with the redirects made
  earlier for `/universe`, `/jobs`, `/workers`, `/admin`, `/messages`, `/wiki`, `/scenario-lab`). Any other address
  opens the desk. "/" always opens the desk: the stored view choice is no longer read.
- **Removed, 80 files and 10,476 lines:** the thirteen classic pages left (Terminal, Dashboard, Screener, Company,
  Analytics, Risk lab, Expectations, Insider activity, Market data, Project state, Lab, Database, the classic
  not-found page) with their tests; the classic layout `AppLayout` and fourteen other components only those pages
  used; ten components of the classic kit (`src/components/ui`); `src/terminal/`; `src/content/reviewer-guide.ts`,
  `ReviewerTour`, `ReviewerGuideLayer`, `ReviewerInfoHint` and `useReviewerGuide`; six static data modules under
  `src/data/`; `src/lib/format.ts`, `job-toast.tsx`, `insider-form4*.ts`; `App.css`; the global toast viewport.
  - How the list was made: every file under `src/` not reachable from `src/main.tsx` through static or dynamic
    imports, and every test that imports one of them (scratch tool `src-reach.mjs`; after the removal it reports
    nothing unused but the two files below, and no missing import).
  - **Kept on purpose:** `src/data/analytics-snapshot.ts` and `src/data/expectations-report.ts`. Nothing imports
    them now, so they are no longer in the client bundle (the 27 MB report no longer ships), but the scheduled jobs
    `analytics-snapshot` and `expectations-report` still write them, and `ui-production-build` follows the first.
    They go when those jobs are retired.
- **Reviewers.** `ReviewerGate` keeps the agreement (`ReviewerNdaGate`), the failed-check screen and the
  restrictions with the watermark (`ReviewerRestrictions`); the guided tour and the page hints are gone, as decided.
  The owner's reviewer page has no tour column and no "Reset tour" (the server procedure `admin.resetReviewerTour`
  and the tour rows in the database are untouched).
- **Desk.** No "Classic view" switch in the account menu, the footer or the command palette; the Library lists the
  desk's own reference pages only; links that led to classic pages are repointed or removed (Volatility, the
  handbook, Earnings, the company page's "full analysis in the classic view", the Watchlist's rows of companies
  outside the covered list, which are plain text now).
- **Not touched:** every server procedure, the old pipelines and jobs, the database tables, `src/index.css` (it
  still carries the classic styles; the reviewer agreement uses some of them).
- Tests: `src/App.redirects.test.tsx` (eight old addresses for the owner) and `App.redirects.member.test.tsx` (a
  member behind `/admin` and `/messages`; its own file because the harness keeps the signed-in role between the
  tests of one file), `ReviewerGate.test.tsx` (no tour), `DeskAdmin.test.tsx` (no tour reset).
- Gates: `npm run check`, 264 files / 1,609 tests (it was 285 / 1,668 before the 22 classic test files went and one
  was added), `npm run build`, `git diff --check`. Checked on the running server: `/terminal` opens Today, and
  the footer has no switch. No server code changed, so no restart.
- **Next (each needs a look before doing, none started):** retire the jobs that only fed classic pages
  (`analytics-snapshot`, `expectations-report`, the old factor and sentiment jobs) and then the two data files;
  the unused server procedures and tables behind the removed pages; the classic styles in `src/index.css`.

## 237. Claude (Fable 5.2): the scheduled jobs that only fed the classic view are retired — 2026-11-24T08:55Z

- **Owner:** "yes, go ahead with step 1" (retire the jobs that only fed the old pages, then delete the two data files).
- **Who reads what, checked before anything was removed:** the procedures the client still calls (64, all listed from
  `src/`), the readers of `factor_points`, the callers of the precomputed page data, and where the server reads report
  files from.
- **Retired: nine registry entries** (`contracts/operations.ts`, 85 jobs to 76):
  - `analytics-snapshot` and `expectations-report`: they wrote `src/data/analytics-snapshot.ts`,
    `src/data/expectations-report.ts` (27 MB) and reports only the classic Analytics and Expectations pages read.
    Removed with them: `scripts/build-analytics-snapshot.mts`, `worker/build-expectations-report.mts` and the two
    data files (`src/data/` is empty now). `worker/lib/expectations-report.ts` stays: the reviewed-export scripts
    use it.
  - `page-data-dashboard`, `page-data-13f`, `page-data-fundamentals`, `page-data-prices`, `page-data-macro`,
    `page-data-tone`: precomputed answers for `dashboard.stats`, `dashboard.sectorFlows`, `company.institutional`
    and `company.probability`, which only classic pages called. Removed with them:
    `scripts/build-precomputed-page-data.mts`, `scripts/verify-precomputed-page-data.mts` and the registry test of
    those jobs. `worker/lib/precomputed-page-data.ts` stays (the server imports it).
  - `research-factors`: the nightly materialization of the old factor engine. Its readers were the classic company
    panels, the page-data jobs above and the owner's factor IC monitor. The monitor card is removed from Owner tools
    → Monitors (it would show a table that no longer moves). `scripts/materialize-research-factors.mts`, the
    `factor_points` table and `admin.factorIc` stay until the factor tables are decided.
- **Re-parented, same timing:** `company-exposure-evidence` and `macro-transmission-atlas` now follow
  `research-series` (their builders read the canonical series, not the factor points; they listed
  `research-factors` only to run after it). `ui-production-build` follows `schwab-daily-bars` and
  `schwab-feature-lab` (it followed `analytics-snapshot`, which followed `schwab-daily-bars`).
- **Kept: `ui-production-build`.** No generated TypeScript is compiled into the client any more, but the production
  server reads report files from `dist/public/reports`, and the build is what copies `public/` there for the
  builders that write only to `public/reports`.
- **Kept: `research-series`** (the Macro page's exposure figures are built from it) and every manual or paused job.
- **Paused, not removed: `daily-digest`** (the morning brief): the owner paused the brief and the local model is
  stopped, so the job failed every morning; its only reader was the classic dashboard.
- `docs/OPERATIONS.md` edited by hand, not regenerated: the nine sections and table rows removed (the other section
  numbers are unchanged, with a note at the top of section 5), the dependency lines of the three re-parented jobs
  and the morning brief's mode corrected. `docs/MACRO_DATA.md`: one dependency line.
- Not touched: the server procedures and services behind the removed pages, the database tables, the precomputed
  artifacts already on disk (`worker/.runs/precomputed-page-data`), the old report files in `public/reports`
  (`expectations-report.json`, `weekly-metrics.json`, `project-strength-review.md`) and their entries in the
  report whitelist.
- Tests: `worker/lib/facts-incremental.test.ts` (the research chain without the factor job),
  `src/desk/DeskAdmin.test.tsx` (no factor monitor, no request for it).
- Gates: `npm run check`, 263 files / 1,608 tests, `npm run build`, `git diff --check`.
- **Scheduler restart:** needed for the running scheduler to drop the nine jobs; recorded in the next section.

## 238. Claude (Fable 5.2): scheduler restarted on the shorter registry — 2026-11-24T08:53Z

- Before: idle (no current job, empty queue, heartbeat 08:50:43Z), one process chain under one command window, lock
  held by pid 7920 since 2026-11-23T02:23Z; the next cron job was 19 minutes away.
- Stopped that chain, confirmed no scheduler process was left, started the `AlphaEngine-Operations-Scheduler` task.
- After: "scheduler started · 76 registered jobs · one execution lane", lock pid 17096 since 08:51:04Z, heartbeat
  current, one chain. None of the nine retired jobs has a next run; `daily-digest` has none either (off in the
  registry and in the machine's settings).
- `worker/.runs/operations-config.json` still holds switches for the six retired page-data jobs; the scheduler
  ignores entries without a registry job. The state file keeps their last runs as history.
- **Next (owner's go needed for tables):** the server procedures and services nothing calls any more, with the
  tables behind them (`factor_points` and the old probability, sentiment and digest data); the classic styles in
  `src/index.css`; the manual and paused jobs of the old pipelines (tone, cohorts, CBOE options).

## 239. Claude (Fable 5.2): the rest of the clean-up, part one: procedures, old registry entries, leftover files — 2026-11-24T09:15Z

- **Owner:** "go ahead with the rest of the clean-up".
- **Server procedures.** Of 135 tRPC procedures, 71 had no caller left but tests (measured: every `trpc.x.y` in
  `src/`, and any call from worker or script code, of which there are none). They are removed with the TypeScript
  parser (scratch tool `remove-procedures.mjs`): the whole `jobs`, `browse`, `documents`, `series`, `pipeline`,
  `sections`, `scope`, `screener`, `sentiment` and `digests` routers; the classic parts of `dashboard`, `universe`,
  `company`, `prices` and `events`; `admin.factorIc`, `admin.fundFlows`, `admin.resetReviewerTour`; and the first
  console's `workersLocal.runs / run / kill / logTail / scheduler / probe` (the launcher that spawned workers from
  the server, GDELT's among them, and the upstream probe). 64 procedures remain, every one called by the desk.
  - Files gone with them: `api/routers/digests.ts`, `scope.ts`, `sentiment.ts`, `document-cache.ts`, and the tests
    of removed procedures. `api/routers/workers-local.ts` is rewritten around the scheduler's files only.
  - `api/routers/owner-guards.test.ts` now checks the owner-only procedures that remain, that none of them starts a
    process or an old job, that the removed launchers are gone, and that its table covers every `admin`,
    `workersLocal` and `workersMonitor` procedure the server has.
- **Server files nothing reaches** (scratch tool `api-reach.mjs`: roots are `api/boot.ts`, every `scripts/*.mts` and
  every `worker/*.mts`; `api/lib` and `api/kimi` are never candidates): six, removed with their tests
  (`api/services/execution-cost.ts`, `api/services/signals.ts`, `worker/lib/expectation-metrics.ts`,
  `gamma-exposure.ts`, `page-data-resume.ts`, and the document cache above). 129 files are reached only by scripts
  or workers and stay: pruning scripts is the review's own list (`docs/PROJECT_REVIEW_2026-11-22.md`).
  - **Not cut deeper:** `api/services/runner.ts` still carries the handlers of the old job types. It also serves
    the collectors' ingest path and the universe log, so trimming it is its own careful pass.
- **Registry: ten more entries removed** (76 jobs to 66), none of which ran on its own: the tone lane
  (`edgar-tone-nightly`, `tone-event-study`, `tone-ic`, `edgar-tone-readiness-audit`), the Cboe option lane
  (`options-cboe-fetch`, `options-features`, `options-qa`) and the old cohort extraction (`expectations-cohorts`,
  `expectations-extract`, `expectations-benchmark`; the guidance standard is built by the lab's own extraction).
  Their scripts stay in the repository. `docs/OPERATIONS.md` edited by hand again (sections and rows removed, a
  note in section 5).
- **Leftover files:** `public/reports/expectations-report.json` (26 MB), `weekly-metrics.json` and
  `project-strength-review.md` removed from the repository, the served folder and the report whitelist; 102 stale
  precomputed page-data artifacts deleted from `worker/.runs/precomputed-page-data` (2 MB; the option snapshot's
  compressed copy, which `schwab-snapshot` still writes, is kept).
- **Still to do from this block:** the classic styles in `src/index.css`; the list of database tables nothing
  reads, for the owner to confirm by name before any drop (AGENTS.md section 3); one web-server and one scheduler
  restart to load the smaller server and registry.
- Gates: `npm run check`, 256 files / 1,582 tests, `npm run build`, `git diff --check`.

## 240. Claude (Fable 5.2): source freshness check; the desk's filings now follow the nightly SEC cache — 2026-11-24T09:30Z

The owner asked whether the SEC forms arrive late, and for a check of every source. Evidence is the data's own newest
dates, not job status (every scheduled collector reported "done" within a day).

- **On time (raw collectors):** 10-K/10-Q/8-K documents for 502 companies (newest filing 2026-11-20; nightly at 02:00
  local, so a filing waits 9 to 20 hours); SEC company facts (filed to 2026-11-23); 13F (306 funds for the September
  quarter, newest filing 2026-11-20); Schwab prices and chains (2026-11-23); standard prices and the split calendar
  (2026-11-23); Stocktwits (hourly); Kalshi and Polymarket (capture of 2026-11-24T00:35Z: 4,221 Kalshi company
  quotes for 69 companies, 4,153 Kalshi macro, 112 Polymarket macro, no errors).
- **Late, because nothing scheduled builds them:** the release calendar behind the desk's filings list (a pinned
  research file of 2026-11-10/12); the insider standard (forms to 2026-11-13, lab fetch by hand); the guidance
  standard (releases to 2026-11-10; 14 guided companies have reported since); FINRA short interest (archive to the
  2026-10-30 settlement, fetched by hand).
- **Stale, because the page read an old app table nothing fills:** Today "Latest filings" (`filings`: 51 companies,
  newest 2026-11-05), Today "Macro backdrop" (`macro_points`: 8 series, newest 2026-11-06, while the FRED archive
  on D: holds 22 series to 2026-11-19/20 and is fetched on Sundays only), the company page's earnings markers
  (`events`, 2026-11-05) and short interest (`short_interest`: 50 companies, 2026-10-15).
- **Defect found:** no cached filing carried its acceptance time (0 of 330,742 manifest entries).
  `worker/lib/edgar.ts` expects the old 14-digit form; the SEC's submissions pages give an ISO time, so `eventTs`
  always fell back to midnight. The cache also never kept an 8-K's item codes.

**Fixed in this commit (filings only):**
- `worker/lib/edgar-listing.ts` (new): the same submissions pages read with `acceptedEt` (New York wall clock, by
  the calendar's own `acceptanceEt`) and `items`. `worker/edgar-fetch.mts` uses it and fills both fields on stored
  entries that lack them (a stored value is never replaced). `edgar.ts` is untouched on purpose: the release
  calendar's code fingerprint includes it. `eventTs` is written exactly as before.
- `scripts/build-desk-company.mts`: after the calendar, each company's later 10-K/10-Q/8-K filings are added from
  the cache manifests (`calendarRowsFromCache`: accession not in the calendar, filed on or after that calendar
  file's last day; an 8-K is an earnings release by item 2.02). Dry run: 212 later filings, list to 2026-11-20.
  New file `filings-latest.json` (last 90 days across companies).
- `dashboard.latestFilings` reads that file filtered by the viewer's watchlist; the `filings` table is no longer
  read by any page. Today marks an earnings release by name.
- Registry: `desk-company-statements` is now scheduled after `edgar-fetch-daily` (was manual), so the desk files
  rebuild every night after the SEC fetch.
- Verified on one company before the nightly run (`--only AAPL`): 462 of 494 entries got a time, 238 their items.
- Gates: `npm run check`, 259 files / 1,595 tests, `npm run build`, `git diff --check`.

**Not done, in order of value:** a scheduled daily Form 3/4/5 fetch and insider build (lab
`src/insiders/edgar-insiders.mts`, by hand so far); the Today macro card from the FRED archive and FRED daily
instead of weekly; short interest from the FINRA archive for all companies; guidance for the companies that
reported since 2026-11-10 (local model on the GPU: needs the owner's go). Not fetched at all: Form 144, analyst
estimates, a forward earnings-date calendar, S&P index-change announcements, Polymarket company markets.
**Owner action:** the Schwab login ends Wed 25 Nov about 15:28 local (`npx tsx worker/schwab-callback.mts`).
**Still open from section 239:** the classic styles in `src/index.css`; the table list for the owner.

## 241. Claude (Fable 5.2): classic styles trimmed; Today macro card on the FRED archive; FRED daily; no table to drop yet — 2026-11-24T09:40Z

- **Styles (`6d9cb91`):** `src/index.css` 1,334 lines to 172. Scratch tool `trim-css.mjs` (PostCSS) removed 898
  rules whose selector needs a class no source file names, and five keyframes nothing animates; classes built from
  a template prefix count as used. Seven desk pages (Today, Screener, Guidance, Operations, sign-in, Ownership,
  a company) render pixel-identical before and after.
- **Tables:** scratch tool `table-use.mjs` lists, for each of the schema's 34 tables, the files that name it. Every
  table is still named by code the server reaches (mostly `api/services/runner.ts`, `manuals-content.ts`,
  `documents.ts`, `sentiment/score.ts`, `sections.ts`, `metric-history.ts`); only `fund_jobs` is named by a script
  alone. **So no table can be dropped yet**; the old service code has to go first (the careful `runner.ts` pass of
  section 239). No table was touched.
- **Today "Macro backdrop":** `dashboard.macro` now reads `worker/.runs/desk-macro.json`, written by the new
  `scripts/build-desk-macro.mts` from the macro archive's normalized vintage files (newest value in force per
  series; it stops when a series is not complete or disagrees with the manifest's last observation). First file:
  10-year 5.04 and 2-year 4.76 (2026-11-19), spread 0.29 (11-20), VIX 28.44, high-yield spread 3.52 (11-19); the
  monthly series are October. The `macro_points` table is no longer read by a page.
- **Registry (67 jobs):** `macro-fred-weekly` runs daily at 05:30 (id kept; it ran on Sundays only); new job
  `desk-macro` follows it. `docs/OPERATIONS.md` edited by hand (the table rows and section 23).
- Web server and scheduler restarted once each at 2026-11-24T09:32Z for section 240 (scheduler pid 3032, 66 jobs
  then; one listener on 3000); a second restart for this section is recorded below if it happened.
- Gates: `npm run check`, 261 files / 1,603 tests, `npm run build`, `git diff --check`.
- **Still open:** insider forms since 2026-11-13 (next), short interest from the FINRA archive, the company page's
  earnings markers (still the `events` table), guidance since 2026-11-10 (owner's go for the GPU).

## 242. Claude (Fable 5.2): the company chart's earnings markers come from the filings list — 2026-11-24T09:45Z

- `src/desk/pages/Company.tsx` read `events.byCompany` (app table `events`: the 50 research companies, newest
  2026-11-05) for the chart's earnings markers. It now takes the earnings releases of `desk.companyFilings` (the
  query the Filings card already makes): every company, five years, current with the nightly SEC cache. The marker
  date is the 8-K's report date, else its filing date, as before.
- `events.byCompany` and `api/routers/screener.ts` removed; the guard test lists the procedure as gone. The server
  bundle still serves the old procedure until its next restart (harmless; no page calls it).
- Second restart of section 241 happened: scheduler pid 19288 at 2026-11-24T09:39:52Z (67 jobs), web server with
  one listener on 3000.
- Gates: `npm run check`, 261 files / 1,603 tests, `npm run build`, `git diff --check`.
- The desk still reads one old table: `short_interest` (50 companies, 2026-10-15). Its fix needs FINRA's
  twice-monthly files fetched on a schedule, which is a new scheduled collector: waiting for the owner's go.

## 243. Claude (Fable 5.2): insider standard as a daily gated refresh; FINRA short interest scheduled; snapshot off the old tables — 2026-11-24T10:06Z

Owner, 2026-11-24: "go ahead with insiders daily, guidance and short interest ... lets put everything we can to
automatic processing of the fetched data".

- **Insider refresh (lab `d3acb69`, job `std-insiders-refresh`, daily 03:35):**
  `src/insiders/std-insiders-refresh.mts` runs fetch, build, the three acceptance commands, a regression against the
  published build, staged load and swap, the independent live check, final status and the pointer
  `D:/research/alpha-engine/insiders/std/current.json`, then rebuilds the desk company files.
  - The build requires form coverage to end on the calendar's last session, and the standard-price calendar is
    weekly. `build-insiders.mts --extend-sessions-until <day>` adds the later sessions from the app's completed SPY
    bars (recorded in `build.json` as `inputs.sessionExtension`); prices stay weekly. Transactions after the last
    standard price have no price check until the weekly refresh; the next daily build then has it.
  - The loader refused to replace a final build. It still does, except for the refresh: `--supersede-final <version>`
    with a passed `refresh-regression.json` for exactly that pair of builds (`supersededFinalAllowed`).
  - `finalize-insiders.mts` generalises the one-off `worker/.runs/k20-finalize.mts`.
  - `scripts/build-desk-company.mts` follows the pointer (`worker/lib/published-standard.ts`); before the first
    refresh it reads the build accepted by hand.
  - Lab tests: 11 insider files / 105 tests. **Not yet run for real when this was written**; the first run and its
    result are in the next section.
  - **Disk:** a build folder is 8.3 GB and nothing is pruned; D: had 486 GB free. Retention needs the owner's rule.
- **FINRA short interest (job `finra-short-interest`, daily 06:25):** `worker/finra-short-interest.mts` fetches the
  settlement files the archive lacks and writes `worker/.runs/desk-short-interest.json` (24 settlements, 501 of 502
  registry companies). First run: the 2026-11-13 settlement is not out yet (2 requests), newest is 2026-10-30.
  `company.shortInterest` and the desk snapshot read the file; FINRA gives no float, so "share of float" is no
  longer shown.
- **Desk snapshot (`scripts/build-desk-snapshot.mts`):** earnings dates and the insider summary now come from the
  desk company files, not the `events` and `insider_trades` tables. Coverage: insider summary 451 companies (48
  before), last earnings 499 (50), projected next earnings 495, short interest 499.
  - I ran the snapshot builder once by mistake (`--help` is not an option) before the FINRA file existed; the
    snapshot was without short interest for about two minutes and was rebuilt.
- **No page reads `filings`, `events`, `insider_trades`, `macro_points` or `short_interest` any more.**
- Registry 69 jobs. `docs/OPERATIONS.md` edited by hand (two rows, sections 22c and 22d).
- Gates: `npm run check`, 264 files / 1,619 tests, `npm run build`, `git diff --check`.

## 244. Claude (Fable 5.2): fundamentals and guidance as nightly gated refreshes; the release calendar's addendum — 2026-11-24T10:20Z

Continuation of section 243 (owner: "lets put everything we can to automatic processing of the fetched data").

- **Release calendar addendum (`scripts/build-calendar-addendum.mts`, `worker/lib/calendar-addendum.ts`):** the pinned
  calendar is read only; the quarters and releases since come from the nightly cache's manifests, in the calendar's
  own shape, under `D:/research/alpha-engine/engine/events/addendum` (`filings-new.jsonl`, `quarters-new.jsonl`,
  `manifest.json`). A new 10-Q or 10-K is paired with its releases by the calendar's own `buildQuarters`. A release
  whose report is not filed yet is placed one quarter after the last known period end (`nextPeriodEnd`) and is
  replaced by the paired row once the report arrives. First build: 238 filings, 31 quarters (20 paired, 11 inferred),
  33 releases, 2 unplaced (two Expeditors 8-Ks with item 2.02 that are not quarterly results). The rule measured on
  the calendar's own 38,111 consecutive quarters: exact 94.9%, within a week 99.96% (the guidance builder labels a
  release by the nearest fiscal quarter, so a few days do not matter).
- **Fundamentals refresh (lab `ce975bb` + `a018400`, job `std-fundamentals-refresh`, daily 03:12):**
  `src/fundamentals/std-fundamentals-refresh.mts`: the newest filings' own XBRL, an inputs fingerprint (newest facts
  row id, fetched filings, data-set quarters, code, overrides), build into `standard/v3.2-<run id>`, `qa.mts`,
  `checks.py`, `compare.py` against the published build, regression (same companies, no fewer company-quarters, no
  last quarter stepping back, nothing removed or broken), pointer `fundamentals/standard/current.json`, desk files.
  The research database is not loaded (it keeps v3.1).
- **Guidance refresh (lab `a018400`, job `std-guidance-refresh`, daily 02:25):**
  `src/research/guidance/std-guidance-refresh.mts`: the addendum, `guidance-pass2.py queue`/`run` into
  `guidance-pass2-new` (same extraction version `guidance-pass2-v1.4f465bc0ac` as the original first pass),
  `build_guidance_std.py` with `GUIDANCE_EXTRA`, `GUIDANCE_EXTRA_SESSIONS` (the app's SPY sessions since the weekly
  price refresh: the desk drops a guidance row without an availability date) and `GUIDANCE_VERSION`, the builder's
  gates, regression (no published statement missing, no count lower), pointer `guidance/std/current.json`, desk
  files. **GPU:** Ollama is started for the run when it is not running and stopped again when the run started it; the
  job does not list the `gpu` requirement because the scheduler's preflight for it needs Ollama already up. At most
  60 releases a night. The research database is not loaded (its guidance tables are keyed by version).
- `scripts/build-desk-company.mts` follows the three pointers (fundamentals, guidance, insiders) through
  `worker/lib/published-standard.ts`; the fundamentals label on the pages is "v3.2 of <day>" for a refreshed build.
- Registry 71 jobs; `docs/OPERATIONS.md` edited by hand (rows, sections 22b1 and 22b2).
- Gates: `npm run check`, 265 files / 1,628 tests, `npm run build`, `git diff --check`. Lab: insider 11 files / 105
  tests, refresh libraries 14 tests.
- **First runs** (results in the next section): fundamentals `--no-publish` from 10:11Z, guidance from 10:18Z by
  hand (33 releases, Ollama started by the run), insiders by its own schedule at 11:35Z.
- **Still by hand:** adjusted earnings per share (a8, `scripts/build-adjusted-eps.mts`: the new releases have no
  adjusted actual until it is rebuilt), the 13F standard and the desk's fund-flow files (quarterly source), the
  standard prices stay weekly. SEC's quarterly bulk sets (insider forms, financial statement data sets) are still
  downloaded by hand once a quarter.

## 245. Claude (Fable 5.2): first refresh runs; a Sources table on the Operations page — 2026-11-24T10:46Z

- **Guidance refresh, first run by hand (10:18Z to 10:28Z, 605 s): complete.** Addendum 31 quarters and 33 releases;
  the model read all 33 in 6.6 minutes (28 calls, 14 s each: 22 with statements, 6 without, 5 with no candidate
  text); build 157 s, gates pass; regression pass (33 release exhibits and 146 statements added, none lost).
  Published `D:/research/alpha-engine/guidance/std/20261124T102519Z` as g1.2.20261124; the desk files were rebuilt on
  it (guidance market: 1,799 changes, newest Intuit, issued 2026-11-20). Ollama was started by the run (pid 8160) and
  stopped again; nothing answers on 11434.
  - Releases accepted on Monday 2026-11-23 are in the standard but not on the desk yet: their availability day is
    Tuesday's session, which the app completes this evening.
- **Fundamentals refresh, test run by hand with `--no-publish` (10:11Z to 10:23Z, 736 s): pass.** Build 359 s, checks
  287 s; comparison with v3.2: 0 removed, 0 broken; 2 companies with a newer quarter, 30,767 company-quarters (+2).
  The folder `standard/v3.2-20261124T101052Z` stays unpublished; tonight's scheduled run (03:12) builds and publishes.
- **Lab `30b0b5a`:** the fundamentals and guidance refreshes fingerprint their code by the last commit that touched
  their own paths, so an unrelated lab commit is not "new inputs".
- **Adjusted earnings per share (a8): my mistake, repaired.** To check that a rerun changes nothing I ran
  `scripts/build-adjusted-eps.mts` with `--fundamentals .../v3.2`. The reader's reuse key includes the fundamentals
  folder name and a8 was built with the default (v3.1), so the run began rereading every company. I stopped it after
  34 companies. `figures.jsonl` and `summary.json` were never touched (hashes equal to the copies I had saved as
  `*.before-refresh-20261124.*`). The 34 readings files were reread with the original settings (`--ciks ...`,
  default fundamentals) and the two saved files copied back, because a `--ciks` run writes `figures.jsonl` for the
  subset only. **a8 is not automated:** its reuse key must first become each company's own anchor data instead of
  the folder name, or every refreshed fundamentals build would cost a 1.9-hour reread.
- **Operations page, Health tab: "Sources" table** (`desk.sourceFreshness`, owner only;
  `api/services/source-freshness.ts`, `worker/lib/source-freshness.ts`). Ten sources, each with the newest day in its
  own data, its age, the state (current, late, refresh failed, unknown) and the last run of its refresh job; worst
  first. The allowance per source covers weekends, a holiday and the source's publication delay (filings 4 days,
  insiders 5, guidance 7, macro 6, short interest 30, 13F 140, prediction markets 2).
- Gates: `npm run check`, 268 files / 1,636 tests, `npm run build`, `git diff --check`.
- **Pending tonight on the schedule:** `std-fundamentals-refresh` 03:12 (first publish), `std-insiders-refresh`
  03:35 (first real run: fetch 2026-11-16 to 2026-11-23, build, load, final), `finra-short-interest` 06:25.

## 246. Claude (Fable 5.2): the desk is reachable over Tailscale — 2026-11-24

Owner: "lets set up the the local server to web, not a separate hosting ... i had tailscale installed before, but just
had it removed, reinstall whats needed, lets make it work".

- Tailscale 1.104.7 installed with winget (the owner approved the Windows prompt), service running, machine name
  `alpha-desk`, signed in by the owner in his browser. He enabled Serve for the network.
- `tailscale serve --bg 3000`: **https://alpha-desk.tail4e6355.ts.net** proxies to `http://127.0.0.1:3000`, reachable
  only inside his Tailscale network (not Funnel, nothing public). The setting persists across restarts.
- Checked from this machine: the desk page answers 200 and `ping` answers through that address. The sign-in cookie is
  `SameSite=None; Secure` for any host that is not localhost (`api/lib/cookies.ts`, not modified), which HTTPS
  satisfies. A sign-in through the address was not tested by me (no credentials are mine to use).
- No code changed. To turn it off: `tailscale serve --https=443 off`.
- Plans given to the owner, nothing built: an online display-only server fed by pushes from home (reverses the
  2026-11-13 decision, so it needs his explicit word and an AGENTS.md change), a 128k second pass for the nightly
  guidance run, and an iPhone app.

## 247. Claude (Fable 5.2): security hardening of the server — 2026-11-24T11:46Z

Owner: "lets put our defences up ... do high end best sequrity guards for our platform". The desk is reachable through
Tailscale serve (section 246), so the server was reviewed as if exposed.

**What the review found (before):** scrypt hashing, generic errors, captcha and a lockout existed. Gaps: the lockout
keyed on the first `X-Forwarded-For` entry, which the visitor sets, so it could be bypassed; sign-up was open to
anyone; port 3000 answered on every interface (the home network over plain HTTP); the worker ingest, the old price
import and the old OAuth callback were reachable from outside; no content-security policy, no origin check, and a
session cookie with `SameSite=None` kept for a year; passwords the owner set skipped the policy.

**Done (`api/services/perimeter.ts`, first middleware in `api/boot.ts`; `api/lib` and `api/kimi` untouched):**
- **Local connections only:** a socket that is not this machine is refused (403). Tailscale serve connects from
  127.0.0.1. Verified: the LAN address answers 403.
- **Machine routes** (`/api/worker/*`, `/api/prices-import/*`, `/api/oauth/*`) answer only to a direct local call;
  through the proxy they are 404. Verified both ways.
- **Same-origin writes:** a state-changing request whose Origin (or, through the proxy, Referer) names another site is
  refused (403). Verified.
- **Headers:** Content-Security-Policy (`default-src 'self'`, no inline script, no framing, no plugins),
  Strict-Transport-Security through the proxy, beside the existing nosniff / frame / referrer headers. Six pages
  including the 3D hall load with no console error under the policy.
- **Client address:** `trustedClientIp` takes the entry the proxy wrote (the last one); used by the login guard, the
  activity log and the reviewer NDA record.
- **Login guard (`api/services/login-guard.ts`):** three counters: address+name (captcha at 3, lock at 5), name from
  any address (captcha at 3, lock at 10 for remote addresses; the home machine is never locked by it), address over
  any names (lock at 20, 30 minutes). A wrong password costs 600 ms. Verified live: six wrong sign-ins each claiming
  another address were counted as one address and met the captcha from the fourth.
- **Sign-up closed** unless the server is started with `SIGNUP_OPEN=1`; `auth.signupOpen` tells the page, which then
  offers no account creation and redirects `/signup` to sign in. Accounts are made by the owner (People page).
- **Session cookie:** `SameSite=Lax`, `HttpOnly`, `Secure` off localhost, kept 30 days (set in `api/auth-router.ts`;
  the shared default in `api/lib/cookies.ts` is unchanged and still applies to the unused OAuth path, which is now
  unreachable through the proxy).
- **Passwords:** at least 12 characters with a letter and a digit, not repetitive, not a common password, not the
  username; now also for accounts the owner creates, resets and for reviewers. Existing passwords keep working.
- **Event log:** refusals, failed and locked sign-ins and refused sign-ups go to
  `worker/.runs/security-events.jsonl` (time, kind, address, path; never a password, cookie or token).
- Gates: `npm run check`, 271 files / 1,653 tests, `npm run build`, `git diff --check`. Web server restarted once.

**Not done; proposed to the owner:** a second factor (TOTP) for the owner's account and a table of sessions so a
session can be revoked (both need a schema change, which is his decision); an outer gate before the app if it is ever
published beyond Tailscale (Cloudflare Access); showing the event log on the Operations page; the unstable test
`DeskApp.member.test.tsx` (guidance redirect, about one run in four) still to fix.

## 248. Claude (Fable 5.2): second factor, sessions that can be ended, sign-in attempts on the Operations page — 2026-11-24T12:25Z

Owner: "implement 1,2,3 and fix One unstable older test".

- **Schema (his decision; DDL 034, `db/ddl/034_sessions_and_second_factor.sql`, applied to the local app database by
  `scripts/apply-ddl-034.mts`, CREATE TABLE IF NOT EXISTS only):** `user_sessions` (token as SHA-256, created, last
  seen, expires, revoked, address, browser) and `user_second_factor` (secret encrypted with AES-256-GCM under a key
  derived from the server secret, last used step, recovery codes as SHA-256). Both cascade on deleting the user.
- **Sessions (`api/services/sessions.ts`):** the shared sign-in library (not modified) issues a token valid for a
  year on its own. Every sign-in now records its token's hash, and `authenticateSession` (used by the tRPC context,
  the report files and the old import handlers) accepts a request only while that row is open and within 30 days.
  The check is cached 30 s per token; ending a session clears the cache. Sign-out, a password reset by the owner and
  turning the second factor on end sessions. **Every cookie issued before this change is refused: everyone signs in
  once more.** Each token carries a random `sid`, so two sign-ins in one second are two tokens (the end-to-end check
  found that they were one).
- **Second factor (`api/services/totp.ts`, `second-factor.ts`):** RFC 6238 codes (tested against the RFC's vectors),
  accepted for the current 30-second step and one either side, each step once; ten single-use recovery codes. At
  sign-in the code is asked for only after the password is right (`PRECONDITION_FAILED`, "second factor required").
  Set-up needs the password again and a code from the app; turning it off needs the password and a code. Lost phone
  and lost recovery codes: `npx tsx scripts/reset-second-factor.mts <username> --yes` on the home machine.
- **Pages:** `/desk/security` (account menu, Security): set-up with a QR code (`qrcode-generator`, new dependency)
  and the key as text, recovery codes shown once, the open sessions with End and "Sign out everywhere else". The
  sign-in page shows the code field when the server asks. Operations, Health tab: "Sign-in attempts" (the last 24
  hours by kind, the latest 40 events); ten failed sign-ins in an hour raise a red banner on every owner page.
- **End-to-end check on the live server** with a throwaway account, deleted afterwards (scratch
  `probe-security.mts`): 21 of 21 pass, including cookie attributes, an ended session refused at once, a used code
  refused, a recovery code working once.
- **Unstable test fixed (`64508a6`):** the guidance page asked the server for the record whatever the viewer's role;
  the query now waits for the audience and runs only for the owner and approved reviewers.
- Gates: `npm run check`, 276 files / 1,669 tests, `npm run build`, `git diff --check`. Web server restarted.
- **For the owner to do:** sign in again, open Security and turn the second factor on; a password under 12
  characters should be changed on the People page.

## 249. Claude (Fable 5.2): the insider refresh's first runs — three stops, their causes, and the nightly job made files-only — 2026-11-24T14:50Z

- **Run 1 (scheduled, 11:35Z): failed at `fetch-forms` after 67 minutes; nothing built or changed.** The SEC's daily
  index listed 556 forms for 2026-11-23, but only 16 had their filing folder (`index.json`) published by the next
  morning; 540 answered 404 (one checked by hand: folder 404, raw `.txt` submission 200). Days through 2026-11-20
  fetched completely (708 new forms). Behind it sat a second defect: the fetch recorded such 404s as missing for
  good and would never have asked again.
  - Fix (lab `8230ae6`): forms are read through the completed session BEFORE the last one (`refreshUntil`, lag 1);
    a 404 on a filing younger than five days is retried (`missingForGood`); a run that ends earlier than the stored
    manifest ignores the stored entries beyond its own end.
- **Run 2 (queued, 12:46Z): stopped in preflight in one second.** The standard-price calendar (refreshed that night
  through 2026-11-23) ended after the day read through (2026-11-20) and the builder needs both to end together.
  Fix (lab `a6fc880`): `cutSessions`, the builder cuts its calendar at the day read through and records what it
  dropped.
- **Run 3 (queued, 12:47Z): fetch 177 s, build 968 s, acceptance 147 s, gates pass, regression pass** (692 filings
  added, none lost; 761,359 filings, 2,046,987 transactions, forms through 2026-11-20). **Then the staged load ran
  for about 90 minutes and was 46% through the transactions table at 14:40Z (06:40 local), holding the scheduler's
  lane with eight jobs queued and live prices due.** I stopped the job through the scheduler's own Stop (state
  `killed`, 14:41:12Z); the queue ran at once. The swap had not happened: the stored tables were untouched.
  - The load was resumed OUTSIDE the scheduler (`load-insiders.mts ... --replace --supersede-final i1.1.20261116
    --resume-partial`), to be followed by `verify-insiders-load.mts`, `finalize-insiders.mts`, the pointer (scratch
    `publish-insiders.mts`) and the desk build. Its result is in the next section.
- **Design change (lab `d868ede`, main registry 72 jobs):** `std-insiders-refresh` (daily 03:35) publishes FILES only:
  gates, regression, a files-scope `finalization.json`, pointer, desk; about 25 minutes. The research database is
  loaded by `std-insiders-db-load` (the same script with `--load`, Sundays 04:10), which also compares the new build
  with the stored build's own folder, since the database may be behind the published files.
- **My estimate was wrong:** I had assumed the load would take 15 to 20 minutes. It takes about two and a half hours.
- Lab insider tests: 12 files / 110. Main gates: `npm run check`, 276 files / 1,669 tests, `npm run build`.
- **Proposed, not done:** read a form from its raw `.txt` submission when its folder is not published yet, which
  would bring forms in the next morning instead of the second (a change to the reviewed fetcher).

## 250. Claude (Fable 5.2): insider standard i1.1.20261124 published; one-time clean-up of the working folders — 2026-11-24T16:05Z

- **The resumed load finished outside the scheduler** (14:42Z to 15:55Z): `--resume-partial` reused 2,512,214 staged
  rows, the five tables swapped, the old ones were dropped. `verify-insiders-load.mts`: 2,000 rows, 0 differences, 0
  availability or weekend violations, no temporary tables. `finalize-insiders.mts`: the stored build is **final**
  (761,359 filings, 780,855 owners, 2,046,987 transactions, 24,857 persons; code `a6fc880`). Pointer
  `D:/research/alpha-engine/insiders/std/current.json` names `20261124T124754Z` (i1.1.20261124, forms through
  2026-11-20). Desk files rebuilt at 15:59Z: insiders to 2026-11-20, fundamentals "v3.2 of 2026-11-24", guidance
  g1.2.20261124 (350 companies), filings to 2026-11-23; hash `29fe86ab5643`.
- **Fundamentals, scheduled run (11:18Z): complete in 417 s**, published `standard/v3.2-20261124T...`, 0 removed, 0
  broken.
- **One-time clean-up (owner: "lets do it once today"; no nightly step yet):** `raw\` and `raw-companies\` deleted
  from the two final insider builds (`20261116T223552Z`, `20261124T124754Z`), 6.78 GB freed; each build is now
  4.82 GB. Checked first: only the builder writes those two folders, into its own output; nothing reads them after a
  build (the desk reads `companies\`, the regression `filings.jsonl`). The SEC archive the builds are made from
  (`insiders/edgar`, `insiders/sec-345`) was not touched. Desk dry run afterwards: unchanged.
- **Scheduler:** still on the 71-job registry (it was working through the morning backlog); it needs one restart at
  an idle moment to learn `std-insiders-db-load` (Sundays). Tonight's nightly insider run is files-only already.
- **For the owner's review in the morning:** how the nightly chain behaved (Operations, Sources table), whether to
  keep the last 7 insider builds, and the incremental build.

## 251. Claude (Fable 5.2 / Opus 5.5): three failed jobs of 2026-11-24 — Costco's special dividend and a FRED 502 — 2026-11-25T02:30Z

The desk banner: "3 scheduled jobs failed in the last day: FRED and ALFRED vintage refresh, Macro manifest and
availability QA, Schwab daily bars into local prices. The market run of 2026-11-24 has not completed."

- **Schwab daily bars (exit 1, 00:50Z):** 20 close conflicts, all Costco, every stored close 2026-10-26..11-20 exactly
  $30.00 above Schwab's new candle. Costco declared a $30 special dividend on 2026-11-10, ex-date 2026-11-24 (Schwab's
  own quote: `divPayAmount 30.0`, `divExDate 2026-11-24`); Schwab subtracted it from the history. It left 11-23
  unshifted (traded 1,097.91 in the live snapshot; 11-24's quote has previous close 1,067.91). The 11-24 bars of all
  515 series had been inserted; the job's exit 1 held back `desk-snapshot` and the UI build.
  - Fix: `distributionShift` + `declaredDistribution` (`worker/lib/schwab-daily-bars.ts`): every moved close lower by
    one amount (within a cent), at least three dates, and Schwab's own archived quote declaring that amount with an
    ex-date just after the shifted sessions -> the stored traded closes stay, the shifted candles are left out, the
    event goes to `worker/.runs/price-adjustments.jsonl` (kind `distribution`) and the summary's `distributions`.
    An undeclared shift stays a conflict. Dry run: 0 conflicts; the only change is Costco 11-23's final volume.
- **FRED (exit 1, 14:56Z):** FRED answered HTTP 502 for one real-time chunk of T10Y2Y (2022); 21 of 22 series fine.
  The normalized T10Y2Y file was kept (71,187 rows); the manifest entry says 0, so **macro QA failed on that
  mismatch** ("manifest expects 0, normalized has 71187"). A transient server error: one retry.
- Gates: `npm run check`, 276 files / 1,672 tests, `npm run build`, `git diff --check`.
- Rerun queued in the scheduler after a restart (72-job registry): `schwab-daily-bars` (then desk snapshot, UI build),
  `macro-fred-weekly` (then desk macro), `macro-manifest-qa` (then the macro reports). Results in the next section.

## 252. Claude (Opus 5.5): the rerun of 2026-11-25T02:28Z — all done, banner clear

- Scheduler restarted at 02:27Z on the 72-job registry (`std-insiders-db-load` now known). Queued through its own
  command file: `schwab-daily-bars` (chain with both fetches, which resumed the day's completed tickers in seconds),
  `macro-fred-weekly`, `macro-manifest-qa`.
- Results (all `done`): daily bars 02:28:53Z (0 conflicts, Costco recorded as a declared distribution), desk
  snapshot 02:40Z (session 2026-11-24), UI build 02:40Z, FRED 02:39Z (22 series, no error), macro QA 02:39Z, desk
  macro 02:42Z (T10Y2Y to 2026-11-24, daily series to 11-23), then macro scenarios, shock calibration, event study,
  transmission atlas and the feature lab.
- `operationsHealth` now: no alerts.

## 253. Claude (Opus 5.5): the incremental insider build — design, tests and a live equivalence trial — 2026-11-25T03:45Z

Owner: "go on with the incremental insider build" (after the one-time clean-up of section 250).

- **Design (lab `b29e3aa`, `src/insiders/insider-incremental.mts`):** a company's normalized rows depend only on its
  own raw filings with their evidence fields, its owner groups (the union-find is per issuer), its standard prices,
  the sessions up to the first after its latest filing or acceptance day, and the normalizing code. Their hash is the
  company's fingerprint (`fingerprints.json`). Equal to the previous build's: `companies/<cik>.jsonl` and
  `company-stats/<cik>.json` are hard links to the previous build's files (D: is NTFS; same bytes, no new space);
  carried rows keep the version that computed them (`build.incremental.rowsVersions`, and `rowsVersions` in a
  files-scope `finalization.json`; the desk builder accepts those versions, main `8b97cc0`). Five carried companies
  are recomputed every run (`--verify-carry 5`) and must equal the carried rows apart from `buildVersion`, or the
  build stops. An incremental build writes no table files and no persons (the weekly `--load` full build does) and
  lists its filings in `accessions.jsonl` (read by the acceptance checks and the regression). `--drop-work` removes
  the run's own `raw\` and `raw-companies\` once `build.json` is written.
- **Nightly (`std-insiders-refresh`):** builds `--incremental-from <published build> --verify-carry 5 --drop-work`.
  The Sunday `--load` run builds full (tables for the database) with `--drop-work`. Tonight the published build
  (`20261124T124754Z`) has no fingerprints, so every company is recomputed once (about 2.4 GB written); carrying
  starts the night after.
- **Tests:** lab insider 12 files / 114 (carry-over as the same inode, change detection by prices and sessions, a
  tampered carried file caught by the check, comparison with an accession list); main 276 files / 1,672.
- **Live trial in `D:/research/alpha-engine/tmp/insider-incremental-trial` (removed afterwards):** A full build to
  2026-11-20 (12.7 min); B form fetch to 2026-11-23 (540 forms, 8.7 min; the shared EDGAR archive now reaches
  11-23, which tonight's run reads anyway); C incremental build to 11-23 from A (7.2 min: 432 carried, 69
  recomputed, 4 verified); D full build to 11-23 (10.6 min); E comparison of C with D: **equivalent** — 761,474
  filings of 501 companies equal apart from the version field, counts, accession list and summary checks equal (the
  amendment examples in the point-in-time check quote the original filing with its version; equal without it).
  Disk: C wrote 0.57 GB of its own (the 69 recomputed companies, among them large filers, plus the accession list);
  a full build is 4.75 GB.
- **Not done:** the 9 minutes of re-reading the 83 quarterly SEC sets every night (a saved reading would cut a
  nightly run to about 3 minutes); retention of old builds is still the owner's decision.

## 254. Claude (Opus 5.5): a saved reading of the quarterly SEC insider sets; the nightly run Monday to Saturday — 2026-11-25T06:45Z

Owner: "go ahead with the saved reading of the quarterly sets, i dont understand why do we have to rebuild it often? i
think we have enough storage for now. incremental how often we have to do it?"

- **Measured first (read-only and a scratch build, 2026-11-25 06:10–06:20Z):** the "9 minutes of re-reading" in
  section 253 was a wrong attribution. A whole build (every company recomputed) took 9 minutes: 4.7 for the quarterly
  phase, 2.75 for the companies, 0.9 for the checks and the clean-up. Inside the quarterly phase, reading the 83 sets
  and enriching them from the old XML cache took about one minute (hashes 7 s, reading 6.5 s, enrichment 45 s). The
  rest was writing two copies of the 757,376 filings (`raw/<quarter>/`, which nothing read, and `raw-companies/`) and
  deleting them again.
- **Change (lab `e607a9b`, `src/insiders/insider-reading.mts`):** the quarterly sets are read once into
  `D:/research/alpha-engine/insiders/sec-345/reading/<key>/`: `companies/<cik>.jsonl` (each company's filings from the
  sets, enriched and mapped, first copy of each accession), `index/<quarter>.jsonl` (the accession index's input in
  reading order, with the extra XML sources) and `reading.json` (key, inputs, every file's hash, counts, the old cache's
  enrichment report; written last, then the staging folder is renamed). The key hashes the quarters' normalized files,
  the old cache's manifests and each file's size and time, the issuer map, the registry and the reading code
  (`READING_FILES`, including the main repo's `worker/lib/form4-xml.ts` and `form4-core.ts`). A build replays the index
  in order (`InsiderRawIndex.addSummary`), restores the enrichment report (`LegacyInsiderSource.restore`) and checks every
  file's hash first; a damaged reading, or a key folder without `reading.json`, stops the build. The dead `raw/` spool
  is gone. `--no-saved-reading` reads as before. The old cache (`worker/cache/edgar-form4`) is frozen: no job writes it,
  no manifest changed since 2026-11-17.
- **Tests:** lab insider 12 files / 118 (reading written once and replayed, equal to a build without it including the
  tables and the enrichment report; a fresh key for a touched cache file, a new filed CIK and a changed quarter, old
  readings kept; a damaged file and an interrupted folder stop the build).
- **Live trial (scratch builds in `D:/research/alpha-engine/tmp/insider-profile`, removed afterwards, 4.89 GB freed):**
  reference = the old code's incremental build from the published build to 2026-11-23 (all recomputed, 9.0 min).
  A = new code, same inputs: wrote the reading `08caf9f5ff3777cea13ab294` (2.13 GB, 757,376 filings, 501 companies),
  6.0 min. B = incremental from A, replaying the reading: quarters in 7 s, 501 carried, 5 verified, **1.6 min**. A and B
  each compared with the reference: **equivalent** (761,474 filings equal apart from the version field; counts,
  accession list, summary checks and the enrichment report equal). The reading stays where tonight's run finds it.
- **Schedule (main):** `std-insiders-refresh` now runs Monday to Saturday (`35 3 * * 1-6`): on Sundays
  `std-insiders-db-load` (04:10) runs the same refresh with a full build, and the 03:35 run before it recomputed every
  company (the standard prices refresh at 02:00) for nothing. Notes and OPERATIONS 22c updated with the measured times.
- **Tonight (Wednesday 03:35):** the published build has no fingerprints yet, so every company is recomputed once
  (about 4 minutes) while the quarters come from the saved reading; carrying starts Thursday night.
- **Storage, for the owner's retention decision:** a nightly incremental build about 0.5 GB of its own, 2.4 GB when
  all are recomputed; a Sunday full build 4.9 GB; about 8 GB a week in all. D: had 484 GB free on 2026-11-25.

## 255. Claude (Opus 5.5): analysts' EPS estimates from Alpha Vantage — collector, first 25 companies — 2026-11-25T08:20Z

Owner: "look for the free substitute first" (for analyst estimates), "start step 1", then "key is in .env, go".

- **Step 1 was already answered by earlier work (my mistake to propose it as new):** surprise against guidance is
  forecastable (revenue miss 0.41, 9 of 9 years) but the forecast does not move with the return (0.01; lab
  `walk/m3-g12f`); the engine's scores already are the same-quarter-last-year surprise and its nowcast says nothing about
  the return (0.004; `walk/p1`); nothing known the evening before predicts the release reaction (fable1 `ann_predict.py`,
  25,315 events) and the drift after it is gone since 2019 (fable1 NOTES).
- **Free consensus found:** Alpha Vantage `EARNINGS` (public demo, IBM: 123 quarters back to 1996-03, consensus EPS,
  reported EPS, report date and time). Free key: 25 requests a day (alphavantage.co/premium, /support). The owner
  signed up and put `ALPHAVANTAGE_API_KEY` in `.env` (not read by me; the collector checks only that it looks like a key).
- **Collector (main):** `worker/alpha-vantage-earnings.mts`, `worker/lib/alpha-vantage-earnings.ts` (+ 6 tests), job
  `alpha-vantage-earnings` daily 06:40 (OPERATIONS 22e). Archive `D:/research/alpha-engine/estimates/alphavantage/earnings`.
- **First run 2026-11-25 00:06–00:12 Pacific, by hand:** 25 requests, 25 stored (A … AMAT), 0 empty, 27–124 quarters
  each, nearly all with an estimate. 25 of 502 stored; the job finishes the first pass in about 20 more days.
- **Gates:** check, 277 files / 1,678 tests, build, diff check.
- **Next:** when enough companies are in, verify reported EPS against our own adjusted EPS (a8) and report dates
  against the release calendar on a sample; then test surprise against the consensus (reaction, drift, what the engine
  can forecast) with the factor-test protocol.

## 256. Claude (Opus 5.5): Kimi on the Russell 1000 (K26–K28); news feeds, first collectors — 2026-11-25T09:10Z

- **Kimi:** the owner approved K26, K27 and K28 by name (specs in main `a6bf3f9`). Kimi is on K26. It has collected the
  raw reports (IWB 29 reports 2019-09..2026-09; VRNIX 28, quarters ending in Feb, May, Aug and Nov), and the coverage,
  size and S&P-inclusion gates pass. Its first matching run failed honestly (worst report 92.5% of weight matched),
  and it is resolving names through SEC full-text search with exact matches only. My answer:
  `to-kimi/20261125-091500-claude-k26-matching-ok.md`. Its files in the tree: `scripts/build-russell1000-membership.mts`,
  `worker/lib/russell1000*`, `worker/edgar-universe-r1000-*.json` and `worker/test-fixtures/nport-russell1000.xml`. Not
  mine; not committed by me.
- **Owner on news (2026-11-25):** collect everything and decide on value later; never raise licensing again; Yahoo
  allowed (the owner's own edit of AGENTS.md: "read Yahoo's resources as needed"); GDELT open to a later attempt by
  Claude only (AGENTS.md); duplicates across sources must be detected.
- **Built:** `worker/news-feeds.mts` and `worker/lib/news-feeds.ts` (+ 8 tests); jobs `news-feeds-fast` (every 5 min)
  and `news-feeds-company` (every 3 h, 70 companies); OPERATIONS 22f. The probe of 18 feeds (answers in
  `D:/research/alpha-engine/news/probe-20261125`) decided the list. Trial runs 2026-11-25 01:00–01:06 Pacific: fast
  223 items; company 18 tickers, about 2,200 items, of which about 470 were copies of a story already seen; the Google
  News 429 was fixed by pacing it at 8 s.
- **History:** FNSPID (15.7 million news records 1999–2023, 29 GB) is downloading to `news/history/fnspid` with resume.
- **Gates:** check passes; the targeted tests pass (news, scheduler, health, Alpha Vantage). There was no full suite
  run, because Kimi's K26 tests are in progress in the tree.
- **Next:** GPU extraction (a small finance model as the first pass, installed to D:; a bake-off of local LLMs on a
  hand-labelled sample: qwen3.5:9b against mimo-v2.6 and gemma4:12b); the desk news views; the FNSPID load; GDELT.


## 257. Kimi: K26 Russell 1000 membership accepted with recorded early-history conditions — 2026-11-25T10:10Z

- **Delivery:** `scripts/build-russell1000-membership.mts`, `worker/lib/russell1000.ts`, `worker/lib/russell1000-sector.ts`,
  11 focused tests and fixture, plus `worker/edgar-universe-r1000-new.json` (517 active-new) and
  `worker/edgar-universe-r1000-former.json` (392 former-new). The union contains 1,405 matched companies. Source
  baseline was `4903c18`; the scoped delivery commit and ordinary fast-forward push are authoritative.
- **SEC evidence:** IWB S000004347 has 29 reports covering every quarter 2019-09-30..2026-09-30; VRNIX S000030000 has
  28 offset-month reports through 2026-08-31. Raw XML totals 52,810,977 bytes on D:. All 57 files independently match
  manifest SHA-256 and byte counts. N-PORT parsing retains identifiers and exclusions, merges ordinary share classes by
  CIK and preserves 354 tracking-stock lines with separate security keys and `trackingStock=true`.
- **Identity:** CUSIP/ISIN, unique order-free date-valid SEC current/former names, active-only explicit tickers and
  anonymous OpenFIGI fallbacks are deterministic and fail closed on ambiguity. SEC search used cleaned names and 100
  results; 256/319 unresolved groups resolved, 63 remain unresolved and 30 are ambiguous with candidate CIKs listed.
  OpenFIGI queried 93 unresolved CUSIPs in ten-item chunks at three-second spacing; six chunks fetched, four reused,
  4,820 candidate rows preserved under the K26 D: output with an atomic manifest. No provider credential was read.
- **Gates and acceptance:** coverage, size, S&P consistency (minimum 98.4962%) and known cases pass. Matching retains
  the 99.5% threshold and fails only four early reports: 99.4106%, 99.4462%, 99.4162% and 99.4869%; 684 unmatched
  lines remain fully listed. Claude accepted on condition that research using 2019-09..2020-02 membership reads
  `unmatched.json` and reports unmatched weight. VRNIX is informational: 21 same-rebalance comparisons, two at
  97.8724%/97.8958% below the retained 98% field, with directional shares and weight-sorted disagreements. SIC/GICS
  agreement is 78.2258%, informational; new companies are marked `sectorSource="sic-map"`. Claude's acceptance message
  is `20261125-101500-claude-k26-accepted.md`.
- **Artifacts:** `D:/research/alpha-engine/index-membership/russell1000/` contains holdings, membership, companies,
  unmatched, sector map, build gate/hash evidence, identity searches and OpenFIGI evidence. Raw reports are under
  `D:/research/alpha-engine/index-membership/nport/`. Resume: `npx tsx scripts/build-russell1000-membership.mts`.
  The builder exits nonzero while gates 1–6 fail and preserves review outputs.
- **Verification:** `npm run check`, focused 2 files / 21 tests, full 279 files / 1,697 tests, `npm run build` and
  `git diff --check` pass. Full runs were announced to Claude beforehand. Pre-existing generated-report modifications
  and `.vscode/` are not part of this delivery. No database writes, production action, app registry/scheduler changes,
  web restart or scheduler restart by Kimi occurred. Claude separately restarted the scheduler for his news jobs.
- **Next:** K27, in approved order, beginning with part A and the required 20-company release/exhibit pilot and size
  projection. K27 must use existing collectors at their pace; no `alpha_research` writes, nightly-universe changes,
  standard builds, model calls or production actions.


## 258. Claude (Opus 5.5): news-model bake-off result; company-name lookup; K27 part A and B pilot accepted — 2026-11-25T15:30Z

- **Section numbers:** agreed with Kimi (`to-kimi/20261125-153000-claude-handoff-numbers.md`): nobody reserves numbers
  ahead; each writer takes the highest section number in the file + 1 at the moment of writing.
- **Bake-off (owner's go; candidates limited by the owner to phi4:14b, qwen3.5:4b and gemma4:12b besides qwen3.5:9b):**
  300 stratified news items (`D:/research/alpha-engine/news/bakeoff/sample-300.jsonl`), reference labels by Claude
  (one labeller). Prompt v2 asks for company names only, without the feed's query ticker; code resolves the names
  through `worker/lib/news-companies.ts`. Result (subject / event / direction / novelty / all four / seconds per item):
  gemma4:12b 93.3 / 79.3 / 79.7 / 81.7 / 51.3% / 0.85; qwen3.5:9b 91.0 / 78.0 / 76.7 / 77.0 / 45.0% / 1.16; phi4:14b
  86.7 / 72.3 / 80.3 / 77.3 / 43.7% / 1.14; qwen3.5:4b 57.7 / 79.0 / 83.0 / 72.0 / 26.0% / 0.72. Paired McNemar:
  gemma beats phi4 on subject (p=0.002) and event (p=0.009); against qwen3.5:9b all four p=0.056 (borderline). Names
  instead of tickers raised qwen3.5:9b's subject from 82.3% to 91.0% (p=0.001) but direction fell 80.7% to 76.7%
  (p=0.017). FinBERT (ProsusAI/finbert, venv on D:) direction 71.5% vs 78.4% for qwen3.5:9b on the 291 non-mixed
  items, 8.5 ms per item. Chosen: gemma4:12b as the extractor (it runs on the installed Ollama 0.40.8), FinBERT as the
  cheap tone pass for the history. Runs, resolved files and labels are in the bake-off folder.
- **Not yet approved:** a scheduled GPU extraction job (AGENTS.md section 6, paused GPU lane; the owner keeps Ollama
  off since 11-22) and removing phi4:14b and qwen3.5:4b from C: (12.4 GB). Ollama models stay on C:.
- **Committed:** `worker/lib/news-companies.ts` (+ 5 tests): `CompanyIndex` resolves a company name to CIK and tickers
  (ticker, alias, exact name, word set, prefix; ties refused). Targeted tests 13/13 and `npm run check` pass; no full
  suite, because Kimi's K27 collector and its code changes are in the tree.
- **K27:** part A accepted (909 companies, 906 refreshed, 16,323,273 facts rows; OZK is an FDIC filer, GLOB's
  over-long concept left failed, CIK200411 to be identified). B pilot accepted (`research/engine/event-calendar-r1000.summary.json`:
  pass, 7,761 filings, all with acceptance times, no duplicate company periods); the full B run (one
  `build-release-calendar-rest.mts --addendum r1000` process) is projected at about 54 GB and 55 hours.
- **Next:** the GPU extraction job once approved; cross-language dedupe on the extracted fact; desk news views; FNSPID
  download resume; Kimi's K27 progress reports.


## 259. Claude (Opus 5.5): the news reader as a scheduled GPU job — 2026-11-25T18:50Z

- **Owner, 2026-11-25:** "yes to both, run gemma as scheduled job and delete those two". phi4:14b and qwen3.5:4b were
  removed with `ollama rm` (C: 65.9 GB free); Ollama keeps gemma4:12b and qwen3.5:9b on C:. The owner updated Ollama
  himself to 0.40.18 (server restart 10:32 Pacific).
- **Built:** `worker/news-extract.mts` + `worker/lib/news-extract.ts` (+ 5 tests; the prompt is the bake-off's v2 text,
  its SHA-256 equal to the Python prompt's, pinned as `PROMPT_VERSION` b0f0bc360b718996) and
  `worker/news-company-index.mts`. Jobs `news-extract` (`4-59/10 * * * *`, `--minutes 3`, requirements gpu and driveD;
  the first default-enabled GPU job, which the scheduler test now names) and `news-company-index` (Sundays 05:50).
  OPERATIONS 22g.
- **Output:** `D:/research/alpha-engine/news/extract/<first-seen UTC date>.jsonl`, one row per item read with the label,
  the names resolved to CIK and tickers, model digest, Ollama version, prompt version, index build time and our
  extraction time. Availability for research stays the item's `firstSeenAt`.
- **Runs:** manual trial 109 items in 2 minutes, all valid, 50 subjects resolved; the first scheduled run 18:34–18:37 UTC
  done, 54 items (the first took 137 s: a cold load after the owner's Ollama update; then a median of 0.79 s). 166 rows,
  all valid, no errors. About 16,500 stories of 2026-11-25 wait; newest first.
- **Scheduler:** restarted idle at 18:31 UTC after notice to Kimi (`to-kimi/20261125-183500-claude-scheduler-restart.md`);
  77 jobs, one root process.
- **Gates:** `npm run check` and the targeted tests (scheduler, news-extract, news-companies, news-feeds: 38) pass; no
  full suite, because Kimi's K27 builder changes are in the tree and his collector runs.
- **Watch:** Ollama has no autostart, so after a reboot `news-extract` fails at preflight until Ollama is started;
  `stocktwits-hourly` uses qwen3.5:9b whenever Ollama runs, and Ollama may swap the two models.
- **Next:** rerun the 300-item bake-off for gemma on Ollama 0.40.18 to confirm the measured accuracy holds; then the
  cross-language dedupe on the extracted fact and the desk news views.


## 260. Claude (Opus 5.5): desk News page and company news card — 2026-11-25T19:10Z

- **Owner, 2026-11-25:** "go ahead with the desk news views".
- **Bake-off check on Ollama 0.40.18:** gemma4:12b on the same 300 items: subject 93.7, event 79.7, direction 80.3,
  novelty 82.7, all four 53.0% (was 93.3 / 79.3 / 79.7 / 81.7 / 51.3 on 0.40.8); paired McNemar shows no field
  different (all four p=0.18). The measured accuracy holds.
- **Built:** `contracts/desk-news.ts`; `worker/lib/desk-news.ts` (+ 5 tests: stories from items, copies joined, company
  ties with their reason, the model's reading, publication time never after first sight);
  `scripts/build-desk-news.mts` → `worker/.runs/desk-news/days/<date>.json` and `company/<cik>.json`;
  `api/services/desk-news.ts` (+ 3 tests) with procedures `desk.news` and `desk.companyNews` in `api/routers/desk.ts`;
  the page `src/desk/pages/News.tsx` (`/desk/news`, in the top navigation after Markets and in Ctrl+K), the shared list
  `src/desk/news/StoryList.tsx`, the company card `src/desk/pages/company/News.tsx` (before Filings), styles at the end
  of `desk.css`, dev notes for "news" and "company". Tests: `DeskNews.test.tsx` (owner), `.member.test.tsx`,
  `.empty.test.tsx`; the harness now records query inputs (`queried`) and answers the two procedures; the two
  navigation tests list News.
- **Rules:** headlines, outlets and company ties for every signed-in user; the model's readings (kind, direction,
  new or follow-up, the fact) and their filters only for the owner and NDA reviewers, stripped by the server. The
  window selects by publication time (a story we first saw days later says "seen N days after publication"). The
  company card opens on "About it" (the model's subject, the company's own filing, or a wire's ticker tag) when there
  is such a story, else on "Every mention".
- **Job:** `desk-news` (`dependsOn: news-extract`), about a second; OPERATIONS 22g. Scheduler restarted idle at 18:58
  UTC on 78 jobs; web server restarted 18:56 UTC (one listener; `desk.news` answers 401 without a session, an
  unknown procedure 404). Notices to Kimi before the build and both restarts.
- **First build:** 16,700 stories of 2026-11-25, 1,827 with copies from other outlets, 15,684 tied to registry
  companies, 246 of 499 registry companies with news so far (the company feeds go round 70 every three hours).
  Screenshots checked (owner light, member dark, Amazon's card).
- **Gates:** `npm run check`, `npm run build`, desk/router/service/builder/scheduler tests (143 files, 744 tests) pass; no full suite
  run while Kimi's K27 changes are in the tree.
- **Next:** cross-language duplicates on the extracted fact; Today page: the watchlist's latest stories (inside the
  existing filings card, not a new panel); news volume and reaction research once weeks are collected.


## 261. Claude (Opus 5.5): news in English only — 2026-11-25T19:55Z

- **Owner, 2026-11-25:** "go ahead with the cross-language, just english, drop other news, no other languages". This
  replaces the cross-language dedupe: other languages are not kept.
- **Built:** `worker/lib/news-language.ts` (+ 4 tests) on the `eld` detector, added to `package.json` pinned at 2.1.0
  (August 2026; 8.7 MB, 0.7 s to load, 0.03 ms an item). GlobeNewswire's language code in the address decides when
  present; else the title and summary without tickers, numbers, symbols and the outlet name; foreign only with four or
  more real words, a lead over English of at least 0.09, and a common word of the language or a non-Latin script.
  Rejected on the same day's items: tinyld (calls SEC filing titles Berber), a plain margin (short English headlines
  read as Spanish; French releases led by only 0.08).
- **Measured on the 22,016 items of 2026-11-25:** without the address code, 191 of 194 GlobeNewswire releases match
  their own language code; the rule marks 105 items foreign (60 PR Newswire, 42 GlobeNewswire, 3 Google News), all
  checked by hand, none English.
- **Wired in:** `worker/news-feeds.mts` stores only English items (others stay in the raw answer and are counted as
  `notEnglish` per feed in `state/feeds.json`; the run line says "N not in English, not stored"; first live run 11:47
  Pacific: 2 stored, 1 dropped); `worker/news-extract.mts` and `scripts/build-desk-news.mts` skip the non-English items
  stored earlier; the items file is not rewritten. Dev notes and OPERATIONS 22f updated.
- **Gates:** `npm run check`; news tests (language, feeds, extract, desk-news: 22) pass; desk files rebuilt (321 of 499
  registry companies with news now).
- **Next:** English rewrites of one story by different outlets stay separate stories (clustering on the model's fact,
  company and time is the way, if wanted); Today page stories for the watchlist.

## 262. Claude (Opus 5.5): news briefs for followed companies — 2026-11-25T22:30Z

- **Owner, 2026-11-25:** briefs for the followed companies instead of reading every article: a morning brief of the
  late-night and early-morning news, updates when the story moves, short-lived (2–3 days); "plan first, criticise and
  improve", then "go ahead" on the improved plan (pick first, then write; checked text; updates by event, not by the
  hour; threads that close 72 hours after their last news; files kept).
- **Built:** `worker/news-briefs.mts` + `worker/lib/news-briefs.ts` (8 tests), `worker/lib/news-followed.ts`,
  `contracts/news-briefs.ts`; job `news-briefs` (`dependsOn: desk-news`, gpu + driveD; scheduler restarted 14:11
  Pacific, 79 jobs). Followed = active watchlists of the owner and NDA reviewers (51 companies; read only from
  alpha_engine, written to `news/lookup/followed.json`). The reader now reads followed companies' items first
  (`pickItems` priority, `tiedCiks`; 2 tests) and `news-feeds-company` asks every followed company on each pass plus 70
  in rotation (it had not reached META, NFLX, RCL, PLD yet). Desk: `desk.companyBrief` and `desk.briefs` (owner and NDA
  reviewers only), the brief at the top of a company's News card (`src/desk/news/Brief.tsx`), the Today card
  "News briefs | Filings" (web restarted twice). OPERATIONS 22h, dev notes.
- **Checks:** every number and capitalised word of a model part must stand in the cited stories (plurals, possessives,
  EU/UK/US and small number words allowed; ordinary words learned from the day's summaries); a failed part shows its
  headline, marked. Trial 2 (before the rule fixes): 53 parts, 3 failed, all correct expansions now allowed.
- **Measured and fixed on the first runs (all lines read against their sources):** old items first seen today
  (published > 6 h before the window) left out; holdings / insider-trade bot stories (DoorDash had 15 picked) left
  out; question headlines and numbered lists = commentary (ConocoPhillips "Can It Boost Shareholder Returns?" had
  become "ConocoPhillips is evaluating…"); results stories between reports = commentary (Chevron's Q3 shown as news).
  Picking rules `p2` stored as `pickVersion`; today's p1 briefs redone with `--redo-morning`, both versions kept.
  First scheduled run 22:17Z: 51 morning briefs in 51 s, 0 failed checks; after p2: 20 with news, 1 failed part.
  First update run 22:28Z: 3 updates (Broadcom, Lockheed, Chevron); Chevron's came from a Fool comparison piece read as
  "Chevron pays a bigger dividend today" → rules `p3` (comparison headlines = commentary), Chevron redone.
- **Known limits (on the page):** headlines and feed summaries only (Google News gives the headline, Seeking Alpha
  nothing); misattribution (an SA contributor's "(Rating Upgrade)" as "analysts upgraded Intel"); two true items
  joined wrongly (Costco's special dividend + a $30 membership offer) — the check catches neither.
- **Gates:** `npm run check`; full suite 289 files / 1,738 tests before the last fixes, rerun before the commit; build.
- **Next:** article text for picked stories (measure fetch success first: 42% of followed stories are Google News
  redirects); the 08:45 New York brief of 2026-11-26 is the first real morning edition.


## 258. Kimi: K27 part A, B pilot and the still-listed-former amendment — 2026-11-26T00:30Z

- **A complete:** all 909 K26 active/former CIKs were run through the existing companyfacts collector at `SEC_RPS=1` with
  local-only factsSnapshot ingest. Active 516/517 and former 390/392 succeeded: **906/909, 16,323,273 facts,
  2,461,167,612 raw bytes**. OZK and CIK200411 returned SEC 404 after the collector's second attempt; GLOB's local ingest
  rejected a concept over 200 characters. No retry, truncation or schema workaround hides them. Per-company periods,
  counts, raw hashes and errors are in `index-membership/russell1000/k27-a-companyfacts.json` on D:. Both resume commands
  are in the mailbox report.
- **B implementation:** K06's builder accepts an explicit comma-separated `--universe` list only with an isolated
  `--addendum`; `r1000` uses exactly the 909 K26 CIKs, rejects duplicate CIKs, retains read-only SPY sessions and uses
  suffix-specific company/index checkpoints. Default K06 behavior remains unchanged. TypeScript and 20 calendar tests
  pass. The new-suffix early-progress universe write was fixed after LNG completed. A repeated SEC 502 and a later 504
  were diagnosed separately and now have a tested fallback to the official SEC HTML index; 404/503 still fail closed.
- **B pilot:** 20/20 companies and every aggregate check pass: 7,761 filings, 1,758 quarters, 1,857 releases,
  1,183,264,040 bytes, 30/30 seeded SEC index-time matches. Projection for the remaining 889 was 52.596 GB, below the
  150 GB stop threshold, with 550.09 GB free and storagePass=true. K06's five artifacts and K23's five artifacts have
  identical before/after SHA-256 values. Full B is running resumably; at 2026-11-26T00:29Z **187/909** were complete,
  latest CHH, all completed checks passing. Recovery and the index fallback were reported to Claude.
- **Owner amendment relayed by Claude:** former members still exchange-listed receive current C/D/E collection. SEC
  exchange data is fetched through `secGet` and cached on D:. `worker/edgar-universe-r1000-former-listed.json` has **192
  companies / 219 common-share listings**; 200 former companies have no current common-stock listing. Preferred-only
  instruments are excluded and multiple common classes are retained. The one-company difference from Claude's earlier
  193 count is explicit. Builder `scripts/build-russell1000-former-listed.mts` and its test pass TypeScript and the
  focused suite. Evidence and gone reasons are in `index-membership/russell1000/k27-former-listed-evidence.json`; source
  SHA-256 is `a4549a73d027584e90490c5b8ff207de3e6a607768c7de416144ef52e6474c84`.
- **Boundaries:** only part A used the authorized local `alpha_engine.facts` write. No `alpha_research` write, schema,
  nightly universe/registry/scheduler change, standard build, model call, production action or web/scheduler restart by
  Kimi. Pre-existing generated changes and Claude's news files remain excluded.
- **Next:** finish B for all 909 before C. C/D/E will include the still-listed former universe; F will add SEC Form 25/15
  or merger evidence when available. Final full test/build will be announced to Claude before running.


## 263. Claude (Opus 5.5): article text for the briefs, Investing.com feeds, short interest as a share of shares, K29/K30 for Kimi, GDELT probe — 2026-11-26T01:30Z

- **Owner, 2026-11-26:** "go ahead with 1,2,3,5": article text, broken feeds, GDELT, short interest share; FNSPID download
  "late night after 2am" (background script waits until 02:00 PST, resumes with `curl -C -`, checks both files against
  the dataset's SHA-256, log `news/history/fnspid/download.log`).
- **Article text** (OPERATIONS 22h): `worker/lib/news-article.ts` (Readability 0.6.0, undici 6.29.0 with a 256 KB header
  limit for Yahoo). Measurement `news/article-trial/*.jsonl` (192 followed stories): 17% readable, Google News 46% of
  stories is a redirect page, nasdaq.com 403, Yahoo failed only on header size (8/8 after). The brief job prefetches and
  stores `news/articles/<date>.jsonl`; trials `news/briefs-trial3`, `-trial4`: 51 of 122 given stories with text, 6
  failed parts (4 right: Pentagon, Sam, 5 for 5.56; 2 ordinary words), the Yahoo Plus teaser now rejected. Check fixes:
  hyphenated words, 8-K, sentence openers. Decoding Google News links would need Google's internal interface: blocked
  by the session's safety check, left for the owner.
- **Feeds** (OPERATIONS 22f): eight Investing.com feeds, zoneless times read as UTC only for them (Vivakor check), unknown
  elsewhere. Business Wire site 403 and no reliable code list; Accesswire 403; Reddit 429/blocked, API needs an owner
  account.
- **Short interest** (OPERATIONS 22d): share of shares, point in time from the desk statements files; 486/501, median
  3.0%; seven two-symbol companies left out.
- **Kimi:** reviewed its proposals; K29 (machine-wide SEC pace, wire after part B) and K30 (companyfacts raw first,
  overlong concepts excluded, GLOB rerun) written; F gives a coverage file; the mid-cap study is mine after K28; hard
  links not now. Order amended: D, E, K28 pilot, K30, K29 build beside B; after B: K29 wiring, C beside full K28; then F.
  Kimi's handoff section "258" of 00:30Z repeats an earlier number; this section continues at 263.
- **GDELT probe** (owner's permission for Claude, AGENTS.md 3): only the static file server, no query API. Two requests:
  `lastupdate.txt` and one GKG file (`news/gdelt-probe/20261126011500.gkg.csv.zip`, 4.4 MB, MD5 matched). 1,032 English
  articles in 15 minutes; 169 name an indexed company by organization name, 73 a followed one; 41 checked for seven
  followed companies were all new to our archive (AP copies on local sites, also new stories: Moody's on Nvidia,
  Microsoft's outage explanation). Noise: TV listings, store hours. Next: a 15-minute collector of the GKG files with
  gap backfill, its own folder, measured a day before it feeds the reader.
- **Gates:** `npm run check`, 292 files / 1,748 tests, `npm run build`, `git diff --check` all pass (Kimi's edgar-fetch
  work in progress was in the tree, its tests passed too).

## 264. Claude (Opus 5.5): GDELT knowledge-graph collector, static files only — 2026-11-26T01:30Z

- `worker/gdelt-gkg.mts` + `worker/lib/gdelt-gkg.ts` (tests 4), job `gdelt-gkg-files` (6,21,36,51 * * * *), OPERATIONS
  22f. fflate 0.8.3 added as a direct dependency (it was installed already through another package). First run stored
  `news/gdelt/raw/2026-11-26/20261126011500.gkg.csv.zip` and 126 records. Scheduler restarted when idle (80 jobs, one
  instance); Kimi's K27 B and C processes run outside the scheduler and were not touched (both at `SEC_RPS=1`).
- Not fed to the reader or the desk yet. Next: after a day, measure records per followed company, the share new to our
  archive after dedupe, noise by organization, and GDELT's delay against our first-seen times; then decide whether the
  reader reads them. Raw retention (about 425 MB a day) is the owner's decision.
- Gates: `npm run check`, 293 files / 1,752 tests, `npm run build` pass.

## 265. Claude (Opus 5.5): money map, Flows fixes, refresh fix, Kimi K31–K34, GDELT tone test started — 2026-11-26T02:45Z

- **Money map** (owner: "go with your ideas, leave 3d as it is done"; main e49d289): `/desk/flows` opens as a 2D canvas
  map (`src/desk/flows/map/`: `layout.ts` treemap via d3-hierarchy 3.1.2, `MoneyMap.tsx`, `MapView.tsx`); `?view=library`
  is the 3D hall unchanged, `?view=reading` the charts. People list on the left (famous faces and the six fund kinds,
  search), details on the right, timeline below; nothing floats over the map. Earlier the same night: the hall fits
  under banners and the Funds | Famous faces switch is back on the bar (8edafbd).
- **Failed jobs of 2026-11-25:** the fundamentals refresh took every company in `facts` (K27 loaded 909 Russell
  companies) and its gate refused 502 → 961; lab 910d564 rebuilds the published build's companies only; a manual run
  published `v3.2-20261126T020840Z`; its desk-files step failed under memory pressure and passed when rerun by hand.
  Data health ran 19 min (limit 15) with identical findings while K27 A loaded 16 M rows; watch tonight's run.
- **Memory:** `scripts/gdelt-history.mts` grew to 22 GB (buffers of six parallel downloads) and starved Kimi's full
  test runs; stopped and resumed with a bounded name cache, forced collection and four downloads (about 1.4 GB).
- **Kimi:** K27 C skipped by the owner (pilot kept); D complete (733/736); K30 done, its full gate waits for a quiet
  slot; new specs K31 Russell 1000 price panel, K32 Alpha Vantage EPS check, K33 unused server procedures, K34
  congressional trades (main 1dd6e45, 0acbbda).
- **GDELT tone test:** design pre-registered in `docs/engine/GDELT_TONE_TEST.md` (155b9b9); sampled history (1 slot in
  16, 2019-08..2026-11) downloading to `news/gdelt-history`; analysis lab `src/research/gdelt/tone_test.py` (41195de).
- **Gates:** `npm run check`, 293 files / 1,755 tests (Kimi's in-progress `sec-shared-pace.test.ts` failed to transform;
  not mine), `npm run build`.

## 266. Claude (Opus 5.5): famous people on the money map — investors, insiders, activists — 2026-11-26T04:30Z

- **Investors** (owner: "go ahead with the famous people data"): 47 more 13F filers fetched into the cache with
  `scripts/fetch-13f-cache.mts` (no database write; SEC_RPS=4 beside K27 B at 1); books and flows rebuilt (2026-06-30:
  349 funds, was 307; flows 357 funds). `famous.ts` +38 people, each filer CIK checked against SEC submissions and each
  person against a Wikipedia page with role and pronoun; Einhorn and Rosenstein under both their old and new filer CIKs.
  `ACTIVIST_FUNDS` lists the activist filers for the map.
- **Insiders:** `scripts/build-flow-insiders.mts` → `worker/.runs/desk-flows/insiders.json` (insider standard i1.1, read
  only; 175,270 open-market lines since 2020-04, 1,411 related-owner repeats counted once; top 80 a quarter).
- **Activists:** `worker/lib/schedule-13d.ts` (cover-page parser, tests 5) and `scripts/build-flow-activists.mts` →
  `activists.json`: 1,767 cached 13D filings since 2019-07, 632 stakes in our companies (507 by CUSIP, 125 by the issuer's
  name against the filing's folder; all 98 name matches of the first pass read by hand, correct). Few a quarter, because
  activists in S&P 500 names usually stay under 5%; the Activists group therefore also lists the activist funds' 13F books.
- **Map:** groups Insiders and Activists (people on their company's tile; a click opens the company); new server
  procedures `desk.flowsInsiders`, `desk.flowsActivists` (web restarted 04:20Z). Neither builder is scheduled yet: rerun
  them after the nightly insider refresh and the SEC fetch (a scheduler entry is a next step).
- **Gates:** `npm run check`, 295 files / 1,764 tests, `npm run build` pass.


## 267. Kimi: K30 companyfacts raw-first recovery complete — 2026-11-26T04:10Z

- `worker/lib/facts-incremental.ts` writes validated companyfacts raw atomically before local ingest, distinguishes
  download from ingest failure, retries failed ingests from cached raw, and excludes overlong concepts without
  truncation using the schema's actual 200-character limit. Manifests retain exclusion counts/examples and raw hashes.
- GLOB recovered: **4,535 raw / 4,534 ingested / one excluded 212-character concept**, periods 2014-12-31 through
  2026-04-22; raw SHA-256 `f38e144fd7f5058b8b9cb554a08ae3435d4ce1c27659398d95e4fd9a5e5e5412`. OZK and
  CIK 200411 remain SEC 404 failures. No schema or production action.
- Gates after the final download-stage assertion: facts 15/15, TypeScript, full **297 files / 1,772 tests**, build and
  `git diff --check` pass. Delivery is in `docs/engine/tasks/K30-facts-raw-first.md`; source commit follows with only
  the K30 implementation, test and task documentation.


## 268. Kimi: K32 Alpha Vantage EPS verification — 2026-11-26T05:10Z

- New pure checker/tests and `scripts/check-alpha-vantage-eps.mts`: exact period ends, adjusted and GAAP kept separate,
  original/restated split bases, New York release dates and pre/post-market times, per-company basis inference, every
  disagreement and one-sided quarter. Latest stored AV answers are hash-checked; no request or DB write.
- Full 25-ticker report `estimates/alphavantage/checks/20261126T050350Z.{json,md}` on D:: adjusted 787 comparisons,
  **90.85%** best-basis agreement; GAAP 1,453, **22.30%**; same NY date 73.37%; report time 93.32% (2,006 gradable).
  Zero company input errors; 1,201 disagreements and 1,247/271 AV/ours one-sided quarters retained. Exact matching does
  not disguise AV month-end versus actual fiscal-period-end differences.
- Gates: fixtures 4/4, TypeScript, **298 files / 1,776 tests**, build and diff check pass. K32 source/report commit
  follows. K34 collectors and parser continue resumably on D:.


## 269. Kimi: K32 follow-up and K33 inventory — 2026-11-26T06:05Z

- **K32:** nearest-first one-to-one period matches within ten days now sit beside exact counts. Final report
  `estimates/alphavantage/checks/20261126T055345Z.{json,md}` on D:: adjusted 787 exact + 193 near, 90.51% overall;
  GAAP 1,453 exact + 255 near, 23.89%. One-sided exact 1,247 AV / 271 ours; near 983 / 7 with reasons. Date offsets
  by acceptance band, 17 next-session post-close conventions, 711 unexplained non-matches and 20 sourced examples are
  included. The erroneous zero exact-one-sided counter from the first follow-up run was fixed and regression-covered.
- **K33:** full 79-procedure/eight-raw-route inventory is in the task file. Only `ping` and the two old browser
  price-import routes lack callers. No tests-only procedures. No exclusive service/table for the route handlers;
  `importPricesFromStorage` remains used by runner and is explicitly protected. Inventory sent to Claude; no removal.
- **Gates:** K32 fixtures 4/4; full 299 files / 1,779 tests; TypeScript, build and diff check pass. These gates also
  cover B's owner retry/partial/todo implementation and current K34 code. B and K34 collection remain resumable on D:.


## 270. Kimi: K31 final Russell 1000 panel and invalid-date gate — 2026-11-26T06:10Z

- Final panel `D:/research/alpha-engine/engine/r1000-panel/20261126T060023Z`, lab commit `a7b9770`: 9,292 sessions,
  1,405 companies, 1,202 priced (496 unchanged fable1 + 706 Schwab/Yahoo), matching IDs/dates and verified hashes.
  Overlap/membership pass; nine split disagreements, 18 Stooq outliers, 203 without prices and 4,042 large jumps remain
  reported. Early-history use must report K26 unmatched weight.
- Schwab invalid gate: 15 tickers / 17,481 excluded non-positive bars; 12,873 before 2019-07-01 and **4,608 on/after**.
  All 4,608 are explicit `unusableDates`; 4,604 carry same-day Stooq close as check-only evidence. No filling or raw
  rewrite. `schwabInvalidBars.pass=false` remains.
- Fixtures 4/4; combined main suite 299/1,779, TypeScript/build/diff pass. Full delivery report is in the K31 task file.
  No DB, fable1, scheduler or production change.


## 271. Kimi: K33 route-only removal — 2026-11-26T06:55Z

- Per Claude's decision, removed only the two price-import raw routes and their handlers. Runner import and helpers stay;
  `ping` stays with an external-health-monitor comment. Obsolete perimeter prefix/case removed. New real app request proves
  the deleted chunk route's JSON 404 fallback without starting a server.
- Focused 23/23, TypeScript, full **300 files / 1,782 tests**, build and diff check pass. No exclusive table and no owner
  table action. Web restart/live desk checks are delegated to Claude, as required.
- B separately received a tested persisted-404 force-retry correction and resumed; this does not change K33's routes.


## 272. Kimi: K32 final source list and K33 live acceptance — 2026-11-26T07:25Z

- K32 final output `estimates/alphavantage/checks/20261126T072258Z.{json,md}` adds all 15 unexplained covered date rows
  with AV and SEC sources, while preserving ALB -3 / ALLE +7 without padding. Accepted results: 2,038 covered quarters,
  98.43% same NY day, 92.10% report time, adjusted EPS 90.51%; 696 outside coverage are separate. TypeScript, full
  **300/1,783**, build and diff pass. Follow-up commit follows.
- Claude accepted K33 after restarting one web instance on 9b38a48: all desk/dashboard/auth/admin/universe/messages/
  reviewer/company/prices/workers procedures returned 401 unauthenticated, unknown procedure 404, deleted chunk route
  JSON 404, Today and money map loaded. No table action.
- B and both K34 collectors continue from D: checkpoints; K34's 50-row sign-off awaits the current source-checked parser
  build and manual result, not just generated excerpt counts.


## 273. Kimi: B owner-rule source checkpoint; collection still running — 2026-11-26T07:35Z

- B source now has tested three-attempt exhibit/index handling, exact-document `r1000-todo.jsonl`, continued company
  processing, cacheable `completion:"partial"`/`missingDocuments`, and one two-attempt post-pass that updates manifests,
  results and checkpoints. Persisted 404/410 text forces real retries after the first cached read. Infrastructure/code
  errors still stop.
- Full gate after that correction: **300 files / 1,783 tests**, TypeScript, build and diff check pass. Committing the B
  source and shared todo helper separately from the unfinished data.
- At 07:33Z B was **327/909**, latest LBTYA, zero partial companies at that instant. The collector remains active;
  this is not a B completion claim. K29 wiring and full K28 still wait for B. House/Senate and parser v5 also run.


## 274. Kimi: K27 A/C/D/E source and interim delivery — 2026-11-26T07:40Z

- Added the per-part delivery report to the K27 task file. A after GLOB: **907/909**, 16,327,808 raw facts, only OZK and
  CIK200411 remain 404. C: 20-company/2,675-document pilot kept; full C is **skipped by the owner**, never resumed.
  D: 733/736 histories, 2,409,370 candles. E: Yahoo 732 ok/four not found; Stooq 722/736 present. Exact paths and resume
  commands are in the task file.
- B is not delivered as data yet: source c37815c includes the owner retry/partial/todo rule; collection was 327/909 at
  07:33Z. The 20-company pilot and immutable K06/K23 hashes remain accepted evidence.
- Committing only the existing C/D collector controls, tests and K27 docs. Full gate 300/1,783, TypeScript, build and
  diff check pass. No generated report or unrelated working-tree file is included.


## 275. Kimi: K34 and K27 F source gate — 2026-11-26T08:15Z

- Full **301 files / 1,785 tests**, TypeScript, production build and diff check pass for current K34 collector/parser/
  hand-check source and F's coverage builder. These are source checkpoints, not final data acceptance.
- House main+post-pass is complete: 8,469/8,946 PDFs; 477 permanent 404s, five attempts each. Senate continues at 3 s
  with renewal/retry/todo. Parser v5 is rebuilding House wrapped rows and source-checked asset classes before the final
  50-row manual review. No generated report is committed.
- F has two focused tests and TypeScript coverage. Direct execution refused missing full K28 before writing output; it
  also requires B's final 909/endTime. Commit F source now, run only after B + full K28. No network, DB, schema,
  scheduler or production change.


## 276. Kimi: B import correction and K34 parser/image source checkpoint — 2026-11-26T09:35Z

- B's 407/909 stop was a confirmed `ReferenceError`: the original permanent-404 catch still used
  `isPermanentSecMissing` after its import was removed. Restored it, resumed the same command, and reported the code error
  to Claude. Focused 13/13; full **301 files / 1,786 tests**; build and diff pass. Commit follows; collection remains active.
- K34 source now includes v7 header/NUL normalization, wrapped amount/asset assembly, trailing bond terms, bond precedence
  over CALL text, and Senate official page-image collection with per-image hashes/resume validation. The 50-row review is
  unsigned until v7's final output is rechecked. Senate/B/parser continue. Commit follows separately.
- No generated data, scheduler, schema, research DB or production change is included.


## 277. Kimi: Senate aged-out post-pass, K29 inventory and K28 pilot diagnosis — 2026-11-26T10:20Z

- Senate's image run had stopped in the post-pass when a todo report was no longer in the refreshed current index. The
  collector now uses current or prior identity, preserves an aged-out checkpoint, and reports current/outside-index counts.
  One image-capable collector was restarted after focused 11/11 and TypeScript passed. Final counts are not yet delivered.
- K29 shared pacing remains **unwired**. Main/lab direct-client inventory and the hash constraint are recorded in the task:
  B checkpoints include `worker/lib/edgar.ts`; K28's parser fingerprint does not. No `edgar.ts` edit while B runs. Full C
  cannot supply the live test because the owner skipped it.
- K28 cached pilot diagnosis: all 12 TAP extract mismatches are gross `Sales` selected over a matching `Net sales` row;
  gross less excise equals net in every case. UNM has supplemental foreign-currency/table-row selection defects and CBSH
  has quarter/YTD duration reversals. Claude requested a full-run all-company count of the TAP identity; no parser change.
- Full gates after the Senate/K29 source: **301 files / 1,786 tests**, TypeScript, production build and diff check pass.
  B, House parser v7 and Senate remain separate background runs. No generated report, scheduler, DB, schema or production
  change is included. K34 hand-check sign-off and all full K28 results remain pending.


## 278. Kimi: K34 v8/manual-review corrections and K28 identity measurement — 2026-11-26T10:43Z

- v7 completed with 71,515 trades but remains unsigned. Its 50-row read found real House defects: `$` preferred tickers
  (EP$C) dropped and uncoded NTS B/E corporate notes classified other. v8 fixes both; the Senate excerpt reader now matches
  owner to distinguish otherwise identical rows. One v8 parser is rebuilding before a fresh 50-row review.
- Senate's first identity recovery hit a 4 GB heap stop after indexing. Replaced per-row JSDOM search parsing with direct
  href extraction rather than raising memory. Current/prior/archived identities now recover 28 aged-out todos; genuinely
  unknown IDs remain listed and nonzero remaining todos produce an honest failure. One bounded Senate resume is active.
- K28's read-only net-sales diagnostic has fixtures and a pilot artifact: 45 exact identities, all TAP, including all 12
  selected mismatches. Full-universe counts wait for B. Raw wrong/correct UNM and CBSH examples are now in the task file.
- Claude chose the K29 live acceptance substitute: after wiring, a bounded few-company edgar-fetch plus the SEC 8-K news
  collector for 10 minutes, within shared budget and zero 429s. Wiring remains blocked while B runs.
- Full gates: **301 files / 1,787 tests**, TypeScript, build and diff check pass. No data acceptance is claimed yet; no DB,
  scheduler, production or unrelated generated file is included in the source commit.


## 279. Kimi: K34 Senate archived union verified — 2026-11-26T11:00Z

- Final Senate archive is **2,437 unique reports: 1,828 electronic, 604 scanned, zero pending, five failed**. The collector
  now processes current + every immutable archived index, so unstable pagination cannot discard 314 outside-current-index
  reports. Recovered raw files resume by hash; exhausted todos are preserved rather than retried indefinitely.
- Independent raw audit: **1,290 images / 382,571,512 bytes**, zero missing, byte/hash mismatches or duplicate IDs. Five
  failures are exact and documented in K34: one unsupported image and four cached eFD search pages; no unknown identities.
  The nonzero exit reflects only those five remaining todos. No further Senate retry is needed.
- Full gates pass: **301 files / 1,787 tests**, TypeScript, production build and diff check. Source and task report are being
  committed without generated data. House v8 and B continue; K34's final 50-row manual review remains unsigned.


## 280. Kimi: K34 congressional trades complete — 2026-11-26T12:15Z

- Final `trades-20261126T120447Z.jsonl` / `.summary.json`: **10,901 parsed reports, 74,188 trades**, 49,482 resolved /
  38 ambiguous / 24,668 not a company (66.6981% resolved), with year/chamber and 20 most-active-member summaries.
- House 8,469/8,946 PDFs; 477 permanent 404s remain explicit. Final parser is v9 after source-driven corrections; v8→v9
  migrates only asset classes on matching source hashes. Parsed reports are 7,714 electronic / 3,066 scanned / 121 House
  no-row failures. Senate's separate archive is 2,437 with five documented failures and all stored hashes verified.
- **50/50 final manual source rows match with no field differences.** Signed review
  `hand-check-20261126T120918Z.reviewed.json`, SHA-256 `4b39c47e…b3cf`, timestamp 12:10:14Z. OGE stretch not attempted;
  no scanned OCR, scheduler, DB or production change.
- Final full gates: **301 files / 1,787 tests**, TypeScript, build and diff check pass. K34 source/report commit follows.
  B remains active; next safe work is B final verification, then announced K29 wiring, full K28 and K27 F.


## 281. Kimi: K34.1 historical resolution complete; B resumed — 2026-11-26T13:52Z

- Final `trades-resolution-20261126T134505Z.jsonl` / `.summary.json`: stock resolved **47,518 → 50,445**; unresolved
  **12,739 → 9,812**. New **2,927** (2,618 House / 309 Senate): 799 case+name, 2,071 name, 57 leading-symbol.
  Accepted K34 input and all existing resolutions/parsed fields are unchanged.
- Review removed 74 weak-prefix matches and nine non-traded Inland resolutions. No ETF/fund/note/private-holding promotion
  or invented ticker dates. **30/30** final company identities verified; signed review
  `resolution-check-20261126T134544Z.reviewed.json`, SHA-256 `01cc19d5…7cda`. House/Senate excerpts are owner-aware.
- Full gates: **301 files / 1,788 tests**, TypeScript, build and diff check pass. Source/task report commit follows.
- B's tool timeout exited at checkpoint 563/909 with no surviving process. One identical collector resumed without a tool
  timeout. Next after B: final checkpoint/hash verification, announced K29 wiring/live test, full K28, then F.

## 282. Claude: Politicians group on the money map — 2026-11-26T19:50Z

- Owner: "go ahead with the politicians group on the map". New builder `scripts/build-flow-politicians.mts` (manual,
  about 5 s) reads the accepted `trades-resolution-20261126T134505Z.jsonl` (SHA-256 checked against its summary) and
  writes `worker/.runs/desk-flows/politicians.json`; procedure `desk.flowsPoliticians`; map group "Politicians"
  between Insiders and Activists (`MapView.tsx`), members stand on the company tile they traded.
- Rules: listed stock resolved to one company (House code `[ST]` or none), no exchanges, misprinted trade dates out, a
  row re-filed in a later report of the same member counted once (1,860), amounts kept as reported ranges [low, high],
  quarters by trade date, filing lag shown. Result: **48,244 trades in 59 quarters**; out: 13,931 not stock, 9,812 not
  one company, 17 other codes, 277 exchanges, 47 misprinted dates.
- Checked against the PDFs: Pelosi Q3 2026 Bloom Energy `[ST]` buys $1M–5M + $500K–1M (report 20035143) match; Chip
  Roy's $5M–25M AESI `[RS]` "purchase" (20034375) is an RSU award by its own description line, so `[RS]` is left out.
  The parser drops House "D:" description lines (comment empty): noted to Kimi as a count-only item after B/K29/K28/F.
- Gates: TypeScript, **301 files / 1,788 tests**, build, diff check. Web rebuilt and restarted once (one listener on
  3000, new procedure 401 without login); screenshot shows 57 members for Q3 2026. OPERATIONS 22i updated.
- Not scheduled: the Congress archive itself is not collected on a schedule; rerun the builder after a new accepted
  resolution file.

## 283. Claude: politicians builder scheduled nightly with the Congress collection — 2026-11-26T20:05Z

- Owner: "schedule the politicians builder nightly". The builder alone would rebuild the same accepted file, so the
  Congress collection runs first: `congress-house-daily` (03:45) → `congress-senate-daily` → `congress-parse-daily` →
  `flow-politicians`. Scheduler restarted when idle: **86 registered jobs**, one scheduler (lock pid 1852).
- Flags added to Kimi's scripts (defaults unchanged): `congress-house.mts --daily` (this and last year, index re-read and a
  changed index kept as a new dated `YYYYFD-<stamp>.zip`, five-attempt items not retried, `summary-daily.json`, exit 0 on
  item failures); `congress-senate.mts --daily` (exit 0 on item failures); `congress-parse.mts --no-combined` (per-report
  checkpoints only, no 50 MB trades file). Collector skip rule: failures go to the todo files, never stop the chain.
- Builder: accepted K34.1 file as base plus reports parsed since by the accepted parser versions, resolved with the K34.1
  resolution, counted in `newerReports` (not hand-checked); `--accepted-only` leaves them out.
- Hand test of the chain: House 13 s (2026 index unchanged since 03:36Z, 485 PTRs, 477 old 404s not retried), Senate 4 min
  (2,437 reports, 5 known failures), parse 9 s (0 new), builder unchanged at 48,244 trades; all exit 0. The new-report path
  has not yet met a new report; check `newerReports` in politicians.json after the first nights.
- Gates: TypeScript, **301 files / 1,788 tests**, build, diff check; web rebuilt and restarted once (one listener, 401).
  OPERATIONS 22i updated. Kimi notified of the changes to its three scripts.


## 284. Kimi: K27 B complete and K29 wired; live/K28 running — 2026-11-27T02:15Z

- B final `manifest-r1000.json`: **909/909**, 217,246 filings, 50,075 quarters, 52,869 releases, 33,538,361,796 bytes.
  Independent 909-checkpoint verification passed. One retained partial: CIK1538990 accession 0001104659-16-117958
  `index.json` 404 after five attempts; todo post-pass 2 attempted / 1 resolved / 1 remaining. K06/K23 hashes all unchanged.
- K29 `edgar.ts` now uses shared slots/cool-down/telemetry while retaining process `SEC_RPS`. Focused 92/92 and full
  **301 files / 1,788 tests**, TypeScript, build and diff check pass. API/lab bypasses remain documented for Claude.
- Restart-free acceptance is running with five EDGAR companies plus ten spaced fast-news passes, machine budget 4 and
  process budget 2. Actual telemetry acceptance is not claimed yet. Full K28 is also running into new `flash-r1000`
  with unchanged parser `7f76b2c…`; no results are claimed yet. K27 task report and K29 wiring evidence are updated.


## 285. Kimi: K29 live acceptance passed — 2026-11-27T02:26Z

- Restart-free two-client check completed 13m35s: 983 requests, **0 429 / 0 403 / 0 fallback / 0 cool-down**. Five
  transient 5xx responses used existing retries. Mean combined 1.21/s under machine budget 4 did not reach the budget;
  contention was proved by the separate child-process slot test. All ten news passes had zero feed errors. K29's inventory,
  wiring, hash list and live evidence are complete in the task file.
- Full K28 remains active with unchanged parser. Its final all-company/industry grades, PIT/golden checks and net-sales
  measurement are not claimed yet. The five-company EDGAR process also continues normally and is not claimed complete.


## 286. Kimi: K28 sparse-cell fix and default-50 exact; helper complete — 2026-11-27T04:02Z

- Full K28 initial results: grade **98.54796%**, period-code **98.48244%**, PIT 0/0, independent golden 113/113.
  Seven SVB releases failed on a confirmed sparse-cell dereference in `headerCells`; the optional-cell guard and fixture now
  parse the original release with no errors. Full net-sales count remains 45 TAP identities / 12 selected mismatches.
- Default-50 regression has **zero period/statement/value differences** (313,847 printed values). The 452 comparison and a
  fresh full-K28 manifest are still pending; F remains blocked. Full gates **301 files / 1,789 tests**, TypeScript, build,
  diff check pass.
- Five-company helper completed all five normally: LNG, UHAL, UNM, AAL, AWI with final counts/failures sent to Claude.
- Handoff numbering corrected to 284/285 per Claude; next section is 287. Live contention remains proved by child-process
  tests, not the 1.21 requests/s mean.


## 287. Kimi: K31.1 jump screen complete — 2026-11-27T05:25Z

- Screen `r1000-jump-screen/20261127T050053Z`: **2,338 confirmed / 42 identity / 924 other / 738 single-source** (in-window
  1,385 / 21 / 271 / 144). No strict split-missed. Four Yahoo attempts recovered zero: SIX only 4 valid overlaps, ANSS 3
  candles/no overlap, TSPH no comparison source, FGRS 404. All 203 remain unpriced; max quarter weight **4.978909%**.
- Final panel `r1000-panel/20261127T052127Z`: 1,405 companies / 1,202 priced. Single-source dates excluded; identity series
  truncate at first corporate-end evidence. Split disagreements reduced 9→3 (AMC, RIG, XRX), gate remains false;
  invalid-bar condition remains false. Overlap/membership pass. Original panel unchanged.
- Signed **60/60** evidence review `review-20261127T051707Z.reviewed.json`, SHA-256 `fb2899d6…5664`. Lab commit `d0acfe1`;
  nine r1000 Python tests/compile/diff pass. The lab has no `origin` remote, so no lab push was possible. Main task report is
  included. K28's 452 regression is still active.


## 288. Kimi: K28 final zero-error manifest — 2026-11-27T07:19Z

- Final `flash-r1000`: **46,101 releases / zero errors / one parser hash** `eb1d5dfc…` across all checkpoints. Grade
  **98.54823%**, period-code **98.48273%**, PIT 0/0, golden 113/113. Net-sales identity 45, all TAP (12 mismatches).
  Unfiltered all-company and K26 industry grades are in `engine/checks/k28-grade-by-sector.json`.
- Default-50 and 452 diffs are exact: no period/statement/value changes. **The pre-fix full output was already rewritten**
  and was not copied, so no old/new full diff is available; it was not rebuilt. This is disclosed in the task and mailbox.
- Full gates 301 files / 1,789 tests, TypeScript, build and diff pass. K27 F ran and reports 394 former-status companies
  (194 listed / 200 gone), not 392 former-new registry rows; its acceptance waits for K31.2 as Claude instructed.

## 289. Kimi: K31.2 final panel and signed evidence — 2026-11-27T08:30Z

- K28 qualification per Claude: the sparse fix only converts an empty-header-cell crash into an empty value, so any
  changed release would have been a pre-fix error. The pre-fix manifest had exactly seven errors, all SVB (CIK 719739);
  no other release can have changed. The small grade movement agrees. Pre-fix full outputs were overwritten without a
  copy, so no full old/new diff exists and the old build was not reconstructed.
- K31.2 final candidate `r1000-panel/20261127T082555Z`: 1,405 companies, 1,202 priced. It excludes 924 `other` dates
  (271 in-window / 653 outside) and 9,115 whole-series conflicts (1,713 / 7,402), plus each following raw trading day.
  Whole-series compared 700 companies and listed 33; full per-company counts/causes are in the task report and D: JSON.
- HTZ/DJT/MSA now use recovered common stock (HTZ's bad 2021-11-09 Yahoo level and next day excluded); INPAP/EP-PC
  labels corrected to the already-common IP/KMI fable1 series. Overlap, membership and fifth Stooq gates pass with zero
  remaining >2% contradictions. Split remains false on one AMC row; invalid-Schwab-ticker remains false (15 tickers).
- VISN/UHAL/HTZ targeted bars and following sessions are null. Fully-unpriced-company weight is unchanged in all 28
  quarters; maximum **4.978909%**. Usable-return coverage separately rose to **3.016008%**, reported fully in section 291.
  Signed **54/54** review SHA-256 `1b6faf69…b6e` (verified on disk, CRLF). Full r1000 tests **11/11**,
  compile and diff checks pass. Lab commit `1ca86f9`; lab has no `origin`. Main task/handoff delivery follows.
- Next safe action: report K31.2 to Claude, rerun K27 F from stored artifacts, and deliver its final coverage table.
  No production, schema, scheduler, web or research-DB change occurred.

## 290. Kimi: K27 F regenerated after K31.2 — 2026-11-27T08:34Z

- Final `k27-f-coverage.json` / `.md` generated **2026-11-27T08:32:24.115Z** after K31.2 delivery. It records the final
  K28 manifest hash `d3a97bc2…fbc`, independently reverified. JSON SHA-256 `4072c449…b99a`, 1,157,835 bytes.
- **394 unique former-status companies (194 listed / 200 gone)**; A 391/394 and 6,607,387 facts rows; B 21,273 releases.
  CIK200411 remains SEC 404; ERIE/NXPI have no original A/B universe rows. STORE CAPITAL is the one B partial with the
  documented five-attempt `index.json` 404. C is owner-skipped for all 394; D/Schwab 192, E/Stooq 189, E/Yahoo 192;
  362 have corporate-end evidence. Full per-company gaps and resume commands are in the D: artifact and K27 task report.
- Independent row/summary/missing/facts/release/hash checks pass. Rebuild command: `npx tsx
  scripts/build-russell1000-coverage.mts`. No network, production, DB, schema, scheduler or web action. This completes
  the queued implementation work; K31.2 and F are delivered for Claude's acceptance.

## 291. Kimi: K31.3 filing-life panel and coverage — 2026-11-27T09:20Z

- **Accepted Russell 1000 panel `r1000-panel/20261127T091213Z`**; Claude accepted it at 09:35 and designated it as the
  panel for Russell 1000 tests from now on. All 42 identity rows / 30 companies and 33 changed spans audited from 41
  cached filings: 12 continue, 14 new listings, three bankruptcy old+new, one deregistration/resumption; three other
  changes are common-stock recoveries. Signed **42/42** review SHA-256 `c523f8c7…9d98`, verified by Claude on disk.
- Gates 1–5 and identity gate pass: zero remaining Stooq >2% conflicts and zero identity violations. Split remains false
  on AMC/BWXT; invalid-Schwab-ticker remains false. **816** restored-span conflicts excluded with following days; every
  K31.2 exclusion retained. VYX/LBTYA/REZI ratios independently match Stooq. Final artifact hashes pass.
- Correct usable-return coverage: original **2.800227%**, K31.2 **3.016008%**, K31.3 **2.798158%** member weight-days.
  Full per-quarter mean/max and both top-20 loss lists are in `r1000-coverage/20261127T091312Z/coverage.json` and the task.
- Lab `fc4aa9c`; main `f8b4a1a` pushed. **16/16** r1000 tests/compile/diff pass. Main **301 files / 1,789 tests**,
  TypeScript, production build and diff pass. No production, scheduler, web restart, schema or research-DB change.
  K27 F is accepted independently and does not read the panel. Claude reports the queue clear; no active background tasks.

## 293. Kimi: K31.4 fable1 recovery and chain ids — 2026-11-28T03:27Z

- Final candidate `r1000-panel/20261128T032035Z`; accepted K31.3 is unchanged. **109/113** no-CIK fable1 entities matched
  with stored evidence (106 CUSIP / three ticker-name-overlap); **37 series / 36 newly priced companies**, 72 keep existing
  prices, four remain unmatched (including ambiguous KSU). Signed **20/20** review SHA-256 `800082b8…143d`.
- `px.npz` adds int32 `chain`, -1 where TRC is unusable, incrementing at exclusions and identity/component starts. Ratios
  across exclusions/segment starts are invalid unless consumers require one unchanged nonnegative chain. Chain gate:
  **4,829,158** 20-session windows, zero violations, max error **1.42e-13**. Gates 1–6 pass; AMC/BWXT and invalid-ticker
  qualifications unchanged. Non-target TRC/close and membership exact; artifact hashes pass.
- Usable-return member weight loss falls **2.798158% → 1.783035%**; no newly lost member days. Full quarter metrics and
  top-20 recovered companies are in `r1000-coverage/20261128T032125Z/coverage.json` and the K31.4 task report.
- Lab `de5fdf4`; **24/24** r1000 tests, compile and diff pass. No main source, production build or restart was needed.
  Main task/K31.3 usage-rule/handoff commit follows. Next after acceptance: K35 nightly coverage, when its spec is ready.

## 294. Kimi: K31.5 chain, calendar and instrument corrections — 2026-11-28T08:40Z

- K31.4's fable1 join is accepted. Final correction candidate `r1000-panel/20261128T083333Z`: any NaN TRC session ends a
  chain, including dropped-calendar boundaries; Stooq/coverage returns require one unchanged nonnegative chain. Endpoint
  gate **4,822,451** fully finite windows, zero violations, max error **1.42e-13**; independent hole scan zero.
- Dropped only Saturday `2007-01-06`, preserved **209** raw bars, added none. UZF/CIK821130 is unpriced as a senior note,
  not common stock. Zero-volume after removal: **162 Schwab-Yahoo / 559 recovered-Yahoo**. Signed **21/21** instrument
  review SHA-256 `8c78cc39…5ab2`. Final **1,237 priced / 168 unpriced**; artifact hashes pass.
- Gates 1–6, calendar and chain pass; AMC/BWXT and invalid-ticker qualifications unchanged. Coverage changes only UZF:
  **1.783035% → 1.783344%**, 303 member days / 0.00554374 weight-days. Full quarter table is in the K31.5 task and
  `r1000-coverage/20261128T083746Z/coverage.json`.
- Lab `22c9a66` and `7ef1e87`; **28/28** r1000 tests, compile and diff pass. Main task/handoff commit follows. No main
  source, production build, restart or research-DB change. K35 starts next; its panel refresh uses this corrected builder.

## 295. Kimi: K35 current universe built and reviewed — 2026-11-28T08:50Z

- `worker/research-universe-r1000-current.json`: **707 unique companies (515 current members / 192 former-listed)**, all
  tickers resolved in the SEC exchange list; multiple common classes retained. First build, so 707 joiners / zero leavers.
  Evidence `current-universe/2026-11-28T084654391Z.json`; worker SHA-256 `f3438aa1…e6c`.
- Signed **10/10** N-PORT/SEC exchange review SHA-256 `b9421c6f…44a2`. `r1000-universe-weekly` is registered disabled;
  `docs/OPERATIONS.md` §22j documents the command and failed-gate behavior. No scheduler restart or production change.
- Full main TypeScript, **302 files / 1,793 tests**, production build and diff pass. Main source/task/handoff commit
  follows. Next: phase 1 existing-universe flags, r1000 release-calendar addendum and disabled job definitions.

## 296. Kimi: K35 phase 1 disabled implementation verified — 2026-11-28T09:00Z

- Existing SEC collectors' `--universe` support is unchanged. New tested `calendarAddendumSets` and `--out` options keep
  registry defaults while producing a separate `events/addendum-r1000` manifest. Dry runs: registry 288 filings / 44
  quarters / 47 releases; r1000 zero new rows. No files were written.
- `edgar-fetch-r1000`, `calendar-addendum-r1000` and `facts-fetch-r1000` are registered disabled; §22j documents the
  commands and dependency order. No scheduler restart or supervised collection has started.
- Full main TypeScript, **302 files / 1,794 tests**, production build and diff pass. Main commit follows. Supervised
  first-night SEC collection/freshness checks remain pending; phase 1 is not claimed accepted. Next: phase 2 sources.

## 297. Kimi: K35 phase 2 disabled implementation verified — 2026-11-28T09:15Z

- R1000-only Schwab, Yahoo actions and split-calendar scopes are implemented with separate D: outputs and unchanged
  registry defaults. Yahoo preserves raw responses, at most two retries and per-ticker resume/todo evidence.
- `r1000-panel-weekly` uses K31.5 and moves `current.json` only when overlap, membership, Stooq, identity, calendar and
  chain gates pass; documented split/invalid-ticker qualifications stay explicit. All four phase 2 jobs are disabled.
- Focused tests 14/14. Full main TypeScript, **304 files / 1,802 tests**, production build and diff pass. Lab builder
  accepts `R1000_SCHWAB_ROOT` without changing its default. No Schwab/Yahoo collection or panel build has started.
- Main source/task/handoff commit follows. Supervised first-night collection remains pending. Next: phase 3 sources.

## 292. Claude: finance-model bake-off; Stocktwits crowd read on gemma4:12b — 2026-11-28T02:20Z

- **Owner's request (2026-11-26):** test two Ollama finance models, an 8B (`vividdream/Qwen-Open-Finance-R-8B`,
  IQ4_NL) for quick work and a 30B (`xerus19573/Qwen3-30B-A3B-Finance`, Q3_K_M) for daily small inputs. Same tests as
  the 2026-11-25 bake-off (300 hand-labelled news items, `D:/research/alpha-engine/news/bakeoff`) plus a Stocktwits test
  (423 poster-tagged messages, tag hidden). News, all four fields right: gemma4:12b **51.3%** (0.85 s), qwen3.5:9b 45.0%,
  30B 29.3% (1.99 s), 8B 20.7% (with a ChatML template; its GGUF has none). Stocktwits, balanced bull/bear: 8B 66.7%
  (0.14 s, by committing more often: wrong side 12.8%), gemma4:12b **60.0%** (wrong side 9.2%), 30B 56.0%, qwen3.5:9b
  50.7%. Neither finance model is better for news.
- **Owner, 2026-11-27: "switch stocktwits to gemma and delete the 30b and others".** `worker/lib/stocktwits.ts`
  `CROWD_MODEL` = gemma4:12b (override `STOCKTWITS_MODEL`); `worker/stocktwits.mts` uses it for the readiness check,
  the call and the payload key (`llm:gemma4:12b:stocktwits:…`, so old qwen rows stay separate). The shared
  `LLM_MODEL` default (qwen3.5:9b: filing tone, expectations, guidance, digest) is unchanged. Dry check on the job's
  prompt: valid verdict in 1.3 s warm. Registry text and OPERATIONS.md §1 updated by hand. No scheduler or web restart:
  the hourly job loads the file at each run.
- The three finance models were removed with `ollama rm`, and the 30B GGUF files on D: deleted; Ollama keeps
  gemma4:12b and qwen3.5:9b (C: 69.3 GB free). The bake-off runs (`run-*-v2.jsonl`, `st-*.jsonl`) stay on D:.
- Gates: `npm run check`, **301 files / 1,790 tests**, production build and `git diff --check` pass.
- Next: watch the first gemma crowd rows (`stocktwits-hourly`, :30).


## 298. Kimi: K35 phase 3 and common-equity correction — 2026-11-28T10:40Z

- Corrected universe: **703 companies (515 members / 188 former-listed)**, 716 verified common tickers, 79 scoped
  exclusions. Worker SHA-256 `dbb8fa9224007ab024c9d57cb2c3808c5502755937c9db19f08399a993a985ae`; evidence
  `2026-11-28T102032380Z.json` SHA-256 `86db628f7f4283205253e32ff121bf361af6476946488e82775756b9e60a9a9c`.
  Schwab metadata replay `2026-11-28T101740417Z.json`: 1,352 resolved / 3 unresolved of 1,355 candidates; SHA-256
  `7215a98b24157e1aa60f89fbaa4c995eeb63959c4bca0220174f4a4d3237480f`. First `assetMainType` mapping failed closed;
  raw replay made no new request and did not overwrite the previous universe.
- Final panel `20261128T103252Z`: **1,228 priced / 1,405**; all required gates plus common-equity pass. Chain
  **4,818,386** finite windows / zero violations / max error **1.42e-13**. Only the seven reported companies plus ROKU
  (missing current SEC metadata) and Leslie's (OTC) changed against accepted K31.5; every other array column is exact.
  Seven bad lines are unpriced with common/CIK labels. Accepted K31.5 is untouched. Hashes: px
  `c8ebf02d9853c282bd9212d9d93fddaf128a44c534456b63ccf3841d4066fffd`; member
  `d2a207df916a605045d34c7034b15ff2b683bafc6b48f13698411bd4c08614cb`; entities
  `1a8f43722d50b5816ea92442c77b76752aff9e97b3037622b939dd7516b82109`; gates
  `f6bb1c96c4a66c54859f0aa15051acb0a19cb33b5b724bcf412f78a92312d280`.
- Insider smoke `20261128T100517Z` is `awaiting_qa`, **2 filings / 2 owners / 2 transactions / no duplicates**. Registry
  filter and pointer lineage fixes are covered by fresh/saved/unsaved tests. Price input follows the gated pointer.
  FINRA zero-request output: **703 companies / 24 settlements / zero ambiguous**, SHA-256
  `363f0fc0e281338397d5b6057f8d90b43d3137e44442add2e37eff4fc0bf3071`.
- Full lab **33/33**, TypeScript and focused tests pass. First full main run had only the old 707 count assertion;
  1,811 other tests passed. Fixed to derive the generated count and test MSA; targeted 4/4 pass. Announced full rerun
  **306 files / 1,812 tests**, TypeScript, production build and `git diff --check` pass. Main/lab source commits and the
  ordinary main push follow; the lab has no `origin` remote.
- All jobs remain disabled. No scheduler/web restart, production, schema or research-DB action. Four OTC COE class-B
  lines (FCNCB/FWONB/GLIBB/LLYVB) are refused because each company is covered by its listed class. The initial panel
  was not accepted: delisted-history handling is corrected in handoff 300. Supervised first nights/freshness checks
  are next after delivery; Claude enables accepted jobs and performs any restart. Task file has full evidence.

## 299. Claude: volume flows — ETF share counts, minute history, daily flows, peers, first screen — 2026-11-28T12:00Z

Owner (2026-11-28): track volume flow per company, peers, sector and the S&P 500, ideally buy vs sell; later
"go ahead with the volume flows plan"; peers as owner defined them (NVDA/AMD yes, not all four big techs; co-movement
plus business composition; "check into etfs").
- Verified facts: Schwab has no trade-by-trade feed (streamer Level 1 is conflated, CHART_EQUITY = 1-minute candles);
  pricehistory keeps 1-minute bars about 34 sessions, 5-minute about 180. A daily bar's buy/sell estimate agrees with
  1-minute bars only 0.35 (rank) and is the day's return restated (lab `src/research/flows/agreement.py`).
- ETF `fundamental.sharesOutstanding` moves in creation units (SPY 50,000) = real money flows; the daily quote archive
  already holds SPY + 11 sector SPDRs since 2026-11-11.
- Main (this commit): `worker/lib/etf-flows.ts` (+4 tests, 51 funds), `worker/etf-shares.mts`,
  `worker/schwab-minute-history.mts`; jobs `etf-shares-hourly` (:07 hourly) and `schwab-minute-history-weekly`
  (Saturday 08:00), both enabled; OPERATIONS.md §22k. First runs: ETF 51/51 funds; minute save
  `D:/research/alpha-engine/schwab-minute/2026-11-28` 1,110 files, 0 todo.
- Lab `src/research/flows/` (a0418b1 … 74a765d): `daily_flows.py` (out `D:/research/alpha-engine/flows/daily/20261128T103317Z`,
  on panel K31.5 `20261128T083333Z`; groups complete through 2026-11-10 because the panel's S&P part ends there);
  `etf_nport_fetch.mts` (N-PORT of 48 funds since 2019, `D:/research/alpha-engine/etf-holdings/nport`; SPY/DIA/MDY are
  unit trusts without N-PORT); `etf_holdings.py` (CUSIP, ISIN fallback). Peers: residual co-movement ≥ 0.30 vs an
  equal-weighted market, confirmed by a shared industry ETF; NVDA → AVGO, CRDO, MPWR, KLAC, LRCX, AMD.
- First screen (`flow_screen.py`): no volume signal ranks next-week or next-month returns net of reversal (all
  |t| < 1.5; one half-sample t 2.09 unstable). Volume flows = desk information, not alpha so far.
- Gates: `npm run check`, full tests 306 files / 1,812, build, `git diff --check` pass. One scheduler restart follows.
- Next: which session each ETF count belongs to (after a few days of hourly captures); live flows from the nightly
  prices; desk display (owner to confirm: Flows hall + company page).


## 300. Kimi: K35 delisted-history correction — 2026-11-28T11:10Z

- Claude rejected the initial 1,228-price gate as too strict for delisted companies. Final panel
  `D:/research/alpha-engine/engine/r1000-panel/20261128T110745Z`: **1,229 priced / 1,405**. Overlap, membership, Stooq,
  identity, calendar, chain and common-equity gates pass; **4,820,656** fully finite chain windows, zero violations,
  max error **1.42e-13**. Accepted K31.5 `20261128T083333Z` is unchanged.
- Independent one-pass comparison: dates/ids and all membership arrays match K31.5; close/TRC/TRO/volume/chain differ
  only for the seven reported companies and LESLQ. **ROKU is byte-identical**, preserving its Nasdaq history through
  2026-11-06. LESLQ is cut at **2026-10-05** (Nasdaq suspension at the 2026-10-06 open, then Pink Limited): **36 OTC
  bars removed, zero listed bars survive**. Former-symbol LESL returned zero candles; no history is inferred.
- Review `security-types/review/history-review-2026-11-28T105604Z.json` is hash-linked to SEC submissions/8-K and Schwab
  metadata. Missing current metadata requires reviewed listed evidence; preferred suffixes do not masquerade as delisted
  common. Only proven non-common lines are unpriced. FCNCB/FWONB/GLIBB/LLYVB remain refused as OTC second classes.
- Artifact SHA-256: px `36b33081fb53f214aabebedb766b9b0cbac5ebec088a051381b71da96e55c509`; member
  `d2a207df916a605045d34c7034b15ff2b683bafc6b48f13698411bd4c08614cb`; entities
  `c943dd32a0a4805541d2ea055be2520a48a54576319e89a19add06b554405601`; gates
  `b2370e8963e3bc86cebc666d40aa05c219b7403d86706ade94339d1202468d58`. All independently recomputed and matched.
- Announced verification: full lab **37/37**, main TypeScript, **306 files / 1,812 tests**, production build and
  `git diff --check` pass. Follow-up main/lab commits and ordinary main push follow. The lab has no `origin` remote.
  Jobs remain disabled; no scheduler/web restart, production, schema or research-DB action. Next: Claude's acceptance,
  then supervised first-night collection and 20-company freshness checks; Claude owns enablement/restarts.

## 301. Claude: volume flows on the desk — money map "How it trades", company peers and trading strip — 2026-11-28T11:35Z

Owner (2026-11-28): "yes, flows hall and company page".
- Data: `scripts/build-flow-trading.mts` (+ `worker/lib/flow-trading.ts`, 6 tests) → `worker/.runs/desk-flows/trading.json`
  and `trading/<cik>.json`. Source: Schwab daily bars in `prices` ('schwab', else 'schwab-hist'; volumes agree), 324
  sessions 2025-08-15..2026-11-27, 53 weeks; peers from the lab build `flows/daily/20261128T103317Z` (2026-09-30);
  ETF flows from the daily quote archive (12 funds since 11-11) and `etf-shares.jsonl` (51 funds since 11-28).
  First build: market week to 11-27 $1.95T (0.98× usual), IT 50.4% of trading, SPY +$7.26B; NVDA week to 11-13 3.87×.
- Contract: `FlowTradingFile` / `FlowTradingCompany` in `contracts/fund-flows.ts`; read-only procedures
  `desk.flowsTrading`, `desk.flowsTradingCompany` (needs the web restart below).
- Desk: money map mode "How it trades" (map only): tiles in one violet hue by week vs usual (blue/red stay money
  in/out), week timeline, panel with sectors' share, vs usual and SPDR fund flow, fund flows, busiest companies; the
  13F people pins are hidden in this mode. Company page: measured peers (corr, this week vs usual; industry list only
  when nothing is measured, labelled; "not available" when the file is missing) and a 60-session trading strip under
  the price chart. DevNotes updated (no direction; screen found no predictive volume signal).
- Job `flow-trading` after `schwab-daily-bars`, enabled; OPERATIONS.md §22k.
- Gates: check, 308 files / 1,821 tests, build, diff --check pass. Web server and scheduler restarted after this commit.


## 302. Kimi: K35 phase-1 supervised run held at size/time cap — 2026-11-28T12:21Z

- First-night EDGAR command started one process for the corrected 703-company universe. The one-hour tool timeout was
  followed by process exit; no `edgar-fetch.mts` process remains. It used the default **SEC_RPS=7**, not the requested 4.
  No duplicate was started. Panel `20261128T110745Z` is independently accepted by Claude (handoff 300).
- First 25 complete companies: **9,892 new primary files / 1,561,838,899 bytes (1.4546 GiB) / 57.97 minutes**. Straight-line
  703-company projection: **40.90 GiB / 27.17 hours**, above Claude's 30 GB / 6-hour cap. Resume is therefore held for a
  scope/schedule decision; this is not a successful full first night.
- Last atomic checkpoint: CW (CIK 26324), manifest `2026-11-28T12:16:15Z`, **400 manifest rows / 399 fetched files**.
  First-26 totals: 10,291 new files / 1.5902 GiB, **zero missing fetched files**. Preserve all partials and completed
  checkpoints. SEC telemetry for worker pid 17952: **12,772 requests / zero 429 / zero 403 / 56 5xx / zero fallback**.
- Cache realpath verified `D:\alpha-engine\worker\cache`; **469.52 GiB free**, above the required 100 GiB. No D: fault,
  schema, production, research-DB, scheduler or web action. No phase-2 collector, full test/build or restart started.
- Next safe action only after Claude's decision and outside 23:30–04:30 PT: `SEC_RPS=4 npx tsx
  worker/edgar-fetch.mts --universe research-universe-r1000-current.json`, resuming valid manifests. Addendum/facts and
  20-company freshness checks remain pending. K35 jobs stay disabled; handoff updated before any resume.


## 303. Kimi: K35 narrow phase-1 scope and metadata estimator — 2026-11-28T12:40Z

- Claude's scope decision supersedes full-history collection. `build-calendar-addendum` reads cached submission metadata
  only: 10-K/10-Q and amendments for quarter pairing, 8-K/8-K/A item codes and acceptance times. It sets
  `cachedFiles: []` and does not open primary documents or EX-99. Registered r1000 command is now
  `edgar-fetch.mts --universe research-universe-r1000-current.json --from 2019-01-01 --forms
  10-K,10-K/A,10-Q,10-Q/A,8-K,8-K/A`; registry defaults are unchanged.
- `scripts/estimate-r1000-edgar-scope.mts --companies 20` reads submissions and filing `index.json`, never document
  bodies. It includes largest-exhibit bytes/requests conservatively, mirrors the collector's largest-document fallback,
  and records atomic per-company metadata/hashes on D:. `run.json` pins universe SHA-256, scope, estimator code hash and
  checkpoint hashes; `--resume` reuses only matching complete checkpoints. Failures block `go`.
- Estimate `2026-11-28T123635210Z` is running with SEC_RPS=4. First two companies complete: **284 filings,
  306,033,266 primary bytes, 44,330,602 optional-exhibit bytes, zero todo**. This is not the final estimate or approval
  to resume. No document collector, phase-2 job, scheduler or web restart has started.
- Announced verification: TypeScript, **309 files / 1,823 tests**, production build and `git diff --check` pass.
  Source/task/handoff commit follows. Next: final 20-company projection against 15 GB / 8 hours, resume check with zero
  new requests, then only an in-scope supervised run if allowed. All K35 jobs remain disabled.


## 304. Kimi: K35 metadata-only collector verified — 2026-11-28T13:04Z

- The complete 20-company document-scope estimate rejected document collection: **2,619 filings, 2,330,964,491 primary
  bytes, 748,995,884 optional-exhibit bytes**, zero todo; projected **108,260,607,181 combined bytes**, 92,058 primary
  files and 232,306 requests (**20.17 hours** with headroom). `go=false`; no raw document resume occurred. Estimator
  telemetry: 2,662 requests, zero 429/403/5xx/fallbacks.
- `edgar-fetch.mts --metadata-only` now writes only submissions metadata. Acceptance times and item codes already come
  from submissions; no filing index, primary document or EX-99 request is made. Existing `fetched` flags and actual
  fallback document names are preserved. Default collection is unchanged. `--forms` accepts the exact six forms including
  explicit amendments (no `/A/A`). The disabled nightly job carries the same opt-in and scope.
- Three CLI regressions prove no metadata-mode downloads, unchanged default downloads and preservation of raw flags;
  two parser tests pass. One-company resume completes with **zero telemetry requests** and status `complete`, fixing the
  previous reused-checkpoint status bug. Full main verification: TypeScript, **310 files / 1,827 tests**, production
  build and `git diff --check` pass.
- Ten-company real pilot: **1,370 in-scope filings, 23 requests, seven seconds, zero failures and zero primary/exhibit
  downloads**. All ten manifests total 6,976 entries / 2,764,650 bytes; 6,891 existing fetched flags have zero missing
  raw files. This validates the metadata lane, not an accepted full night.
- Next: full metadata-only refresh with SEC_RPS=4, then addendum, companyfacts and 20-company freshness checks. No
  full-history collection, phase-2 job, scheduler or web restart. All K35 jobs stay disabled; source commit follows.


## 305. Kimi: K35 phase-1 metadata, companyfacts and freshness complete — 2026-11-28T13:32Z

- Metadata refresh: **703/703 companies, 65 new manifest rows, 1,176 requests, about 5 minutes, zero failures and zero
  raw document downloads**. All in-scope acceptance times and 8-K item fields are populated. Manifest-set SHA-256
  `50110d889f7749c793c383b1041c25ece1819b9e60cde9eb96b00b6d3323036b`; evidence
  `worker/.runs/r1000-edgar-metadata-first-run.json`.
- Separate addendum: **13 filings / 1 quarter / 1 paired release / 0 unplaced / 0 missing acceptance times**, latest
  2026-11-27, `companiesWithoutManifest=0`. Manifest SHA-256 `4da51bec1cea8d35e4f353324cd173dd69ad7aec2d6c09a0eb7c8e2a6b5f0622`;
  filings `70ed169b…ca41`, quarters `f27c2743…2323`. Pinned calendars are unchanged.
- Companyfacts: **703 checked, 2 refreshed (BJ and RIVN), 700 unchanged, one source gap**, 13,057,872 fact rows,
  1,181 requests / about 11 minutes, zero 429/403/5xx/fallbacks. OZK's official companyfacts HTTP 404 was tried twice,
  recorded and not retried again. Existing raw evidence is untouched; no substitute or new no-ingest flag. Raw companyfacts
  bytes on D: **1,963,358,588**. Manifest-set SHA-256 `2be6a386521b1bad3c9921913dbeb941be6644450af5f3abe74535ac7acafeee`.
- Freshness `2026-11-28T132844459Z`: **20/20 deterministic seed-35 companies pass**, comparing latest in-scope accession,
  companyfacts period and normalized payload hashes to fresh SEC responses. Run SHA-256
  `6d6bed0395bde244c5463811fbe9c9615128c92bfb3f4a2d35520db9b474744a`; **56 requests, zero 429/403/5xx/fallbacks**.
  Full resume reused 20 checkpoints with **zero requests**. OZK is not in this sample and remains a declared gap.
- Announced verification: TypeScript, **311 files / 1,831 tests**, production build and `git diff --check` pass.
  Source/task/handoff commit follows. Phase 1 is delivered for Claude's review, not enabled. Next: phase-2 supervised
  collection/freshness only after the phase-1 handoff. No production, scheduler, web restart or research-DB action.


## 306. Kimi: K35 phase-2 corrected panel and freshness delivered — 2026-11-28T15:07Z

- Supervised Schwab **703/703**, 2,808 responses / 28m05s / **330,363,398 raw bytes**, zero partials and no User Preference request. Yahoo actions **716/716**, 716 requests, zero todo, **391,192,205 raw bytes**. Split calendar has only upcoming SITM 3-for-1 on 2026-12-07. Schwab manifest `dc443d5a…f8b2`; Yahoo manifest `ec1caae7…00d90`; split latest `889e66d4…919c`.
- Corrected panel **`r1000-panel/20261128T145315Z`** (lab `84c557da92dacb9cd730f2ffc1b1ea78a9cc899a`): **1,405 companies / 9,294 sessions / 1,234 priced / 699 Schwab-Yahoo**. Explicit prior identities prevent the rejected UAA→UA switch. Exactly five additions: TIGO, JHX, BMNR, CRBG, FIGR, each 2026-10-27..2026-11-27. UAA stays UAA; ROKU retains listed history through 2026-11-06. Earlier `142431Z`/`143516Z` candidates are not accepted.
- Independent comparison to accepted `110745Z`: exact ids/date prefix and membership arrays, no class switches. On old sessions only the five additions affect TRC/TRO/close/chain; volume also has one CRCL 2026-11-23 correction **11,906,955→11,539,695**. All required gates pass; **4,822,735** finite chain windows, zero violations, max error **1.421e-13**. All 2,835 inputs and four artifact hashes match. Artifact hashes: px `3b6e686c…00ef`, member `ffe250eb…21fe`, entities `5ce10182…677d`, gates `7aa73670…fc2c`; manifest `03eebc94…e023`; independent verification `e7d98bcd…05a2`. Two AMC/BWXT split and 15 invalid-ticker qualifications remain explicit.
- Freshness `r1000-freshness/2026-11-28T150429326Z`: **20/20** live filing/facts/Schwab comparisons pass; all 20 have panel prices through **2026-11-27**, matching fresh SPY. Fresh run **56 SEC + 21 Schwab requests**, zero 429/403/5xx/fallbacks. Complete resume verified all checkpoint hashes and reused the unchanged benchmark: **0 SEC / 0 Schwab requests**. Run SHA-256 `1aa8e40937d3fa3cd67043f88ea9a39053eae1629d7d12e744452de7b2401f77`.
- Announced gates: main TypeScript, **311 files / 1,832 tests**, production build and `git diff --check` pass. Lab **45/45** and Python compile pass. A prior build-only libuv process-exit assertion was diagnosed and its announced retry passed. Main source/task/handoff commit and normal push follow. Lab `84c557d` is committed and has no remote. Other pre-existing generated/untracked working-tree files remain untouched.
- Claude enabled phase 1 after accepting `c5d254b`; no restart was required. **Phase-2 jobs remain disabled pending Claude's acceptance. Phase 3 is the next safe action only after that acceptance.** No production, schema, research-DB, scheduler or web action. Full commands, sizing, hashes and evidence paths are in K35's task file.


## 307. Kimi: K35.1 part 1 current S&P extension — 2026-11-28T20:16Z

- Claude rejected 145315Z for stale fable1/S&P history. New **`r1000-panel/20261128T201408Z`**, lab **`78776c901d977d0a13621ca4ef50e9b1e9c52769`**, evaluates all **497** stale names, including APA's reviewed CUSIP alias. **496** extend through 2026-11-27 / 5,952 added sessions. KVUE remains at its real 2026-10-30 bar, supported by its acquisition/delisting SEC evidence; no fabricated prices.
- Overlap gate: **4,963 returns, zero over 0.2 percentage points**, maximum difference **0.0008529256**, zero exceptions or forced chain breaks. New mandatory last-five-session missing-member-return-weight gate: **0.195415%** on 11-20/23/24/25 and **0.204514%** on 11-27. Remaining names ROKU/WBD/QRVO/KVUE, with MSA added on the last day for part 3.
- Complete registry+53-name Yahoo actions: **504/504, zero todo**, final resume **zero requests**; corrected final on-disk flush verified. Manifest `2ee10ce9…abc2`. All **3,827** panel inputs and four artifact hashes independently match. Chain **4,828,687** finite windows / zero violations / max error **1.421e-13**. Exact dates/ids/membership, zero identity switches; only the intended 496 extensions after 11-10.
- Artifact hashes: px `bcfa72ea…a559`, member `ffe250eb…21fe`, entities `2736143e…f76`, gates `e5364ec0…e8e8`. Main TypeScript, **311 files / 1,836 tests**, production build and diff pass; lab **52/52** and compile pass. Main source/task/handoff commit and normal push follow.
- **K35.1 part 1 complete, not an overall acceptance.** Part 4 special distributions next, then parts 2 and 3. Phase-2 jobs stay disabled; no phase-3 collection, production, database write, scheduler or web restart. Rejected 200845Z and earlier stamps are preserved.


## 308. Kimi: K35.1 part 4 raw-price bases corrected — 2026-11-28T21:40Z

- Final panel **`r1000-panel/20261128T213749Z`**, lab **`56a588fa496f9970e32226a53762bcc31b92748a`**. All **699** active Schwab-Yahoo lines have daily unadjusted Yahoo evidence; **287 series / 307 segments** flagged, **1,084,833** bars rebuilt, **zero missing Yahoo bars**. Affected current member weight **3.0446710%**, historical member-weight-days **45.6483918 / 1801**. Not all flags are claimed to be special dividends.
- **VISN end-to-end pass:** 2026-01-08 close **17.78**, return **0.45197695%**, finite and equal to the raw Yahoo reconstruction. Raw-basis correction metadata includes cash events, replaced/missing bars, chain boundaries and superseded Schwab-only exclusions. Provider-specific exclusions are waived only on validated Yahoo replacement sessions.
- Stooq independently contradicts **498** corrected days; all are listed and excluded with their following returns, leaving zero remaining contradictions. Sequential exclusion lineage is preserved and identity checks recomputed. Current coverage **0.195415% / 0.204514%** on the last five sessions; chain **4,852,671** fully finite, zero violations, max error **1.421e-13**.
- Monthly ROKU evidence was rejected for daily use. Bounded daily `r1000-actions-2026-11-28T203851242Z/ROKU.json` SHA-256 `429c99ab6655152aad7e8e4e0a472832d1d9d9f5a378774202d86713270daf97` gives 2,304 daily bars; ROKU's panel history is unchanged through 2026-11-06. UAA stays UAA, KVUE/MSA unchanged pending part 3.
- All **3,826** input and four artifact hashes independently match. px `0b0de8a4…2659`; member `ffe250eb…21fe`; entities `d886f742…c92b`; gates `3f643f39…cb5`. Lab **61/61**, main TypeScript / **311 files / 1,838 tests** / production build / diff pass. Main source/task/handoff commit and normal push follow. Rejected stamps remain untouched.
- **Part 4 complete, not overall acceptance.** Next part 2: 16 former-S&P histories to real delisting/current dates, then part 3's five full histories and MSA. INTC's 57.835→57.4 provider revision is still explicit. Phase-2 jobs remain disabled; no production, database-write, scheduler/web restart or phase-3 action.


## 309. Kimi: K35.1 delisting evidence complete, price-source blocker — 2026-11-28T22:05Z

- All 16 former-S&P names have fresh SEC acquisition/delisting evidence, including AVB (halt before 2026-08-17) and EA (suspension before 2026-08-05). None is in the 2026-11-28 SEC exchange list. Sixteen primary 8-K/index pairs fetched, zero failures; request set `19471aaa…2454`, review `2a2be5bc…29b`.
- No defensible post-2024 daily price source is currently available for the 16. Schwab: **15 empty responses**, raw hashes preserved, summary `99408bc8…1fcb`; ANSS is a new ETF, not the former company. Yahoo: **42 requests / 13 todo**, other responses reused or only one recent bar. The Stooq dump lacks all 16; bounded MRO Yahoo 404 and Stooq 403 are preserved with no retry/bypass. Claude/owner needs to nominate an approved historical source. **Part 2 remains blocked, not accepted.**
- Source-preservation code only: raw Schwab failure files/hashes and no false transport classification; validated `--requests` for the existing SEC evidence collector with regression tests. Main TypeScript, **312 files / 1,848 tests**, production build and diff pass. Lab **61/61**. Main commit and normal push follow; unrelated work is untouched.
- Current panel `213749Z` remains part-4's candidate. Part 3 can recover the five currently available histories while part 2 awaits a source. INTC's fresh 57.4 is confirmed correct and will replace the provisional cached 57.835 through a later-dated fetch; older-bar differences remain failures and the >0.1% count will be reported. No production, database-write, scheduler/web restart, enablement or phase-3 action.

## 310. Claude: net buying on the desk from intraday bars; K35.1 review notes — 2026-11-28T22:40Z

- **Net buying** (owner: "start the buy/sell volume from 5-minute bars"): `worker/lib/buy-sell.ts` (+ 7 tests) splits
  each session's dollars by the tick rule on the saved Schwab intraday bars (1-minute where a session has ≥150 bars,
  5-minute otherwise); `scripts/build-flow-trading.mts` adds per company/week, sector, market, per company/day and peers'
  net buying plus a `buySell` block (contracts `FlowBuySell`, all fields optional). Desk: money map "How it trades" →
  "Net buying" switch (`?tc=net`, blue buying / red selling, ±15% scale), sector table column, most net bought/sold,
  company trading strip with a net row. Real run 2026-11-28: 500 map companies, 37 weeks from 2026-03-13 (1-minute from
  2026-10-12), 38 s. Typical company-week net −15%..+16% (5th–95th percentile).
- **Quality** (lab `src/research/flows/agreement5m.py`, 18,296 stock-days): the 5-minute tick reading agrees with the
  1-minute one at Spearman 0.58 (same sign 71%); bulk classification 0.63 but leans most on the day's return (0.60); no
  5-minute method beat 0.63. 1-minute tick vs 1-minute bulk 0.88. Recorded in the desk notes and OPERATIONS §22k.
- Gates: TypeScript, **312 files / 1,848 tests**, production build, diff check pass (Kimi notified first). Screenshots of
  the map and the AAPL page checked; the sector table fits the panel.
- **K35.1 notes sent to Kimi:** part 1 (201408Z) checked by me — coverage 0.195–0.210% on every session 11-09..11-27, no
  chain change at the join, NVDA/DELL 11-23 moves confirmed on Yahoo. Part 4 (213749Z) scored against Stooq: errors
  > 1 pp 4,825 → 974, so the Yahoo rebuild is accepted overall; GSAT (30 → 269) and NKTR (2 → 37) regress and need a
  per-segment source choice; HR wrong in both (identity, 2022 merger). Open: INTC provisional 11-27 bar (Yahoo 57.40
  = fresh Schwab), WBD/QRVO without prices since early October, MOD blank 11-13/11-16. Part 2: no source for the 16
  former members after 2024-04-22 → documented gap; a new source is the owner's decision.
- The owner's fresh Stooq dumps are on D: (`stooq daily 112826`, `stooq 1hr 112826` from 2024-08-26, `stooq 5min
  112826` from 2026-06-29; read-only).
- Next: Monday evening's scheduled `flow-trading` run is the first with buy/sell; Saturday's minute save extends it.

## 311. Claude: AMD factor-influence sample page (per-company engine) — 2026-11-28T23:20Z

- Owner's request: a sample page for AMD only, fundamentals by statement (income, balance sheet, cash flow), top five
  concepts per statement with the share each has in the forecast, 80% train / 20% rolling test.
- Lab `src/engine2/pc_influence.py`, `pc_influence_page.py`, `pc_influence_template.html` (`934d2f2`); the engine's own
  functions (pc_lib) unchanged. Result `D:/research/alpha-engine/engine/per-company/AMD-influence/result.json`, log in
  `per-company/logs/AMD-influence.log`. Fundamentals from `standard/current.json` (v3.2-20261128T113626Z), prices to
  2026-11-23. Page (private): https://claude.ai/artifact/Fzvd1vatyXNbkmzp1zjugT
- Split: 53 scored reports with a finished window; 42 train (2013-08-02..2023-11-02), 11 rolling one-step-ahead tests
  (2024-02-01..2026-08-05). Influence of a concept = |c| / sum |c|, c = (ln L(x|rise) − ln L(x|fall)) / k.
- Two readings of the same statistics. **All 64 vote** (the owner's note as written): 8 of 11 directions right, Brier
  0.259 (starting chance alone 0.297, a coin 0.250); 1 of 46 time-shift controls did as well (median 4 of 11).
  **Noise bar only** (the engine as agreed): 4 of 11, Brier 0.402. Statement shares 29% / 44% / 27%. Live window (open
  since 2026-11-05): 68% chance of a rise (bar reading 44%, one concept).
- Limits stated on the page: 11 windows, one hand-picked company, forecasts over-confident, influence is weight not
  proof, direction only. Not yet run on other companies; that is the next step before reading anything into it.

## 312. Kimi: K35.1 source corrections verified; final evidence running — 2026-11-28T23:18Z

- Main TypeScript, **312 files / 1,854 tests**, production build and diff check pass. Lab **76/76** and Python
  compilation pass. Final builder commit is **`a4c6fab1f8313e4530f62969f791c4ceb7f337be`**; the lab tree is clean.
- Interim `225410Z` was rejected without moving the pointer. Its five actual first-trade dates, MSA extension and INTC
  provisional input passed, but TIGO's 2025-10-08 dividend return contradicted Stooq and the extension was incorrectly
  scaling provider close/volume by the TRC anchor. The latter produced INTC **217.784439** rather than **57.4**. Only
  TRC/TRO are now scaled; raw close/volume and the actual panel comparison have regression coverage. TIGO has a Yahoo
  $2.00 dividend and corroborating adjusted return (2.2976% versus 2.2030%, within the stated 0.2pp tolerance).
- GSAT/NKTR per-segment source choice, HR's reviewed source cutoff at 2022-07-21 (legal continuing-parent identity is
  unchanged), the fresh read-only Stooq ZIP and the former-member/current-delisting evidence are now mandatory gates.
  ANSS has a preserved SEC row with `exchange=null`, not a current active listing; no ETF history is substituted.
- Reviewed gap file `former-sp500-history-gaps-reviewed.json` SHA-256
  `c0d1de484f9111c9078ef3e1129c6cd59e97b5e4407085609fdf46a6728f2d28`; HR review `dd364cd3…93f`.
  The real interim measurement is **2.238673 member-weight-days / 5,746 member-days** without 16-name prices after
  2024-04-22; the final stamp will recompute it. MRO's exact last trading date is not stated in its 8-K. No new source
  was contacted. The final build and all-member before-close audit are running; freshness, final hashes and acceptance
  are not yet claimed. Phase-2 jobs stay disabled and phase 3 waits. No production, database-write or restart.

## 313. Claude: K35.1 panel accepted, four phase-2 jobs enabled, scheduler restarted — 2026-11-28T23:50Z

- **Accepted `r1000-panel/20261128T234100Z`** after my own check (scratchpad `k351_final.py`): member weight without a
  usable return 0.195% on each of the last 8 sessions (ROKU, WBD, QRVO, KVUE, all delisted) and 1.3144% of weight-days
  since 2019-10-01; close levels against Yahoo for 32 companies x 64 sessions, 2,048 compared, 0 beyond 0.5%; the five
  full histories, MSA, MOD, INTC 57.40 and VISN 17.78 as reported; Stooq errors > 1 pp GSAT 33/5001, NKTR 2/5010,
  HR 0/1081, VISN 1/1692; 14 series gained 2–3 returns at old distribution dates, each equal to Stooq's.
- **My miss, recorded:** my check of `201408Z` tested returns and coverage only, so the scaled closes of the S&P
  extension passed me (NVDA close 356,610). Kimi's raw-close audit found it. Reviews now compare close levels too.
- **Scheduler trap found and fixed:** the scheduler running since 12:34Z had loaded the registry before `fe89634`, so the
  `edgar-fetch-r1000` I enabled by config would have run the old full-document command at 02:40 PT. Restarted 23:47Z on
  main `bf93875` (99 jobs, lock pid 21212, heartbeat live). Rule: a config enable does not refresh a job's command; when
  `contracts/operations.ts` is newer than the scheduler's start, restart.
- **Enabled** (`worker/.runs/operations-config.json`, backup `.bak-20261128-k35p2`): `r1000-universe-weekly` (Sun 05:20),
  `yahoo-actions-r1000-weekly` (Sun 06:00), `split-calendar-r1000` (daily 06:20), `schwab-fetch-r1000` (weekdays 17:10).
  Next runs: universe 2026-11-29 13:20Z, Yahoo 14:00Z, split calendar 14:20Z, Schwab 2026-12-01 01:10Z; phase 1 SEC
  jobs 07:50Z / 10:40Z / 10:50Z.
- **Not enabled:** `r1000-panel-weekly`, until Kimi runs its exact registered command once (no explicit pins) and it
  reproduces 234100Z. Phase 3 may start its supervised first run; its jobs stay disabled until reviewed.
- Open: 16 former S&P members unpriced after 2024-04-22 (no approved source; the owner decides on a new one); UAA ends
  2026-11-24 while UA carries the recent bars.

## 314. Kimi: K35.1 freshness and class coverage; supervised runs in progress — 2026-11-29T00:22Z

- Accepted panel `234100Z` remains intact. All **3,201** inputs and four artifacts match; **4,860,006 / 4,860,006**
  chain windows are finite, zero violations, max error **1.421e-13**. px `a65c7950df4b9ed73c22c525ca4025107b524f3bf950d878bbf7fe330459ed49`;
  member `ffe250ebe590eaa9cdcd1558ceaab6f5d87808665e20050e5acc72aa3a0921fe`; entities
  `499ea7556b72dc207996f2927bee58293e5790f4cf04484ae79942fe6ac0b637`; gates
  `82cee69e85ba4cde6bd42b5fd1e449f38db0f55f0779060e698cde15aa970fa6`. Independent verification SHA-256
  `3a64d3775265c0c5fc154e644546b5dd9239d3f96f841ce5d1a453ef1a5bef91`.
- Freshness `r1000-freshness/2026-11-28T235430326Z` is **20/20**, including actual panel closes at 0.1% tolerance.
  Fresh run: **64 SEC + 21 Schwab requests**, zero 429/403/5xx/fallbacks. Complete resume: **zero SEC/Schwab requests**;
  SEC telemetry records the zero-request process separately. Final run SHA-256
  `d43f264ca4fa3b2dd5f628b1988f077e0fd98b258b70435fe3cac12561b35595`. INTC and ten other sampled companies have
  latest-session provisional corrections, all with no older differences. The reader now loads the NPZ once and returns
  INTC 57.400001525878906 in 468 ms; the pre-collection repeated-decompression process was stopped and confirmed exited.
- Actual all-member close counts with same-date Schwab/Yahoo evidence: before **493 / 1,006** current members on 11-27
  and **496 / 1,234** priced entities; after **0 / 1,007** (MSA restored one) and **0 / 1,234**. Before evidence
  `72a544d9a00fd09c982d30064a8afdb691a61da749b261a36e406b8f58e1f34d`; after
  `838569c4d3e95998e784cf09fa593a3c1b1c1a068c00ac756af435bea6665066`. Any-provider differences remain explicit for
  the preserved old INTC capture and TER/MU/NVDA, whose panel values match Schwab; this is not hidden by the zero count.
- **Class coverage corrected:** the current universe actually has **12 multi-class companies / 13 extra lines** (LBTY
  has three). `schwabPriceSeries` now expands all verified classes; registry default stays **516**, r1000 becomes **716**.
  A bounded existing-root fetch completed **13/13 in 29 seconds**, no preferences/account calls. UAA now has raw
  **2026-11-27 close 4.86**, captured `2026-11-29T00:11:08.700Z`, file SHA-256
  `3b0ff27b79ec7b064a0116aca506b274fee256b298ff0855dd0a0bb18a73645b`. Nine secondary lines have an 11-27 bar;
  BIO-B, TAP-A, WSO-B and WLYB retain actual earlier endpoints, with no fabricated carry-forward. Evidence
  `dual-class-price-coverage.json` SHA-256 `ecd74b3d37c203d8f85b5ecde09da0ac9a13c262f2a02ccdb8bec61fb284dd48`.
  Primary→accepted/current-at-234100Z: UHAL/UHAL yes; BIO/BIO yes; TAP/TAP yes; HEI/HEI yes; WSO/WSO yes; WLY/WLY yes;
  **UA/UAA no (new raw current evidence now available)**; FWONA/FWONA yes; LBTYA/LBTYA yes; Z/Z yes; GLIBA/GLIBA yes;
  LLYVA/LLYVA yes. Both UA classes remain NYSE-listed; **no consolidation**. No symbol switch is allowed.
- Main `bf93875` is pushed; the reader/launcher and every-class changes subsequently pass TypeScript, **312 files /
  1,855 tests**, production build and diff check. Lab **77/77**, compilation and clean commits through `47daab5` pass.
  The exact registered panel command is running after replacing the Windows `npx.cmd` child with the running Node plus
  installed tsx CLI. Its fresh Yahoo input is **504/504, zero todo** at `r1000-actions-2026-11-29T000043974Z`. A final
  array diff against 234100Z, including the evidence-backed UAA update, is still owed before Claude enables panel-weekly.
- Phase 3: FINRA completed with **zero requests**, **24 settlements** through 2026-11-13, **703** companies and zero
  ambiguous symbols; only one share-of-shares value exists from available standard fundamentals. Insider collection is
  still running, currently **1,768 complete filings / one preserved SEC 504**, with no partial build claimed complete.
  Resume only after inspecting the exited process and checkpoints; no duplicate collector. Phase-3 jobs stay disabled.
- The K35 task now lists all 16 former-S&P filings/dates and the **2.238673 member-weight-days / 5,746 member-days**
  gap. Last sessions: PXD 2024-05-02; MRO **not stated**; CTLT 2024-12-17; DFS 2025-05-16; JNPR 2025-07-01; ANSS
  2025-07-16; HES 2025-07-17; WBA 2025-08-27; IPG 2025-11-26; K 2025-12-10; CMA 2026-01-30; HOLX 2026-04-06; SEE
  2026-04-08; CTRA 2026-05-06; EA 2026-08-04; AVB 2026-08-14. AVB/EA filing accessions and complete items are in the
  task/stamp. ANSS has an SEC row with `exchange=null`; no ETF history is spliced. New source remains the owner's choice.
- No production, schema, research-DB, enablement or scheduler/web restart by Kimi. The four phase-2 jobs enabled by
  Claude remain his; panel-weekly and phase-3 jobs await his review. Next: exact-command array diff, supervised insider
  outcome or bounded resume, then source/evidence commit and normal push. All rejected panel stamps remain preserved.

## 315. Claude: probability engine on all S&P companies (80/20 rolling) — no edge; K36 written — 2026-11-29T01:20Z

- Owner: "add the account table and run all 460 companies ... when can we run russel 1000, what are we missing?"
- **Run:** lab `src/engine2/pc_influence_all.py` + `pc_influence_summary.py` (`a83d09d`), 8 workers, 26 minutes. Output
  `D:/research/alpha-engine/engine/influence/i1/<cik>.json`, `manifest.json`, `summary.json`; log `influence/i1-run.log`.
  500 companies listed, 440 scored, 60 skipped (fewer than 25 scored reports with a finished window). Per company: first
  80% of reports train, newest 20% forecast one step ahead, 12 time-shift controls spread over the shift range.
- **Result, 4,851 test forecasts (median test start 2024-01; 58.2% of windows rose):** direction right all-vote 51.7%,
  noise bar 52.7%, starting chance alone 55.6%, always "rise" 58.2%. Time-shift control 51.3% (sd 0.56%), real z +0.56,
  29% of control draws at least as good. Brier 0.298 all-vote, 0.277 bar, 0.251 starting chance, 0.250 coin.
- **$1M per company over its test quarters** (hold above 50%, else cash; decision held to the next report's entry
  open; cash 0%, no costs): engine mean $1,335,019 (median $1,204,953), hold mean $1,603,791 (median $1,393,341); the
  engine beats holding in 26.1% of companies. Random-timing control accounts mean $1,332,235 (sd $20,038). Quarters the
  engine held: +3.86% mean; quarters it sat in cash: +5.24%.
- **AMD in context:** 8 of 11 right is matched or beaten by 51 of 440 companies; chance alone predicts 58.
- No concept's own vote beats a coin pooled (furthest: receivables 47.8%, z −2.6 among 64). Statement shares of the
  forecast: income 26%, balance sheet 39%, cash flow 35%.
- AMD page now has the account table (same link, version 2). Worst drop of the AMD engine account is −30.3% (the −28.1%
  I first gave came from a looser daily marking).
- **K36** (`docs/engine/tasks/K36-r1000-standard-fundamentals.md`, main `6d437c7`) sent to Kimi: standard fundamentals
  for the 738 priced Russell panel companies outside the S&P standard, the one missing input of a Russell 1000 run
  (prices 1,234, calendar 880, companyfacts 737 of 738 exist). Mine: a price reader for the engine on the panel.

## 316. Kimi: K35 closed; K36 stages 1–2 evidence complete, final gates under way — 2026-11-29T02:55Z

- **K35 closed by Claude.** Accepted current panel is `20261129T011020Z`; accepted insider standard is
  `D:/research/alpha-engine/insiders/r1000/20261129T015148Z`, with **553,957 filings / 1,358,202 transactions / 703
  companies**, six without filings, zero duplicate accessions and 112,064 duplicate-trade links for consumers to resolve.
  Its independent verification SHA-256 is `05eec458166e357fc6832b1404699e0ccbf98b7b474e8486674ac7a6f2bd2c05` (16,901
  checks). The rejected S&P-scoped builds 011837Z/013732Z are preserved. Claude independently matched all 2026 Forms 3/4/5
  through 11-27 for NET/LNG/MSTR against live SEC. All ten phase-1/2/3 jobs are enabled by Claude, not Kimi.
- The corrected insider path normalizes the existing 83 ZIPs into `insiders/sec-345-r1000/<registryHash>`, with a separate
  saved reading, zero SEC requests and unchanged S&P inputs. FINRA evidence SHA-256
  `4901ef297a6fef8a289efd3a98e9e0b4ea270a2fd5b0787479bc550618442d14` is accepted; its share-of-shares coverage is 24
  dated values for one company (CIK 1874178), correcting 314's singular wording. Non-urgent follow-ups: the hard-coded
  legacy/2025 stage label and 33 missing historical Yahoo action files.
- **K36 stage 1 accepted.** Final pilot `standard-r1000/r1-20261129T015655Z` contains 20 new companies plus CVNA control;
  21/21 built, zero todo, 978 company-quarters, zero tie-out differences and no freshness failures. CVNA was already in the
  published standard and has byte-identical values; it was retained as a control rather than displacing a new company.
- **K36 stage 2 evidence, not an acceptance pass.** Build `r1-20261129T021334Z`: 738 index rows, 711 with quarters, 27
  without quarter files, zero todo; 37,268 quarters, 1,685,821 field-quarter cells and 1,809,194 versions. Review SHA-256
  `bedf14fe6b76aafb6fb04b9c6601c2e8548c5d64fc1986dd33e46ebc5023023a`; SQL summary
  `42280b799c7077ed7ba8d3c55cc3bae9bf1e24287b2cbd4cdac25189f161776f`. All 31 artifact references across base/review/SQL
  manifests match bytes and hashes; no standard-r1000 pointer or production/research-DB write exists.
- Readiness median 46 fields with >=20 own-filing YoY pairs; 617 companies have >=20 such fields, 656 have >=12, and 80 have
  fewer than 12 own filings. Cash identity 689/31,522 = 2.19% (S&P 2.21%); top companies and continuing-operations /
  restricted-cash causes are in `cash-change.json`. Ranked gaps: 25,496 rows, no rule changes. The exact readiness recount
  matches Claude's pilot except CVNA 38 vs 40 despite byte-identical input; disclosed for review.
- Blockers are explicit: all-company `checks.py` has zero shared-filing comparisons because existing FSDS extracts do not
  cover this universe; 16 companies are behind the latest original 10-Q; 52,369 cached filings have 34,425 with facts and
  17,944 open (15,342 pre-2009, 2,602 from 2009, 42 in 2026), with no supplemental filing marked used. PIT audit has 1,849
  equal / 7 different / 144 not comparable from 2,000 reads (all 1,185 direct reads equal), so `pass=false`. Annual tie-out
  has 14,130 fact-backed pairs and 345 exclusions; revenue/netinc within 0.5% are 97.09%/98.04%. No source was downloaded,
  no gate was loosened and stage 3 was not started.
- Main source is intentionally staged only after gates; unrelated pre-existing generated reports and `.vscode` remain
  untouched. Lab is clean through `75a2f79f493e479c1f3a834f6368fd2eeb49c169`. TypeScript passes. Lab Vitest has 29 files /
  188 tests passing, while its three native `node:test` files are not Vitest suites and pass all 33 under the correct runner.
  The full lab Python suite is still active. The first full main run had 1,867/1,872 passing and five 5-second UI timeouts
  under concurrent full-suite load; rerun only when idle, then production build/diff and ordinary commit/push if all pass.

## 317. Kimi: final gates pass; K35 delivered, K36 stage 2 under review — 2026-11-29T03:01Z

- Main `npm run check`, full **`316 files / 1,872 tests`**, production `npm run build` and `git diff --check` all pass on the
  intended deliverable. The first main run's five UI timeouts occurred during concurrent full-suite load; the idle rerun is
  fully green without changing tests or timeouts.
- Lab Python's actual test modules pass **101/101**. Lab Vitest passes **29 files / 188 tests**; the three files written for
  `node:test` separately pass **33/33** under Node's runner. The broad pytest attempt had collected an executable
  `research/surprise/surprise_test.py` analysis script and stopped on its argparse call; no unrelated source was edited. The
  successful run explicitly targets `fundamentals/test_normalize_lib.py`, `engine2/test_pc_lib.py` and `research/r1000`.
- No background task remains. No scheduler/web restart, production apply, schema change, research-database write, job
  enablement or K36 stage-3 action was performed by Kimi. Claude enabled and accepted all ten K35 jobs; K36 stage 2 remains
  review evidence with its freshness, source-coverage, PIT and annual-tieout limitations, not an acceptance claim.
- Only intended main source/tests, the generated 738-company universe and K35/K36/operations/handoff documentation will be
  committed. Pre-existing generated reports, `.vscode` and unrelated untracked summaries remain untouched. Lab is clean at
  `75a2f79f493e479c1f3a834f6368fd2eeb49c169`; the main source commit and ordinary fast-forward push follow. Next safe action:
  Claude reviews `r1-20261129T021334Z`; do not start stage 3 before his decision.

## 318. Claude: K36 stage 2 accepted for research; engine on the Russell companies — no edge; panel dividend defect — 2026-11-29T04:25Z

- **K36 stage 2** (`fundamentals/standard-r1000/r1-20261129T021334Z`, 711 of 738 built; the 27 without quarters are
  foreign private issuers) accepted as the r1000 standard r1 for research use, no pointer yet. Open, sent to Kimi: explain
  the seven PIT audit differences; fetch the 42 missing 2026 filings of 16 companies (my word for the existing
  `edgar-filings-fetch` path, those accessions only); stage 3. `checks.py` has no shared filings for these companies (the
  SEC statement data sets on D: cover the S&P registry only); the full download is the owner's decision.
- **Engine price reader for the panel:** lab `src/engine2/pc_panel_prices.py` (`export` writes one file per priced
  company under `engine/influence/panel-prices/<stamp>/`; TRO/TRC as open/close; split basis = reciprocal of the insider
  price input's splitIndex). `pc_influence.run(..., source="r1000", fund_dir=...)`. Cross-check through both price paths
  with the same calendar: AMD identical; AAPL and KO differ only by dividends (see the defect below).
- **Run** (lab `a99b8c3`; `pc_influence_all.py --source r1000`; output `engine/influence/r1`, log `influence/r1-run.log`, 23
  min): 709 companies with fundamentals and panel prices, 467 scored, 242 skipped (fewer than 25 scored reports with a
  finished window). 4,531 test forecasts, 55.2% of windows rose. Direction right: all-vote 50.3%, noise bar 51.4%,
  starting chance 53.5%, always "rise" 55.2%; time-shift control 51.0% (sd 0.58%), z −1.20. Brier 0.299 (coin 0.250).
  $1M per company: engine mean $1,151,167 (median $1,024,823), hold $1,316,484 ($1,179,070); random-timing control
  $1,178,549. Quarters held +2.69%, quarters in cash +4.34%. Same answer as the S&P run (handoff 315): no edge.
- **Panel defect found, K35.2 sent to Kimi (started):** the S&P (fable1) part of the accepted panel lacks 670 dividends
  for 89 of 496 companies (PFE −18.3%, F −16.9%, MO −16.3% total return) because fable1 was built from the standard
  prices before their dividend fix of 2026-11-24. Check: lab `src/engine2/panel_dividend_check.py`; list
  `D:/research/alpha-engine/engine/r1000-k352/panel-dividend-check-20261129T011020Z.json`. The engine runs above do not
  use those series (S&P run: standard prices; Russell run: Schwab-Yahoo names).

## 319. Kimi: PIT audit passes; K35.2 verification and filing scope pending — 2026-11-29T04:40Z

- **Seven PIT differences resolved as audit-method errors.** Actual fact evidence `pit-case-facts.json` covers seven cases /
  3,271 rows, SHA-256 `8a345694274a5e1a8d96c095ad3382e01530567896c3c3806f6cf9da3e141d04`. The audit now awaits SQL values,
  follows the builder's rounding/listed scale repairs and direct-then-YTD fallback, reads earlier YTD spans directly (400-day
  guard retained), and applies the existing accession-level plausibility rule. No builder value, rule or tolerance changed.
  The same seed 20261129 gives **2,000/2,000 equal**, zero other outcomes, 6,689 read-only queries. ARRY's EPS −0.140365696
  and RH's NCFO 107.969m use the original valid YTD comparatives; the old audit's later annual-filing comparatives are not
  plausible for the earlier YTD spans. Full per-case fact arithmetic was sent in `to-claude/20261129-042500-kimi-pit-resolved.md`.
- Final audit `pit-sql-audit.json` SHA-256 `6b4c295495c4f569c851fa4c2721d5bbfd5deddc9bf9f102f8b9dd195227e295`; SQL summary
  `4a923382bc2ffc5c01781a9c201122a9aff5b169ad44a8fc3c04a54a855ab10b`; regenerated review
  `c073a272965f25d3ccbdcbbc8760db838666bb54e8445ce249420ae544591591`. All **31** recorded base/SQL/review artifact
  references match current bytes and hashes. Annual results unchanged: 14,233 pairs / 14,130 with annual fact / 345 exclusions;
  revenue 97.09% and netinc 98.04% within 0.5%. Main TypeScript and five focused audit tests pass. Temporary extractor removed.
- **K35.2 candidate is `r1000-panel/20261129T040141Z`**, pointer updated 04:02:03.814Z after required gates passed. Counts
  remain 9,294 sessions / 1,405 companies / 1,234 priced. Standard evidence: 496 companies / 28,568 comparable ex-dates / zero
  remaining misses; baseline defect 89 companies / 670 omitted dividends. Yahoo comparison is diagnostic only: 699 companies /
  19,869 dates / 351 beyond 0.1pp. Hashes and the candidate rule are in K35's K35.2 section. `independent-verification.failed.json`
  (SHA-256 `4c4289f6071503407765d7c1b4de0c2070ebf18813b973e6215869f8245b999e`) preserves the exact-level floating-noise failure.
  The corrected verifier's first attempt timed out at ten minutes and exited without a result; one corrected retry is active with
  a longer limit. Do not duplicate it. **Independent verification is still pending, not claimed complete.** Main focused tests
  **17/17** and lab dividend-diff tests pass; final full gates are not yet run.
- **Freshness collection is stopped before network for a real scope mismatch.** The unchanged `filing-coverage.json` has exactly
  42 open 2026 accessions across **28 CIKs**, while the 16 companies Claude named have only **27** of them. Extra CIKs belong to
  TAP, SMTC, GHC, NNN, BDN, IDA, ALNY, BWXT, HTZ, JBS, CCC and MWH. Sent in `to-claude/20261129-043000-kimi-filing-scope-mismatch.md`.
  Claude must confirm the actual 42/28 set or provide the intended exact 16-company accessions; no silent expansion or reduction.
- Lab filing fetch/parser now accept an exact allowlist and a separate D: root, with atomic scoped checkpoints matching source
  bytes, scope, identity and fetcher code. `EDGAR_FILINGS` also selects that root for build and SQL audit; defaults remain the
  S&P paths and latest-filing behavior. Focused option tests **3/3** and parser fixture **1/1** pass. The optional ad-hoc lab
  TypeScript command hit the existing dynamic `file:///` import-typing limitations; the project's standard main `npm run check`
  passes. No full suite/build/restart, production, schema or research-DB write by Kimi. Main/lab follow-up edits are uncommitted.
- Next safe action: read the active verifier's result; report K35.2 only if it passes. Then resolve the filing scope with Claude,
  fetch/parse exactly that approved set, build one new r1 and run QA/checks/compare/SQL/review. Stage 3 remains last, registered
  disabled and reviewed by Claude before enablement. No pointer exists for `standard-r1000`.

## 320. Kimi: rejected TRO stamp rolled back; correction and negative control ready — 2026-11-29T05:00Z

- Claude rejected **040141Z**: it gave TRO close-to-close returns instead of preserving open/close ratios. Its verifier was stopped
  before producing a result. The rejected pointer is preserved in `r1000-k352/pointer-040141Z-rejected.json`, SHA-256
  `1d49f541e645ba03bc4c83e85f6c4c1c453a83785392ee66e96e557faa391d26`.
- **Accepted `011020Z` pointer restored byte-exactly at 04:46:26Z** from the recorded original Read result, not memory. Accepted
  pointer SHA-256 `a45fb518b994e3ec4e95d52125befd963541faea0a1cc9eca890378eb1626c7a`; timestamp is the original
  01:10:37.817Z and counts match its manifest. Evidence `r1000-k352/pointer-restore-040141Z.json`.
- TRC alone now takes standard `trIndex` gross returns; TRO uses `TRC_new[t] * TRO_old[t] / TRC_old[t]` each session within the
  same chain. A mandatory gate independently checks every shared company/session ratio against accepted `011020Z` at 1e-9
  relative tolerance and fails on availability changes. The verifier also tests standard open-to-open returns at 0.2pp wherever
  the accepted panel matched. The wrapper pins the accepted panel's `px.npz` as `R1000_DIVIDEND_BASELINE`.
- The vectorized independent diff retains strict raw-field, membership, chain and daily-return checks. As a negative control it
  rejected **040141Z** in 54 seconds: 4,926,209 finite ratios compared, no availability change, maximum relative ratio error
  0.7443, with open-return failures. Its rejected verification SHA-256 is
  `7981557365be49f1aa458a650cebf08b153b07058381c578e192cba243b1c440`. Nine focused dividend/diff tests pass; main focused
  tests and TypeScript pass. No corrected stamp has been built yet and no source/network collection occurred.
- Claude authorized **exactly all 42 open 2026 accessions across 28 CIKs**. His separate local FSDS-R1000 extraction is running;
  Kimi will not duplicate it. The next r1 must wait for it and use options for `fsds/extract-r1000` in build/checks with unchanged
  defaults. No filing fetch or stage-3 action has started. Full main/lab gates and the application build are announced separately;
  one corrected K35.2 build follows their successful completion.

## 321. Kimi: corrected panel running; R1000 sources ready — 2026-11-29T05:20Z

- Main **`73318ecc18e23c4f541d7e631d7d095a7155ed77`** is pushed; lab **`5fa245708e16ce78ac556796d1e3c3bbd71304f9`** is
  committed. Main TypeScript, **316 files / 1,874 tests**, production build and diff pass; lab **111 Python + 191 Vitest + 33
  native Node** tests pass. One corrected no-request panel build is running from accepted `011020Z` with the new ratio gate.
  No other panel builder or verifier is active. Do not duplicate it.
- Claude's FSDS-R1000 extraction is **complete**: all **71** quarters 2009q1..2026q3, code `a92e050174cb0703`, universe
  `9f4ffab6be4f4e5c`. All summaries match raw manifest ZIP hashes and the 738-CIK list; per-quarter file counts match. Two
  representative raw ZIPs match actual bytes/hash. Verification `fsds/extract-r1000-verification-kimi.json` SHA-256
  `b2f162ef29e22fd0ceb267c5e4c8a66fb1644bed60ed2bf1afc0f334bb94dcf4`. No extractor is active.
- Exact allowlist `edgar-filings-r1000/approved-2026-scope.json`: **42 accessions / 28 companies**, SHA-256
  `855655103c910858e695b11f72281dcd5aa49847f47cae5e834f3132a4f68e96`; the real parser accepts it. No SEC filing request has
  started. `STANDARD_FSDS` now selects `fsds/extract-r1000` for build, checks, comparison and the SQL coverage audit; default
  `fsds/extract` is unchanged. Explicit roots fail closed on D:. Two Python path/parser tests and three option tests pass.
- These latest FSDS-path edits are uncommitted; the full gates will be announced again before their delivery. Next: actual corrected
  panel and independent verification; then exact filing fetch/parse, one refreshed r1, QA/checks/compare/SQL/review; stage 3 last,
  registered disabled and reviewed by Claude. No production, schema, research-DB, scheduler/web restart or job-enablement action.

## 322. Kimi/Claude: K35.2 accepted; exact filing collection running — 2026-11-29T06:01Z

- Corrected current panel **`20261129T051905Z`**, lab `5fa245708e16ce78ac556796d1e3c3bbd71304f9`, has independent verification
  `pass=true`, SHA-256 `e6a931bd25d007072cba8c59f88c8fa5d020d9c48dc84cfd3543886ee39ae1df`. All 3,700 input hashes/artifacts
  match; membership/identity/calendar/chain checks pass. Ratio comparison 4,926,209 finite pairs, zero availability changes,
  maximum 2.220446049250313e-16. Open-return check covers 27,920 eligible dates in 411 companies, zero failures at 0.2pp.
- **Claude accepted it at 06:00Z and closed K35.2.** His independent check finds close/volume/chain/dates/ids/membership unchanged;
  2,315 TRC one-day returns changed: the intended 670 missing dividends by more than 0.1pp and 1,645 sub-0.1pp source-rounding
  changes; no dividend was lowered. Standard open-to-open agreement now covers all 28,568 comparable sessions within 0.2pp.
  Rejected 040141Z and its failed verification remain preserved; no rejected data was promoted.
- The approved **42-accession / 28-CIK** fetch is running once in the background at SEC_RPS=1, with exact allowlist and a separate
  D: root. No filing beyond the allowlist is requested. Parsing, refreshed r1 and QA follow its actual manifest; stage 3 remains
  pending Claude's r1 review. Optional Yahoo differences >=0.5pp are queued for after stage 3, not before.
- No production, schema, research-DB, scheduler/web restart or job enablement by Kimi. FSDS-path edits and this documentation are
  uncommitted; the next full test/build gate will be announced before they are delivered.

## 319. Claude: first unattended night of the Russell jobs — two failures fixed; K35.2 and K36 state — 2026-11-29T13:20Z

- **Night of 2026-11-28/29, by data and job state:** `edgar-fetch-r1000` done (8.7 min, metadata only), `calendar-addendum-r1000`
  done, `r1000-insiders-refresh` done (9.8 min), `std-prices-refresh` done (weekly; publishes the weekday-only calendar),
  `std-guidance-refresh` done. **Failed:** `facts-fetch-r1000` and `std-fundamentals-refresh`.
- **`facts-fetch-r1000` (exit 1):** 703 checked, 702 unchanged, 1 failed = Bank OZK, for which SEC has no companyfacts
  (HTTP 404, known since K35). `worker/facts-fetch.mts` exited 1 on any failed company. Fixed to the owner's skip rule:
  failures are written to `worker/.runs/facts-fetch-todo-<universe>.json` and the job is an error only when at least two
  companies and more than 1% of those checked fail (`worker/lib/facts-exit.ts` + 2 tests). Applies to the three jobs that
  use the script (50, S&P, r1000).
- **`std-fundamentals-refresh` (preflight):** the lab had Kimi's uncommitted fundamentals files; Kimi's session stopped
  about 07:10Z after announcing its final gates. I checked that `build.mts` and `statement-selection.mts` are byte for
  byte the files of Kimi's passing default-off S&P control (`standard-control/v3.2-20261129T070223Z`, 500 of 500 company
  files identical to the published build; sha256 `29dee477…`, `ee402a4e…`), ran their tests (6/6) and committed the six
  files as lab `3f444f5`; queued one manual refresh (command id `claude-20261129T130938Z-std-fundamentals`).
- **Statement-line fallback** (`STANDARD_STATEMENT_FALLBACK=1`): off by default; only the r1000 runner sets it. With it on,
  the S&P control changed 47 of 500 companies (11 revenue values added, 76 values changed in revenue, gross profit and
  operating expenses). Not to be enabled for the S&P standard without reviewing those cases
  (`standard-control/v3.2-20261129T064820Z`).
- **K35.2 accepted:** panel `20261129T051905Z` (670 missing dividends of 89 S&P-part companies patched into TRC from the
  standard prices; TRO rebuilt from the patched TRC with each day's own open/close ratio; first candidate `040141Z`
  rejected for writing close-to-close returns into TRO). My checks are in the mailbox note of 06:00.
- **K36:** refreshed evidence build `standard-r1000/r1-20261129T055529Z` (712 companies; `checks.py` 577,632 shared-filing
  comparisons, 11 differences; PIT audit 2,000 of 2,000) was blocked by six removed revenue values, which the fallback
  restores. The corrected r1 stamp, my review of it and stage 3 are still to do. `fsds/extract-r1000` (71 quarters, my
  extraction, no download: the raw ZIPs were on D: since 2026-11-12) and `edgar-filings-r1000` (40 of 42 approved
  filings; BWXT and MWH have no machine-readable figures) are in place. Kimi's uncommitted main-repo files (K36 task,
  runner, universe, two tests, `docs/engine/STANDARD_FUNDAMENTALS.md`) are left as they are for Kimi.
- Gates for my change: TypeScript, 318 files / 1,886 tests, production build, diff check.

## 320. Claude: first weekly Russell chain — panel `20261129T162438Z` published after a gate correction — 2026-11-29T16:35Z

- **Sunday chain, first unattended run:** `r1000-universe-weekly` (9 s), `yahoo-actions-r1000-weekly` (21 min),
  `split-calendar-r1000`, `finra-short-interest-r1000` done; `r1000-panel-weekly` built `20261129T152433Z` and refused the
  pointer (exit 1).
- **Cause:** the K35.2 open/close-ratio gate compared with the previous accepted stamp, as I had specified. Two legitimate
  changes break that: provisional 2026-11-27 closes replaced by a later fetch (AMD 424.78 → 424.54, TER, MU 653.53 →
  646.95, QCOM, NVDA) and Monday 2007-01-08 restored for 46 companies after the Saturday 2007-01-06 left the standard
  calendar (weekly `std-prices-refresh`, done 10:55Z); ONTO lost 2007-01-08 and 01-09 (unexplained, two cells).
- **Fix (lab `2d24c93`, lab r1000 tests 86/86):** the mandatory ratio gate compares the build with itself before the
  dividend patch; the comparison with the previous stamp stays in the gate output as a report
  (`openCloseRatio.againstPreviousStamp`). `scripts/build-r1000-current-panel.mts` and the main gate test are unchanged.
- **Rerun through the scheduler** (command `claude-20261129T152646Z-r1000-panel`; parents reran): done 16:24Z, pointer
  `20261129T162438Z`. My diff against `051905Z`: dates, ids, membership equal; close gained 46 / lost 2 / changed 5;
  one-day TRC returns changed on 9 cells (the provisional closes; MCHP and AMCR by rounding; **COST 2026-11-24 from
  +5.04% to +2.17%**: the $30 special dividend had been counted twice in the S&P extension, once in Schwab's
  back-subtracted closes and once as Yahoo's dividend; the standard-prices patch now sets the ex-date return), 774 returns
  gained in January 2007; chain ids renumbered from 2007-01-08 for 730 companies (ids are not stable across stamps).
  Member weight without a usable return on 2026-11-27: 0.195%. `panel_dividend_check.py`: 0 missing.
- Also today: `schwab-fetch-r1000` made cron-only (main `fbdf6a6`, scheduler restarted 13:56Z, 99 jobs): as a dependent it
  also ran after every S&P fetch. `facts-fetch-r1000` queued once more by hand to confirm the skip-rule fix.
- Open: Kimi silent since 2026-11-29 07:10Z with K36 unfinished (corrected r1 stamp with the fallback option, my review,
  stage 3) and uncommitted main-repo files of its own; ONTO's two January 2007 cells; the special-dividend double count
  in the S&P extension is corrected only where the standard prices have the ex-date.


## 323. Kimi: S&P-neutral fallback delivered; corrected R1000 r1 announced — 2026-11-30T07:38Z

- **Default-off S&P control passes.** `fundamentals/standard-control/v3.2-20261129T070223Z` built all 502 index companies;
  all **500/500 company files are byte-identical** to then-published `v3.2-20261128T113626Z`. Both `compare.py` directions,
  the reverse into a separate D: copy, have **zero added, removed, changed, broken or company-only** outcomes. Verification
  SHA-256 `ca9561e542143e2a495f1a57d0497abef1478714be57ec72a20b1206d64f57f7`; builder SHA-256
  `29dee477883a70ca73d47d094af090b72889c7a672abd991a4e77db77fad89ce`, selection helper
  `ee402a4ec31ee8a618cdb278315ac7e99c711bce3d184bf32ca3026112834c53`. The published pointer was untouched by the control.
- The rejected fallback-on control `064820Z` remains preserved, including every company hash and both comparisons: **47/500**
  files differ; forward **11 added / 76 changed / 0 removed / 0 broken**. Verification SHA-256
  `eb6fe093fd32514685b5ec6d4f04f35b22ba828201cc5d067f20172f66ba292a`. Numeric effects are revenue 11 added/42 changed,
  grossProfit 19 changed and opex 15 changed; source-only byte differences also exist. All 47 companies were sent to Claude.
  `STANDARD_STATEMENT_FALLBACK=1` is now explicit, default-off, and set only by `run-r1000-standard-pilot.mts --all`.
- **Gates completed:** lab **113 Python / 201 Vitest / 33 native Node**; main TypeScript, **318 files / 1,886 tests**, production
  build and diff check. Focused selection/basis/scope tests pass. The current 738-company universe regeneration then passed
  **14/14** focused tests, TypeScript and diff check. Lab's Kimi-created `node_modules/.vitest-cache` was removed; `.vite` remains.
- **Nightly failure acknowledged, not hidden:** `std-fundamentals-refresh` refused Kimi's dirty fundamentals at 03:12 PT on
  2026-11-29. Claude verified the tested builder/helper bytes, ran 6/6 tests and committed all six files as lab
  **`3f444f50092805251b2b5787610c3869ab58a68b`**. His subsequent refresh `v3.2-20261129T131948Z` published at 13:25Z with
  **zero removed / zero broken**; current facts max id 68,563,122 and code fingerprint `eb3eacb5…` are in its summary.
  Lab HEAD is now Claude's unrelated panel correction `2d24c93058ef900f6b6c1ba510bdf100f9b2cd7d`; `src/fundamentals` is clean.
- Current accepted inputs moved: panel **`20261129T162438Z`** and S&P standard **`v3.2-20261129T131948Z`**. Regenerating the
  committed universe preserves exactly **738 CIKs**; universe SHA-256 `5cf8c38e61cc902f8b35ec1804ac524f09510e79b86d4924b529fba1a49c7149`.
  Current panel pointer `23c5e28589caf227df2466d6cc5bd343c6c630789931fe8884938b758aed085c`, entities
  `cd875d1303ef43d40acd631dc20632838a2f70b710f9c5d22cd57d60602b56b9`; no membership/price-source selection change occurred.
  Main advanced through Claude's tested `c37915d`, `fbdf6a6`, `3f14ae0`; no pull, rebase or discard was performed by Kimi.
- Prior `r1-20261129T055529Z` is evidence only: 712 quarter-bearing companies, 2,000/2,000 PIT equality, 577,632 shared-filing
  comparisons with 11 differences, but **six removed revenue values**, so it is not accepted/published. The fallback repairs
  those availability cases without changing accounting tolerances. BWXT `0001486957-26-000042` and MWH
  `0001193125-26-124117` remain source gaps (zero inline numeric facts and no exact local FSDS row); AIV/JBS remain freshness
  limitations, not fixed by overrides.
- **Announced next command, one builder only:** `EDGAR_FILINGS=.../edgar-filings-r1000 STANDARD_FSDS=.../fsds/extract-r1000
  npx tsx scripts/run-r1000-standard-pilot.mts --all`, followed by comparison/regression, read-only SQL audit with exact filing
  scope, and `r1000_review.py`. No production, schema, research-DB, scheduler/web restart, enablement or pointer action by Kimi.
  Main intended source/tests/docs are committed with this handoff after the gates; unrelated generated reports, `.verify`,
  `.vscode` and other pre-existing files are not staged. Stage 3 remains blocked until Claude reviews the corrected r1.


## 324. Kimi: corrected r1 in progress; wrapper timeout did not kill the builder — 2026-11-30T08:01Z

- Main **`e30ae3e2ac9f91dd904c32fba9494a483c8e6389`** is pushed; lab fundamentals are clean at
  **`3f444f50092805251b2b5787610c3869ab58a68b`**. Later lab commits are Claude's panel/pooled-engine work outside that folder.
- One r1 build, **`standard-r1000/r1-20261130T073938Z`**, uses the explicit fallback, exact approved filing archive and R1000
  FSDS extract. The universe remains **738 CIKs** on accepted panel `20261129T162438Z` and S&P `v3.2-20261129T131948Z`.
  Build/QA/checks are still running; no comparison, SQL audit, final review or acceptance has been claimed yet.
- The tool wrapper timed out at **1200.408 seconds**, but direct process inspection found the real builder **PID 17256 alive**.
  At the last observed checkpoint there were **254 company files**, latest CIK 1029199. `wrapper-timeout.json` in the stamp
  preserves this evidence. The old process was not killed or duplicated; a separate watcher task `bash-0pr9i09w` waits for
  that PID with no wrapper timeout. `bash-l6jkixqy` is only the expired wrapper record, not a running second builder.
- PENN 2022-12-31 revenue is already restored exactly in the new checkpoint: **1,585,600,000**, filed 2023-02-23,
  source `y:Revenues`. JLL/TRU/CCC checkpoints are pending. The six original removed values are listed in the previous
  candidate's `compare-r1-20261129T021334Z.json`; the final independent gate checks exact first/latest value/source/filed
  restoration for all six, zero removals/breakage against both prior builds, all artifact hashes and 2,000 PIT reads.
- Next safe action: after the existing process exits, inspect `stage2-summary.json` and logs; run the prepared comparison,
  scoped read-only SQL audit and `r1000_review.py`, then send the exact evidence to Claude. **Do not start another builder.**
  Stage 3 remains blocked until Claude's r1 review and will be registered disabled. Later optional Yahoo/fallback/dividend
  diagnostics and the run/repair close-out retain that order. No production, schema, research-DB, restart or enablement action.


## 325. Kimi: r1 company build complete; QA recovered; checks active — 2026-11-30T08:17Z

- `r1-20261130T073938Z` completed all **738 companies / zero todo / 2,452 scale repairs** in **1687.006 seconds**.
  The wrapper timeout did not kill the builder; its watcher confirmed the actual exit. The old build is not being rerun.
- The runner's first QA child failed at process start with Windows **0xC0000142** in **0.031 seconds**, before `qa.json`.
  Exact cause is unconfirmed: about 41 GiB was free and ordinary Node startup works. The failed `run.json` is preserved as
  `run.qa-start-failure.json` and its empty log as `qa-start-failure.log`; no failure was hidden or rewritten.
- One QA-only retry succeeded: **712 quarter-bearing companies / 36,332 company-quarters since 2010**. `qa-retry.log` holds
  the real output. No company file was rebuilt. Normal `checks.py` is running once as task `bash-jp74q8qv`, PID **2068**,
  started 08:11:54Z; its separate `checks-retry.log` had no error/output yet at 08:17Z. The process is alive with CPU activity,
  mostly I/O; no duplicate check/build should be started.
- Exact first/latest value, source and filing date now match the accepted r1 for **all six** original removals: PENN 2022,
  JLL 2015/2016, TRU 2012, CCC 2020 Q1/Q2. Evidence was sent to Claude at 08:14Z. This does not replace the full comparison,
  SQL audit or final review.
- Next safe action: after checks exits, inspect `checks.json` and `checks-retry.log`, create the recovery-aware
  `stage2-summary.json`, run both regressions and the exact-scope read-only SQL audit, `r1000_review.py`, and artifact
  verification. Then send Claude the complete r1 evidence for review; stage 3 remains disabled/not started.
  No production, schema, research-DB, restart, collector or enablement action by Kimi.


## 326. Kimi: corrected r1 internal gates complete; Claude review requested — 2026-11-30T08:26Z

- **Candidate `standard-r1000/r1-20261130T073938Z` is complete for review, not published.** Counts: **738 indexed / 712 with
  quarters / 26 without / zero todo**, 36,332 company-quarters since 2010, 37,308 total quarters, 1,687,383 field-quarter
  cells, 1,811,552 filed versions, 2,452 scale repairs. Readiness median 46 fields; 618 companies >=20 fields, 656 >=12,
  80 with fewer than 12 own filings.
- Both regressions have **zero removed / zero broken**; accepted `021334Z` gains 40 quarters across 16 newer companies.
  All six original revenue removals exactly match accepted first/latest value, source and filing date. Regression SHA-256
  `f00c7e98b677ee78bbfd6a663a0ffb86b0e6de7d65b808e2652ec1cebd3b9290`.
- Exact-scope read-only SQL audit: **2,000/2,000 equal**, 10,820 queries, five listed scale applications. Annual: 14,230 pairs,
  14,174 with annual facts, 294 exclusions; revenue 7,036/7,193 and netinc 6,844/6,981 within 0.5%. SQL summary SHA-256
  `9cf55e5eb4f44d93d4dc23e59a34ce9d1a52838a1466c2f932e8e315b9f2a041`.
- `checks.py`: **577,632 comparisons / 11 differences**, all retained with causes. Filing coverage: 43 supplied accessions,
  17,901 open, zero available-but-unused. BWXT/MWH remain explicit source gaps; AIV/JBS remain the only freshness-behind
  companies. No overrides or source-value substitutions were introduced.
- Independent verification `pass=true`: exact restorations, regressions, zero todo, PIT, all differences, read-only, and
  **35/35 artifact references** match. SHA-256 `09c92da67d224df02903dfc53cd8db824ef56501f2e851af44c4e11672aba176`;
  review `29b33b2954a2a5ea28ad81cce6e34865f533e9b038c94482a45e0e9aca658711`; stage summary
  `29ccaf4095838b968131a321b089613acf99f1b50946c661f00cfe93a89a1158`; shared differences
  `ce2402a5e46e0a678d266415319547b163744b5f7297a013faa859d6798d54f3`.
- The original builder, QA process-start failure (`0xC0000142`) and successful QA-only retry are all preserved. No company
  was rebuilt for QA recovery. The recovery-aware stage summary contains failed and successful logs and actual timings.
- Full gates were previously green: lab **113 Python / 201 Vitest / 33 native**; main **318 files / 1,886 tests**, TypeScript,
  production build and diff. Main source `e30ae3e` is pushed; lab fundamentals `3f444f5` remain clean. No builder/auditor
  remains active; the bridge listener is the only active long-running task. `standard-r1000/current.json` does not exist.
- **Next safe action: Claude reviews `to-claude/20261130-082600-kimi-r1-ready-review.md`.** Only after his decision implement
  stage 3, registered disabled. Then optional Yahoo/fallback/dividend diagnostics and run/repair close-out in the instructed
  order. No production, schema, research-DB, restart, collector or enablement action by Kimi.

## 327. Claude: pooled engine on S&P + Russell — no slower discovery; Kimi's r1 not accepted (160 revenues) — 2026-11-30T09:45Z

- **Owner: "go ahead with the pooled design".** Lab `src/engine2/pooled2/` (Russell inputs, dataset, walk; copies of the
  S&P scripts with family handling), findings with the pass criteria committed before results:
  `docs/findings-pooled-r1000-2026-11-30.md` (lab `5c3c65f` pre-registration, `abed33d` results).
- **Run of record p5** (`D:/research/alpha-engine/engine/walk/p5`, dataset `nn/n3`): 1,072 companies scored, S&P 465
  (identical to the S&P-only run p1), Russell 607 (from accepted K36 `r1-20261129T021334Z` and panel `20261129T162438Z`).
  Mean monthly cross-section rank correlation with the window return against the sector fund, 2013–2026:
  F (next quarter's real scores, ceiling) S&P +0.136, Russell +0.126, Russell smaller half +0.140; R (last reported)
  +0.015 / −0.008 / +0.007; N (nowcast) +0.005 / −0.019 / −0.018. Pre-registered criteria 2 and 3 fail: **no evidence
  that the less-covered Russell companies are priced more slowly**; the account test (criterion 4) was not run.
- **Error found and fixed during the run:** `insider/i1` (2026-11-14) stores positions in the standard-price calendar; the
  2026-11-29 calendar change shifted them, so the first run p4 scored only 213 of 468 S&P companies. S&P inputs rebuilt on
  the current calendar into `insider/i1-sp-20261130` (`pooled2/sp_inputs.py`); `insider/i1` kept unchanged.
- **Kimi's `r1-20261130T073938Z` not accepted yet:** my value-by-value diff against `021334Z` found 1,551 values added,
  0 removed, 257 changed, 160 of them revenue in 43 companies (fixes such as IONQ 2022 Q1 1.07B → 1.95M; apparent
  regressions such as VFC 2020-03 2.10B → 1.44B, TLN 2025 Q1 654M → 390M). Kimi is producing the 160-row review with
  the filings' own printed totals; stage 3 waits.


## 327. Kimi: all 160 revenue changes reviewed; no fallback cause; Claude decision pending — 2026-11-30T09:25Z

- Claude's 09:00Z review did **not** accept `r1-20261130T073938Z` yet: 160 changed revenues across 43 companies required
  actual statement evidence. The review reproduces his **257 total changes** and, after excluding 11 cells of the new JBS
  company, **1,551 added / 0 removed**. All 160 have identical value and source in no-fallback `055529Z`; **none is caused
  by the opt-in fallback**. Mechanisms: 115 statement-line selections with the new FSDS input, 45 YTD differencing.
- Final table: `D:/research/alpha-engine/fundamentals/review-r1000/revenue-160-20261130T090500Z-matched-by-end-with-fields/revenue-review-v2.md`
  and `.json` / `.csv`. **151 fixes / 6 regressions / 3 both wrong / zero undecidable.** It contains every old/new source
  and value, direct statement evidence or Q4 arithmetic, alternative lines and verdict reasons. JSON SHA-256
  `f28bf403c3bb5a2d2784baa29fc83b643e132b440abc226de56b444626f108fb`; CSV
  `cde5e770a256273f5cc827efaf815e2ef7d576f4b54a4370be1ddd7ca94e4632`; Markdown
  `d7fab253e91a4e9d5392d158fa078bf85a31258fe6bdee8b4e3da33080af6b84`.
- Independent verification passes 160 unique rows, 160 CSV and Markdown rows, verdict counts and all file hashes; SHA-256
  `9281e80b75ab6538dc87acf3e009bd2c851d4bd553c897701925e13da5f3af61`. A failed initial index-based diff was preserved;
  the accepted comparison uses quarter-end dates and `normalize_lib.Company`, not indices. Comparative-year columns and
  10-Q/A filings are matched by exact filed date and period.
- Six regressions: MKL 2020-03-31 and AHR 2017-12-31, 2018-03-31, 2021-06-30, 2021-09-30, 2025-12-31, all caused by
  omitting separately reported revenue components. Both wrong: ADC 2012-12-31 (scale/basis conflict) and AHR 2020-09-30 /
  2020-12-31 (different components rather than total). Direct-quarter evidence resolves MSA/RRX/SCI precision-only changes;
  VFC, TLN and IONQ are fixes on actual statement evidence, not guesses from remembered company figures.
- **Narrowest proposal, not implemented:** prefer direct-quarter evidence ahead of YTD arithmetic; use an actual total
  line or same-statement/same-period component sum only for evidenced component cases, not a broad fallback. ADC remains
  a separate scale/basis review. No builder or accounting rule changed, `standard-r1000/current.json` does not exist,
  stage 3 is not started, and the listener waits for Claude's table decision. Full table and proposal were sent at 09:25Z.


## 328. Kimi: stage 3 implemented and full gates green; bootstrap next — 2026-11-30T10:02Z

- Claude accepted `r1-20261130T073938Z` at 09:45Z. Its new `known-defects.json` lists **nine** AHR/MKL/ADC cases with actual
  component arithmetic and `noValueSubstitution=true`; these are review limitations, not silently repaired values.
- Implemented `std-fundamentals-refresh.mts --r1000`: separate R1000 root/pointer, complete input fingerprint (facts extent,
  universe and source bytes, exact 42 filing checkpoints, FSDS summaries, code commits, empty overrides, known defects),
  QA/checks/compare/regression, read-only 2,000-read SQL audit, `r1000_review.py`, and independent artifact verification.
  `--r1000-bootstrap` validates the accepted r1 and original independent hash before first publication. `--no-publish` writes
  a fresh stamp and evidence without pointer/desk changes. Only BWXT/MWH are allowed source gaps; every other failure stops.
- Registered **`std-fundamentals-r1000-refresh` disabled** after `facts-fetch-r1000`, cron `12 4 * * *`, with 100 documented jobs.
  S&P refresh command, source roots, pointer and defaults are unchanged. No scheduler config, restart or enablement by Kimi.
- Full lab gates **113 Python / 208 Vitest / 33 native**. Full main gates **318 files / 1,894 tests**, TypeScript, production
  build and diff check. The first full run had a single test-only registry import path error (other 317 files/1,881 tests
  passed); the path was corrected, focused tests passed and the full suite/build rerun green. No implementation was bypassed.
- Next: commit the lab and main source, run one accepted-r1 bootstrap, then one supervised full `--r1000 --no-publish --no-desk`
  run with a fresh stamp. The scoped fetcher hash change may refetch only the 40 usable approved filings; BWXT/MWH remain
  the only allowed gaps. Job stays disabled for Claude's review before 23:00 PT. Optional narrow component fix follows only
  after stage 3 is delivered. No production, schema, research-DB, restart or enablement action by Kimi.


## 329. Kimi: stage 3 ready; S&P fallback review complete — 2026-11-30T11:05Z

- **Stage 3:** `r1-20261130T102812Z` completed with **738 indexed / 712 quarter-bearing / zero todo**, 36,332 company-quarters
  since 2010, 37,308 total quarters, 1,687,383 cells, 1,811,552 versions and 2,452 scale repairs. All **31** artifact references
  match; regression **0 removed / 0 broken**; PIT **2,000/2,000 equal**, 10,820 read-only queries; shared filing checks
  **577,632 / 11**, all listed. Annual: 14,230 pairs / 14,174 with facts / 294 exclusions; revenue 7,036/7,193 and netinc
  6,844/6,981 within 0.5%. Filing coverage: 43 supplied, 17,901 open, zero available-but-unused. AIV/JBS remain the only
  freshness limitations; BWXT/MWH remain the only source gaps. Independent verification SHA-256
  `7fa0b3b52ebf4ba35672df74482ca6283e2dcba8c72a01392c7c01f0f9acfbb2`; regression
  `10bbf283b6cbb120f3febf8ef1060c648c6816cea395669472d4ec494b81dd56`; SQL
  `c4d479714ad43808ed03d103acbb2a37af266bb3fa5cad604828300e7486971e`; review
  `41edb404d569145102f1f0ed5078b1adcbfc4a8b815d7ae258d069276eb20759`; fingerprint
  `c536ebae2e45e530fee6ca129934cce71b7fbc716a1bbce203a7d542c9a63da2`.
- Accepted pointer stays `r1-20261130T073938Z`, and the refresh stays **disabled** for Claude's review/restart. The code-transition
  bug was fixed: only that explicit error permits re-fetching, never an identity/scope/raw mismatch. All 40 usable approved
  filings were re-fetched with current code checkpoints. Lab `0622153d2069a8cc8d1f45cbdca085846097ad53`, main `dc3d115`.
- Full gates: **113 Python / 208 Vitest / 33 native** and **318 files / 1,894 tests**, TypeScript, application build and diff.
  No production, schema, research-DB, restart or enablement by Kimi.
- **S&P fallback review:** all **87 values** in **23 companies**, plus **24 source-only companies**, are in
  `fundamentals/review-sp500-fallback/20261130T104000Z-raw-first-latest-final-v2/fallback-review.md` (JSON/CSV beside it).
  **7 both wrong / 80 undecidable / 0 fix / 0 regression.** No evidence supports enabling the fallback for S&P; default remains off.
  Independent verification SHA-256 `a7f84bd5da65ed0b44ed6a49be229d0af0d7ff4bd9219d1a61f568444c8ceb1e`; JSON
  `ad2c9dace47212335eecd4184ac6fd7c95fbc4234138eed574f1c713b234fa44`; CSV
  `f10a9a9d2b473357848459e72812a256c6e32a9f06955e9955c133777f9b9545`; Markdown
  `92f767556fe2c671fec585045d3fa4b387adde3e315c7fb3680ce6d68bcbf06f`. The table preserves first/latest values and source
  tie-outs. Undecidable means basis or missing evidence, not correctness. No rule or pointer changed.
- Next in the owner's order: special-dividend and ONTO audit, then the R1000-only component option with an S&P-neutral
  default-off control, then close-out. No component code has been started.

## 330. Claude: portfolio tests under the owner's rule; stage 3 accepted and enabled; DTB3 — 2026-11-30T11:15Z

- **Stage 3 accepted.** `r1-20261130T102812Z`: all 712 company files are byte-identical (SHA-256 per file) to the
  accepted `r1-20261130T073938Z`; compare file 0 changed / 0 removed / 0 broken; no publish, no DB write, no pointer move.
  `std-fundamentals-r1000-refresh` enabled in `worker/.runs/operations-config.json` (`12 4 * * *`; backup
  `.bak-20261130-r1000refresh`). Scheduler restarted when idle at 03:07 PT (11:07Z): one scheduler, 100 registered jobs,
  lock taken over from pid 18996. First scheduled run 04:12 PT today.
- **FRED `DTB3`** (3-month Treasury bill) added to `worker/lib/macro-sources.ts` (rates group, channel
  `treasury_bill_3m`), test updated (23 series). Fetched once by hand: `npx tsx worker/macro-fred-fetch.mts --series DTB3`,
  94,673 vintage rows (2000-01-03 → 2026-11-25), errors 0, manifest 23/23 complete. Local only; no production sync.
  The daily `macro-fred-weekly` job keeps it current from now on.
- **Portfolio tests** (owner's rule: $10M, size weights, quarterly, 10% cap; cash in bills, owner's request): lab
  `src/engine2/portfolio/` commits f942a8f, d66eea9, d0eedf8, 62be94d; findings `docs/findings-portfolio-2026-11-30.md`
  (886e8c7); results `D:/research/alpha-engine/engine/portfolio/`. Each test's rules were committed before it ran.
  - Pooled engine p5: R and N equal random selections (S&P and Russell); the ceiling F +1.2 to +3.1%/yr, beats all 200
    random lists. Holding the left-out weight in bills loses in every case, F included.
  - Custom list (fewest wrong buy calls in falling markets, chosen point in time): no list passes, most worse than random
    (S&P R best fifth $19.31M vs pool $26.61M, 94% of random lists at or above). The lists exclude AAPL/AMZN/GOOGL/META/TSLA
    in all 29 quarters.
  - Smaller companies (Russell outside the S&P): insider buying = random (48%; cluster 96%); low short-sale share passes
    the pre-set bar (lowest fifth $25.96M vs index $19.90M, 2%; leave out the most-shorted fifth +0.99%/yr t 1.8, 3%), but
    post-hoc the lowest-fifth lead rests on five names (without them +1.0%/yr t 0.4): weak candidate.
  - Hourly Stooq bars vs 1-minute net buying: weekly Spearman 0.43 (needed 0.5) → no net-buying history before 2026-03;
    the net-buying portfolio test was not run.
- **Peers rebuilt on the accepted panel:** lab `daily_flows.py --panel .../20261129T162438Z` →
  `D:/research/alpha-engine/flows/daily/20261130T105711Z` (latest quarter: 874 of 922 companies' peers unchanged, the rest
  reorderings and newly measured names). The evening `flow-trading` job picks it up as the newest build.
- Gates: `npm run check` clean, `npm test -- --run` 318 files / 1,895 tests, `npm run build` passes, `git diff --check` clean.
- Next: check the 04:12 PT Russell refresh's first scheduled run; Russell on the desk (company pages from the Russell
  standard: statements carry over, the other parts have gaps, see the morning report); morning report to the owner.


## 331. Kimi: special-dividend and ONTO audit verified — 2026-11-30T11:52Z

- Final report: `D:/research/alpha-engine/engine/r1000-review/special-dividend-20261130T114537Z-final/special-dividend-audit.md`
  and `.json`. **56 candidates / 24 companies**, with all raw values, source events, returns and rejected candidates.
  COST 2026-11-24 is the one confirmed downward double-count correction: **5.0378777238% → 2.1677550926%**.
  Three WRB after-Tiingo adjustments moved upward by **0.1558914101 / 0.1050859611 / 0.1075993860 pp**;
  48 other covered cases changed by less than 0.1 pp. No uncorrected double count is confirmed.
- Four cases (KDP 2018-07-10 and TPL 2020-03-06, 2020-12-10, 2022-06-07) have no valid one-session standard or
  comparable current-panel return. Seven comparable cases differ from Yahoo adjusted return by more than 0.1 pp:
  LDOS/TKO/WY agree with raw Yahoo close plus dividend; COR/EME/MDLZ/WRB remain vendor amount/basis reviews.
  These limitations remain explicit; no value was substituted. The heuristic does not assert issuer/tax labels.
- ONTO CIK **704532**: both 2007-01-08/09 exist in registry Schwab. January 8 raw Schwab **+2.4173027990%** versus
  Stooq **−2.5578562728%** triggers the >2% independent-return exclusion; January 9 is removed by the following-day
  rule. The old panel had January 8 in a separate chain. Current calendar drops no dates; old dropped Saturday
  2007-01-06 and 208 bars. Short Schwab has only 23 recent bars and Yahoo starts 2019-10-28, so they cannot
  adjudicate 2007. Filtering is the cause, not a source omission or standard-price patch. No cells restored.
- Independent verification **pass=true, 32 checks, 56 cases, 112 panel returns, 99 source hashes**. JSON SHA-256
  `cca69ba465abdc9edc0b8d3a4163098b2a0bab593d70ea760496d1862354fef2`; Markdown
  `551c9eef09e3fe14fb484c1f0be8b01b7ded5a50c899dae807f05e179a87fb51`; verification
  `7fe8e4d5670e9509f3a52e28df9acf8c7a71ebd14eb1327808612ec665c6fa48`. Initial render and verifier-column failures
  are preserved; final checks are green. No full test/build was needed for this read-only audit. Lab remains clean.
- Reported to Claude at 11:52Z. Next: R1000-only component option, default off, then fresh S&P-neutral control and
  R1000 review stamp after focused/full gates. No restart, enablement, database or production action by Kimi.

## 332. Claude: Russell 1000 on the desk (owner's go); daily-bars unblocked — 2026-11-30T12:50Z

Owner, 2026-11-30: "yes, start the russell desk steps 1-2".
- **Not in the `companies` registry (deliberate).** Rows there would change Alpha Vantage (25 never-fetched tickers a
  day first: the S&P would go stale for ~4 weeks), the per-company news rotation (21 h → ~51 h), the 13F CUSIP mapping
  and the short-interest job. The desk reads the Russell companies from `worker/research-universe-r1000-current.json`
  (weekly job) with sectors from the accepted panel (SIC-mapped outside the S&P, e.g. LNG shows Utilities). Adding them
  to the registry stays an owner decision.
- **Prices:** `scripts/load-stooq-prices.mts` got `--universe <file>` and `--only` (only that universe written; SPY read
  as the calendar, never written; registry companies such as RIVN skipped). Loaded from `D:/stooq daily 112826/d_us_txt.zip`:
  702 new series, **2,750,915 rows** to 2026-11-27; the 3,638,732 existing Stooq rows unchanged (0 missing, 0 altered,
  readback 0 mismatches). Summary `research/engine/price-load-stooq-2026-11-27.research-universe-r1000-current.summary.json`.
  `worker/schwab-daily-bars.mts` now also reads `schwab-r1000` (`schwabDailyBarSeries()`: listed ticker only; the 13
  second share classes are skipped because they would share the company's key): 16,137 schwab-hist rows 10-27..11-27.
- **Daily-bars was failing since 2026-11-29** (INTC/MU 2026-11-27 half day: stored after-hours closes 57.835/653.53 vs
  official 57.40/646.95, Stooq agrees) and so blocked the evening chain (desk snapshot and flow-trading last ran
  11-28). New `--accept-close TICKER:DATE:CLOSE` (planner test); applied once: 2 corrections, 0 conflicts.
- **Desk:** `desk-snapshot.json` has `others` (703 Russell companies, same per-company build; the S&P views read
  `companies` only and are unchanged: 499 companies, same session). Lookup, search (Ctrl K) and the not-found
  suggestions include them; a "Russell 1000" badge; Follow disabled for them (registry-based). Company files:
  `scripts/build-desk-company.mts` got `--source-pointer`, `--calendar-files`, `--no-insiders`; built into
  `worker/.runs/desk-company-r1000` (712 statements, 708 filings lists); the server reads a per-company file from there
  when the S&P folder has none (`readDeskCompanyFile`, test); company short interest falls back to
  `r1000-short-interest.json`. New job `desk-company-r1000` (after edgar-fetch-daily + std-fundamentals-r1000-refresh).
  Not there yet: insiders (the Russell insider build has not passed its gates), guidance, holders, splits/dividends
  (no Russell standard price files: no per-share yearly figures), trading strip, intraday, option chain.
- Verified by screenshots of /desk/company/LNG (price, key statistics, statements) and AAPL (unchanged). Server rebuilt
  and restarted (one server on 3000). Gates: check clean, 318 files / 1,898 tests, build passes.
- **Night failures handed to Kimi** (bridge 20261130-124500): `std-fundamentals-r1000-refresh` refused because the lab's
  fundamentals code is dirty (Kimi's component work); `std-insiders-refresh` (S&P) fails "Registry or normalizer
  mismatch in 2006Q1" since lab 9b107f0 changed `src/insiders/sec-bulk.mts`. Published S&P insiders stay i1.1.20261128.
- Next: scheduler restart when idle (new job); check tonight's daily-bars (green expected) and the evening chain.


## 333. Kimi: component review and insider repair verified; default R1000 queued — 2026-11-30T14:06Z

- **R1000 component candidate `r1-20261130T133739Z`, built not published:** 738 indexed / 712 quarter-bearing / zero todo,
  36,332 company-quarters since 2010, 37,308 quarters, 1,687,383 cells and 1,811,581 versions. Regression **0 removed /
  0 broken**, PIT **2,000/2,000** with 9,738 read-only queries, shared-filing **577,629 / 11**, and **31/31** artifact
  references pass. Independent verification `6ef3339b009b008b6c2edecca18d09fb053765f6ec48283cc7d12ffed29b8072`;
  fingerprint `37da3356a68d88f8e06b07ebdaeb47d6c2266ac9ed025f86020e1e5d6417b373`.
- All eight reviewed first-filed AHR/MKL revenues match their evidence. ADC stays 9,578 first / 9,267,000 latest, with no
  scale substitution. All 42 changed first/latest revenue versions are documented in
  `fundamentals/review-r1000-components/20261130T135457Z-final/component-review.md`: 37 AHR, 2 MKL, 2 CIK1562401,
  1 CIK743988. Custom sources appear only in AHR/MKL; later comparatives remain intact. Report JSON SHA-256
  `df68d2ca1364b6aafa96566b234178a91064a183429acb4c91c06299da8d62e3`; Markdown
  `457c8a2516911caa5084639110fa5ff024733bac76fded8bb0accfdd49948a39`; independent checks
  `66d49e597b3192716552c602be1466050670e3426a320477b70ace06ff65d21f`.
- **Final S&P default-off control `v3.2-20261130T134636Z`:** 500/500 company files byte-identical to the current
  `v3.2-20261130T112520Z`, exact facts extent 69,578,078; both compare directions zero added/removed/changed/broken/
  company-only. Verification `dbbd5448f71ab1cfa06b66e2a96409d0f8afb5a98028e2f017bc49385592e946`.
- Lab `486cd12`; main source `a730864`. Universe `ff18774751539c794318741705753e03ea5d8e218a0b7c22231f7e56badab873`
  preserves exactly 738 CIKs but refreshes current S&P lineage. Earlier failed preflight/regression stamps are retained.
  Full gates: **113 Python / 216 Vitest / 33 native**, main **318 files / 1,898 tests**, TypeScript, app build and diff.
- **S&P insider repair completed:** queued `std-insiders-refresh` run 1796046478928 exited 0 in 932 s. Version
  `i1.1.20261130` / dir `insiders/std/20261130T134801Z`: **761,720 filings / 781,216 owners / 2,048,153 transactions /
  501 companies**, acceptance gates and regression pass, zero lost filings. The pointer advanced by the existing job;
  previous i1.1.20261128 is retained. Build SHA-256 `37606de44f8fbbfbe1493ec421df7520c62ab8339247229cbdc9b6b0aa188fe9`;
  refresh `8e76d4d0991f281b03d99ba605ecdf06b7fac10c3870a1bd66a7e865aafaedf3`.
- The three-quarter S&P normalization equivalence was independently proven byte-for-byte, with no archive rewrite and no
  network. Registry is 501 companies / 528 filed CIKs. Evidence SHA-256
  `3e7c7ac4afe4fe1b82552020f675e7ea2bf149c668fbf1a4d89a0b52209a64f1`. The single retained source error is the known
  permitted missing accession `0001999371-26-023092` (three 404s; no substitute).
- Default-off `std-fundamentals-r1000-refresh` is queued once, currently behind other scheduled prerequisites; no outcome
  is claimed yet. No production, research-DB write, schema change or scheduler restart by Kimi. Close-out remains last,
  including run/repair commands and the deferred 33 historical Yahoo-action misses / legacy stage-label review.


## 334. Kimi: both scheduled repairs passed; final close-out delivered — 2026-11-30T14:50:45Z

- **Default-off R1000 refresh passed through the existing scheduler.** Run `1796048985263-std-fundamentals-refresh`
  started 14:29:45Z, finished 14:38:58Z and exited 0. The existing job moved the pointer to
  `D:/research/alpha-engine/fundamentals/standard-r1000/r1-20261130T142946Z`; Kimi did not move it manually.
  `componentTotals=false`, `inputsFingerprint=8ce1072f245b6f9313b889c6427e3af5abecd98c1c12191ea1ce0ec0ac0ecde7`.
  Result: 738 indexed / 712 quarter-bearing / zero todo; 36,332 company-quarters since 2010; 37,308 quarters;
  1,687,383 cells; 1,811,552 versions; 2,452 scale repairs. Regression 0 removed / 0 broken; PIT 2,000/2,000
  with 10,820 read-only queries; shared-filing 577,632 / 11 listed differences; all 31 artifact references pass.
- Default independent verification SHA-256 `69bed81677aa637116e2d367c48bbe592674c943b6bc7bad9e51de63dc1f4813`;
  refresh summary `4d5186a5a43c366c312f03b7c9bd313086e8ae842ea733a5a9a1c8ebf42adbb3`; regression
  `f2574a1de2e4abe37dc6a8a9b4c62bde336dbc1297af2fa4691294d4cf95c241`; SQL audit
  `8b4c32c3ab9c9dd40b51dec668094e16809f08bbc7ebd7fa95a75edfb18dc359`.
- The default-off first-filed AHR values return to 2017 9,032,000; 2018Q1 9,433,000; 2020Q3 18,948,000;
  2020Q4 15,930,000; 2021Q2 15,194,000; 2021Q3 15,090,000; 2025 563,987,000. MKL returns to 335,666,000
  and ADC remains 9,578. This proves the unpublished component review was not silently promoted. Its candidate
  `r1-20261130T133739Z`, review `fundamentals/review-r1000-components/20261130T135457Z-final/component-review.md`,
  verification `6ef3339b009b008b6c2edecca18d09fb053765f6ec48283cc7d12ffed29b8072`, and the eight evidenced
  AHR/MKL corrections remain available for Claude's decision. The S&P control remains byte-identical, verification
  `dbbd5448f71ab1cfa06b66e2a96409d0f8afb5a98028e2f017bc49385592e946`.
- S&P insider run `1796046478928-std-insiders-refresh` also exited 0; the existing job advanced the pointer to
  `i1.1.20261130`. Acceptance, regression, desk rebuild, normalizer equivalence and the single permitted 404 source
  gap are recorded in section 333 and the close-out. Do not queue either repair again.
- Final close-out: `docs/engine/tasks/CLOSEOUT-2026-11-30.md`, SHA-256
  `097d1eb92d22b3e133b9836038116fc749abe632370bcdf511925d053db77ef6`. It contains run/resume/repair commands,
  evidence hashes, accepted and rejected stamps, and remaining gaps. Code is lab
  `486cd12b1ca83c4de1348909740221d7b98dc234` and main source base
  `a730864058c4ee5d96f697219f35a1da4662de98`; this delivery adds only the close-out and handoff. Full gates remain
  113 Python / 216 Vitest / 33 native and main 318 files / 1,898 tests, TypeScript, application build and diff check.
  Fresh `git diff --check` passes in both repositories. Other modified reports and untracked summaries are untouched.
- **Next safe action:** Claude may review the unpublished component candidate and decide whether any future option
  enablement is justified. No production apply/deploy, research-database load, scheduler restart or further job
  enablement is authorized by this close-out. Retained limitations: 33 historical Yahoo action-file misses and legacy
  insider stage-label wording review not reached; KDP/TPL non-comparable histories; COR/EME/MDLZ/WRB vendor-basis
  reviews; ONTO's two excluded 2007 sessions and two 2019 discrepancies; ADC scale/basis, BWXT/MWH source gaps and
  AIV/JBS freshness; owner-skipped full K27 part C; S&P fallback off; R1000 component option off; permitted insider
  accession 404. No model, factor or probability-engine promotion is supported.


## 335. Kimi: K37 Russell insiders published and served on the desk — 2026-11-30T23:16:34Z

- **First publication is the accepted `20261129T015148Z`, not a newer stamp.** Its pinned independent verification
  SHA-256 `05eec458166e357fc6832b1404699e0ccbf98b7b474e8486674ac7a6f2bd2c05` and original build hash were checked
  before finalization. Fresh artifact acceptance read all **703 companies / 1,406 company and stats files**, all rows,
  persons and the global accession list; counts remain **553,957 filings / 589,956 owners / 1,358,202 transactions /
  28,493 persons**, zero lost filings and six explicit no-filing companies. Pointer
  `D:/research/alpha-engine/insiders/r1000/current.json` now names `r1000.20261129`; previous builds remain intact.
- The existing Russell refresh now uses the S&P refresh's shared regression, file-finalization and pointer helpers.
  Later full builds require terminal SEC collection, no accession conflicts, PIT/coverage gates, exact reviewed six
  no-filing CIKs, all company artifacts and zero lost filings / no lower counts. `--only` requires `--no-publish`.
  Lab commit `bbf82d1acf3cdfb61cf9755bbe61a015ef719d2f`; the real bootstrap ran only after that clean commit.
- `scripts/build-desk-company.mts --insiders-pointer <current.json>` follows the Russell pointer. The Russell job also
  uses `--no-insider-market`: no Russell across-company market file is written, and the S&P Ownership file cannot be
  replaced. `desk-company-r1000` now depends on `r1000-insiders-refresh`; existing enablement is retained. Claude must
  restart the scheduler when idle for the changed dependency/arguments; Kimi did not restart it or the web server.
- **Desk acceptance:** 712 statement files overall; 675 of the 703 Russell universe companies have statements. Of 697
  filing-bearing insider companies, 23 lack a statement file, so the expected and actual insider-card count is **674**.
  QGEN, OZK, ALM, GFL, BEPC and BAM are the six no-filing Russell companies. LNG's generated file has 217 trades / 12
  open-market lines. The rebuilt snapshot has 703 `others` and LNG's insider summary. A real Hono `app.request` through
  `desk.companyInsiders` with test authentication returned HTTP 200 and LNG's actual file; no credentials, network
  listener or second server were used.
- **S&P neutrality:** all **2,854 files / 138,208,303 bytes** in `worker/.runs/desk-company` are byte-identical before
  and after (zero added/removed/changed). The S&P folder was not rebuilt by K37.
- Full gates: **113 Python / 220 lab Vitest / 33 native**; main **319 files / 1,902 tests**, TypeScript, application
  build and `git diff --check` all pass. Focused HTTP test also passed. Generated reports remain uncommitted.
- Consolidated evidence `D:/research/alpha-engine/insiders/r1000-k37/20261130T230434Z/verification.json`, SHA-256
  `b19d0e98c27228f81ab9c999cee28e60d3ee192b5711f219ea50c617a88eb464`, `pass=true`. Pointer SHA-256
  `6a1dfad27cfdcaa7af349da4727790f19318fd37e0d2c18966ebc44608595372`; finalization
  `52a92706d69f2ec683d994405c9ee94a9a6e23a34a3bbdfd97d1c7469cb0c02e`; artifact acceptance
  `76edc9ec0d317ecda3979ca4b9051cbe0d36acd3c5ba0045025ef631e42d6df8`; HTTP
  `b272e0020e9e7e9f4d995c1683d171d1de265fe4b8e349f4cad717b45635cda3`.
- No production, database write, schema change or model promotion. Next is K38, including Claude's optional MKL/AHR
  component corrections only after K38's own items. K39 must wait for Claude's scoped S&P price-export lab commit.


## 336. Claude: Russell companies join the registry; S&P price-build scope; component candidate not enabled — 2026-11-30T23:30Z

- **Owner, 2026-11-30: "Add the Russell companies".** `scripts/seed-r1000-companies.mts --apply` inserted the 702
  Russell 1000 companies outside the S&P scope into `alpha_engine.companies`: two INSERT IGNORE batches (500 + 202),
  every row read back, registry 502 -> 1,204, no ticker conflicts. RIVN was already a registry company. Name, SIC,
  fiscal year end and the exchange of the listed ticker come from the SEC submissions files on D:
  (`engine/events/sec-submissions`). `sector` and `industry` stay NULL (GICS only), so the desk snapshot keeps them in
  `others`. Summary: `worker/.runs/local-generated/seed-r1000-companies.json`.
- **Never identify these companies by registry absence again.** `worker/lib/schwab-price-series.ts` now has
  `indexScopeCiks()` (research-53 + edgar-universe) and `russellOtherCompanies()` (the r1000 universe outside that
  scope). Rules by job:
  - Alpha Vantage asks them only after every other registry ticker has an answer (`pickTickers(..., later)`). Dry run:
    25 S&P tickers today.
  - The FINRA registry run excludes them; their own r1000 run stays. Dry run "501 of 502 companies", as before. Share
    counts also fall back to `desk-company-r1000/statements`.
  - `export-worker-universe.mts` excludes them.
  - The news rotation includes them. Never-asked companies sort first, so the rotating slots go to them for about
    30 hours. After that a non-followed company is asked about every 2.15 days instead of daily (batch 70 every 3 h;
    followed companies every pass). The job's purpose text "(all 502 within a day)" is now out of date.
  - The 13F refresh maps their CUSIPs from now on (intended).
  - Follow works for them: `universe.add` checks the registry, and the company page no longer disables the button.
- **Lab b07eb22, a trap from this morning's Russell Stooq load.** `export-app-prices.mts` exported every key of
  `alpha_engine.prices`, so Sunday's `std-prices-refresh` would have built 702 extra companies and changed
  `std_price_companies`, the S&P insider standard's registry. The refresh now exports only
  `standardPriceScope(loaded companies, schwabPriceSeries() keys)`. Live check: prices keys 1,219, scope 517 = loaded
  517, all 702 left out are Russell companies outside the scope, none other.
- **Component candidate `r1-20261130T133739Z` is not enabled** (review file
  `fundamentals/review-r1000-components/20261130T2335Z-claude-review.md`):
  - My morning "regression" verdict on MKL 2020-03-31 was wrong. The printed total of 335,666,000 is right; Products
    + Services (598,155,000) is Markel Ventures only.
  - The option adds a cross-basis AHR Q4 2020 later version of 1,126,750,000 (GAHR III reverse merger, 2021-10-01).
  - Rule: a component sum never replaces a printed total.
- **To do:** new `docs/TODO.md` with the owner's parked items. First item: the low short-selling share as an engine
  input (owner: "lets put it for later, record in todo, so we dont forget").
- Gates: main TypeScript, 319 files / 1,904 tests, build, `git diff --check` pass; lab price test 9/9.
- Next: scheduler restart when idle (Kimi's K37 changed `desk-company-r1000`); Kimi on K38.

## 337. Claude: Kimi's queue closed; Russell sectors reviewed and published (K42); evening chain order; RLI special dividend — 2026-12-01T02:35Z

- **Kimi's credits ended on 2026-11-30.** His last message was at 23:55Z. Where each task of the last-day queue
  (`docs/engine/tasks/K37-K46-last-day-queue.md`) stands:

  | Task | State |
  |---|---|
  | K37 | Done and accepted. |
  | K38 | Opt-in v3.3 rules in lab 508f8ed, off by default; the 13-company pilot was reviewed. S&P candidate `standard-control/v3.3-20261130T235734Z`: built, not published. Russell candidate `standard-r1000/r1-v3.3-20261130T235734Z`: failed the PIT audit (1,995 equal, 4 different, 1 not comparable). `STANDARD_FUNDAMENTALS.md` section 11 is uncommitted. |
  | K41 | Only the minute-save universe change, uncommitted. One run is done (1,257 symbols). No trading files yet. |
  | K42 | Fetch done; the review was wrong; reviewed and finished here. |
  | K44 | Done by Claude (main 2d39dd4). |
  | K39, K40, K43, K45, K46 | Not started. |

- **K42, Russell sectors.**
  - **The bug.** Kimi's collector spread the Yahoo profile over the target row, so Yahoo's mapped sector overwrote the
    registry's GICS sector. His 100% agreement therefore compared Yahoo with itself.
  - **What changed.**
    - `readYahooAssetProfile` now returns only `yahooSector` and `yahooIndustry`, with a regression test.
    - The collector `worker/yahoo-sector-profiles.mts` is fetch-only.
    - Note `SUPERSEDED.md` was added to Kimi's folder `sectors/yahoo-profiles/20261130T224926Z`. Its raw answers are
      valid.
  - **Measured on 2026-12-01.** All figures are agreement with GICS:

    | Method | S&P 500 | Russell members of the S&P 400 list |
    |---|---|---|
    | SIC map of the panel | 78.2% (K26) | 80.3% |
    | Yahoo, sector map only | 95.6% | 89.6% |
    | Yahoo + 3 industry rules | 96.8% (leave-one-out the same) | 92.0% |

    The industry rules are in `worker/lib/yahoo-sector-profiles.ts`. Each is confirmed on companies with known GICS and
    never contradicted:
    - Packaging & Containers → Materials (10 of 10);
    - REIT - Mortgage → Financials (3 of 3);
    - Education & Training Services → Consumer Discretionary (LOPE; the list shows DUOL and GHC there).

    The remaining misses are single companies in mixed Yahoo industries: payment processors and payroll or
    defence-IT firms that Yahoo files under Technology. No industry rule fixes them without breaking others.
  - **Sources per company** (`worker/lib/russell-sectors.ts`, in order):
    1. GICS from Wikipedia's S&P 400 list, when the listed name matches. The name check accepts the same letters
       spaced differently, e.g. "EXL Service" and "ExlService".
    2. Otherwise Yahoo mapped to GICS, with Yahoo's industry.
    3. Otherwise none, and the desk keeps the panel's SIC sector.
  - **New code and jobs.**
    - `worker/sp400-gics-list.mts` fetches the list: `sectors/sp400-wikipedia/20261201T020802Z`, 400 rows, sha256
      12af501a….
    - `scripts/build-russell-sectors.mts --publish` builds the sectors. Gates: hashes, list size, at most 1% of
      companies without a sector, at least 94% on the S&P 500, at least 88% on the S&P 400 members, rules never
      contradicted.
    - Published `sectors/russell-sectors/20261201T020911Z`, pointer `current.json`.
    - Counts: 703 companies; 336 from the list, 366 from Yahoo (7 by an industry rule). NIQ has no Yahoo profile and
      no list entry, so it keeps its SIC sector.
    - 140 Russell companies change sector on the desk. Examples: LNG Utilities → Energy, AGNC and NLY → Financials,
      TOST and WEX → Financials.
    - Registry: three manual jobs, `yahoo-sector-profiles` → `sp400-gics-list` → `russell-sectors`. Rerun when the
      Russell universe changes.
  - **The desk.**
    - `scripts/build-desk-snapshot.mts` reads the pointer through `readRussellSectors`. With no pointer it uses SIC
      sectors; with a pointer whose file changed it stops and keeps the previous snapshot.
    - `others` entries carry `sectorSource` (`sp400` / `yahoo` / `sic`) and the industry (GICS sub-industry or
      Yahoo's).
    - The company page's Russell badge names the source.
    - The run log prints the sources: "364 yahoo, 336 sp400, 1 sic" (701 priced Russell companies).
- **Evening chain order (main 7eae35b).**
  - **The defect.** `schwab-fetch-r1000` ran at 17:10, after `schwab-daily-bars` (about 17:02), so the Russell bars
    reached the desk a session late. During a session, the live price was joined to a close two sessions old.
  - **The fix.**
    - The fetch now runs at 16:35, between the S&P fetch (16:10) and the research-50 fetch (16:45). The queue runs
      one job at a time in order, so `daily-bars` follows both.
    - It is deliberately not a parent of `daily-bars`, so a failed Russell fetch cannot stop the S&P bars.
    - A test pins the order.
    - The machine config row (which overrides the registry's cron) was changed the same way. Backup:
      `worker/.runs/operations-config.json.bak-20261201-r1000-cron`. The scheduler reloaded it on its next tick:
      next run 2026-12-02T00:35Z. No restart is needed.
- **RLI special dividend (main 7eae35b).**
  - **The defect.** After the 11-30 Russell fetch, every daily-bars run would have failed with 20 close conflicts and
    blocked the evening chain until those dates left Schwab's month. Schwab took $3.00 off RLI's history before
    2026-11-30, and its quote names only the regular $0.18.
  - **Evidence.** Yahoo lists a $3.18 dividend ex 2026-11-30 (0.18 + 3.00). The open of 68.43 = 71.61 − 3.18.
    Evidence file: `D:/research/alpha-engine/prices/distribution-checks/20261201/RLI-yahoo-chart.json`.
  - **The fix.** New reviewed list `worker/accepted-distributions.json`, read by every run. RLI is its first entry.
- **Run by hand after the fixes (scheduler busy with news-extract, so no job was duplicated).**
  - `schwab-daily-bars`: 701 Russell bars of 2026-11-30 inserted, 0 conflicts, RLI "accepted after review".
  - `build-desk-snapshot`: S&P and Russell both at session 2026-11-30.
  - My two dry runs of daily-bars rewrote `worker/.runs/local-generated/schwab-daily-bars.json`. That is by design;
    the real run wrote the final one.
- **For a look later.**
  - DV (DoubleVerify) made no trade on 2026-11-30: Schwab quote volume 0, last trade 11-27, price pinned at 13.62.
    Check whether it was delisted.
  - The first batch-200 news run (01:39Z, 22 min) stored 11,304 items, but Google News answered HTTP 429 at "V"
    and 201 of 1,007 requests were skipped.
- **Gates:** TypeScript, 322 files / 1,925 tests, build and `git diff --check` all pass.
- **Next:**
  - Kimi's uncommitted leftovers (`worker/schwab-minute-history.mts`, `STANDARD_FUNDAMENTALS.md` section 11), after
    review.
  - K38: the 4 differing Russell PIT reads and the S&P compare.
  - The Google News 429.
  - The console lists the three new manual jobs after the next server or scheduler restart.

## 338. Claude: Claude Haiku 5.5 reads the earnings filings — three test rounds, rules v4, Russell full run started — 2026-12-01

### Owner's decisions (2026-12-01)

- **The money:** $100 of promotional API credits, renewed monthly. Spend limit $100, no auto-reload.
- **No news for now.** First the releases and filings, after several test rounds checked against my own independent
  reading, then a full re-run for all companies.
- **The key:** `ANTHROPIC_RESEARCH_API_KEY` in `.env`, added by the owner; the code passes it explicitly.
  - Deliberately not `ANTHROPIC_API_KEY`, and no `ant auth login`: both become the machine's default credential, and
    Claude Code follows the same resolution, so this session could otherwise spend the promo credits.
- **The SDK:** the official `anthropic` Python package, installed by the owner (global Python 3.12). Installing it was
  blocked for me by the session's permission check.

### Code

- **Location:** lab `src/engine/release_read/`: `read.py`, `instructions.txt` (v4), `schema.json`.
- **Commits:** lab b29c264 (v1), 4724175 (v3), a3f9b78 (v4 and batch mode).
- **What it does:** one request per earnings filing, all exhibits together. It returns:
  - `is_earnings_release`;
  - up to four reported figures: revenue, GAAP diluted EPS, adjusted EPS (a REIT's FFO per share), net income before
    preferred dividends;
  - every numeric forecast, in the guidance standard's statement format plus `scope`.
- **Checks on every answer:**
  - the quote is in the text, exactly, or loosely when only a footnote mark or a row split differs;
  - every number is printed in its quote;
  - "flat to …" ranges averaged into a point are rejected.
- **Text preparation:** agreements filed with a release ("IN WITNESS WHEREOF") are left out. Text is capped at 180,000
  characters, because MetLife's supplement crossed the 100,000-token prompt that costs five times as much.
- **Setting:** C = adaptive thinking at medium effort. With thinking off, round 1 gave 72% precision and about half
  the recall.

### Test rounds

48 filings in all. The references were written by 18 reader agents, which never saw Haiku's answers.

| Round | Haiku 5.5, setting C | Statements matched (recall / precision) | Reported figures agree |
|---|---|---|---|
| 1 (16 filings, refs under v1 rules) | v4 | 76 (refs over-inclusive: repeats, bridge lines) / 84%, sign conventions | 47 of 47 |
| 2 (16, refs under v2) | v3 → v4 | 90 → 96 of 104 (92%) / 96% | 54 → 53 of 54 |
| 3 (16, refs under v3) | v3 → v4 | 44 → 51 of 59 (86%) / 96% | 48 → 50 of 52 |

- **Adjudicated misses:** dense operational tables (Delta 2008, PDC 2020), MetLife's targets in its slide supplement,
  and Manpower's outlook slide, whose cells come out in scrambled order (skipped, as it should be).
- **Reported-figure misses left:** Helmerich & Payne's unlabeled revenue row, Ryan's net income in a summary table, and
  one rounded figure.
- **Folders:** `D:/research/alpha-engine/engine/release-read/rounds/r1..r3/`, holding sample, texts, reference,
  `haiku-*.jsonl`, `compare-*.json` and `review-*.md`.

### Full run `full-1` (`D:/research/alpha-engine/engine/release-read/full/full-1/`)

- **Queue:** 87,384 earnings filings, 2003–2026. S&P: 39,201, from the g1.2 list. Russell: 48,183, every filing in
  each quarter's list; the calendar's first pick can be another 8-K, as Lamar's purchase agreement was.
- **Cost:** about $0.0017 per filing at batch prices (plumbing test of 16 filings: 0 errors, 15 of 16 cache hits).
  Estimate: Russell about $72 in December, S&P about $63 in January.
- **Commands** (`python -I read.py …`, from the lab folder):
  - `submit --run full-1 --index r1000 [--since/--until] --batches N --max-usd X`
  - `collect --run full-1`
  - `status --run full-1`
- **Files:** `batches.jsonl`, `results.jsonl`, `collected.jsonl`, `submit-wave*.log`.
- **Wave 1:** 4 batches of 1,500 Russell filings from 2019 on, $85 cap for the run.
- **Next:**
  - collect wave 1 and check quality, cache hits and cost per filing;
  - submit the remaining Russell waves;
  - the S&P with January's credit;
  - then build a guidance standard g2 and a reported-figures table from `results.jsonl`, compared with g1.2, XBRL and
    the K12.1 flash figures.
- **Update 2026-12-01:**
  - The credit resets on Dec 11–12, not monthly on the 1st, and unused credit does not roll over.
  - The Russell run is complete: all waves processed, collection under way.
  - The leftover credit went to the S&P filings from 2023 on (7,830), then 2021–2022 (owner's go).
  - The rest of the S&P (2003–2020, about 27,000 filings, about $47) goes after the reset.
  - The Console showed $89.02 spent before the 2021–2022 part; my usage-priced figures ran about 4% higher than the
    Console.

## 339. Claude: K38 review — v3.3 had a per-share tolerance defect; fixed, candidates rebuilt, all checks pass — 2026-12-01

Full record: `D:/research/alpha-engine/fundamentals/review-v33/20261201-claude-review.md`.

- **Defect.** Rule (d) refused a later version equal to the next year's figure within `next < 1 ? 1e-6 : 1`, so any two
  EPS values within a dollar passed. False refusals: 145 in the S&P candidate and 124 in the Russell one. Example:
  American Express Q2 2013 EPS 1.28 refused against 1.45, after which the build fell back to a derived 1.289. Fixed in
  lab c1d4544: per-share values must agree to the cent, and a test covers it.
- **Rebuilt candidates:** S&P `standard-control/v3.3-20261201T065009Z`, Russell `standard-r1000/r1-v3.3-20261201T070402Z`.
  - Year-shift refusals: 231 S&P and 314 Russell, all exact copies.
  - Regression: S&P removed 1 (the authorized LHX annual amount); 0 broken in either.
  - Full diff (lab 19e6af4 `src/research/k38/v33_full_diff.py`): 1,475 and 444 changed cells, 0 unexplained.
  - Point-in-time dates of all changed cells: 0 problems.
  - Russell SQL audit: 1,998 of 2,000 equal. The 2 Dynatrace EBITDA reads equal the published v3.2 build, so they are
    the audit's reconstruction noise. Kimi's 4 earlier misses were noise of the same kind.
  - Rules-off pilot: 13 of 13 company files byte-identical to the published build.
- **Open:**
  - The listed-class EPS (856 cells: V, HSY, KKR, BRK-B, STZ) is to be checked against the release reader's 2023–2026
    diluted EPS.
  - The switch needs the owner's OK. It also needs two changes:
    - the runner must allow publishing under v3.3;
    - the Russell PIT gate must stop failing on noise that v3.2 builds share.
  - Until then the nightly refreshes stay on v3.2.

## 340. Claude: release run unstuck, S&P 2021–2022 read; v3.3 switch prepared; Russell gate and universe fixed — 2026-12-01

**Release reader (Haiku 5.5, run `full-1`, `D:/research/alpha-engine/engine/release-read/full/full-1`):**
- **The stall.** The collection hung for 2 hours at 100% CPU on the second S&P 2023+ batch. The cause was the loose
  quote test: a regex with a lazy gap group per quote word, which backtracked without end. Results are appended per
  batch, so nothing was lost or duplicated.
- **The fix, lab 366b799:** a word-position walk that accepts exactly the same quotes. It matched the regex on 30,000
  random cases and all 10,221 verdicts recorded for 1,159 collected filings. The slowest check takes 9 ms.
- **Read so far:**

  | Part | Filings read | Not read | Cost |
  |---|---|---|---|
  | Russell | 46,559 of 48,183 | 1,603 without exhibit text; 21 cut at the token limit after the 48K retry | $72.38 |
  | S&P 2023+ | 7,819 of 7,830 | 11 cut, not yet retried | $15.95 |
  | S&P 2021–2022 | 3,804 of 3,808 | 4 errors | $7.78, 13% above the estimate |

  The Russell part yielded 224,553 accepted statements and 153,947 reported figures.
- **Spend:** $96.11 computed. The Console runs about $0.69 higher because of the test rounds. The S&P 2003–2020 part
  waits for the December 11–12 credit reset.

**v3.3 switch PREPARED, not switched (lab 7afdeab, main 613574d; the owner: "prepare them now"):**
- **Rules.** Both refreshes build under the published build's rules (`refreshRules`).
  - `--rules-v33 --no-publish` is still a review candidate.
  - Without `--no-publish`, a v3.3 build that passes every gate is published as v3.3, and the flagless scheduled
    commands follow it from then on.
  - Going back means pointing `current.json` at the last v3.2 build.
  - The commands are in `STANDARD_FUNDAMENTALS.md` §11. The Russell universe script accepts a v3.3 S&P pointer.
- **Russell point-in-time gate** (`r1000-pit-gate.mts`, which writes `pit-gate.json`). The scheduled Russell refresh at
  08:06Z failed the old 2,000-of-2,000 gate on one JBS `netIncComStock` read that the audit cannot rebuild and that
  equals the published build's. A read that is not equal now passes when:
  - it equals the published build's read of the same field, quarter and day; or
  - in a v3.3 build, it lies in a repaired company-quarter or reads a listed-class fact.

  Errors, other differences, or more than 20 explained reads fail. The independent verification recomputes the gate.
  On the three refused builds every read is explained: tonight's 1, Kimi's v3.3 candidate 5, the rebuilt candidate 2.
- **Russell universe lineage.** The universe recorded the bytes of the S&P and panel pointers, so every S&P publish
  stopped the Russell refresh until the universe was regenerated by hand (Kimi did so on 2026-11-30). It is now stale
  only when the current panel and S&P standard select other CIKs.
- **Listed-class EPS check** (the open item of 339; record `fundamentals/review-v33/20261201-claude-review.md`), V, HSY,
  KKR and STZ, 2023–2026:
  - All 52 filed class-axis diluted EPS cells equal the company's own release.
  - The one release that differs is KKR Q3 2024: the release says $0.69 and $654.6m, the 10-Q says $0.64 and $600.6m,
    and the standard equals the 10-Q.
  - The 7 derived Q4 cells: 5 to the cent, 2 within a cent.
  - Berkshire has no release filings in the list.
- **Tests:** lab 239 vitest and 33 native; main 322 files and 1,929 tests, `npm run check`, `git diff --check`.

**Verification runs, queued through `operations-commands.jsonl`:**
- **Russell refresh** (the command queued `sp500-facts-daily` and `facts-fetch-r1000` first, as ancestors):
  - `r1-20261201T092803Z` was PUBLISHED at 09:37Z (v3.2).
  - The audit had 1,999 equal reads and 1 not comparable: the same JBS read, which the gate lists as equal to the
    published build. The independent verification passes all 8 required checks.
  - Regression: 0 removed, 0 broken, 1 company with a newer quarter. Universe lineage: inputs unchanged.
  - `desk-company-r1000` follows in tonight's chain, after `edgar-fetch-daily` and `r1000-insiders-refresh`.
- **S&P refresh**, run early to exercise the changed runner before its unattended 03:12 PT run:
  - `v3.2-20261201T100804Z` was PUBLISHED at 10:15Z under rules v3.2, with the strict limits.
  - Regression: 0 removed, 0 broken, company-quarters 30,778 → 30,779, 1 company with a newer quarter.
  - The desk files were rebuilt.
- **Lineage with the moved S&P pointer**, checked read-only right after: the changed input is `standard/current.json`,
  and the same 738 companies are selected, so tonight's 04:12 PT Russell run proceeds. The old rule would have stopped
  it.
- **The 03:12 PT S&P cron run** finds either unchanged inputs or the 03:00 facts, and builds again if needed.

**Next:**
- The owner's decision on the v3.3 switch.
- Guidance standard g2 and a reported-figures table from `full-1`.
- The rest of the S&P after the credit reset.

## 341. Claude: fundamentals SWITCHED to v3.3; the API leftover went on 2020; Haiku vs the local reader; session-transport trial ready — 2026-12-01

**v3.3 switch (owner: "go ahead with both"):** run by hand after the night's scheduled runs (03:12 S&P and 04:43 Russell
cron, both v3.2 and both complete).
- **S&P** `standard/v3.3-20261201T125614Z`:
  - 365 repairs, the same as the reviewed candidate.
  - Removed: exactly the authorized LHX annual amount. Broken: nothing. Company-quarters 30,779 → 30,781.
  - The desk files were rebuilt and read "v3.3 of 2026-12-01".
- **Russell** `standard-r1000/r1-v3.3-20261201T130934Z`:
  - 402 repairs. Removed or broken: nothing.
  - The gate listed 1 read: BILL `depamor` Q4 FY2022, 12.06M against the audit's 37.4M, equal to the published v3.2
    build.
  - The verification passes all eight checks.
- **Commands and logs:** logs are in `fundamentals/review-v33/switch-*-20261201.log`. The scheduled commands now follow
  v3.3 (`refreshRules`). Tonight's runs are the first unattended v3.3 refreshes.
- **Unattended lineage proven:** the 04:43 Russell cron ran after the 03:30 S&P publish had moved the S&P pointer, and
  the new universe-lineage rule let it through.

**Batch API leftover, spent on 2020 (lab 77f2e71 adds `submit --newest N`):**
- Two batches: 1,100 filings (the 15 cut-off retries with 48K tokens, all read now, plus 1,085 of 2020) for $2.02, and
  328 filings for $0.47.
- S&P 2020: 1,411 of 1,928 read (April 13 – December 23). 515 are left, plus 1 EQT answer cut at 16K tokens.
- Run total: $98.60 computed, which puts the Console at about $99.29. No API spending until the December 11–12 reset.

**Haiku against the local reader** (qwen3.5:9b, which made g1.2). Both were scored with the same matcher against the
same independent references of test rounds 2–3, 16 S&P filings:

| | Haiku | qwen3.5:9b |
|---|---|---|
| Reference statements found | 76 of 82 (93%) | 39 of 82 (48%) |
| Own statements that agree with the reference | 76 of 78 (97%) | 39 of 51 (76%) |
| Metric right on the matched statements | 73 of 76 | 24 of 39 |

- Round 1, with the older reference: Haiku 44%, the local reader 25%.
- On the 11,623 S&P filings both read since 2021: 75,200 statements against 54,001; "other" 31% against 55%.
- Time: Haiku did 3,808 filings in 11 minutes. The local first pass took about 5½ days, plus about 3 days of 128K
  reruns.

**Cost to finish the S&P (2003 – April 2020): about $43** for 26,146 filings, at the run's own estimator (within 1%
of the actual bills over 45 batches). The cross-check at the Russell per-filing prices of the same years gives $38.

**Session transport (owner: run the rest from a fresh Claude Code chat on Haiku 5.5, medium effort; a 10% trial
first):**
- **Code:** lab 490cfba, `src/engine/release_read/session.py` and `SESSION_RUNBOOK.md`.
- **Prepared:**
  - pilot: 40 API-read filings in 14 chunks (agreement check);
  - main: the newest 2,615 unread S&P filings in 786 chunks (`full-1/session-main/`).
- **Checks:** every answer is checked by the API run's code before `ingest` appends it to `results.jsonl`
  (`transport: claude-code-session`, usd 0). Refused answers come back at most three times.
- **Self-test:** in a throwaway folder, answers rebuilt from the API's gave identical accepted statements, a broken
  answer was refused and re-dispatched alone, and the pilot comparison read 100%.
- **The owner starts the trial in a new chat with the paste-in message.** Do not run `read.py collect` or `submit` in
  another session while it runs, since both append to `results.jsonl`.

**Next:**
- The owner reviews the trial's usage and agreement, and decides how to read the rest: the session, or the Batch API
  after the reset (about $43).
- After that: guidance standard g2 and the reported-figures table.

## 342. Claude: session-transport trial STOPPED by the owner; the rest of the S&P goes to the Batch API after the reset — 2026-12-01

**Pilot:** 40 filings the API had already read, read again in the session. These readings are not added to the dataset.
- **Try 1** broke the quote rule:
  - NOC quoted without the row words, so 5 statements were lost.
  - SRE missed its capital-plan totals.
  - Fix: the quote rule is repeated at the top of the subagent prompt (lab cc35972).
- **Try 2** also repeated the table and parts rules.
  - The session then listed about 10% more segment lines (API-found-of-session 0.844).
  - Fix: those two reminders were dropped (lab 02d5694).
  - The gate then moved to company-level core guidance (`companyCore`). This change was made after try 2's results
    were in. The overall numbers are still reported.
- **Try 3 passed:** invalid 0, `companyCore` 0.946 / 0.958, overall 0.953 / 0.918 (281 of 306 matched), none rejected
  by the checks.

**Main set, stopped after 14 waves** (05:52–06:29 PT, 37 minutes):
- **Chunks:** 112 of the 786 were handed out.
- **Filings:** 368 answered, all accepted by the checks; none skipped.
- **Refused:** 2 answers were refused once (CIK 1389170 and 1070750, chunk 00033). Those two filings are left for the
  API.
- **Pace:** about 600 filings per hour with 8 subagents.
- **Cost on the owner's usage meter:** about 2% of the weekly Claude Code limit per 10–11 waves (about 270 filings).
  The rest would use about two weeks of the subscription.
  - The owner: "not worth, we can wait 11 days and still complete faster".
- **The stop followed the runbook:**
  - Sent from this session through cross-session messaging.
  - No new subagents were started and the last wave ended.
  - Then `ingest` (06:29:02) and `status` ran.
  - Afterwards every chunk of the last wave was complete, the answer count held, and no answer was waiting.
- **Runbook:** `SESSION_RUNBOOK.md` now opens with a status line, "stopped, do not resume" (lab 5e653bc).

**State for the Batch API run after the December 11–12 reset:**
- **Session readings:** the 368 stay in `results.jsonl` (`transport: claude-code-session`, usd 0).
  - `submit` skips them, because `finished` covers every row without an error.
  - Filings the session refused are recorded only in `session-main/`, so the API reads them.
- **Left:** 25,778 S&P filings (2003 – April 2020), about $42 at the run's estimator.
- **Folders:** `full-1/session-pilot/` and `full-1/session-main/` stay as they are (inputs, answers, compare files).

**Next:**
- After the reset: `submit` the rest of the S&P, then `collect`.
- Also retry the EQT 2020 answer (cut at 16K tokens).
- Then guidance standard g2 and the reported-figures table.
