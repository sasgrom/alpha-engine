/**
 * Reads the Today page's macro card file (scripts/build-desk-macro.mts, worker/.runs/desk-macro.json). The parsed
 * file is kept while its modification time and size are unchanged. A missing file gives an empty card: the page says
 * no readings are stored, it does not fall back to the app's old macro table.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { DESK_MACRO_SCHEMA_VERSION, type DeskMacroFile, type DeskMacroPoint } from "../../worker/lib/desk-macro";

export interface DeskMacroReading {
  seriesId: string;
  label: string;
  unit: string;
  date: string;
  value: number | null;
  /** The period before, as it stands now; null in files built before 2026-12-04. */
  previous: { date: string; value: number } | null;
  /** CPI: the change against the same month a year earlier (newest month that has one) and for the month before it. */
  yoy?: { date: string; value: number } | null;
  previousYoy?: { date: string; value: number } | null;
  /** How often the series has a value; absent in files built before 2026-12-05. */
  frequency?: "daily" | "monthly";
  /** The reading's trend, oldest first (CPI: its change over a year); empty in files built before 2026-12-05. */
  trend: Array<[string, number]>;
  /** The release that publishes it and the day of its next publication (worker/lib/desk-macro.ts); null without a calendar. */
  release: DeskMacroPoint["release"] | null;
}

let cached: { file: string; mtimeMs: number; size: number; value: DeskMacroReading[] } | null = null;

export function deskMacroFile(): string {
  return path.resolve(process.cwd(), "worker/.runs/desk-macro.json");
}

export function readDeskMacro(file: string = deskMacroFile()): DeskMacroReading[] {
  if (!existsSync(file)) return [];
  const { mtimeMs, size } = statSync(file);
  if (cached && cached.file === file && cached.mtimeMs === mtimeMs && cached.size === size) return cached.value;
  const parsed = JSON.parse(readFileSync(file, "utf8")) as DeskMacroFile;
  if (parsed.schemaVersion !== DESK_MACRO_SCHEMA_VERSION) throw new Error(`Desk macro file schema ${String(parsed.schemaVersion)} is not the expected ${DESK_MACRO_SCHEMA_VERSION}; rebuild it`);
  const value = parsed.series.map((point) => ({
    seriesId: point.seriesId,
    label: point.label,
    unit: point.unit,
    date: point.date,
    value: point.value,
    previous: point.previous ?? null,
    ...(point.frequency ? { frequency: point.frequency } : {}),
    trend: point.trend ?? [],
    release: point.release ?? null,
    ...(point.yoy !== undefined ? { yoy: point.yoy, previousYoy: point.previousYoy ?? null } : {}),
  }));
  cached = { file, mtimeMs, size, value };
  return value;
}
