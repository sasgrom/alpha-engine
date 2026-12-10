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
    /** Companies whose revenue estimate stands more than 0.25 (log) from the analysts' figure. */
    farFromAnalysts: number;
    /** Companies whose net income stood above the revenue itself in one of the last 8 quarters: no margin is estimated for them. */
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
  return `${summary.companies} scripts as of ${summary.asOf} · ${counts.withRevenue} with a revenue estimate (${counts.guidedNow} from the company's guidance), ${counts.withEps} with EPS, ${counts.withAnalysts} beside the analysts' figure (${counts.farFromAnalysts} far from it) · ${counts.marginUnstable} with net income above revenue (no margin estimate) · ${counts.awaited} reported and awaiting the filing · ${counts.companies - counts.withTarget} without a target quarter`;
}
