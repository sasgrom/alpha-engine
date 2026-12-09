/**
 * The reader's own holdings (DDL 035, owner's decision of 2026-12-09: "add the holdings table"), one row per lot. The
 * shares are kept as the reader typed them, with the New York date they were typed on; every split of the standard
 * prices after that day is applied when the lot is read (the company's actions file, worker/.runs/desk-company*), so
 * a lot stays on today's share basis without an edit. A removed lot keeps its row (`removedAt`), as the watchlist does.
 *
 * Reads go to the account whose desk is shown (an admin's read-only view-as lens included); writes only to the signed-
 * in account, and never in view-as mode (the router refuses those).
 */
import { TRPCError } from "@trpc/server";
import { and, asc, count, eq, isNull } from "drizzle-orm";
import type { DeskCompanyActions } from "@contracts/desk-company";
import {
  HOLDING_ACCOUNT_MAX, HOLDING_COST_MAX, HOLDING_NOTE_MAX, HOLDING_SHARES_MAX, HOLDINGS_MAX,
  type HoldingInput, type PortfolioHolding, type PortfolioHoldings,
} from "@contracts/portfolio-holdings";
import { portfolioHoldings, type PortfolioHoldingRow } from "@db/schema";
import { easternDay } from "../../worker/lib/intraday-views";
import { getDb } from "../queries/connection";
import { readDeskCompanyFile } from "./desk-company-files";
import { companyInDb } from "./membership";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day written YYYY-MM-DD. */
export function isCalendarDay(value: string): boolean {
  if (!DAY.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** The lot as it may be stored, or the reason it may not. Shares to six decimals, cost to cents. */
export function checkHolding(input: HoldingInput, today: string): HoldingInput | string {
  const ticker = input.ticker.trim().toUpperCase();
  if (!ticker || ticker.length > 20) return "The ticker is missing or too long.";
  if (!Number.isInteger(input.cik) || input.cik <= 0) return "The company is not known.";
  const account = input.account.trim();
  if (account.length > HOLDING_ACCOUNT_MAX) return `The account name is longer than ${HOLDING_ACCOUNT_MAX} characters.`;
  const shares = Math.round(input.shares * 1e6) / 1e6;
  if (!Number.isFinite(input.shares) || !(shares > 0)) return "The shares must be a number above zero.";
  if (shares > HOLDING_SHARES_MAX) return "The shares are more than any company has.";
  let costTotal: number | null = null;
  if (input.costTotal !== null) {
    costTotal = Math.round(input.costTotal * 100) / 100;
    if (!Number.isFinite(input.costTotal) || costTotal < 0) return "The cost must be a number of dollars, zero or above.";
    if (costTotal > HOLDING_COST_MAX) return "The cost is too large.";
  }
  const acquiredOn = input.acquiredOn?.trim() || null;
  if (acquiredOn !== null) {
    if (!isCalendarDay(acquiredOn)) return "The day bought is not a date (YYYY-MM-DD).";
    if (acquiredOn > today) return "The day bought is after today.";
    if (acquiredOn < "1900-01-01") return "The day bought is before 1900.";
  }
  const note = input.note?.trim() || null;
  if (note !== null && note.length > HOLDING_NOTE_MAX) return `The note is longer than ${HOLDING_NOTE_MAX} characters.`;
  return { cik: input.cik, ticker, account, shares, costTotal, acquiredOn, note };
}

/**
 * What the company's actions say about a lot whose shares were typed on `sharesOn`: the splits after that day (the
 * shares on today's basis), the distributions after it, and the last year's dividends a share of today. A split on the
 * day itself is taken as already in the typed count (a broker shows the new count from the split's first session).
 */
export function lotActions(shares: number, sharesOn: string, actions: DeskCompanyActions | null): Pick<PortfolioHolding, "splitsSince" | "sharesNow" | "distributionsSince" | "actionsThrough" | "dividendsLastYear"> {
  if (!actions) return { splitsSince: [], sharesNow: shares, distributionsSince: [], actionsThrough: null, dividendsLastYear: null };
  const splitsSince = actions.splits.filter((split) => split.date > sharesOn && split.ratio > 0).sort((a, b) => a.date.localeCompare(b.date));
  const distributionsSince = actions.distributions.filter((item) => item.date > sharesOn).sort((a, b) => a.date.localeCompare(b.date));
  const factor = splitsSince.reduce((product, split) => product * split.ratio, 1);
  return {
    splitsSince,
    sharesNow: Math.round(shares * factor * 1e6) / 1e6,
    distributionsSince,
    actionsThrough: actions.pricesAsOf,
    dividendsLastYear: Number.isFinite(actions.dividendsLastYear) ? actions.dividendsLastYear : null,
  };
}

const iso = (value: Date | string) => (value instanceof Date ? value.toISOString() : new Date(value).toISOString());

export function holdingView(row: PortfolioHoldingRow, actions: DeskCompanyActions | null): PortfolioHolding {
  const shares = Number(row.shares);
  return {
    id: row.id,
    cik: row.cik,
    ticker: row.ticker,
    account: row.account,
    shares,
    costTotal: row.costTotal === null ? null : Number(row.costTotal),
    acquiredOn: row.acquiredOn,
    note: row.note,
    sharesOn: row.sharesOn,
    updatedAt: iso(row.updatedAt),
    ...lotActions(shares, row.sharesOn, actions),
  };
}

function readActions(cik: number): DeskCompanyActions | null {
  try {
    return readDeskCompanyFile<DeskCompanyActions>(`actions/${cik}.json`);
  } catch {
    // a file of another schema is read as absent: the lot is shown with no split read, and says so
    return null;
  }
}

/** The account's open lots, by ticker, then account, then the day bought. */
export async function listHoldings(userId: number): Promise<PortfolioHoldings> {
  const rows = await getDb()
    .select()
    .from(portfolioHoldings)
    .where(and(eq(portfolioHoldings.userId, userId), isNull(portfolioHoldings.removedAt)))
    .orderBy(asc(portfolioHoldings.ticker), asc(portfolioHoldings.account), asc(portfolioHoldings.acquiredOn), asc(portfolioHoldings.id));
  const actions = new Map<number, DeskCompanyActions | null>();
  for (const row of rows) if (!actions.has(row.cik)) actions.set(row.cik, readActions(row.cik));
  return { holdings: rows.map((row) => holdingView(row, actions.get(row.cik) ?? null)), today: easternDay(new Date()) };
}

async function checked(input: HoldingInput, today: string): Promise<HoldingInput> {
  const lot = checkHolding(input, today);
  if (typeof lot === "string") throw new TRPCError({ code: "BAD_REQUEST", message: lot });
  if (!(await companyInDb(lot.cik))) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `${lot.ticker} is not among the companies covered here` });
  return lot;
}

