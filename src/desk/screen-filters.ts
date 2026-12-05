/**
 * The Screener's range filters and saved screens. A filter keeps the companies whose figure lies within a lower and an
 * upper bound (either may be open); a company without the figure is left out by a filter on it. Filters live in the
 * address (`f=key:min:max`, in the figure's own units: fractions for percentages, dollars for amounts), so a screen can
 * be linked and saved. Saved screens are kept in this browser (localStorage): a name and the address's parameters.
 */

/** How a figure is typed and shown: a percentage (stored as a fraction), a dollar amount, or a plain number. */
export type FilterUnit = "pct" | "usd" | "num";

export interface ScreenFilter {
  key: string;
  min: number | null;
  max: number | null;
}

/** The filters of the address, in their order; a malformed or empty one is dropped, a repeated key keeps the last. */
export function parseFilters(values: readonly string[]): ScreenFilter[] {
  const byKey = new Map<string, ScreenFilter>();
  for (const value of values) {
    const parts = value.split(":");
    if (parts.length !== 3) continue;
    const [key, min, max] = parts;
    if (!key || !/^[A-Za-z0-9]+$/.test(key)) continue;
    const bound = (text: string | undefined) => (text === undefined || text === "" ? null : Number.isFinite(Number(text)) ? Number(text) : undefined);
    const low = bound(min), high = bound(max);
    if (low === undefined || high === undefined) continue;
    byKey.delete(key);
    byKey.set(key, { key, min: low, max: high });
  }
  return [...byKey.values()];
}

/** The address form of a filter. */
export const filterParam = (filter: ScreenFilter) => `${filter.key}:${filter.min ?? ""}:${filter.max ?? ""}`;

/** Whether a figure passes a filter: a missing figure passes only a filter with both bounds open. */
export function passes(filter: ScreenFilter, value: number | string | null | undefined): boolean {
  if (filter.min === null && filter.max === null) return true;
  if (typeof value !== "number" || !Number.isFinite(value)) return false;
  return (filter.min === null || value >= filter.min) && (filter.max === null || value <= filter.max);
}

const SCALE: Record<string, number> = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };

/**
 * A typed bound in the figure's units: "12" or "12%" is 0.12 for a percentage; "500M", "2.5B", "1T" or a plain number
 * of dollars for an amount; a plain number otherwise. Empty is an open bound (null); anything else is not a number
 * (undefined).
 */
export function parseBound(unit: FilterUnit, text: string): number | null | undefined {
  const raw = text.trim().replace(/,/g, "").replace(/^\$/, "").replace(/−/g, "-");
  if (!raw) return null;
  if (unit === "pct") {
    const number = Number(raw.replace(/%$/, ""));
    return Number.isFinite(number) ? number / 100 : undefined;
  }
  if (unit === "usd") {
    const match = raw.toUpperCase().match(/^(-?\d+(?:\.\d+)?)([KMBT])?$/);
    return match ? Number(match[1]) * (match[2] ? SCALE[match[2]] : 1) : undefined;
  }
  const number = Number(raw);
  return Number.isFinite(number) ? number : undefined;
}

/** A bound as it is typed back: 0.12 → "12" for a percentage, 2.5e9 → "2.5B" for an amount. */
export function formatBound(unit: FilterUnit, value: number | null): string {
  if (value === null) return "";
  const trim = (number: number) => String(Math.round(number * 1e4) / 1e4);
  if (unit === "pct") return trim(value * 100);
  if (unit === "usd") {
    for (const [suffix, size] of [["T", 1e12], ["B", 1e9], ["M", 1e6], ["K", 1e3]] as const) {
      if (Math.abs(value) >= size) return `${trim(value / size)}${suffix}`;
    }
  }
  return trim(value);
}

export interface SavedScreen {
  name: string;
  /** The address's parameters, without the leading "?". */
  search: string;
}

export const SAVED_SCREENS_KEY = "desk.screener.saved";

/** The saved screens of this browser; an unreadable store is an empty list. */
export function readSavedScreens(storage: Pick<Storage, "getItem"> | null = typeof localStorage === "undefined" ? null : localStorage): SavedScreen[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(SAVED_SCREENS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((entry): entry is SavedScreen => typeof entry?.name === "string" && typeof entry?.search === "string") : [];
  } catch {
    return [];
  }
}

/** Saves a screen under a name (replacing one of the same name), sorted by name; returns the new list. */
export function saveScreen(list: readonly SavedScreen[], screen: SavedScreen): SavedScreen[] {
  const name = screen.name.trim();
  if (!name) return [...list];
  return [...list.filter((entry) => entry.name !== name), { name, search: screen.search }].sort((a, b) => a.name.localeCompare(b.name));
}

/** The address's parameters in a fixed order, so the same screen always reads the same. */
export function canonicalSearch(params: URLSearchParams): string {
  const entries = [...params.entries()].sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]));
  return new URLSearchParams(entries).toString();
}
