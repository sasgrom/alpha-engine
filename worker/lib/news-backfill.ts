/**
 * Backfilled headlines of one company (worker/news-backfill-company.mts): the windows asked and the row kept. Pure.
 */
import { createHash } from "node:crypto";
import { normalizeTitle, type FeedItem } from "./news-feeds";

export interface BackfillRow {
  /** A stable id from the outlet and the normalized headline (the same story from the same outlet is one row). */
  id: string;
  ticker: string;
  title: string;
  url: string | null;
  publisher: string | null;
  /** The outlet's own publication time; there is no first-seen time of ours. */
  publishedAt: string | null;
  summary: string;
  window: [string, string];
  fetchedAt: string;
  backfilled: true;
}

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Windows of `days` days from `from` to `to`, both included, oldest first; the last may be shorter. */
export function windowsBetween(from: string, to: string, days: number): [string, string][] {
  const out: [string, string][] = [];
  const end = Date.parse(`${to}T00:00:00Z`);
  for (let start = Date.parse(`${from}T00:00:00Z`); start <= end; start += days * DAY) out.push([iso(start), iso(Math.min(end, start + (days - 1) * DAY))]);
  return out;
}

/** The two halves of a window of at least two days. */
export function splitWindow(from: string, to: string): [string, string][] {
  const a = Date.parse(`${from}T00:00:00Z`), b = Date.parse(`${to}T00:00:00Z`);
  const middle = a + Math.floor((b - a) / DAY / 2) * DAY;
  return [[from, iso(middle)], [iso(middle + DAY), to]];
}

/** The row of a feed item; null when it has no headline, or when its own date falls outside the window by more than
 * a day (the search's date bounds are loose at the edges; a story far outside them is not what was asked). */
export function backfillRow(item: FeedItem, ticker: string, window: [string, string], fetchedAt: string): BackfillRow | null {
  const title = item.title.trim();
  if (!title) return null;
  if (item.publishedAt) {
    const day = item.publishedAt.slice(0, 10);
    if (day < iso(Date.parse(`${window[0]}T00:00:00Z`) - DAY) || day > iso(Date.parse(`${window[1]}T00:00:00Z`) + DAY)) return null;
  }
  const id = createHash("sha256").update(`${(item.publisher ?? "").toLowerCase()}|${normalizeTitle(title, item.publisher)}`).digest("hex").slice(0, 24);
  return { id, ticker, title, url: item.url, publisher: item.publisher, publishedAt: item.publishedAt, summary: item.summary ?? "", window, fetchedAt, backfilled: true };
}
