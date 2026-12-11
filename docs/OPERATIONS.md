# Alpha Engine Operations Runbook

Generated from `contracts/operations.ts`. The scheduler, UI and this document share the same job registry.

## 1. Normal home run stack

Use exactly **one** web server on port 3000. The scheduler is a separate process. MySQL and Ollama are independent services.

### Local production server

Normal daily UI and local ingest API.

- **When:** Use for ordinary operation after npm run build. Install the hidden ONLOGON task with worker/home-server-install.ps1; never run it together with the dev server.
- **Input:** dist/public, dist/boot.js and the home .env.
- **Output:** One local application at http://127.0.0.1:3000 and worker/.runs/home-server.log.

```powershell
$env:NODE_ENV = "production"
node dist/boot.js
```

### Development server

Coding with hot module reload.

- **When:** Use only while developing. Stop the production server first; both compete for port 3000 and can split localhost vs 127.0.0.1.
- **Input:** Current TypeScript source.
- **Output:** HMR development UI and the same local API on port 3000.

```powershell
npm run dev
```

### Operations scheduler

The only cron engine for collectors, dependency chains and report builders.

- **When:** Run continuously on the home machine, preferably through the single ONLOGON Windows task from the installer.
- **Input:** worker/.runs/operations-config.json and UI command queue.
- **Output:** One job at a time, persistent next runs, logs and dependency-aware execution.

```powershell
npx tsx worker/operations-scheduler.mts
```

### Local MySQL

Home system of record for collection, scoring and research.

- **When:** Must be healthy before facts, factors, digests, research and reviewed push jobs.
- **Input:** Local schema and home DATABASE_URL.
- **Output:** Local facts, signals, prices, holdings and research points.

```powershell
Windows service — starts with Windows
```

### Local Ollama

GPU inference without cloud LLM charges.

- **When:** Required only for tone, cohort extraction and daily digest. Collectors that do not use a model do not wait for it.
- **Input:** qwen3.5:9b and the existing model configuration.
- **Output:** Local model responses; no API key enters the browser.

```powershell
ollama serve
# health: ollama ps
```

### Home collectors

Fetch public/provider data with local provenance and availability timestamps.

- **When:** After network services are healthy; Schwab and EDGAR are independent, while the scheduler prevents accidental overlap.
- **Input:** SEC, Schwab, Stocktwits and 13F sources.
- **Output:** Raw cache plus local reviewed-ingest candidates.

```powershell
Scheduled from Jobs & schedules
```

### Research and report builders

Materialize series, factors, normalized options and owner-only static reports.

- **When:** Only after parent jobs succeed; research evaluations remain manual.
- **Input:** Local DB and validated raw snapshots.
- **Output:** factor_points, market-data snapshots, Analytics and Expectations artifacts.

```powershell
Dependency-triggered after collectors
```

### Owner review

Check coverage, evidence, QA and dry-run payloads before anything leaves home.

- **When:** After collection/research and before every production apply command.
- **Input:** Local UI, benchmark, reconciliation and dry-run output.
- **Output:** A human review decision; no automatic approval bit.

```powershell
Open /workers → Delivery dry-runs
```

### Worker operational outbox

Push only QA-passed operational outputs after successful scheduled jobs.

- **When:** Automatically after exit-ok for Schwab prices/context, FRED vintages and daily operations. One retry with backoff; failure marks the job error. Manual triggers do not auto-push; use this explicit backfill command instead.
- **Input:** INGEST_URL, WORKER_KEY and local Schwab/FRED/operations artifacts.
- **Output:** pricesDaily, macroPoints and whitelisted reportFile payloads; raw option chains never leave home.

```powershell
npx tsx worker/prod-push.mts --kind pricesDaily --from 2026-11-07
```

### Cloud control plane

Receive operational outbox data and separately reviewed derived artifacts.

- **When:** Automatic push is limited to the declared operational outputs. Expectations, canonical series, factors and other derived artifacts remain reviewed/pinned and are not auto-pushed.
- **Input:** Operational QA-passed outputs or separately reviewed packages.
- **Output:** Production records with exact-key dedupe, conflict refusal and fresher DB/static report selection.

```powershell
Manual reviewed apply for derived artifacts; automatic /api/worker/ingest only for the declared operational lane
```

### D:-drive interruption recovery

The external D: drive can disconnect and remount later. A missing or unreadable D: path is an infrastructure failure, not an empty archive. Stop the affected collector or builder and preserve its logs, raw inputs and completed checkpoints; never initialize a replacement cache on C:, delete supposedly missing data or start a full backfill from zero.

1. Record the failed/partial state honestly. Do not skip the failed item or publish derived output built from incomplete inputs.
2. Reuse only atomic completed checkpoints whose schema, code hash, input hash and company/release identity match. Ignore temporary files as completion evidence and do not delete unreviewed work.
3. After remount, verify expected roots and junction realpaths, free space and representative manifest/raw hashes. The D: drive letter alone does not prove that the right archive is available.
4. Inspect the old process and command line. If it is alive, do not start a duplicate; if it exited, identify the last verified checkpoint. Keep one scheduler and one instance of each collector/builder.
5. Resume the existing idempotent command after verification, with at most two attempts for the same failing step before diagnosis. Do not redownload valid completed work.
6. Regenerate downstream reports and compare counts/hashes before claiming recovery. Record the failure, last verified checkpoint, process state, remount checks, resume command and final evidence in `docs/KIMI_CODE_HANDOFF.md`.

Keep verified source, tests, specifications and handoffs committed on C:. Raw D: artifacts remain outside Git; committed summaries and manifests provide integrity evidence, not a substitute for the raw archive.

## 2. Install hidden startup processes

Run from `C:\dev\alpha-engine` after `git pull` and `npm install --no-audit --no-fund`:

```powershell
npm run build
powershell -ExecutionPolicy Bypass -File worker\home-server-install.ps1
powershell -ExecutionPolicy Bypass -File worker\operations-scheduler-install.ps1 -DisableLegacyTasks
schtasks /Run /TN AlphaEngine-Home-Server
schtasks /Run /TN AlphaEngine-Operations-Scheduler
```

Both installers create hidden `ONLOGON` processes: the production UI and the single cron engine. `npm run dev` remains a manual development-only mode. `-DisableLegacyTasks` disables old Stocktwits, GDELT and Digest tasks when present and skips tasks that do not exist, so reruns are idempotent. GDELT remains frozen. Because the hidden launchers detach, Task Scheduler may show Ready rather than Running; verify the server with curl and the scheduler with its heartbeat/log. To inspect or stop the scheduler:

```powershell
schtasks /Query /TN AlphaEngine-Operations-Scheduler /V /FO LIST
schtasks /End /TN AlphaEngine-Operations-Scheduler
```

For an interactive diagnostic run instead of the Windows task:

```powershell
npx tsx worker/operations-scheduler.mts
```

The scheduler reads cron configuration and UI commands every 15 seconds. It runs one job at a time. Dependency children start only after the parent's own work succeeded; a parent whose own work failed blocks its children. A failed operational production push is reported as the run's error, but it does not block local children (the local data is current). A missed cron slot is caught up once after a scheduler outage or sleep; a new or changed schedule starts at its next future slot. Cron uses the home machine's local timezone; a schedule may list several cron expressions separated by `;`.

