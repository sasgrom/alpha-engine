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
  return defects;
}
