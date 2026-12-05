/**
 * FINRA daily short-sale volume: fetch the session files the archive lacks.
 *
 *   npx tsx worker/finra-short-volume.mts [--days 40] [--dry-run]
 *
 * The raw files stay unchanged in D:\research\alpha-engine\shortvol\finra\raw, where the lab's first fetch put
 * 2018-08-01 to 2026-11-10 (its manifests are manifest.json and manifest-reverse.json, left as they are). Files this
 * collector stores are listed in manifest-daily.json (SHA-256, bytes, rows, fetchedAt); a file already there is never
 * fetched again or rewritten. FINRA publishes a session's file in the evening (about 6 p.m. Eastern), so a weekday
 * that answers 403 or 404 is not out yet or a holiday and is asked again on a later run while it is inside the window.
 * Public CDN, one request a second, a generic client name, no account. A date that fails twice for any other reason is
 * listed and skipped (the owner's skip rule): the run goes on, ends with an error, and the next run asks again.
 *
 * A missing archive folder stops the run (the D: drive may be away): nothing is created in its place.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { checkFinraShortVolume, FINRA_SHORT_VOLUME_URL, shortVolumeCandidates, shortVolumeFileName } from "./lib/finra-short-volume";
import { writeJsonAtomic } from "./lib/json-file";
import { startProgress } from "./lib/progress";

const arg = (name: string) => { const index = process.argv.indexOf(name); return index > -1 ? process.argv[index + 1] : null; };
const root = path.resolve(arg("--root") ?? "D:/research/alpha-engine/shortvol/finra");
const days = Number(arg("--days") ?? 40), dryRun = process.argv.includes("--dry-run");
if (!Number.isInteger(days) || days < 5 || days > 400) throw new Error("--days must be a whole number from 5 to 400");

const raw = path.join(root, "raw"), manifestFile = path.join(root, "manifest-daily.json");
if (!existsSync(raw)) throw new Error(`The FINRA short-sale volume archive is not at ${raw}; nothing was fetched or created`);
if (!/^d:/i.test(realpathSync(raw)) && !arg("--root")) throw new Error("The FINRA short-sale volume archive must resolve to D:");

type Manifest = { source: string; files: Record<string, { bytes: number; sha256: string; rows: number; fetchedAt: string }> };
const names = readdirSync(raw).filter((name) => /^CNMSshvol\d{8}\.txt$/.test(name)).sort();
let manifest: Manifest;
if (existsSync(manifestFile)) manifest = JSON.parse(readFileSync(manifestFile, "utf8")) as Manifest;
else {
  // the first run starts the list; a folder already holding files of this collector without its list is not a first run
  const later = names.filter((name) => name > shortVolumeFileName("2026-11-10"));
  if (later.length) throw new Error(`${manifestFile} is missing but the archive holds ${later.length} files after 2026-11-10 (first ${later[0]}); nothing was fetched`);
  manifest = { source: FINRA_SHORT_VOLUME_URL, files: {} };
}

const have = new Set(names.map((name) => `${name.slice(9, 13)}-${name.slice(13, 15)}-${name.slice(15, 17)}`));
const newYorkToday = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const from = new Date(Date.parse(`${newYorkToday}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
const dates = shortVolumeCandidates(from, newYorkToday, have);
const prog = startProgress("finra-short-volume", `archive ${root} · ${names.length} files · newest ${names.at(-1) ?? "none"} · ${dates.length} weekdays to ask for${dryRun ? " · dry run" : ""}`);

let stored = 0, requests = 0;
const notOut: string[] = [], failed: Array<{ date: string; error: string }> = [];
for (const date of dryRun ? [] : dates) {
  const name = shortVolumeFileName(date);
  let outcome: "stored" | "not out" | Error = new Error("not asked");
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (requests > 0) await new Promise((resolve) => setTimeout(resolve, 1000));
    requests++;
    try {
      const response = await fetch(`${FINRA_SHORT_VOLUME_URL}${name}`, { headers: { "User-Agent": "Mozilla/5.0 (research client)" }, signal: AbortSignal.timeout(60_000) });
      if (response.status === 403 || response.status === 404) { outcome = "not out"; break; }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = Buffer.from(await response.arrayBuffer());
      const rows = checkFinraShortVolume(body.toString("utf8"), date);
      writeFileSync(path.join(raw, name), body, { flag: "wx" });
      manifest.files[date.replaceAll("-", "")] = { bytes: body.length, sha256: createHash("sha256").update(body).digest("hex"), rows, fetchedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z") };
      writeJsonAtomic(manifestFile, manifest, true);
      prog.log(`stored ${name} · ${rows} rows`);
      outcome = "stored";
      break;
    } catch (error) {
      outcome = error instanceof Error ? error : new Error(String(error));
    }
  }
  if (outcome === "stored") stored++;
  else if (outcome === "not out") notOut.push(date);
  else failed.push({ date, error: outcome.message.slice(0, 200) });
}

const newest = readdirSync(raw).filter((name) => /^CNMSshvol\d{8}\.txt$/.test(name)).sort().at(-1) ?? "none";
const summary = `${stored} stored, newest ${newest}${notOut.length ? `; not out or a holiday: ${notOut.join(", ")}` : ""}${failed.length ? `; failed twice and skipped: ${failed.map((row) => `${row.date} (${row.error})`).join("; ")}` : ""}`;
prog.done(summary);
if (failed.length) process.exitCode = 1;
