/**
 * Writes the bonds view's Treasury auctions file (rule ta1, worker/lib/desk-auctions.ts) from the auction archive on
 * D: (worker/treasury-auctions-fetch.mts).
 *
 *   npx tsx scripts/build-desk-auctions.mts [--archive <auctions folder>] [--out <file>] [--dry-run]
 *
 * Stops and leaves the previous file in place: the archive missing (the D: drive may be away), an archive of another
 * rule, a newest auction with results more than ten days before the build (bills are auctioned every week, so the
 * collector is behind), or a regular series without an auction in the last fourteen months that had one in the file
 * before.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { DeskAuctions } from "../contracts/desk-auctions";
import { buildDeskAuctions } from "../worker/lib/desk-auctions";
import { writeJsonAtomic } from "../worker/lib/json-file";
import { AUCTIONS_RULE, type ArchivedAuction } from "../worker/lib/treasury-auctions";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const archiveRoot = path.resolve(arg("--archive") ?? "D:/research/alpha-engine/treasury/auctions");
const out = path.resolve(arg("--out") ?? "worker/.runs/desk-company/auctions.json");
const dryRun = process.argv.includes("--dry-run");

const file = path.join(archiveRoot, "normalized", "auctions.json");
if (!existsSync(file)) throw new Error(`${file} not found (is the D: drive away?); nothing was changed`);
const archive = JSON.parse(readFileSync(file, "utf8")) as { rule: string; updatedAt: string; captures: number; auctions: ArchivedAuction[] };
if (archive.rule !== AUCTIONS_RULE) throw new Error(`The archive is of rule ${archive.rule}, not ${AUCTIONS_RULE}; nothing was changed`);

const builtAt = new Date().toISOString();
const result = buildDeskAuctions({ auctions: archive.auctions, updatedAt: archive.updatedAt, captures: archive.captures, builtAt });
const newest = result.series.map((series) => series.latest.auctionDate).sort().at(-1);
if (!newest) throw new Error("No regular series has an auction with results; nothing was changed");
if (Date.parse(builtAt) - Date.parse(`${newest}T00:00:00Z`) > 10 * 86_400_000) throw new Error(`The newest auction with results is of ${newest}, more than ten days ago (is the collector behind?); nothing was changed`);
const yearAgo = new Date(Date.parse(builtAt) - 425 * 86_400_000).toISOString().slice(0, 10);
const before = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) as DeskAuctions : null;
const lapsed = result.series.filter((series) => series.latest.auctionDate < yearAgo && before?.series.some((known) => known.id === series.id && known.latest.auctionDate >= yearAgo)).map((series) => series.id);
const gone = (before?.series ?? []).filter((known) => !result.series.some((series) => series.id === known.id)).map((known) => known.id);
if (lapsed.length || gone.length) throw new Error(`Series that had a recent auction no longer do: ${[...lapsed, ...gone].join(", ")}; nothing was changed`);
if (!dryRun) writeJsonAtomic(out, result);
const show = (id: string) => { const series = result.series.find((candidate) => candidate.id === id); return series ? `${series.label} ${series.latest.auctionDate} high ${series.latest.high} cover ${series.latest.bidToCover}` : `${id} none`; };
console.log(`[desk-auctions] ${dryRun ? "dry run · " : ""}${result.series.length} series · ${["Bill:13-Week", "Note:2-Year", "Note:10-Year", "Bond:30-Year"].map(show).join(" · ")} · ${result.announced.length} announced · archive ${result.archive.auctions} auctions from ${result.archive.first} (${result.archive.captures} captures, ${archive.updatedAt}) · ${out}`);
