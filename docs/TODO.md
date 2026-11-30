# To do later (owner's parked items)

Items the owner decided to do, but later. Each line keeps the date, his words, and where the evidence lives. Remove an
item only when it is done (say where) or when the owner drops it.

## Engine

- **Low short-selling share as an engine input** (owner, 2026-11-30: "low-short-selling signal can go to the engine,
  but i rather do it later, lets put it for later, record in todo, so we dont forget").
  - Evidence: lab `docs/findings-portfolio-2026-11-30.md` section 3 (`src/engine2/portfolio/small_signals.py`,
    `short_check.py`).
  - Signal: FINRA daily short volume ÷ total volume over the 60 sessions before each quarterly rebalance.
  - Result on the Russell 1000 members outside the S&P 500, under the owner's portfolio rule (2019-11 to 2026-11):

    | Account | vs index | Random lists at or above |
    |---|---|---|
    | Leave out the most-shorted fifth | +0.99%/yr (t 1.8) | 3% |
    | Hold only the least-shorted fifth | +3.88%/yr (t 1.3) | 2% |

  - The second result rests on five companies (VRT, MRVL, SNOW, PLTR, UBER): +1.0%/yr (t 0.4) without them.
  - The S&P alone shows +0.39%/yr, the same weak sign as the S&P test of 2026-11-16 (+1.1%/yr, t 1.7).
  - Verdict: a weak candidate, not tradable on its own.
  - The input to carry: the 60-session short share, as one input of the pooled engine, measured the same way through
    the portfolio harness with random lists as the control.
