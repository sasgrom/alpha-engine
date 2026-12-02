/**
 * Checks of the worldwide PC shipment series: one row per research firm and calendar quarter, each taken from a
 * press release that was fetched and saved (D:/research/alpha-engine/macro/pc-shipments, see its README). Pure.
 */

export const SHIPMENT_FIRMS = ["IDC", "Gartner"] as const;
export type ShipmentFirm = (typeof SHIPMENT_FIRMS)[number];

/** The accepted band for one quarter's worldwide shipments; a figure outside it is read as a unit slip (thousands for millions). */
export const SHIPMENT_UNITS_MILLIONS = { min: 30, max: 130 } as const;

/** One line of shipments.jsonl. */
export type ShipmentRow = {
  /** Calendar quarter, "2025Q3". */
  quarter: string;
  /** Last day of that quarter, "2025-09-30". */
  periodEnd: string;
  firm: ShipmentFirm;
  unitsMillions: number;
  /** Growth on the same quarter a year earlier as a fraction (0.094), only when the page states it. */
  yoyGrowth: number | null;
  /** Day of the press release, when the page gives it. */
  releasedOn: string | null;
  url: string;
  /** "firm": the firm's own release; "press": an outlet quoting it. */
  via: "firm" | "press";
  /** The words of the saved page that state the figure, verbatim. */
  quote: string;
  /** File name in pages/. */
  page: string;
  fetchedAt: string;
};

const QUARTER_END = ["03-31", "06-30", "09-30", "12-31"] as const;

/** Last day of a quarter written as "2025Q3"; null when the label is not a quarter. */
export function quarterPeriodEnd(quarter: string): string | null {
  const match = /^(\d{4})Q([1-4])$/.exec(quarter ?? "");
  return match ? `${match[1]}-${QUARTER_END[Number(match[2]) - 1]}` : null;
}

function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const at = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value;
}

const blank = (value: unknown) => typeof value !== "string" || value.trim() === "";

/** The reasons a row list is not fit to use; empty when it is. */
export function shipmentDefects(rows: readonly ShipmentRow[]): string[] {
  const defects: string[] = [];
  if (!rows.length) defects.push("no rows");
  const seen = new Set<string>();
  let last = "";
  for (const row of rows) {
    const name = `${String(row.firm)} ${String(row.quarter)}`;
    if (!(SHIPMENT_FIRMS as readonly string[]).includes(row.firm)) defects.push(`${name}: unknown firm`);
    if (seen.has(name)) defects.push(`${name} twice`);
    seen.add(name);

    const end = quarterPeriodEnd(row.quarter);
    if (!end) defects.push(`${name}: not a quarter label`);
    else if (row.periodEnd !== end) defects.push(`${name}: period end ${String(row.periodEnd)}, the quarter ends ${end}`);
    else if (end < last) defects.push(`${name}: out of order, the oldest quarter comes first`);
    if (end && end > last) last = end;

    if (blank(row.quote)) defects.push(`${name}: no quote`);
    if (!Number.isFinite(row.unitsMillions) || row.unitsMillions < SHIPMENT_UNITS_MILLIONS.min || row.unitsMillions > SHIPMENT_UNITS_MILLIONS.max) {
      defects.push(`${name}: ${String(row.unitsMillions)} million units is outside ${SHIPMENT_UNITS_MILLIONS.min}–${SHIPMENT_UNITS_MILLIONS.max}`);
    }
    // growth is a fraction: 9.4 here would be a percentage copied as it stands
    if (row.yoyGrowth !== null && (!Number.isFinite(row.yoyGrowth) || Math.abs(row.yoyGrowth) >= 1)) defects.push(`${name}: growth ${String(row.yoyGrowth)} is not a fraction`);
    // a release cannot count a quarter that has not ended; the quarter ends with its last day
    if (row.releasedOn !== null) {
      if (!isDay(row.releasedOn)) defects.push(`${name}: release day ${String(row.releasedOn)} is not a date`);
      else if (end && row.releasedOn <= end) defects.push(`${name}: released ${row.releasedOn}, before the quarter ended on ${end}`);
    }
    if (row.via !== "firm" && row.via !== "press") defects.push(`${name}: via ${String(row.via)}`);
    if (blank(row.url) || blank(row.page) || blank(row.fetchedAt)) defects.push(`${name}: no url, page or fetch time`);
  }
  return defects;
}
