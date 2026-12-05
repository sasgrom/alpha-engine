/**
 * The macro readings of the Today page and the Macro page, one row a series: the newest published value, its change
 * against the period before, its trend (a year of a daily series, two years of a monthly one; CPI as its change over a
 * year) and the day of its next publication from FRED's release calendar (dashboard.macro, worker/lib/desk-macro.ts).
 */
import { Sparkline } from "./charts/Sparkline";
import { fmtDate, fmtNum } from "./format";

export const MACRO_LABELS: Record<string, string> = {
  DGS10: "10-year Treasury",
  DGS2: "2-year Treasury",
  T10Y2Y: "10y − 2y spread",
  FEDFUNDS: "Fed funds rate",
  CPIAUCSL: "CPI inflation, year on year",
  UNRATE: "Unemployment rate",
  BAMLH0A0HYM2: "High-yield spread",
  VIXCLS: "VIX",
};

type Dated = { date: string; value: number };
export interface MacroPoint {
  seriesId: string;
  label: string;
  unit: string;
  date: string;
  value: number | null;
  previous?: Dated | null;
  yoy?: Dated | null;
  previousYoy?: Dated | null;
  frequency?: "daily" | "monthly";
  trend?: Array<[string, number]>;
  release?: { name: string; next: string | null; period: string | null; fit: { matched: number; periods: number } } | null;
}

/** The share of past publications the release days must have given before a date is shown (RELEASE_FIT_FLOOR). */
const FIT_FLOOR = 0.95;

/** The reading shown: CPI as its change over a year, a rate in percent, a level as a plain number. */
export function macroValue(point: MacroPoint): string {
  if (point.yoy !== undefined) return point.yoy === null ? "—" : `${fmtNum(point.yoy.value * 100, 1)}%`;
  if (point.value === null) return "—";
  return point.unit === "pct" ? `${fmtNum(point.value, 2)}%` : fmtNum(point.value, point.unit === "index" ? 1 : 2);
}

/** The change against the period before, in the reading's own terms (percentage points for rates and CPI). */
export function macroChange(point: MacroPoint): string {
  const now = point.yoy !== undefined ? (point.yoy?.value ?? null) : point.value;
  const before = point.yoy !== undefined ? (point.previousYoy?.value ?? null) : (point.previous?.value ?? null);
  if (now === null || before === null) return "";
  const change = point.yoy !== undefined ? (now - before) * 100 : now - before;
  const digits = point.yoy !== undefined ? 1 : 2;
  const text = fmtNum(Math.abs(change), digits);
  const sign = Number(text) === 0 ? "±" : change > 0 ? "+" : "−";
  return `${sign}${text}${point.unit === "pct" || point.yoy !== undefined ? " pt" : ""}`;
}

/** "Next Dec 10 (November)", "Next not in FRED's calendar yet", or nothing where the calendar has not matched the series. */
export function macroNext(point: MacroPoint): { text: string; title: string } | null {
  const release = point.release;
  if (!release) return null;
  const fits = release.fit.periods > 0 && release.fit.matched / release.fit.periods >= FIT_FLOOR && release.fit.periods >= 12;
  const title = `${release.name}: its release days gave the first publication of ${release.fit.matched} of the last ${release.fit.periods} values`;
  if (release.next) return { text: `Next ${fmtDate(release.next, "short")}${release.period ? ` (${new Date(`${release.period}T00:00:00Z`).toLocaleString("en-US", { month: "long", timeZone: "UTC" })})` : ""}`, title };
  return fits ? { text: "Next not in FRED's calendar yet", title } : null;
}

export function MacroBackdropRows({ points }: { points: MacroPoint[] }) {
  return (
    <div>
      {points.map((point) => {
        const next = macroNext(point);
        const trend = (point.trend ?? []).map(([, value]) => value);
        const label = MACRO_LABELS[point.seriesId] ?? point.label;
        return (
          <div key={point.seriesId} className="desk-list-row" data-macro={point.seriesId}>
            <span className="desk-list-main" style={{ flexDirection: "column", alignItems: "flex-start", gap: 1 }}>
              <span>{label}</span>
              {next && <span className="desk-muted" style={{ fontSize: 11.5 }} title={next.title}>{next.text}</span>}
            </span>
            <span className="desk-list-side">
              {trend.length > 1 && <Sparkline values={trend} width={64} height={22} label={`${label}: ${point.frequency === "daily" ? "the last year" : "the last two years"}`} />}
              <strong className="desk-num" style={{ fontWeight: 560, minWidth: 52, textAlign: "right" }}>{macroValue(point)}</strong>
              <span className="desk-muted desk-num" style={{ fontSize: 12, minWidth: 64, textAlign: "right" }} title={point.previous ? `Period before: ${fmtDate(point.previous.date, "short")}` : undefined}>{macroChange(point)}</span>
              <span className="desk-muted" style={{ fontSize: 12, minWidth: 54, textAlign: "right" }}>{fmtDate(point.yoy?.date ?? point.date, "short")}</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
