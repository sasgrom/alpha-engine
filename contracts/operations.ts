export type OperationMode = "scheduled" | "paused" | "manual" | "frozen" | "blocked";
export type OperationGroup = "live" | "sec" | "fundamentals" | "options" | "expectations" | "research" | "delivery" | "maintenance";
export type OperationRequirement = "network" | "server" | "gpu" | "mysql" | "driveD" | "review" | "windows";

export interface OperationJob {
  id: string;
  name: string;
  group: OperationGroup;
  mode: OperationMode;
  cron: string | null;
  defaultEnabled: boolean;
  dependsOn: string[];
  executable: "npx" | "npm" | null;
  args: string[];
  command: string;
  purpose: string;
  input: string;
  output: string;
  destination: string;
  requirements: OperationRequirement[];
  notes: string;
}

const job = (value: OperationJob): OperationJob => value;
/** A tsx script; `node` holds Node's own flags (a larger heap), which tsx passes on to Node. */
const npx = (script: string, args: string[] = [], node: string[] = []) => ({ executable: "npx" as const, args: ["tsx", ...node, script, ...args], command: `npx tsx ${[...node, script, ...args].join(" ")}` });
/** The fund books hold every fund's quarter in memory: 416 filers from 2013 need more than Node's default 4 GB heap (the first scheduled run, 2026-12-06, ran out). */
const LARGE_HEAP = ["--max-old-space-size=12288"];

