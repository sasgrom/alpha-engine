/**
 * Desk view (the new standalone UI at /desk). Reads only:
 * - the precomputed market snapshot, for every signed-in user; option-derived fields only for the owner and
 *   NDA-accepted reviewers (see services/desk-snapshot.ts);
 * - five-minute company/session views and the shared intraday market summary, for every signed-in user;
 * - the fund-flow files (overview, one fund, one company), for every signed-in user (owner's decision of
 *   2026-11-11); reviewers reach them, like everything else, only after accepting the NDA (middleware);
 * - the company files built from the research standards (one file per company): the statements, the splits and
 *   dividends, the fund holdings, the insider transactions, the list of filings and the text of cached earnings
 *   releases for every signed-in user (what the companies, the funds and the insiders filed with the SEC, and public
 *   corporate actions); the earnings history for every signed-in user, each report's analysts' consensus only for the
 *   owner and NDA-accepted reviewers; the guidance
 *   history, which is our own reading of the releases, only for the owner and NDA-accepted reviewers;
 * - the news stories built from the news archive, for every signed-in user; the local model's reading of each story
 *   only for the owner and NDA-accepted reviewers (services/desk-news.ts);
 * - the engine-flow files (the prediction engine's working, decision by decision), for the owner only;
 * - the company outlook files (every thesis about a company's next report, with its reading and its test), for the
 *   owner only;
 * - the release reading (each earnings release's figures against the 10-Q/10-K and its guidance g3 rows with the
 *   readers that found them), for the owner only;
 * - the home operations' health (scheduler, failed jobs, the evening market run, failed production pushes), for the
 *   owner only: the desk shows it as a banner, so a stopped collection is never silent.
 */
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { readDeskOptionChain } from "../services/desk-option-chain";
import type { DeskAnalysis, DeskAnalystLag, DeskCompanyActions, DeskCompanyEarningsHistory, DeskCompanyEarningsMoves, DeskCompanyFilings, DeskCompanyGuidance, DeskCompanyHolders, DeskCompanyInsiders, DeskCompanyProfiles, DeskCompanyStatements, DeskEarningsMovesMarket, DeskEarningsSeasons, DeskInsiderMarket, DeskListReturns, DeskMacroReactions, DeskOptionHistory, DeskOptionMarket, DeskBankCapital, DeskDebtRefinancing, DeskSectorSets } from "@contracts/desk-company";
import type { DeskAuctions } from "@contracts/desk-auctions";
import type { DeskBonds } from "@contracts/desk-bonds";
import type { EngineFlowCompany, EngineFlowIndex } from "@contracts/engine-flow";
import type { FlowActivistsFile, FlowInsidersFile, FlowPoliticiansFile, FlowTradingCompany, FlowTradingFile, FundAccumulationFile, FundFlowsCompany, FundFlowsFund, FundFlowsOverview } from "@contracts/fund-flows";
import { operationsHealth } from "../../worker/lib/operations-health";
import { readSourceFreshness } from "../services/source-freshness";
import { readSecuritySummary } from "../services/security-events";
import { loadOperationsState } from "../../worker/lib/operations-scheduler";
import { companyMacroReaction } from "../../worker/lib/macro-reactions";
import { companyProfile, profileFileTests } from "../../worker/lib/company-profile";
import { companySectorSet } from "../../worker/lib/sector-facts";
import { companyDebt, debtSummary } from "../../worker/lib/debt-refinancing";
import { adminQuery, createRouter, authedQuery, effectiveUserId } from "../middleware";
import { earningsHistoryFor, readDeskCompanyFile, readDeskScreen, readInsiderPerson, recentInsiderPurchases } from "../services/desk-company-files";
import { readDeskDocumentText } from "../services/desk-documents";
import { briefLines, companyNews, newsPage, readBrief } from "../services/desk-news";
import { deskSnapshotFor, readDeskSnapshot } from "../services/desk-snapshot";
import { intradayForCompany, readIntradayMarketReport } from "../services/intraday";
import { readEngineFlowFile } from "../services/engine-flow-files";
import { readFundFlowsFile } from "../services/fund-flows-files";
import { shortInterestMarket } from "../services/desk-short-interest-market";
import { guidanceMarket, recentGuidanceChanges } from "../services/desk-guidance-market";
import { deskOutlookCompanies, readDeskOutlook, readOutlookForward } from "../services/desk-outlook-files";
import { readCandidatesCompany, readCandidatesSummary } from "../services/desk-candidates";
import { readForecastScript } from "../services/desk-forecast-script";
import { addHolding, listHoldings, removeHolding, updateHolding } from "../services/portfolio-holdings";

