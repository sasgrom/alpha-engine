/**
 * The portfolio rules the research of 2026-12-08 found evidence for (the report "Evidence based investing strategies",
 * section "Portfolio rules that survive concern risk, turnover and selling, not return"), each with what its source
 * measured and what our own tests found. Shown on the Portfolio page and in the method library.
 *
 * Every figure of a source is one the research read at that source or in the named summary; every figure of ours is
 * from the lab's findings document named in the line (the files are on record in the lab repository). A rule with no
 * test of ours says so. The rules are about risk, turnover and selling: none of them claims a return above the index.
 */
export interface PortfolioRule {
  key: string;
  rule: string;
  /** What the source measured. */
  evidence: string;
  /** What we do in every simulated account, and what our own test found; says so where we have no test. */
  ours: string;
  links: { label: string; href: string }[];
}

export const PORTFOLIO_RULES: PortfolioRule[] = [
  {
    key: "index-weights",
    rule: "Hold companies at their size, and tilt only within bounds",
    evidence:
      "Size weights have the lowest turnover of any weighting. Over the ten years to December 2025 the equal-weight S&P 500 returned 11.71% a year against 14.82% for the index itself; equal weight's lead in earlier decades is not significant when rebalanced once a year (Plyakha, Uppal and Vilkov).",
    ours:
      "Every simulated account starts from size weights with no company above 10% and is set back to them each quarter (the owner's rule of 30 November 2026). At those weights the account of the S&P 500's members ran 0.44 points a year above SPY, 2019 to 2026, with a tracking error of 0.5 points: it reproduces the fund, so a selection is set against it and against random selections of the same size.",
    links: [
      { label: "Nasdaq, equal-weight index performance to December 2025", href: "https://indexes.nasdaq.com/docs/NDXE%20Performance%20Update_Dec%202025.pdf" },
      { label: "Plyakha, Uppal and Vilkov, why does an equal-weighted portfolio outperform", href: "https://climateinstitute.edhec.edu/publications/why-does-equal-weighted-portfolio-outperform-value-and-price-weighted-portfolios" },
    ],
  },
  {
    key: "no-estimated-means",
    rule: "Never feed estimated returns into an optimiser",
    evidence:
      "Of 14 models of optimal weights none beat equal shares consistently out of sample; for 25 assets an optimiser fed sample returns needs about 3,000 months of data to do so (DeMiguel, Garlappi and Uppal, 2009).",
    ours: "No optimiser is run on the desk or in the lab. No test of ours.",
    links: [{ label: "DeMiguel, Garlappi and Uppal, Optimal versus naive diversification (2009)", href: "https://ideas.repec.org/a/oup/rfinst/v22y2009i5p1915-1953.html" }],
  },
  {
    key: "one-score",
    rule: "Combine signals into one score before choosing companies",
    evidence:
      "One score built from every signal captured about 80% of the gain in risk-adjusted return that was there to take, against about 40% for separate portfolios of each signal held side by side (Clarke, de Silva and Thorley, 2016).",
    ours:
      "The one tilt we tested was built this way: five quality readings ranked inside each sector and averaged into one score (lab set-up q1, 8 December 2026). It lost to the index by 1.4 to 2.0 points a year in both the S&P 500 and the Russell 1000, so no tilt is carried.",
    links: [{ label: "Clarke, de Silva and Thorley, Fundamentals of efficient factor investing (2016)", href: "https://rpc.cfainstitute.org/research/financial-analysts-journal/2016/fundamentals-of-efficient-factor-investing-corrected-may-2017" }],
  },
  {
    key: "bands",
    rule: "Trade inside bands, not on every change",
    evidence:
      "Strategies that turn over less than half their holdings a month and use a wider rule for selling than for buying keep most of their return after costs (Novy-Marx and Velikov, 2016). Vanguard's modelled threshold rule, trading only when a holding has drifted 2 points from its target, gained 0.15 to 0.22 points a year over a calendar rule in its target-date funds.",
    ours: "Every simulated account trades four times a year at 2 basis points a side. Bands have no test of ours.",
    links: [
      { label: "Novy-Marx and Velikov, A taxonomy of anomalies and their trading costs (2016)", href: "https://econpapers.repec.org/RePEc:oup:rfinst:v:29:y:2016:i:1:p:104-147." },
      { label: "Vanguard, The rebalancing edge", href: "https://corporate.vanguard.com/content/dam/corp/research/pdf/the_rebalancing_edge_optimizing_target_date_fund_rebalancing_through_threshold_based_strategies.pdf" },
    ],
  },
  {
    key: "sell-by-the-model",
    rule: "Sell by the same rule that buys",
    evidence:
      "Across 783 institutional portfolios, 2000 to 2016, what the managers bought beat a random purchase by more than 1 point a year, while what they sold gave up about 0.7 points a year against selling a random holding: what they sold followed the holdings with the most extreme past returns (Akepanidtaworn, Di Mascio, Imas and Schmidt, working paper of April 2019; the published figures were not read).",
    ours: "In the simulated accounts a company leaves at the next quarterly day when the rule that chose it no longer does. No rule sells on a price move outside the tax-loss test below, where the holding is bought back. Selling against a random sale: no test of ours.",
    links: [{ label: "Akepanidtaworn, Di Mascio, Imas and Schmidt, Selling fast and buying slow", href: "https://nber.org/papers/w29076" }],
  },
  {
    key: "bills-when-volatile",
    rule: "Stepping into Treasury bills when volatility is high is a risk setting, not a source of return",
    evidence:
      "Scaling exposure down when volatility is high raised the Sharpe ratio of US shares from 0.40 to between 0.48 and 0.51 in one study (Harvey and others, 2018); across 103 strategies another found no dependable gain in real time (Cederburg, O'Doherty, Wang and Yan, 2020).",
    ours:
      "Our test (lab set-up v1, 4 December 2026): SPY held at a weight set by last month's variance, the rest in bills, 2010 to 2026. The same Sharpe ratio as SPY (0.89 against 0.88) with the worst fall cut from 24% to 10%; after 2017 it added nothing (alpha −0.15 points a year). In the accounts of 2019 to 2026, every variant that held bills in place of the companies left out lost to the index.",
    links: [
      { label: "Harvey and others, The impact of volatility targeting (2018)", href: "https://people.duke.edu/~charvey/Research/Published_Papers/P135_The_impact_of.pdf" },
      { label: "Cederburg, O'Doherty, Wang and Yan, On the performance of volatility-managed portfolios (2020)", href: "https://econpapers.repec.org/RePEc:eee:jfinec:v:138:y:2020:i:1:p:95-117" },
    ],
  },
  {
    key: "tax-losses",
    rule: "Harvest tax losses only against gains realised elsewhere",
    evidence:
      "Selling every holding that shows a loss each month and buying it back added 1.08% a year after tax among the 500 largest US shares, 1926 to 2018, and 0.82% under the wash-sale rule, at 35% on short-term and 15% on long-term gains with every loss used at once (Chaudhuri, Burnham and Lo, 2020).",
    ours:
      "Our test (lab set-up t1 of the harvesting test, 8 December 2026): the $10M account at index weights held as share lots, November 2019 to December 2026, at the top federal rates of those years (an assumption: 40.8% short term, 23.8% long term). Against short-term gains realised elsewhere harvesting added 1.8 points a year as the account stands and 1.25 once it is sold; under the wash-sale rule 0.9 and 0.5. Against long-term gains elsewhere the lawful form added 0.07 as it stands and took 0.29 away once sold; for an account standing alone harvesting added at most 0.14 as it stands and nothing once sold. It harvested $3.9M of losses in seven years, 95% of them short term and $2.2M of them in 2020; the window flatters it, since every lot starts at its purchase price.",
    links: [{ label: "Chaudhuri, Burnham and Lo, An empirical evaluation of tax-loss-harvesting alpha (2020)", href: "https://rpc.cfainstitute.org/research/financial-analysts-journal/2020/empirical-evaluation-tax-loss-harvesting-alpha" }],
  },
  {
    key: "no-puts-no-stops",
    rule: "No protective puts, and a stop-loss only where returns have momentum",
    evidence:
      "A put bought for protection was matched by simply holding 36.5% in shares and 63.5% in cash (Israelov, AQR). A stop-loss adds return only when returns trend and takes it away when they do not (Kaminski and Lo).",
    ours: "No simulated account buys a put or sells on a stop. No test of ours.",
    links: [
      { label: "Israelov, Pathetic protection: the elusive benefits of protective puts", href: "https://www.aqr.com/insights/research/white-papers/pathetic-protection-the-elusive-benefits-of-protective-puts" },
      { label: "Kaminski and Lo, When do stop-loss rules stop losses?", href: "https://dspace.mit.edu/handle/1721.1/114876" },
    ],
  },
  {
    key: "other-weightings",
    rule: "Minimum-variance, equal, fundamental and risk-parity weights are style bets",
    evidence:
      "Minimum-variance portfolios ran at about three quarters of the market's risk, 1968 to 2005 (Clarke, de Silva and Thorley, 2006), and their return lead is exposure to known styles (Goldberg, Leshem and Geddes); levered risk parity's lead is explained by trading frictions (Anderson, Bianchi and Goldberg).",
    ours: "None of these weightings is run. No test of ours.",
    links: [
      { label: "Goldberg, Leshem and Geddes, Restoring value to minimum variance", href: "https://cdar.berkeley.edu/sites/default/files/Goldberg2013-12_002.pdf" },
      { label: "Anderson, Bianchi and Goldberg, Will my risk parity strategy outperform?", href: "https://cdar.berkeley.edu/sites/default/files/2012_Anderson-et-al.-WillRiskStrategyOutperfom_1.pdf" },
    ],
  },
];

export const PORTFOLIO_RULES_ABOUT =
  "What published research supports about running a portfolio. The findings that hold up are about what not to do: they lower risk, turnover and tax, and none of them claims a return above the index.";