export const OPERATION_JOBS: OperationJob[] = [
  job({
    id: "stocktwits-hourly", name: "Stocktwits hourly pulse", group: "live", mode: "scheduled", cron: "30 * * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/stocktwits.mts"), purpose: "Capture the latest public message window without disturbing EDGAR or the GPU.",
    input: "worker/universe.json; public 30-message stream per active ticker.", output: "Deterministic buzz and labeled-sentiment rows; optional local-LLM crowd rows (gemma4:12b since 2026-11-27, qwen3.5:9b before) when Ollama is available.",
    destination: "Rows go to the ingest route at INGEST_URL (the local server by default); no production push (off since 2026-11-13).", requirements: ["network", "server"], notes: "Reruns dedupe by newest message payload key. The GPU is never a hard dependency for deterministic rows. The crowd model is in the payload key, so gemma and qwen rows never mix.",
  }),
  job({
    id: "edgar-fetch-daily", name: "EDGAR filing cache refresh", group: "sec", mode: "scheduled", cron: "0 2 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/edgar-fetch.mts", ["--universe", "edgar-universe.json"]), purpose: "Incrementally cache new 10-K, 10-Q, 8-K and amendments before any LLM work.",
    input: "SEC submissions and filing documents; edgar-universe.json; existing per-CIK manifests.", output: "Raw filings and atomic manifests under the EDGAR cache on the large archive drive.",
    destination: "Local raw cache only; no production write.", requirements: ["network", "driveD"], notes: "Network-only. Existing manifests make reruns incremental. This is the parent of the paused tone lane.",
  }),
  job({
    id: "edgar-exhibits-daily", name: "Complete EX-99 expectations cache", group: "expectations", mode: "scheduled", cron: "20 2 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/edgar-exhibits.mts", ["--universe", "research-universe-50.json"]), purpose: "Preserve every substantive earnings exhibit, including the main release and supplements.",
    input: "SEC exhibit-bearing filings for the current 50-name expectations universe.", output: "Hash-linked EX-99 cache with completeness metadata.",
    destination: "Local expectations cache only.", requirements: ["network", "driveD"], notes: "Independent from the legacy tone exhibit selection; never reduces documents to the largest exhibit.",
  }),
  job({
    id: "facts-fetch-daily", name: "Companyfacts local snapshot", group: "fundamentals", mode: "scheduled", cron: "0 3 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/facts-fetch.mts", ["--universe", "research-universe-50.json"]), purpose: "Refresh SEC XBRL companyfacts into local MySQL with first-filed availability intact.",
    input: "SEC companyfacts JSON and research-universe-50.json.", output: "One complete, validated facts snapshot per CIK; raw JSON remains cached on D:.",
    destination: "Local MySQL through the local factsSnapshot ingest route; no production write.", requirements: ["network", "server", "mysql", "driveD"], notes: "Requires exactly one reachable local web server on port 3000 and INGEST_URL pointing to it.",
  }),
  job({
    id: "sp500-facts-daily", name: "S&P 500 incremental companyfacts", group: "sec", mode: "scheduled", cron: "30 23 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/facts-fetch.mts", ["--universe", "edgar-universe.json"]), purpose: "Collect relevant new SEC companyfacts for the deduplicated S&P 500 snapshot without redundant full downloads.",
    input: "Deduplicated edgar-universe.json, recent financial/XBRL forms and amendments, shared per-CIK raw cache and atomic manifests.", output: "Resumable per-CIK raw snapshots and manifest transitions with a staggered seven-day full reconciliation baseline.",
    destination: "Local MySQL and the D:-only raw cache; no production write and no research-universe expansion.", requirements: ["network", "server", "mysql", "driveD"], notes: "Independent from research-50: failures never block its dependency chain, and this job has no research-series/factors downstream.",
  }),
  job({
    id: "edgar-fetch-r1000", name: "EDGAR Russell 1000 filing cache", group: "sec", mode: "scheduled", cron: "40 2 * * *", defaultEnabled: true, dependsOn: ["edgar-fetch-daily"],
    ...npx("worker/edgar-fetch.mts", ["--universe", "research-universe-r1000-current.json", "--from", "2019-01-01", "--forms", "10-K,10-K/A,10-Q,10-Q/A,8-K,8-K/A", "--metadata-only"]), purpose: "Incrementally cache panel-era Russell 1000 and still-listed former-company submission metadata through the existing collector and shared SEC budget, without downloading document bodies.",
    input: "SEC submissions and filing metadata; research-universe-r1000-current.json; shared per-CIK manifests.", output: "Atomic manifests and preserved existing raw EDGAR cache; no alternate cache, primary-document or production write.",
    destination: "Local raw cache only.", requirements: ["network", "driveD"], notes: "Enabled since 2026-11-28 (phase 1 accepted). The r1000 scope starts 2019-01-01 and includes the six forms the addendum reads. --metadata-only preserves existing fetched flags and fallback names and downloads no primary or exhibit documents; the registry default is unchanged. Addendum inputs are submission metadata, not EX-99 contents; two item retries then todo and continue.",
  }),
  job({
    id: "calendar-addendum-r1000", name: "Russell 1000 release-calendar addendum", group: "sec", mode: "scheduled", cron: "50 2 * * *", defaultEnabled: true, dependsOn: ["edgar-fetch-r1000"],
    ...npx("scripts/build-calendar-addendum.mts", ["--sets", "r1000", "--out", "D:/research/alpha-engine/engine/events/addendum-r1000"]), purpose: "Add new Russell 1000 filings and quarters to a separate addendum without touching the pinned calendar or registry addendum.",
    input: "Pinned r1000 release calendar and the shared SEC cache.", output: "D:/research/alpha-engine/engine/events/addendum-r1000 with its own filings, quarters and manifest.",
    destination: "Local D: addendum only; no pinned-file or production write.", requirements: ["driveD"], notes: "Enabled since 2026-11-28 (phase 1 accepted). The registry --sets default remains 50,rest,six and its output path is unchanged.",
  }),
  job({
    id: "facts-fetch-r1000", name: "Russell 1000 incremental companyfacts", group: "fundamentals", mode: "scheduled", cron: "50 23 * * *", defaultEnabled: true, dependsOn: ["sp500-facts-daily"],
    ...npx("worker/facts-fetch.mts", ["--universe", "research-universe-r1000-current.json"]), purpose: "Collect relevant new SEC companyfacts for current Russell 1000 and still-listed former companies through the existing incremental collector.",
    input: "research-universe-r1000-current.json, recent financial/XBRL forms and amendments, shared per-CIK raw cache and manifests.", output: "Resumable raw snapshots and local factsSnapshot ingests with first-filed availability preserved.",
    destination: "Local MySQL and the existing D: raw cache; no production or research-database write.", requirements: ["network", "server", "mysql", "driveD"], notes: "Enabled since 2026-11-28 (phase 1 accepted). Existing registry collection stays unchanged; two item attempts then todo and continue.",
  }),
  job({
    id: "research-series", name: "Canonical research series", group: "fundamentals", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["facts-fetch-daily"],
    ...npx("scripts/build-research-series.mts", ["--universe", "research-universe-50.json"]), purpose: "Convert current local facts into canonical vintage-aware series points.",
    input: "Local facts snapshots written by facts-fetch-daily.", output: "Atomically replaced series_points per CIK.",
    destination: "Local MySQL.", requirements: ["mysql"], notes: "Dependency-triggered after a successful facts refresh; no SEC request and no arbitrary delay guess.",
  }),
  job({
    // after each weekday close (the session counts as complete at 16:00 Pacific; the S&P 500 lane runs first, at 16:10),
    // and at 04:00 as a catch-up: a capture of the same UTC date resumes, so the morning run only completes what the
    // evening run missed. Tuesday to Saturday only (since 2026-12-08): on Sunday and Monday mornings no evening run shares
    // the UTC date, so the catch-up fetched everything again, a copy valued again by the vendor that nothing reads
    id: "schwab-fetch-daily", name: "Schwab REST daily snapshot", group: "options", mode: "scheduled", cron: "45 16 * * 1-5; 0 4 * * 2-6", defaultEnabled: true, dependsOn: [],
    ...npx("worker/schwab-fetch.mts", ["--universe", "research-universe-50.json"]), purpose: "Capture chains, quotes, daily price history and instruments with hashes and availability timestamps.",
    input: "Schwab Market Data Production; local token file; research-universe-50.json.", output: "D:-only raw snapshots and a resumable manifest; User Preference status is recorded separately for streaming setup.",
    destination: "Local D: archive only; raw chains never leave home. The production push of daily OHLCV is off since 2026-11-13 (OPERATIONAL_PUSH unset).", requirements: ["network", "driveD"], notes: "Same-day complete tickers resume without redownloading. The operational push lane is off (owner, 2026-11-13); only the owner can turn it on. No raw option chains, accounts or orders leave home. User Preference 401 does not invalidate REST data.",
  }),
  job({
    id: "schwab-snapshot", name: "Schwab normalized UI snapshot", group: "options", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["schwab-fetch-daily"],
    ...npx("worker/build-schwab-market-data.mts"), purpose: "Normalize the latest valid chain per ticker and expose credential-free static data to /market-data.",
    input: "Latest Schwab manifest entries and raw chains.", output: "public/reports/schwab-market-data.json with OSI IDs, DTE and QA, plus a local hash-verified gzip artifact under worker/.runs/precomputed-page-data.",
    destination: "Local normalized snapshot (schwab-market-data.json) and gzip; no production push (off since 2026-11-13).", requirements: ["review"], notes: "Hash mismatches, truncated chains and provider failures remain visible. Only the normalized report enters the automatic operational lane; no factor promotion. The existing writer also produces local gzip after the public and bundled JSON writes, independent of the later push outcome.",
  }),
  job({
    id: "schwab-feature-lab", name: "Schwab Feature Lab materialization", group: "options", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["schwab-snapshot"],
    ...npx("worker/schwab-features.mts"), purpose: "Materialize small provider-specific ATM IV, expected-move, DTE, skew, put/call, turnover, spread and RV20 feature snapshots.",
    input: "Latest normalized Schwab snapshot, raw daily price history and manifest.", output: "public/reports/schwab-features.json and an updated production copy with source-snapshot lineage.",
    destination: "Local Feature Lab UI only; no production factor promotion.", requirements: ["review"], notes: "0DTE expected move and RV20 remain null when their inputs are insufficient. Skew and IV−RV20 are descriptive, not directional signals.",
  }),
  job({
    id: "schwab-context-hourly", name: "Schwab market context pack", group: "options", mode: "scheduled", cron: "10 * * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/schwab-context.mts"), purpose: "Refresh market hours, S&P/Nasdaq/Dow movers, instrument profiles and AAPL/SPY five-minute bars separately from option chains.",
    input: "Schwab Market Data Production, existing instrument files and the local token.", output: "schwab-context.json with sessions, movers, primitive fundamental fields, intraday VWAP/opening range and per-endpoint provenance.",
    destination: "Local schwab-context.json only; no production push (off since 2026-11-13); no accounts, orders or full-universe streaming.", requirements: ["network", "driveD"], notes: "Hourly context is independent of daily option features. Missing endpoints remain visible; push failure marks the job error after one retry. No GPU is used.",
  }),
  job({
    // after each weekday close, so the day's closes, the desk and the price pages are ready the same evening (about 16:45),
    // and at 04:30 as a catch-up for anything the evening run missed (same UTC date: completed tickers resume); Tuesday to
    // Saturday only since 2026-12-08, as schwab-fetch-daily
    id: "schwab-fetch-sp500", name: "Schwab REST daily snapshot · S&P 500 and funds", group: "options", mode: "scheduled", cron: "10 16 * * 1-5; 30 4 * * 2-6", defaultEnabled: true, dependsOn: [],
    ...npx("worker/schwab-fetch.mts", ["--price-series", "--exclude", "research-universe-50.json", "--skip-preferences", "--root", "D:/research/alpha-engine/schwab-sp500"]),
    purpose: "Capture chains, quotes, daily price history and instruments for every S&P 500 company outside the research 50 (both listings of dual-class companies), SPY and the eleven sector funds.",
    input: "Schwab Market Data Production; local token file; edgar-universe.json minus research-universe-50.json, plus the funds.", output: "D:-only raw snapshots under schwab-sp500 with their own resumable manifest.",
    destination: "Local only: no operational push, no normalized UI snapshot and no production write.", requirements: ["network", "driveD"], notes: "About 465 tickers in roughly 30 minutes, paced below the provider's limit of 120 requests a minute; the access token is renewed during the run. The research-50 lane, its UI snapshot and its production push are unchanged.",
  }),
  job({
    // after BOTH fetches, as schwab-daily-bars: the research 50 are only in the schwab archive (16:45)
    id: "option-features-sp500", name: "Option features · evening chains", group: "options", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["schwab-fetch-sp500", "schwab-fetch-daily"],
    ...npx("scripts/build-option-features-sp500.mts"), purpose: "Read every company's latest evening chain (the three Schwab archives: S&P 500, research, Russell 1000) into the per-expiry-window figures of the desk: at-the-money volatility, expected move, skew and put/call open interest, so every company page has its Options card, the options cone and the implied move of the next report.",
    input: "The schwab-sp500, schwab and schwab-r1000 chain archives on D: through their manifests (each ticker's newest complete capture made from 16:00 Eastern on whose quotes are of that same day, its file hash checked) and each archive's daily price history for the 20-day realized volatility.", output: "worker/.runs/desk-company/option-features-sp500.json, read by the desk snapshot for every company.",
    destination: "Local file only; no production write.", requirements: ["driveD"], notes: "Added 2026-12-05; both archives and evening captures only since 2026-12-07; the Russell archive since 2026-12-08 (its fetch at 16:35 is queued before the research fetch at 16:45, so the queue runs it first). The fetch's morning and weekend runs write chains with the last close's quotes valued again by the vendor (another price, fewer days): on a Monday morning the at-the-money volatility 8 to 30 days out read 3.4 points off at the median of 171 companies. Such a capture is not read, so the desk keeps the last evening's figures until the next evening. Runs after both fetches, so the evening's desk snapshot reads the same evening's chains. A capture more than four days behind the archives' newest is left out; contracts that expired before the capture form no bucket; the at-the-money volatility is read only from a quote with a bid, a spread no wider than its mid and a strike within 5% of the price. Stops without writing when fewer than half the tickers give features.",
  }),
  job({
    // after BOTH archives are fetched: the 50 research companies are only in the schwab archive (16:45), the others in
    // schwab-sp500 (16:10); after the S&P fetch alone, the 50 stayed a session behind on the desk (2026-11-12)
    id: "schwab-daily-bars", name: "Schwab daily bars into local prices", group: "options", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["schwab-fetch-sp500", "schwab-fetch-daily"],
    ...npx("worker/schwab-daily-bars.mts"), purpose: "Store every completed official daily candle of the three Schwab archives (research 50, S&P 500, Russell 1000) in local prices, so a day one run misses is filled by the next.",
    input: "pricehistory files of the schwab, schwab-sp500 and schwab-r1000 archives (about one month each).", output: "Local prices rows (source schwab after each series' last Stooq bar, schwab-hist on dates the Stooq history covers) and worker/.runs/local-generated/schwab-daily-bars.json with inserts, conflicts and holes against SPY's sessions.",
    destination: "Local MySQL only; no production push (off since 2026-11-13).", requirements: ["mysql", "driveD"], notes: "The app lets Schwab win on its dates, so raw Schwab bars never enter dates of the dividend-adjusted Stooq history (they are kept as schwab-hist). A stored close is never changed one by one: a different close is a conflict and marks the job error. One window is the exception: the newest five Schwab candles of a series are finalised by a later Schwab fetch (an evening fetch can still carry a provisional close and volume) when the close moved by at most 0.5% and no older close moved; each such correction is listed in the report. A split is the other exception: when Schwab re-bases a series' whole history by one factor, the stored history before the new basis is re-based in every source, the event goes to worker/.runs/price-adjustments.jsonl, and the run goes on. A conflict confirmed by a second source is settled by hand with --accept-close TICKER:YYYY-MM-DD:CLOSE (repeatable; first use 2026-11-30 for INTC and MU 2026-11-27, whose after-hours closes had been stored), e.g. npx tsx worker/schwab-daily-bars.mts --accept-close INTC:2026-11-27:57.4 --dry-run. A special distribution Schwab takes off the history is recognised when its quote declares the amount; when the quote names only the regular dividend of the same ex-date, a reviewer confirms the special one from a second source and lists it in worker/accepted-distributions.json, which every run reads (first entry RLI $3.00 ex 2026-11-30, confirmed by Yahoo's dividends; without it the run failed with 20 conflicts). Since 2026-11-30 the run also stores the Russell 1000 companies outside the S&P 500 (schwab-r1000 archive, schwabDailyBarSeries()).",
  }),
  job({
    id: "split-calendar", name: "Upcoming stock splits (Yahoo calendar)", group: "research", mode: "scheduled", cron: "15 6 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/split-calendar.mts"), purpose: "The daily split watch: the US stock splits Yahoo's split calendar lists for the next 60 days, with the companies of our price series flagged (owner's go, 2026-11-13).",
    input: "Yahoo's split calendar (one session cookie and crumb, at most eight requests two seconds apart) and the price-series list.", output: "D:\\research\\alpha-engine\\prices\\split-calendar\\<date>.json and latest.json.",
    destination: "Local D: only; no production write.", requirements: ["network", "driveD"], notes: "First run 2026-11-13: SNDK 8-for-1 on 2026-11-20. The daily bars job re-bases a series when Schwab re-bases its history; this calendar says which splits to expect. A failed fetch fails the job, so it shows on the desk's operations banner.",
  }),
  job({
    id: "schwab-fetch-r1000", name: "Schwab Russell 1000 daily prices", group: "options", mode: "scheduled", cron: "35 16 * * 1-5", defaultEnabled: true, dependsOn: [],
    ...npx("worker/schwab-fetch.mts", ["--price-series", "--universe", "research-universe-r1000-current.json", "--skip-market-series", "--skip-preferences", "--root", "D:/research/alpha-engine/schwab-r1000"]),
    purpose: "Capture chains, quotes, daily price history and instruments for the current Russell 1000 and still-listed former companies in a separate archive.",
    input: "Schwab Market Data Production; research-universe-r1000-current.json; local token file.", output: "D:/research/alpha-engine/schwab-r1000 with atomic per-ticker checkpoints and resume evidence.",
    destination: "Local D: market-data archive only; no orders, accounts, production or existing archive write.", requirements: ["network", "driveD"], notes: "Weekdays at 16:35, after the S&P fetch (16:10) and before the research-50 fetch (16:45): the scheduler runs one job at a time in queue order, so schwab-daily-bars, which follows the other two, stores the Russell session's bars the same evening. (At 17:10, until 2026-12-01, it ran after them and the Russell bars reached the desk a session late.) Not a dependency of schwab-daily-bars on purpose: a failed Russell fetch must not stop the S&P bars. 1,000 ms spacing; two item retries, then todo and continue.",
  }),
  job({
    id: "yahoo-actions-r1000-weekly", name: "Yahoo Russell 1000 corporate actions", group: "research", mode: "scheduled", cron: "0 6 * * 0", defaultEnabled: true, dependsOn: [],
    ...npx("worker/yahoo-r1000-actions.mts"), purpose: "Refresh dividends and split events for the current Russell 1000 and still-listed former companies into a new dated archive with per-ticker resume checkpoints.",
    input: "Yahoo chart events only; research-universe-r1000-current.json.", output: "D:/research/alpha-engine/prices/yahoo/r1000-actions-<stamp>, manifest.json and todo.jsonl.",
    destination: "Local D: only; no prices for the app and no production write.", requirements: ["network", "driveD"], notes: "Generic client, 1.5 s spacing and at most two retries per ticker before todo. Enabled since 2026-11-28 (phase 2 accepted).",
  }),
  job({
    id: "yahoo-sector-profiles", name: "Yahoo sector profiles · S&P 500 and Russell 1000", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("worker/yahoo-sector-profiles.mts"), purpose: "Fetch Yahoo's profile sector and industry for the S&P 500 snapshot and the Russell 1000 companies outside it, the second source of the Russell sectors.",
    input: "Yahoo quoteSummary assetProfile; api/services/gics-snapshot.ts; research-universe-r1000-current.json.", output: "D:/research/alpha-engine/sectors/yahoo-profiles/<stamp>: one raw answer per ticker with its hash, manifest.json and todo.jsonl.",
    destination: "Local D: only; no database or production write.", requirements: ["network", "driveD"], notes: "About 1,220 tickers, 1 s apart, two retries, then todo and continue (20 minutes). Run when the Russell universe changes (June reconstitution, quarterly additions), then russell-sectors. An existing folder resumes without asking again. First run 2026-11-30 (Kimi, K42): 1,216 of 1,218; FISV and NIQ have no Yahoo profile.",
  }),
  job({
    id: "sp400-gics-list", name: "S&P 400 GICS list (Wikipedia)", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("worker/sp400-gics-list.mts"), purpose: "Save Wikipedia's list of S&P MidCap 400 members with their GICS sector and sub-industry, the first source of the Russell sectors (most Russell 1000 companies outside the S&P 500 are members).",
    input: "https://en.wikipedia.org/wiki/List_of_S%26P_400_companies (one request, generic client name).", output: "D:/research/alpha-engine/sectors/sp400-wikipedia/<stamp>: page.html and manifest.json (hash, rows, sector counts).",
    destination: "Local D: only; no database or production write.", requirements: ["network", "driveD"], notes: "Fails, keeping the page for diagnosis, when the constituents table is missing or does not hold about 400 rows. The same kind of source as the S&P 500 GICS snapshot. Run with yahoo-sector-profiles, then russell-sectors.",
  }),
  job({
    id: "russell-sectors", name: "Russell 1000 sectors for the desk", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: ["yahoo-sector-profiles", "sp400-gics-list"],
    ...npx("scripts/build-russell-sectors.mts", ["--publish"]), purpose: "Give each Russell 1000 company outside the S&P 500 a GICS sector: from the S&P 400 list where it is a member, otherwise Yahoo's sector mapped to GICS with three industry rules; check the mapping wherever GICS is known.",
    input: "The newest complete yahoo-profiles and sp400-wikipedia folders; research-universe-r1000-current.json; the S&P 500 GICS snapshot; the Russell panel's SIC-mapped sectors (for comparison).", output: "D:/research/alpha-engine/sectors/russell-sectors/<stamp> (sectors.json, validation.json, review.md, manifest.json) and, when every gate passes, the pointer current.json that the desk snapshot reads.",
    destination: "Local D: only; the desk snapshot's `others` carry the sector and its source.", requirements: ["driveD", "review"], notes: "Gates: raw hashes, list size, at most 1% of companies without a sector, Yahoo's mapping at least 94% right on the S&P 500 and 88% on the Russell companies in the S&P 400 list, every industry rule confirmed and never contradicted. First publication 2026-12-01: 336 from the S&P 400 list, 366 from Yahoo, NIQ keeps the SIC-mapped sector; Yahoo 96.8% on the S&P 500 and 92.0% on the Russell S&P 400 members, the SIC map 80.3% on the same companies. A broken pointer stops the desk snapshot; no pointer means SIC-mapped sectors.",
  }),
  job({
    id: "split-calendar-r1000", name: "Upcoming splits · Russell 1000", group: "research", mode: "scheduled", cron: "20 6 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/split-calendar.mts", ["--universe", "research-universe-r1000-current.json", "--out", "D:/research/alpha-engine/prices/split-calendar-r1000"]),
    purpose: "Flag upcoming splits for the Russell 1000 universe in a separate calendar without changing the registry calendar.",
    input: "Yahoo split calendar and the price-series universe including research-universe-r1000-current.json.", output: "D:/research/alpha-engine/prices/split-calendar-r1000/<date>.json and latest.json.",
    destination: "Local D: only; no production write or registry-calendar replacement.", requirements: ["network", "driveD"], notes: "Enabled since 2026-11-28 (phase 2 accepted). Same polite request spacing and failure rules as the registry watch.",
  }),
  job({
    id: "r1000-panel-weekly", name: "Russell 1000 corrected panel", group: "research", mode: "scheduled", cron: "30 6 * * 0", defaultEnabled: true, dependsOn: ["r1000-universe-weekly", "yahoo-actions-r1000-weekly"],
    ...npx("scripts/build-r1000-current-panel.mts", ["--root", "D:/research/alpha-engine/schwab-r1000", "--refresh-registry-actions"]), purpose: "Build a new-stamp Russell 1000 panel with corrected K31.5 rules and current fable1/S&P extensions; advance current.json only after all six gates, chain, common-equity, complete extensions, current-member coverage and the daily raw-price-basis audit pass.",
    input: "Accepted K31.5 builder/exclusions, current Schwab history merged with prior same-provider bars and completed SPY sessions, prior accepted instrument identities, current and registry Yahoo actions, daily unadjusted Yahoo evidence for every Schwab-Yahoo line, fable1/S&P history, dated common-equity classifications and hash-linked listing/OTC-cutoff reviews.", output: "A new r1000-panel stamp and current.json only on success; the previous pointer survives failure. The registry actions refresh is a separate dated D: archive.",
    destination: "Local D: only; no production, scheduler or research-database write.", requirements: ["driveD"], notes: "Enabled since 2026-11-28 (K35.1 accepted). Stamps are never overwritten and retention is the owner's.",
  }),
  job({
    id: "std-prices-r1000-weekly", name: "Prices as traded of the companies outside the S&P price standard (rule j2)", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["r1000-panel-weekly"],
    ...npx("../alpha-engine-lab/src/prices/std-r1000-refresh.mts"), purpose: "Rebuild the daily prices as traded of every desk registry company that the S&P price standard p1 holds no file of, from Yahoo's daily chart checked session by session against the new Russell 1000 panel, and move the pointer after the gates.",
    input: "The newest Yahoo Russell 1000 chart archive holding each ticker (prices/yahoo/r1000-actions-<stamp>), the current Russell 1000 panel, the desk's checked action files (worker/.runs/desk-company-r1000/actions), the desk snapshot's company list and the file list of p1.", output: "D:/research/alpha-engine/prices/std-r1000/<stamp>/daily/<cik>.csv (p1's columns), manifest.json and todo.jsonl; the pointer prices/std-r1000/current.json only after the gates pass.",
    destination: "Local D: only, read by the Company Outlook (lab rule j2); no production write and no database write.", requirements: ["driveD"], notes: "Owner, 2026-12-08: every company we hold, the index lists only filters (lab rule u1). The rule was written before its code: lab docs/outlook-prices-j2-2026-12-08.md. A company whose two sources disagree on more than five sessions, or that no session prices in both, gets no file and a to-do line with the reason; a single session they disagree on is left unpriced. Gates: every listed company has a file or a to-do line, three known cases, positive closes, increasing sessions, the last close within 0.5% of the panel, and no closed session moved against the previous build where Yahoo's events did not change; a failed gate leaves the pointer where it was and ends the job in error. Refuses an uncommitted lab src/prices.",
  }),
  job({
    id: "desk-snapshot", name: "Desk market snapshot", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["schwab-daily-bars"],
    ...npx("scripts/build-desk-snapshot.mts"), purpose: "Rebuild the one precomputed file behind the desk view (market map, screener, earnings, research tools) once the day's closes are stored.",
    input: "Local companies, daily closes (Stooq history, Schwab bars after it), earnings events, short interest, Form 4 rows, the Schwab fundamentals and latest quotes of both archives on D:, every company's option features from its latest evening chain (option-features-sp500), and each company's newest Yahoo estimates look-up of the last four days (consensus, last surprise, announced report date and session).", output: "public/reports/desk-snapshot.json and its dist copy: one row per index company with returns, range, fundamentals, earnings dates, analysts' consensus, option features, plus breadth, sectors and the registry check.",
    destination: "Local static UI artifact read by desk.snapshot; no production write and no push lane.", requirements: ["mysql", "driveD"], notes: "Stops without writing when a Schwab archive root is missing, so the previous snapshot stays in place. Option-derived fields reach only the owner and NDA reviewers. Reports registry rows that disagree with the GICS snapshot.",
  }),
  job({
    id: "earnings-moves", name: "Earnings moves against the priced move", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["desk-snapshot"],
    ...npx("scripts/build-earnings-moves.mts"), purpose: "Set each earnings release's first reaction against the move the options priced on its eve (the at-the-money straddle to the first expiry after the reaction), and price the coming reports from the latest evening chain.",
    input: "The release calendar in the desk company files (S&P and Russell folders), the Schwab option chains of the three archives on D: (S&P 500 since 2026-11-11, the research companies since 2026-10-31, the Russell 1000 since 2026-11-28), the local daily closes and sessions, and the desk snapshot's next report dates (every company).", output: "worker/.runs/desk-company/earnings-moves.json (every measured report, each company's summary, the coming reports' priced moves) and earnings-moves/<cik>.json per company.",
    destination: "Local files read by desk.earningsMoves and desk.companyEarningsMoves (owner and NDA reviewers only); no production write.", requirements: ["mysql", "driveD"], notes: "Added 2026-12-04. The history starts with the chain archives, so it grows one season at a time. The price under the straddle comes from put-call parity, because an evening chain carries the after-hours price. A release without a chain captured at its eve's close, or without an expiry within ten days of the reaction, is left out.",
  }),
  job({
    id: "earnings-history", name: "Earnings history and seasons by sector", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["desk-snapshot"],
    ...npx("scripts/build-earnings-history.mts"), purpose: "Measure every earnings release of the S&P 500 and the other Russell 1000 companies since December 2021: its first reaction, the market over the same closes, and the move to the eve of the next report; sum up each company's record and each season by sector.",
    input: "The release calendar in the desk company files (S&P and Russell, with the SEC's acceptance times), the local daily closes (Stooq history, Schwab after) and SPY, the desk snapshot's sectors and latest report sessions (Yahoo's time joined to the filing's), and on D: the EPS each release printed (figures standard f1), the saved Yahoo look-ups and the stored Alpha Vantage earnings histories.", output: "worker/.runs/desk-company/earnings-history/<cik>.json per company and earnings-seasons.json.",
    destination: "Local files read by desk.companyEarningsHistory and desk.earningsSeasons (every signed-in user; each report's consensus only for the owner and NDA-accepted reviewers); no production write.", requirements: ["mysql", "driveD"], notes: "Added 2026-12-05. The release is timed by the SEC's acceptance time (before the open, after the close); the latest report also by Yahoo's time when it is not later. A release filed during the session spans the two sessions around the report day. Each report's consensus (since 2026-12-05) follows the rule consensus_pair: Yahoo, then Alpha Vantage, on a figure the release printed, else one source's own pair. The build stops without writing when its latest reactions disagree with the snapshot's for more than 1% of the companies (at least 5), or when the f1 pointer, the Yahoo look-ups or the Alpha Vantage manifest is missing.",
  }),
  job({
    id: "option-history", name: "Implied volatility history and rank", group: "options", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["desk-snapshot"],
    ...npx("scripts/build-option-history.mts"), purpose: "Carry the option standard's implied-volatility readings past its last session with the same reading of each evening's Schwab chains, for every company we hold with listed options (the Russell companies outside the S&P 500 from their archive's first evening, 2026-11-28, without the standard's history): 30-, 60- and 91-day at-the-money implied volatility, 25-delta skew, 21-session realized volatility, and where today's 30-day reading stands in its year.",
    input: "The final option standard in alpha_research (std_option_builds, std_option_daily; read only), the chain archives schwab, schwab-sp500 and schwab-r1000 on D: through their manifests, the local daily closes and SPY's sessions, and the desk snapshot's companies (both lists).", output: "worker/.runs/desk-company/option-history/<cik>.json per company and option-market.json; each chain's reading cached in D:/research/alpha-engine/option-desk/readings.r4.jsonl.",
    destination: "Local files read by desk.companyOptionHistory and desk.optionMarket (the owner and NDA reviewers); no production write.", requirements: ["mysql", "driveD"], notes: "Added 2026-12-05. A session is read only from its own evening capture (made from 16:00 Eastern on that day, the file still matching the manifest's hash; since 2026-12-07): a later fetch of the same quotes is valued again by the vendor at another price and fewer days, so a session whose evening run was missed has no reading. Adjusted contracts (after mergers and spin-offs) are left out, a contract's implied volatility counts only with a two-sided quote, and the 25-delta skew is read only from quotes that pin the volatility within two points (half the spread over the vega; reading r4, 2026-12-06), so a company whose closing quotes are too wide has no skew that evening; a reading whose put-call parity price is more than 20% from the session's close is refused. The rank needs 100 readings in the year. The build stops without writing when fewer than half the companies have a reading on the latest session.",
  }),
  job({
    // every five minutes from 06:40 through 13:20 Pacific on weekdays; the 06:30-13:00 regular session and tail are unchanged (K21)
    id: "schwab-intraday", name: "Schwab live prices every 5 minutes", group: "options", mode: "scheduled", cron: "40,45,50,55 6 * * 1-5; */5 7-12 * * 1-5; 0,5,10,15,20 13 * * 1-5", defaultEnabled: true, dependsOn: [],
    ...npx("worker/schwab-intraday.mts"), purpose: "Current prices of every daily price series (S&P 500 with both listings of dual-class companies, the research companies, SPY, the sector funds and, since 2026-11-30, the Russell 1000 companies outside the S&P 500: 1,218 symbols in 7 requests) every five minutes of a trading session, so the desk shows live prices and approximate five-minute paths; each run also keeps the Schwab access token fresh.",
    input: "Schwab Market Data Production: market hours and batched quotes (about three requests); the local token file; the price-series universe.", output: "D:\\research\\alpha-engine\\schwab-intraday: <session>\\<HHMM>.json (compact quotes), .raw.json only at 00/20/40 past the hour, <session>\\bars.json (five-minute bars), live.json, manifest.jsonl.",
    destination: "Local only: no production push and no write to the daily price history.", requirements: ["network", "driveD"], notes: "A holiday or a time outside the regular session ends the run without a snapshot. Bars come from consecutive snapshots: open and close are snapshot prices, high and low the day's running extremes when set inside the interval (else the interval's end prices), volume the change in the day's volume. Highs and lows are approximate. Raw responses remain only at the 20-minute marks; compact snapshots are kept every five minutes. Sessions accumulate on D: and are never pruned; the desk reads at most five. If another job holds the single execution lane, each intraday job is pending at most once and missed slots advance instead of piling up; a late snapshot keeps its true capturedAt. The refresh token itself still expires seven days after the last browser authorization.",
  }),
  job({
    id: "desk-snapshot-live", name: "Desk snapshot with live prices", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["schwab-intraday"],
    ...npx("scripts/build-desk-snapshot.mts"), purpose: "Rebuild the desk snapshot after each live-price snapshot, with the session's current prices as provisional closes and the time they are as of; also rebuild the shared intraday market summary from the latest session bars.",
    input: "Everything desk-snapshot reads, plus D:\\research\\alpha-engine\\schwab-intraday\\live.json and the latest session's bars.json and compact snapshots.", output: "public/reports/desk-snapshot.json and desk-intraday-market.json with their dist copies, marked with the prices' as-of time and the last session.",
    destination: "Local static UI artifacts read by desk.snapshot and desk.intradayMarket; no production write.", requirements: ["mysql", "driveD"], notes: "Live prices count only for a session newer than the stored closes: once the evening run stores the session's official closes, desk-snapshot replaces the provisional ones. The market summary is still rebuilt from the latest session bars, so closed-market views retain the named last session. Nothing enters the daily price history.",
  }),
  job({
    id: "prediction-markets-daily", name: "Prediction-market expectations daily", group: "research", mode: "scheduled", cron: "15 16 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/prediction-markets-daily.mts", ["--scheduled-style"]), purpose: "Capture public Fed, CPI and recession probabilities and every mapped company KPI contract, with settlement histories and point-in-time daily expectations.",
    input: "The reviewed series/company mapping on D:, the local company registry and keyless public market-data endpoints.", output: "D:/research/alpha-engine/predmarkets/daily/<date> venue JSONL, per-run manifests, mapping.json, daily-state.jsonl and the local prediction-markets.json desk artifact.",
    destination: "Local D: archive and local UI artifact only; no production writes or automatic reportFile push.", requirements: ["network", "mysql", "driveD"], notes: "Runs alone after the initial lab history run. One process lock, at least 250 ms between public requests, at most two retries, and an immediate stop if a key is required. Reruns append only changed quotes and never rewrite settled history. Political, sports, entertainment and earnings-call wording markets stay off. The mapping's accepted and rejected series are part of the delivery review.",
  }),
  job({
    id: "std-prices-refresh", name: "Standard prices weekly gated refresh", group: "research", mode: "scheduled", cron: "0 2 * * 0", defaultEnabled: true, dependsOn: [],
    ...npx("../alpha-engine-lab/src/prices/std-prices-refresh.mts"), purpose: "Rebuild standard prices weekly from the complete current app registry, corporate actions and vendor history, then replace the loaded build only after gates, regression and staged read-back pass.",
    input: "Local Schwab histories including RIVN and ENLT, Yahoo corporate actions, Tiingo, options/SEC split evidence, the previous loaded standard-price build and the lab's reviewed build logic.", output: "One dated D: refresh folder per run, a regression report, staged read-back evidence, an atomic research-table swap and worker/.runs/local-generated/std-prices-refresh.json.",
    destination: "Local D: artifacts and alpha_research only; no production write and no alpha_engine production mutation.", requirements: ["network", "driveD"], notes: "Runs about 70 minutes. A failed step stops the chain with an honest error and no swap. Old run folders and the previous loaded build are preserved until the staged swap; no data is pruned. RIVN and ENLT receive a one-time 20-year Schwab backfill before export. The loader stages std_*_next, checks 2,000 rows, then swaps atomically; a failed read-back leaves the old tables in place. The orchestrator also refuses to start when any lab file it runs has uncommitted changes.",
  }),
  job({
    id: "finra-short-interest", name: "FINRA short interest", group: "research", mode: "scheduled", cron: "25 6 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/finra-short-interest.mts"), purpose: "Fetch FINRA's twice-monthly short interest files the archive lacks and write the desk's per-company history for every registry company.",
    input: "FINRA's public settlement files (the 15th and the last business day of a month, published about seven business days later), the archive and its manifest on D:, the company registry, the desk's statements files (share counts) and actions files (splits, from the standard prices).", output: "Raw files unchanged under D:/research/alpha-engine/shortint/finra/raw with manifest hashes, and worker/.runs/desk-short-interest.json (the newest 24 settlements, share of shares split-corrected), read also by the Ownership page (desk.shortInterestMarket).",
    destination: "Local D: archive and a local file read by company.shortInterest and the desk snapshot; no production write and no database write.", requirements: ["network", "mysql", "driveD"], notes: "The owner's go of 2026-11-24. Daily, because the publication day is not fixed: a settlement that is not out yet answers 403 or 404 and is asked again the next day (at most a few requests a day, one a second). A stored file is never fetched again or rewritten; each file read is checked against its manifest hash. A missing archive folder stops the run and creates nothing.",
  }),
  job({
    id: "finra-short-interest-r1000", name: "FINRA short interest · Russell 1000", group: "research", mode: "scheduled", cron: "25 6 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/finra-short-interest.mts", ["--universe", "research-universe-r1000-current.json", "--out", "worker/.runs/r1000-short-interest.json"]),
    purpose: "Keep the current Russell 1000 and former-listed tickers in a separate FINRA short-interest history without changing the registry file or loaded standards.",
    input: "The existing FINRA settlement archive, research-universe-r1000-current.json and optional new settlements.", output: "worker/.runs/r1000-short-interest.json with the newest 24 settlements and every common class.",
    destination: "Local D: archive and local r1000 file only; no production, standard-table or registry-file write.", requirements: ["network", "driveD"], notes: "Enabled since 2026-11-28 (phase 3 accepted). Existing archive and registry collector behavior remain unchanged; missing settlements are not invented.",
  }),
  job({
    id: "finra-short-volume", name: "FINRA daily short-sale volume", group: "research", mode: "scheduled", cron: "10 17 * * 1-5", defaultEnabled: true, dependsOn: [],
    ...npx("worker/finra-short-volume.mts"), purpose: "Fetch FINRA's daily short-sale volume files (Regulation SHO, consolidated) the archive lacks, so the company outlooks' short-selling share reads to the last session.",
    input: "FINRA's public daily file of each session (shares sold short and total shares per symbol, published about 6 p.m. Eastern) and the archive on D: (2018-08-01 on).", output: "Raw files unchanged under D:/research/alpha-engine/shortvol/finra/raw, listed with SHA-256, bytes and rows in manifest-daily.json; read by the lab's outlook build (short_series).",
    destination: "Local D: archive only; no production write and no database write.", requirements: ["network", "driveD"], notes: "Added 2026-12-05: the lab's one-off fetch of 2026-11-16 ended with 2026-11-10, so the outlooks' 60-session short share was running out. Asks for every weekday of the last 40 days the archive lacks, one request a second; a 403 or 404 is a session not out yet or a holiday and is asked again on a later run. A file is stored only when its header, every row's date and its trailer count check out, and never fetched again or rewritten. A date that fails twice otherwise is listed and skipped (the run ends with an error and the next run asks again). A missing archive folder stops the run and creates nothing.",
  }),
  job({
    id: "news-feeds-fast", name: "News: wires, SEC current 8-Ks and market feeds", group: "research", mode: "scheduled", cron: "2-59/5 * * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/news-feeds.mts", ["--set", "fast"]), purpose: "Read the press wires, the SEC's current 8-K list and the market news feeds every five minutes and store every new item with our own first-seen time.",
    input: "Public RSS and Atom feeds (GlobeNewswire, PR Newswire, Seeking Alpha, MarketWatch, Benzinga, CNBC, Nasdaq earnings) and the SEC's current 8-K feed through secGet.", output: "D:/research/alpha-engine/news: raw answers gzipped, items/<UTC date>.jsonl (one row per new item: first-seen and published times, tags, story), state.",
    destination: "Local D: archive only; research input; no production write and no database write.", requirements: ["network", "driveD"], notes: "The owner's go of 2026-11-25 (\"lets get everything we can\"). The feeds hold only their latest 7 to 100 items (PR Newswire's 20 covered under an hour at night), so a run blocked behind a long job can miss items: each feed whose whole answer is new after an earlier fetch counts a gap in state/feeds.json. Copies of one story across outlets share a storyId (same address, same title, or the same words apart from filler words). A failed feed is counted and the run goes on; a missing archive stops it.",
  }),
  job({
    id: "gdelt-gkg-files", name: "News: GDELT knowledge-graph files (static, every 15 minutes)", group: "research", mode: "scheduled", cron: "6,21,36,51 * * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/gdelt-gkg.mts", ["--max-files", "8"]), purpose: "Store GDELT's 15-minute English GKG files and keep the articles that name a company of our index, with GDELT's tone, organizations and themes.",
    input: "data.gdeltproject.org/gdeltv2/lastupdate.txt and <stamp>.gkg.csv.zip (static files; never the DOC/query API).", output: "D:/research/alpha-engine/news/gdelt: raw/<UTC date>/<stamp>.gkg.csv.zip as received, records/<UTC date>.jsonl (articles naming an index company, with our first-seen time), state.json (last slot, slots not there).",
    destination: "Local D: archive only; research input, not yet read by the news reader or the desk; no production write and no database write.", requirements: ["network", "driveD"], notes: "Claude's GDELT attempt under the owner's permission of 2026-11-25 (AGENTS.md section 3); the old DOC-API collector stays frozen (gdelt-frozen). Two to nine requests a run, two seconds apart. Missed slots are caught up oldest first, eight a run; a slot answering 404 is asked twice more, then listed as gone. The newest file is checked against lastupdate.txt's size and MD5. About 4.4 MB a file, 425 MB a day of raw files: retention is the owner's decision.",
  }),
  job({
    id: "news-feeds-company", name: "News: per-company feeds and macro releases", group: "research", mode: "scheduled", cron: "10 1,15,17,19,21,23 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/news-feeds.mts", ["--set", "company", "--batch", "200"]), purpose: "Ask Google News, Nasdaq, Seeking Alpha and Yahoo Finance for every followed company (the news briefs' list) and the 200 other registry companies asked longest ago, plus the Fed, BLS and BEA release feeds. Six runs outside the session cover all 1,204 registry companies (S&P 500, research and, since 2026-11-30, the other Russell 1000 companies) within a day.",
    input: "Per-company RSS feeds and the official macro release feeds; the company registry; news/lookup/followed.json.", output: "The same archive: new items, and mentions/<UTC date>.jsonl when a company's feed returns an item already stored.",
    destination: "Local D: archive only; research input; no production write and no database write.", requirements: ["network", "mysql", "driveD"], notes: "The owner's go of 2026-11-25; batch raised from 70 to 200 on 2026-11-30 (owner: \"raise the news batch\") when the registry grew to 1,204 companies. Google News answers 429 when asked faster than about one request in 8 seconds, so it is paced that way and not asked again in a run after a 429 (Yahoo one in 3 seconds); a run therefore takes about 8 seconds a company, about 34 minutes with the 51 followed companies, which is why these runs stay outside 02:00-15:00 Pacific (the nightly chain and the live-price session); news-feeds-followed asks the followed companies during the session. Google News and Seeking Alpha reach back weeks; Yahoo's 20 headlines cover about half a day for a large company, so a company whose whole answer is newer than our previous ask counts a gap (state/feeds.json gapTickers), which shows where to ask more often.",
  }),
  job({
    id: "news-feeds-followed", name: "News: followed companies during the session", group: "research", mode: "scheduled", cron: "10 6,9,12 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/news-feeds.mts", ["--set", "company", "--batch", "0"]), purpose: "Ask the four per-company feeds for the followed companies only (the news briefs' list), plus the macro release feeds, three times a day while the market is open, so the long rotation runs of news-feeds-company stay outside the live-price session.",
    input: "Per-company RSS feeds and the official macro release feeds; news/lookup/followed.json; the company registry.", output: "The same archive as news-feeds-company: new items and mentions.",
    destination: "Local D: archive only; research input; no production write and no database write.", requirements: ["network", "mysql", "driveD"], notes: "Split from news-feeds-company on 2026-11-30 when its batch grew to 200: with the 51 followed companies a pass takes about 7 minutes (Google News paced at one request in 8 seconds), so live prices wait less than behind the old 16-minute mixed runs.",
  }),
  job({
    id: "news-extract", name: "News: the local model reads new items", group: "research", mode: "scheduled", cron: "4-59/10 * * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/news-extract.mts", ["--minutes", "3"]), purpose: "Let gemma4:12b read the news stored in the last two days, one item per story and newest first (old articles a search feed returns again, published more than three days before first seen, after every fresh one), for three minutes per run: subject, other companies, event type, direction, novelty and a one-line fact; code resolves the names to SEC identities.",
    input: "items/<UTC date>.jsonl of the news archive; the local Ollama model gemma4:12b; news/lookup/company-index.json.", output: "D:/research/alpha-engine/news/extract/<first-seen UTC date>.jsonl: one row per item read, with the model's digest, the prompt version and our extraction time.",
    destination: "Local D: archive only; research input; no production write and no database write.", requirements: ["gpu", "driveD"], notes: "The owner's go of 2026-11-25 (\"run gemma as scheduled job\"); the bake-off of 300 hand-labelled items chose gemma4:12b (subject 93.3%, event 79.3%, direction 79.7%, novelty 81.7%, about 0.9 s an item, so about 200 items a run and 30,000 a day). The three-minute budget keeps the scheduler's one lane free for live prices. The prompt is pinned by a test; changing it needs a new bake-off. An item whose answer code cannot use is asked once more, then left with its rows as the record. After a call with no answer the model is asked a one-word probe: when it answers, the call is one of the item's two tries; when it does not (Ollama stopped, the graphics card gone as on 2026-12-07), the run fails at once and the item is asked again later. Until 2026-12-08 such a run ended as done with one item failed, and two of them left an item unread for good. Needs Ollama running on port 11434.",
  }),
  job({
    id: "r1000-universe-weekly", name: "Russell 1000 current universe", group: "research", mode: "scheduled", cron: "20 5 * * 0", defaultEnabled: true, dependsOn: [],
    ...npx("scripts/build-r1000-current-universe.mts"), purpose: "Rebuild the current Russell 1000 and still-listed former-company universe with exchange, N-PORT and Schwab common-equity evidence, joiner/leaver reports and count gates.",
    input: "K26 membership and companies; edgar-universe.json; SEC company_tickers_exchange.json through the shared client and D: cache; Schwab quotes fields=reference in a separate D: evidence archive.", output: "worker/research-universe-r1000-current.json and D:/research/alpha-engine/index-membership/russell1000/current-universe/<stamp>.json, including every excluded ticker and reason.",
    destination: "Local universe file and D: evidence only; no production, database or app-registry write.", requirements: ["network", "driveD"], notes: "Enabled since 2026-11-28 (universe accepted). CIK uniqueness, exchange resolution, verified common equity and the same-quarter ±5% gate are mandatory; a failed gate keeps the previous file.",
  }),
  job({
    id: "etf-shares-hourly", name: "ETF share counts (money flows)", group: "research", mode: "scheduled", cron: "7 * * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/etf-shares.mts"), purpose: "Capture the shares outstanding of 51 market, sector and industry ETFs every hour: a fund creates or cancels shares when money comes in or goes out, so the change times the price is a real daily money flow (owner's volume-flows plan, 2026-11-28). Hourly captures around the clock also show when each fund's count changes, which settles the trading day a count belongs to.",
    input: "Schwab Market Data Production: one batched quotes request (fields quote, fundamental, reference, regular) for the funds in worker/lib/etf-flows.ts; the local token file.", output: "D:/research/alpha-engine/etf-shares: <UTC date>/<HHMM>Z.raw.json as received, shares.jsonl (one compact row per fund and capture, append only), manifest.jsonl (SHA-256 and funds without a count).",
    destination: "Local D: archive only; research input; no production or database write.", requirements: ["network", "driveD"], notes: "About two seconds and one request. A fund without a count is recorded in the manifest and the run continues; an empty answer fails the run. Nothing is deleted.",
  }),
  job({
    id: "schwab-minute-history-weekly", name: "Schwab 1- and 5-minute history save", group: "research", mode: "scheduled", cron: "0 8 * * 6", defaultEnabled: true, dependsOn: [],
    ...npx("worker/schwab-minute-history.mts"), purpose: "Save Schwab's rolling intraday history every Saturday before it rolls off: 1-minute bars reach back about 34 sessions and 5-minute bars about 180 (measured 2026-11-28), and the buy/sell split of volume needs bars of five minutes or less (daily bars only restate the day's move).",
    input: "Schwab Market Data Production pricehistory (frequencyType minute, regular session) for every daily price series plus the ETF funds, one request per symbol and bar size, 1 s apart; the local token file.", output: "D:/research/alpha-engine/schwab-minute/<date>/{1m,5m}/<TICKER>.json as received, manifest.jsonl (candles, first and last bar, SHA-256), todo.json.",
    destination: "Local D: archive only; research input; no production or database write.", requirements: ["network", "driveD"], notes: "About 1,110 requests and 18 minutes on Saturday morning, when no market-data job runs. A symbol that fails three attempts goes to todo.json and the run moves on; a rerun on the same date keeps the files already written. Weekly saves overlap by design. Nothing is deleted.",
  }),
  job({
    id: "news-company-index", name: "News: company index for name resolution", group: "research", mode: "scheduled", cron: "50 5 * * 0", defaultEnabled: true, dependsOn: [],
    ...npx("worker/news-company-index.mts"), purpose: "Rebuild the index the news reader resolves company names with: the SEC's company list with tickers, the Russell 1000 identities with former names, and the registry.",
    input: "https://www.sec.gov/files/company_tickers.json through secGet (kept as received, one file a day at most); index-membership/russell1000/companies.json (K26); alpha_engine.companies (read only).", output: "D:/research/alpha-engine/news/lookup/company-index.json (atomic).",
    destination: "Local D: only; no production write and no database write.", requirements: ["network", "mysql", "driveD"], notes: "Weekly, Sundays. A missing source or an index of fewer than 5,000 companies leaves the previous index in place.",
  }),
  job({
    id: "desk-news", name: "Desk news files", group: "research", mode: "scheduled", cron: "8-59/10 * * * *", defaultEnabled: true, dependsOn: [],
    ...npx("scripts/build-desk-news.mts"), purpose: "Rebuild the stories behind the desk's News page and the company news cards every ten minutes, behind the reading run of the same ten minutes: copies joined, companies tied, the model's reading added where a story is read.",
    input: "items/, extract/ and mentions/ of the news archive on D:; news/lookup/company-index.json; the desk snapshot's companies as the registry.", output: "worker/.runs/desk-news: days/<first-seen UTC date>.json (today and yesterday rebuilt each run) and company/<cik>.json for every registry company (the last 30 days).",
    destination: "Local static files read by desk.news and desk.companyNews; no production write and no database write.", requirements: ["driveD"], notes: "About ten seconds a run. On its own schedule since 2026-12-08, four minutes after the reader's, so the one lane runs it behind that reading run whether the run succeeded or not: until then it ran only after a reading run that succeeded, and the desk's news stood still whenever the local model did not answer (Ollama not started after a restart of the computer; the graphics card gone on 2026-12-07). A copy seen two or more days after its story is not joined to it. The model's readings reach only the owner and NDA reviewers (the server strips them for members).",
  }),
  job({
    id: "news-briefs", name: "News briefs for followed companies", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["desk-news"],
    ...npx("worker/news-briefs.mts", ["--minutes", "4"]), purpose: "Write each followed company's morning brief of the news since the previous close (New York weekdays from 08:45) and add timed updates until 20:00 when new picked stories come in; the local model writes, code checks every number and name against the cited stories.",
    input: "The desk news day files (stories, ties, the reader's labels); the feed summaries in items/; news/lookup/company-index.json; the desk snapshot (names, the price line); the watchlists of the owner and of NDA reviewers (alpha_engine, read only; the last list when the database is unreachable); gemma4:12b in local Ollama.",
    output: "D:/research/alpha-engine/news/briefs/<New York date>/<cik>.jsonl (every version appended, complete); worker/.runs/desk-news/briefs/<cik>.json (the latest, read by desk.companyBrief and desk.briefs); news/lookup/followed.json (the list the reader and the company feeds take first).",
    destination: "Local D: archive and local static files; no production write and no database write.", requirements: ["gpu", "driveD"], notes: "The owner's go of 2026-11-25 (\"preprocessed news brief … with an hourly add on update … short lived, 2-3 days max\"); updates come when news does, checked every ten minutes, not on the hour. Picked: SEC filings, and stories about the company (subject, filer, or the wire's tag) that the reader calls new, or material follow-ups; old, commentary and noise are counted. The morning brief waits for the reader until 09:15 while followed stories are unread. A part that fails the check shows its headline, marked. Briefs show on the desk for 72 hours; the files stay. About 4 seconds a company. Needs Ollama on port 11434.",
  }),
  job({
    id: "alpha-vantage-earnings", name: "Alpha Vantage analysts' EPS estimates", group: "research", mode: "scheduled", cron: "40 6 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/alpha-vantage-earnings.mts"), purpose: "Fetch the analysts' consensus EPS per reported quarter (with the reported EPS, report date and time of day) for 25 registry companies a day: first every company without a stored answer, then the oldest copies again.",
    input: "Alpha Vantage's EARNINGS function with the owner's free key (ALPHAVANTAGE_API_KEY in .env, never printed), the company registry, and the archive's manifest on D:.", output: "Raw answers unchanged under D:/research/alpha-engine/estimates/alphavantage/earnings/raw/<TICKER>/<date>.json and manifest.json (symbol, SHA-256, bytes, quarters, quarters with an estimate, first and last quarter, and one line per run).",
    destination: "Local D: archive only; research input; no production write and no database write.", requirements: ["network", "mysql", "driveD"], notes: "The owner's go of 2026-11-25. The free key allows 25 requests a day (alphavantage.co/premium and /support); one request returns a company's whole history, so the first pass over the 502 registry tickers takes 21 days (the first 25 were fetched by hand on 2026-11-25). One request every 15 seconds. A rate-limit notice stops the run without marking anything; a premium-only notice stops it with an error. A ticker that is empty under both class separators is asked again after 30 days. A stored answer is never rewritten; a missing archive folder stops the run and creates nothing.",
  }),
  job({
    id: "yahoo-estimates-daily", name: "Yahoo analysts' estimates · S&P 500 and Russell 1000", group: "research", mode: "scheduled", cron: "22 5 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/yahoo-estimates.mts"), purpose: "Keep, for every S&P 500 company of the desk, every company with an outlook file and the Russell 1000 companies outside the S&P 500, what analysts expect as it stood each day: the consensus EPS and revenue for the quarters and years ahead with the number of analysts, where the EPS consensus stood 7 to 90 days before, how many analysts raised or cut, and the reported EPS beside the consensus for the last four quarters. Yahoo shows only today's state and four quarters back, so a day not looked up cannot be had later.",
    input: "Yahoo quoteSummary (earningsHistory, earningsTrend, earnings, calendarEvents), one request a company; public/reports/desk-snapshot.json for the S&P 500 list and the Russell 1000 companies outside it (others); the lab's outlook thesis files.", output: "D:/research/alpha-engine/estimates/yahoo/lookups/<TICKER>/<time stamp>.json (the raw answer) and runs/<time stamp>.json with its to-do file.",
    destination: "Local D: files only, read by the lab's outlook build; no production write and no database write.", requirements: ["network", "driveD"], notes: "The owner's go of 2026-12-02 (\"1. yes\" to widening the look-up to the S&P 500); the Russell 1000 joined on 2026-12-05 (owner: the two lists are a common filter, not separate standards), looked up after the S&P 500 and the outlook companies. About 1,200 requests a second apart, about 25 minutes; two retries, then the company goes to the run's to-do file and the run moves on; the run counts as failed only where two or more companies and more than one in a hundred failed. A company already looked up that UTC day is not asked again, so a rerun resumes. About 5 MB a night. Runs before the outlook refresh, which then finds its companies already looked up.",
  }),
  job({
    id: "export-rules-daily", name: "Export-control rules (Federal Register)", group: "research", mode: "scheduled", cron: "20 5 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/export-rules-fetch.mts"), purpose: "Keep the list of the Commerce Department's export-control rules (Bureau of Industry and Security, from 2018) with flags for rules that name advanced chips, China or the Entity List: a driver of chip companies' outlooks.",
    input: "The Federal Register public API (no key), documents of the Bureau of Industry and Security of type Rule.", output: "D:/research/alpha-engine/macro/export-rules/rules.jsonl, manifest.json and raw/<fetch time>/page-<n>.json.",
    destination: "Local D: files only; no production write and no database write.", requirements: ["network", "driveD"], notes: "A new source, the owner's go of 2026-12-01. Three requests a run. A failed or incomplete answer never replaces the existing list. Flags read the title and the summary only, so a rule that names no chip words there is missed (the 2020 Huawei rules).",
  }),
  job({
    id: "linked-filings-refresh", name: "Linked companies: SEC filings", group: "research", mode: "scheduled", cron: "50 4 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/linked-filings-fetch.mts"), purpose: "Keep the SEC filings of the linked companies complete: companies a company outlook names as a driver and that are outside our universes (a foreign supplier or customer that files 6-K and 20-F). Every filing is listed; every text document of the listed forms is saved.",
    input: "worker/research-universe-linked.json; the SEC's submissions lists and filing folders through the shared rate-limited client.", output: "D:/research/alpha-engine/linked/edgar/<cik>/manifest.json and <cik>/<accession>/<document>.",
    destination: "Local D: files only; no production write and no database write.", requirements: ["network", "driveD"], notes: "The owner's word of 2026-12-01: a full stack of facts for a linked company, so that it is never left partly filled. Resumable: a saved document is never fetched again. A filing that fails three times stays recorded as failed and is skipped. The first run of a newly linked company downloads its whole history since 2006 and takes hours; later runs take seconds.",
  }),
  job({
    id: "linked-stocktwits-hourly", name: "Linked companies: Stocktwits messages", group: "research", mode: "scheduled", cron: "35 * * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/linked-stocktwits.mts"), purpose: "Keep the Stocktwits messages of the linked companies as raw files, so that their history starts when a company is linked.",
    input: "worker/research-universe-linked.json; the public Stocktwits symbol stream.", output: "D:/research/alpha-engine/linked/stocktwits/<TICKER>/<UTC date>.jsonl and state.json.",
    destination: "Local D: files only; no production write and no database write.", requirements: ["network", "driveD"], notes: "Raw messages with the author's own Bullish or Bearish label; no model reading. The registry companies' hourly collector stores scored rows in the app database instead. A stream answers the newest 30 messages, so a busy symbol can lose messages between hourly runs.",
  }),
  job({
    id: "desk-outlook-universe", name: "Company outlook files of the sector-template companies, in slices", group: "research", mode: "scheduled", cron: "30 18 * * *;0,30 19-23 * * *;0,30 0-1 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("scripts/refresh-desk-outlook-universe.mts"), purpose: "Rebuild the outlook file of every company whose thesis file was made from its sector template, eight at a time and in slices of at most 25 minutes, write the day's forward record of the forecasts when the day's last company is built, copy the checked files for the desk, and score the forward record by rule f1 for the desk page Research > Forward record.",
    input: "The lab's sector thesis files (src/outlook/companies/sector), the same standards and inputs as the morning outlook refresh (prices of the companies outside the S&P price standard by rule j2), and each company's stored signals exported read-only from the app database.", output: "D:/research/alpha-engine/outlook/o1/<TICKER>.json (no daily copy), the day's checkpoint and summary under D:/research/alpha-engine/outlook/logs/universe/days/<day>/, the forward record D:/research/alpha-engine/outlook/forward/<day>.jsonl and its score forward/score/f1/current.json (frozen as readings/<date>.json on the four reading dates of 2027, with one row in the trial log), and worker/.runs/desk-outlook/ (with forward-score.json).",
    destination: "Local files read by desk.companyOutlook and desk.outlookForward; no production write and no database write.", requirements: ["mysql", "driveD"], notes: "Owner, 2026-12-02: the Company Outlook for the whole S&P 500 (docs/desk/SECTOR_TEMPLATES.md); 2026-12-08: every company we hold, the index lists only filters (lab rule u1). One run is one slice (lab docs/outlook-universe-u1-2026-12-08.md section 4): it builds the day's unbuilt companies for at most 25 minutes and ends, so the other jobs run between slices; the next run goes on from the day's checkpoint. A day begins at the first run from 18:30 local, after the closes, and fixes its company list and the outlook's code (a hash of the lab's src/outlook files and the lab files they import); a run that finds that code changed ends in error, and a lab commit that leaves those files alone does not stop the day (do not change the outlook's code while a day is open). A day already recorded is never built again. A day still unfinished twelve hours after it began is abandoned without its forward record and the job ends in error. Refuses an uncommitted lab src/outlook. A company that fails is retried twice, listed and skipped. The hand-written companies stay with desk-outlook-refresh. The score follows the rule written before any forecast was scored (lab docs/forward-score-f1-2026-12-06.md); a score that fails leaves the outlook files copied and the desk's earlier score in place, and ends the job in error.",
  }),
  job({
    id: "desk-outlook-refresh", name: "Company outlook files", group: "research", mode: "scheduled", cron: "40 5 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("scripts/refresh-desk-outlook.mts"), purpose: "Rebuild the outlook file of every company that has a thesis file (each thesis with its reading through time and its record at the company), keep the day's copy for the forward test of version two, and copy the checked files for the desk.",
    input: "The lab's thesis files (src/outlook/companies), the standards on D: (fundamentals, guidance, insiders, prices, release calendar, reported figures), the option history, FINRA short-sale files, FRED series, the prediction-market files, the desk's built files (holders, news, trading), the app database's stored signals (read-only), the linked companies' filings, the export-rule list and the PC shipment series; in the weeks after a quarter's end also IDC's press-release listing (the quarter's PC shipment release).", output: "D:/research/alpha-engine/outlook/o1/<TICKER>.json and daily/<date>/<TICKER>.json; worker/.runs/desk-outlook/<cik>.json and index.json; a new row of D:/research/alpha-engine/macro/pc-shipments/shipments.jsonl when the quarter's release is found.",
    destination: "Local files read by desk.companyOutlook (owner only); no production write and no database write.", requirements: ["network", "mysql", "driveD"], notes: "The owner's request of 2026-12-01 (docs/desk/COMPANY_OUTLOOK.md). Runs after the nightly standards. Refuses an uncommitted lab src/outlook. A company whose build fails is skipped and reported, and the job ends in error; its previous desk file stays. About a minute a company.",
  }),
  job({
    id: "std-guidance-refresh", name: "Guidance standard daily gated refresh", group: "expectations", mode: "scheduled", cron: "25 2 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("../alpha-engine-lab/src/research/guidance/std-guidance-refresh.mts"), purpose: "Add the earnings releases reported since the release calendar was built to the guidance standard: the local model reads the releases it has not read, the standard is rebuilt and published only after its gates and a regression against the published build pass.",
    input: "The pinned release calendar and the nightly SEC cache (through scripts/build-calendar-addendum.mts), the cached release exhibits, the original extractions on D:, the standard-price sessions and the app's completed SPY sessions since the weekly price refresh.", output: "The calendar addendum under D:/research/alpha-engine/engine/events/addendum, the new extraction in guidance-pass2-new, one build folder per changed day under D:/research/alpha-engine/guidance/std, the pointer current.json, rebuilt desk company files and worker/.runs/local-generated/std-guidance-refresh.json.",
    destination: "Local D: artifacts only; no production write and no database write.", requirements: ["network", "mysql", "driveD"], notes: "The owner's go of 2026-11-24. Uses the local model on the GPU, but does not list the gpu requirement, whose preflight needs Ollama already running: Ollama isstarted for the run when it is not running and stopped again when this run started it; an Ollama the owner left running is not stopped. At most 60 releases a night (--limit), the rest the next night. A night with no new release and no new session ends as unchanged before the model or the build runs. Releases the model could not read are tried again the next night. The research database is not loaded (its guidance tables are keyed by version). Runs after the nightly SEC fetch.",
  }),
  job({
    id: "std-guidance-g3-submit", name: "Guidance g3: new releases to the release reading", group: "expectations", mode: "scheduled", cron: "20 3 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("../alpha-engine-lab/src/research/guidance/std-guidance-g3-refresh.mts", ["--submit-only"]), purpose: "Send the earnings releases of every followed company (S&P 500 and Russell 1000) that the release reading has not read to Claude Haiku 5.5 through the Batch API, after fetching from the SEC any whose text is not cached.",
    input: "Both nightly calendar addenda (S&P and Russell), the pinned S&P calendar (a filing of it that no run holds is queued), the release-reading runs full-1 and live on D:, the EDGAR cache and its per-company manifests (primary documents).", output: "New filings in D:/research/alpha-engine/engine/release-read/full/live/queue.jsonl, fetched exhibits in the EDGAR cache (list and log under full/live/fetch/<run id>), submitted batches in full/live/batches.jsonl and worker/.runs/local-generated/std-guidance-g3-submit.json.",
    destination: "Local D: artifacts and the Anthropic Batch API (research key from .env, read by the lab reader only); no production write and no database write.", requirements: ["network", "driveD"], notes: "Owner, 2026-12-05: one guidance standard for all companies, fetch what is missing. Spending is capped at 3 USD a night by the run's own ledger (a typical night is a few cents). Runs after both calendar addenda (02:25 S&P inside std-guidance-refresh, 02:50 Russell). The answers are collected by std-guidance-g3-refresh, so the scheduler's single lane is not held while the batch runs. A filing is read from its cached exhibits; one without any waits until the fetch step has asked the SEC for them (until then its own cached document may be the 8-K's cover page) and is read from its own document when the SEC holds none. A cached page of the XBRL viewer (R1.htm) is not an exhibit. Readings made from other files than the reader takes now are queued again by the lab's read.py reread --run <run> --apply (the earlier reading stays in results.jsonl).",
  }),
  job({
    id: "std-guidance-g3-refresh", name: "Guidance g3 and reported figures nightly gated build", group: "expectations", mode: "scheduled", cron: "15 5 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("../alpha-engine-lab/src/research/guidance/std-guidance-g3-refresh.mts"), purpose: "Collect the release reading's finished batches, rebuild guidance standard g3 (the release reading as base, the GPU reading as second reader, every company) and reported figures f1 (release figures with the 10-Q/10-K figures), publish them after the gates and the regression, and rebuild the desk's company files.",
    input: "The release-reading runs full-1 and live, the GPU readings (guidance-pass2, -rest, -long, -new), the identity registry with the Russell calendar's companies, the standard sessions and the app's SPY sessions since, the standard fundamentals (S&P and Russell).", output: "D:/research/alpha-engine/guidance/g2-input and g3-input folders, one build under D:/research/alpha-engine/guidance/g3 with its pointer current.json, a figures build and D:/research/alpha-engine/engine/release-read/figures-merged/<stamp> with its pointer current.json, rebuilt desk company files and worker/.runs/local-generated/std-guidance-g3-refresh.json.",
    destination: "Local D: artifacts only; no production write and no database write.", requirements: ["network", "mysql", "driveD"], notes: "Owner, 2026-12-05: S&P 500 and Russell 1000 are a filter, not separate standards; g3 replaces g1.2 on the desk once published (scripts/build-desk-company.mts prefers the g3 pointer). A night whose readings, sessions and code equal the published build's ends unchanged. A batch still running is collected the next night. The regression keeps every statement of the published build, except those of a filing the release reading read again since that build (read.py read-again): they are replaced and counted. About 0.6 GB per changed night on D:; nothing is pruned (retention is the owner's).",
  }),
  job({
    id: "std-fundamentals-refresh", name: "Standard fundamentals daily gated refresh", group: "fundamentals", mode: "scheduled", cron: "12 3 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("../alpha-engine-lab/src/fundamentals/std-fundamentals-refresh.mts"), purpose: "Rebuild the standard fundamentals from the night's SEC facts under the published build's rules and publish the new build only when its QA and checks pass and a comparison with the published build finds nothing removed or broken.",
    input: "The local SEC facts table, SEC's financial statement data-set extracts and the newest filings' own XBRL on D:, and the published build.", output: "One dated build folder per changed day under D:/research/alpha-engine/fundamentals/standard, the pointer current.json, rebuilt desk company files and worker/.runs/local-generated/std-fundamentals-refresh.json.",
    destination: "Local D: artifacts only; no production write, no database write (the research database keeps v3.1).", requirements: ["network", "mysql", "driveD"], notes: "The owner's go of 2026-11-24. A night with no new facts, filings or code ends as unchanged before building. A failed gate stops the chain and the pointer stays on the previous build. About 12 minutes and 64 MB a build; nothing is pruned. The orchestrator refuses to start when the lab's fundamentals code has uncommitted changes. Rules follow the published build: v3.3 since the owner's switch of 2026-12-01 (a one-off run with --rules-v33).",
  }),
  job({
    id: "std-fundamentals-r1000-refresh", name: "Russell 1000 standard fundamentals gated refresh", group: "fundamentals", mode: "scheduled", cron: "12 4 * * *", defaultEnabled: true, dependsOn: ["facts-fetch-r1000"],
    ...npx("../alpha-engine-lab/src/fundamentals/std-fundamentals-refresh.mts", ["--r1000"]), purpose: "Refresh the accepted 738-company Russell standard with isolated roots and a complete input fingerprint, then publish only after QA, filing checks, comparison, regression, the point-in-time gate over 2,000 audited reads and independent artifact verification pass.",
    input: "The committed 738-company universe, local alpha_engine facts, exact 42-accession scope and two documented source gaps, R1000 FSDS summaries, empty overrides, lab code and the accepted r1 with its nine known defects.", output: "A new r1 stamp per changed run under D:/research/alpha-engine/fundamentals/standard-r1000, a separate current.json pointer, complete source and comparison evidence, and worker/.runs/local-generated/std-fundamentals-r1000-refresh.json.",
    destination: "Local D: artifacts and read-only alpha_engine queries only; no production, research-database or S&P-standard write.", requirements: ["network", "mysql", "driveD"], notes: "Registered disabled until Claude reviews and enables it. The first publish validates and moves the pointer to the accepted r1; later builds write new stamps and publish only after every gate passes. BWXT and MWH are the only allowed source gaps. A failed gate leaves the previous pointer unchanged. The ordinary S&P refresh and desk files are unchanged. The orchestrator refuses uncommitted fundamentals code. Rules follow the published build (v3.3 since the owner's switch of 2026-12-01). The universe stops the run only when the current panel and S&P standard select other companies; a read the point-in-time audit cannot rebuild passes only when it equals the published build's or lies where a v3.3 rule works, and pit-gate.json lists each (2026-12-01).",
  }),
  job({
    id: "std-insiders-refresh", name: "Insider standard daily gated refresh", group: "research", mode: "scheduled", cron: "35 3 * * 1-6", defaultEnabled: true, dependsOn: [],
    ...npx("../alpha-engine-lab/src/insiders/std-insiders-refresh.mts"), purpose: "Read the SEC's Form 3, 4 and 5 filings through the last completed trading session, rebuild the insider standard and publish the new build as files only after its acceptance checks and a regression against the published build pass.",
    input: "The SEC's daily form indexes and filing documents since the last quarterly bulk set, the bulk sets and the reviewed predecessor map on D:, the standard-price calendar and prices, and the app's completed daily bars of SPY for the sessions since the weekly price refresh.", output: "One build folder per run under D:/research/alpha-engine/insiders/std, the pointer current.json, rebuilt desk company files and worker/.runs/local-generated/std-insiders-refresh.json.",
    destination: "Local D: artifacts only; no production write, no database write (the research tables are loaded by std-insiders-db-load on Sundays).", requirements: ["network", "mysql", "driveD"], notes: "The owner's go of 2026-11-24. Forms are read through the completed session before the last one: the SEC publishes a filing's folder up to a day after its index lists it, so a form reaches the desk on the second morning after it is filed. Monday to Saturday: on Sundays std-insiders-db-load runs the same refresh with a full build. The build is incremental (companies without new filings are carried over as hard links) and replays the saved reading of the quarterly SEC sets in sec-345/reading/<key> instead of reading them again; measured 2026-11-24: 1.6 minutes for a build with every company carried over, 4 to 6 minutes when all are recomputed (after a code change or a standard-price change), about 10 minutes for the whole run with the form fetch and acceptance checks. A run with no new session and an unchanged price calendar ends as unchanged in seconds. A form the SEC does not serve after the fetcher's retries is left out of the night's build (at most 1% of the forms, listed in the build's todo.jsonl and the pointer's skippedForms) and asked for again on the next run, which then refreshes even without a new session (owner's skip rule; since 2026-12-05, after five forms of 2026-12-03 answered HTTP 504); a 403 or 429 refusal still stops the run. A failed step stops the chain with an honest error; before the swap the stored build is untouched, and the pointer names the previous build until the new one is final. Every run keeps its own build folder and nothing is pruned, so D: grows with each build. The orchestrator refuses to start when the lab's insider code has uncommitted changes. Scheduled at 03:35 so its database load starts after the night's other loads.",
  }),
  job({
    id: "r1000-insiders-refresh", name: "Russell 1000 insider filings and price basis", group: "research", mode: "scheduled", cron: "0 4 * * *", defaultEnabled: true, dependsOn: ["edgar-fetch-r1000"],
    ...npx("../alpha-engine-lab/src/insiders/r1000-insiders-refresh.mts"), purpose: "Read the SEC's daily insider forms for the current Russell 1000 universe, build with the corrected panel and component-aware Yahoo split evidence, then publish only after artifact gates and a regression against the published Russell build pass.",
    input: "SEC daily form indexes and documents, research-universe-r1000-current.json, the K31.5 panel and Yahoo split events, shared raw insider archives, and insiders/r1000/current.json.", output: "D:/research/alpha-engine/insiders/r1000/<stamp>, finalization.json and refresh-regression.json for accepted builds, the separate pointer insiders/r1000/current.json, and r1000-price-input/<stamp>; no std_insider_* or S&P standard replacement.",
    destination: "Local D: artifacts only; no production, research-database or standard-table write.", requirements: ["network", "driveD"], notes: "Uses the existing SEC parser/builder and the S&P refresh's shared regression/finalization/pointer helpers with a separate registry and roots. Zero lost filings and no lower counts are mandatory; the six reviewed companies without filings remain explicit. --bootstrap publishes only the independently accepted 20261129T015148Z after checking its pinned evidence hash. --only requires --no-publish. Existing enablement is retained; no scheduler restart is part of a code change.",
  }),
  job({
    id: "std-insiders-db-load", name: "Insider standard weekly database load", group: "research", mode: "scheduled", cron: "10 4 * * 0", defaultEnabled: true, dependsOn: [],
    ...npx("../alpha-engine-lab/src/insiders/std-insiders-refresh.mts", ["--load"]), purpose: "Bring the research database's insider tables up to the published standard: the same gated refresh as every night, plus a staged load, an independent live check and the stored build's final status.",
    input: "As std-insiders-refresh, and the stored build's own folder for a second regression.", output: "A new build folder, an atomic swap of the std_insider_* research tables after a staged read-back, the pointer current.json and rebuilt desk company files.",
    destination: "Local D: artifacts and alpha_research only; no production write and no alpha_engine mutation.", requirements: ["network", "mysql", "driveD"], notes: "Sundays only: the load of 3.6 million rows in batches of 500 took about two and a half hours on 2026-11-24 and holds the scheduler's one lane, which on a weekday would delay live prices. A stored final build is replaced only against a passed regression that names it; before the swap the stored tables are untouched.",
  }),
  job({
    id: "macro-fred-weekly", name: "FRED and ALFRED vintage refresh", group: "research", mode: "scheduled", cron: "30 5 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/macro-fred-fetch.mts", ["--group", "all"]), purpose: "Refresh all registered FRED series with raw yearly chunks, vintage availability and resumable manifests.",
    input: "FRED/ALFRED API, existing D:-only macro archive and the configured server-side API key.", output: "Raw hashes, normalized first-to-current vintage rows and manifest-fred.json from 2000 onward; FRED's release calendar of the series (normalized/fred-releases.json: each series' release and its dates from two years back to the last scheduled, raw answers under raw/fred/releases).",
    destination: "Local D: vintage archive; no production push (off since 2026-11-13).", requirements: ["network", "driveD"], notes: "Daily since 2026-11-24 (it ran on Sundays only, so yields, VIX and credit spreads were up to a week old); the job keeps its old id. The full-vintage refresh preserves sourceHash and realtimeStart/End. Conflicting vintages are rejected with reasons rather than overwritten. Request spacing remains capped at 100 requests per minute. Since 2026-12-05 a group run ends with the release calendar of its series (about 35 requests); a calendar failure is kept in the calendar file and logged, and does not fail the vintage refresh.",
  }),
  job({
    id: "macro-fred-sector", name: "FRED series of the sector templates", group: "research", mode: "scheduled", cron: "35 5 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/macro-fred-fetch.mts", ["--group", "sector"]), purpose: "Refresh the FRED series that the Company Outlook's sector templates read (energy and commodity prices, production, orders, housing, retail, prices, credit), with every vintage and its publication day.",
    input: "FRED/ALFRED API with the configured server-side key, and the existing D:-only macro archive.", output: "Raw chunks, normalized vintage rows under normalized/fred/ and manifest-fred-sector.json from 2000 onward.",
    destination: "Local D: archive only, read by the lab's outlook builds; no production write and no database write.", requirements: ["network", "driveD"], notes: "Owner, 2026-12-02: collect the data of the sector templates (lab src/outlook/sectors/templates.json, docs/desk/SECTOR_TEMPLATES.md). Its own group and manifest: the macro refresh, the macro reports, the health check and the production lane keep their 23 series. Runs before the 05:40 outlook refresh in the scheduler's queue. A series that fails is recorded as an error in its manifest and the others go on.",
  }),
  job({
    id: "macro-fred-bonds", name: "FRED series of the bonds view", group: "research", mode: "scheduled", cron: "45 5 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/macro-fred-fetch.mts", ["--group", "bonds"]), purpose: "Refresh the FRED series the desk's bonds view reads beyond the macro group: the rest of the Treasury curve, TIPS yields and breakeven inflation, the 10-year less 3-month slope, Moody's Aaa and Baa yields, ICE BofA effective yields by rating, and the federal deficit, debt, interest and its share of GDP, with every vintage and its publication day.",
    input: "FRED/ALFRED API with the configured server-side key, and the existing D:-only macro archive.", output: "Raw chunks, normalized vintage rows under normalized/fred/ and manifest-fred-bonds.json from 2000 onward; the series' release calendar merged into normalized/fred-releases.json.",
    destination: "Local D: archive only, read by the bonds view's build; no production write and no database write.", requirements: ["network", "driveD"], notes: "Owner, 2026-12-09: the bond plan (bonds view, company debt and refinancing card, government finances panel). 33 series in their own group and manifest (worker/lib/macro-sources.ts BOND_SERIES), like the sector group: the macro refresh, the macro reports and the health check keep their 23 series. The first run took 12 minutes (1.36 million vintage rows). A series that fails is recorded as an error in its manifest and the others go on.",
  }),
  job({
    id: "desk-bonds", name: "Desk bonds view", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["macro-fred-weekly", "macro-fred-sector", "macro-fred-bonds"],
    ...npx("scripts/build-desk-bonds.mts"), purpose: "Write the bonds view's file (rule bd1): the Treasury curve today, a month and a year before, its slopes and how often they were below zero since 2000, real yields and breakeven inflation, the 30-year mortgage rate's gap over the 10-year, Moody's and ICE corporate yields and spreads, and the federal deficit, debt and interest against defense spending.",
    input: "On D:, manifest-fred.json, manifest-fred-bonds.json and manifest-fred-sector.json and the normalized vintage files of the view's 41 series.", output: "worker/.runs/desk-company/bonds.json.",
    destination: "Local file read by desk.bonds; no production write and no database write.", requirements: ["driveD"], notes: "Runs after the three FRED refreshes. A series that is not complete in its manifest, a series file in another unit than the view expects, a measure without a value, or a curve whose newest complete day is more than a week before the 10-year's newest value stops the build and leaves the previous file in place. --dry-run measures without writing.",
  }),
  job({
    id: "treasury-auctions", name: "Treasury auction results", group: "research", mode: "scheduled", cron: "20 17 * * 1-5", defaultEnabled: true, dependsOn: [],
    ...npx("worker/treasury-auctions-fetch.mts"), purpose: "Read both tables of the Fiscal Data API's \"Treasury Securities Auctions Data\" whole (auctions_query from 1979, treasury_securities_auctions_v2 from 29 December 2025) and merge them into one archive of auctions: each security's high yield or rate, bid-to-cover, the bidder groups' awards and the Federal Reserve's own, with the time the archive first saw it and its results (rule ta1).",
    input: "api.fiscaldata.treasury.gov (public, no key), and the existing auctions archive on D: (D:/research/alpha-engine/treasury/auctions).", output: "raw/<capture time>/<table>.json.gz when a table changed, manifest.json with every capture's row counts and SHA-256, and normalized/auctions.json (one record a security).",
    destination: "Local D: archive only, read by the bonds view's auctions build; no production write and no database write.", requirements: ["network", "driveD"], notes: "Owner, 2026-12-09: \"add Treasury's Fiscal Data site as a new source for auction results\". The first capture of 10 December 2026 (11,154 + 417 rows, 11,219 auctions from 1979) is the backfill: research reads its results from the second weekday after each auction, later results from the day after the archive first saw them. The tables carry no publication time. A table that answers no rows or fewer than 99% of its last capture's, rows that do not match their page's count or a total that moves between pages stops the run and merges nothing. --dry-run reads without writing.",
  }),
  job({
    id: "desk-auctions", name: "Desk Treasury auctions card", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["treasury-auctions"],
    ...npx("scripts/build-desk-auctions.mts"), purpose: "Write the bonds view's Treasury auctions card (rule ta1): the latest auction of each of eighteen regular securities against the average of the six before it (bid-to-cover, the shares of the competitive award taken by indirect bidders and primary dealers), each series' last eight auctions and history since 2000, and the auctions announced but not yet held; Treasury's small-value test auctions (offerings under $1 billion) belong to no series.",
    input: "On D:, the auctions archive's normalized/auctions.json.", output: "worker/.runs/desk-company/auctions.json.",
    destination: "Local file read by desk.auctions; no production write and no database write.", requirements: ["driveD"], notes: "Runs after the auctions refresh. No archive (D: away), an archive of another rule, a newest auction with results more than ten days old, or a series that had a recent auction and no longer has one stops the build and leaves the previous file in place. --dry-run measures without writing.",
  }),
  job({
    id: "desk-macro", name: "Desk macro card", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["macro-fred-weekly"],
    ...npx("scripts/build-desk-macro.mts"), purpose: "Write the Today page's macro card from the macro archive: the newest published value of each of its eight FRED series, its trend, and its next publication.",
    input: "On D:, manifest-fred.json, the normalized vintage files of the card's series and FRED's release calendar (normalized/fred-releases.json; without it the card has no dates).", output: "worker/.runs/desk-macro.json.",
    destination: "Local file read by dashboard.macro; no production write and no database write.", requirements: ["driveD"], notes: "Runs after every FRED refresh. A series that is not complete in the manifest, or whose newest value in force is not for the manifest's last observation, stops the build and leaves the previous file in place. --dry-run measures without writing.",
  }),
  job({
    id: "macro-reactions-weekly", name: "Measured share reactions to rates, oil, the dollar and credit", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["r1000-panel-weekly"],
    ...npx("scripts/build-macro-reactions.mts"), purpose: "Measure how each share the current Russell 1000 panel prices moved on the day with the 10-year yield, oil, the dollar and the high-yield spread, beyond the market's own move, over the last three years (lab set-up m1), and write the Macro page's file of the reactions.",
    input: "On D:, the current Russell 1000 panel's total returns (px.npz), SPY's total return in the standard prices and the FRED archive's latest vintage of DGS10, DCOILWTICO, DTWEXBGS and BAMLH0A0HYM2; the committed lab code src/research/macro/macro_reaction.py.", output: "A new stamped folder under D:/research/alpha-engine/macro/reactions (reactions.json), its pointer current.json, and worker/.runs/desk-company/macro-reactions.json.",
    destination: "Local file read by desk.macroReactions; no production write and no database write.", requirements: ["driveD"], notes: "Runs after every accepted weekly panel. Refuses uncommitted lab macro code. The lab moves its pointer only when its own checks pass (at least 1,000 companies; Exxon, Chevron and ConocoPhillips rise with oil beyond two errors); the desk file is replaced only when the pointed file matches the pointer's hash and every figure is a number, so a failure leaves the page on the last good measurement. --no-measure rebuilds the desk file from the pointer as it stands.",
  }),
  job({
    id: "list-returns-weekly", name: "Daily returns behind the Portfolio page's risk reading", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["r1000-panel-weekly"],
    ...npx("scripts/build-list-returns.mts"), purpose: "Write the daily total returns over the last three years of every company the current Russell 1000 panel priced in its last 21 sessions, of the S&P 500 companies outside the panel (from the standard prices), and SPY's (lab set-up lr2), packed into the file from which the Portfolio page reads how a list at today's weights moved: its volatility, how far it went apart from a comparison list and from SPY, its worst day, month and fall, and each holding's share of its moves.",
    input: "On D:, the current Russell 1000 panel's total returns (px.npz), and the standard prices' total-return index of SPY and of the universe companies the panel does not hold; the committed lab code src/research/portfolio/list_returns.py.", output: "A new stamped folder under D:/research/alpha-engine/engine/list-returns (returns.json), its pointer current.json, and worker/.runs/desk-company/list-returns.json.",
    destination: "Local file read by desk.listReturns; no production write and no database write.", requirements: ["driveD"], notes: "Runs after every accepted weekly panel. Refuses uncommitted lab code of the returns. The lab moves its pointer only when its own checks pass (at least 1,000 companies; SPY has a return on every session; no figure outside the file's range; SPY moves with the plain mean of the companies on the same day and not a session apart); the desk file is replaced only when the pointed file matches the pointer's hash and every figure is a whole number in range, so a failure leaves the page on the last good file. Past returns as the panel holds them: nothing is filled in. --no-measure rebuilds the desk file from the pointer as it stands.",
  }),
  job({
    id: "company-profile-daily", name: "Red flags and quality profile of every company", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["std-fundamentals-r1000-refresh"],
    ...npx("scripts/build-company-profile.mts"), purpose: "Read every registry company's published warning signs (manipulation score, growth in net operating assets, net share issuance, asset growth, volatility) and its five quality readings ranked inside the sector (lab rule qf1), and write the company page's file of them beside the lab's own tests of the same readings (set-ups a1 and q1).",
    input: "On D:, the current standard fundamentals of the S&P 500 and of the Russell 1000, the standard prices as traded (S&P standard and rule j2), the current Russell 1000 panel's total returns, and the lab's test results avoid-a1*.json and quality-q1*.json; the desk snapshot's registry and sectors; the committed lab code src/engine2/portfolio/company_profile.py.", output: "A new stamped folder under D:/research/alpha-engine/engine/profile (profile.json), its pointer current.json, and worker/.runs/desk-company/company-profile.json.",
    destination: "Local file read by desk.companyProfile; no production write and no database write.", requirements: ["driveD"], notes: "Runs after every nightly refresh of the Russell 1000 standard fundamentals, which follows the S&P refresh; the prices and the day read are those of the weekly Russell 1000 panel. Refuses uncommitted lab code of the readings. The lab moves its pointer only when its own checks pass (at least 1,000 companies read, each tenth filter flags 9% to 10.1% of the companies it reads, at least 600 quality scores); the desk file is replaced only when the pointed file matches the pointer's hash, every figure is a number and all four test files are present, so a failure leaves the page on the last good reading. The tests a1 and q1 are run by hand, never by this job. --no-measure rebuilds the desk file from the pointer as it stands.",
  }),
  job({
    id: "desk-analysis", name: "Screener analysis columns and reference screens", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["desk-snapshot"],
    ...npx("scripts/build-desk-analysis.mts"), purpose: "Read every company we hold by the company page's own modules at the session's official closes (red flags, quality score, Buffett's rules, returns on equity and capital, margins, what the price assumes, Greenblatt's measures, Graham's list, growth and Piotroski's score), form the seven reference screens of rule r1 (docs/engine/REFERENCE_SCREENS.md), add the session's line to the screens' log, and compute the screens' own records from the log.",
    input: "The desk snapshot (prices, market values, sectors), the Screener's files, statements and corporate actions of both desk folders (worker/.runs/desk-company and desk-company-r1000), the red flags and quality profiles (company-profile.json), the macro card's file (the 10-year Treasury yield and the CPI), and the log D:/research/alpha-engine/screens/reference-r1.jsonl.", output: "worker/.runs/desk-company/analysis.json, and one line a session in the log on D:.",
    destination: "Local file read by desk.analysis and the research log on D:; no production write and no database write.", requirements: ["driveD"], notes: "Runs after the evening's desk snapshot, so the log's line holds what was on file at the close. A line is written once, only from official closes and only within 12 hours of the close; the first line of a session stands and the log is never rewritten. A snapshot with live prices is read, marked provisional and not logged. A missing input, an unreadable log (D: away) or a read count that fell by a tenth stops the build and leaves the desk's file as it was. The records are descriptions from the first logged close, never tests.",
  }),
  job({
    id: "desk-analysis-statements", name: "Screener analysis columns after the morning's company files", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["desk-company-statements", "desk-company-r1000", "company-profile-daily"],
    ...npx("scripts/build-desk-analysis.mts", ["--no-log"]), purpose: "Refresh the Screener's analysis columns and the reference screens' members once the morning's statements, corporate actions and profiles are built, so a company that reported overnight is read from its new statements at the last official close.",
    input: "The same inputs as desk-analysis.", output: "worker/.runs/desk-company/analysis.json. Nothing is added to the log.",
    destination: "Local file read by desk.analysis; no production write and no database write.", requirements: ["driveD"], notes: "Runs after all three morning builds have finished. It never writes the log (--no-log): only the evening run names a session's members, before the night's filings are read.",
  }),
  job({
    id: "desk-sector-sets", name: "Sector sets: bank measures", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["facts-fetch-r1000"],
    ...npx("scripts/build-desk-sector-sets.mts"), purpose: "Read the figures of the sector sets (rule s1; banks so far) from each company's own SEC companyfacts: fiscal years and the last four quarters, each period from its first report, for the companies of a set's industries and for every other financial company whose deposits fund half its assets or more.",
    input: "The desk snapshot (sectors and industries of every company we hold) and the SEC companyfacts cache (worker/cache/companyfacts, on D:).", output: "worker/.runs/desk-company/sector-sets.json.",
    destination: "Local file read by desk.companySectorSet; no production write and no database write.", requirements: ["driveD"], notes: "Runs after the nightly companyfacts fetch of the Russell 1000, which follows the S&P 500's. Only 10-K and 10-Q filings are read; a figure given only as a later comparative is not read, and a total filed under two elements that stand apart is left out. A missing cache folder (D: away), no company read or a count that fell by a tenth stops the build and leaves the desk's file as it was. The page forms every ratio from the file (src/desk/sector-sets.ts).",
  }),
  job({
    id: "desk-bank-capital", name: "Bank capital: FR Y-9C ratios", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["desk-sector-sets"],
    ...npx("scripts/build-desk-bank-capital.mts"), purpose: "Read the regulatory capital ratios of the holding companies we hold from the Federal Reserve's FR Y-9C bulk files (rule rc1): common equity tier 1, tier 1, total capital and tier 1 leverage, and where reported the advanced approaches and the supplementary leverage ratio, at every quarter's end from March 2013.",
    input: "The FR Y-9C files on D: (D:/research/alpha-engine/fry9c: the Chicago Fed's CSV files to December 2020, checked against their download manifest; the National Information Center's ZIP files from March 2021, downloaded by hand), the desk snapshot, the sector sets file, the SEC companyfacts cache, and each Financials company's tax number and names from its SEC submissions (kept in fry9c/sec-ein.json; a company not yet there is asked for once).",
    output: "worker/.runs/desk-company/bank-capital.json.",
    destination: "Local file read by desk.companySectorSet; no production write and no database write.", requirements: ["driveD", "network"], notes: "The NIC site (www.ffiec.gov/npw) refuses scripts, so each new quarter's file (BHCFyyyymmdd.ZIP) is downloaded by hand into fry9c/nic; the report is due 40 days after the quarter's end (45 after December) and the build reads a new file the night after it lands. Every quarter from the first to the last must be there once. A Chicago file whose hash changed, a missing folder (D: away), no bank linked or a count of linked companies that fell by a tenth stops the build and leaves the desk's file as it was. A filer is linked by tax number, else by name, and each link is checked on total assets against the company's own balance sheets.",
  }),
  job({
    id: "debt-filings", name: "Latest 10-Ks' own maturity tables", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["desk-company-statements"],
    ...npx("worker/debt-filings-fetch.mts"), purpose: "Fetch the XBRL instance of the latest 10-K of every company we hold whose SEC companyfacts carry no debt maturity table at that 10-K's balance sheet date, and keep the facts the debt card reads: many companies tag the table only on a dimension (Gilead: for its senior notes), which companyfacts leave out (rule rf2), or tag no table but each note with its maturity (rule rf3). A company that has filed no 10-K of its own is read from the registrant it took over (Exxon Mobil).",
    input: "The desk snapshot, the SEC companyfacts cache (worker/cache/companyfacts) and SEC's EDGAR archive (two requests a filing through the main SEC client's fair-access pacing).", output: "D:/research/alpha-engine/debt/filings/<cik>/<accession>/instance.xml.gz and facts.json, manifest.json and todo.json.",
    destination: "Local D: archive only, read by the debt and refinancing build; no production write and no database write.", requirements: ["network", "driveD"], notes: "A filing already stored with the same accession and extractor version is not fetched again, so a night fetches only new 10-Ks. A filing that fails is tried twice more, then listed in todo.json and skipped. When the extractor changes, a stored instance whose hash matches the manifest is read again instead of fetched (2026-12-09, version 2: 455 read again, none fetched). First run 2026-12-09: 455 filings, none failed; 81 tag a table on a dimension. --dry-run lists without fetching.",
  }),
  job({
    id: "desk-debt", name: "Debt and refinancing", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["desk-bonds", "desk-company-statements", "desk-company-r1000", "debt-filings"],
    ...npx("scripts/build-desk-debt.mts"), purpose: "Read each company's debt coming due from the maturity table of its latest 10-K, its rate paid (interest expense over debt), an estimated rating from its interest coverage by Damodaran's table of January 2026, that grade's ICE BofA effective yield today, and the interest it would add a year by refinancing the first two years' principal at that yield (rule rf1).",
    input: "The desk snapshot (every company we hold, its sector and market value), the Screener's files of both desk folders (the last four quarters' debt, interest expense and operating income), the bonds view's file (the effective yields by rating), the SEC companyfacts cache (worker/cache/companyfacts, on D:) and, where those hold no maturity table, the latest 10-K's own facts (D:/research/alpha-engine/debt/filings; its table on a dimension, rule rf2, else its notes one by one, rule rf3), else the table read from the text of its debt notes (D:/research/alpha-engine/debt/footnote-read/published.json, written by hand-run rounds of the lab's src/debt_read reader with Claude Haiku 5.5, rule rf4; a reading counts only for the 10-K it was read from), and for a company that has filed no 10-K of its own, the 10-K of the registrant it took over (the standard fundamentals' mergedInto).",
    output: "worker/.runs/desk-company/debt-refinancing.json.",
    destination: "Local file read by desk.companyDebt and desk.debtSummary (the company page, the Screener and the Portfolio page); no production write and no database write.", requirements: ["driveD"], notes: "Runs after the bonds view and both desk company builds of the day. A missing cache folder (D: away), no bonds file, a rating index without a yield, no company with a maturity table or a count of tables that fell by a tenth stops the build and leaves the desk's file as it was. No rating is formed for financial and real estate companies, and no refinancing figure where the rate paid stands above the rating's yield. --dry-run measures without writing.",
  }),
  job({
    id: "desk-forecast-scripts", name: "Forecast scripts: the next quarter's figures", group: "research", mode: "scheduled", cron: "58 5 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("scripts/build-forecast-scripts.mts"), purpose: "Estimate the next quarter's revenue, net income and diluted EPS of every company we hold from what was public before today, with the weight each part has earned on that company (lab set-up ib2), publish the company pages' forecast scripts, keep the day's estimates and score the estimates of the quarters that have since been reported.",
    input: "The desk snapshot (every company we hold, its sector, industry and the analysts' figures), both standard fundamentals (first filed revenue, net income to common, diluted EPS and share count), both price standards' daily files (each company's split index, which puts a share count and a stated EPS on one share basis), the release calendar with its addenda, guidance g3, both insider standards, the desk's fund-holder files, the current Russell 1000 panel (total returns), FINRA's daily short-sale volume, the FRED archive's series of the 36 books of outside measures and the consensus archive, all read-only; the committed lab code under src/engine2/figures, consensus and portfolio.",
    output: "A stamped build under D:/research/alpha-engine/engine/figures/desk (summary.json, companies/<cik>.json) and its pointer current.json; under D:/research/alpha-engine/engine/figures/ib2 the run's summary.json and rows.json, the day's estimates forward/<stamp>.json, never rewritten, and the forward record forward-score.json, counted again from those files on every run.",
    destination: "Local D: files read by desk.companyForecastScript (the owner's card on the company page); no production write and no database write.", requirements: ["driveD"], notes: "Queued after the guidance g3 refresh, the analysts' estimates and the FRED groups of the morning, so it reads the night's standards. Refuses uncommitted lab code. A file error stops the run; more than 12 failed companies or fewer than 1,000 scripts write nothing and leave the pointer where it was; a company the run left out is named and the job ends with an error. An estimate reads only what was usable before its day: a release after yesterday's close enters tomorrow's script. The forward record scores, for each quarter now in the standard, the newest estimate built before its figures were public; a quarter first estimated after its report is kept apart. A scorer that fails ends the job with an error after the build is published. Accuracy only: the set-up runs no return test.",
  }),
  job({
    id: "macro-events-daily", name: "OFAC daily event refresh", group: "research", mode: "scheduled", cron: "40 5 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/macro-events-fetch.mts", ["--pages", "1"]), purpose: "Merge the latest official OFAC Recent Actions page into forward-only event history.",
    input: "OFAC Recent Actions HTML and the existing normalized event archive.", output: "manifest-events.json and idempotent ofac-events.json with publication-day availability.",
    destination: "Local macro archive only; no production write.", requirements: ["network", "driveD"], notes: "Uses the current HTML endpoint, not the retired RSS feed. Zero new events is valid; an empty parsed page fails closed.",
  }),
  job({
    id: "macro-manifest-qa", name: "Macro manifest and availability QA", group: "research", mode: "scheduled", cron: "55 5 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/macro-manifest-qa.mts"), purpose: "Audit raw hashes, required series, normalized row counts, duplicates, availability inversions and the 2000+ research window every day.",
    input: "Current FRED and OFAC manifests and normalized artifacts on D:.", output: "worker/.runs/macro-manifest-qa.json with pass, warn or fail evidence.",
    destination: "Local fail-closed QA gate only.", requirements: ["driveD"], notes: "Independent of the weekly FRED parent so daily OFAC changes are audited daily and a failed collector cannot suppress QA.",
  }),
  job({
    id: "company-exposure-evidence", name: "Company macro exposure evidence", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["research-series"],
    ...npx("scripts/build-company-exposure.mts", ["--universe", "research-universe-50.json"]), purpose: "Materialize debt, interest, fuel, oil and geography exposure only from aligned canonical SEC evidence.",
    input: "Local canonical series and the 50-name research universe.", output: "company-exposures.json and .md with availability, period alignment, missing and stale flags.",
    destination: "Local static evidence only; no production write.", requirements: ["mysql", "review"], notes: "Runs after current research factors so scenario inputs cannot silently use an older fundamental snapshot.",
  }),
  job({
    id: "pilot-exposure-evidence", name: "Pilot SEC exposure evidence refresh", group: "research", mode: "scheduled", cron: "5 6 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("scripts/build-pilot-exposure-evidence.mts"), purpose: "Refresh DAL, RCL, CVX, COP and PFE exposure evidence from fresh SEC companyfacts without sector inference.",
    input: "SEC companyfacts and exact exposure concepts for the five pilot companies.", output: "pilot-exposure-evidence.json and .md with concept, period, source hash and availability lineage.",
    destination: "Local static evidence only; no production write.", requirements: ["network", "driveD", "review"], notes: "Missing geography and hedge evidence stays missing. Fresh SEC facts are collected locally only.",
  }),
  job({
    id: "macro-scenarios", name: "Availability-anchored macro scenarios", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["macro-manifest-qa", "company-exposure-evidence", "pilot-exposure-evidence", "macro-transmission-atlas"],
    ...npx("scripts/build-macro-scenarios.mts"), purpose: "Recompute rate, oil, USD and credit scenarios after QA, current SEC exposure evidence and the day's Macro Transmission Atlas (the scenarios read its measured responses).",
    input: "Normalized FRED baselines, pilot evidence, company exposures and the Macro Transmission Atlas.", output: "macro-scenarios.json and .md with formulas, provenance and computability status.",
    destination: "Local Scenario Lab only; no production write.", requirements: ["driveD", "review"], notes: "Upper bounds and gross exposure are not profit forecasts. Missing or stale evidence remains historical-only or not computable.",
  }),
  job({
    id: "shock-calibration", name: "Historical macro shock calibration", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["macro-manifest-qa"],
    ...npx("scripts/build-shock-calibration.mts"), purpose: "Calibrate historical shock percentiles and moving-block confidence intervals after manifest QA.",
    input: "Normalized FRED history with availability and vintages.", output: "shock-calibration.json and .md with p50/p75/p90/p95/p99 and CI95.",
    destination: "Local Scenario Lab only; no production write.", requirements: ["driveD", "review"], notes: "Uses latest eligible vintages as of the report cutoff for calibration, explicitly separate from the event study's first-release policy.",
  }),
  job({
    id: "macro-event-study", name: "OFAC first-release macro event study", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["macro-manifest-qa"],
    ...npx("scripts/build-macro-event-study.mts"), purpose: "Measure first-release macro responses to eligible OFAC events with chronological discovery and out-of-sample evidence.",
    input: "Normalized OFAC events and DGS10, WTI, broad USD and high-yield OAS first-release observations.", output: "macro-event-study.json and .md with 1/5/21/63-observation changes and moving-block CI95.",
    destination: "Local research artifact only; no production write or probability promotion.", requirements: ["driveD", "review"], notes: "Baseline must be known at event eligibility and outcomes start on the next observation day. No directional forecast is inferred.",
  }),
  job({
    id: "macro-transmission-atlas", name: "Macro Transmission Atlas", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["macro-event-study", "research-series"],
    ...npx("scripts/build-macro-transmission-atlas.mts"), purpose: "Estimate company-level macro transmission with point-in-time SEC exposure, market-model returns and frozen discovery-only OOS evaluation.",
    input: "First-release macro event observations, canonical series, daily company and SPY prices.", output: "macro-transmission-atlas.json and .md with sector FE interactions, event-bootstrap CI95 and OOS metrics.",
    destination: "Local research artifact only; no production write or probability promotion.", requirements: ["mysql", "driveD", "review"], notes: "Exposure must be available and non-stale at event eligibility. Debt burden is a proxy, not a floating-rate share. OOS coefficients are never refit.",
  }),
  job({
    // after both evening chains (prices → analytics, chains → feature lab), so the app shows the day's close the same
    // evening; the 06:00 expectations report is compiled by the next build instead of holding every build until 06:00
    id: "ui-production-build", name: "Production UI rebuild", group: "delivery", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["schwab-daily-bars", "schwab-feature-lab"],
    executable: "npm", args: ["run", "build"], command: "npm run build", purpose: "Compile newly generated static snapshots and the server into dist for normal production-mode operation.",
    input: "Current source and freshly generated report artifacts.", output: "dist/public and dist/boot.js.",
    destination: "Local production server files only; no cloud deployment.", requirements: ["review"], notes: "Required for application code or generated TypeScript changes, not for a Schwab-only JSON refresh. Not required for npm run dev; restart production only when server behavior changes.",
  }),
  job({
    id: "daily-digest", name: "Local morning brief", group: "live", mode: "paused", cron: "15 7 * * *", defaultEnabled: false, dependsOn: [],
    ...npx("scripts/daily-digest.mts", ["--hours", "36"]), purpose: "Summarize the last 36 hours of actual local signals into a short owner brief.",
    input: "Local signals, local Ollama and the currently configured model.", output: "One morning digest with model and window metadata.",
    destination: "Local only; no production push.", requirements: ["server", "gpu", "mysql"], notes: "Paused on 2026-11-24: the owner paused the morning brief and the local model is stopped, so the job failed every morning; its only reader, the classic dashboard, is gone. SEC facts and crowd comments stay separate. An empty signal window exits successfully without generating filler.",
  }),
  job({
    id: "daily-operations-report", name: "Daily operations health report", group: "maintenance", mode: "scheduled", cron: "20 7 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("scripts/build-daily-operations-report.mts"), purpose: "Record scheduler health, same-day Schwab evidence, job failures and pending automation in one owner-only static report.",
    input: "Persistent scheduler state, current registry configuration and credential-free Schwab report summaries.", output: "daily-operations.json and .md in public/reports and an existing dist/public/reports bundle.",
    destination: "Local daily-operations.json and .md, read by the Operations page; no production push (off since 2026-11-13).", requirements: [], notes: "Runs independently after the morning jobs so failed parents cannot suppress the health report. A critical report is evidence, not a scheduler process failure; its push failure still marks the job error.",
  }),
  job({
    id: "data-health", name: "Data health and quarantine", group: "maintenance", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["research-series", "schwab-daily-bars", "edgar-exhibits-daily", "schwab-feature-lab"],
    ...npx("scripts/build-data-health.mts"), purpose: "Check price, filing, extraction and option inputs and record point-in-time quarantine evidence without rewriting data.",
    input: "Local prices, facts, series_points, K06 calendar, extraction results and Dolt option features.", output: "public/reports/data-health.json and .md plus research/engine/quarantine.json with per-check evidence, and an existing dist/public/reports bundle.",
    destination: "Local read-only QA artifacts; no production write, schema change or retroactive data removal.", requirements: ["mysql", "driveD", "review"], notes: "All option snapshots receive spot/IV checks; parity strikes are checked on monthly first trading dates and the latest date through the Dolt clone.",
  }),
  job({
    id: "run-log-retention", name: "Run log retention", group: "maintenance", mode: "scheduled", cron: "20 3 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("scripts/prune-run-logs.mts", ["--days", "14"]), purpose: "Remove the scheduler's per-run log files older than 14 days.",
    input: "worker/.runs/<epoch ms>-<job id>.log files and their modification times.", output: "One line with the counts and megabytes removed and kept.",
    destination: "Local worker/.runs only.", requirements: [], notes: "Only files named like a run log are touched. The scheduler log, the server log, state files and run folders stay. --dry counts without deleting.",
  }),
  job({
    id: "weekly-coverage-report", name: "Weekly coverage and drift report", group: "maintenance", mode: "scheduled", cron: "45 7 * * 1", defaultEnabled: true, dependsOn: ["daily-operations-report"],
    ...npx("scripts/build-weekly-coverage.mts"), purpose: "Compare the latest two inventory snapshots per table with row deltas, content hashes and latest dates.",
    input: "The current reviewed inventory and the previous local inventory snapshot.", output: "weekly-coverage.json and .md with per-table counts, deltas and hash drift.",
    destination: "Local weekly-coverage.json and .md, read by the Operations page; no production push (off since 2026-11-13).", requirements: [], notes: "Baseline-missing is explicit, never a zero-coverage claim. Decreases and hash drift remain visible. The report is operational evidence, not a model evaluation.",
  }),
  job({
    id: "13f-refresh", name: "13F holdings and full-book refresh", group: "fundamentals", mode: "scheduled", cron: "0 5 * * 1,4", defaultEnabled: true, dependsOn: [],
    ...npx("scripts/13f-refresh.mts", ["--quarters", "4"]), purpose: "Check recent 13F-HR filings and amendments without repeating the full historical build.",
    input: "worker/funds-13f.json, SEC XML, cached CUSIP mappings and OpenFIGI only for unknown securities.", output: "fund_quarters, fund_holdings and deterministic share/full-book-weight events for the latest four quarters.",
    destination: "Local MySQL; production transfer is a separate reviewed manual job.", requirements: ["network", "mysql", "driveD"], notes: "Monday and Thursday checks are sufficient for a quarterly disclosure source with a long filing lag. No LLM is used.",
  }),
  job({
    id: "fund-books-fetch", name: "Fund books: new 13F reports", group: "fundamentals", mode: "scheduled", cron: "30 21 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("scripts/fetch-13f-cache.mts", ["--all-cached", "--since-days", "400"]), purpose: "Cache the 13F reports and amendments the fund books' funds filed for the last four quarter ends.",
    input: "SEC submissions (only the pages that reach the start date) and filing documents, for every fund with a folder in worker/cache/13f.", output: "worker/cache/13f/<fund CIK>/<accession>.xml and .primary.xml (on D:); summary.json and todo.jsonl under D:/research/alpha-engine/fund-books/fetch/<UTC stamp>.",
    destination: "Local raw cache only; no database write and no production write.", requirements: ["network", "driveD"], notes: "A file already cached is never fetched again. A fund or filing that fails is tried twice more, listed in todo.jsonl and skipped, with one more pass after the main pass; only the cache off D:, an SEC refusal or no fund listed at all fail the job. About 360 SEC requests on a day without new reports.",
  }),
  job({
    id: "fund-books", name: "Fund books: quarter-end books", group: "fundamentals", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["fund-books-fetch"],
    ...npx("scripts/build-fund-books.mts", [], LARGE_HEAP), purpose: "Rebuild the funds' quarter-end books from the cached 13F tables, so new reports reach the Flows pages.",
    input: "worker/cache/13f (tables and cover pages), the standard prices (D:/research/alpha-engine/prices/std: a standard company's filed prices are matched against its as-traded closes on today's share basis), the newest Russell 1000 Yahoo actions run (D:/research/alpha-engine/prices/yahoo: closes with Yahoo's listed distributions undone, for a company Schwab's history leaves without a clean level and for a Russell company's older CUSIP), the SEC submissions files of the event calendar (D:/research/alpha-engine/engine/events/sec-submissions: former names, which tell an older CUSIP of the company from another company's) and, read-only, the database (cusip_map, companies, prices).", output: "D:/research/alpha-engine/fund-books: filings/<fund CIK>/<accession>.json, quarters/<quarter>.json, manifest.json.",
    destination: "Local files on D:; no database write and no production write.", requirements: ["mysql", "driveD"], notes: "A filing whose reader version and source files are unchanged is reused, so a day without new reports takes about two minutes. A missing cache or output drive stops the run; finished filings are kept.",
  }),
  job({
    id: "fund-flows", name: "Fund books: flows for the desk", group: "fundamentals", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["fund-books"],
    ...npx("scripts/build-fund-flows.mts", [], LARGE_HEAP), purpose: "Rebuild the desk's fund flows (Flows hall, money map, fund and company pages) from the fund books.",
    input: "The fund books on D: (schema-checked against their manifest) and, read-only, the database (companies, prices, macro_points, fund names and tiers).", output: "worker/.runs/desk-flows/overview.json, fund/<cik>.json, company/<cik>.json and accumulation.json (the Ownership page's ranking), written atomically and read by the desk.",
    destination: "Local files read by the desk; no database write and no production write.", requirements: ["mysql", "driveD"], notes: "Runs after every book rebuild, so what followed the money also moves with the latest prices (Stooq history, then Schwab bars). 12 to 20 minutes.",
  }),
  job({
    id: "schwab-refresh-manual", name: "Schwab token keepalive", group: "maintenance", mode: "scheduled", cron: "0 2 */2 * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/schwab-refresh.mts"), purpose: "Rotate the access and refresh tokens every two days so the seven-day refresh-token window does not expire during normal unattended operation.",
    input: "Local refresh token and Schwab client credentials available in the scheduler process environment.", output: "Updated local token file and an AAPL HTTP smoke result; no token values in the UI.",
    destination: "Local credential store only.", requirements: ["network"], notes: "Browser authorization is needed only after revocation, credential/app changes or an outage long enough to lose the refresh window. The daily collector also refreshes an expired access token when credentials are available.",
  }),
  job({
    id: "flow-insiders", name: "Money map: insiders", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["std-insiders-refresh"],
    ...npx("scripts/build-flow-insiders.mts"), purpose: "Rebuild the money map's Insiders group: per quarter, the largest open-market buyers and sellers of their own company's shares.",
    input: "The insider standard's published build as files (D:/research/alpha-engine/insiders/std/current.json), which the nightly gated refresh writes; the research database is not read.", output: "worker/.runs/desk-flows/insiders.json, read by desk.flowsInsiders.",
    destination: "Local file read by the desk; no production write and no database write.", requirements: ["driveD"], notes: "The owner's request of 2026-11-26. Runs after every insider refresh (Monday to Saturday), in about ten seconds. Consumer rules of the standard: open-market P and S lines, no flagged or duplicate lines, related owners' repeats counted once. A line that does not read is left out and named in the file and the log (damagedLines), never guessed at.",
  }),
  job({
    id: "congress-house-daily", name: "Congress: House transaction reports", group: "research", mode: "scheduled", cron: "45 3 * * *", defaultEnabled: true, dependsOn: [],
    ...npx("worker/congress-house.mts", ["--daily"]), purpose: "Collect the House members' new periodic transaction reports: this year's and last year's index read again, new PDFs downloaded.",
    input: "The House Clerk's public yearly index (YYYYFD.zip) and PTR PDFs, one request a second.", output: "D:/research/alpha-engine/people/congress/house: a changed index as a new dated ZIP beside the old one (never written over), new PDFs, the year manifests and summary-daily.json.",
    destination: "Local raw archive on D:; no production write and no database write.", requirements: ["network", "driveD"], notes: "The owner's request of 2026-11-26 (\"schedule the politicians builder nightly\"). A report that fails gets its retries, goes to house-todo.jsonl and is skipped; after five attempts it is not retried; it never fails the run (the collector skip rule). About 15 s when nothing is new.",
  }),
  job({
    id: "congress-senate-daily", name: "Congress: Senate transaction reports", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["congress-house-daily"],
    ...npx("worker/congress-senate.mts", ["--daily"]), purpose: "Collect the senators' new periodic transaction reports from the Senate's public eFD search.",
    input: "Senate eFD public search (the statutory agreement accepted in memory) and the report pages, one request every 3 s.", output: "D:/research/alpha-engine/people/congress/senate: the index pages of the run, new report HTML (or PDF and images for paper filings), the manifest and summary.json.",
    destination: "Local raw archive on D:; no production write and no database write.", requirements: ["network", "driveD"], notes: "Runs after the House job. About 4 minutes (the whole index is paged each night). A report that fails is retried on later nights up to five attempts and stays in senate-todo.jsonl; it never fails the run; 403/429 or three transport failures in a row still stop it.",
  }),
  job({
    id: "congress-parse-daily", name: "Congress: parse new reports", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["congress-senate-daily"],
    ...npx("worker/congress-parse.mts", ["--no-combined"]), purpose: "Parse the new House PDFs and Senate pages into their per-report checkpoints with the accepted parsers.",
    input: "The stored reports on D: and the company index (D:/research/alpha-engine/news/lookup/company-index.json); no network.", output: "One parsed JSON per new report under house/<year>/parsed and senate/parsed; no combined trades file (a reviewed run writes that).",
    destination: "Local files on D:; no production write and no database write.", requirements: ["driveD"], notes: "Reports already parsed by the same parser version are skipped, so a night without news takes about 10 s. Scanned paper filings are listed, not read.",
  }),
  job({
    id: "flow-politicians", name: "Money map: politicians", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["congress-parse-daily"],
    ...npx("scripts/build-flow-politicians.mts"), purpose: "Rebuild the money map's Politicians group: per quarter, the members of Congress with the largest stock trades in our companies.",
    input: "The accepted Congress trades (K34.1 resolution file, its SHA-256 checked) plus the reports parsed since, resolved the same way.", output: "worker/.runs/desk-flows/politicians.json, read by desk.flowsPoliticians (newerReports counts what is not in the accepted file).",
    destination: "Local file read by the desk; no production write and no database write.", requirements: ["driveD"], notes: "The owner's request of 2026-11-26. Listed stock only, amounts as the reported ranges, re-filed rows counted once, restricted-stock awards left out. About 5 s.",
  }),
  job({
    id: "flow-trading", name: "Money map: how it trades", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["schwab-daily-bars"],
    ...npx("scripts/build-flow-trading.mts"), purpose: "Rebuild the money map's trading layer and the company pages' trading strip and measured peers after the evening prices: dollar volume per company, sector and market, week by week against each company's usual day, and the ETF money flows from share counts (owner's request of 2026-11-28).",
    input: "Local MySQL prices (Schwab daily bars, read only); worker/.runs/desk-flows/overview.json; the newest lab volume-flows peers (D:/research/alpha-engine/flows/daily/<stamp>/peers.json); the daily quote archive and etf-shares.jsonl for ETF share counts.", output: "worker/.runs/desk-flows/trading.json and trading/<cik>.json, read by desk.flowsTrading and desk.flowsTradingCompany.",
    destination: "Local files read by the desk; no production write and no database write.", requirements: ["mysql", "driveD"], notes: "About 20 s. Trading has no direction (a daily bar cannot split buying from selling); the only real money in and out is the ETF share counts. Peers are measured quarterly in the lab (daily_flows.py), not by this job.",
  }),
  job({
    id: "flow-activists", name: "Money map: activists (Schedule 13D)", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["edgar-fetch-daily"],
    ...npx("scripts/build-flow-activists.mts"), purpose: "Rebuild the money map's Activists group: the Schedule 13D stakes of more than 5% in our companies, per quarter, new, raised, cut or below 5%.",
    input: "The 13D filings the nightly SEC fetch keeps under worker/cache/edgar (no download), the CUSIP map of index-membership and the flows overview's companies.", output: "worker/.runs/desk-flows/activists.json, read by desk.flowsActivists.",
    destination: "Local file read by the desk; no production write and no database write.", requirements: ["driveD"], notes: "The owner's request of 2026-11-26. Runs after the nightly SEC fetch, in about a minute. A filing's company is its cover's CUSIP, else the issuer's name against the folder it sits in; each accession is counted once.",
  }),
  job({
    id: "desk-company-r1000", name: "Desk company files · Russell 1000 outside the S&P 500", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["edgar-fetch-daily", "std-fundamentals-r1000-refresh", "r1000-insiders-refresh"],
    ...npx("scripts/build-desk-company.mts", ["--source-pointer", "D:/research/alpha-engine/fundamentals/standard-r1000/current.json", "--calendar-files", "filings-r1000.jsonl", "--insiders-pointer", "D:/research/alpha-engine/insiders/r1000/current.json", "--no-insider-market", "--out", "worker/.runs/desk-company-r1000"]),
    purpose: "Rebuild the per-company files of the Russell 1000 companies outside the S&P 500 (statements, insider transactions, the filings list, and splits and dividends from Yahoo's corporate actions, whose splits also set the statements' share basis) into their own folder, which the desk reads after the S&P folder.",
    input: "The published Russell standard fundamentals and insiders, the Russell release calendar (filings-r1000.jsonl), the nightly SEC cache's manifests and the newest weekly Yahoo corporate-actions archive of the Russell universe (job yahoo-actions-r1000-weekly; a split the filed share counts contradict becomes a distribution).", output: "worker/.runs/desk-company-r1000 (statements/, insiders/, filings/, actions/, index.json and the other across-company files, which nothing reads). No Russell insiders-market.json is written.",
    destination: "Local files read by the desk procedures; no production write.", requirements: ["driveD"], notes: "Added 2026-12-01 (owner: Russell 1000 on the desk). K37 follows the gated Russell insider pointer. --no-insider-market is deliberate: api/services/desk-company-files.ts falls back per company only, and the S&P Ownership page keeps the S&P market file. No guidance, holders or actions yet (no Russell rows in those standards; no standard price files, so no splits and no per-share yearly figures).",
  }),
  job({
    id: "desk-company-statements", name: "Desk company files", group: "research", mode: "scheduled", cron: null, defaultEnabled: true, dependsOn: ["edgar-fetch-daily"],
    ...npx("scripts/build-desk-company.mts"), purpose: "Rebuild the per-company files behind the desk from the research standards and the nightly SEC cache: statements, guidance history, splits and dividends, holders, insiders, and the filings list with the Today page's feed.",
    input: "On D:, the standards' own files (fundamentals, guidance, daily prices, 13F holders, insiders, adjusted earnings a8 and the figures standard f1 its pointer names), SEC companyfacts in the nightly cache (a fiscal year's EPS), the release calendar, and the manifests the nightly SEC fetch keeps beside the cached documents. The research database is not read.", output: "worker/.runs/desk-company: one file per company and kind, the cross-company files (insiders-market, guidance-market, screen, filings-latest) and index.json with the versions used and a content hash.",
    destination: "Local files read by the desk procedures; no production write.", requirements: ["driveD"], notes: "Runs after the nightly SEC fetch so the filings list and the Today feed carry yesterday's filings; the standards themselves change only when a new build is accepted. A missing or incomplete source stops the build and leaves the previous files in place. --dry-run measures without writing.",
  }),
  job({
    id: "research-reconciliation", name: "Read-only research reconciliation", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("scripts/research-reconciliation.mts"), purpose: "Reconcile facts, series, factors, prices and per-CIK lineage without changing data.",
    input: "Current local DB and research-universe-53.json compatibility baseline.", output: "Coverage and lineage issues; strict failure remains a deliberate manual gate.",
    destination: "Console/log only.", requirements: ["mysql", "review"], notes: "Use --strict manually only after the known registry decision is resolved.",
  }),
  job({
    id: "fundamental-integrity-audit", name: "Fundamental integrity and continuity audit", group: "fundamentals", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("scripts/fundamental-integrity-audit.mts"), purpose: "Fail closed on duplicates, unit conflicts, missing periods, availability inversions, continuity gaps and factor-before-fact without modifying the database.",
    input: "Local facts, series_points, factor_points, company registry and research-universe-50.json.", output: "public/reports/fundamental-integrity.json and .md with CIK, concept, period and accession evidence plus explicit omitted-issue counts.",
    destination: "Read-only QA report; no repairs, deletions or silent interpolation.", requirements: ["mysql", "review"], notes: "Run with --strict to block the next research stage on any error. Warnings retain unit changes, irregular durations, revision outliers and concept coverage gaps for review.",
  }),
  job({
    id: "edgar-gap-analysis", name: "EDGAR coverage and continuity gap analysis", group: "fundamentals", mode: "manual", cron: null, defaultEnabled: false, dependsOn: ["fundamental-integrity-audit"],
    ...npx("scripts/edgar-gap-analysis.mts"), purpose: "Group integrity findings by era, concept and unique missing quarter rather than treating all history as equally repairable.",
    input: "public/reports/fundamental-integrity.json with periodEnd >= 2000-01-01.", output: "edgar-coverage-gaps.json and .md with era/type/CIK summaries, deduplicated missing quarters and remediation guidance.",
    destination: "Read-only EDGAR remediation manifest.", requirements: ["review"], notes: "Pre-2000 findings are excluded. Recent gaps trigger EDGAR refresh; historical gaps are not blindly backfilled with current-provider data.",
  }),
  job({
    id: "schwab-fundamental-gap-map", name: "Schwab fundamental gap mapping", group: "fundamentals", mode: "manual", cron: null, defaultEnabled: false, dependsOn: ["edgar-gap-analysis", "schwab-context-hourly"],
    ...npx("scripts/schwab-fundamental-gap-map.mts"), purpose: "Map EDGAR concept gaps to direct, derived and unsupported Schwab fundamental candidates without fabricating XBRL replacements.",
    input: "edgar-coverage-gaps.json, schwab-context.json and the 50-name ticker registry.", output: "schwab-fundamental-gap-map.json and .md with per-concept fields, formulas and vintage-equivalence warnings.",
    destination: "Read-only candidate map for a later reviewed repair plan.", requirements: ["review"], notes: "Direct fields are current metadata, not vintage replacements. Derived formulas are approximate; unsupported concepts stay missing.",
  }),
  job({
    id: "remediate-company", name: "Per-company EDGAR remediation and Schwab fallback", group: "fundamentals", mode: "manual", cron: null, defaultEnabled: false, dependsOn: ["schwab-context-hourly"],
    ...npx("scripts/remediate-company.mts"), purpose: "Run a bounded EDGAR refresh, uncapped per-company integrity audit and only then a defensible Schwab fallback candidate map.",
    input: "One --ticker, EDGAR cache, local facts/series/factors and Schwab instrument profile.", output: "public/reports/remediation/<ticker>.json with stages, errors, recent gaps, availability inversions, candidates and next action.",
    destination: "Local reviewed remediation plan; no automatic value insertion or production sync.", requirements: ["network", "server", "mysql", "driveD", "review"], notes: "Default dry-run. Use --apply for EDGAR network refresh and --strict to fail on remaining errors. One ticker per run; no hidden retries.",
  }),
  job({
    id: "dolthub-export", name: "DoltHub historical option export", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("worker/dolthub-export.mts"), purpose: "Resume the free historical chain export without confusing Dolt with MySQL or SEC fundamentals.",
    input: "Local Dolt CLI and DoltHub option database.", output: "One CSV per ticker/year with hashes and resumable error manifests on D:.",
    destination: "D:-only historical research archive.", requirements: ["network", "driveD"], notes: "Long manual backfill; not a daily job because the historical source does not require nightly recollection.",
  }),
  job({
    id: "dolthub-validate", name: "DoltHub export validation", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: ["dolthub-export"],
    ...npx("worker/dolthub-export-validate.mts"), purpose: "Validate every exported batch, schema, date range, hash and duplicate contract key.",
    input: "DoltHub CSV batches and manifest.", output: "Fail-closed validation report.",
    destination: "Local QA artifact.", requirements: ["driveD", "review"], notes: "Run after export completion or resume; a partial export remains visible as partial.",
  }),
  job({
    id: "dolthub-features", name: "Historical option feature materialization", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: ["dolthub-validate"],
    ...npx("worker/dolthub-features.mts"), purpose: "Materialize schema-v2 per-date features using actual DTE and point-in-time spot lookups.",
    input: "Validated historical CSV and price history.", output: "JSONL option feature snapshots with resume-by-schema manifest.",
    destination: "Local historical feature archive.", requirements: ["driveD"], notes: "Old schemas fail instead of silently producing unusable expected-move data.",
  }),
  job({
    id: "dolthub-research", name: "Preregistered option hypothesis research", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: ["dolthub-features"],
    ...npx("worker/dolthub-research.mts"), purpose: "Run frozen ATM IV, term slope, skew and VRP tests with independent universes and FDR.",
    input: "Historical features, frozen protocol and price labels.", output: "Dated evidence, robustness and multiple-testing results.",
    destination: "Local research artifacts only.", requirements: ["driveD", "review"], notes: "The sealed holdout is not a tuning set.",
  }),
  job({
    id: "expected-move-calibration", name: "Expected-move calibration", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: ["dolthub-features"],
    ...npx("worker/dolthub-expected-move.mts"), purpose: "Compare ATM-IV expected move with RV20 using actual DTE and dollar-denominated realized moves.",
    input: "Schema-v2 option features and forward prices.", output: "Coverage, MAE, RMSE and actual/expected calibration ratios.",
    destination: "Local research artifact.", requirements: ["driveD", "review"], notes: "Supports volatility sizing, not directional accuracy claims.",
  }),
  job({
    id: "volatility-target-replay", name: "Volatility-target historical replay", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: ["dolthub-features"],
    ...npx("worker/dolthub-vol-target.mts"), purpose: "Replay the frozen risk-scalar policy with next-close entry, costs, independent universes and robustness checks.",
    input: "Historical options, prices and vol-target-protocol.json.", output: "Drawdown, volatility, Sharpe and paired net-return evidence.",
    destination: "Local research artifact.", requirements: ["driveD", "review"], notes: "Risk reduction is not automatically return alpha.",
  }),
  job({
    id: "price-archive-import", name: "Stooq price archive import", group: "maintenance", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    executable: null, args: [], command: "npx tsx scripts/import-research-prices-file.mts --file D:\\path\\to\\prices.zip", purpose: "Refresh daily adjusted prices from an explicitly chosen local archive when automated free delivery is unavailable.",
    input: "Operator-supplied Stooq-compatible ZIP on D:.", output: "Upserted daily bars with missing-ticker reporting.",
    destination: "Local MySQL; no browser storage credential required.", requirements: ["mysql", "driveD", "review"], notes: "Not UI-runnable because the operator must supply and review a real file path. Run research-factors afterward.",
  }),
  job({
    id: "signals-dry-review", name: "Signals production dry-run", group: "delivery", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("scripts/push-local-signals.mts", ["--source", "edgar", "--dry"]), purpose: "Preview exactly which new local EDGAR signal rows would leave the machine.",
    input: "Local signals and per-source watermark.", output: "Counts and coverage only; no network delivery.",
    destination: "Review console only.", requirements: ["mysql", "review"], notes: "This is the only signals-push action exposed as UI-runnable.",
  }),
  job({
    id: "facts-dry-review", name: "Facts production dry-run", group: "delivery", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("scripts/push-local-facts.mts", ["--universe", "research-universe-50.json", "--dry"]), purpose: "Preview complete per-CIK facts snapshots before any production transfer.",
    input: "Local facts and the 50-name universe.", output: "Per-company row counts and missing coverage; no production write.",
    destination: "Review console only.", requirements: ["mysql", "review"], notes: "A dry-run is never marked as a successful production synchronization.",
  }),
  job({
    id: "signals-production-push", name: "Reviewed signals production push", group: "delivery", mode: "blocked", cron: null, defaultEnabled: false, dependsOn: ["signals-dry-review"],
    executable: null, args: [], command: "npx tsx scripts/push-local-signals.mts --source edgar", purpose: "Deliver reviewed local EDGAR rows without refetching or rescoring.",
    input: "A reviewed dry-run, current local rows and the existing watermark.", output: "New production signal rows with server receipt timestamps and dedupe protection.",
    destination: "Production only after explicit terminal review.", requirements: ["network", "mysql", "review"], notes: "Deliberately not UI-runnable and never scheduled. Production receives reviewed data only.",
  }),
  job({
    id: "facts-production-push", name: "Reviewed facts production push", group: "delivery", mode: "blocked", cron: null, defaultEnabled: false, dependsOn: ["facts-dry-review"],
    executable: null, args: [], command: "npx tsx scripts/push-local-facts.mts --universe research-universe-50.json", purpose: "Replace reviewed per-CIK production snapshots transactionally.",
    input: "A reviewed dry-run and complete local snapshots.", output: "Production facts replaced per company in 500-row chunks.",
    destination: "Production only after explicit terminal review.", requirements: ["network", "mysql", "review"], notes: "Deliberately not UI-runnable and never scheduled; missing local coverage fails the apply run.",
  }),
  job({
    id: "macro-regime-validation", name: "Independent-universe and macro-regime validation", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("scripts/macro-validation.mts"), purpose: "Challenge AssetGrowth with odd/even CIK universes, sectors and macro regimes instead of relying on one full-sample IC.",
    input: "research-universe-50.json, sector-neutral factor data, macro_points and SPY.", output: "Independent universe, sector, final-holdout and macro-regime strategy evidence.",
    destination: "Console/log research evidence only.", requirements: ["mysql", "review"], notes: "No model or protocol parameters are tuned by this runner.",
  }),
  job({
    id: "sector-portfolio-evaluation", name: "Sector-neutral portfolio evaluation", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("scripts/sector-portfolio-eval.mts"), purpose: "Measure economic long/short performance of sector-neutral asset-growth quintiles at 63 and 126 sessions.",
    input: "research-universe-50.json and sector-neutral factor dataset.", output: "Directional strategy metrics and moving-block confidence intervals.",
    destination: "Console/log research evidence only.", requirements: ["mysql", "review"], notes: "Statistical IC and economic portfolio outcomes are separate gates.",
  }),
  job({
    id: "sector-vol-target-evaluation", name: "Sector volatility-target holdout evaluation", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("scripts/sector-vol-target-eval.mts"), purpose: "Compare the frozen volatility scalar with untreated sector-neutral spreads across development, validation and final holdout.",
    input: "research-universe-50.json and sector-neutral asset-growth data.", output: "Baseline and volatility-target metrics with chronological holdout and confidence intervals.",
    destination: "Console/log research evidence only.", requirements: ["mysql", "review"], notes: "A name-level scalar is not a guarantee of portfolio volatility or return alpha.",
  }),
  job({
    id: "research-protocol-check", name: "Frozen research protocol validation", group: "research", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("scripts/validate-research-protocol.mts"), purpose: "Verify the option hypothesis battery and its freeze hash before using research output.",
    input: "research/option-hypotheses-protocol.json and its SHA256 file.", output: "Schema, uniqueness, window, source-grade and freeze-hash validation.",
    destination: "Console/log only.", requirements: ["review"], notes: "CRLF/LF differences must be resolved as byte-level facts, never by silently changing protocol parameters.",
  }),
  job({
    id: "13f-top300-universe", name: "13F top-300 universe rebuild", group: "fundamentals", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("scripts/build-13f-top300.mts"), purpose: "Rebuild the expanded manager universe by recent full-book reported AUM when explicitly needed.",
    input: "Recent SEC 13F-HR filers, original and amendment information tables, and the curated manager tiers.", output: "worker/funds-13f-top300.json; institutional-only managers do not create position events.",
    destination: "Local tracked universe candidate for review; not a daily job.", requirements: ["network", "driveD", "review"], notes: "Long manual universe maintenance. Review the diff before committing or using it in 13f-refresh.",
  }),
  job({
    id: "coverage-expansion", name: "Research coverage expansion", group: "maintenance", mode: "blocked", cron: null, defaultEnabled: false, dependsOn: [],
    executable: null, args: [], command: "Not scheduled — design a 300+ point-in-time universe with departed/delisted names first", purpose: "Expand research breadth without contaminating results with survivorship or orphan entities.",
    input: "A reviewed universe plan, departed/delisted coverage and daily price freshness.", output: "A future reviewed expansion pipeline; the legacy bootstrap helper is not a nightly command.",
    destination: "Blocked pending universe design.", requirements: ["mysql", "review"], notes: "scripts/expand-coverage.mts remains a legacy curated bootstrap helper, not an acceptable substitute for the 300+ research universe gate.",
  }),
  job({
    id: "signals-note-migration", name: "signals.note migration gate", group: "maintenance", mode: "blocked", cron: null, defaultEnabled: false, dependsOn: ["mysql-backup-restore"],
    executable: null, args: [], command: "Manual reviewed DDL only after backup and restore evidence", purpose: "Apply the prepared VARCHAR(2000) signals.note change only after recovery is proven.",
    input: "Successful MySQL backup/restore, prepared DDL and code compatibility review.", output: "Local migration first; a later separate reviewed production migration.",
    destination: "Blocked by mysql-backup-restore.", requirements: ["mysql", "driveD", "review"], notes: "Never db:push --force and never drop tables.",
  }),
  job({
    id: "schwab-oauth-callback", name: "Schwab OAuth browser authorization", group: "maintenance", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    executable: null, args: [], command: "npx tsx worker/schwab-callback.mts", purpose: "Run the one-shot local HTTPS callback only when a new authorization code is required.",
    input: "Current-session Schwab client credentials, the local development certificate and an interactive browser.", output: "Local token file and AAPL smoke quote; no credentials in logs or browser UI.",
    destination: "Interactive terminal/browser flow, not scheduler-runnable.", requirements: ["network", "review"], notes: "The self-signed certificate is local development only; never disable certificate validation globally.",
  }),
  job({
    id: "options-orats-optional", name: "Optional ORATS option lane", group: "options", mode: "blocked", cron: null, defaultEnabled: false, dependsOn: [],
    executable: null, args: [], command: "Not active — optional worker/options-orats.mts lane requires separately reviewed credentials", purpose: "Keep the optional provider visible without silently enabling a paid or credentialed data path.",
    input: "Separately configured ORATS access and an explicit research need.", output: "Provider-specific snapshots only if manually activated later.",
    destination: "Blocked; no scheduled collection.", requirements: ["network", "driveD", "review"], notes: "Free Schwab, Cboe and DoltHub lanes remain independent; providers are never silently mixed.",
  }),
  job({
    id: "cloud-adhoc-jobs", name: "Legacy cloud ad-hoc job queue", group: "delivery", mode: "blocked", cron: null, defaultEnabled: false, dependsOn: [],
    executable: null, args: [], command: "No home cron — legacy /jobs actions require a separate deliberate review", purpose: "Keep legacy cloud bootstrap, harvest and other queue actions distinct from the home scheduler.",
    input: "A separate owner decision and the existing cloud job queue.", output: "Cloud-side work only; no new default direct-to-production collection is authorized by this registry.",
    destination: "Blocked from home cron.", requirements: ["review"], notes: "The cloud control plane cannot spawn home workers, and the home scheduler does not create legacy cloud jobs.",
  }),
  job({
    id: "mysql-backup-restore", name: "MySQL backup and restore gate", group: "maintenance", mode: "manual", cron: null, defaultEnabled: false, dependsOn: [],
    ...npx("scripts/prod-backup.mts", ["--full", "--source-env", "DATABASE_URL", "--restore-target", "SCRATCH_DATABASE_URL"]), purpose: "Protect the local DB before the signals.note migration or any storage move; the same SELECT-only tooling protects reviewed Expectations staging apply through direct or worker HTTP transport.",
    input: "Local gate: DATABASE_URL plus SCRATCH_DATABASE_URL. Current production: PROD_INGEST_URL, WORKER_KEY and SCRATCH_DATABASE_URL. Optional direct production mode: PROD_DATABASE_URL.", output: "External-root table JSON dumps, per-table hashes, row counts and passing restore-drill evidence.",
    destination: "Manual only; backups outside Git with the last ten retained and pruning only through --prune.", requirements: ["mysql", "driveD", "review"], notes: "Two modes: direct uses the DATABASE_URL command above and closes signals.note only after its own full scratch drill. Via-api is the current production channel: npx tsx scripts/prod-backup.mts --via-api --restore-target SCRATCH_DATABASE_URL, then apply-expectations-reviewed.mts --via-api --backup-id <id>. The server uses worker-key auth, gzip, a 64 MB decompressed guard and no DDL. Direct PROD_DATABASE_URL remains optional. Missing reviewed tables are a separate blocker; db/ddl/031_expectations_reviewed.sql is prepared but never auto-applied.",
  }),
  job({
    id: "schwab-selective-stream", name: "Selective AAPL/SPY streaming", group: "options", mode: "blocked", cron: null, defaultEnabled: false, dependsOn: [],
    executable: null, args: [], command: "Not implemented — M5 only after REST/UI review", purpose: "Add selective quote/trade streaming with heartbeat, lag and stale detection.",
    input: "User Preference authorization, AAPL/SPY only and the official streamer contract.", output: "Local JSONL stream captures and explicit connection state.",
    destination: "Future local streaming lane only.", requirements: ["network", "driveD", "review"], notes: "No full-universe streaming and no production sync. The current User Preference 401 must be resolved first.",
  }),
  job({
    id: "gdelt-frozen", name: "GDELT collector and backfill", group: "live", mode: "frozen", cron: null, defaultEnabled: false, dependsOn: [],
    executable: null, args: [], command: "Frozen — no automated or manual GDELT requests", purpose: "Keep the moratorium visible in the operational registry so nobody accidentally restarts it.",
    input: "None while frozen.", output: "No requests and no new rows.",
    destination: "None.", requirements: ["review"], notes: "The legacy Windows task, if still present, must remain disabled. The scheduler offers no Run control for this entry.",
  }),
];

