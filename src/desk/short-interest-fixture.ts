/** The Ownership page's short-interest file for the desk's tests: seven settlements, the harness snapshot's three companies and one outside it. */
import type { DeskShortInterestMarket } from "@contracts/desk-company";

export const SHORT_INTEREST_MARKET: DeskShortInterestMarket = {
  asOf: "2026-11-13",
  builtAt: "2026-11-24T06:30:00.000Z",
  settlements: ["2026-08-14", "2026-08-31", "2026-09-15", "2026-09-30", "2026-10-15", "2026-10-30", "2026-11-13"],
  companies: [
    { cik: 320193, date: "2026-11-13", shares: 105_000_000, shareOfShares: 0.007, daysToCover: 2.1, averageDailyVolume: 50_000_000, share: [0.01, 0.011, 0.009, 0.008, 0.008, 0.0075, 0.007] },
    { cik: 1045810, date: "2026-11-13", shares: 360_000_000, shareOfShares: 0.015, daysToCover: 1.4, averageDailyVolume: 257_000_000, share: [0.01, 0.01, 0.011, 0.012, 0.012, 0.012, 0.015] },
    // a company with several listed classes has no share of shares; MSFT's last listing is the settlement before
    { cik: 789019, date: "2026-10-30", shares: 60_000_000, shareOfShares: null, daysToCover: 3.2, averageDailyVolume: 19_000_000, share: [null, null, null, null, null, null, null] },
    { cik: 999002, date: "2026-11-13", shares: 9_000_000, shareOfShares: 0.2, daysToCover: 9, averageDailyVolume: 1_000_000, share: [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2] },
  ],
};
