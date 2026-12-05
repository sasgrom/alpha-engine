/**
 * Every company's short interest across the settlements of the desk's FINRA files, for the Ownership page: the share of
 * its shares sold short at each settlement (the sparkline, the changes and the index's readings, all on the basis of
 * each settlement, so a split does not read as a change), and the latest reading. Read from
 * worker/.runs/desk-short-interest.json (the registry companies) and, for the companies it does not list, the Russell
 * job's file (worker/.runs/r1000-short-interest.json), both cached by modification time in desk-short-interest.ts.
 */
import type { DeskShortInterestMarket } from "@contracts/desk-company";
import type { DeskShortInterestFile } from "../../worker/lib/finra-short-interest";
import { deskShortInterestFile, readDeskShortInterestFile, russellShortInterestFile } from "./desk-short-interest";

const round = (value: number | null | undefined, digits: number) => (value === null || value === undefined || !Number.isFinite(value) ? null : Math.round(value * 10 ** digits) / 10 ** digits);

export function shortInterestMarketFrom(files: Array<DeskShortInterestFile | null>): DeskShortInterestMarket | null {
  const [main] = files;
  if (!main) return null;
  // the registry file decides the settlements shown; the Russell file's readings are placed on the same dates
  const settlements = [...main.settlements].sort();
  const slot = new Map(settlements.map((date, index) => [date, index]));
  const companies: DeskShortInterestMarket["companies"] = [];
  const seen = new Set<string>();
  for (const file of files) {
    if (!file) continue;
    for (const [cik, points] of Object.entries(file.companies)) {
      if (seen.has(cik) || !points.length) continue;
      seen.add(cik);
      const share: (number | null)[] = settlements.map(() => null);
      for (const point of points) {
        const index = slot.get(point.date);
        if (index !== undefined) share[index] = round(point.shareOfShares, 6);
      }
      const latest = points[0];
      companies.push({
        cik: Number(cik),
        date: latest.date,
        shares: latest.shares,
        shareOfShares: round(latest.shareOfShares, 6),
        daysToCover: round(latest.daysToCover, 2),
        averageDailyVolume: latest.averageDailyVolume,
        share,
      });
    }
  }
  return { asOf: main.asOf, builtAt: main.builtAt, settlements, companies };
}

export function shortInterestMarket(): DeskShortInterestMarket | null {
  return shortInterestMarketFrom([readDeskShortInterestFile(deskShortInterestFile()), readDeskShortInterestFile(russellShortInterestFile())]);
}
