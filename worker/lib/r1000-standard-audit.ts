export interface StandardVersion extends Array<unknown> {
  0: string;
  1: number;
}

export function latestStandardVersion<T extends StandardVersion>(versions: T[], day: string): T | null {
  let low = 0, high = versions.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (versions[middle][0] <= day) low = middle + 1;
    else high = middle;
  }
  return low ? versions[low - 1] : null;
}

export function evaluateStandardExpression(parts: { name: string; sign: number }[], resolve: (name: string) => number | null): number | null {
  let result = 0;
  for (const part of parts) {
    const value = resolve(part.name);
    if (value === null || !Number.isFinite(value)) return null;
    result += part.sign * value;
  }
  return result;
}

export function standardNumbersEqual(a: number, b: number): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  const buildRound = (value: number) => Math.abs(value) >= 1000 ? Math.round(value) : Number(value.toPrecision(10));
  return buildRound(a) === buildRound(b);
}

export function standardPlausibleFiling(ownEnd: string | undefined, spanEnd: string): boolean {
  if (!ownEnd) return true;
  const span = Math.round((Date.parse(`${ownEnd}T00:00:00Z`) - Date.parse(`${spanEnd}T00:00:00Z`)) / 86400000);
  const years = Math.round(span / 365.25);
  return years >= 0 && years <= 3 && Math.abs(span - years * 365.25) <= 12;
}

export function standardTtmAt(quarters: any[], versions: Map<number, StandardVersion[]>, endIndex: number, day: string): number | null {
  if (endIndex < 3) return null;
  const spanDays = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
  const span = spanDays(quarters[endIndex - 3].start, quarters[endIndex].end) + 1;
  if (span < 350 || span > 380) return null;
  let total = 0;
  for (let index = endIndex - 3; index <= endIndex; index++) {
    if (index > endIndex - 3) {
      const gap = spanDays(quarters[index - 1].end, quarters[index].start) - 1;
      if (gap < 0 || gap > 7) return null;
    }
    const version = latestStandardVersion(versions.get(index) ?? [], day);
    if (!version || !Number.isFinite(version[1])) return null;
    total += version[1];
  }
  return total;
}