Daily market plan (cron only, no manual runs): during the session, every five minutes from 06:40 to 13:20 Pacific, schwab-intraday takes live prices and desk-snapshot-live rebuilds the desk with them ("Live · prices as of …"). On weekdays at 16:10 the S&P 500 lane collects the day's closes (a session counts as complete at 16:00 Pacific), then daily bars, the desk snapshot and the price pages are rebuilt (about 16:45); at 16:45 the research-50 options lane follows (normalized snapshot, Feature Lab), and after both lanes the desk's option features are read from the evening's chains. The 04:00 and 04:30 runs are catch-ups: a capture of the same UTC date resumes, so they only complete what the evening run missed. On a UTC date with no evening capture (Sunday, Monday, the morning after a missed evening) they fetch every chain anew: the last close's quotes, valued again by the vendor at that hour. The readers of chains (the desk's option features and volatility history, the Outlook) therefore take only a session's own evening capture, made from 16:00 Eastern on that day.

Exactly one scheduler: it holds `worker/.runs/operations-scheduler.lock` (its process id). Another start finds that process alive with a fresh heartbeat and exits at once, so the task may be started again at any time; a lock whose process is gone, or whose scheduler has been silent for ten minutes, is taken over. Unexpected errors are logged in `worker/.runs/operations-scheduler.log` and do not end the scheduler.

The owner sees the operations' health on the desk (a banner on every desk page, linking to Operations): the scheduler not running, a scheduled job whose own work failed in the last day, the weekday market run not completed by 17:15 Pacific, and failed production uploads (a warning: local data is current).

Persistent files, all ignored by Git:

- `worker/.runs/operations-config.json` — enabled flags and cron expressions.
- `worker/.runs/operations-state.json` — heartbeat, queue, next runs and last-run status. Written to the disk before it replaces the old file; when it is missing or does not read at start, each job's last run is rebuilt from the run history and only the commands not yet handled are read (an unreadable file is kept beside it as `operations-state.json.unreadable-<ms>`).
- `worker/.runs/operations-commands.jsonl` — local owner-only UI command queue.
- `worker/.runs/<run-id>.log` — stdout/stderr for each job.

Cloud cannot spawn jobs. Every mutation requires the owner admin role and `LOCAL_WORKER_UI=1` on the home server. If `INGEST_URL` is absent, the scheduler supplies the local ingest URL; it never supplies a production URL.

## 3. Operating modes

- **Scheduled:** enabled by default; cron roots and dependency children form the normal pipeline.
- **Paused:** fully configured but disabled until the owner enables the job in the UI.
- **Manual:** run only on demand; research and dry-run jobs never acquire an automatic cron.
- **Review gate:** documentation-only apply or unfinished work; not UI-runnable.
- **Frozen:** no requests or execution; currently GDELT.

## 4. Registry summary

| Job | Mode | Cron / trigger | Destination |
|---|---|---|---|
| Stocktwits hourly pulse | scheduled | 30 * * * * | Rows go to the ingest route at INGEST_URL (the local server by default); no production push (off since 2026-11-13). |
| EDGAR filing cache refresh | scheduled | 0 2 * * * | Local raw cache only; no production write. |
| Complete EX-99 expectations cache | scheduled | 20 2 * * * | Local expectations cache only. |
| Companyfacts local snapshot | scheduled | 0 3 * * * | Local MySQL through the local factsSnapshot ingest route; no production write. |
| S&P 500 incremental companyfacts | scheduled | 30 23 * * * | Local MySQL and the D:-only raw cache; no production write and no research-universe expansion. |
| EDGAR Russell 1000 filing cache | scheduled | 40 2 * * * | Local raw cache only. |
| Russell 1000 release-calendar addendum | scheduled | 50 2 * * * | Local D: addendum only; no pinned-file or production write. |
| Russell 1000 incremental companyfacts | scheduled | 50 23 * * * | Local MySQL and the existing D: raw cache; no production or research-database write. |
| Canonical research series | scheduled | after facts-fetch-daily | Local MySQL. |
| Schwab REST daily snapshot | scheduled | 45 16 * * 1-5; 0 4 * * 2-6 | Local D: archive only; raw chains never leave home. The production push of daily OHLCV is off since 2026-11-13 (OPERATIONAL_PUSH unset). |
| Schwab normalized UI snapshot | scheduled | after schwab-fetch-daily | Local normalized snapshot (schwab-market-data.json) and gzip; no production push (off since 2026-11-13). |
| Schwab Feature Lab materialization | scheduled | after schwab-snapshot | Local Feature Lab UI only; no production factor promotion. |
| Schwab market context pack | scheduled | 10 * * * * | Local schwab-context.json only; no production push (off since 2026-11-13); no accounts, orders or full-universe streaming. |
| Schwab REST daily snapshot · S&P 500 and funds | scheduled | 10 16 * * 1-5; 30 4 * * 2-6 | Local only: no operational push, no normalized UI snapshot and no production write. |
| Option features · evening chains | scheduled | after schwab-fetch-sp500 + schwab-fetch-daily | Local file only; no production write. |
| Schwab daily bars into local prices | scheduled | after schwab-fetch-sp500 + schwab-fetch-daily | Local MySQL only; no production push (off since 2026-11-13). |
| Upcoming stock splits (Yahoo calendar) | scheduled | 15 6 * * * | Local D: only; no production write. |
| Schwab Russell 1000 daily prices | scheduled | 35 16 * * 1-5 | Local D: market-data archive only; no orders, accounts, production or existing archive write. |
| Yahoo Russell 1000 corporate actions | scheduled | 0 6 * * 0 | Local D: only; no prices for the app and no production write. |
| Yahoo sector profiles · S&P 500 and Russell 1000 | manual | manual | Local D: only; no database or production write. |
| S&P 400 GICS list (Wikipedia) | manual | manual | Local D: only; no database or production write. |
| Russell 1000 sectors for the desk | manual | after yahoo-sector-profiles + sp400-gics-list | Local D: only; the desk snapshot's `others` carry the sector and its source. |
| Upcoming splits · Russell 1000 | scheduled | 20 6 * * * | Local D: only; no production write or registry-calendar replacement. |
| Russell 1000 corrected panel | scheduled | 30 6 * * 0 | Local D: only; no production, scheduler or research-database write. |
| Prices as traded of the companies outside the S&P price standard (rule j2) | scheduled | after r1000-panel-weekly | Local D: only, read by the Company Outlook (lab rule j2); no production write and no database write. |
| Desk market snapshot | scheduled | after schwab-daily-bars | Local static UI artifact read by desk.snapshot; no production write and no push lane. |
| Earnings moves against the priced move | scheduled | after desk-snapshot | Local files read by desk.earningsMoves and desk.companyEarningsMoves (owner and NDA reviewers only); no production write. |
| Earnings history and seasons by sector | scheduled | after desk-snapshot | Local files read by desk.companyEarningsHistory and desk.earningsSeasons (every signed-in user; each report's consensus only for the owner and NDA-accepted reviewers); no production write. |
| Implied volatility history and rank | scheduled | after desk-snapshot | Local files read by desk.companyOptionHistory and desk.optionMarket (the owner and NDA reviewers); no production write. |
| Schwab live prices every 5 minutes | scheduled | 40,45,50,55 6 * * 1-5; */5 7-12 * * 1-5; 0,5,10,15,20 13 * * 1-5 | Local only: no production push and no write to the daily price history. |
| Desk snapshot with live prices | scheduled | after schwab-intraday | Local static UI artifacts read by desk.snapshot and desk.intradayMarket; no production write. |
| Prediction-market expectations daily | scheduled | 15 16 * * * | Local D: archive and local UI artifact only; no production writes or automatic reportFile push. |
| Standard prices weekly gated refresh | scheduled | 0 2 * * 0 | Local D: artifacts and alpha_research only; no production write and no alpha_engine production mutation. |
| FINRA short interest | scheduled | 25 6 * * * | Local D: archive and a local file read by company.shortInterest and the desk snapshot; no production write and no database write. |
| FINRA short interest · Russell 1000 | scheduled | 25 6 * * * | Local D: archive and local r1000 file only; no production, standard-table or registry-file write. |
| FINRA daily short-sale volume | scheduled | 10 17 * * 1-5 | Local D: archive only; no production write and no database write. |
| News: wires, SEC current 8-Ks and market feeds | scheduled | 2-59/5 * * * * | Local D: archive only; research input; no production write and no database write. |
| News: GDELT knowledge-graph files (static, every 15 minutes) | scheduled | 6,21,36,51 * * * * | Local D: archive only; research input, not yet read by the news reader or the desk; no production write and no database write. |
| News: per-company feeds and macro releases | scheduled | 10 1,15,17,19,21,23 * * * | Local D: archive only; research input; no production write and no database write. |
| News: followed companies during the session | scheduled | 10 6,9,12 * * * | Local D: archive only; research input; no production write and no database write. |
| News: the local model reads new items | scheduled | 4-59/10 * * * * | Local D: archive only; research input; no production write and no database write. |
| Russell 1000 current universe | scheduled | 20 5 * * 0 | Local universe file and D: evidence only; no production, database or app-registry write. |
| ETF share counts (money flows) | scheduled | 7 * * * * | Local D: archive only; research input; no production or database write. |
| Schwab 1- and 5-minute history save | scheduled | 0 8 * * 6 | Local D: archive only; research input; no production or database write. |
| News: company index for name resolution | scheduled | 50 5 * * 0 | Local D: only; no production write and no database write. |
| Desk news files | scheduled | 8-59/10 * * * * | Local static files read by desk.news and desk.companyNews; no production write and no database write. |
| News briefs for followed companies | scheduled | after desk-news | Local D: archive and local static files; no production write and no database write. |
| Alpha Vantage analysts' EPS estimates | scheduled | 40 6 * * * | Local D: archive only; research input; no production write and no database write. |
| Yahoo analysts' estimates · S&P 500 and Russell 1000 | scheduled | 22 5 * * * | Local D: files only, read by the lab's outlook build; no production write and no database write. |
| Export-control rules (Federal Register) | scheduled | 20 5 * * * | Local D: files only; no production write and no database write. |
| Linked companies: SEC filings | scheduled | 50 4 * * * | Local D: files only; no production write and no database write. |
| Linked companies: Stocktwits messages | scheduled | 35 * * * * | Local D: files only; no production write and no database write. |
| Company outlook files of the sector-template companies, in slices | scheduled | 30 18 * * *;0,30 19-23 * * *;0,30 0-1 * * * | Local files read by desk.companyOutlook and desk.outlookForward; no production write and no database write. |
| Company outlook files | scheduled | 40 5 * * * | Local files read by desk.companyOutlook (owner only); no production write and no database write. |
| Guidance standard daily gated refresh | scheduled | 25 2 * * * | Local D: artifacts only; no production write and no database write. |
| Guidance g3: new releases to the release reading | scheduled | 20 3 * * * | Local D: artifacts and the Anthropic Batch API (research key from .env, read by the lab reader only); no production write and no database write. |
| Guidance g3 and reported figures nightly gated build | scheduled | 15 5 * * * | Local D: artifacts only; no production write and no database write. |
| Standard fundamentals daily gated refresh | scheduled | 12 3 * * * | Local D: artifacts only; no production write, no database write (the research database keeps v3.1). |
| Russell 1000 standard fundamentals gated refresh | scheduled | 12 4 * * * | Local D: artifacts and read-only alpha_engine queries only; no production, research-database or S&P-standard write. |
| Insider standard daily gated refresh | scheduled | 35 3 * * 1-6 | Local D: artifacts only; no production write, no database write (the research tables are loaded by std-insiders-db-load on Sundays). |
| Russell 1000 insider filings and price basis | scheduled | 0 4 * * * | Local D: artifacts only; no production, research-database or standard-table write. |
| Insider standard weekly database load | scheduled | 10 4 * * 0 | Local D: artifacts and alpha_research only; no production write and no alpha_engine mutation. |
| FRED and ALFRED vintage refresh | scheduled | 30 5 * * * | Local D: vintage archive; no production push (off since 2026-11-13). |
| FRED series of the sector templates | scheduled | 35 5 * * * | Local D: archive only, read by the lab's outlook builds; no production write and no database write. |
| FRED series of the bonds view | scheduled | 45 5 * * * | Local D: archive only, read by the bonds view's build; no production write and no database write. |
| Desk bonds view | scheduled | after macro-fred-weekly + macro-fred-sector + macro-fred-bonds | Local file read by desk.bonds; no production write and no database write. |
| Treasury auction results | scheduled | 20 17 * * 1-5 | Local D: archive only, read by the bonds view's auctions build; no production write and no database write. |
| Desk Treasury auctions card | scheduled | after treasury-auctions | Local file read by desk.auctions; no production write and no database write. |
| Desk macro card | scheduled | after macro-fred-weekly | Local file read by dashboard.macro; no production write and no database write. |
| Measured share reactions to rates, oil, the dollar and credit | scheduled | after r1000-panel-weekly | Local file read by desk.macroReactions; no production write and no database write. |
| Daily returns behind the Portfolio page's risk reading | scheduled | after r1000-panel-weekly | Local file read by desk.listReturns; no production write and no database write. |
| Red flags and quality profile of every company | scheduled | after std-fundamentals-r1000-refresh | Local file read by desk.companyProfile; no production write and no database write. |
| Screener analysis columns and reference screens | scheduled | after desk-snapshot | Local file read by desk.analysis and the research log on D:; no production write and no database write. |
| Screener analysis columns after the morning's company files | scheduled | after desk-company-statements + desk-company-r1000 + company-profile-daily | Local file read by desk.analysis; no production write and no database write. |
| Sector sets: bank measures | scheduled | after facts-fetch-r1000 | Local file read by desk.companySectorSet; no production write and no database write. |
| Bank capital: FR Y-9C ratios | scheduled | after desk-sector-sets | Local file read by desk.companySectorSet; no production write and no database write. |
| Latest 10-Ks' own maturity tables | scheduled | after desk-company-statements | Local D: archive only, read by the debt and refinancing build; no production write and no database write. |
| Debt and refinancing | scheduled | after desk-bonds + desk-company-statements + desk-company-r1000 + debt-filings | Local file read by desk.companyDebt and desk.debtSummary (the company page, the Screener and the Portfolio page); no production write and no database write. |
| Forecast scripts: the next quarter's figures | scheduled | 58 5 * * * | Local D: files read by desk.companyForecastScript (the owner's card on the company page); no production write and no database write. |
| OFAC daily event refresh | scheduled | 40 5 * * * | Local macro archive only; no production write. |
| Macro manifest and availability QA | scheduled | 55 5 * * * | Local fail-closed QA gate only. |
| Company macro exposure evidence | scheduled | after research-series | Local static evidence only; no production write. |
| Pilot SEC exposure evidence refresh | scheduled | 5 6 * * * | Local static evidence only; no production write. |
| Availability-anchored macro scenarios | scheduled | after macro-manifest-qa + company-exposure-evidence + pilot-exposure-evidence + macro-transmission-atlas | Local Scenario Lab only; no production write. |
| Historical macro shock calibration | scheduled | after macro-manifest-qa | Local Scenario Lab only; no production write. |
| OFAC first-release macro event study | scheduled | after macro-manifest-qa | Local research artifact only; no production write or probability promotion. |
| Macro Transmission Atlas | scheduled | after macro-event-study + research-series | Local research artifact only; no production write or probability promotion. |
| Production UI rebuild | scheduled | after schwab-daily-bars + schwab-feature-lab | Local production server files only; no cloud deployment. |
| Local morning brief | paused | 15 7 * * * | Local only; no production push. |
| Daily operations health report | scheduled | 20 7 * * * | Local daily-operations.json and .md, read by the Operations page; no production push (off since 2026-11-13). |
| Data health and quarantine | scheduled | after research-series + schwab-daily-bars + edgar-exhibits-daily + schwab-feature-lab | Local read-only QA artifacts; no production write, schema change or retroactive data removal. |
| Run log retention | scheduled | 20 3 * * * | Local worker/.runs only. |
| Weekly coverage and drift report | scheduled | 45 7 * * 1 | Local weekly-coverage.json and .md, read by the Operations page; no production push (off since 2026-11-13). |
| 13F holdings and full-book refresh | scheduled | 0 5 * * 1,4 | Local MySQL; production transfer is a separate reviewed manual job. |
| Fund books: new 13F reports | scheduled | 30 21 * * * | Local raw cache only; no database write and no production write. |
| Fund books: quarter-end books | scheduled | after fund-books-fetch | Local files on D:; no database write and no production write. |
| Fund books: flows for the desk | scheduled | after fund-books | Local files read by the desk; no database write and no production write. |
| Schwab token keepalive | scheduled | 0 2 */2 * * | Local credential store only. |
| Money map: insiders | scheduled | after std-insiders-refresh | Local file read by the desk; no production write and no database write. |
| Congress: House transaction reports | scheduled | 45 3 * * * | Local raw archive on D:; no production write and no database write. |
| Congress: Senate transaction reports | scheduled | after congress-house-daily | Local raw archive on D:; no production write and no database write. |
| Congress: parse new reports | scheduled | after congress-senate-daily | Local files on D:; no production write and no database write. |
| Money map: politicians | scheduled | after congress-parse-daily | Local file read by the desk; no production write and no database write. |
| Money map: how it trades | scheduled | after schwab-daily-bars | Local files read by the desk; no production write and no database write. |
| Money map: activists (Schedule 13D) | scheduled | after edgar-fetch-daily | Local file read by the desk; no production write and no database write. |
| Desk company files · Russell 1000 outside the S&P 500 | scheduled | after edgar-fetch-daily + std-fundamentals-r1000-refresh + r1000-insiders-refresh | Local files read by the desk procedures; no production write. |
| Desk company files | scheduled | after edgar-fetch-daily | Local files read by the desk procedures; no production write. |
| Read-only research reconciliation | manual | manual | Console/log only. |
| Fundamental integrity and continuity audit | manual | manual | Read-only QA report; no repairs, deletions or silent interpolation. |
| EDGAR coverage and continuity gap analysis | manual | after fundamental-integrity-audit | Read-only EDGAR remediation manifest. |
| Schwab fundamental gap mapping | manual | after edgar-gap-analysis + schwab-context-hourly | Read-only candidate map for a later reviewed repair plan. |
| Per-company EDGAR remediation and Schwab fallback | manual | after schwab-context-hourly | Local reviewed remediation plan; no automatic value insertion or production sync. |
| DoltHub historical option export | manual | manual | D:-only historical research archive. |
| DoltHub export validation | manual | after dolthub-export | Local QA artifact. |
| Historical option feature materialization | manual | after dolthub-validate | Local historical feature archive. |
| Preregistered option hypothesis research | manual | after dolthub-features | Local research artifacts only. |
| Expected-move calibration | manual | after dolthub-features | Local research artifact. |
| Volatility-target historical replay | manual | after dolthub-features | Local research artifact. |
| Stooq price archive import | manual | manual | Local MySQL; no browser storage credential required. |
| Signals production dry-run | manual | manual | Review console only. |
| Facts production dry-run | manual | manual | Review console only. |
| Reviewed signals production push | blocked | after signals-dry-review | Production only after explicit terminal review. |
| Reviewed facts production push | blocked | after facts-dry-review | Production only after explicit terminal review. |
| Independent-universe and macro-regime validation | manual | manual | Console/log research evidence only. |
| Sector-neutral portfolio evaluation | manual | manual | Console/log research evidence only. |
| Sector volatility-target holdout evaluation | manual | manual | Console/log research evidence only. |
| Frozen research protocol validation | manual | manual | Console/log only. |
| 13F top-300 universe rebuild | manual | manual | Local tracked universe candidate for review; not a daily job. |
| Research coverage expansion | blocked | manual | Blocked pending universe design. |
| signals.note migration gate | blocked | after mysql-backup-restore | Blocked by mysql-backup-restore. |
| Schwab OAuth browser authorization | manual | manual | Interactive terminal/browser flow, not scheduler-runnable. |
| Optional ORATS option lane | blocked | manual | Blocked; no scheduled collection. |
| Legacy cloud ad-hoc job queue | blocked | manual | Blocked from home cron. |
| MySQL backup and restore gate | manual | manual | Manual only; backups outside Git with the last ten retained and pruning only through --prune. |
| Selective AAPL/SPY streaming | blocked | manual | Future local streaming lane only. |
| GDELT collector and backfill | frozen | manual | None. |

## 5. Complete job documentation

### 1. Stocktwits hourly pulse

- **ID:** `stocktwits-hourly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 30 * * * *
- **Dependencies:** none
- **Purpose:** Capture the latest public message window without disturbing EDGAR or the GPU.
- **Input:** worker/universe.json; public 30-message stream per active ticker.
- **Output:** Deterministic buzz and labeled-sentiment rows; optional local-LLM crowd rows (gemma4:12b since 2026-11-27, qwen3.5:9b before) when Ollama is available.
- **Destination:** Rows go to the ingest route at INGEST_URL (the local server by default); no production push (off since 2026-11-13).
- **Requirements:** network, server
- **Operational note:** Reruns dedupe by newest message payload key. The GPU is never a hard dependency for deterministic rows. The crowd model is in the payload key, so gemma and qwen rows never mix.

```powershell
npx tsx worker/stocktwits.mts
```

### 2. EDGAR filing cache refresh

- **ID:** `edgar-fetch-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 0 2 * * *
- **Dependencies:** none
- **Purpose:** Incrementally cache new 10-K, 10-Q, 8-K and amendments before any LLM work.
- **Input:** SEC submissions and filing documents; edgar-universe.json; existing per-CIK manifests.
- **Output:** Raw filings and atomic manifests under the EDGAR cache on the large archive drive.
- **Destination:** Local raw cache only; no production write.
- **Requirements:** network, driveD
- **Operational note:** Network-only. Existing manifests make reruns incremental. This is the parent of the paused tone lane.

```powershell
npx tsx worker/edgar-fetch.mts --universe edgar-universe.json
```

### 3. Complete EX-99 expectations cache

- **ID:** `edgar-exhibits-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 20 2 * * *
- **Dependencies:** none
- **Purpose:** Preserve every substantive earnings exhibit, including the main release and supplements.
- **Input:** SEC exhibit-bearing filings for the current 50-name expectations universe.
- **Output:** Hash-linked EX-99 cache with completeness metadata.
- **Destination:** Local expectations cache only.
- **Requirements:** network, driveD
- **Operational note:** Independent from the legacy tone exhibit selection; never reduces documents to the largest exhibit.

```powershell
npx tsx worker/edgar-exhibits.mts --universe research-universe-50.json
```

### 4. Companyfacts local snapshot

- **ID:** `facts-fetch-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 0 3 * * *
- **Dependencies:** none
- **Purpose:** Refresh SEC XBRL companyfacts into local MySQL with first-filed availability intact.
- **Input:** SEC companyfacts JSON and research-universe-50.json.
- **Output:** One complete, validated facts snapshot per CIK; raw JSON remains cached on D:.
- **Destination:** Local MySQL through the local factsSnapshot ingest route; no production write.
- **Requirements:** network, server, mysql, driveD
- **Operational note:** Requires exactly one reachable local web server on port 3000 and INGEST_URL pointing to it.

```powershell
npx tsx worker/facts-fetch.mts --universe research-universe-50.json
```

### 5. S&P 500 incremental companyfacts

- **ID:** `sp500-facts-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 30 23 * * *
- **Dependencies:** none
- **Purpose:** Collect relevant new SEC companyfacts for the deduplicated S&P 500 snapshot without redundant full downloads.
- **Input:** Deduplicated edgar-universe.json, recent financial/XBRL forms and amendments, shared per-CIK raw cache and atomic manifests.
- **Output:** Resumable per-CIK raw snapshots and manifest transitions with a staggered seven-day full reconciliation baseline.
- **Destination:** Local MySQL and the D:-only raw cache; no production write and no research-universe expansion.
- **Requirements:** network, server, mysql, driveD
- **Operational note:** Independent from research-50: failures never block its dependency chain, and this job has no research-series/factors downstream.

```powershell
npx tsx worker/facts-fetch.mts --universe edgar-universe.json
```

### 6. EDGAR Russell 1000 filing cache

- **ID:** `edgar-fetch-r1000`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 40 2 * * *
- **Dependencies:** `edgar-fetch-daily`
- **Purpose:** Incrementally cache panel-era Russell 1000 and still-listed former-company submission metadata through the existing collector and shared SEC budget, without downloading document bodies.
- **Input:** SEC submissions and filing metadata; research-universe-r1000-current.json; shared per-CIK manifests.
- **Output:** Atomic manifests and preserved existing raw EDGAR cache; no alternate cache, primary-document or production write.
- **Destination:** Local raw cache only.
- **Requirements:** network, driveD
- **Operational note:** Enabled since 2026-11-28 (phase 1 accepted). The r1000 scope starts 2019-01-01 and includes the six forms the addendum reads. --metadata-only preserves existing fetched flags and fallback names and downloads no primary or exhibit documents; the registry default is unchanged. Addendum inputs are submission metadata, not EX-99 contents; two item retries then todo and continue.

```powershell
npx tsx worker/edgar-fetch.mts --universe research-universe-r1000-current.json --from 2019-01-01 --forms 10-K,10-K/A,10-Q,10-Q/A,8-K,8-K/A --metadata-only
```

### 7. Russell 1000 release-calendar addendum

- **ID:** `calendar-addendum-r1000`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 50 2 * * *
- **Dependencies:** `edgar-fetch-r1000`
- **Purpose:** Add new Russell 1000 filings and quarters to a separate addendum without touching the pinned calendar or registry addendum.
- **Input:** Pinned r1000 release calendar and the shared SEC cache.
- **Output:** D:/research/alpha-engine/engine/events/addendum-r1000 with its own filings, quarters and manifest.
- **Destination:** Local D: addendum only; no pinned-file or production write.
- **Requirements:** driveD
- **Operational note:** Enabled since 2026-11-28 (phase 1 accepted). The registry --sets default remains 50,rest,six and its output path is unchanged.

```powershell
npx tsx scripts/build-calendar-addendum.mts --sets r1000 --out D:/research/alpha-engine/engine/events/addendum-r1000
```

### 8. Russell 1000 incremental companyfacts

- **ID:** `facts-fetch-r1000`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 50 23 * * *
- **Dependencies:** `sp500-facts-daily`
- **Purpose:** Collect relevant new SEC companyfacts for current Russell 1000 and still-listed former companies through the existing incremental collector.
- **Input:** research-universe-r1000-current.json, recent financial/XBRL forms and amendments, shared per-CIK raw cache and manifests.
- **Output:** Resumable raw snapshots and local factsSnapshot ingests with first-filed availability preserved.
- **Destination:** Local MySQL and the existing D: raw cache; no production or research-database write.
- **Requirements:** network, server, mysql, driveD
- **Operational note:** Enabled since 2026-11-28 (phase 1 accepted). Existing registry collection stays unchanged; two item attempts then todo and continue.

```powershell
npx tsx worker/facts-fetch.mts --universe research-universe-r1000-current.json
```

### 9. Canonical research series

- **ID:** `research-series`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `facts-fetch-daily`
- **Purpose:** Convert current local facts into canonical vintage-aware series points.
- **Input:** Local facts snapshots written by facts-fetch-daily.
- **Output:** Atomically replaced series_points per CIK.
- **Destination:** Local MySQL.
- **Requirements:** mysql
- **Operational note:** Dependency-triggered after a successful facts refresh; no SEC request and no arbitrary delay guess.

```powershell
npx tsx scripts/build-research-series.mts --universe research-universe-50.json
```

### 10. Schwab REST daily snapshot

- **ID:** `schwab-fetch-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 45 16 * * 1-5; 0 4 * * 2-6
- **Dependencies:** none
- **Purpose:** Capture chains, quotes, daily price history and instruments with hashes and availability timestamps.
- **Input:** Schwab Market Data Production; local token file; research-universe-50.json.
- **Output:** D:-only raw snapshots and a resumable manifest; User Preference status is recorded separately for streaming setup.
- **Destination:** Local D: archive only; raw chains never leave home. The production push of daily OHLCV is off since 2026-11-13 (OPERATIONAL_PUSH unset).
- **Requirements:** network, driveD
- **Operational note:** Same-day complete tickers resume without redownloading. The operational push lane is off (owner, 2026-11-13); only the owner can turn it on. No raw option chains, accounts or orders leave home. User Preference 401 does not invalidate REST data.

```powershell
npx tsx worker/schwab-fetch.mts --universe research-universe-50.json
```

### 11. Schwab normalized UI snapshot

- **ID:** `schwab-snapshot`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `schwab-fetch-daily`
- **Purpose:** Normalize the latest valid chain per ticker and expose credential-free static data to /market-data.
- **Input:** Latest Schwab manifest entries and raw chains.
- **Output:** public/reports/schwab-market-data.json with OSI IDs, DTE and QA, plus a local hash-verified gzip artifact under worker/.runs/precomputed-page-data.
- **Destination:** Local normalized snapshot (schwab-market-data.json) and gzip; no production push (off since 2026-11-13).
- **Requirements:** review
- **Operational note:** Hash mismatches, truncated chains and provider failures remain visible. Only the normalized report enters the automatic operational lane; no factor promotion. The existing writer also produces local gzip after the public and bundled JSON writes, independent of the later push outcome.

```powershell
npx tsx worker/build-schwab-market-data.mts
```

### 12. Schwab Feature Lab materialization

- **ID:** `schwab-feature-lab`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `schwab-snapshot`
- **Purpose:** Materialize small provider-specific ATM IV, expected-move, DTE, skew, put/call, turnover, spread and RV20 feature snapshots.
- **Input:** Latest normalized Schwab snapshot, raw daily price history and manifest.
- **Output:** public/reports/schwab-features.json and an updated production copy with source-snapshot lineage.
- **Destination:** Local Feature Lab UI only; no production factor promotion.
- **Requirements:** review
- **Operational note:** 0DTE expected move and RV20 remain null when their inputs are insufficient. Skew and IV−RV20 are descriptive, not directional signals.

```powershell
npx tsx worker/schwab-features.mts
```

### 13. Schwab market context pack

- **ID:** `schwab-context-hourly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 10 * * * *
- **Dependencies:** none
- **Purpose:** Refresh market hours, S&P/Nasdaq/Dow movers, instrument profiles and AAPL/SPY five-minute bars separately from option chains.
- **Input:** Schwab Market Data Production, existing instrument files and the local token.
- **Output:** schwab-context.json with sessions, movers, primitive fundamental fields, intraday VWAP/opening range and per-endpoint provenance.
- **Destination:** Local schwab-context.json only; no production push (off since 2026-11-13); no accounts, orders or full-universe streaming.
- **Requirements:** network, driveD
- **Operational note:** Hourly context is independent of daily option features. Missing endpoints remain visible; push failure marks the job error after one retry. No GPU is used.

```powershell
npx tsx worker/schwab-context.mts
```

### 14. Schwab REST daily snapshot · S&P 500 and funds

- **ID:** `schwab-fetch-sp500`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 10 16 * * 1-5; 30 4 * * 2-6
- **Dependencies:** none
- **Purpose:** Capture chains, quotes, daily price history and instruments for every S&P 500 company outside the research 50 (both listings of dual-class companies), SPY and the eleven sector funds.
- **Input:** Schwab Market Data Production; local token file; edgar-universe.json minus research-universe-50.json, plus the funds.
- **Output:** D:-only raw snapshots under schwab-sp500 with their own resumable manifest.
- **Destination:** Local only: no operational push, no normalized UI snapshot and no production write.
- **Requirements:** network, driveD
- **Operational note:** About 465 tickers in roughly 30 minutes, paced below the provider's limit of 120 requests a minute; the access token is renewed during the run. The research-50 lane, its UI snapshot and its production push are unchanged.

```powershell
npx tsx worker/schwab-fetch.mts --price-series --exclude research-universe-50.json --skip-preferences --root D:/research/alpha-engine/schwab-sp500
```

### 15. Option features · evening chains

- **ID:** `option-features-sp500`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `schwab-fetch-sp500`, `schwab-fetch-daily`
- **Purpose:** Read every company's latest evening chain (the three Schwab archives: S&P 500, research, Russell 1000) into the per-expiry-window figures of the desk: at-the-money volatility, expected move, skew and put/call open interest, so every company page has its Options card, the options cone and the implied move of the next report.
- **Input:** The schwab-sp500, schwab and schwab-r1000 chain archives on D: through their manifests (each ticker's newest complete capture made from 16:00 Eastern on whose quotes are of that same day, its file hash checked) and each archive's daily price history for the 20-day realized volatility.
- **Output:** worker/.runs/desk-company/option-features-sp500.json, read by the desk snapshot for every company.
- **Destination:** Local file only; no production write.
- **Requirements:** driveD
- **Operational note:** Added 2026-12-05; both archives and evening captures only since 2026-12-07; the Russell archive since 2026-12-08 (its fetch at 16:35 is queued before the research fetch at 16:45, so the queue runs it first). The fetch's morning and weekend runs write chains with the last close's quotes valued again by the vendor (another price, fewer days): on a Monday morning the at-the-money volatility 8 to 30 days out read 3.4 points off at the median of 171 companies. Such a capture is not read, so the desk keeps the last evening's figures until the next evening. Runs after both fetches, so the evening's desk snapshot reads the same evening's chains. A capture more than four days behind the archives' newest is left out; contracts that expired before the capture form no bucket; the at-the-money volatility is read only from a quote with a bid, a spread no wider than its mid and a strike within 5% of the price. Stops without writing when fewer than half the tickers give features.

```powershell
npx tsx scripts/build-option-features-sp500.mts
```

### 16. Schwab daily bars into local prices

- **ID:** `schwab-daily-bars`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `schwab-fetch-sp500`, `schwab-fetch-daily`
- **Purpose:** Store every completed official daily candle of the three Schwab archives (research 50, S&P 500, Russell 1000) in local prices, so a day one run misses is filled by the next.
- **Input:** pricehistory files of the schwab, schwab-sp500 and schwab-r1000 archives (about one month each).
- **Output:** Local prices rows (source schwab after each series' last Stooq bar, schwab-hist on dates the Stooq history covers) and worker/.runs/local-generated/schwab-daily-bars.json with inserts, conflicts and holes against SPY's sessions.
- **Destination:** Local MySQL only; no production push (off since 2026-11-13).
- **Requirements:** mysql, driveD
- **Operational note:** The app lets Schwab win on its dates, so raw Schwab bars never enter dates of the dividend-adjusted Stooq history (they are kept as schwab-hist). A stored close is never changed one by one: a different close is a conflict and marks the job error. One window is the exception: the newest five Schwab candles of a series are finalised by a later Schwab fetch (an evening fetch can still carry a provisional close and volume) when the close moved by at most 0.5% and no older close moved; each such correction is listed in the report. A split is the other exception: when Schwab re-bases a series' whole history by one factor, the stored history before the new basis is re-based in every source, the event goes to worker/.runs/price-adjustments.jsonl, and the run goes on. A conflict confirmed by a second source is settled by hand with --accept-close TICKER:YYYY-MM-DD:CLOSE (repeatable; first use 2026-11-30 for INTC and MU 2026-11-27, whose after-hours closes had been stored), e.g. npx tsx worker/schwab-daily-bars.mts --accept-close INTC:2026-11-27:57.4 --dry-run. A special distribution Schwab takes off the history is recognised when its quote declares the amount; when the quote names only the regular dividend of the same ex-date, a reviewer confirms the special one from a second source and lists it in worker/accepted-distributions.json, which every run reads (first entry RLI $3.00 ex 2026-11-30, confirmed by Yahoo's dividends; without it the run failed with 20 conflicts). Since 2026-11-30 the run also stores the Russell 1000 companies outside the S&P 500 (schwab-r1000 archive, schwabDailyBarSeries()).

```powershell
npx tsx worker/schwab-daily-bars.mts
```

### 17. Upcoming stock splits (Yahoo calendar)

- **ID:** `split-calendar`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 15 6 * * *
- **Dependencies:** none
- **Purpose:** The daily split watch: the US stock splits Yahoo's split calendar lists for the next 60 days, with the companies of our price series flagged (owner's go, 2026-11-13).
- **Input:** Yahoo's split calendar (one session cookie and crumb, at most eight requests two seconds apart) and the price-series list.
- **Output:** D:\research\alpha-engine\prices\split-calendar\<date>.json and latest.json.
- **Destination:** Local D: only; no production write.
- **Requirements:** network, driveD
- **Operational note:** First run 2026-11-13: SNDK 8-for-1 on 2026-11-20. The daily bars job re-bases a series when Schwab re-bases its history; this calendar says which splits to expect. A failed fetch fails the job, so it shows on the desk's operations banner.

```powershell
npx tsx worker/split-calendar.mts
```

### 18. Schwab Russell 1000 daily prices

- **ID:** `schwab-fetch-r1000`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 35 16 * * 1-5
- **Dependencies:** none
- **Purpose:** Capture chains, quotes, daily price history and instruments for the current Russell 1000 and still-listed former companies in a separate archive.
- **Input:** Schwab Market Data Production; research-universe-r1000-current.json; local token file.
- **Output:** D:/research/alpha-engine/schwab-r1000 with atomic per-ticker checkpoints and resume evidence.
- **Destination:** Local D: market-data archive only; no orders, accounts, production or existing archive write.
- **Requirements:** network, driveD
- **Operational note:** Weekdays at 16:35, after the S&P fetch (16:10) and before the research-50 fetch (16:45): the scheduler runs one job at a time in queue order, so schwab-daily-bars, which follows the other two, stores the Russell session's bars the same evening. (At 17:10, until 2026-12-01, it ran after them and the Russell bars reached the desk a session late.) Not a dependency of schwab-daily-bars on purpose: a failed Russell fetch must not stop the S&P bars. 1,000 ms spacing; two item retries, then todo and continue.

```powershell
npx tsx worker/schwab-fetch.mts --price-series --universe research-universe-r1000-current.json --skip-market-series --skip-preferences --root D:/research/alpha-engine/schwab-r1000
```

### 19. Yahoo Russell 1000 corporate actions

- **ID:** `yahoo-actions-r1000-weekly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 0 6 * * 0
- **Dependencies:** none
- **Purpose:** Refresh dividends and split events for the current Russell 1000 and still-listed former companies into a new dated archive with per-ticker resume checkpoints.
- **Input:** Yahoo chart events only; research-universe-r1000-current.json.
- **Output:** D:/research/alpha-engine/prices/yahoo/r1000-actions-<stamp>, manifest.json and todo.jsonl.
- **Destination:** Local D: only; no prices for the app and no production write.
- **Requirements:** network, driveD
- **Operational note:** Generic client, 1.5 s spacing and at most two retries per ticker before todo. Enabled since 2026-11-28 (phase 2 accepted).

```powershell
npx tsx worker/yahoo-r1000-actions.mts
```

### 20. Yahoo sector profiles · S&P 500 and Russell 1000

- **ID:** `yahoo-sector-profiles`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Fetch Yahoo's profile sector and industry for the S&P 500 snapshot and the Russell 1000 companies outside it, the second source of the Russell sectors.
- **Input:** Yahoo quoteSummary assetProfile; api/services/gics-snapshot.ts; research-universe-r1000-current.json.
- **Output:** D:/research/alpha-engine/sectors/yahoo-profiles/<stamp>: one raw answer per ticker with its hash, manifest.json and todo.jsonl.
- **Destination:** Local D: only; no database or production write.
- **Requirements:** network, driveD
- **Operational note:** About 1,220 tickers, 1 s apart, two retries, then todo and continue (20 minutes). Run when the Russell universe changes (June reconstitution, quarterly additions), then russell-sectors. An existing folder resumes without asking again. First run 2026-11-30 (Kimi, K42): 1,216 of 1,218; FISV and NIQ have no Yahoo profile.

```powershell
npx tsx worker/yahoo-sector-profiles.mts
```

### 21. S&P 400 GICS list (Wikipedia)

- **ID:** `sp400-gics-list`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Save Wikipedia's list of S&P MidCap 400 members with their GICS sector and sub-industry, the first source of the Russell sectors (most Russell 1000 companies outside the S&P 500 are members).
- **Input:** https://en.wikipedia.org/wiki/List_of_S%26P_400_companies (one request, generic client name).
- **Output:** D:/research/alpha-engine/sectors/sp400-wikipedia/<stamp>: page.html and manifest.json (hash, rows, sector counts).
- **Destination:** Local D: only; no database or production write.
- **Requirements:** network, driveD
- **Operational note:** Fails, keeping the page for diagnosis, when the constituents table is missing or does not hold about 400 rows. The same kind of source as the S&P 500 GICS snapshot. Run with yahoo-sector-profiles, then russell-sectors.

```powershell
npx tsx worker/sp400-gics-list.mts
```

### 22. Russell 1000 sectors for the desk

- **ID:** `russell-sectors`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `yahoo-sector-profiles`, `sp400-gics-list`
- **Purpose:** Give each Russell 1000 company outside the S&P 500 a GICS sector: from the S&P 400 list where it is a member, otherwise Yahoo's sector mapped to GICS with three industry rules; check the mapping wherever GICS is known.
- **Input:** The newest complete yahoo-profiles and sp400-wikipedia folders; research-universe-r1000-current.json; the S&P 500 GICS snapshot; the Russell panel's SIC-mapped sectors (for comparison).
- **Output:** D:/research/alpha-engine/sectors/russell-sectors/<stamp> (sectors.json, validation.json, review.md, manifest.json) and, when every gate passes, the pointer current.json that the desk snapshot reads.
- **Destination:** Local D: only; the desk snapshot's `others` carry the sector and its source.
- **Requirements:** driveD, review
- **Operational note:** Gates: raw hashes, list size, at most 1% of companies without a sector, Yahoo's mapping at least 94% right on the S&P 500 and 88% on the Russell companies in the S&P 400 list, every industry rule confirmed and never contradicted. First publication 2026-12-01: 336 from the S&P 400 list, 366 from Yahoo, NIQ keeps the SIC-mapped sector; Yahoo 96.8% on the S&P 500 and 92.0% on the Russell S&P 400 members, the SIC map 80.3% on the same companies. A broken pointer stops the desk snapshot; no pointer means SIC-mapped sectors.

```powershell
npx tsx scripts/build-russell-sectors.mts --publish
```

### 23. Upcoming splits · Russell 1000

- **ID:** `split-calendar-r1000`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 20 6 * * *
- **Dependencies:** none
- **Purpose:** Flag upcoming splits for the Russell 1000 universe in a separate calendar without changing the registry calendar.
- **Input:** Yahoo split calendar and the price-series universe including research-universe-r1000-current.json.
- **Output:** D:/research/alpha-engine/prices/split-calendar-r1000/<date>.json and latest.json.
- **Destination:** Local D: only; no production write or registry-calendar replacement.
- **Requirements:** network, driveD
- **Operational note:** Enabled since 2026-11-28 (phase 2 accepted). Same polite request spacing and failure rules as the registry watch.

```powershell
npx tsx worker/split-calendar.mts --universe research-universe-r1000-current.json --out D:/research/alpha-engine/prices/split-calendar-r1000
```

### 24. Russell 1000 corrected panel

- **ID:** `r1000-panel-weekly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 30 6 * * 0
- **Dependencies:** `r1000-universe-weekly`, `yahoo-actions-r1000-weekly`
- **Purpose:** Build a new-stamp Russell 1000 panel with corrected K31.5 rules and current fable1/S&P extensions; advance current.json only after all six gates, chain, common-equity, complete extensions, current-member coverage and the daily raw-price-basis audit pass.
- **Input:** Accepted K31.5 builder/exclusions, current Schwab history merged with prior same-provider bars and completed SPY sessions, prior accepted instrument identities, current and registry Yahoo actions, daily unadjusted Yahoo evidence for every Schwab-Yahoo line, fable1/S&P history, dated common-equity classifications and hash-linked listing/OTC-cutoff reviews.
- **Output:** A new r1000-panel stamp and current.json only on success; the previous pointer survives failure. The registry actions refresh is a separate dated D: archive.
- **Destination:** Local D: only; no production, scheduler or research-database write.
- **Requirements:** driveD
- **Operational note:** Enabled since 2026-11-28 (K35.1 accepted). Stamps are never overwritten and retention is the owner's.

```powershell
npx tsx scripts/build-r1000-current-panel.mts --root D:/research/alpha-engine/schwab-r1000 --refresh-registry-actions
```

### 25. Prices as traded of the companies outside the S&P price standard (rule j2)

- **ID:** `std-prices-r1000-weekly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `r1000-panel-weekly`
- **Purpose:** Rebuild the daily prices as traded of every desk registry company that the S&P price standard p1 holds no file of, from Yahoo's daily chart checked session by session against the new Russell 1000 panel, and move the pointer after the gates.
- **Input:** The newest Yahoo Russell 1000 chart archive holding each ticker (prices/yahoo/r1000-actions-<stamp>), the current Russell 1000 panel, the desk's checked action files (worker/.runs/desk-company-r1000/actions), the desk snapshot's company list and the file list of p1.
- **Output:** D:/research/alpha-engine/prices/std-r1000/<stamp>/daily/<cik>.csv (p1's columns), manifest.json and todo.jsonl; the pointer prices/std-r1000/current.json only after the gates pass.
- **Destination:** Local D: only, read by the Company Outlook (lab rule j2); no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Owner, 2026-12-08: every company we hold, the index lists only filters (lab rule u1). The rule was written before its code: lab docs/outlook-prices-j2-2026-12-08.md. A company whose two sources disagree on more than five sessions, or that no session prices in both, gets no file and a to-do line with the reason; a single session they disagree on is left unpriced. Gates: every listed company has a file or a to-do line, three known cases, positive closes, increasing sessions, the last close within 0.5% of the panel, and no closed session moved against the previous build where Yahoo's events did not change; a failed gate leaves the pointer where it was and ends the job in error. Refuses an uncommitted lab src/prices.

```powershell
npx tsx ../alpha-engine-lab/src/prices/std-r1000-refresh.mts
```

### 26. Desk market snapshot

- **ID:** `desk-snapshot`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `schwab-daily-bars`
- **Purpose:** Rebuild the one precomputed file behind the desk view (market map, screener, earnings, research tools) once the day's closes are stored.
- **Input:** Local companies, daily closes (Stooq history, Schwab bars after it), earnings events, short interest, Form 4 rows, the Schwab fundamentals and latest quotes of both archives on D:, every company's option features from its latest evening chain (option-features-sp500), and each company's newest Yahoo estimates look-up of the last four days (consensus, last surprise, announced report date and session).
- **Output:** public/reports/desk-snapshot.json and its dist copy: one row per index company with returns, range, fundamentals, earnings dates, analysts' consensus, option features, plus breadth, sectors and the registry check.
- **Destination:** Local static UI artifact read by desk.snapshot; no production write and no push lane.
- **Requirements:** mysql, driveD
- **Operational note:** Stops without writing when a Schwab archive root is missing, so the previous snapshot stays in place. Option-derived fields reach only the owner and NDA reviewers. Reports registry rows that disagree with the GICS snapshot.

```powershell
npx tsx scripts/build-desk-snapshot.mts
```

### 27. Earnings moves against the priced move

- **ID:** `earnings-moves`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `desk-snapshot`
- **Purpose:** Set each earnings release's first reaction against the move the options priced on its eve (the at-the-money straddle to the first expiry after the reaction), and price the coming reports from the latest evening chain.
- **Input:** The release calendar in the desk company files (S&P and Russell folders), the Schwab option chains of the three archives on D: (S&P 500 since 2026-11-11, the research companies since 2026-10-31, the Russell 1000 since 2026-11-28), the local daily closes and sessions, and the desk snapshot's next report dates (every company).
- **Output:** worker/.runs/desk-company/earnings-moves.json (every measured report, each company's summary, the coming reports' priced moves) and earnings-moves/<cik>.json per company.
- **Destination:** Local files read by desk.earningsMoves and desk.companyEarningsMoves (owner and NDA reviewers only); no production write.
- **Requirements:** mysql, driveD
- **Operational note:** Added 2026-12-04. The history starts with the chain archives, so it grows one season at a time. The price under the straddle comes from put-call parity, because an evening chain carries the after-hours price. A release without a chain captured at its eve's close, or without an expiry within ten days of the reaction, is left out.

```powershell
npx tsx scripts/build-earnings-moves.mts
```

### 28. Earnings history and seasons by sector

- **ID:** `earnings-history`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `desk-snapshot`
- **Purpose:** Measure every earnings release of the S&P 500 and the other Russell 1000 companies since December 2021: its first reaction, the market over the same closes, and the move to the eve of the next report; sum up each company's record and each season by sector.
- **Input:** The release calendar in the desk company files (S&P and Russell, with the SEC's acceptance times), the local daily closes (Stooq history, Schwab after) and SPY, the desk snapshot's sectors and latest report sessions (Yahoo's time joined to the filing's), and on D: the EPS each release printed (figures standard f1), the saved Yahoo look-ups and the stored Alpha Vantage earnings histories.
- **Output:** worker/.runs/desk-company/earnings-history/<cik>.json per company and earnings-seasons.json.
- **Destination:** Local files read by desk.companyEarningsHistory and desk.earningsSeasons (every signed-in user; each report's consensus only for the owner and NDA-accepted reviewers); no production write.
- **Requirements:** mysql, driveD
- **Operational note:** Added 2026-12-05. The release is timed by the SEC's acceptance time (before the open, after the close); the latest report also by Yahoo's time when it is not later. A release filed during the session spans the two sessions around the report day. Each report's consensus (since 2026-12-05) follows the rule consensus_pair: Yahoo, then Alpha Vantage, on a figure the release printed, else one source's own pair. The build stops without writing when its latest reactions disagree with the snapshot's for more than 1% of the companies (at least 5), or when the f1 pointer, the Yahoo look-ups or the Alpha Vantage manifest is missing.

```powershell
npx tsx scripts/build-earnings-history.mts
```

### 29. Implied volatility history and rank

- **ID:** `option-history`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `desk-snapshot`
- **Purpose:** Carry the option standard's implied-volatility readings past its last session with the same reading of each evening's Schwab chains, for every company we hold with listed options (the Russell companies outside the S&P 500 from their archive's first evening, 2026-11-28, without the standard's history): 30-, 60- and 91-day at-the-money implied volatility, 25-delta skew, 21-session realized volatility, and where today's 30-day reading stands in its year.
- **Input:** The final option standard in alpha_research (std_option_builds, std_option_daily; read only), the chain archives schwab, schwab-sp500 and schwab-r1000 on D: through their manifests, the local daily closes and SPY's sessions, and the desk snapshot's companies (both lists).
- **Output:** worker/.runs/desk-company/option-history/<cik>.json per company and option-market.json; each chain's reading cached in D:/research/alpha-engine/option-desk/readings.r4.jsonl.
- **Destination:** Local files read by desk.companyOptionHistory and desk.optionMarket (the owner and NDA reviewers); no production write.
- **Requirements:** mysql, driveD
- **Operational note:** Added 2026-12-05. A session is read only from its own evening capture (made from 16:00 Eastern on that day, the file still matching the manifest's hash; since 2026-12-07): a later fetch of the same quotes is valued again by the vendor at another price and fewer days, so a session whose evening run was missed has no reading. Adjusted contracts (after mergers and spin-offs) are left out, a contract's implied volatility counts only with a two-sided quote, and the 25-delta skew is read only from quotes that pin the volatility within two points (half the spread over the vega; reading r4, 2026-12-06), so a company whose closing quotes are too wide has no skew that evening; a reading whose put-call parity price is more than 20% from the session's close is refused. The rank needs 100 readings in the year. The build stops without writing when fewer than half the companies have a reading on the latest session.

```powershell
npx tsx scripts/build-option-history.mts
```

### 30. Schwab live prices every 5 minutes

- **ID:** `schwab-intraday`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 40,45,50,55 6 * * 1-5; */5 7-12 * * 1-5; 0,5,10,15,20 13 * * 1-5
- **Dependencies:** none
- **Purpose:** Current prices of every daily price series (S&P 500 with both listings of dual-class companies, the research companies, SPY, the sector funds and, since 2026-11-30, the Russell 1000 companies outside the S&P 500: 1,218 symbols in 7 requests) every five minutes of a trading session, so the desk shows live prices and approximate five-minute paths; each run also keeps the Schwab access token fresh.
- **Input:** Schwab Market Data Production: market hours and batched quotes (about three requests); the local token file; the price-series universe.
- **Output:** D:\research\alpha-engine\schwab-intraday: <session>\<HHMM>.json (compact quotes), .raw.json only at 00/20/40 past the hour, <session>\bars.json (five-minute bars), live.json, manifest.jsonl.
- **Destination:** Local only: no production push and no write to the daily price history.
- **Requirements:** network, driveD
- **Operational note:** A holiday or a time outside the regular session ends the run without a snapshot. Bars come from consecutive snapshots: open and close are snapshot prices, high and low the day's running extremes when set inside the interval (else the interval's end prices), volume the change in the day's volume. Highs and lows are approximate. Raw responses remain only at the 20-minute marks; compact snapshots are kept every five minutes. Sessions accumulate on D: and are never pruned; the desk reads at most five. If another job holds the single execution lane, each intraday job is pending at most once and missed slots advance instead of piling up; a late snapshot keeps its true capturedAt. The refresh token itself still expires seven days after the last browser authorization.

```powershell
npx tsx worker/schwab-intraday.mts
```

### 31. Desk snapshot with live prices

- **ID:** `desk-snapshot-live`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `schwab-intraday`
- **Purpose:** Rebuild the desk snapshot after each live-price snapshot, with the session's current prices as provisional closes and the time they are as of; also rebuild the shared intraday market summary from the latest session bars.
- **Input:** Everything desk-snapshot reads, plus D:\research\alpha-engine\schwab-intraday\live.json and the latest session's bars.json and compact snapshots.
- **Output:** public/reports/desk-snapshot.json and desk-intraday-market.json with their dist copies, marked with the prices' as-of time and the last session.
- **Destination:** Local static UI artifacts read by desk.snapshot and desk.intradayMarket; no production write.
- **Requirements:** mysql, driveD
- **Operational note:** Live prices count only for a session newer than the stored closes: once the evening run stores the session's official closes, desk-snapshot replaces the provisional ones. The market summary is still rebuilt from the latest session bars, so closed-market views retain the named last session. Nothing enters the daily price history.

```powershell
npx tsx scripts/build-desk-snapshot.mts
```

### 32. Prediction-market expectations daily

- **ID:** `prediction-markets-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 15 16 * * *
- **Dependencies:** none
- **Purpose:** Capture public Fed, CPI and recession probabilities and every mapped company KPI contract, with settlement histories and point-in-time daily expectations.
- **Input:** The reviewed series/company mapping on D:, the local company registry and keyless public market-data endpoints.
- **Output:** D:/research/alpha-engine/predmarkets/daily/<date> venue JSONL, per-run manifests, mapping.json, daily-state.jsonl and the local prediction-markets.json desk artifact.
- **Destination:** Local D: archive and local UI artifact only; no production writes or automatic reportFile push.
- **Requirements:** network, mysql, driveD
- **Operational note:** Runs alone after the initial lab history run. One process lock, at least 250 ms between public requests, at most two retries, and an immediate stop if a key is required. Reruns append only changed quotes and never rewrite settled history. Political, sports, entertainment and earnings-call wording markets stay off. The mapping's accepted and rejected series are part of the delivery review.

```powershell
npx tsx worker/prediction-markets-daily.mts --scheduled-style
```

### 33. Standard prices weekly gated refresh

- **ID:** `std-prices-refresh`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 0 2 * * 0
- **Dependencies:** none
- **Purpose:** Rebuild standard prices weekly from the complete current app registry, corporate actions and vendor history, then replace the loaded build only after gates, regression and staged read-back pass.
- **Input:** Local Schwab histories including RIVN and ENLT, Yahoo corporate actions, Tiingo, options/SEC split evidence, the previous loaded standard-price build and the lab's reviewed build logic.
- **Output:** One dated D: refresh folder per run, a regression report, staged read-back evidence, an atomic research-table swap and worker/.runs/local-generated/std-prices-refresh.json.
- **Destination:** Local D: artifacts and alpha_research only; no production write and no alpha_engine production mutation.
- **Requirements:** network, driveD
- **Operational note:** Runs about 70 minutes. A failed step stops the chain with an honest error and no swap. Old run folders and the previous loaded build are preserved until the staged swap; no data is pruned. RIVN and ENLT receive a one-time 20-year Schwab backfill before export. The loader stages std_*_next, checks 2,000 rows, then swaps atomically; a failed read-back leaves the old tables in place. The orchestrator also refuses to start when any lab file it runs has uncommitted changes.

```powershell
npx tsx ../alpha-engine-lab/src/prices/std-prices-refresh.mts
```

### 34. FINRA short interest

- **ID:** `finra-short-interest`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 25 6 * * *
- **Dependencies:** none
- **Purpose:** Fetch FINRA's twice-monthly short interest files the archive lacks and write the desk's per-company history for every registry company.
- **Input:** FINRA's public settlement files (the 15th and the last business day of a month, published about seven business days later), the archive and its manifest on D:, the company registry, the desk's statements files (share counts) and actions files (splits, from the standard prices).
- **Output:** Raw files unchanged under D:/research/alpha-engine/shortint/finra/raw with manifest hashes, and worker/.runs/desk-short-interest.json (the newest 24 settlements, share of shares split-corrected), read also by the Ownership page (desk.shortInterestMarket).
- **Destination:** Local D: archive and a local file read by company.shortInterest and the desk snapshot; no production write and no database write.
- **Requirements:** network, mysql, driveD
- **Operational note:** The owner's go of 2026-11-24. Daily, because the publication day is not fixed: a settlement that is not out yet answers 403 or 404 and is asked again the next day (at most a few requests a day, one a second). A stored file is never fetched again or rewritten; each file read is checked against its manifest hash. A missing archive folder stops the run and creates nothing.

```powershell
npx tsx worker/finra-short-interest.mts
```

### 35. FINRA short interest · Russell 1000

- **ID:** `finra-short-interest-r1000`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 25 6 * * *
- **Dependencies:** none
- **Purpose:** Keep the current Russell 1000 and former-listed tickers in a separate FINRA short-interest history without changing the registry file or loaded standards.
- **Input:** The existing FINRA settlement archive, research-universe-r1000-current.json and optional new settlements.
- **Output:** worker/.runs/r1000-short-interest.json with the newest 24 settlements and every common class.
- **Destination:** Local D: archive and local r1000 file only; no production, standard-table or registry-file write.
- **Requirements:** network, driveD
- **Operational note:** Enabled since 2026-11-28 (phase 3 accepted). Existing archive and registry collector behavior remain unchanged; missing settlements are not invented.

```powershell
npx tsx worker/finra-short-interest.mts --universe research-universe-r1000-current.json --out worker/.runs/r1000-short-interest.json
```

### 36. FINRA daily short-sale volume

- **ID:** `finra-short-volume`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 10 17 * * 1-5
- **Dependencies:** none
- **Purpose:** Fetch FINRA's daily short-sale volume files (Regulation SHO, consolidated) the archive lacks, so the company outlooks' short-selling share reads to the last session.
- **Input:** FINRA's public daily file of each session (shares sold short and total shares per symbol, published about 6 p.m. Eastern) and the archive on D: (2018-08-01 on).
- **Output:** Raw files unchanged under D:/research/alpha-engine/shortvol/finra/raw, listed with SHA-256, bytes and rows in manifest-daily.json; read by the lab's outlook build (short_series).
- **Destination:** Local D: archive only; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** Added 2026-12-05: the lab's one-off fetch of 2026-11-16 ended with 2026-11-10, so the outlooks' 60-session short share was running out. Asks for every weekday of the last 40 days the archive lacks, one request a second; a 403 or 404 is a session not out yet or a holiday and is asked again on a later run. A file is stored only when its header, every row's date and its trailer count check out, and never fetched again or rewritten. A date that fails twice otherwise is listed and skipped (the run ends with an error and the next run asks again). A missing archive folder stops the run and creates nothing.

```powershell
npx tsx worker/finra-short-volume.mts
```

### 37. News: wires, SEC current 8-Ks and market feeds

- **ID:** `news-feeds-fast`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 2-59/5 * * * *
- **Dependencies:** none
- **Purpose:** Read the press wires, the SEC's current 8-K list and the market news feeds every five minutes and store every new item with our own first-seen time.
- **Input:** Public RSS and Atom feeds (GlobeNewswire, PR Newswire, Seeking Alpha, MarketWatch, Benzinga, CNBC, Nasdaq earnings) and the SEC's current 8-K feed through secGet.
- **Output:** D:/research/alpha-engine/news: raw answers gzipped, items/<UTC date>.jsonl (one row per new item: first-seen and published times, tags, story), state.
- **Destination:** Local D: archive only; research input; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** The owner's go of 2026-11-25 ("lets get everything we can"). The feeds hold only their latest 7 to 100 items (PR Newswire's 20 covered under an hour at night), so a run blocked behind a long job can miss items: each feed whose whole answer is new after an earlier fetch counts a gap in state/feeds.json. Copies of one story across outlets share a storyId (same address, same title, or the same words apart from filler words). A failed feed is counted and the run goes on; a missing archive stops it.

```powershell
npx tsx worker/news-feeds.mts --set fast
```

### 38. News: GDELT knowledge-graph files (static, every 15 minutes)

- **ID:** `gdelt-gkg-files`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 6,21,36,51 * * * *
- **Dependencies:** none
- **Purpose:** Store GDELT's 15-minute English GKG files and keep the articles that name a company of our index, with GDELT's tone, organizations and themes.
- **Input:** data.gdeltproject.org/gdeltv2/lastupdate.txt and <stamp>.gkg.csv.zip (static files; never the DOC/query API).
- **Output:** D:/research/alpha-engine/news/gdelt: raw/<UTC date>/<stamp>.gkg.csv.zip as received, records/<UTC date>.jsonl (articles naming an index company, with our first-seen time), state.json (last slot, slots not there).
- **Destination:** Local D: archive only; research input, not yet read by the news reader or the desk; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** Claude's GDELT attempt under the owner's permission of 2026-11-25 (AGENTS.md section 3); the old DOC-API collector stays frozen (gdelt-frozen). Two to nine requests a run, two seconds apart. Missed slots are caught up oldest first, eight a run; a slot answering 404 is asked twice more, then listed as gone. The newest file is checked against lastupdate.txt's size and MD5. About 4.4 MB a file, 425 MB a day of raw files: retention is the owner's decision.

```powershell
npx tsx worker/gdelt-gkg.mts --max-files 8
```

### 39. News: per-company feeds and macro releases

- **ID:** `news-feeds-company`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 10 1,15,17,19,21,23 * * *
- **Dependencies:** none
- **Purpose:** Ask Google News, Nasdaq, Seeking Alpha and Yahoo Finance for every followed company (the news briefs' list) and the 200 other registry companies asked longest ago, plus the Fed, BLS and BEA release feeds. Six runs outside the session cover all 1,204 registry companies (S&P 500, research and, since 2026-11-30, the other Russell 1000 companies) within a day.
- **Input:** Per-company RSS feeds and the official macro release feeds; the company registry; news/lookup/followed.json.
- **Output:** The same archive: new items, and mentions/<UTC date>.jsonl when a company's feed returns an item already stored.
- **Destination:** Local D: archive only; research input; no production write and no database write.
- **Requirements:** network, mysql, driveD
- **Operational note:** The owner's go of 2026-11-25; batch raised from 70 to 200 on 2026-11-30 (owner: "raise the news batch") when the registry grew to 1,204 companies. Google News answers 429 when asked faster than about one request in 8 seconds, so it is paced that way and not asked again in a run after a 429 (Yahoo one in 3 seconds); a run therefore takes about 8 seconds a company, about 34 minutes with the 51 followed companies, which is why these runs stay outside 02:00-15:00 Pacific (the nightly chain and the live-price session); news-feeds-followed asks the followed companies during the session. Google News and Seeking Alpha reach back weeks; Yahoo's 20 headlines cover about half a day for a large company, so a company whose whole answer is newer than our previous ask counts a gap (state/feeds.json gapTickers), which shows where to ask more often.

```powershell
npx tsx worker/news-feeds.mts --set company --batch 200
```

### 40. News: followed companies during the session

- **ID:** `news-feeds-followed`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 10 6,9,12 * * *
- **Dependencies:** none
- **Purpose:** Ask the four per-company feeds for the followed companies only (the news briefs' list), plus the macro release feeds, three times a day while the market is open, so the long rotation runs of news-feeds-company stay outside the live-price session.
- **Input:** Per-company RSS feeds and the official macro release feeds; news/lookup/followed.json; the company registry.
- **Output:** The same archive as news-feeds-company: new items and mentions.
- **Destination:** Local D: archive only; research input; no production write and no database write.
- **Requirements:** network, mysql, driveD
- **Operational note:** Split from news-feeds-company on 2026-11-30 when its batch grew to 200: with the 51 followed companies a pass takes about 7 minutes (Google News paced at one request in 8 seconds), so live prices wait less than behind the old 16-minute mixed runs.

```powershell
npx tsx worker/news-feeds.mts --set company --batch 0
```

### 41. News: the local model reads new items

- **ID:** `news-extract`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 4-59/10 * * * *
- **Dependencies:** none
- **Purpose:** Let gemma4:12b read the news stored in the last two days, one item per story and newest first (old articles a search feed returns again, published more than three days before first seen, after every fresh one), for three minutes per run: subject, other companies, event type, direction, novelty and a one-line fact; code resolves the names to SEC identities.
- **Input:** items/<UTC date>.jsonl of the news archive; the local Ollama model gemma4:12b; news/lookup/company-index.json.
- **Output:** D:/research/alpha-engine/news/extract/<first-seen UTC date>.jsonl: one row per item read, with the model's digest, the prompt version and our extraction time.
- **Destination:** Local D: archive only; research input; no production write and no database write.
- **Requirements:** gpu, driveD
- **Operational note:** The owner's go of 2026-11-25 ("run gemma as scheduled job"); the bake-off of 300 hand-labelled items chose gemma4:12b (subject 93.3%, event 79.3%, direction 79.7%, novelty 81.7%, about 0.9 s an item, so about 200 items a run and 30,000 a day). The three-minute budget keeps the scheduler's one lane free for live prices. The prompt is pinned by a test; changing it needs a new bake-off. An item whose answer code cannot use is asked once more, then left with its rows as the record. After a call with no answer the model is asked a one-word probe: when it answers, the call is one of the item's two tries; when it does not (Ollama stopped, the graphics card gone as on 2026-12-07), the run fails at once and the item is asked again later. Until 2026-12-08 such a run ended as done with one item failed, and two of them left an item unread for good. Needs Ollama running on port 11434.

```powershell
npx tsx worker/news-extract.mts --minutes 3
```

### 42. Russell 1000 current universe

- **ID:** `r1000-universe-weekly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 20 5 * * 0
- **Dependencies:** none
- **Purpose:** Rebuild the current Russell 1000 and still-listed former-company universe with exchange, N-PORT and Schwab common-equity evidence, joiner/leaver reports and count gates.
- **Input:** K26 membership and companies; edgar-universe.json; SEC company_tickers_exchange.json through the shared client and D: cache; Schwab quotes fields=reference in a separate D: evidence archive.
- **Output:** worker/research-universe-r1000-current.json and D:/research/alpha-engine/index-membership/russell1000/current-universe/<stamp>.json, including every excluded ticker and reason.
- **Destination:** Local universe file and D: evidence only; no production, database or app-registry write.
- **Requirements:** network, driveD
- **Operational note:** Enabled since 2026-11-28 (universe accepted). CIK uniqueness, exchange resolution, verified common equity and the same-quarter ±5% gate are mandatory; a failed gate keeps the previous file.

```powershell
npx tsx scripts/build-r1000-current-universe.mts
```

### 43. ETF share counts (money flows)

- **ID:** `etf-shares-hourly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 7 * * * *
- **Dependencies:** none
- **Purpose:** Capture the shares outstanding of 51 market, sector and industry ETFs every hour: a fund creates or cancels shares when money comes in or goes out, so the change times the price is a real daily money flow (owner's volume-flows plan, 2026-11-28). Hourly captures around the clock also show when each fund's count changes, which settles the trading day a count belongs to.
- **Input:** Schwab Market Data Production: one batched quotes request (fields quote, fundamental, reference, regular) for the funds in worker/lib/etf-flows.ts; the local token file.
- **Output:** D:/research/alpha-engine/etf-shares: <UTC date>/<HHMM>Z.raw.json as received, shares.jsonl (one compact row per fund and capture, append only), manifest.jsonl (SHA-256 and funds without a count).
- **Destination:** Local D: archive only; research input; no production or database write.
- **Requirements:** network, driveD
- **Operational note:** About two seconds and one request. A fund without a count is recorded in the manifest and the run continues; an empty answer fails the run. Nothing is deleted.

```powershell
npx tsx worker/etf-shares.mts
```

### 44. Schwab 1- and 5-minute history save

- **ID:** `schwab-minute-history-weekly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 0 8 * * 6
- **Dependencies:** none
- **Purpose:** Save Schwab's rolling intraday history every Saturday before it rolls off: 1-minute bars reach back about 34 sessions and 5-minute bars about 180 (measured 2026-11-28), and the buy/sell split of volume needs bars of five minutes or less (daily bars only restate the day's move).
- **Input:** Schwab Market Data Production pricehistory (frequencyType minute, regular session) for every daily price series plus the ETF funds, one request per symbol and bar size, 1 s apart; the local token file.
- **Output:** D:/research/alpha-engine/schwab-minute/<date>/{1m,5m}/<TICKER>.json as received, manifest.jsonl (candles, first and last bar, SHA-256), todo.json.
- **Destination:** Local D: archive only; research input; no production or database write.
- **Requirements:** network, driveD
- **Operational note:** About 1,110 requests and 18 minutes on Saturday morning, when no market-data job runs. A symbol that fails three attempts goes to todo.json and the run moves on; a rerun on the same date keeps the files already written. Weekly saves overlap by design. Nothing is deleted.

```powershell
npx tsx worker/schwab-minute-history.mts
```

### 45. News: company index for name resolution

- **ID:** `news-company-index`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 50 5 * * 0
- **Dependencies:** none
- **Purpose:** Rebuild the index the news reader resolves company names with: the SEC's company list with tickers, the Russell 1000 identities with former names, and the registry.
- **Input:** https://www.sec.gov/files/company_tickers.json through secGet (kept as received, one file a day at most); index-membership/russell1000/companies.json (K26); alpha_engine.companies (read only).
- **Output:** D:/research/alpha-engine/news/lookup/company-index.json (atomic).
- **Destination:** Local D: only; no production write and no database write.
- **Requirements:** network, mysql, driveD
- **Operational note:** Weekly, Sundays. A missing source or an index of fewer than 5,000 companies leaves the previous index in place.

```powershell
npx tsx worker/news-company-index.mts
```

### 46. Desk news files

- **ID:** `desk-news`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 8-59/10 * * * *
- **Dependencies:** none
- **Purpose:** Rebuild the stories behind the desk's News page and the company news cards every ten minutes, behind the reading run of the same ten minutes: copies joined, companies tied, the model's reading added where a story is read.
- **Input:** items/, extract/ and mentions/ of the news archive on D:; news/lookup/company-index.json; the desk snapshot's companies as the registry.
- **Output:** worker/.runs/desk-news: days/<first-seen UTC date>.json (today and yesterday rebuilt each run) and company/<cik>.json for every registry company (the last 30 days).
- **Destination:** Local static files read by desk.news and desk.companyNews; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** About ten seconds a run. On its own schedule since 2026-12-08, four minutes after the reader's, so the one lane runs it behind that reading run whether the run succeeded or not: until then it ran only after a reading run that succeeded, and the desk's news stood still whenever the local model did not answer (Ollama not started after a restart of the computer; the graphics card gone on 2026-12-07). A copy seen two or more days after its story is not joined to it. The model's readings reach only the owner and NDA reviewers (the server strips them for members).

```powershell
npx tsx scripts/build-desk-news.mts
```

### 47. News briefs for followed companies

- **ID:** `news-briefs`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `desk-news`
- **Purpose:** Write each followed company's morning brief of the news since the previous close (New York weekdays from 08:45) and add timed updates until 20:00 when new picked stories come in; the local model writes, code checks every number and name against the cited stories.
- **Input:** The desk news day files (stories, ties, the reader's labels); the feed summaries in items/; news/lookup/company-index.json; the desk snapshot (names, the price line); the watchlists of the owner and of NDA reviewers (alpha_engine, read only; the last list when the database is unreachable); gemma4:12b in local Ollama.
- **Output:** D:/research/alpha-engine/news/briefs/<New York date>/<cik>.jsonl (every version appended, complete); worker/.runs/desk-news/briefs/<cik>.json (the latest, read by desk.companyBrief and desk.briefs); news/lookup/followed.json (the list the reader and the company feeds take first).
- **Destination:** Local D: archive and local static files; no production write and no database write.
- **Requirements:** gpu, driveD
- **Operational note:** The owner's go of 2026-11-25 ("preprocessed news brief … with an hourly add on update … short lived, 2-3 days max"); updates come when news does, checked every ten minutes, not on the hour. Picked: SEC filings, and stories about the company (subject, filer, or the wire's tag) that the reader calls new, or material follow-ups; old, commentary and noise are counted. The morning brief waits for the reader until 09:15 while followed stories are unread. A part that fails the check shows its headline, marked. Briefs show on the desk for 72 hours; the files stay. About 4 seconds a company. Needs Ollama on port 11434.

```powershell
npx tsx worker/news-briefs.mts --minutes 4
```

### 48. Alpha Vantage analysts' EPS estimates

- **ID:** `alpha-vantage-earnings`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 40 6 * * *
- **Dependencies:** none
- **Purpose:** Fetch the analysts' consensus EPS per reported quarter (with the reported EPS, report date and time of day) for 25 registry companies a day: first every company without a stored answer, then the oldest copies again.
- **Input:** Alpha Vantage's EARNINGS function with the owner's free key (ALPHAVANTAGE_API_KEY in .env, never printed), the company registry, and the archive's manifest on D:.
- **Output:** Raw answers unchanged under D:/research/alpha-engine/estimates/alphavantage/earnings/raw/<TICKER>/<date>.json and manifest.json (symbol, SHA-256, bytes, quarters, quarters with an estimate, first and last quarter, and one line per run).
- **Destination:** Local D: archive only; research input; no production write and no database write.
- **Requirements:** network, mysql, driveD
- **Operational note:** The owner's go of 2026-11-25. The free key allows 25 requests a day (alphavantage.co/premium and /support); one request returns a company's whole history, so the first pass over the 502 registry tickers takes 21 days (the first 25 were fetched by hand on 2026-11-25). One request every 15 seconds. A rate-limit notice stops the run without marking anything; a premium-only notice stops it with an error. A ticker that is empty under both class separators is asked again after 30 days. A stored answer is never rewritten; a missing archive folder stops the run and creates nothing.

```powershell
npx tsx worker/alpha-vantage-earnings.mts
```

### 49. Yahoo analysts' estimates · S&P 500 and Russell 1000

- **ID:** `yahoo-estimates-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 22 5 * * *
- **Dependencies:** none
- **Purpose:** Keep, for every S&P 500 company of the desk, every company with an outlook file and the Russell 1000 companies outside the S&P 500, what analysts expect as it stood each day: the consensus EPS and revenue for the quarters and years ahead with the number of analysts, where the EPS consensus stood 7 to 90 days before, how many analysts raised or cut, and the reported EPS beside the consensus for the last four quarters. Yahoo shows only today's state and four quarters back, so a day not looked up cannot be had later.
- **Input:** Yahoo quoteSummary (earningsHistory, earningsTrend, earnings, calendarEvents), one request a company; public/reports/desk-snapshot.json for the S&P 500 list and the Russell 1000 companies outside it (others); the lab's outlook thesis files.
- **Output:** D:/research/alpha-engine/estimates/yahoo/lookups/<TICKER>/<time stamp>.json (the raw answer) and runs/<time stamp>.json with its to-do file.
- **Destination:** Local D: files only, read by the lab's outlook build; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** The owner's go of 2026-12-02 ("1. yes" to widening the look-up to the S&P 500); the Russell 1000 joined on 2026-12-05 (owner: the two lists are a common filter, not separate standards), looked up after the S&P 500 and the outlook companies. About 1,200 requests a second apart, about 25 minutes; two retries, then the company goes to the run's to-do file and the run moves on; the run counts as failed only where two or more companies and more than one in a hundred failed. A company already looked up that UTC day is not asked again, so a rerun resumes. About 5 MB a night. Runs before the outlook refresh, which then finds its companies already looked up.

```powershell
npx tsx worker/yahoo-estimates.mts
```

### 50. Export-control rules (Federal Register)

- **ID:** `export-rules-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 20 5 * * *
- **Dependencies:** none
- **Purpose:** Keep the list of the Commerce Department's export-control rules (Bureau of Industry and Security, from 2018) with flags for rules that name advanced chips, China or the Entity List: a driver of chip companies' outlooks.
- **Input:** The Federal Register public API (no key), documents of the Bureau of Industry and Security of type Rule.
- **Output:** D:/research/alpha-engine/macro/export-rules/rules.jsonl, manifest.json and raw/<fetch time>/page-<n>.json.
- **Destination:** Local D: files only; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** A new source, the owner's go of 2026-12-01. Three requests a run. A failed or incomplete answer never replaces the existing list. Flags read the title and the summary only, so a rule that names no chip words there is missed (the 2020 Huawei rules).

```powershell
npx tsx worker/export-rules-fetch.mts
```

### 51. Linked companies: SEC filings

- **ID:** `linked-filings-refresh`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 50 4 * * *
- **Dependencies:** none
- **Purpose:** Keep the SEC filings of the linked companies complete: companies a company outlook names as a driver and that are outside our universes (a foreign supplier or customer that files 6-K and 20-F). Every filing is listed; every text document of the listed forms is saved.
- **Input:** worker/research-universe-linked.json; the SEC's submissions lists and filing folders through the shared rate-limited client.
- **Output:** D:/research/alpha-engine/linked/edgar/<cik>/manifest.json and <cik>/<accession>/<document>.
- **Destination:** Local D: files only; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** The owner's word of 2026-12-01: a full stack of facts for a linked company, so that it is never left partly filled. Resumable: a saved document is never fetched again. A filing that fails three times stays recorded as failed and is skipped. The first run of a newly linked company downloads its whole history since 2006 and takes hours; later runs take seconds.

```powershell
npx tsx worker/linked-filings-fetch.mts
```

### 52. Linked companies: Stocktwits messages

- **ID:** `linked-stocktwits-hourly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 35 * * * *
- **Dependencies:** none
- **Purpose:** Keep the Stocktwits messages of the linked companies as raw files, so that their history starts when a company is linked.
- **Input:** worker/research-universe-linked.json; the public Stocktwits symbol stream.
- **Output:** D:/research/alpha-engine/linked/stocktwits/<TICKER>/<UTC date>.jsonl and state.json.
- **Destination:** Local D: files only; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** Raw messages with the author's own Bullish or Bearish label; no model reading. The registry companies' hourly collector stores scored rows in the app database instead. A stream answers the newest 30 messages, so a busy symbol can lose messages between hourly runs.

```powershell
npx tsx worker/linked-stocktwits.mts
```

### 53. Company outlook files of the sector-template companies, in slices

- **ID:** `desk-outlook-universe`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 30 18 * * *;0,30 19-23 * * *;0,30 0-1 * * *
- **Dependencies:** none
- **Purpose:** Rebuild the outlook file of every company whose thesis file was made from its sector template, eight at a time and in slices of at most 25 minutes, write the day's forward record of the forecasts when the day's last company is built, copy the checked files for the desk, and score the forward record by rule f1 for the desk page Research > Forward record.
- **Input:** The lab's sector thesis files (src/outlook/companies/sector), the same standards and inputs as the morning outlook refresh (prices of the companies outside the S&P price standard by rule j2), and each company's stored signals exported read-only from the app database.
- **Output:** D:/research/alpha-engine/outlook/o1/<TICKER>.json (no daily copy), the day's checkpoint and summary under D:/research/alpha-engine/outlook/logs/universe/days/<day>/, the forward record D:/research/alpha-engine/outlook/forward/<day>.jsonl and its score forward/score/f1/current.json (frozen as readings/<date>.json on the four reading dates of 2027, with one row in the trial log), and worker/.runs/desk-outlook/ (with forward-score.json).
- **Destination:** Local files read by desk.companyOutlook and desk.outlookForward; no production write and no database write.
- **Requirements:** mysql, driveD
- **Operational note:** Owner, 2026-12-02: the Company Outlook for the whole S&P 500 (docs/desk/SECTOR_TEMPLATES.md); 2026-12-08: every company we hold, the index lists only filters (lab rule u1). One run is one slice (lab docs/outlook-universe-u1-2026-12-08.md section 4): it builds the day's unbuilt companies for at most 25 minutes and ends, so the other jobs run between slices; the next run goes on from the day's checkpoint. A day begins at the first run from 18:30 local, after the closes, and fixes its company list and the outlook's code (a hash of the lab's src/outlook files and the lab files they import); a run that finds that code changed ends in error, and a lab commit that leaves those files alone does not stop the day (do not change the outlook's code while a day is open). A day already recorded is never built again. A day still unfinished twelve hours after it began is abandoned without its forward record and the job ends in error. Refuses an uncommitted lab src/outlook. A company that fails is retried twice, listed and skipped. The hand-written companies stay with desk-outlook-refresh. The score follows the rule written before any forecast was scored (lab docs/forward-score-f1-2026-12-06.md); a score that fails leaves the outlook files copied and the desk's earlier score in place, and ends the job in error.

```powershell
npx tsx scripts/refresh-desk-outlook-universe.mts
```

### 54. Company outlook files

- **ID:** `desk-outlook-refresh`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 40 5 * * *
- **Dependencies:** none
- **Purpose:** Rebuild the outlook file of every company that has a thesis file (each thesis with its reading through time and its record at the company), keep the day's copy for the forward test of version two, and copy the checked files for the desk.
- **Input:** The lab's thesis files (src/outlook/companies), the standards on D: (fundamentals, guidance, insiders, prices, release calendar, reported figures), the option history, FINRA short-sale files, FRED series, the prediction-market files, the desk's built files (holders, news, trading), the app database's stored signals (read-only), the linked companies' filings, the export-rule list and the PC shipment series; in the weeks after a quarter's end also IDC's press-release listing (the quarter's PC shipment release).
- **Output:** D:/research/alpha-engine/outlook/o1/<TICKER>.json and daily/<date>/<TICKER>.json; worker/.runs/desk-outlook/<cik>.json and index.json; a new row of D:/research/alpha-engine/macro/pc-shipments/shipments.jsonl when the quarter's release is found.
- **Destination:** Local files read by desk.companyOutlook (owner only); no production write and no database write.
- **Requirements:** network, mysql, driveD
- **Operational note:** The owner's request of 2026-12-01 (docs/desk/COMPANY_OUTLOOK.md). Runs after the nightly standards. Refuses an uncommitted lab src/outlook. A company whose build fails is skipped and reported, and the job ends in error; its previous desk file stays. About a minute a company.

```powershell
npx tsx scripts/refresh-desk-outlook.mts
```

### 55. Guidance standard daily gated refresh

- **ID:** `std-guidance-refresh`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 25 2 * * *
- **Dependencies:** none
- **Purpose:** Add the earnings releases reported since the release calendar was built to the guidance standard: the local model reads the releases it has not read, the standard is rebuilt and published only after its gates and a regression against the published build pass.
- **Input:** The pinned release calendar and the nightly SEC cache (through scripts/build-calendar-addendum.mts), the cached release exhibits, the original extractions on D:, the standard-price sessions and the app's completed SPY sessions since the weekly price refresh.
- **Output:** The calendar addendum under D:/research/alpha-engine/engine/events/addendum, the new extraction in guidance-pass2-new, one build folder per changed day under D:/research/alpha-engine/guidance/std, the pointer current.json, rebuilt desk company files and worker/.runs/local-generated/std-guidance-refresh.json.
- **Destination:** Local D: artifacts only; no production write and no database write.
- **Requirements:** network, mysql, driveD
- **Operational note:** The owner's go of 2026-11-24. Uses the local model on the GPU, but does not list the gpu requirement, whose preflight needs Ollama already running: Ollama isstarted for the run when it is not running and stopped again when this run started it; an Ollama the owner left running is not stopped. At most 60 releases a night (--limit), the rest the next night. A night with no new release and no new session ends as unchanged before the model or the build runs. Releases the model could not read are tried again the next night. The research database is not loaded (its guidance tables are keyed by version). Runs after the nightly SEC fetch.

```powershell
npx tsx ../alpha-engine-lab/src/research/guidance/std-guidance-refresh.mts
```

### 56. Guidance g3: new releases to the release reading

- **ID:** `std-guidance-g3-submit`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 20 3 * * *
- **Dependencies:** none
- **Purpose:** Send the earnings releases of every followed company (S&P 500 and Russell 1000) that the release reading has not read to Claude Haiku 5.5 through the Batch API, after fetching from the SEC any whose text is not cached.
- **Input:** Both nightly calendar addenda (S&P and Russell), the pinned S&P calendar (a filing of it that no run holds is queued), the release-reading runs full-1 and live on D:, the EDGAR cache and its per-company manifests (primary documents).
- **Output:** New filings in D:/research/alpha-engine/engine/release-read/full/live/queue.jsonl, fetched exhibits in the EDGAR cache (list and log under full/live/fetch/<run id>), submitted batches in full/live/batches.jsonl and worker/.runs/local-generated/std-guidance-g3-submit.json.
- **Destination:** Local D: artifacts and the Anthropic Batch API (research key from .env, read by the lab reader only); no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** Owner, 2026-12-05: one guidance standard for all companies, fetch what is missing. Spending is capped at 3 USD a night by the run's own ledger (a typical night is a few cents). Runs after both calendar addenda (02:25 S&P inside std-guidance-refresh, 02:50 Russell). The answers are collected by std-guidance-g3-refresh, so the scheduler's single lane is not held while the batch runs. A filing is read from its cached exhibits; one without any waits until the fetch step has asked the SEC for them (until then its own cached document may be the 8-K's cover page) and is read from its own document when the SEC holds none. A cached page of the XBRL viewer (R1.htm) is not an exhibit. Readings made from other files than the reader takes now are queued again by the lab's read.py reread --run <run> --apply (the earlier reading stays in results.jsonl).

```powershell
npx tsx ../alpha-engine-lab/src/research/guidance/std-guidance-g3-refresh.mts --submit-only
```

### 57. Guidance g3 and reported figures nightly gated build

- **ID:** `std-guidance-g3-refresh`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 15 5 * * *
- **Dependencies:** none
- **Purpose:** Collect the release reading's finished batches, rebuild guidance standard g3 (the release reading as base, the GPU reading as second reader, every company) and reported figures f1 (release figures with the 10-Q/10-K figures), publish them after the gates and the regression, and rebuild the desk's company files.
- **Input:** The release-reading runs full-1 and live, the GPU readings (guidance-pass2, -rest, -long, -new), the identity registry with the Russell calendar's companies, the standard sessions and the app's SPY sessions since, the standard fundamentals (S&P and Russell).
- **Output:** D:/research/alpha-engine/guidance/g2-input and g3-input folders, one build under D:/research/alpha-engine/guidance/g3 with its pointer current.json, a figures build and D:/research/alpha-engine/engine/release-read/figures-merged/<stamp> with its pointer current.json, rebuilt desk company files and worker/.runs/local-generated/std-guidance-g3-refresh.json.
- **Destination:** Local D: artifacts only; no production write and no database write.
- **Requirements:** network, mysql, driveD
- **Operational note:** Owner, 2026-12-05: S&P 500 and Russell 1000 are a filter, not separate standards; g3 replaces g1.2 on the desk once published (scripts/build-desk-company.mts prefers the g3 pointer). A night whose readings, sessions and code equal the published build's ends unchanged. A batch still running is collected the next night. The regression keeps every statement of the published build, except those of a filing the release reading read again since that build (read.py read-again): they are replaced and counted. About 0.6 GB per changed night on D:; nothing is pruned (retention is the owner's).

```powershell
npx tsx ../alpha-engine-lab/src/research/guidance/std-guidance-g3-refresh.mts
```

### 58. Standard fundamentals daily gated refresh

- **ID:** `std-fundamentals-refresh`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 12 3 * * *
- **Dependencies:** none
- **Purpose:** Rebuild the standard fundamentals from the night's SEC facts under the published build's rules and publish the new build only when its QA and checks pass and a comparison with the published build finds nothing removed or broken.
- **Input:** The local SEC facts table, SEC's financial statement data-set extracts and the newest filings' own XBRL on D:, and the published build.
- **Output:** One dated build folder per changed day under D:/research/alpha-engine/fundamentals/standard, the pointer current.json, rebuilt desk company files and worker/.runs/local-generated/std-fundamentals-refresh.json.
- **Destination:** Local D: artifacts only; no production write, no database write (the research database keeps v3.1).
- **Requirements:** network, mysql, driveD
- **Operational note:** The owner's go of 2026-11-24. A night with no new facts, filings or code ends as unchanged before building. A failed gate stops the chain and the pointer stays on the previous build. About 12 minutes and 64 MB a build; nothing is pruned. The orchestrator refuses to start when the lab's fundamentals code has uncommitted changes. Rules follow the published build: v3.3 since the owner's switch of 2026-12-01 (a one-off run with --rules-v33).

```powershell
npx tsx ../alpha-engine-lab/src/fundamentals/std-fundamentals-refresh.mts
```

### 59. Russell 1000 standard fundamentals gated refresh

- **ID:** `std-fundamentals-r1000-refresh`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 12 4 * * *
- **Dependencies:** `facts-fetch-r1000`
- **Purpose:** Refresh the accepted 738-company Russell standard with isolated roots and a complete input fingerprint, then publish only after QA, filing checks, comparison, regression, the point-in-time gate over 2,000 audited reads and independent artifact verification pass.
- **Input:** The committed 738-company universe, local alpha_engine facts, exact 42-accession scope and two documented source gaps, R1000 FSDS summaries, empty overrides, lab code and the accepted r1 with its nine known defects.
- **Output:** A new r1 stamp per changed run under D:/research/alpha-engine/fundamentals/standard-r1000, a separate current.json pointer, complete source and comparison evidence, and worker/.runs/local-generated/std-fundamentals-r1000-refresh.json.
- **Destination:** Local D: artifacts and read-only alpha_engine queries only; no production, research-database or S&P-standard write.
- **Requirements:** network, mysql, driveD
- **Operational note:** Registered disabled until Claude reviews and enables it. The first publish validates and moves the pointer to the accepted r1; later builds write new stamps and publish only after every gate passes. BWXT and MWH are the only allowed source gaps. A failed gate leaves the previous pointer unchanged. The ordinary S&P refresh and desk files are unchanged. The orchestrator refuses uncommitted fundamentals code. Rules follow the published build (v3.3 since the owner's switch of 2026-12-01). The universe stops the run only when the current panel and S&P standard select other companies; a read the point-in-time audit cannot rebuild passes only when it equals the published build's or lies where a v3.3 rule works, and pit-gate.json lists each (2026-12-01).

```powershell
npx tsx ../alpha-engine-lab/src/fundamentals/std-fundamentals-refresh.mts --r1000
```

### 60. Insider standard daily gated refresh

- **ID:** `std-insiders-refresh`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 35 3 * * 1-6
- **Dependencies:** none
- **Purpose:** Read the SEC's Form 3, 4 and 5 filings through the last completed trading session, rebuild the insider standard and publish the new build as files only after its acceptance checks and a regression against the published build pass.
- **Input:** The SEC's daily form indexes and filing documents since the last quarterly bulk set, the bulk sets and the reviewed predecessor map on D:, the standard-price calendar and prices, and the app's completed daily bars of SPY for the sessions since the weekly price refresh.
- **Output:** One build folder per run under D:/research/alpha-engine/insiders/std, the pointer current.json, rebuilt desk company files and worker/.runs/local-generated/std-insiders-refresh.json.
- **Destination:** Local D: artifacts only; no production write, no database write (the research tables are loaded by std-insiders-db-load on Sundays).
- **Requirements:** network, mysql, driveD
- **Operational note:** The owner's go of 2026-11-24. Forms are read through the completed session before the last one: the SEC publishes a filing's folder up to a day after its index lists it, so a form reaches the desk on the second morning after it is filed. Monday to Saturday: on Sundays std-insiders-db-load runs the same refresh with a full build. The build is incremental (companies without new filings are carried over as hard links) and replays the saved reading of the quarterly SEC sets in sec-345/reading/<key> instead of reading them again; measured 2026-11-24: 1.6 minutes for a build with every company carried over, 4 to 6 minutes when all are recomputed (after a code change or a standard-price change), about 10 minutes for the whole run with the form fetch and acceptance checks. A run with no new session and an unchanged price calendar ends as unchanged in seconds. A form the SEC does not serve after the fetcher's retries is left out of the night's build (at most 1% of the forms, listed in the build's todo.jsonl and the pointer's skippedForms) and asked for again on the next run, which then refreshes even without a new session (owner's skip rule; since 2026-12-05, after five forms of 2026-12-03 answered HTTP 504); a 403 or 429 refusal still stops the run. A failed step stops the chain with an honest error; before the swap the stored build is untouched, and the pointer names the previous build until the new one is final. Every run keeps its own build folder and nothing is pruned, so D: grows with each build. The orchestrator refuses to start when the lab's insider code has uncommitted changes. Scheduled at 03:35 so its database load starts after the night's other loads.

```powershell
npx tsx ../alpha-engine-lab/src/insiders/std-insiders-refresh.mts
```

### 61. Russell 1000 insider filings and price basis

- **ID:** `r1000-insiders-refresh`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 0 4 * * *
- **Dependencies:** `edgar-fetch-r1000`
- **Purpose:** Read the SEC's daily insider forms for the current Russell 1000 universe, build with the corrected panel and component-aware Yahoo split evidence, then publish only after artifact gates and a regression against the published Russell build pass.
- **Input:** SEC daily form indexes and documents, research-universe-r1000-current.json, the K31.5 panel and Yahoo split events, shared raw insider archives, and insiders/r1000/current.json.
- **Output:** D:/research/alpha-engine/insiders/r1000/<stamp>, finalization.json and refresh-regression.json for accepted builds, the separate pointer insiders/r1000/current.json, and r1000-price-input/<stamp>; no std_insider_* or S&P standard replacement.
- **Destination:** Local D: artifacts only; no production, research-database or standard-table write.
- **Requirements:** network, driveD
- **Operational note:** Uses the existing SEC parser/builder and the S&P refresh's shared regression/finalization/pointer helpers with a separate registry and roots. Zero lost filings and no lower counts are mandatory; the six reviewed companies without filings remain explicit. --bootstrap publishes only the independently accepted 20261129T015148Z after checking its pinned evidence hash. --only requires --no-publish. Existing enablement is retained; no scheduler restart is part of a code change.

```powershell
npx tsx ../alpha-engine-lab/src/insiders/r1000-insiders-refresh.mts
```

### 62. Insider standard weekly database load

- **ID:** `std-insiders-db-load`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 10 4 * * 0
- **Dependencies:** none
- **Purpose:** Bring the research database's insider tables up to the published standard: the same gated refresh as every night, plus a staged load, an independent live check and the stored build's final status.
- **Input:** As std-insiders-refresh, and the stored build's own folder for a second regression.
- **Output:** A new build folder, an atomic swap of the std_insider_* research tables after a staged read-back, the pointer current.json and rebuilt desk company files.
- **Destination:** Local D: artifacts and alpha_research only; no production write and no alpha_engine mutation.
- **Requirements:** network, mysql, driveD
- **Operational note:** Sundays only: the load of 3.6 million rows in batches of 500 took about two and a half hours on 2026-11-24 and holds the scheduler's one lane, which on a weekday would delay live prices. A stored final build is replaced only against a passed regression that names it; before the swap the stored tables are untouched.

```powershell
npx tsx ../alpha-engine-lab/src/insiders/std-insiders-refresh.mts --load
```

### 63. FRED and ALFRED vintage refresh

- **ID:** `macro-fred-weekly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 30 5 * * *
- **Dependencies:** none
- **Purpose:** Refresh all registered FRED series with raw yearly chunks, vintage availability and resumable manifests.
- **Input:** FRED/ALFRED API, existing D:-only macro archive and the configured server-side API key.
- **Output:** Raw hashes, normalized first-to-current vintage rows and manifest-fred.json from 2000 onward; FRED's release calendar of the series (normalized/fred-releases.json: each series' release and its dates from two years back to the last scheduled, raw answers under raw/fred/releases).
- **Destination:** Local D: vintage archive; no production push (off since 2026-11-13).
- **Requirements:** network, driveD
- **Operational note:** Daily since 2026-11-24 (it ran on Sundays only, so yields, VIX and credit spreads were up to a week old); the job keeps its old id. The full-vintage refresh preserves sourceHash and realtimeStart/End. Conflicting vintages are rejected with reasons rather than overwritten. Request spacing remains capped at 100 requests per minute. Since 2026-12-05 a group run ends with the release calendar of its series (about 35 requests); a calendar failure is kept in the calendar file and logged, and does not fail the vintage refresh.

```powershell
npx tsx worker/macro-fred-fetch.mts --group all
```

### 64. FRED series of the sector templates

- **ID:** `macro-fred-sector`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 35 5 * * *
- **Dependencies:** none
- **Purpose:** Refresh the FRED series that the Company Outlook's sector templates read (energy and commodity prices, production, orders, housing, retail, prices, credit), with every vintage and its publication day.
- **Input:** FRED/ALFRED API with the configured server-side key, and the existing D:-only macro archive.
- **Output:** Raw chunks, normalized vintage rows under normalized/fred/ and manifest-fred-sector.json from 2000 onward.
- **Destination:** Local D: archive only, read by the lab's outlook builds; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** Owner, 2026-12-02: collect the data of the sector templates (lab src/outlook/sectors/templates.json, docs/desk/SECTOR_TEMPLATES.md). Its own group and manifest: the macro refresh, the macro reports, the health check and the production lane keep their 23 series. Runs before the 05:40 outlook refresh in the scheduler's queue. A series that fails is recorded as an error in its manifest and the others go on.

```powershell
npx tsx worker/macro-fred-fetch.mts --group sector
```

### 65. FRED series of the bonds view

- **ID:** `macro-fred-bonds`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 45 5 * * *
- **Dependencies:** none
- **Purpose:** Refresh the FRED series the desk's bonds view reads beyond the macro group: the rest of the Treasury curve, TIPS yields and breakeven inflation, the 10-year less 3-month slope, Moody's Aaa and Baa yields, ICE BofA effective yields by rating, and the federal deficit, debt, interest and its share of GDP, with every vintage and its publication day.
- **Input:** FRED/ALFRED API with the configured server-side key, and the existing D:-only macro archive.
- **Output:** Raw chunks, normalized vintage rows under normalized/fred/ and manifest-fred-bonds.json from 2000 onward; the series' release calendar merged into normalized/fred-releases.json.
- **Destination:** Local D: archive only, read by the bonds view's build; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** Owner, 2026-12-09: the bond plan (bonds view, company debt and refinancing card, government finances panel). 33 series in their own group and manifest (worker/lib/macro-sources.ts BOND_SERIES), like the sector group: the macro refresh, the macro reports and the health check keep their 23 series. The first run took 12 minutes (1.36 million vintage rows). A series that fails is recorded as an error in its manifest and the others go on.

```powershell
npx tsx worker/macro-fred-fetch.mts --group bonds
```

### 66. Desk bonds view

- **ID:** `desk-bonds`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `macro-fred-weekly`, `macro-fred-sector`, `macro-fred-bonds`
- **Purpose:** Write the bonds view's file (rule bd1): the Treasury curve today, a month and a year before, its slopes and how often they were below zero since 2000, real yields and breakeven inflation, the 30-year mortgage rate's gap over the 10-year, Moody's and ICE corporate yields and spreads, and the federal deficit, debt and interest against defense spending.
- **Input:** On D:, manifest-fred.json, manifest-fred-bonds.json and manifest-fred-sector.json and the normalized vintage files of the view's 41 series.
- **Output:** worker/.runs/desk-company/bonds.json.
- **Destination:** Local file read by desk.bonds; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Runs after the three FRED refreshes. A series that is not complete in its manifest, a series file in another unit than the view expects, a measure without a value, or a curve whose newest complete day is more than a week before the 10-year's newest value stops the build and leaves the previous file in place. --dry-run measures without writing.

```powershell
npx tsx scripts/build-desk-bonds.mts
```

### 67. Treasury auction results

- **ID:** `treasury-auctions`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 20 17 * * 1-5
- **Dependencies:** none
- **Purpose:** Read both tables of the Fiscal Data API's "Treasury Securities Auctions Data" whole (auctions_query from 1979, treasury_securities_auctions_v2 from 29 December 2025) and merge them into one archive of auctions: each security's high yield or rate, bid-to-cover, the bidder groups' awards and the Federal Reserve's own, with the time the archive first saw it and its results (rule ta1).
- **Input:** api.fiscaldata.treasury.gov (public, no key), and the existing auctions archive on D: (D:/research/alpha-engine/treasury/auctions).
- **Output:** raw/<capture time>/<table>.json.gz when a table changed, manifest.json with every capture's row counts and SHA-256, and normalized/auctions.json (one record a security).
- **Destination:** Local D: archive only, read by the bonds view's auctions build; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** Owner, 2026-12-09: "add Treasury's Fiscal Data site as a new source for auction results". The first capture of 10 December 2026 (11,154 + 417 rows, 11,219 auctions from 1979) is the backfill: research reads its results from the second weekday after each auction, later results from the day after the archive first saw them. The tables carry no publication time. A table that answers no rows or fewer than 99% of its last capture's, rows that do not match their page's count or a total that moves between pages stops the run and merges nothing. --dry-run reads without writing.

```powershell
npx tsx worker/treasury-auctions-fetch.mts
```

### 68. Desk Treasury auctions card

- **ID:** `desk-auctions`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `treasury-auctions`
- **Purpose:** Write the bonds view's Treasury auctions card (rule ta1): the latest auction of each of eighteen regular securities against the average of the six before it (bid-to-cover, the shares of the competitive award taken by indirect bidders and primary dealers), each series' last eight auctions and history since 2000, and the auctions announced but not yet held; Treasury's small-value test auctions (offerings under $1 billion) belong to no series.
- **Input:** On D:, the auctions archive's normalized/auctions.json.
- **Output:** worker/.runs/desk-company/auctions.json.
- **Destination:** Local file read by desk.auctions; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Runs after the auctions refresh. No archive (D: away), an archive of another rule, a newest auction with results more than ten days old, or a series that had a recent auction and no longer has one stops the build and leaves the previous file in place. --dry-run measures without writing.

```powershell
npx tsx scripts/build-desk-auctions.mts
```

### 69. Desk macro card

- **ID:** `desk-macro`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `macro-fred-weekly`
- **Purpose:** Write the Today page's macro card from the macro archive: the newest published value of each of its eight FRED series, its trend, and its next publication.
- **Input:** On D:, manifest-fred.json, the normalized vintage files of the card's series and FRED's release calendar (normalized/fred-releases.json; without it the card has no dates).
- **Output:** worker/.runs/desk-macro.json.
- **Destination:** Local file read by dashboard.macro; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Runs after every FRED refresh. A series that is not complete in the manifest, or whose newest value in force is not for the manifest's last observation, stops the build and leaves the previous file in place. --dry-run measures without writing.

```powershell
npx tsx scripts/build-desk-macro.mts
```

### 70. Measured share reactions to rates, oil, the dollar and credit

- **ID:** `macro-reactions-weekly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `r1000-panel-weekly`
- **Purpose:** Measure how each share the current Russell 1000 panel prices moved on the day with the 10-year yield, oil, the dollar and the high-yield spread, beyond the market's own move, over the last three years (lab set-up m1), and write the Macro page's file of the reactions.
- **Input:** On D:, the current Russell 1000 panel's total returns (px.npz), SPY's total return in the standard prices and the FRED archive's latest vintage of DGS10, DCOILWTICO, DTWEXBGS and BAMLH0A0HYM2; the committed lab code src/research/macro/macro_reaction.py.
- **Output:** A new stamped folder under D:/research/alpha-engine/macro/reactions (reactions.json), its pointer current.json, and worker/.runs/desk-company/macro-reactions.json.
- **Destination:** Local file read by desk.macroReactions; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Runs after every accepted weekly panel. Refuses uncommitted lab macro code. The lab moves its pointer only when its own checks pass (at least 1,000 companies; Exxon, Chevron and ConocoPhillips rise with oil beyond two errors); the desk file is replaced only when the pointed file matches the pointer's hash and every figure is a number, so a failure leaves the page on the last good measurement. --no-measure rebuilds the desk file from the pointer as it stands.

```powershell
npx tsx scripts/build-macro-reactions.mts
```

### 71. Daily returns behind the Portfolio page's risk reading

- **ID:** `list-returns-weekly`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `r1000-panel-weekly`
- **Purpose:** Write the daily total returns over the last three years of every company the current Russell 1000 panel priced in its last 21 sessions, of the S&P 500 companies outside the panel (from the standard prices), and SPY's (lab set-up lr2), packed into the file from which the Portfolio page reads how a list at today's weights moved: its volatility, how far it went apart from a comparison list and from SPY, its worst day, month and fall, and each holding's share of its moves.
- **Input:** On D:, the current Russell 1000 panel's total returns (px.npz), and the standard prices' total-return index of SPY and of the universe companies the panel does not hold; the committed lab code src/research/portfolio/list_returns.py.
- **Output:** A new stamped folder under D:/research/alpha-engine/engine/list-returns (returns.json), its pointer current.json, and worker/.runs/desk-company/list-returns.json.
- **Destination:** Local file read by desk.listReturns; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Runs after every accepted weekly panel. Refuses uncommitted lab code of the returns. The lab moves its pointer only when its own checks pass (at least 1,000 companies; SPY has a return on every session; no figure outside the file's range; SPY moves with the plain mean of the companies on the same day and not a session apart); the desk file is replaced only when the pointed file matches the pointer's hash and every figure is a whole number in range, so a failure leaves the page on the last good file. Past returns as the panel holds them: nothing is filled in. --no-measure rebuilds the desk file from the pointer as it stands.

```powershell
npx tsx scripts/build-list-returns.mts
```

### 72. Red flags and quality profile of every company

- **ID:** `company-profile-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `std-fundamentals-r1000-refresh`
- **Purpose:** Read every registry company's published warning signs (manipulation score, growth in net operating assets, net share issuance, asset growth, volatility) and its five quality readings ranked inside the sector (lab rule qf1), and write the company page's file of them beside the lab's own tests of the same readings (set-ups a1 and q1).
- **Input:** On D:, the current standard fundamentals of the S&P 500 and of the Russell 1000, the standard prices as traded (S&P standard and rule j2), the current Russell 1000 panel's total returns, and the lab's test results avoid-a1*.json and quality-q1*.json; the desk snapshot's registry and sectors; the committed lab code src/engine2/portfolio/company_profile.py.
- **Output:** A new stamped folder under D:/research/alpha-engine/engine/profile (profile.json), its pointer current.json, and worker/.runs/desk-company/company-profile.json.
- **Destination:** Local file read by desk.companyProfile; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Runs after every nightly refresh of the Russell 1000 standard fundamentals, which follows the S&P refresh; the prices and the day read are those of the weekly Russell 1000 panel. Refuses uncommitted lab code of the readings. The lab moves its pointer only when its own checks pass (at least 1,000 companies read, each tenth filter flags 9% to 10.1% of the companies it reads, at least 600 quality scores); the desk file is replaced only when the pointed file matches the pointer's hash, every figure is a number and all four test files are present, so a failure leaves the page on the last good reading. The tests a1 and q1 are run by hand, never by this job. --no-measure rebuilds the desk file from the pointer as it stands.

```powershell
npx tsx scripts/build-company-profile.mts
```

### 73. Screener analysis columns and reference screens

- **ID:** `desk-analysis`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `desk-snapshot`
- **Purpose:** Read every company we hold by the company page's own modules at the session's official closes (red flags, quality score, Buffett's rules, returns on equity and capital, margins, what the price assumes, Greenblatt's measures, Graham's list, growth and Piotroski's score), form the seven reference screens of rule r1 (docs/engine/REFERENCE_SCREENS.md), add the session's line to the screens' log, and compute the screens' own records from the log.
- **Input:** The desk snapshot (prices, market values, sectors), the Screener's files, statements and corporate actions of both desk folders (worker/.runs/desk-company and desk-company-r1000), the red flags and quality profiles (company-profile.json), the macro card's file (the 10-year Treasury yield and the CPI), and the log D:/research/alpha-engine/screens/reference-r1.jsonl.
- **Output:** worker/.runs/desk-company/analysis.json, and one line a session in the log on D:.
- **Destination:** Local file read by desk.analysis and the research log on D:; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Runs after the evening's desk snapshot, so the log's line holds what was on file at the close. A line is written once, only from official closes and only within 12 hours of the close; the first line of a session stands and the log is never rewritten. A snapshot with live prices is read, marked provisional and not logged. A missing input, an unreadable log (D: away) or a read count that fell by a tenth stops the build and leaves the desk's file as it was. The records are descriptions from the first logged close, never tests.

```powershell
npx tsx scripts/build-desk-analysis.mts
```

### 74. Screener analysis columns after the morning's company files

- **ID:** `desk-analysis-statements`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `desk-company-statements`, `desk-company-r1000`, `company-profile-daily`
- **Purpose:** Refresh the Screener's analysis columns and the reference screens' members once the morning's statements, corporate actions and profiles are built, so a company that reported overnight is read from its new statements at the last official close.
- **Input:** The same inputs as desk-analysis.
- **Output:** worker/.runs/desk-company/analysis.json. Nothing is added to the log.
- **Destination:** Local file read by desk.analysis; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Runs after all three morning builds have finished. It never writes the log (--no-log): only the evening run names a session's members, before the night's filings are read.

```powershell
npx tsx scripts/build-desk-analysis.mts --no-log
```

### 75. Sector sets: bank measures

- **ID:** `desk-sector-sets`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `facts-fetch-r1000`
- **Purpose:** Read the figures of the sector sets (rule s1; banks so far) from each company's own SEC companyfacts: fiscal years and the last four quarters, each period from its first report, for the companies of a set's industries and for every other financial company whose deposits fund half its assets or more.
- **Input:** The desk snapshot (sectors and industries of every company we hold) and the SEC companyfacts cache (worker/cache/companyfacts, on D:).
- **Output:** worker/.runs/desk-company/sector-sets.json.
- **Destination:** Local file read by desk.companySectorSet; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Runs after the nightly companyfacts fetch of the Russell 1000, which follows the S&P 500's. Only 10-K and 10-Q filings are read; a figure given only as a later comparative is not read, and a total filed under two elements that stand apart is left out. A missing cache folder (D: away), no company read or a count that fell by a tenth stops the build and leaves the desk's file as it was. The page forms every ratio from the file (src/desk/sector-sets.ts).

```powershell
npx tsx scripts/build-desk-sector-sets.mts
```

### 76. Bank capital: FR Y-9C ratios

- **ID:** `desk-bank-capital`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `desk-sector-sets`
- **Purpose:** Read the regulatory capital ratios of the holding companies we hold from the Federal Reserve's FR Y-9C bulk files (rule rc1): common equity tier 1, tier 1, total capital and tier 1 leverage, and where reported the advanced approaches and the supplementary leverage ratio, at every quarter's end from March 2013.
- **Input:** The FR Y-9C files on D: (D:/research/alpha-engine/fry9c: the Chicago Fed's CSV files to December 2020, checked against their download manifest; the National Information Center's ZIP files from March 2021, downloaded by hand), the desk snapshot, the sector sets file, the SEC companyfacts cache, and each Financials company's tax number and names from its SEC submissions (kept in fry9c/sec-ein.json; a company not yet there is asked for once).
- **Output:** worker/.runs/desk-company/bank-capital.json.
- **Destination:** Local file read by desk.companySectorSet; no production write and no database write.
- **Requirements:** driveD, network
- **Operational note:** The NIC site (www.ffiec.gov/npw) refuses scripts, so each new quarter's file (BHCFyyyymmdd.ZIP) is downloaded by hand into fry9c/nic; the report is due 40 days after the quarter's end (45 after December) and the build reads a new file the night after it lands. Every quarter from the first to the last must be there once. A Chicago file whose hash changed, a missing folder (D: away), no bank linked or a count of linked companies that fell by a tenth stops the build and leaves the desk's file as it was. A filer is linked by tax number, else by name, and each link is checked on total assets against the company's own balance sheets.

```powershell
npx tsx scripts/build-desk-bank-capital.mts
```

### 77. Latest 10-Ks' own maturity tables

- **ID:** `debt-filings`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `desk-company-statements`
- **Purpose:** Fetch the XBRL instance of the latest 10-K of every company we hold whose SEC companyfacts carry no debt maturity table at that 10-K's balance sheet date, and keep the facts the debt card reads: many companies tag the table only on a dimension (Gilead: for its senior notes), which companyfacts leave out (rule rf2), or tag no table but each note with its maturity (rule rf3). A company that has filed no 10-K of its own is read from the registrant it took over (Exxon Mobil).
- **Input:** The desk snapshot, the SEC companyfacts cache (worker/cache/companyfacts) and SEC's EDGAR archive (two requests a filing through the main SEC client's fair-access pacing).
- **Output:** D:/research/alpha-engine/debt/filings/<cik>/<accession>/instance.xml.gz and facts.json, manifest.json and todo.json.
- **Destination:** Local D: archive only, read by the debt and refinancing build; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** A filing already stored with the same accession and extractor version is not fetched again, so a night fetches only new 10-Ks. A filing that fails is tried twice more, then listed in todo.json and skipped. When the extractor changes, a stored instance whose hash matches the manifest is read again instead of fetched (2026-12-09, version 2: 455 read again, none fetched). First run 2026-12-09: 455 filings, none failed; 81 tag a table on a dimension. --dry-run lists without fetching.

```powershell
npx tsx worker/debt-filings-fetch.mts
```

### 78. Debt and refinancing

- **ID:** `desk-debt`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `desk-bonds`, `desk-company-statements`, `desk-company-r1000`, `debt-filings`
- **Purpose:** Read each company's debt coming due from the maturity table of its latest 10-K, its rate paid (interest expense over debt), an estimated rating from its interest coverage by Damodaran's table of January 2026, that grade's ICE BofA effective yield today, and the interest it would add a year by refinancing the first two years' principal at that yield (rule rf1).
- **Input:** The desk snapshot (every company we hold, its sector and market value), the Screener's files of both desk folders (the last four quarters' debt, interest expense and operating income), the bonds view's file (the effective yields by rating), the SEC companyfacts cache (worker/cache/companyfacts, on D:) and, where those hold no maturity table, the latest 10-K's own facts (D:/research/alpha-engine/debt/filings; its table on a dimension, rule rf2, else its notes one by one, rule rf3), else the table read from the text of its debt notes (D:/research/alpha-engine/debt/footnote-read/published.json, written by hand-run rounds of the lab's src/debt_read reader with Claude Haiku 5.5, rule rf4; a reading counts only for the 10-K it was read from), and for a company that has filed no 10-K of its own, the 10-K of the registrant it took over (the standard fundamentals' mergedInto).
- **Output:** worker/.runs/desk-company/debt-refinancing.json.
- **Destination:** Local file read by desk.companyDebt and desk.debtSummary (the company page, the Screener and the Portfolio page); no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Runs after the bonds view and both desk company builds of the day. A missing cache folder (D: away), no bonds file, a rating index without a yield, no company with a maturity table or a count of tables that fell by a tenth stops the build and leaves the desk's file as it was. No rating is formed for financial and real estate companies, and no refinancing figure where the rate paid stands above the rating's yield. --dry-run measures without writing.

