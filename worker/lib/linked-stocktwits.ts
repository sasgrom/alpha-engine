/**
 * Stocktwits messages of a linked company as stored on D: (worker/linked-stocktwits.mts). Pure.
 */
export interface StocktwitsMessage {
  id: number;
  body?: string;
  created_at?: string;
  user?: { id?: number; username?: string; followers?: number };
  entities?: { sentiment?: { basic?: string } | null };
}

export interface LinkedTwit {
  id: number;
  cik: number;
  ticker: string;
  /** The message's own time. */
  createdAt: string | null;
  /** When we first had it: the point-in-time anchor. */
  firstSeenAt: string;
  /** The author's own label, "Bullish" or "Bearish"; null when the author gave none. */
  label: string | null;
  followers: number | null;
  body: string;
}

/** The messages of an answer that are newer than the newest one already kept, oldest first. */
export function newMessages(messages: StocktwitsMessage[], newestId: number, company: { cik: number; ticker: string }, now: string): LinkedTwit[] {
  return messages
    .filter((message) => Number.isInteger(message.id) && message.id > newestId)
    .sort((a, b) => a.id - b.id)
    .map((message) => ({
      id: message.id, cik: company.cik, ticker: company.ticker, createdAt: message.created_at ?? null, firstSeenAt: now,
      label: message.entities?.sentiment?.basic ?? null, followers: typeof message.user?.followers === "number" ? message.user.followers : null, body: (message.body ?? "").slice(0, 2000),
    }));
}