export const OPERATION_JOB_MAP = Object.fromEntries(OPERATION_JOBS.map((item) => [item.id, item])) as Record<string, OperationJob>;

export interface OperationModule {
  id: string;
  name: string;
  lane: "service" | "collect" | "research" | "review" | "delivery";
  purpose: string;
  normalCommand: string;
  when: string;
  input: string;
  output: string;
  jobId?: string;
}

export const OPERATION_MODULES: OperationModule[] = [
  { id: "production-server", name: "Local production server", lane: "service", purpose: "Normal daily UI and local ingest API.", normalCommand: "$env:NODE_ENV = \"production\"\nnode dist/boot.js", when: "Use for ordinary operation after npm run build. Install the hidden ONLOGON task with worker/home-server-install.ps1; never run it together with the dev server.", input: "dist/public, dist/boot.js and the home .env.", output: "One local application at http://127.0.0.1:3000 and worker/.runs/home-server.log." },
  { id: "dev-server", name: "Development server", lane: "service", purpose: "Coding with hot module reload.", normalCommand: "npm run dev", when: "Use only while developing. Stop the production server first; both compete for port 3000 and can split localhost vs 127.0.0.1.", input: "Current TypeScript source.", output: "HMR development UI and the same local API on port 3000." },
  { id: "scheduler", name: "Operations scheduler", lane: "service", purpose: "The only cron engine for collectors, dependency chains and report builders.", normalCommand: "npx tsx worker/operations-scheduler.mts", when: "Run continuously on the home machine, preferably through the single ONLOGON Windows task from the installer.", input: "worker/.runs/operations-config.json and UI command queue.", output: "One job at a time, persistent next runs, logs and dependency-aware execution." },
  { id: "mysql", name: "Local MySQL", lane: "service", purpose: "Home system of record for collection, scoring and research.", normalCommand: "Windows service — starts with Windows", when: "Must be healthy before facts, factors, digests, research and reviewed push jobs.", input: "Local schema and home DATABASE_URL.", output: "Local facts, signals, prices, holdings and research points." },
  { id: "ollama", name: "Local Ollama", lane: "service", purpose: "GPU inference without cloud LLM charges.", normalCommand: "ollama serve\n# health: ollama ps", when: "Required only for tone, cohort extraction and daily digest. Collectors that do not use a model do not wait for it.", input: "qwen3.5:9b and the existing model configuration.", output: "Local model responses; no API key enters the browser." },
  { id: "collectors", name: "Home collectors", lane: "collect", purpose: "Fetch public/provider data with local provenance and availability timestamps.", normalCommand: "Scheduled from Jobs & schedules", when: "After network services are healthy; Schwab and EDGAR are independent, while the scheduler prevents accidental overlap.", input: "SEC, Schwab, Stocktwits and 13F sources.", output: "Raw cache plus local reviewed-ingest candidates.", jobId: "edgar-fetch-daily" },
  { id: "research", name: "Research and report builders", lane: "research", purpose: "Materialize series, factors, normalized options and owner-only static reports.", normalCommand: "Dependency-triggered after collectors", when: "Only after parent jobs succeed; research evaluations remain manual.", input: "Local DB and validated raw snapshots.", output: "factor_points, market-data snapshots, Analytics and Expectations artifacts.", jobId: "research-series" },
  { id: "review", name: "Owner review", lane: "review", purpose: "Check coverage, evidence, QA and dry-run payloads before anything leaves home.", normalCommand: "Open /workers → Delivery dry-runs", when: "After collection/research and before every production apply command.", input: "Local UI, benchmark, reconciliation and dry-run output.", output: "A human review decision; no automatic approval bit.", jobId: "signals-dry-review" },
  { id: "production-outbox", name: "Worker operational outbox", lane: "delivery", purpose: "Push only QA-passed operational outputs after successful scheduled jobs.", normalCommand: "npx tsx worker/prod-push.mts --kind pricesDaily --from 2026-11-07", when: "Automatically after exit-ok for Schwab prices/context, FRED vintages and daily operations. One retry with backoff; failure marks the job error. Manual triggers do not auto-push; use this explicit backfill command instead.", input: "INGEST_URL, WORKER_KEY and local Schwab/FRED/operations artifacts.", output: "pricesDaily, macroPoints and whitelisted reportFile payloads; raw option chains never leave home.", jobId: "schwab-fetch-daily" },
  { id: "production", name: "Cloud control plane", lane: "delivery", purpose: "Receive operational outbox data and separately reviewed derived artifacts.", normalCommand: "Manual reviewed apply for derived artifacts; automatic /api/worker/ingest only for the declared operational lane", when: "Automatic push is limited to the declared operational outputs. Expectations, canonical series, factors and other derived artifacts remain reviewed/pinned and are not auto-pushed.", input: "Operational QA-passed outputs or separately reviewed packages.", output: "Production records with exact-key dedupe, conflict refusal and fresher DB/static report selection.", jobId: "signals-production-push" },
];

export const OPERATION_GROUPS: { id: OperationGroup | "all"; name: string }[] = [
  { id: "all", name: "All jobs" },
  { id: "live", name: "Live pulse" },
  { id: "sec", name: "SEC & tone" },
  { id: "fundamentals", name: "Fundamentals & 13F" },
  { id: "options", name: "Options & Schwab" },
  { id: "expectations", name: "Expectations" },
  { id: "research", name: "Research" },
  { id: "delivery", name: "Review & delivery" },
  { id: "maintenance", name: "Maintenance" },
];
