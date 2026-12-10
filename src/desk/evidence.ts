/**
 * The signal ledger: every family of readings the platform holds, the question it would answer for an investor,
 * and what has actually been measured about it. The findings are copied from the research record (the lab's
 * engine README and findings documents, the overnight research notes of 2026-11-16, the volatility handbook) and
 * carry their numbers and samples; nothing here is a forecast. A family moves up only when a test fixed in advance
 * says so. LEDGER_REVIEWED is the day the entries were last set against that record.
 */
export type EvidenceStatus = "candidate" | "risk" | "none" | "invalid" | "untested" | "reference";

export const LEDGER_REVIEWED = "2026-12-06";

export const EVIDENCE_LABEL: Record<EvidenceStatus, string> = {
  candidate: "Candidate, not yet confirmed",
  risk: "Measured: risk, not direction",
  none: "Measured: nothing beyond noise",
  invalid: "First test invalid",
  untested: "Not tested yet",
  reference: "A yardstick, not a signal",
};

export interface SignalFamily {
  id: string;
  title: string;
  question: string;
  status: EvidenceStatus;
  finding: string;
  testedOn: string;
  next: string;
  tool?: { label: string; path: string };
}

export const SIGNAL_FAMILIES: SignalFamily[] = [
  {
    id: "foresight",
    title: "What next quarter's figures would be worth",
    question: "If we knew the next quarter's reported figures today, how much would that pay?",
    status: "reference",
    finding:
      "The ceiling every input is measured against: with the real next quarter fed in, the twenty best-ranked companies made 27.6% a year against 15.6% for the index fund from late 2019 to 2026, and the rank correlation with the following quarter's return against the sector is +0.12 (+0.15 for the surprise against what guidance and our own estimate expected). Our estimates of those figures from public data earn nothing: the price already holds what they hold.",
    testedOn: "451 companies, decisions from 2014 to 2026; portfolios from late 2019 with former index members included",
    next: "An input the market lacks on the decision day. Analysts' consensus, the last public input untested, is now measured (its line below): priced on the day.",
    tool: { label: "Engine", path: "/desk/engine" },
  },
  {
    id: "short-sale-share",
    title: "Low share of short sales in daily volume",
    question: "Do stocks with a smaller share of short sales in their trading do better next month?",
    status: "candidate",
    finding:
      "The only public reading that held inside sectors, and weakly: the less-shorted half of each sector, at index weights, made 1.25% a year more than its sector (t 1.7; rank correlation inside sectors +2.1 per 100, t 2.8). An index tilted that way turned $1M into $2.89M against $2.68M untilted, ahead in each full year 2020 to 2025 and behind in 2026. Short interest itself, the stock of shorts, does not confirm it. Before an earnings report (set-up nb1, 2026-12-06): a higher share than other companies over the 60 sessions before goes with more reports that fail to beat the consensus (rank correlation +0.066, t 3.7) and a slightly lower reaction (−0.036, t −2.7), but added to a forecaster of the report it does not make the flagged reports fall more than the rest (+0.12%, t 1.26, the wrong way).",
    testedOn: "S&P 500 members as they were, late 2019 to 2026; FINRA daily short-sale volume; before reports: 8,982 releases of 295 S&P 500 companies, late 2018 to 2026",
    next: "A paper portfolio followed forward; no decision to trade it. As an engine input it was measured and not carried; the same test repeats on every S&P 500 company once the estimates are collected.",
  },
  {
    id: "reaction",
    title: "First reaction to an earnings release",
    question: "Does the first-session move after a release keep going?",
    status: "none",
    finding:
      "No. On the 50 research companies it had (+5.9 per 1,000 decisions in log score over 10 sessions, 2013–2022), but the test fixed in advance on 440 other S&P 500 companies did not repeat it: −1.2 per 1,000 (90% interval −2.5 to +0.2) for the 353 outside Financials and Energy, −1.7 (−3.1 to −0.3) for all 440. The reaction's rank correlation with the next 10 sessions against the sector there is −0.01, +0.02 and +0.01 in 2005–2012, 2013–2022 and 2023 to mid-2026.",
    testedOn: "490 companies, 28,794 release decisions, 2005 to mid-2026",
    next: "Settled. The 50 alone are no longer used to design a rule.",
    tool: { label: "Earnings", path: "/desk/research/earnings" },
  },
  {
    id: "guidance",
    title: "Company guidance, raised or lowered",
    question: "Does a change in what management guides to show up in the following weeks?",
    status: "none",
    finding:
      "It is priced on the day: raised guidance +0.9% and lowered −1.5% in the release session, and no reliable drift after it (raised minus lowered +0.4% over 21 sessions, t 1.0). Guidance does sharpen our estimate of the next quarter's figures, but the price moves on the miss against it, and the part of the miss we can forecast (rank correlation 0.41 for revenue) has no link with the return after the release (−0.05 to +0.03).",
    testedOn: "Guidance standard g1.2: 48,351 releases, 176,459 statements; 150 companies with guided quarters, 2015 to 2026",
    next: "Settled for guidance alone. It stays an input to the estimate of the next quarter.",
    tool: { label: "Guidance", path: "/desk/research/guidance" },
  },
  {
    id: "consensus",
    title: "Earnings against analysts' consensus",
    question: "Does a report that beats or misses what analysts expected keep moving, and can the surprise be told in advance?",
    status: "none",
    finding:
      "The price moves on it the day it is published and not after. The first reaction's rank correlation with the surprise against consensus is 0.28 (t 25), twice that of the naive year-on-year surprise (0.13); misses fell 1.95% on the day and beats rose 1.06%. Over the following 60 sessions there is no drift (t 1.3), and the owner's quarterly rule lost on it (−0.3% and −1.4% a year). The surprise is partly predictable from the company's own habit (0.30, mostly its last four surprises), but that part moves no price (−0.02): the market expects the consensus plus the habit. Knowing the next surprise for certain would have been worth +1.3 to +1.5% a year. A forecaster of the report that fails to beat, made on the eve from the habit and the price (set-up nb1, fixed in advance, 2026-12-06): the fifth of reports it flags each quarter fails to beat 43.6% of the time against 22.4% for the rest, and reacts no worse: +0.41% against +0.17% (the gap +0.25%, t 2.3, where the rule asked for −0.25%). Where a miss is expected it costs half as much (−1.08% against −2.16%) and a beat pays twice as much (+1.57% against +0.81%). At AMD alone (set-up s1) the same forecast with seven voters was right on 28 of 45 reports where \"it will always beat\" is right on 32.",
    testedOn: "Study c1 (fixed in advance, 2026-11-30): 10,143 releases of 148 S&P 500 companies (tickers A to E, today's members), 2006 to 2026; Alpha Vantage estimates, dated by our own release calendar. Set-up nb1: 20,394 releases of 295 companies (tickers A to M), 15,769 of them forecast, 2012 to 2026",
    next: "A rerun of both on the whole index once the estimates are collected for it. Peers' earlier reports (study p1) do not predict the surprise either: the price and the consensus take them at once.",
    tool: { label: "Earnings", path: "/desk/research/earnings" },
  },
  {
    id: "fundamentals",
    title: "Reported figures",
    question: "Do the filed numbers themselves predict the following weeks?",
    status: "none",
    finding:
      "A small pattern, not a tradable one. After a quarterly report is public, rising costs lean against the next weeks (research and development −0.05, inventory −0.04, selling costs −0.04 as rank correlations; 27 of 64 readings outside the range of chance, about 3 expected). Traded as an account it lost 0.2 to 0.7% a year to simply holding. Value, quality and the pooled engine on reported figures earned nothing inside sectors. Net share issuance (survey test D, 2026-12-04): the lower-issuing half of each sector made 1.12% a year more than the index (t 0.81), and 27 of 200 random tilts did as well or better. The factor wiki's definitions (test w1, 2026-12-06, signs written down first): Piotroski's F-score, Altman's Z, Beneish's M, the earnings surprise against its own history, implied growth, value to price, the P/E against its own history and net debt to EBITDA all stay inside a t of 1.3 as monthly rank correlations with the next month's return; of 73 public measures two reach a t of 2 across members (buyback yield, net issuance) where chance gives 3.7, and none does once members are ranked inside their sectors.",
    testedOn: "430 to 481 companies, 64 reported figures as known on each day; the account 2014 to 2026; issuance under the owner's $10M rule, S&P 500 members as they were, late 2019 to 2026; the factor wiki test on the same members, 84 month ends from October 2019",
    next: "Nothing open. Reported figures serve as inputs, not as a signal.",
  },
  {
    id: "overheat",
    title: "Overheating guard",
    question: "Does a price far above its own trend warn of a sharp fall?",
    status: "risk",
    finding:
      "On the 50 research companies a price in the outermost 2% above its own one-year average was followed by a sharp fall about twice as often as usual (8.3% against 4.4%), and passing over such entries lowered the account's deepest fall from 14.3% to 10.9%. On the full list, exits and warnings of this kind cut falls but cost return: every stop, trend and panic exit lost 0.4 to 3.9% per holding period against holding.",
    testedOn: "50 research companies, 2013 to mid-2026; exits on 495 companies, 2005 to 2026",
    next: "A risk control only, at the cost of return. Not repeated on the full list as an entry guard.",
  },
  {
    id: "iv-rv",
    title: "Implied against realized volatility",
    question: "Do option prices tell us how much a stock will move?",
    status: "risk",
    finding:
      "Yes for size, not for direction: at-the-money implied volatility forecasts the next period's movement better than the last 20 days of realized volatility (rank IC 0.796 against 0.667; within sectors 0.639 against 0.471; the expected move covered the outcome 62.3% against 59.5% of the time). Sizing positions by it gave 9.4% lower volatility and no proven change in return (−4.46 basis points a month, 95% interval −15.96 to +9.97).",
    testedOn: "Option history 2019–2026, paired monthly panel",
    next: "Settled as a measure of size. Direction: see the option readings below.",
    tool: { label: "Volatility", path: "/desk/research/volatility" },
  },
  {
    id: "options-at-release",
    title: "Option readings and direction",
    question: "Do the priced-in move, the skew or a change in implied volatility predict where the stock goes?",
    status: "none",
    finding:
      "No. Four readings around a release showed nothing beyond noise on the 50, and on the full list weekly option readings did not pass a test for many readings at once; the put-call skew even leaned the wrong way. Against the miss versus guidance the skew leans the expected way for earnings per share (−0.14 to −0.18), but not against returns. Away from reports, a monthly tilt inside sectors onto the better half by the published direction found nothing either (5 December 2026): the call-put volatility spread −0.89% a year (t −0.74), the put skew −0.68% (t −0.70), implied minus realized volatility +0.32% (t 0.28), each inside its 200 random controls.",
    testedOn: "918 release decisions of the 50 since 2019; option standard o1, all companies, 2019 to 2026; monthly tilts on every S&P 500 member, November 2019 to November 2026, a company within 30 days of a report left out",
    next: "Nothing open.",
    tool: { label: "Volatility", path: "/desk/research/volatility" },
  },
  {
    id: "tone",
    title: "Tone and wording of filings and releases",
    question: "Does the language of a report carry information beyond its numbers?",
    status: "none",
    finding:
      "Nothing at the release, and a small unproven lift from the tone of the 10-Q/10-K on the 50. How much a filing's text changed from the year before has no link with the next month (rank correlation +0.4 per 100, t 0.5); the companies that changed their text did better, not worse, the opposite of the published effect. The tone of the earnings release itself (test t1, 2026-12-04; Loughran and McDonald's word lists): a release that sounds better than the company's last four is followed by a slightly weaker 60 sessions against its sector, not a stronger one (rank coefficient −0.010, t −1.47, the same sign in 2010–2018 and 2019–2026); the tone's level carries nothing (t −0.16).",
    testedOn: "50 research companies; 31,013 pairs of filings of index members; 30,788 first earnings releases of today's S&P 500 companies, 2010 to 2026",
    next: "Nothing open.",
  },
  {
    id: "macro",
    title: "Macro readings",
    question: "Do rates, credit, oil or the dollar time the market, the sectors or single companies?",
    status: "none",
    finding:
      "No. 15 FRED readings as known on each day found nothing beyond chance for the market over 20 years, nor for the 11 sector funds. The per-company route, debt that reprices within two years times the move in the ten-year rate, has no link either (rank correlation −0.014 to +0.011 over 25,635 decisions). Fed decisions and inflation releases showed exposure and risk, and no edge in timing.",
    testedOn: "Market and sector funds, 20 years; 25,635 company decisions; prediction markets for Fed and CPI",
    next: "Exposure is shown as a description: each share's measured same-day reaction to rates, oil, the dollar and credit spreads beyond the market's own move (1,181 companies, three years of days), and what the filings say for the 50 research companies. The oil and dollar parts of the filings cannot be built for all companies from the stored documents.",
    tool: { label: "Macro", path: "/desk/research/macro" },
  },
  {
    id: "insiders",
    title: "Insider buying and selling",
    question: "Do open-market trades by insiders precede better or worse returns?",
    status: "none",
    finding:
      "Not reliably. Index members with at least one insider buyer in 90 days made 0.13 to 0.22% a month more than the others (t 0.7 to 1.3) in each of three periods; heavy insider selling leaned the other way (−4.7% a year at index weights, t −1.3). Neither passes. The earlier dry run on the 50 (545 purchase windows) had no interval and no controls. Around the reports (study i1, 2026-11-30, 32,418 releases): selling outside pre-set trading plans between two reports goes with a slightly worse reaction to the next one (rank correlation −0.029, t −5.1; about 0.2% a report between none and three or more sellers), and pre-set sales do not, so it is information. It held in every year from 2007 to 2020 and not since 2021, and it says nothing reliable about the surprise itself. Purchases by insiders who do not buy in the same month every year (Cohen, Malloy and Pomorski's opportunistic buyers; survey test A, 2026-12-04), held alone under the owner's rule: 12.49% a year against 15.24% for the index (t −0.46; 48 of 200 random lists at or above). Routine buyers were never five companies in a month, too few to hold. As an input of a forecaster of the report that fails to beat (set-up nb1, 2026-12-06, 15,769 releases): selling outside plans adds nothing (+0.008% to the flagged reports' reaction, t 0.37); it goes with fewer misses, not more (rank correlation −0.030, t −3.7), and still with the slightly lower reaction (−0.026, t −3.3).",
    testedOn: "Form 4 filings of S&P 500 members, officers and directors, three periods to 2026; before reports: 18,929 releases of 295 S&P 500 companies, 2007 to 2026",
    next: "Measured as an engine input and not carried: the small relation with the reaction stands, and it is no forecast of the report. The same test repeats on every S&P 500 company once the estimates are collected. Shown as a description of who traded.",
    tool: { label: "Ownership", path: "/desk/research/ownership" },
  },
  {
    id: "institutions",
    title: "Institutional accumulation (13F)",
    question: "Does buying by large funds say anything about the next quarters?",
    status: "none",
    finding:
      "No. The change in the number of holders, net buying and the change in holders' share, each as known on the filing date, have no link with the following quarter (every t below 1.2). The funds were chosen by their size today, which flatters them if anything.",
    testedOn: "13F standard, 24 quarters from late 2019",
    next: "A clean test needs every filer of each quarter, not today's largest. Not planned.",
    tool: { label: "Ownership", path: "/desk/research/ownership" },
  },
  {
    id: "momentum",
    title: "Momentum, reversal and price patterns",
    question: "Do recent winners keep winning, or recent losers bounce?",
    status: "none",
    finding:
      "Momentum earned nothing inside sectors (−0.9% a year). Short-term reversal is real but small: the last one to five days lean against the next days (rank correlation about −0.013), and five-session losers beat the list by 6.9% a year with a 56% deepest fall and no gain over the index fund. A monthly model built on price patterns made 8% a year after costs, all of it from 2020 on and from companies that joined the index later: hindsight in the list, not skill. Leaving out the three sectors with the weakest year (industry momentum, 2026-12-04): −0.20% a year (t −0.16). Maker-191 (buy a pullback in a 151-day uptrend): +0.30% a trade after costs and a profit factor of 1.14, but −0.24% a trade (t −3.6) against holding the same members over the same days, and the pullback alone, without the trend filter, did better in every period.",
    testedOn: "495 companies, 39 price and volume readings, 2005 to 2026; members as they were from late 2019; Maker-191 on the S&P 500 members of each day, 2005 to 2026",
    next: "Nothing open. Any test on today's members must use the list as it was on each day.",
    tool: { label: "Screener", path: "/desk/screener" },
  },
  {
    id: "short-interest",
    title: "Short interest",
    question: "Do crowded shorts or a jump in short interest matter?",
    status: "none",
    finding:
      "No. Short interest against the value of the shares has no link with the next month (rank correlation −0.3 per 100); days to cover leans weakly the right way (+1.0 inside sectors, t 1.6); the change between two reports shows nothing. Only the daily share of short sales in volume carries something (see above).",
    testedOn: "FINRA short interest, 213 reports from late 2017 to 2026, S&P 500 members as they were",
    next: "Nothing open.",
    tool: { label: "Ownership", path: "/desk/research/ownership" },
  },
  {
    id: "quality",
    title: "Buffett's quality rules",
    question: "Do companies that pass Buffett's financial-statement rules do better than their sector?",
    status: "none",
    finding:
      "Not inside sectors. Outside financials, energy, utilities and real estate, each of the eight rules beat that index by 0.3 to 2.9 points a year and the three stacked (net margin, debt, overhead) by 1.5 (t 1.11), none with t above 2; inside sectors the stacked rule beat its own sector in only 2 of 7. The lead is a lean toward technology, not stock picking. Companies failing all three trailed by 5.1 points a year (t −1.33): avoiding them may matter more than choosing, but seven years cannot show it. Gross profitability with book to market (Novy-Marx; survey test H, 2026-12-04), the better half of each sector: −0.58% a year against the index (t −0.44; 128 of 200 random tilts at or above).",
    testedOn: "Study b1 (fixed in advance, 2026-12-03): the owner's $10M rule, S&P 500 members as they were, late 2019 to 2026, quarters as first filed",
    next: "Shown on every company page as a description, not a vote.",
  },
  {
    id: "calendar",
    title: "Calendar effects",
    question: "Do a company's own best calendar months, or the months it reports in, pay?",
    status: "none",
    finding:
      "No. Same-month seasonality (the half of each sector with the best average return in this calendar month over the past twenty years) made 1.53% a year more than the index (t 1.13) with 10 of 200 random tilts at or above it: exactly at the bar set in advance. A follow-up across all members found no effect: in the same seven years the signal's rank correlation with the month's return was −0.69 per 100 (t −0.71), and in earlier years the month six away, a placebo, did as well. The lead came from a few large companies. Holding only the companies expected to report in the month (the announcement premium): +0.52% a year (t 0.21; 107 of 200 random lists at or above).",
    testedOn: "Survey tests B and C (fixed in advance, 2026-12-04): the owner's $10M rule, S&P 500 members as they were, late 2019 to 2026; the follow-up on members from 2010",
    next: "Nothing open. Over the 50 tries counted so far, the best result needs an annual Sharpe ratio of about 0.67 to stand out from luck; seasonality reached 0.43.",
  },
  {
    id: "vol-managed",
    title: "Less exposure after turbulent months",
    question: "Does holding less of the market after volatile months, and more after calm ones, earn more than holding it?",
    status: "risk",
    finding:
      "A risk setting, not a source of return. With SPY held in inverse proportion to last month's variance (never above 100%), the account made 9.72% a year against 13.90% for SPY from 2010 to 2026, at the same Sharpe ratio (0.89 against 0.88), with half the volatility and a deepest fall of 10% against 24%. Its alpha over SPY was +1.42% a year (t 1.12): +1.95% to 2017 and −0.15% after. With borrowing up to 150%, +2.02% (t 1.15).",
    testedOn: "Test v1 (fixed in advance, 2026-12-04): SPY with dividends and Treasury bills, monthly decisions from February 2010 to November 2026",
    next: "Available as a choice of risk, not as an edge.",
  },
  {
    id: "bond-signals",
    title: "Bond-market signals for holding the market",
    question: "Do interest rates, the slope of the yield curve or credit spreads say when to hold the market and when to hold bills?",
    status: "none",
    finding:
      "No. Each of five published bond signals forecast next month's equity premium from the months before it (Goyal and Welch's bill rate, 10-year yield, term spread and Baa less Aaa spread, and the 10-year real yield), read as each value was known on the day. Only the 10-year yield forecast better than the past average (out-of-sample R² +0.34%, Clark-West t 1.42, short of the 1.645 set in advance). $10 million held in SPY or bills by each forecast ended at $33.5 to $60.9 million, against $60.3 million for the same rule fed only the past average and $89.0 million for SPY held throughout, and below SPY in Sharpe ratio (0.56 to 0.79 against 0.88); every account's alpha on SPY was negative over the whole period. The papers' own verdict on data to 2021 is the same: the best two of these forecast a little and still lost to holding the market.",
    testedOn: "Set-up bs1 (fixed in advance, 2026-12-09): SPY with dividends and Treasury bills, monthly decisions from February 2010 to November 2026, FRED vintages",
    next: "The bonds view stays a description. Treasury auction measures were left out: no published claim about the equity premium.",
    tool: { label: "Bonds", path: "/desk/bonds" },
  },
  {
    id: "frontier-analysts",
    title: "A frontier model as the analyst",
    question: "Can a frontier model reading a company's own news, reports and crowd say where its stock goes?",
    status: "none",
    finding:
      "Not so far, at AMD. Storytellers and a living analyst called the August and November quarters wrong; a path analyst landed on the right side 2 times in 6. Asked whether the stock would reach a level before the level against it within 30 sessions, three analysts' probabilities missed by more than the chance a price with no drift and the implied volatility of that day gives: squared miss 0.287 against 0.247 over 30 calls, 0.263 against 0.233 over 15, and 0.246 against 0.220 for the 10 calls the analyst committed to. That bar is itself about a coin (0.250).",
    testedOn: "AMD, Claude Opus 5.5 analysts reading only what was public on each day, passes from June to October 2026",
    next: "The bar for any such call is now the implied-volatility chance, not the stock's past rate.",
  },
  {
    id: "engine",
    title: "The prediction engines",
    question: "What do the readings give when combined into one decision per company?",
    status: "none",
    finding:
      "Nothing over holding, so far. Version 1 has no edge on the S&P 500 (its release effect did not repeat outside the 50, and its account on the 50, 21.4% a year against 24.6% for holding them, was no evidence either). The per-company engine never stepped out of a stock, and forced step-outs lost money. The pooled engine pays only when fed the real next quarter: $1.528M against $1.453M for holding on $1M over about two and a half years; fed reported figures or our own estimates it never switched.",
    testedOn: "50, then 451 to 464 companies, 2014 to 2026; controls with scrambled readings and a planted factor in every round",
    next: "No predictions are shown in the desk. The open work is the input: what the market does not know on the decision day.",
    tool: { label: "Engine", path: "/desk/engine" },
  },
];
