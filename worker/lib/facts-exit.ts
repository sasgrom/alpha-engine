/**
 * When is a companyfacts run a failed job? (owner's skip rule: "skip problem co, should never be a stop issue, just
 * record after 2 re try and move on, log it for post fetch todo".)
 *
 * A company that still fails after the run's second attempt goes to the todo file and the job ends normally. The job is
 * an error only when the failures look like a broken source rather than a few companies: more than 1% of the companies
 * checked (and at least two). Found 2026-11-29: Bank OZK has no companyfacts at SEC (HTTP 404), so the Russell 1000 job
 * failed every night on that one company.
 */
export const FACTS_FAILED_SHARE_LIMIT = 0.01;

export function factsRunIsError(checked: number, failed: number): boolean {
  if (failed <= 0 || checked <= 0) return false;
  return failed >= 2 && failed / checked > FACTS_FAILED_SHARE_LIMIT;
}

export interface FactsTodoEntry { cik: number; ticker: string; reason: string; error: string | null; attempts: number }

export function factsTodo(results: { cik?: number; ticker: string; status: string; reason?: string; error?: string | null; attempts?: number }[]): FactsTodoEntry[] {
  return results
    .filter((result) => result.status === "failed")
    .map((result) => ({ cik: Number(result.cik ?? 0), ticker: result.ticker, reason: result.reason ?? "", error: result.error ?? null, attempts: result.attempts ?? 1 }));
}