```powershell
npx tsx scripts/build-desk-debt.mts
```

### 79. Forecast scripts: the next quarter's figures

- **ID:** `desk-forecast-scripts`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 58 5 * * *
- **Dependencies:** none
- **Purpose:** Estimate the next quarter's revenue, net income and diluted EPS of every company we hold from what was public before today, with the weight each part has earned on that company (lab set-up ib2), publish the company pages' forecast scripts, keep the day's estimates and score the estimates of the quarters that have since been reported.
- **Input:** The desk snapshot (every company we hold, its sector, industry and the analysts' figures), both standard fundamentals (first filed revenue, net income to common, diluted EPS and share count), both price standards' daily files (each company's split index, which puts a share count and a stated EPS on one share basis), the release calendar with its addenda, guidance g3, both insider standards, the desk's fund-holder files, the current Russell 1000 panel (total returns), FINRA's daily short-sale volume, the FRED archive's series of the 36 books of outside measures and the consensus archive, all read-only; the committed lab code under src/engine2/figures, consensus and portfolio.
- **Output:** A stamped build under D:/research/alpha-engine/engine/figures/desk (summary.json, companies/<cik>.json) and its pointer current.json; under D:/research/alpha-engine/engine/figures/ib2 the run's summary.json and rows.json, the day's estimates forward/<stamp>.json, never rewritten, and the forward record forward-score.json, counted again from those files on every run.
- **Destination:** Local D: files read by desk.companyForecastScript (the owner's card on the company page); no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Queued after the guidance g3 refresh, the analysts' estimates and the FRED groups of the morning, so it reads the night's standards. Refuses uncommitted lab code. A file error stops the run; more than 12 failed companies or fewer than 1,000 scripts write nothing and leave the pointer where it was; a company the run left out is named and the job ends with an error. An estimate reads only what was usable before its day: a release after yesterday's close enters tomorrow's script. The forward record scores, for each quarter now in the standard, the newest estimate built before its figures were public; a quarter first estimated after its report is kept apart. A scorer that fails ends the job with an error after the build is published. Accuracy only: the set-up runs no return test.

```powershell
npx tsx scripts/build-forecast-scripts.mts
```

### 80. OFAC daily event refresh

- **ID:** `macro-events-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 40 5 * * *
- **Dependencies:** none
- **Purpose:** Merge the latest official OFAC Recent Actions page into forward-only event history.
- **Input:** OFAC Recent Actions HTML and the existing normalized event archive.
- **Output:** manifest-events.json and idempotent ofac-events.json with publication-day availability.
- **Destination:** Local macro archive only; no production write.
- **Requirements:** network, driveD
- **Operational note:** Uses the current HTML endpoint, not the retired RSS feed. Zero new events is valid; an empty parsed page fails closed.

```powershell
npx tsx worker/macro-events-fetch.mts --pages 1
```

### 81. Macro manifest and availability QA

- **ID:** `macro-manifest-qa`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 55 5 * * *
- **Dependencies:** none
- **Purpose:** Audit raw hashes, required series, normalized row counts, duplicates, availability inversions and the 2000+ research window every day.
- **Input:** Current FRED and OFAC manifests and normalized artifacts on D:.
- **Output:** worker/.runs/macro-manifest-qa.json with pass, warn or fail evidence.
- **Destination:** Local fail-closed QA gate only.
- **Requirements:** driveD
- **Operational note:** Independent of the weekly FRED parent so daily OFAC changes are audited daily and a failed collector cannot suppress QA.

```powershell
npx tsx worker/macro-manifest-qa.mts
```

### 82. Company macro exposure evidence

- **ID:** `company-exposure-evidence`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `research-series`
- **Purpose:** Materialize debt, interest, fuel, oil and geography exposure only from aligned canonical SEC evidence.
- **Input:** Local canonical series and the 50-name research universe.
- **Output:** company-exposures.json and .md with availability, period alignment, missing and stale flags.
- **Destination:** Local static evidence only; no production write.
- **Requirements:** mysql, review
- **Operational note:** Runs after current research factors so scenario inputs cannot silently use an older fundamental snapshot.

```powershell
npx tsx scripts/build-company-exposure.mts --universe research-universe-50.json
```

### 83. Pilot SEC exposure evidence refresh

- **ID:** `pilot-exposure-evidence`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 5 6 * * *
- **Dependencies:** none
- **Purpose:** Refresh DAL, RCL, CVX, COP and PFE exposure evidence from fresh SEC companyfacts without sector inference.
- **Input:** SEC companyfacts and exact exposure concepts for the five pilot companies.
- **Output:** pilot-exposure-evidence.json and .md with concept, period, source hash and availability lineage.
- **Destination:** Local static evidence only; no production write.
- **Requirements:** network, driveD, review
- **Operational note:** Missing geography and hedge evidence stays missing. Fresh SEC facts are collected locally only.

```powershell
npx tsx scripts/build-pilot-exposure-evidence.mts
```

### 84. Availability-anchored macro scenarios

- **ID:** `macro-scenarios`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `macro-manifest-qa`, `company-exposure-evidence`, `pilot-exposure-evidence`, `macro-transmission-atlas`
- **Purpose:** Recompute rate, oil, USD and credit scenarios after QA, current SEC exposure evidence and the day's Macro Transmission Atlas (the scenarios read its measured responses).
- **Input:** Normalized FRED baselines, pilot evidence, company exposures and the Macro Transmission Atlas.
- **Output:** macro-scenarios.json and .md with formulas, provenance and computability status.
- **Destination:** Local Scenario Lab only; no production write.
- **Requirements:** driveD, review
- **Operational note:** Upper bounds and gross exposure are not profit forecasts. Missing or stale evidence remains historical-only or not computable.

```powershell
npx tsx scripts/build-macro-scenarios.mts
```

### 85. Historical macro shock calibration

- **ID:** `shock-calibration`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `macro-manifest-qa`
- **Purpose:** Calibrate historical shock percentiles and moving-block confidence intervals after manifest QA.
- **Input:** Normalized FRED history with availability and vintages.
- **Output:** shock-calibration.json and .md with p50/p75/p90/p95/p99 and CI95.
- **Destination:** Local Scenario Lab only; no production write.
- **Requirements:** driveD, review
- **Operational note:** Uses latest eligible vintages as of the report cutoff for calibration, explicitly separate from the event study's first-release policy.

```powershell
npx tsx scripts/build-shock-calibration.mts
```

### 86. OFAC first-release macro event study

- **ID:** `macro-event-study`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `macro-manifest-qa`
- **Purpose:** Measure first-release macro responses to eligible OFAC events with chronological discovery and out-of-sample evidence.
- **Input:** Normalized OFAC events and DGS10, WTI, broad USD and high-yield OAS first-release observations.
- **Output:** macro-event-study.json and .md with 1/5/21/63-observation changes and moving-block CI95.
- **Destination:** Local research artifact only; no production write or probability promotion.
- **Requirements:** driveD, review
- **Operational note:** Baseline must be known at event eligibility and outcomes start on the next observation day. No directional forecast is inferred.

```powershell
npx tsx scripts/build-macro-event-study.mts
```

### 87. Macro Transmission Atlas

- **ID:** `macro-transmission-atlas`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `macro-event-study`, `research-series`
- **Purpose:** Estimate company-level macro transmission with point-in-time SEC exposure, market-model returns and frozen discovery-only OOS evaluation.
- **Input:** First-release macro event observations, canonical series, daily company and SPY prices.
- **Output:** macro-transmission-atlas.json and .md with sector FE interactions, event-bootstrap CI95 and OOS metrics.
- **Destination:** Local research artifact only; no production write or probability promotion.
- **Requirements:** mysql, driveD, review
- **Operational note:** Exposure must be available and non-stale at event eligibility. Debt burden is a proxy, not a floating-rate share. OOS coefficients are never refit.

```powershell
npx tsx scripts/build-macro-transmission-atlas.mts
```

### 88. Production UI rebuild

- **ID:** `ui-production-build`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `schwab-daily-bars`, `schwab-feature-lab`
- **Purpose:** Compile newly generated static snapshots and the server into dist for normal production-mode operation.
- **Input:** Current source and freshly generated report artifacts.
- **Output:** dist/public and dist/boot.js.
- **Destination:** Local production server files only; no cloud deployment.
- **Requirements:** review
- **Operational note:** Required for application code or generated TypeScript changes, not for a Schwab-only JSON refresh. Not required for npm run dev; restart production only when server behavior changes.

```powershell
npm run build
```

### 89. Local morning brief

- **ID:** `daily-digest`
- **Mode:** paused; **enabled by default:** no
- **Cron:** 15 7 * * *
- **Dependencies:** none
- **Purpose:** Summarize the last 36 hours of actual local signals into a short owner brief.
- **Input:** Local signals, local Ollama and the currently configured model.
- **Output:** One morning digest with model and window metadata.
- **Destination:** Local only; no production push.
- **Requirements:** server, gpu, mysql
- **Operational note:** Paused on 2026-11-24: the owner paused the morning brief and the local model is stopped, so the job failed every morning; its only reader, the classic dashboard, is gone. SEC facts and crowd comments stay separate. An empty signal window exits successfully without generating filler.

```powershell
npx tsx scripts/daily-digest.mts --hours 36
```

### 90. Daily operations health report

- **ID:** `daily-operations-report`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 20 7 * * *
- **Dependencies:** none
- **Purpose:** Record scheduler health, same-day Schwab evidence, job failures and pending automation in one owner-only static report.
- **Input:** Persistent scheduler state, current registry configuration and credential-free Schwab report summaries.
- **Output:** daily-operations.json and .md in public/reports and an existing dist/public/reports bundle.
- **Destination:** Local daily-operations.json and .md, read by the Operations page; no production push (off since 2026-11-13).
- **Requirements:** offline computation only
- **Operational note:** Runs independently after the morning jobs so failed parents cannot suppress the health report. A critical report is evidence, not a scheduler process failure; its push failure still marks the job error.

```powershell
npx tsx scripts/build-daily-operations-report.mts
```

### 91. Data health and quarantine

- **ID:** `data-health`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `research-series`, `schwab-daily-bars`, `edgar-exhibits-daily`, `schwab-feature-lab`
- **Purpose:** Check price, filing, extraction and option inputs and record point-in-time quarantine evidence without rewriting data.
- **Input:** Local prices, facts, series_points, K06 calendar, extraction results and Dolt option features.
- **Output:** public/reports/data-health.json and .md plus research/engine/quarantine.json with per-check evidence, and an existing dist/public/reports bundle.
- **Destination:** Local read-only QA artifacts; no production write, schema change or retroactive data removal.
- **Requirements:** mysql, driveD, review
- **Operational note:** All option snapshots receive spot/IV checks; parity strikes are checked on monthly first trading dates and the latest date through the Dolt clone.

```powershell
npx tsx scripts/build-data-health.mts
```

### 92. Run log retention

- **ID:** `run-log-retention`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 20 3 * * *
- **Dependencies:** none
- **Purpose:** Remove the scheduler's per-run log files older than 14 days.
- **Input:** worker/.runs/<epoch ms>-<job id>.log files and their modification times.
- **Output:** One line with the counts and megabytes removed and kept.
- **Destination:** Local worker/.runs only.
- **Requirements:** offline computation only
- **Operational note:** Only files named like a run log are touched. The scheduler log, the server log, state files and run folders stay. --dry counts without deleting.

```powershell
npx tsx scripts/prune-run-logs.mts --days 14
```

### 93. Weekly coverage and drift report

- **ID:** `weekly-coverage-report`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 45 7 * * 1
- **Dependencies:** `daily-operations-report`
- **Purpose:** Compare the latest two inventory snapshots per table with row deltas, content hashes and latest dates.
- **Input:** The current reviewed inventory and the previous local inventory snapshot.
- **Output:** weekly-coverage.json and .md with per-table counts, deltas and hash drift.
- **Destination:** Local weekly-coverage.json and .md, read by the Operations page; no production push (off since 2026-11-13).
- **Requirements:** offline computation only
- **Operational note:** Baseline-missing is explicit, never a zero-coverage claim. Decreases and hash drift remain visible. The report is operational evidence, not a model evaluation.

```powershell
npx tsx scripts/build-weekly-coverage.mts
```

### 94. 13F holdings and full-book refresh

- **ID:** `13f-refresh`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 0 5 * * 1,4
- **Dependencies:** none
- **Purpose:** Check recent 13F-HR filings and amendments without repeating the full historical build.
- **Input:** worker/funds-13f.json, SEC XML, cached CUSIP mappings and OpenFIGI only for unknown securities.
- **Output:** fund_quarters, fund_holdings and deterministic share/full-book-weight events for the latest four quarters.
- **Destination:** Local MySQL; production transfer is a separate reviewed manual job.
- **Requirements:** network, mysql, driveD
- **Operational note:** Monday and Thursday checks are sufficient for a quarterly disclosure source with a long filing lag. No LLM is used.

```powershell
npx tsx scripts/13f-refresh.mts --quarters 4
```

### 95. Fund books: new 13F reports

- **ID:** `fund-books-fetch`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 30 21 * * *
- **Dependencies:** none
- **Purpose:** Cache the 13F reports and amendments the fund books' funds filed for the last four quarter ends.
- **Input:** SEC submissions (only the pages that reach the start date) and filing documents, for every fund with a folder in worker/cache/13f.
- **Output:** worker/cache/13f/<fund CIK>/<accession>.xml and .primary.xml (on D:); summary.json and todo.jsonl under D:/research/alpha-engine/fund-books/fetch/<UTC stamp>.
- **Destination:** Local raw cache only; no database write and no production write.
- **Requirements:** network, driveD
- **Operational note:** A file already cached is never fetched again. A fund or filing that fails is tried twice more, listed in todo.jsonl and skipped, with one more pass after the main pass; only the cache off D:, an SEC refusal or no fund listed at all fail the job. About 360 SEC requests on a day without new reports.

```powershell
npx tsx scripts/fetch-13f-cache.mts --all-cached --since-days 400
```

### 96. Fund books: quarter-end books

- **ID:** `fund-books`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `fund-books-fetch`
- **Purpose:** Rebuild the funds' quarter-end books from the cached 13F tables, so new reports reach the Flows pages.
- **Input:** worker/cache/13f (tables and cover pages), the standard prices (D:/research/alpha-engine/prices/std: a standard company's filed prices are matched against its as-traded closes on today's share basis), the newest Russell 1000 Yahoo actions run (D:/research/alpha-engine/prices/yahoo: closes with Yahoo's listed distributions undone, for a company Schwab's history leaves without a clean level and for a Russell company's older CUSIP), the SEC submissions files of the event calendar (D:/research/alpha-engine/engine/events/sec-submissions: former names, which tell an older CUSIP of the company from another company's) and, read-only, the database (cusip_map, companies, prices).
- **Output:** D:/research/alpha-engine/fund-books: filings/<fund CIK>/<accession>.json, quarters/<quarter>.json, manifest.json.
- **Destination:** Local files on D:; no database write and no production write.
- **Requirements:** mysql, driveD
- **Operational note:** A filing whose reader version and source files are unchanged is reused, so a day without new reports takes about two minutes. A missing cache or output drive stops the run; finished filings are kept.

```powershell
npx tsx --max-old-space-size=12288 scripts/build-fund-books.mts
```

### 97. Fund books: flows for the desk

- **ID:** `fund-flows`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `fund-books`
- **Purpose:** Rebuild the desk's fund flows (Flows hall, money map, fund and company pages) from the fund books.
- **Input:** The fund books on D: (schema-checked against their manifest) and, read-only, the database (companies, prices, macro_points, fund names and tiers).
- **Output:** worker/.runs/desk-flows/overview.json, fund/<cik>.json, company/<cik>.json and accumulation.json (the Ownership page's ranking), written atomically and read by the desk.
- **Destination:** Local files read by the desk; no database write and no production write.
- **Requirements:** mysql, driveD
- **Operational note:** Runs after every book rebuild, so what followed the money also moves with the latest prices (Stooq history, then Schwab bars). 12 to 20 minutes.

```powershell
npx tsx --max-old-space-size=12288 scripts/build-fund-flows.mts
```

### 98. Schwab token keepalive

- **ID:** `schwab-refresh-manual`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 0 2 */2 * *
- **Dependencies:** none
- **Purpose:** Rotate the access and refresh tokens every two days so the seven-day refresh-token window does not expire during normal unattended operation.
- **Input:** Local refresh token and Schwab client credentials available in the scheduler process environment.
- **Output:** Updated local token file and an AAPL HTTP smoke result; no token values in the UI.
- **Destination:** Local credential store only.
- **Requirements:** network
- **Operational note:** Browser authorization is needed only after revocation, credential/app changes or an outage long enough to lose the refresh window. The daily collector also refreshes an expired access token when credentials are available.

```powershell
npx tsx worker/schwab-refresh.mts
```

### 99. Money map: insiders

- **ID:** `flow-insiders`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `std-insiders-refresh`
- **Purpose:** Rebuild the money map's Insiders group: per quarter, the largest open-market buyers and sellers of their own company's shares.
- **Input:** The insider standard's published build as files (D:/research/alpha-engine/insiders/std/current.json), which the nightly gated refresh writes; the research database is not read.
- **Output:** worker/.runs/desk-flows/insiders.json, read by desk.flowsInsiders.
- **Destination:** Local file read by the desk; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** The owner's request of 2026-11-26. Runs after every insider refresh (Monday to Saturday), in about ten seconds. Consumer rules of the standard: open-market P and S lines, no flagged or duplicate lines, related owners' repeats counted once. A line that does not read is left out and named in the file and the log (damagedLines), never guessed at.

```powershell
npx tsx scripts/build-flow-insiders.mts
```

### 100. Congress: House transaction reports

- **ID:** `congress-house-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** 45 3 * * *
- **Dependencies:** none
- **Purpose:** Collect the House members' new periodic transaction reports: this year's and last year's index read again, new PDFs downloaded.
- **Input:** The House Clerk's public yearly index (YYYYFD.zip) and PTR PDFs, one request a second.
- **Output:** D:/research/alpha-engine/people/congress/house: a changed index as a new dated ZIP beside the old one (never written over), new PDFs, the year manifests and summary-daily.json.
- **Destination:** Local raw archive on D:; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** The owner's request of 2026-11-26 ("schedule the politicians builder nightly"). A report that fails gets its retries, goes to house-todo.jsonl and is skipped; after five attempts it is not retried; it never fails the run (the collector skip rule). About 15 s when nothing is new.

```powershell
npx tsx worker/congress-house.mts --daily
```

### 101. Congress: Senate transaction reports

- **ID:** `congress-senate-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `congress-house-daily`
- **Purpose:** Collect the senators' new periodic transaction reports from the Senate's public eFD search.
- **Input:** Senate eFD public search (the statutory agreement accepted in memory) and the report pages, one request every 3 s.
- **Output:** D:/research/alpha-engine/people/congress/senate: the index pages of the run, new report HTML (or PDF and images for paper filings), the manifest and summary.json.
- **Destination:** Local raw archive on D:; no production write and no database write.
- **Requirements:** network, driveD
- **Operational note:** Runs after the House job. About 4 minutes (the whole index is paged each night). A report that fails is retried on later nights up to five attempts and stays in senate-todo.jsonl; it never fails the run; 403/429 or three transport failures in a row still stop it.

```powershell
npx tsx worker/congress-senate.mts --daily
```

### 102. Congress: parse new reports

- **ID:** `congress-parse-daily`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `congress-senate-daily`
- **Purpose:** Parse the new House PDFs and Senate pages into their per-report checkpoints with the accepted parsers.
- **Input:** The stored reports on D: and the company index (D:/research/alpha-engine/news/lookup/company-index.json); no network.
- **Output:** One parsed JSON per new report under house/<year>/parsed and senate/parsed; no combined trades file (a reviewed run writes that).
- **Destination:** Local files on D:; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** Reports already parsed by the same parser version are skipped, so a night without news takes about 10 s. Scanned paper filings are listed, not read.

```powershell
npx tsx worker/congress-parse.mts --no-combined
```

### 103. Money map: politicians

- **ID:** `flow-politicians`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `congress-parse-daily`
- **Purpose:** Rebuild the money map's Politicians group: per quarter, the members of Congress with the largest stock trades in our companies.
- **Input:** The accepted Congress trades (K34.1 resolution file, its SHA-256 checked) plus the reports parsed since, resolved the same way.
- **Output:** worker/.runs/desk-flows/politicians.json, read by desk.flowsPoliticians (newerReports counts what is not in the accepted file).
- **Destination:** Local file read by the desk; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** The owner's request of 2026-11-26. Listed stock only, amounts as the reported ranges, re-filed rows counted once, restricted-stock awards left out. About 5 s.

```powershell
npx tsx scripts/build-flow-politicians.mts
```

### 104. Money map: how it trades

- **ID:** `flow-trading`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `schwab-daily-bars`
- **Purpose:** Rebuild the money map's trading layer and the company pages' trading strip and measured peers after the evening prices: dollar volume per company, sector and market, week by week against each company's usual day, and the ETF money flows from share counts (owner's request of 2026-11-28).
- **Input:** Local MySQL prices (Schwab daily bars, read only); worker/.runs/desk-flows/overview.json; the newest lab volume-flows peers (D:/research/alpha-engine/flows/daily/<stamp>/peers.json); the daily quote archive and etf-shares.jsonl for ETF share counts.
- **Output:** worker/.runs/desk-flows/trading.json and trading/<cik>.json, read by desk.flowsTrading and desk.flowsTradingCompany.
- **Destination:** Local files read by the desk; no production write and no database write.
- **Requirements:** mysql, driveD
- **Operational note:** About 20 s. Trading has no direction (a daily bar cannot split buying from selling); the only real money in and out is the ETF share counts. Peers are measured quarterly in the lab (daily_flows.py), not by this job.

```powershell
npx tsx scripts/build-flow-trading.mts
```

### 105. Money map: activists (Schedule 13D)

- **ID:** `flow-activists`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `edgar-fetch-daily`
- **Purpose:** Rebuild the money map's Activists group: the Schedule 13D stakes of more than 5% in our companies, per quarter, new, raised, cut or below 5%.
- **Input:** The 13D filings the nightly SEC fetch keeps under worker/cache/edgar (no download), the CUSIP map of index-membership and the flows overview's companies.
- **Output:** worker/.runs/desk-flows/activists.json, read by desk.flowsActivists.
- **Destination:** Local file read by the desk; no production write and no database write.
- **Requirements:** driveD
- **Operational note:** The owner's request of 2026-11-26. Runs after the nightly SEC fetch, in about a minute. A filing's company is its cover's CUSIP, else the issuer's name against the folder it sits in; each accession is counted once.

```powershell
npx tsx scripts/build-flow-activists.mts
```

### 106. Desk company files · Russell 1000 outside the S&P 500

- **ID:** `desk-company-r1000`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `edgar-fetch-daily`, `std-fundamentals-r1000-refresh`, `r1000-insiders-refresh`
- **Purpose:** Rebuild the per-company files of the Russell 1000 companies outside the S&P 500 (statements, insider transactions, the filings list, and splits and dividends from Yahoo's corporate actions, whose splits also set the statements' share basis) into their own folder, which the desk reads after the S&P folder.
- **Input:** The published Russell standard fundamentals and insiders, the Russell release calendar (filings-r1000.jsonl), the nightly SEC cache's manifests and the newest weekly Yahoo corporate-actions archive of the Russell universe (job yahoo-actions-r1000-weekly; a split the filed share counts contradict becomes a distribution).
- **Output:** worker/.runs/desk-company-r1000 (statements/, insiders/, filings/, actions/, index.json and the other across-company files, which nothing reads). No Russell insiders-market.json is written.
- **Destination:** Local files read by the desk procedures; no production write.
- **Requirements:** driveD
- **Operational note:** Added 2026-12-01 (owner: Russell 1000 on the desk). K37 follows the gated Russell insider pointer. --no-insider-market is deliberate: api/services/desk-company-files.ts falls back per company only, and the S&P Ownership page keeps the S&P market file. No guidance, holders or actions yet (no Russell rows in those standards; no standard price files, so no splits and no per-share yearly figures).

```powershell
npx tsx scripts/build-desk-company.mts --source-pointer D:/research/alpha-engine/fundamentals/standard-r1000/current.json --calendar-files filings-r1000.jsonl --insiders-pointer D:/research/alpha-engine/insiders/r1000/current.json --no-insider-market --out worker/.runs/desk-company-r1000
```

### 107. Desk company files

- **ID:** `desk-company-statements`
- **Mode:** scheduled; **enabled by default:** yes
- **Cron:** none
- **Dependencies:** `edgar-fetch-daily`
- **Purpose:** Rebuild the per-company files behind the desk from the research standards and the nightly SEC cache: statements, guidance history, splits and dividends, holders, insiders, and the filings list with the Today page's feed.
- **Input:** On D:, the standards' own files (fundamentals, guidance, daily prices, 13F holders, insiders, adjusted earnings a8 and the figures standard f1 its pointer names), SEC companyfacts in the nightly cache (a fiscal year's EPS), the release calendar, and the manifests the nightly SEC fetch keeps beside the cached documents. The research database is not read.
- **Output:** worker/.runs/desk-company: one file per company and kind, the cross-company files (insiders-market, guidance-market, screen, filings-latest) and index.json with the versions used and a content hash.
- **Destination:** Local files read by the desk procedures; no production write.
- **Requirements:** driveD
- **Operational note:** Runs after the nightly SEC fetch so the filings list and the Today feed carry yesterday's filings; the standards themselves change only when a new build is accepted. A missing or incomplete source stops the build and leaves the previous files in place. --dry-run measures without writing.

```powershell
npx tsx scripts/build-desk-company.mts
```

### 108. Read-only research reconciliation

- **ID:** `research-reconciliation`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Reconcile facts, series, factors, prices and per-CIK lineage without changing data.
- **Input:** Current local DB and research-universe-53.json compatibility baseline.
- **Output:** Coverage and lineage issues; strict failure remains a deliberate manual gate.
- **Destination:** Console/log only.
- **Requirements:** mysql, review
- **Operational note:** Use --strict manually only after the known registry decision is resolved.

```powershell
npx tsx scripts/research-reconciliation.mts
```

### 109. Fundamental integrity and continuity audit

- **ID:** `fundamental-integrity-audit`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Fail closed on duplicates, unit conflicts, missing periods, availability inversions, continuity gaps and factor-before-fact without modifying the database.
- **Input:** Local facts, series_points, factor_points, company registry and research-universe-50.json.
- **Output:** public/reports/fundamental-integrity.json and .md with CIK, concept, period and accession evidence plus explicit omitted-issue counts.
- **Destination:** Read-only QA report; no repairs, deletions or silent interpolation.
- **Requirements:** mysql, review
- **Operational note:** Run with --strict to block the next research stage on any error. Warnings retain unit changes, irregular durations, revision outliers and concept coverage gaps for review.

```powershell
npx tsx scripts/fundamental-integrity-audit.mts
```

### 110. EDGAR coverage and continuity gap analysis

- **ID:** `edgar-gap-analysis`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `fundamental-integrity-audit`
- **Purpose:** Group integrity findings by era, concept and unique missing quarter rather than treating all history as equally repairable.
- **Input:** public/reports/fundamental-integrity.json with periodEnd >= 2000-01-01.
- **Output:** edgar-coverage-gaps.json and .md with era/type/CIK summaries, deduplicated missing quarters and remediation guidance.
- **Destination:** Read-only EDGAR remediation manifest.
- **Requirements:** review
- **Operational note:** Pre-2000 findings are excluded. Recent gaps trigger EDGAR refresh; historical gaps are not blindly backfilled with current-provider data.

```powershell
npx tsx scripts/edgar-gap-analysis.mts
```

### 111. Schwab fundamental gap mapping

- **ID:** `schwab-fundamental-gap-map`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `edgar-gap-analysis`, `schwab-context-hourly`
- **Purpose:** Map EDGAR concept gaps to direct, derived and unsupported Schwab fundamental candidates without fabricating XBRL replacements.
- **Input:** edgar-coverage-gaps.json, schwab-context.json and the 50-name ticker registry.
- **Output:** schwab-fundamental-gap-map.json and .md with per-concept fields, formulas and vintage-equivalence warnings.
- **Destination:** Read-only candidate map for a later reviewed repair plan.
- **Requirements:** review
- **Operational note:** Direct fields are current metadata, not vintage replacements. Derived formulas are approximate; unsupported concepts stay missing.

```powershell
npx tsx scripts/schwab-fundamental-gap-map.mts
```

### 112. Per-company EDGAR remediation and Schwab fallback

- **ID:** `remediate-company`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `schwab-context-hourly`
- **Purpose:** Run a bounded EDGAR refresh, uncapped per-company integrity audit and only then a defensible Schwab fallback candidate map.
- **Input:** One --ticker, EDGAR cache, local facts/series/factors and Schwab instrument profile.
- **Output:** public/reports/remediation/<ticker>.json with stages, errors, recent gaps, availability inversions, candidates and next action.
- **Destination:** Local reviewed remediation plan; no automatic value insertion or production sync.
- **Requirements:** network, server, mysql, driveD, review
- **Operational note:** Default dry-run. Use --apply for EDGAR network refresh and --strict to fail on remaining errors. One ticker per run; no hidden retries.

```powershell
npx tsx scripts/remediate-company.mts
```

### 113. DoltHub historical option export

- **ID:** `dolthub-export`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Resume the free historical chain export without confusing Dolt with MySQL or SEC fundamentals.
- **Input:** Local Dolt CLI and DoltHub option database.
- **Output:** One CSV per ticker/year with hashes and resumable error manifests on D:.
- **Destination:** D:-only historical research archive.
- **Requirements:** network, driveD
- **Operational note:** Long manual backfill; not a daily job because the historical source does not require nightly recollection.

```powershell
npx tsx worker/dolthub-export.mts
```

### 114. DoltHub export validation

- **ID:** `dolthub-validate`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `dolthub-export`
- **Purpose:** Validate every exported batch, schema, date range, hash and duplicate contract key.
- **Input:** DoltHub CSV batches and manifest.
- **Output:** Fail-closed validation report.
- **Destination:** Local QA artifact.
- **Requirements:** driveD, review
- **Operational note:** Run after export completion or resume; a partial export remains visible as partial.

```powershell
npx tsx worker/dolthub-export-validate.mts
```

### 115. Historical option feature materialization

- **ID:** `dolthub-features`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `dolthub-validate`
- **Purpose:** Materialize schema-v2 per-date features using actual DTE and point-in-time spot lookups.
- **Input:** Validated historical CSV and price history.
- **Output:** JSONL option feature snapshots with resume-by-schema manifest.
- **Destination:** Local historical feature archive.
- **Requirements:** driveD
- **Operational note:** Old schemas fail instead of silently producing unusable expected-move data.

```powershell
npx tsx worker/dolthub-features.mts
```

### 116. Preregistered option hypothesis research

- **ID:** `dolthub-research`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `dolthub-features`
- **Purpose:** Run frozen ATM IV, term slope, skew and VRP tests with independent universes and FDR.
- **Input:** Historical features, frozen protocol and price labels.
- **Output:** Dated evidence, robustness and multiple-testing results.
- **Destination:** Local research artifacts only.
- **Requirements:** driveD, review
- **Operational note:** The sealed holdout is not a tuning set.

```powershell
npx tsx worker/dolthub-research.mts
```

### 117. Expected-move calibration

- **ID:** `expected-move-calibration`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `dolthub-features`
- **Purpose:** Compare ATM-IV expected move with RV20 using actual DTE and dollar-denominated realized moves.
- **Input:** Schema-v2 option features and forward prices.
- **Output:** Coverage, MAE, RMSE and actual/expected calibration ratios.
- **Destination:** Local research artifact.
- **Requirements:** driveD, review
- **Operational note:** Supports volatility sizing, not directional accuracy claims.

```powershell
npx tsx worker/dolthub-expected-move.mts
```

### 118. Volatility-target historical replay

- **ID:** `volatility-target-replay`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `dolthub-features`
- **Purpose:** Replay the frozen risk-scalar policy with next-close entry, costs, independent universes and robustness checks.
- **Input:** Historical options, prices and vol-target-protocol.json.
- **Output:** Drawdown, volatility, Sharpe and paired net-return evidence.
- **Destination:** Local research artifact.
- **Requirements:** driveD, review
- **Operational note:** Risk reduction is not automatically return alpha.

```powershell
npx tsx worker/dolthub-vol-target.mts
```

### 119. Stooq price archive import

- **ID:** `price-archive-import`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Refresh daily adjusted prices from an explicitly chosen local archive when automated free delivery is unavailable.
- **Input:** Operator-supplied Stooq-compatible ZIP on D:.
- **Output:** Upserted daily bars with missing-ticker reporting.
- **Destination:** Local MySQL; no browser storage credential required.
- **Requirements:** mysql, driveD, review
- **Operational note:** Not UI-runnable because the operator must supply and review a real file path. Run research-factors afterward.

```powershell
npx tsx scripts/import-research-prices-file.mts --file D:\path\to\prices.zip
```

### 120. Signals production dry-run

- **ID:** `signals-dry-review`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Preview exactly which new local EDGAR signal rows would leave the machine.
- **Input:** Local signals and per-source watermark.
- **Output:** Counts and coverage only; no network delivery.
- **Destination:** Review console only.
- **Requirements:** mysql, review
- **Operational note:** This is the only signals-push action exposed as UI-runnable.

```powershell
npx tsx scripts/push-local-signals.mts --source edgar --dry
```

### 121. Facts production dry-run

- **ID:** `facts-dry-review`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Preview complete per-CIK facts snapshots before any production transfer.
- **Input:** Local facts and the 50-name universe.
- **Output:** Per-company row counts and missing coverage; no production write.
- **Destination:** Review console only.
- **Requirements:** mysql, review
- **Operational note:** A dry-run is never marked as a successful production synchronization.

```powershell
npx tsx scripts/push-local-facts.mts --universe research-universe-50.json --dry
```

### 122. Reviewed signals production push

- **ID:** `signals-production-push`
- **Mode:** blocked; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `signals-dry-review`
- **Purpose:** Deliver reviewed local EDGAR rows without refetching or rescoring.
- **Input:** A reviewed dry-run, current local rows and the existing watermark.
- **Output:** New production signal rows with server receipt timestamps and dedupe protection.
- **Destination:** Production only after explicit terminal review.
- **Requirements:** network, mysql, review
- **Operational note:** Deliberately not UI-runnable and never scheduled. Production receives reviewed data only.

```powershell
npx tsx scripts/push-local-signals.mts --source edgar
```

### 123. Reviewed facts production push

- **ID:** `facts-production-push`
- **Mode:** blocked; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `facts-dry-review`
- **Purpose:** Replace reviewed per-CIK production snapshots transactionally.
- **Input:** A reviewed dry-run and complete local snapshots.
- **Output:** Production facts replaced per company in 500-row chunks.
- **Destination:** Production only after explicit terminal review.
- **Requirements:** network, mysql, review
- **Operational note:** Deliberately not UI-runnable and never scheduled; missing local coverage fails the apply run.

```powershell
npx tsx scripts/push-local-facts.mts --universe research-universe-50.json
```

### 124. Independent-universe and macro-regime validation

- **ID:** `macro-regime-validation`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Challenge AssetGrowth with odd/even CIK universes, sectors and macro regimes instead of relying on one full-sample IC.
- **Input:** research-universe-50.json, sector-neutral factor data, macro_points and SPY.
- **Output:** Independent universe, sector, final-holdout and macro-regime strategy evidence.
- **Destination:** Console/log research evidence only.
- **Requirements:** mysql, review
- **Operational note:** No model or protocol parameters are tuned by this runner.

```powershell
npx tsx scripts/macro-validation.mts
```

### 125. Sector-neutral portfolio evaluation

- **ID:** `sector-portfolio-evaluation`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Measure economic long/short performance of sector-neutral asset-growth quintiles at 63 and 126 sessions.
- **Input:** research-universe-50.json and sector-neutral factor dataset.
- **Output:** Directional strategy metrics and moving-block confidence intervals.
- **Destination:** Console/log research evidence only.
- **Requirements:** mysql, review
- **Operational note:** Statistical IC and economic portfolio outcomes are separate gates.

```powershell
npx tsx scripts/sector-portfolio-eval.mts
```

### 126. Sector volatility-target holdout evaluation

- **ID:** `sector-vol-target-evaluation`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Compare the frozen volatility scalar with untreated sector-neutral spreads across development, validation and final holdout.
- **Input:** research-universe-50.json and sector-neutral asset-growth data.
- **Output:** Baseline and volatility-target metrics with chronological holdout and confidence intervals.
- **Destination:** Console/log research evidence only.
- **Requirements:** mysql, review
- **Operational note:** A name-level scalar is not a guarantee of portfolio volatility or return alpha.

```powershell
npx tsx scripts/sector-vol-target-eval.mts
```

### 127. Frozen research protocol validation

- **ID:** `research-protocol-check`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Verify the option hypothesis battery and its freeze hash before using research output.
- **Input:** research/option-hypotheses-protocol.json and its SHA256 file.
- **Output:** Schema, uniqueness, window, source-grade and freeze-hash validation.
- **Destination:** Console/log only.
- **Requirements:** review
- **Operational note:** CRLF/LF differences must be resolved as byte-level facts, never by silently changing protocol parameters.

```powershell
npx tsx scripts/validate-research-protocol.mts
```

### 128. 13F top-300 universe rebuild

- **ID:** `13f-top300-universe`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Rebuild the expanded manager universe by recent full-book reported AUM when explicitly needed.
- **Input:** Recent SEC 13F-HR filers, original and amendment information tables, and the curated manager tiers.
- **Output:** worker/funds-13f-top300.json; institutional-only managers do not create position events.
- **Destination:** Local tracked universe candidate for review; not a daily job.
- **Requirements:** network, driveD, review
- **Operational note:** Long manual universe maintenance. Review the diff before committing or using it in 13f-refresh.

```powershell
npx tsx scripts/build-13f-top300.mts
```

### 129. Research coverage expansion

- **ID:** `coverage-expansion`
- **Mode:** blocked; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Expand research breadth without contaminating results with survivorship or orphan entities.
- **Input:** A reviewed universe plan, departed/delisted coverage and daily price freshness.
- **Output:** A future reviewed expansion pipeline; the legacy bootstrap helper is not a nightly command.
- **Destination:** Blocked pending universe design.
- **Requirements:** mysql, review
- **Operational note:** scripts/expand-coverage.mts remains a legacy curated bootstrap helper, not an acceptable substitute for the 300+ research universe gate.

```powershell
Not scheduled — design a 300+ point-in-time universe with departed/delisted names first
```

### 130. signals.note migration gate

- **ID:** `signals-note-migration`
- **Mode:** blocked; **enabled by default:** no
- **Cron:** none
- **Dependencies:** `mysql-backup-restore`
- **Purpose:** Apply the prepared VARCHAR(2000) signals.note change only after recovery is proven.
- **Input:** Successful MySQL backup/restore, prepared DDL and code compatibility review.
- **Output:** Local migration first; a later separate reviewed production migration.
- **Destination:** Blocked by mysql-backup-restore.
- **Requirements:** mysql, driveD, review
- **Operational note:** Never db:push --force and never drop tables.

```powershell
Manual reviewed DDL only after backup and restore evidence
```

### 131. Schwab OAuth browser authorization

- **ID:** `schwab-oauth-callback`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Run the one-shot local HTTPS callback only when a new authorization code is required.
- **Input:** Current-session Schwab client credentials, the local development certificate and an interactive browser.
- **Output:** Local token file and AAPL smoke quote; no credentials in logs or browser UI.
- **Destination:** Interactive terminal/browser flow, not scheduler-runnable.
- **Requirements:** network, review
- **Operational note:** The self-signed certificate is local development only; never disable certificate validation globally.

```powershell
npx tsx worker/schwab-callback.mts
```

### 132. Optional ORATS option lane

- **ID:** `options-orats-optional`
- **Mode:** blocked; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Keep the optional provider visible without silently enabling a paid or credentialed data path.
- **Input:** Separately configured ORATS access and an explicit research need.
- **Output:** Provider-specific snapshots only if manually activated later.
- **Destination:** Blocked; no scheduled collection.
- **Requirements:** network, driveD, review
- **Operational note:** Free Schwab, Cboe and DoltHub lanes remain independent; providers are never silently mixed.

```powershell
Not active — optional worker/options-orats.mts lane requires separately reviewed credentials
```

### 133. Legacy cloud ad-hoc job queue

- **ID:** `cloud-adhoc-jobs`
- **Mode:** blocked; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Keep legacy cloud bootstrap, harvest and other queue actions distinct from the home scheduler.
- **Input:** A separate owner decision and the existing cloud job queue.
- **Output:** Cloud-side work only; no new default direct-to-production collection is authorized by this registry.
- **Destination:** Blocked from home cron.
- **Requirements:** review
- **Operational note:** The cloud control plane cannot spawn home workers, and the home scheduler does not create legacy cloud jobs.

```powershell
No home cron — legacy /jobs actions require a separate deliberate review
```

### 134. MySQL backup and restore gate

- **ID:** `mysql-backup-restore`
- **Mode:** manual; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Protect the local DB before the signals.note migration or any storage move; the same SELECT-only tooling protects reviewed Expectations staging apply through direct or worker HTTP transport.
- **Input:** Local gate: DATABASE_URL plus SCRATCH_DATABASE_URL. Current production: PROD_INGEST_URL, WORKER_KEY and SCRATCH_DATABASE_URL. Optional direct production mode: PROD_DATABASE_URL.
- **Output:** External-root table JSON dumps, per-table hashes, row counts and passing restore-drill evidence.
- **Destination:** Manual only; backups outside Git with the last ten retained and pruning only through --prune.
- **Requirements:** mysql, driveD, review
- **Operational note:** Two modes: direct uses the DATABASE_URL command above and closes signals.note only after its own full scratch drill. Via-api is the current production channel: npx tsx scripts/prod-backup.mts --via-api --restore-target SCRATCH_DATABASE_URL, then apply-expectations-reviewed.mts --via-api --backup-id <id>. The server uses worker-key auth, gzip, a 64 MB decompressed guard and no DDL. Direct PROD_DATABASE_URL remains optional. Missing reviewed tables are a separate blocker; db/ddl/031_expectations_reviewed.sql is prepared but never auto-applied.

```powershell
npx tsx scripts/prod-backup.mts --full --source-env DATABASE_URL --restore-target SCRATCH_DATABASE_URL
```

### 135. Selective AAPL/SPY streaming

- **ID:** `schwab-selective-stream`
- **Mode:** blocked; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Add selective quote/trade streaming with heartbeat, lag and stale detection.
- **Input:** User Preference authorization, AAPL/SPY only and the official streamer contract.
- **Output:** Local JSONL stream captures and explicit connection state.
- **Destination:** Future local streaming lane only.
- **Requirements:** network, driveD, review
- **Operational note:** No full-universe streaming and no production sync. The current User Preference 401 must be resolved first.

```powershell
Not implemented — M5 only after REST/UI review
```

### 136. GDELT collector and backfill

- **ID:** `gdelt-frozen`
- **Mode:** frozen; **enabled by default:** no
- **Cron:** none
- **Dependencies:** none
- **Purpose:** Keep the moratorium visible in the operational registry so nobody accidentally restarts it.
- **Input:** None while frozen.
- **Output:** No requests and no new rows.
- **Destination:** None.
- **Requirements:** review
- **Operational note:** The legacy Windows task, if still present, must remain disabled. The scheduler offers no Run control for this entry.

```powershell
Frozen — no automated or manual GDELT requests
```

## 6. Daily review checklist

1. Open `/workers` → **Daily report**. Require an online scheduler, same-day Schwab capture for every expected ticker and zero failed checks. The report is operational evidence, separate from the LLM morning digest.
2. Rebuild the report on demand with `npx tsx scripts/build-daily-operations-report.mts`. It writes credential-free JSON and Markdown locally and updates an existing dist bundle without an application rebuild.
3. Open Activity for failed jobs; inspect the log rather than blindly rerunning the whole universe. Use the Schwab Feature Lab chain when raw chains, normalized data and features must be refreshed together.
4. Check `/market-data` coverage, manifest errors and duplicate OSI counts after the Schwab chain.
5. Check Analytics and Expectations freshness after report builders and the production UI rebuild.
6. Check Macro Ops artifact lineage: weekly FRED coverage, daily OFAC and QA, then scenarios, shock calibration, first-release event study and Macro Transmission Atlas. Do not require daily FRED collection merely to make the weekly schedule appear healthy.
7. Run dry-review jobs before any production transfer. Apply commands remain in the terminal and are never cron jobs.
8. Do not start both dev and production web servers. Do not start a second scheduler or re-enable legacy overlapping tasks.
