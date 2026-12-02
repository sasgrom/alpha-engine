/**
 * Sampling a symbol's older Stocktwits messages (worker/stocktwits-history-sample.mts). The stream answers 30 messages
 * at or below a message id (`max`); ids rise with time across all of Stocktwits, so walking `max` downwards walks back
 * in time. A sample is one such page: enough for the share of Bullish against Bearish labels and for how fast the
 * symbol's messages were arriving. Pure.
 */
export interface SampledMessage { id: number; created_at?: string; body?: string; user?: { followers?: number }; entities?: { sentiment?: { basic?: string } | null } }

export interface HistorySample {
  /** The `max` id asked for. */
  max: number;
  fetchedAt: string;
  messages: number;
  newestId: number;
  oldestId: number;
  /** The times of the page's newest and oldest message. */
  newestAt: string;
  oldestAt: string;
  bullish: number;
  bearish: number;
  /** Messages an hour over the page's span; null when the span is under a minute. */
  perHour: number | null;
}

/** The summary of one page; null when it has fewer than two dated messages. */
export function sampleOf(messages: SampledMessage[], max: number, fetchedAt: string): HistorySample | null {
  const dated = messages.filter((message) => Number.isInteger(message.id) && typeof message.created_at === "string").sort((a, b) => b.id - a.id);
  if (dated.length < 2) return null;
  const newest = dated[0], oldest = dated[dated.length - 1];
  const hours = (Date.parse(newest.created_at!) - Date.parse(oldest.created_at!)) / 3_600_000;
  const label = (message: SampledMessage) => message.entities?.sentiment?.basic ?? null;
  return {
    max, fetchedAt, messages: dated.length, newestId: newest.id, oldestId: oldest.id, newestAt: newest.created_at!, oldestAt: oldest.created_at!,
    bullish: dated.filter((message) => label(message) === "Bullish").length, bearish: dated.filter((message) => label(message) === "Bearish").length,
    perHour: hours >= 1 / 60 ? Math.round(((dated.length - 1) / hours) * 100) / 100 : null,
  };
}

/** The next `max` to ask for, so that the next page lies about `stepHours` before this one. Ids per hour are taken
 * from the last two samples (ids rise across the whole site, so the rate drifts over the years); the first step uses
 * `firstGuess`. The step never asks at or above the oldest message already seen. */
export function nextMax(samples: HistorySample[], stepHours: number, firstGuess: number): number {
  const last = samples[samples.length - 1];
  const before = samples[samples.length - 2];
  let idsPerHour = firstGuess;
  if (before) {
    const hours = (Date.parse(before.newestAt) - Date.parse(last.newestAt)) / 3_600_000;
    const ids = before.newestId - last.newestId;
    if (hours > 0.5 && ids > 0) idsPerHour = ids / hours;
  }
  // from the page's oldest message, go back the step less the page's own span
  const span = (Date.parse(last.newestAt) - Date.parse(last.oldestAt)) / 3_600_000;
  const back = Math.max(0, stepHours - span);
  return Math.max(1, Math.min(last.oldestId - 1, Math.round(last.oldestId - back * idsPerHour)));
}
