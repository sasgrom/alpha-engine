/**
 * The check of the forecast scripts' desk build before the job reports it (alpha-engine-lab
 * src/engine2/figures/forecast_scripts.py, set-up ib2). The lab's build is checked, not trusted: a build of another day,
 * set-up or schema, or with too few scripts, is an error, and so is a company the run left out.
 */
import { DESK_FORECAST_SCRIPT_SCHEMA_VERSION } from "@contracts/desk-forecast-script";

export const FORECAST_SCRIPTS_SETUP = "ib2";
/** A build of every company holds about 1,170 scripts; the lab publishes none below this. */
export const FORECAST_SCRIPTS_MIN = 1000;

export interface ForecastScriptsSummary {
  schemaVersion: number;
  setup: string;
  /** The local day whose earlier dates the estimates read. */
  asOf: string;
  builtAt: string;
  /** Scripts in the build. */
  companies: number;
  counts: {
    companies: number; withTarget: number; withRevenue: number; withEps: number; guidedNow: number; withAnalysts: number; awaited: number;
    /** Companies whose revenue estimate starts from another statement of theirs: the quarter's growth, the year's
     * revenue or the year's growth (set-up ib2, section 13). Builds before it do not hold the count. */
    saidNow?: number;
    /** Companies whose margin starts from the EPS they stated: the quarter's, the fiscal year's at its last quarter,
     * or the quarter's on the company's own basis (set-up ib2, section 15). Builds before it do not hold the count. */
    earnedNow?: number;
    /** Companies with a gross and with an operating margin estimate (set-up ib2, section 17). Builds before it do not
     * hold the counts. */
    withGrossMargin?: number;
    withOperatingMargin?: number;
    /** Companies whose revenue estimate stands more than 0.25 (log) from the analysts' figure. */
    farFromAnalysts: number;
    /** Companies whose net income stood above the revenue itself in two or more of the last 8 quarters (any one before set-up
     * ib2, section 21): no margin is estimated for them. */
    marginUnstable: number;
  };
  /** Companies the run left out, with the error each ended on. */
  failed?: { ticker: string; step: string; error: string }[];
}

/** The job's one line for a build that holds; throws with the reason for one that does not. */
export function forecastScriptsLine(summary: ForecastScriptsSummary, today: string): string {
  if (summary.setup !== FORECAST_SCRIPTS_SETUP) throw new Error(`Forecast scripts: the build is of set-up ${summary.setup}, not ${FORECAST_SCRIPTS_SETUP}`);
  if (summary.schemaVersion !== DESK_FORECAST_SCRIPT_SCHEMA_VERSION) throw new Error(`Forecast scripts: the build has schema ${summary.schemaVersion}, not ${DESK_FORECAST_SCRIPT_SCHEMA_VERSION}`);
  if (summary.asOf !== today) throw new Error(`Forecast scripts: the published build reads ${summary.asOf}, not today (${today}); the run did not publish`);
  if (!(summary.companies >= FORECAST_SCRIPTS_MIN)) throw new Error(`Forecast scripts: ${summary.companies} scripts, fewer than ${FORECAST_SCRIPTS_MIN}`);
  const failed = summary.failed ?? [];
  if (failed.length) throw new Error(`Forecast scripts: published without ${failed.length} ${failed.length === 1 ? "company" : "companies"}: ${failed.map((row) => `${row.ticker} (${row.step}: ${row.error})`).join("; ")}`);
  const { counts } = summary;
  const said = counts.saidNow === undefined ? "" : `, ${counts.saidNow} from what else it has said of the quarter or the year`;
  const earned = counts.earnedNow === undefined ? "" : ` (${counts.earnedNow} from the EPS the company stated)`;
  const lines = counts.withGrossMargin === undefined || counts.withOperatingMargin === undefined ? "" : `, ${counts.withGrossMargin} with a gross margin and ${counts.withOperatingMargin} with an operating margin`;
  return `${summary.companies} scripts as of ${summary.asOf} · ${counts.withRevenue} with a revenue estimate (${counts.guidedNow} from the company's guidance${said}), ${counts.withEps} with EPS${earned}${lines}, ${counts.withAnalysts} beside the analysts' figure (${counts.farFromAnalysts} far from it) · ${counts.marginUnstable} with net income above revenue (no margin estimate) · ${counts.awaited} reported and awaiting the filing · ${counts.companies - counts.withTarget} without a target quarter`;
}

export const FORWARD_SCORE_SCHEMA_VERSION = 1;

/** The forward record as the lab's scorer writes it (src/engine2/figures/forward_score.py, forward-score.json): each
 * estimate written before a quarter's figures were public, held against the reported figures. */
export interface ForwardScoreSummary {
  schemaVersion: number;
  setup: string;
  /** Forward files read, one for each run of the scripts. */
  files: number;
  /** scored: quarters in the standard with an estimate built before their publication; late: quarters first estimated
   * after it, kept apart; pending: targets not yet in the standard. */
  counts: { scored: number; late: number; pending: number };
  pooled: {
    /** Mean of the absolute log miss of the revenue, a quarter counted at most 0.40; absent before the first quarter. */
    revenue: { quarters: number; miss?: number; median?: number };
    /** The quarters that also hold the analysts' revenue of the estimate's day. */
    besideAnalysts?: { quarters: number; script: number; analysts: number; scriptCloser: number };
  };
}

/** The forward record in the job's line; throws on a file of another set-up or schema. */
export function forwardRecordLine(score: ForwardScoreSummary): string {
  if (score.setup !== FORECAST_SCRIPTS_SETUP) throw new Error(`Forecast scripts: the forward record is of set-up ${score.setup}, not ${FORECAST_SCRIPTS_SETUP}`);
  if (score.schemaVersion !== FORWARD_SCORE_SCHEMA_VERSION) throw new Error(`Forecast scripts: the forward record has schema ${score.schemaVersion}, not ${FORWARD_SCORE_SCHEMA_VERSION}`);
  const { scored, late, pending } = score.counts;
  const share = (value: number) => `${(value * 100).toFixed(1)}%`;
  const { revenue, besideAnalysts } = score.pooled;
  const miss = revenue.miss === undefined ? "" : ` (revenue missed by ${share(revenue.miss)} on average${besideAnalysts ? `; on the ${besideAnalysts.quarters} with the analysts' figure the script by ${share(besideAnalysts.script)}, the analysts by ${share(besideAnalysts.analysts)}` : ""})`;
  return `forward record: ${scored} ${scored === 1 ? "quarter" : "quarters"} scored${miss}, ${pending} awaited, ${late} first estimated after the report`;
}