export async function addHolding(userId: number, input: HoldingInput): Promise<{ id: number }> {
  const today = easternDay(new Date());
  const lot = await checked(input, today);
  const db = getDb();
  const [open] = await db.select({ n: count() }).from(portfolioHoldings).where(and(eq(portfolioHoldings.userId, userId), isNull(portfolioHoldings.removedAt)));
  if ((open?.n ?? 0) >= HOLDINGS_MAX) throw new TRPCError({ code: "PRECONDITION_FAILED", message: `An account keeps at most ${HOLDINGS_MAX} lots.` });
  const [result] = await db.insert(portfolioHoldings).values({ userId, ...lot, sharesOn: today });
  return { id: Number((result as { insertId?: number | string }).insertId ?? 0) };
}

/** A changed share count or company is a count typed today: `sharesOn` moves to today; otherwise it stays. */
export async function updateHolding(userId: number, id: number, input: HoldingInput): Promise<{ id: number }> {
  const today = easternDay(new Date());
  const lot = await checked(input, today);
  const db = getDb();
  const [row] = await db.select().from(portfolioHoldings)
    .where(and(eq(portfolioHoldings.id, id), eq(portfolioHoldings.userId, userId), isNull(portfolioHoldings.removedAt))).limit(1);
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "That lot is not among your holdings." });
  const recount = row.cik !== lot.cik || Number(row.shares) !== lot.shares;
  await db.update(portfolioHoldings).set({ ...lot, sharesOn: recount ? today : row.sharesOn })
    .where(and(eq(portfolioHoldings.id, id), eq(portfolioHoldings.userId, userId), isNull(portfolioHoldings.removedAt)));
  return { id };
}

/** The lot leaves the holdings; its row is kept with the time it was removed. */
export async function removeHolding(userId: number, id: number): Promise<{ id: number }> {
  const db = getDb();
  const [row] = await db.select({ id: portfolioHoldings.id }).from(portfolioHoldings)
    .where(and(eq(portfolioHoldings.id, id), eq(portfolioHoldings.userId, userId), isNull(portfolioHoldings.removedAt))).limit(1);
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "That lot is not among your holdings." });
  await db.update(portfolioHoldings).set({ removedAt: new Date() })
    .where(and(eq(portfolioHoldings.id, id), eq(portfolioHoldings.userId, userId), isNull(portfolioHoldings.removedAt)));
  return { id };
}
