/**
 * Checks of a company outlook file before the desk serves it (scripts/build-desk-outlook.mts). Pure.
 */
import { COMPANY_OUTLOOK_SCHEMA_VERSION, OUTLOOK_STAGES, type CompanyOutlook } from "../../contracts/company-outlook";

/** The reasons a file is not fit to serve; empty when it is. */
export function outlookDefects(file: CompanyOutlook): string[] {
  const defects: string[] = [];
  if (file.schemaVersion !== COMPANY_OUTLOOK_SCHEMA_VERSION) defects.push(`schema ${String(file.schemaVersion)}`);
  if (!Number.isInteger(file.cik) || file.cik <= 0 || !file.ticker) defects.push("no company identity");
  if (!file.reports?.length) defects.push("no reports");
  if (!file.theses?.length) defects.push("no theses");
  const ids = new Set<string>();
  for (const thesis of file.theses ?? []) {
    if (ids.has(thesis.id)) defects.push(`thesis ${thesis.id} twice`);
    ids.add(thesis.id);
    if (!(OUTLOOK_STAGES as readonly string[]).includes(thesis.stage)) defects.push(`thesis ${thesis.id}: stage ${thesis.stage}`);
    if (thesis.status === "todo" && !thesis.todo) defects.push(`thesis ${thesis.id}: to do without saying what`);
    // point in time: nothing in a quarter's history may be dated after that quarter's report
    for (const entry of thesis.history) {
      const report = file.reports.find((row) => row.end === entry.end);
      if (report && entry.at > report.pub.slice(0, 10)) defects.push(`thesis ${thesis.id}: an observation of ${entry.at} for the quarter reported ${report.pub.slice(0, 10)}`);
    }
  }
  if (file.strips?.families.some((row) => row.values.length !== file.strips.weeks.length)) defects.push("a strip is not as long as the weeks");
  // the call: probabilities are probabilities, the scenarios cover every case once, and a vote names a real thesis
  const call = file.call;
  if (call) {
    const inside = (value: number | null | undefined) => value === null || value === undefined || (Number.isFinite(value) && value > 0 && value < 1);
    for (const row of call.calls) {
      if (!inside(row.p) || !inside(row.start) || !inside(row.chain)) defects.push(`call ${row.key}: a probability outside 0 to 1`);
      if (row.earlier.ups > row.earlier.of) defects.push(`call ${row.key}: more outcomes than reports`);
      if (row.record.moved && row.record.moved.right > row.record.moved.n) defects.push(`call ${row.key}: more right calls than calls`);
      for (const family of row.families) for (const thesis of family.theses) {
        if (!ids.has(thesis.id)) defects.push(`call ${row.key}: a vote of ${thesis.id}, which is not a thesis of the file`);
        // a thesis never votes against its own statement
        if (thesis.vote * thesis.reading < 0) defects.push(`call ${row.key}: ${thesis.id} votes against its own reading`);
      }
    }
    if (call.scenarios.length && Math.abs(call.scenarios.reduce((sum, row) => sum + row.odds, 0) - 1) > 0.002) defects.push("the scenarios' odds do not add to one");
    if (call.scenarios.some((row) => row.ups > row.of)) defects.push("a scenario with more rises than reports");
    // point in time: a past call exists only for a report on record
    for (const past of call.past) if (!file.reports.some((report) => report.end === past.end)) defects.push(`a past call for ${past.end}, which is not a report of the file`);
  }
  return defects;
}
