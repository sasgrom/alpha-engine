# Buffett's quality rules on our data (set-up b1, 2026-12-03)

The owner shared a video on "Warren Buffett and the Interpretation of Financial Statements" (Buffett and Clark): eight
rules for a durable competitive advantage, the strongest said to be overhead (SG&A) under 30% of gross profit (median
five-year return 93% against 65%), and three stacked as a robust filter (net margin, long-term debt against earnings,
SG&A: 91%; those passing none, 48%). The video excluded financials, energy, utilities and real estate.

## The set-up (lab `src/engine2/portfolio/buffett_rules.py`, 2a00ac9, written before its run)

- The owner's portfolio rule (`harness.py`): $10M at index weights, rebalanced quarterly on or after the 20th of
  February, May, August and November, 10% cap, 2 basis points a side, cash in 3-month bills, SPY with dividends.
- November 2019 to November 2026: S&P 500 members of each date, former members included, less the four sectors.
- Every rule read point in time: quarters first filed before the rebalance, first-filed values, four-quarter sums.
  Ten years of earnings read on net income (per-share figures are as reported; a split would read as a collapse).
- A member we cannot score stays at its weight (113 former members are known only by CUSIP and have no fundamentals).
- What counts, fixed before the run: above the index without the four sectors, at most 5% of 200 random lists as good,
  and the stacked rule beating its own sector's index in at least five of the seven sectors.

## Result

| Account | CAGR | Against the index without the four sectors | Deepest fall |
|---|---|---|---|
| S&P 500 (no selection) | +15.0% | | -33.5% |
| SPY | +14.5% | | |
| Without financials, energy, utilities, real estate | +16.2% | | -30.4% |
| Gross margin 40% or more | +16.5% | +0.3 points a year (t 0.33) | -29.2% |
| Ten years of earnings | +17.0% | +0.6 (t 0.90) | -30.3% |
| Net margin 20% or more | +19.0% | +2.6 (t 1.48) | -33.4% |
| Debt to equity, adjusted, under 0.8 | +19.0% | +2.9 (t 1.68) | -33.4% |
| Interest under 15% of operating income | +16.5% | +0.3 (t 0.66) | -29.9% |
| Long-term debt within 4 years of earnings | +18.2% | +1.9 (t 1.96) | -29.3% |
| Capital spending 25% of earnings or less | +17.9% | +1.4 (t 0.96) | -30.7% |
| Overhead under 30% of gross profit | +18.4% | +2.2 (t 1.56) | -30.6% |
| The three stacked | +17.6% | +1.5 (t 1.11) | -32.9% |
| Failing all three | +10.7% | -5.1 (t -1.33) | -36.0% |

**Inside each sector, the stacked three against the sector's own index:**

| Sector | Sector index | Stacked |
|---|---|---|
| Information Technology | +24.1% | +24.6% |
| Health Care | +11.7% | +12.1% |
| Industrials | +12.6% | +11.9% |
| Consumer Discretionary | +11.9% | +11.2% |
| Communication Services | +9.2% | +8.1% |
| Consumer Staples | +10.8% | +8.7% |
| Materials | +10.7% | +4.1% |

## Reading, by the rule fixed before the run

- **Every rule beats the market without the four sectors, none by enough to tell from chance** (no t above 2), and
  inside sectors the stacked rule wins in only 2 of 7. The lead comes from leaning toward technology, the sector of the
  decade, not from picking better companies within a business. By the pre-stated bar the rules do not pay on our data.
- **The random lists are a weak control here:** they ended at a median $21.9M, below the index itself ($28.7M),
  because dropping large companies at random hurt in a decade led by a few giants. That none of them beat the rules
  says little; the sector test is the one that counts.
- **The contrast group is the most interesting line:** companies failing all three trailed by 5.1 points a year
  (t -1.33). Avoiding fragile businesses may matter more than picking strong ones, as the video says, but seven years
  cannot confirm it.
- **Limits:** one seven-year path, a decade won by one sector, 113 former members unscored.

The eight rules are shown on every company page as information (main `src/desk/pages/company/Quality.tsx`).