const entity = z.object({ cik: z.number().int().positive() });
/** A lot of the reader's holdings as the Portfolio page sends it; the service checks it further (services/portfolio-holdings.ts). */
const holding = z.object({
  cik: z.number().int().positive(),
  ticker: z.string().trim().min(1).max(20),
  account: z.string().max(200).default(""),
  shares: z.number().finite().positive(),
  costTotal: z.number().finite().min(0).nullable(),
  acquiredOn: z.string().max(10).nullable(),
  note: z.string().max(1000).nullable(),
});
/** Holdings are written only by the signed-in account itself, never through an admin's read-only view-as lens. */
const ownWrite = (ctx: { viewAsUserId: number | null }) => {
  if (ctx.viewAsUserId) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "read-only view-as mode" });
};

export const deskRouter = createRouter({
  snapshot: authedQuery.query(({ ctx }) => {
    const snapshot = readDeskSnapshot();
    if (!snapshot) return null;
    const presentation = ctx.user.role === "admin" || Boolean(ctx.reviewerAccess?.acceptedAt);
    return deskSnapshotFor(snapshot, presentation);
  }),
  intraday: authedQuery.input(z.object({ ticker: z.string().trim().min(1).max(20), sessions: z.number().int().min(1).max(5).default(1) })).query(({ input }) => intradayForCompany(input)),
  intradayMarket: authedQuery.query(() => readIntradayMarketReport()),
  flowsOverview: authedQuery.query(() => readFundFlowsFile<FundFlowsOverview>("overview.json")),
  flowsFund: authedQuery.input(entity).query(({ input }) => readFundFlowsFile<FundFlowsFund>(`fund/${input.cik}.json`)),
  flowsCompany: authedQuery.input(entity).query(({ input }) => readFundFlowsFile<FundFlowsCompany>(`company/${input.cik}.json`)),
  // the last four quarters of every covered company, for the Ownership page's accumulation ranking, like the overview
  flowsAccumulation: authedQuery.query(() => readFundFlowsFile<FundAccumulationFile>("accumulation.json")),
  // every company's FINRA short interest over the settlements kept (public data), for the Ownership page
  shortInterestMarket: authedQuery.query(() => shortInterestMarket()),
  // the money map's insiders (public Form 4 reports, the insider standard), for every signed-in reader like the overview
  flowsInsiders: authedQuery.query(() => readFundFlowsFile<FlowInsidersFile>("insiders.json")),
  // Schedule 13D stakes in our companies (public SEC filings), for every signed-in reader like the overview
  flowsActivists: authedQuery.query(() => readFundFlowsFile<FlowActivistsFile>("activists.json")),
  // members of Congress trading our companies (public House and Senate transaction reports), like the overview
  flowsPoliticians: authedQuery.query(() => readFundFlowsFile<FlowPoliticiansFile>("politicians.json")),
  // how much of each company, sector and the market traded, and the ETF money flows (public market data), like the overview
  flowsTrading: authedQuery.query(() => readFundFlowsFile<FlowTradingFile>("trading.json")),
  flowsTradingCompany: authedQuery.input(entity).query(({ input }) => readFundFlowsFile<FlowTradingCompany>(`trading/${input.cik}.json`)),
  companyStatements: authedQuery.input(entity).query(({ input }) => readDeskCompanyFile<DeskCompanyStatements>(`statements/${input.cik}.json`)),
  companyActions: authedQuery.input(entity).query(({ input }) => readDeskCompanyFile<DeskCompanyActions>(`actions/${input.cik}.json`)),
  companyHolders: authedQuery.input(entity).query(({ input }) => readDeskCompanyFile<DeskCompanyHolders>(`holders/${input.cik}.json`)),
  companyInsiders: authedQuery.input(entity).query(({ input }) => readDeskCompanyFile<DeskCompanyInsiders>(`insiders/${input.cik}.json`)),
  // one person's record across the S&P and Russell companies: the same filings as the company insider cards
  insiderPerson: authedQuery.input(z.object({ ownerCik: z.number().int().positive() })).query(({ input }) => readInsiderPerson(input.ownerCik)),
  // insider trading across companies, from the same build as the company files (public Form 4 reports)
  insiderMarket: authedQuery.query(() => readDeskCompanyFile<DeskInsiderMarket>("insiders-market.json")),
  // the followed companies' insider purchases of the last 30 days, for the Watchlist's alerts (public Form 4 reports)
  watchInsiderBuys: authedQuery.input(z.object({ ciks: z.array(z.number().int().positive()).max(500) })).query(({ input }) => recentInsiderPurchases(input.ciks)),
  // the Screener's fundamentals for all companies (figures from public filings and prices)
  screen: authedQuery.query(() => readDeskScreen()),
  // one company's row of it, for the company page's key statistics
  companyScreen: authedQuery.input(entity).query(({ input }) => readDeskScreen()?.companies.find((row) => row.cik === input.cik) ?? null),
  companyFilings: authedQuery.input(entity).query(({ input }) => readDeskCompanyFile<DeskCompanyFilings>(`filings/${input.cik}.json`)),
  // the text of a cached earnings-release exhibit; the service opens only a file the company's filings list names
  companyDocument: authedQuery
    .input(z.object({ cik: z.number().int().positive(), accession: z.string().regex(/^\d{10}-\d{2}-\d{6}$/), file: z.string().min(8).max(120) }))
    .query(({ input }) => readDeskDocumentText(input)),
  // guidance is our own reading of the releases (a research product): the owner and NDA-accepted reviewers only, like the option fields
  companyGuidance: authedQuery.input(entity).query(({ ctx, input }) =>
    ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? readDeskCompanyFile<DeskCompanyGuidance>(`guidance/${input.cik}.json`) : null),
  // a company's option chain (the latest capture, or an earlier one by its time), read from the raw Schwab archive on request; option data is for the owner and
  // NDA-accepted reviewers, like the option fields of the snapshot
  companyOptionChain: authedQuery
    .input(z.object({ ticker: z.string().regex(/^[A-Z][A-Z0-9.\-/]{0,9}$/), expiration: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), capture: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/).optional() }))
    .query(({ ctx, input }) => (ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? readDeskOptionChain(input) : null)),
  // implied volatility by session (the option standard, carried forward from the nightly chains): option data, so for
  // the owner and NDA-accepted reviewers
  companyOptionHistory: authedQuery.input(entity).query(({ ctx, input }) =>
    ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? readDeskCompanyFile<DeskOptionHistory>(`option-history/${input.cik}.json`) : null),
  optionMarket: authedQuery.query(({ ctx }) =>
    ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? readDeskCompanyFile<DeskOptionMarket>("option-market.json") : null),
  guidanceMarket: authedQuery.query(({ ctx }) =>
    ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? guidanceMarket() : null),
  // the last two weeks of guidance changes, for the Today page's "Just reported" list
  guidanceRecent: authedQuery.query(({ ctx }) =>
    ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? recentGuidanceChanges() : null),
  // each report's first move against what its options priced on the eve (scripts/build-earnings-moves.mts): option
  // data, so for the owner and NDA-accepted reviewers
  earningsMoves: authedQuery.query(({ ctx }) =>
    ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? readDeskCompanyFile<DeskEarningsMovesMarket>("earnings-moves.json") : null),
  companyEarningsMoves: authedQuery.input(entity).query(({ ctx, input }) =>
    ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? readDeskCompanyFile<DeskCompanyEarningsMoves>(`earnings-moves/${input.cik}.json`) : null),
  // every report's first move and the drift to the next report, and the seasons by sector (scripts/build-earnings-history.mts):
  // stored closes and public filing times, for every signed-in user like the snapshot's latest reaction; each report's
  // analysts' consensus only for the owner and NDA-accepted reviewers, like the snapshot's
  companyEarningsHistory: authedQuery.input(entity).query(({ ctx, input }) =>
    earningsHistoryFor(readDeskCompanyFile<DeskCompanyEarningsHistory>(`earnings-history/${input.cik}.json`), ctx.user.role === "admin" || Boolean(ctx.reviewerAccess?.acceptedAt))),
  earningsSeasons: authedQuery.query(() => readDeskCompanyFile<DeskEarningsSeasons>("earnings-seasons.json")),
  // set-up al1, analysts and the price by sector (scripts/build-analyst-lag.mts): built on the analysts' consensus, so
  // for the owner and NDA-accepted reviewers like each report's consensus
  analystLag: authedQuery.query(({ ctx }) =>
    ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? readDeskCompanyFile<DeskAnalystLag>("analyst-lag.json") : null),
  // how each share moved with the 10-year yield, oil, the dollar and the high-yield spread beyond the market's own
  // move (scripts/build-macro-reactions.mts): stored prices and FRED series, for every signed-in user like the seasons
  macroReactions: authedQuery.query(() => readDeskCompanyFile<DeskMacroReactions>("macro-reactions.json")),
  /** The bonds view (rule bd1): the Treasury curve, real yields, mortgage and corporate spreads, federal finances, from FRED; null before the first build. */
  bonds: authedQuery.query(() => readDeskCompanyFile<DeskBonds>("bonds.json")),
  /** The bonds view's Treasury auctions card (rule ta1): each regular security's latest auction against the six before it, from the Fiscal Data archive; null before the first build. */
  auctions: authedQuery.query(() => readDeskCompanyFile<DeskAuctions>("auctions.json")),
  /** One company's debt coming due, its rate paid, estimated rating and the cost of refinancing two years (rule rf1); null before the first build or without the company. */
  companyDebt: authedQuery.input(entity).query(({ input }) => companyDebt(readDeskCompanyFile<DeskDebtRefinancing>("debt-refinancing.json"), input.cik)),
  /** The Screener's and the Portfolio's debt columns of every company we hold (rule rf1); null before the first build. */
  debtSummary: authedQuery.query(() => debtSummary(readDeskCompanyFile<DeskDebtRefinancing>("debt-refinancing.json"))),
  companyMacroReaction: authedQuery.input(entity).query(({ input }) => companyMacroReaction(readDeskCompanyFile<DeskMacroReactions>("macro-reactions.json"), input.cik)),
  /** A company's red flags and quality profile (lab rule qf1) with the lab's tests of them; null when the company is not read. */
  companyProfile: authedQuery.input(entity).query(({ input }) => companyProfile(readDeskCompanyFile<DeskCompanyProfiles>("company-profile.json"), input.cik)),
  // what every company is read against and the lab tests' results, without a company (the method library)
  profileTests: authedQuery.query(() => profileFileTests(readDeskCompanyFile<DeskCompanyProfiles>("company-profile.json"))),
  /** A company's sector set (a bank's measures: scripts/build-desk-sector-sets.mts) with its regulatory capital (scripts/build-desk-bank-capital.mts); null when no set reads the company. */
  companySectorSet: authedQuery.input(entity).query(({ input }) => companySectorSet(readDeskCompanyFile<DeskSectorSets>("sector-sets.json"), input.cik, readDeskCompanyFile<DeskBankCapital>("bank-capital.json"))),
  /** Every company we hold read by the company page's cards at one close, with the reference screens and their records (scripts/build-desk-analysis.mts). */
  analysis: authedQuery.query(() => readDeskCompanyFile<DeskAnalysis>("analysis.json")),
  /** Daily total returns of every priced company over three years, packed (scripts/build-list-returns.mts): the Portfolio page reads a list's risk from them in the browser. */
  listReturns: authedQuery.query(() => readDeskCompanyFile<DeskListReturns>("list-returns.json")),
  // the news: headlines, outlets and the companies tied to them for every signed-in user; the local model's readings
  // (event, direction, novelty, the one-line fact) are our own research product, for the owner and NDA reviewers only
  news: authedQuery
    .input(z.object({
      hours: z.number().int().min(1).max(72).default(24),
      scope: z.enum(["all", "registry", "watchlist"]).default("all"),
      ciks: z.array(z.number().int().positive()).max(500).optional(),
      event: z.string().max(40).optional(),
      direction: z.enum(["positive", "negative", "neutral", "mixed"]).optional(),
      newOnly: z.boolean().optional(),
      publisher: z.string().max(120).optional(),
      search: z.string().max(80).optional(),
      limit: z.number().int().min(1).max(200).default(80),
    }))
    .query(({ ctx, input }) => newsPage(input, ctx.user.role === "admin" || Boolean(ctx.reviewerAccess?.acceptedAt))),
  companyNews: authedQuery.input(entity).query(({ ctx, input }) => companyNews(input.cik, ctx.user.role === "admin" || Boolean(ctx.reviewerAccess?.acceptedAt))),
  // the news briefs are the local model's writing (a research product): the owner and NDA reviewers only
  companyBrief: authedQuery.input(entity).query(({ ctx, input }) => (ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? readBrief(input.cik) : null)),
  briefs: authedQuery.input(z.object({ ciks: z.array(z.number().int().positive()).max(500) }))
    .query(({ ctx, input }) => (ctx.user.role === "admin" || ctx.reviewerAccess?.acceptedAt ? briefLines(input.ciks) : null)),
  // the company outlook (every thesis with its reading and its test at this company) is research in progress: the owner only
  companyOutlook: adminQuery.input(entity).query(({ input }) => readDeskOutlook(input.cik)),
  outlookCompanies: adminQuery.query(() => deskOutlookCompanies()),
  // the forward record of the outlook's forecast, scored by a rule written before any line was scored: the owner only
  outlookForward: adminQuery.query(() => readOutlookForward()),
  // the release reading behind guidance g3 and figures f1: the owner only
  candidatesSummary: adminQuery.query(() => readCandidatesSummary()),
  companyCandidates: adminQuery.input(entity).query(({ input }) => readCandidatesCompany(input.cik)),
  // the forecast script (lab set-up ib2): what is expected to move the next quarter's figures and at what weight; owner only
  companyForecastScript: adminQuery.input(entity).query(({ input }) => readForecastScript(input.cik)),
  engineIndex: adminQuery.query(() => readEngineFlowFile<EngineFlowIndex>("index.json")),
  engineCompany: adminQuery.input(entity).query(({ input }) => readEngineFlowFile<EngineFlowCompany>(`company/${input.cik}.json`)),
  opsHealth: adminQuery.query(() => {
    const health = operationsHealth(loadOperationsState(), new Date());
    // someone guessing passwords is the owner's business at once, on every page
    const security = readSecuritySummary();
    if (security.spike) health.alerts.push({ level: "error", code: "sign-in-attempts", text: `${security.failedSignInsLastHour} failed sign-ins in the last hour: see Operations, Sign-in attempts.` });
    return health;
  }),
  // the reader's own holdings (DDL 035, owner's decision 2026-12-09), one row per lot, for the Portfolio page
  holdings: authedQuery.query(({ ctx }) => listHoldings(effectiveUserId(ctx))),
  holdingAdd: authedQuery.input(holding).mutation(({ ctx, input }) => (ownWrite(ctx), addHolding(ctx.user.id, input))),
  holdingUpdate: authedQuery.input(holding.extend({ id: z.number().int().positive() })).mutation(({ ctx, input: { id, ...lot } }) => (ownWrite(ctx), updateHolding(ctx.user.id, id, lot))),
  holdingRemove: authedQuery.input(z.object({ id: z.number().int().positive() })).mutation(({ ctx, input }) => (ownWrite(ctx), removeHolding(ctx.user.id, input.id))),
  // the server's security events (refusals, failed and successful sign-ins) for the Operations page
  securityEvents: adminQuery.query(() => readSecuritySummary()),
  // how current each data source is, by the newest day in its own data (the Operations page's Sources table)
  sourceFreshness: adminQuery.query(() => readSourceFreshness()),
});
