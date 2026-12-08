/**
 * What the desk's beta and volatility are, in the words every page uses (the figures: worker/lib/market-beta.ts, lab
 * set-up be1, and worker/lib/volatility.ts, set-up vo1).
 */
export const BETA_ABOUT =
  "Slope of the daily total returns on SPY's over three years, the newest sessions weighing most (half of the weight lies in the last 90) and each day's return bounded between −2 and +4 times SPY's (Welch's beta): on 19 years from 2007 it forecast a company's next-year slope better than the plain one-year slope. None with fewer than 200 returns in the last year";

export const VOLATILITY_ABOUT =
  "Yang and Zhang's volatility of the last 20 sessions, annualized: each day's overnight move, its move from the open and its range (the high and the low); on 237 months from 2007 it forecast the next month's volatility better than the spread of 20 daily closes. During a session it stands on the 20 sessions to the last close";
