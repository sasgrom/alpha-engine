/**
 * Build notes shown to the owner at the foot of every desk page: what the page does not have yet, and what could
 * be better together with what we are short of to do it (data, a finished task, compute, or just time). Kept
 * beside the pages so a change to a page and a change to its note travel together.
 */
export interface PageNotes {
  missing: string[];
  /** [what could be better, what we are short of] */
  better: [string, string][];
}

export const DEV_NOTES = {
  today: {
    missing: [
      "Official daily closes still arrive after the session; intraday prices and paths are provisional five-minute snapshots.",
      "Report dates: a date the company has announced comes from Yahoo's calendar (430 of the 1,201 companies we hold on 8 December 2026); the others are projected from each company's own calendar (same quarter last year + 52 weeks, else + 13 weeks) and carry a ~.",
      "Just reported: guidance changes are the guidance standard's (owner and NDA reviewers), built nightly, so a report of the last evening says “guidance not read yet”; the engine's reading of the report is on the company's Outlook view only.",
      "CPI inflation is shown for the newest month that has a year-earlier month: October 2025 was never published (the 2025 shutdown), so October 2026 has none and the card shows September.",
      "Macro: the next publication is FRED's release calendar (since 5 December 2026), shown only for a series whose release days gave the day of at least 95% of its last two years' first publications; a date the source has not scheduled yet (the next jobs report) says so.",
      "“Latest filings” covers every followed company, S&P 500 and Russell 1000 alike, from the desk's own SEC files (both rebuilt nightly).",
      "News briefs (since 25 November 2026, owner and NDA reviewers only): written by the local model from headlines and feed summaries, not the articles; every number and name is checked against the cited stories, and a part that fails shows its headline. The model can still misread who said something (a Seeking Alpha contributor's “rating upgrade” read as analysts') or join two true items wrongly (Costco's special dividend and a $30 membership offer); the check cannot catch either.",
    ],
    better: [
      ["True interval highs and lows and streaming quotes", "tick or streaming data; the current highs and lows are approximations from snapshots"],
    ],
  },
  markets: {
    missing: [
      "Index weights: tiles are sized by market value, not by float-adjusted S&P weight.",
      "Full raw responses at every five-minute slot: compact snapshots are kept each time, raw responses only at the 20-minute marks.",
      "Replay of past sessions: the map shows the latest snapshot only.",
      "Colors other than the return (since 5 December 2026): the move on the last report for everyone; implied against realized volatility and the implied volatility's place in its year for the owner and NDA reviewers, from the latest evening chains (1,149 of the 1,201 companies we hold on 7 December: 497 of the S&P 500 and 652 of the others, whose chains are read since 8 December from their archive's first evening, 30 November; a company without a reading stays grey). A company outside the S&P 500 has no place in its year yet: that needs 100 readings. Guidance is not a map color: between seasons almost no company has a fresh change.",
    ],
    better: [
      ["True interval extremes and a streaming live map", "tick or streaming data; the current map and day paths are built from snapshots"],
    ],
  },
  outlook: {
    missing: [
      "AMD, CVX and JPM have hand-written thesis files; every other company we hold is built from 36 sector templates: the S&P 500 since 2 December 2026, every company of the desk's registry (1,197 files, the Russell 1000 outside the S&P 500 included) from the evening of 8 December 2026, nightly in slices of 25 minutes (rule u1). A company our S&P standards hold no file of is read from the Russell 1000 standards (rule j1), its prices as traded from Yahoo's chart checked against our Russell panel (rule j2); 27 companies no fundamentals standard holds (foreign filers, Bank OZK) are not built. VYLR has its first report and no forecast yet. The figures quoted below are AMD's.",
      "Drivers without data are listed on the page under “Not held yet”, each with what has to be done.",
      "News, analyst items, rumors, Stocktwits and the buy and sell split of trading have no history before November 2026 (trading: March 2026), so their theses show a reading but no record yet.",
      "The records are in-sample: the theses were written before their tests, but on the company's whole history. The forward record is kept since 2 December 2026 and scored on Research, Forward record.",
      "A report the company has published but not filed yet (no 10-Q or 10-K in the standard fundamentals) moves the page to the next quarter once our reading of its release holds its diluted EPS or net income, with the revenue the release printed; the theses that read the statements have no reading until the filing. Until the reading holds the result the page stays on the earlier quarter and names the filing it is waiting on under “Not held yet”. A report published before the open reaches the page the next morning.",
      "A quarter with more than one 8-K of item 2.02 is dated by the first of them that prints its diluted EPS or net income in our reading of the releases (since 7 December 2026; before that by the first of them, which for some companies is a notice weeks before the report: Tesla's deliveries, AbbVie's and Regeneron's research charges, the oil companies' price notes). A pre-announcement that prints the quarter's EPS is therefore the report's day. A report published under another item of the 8-K is dated by its 10-Q or 10-K. The company's own count of such quarters is under “Not held yet”.",
      "Option readings after 28 October 2026 come from the evening Schwab chains: the 50 research companies' since 31 October, the rest of the S&P 500's since 11 November (read since 7 December; until then those companies had no option reading after October). The bell's width comes from the options wherever a contract near the price has a usable quote.",
      "The skew is read inside one expiry and only where both closing quotes pin the volatility within two points (half the spread over the vega), by one rule over the option history since 2019 and the evening chains (rule c5, since 7 December 2026). Outside the most liquid names the quotes are too wide, and there is no skew that evening: on 4 December 169 of 495 chains held one in the two windows the skew thesis reads (264 in some window).",
      "An old skew can stand and vote: the skew thesis reads the newest skew of the last seven days at each checkpoint, and its reading today is the last checkpoint of the open quarter that holds one. On 7 December 52 of its 310 votes stand on a reading more than ten days old (Microchip's is of 17 November, the one evening of 17 whose quotes held a skew).",
      "Only a session's own evening capture is read as its chain (since 7 December 2026): a morning or weekend fetch carries the vendor's volatilities worked out again at that hour.",
      "The move options priced for a report is the at-the-money straddle of the first expiry after it. The report's own part (the ordinary days to that expiry taken out at the price the next expiry puts on a day; 0.73 of the straddle at the median) is shown beside it and read by no thesis.",
      "A company whose shares have not traded for seven sessions of the market has left trading: no forecast is made for it and its page says so (Kenvue, last traded 30 October 2026). Until the seventh session the last forecast stands (Bio-Techne, whose merger closed on 2 December, until 10 December).",
      "Fed, CPI and jobs days on the road ahead are the closing days of the prediction markets we collect; a day no market covers is not shown.",
      "Segment lines are read from the releases from mid-2022 on (the segments before that were different ones).",
      "The forecast (rule n5) is a candidate. Every signal votes; over its test quarters at AMD it is ahead of a coin by less than time shifts of the votes can give by chance. The figures are on the card, and the record grows with every report.",
      "The bar is shown for information. About as many signals are over it as would be by luck alone (three of 37 at a bar of 5%), and with only those voting the record was worse: no single signal held stands out at AMD yet.",
      "Forecasts exist from the first test quarter on (for AMD, May 2023): before that the signals' records are counted and no forecast is made.",
      "The bell has two sides, each as large as the company's own rises and falls have been against its own volatility. In AMD's test quarters its half band held the close 45% of the time and its 8-in-10 band 74% (the options' bell: 45% and 66%): still a little narrow.",
      "The bell is as wide as the stock's last 63 sessions make it: for AMD today 92% a year, against 63% priced by the options, so today's bell is wider than the options' own.",
      "Four corrected theses (B10, B11, R8, M16) are candidates: written after the engine's first run, they are counted and shown, and vote from the first report after December 2, 2026.",
      "The reach beyond the next report (the report after it) does worse than a coin so far; it is shown as a thin dashed line and in the detail only.",
      "The data behind a topic (its name beside the strips opens it) is shown as it stands today, also when the page is read as of an earlier day. The news views cover only the days since November 25, 2026.",
      "The consensus for a quarter is taken from a source that holds the same reported EPS as the release prints. Alpha Vantage's last two estimates for AMD are on another basis (about 25 cents lower), so Yahoo's are used for the last four quarters: the last report beat by 14 cents, not 41, and the one before by 5, not 31.",
      "Yahoo holds the consensus of the last four quarters only. Its answer is saved every night from December 2, 2026; for older quarters a consensus on another basis than the release's cannot be told apart where Alpha Vantage's own reported figure agrees with the release.",
      "The report ahead: revenue has no vote yet (21 guided quarters with an outcome, the vote needs 25), so its bell is the company's habit alone. The EPS vote has been no better than a coin at AMD, so it is shown with its record and does not lean the bell.",
      "The bell of the report ahead is the spread of the last eight landings: four on each side, a coarse bell.",
      "Expected fundamentals: with the whole report known in advance the engine does worse than a coin at AMD (78 of 182). The three figures that can be expected from guidance are slightly ahead (109 of 181), at the edge of their control: a candidate result. They do not vote in the forecast.",
      "The values under \"Expected fundamentals\" are arithmetic on stated assumptions (a required return, a closing multiple, a growth rate), laid out as grids. Earnings per share are not among the expected figures the engine ran on: no expectation of them was known at a quarter's opening.",
      "No write-up by Claude yet: that waits until this version is settled.",
    ],
    better: [
      ["A lean that has earned its place: neither the bar nor every signal voting beats chance at AMD so far", "the reports ahead; signals with a record of their own (news, analysts, the crowd are read but have no history yet)"],
      ["A record for the signals that have none: news, analyst items, rumors, the crowd, the buy and sell split", "their history; the news of June to November 2026 is collected and waits to be read"],
      ["A reading of every thesis for every session, not every fifth", "a daily build of the running readings"],
      ["Segment figures (Data Center, Client, Gaming, Embedded) as series under the chain", "reading the segment lines from the SEC data sets or each release"],
      ["Weights instead of plain counts", "enough forward reports to tell which theses earn one"],
    ],
  },
  forwardRecord: {
    missing: [
      "No verdict before 1 March 2027: the rule's first reading date. Until then the figures are shown with their counts and nothing is concluded from them.",
      "The level is not judged: whether the mean forecast was right about the whole market cannot be told from one season.",
      "The lines of 2 to 6 December 2026 were built on a report calendar that ended in mid-November: 150 of them stood a report behind and are kept out of the record.",
      "A report published before the open is known to the forecast only the next morning, so the evening forecast of its reaction day is always kept out.",
      "The account holds a company that stops trading at its last value; no cash is moved to the others.",
      "The record is of forecast rule n5. A change of that rule starts a new record; a change of the code under it is listed under Readings.",
    ],
    better: [
      ["The report day's forecast knowing a report of that morning", "a look at the SEC's filings of the day before the evening build"],
      ["A record by sector and by the family of signals that pushed", "enough landed reports to split (a few hundred)"],
      ["The same record for the three hand-written companies' version 2 analysts", "their forward notebooks scored by the same rule"],
    ],
  },
  news: {
    missing: [
      "History before 25 November 2026: collection started that day (the FNSPID archive of 1999–2023 is downloading for research, not for this page).",
      "Business Wire, Accesswire, Reddit and Investing.com: their feeds answer empty, refuse us or carry wrong times. GDELT's 15-minute knowledge-graph files are stored since 26 November 2026 (job gdelt-gkg-files: 13,000 to 19,000 articles a weekday name an index company, with GDELT's title, tone and themes), but this page does not read them yet.",
      "English only (owner, 25 November 2026): items in other languages are not stored (about 0.5% of the first day, mostly press-wire translations). A short foreign headline (under four real words) can slip through; an English rewrite of a story by another outlet with other words stays a separate story.",
      "A copy seen two or more days after its story is not joined to it.",
      "Old news in the company feeds: Google News answers a company search with articles of weeks and months before (on 6 December 2026, 9,228 of the day's 11,212 English stories were published more than three days before we first saw them; the median Google News story was 41 days old). Since 6 December the model reads such an article only after every fresh story, so most are never read.",
      "Rumors: the “Unconfirmed” mark is a rule on the outlet's own wording (sources say, reportedly, is said to, in talks). About nine in ten marked stories are unconfirmed reports, but it catches only about half of them: a report whose headline states the news as fact carries no mark.",
      "Company feeds ask every followed company each pass (every three hours) and the other registry companies in turn (70 a pass), so a company nobody follows can be up to a day late from those feeds; the wires and the SEC are read every five minutes.",
    ],
    better: [
      ["Briefs from the articles themselves, not their headlines", "fetching the picked stories' pages: Google News links are redirects and Seeking Alpha is mostly closed, so first a measured sample"],
      ["Joining rewrites of one story by different outlets", "clustering on the model's one-line fact, the company and the time"],
      ["Whether news moves prices: reaction after the story, abnormal news volume, slow diffusion to smaller companies", "weeks of collected news, then the factor test protocol"],
      ["The model reading every story within minutes", "GPU time: it reads about 200 stories every ten minutes, newest first; fresh stories (4,500 to 6,600 a day from 1 to 5 December 2026) come before old articles since 6 December, so a burst of a company feed still delays them by up to an hour"],
      ["GDELT's articles among the stories", "a check of its company matches (an organization named “nasdaq” is often the exchange, not the company) and room in the model's reading for up to 19,000 articles a day"],
    ],
  },
  screener: {
    missing: [
      "Market value from our own data: it is Schwab's. The filed share counts lag a merger by up to a quarter (Kimberly-Clark: 332.6 million filed, 613.7 million after its merger), and a company with several share classes needs each class's count. Beta and the dividend yield are the desk's own since 6 December 2026: beta from the last year's daily closes against SPY's (1,197 of 1,202 companies; five listed too recently), the yield from the last twelve months' cash dividends on today's share basis over the last close (all 1,202; 27 Russell companies without desk files from Yahoo's actions alone). A payment above a tenth of the close before it is left out of the yield and shown on the company page (16 in the year to 27 November 2026: the liquidating distributions of SITC, NLOP, VISN and AIV, the specials of AD and STNE). Schwab's figures they replace: on 4 December beta was 0 for 35 companies and 131 other values were each shared by two to four companies, and the yield was the indicated dividend over an older price (Flowers Foods 2.6%; its last year's $0.75 over the close of $4.53 is 16.5%). The two yields agree within a quarter point or 15% at 1,127 of 1,201 companies; the rest are mostly specials (Progressive, Costco), payers Schwab gives no yield (UWM, Xerox) and quarters with no payment in both the standard prices and Yahoo's list (Accenture, Exelon).",
      "Per-share figures for about twenty companies (several share classes, a changed registrant): Schwab's stand in, shown grey.",
      "Column choice beyond the two views. Saved screens (since 5 December 2026) are kept in one browser: they do not follow you to another device.",
      "Valuation as it stood on past dates: the as-traded prices and the point-in-time fundamentals are in the research database, but nothing joins them for the screener yet.",
    ],
    better: [
      ["Sorting by measured signals", "signal readings beyond the 50 research companies"],
    ],
  },
  company: {
    missing: [
      "Valuation, probability and sentiment panels: not carried from the old company page on purpose (the old factor engine never passed an out-of-sample test).",
      "Red flags and quality profile (since 8 December 2026): five published warning signs and five quality readings, read nightly from the standard fundamentals and the prices as traded for 1,159 of the 1,201 companies we hold. The other 42 show no card: 27 have no standard fundamentals (25 foreign issuers that file no quarterly report, Bank OZK and Array Digital Infrastructure), 14 have statements but no prices as traded (Southern Copper, Enphase, Plug Power, Commerce Bancshares and ten more) and one has no recent quarter in the standard (Aimco). The highest tenth of a sign is cut among every company we hold that it reads, not among an index's members. Prices and the day read are the weekly Russell 1000 panel's; the statements follow the nightly refresh.",
      "Red flags: the manipulation score needs all eight of its indices and has them for 513 companies (a company whose filed lines give no depreciation, receivables or overhead figure has no score; the missing index is named on hover). Banks, insurers and real estate trusts (249 companies) are read for share issuance and volatility only, as the studies leave them out. Two more signs were tested and are not shown: the put-call volatility spread and the reaction to the last report, whose inputs cover the S&P 500 only and end in November 2026.",
      "Quality profile: 793 companies have a score. Of the companies outside finance and real estate, 117 have none: for 68 the standard fundamentals read no depreciation line (45, AMD, Cisco and Okta among them) or neither an operating income line nor a separate interest expense (31, Eli Lilly, Nike and Honeywell among them) in the last four quarters, 13 have under 200 sessions of prices, and the rest lack another filed line. The card names the readings that could not be formed.",
      "Red flags and quality profile are descriptions, not votes: tested in the owner's $10M portfolio rule from November 2019 to December 2026, no warning sign paid in both indexes and the quality score lost 1.4 to 2.0 points a year. The figures on the cards are the lab's own runs (set-ups a1 and q1), which are repeated by hand, not nightly.",
      "Filings: 10-K, 10-Q and 8-K with their amendments: the release calendar to 12 November 2026, then the nightly SEC cache. Proxy statements, prospectuses and insider forms are not listed.",
      "The reader shows earnings releases only, as plain text (tables as rows of cells). Annual and quarterly reports open at the SEC.",
      "Statements: a share count filed in thousands or millions, or a per-share figure a hundred or a thousand times off, is shown corrected (marked u, the figure as filed on hover) when exactly one power of ten brings it to the quarter's own figures, the line's neighbouring quarters or a later filing of it (since 6 December 2026: 10 at three S&P 500 companies, Brown & Brown's fourth quarters of 2016 to 2018, Coherent and Bloom Energy; 67 at 12 Russell companies, Iovance, Ashland and Loar among them). Still named, not shown, with the reason on hover: 12 S&P figures at six companies and 73 Russell figures at 21. They are a parent's or a shell's round count before a spin-off, merger or listing (28, Viatris' 100 shares, Smithfield's 1,000), Corteva's earnings per share filed as its net income to common (17 quarters of 2019 to 2023) and Nutanix's once, and the figures of a SPAC or shell and the business it joined in one filing (Aurora, Open, SoFi, Vertiv, Linde's shell of 2018); their years have no per-share figure. Total debt is named, not shown, where the standard adds it from the debt due within a year alone with no long-term debt read for the quarter (since 8 December 2026; 476 quarters at 45 S&P 500 companies, 491 at 72 Russell companies): Air Products' $1.0B against the $17.8B it filed, while Teradyne or Lululemon simply have no long-term debt.",
      "Fund holders' share of the stock (13F k16.14, since 6 December 2026): where a company has an unlisted class, it is the share of its listed classes on the latest balance sheet (Nike's class B: 70.4% in September 2026, 57.1% of every class before; 25 S&P 500 and 63 other Russell companies in the latest quarter). The class each held security is comes from the titles the funds file; a balance sheet counts only when its classes add up to the weighted-average shares within 3%, so issued counts with treasury shares in them do not (Tyson, Constellation Brands). A later cover count of the listed class itself stands (Optimum 2026). A class count up to 400 days old is kept when the later reports give none (Molson Coors's of June 2024, through the quarter of June 2025). A quarter whose funds' shares exceed the count shows no share, with the reason (Hyatt 2025, Dropbox 2026, SPAC quarters, whose balance sheets leave out the shares subject to redemption).",
      "Russell companies outside the S&P 500 have statements, insiders, filings, the earnings history, guidance (g3, since 5 December 2026) and splits and dividends from Yahoo's corporate actions (since 5 December 2026, refreshed weekly; the standard prices hold the S&P 500 only). Yahoo's splits since 2010 are checked against every filed share count: on 5 December 108 agree, 18 have no counts around them, one moved otherwise (Madrigal's 2016 1-for-35, when its merger issued shares) and one is not a split (SYNNEX's 2020 spin-off of Concentrix, which Yahoo lists as 2-for-1, is shown as a distribution). Since 6 December a distribution of Yahoo's that holds a split is shown as both when every share count restated across its day moved by the same whole ratio (111 agree): Colfax's 1-for-3 of April 2022 with the ESAB spin-off (Yahoo: one factor, 0.581), ITT's 1-for-2 with its 2011 spin-offs, and Liberty Media's 2014 issue of two Series C shares for each share, read as 3-for-1 (the rest of Yahoo's factor, 0.955, stays a price factor). Their fund holdings by quarter come from the 13F standard (k16.14 since 6 December 2026, 416 filers: 670 of the 712, 643 of them with a share of the stock in the latest quarter, 54 quarters from mid-2013), with the share of the stock from the Russell standard fundamentals' share counts on Yahoo's checked split basis; where a company has an unlisted class, from the balance sheet's count of its listed classes (63 companies in the latest quarter); or from their weighted-average basic shares where a company files no usable total count or one of a single class (39). Another listed class of the same company is counted share for share with the main one (Under Armour's, HEICO's and Zillow's class A), and so is an older CUSIP from before a reverse split or a change of name (Outfront to 2024, Colfax for Enovis). A quarter with no count, or where funds also hold a listed security the books do not count (Liberty Media's SiriusXM and Braves tracking stocks to 2023), shows no share, with the reason. The other 42 have no holders rows: 37 the desk names only by their SEC number (most stopped filing between 2021 and 2025), the new listings NIQ, DPC, INIO and JMKE, and SITC, whose prices before its 2024 spin-off do not match Yahoo's closes.",
      "Guidance: a quarter's reported adjusted EPS is the figure its release printed, read from the release's reconciliation table (S&P 500: 1,299 of the 2,203 adjusted quarterly periods) or, where that reader read none, by Claude Haiku (the figures standard f1, since 5 December 2026: 679 S&P and 1,817 Russell periods; where both read a quarter they agree to the cent in 98.3% of 12,635). 31 S&P and 65 Russell quarterly periods have no figure; 92 and 90 are not reported yet. A fiscal year's adjusted EPS comes from the tables only (342 of the 1,452 S&P years; Haiku's reading holds quarters), so a Russell company's adjusted years have none. A fiscal year's GAAP EPS is the 10-K's figure as first filed (SEC companyfacts, since 5 December 2026: 720 S&P and 528 Russell years compared; the quarters cannot be summed, each divides by its own shares).",
      "Guidance: a guided EPS more than half away from the reported figure is shown as another measure, not compared (S&P 500: 313 GAAP and 100 adjusted periods; Russell: 415 and 266): the basis was misread, the figure changed meaning after the guidance, or a small figure was beaten or missed by more than half (most of eight adjusted Russell periods checked: Five Below printed $0.86 against a guided $0.50 to $0.61).",
      "The engine's reading is on the Outlook view for the S&P 500 companies; the Russell companies outside the index have none.",
      "Exact times for 8-Ks absent from the release calendar: those markers are explicitly filing-date only; calendar releases carry their exact ET publication time.",
      "Analysts' consensus (Earnings card): Yahoo's, looked up nightly since 2 December 2026 for the S&P 500 companies and since 5 December for the other Russell 1000 companies, shown to the owner and NDA reviewers. A company that reports in another currency (Spotify, in euros) shows no consensus: its figures are not in dollars. Alpha Vantage's longer history (back to 1996) is used in research, not shown.",
      "Peers (since 2026-11-28) are measured: daily moves after the market correlate at 0.30 or more over two years, and the two share an industry ETF (N-PORT holdings). They are measured once a quarter, on the Russell 1000 research panel, so they lag by up to a quarter; a company in no industry ETF shows its measured peers marked as such, one with none shows the largest of its industry, labelled as not measured. A peer outside the index has no trading figure.",
      "A company whose shares have not traded for seven sessions of the market is marked “No trade since” and shows no projected report (since 7 December 2026: Kenvue). Between its last trade and the seventh session it keeps its projected report (AES, Bio-Techne and DoubleVerify on 7 December). A live price counts only when its last trade is of the session: the vendor keeps answering with the last price of a share that has left the market.",
      "Trading strip under the price chart: the last 60 sessions' dollar volume against the usual day; it has no direction (buying and selling are not split).",
      "Options card, the price chart's cone and the implied move of the next report (owner and NDA reviewers): every S&P 500 company from its latest evening chain since 5 December 2026, every other company we hold since 8 December (690 of the 700 Russell companies outside the S&P 500 that evening). The at-the-money volatility is read only from a quote with a bid, a spread no wider than its mid and a strike within 5% of the price, so a thin evening chain can leave a window empty (11 companies' one-month window on 4 December).",
      "Option chain dialog (owner and NDA reviewers): every complete evening capture in the archive can be opened (the 50 research companies since 31 October 2026, the rest of the S&P 500 since 11 November, the other Russell companies since 30 November); older chains were never captured, the option standard o1 holds only volatility readings.",
      "Implied volatility (owner and NDA reviewers): the option standard o1 to 13 November 2026 (DoltHub's vendor volatility, about three readings a week before 2025), then each evening's Schwab chain read the same way. The 60- and 91-day readings start with Schwab's chains: DoltHub's chains reach about six weeks out. A thin chain (evening bids of zero) gives no 30-day reading that night. The 25-delta skew is shown only where the closing quotes pin it within two points a contract (since 7 December: 68 of 498 companies on 4 December); elsewhere there is none.",
      "News: the last 30 days of stories since collection began on 25 November 2026; “About it” needs the model's reading, the company's own SEC filing or a wire's ticker tag, so a story not yet read shows only under “Every mention” when its company feed returned it. A followed company's News card opens with its brief (owner and NDA reviewers): the morning brief since the previous close and the day's updates, shown for three days.",
    ],
    better: [
      ["The funds' share of the stock at Tyson, Constellation Brands, Coca-Cola Consolidated and Warner Bros. Discovery, which file per-class issued counts only (treasury shares included)", "a count of the listed class outstanding: their balance sheets give none, and their per-class averages are averages, not counts"],
      ["A quality score and a manipulation score for AMD, Cisco, Eli Lilly, Nike and the other companies whose depreciation or operating income the standard does not read", "more depreciation, operating income and interest tags in the fundamentals standard (a new version of its rules, with its gates)"],
      ["Red flags and the quality profile for the 14 companies with statements but no prices as traded", "the as-traded prices of rule j2 for them: it holds 686 of the 712 Russell companies outside the S&P 500"],
      ["The warning signs and the quality score tested over decades, as the published studies were", "point-in-time index membership before September 2019 and filed statements before 2009: our test starts in November 2019, one long rise led by the companies the signs flag"],
    ],
  },
  signals: {
    missing: [
      "A view of the later engines (per-company, pooled, the ceilings, the miss forecaster): the Engine page shows version 1 only.",
      "An evidence history: the ledger is written by hand from the research record, it is not generated from test runs.",
    ],
    better: [
      ["A hit-rate per family that updates nightly", "the engine running inside this repository (it lives in the research repository)"],
      ["The less-shorted tilt followed forward as a paper portfolio", "the owner's go (parked for later in docs/TODO.md); FINRA's daily short-sale files are collected every weekday since 5 December 2026 (job finra-short-volume)"],
    ],
  },
  earnings: {
    missing: [
      "The reaction against the move the options priced starts with the chain archives (the S&P 500's on 11 November 2026, the other Russell companies' on 30 November, read since 8 December): 46 reports this season, 11 of them Russell companies outside the S&P 500, the history grows by one season at a time. The older option history (DoltHub, 2019 on) has no expiry closer than 10–17 days, too far to price one release.",
      "The reaction runs from the last close before the release to the first close after it when the release's time is known: the SEC's acceptance time of its 8-K, and for the latest report Yahoo's time where it is earlier (a release sent before the open and filed later). On 5 December the two agree for 1,103 latest reports and Yahoo's earlier time decides 7; a release filed during the session with no earlier time spans the two sessions around the report day, marked ².",
      "Earnings history (company pages, Seasons by sector): every release since December 2021, where the release calendar starts. 32 of the 1,202 desk companies have none (5 December 2026): 25 foreign issuers (20-F or 40-F, results on 6-K, no 10-Q), Bank OZK (no SEC financial data) and Array Digital Infrastructure (the Russell panel has no usable price history for it, so the Russell fundamentals leave it out) have no company files; EchoStar, Urban Outfitters, Highwoods Properties, Net Lease Office Properties and Liberty Live file no 8-K under Item 2.02 (Urban Outfitters' quarterly 8-Ks name Item 8.01), so the release calendar marks none of their reports. Reports before the latest are timed by the SEC filing alone, so a release sent before the open and filed after the close (as Charles Schwab's) is measured a session late: 1 of 1,110 latest reports. 2.7% of the 23,395 reactions are untimed (²). 65 companies have a gap of more than 130 days between releases (82 reports the release calendar does not mark as earnings, as MicroStrategy's of 2022–2023): the chart leaves the gap, and a move across more than 100 sessions is not given.",
      "The consensus is Yahoo's, looked up once a night since 2 December 2026 for the S&P 500 and since 5 December for the other Russell 1000 companies. A report shows its surprise when Yahoo's report date is within three days of ours (497 of 500 on 3 December), and readers without the agreement do not see it.",
      "Each past report's consensus in the earnings history (since 5 December 2026, owner and NDA reviewers): Yahoo's last four quarters (the answers kept since 2 December), else Alpha Vantage's history, which is collected 25 companies a day, the S&P 500 first (248 of 502 on 5 December), then the other Russell 1000 companies. On 5 December 5,815 of the 23,390 reactions have one: 4,857 against a figure the release printed (its adjusted EPS, else its GAAP EPS), 958 a source's own two figures on its own definition (marked ³: another basis, or a report before a later split, as Amazon's before 2022). Where a source's reported figure is the release's GAAP EPS, a one-time item shows as the surprise (GE Vernova, April 2026: GAAP EPS 17.44 against a consensus of 2.00).",
    ],
    better: [
      ["A consensus that does not depend on how a source labels its reported figure", "a dated consensus history from a source that states its basis (Zacks files; the owner said not yet)"],
    ],
  },
  volatility: {
    missing: [
      "The page covers every company we hold with a 30-day reading on the latest evening chain (1,149 of the 1,201 on 7 December; the Russell companies outside the S&P 500 since 8 December, with readings from 30 November on). The history chart of each is on its company page; the rank needs 100 readings in the year, so those Russell companies have none until spring 2027.",
      "Since 5 December the evening chains are read without adjusted contracts (after mergers and spin-offs: FOXA1, DD2 and 23 other chains on 4 December) and a contract's volatility counts only with a two-sided quote. The option standard o1's own Schwab rows (30 October to 13 November) were read without these rules: against the same captures their 30-day readings are identical (560 of 560), their 91-day readings differ in 37 (BA, COF, COP, CVX; up to 1.3 points) and their skew in 21 of 559, where a zero-bid contract fell between the deltas (AT&T −93 points against −2, Rivian).",
      "The option standard o1's DoltHub 60- and 91-day readings are flat extrapolations of expirations up to six weeks out (the lab code's ten-day limit compares years with days; 539,694 of 539,843 rows carry the flag): the desk shows the 91-day history from Schwab's chains only.",
      "Earnings moves against the priced move per company are on the company page and the Earnings page; a company has at most one season of them (chains since 11 November 2026, the other Russell companies' since 30 November).",
      "The 25-delta skew is shown only where the closing quotes pin the volatility of every contract it is read from within two points (half the spread over the vega; since 7 December 2026): 68 of 498 companies on 4 December. For the others the quotes are too wide to hold a skew, and none is shown. Read from any quote with a bid, as before, the reading of 76 of 459 companies usually moved by more than three points from one evening to the next (Hormel by six, where it read 11 points below zero). The skew before 14 November is the option standard's, read without this condition.",
    ],
    better: [
      ["Term-structure readings with their own evidence (the skew and the call-put spread were tested away from reports on 5 December 2026 and carry no direction: Signals, “Option readings and direction”)", "60- and 91-day history: DoltHub's are flat extrapolations, so the term slope's own record starts with Schwab's chains in October 2026"],
      ["Sizing for a whole portfolio with sector and liquidity caps", "stored positions: the platform has no portfolio object"],
    ],
  },
  macro: {
    missing: [
      "Measured share reaction (since 6 December 2026): the slope of each share's daily total return on the day's change of the 10-year yield, WTI oil, the broad dollar index and the high-yield spread, with SPY's return and the other three series in the same regression (errors allow two days of carry-over), over the last three years of sessions that carry every series' own figure: 728 sessions to 25 November 2026 on the first run, 1,181 companies the Russell 1000 panel prices, 250 sessions needed. It is the move beyond the market's own on such a day, and nothing from the filings is in it. Beyond two errors: yield 582 companies, spread 421, oil 241, dollar 103, where chance alone gives about 59. The same figures stand in the company page's Risk card.",
      "The market's own reaction and each share's whole move (since 7 December 2026): SPY's return on the four series alone over the same sessions, and each share's regression without the market's return. On the first run the market moved −1.8% with the yield +50 bp, −4.7% with the spread +50 bp, −1.0% with the dollar +2.5% and −0.2% with oil +10% (inside two errors). A share's whole move is beyond two errors for 883 companies on the yield, 1,061 on the spread, 297 on oil and 182 on the dollar: Nvidia's +4.3% beyond the market on the yield is a whole move of −0.1%, since its market slope is 2.4. Every figure holds the other three series fixed, and the spread moves with the market: read without the spread, the market's yield figure is +0.5% (inside two errors), as in the three years before (+0.2%), which have no spread.",
      "The measured reaction describes three years; it is scaled in a straight line from daily moves far smaller than the round move shown, and it has not been tested as a forecast. Of the companies beyond two errors both in this window and in the three years before, the sign held for 151 of 217 on the yield, 91 of 97 on oil and 31 of 34 on the dollar; the dollar was beyond two errors for 340 companies then and for 103 now, only 34 of them in both. The spread has no earlier window: FRED's history of it starts on 5 December 2023.",
      "The dollar index is a noon rate, so the next session's change is read with the day's and the two slopes are added. For the market as a whole the lag shows (SPY's return against the next session's dollar change: correlation between -0.14 and -0.23 in three periods, against the session before about zero); company by company the next-session term alone is beyond two errors for 46, fewer than the 59 chance gives.",
      "No measured reaction for 6 S&P 500 companies (Seagate, TE Connectivity and two new listings are not priced in the Russell panel; two more have fewer than 250 sessions) and for 19 of the other Russell companies (listed too recently, or too few priced sessions in the window), as of 6 December 2026.",
      "Oil exposure: a handful of companies tag fuel cost or oil revenue; the dollar's figure is revenue translation only, not profit or hedges.",
      "Scenarios cover the 50 research companies: the exposure evidence is not built for the rest of the index.",
      "Scenario view, the share's reaction (since 6 December 2026): beside each filing figure stands this page's measured reaction, scaled in a straight line to the chosen move and muted inside two errors; a row's evidence gives its sessions, its t and the three years before, and since 7 December the share's whole move and the market's own. The Macro Transmission Atlas's median it showed before (46 companies, the share's whole move on past moves of the series at several horizons) is no longer on the desk.",
      "Exposure as known on past dates (needed for any test).",
      "Fixed against floating debt and hedges: every figure here is an upper bound.",
      "Rate sensitivity of the balance sheet (since 8 December 2026): every company we hold, from the standard fundamentals in the Screener's file, not the research 50's exposure evidence. On 8 December 912 of the 1,201 companies carry debt in it (432 of the S&P 500, 779 of the Russell 1000), 662 of them with operating income above zero over the last four quarters. Left out: 17 S&P 500 companies and 13 other Russell companies whose last quarter's total the standard adds from the debt due within a year alone, reading no long-term debt. Most file it under a tag the standard does not read (Air Products, Chevron, Deere, JPMorgan, T-Mobile); a few have none (Teradyne, Lululemon). A company whose operating income is barely above zero heads the list (Huntsman: $2.04B of debt against $1M).",
    ],
    better: [
      ["Total debt for the companies whose long-term debt the standard does not read (on the company pages since 8 December 2026 their total is named, not shown: 476 quarters at 45 S&P companies, 491 at 72 Russell companies, among them a few with no long-term debt)", "the standard fundamentals reading what these companies file: Air Products tags its balance-sheet long-term debt only split by related and other parties (the standard does not add up such split figures, by its rules), Chevron files the total with its current part, T-Mobile and others use their own tags"],
      ["The measured reaction set against what the filings say: whether a company's repricing debt, fuel cost or foreign revenue goes with the sign and size of its share's reaction", "the exposure evidence for every company: its fuel-cost and foreign-revenue parts come from 10-K/10-Q documents cached only for the research 50"],
    ],
  },
  guidance: {
    missing: [
      "Measures other than revenue and earnings per share (since 5 December 2026): the GAAP margins, operating income, operating expenses, net income and tax rate, and the cash measures (operating and free cash flow, capital spending), are compared on the company page with the standard fundamentals' first-reported figures, a fiscal year from its four quarters (7,478 periods of the S&P 500 and Russell 1000 on 5 December); a margin more than ten points from the guidance is another measure. Adjusted figures, EBITDA and growth are shown as guided, and this page's record covers revenue and EPS only. Amounts stated in thousands, changes in basis points and the share count are left out.",
      "Releases since the guidance standard's last nightly build (02:25): the page says to which day it reads.",
      "Since 5 December 2026 a fiscal year's guided revenue below a third of the company's revenue over its last four reported quarters (as known at the release) is left out, and capital spending or expenses written in parentheses count as spending. On 5 December that left out 68 figures of the S&P 500 and Russell 1000 companies, every one a quarter's figure read as the year's (Intel, UPS, Ingram Micro), a segment (Marriott's gross fee revenues, Coinbase's monthly transaction revenue) or a target, and turned 236 negative spending figures (Vistra, Republic Services) into the spending they state. Since 6 December a fiscal year's guided EBITDA is set against the company's operating income plus depreciation and amortization over its last four reported quarters: below 15% of it, or below half and called an increment, a benefit, savings, a run-rate or a quarter's EBITDA in the words around the figure, it is left out. That left out 12 figures, every one a part of the year (Waste Management's Sustainability Growth segment and its projects' incremental EBITDA, Iron Mountain's Project Summit benefits, LyondellBasell's run-rate targets, NRG's incremental run-rate, Graphic Packaging's and AptarGroup's incremental EBITDA, RXO's first quarter); the lowest real yearly figures were Maravai's 2023 (0.17 of the year before) and VISN's 2026 (0.27). A year's figure whose period the release names as another day is a quarter's column of a table and is left out too (17 figures of the desk's measures in the guidance standard: SBAC's second quarter of 2010, Entegris' quarters of 2025 and 2026). Earnings per share are not checked: a real change can be as large as a misreading (Gilead's 2026 charge, FMC).",
      "How two releases are compared (since 6 December 2026). A per-share figure given before a split is put on the shares after it, marked s with the figure as stated on hover (65 updates of 24 S&P companies, 12 of 5 Russell companies: CrowdStrike's raise of August 2026 reads +2.0% after its 4-for-1 split instead of a 74% cut, DuPont's +1.7% after its 1-for-3 instead of +205%). Where the release itself names the earlier figures, the change stands on its words: of the S&P 500's 5,389 changes 412 are named, 408 as the figures the desk had read (marked n) and 4 as others (marked o; the change is then measured from the release's own: Lennox, AbbVie, GE Vernova twice); of the Russell companies' 6,470, 547 (533 and 14). A change above 25%, or 5 points for a share measure, that the release does not name is marked “check”, muted and left out of the counts: 85 of the S&P 500 (30 in EPS; 112 and 41 before) and 162 of the Russell companies (51 in EPS; 213 and 74). Not read as named: a single earlier figure (as often last year's result), losses written as positive figures, two measures sharing one “versus prior guidance of” (nVent), and an earlier range more than ten times away (another line of a table: Shift4). Figures stated in cents are read as dollars (245 statements of 50 companies).",
      "Quarters and fiscal years apart (since 5 December 2026): the record and the habit read them from the nightly desk build's file; a file built before it shows the whole record only. A fiscal year's GAAP EPS is the 10-K's as first filed (since 5 December 2026); a Russell company's adjusted years have no reported figure (Claude Haiku's reading of the releases holds quarters), so its adjusted record is quarters only.",
    ],
    better: [
      ["Fewer large changes left with “check” (85 of the S&P 500, 162 of the Russell companies)", "most are real changes whose reason stands elsewhere in the release (a charge, an acquisition, a new definition: Humana, Honeywell, Roper), the rest a misread column or segment: a reader that keeps the statement's column (quarter or year) and the segment it names, and the release's own sentence about the change"],
      ["A record for the adjusted margins and income, and the other measures in this page's record", "the releases' adjusted figures read beside their guidance (the release reading holds revenue, GAAP and adjusted EPS and net income)"],
    ],
  },
  ownership: {
    missing: [
      "Insider filings since the insider standard's last nightly build (03:35, Monday to Saturday): the page says to which day it reads.",
      "Institutional accumulation reads a merger paid in shares as buying: the ranking leaves out the companies whose index-like books changed their shares by 20% or more in a quarter (shown on request) instead of checking the company's own share count.",
      "Short interest: the desk keeps FINRA's last 24 settlements (a year; the archive on D: goes back to December 2017). A share of shares is split-corrected from the company's split list (the standard prices for the S&P 500, Yahoo's corporate actions for the other Russell companies, since 5 December 2026); past the list's last day, a settlement whose share count may straddle a split (its next quarter's count a split ratio away) gets no share.",
    ],
    better: [
      ["Ranking companies by discretionary insider selling before their reports", "a test fixed in advance: study i1 found it a weak candidate for the reaction only (about 0.2% a report, not since 2021)"],
    ],
  },
  flows: {
    missing: [
      "Successor links between filers are set by hand, each checked on the cover pages (a book that moves into another filer's report, named there, with totals that add up): BlackRock (six subsidiaries filing for themselves until 2016, then BlackRock Inc. until mid-2024) and Vanguard (one filer until 2025, seven entities since 2026) since 5 December 2026, and since 6 December T. Rowe Price (two filers since 2022), Nuveen (TIAA's earlier filers), Raymond James, UBS, Pictet, Amundi, Russell Investments, Bank of America (Managed Account Advisors), Janus Henderson (Janus Capital), Morgan Stanley (Parametric, Eaton Vance), JANA and Greenlight. Each is read as one fund across the change, with flows in the quarter of the change; the company pages' holders history (13F standard) reads them the same way. A book that enters another report unnamed (OppenheimerFunds into Invesco in 2019, Putnam into Franklin in 2024) is a reporting change: that fund has no flows in that quarter.",
      "Stock-funded mergers where the acquirer's holder list changes (many holders of the target become new holders of the acquirer) still read as purchases. Exchanges that leave the holder list unchanged are recognised and left out.",
      "Options: puts and calls are read from the reports and shown per fund, but not drawn in the hall or counted in any flow.",
      "Securities outside the covered companies (funds, bonds, foreign shares) are the entrance, marked Outside; the reports hold them, the hall does not show them. Covered since 2026-12-05: the S&P 500 and the other Russell 1000 members the funds hold (1,191 companies in the third quarter of 2026), with the sectors the desk shows. Since 6 December a company's other listed class counts with it share for share (HEICO's and Brown-Forman's class A, U-Haul's Series N, News Corp's class B), and so do its older CUSIPs from before a reverse split or a change of name (DowDuPont for DuPont, Colfax for Enovis, Outfront to 2024), Qiagen's new CUSIP at each of its share consolidations of 2024, 2025 and 2026 (each still reads as about 5% selling: the consolidation takes shares away) and IAC's CUSIP of 2020-21 for People Inc.",
      "History from mid-2013 (since 5 December 2026: the tracked funds' reports back to 2013 were fetched, 8,537 tables; since 6 December the 52 untracked filers that held $50bn or more at two year-ends or at the latest were added, 2,150 tables, 416 filers in all). By the SEC's Form 13F data sets the tracked filers hold 76% of all 13F value in 2013 and 86% in 2026, so a small part of the rise in the funds' share of a stock is still the list. The March 2013 quarter is left out: the XML holdings table the books read begins with reports signed from mid-May 2013 (37 March reports carry it), so only 27 of the 416 funds have a March 2013 book; a quarter with fewer than 60% of the usual number of reports is not shown.",
      "Filing dates: outcomes “once the filings were public” start at the 45-day deadline, not at each report's own date.",
      "Confidential holdings: 92 later additions to reports have no table in the cache, and Norges Bank's reports become public a year late.",
      "A phone layout for the hall; on a narrow screen the reading view is the usable one.",
      "People: age comes from the firm's first SEC filing (EDGAR's records begin in 1993-1996, so the oldest firms all look the same age), not from its founding or its leader.",
      "People: the hall's People audience and the money map's Famous faces name 57 investors behind 59 of the funds (since 26 November 2026; a firm whose leader has no sourced page stays under its own name). Members of Congress (their House and Senate transaction reports), insiders (Form 4) and activists (Schedule 13D stakes above 5%) are groups of the money map only; in the hall, Nancy Pelosi stands as a placeholder by the entrance, and Donald Trump too: executive-branch financial disclosures are not collected.",
      "The money map (the main view since 2026-11-26): tiles are sized by the latest quarter's holdings, so a company the funds held only earlier is small or absent in old quarters; at most 60 pins of a group stand on the map; no logos on the tiles yet; the map is not reachable by keyboard (the lists on both sides are).",
      "The map table places a company at today's headquarters (its SEC record keeps no history), so a company that moved, such as Tesla or Oracle to Texas, counts there in earlier quarters too; 23 companies headquartered abroad share one flag.",
      "Leaders: 95 of the largest filers have a leader from public sources (men and women as the sources name them; T. Rowe Price, Amundi and Janus Henderson added on 6 December 2026), from the books' first quarter in 2013 since 6 December 2026: 2,103 of their 2,403 quarters before July 2020 name a leader (2,122 of 2,171 since), each earlier leader dated by a sentence found word for word on its page. Gaps stay where no page dates the leader (Sumitomo Mitsui Trust, Fidelity International to 2018, Capital Group to mid-2015, RhumbLine, Boston Partners, Van Eck before 2020; a year without a month counts only the months it certainly covers). The other funds, and those quarters, stand as wooden mannequins.",
      "How it trades (added 2026-11-28): dollar volume of the map's companies, week by week, against each company's usual day. Volume has no direction: a daily bar cannot split buying from selling (its estimate is the day's move restated); net buying comes from intraday bars (next note). Real money in and out shows only for ETFs, from their share counts: SPY and the sector funds since 2026-11-11, 51 funds since 2026-11-28; the session each count belongs to is still being measured. The 3D hall and the reading view do not have this layer.",
      "Net buying (added 2026-11-28): an estimate from intraday bars, shown on the map (Trading shown as: Net buying), in the sector table and on the company page. Each bar's dollars count as buying when it closed above the bar before (tick rule). 1-minute bars from 2026-10-12, 5-minute bars from 2026-03-13; earlier weeks have none. The Russell 1000 members outside the S&P 500 joined the map on 2026-12-05: their intraday bars begin with the save of 2026-11-30 and their daily bars in the prices table only with their own fetch, so their weeks start late, and the market and sector dollar sums count only the companies priced through the whole year (496). The tick rule leans with the day's price move (Spearman 0.34 on 1-minute bars, 0.50 on 5-minute bars), and the 5-minute reading is coarse: per stock-day it agrees with the 1-minute reading at 0.58 (same direction 71%, 18,296 stock-days; no 5-minute method tested did better than 0.63). Weeks before 2026-10-12 are that coarser reading. It is not trade-by-trade data.",
    ],
    better: [
      ["A volume measure that predicts returns", "evidence: a first screen found none, no daily volume measure (own, peers', up-day share) ranked next-week or next-month returns of the Russell 1000, 2019-2026, beyond the known short-term reversal"],
      ["A test of following the money on every filer of each quarter, with intervals and a hold-out period", "the research test shown under the views (since 5 December 2026) took today's largest funds and found no link (every t below 1.2); the figures above it describe 52 quarters from mid-2013, they are not a test"],
      ["Books that open: a company's page inside the hall with price, reports and the funds around it", "time only"],
      ["Walking the hall by keyboard alone, with every book and person reachable in order", "time; the reading view is the accessible twin until then"],
      ["The walk through the quarter with more stops: each sector in turn, the largest buyers and sellers, a fund's own story", "time; the six stops shown are computed from the quarter's figures"],
      ["Names on every ribbon and on the threads of a selected book or fund", "label room: the five or six widest ribbons are named, the rest only on hover"],
      ["Leaders of the largest filers from 2013 to mid-2020", "research: who led each firm then, from public sources as for the later quarters"],
      ["Talking, typing and sitting people", "animation clips the free figures do not have (Mixamo or hand-made loops)"],
    ],
  },
  library: {
    missing: [
      "The old statement-by-statement Expectations report, the single-company risk replay and the weekly evidence review were not carried over when the classic view was removed.",
      "One search (Ctrl K, since 5 December 2026) finds companies, pages, the factor wiki's definitions, the measured results (owner and NDA reviewers) and the English manual's sections (owner): the Russian manual and LLM_CONTEXT are not searched.",
    ],
    better: [],
  },
  volatilityHandbook: {
    missing: [
      "The worked AAPL example is fixed to 2 January 2024; it is not linked to a current company reading.",
      "The evidence tables are the recorded results, not a live report generated from the latest research run.",
    ],
    better: [["A reader can choose a company and replay the example", "the risk replay linked into the handbook with a shared company route"]],
  },
  factorWiki: {
    missing: [
      "The entries describe the factor registry only; they do not include every derived measure on the company pages.",
      "Measured (owner and NDA reviewers): two lab tests joined to all 22 entries (scripts/build-factor-evidence.mts), the monthly rank correlation with the next month's return across the S&P 500 members as they were, 84 month ends from October 2019. The factor test of 16 November 2026 holds 14 entries (ratios from the normalized fundamentals on v3.1). The factor wiki test of 6 December 2026 (set-up w1, written down with each expected sign before it ran) holds the other eight by the registry's own formulas on the standard fundamentals v3.3: Piotroski −0.012 (t −1.1), Altman +0.012 (0.6), Beneish −0.014 (−1.3), SUE +0.005 (0.4), implied growth +0.005 (0.2), value to price +0.014 (0.7), the P/E against its history −0.001 (−0.1), net debt to EBITDA −0.010 (−0.6). It also ranked every measure inside sectors: of 73 measures two reach a t of 2 across members (buyback yield and net issuance; chance gives 3.7) and none inside sectors (buyback yield 1.5, net issuance −1.2).",
      "The eight cover fewer members than the ratios: the F-score about 233 a month and Beneish 188 (every input required), Altman 312, net debt to EBITDA 284, implied growth 299 (positive free cash flow), value to price 398, the P/E against its history 397, SUE 430; banks and insurers have no F-score, Altman, Beneish, implied growth or net debt to EBITDA. Value to price runs away where book equity is near zero (0.8% of company-months: Clorox, Colgate). Inside sectors uses today's sector label and leaves out former members without one (4.9% of member-months). Not refreshed when the lab reruns a test.",
    ],
    better: [["The same measurement for the Russell 1000 companies outside the S&P 500", "a month panel with membership by date and normalized ratios for those companies: the standard fundamentals and prices cover them, the panel does not"]],
  },
  watchlist: {
    missing: [
      "More than one list and notes per company.",
      "Only the S&P 500, the Russell 1000 and the research companies can be followed: adding any other company was dropped (it started the old ingest job, and the company had no desk page).",
    ],
    better: [
      ["Alerts that reach you outside the desk (mail or phone)", "a notification channel: none exists; the Alerts card (since 5 December 2026) shows them on this page and Today counts them"],
      ["A longer custom intraday window", "research five-minute history; snapshot sessions accumulate on D:, while the desk reads at most five"],
    ],
  },
  operations: {
    missing: [
      "Runs from before 2026-12-05 have no result: they were read back from their log files (start and end only); the scheduler keeps every result since.",
      "The registry check runs when the scheduler starts (it refuses a registry with a broken dependency) and in the tests, not in the daily report.",
    ],
    better: [],
  },
  messages: {
    missing: [
      "Search inside a long thread, attachments and a delivery state beyond the read marker.",
      "Notifications outside the desk: this page polls only while it is visible.",
    ],
    better: [
      ["Pagination for very long conversations", "a cursor contract on the message list; the current endpoint returns the first 200"],
      ["Typing and presence indicators", "a real-time channel; the current transport is deliberately modest polling"],
    ],
  },
  admin: {
    missing: [
      "The reviewer's literal IP address is not displayed: only its HMAC binding is stored, so the honest state is Bound or Not bound.",
      "Invitations and a self-service password reset flow.",
      "Bulk account actions and log search.",
    ],
    better: [
      ["Filtering and saved views for long logs", "a bounded server-side log query rather than loading the first 2,000 lines"],
    ],
  },
} satisfies Record<string, PageNotes>;

export type DevNotesPage = keyof typeof DEV_NOTES;
