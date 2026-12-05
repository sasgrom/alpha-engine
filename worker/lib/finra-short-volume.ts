/**
 * FINRA's daily short-sale volume (Regulation SHO), consolidated NMS file: one public file per session, every symbol
 * traded off-exchange and on the exchanges FINRA's facilities report, with the shares sold short and the total.
 * The raw files live unchanged in the archive on D: (the folder the lab's first fetch made, 2018-08-01 on); this module
 * finds the dates to ask for and checks a file before it is stored. The lab's outlook build reads the archive.
 */

export const FINRA_SHORT_VOLUME_URL = "https://cdn.finra.org/equity/regsho/daily/";
export const FINRA_SHORT_VOLUME_HEADER = "Date|Symbol|ShortVolume|ShortExemptVolume|TotalVolume|Market";

/** The archive's file name of a session: CNMSshvolYYYYMMDD.txt. */
export const shortVolumeFileName = (date: string) => `CNMSshvol${date.replaceAll("-", "")}.txt`;

/**
 * The weekdays between two days (both included) whose file the archive lacks, oldest first, so the archive grows in
 * order. A holiday has no file: it answers 403 or 404 like a session that is not out yet, and is asked again while it
 * stays inside the window (a request or two a run).
 */
export function shortVolumeCandidates(from: string, to: string, have: ReadonlySet<string>): string[] {
  const dates: string[] = [];
  for (let day = new Date(`${from}T00:00:00Z`), end = new Date(`${to}T00:00:00Z`); day <= end; day = new Date(day.getTime() + 86_400_000)) {
    const date = day.toISOString().slice(0, 10);
    if (day.getUTCDay() !== 0 && day.getUTCDay() !== 6 && !have.has(date)) dates.push(date);
  }
  return dates;
}

const VOLUME = /^\d+(\.\d+)?$/;

/**
 * Checks a file before it is stored: FINRA's header, every row dated the session asked for with numeric volumes, and
 * the trailer line's count equal to the rows. Returns the number of rows; throws on anything else, so a file of
 * another day, a cut-off body or an error page is never stored.
 */
export function checkFinraShortVolume(text: string, date: string): number {
  const lines = text.split(/\r?\n/);
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  if (lines[0] !== FINRA_SHORT_VOLUME_HEADER) throw new Error(`unexpected header: ${JSON.stringify(lines[0]?.slice(0, 80) ?? "")}`);
  const trailer = lines.pop() ?? "";
  if (!/^\d+$/.test(trailer)) throw new Error(`no row count at the end (${JSON.stringify(trailer.slice(0, 40))})`);
  const rows = lines.slice(1), key = date.replaceAll("-", "");
  if (Number(trailer) !== rows.length) throw new Error(`the trailer counts ${trailer} rows, the file holds ${rows.length}`);
  if (rows.length < 1000) throw new Error(`only ${rows.length} rows`);
  for (const [index, row] of rows.entries()) {
    const parts = row.split("|");
    if (parts.length !== 6 || parts[0] !== key || !parts[1] || !VOLUME.test(parts[2]) || !VOLUME.test(parts[4])) {
      throw new Error(`row ${index + 2} is not a ${date} row: ${JSON.stringify(row.slice(0, 80))}`);
    }
  }
  return rows.length;
}
