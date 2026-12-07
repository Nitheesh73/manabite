/** Pure rating helpers (unit tested). Ratings are 0.5–5 in half steps. */
export const MIN_RATING = 0.5;
export const MAX_RATING = 5;

export function clampHalf(v: number): number {
  if (!Number.isFinite(v)) return MIN_RATING;
  return Math.min(MAX_RATING, Math.max(MIN_RATING, Math.round(v * 2) / 2));
}

/** Fill state for star `index` (0-based) at `value`: 'full' | 'half' | 'empty'. */
export function starFill(index: number, value: number | null | undefined): 'full' | 'half' | 'empty' {
  const v = value ?? 0;
  if (v >= index + 1) return 'full';
  if (v >= index + 0.5) return 'half';
  return 'empty';
}

/** Value for a tap at relative x (0..1) within star `index`. */
export function valueFromTap(index: number, relX: number): number {
  return clampHalf(index + (relX < 0.5 ? 0.5 : 1));
}

export function formatAverage(avg: number | string | null | undefined): string | null {
  if (avg == null) return null;
  const n = typeof avg === 'string' ? Number(avg) : avg;
  if (!Number.isFinite(n)) return null;
  return n.toFixed(1);
}

/** Average of non-null ratings; one rating per user is enforced server-side. */
export function average(values: (number | null | undefined)[]): number | null {
  const v = values.filter((x): x is number => typeof x === 'number');
  if (!v.length) return null;
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100;
}

/** Lower-confidence ranking so one 5★ rating doesn't beat many 4.6★ ratings (Bayesian average). */
export function rankScore(avg: number | null, count: number, prior = 3.5, weight = 2): number {
  if (avg == null || count <= 0) return 0;
  return (avg * count + prior * weight) / (count + weight);
}

export const ratingWord = (v: number): string =>
  v >= 4.75 ? 'Adiripoyindi!' : v >= 4 ? 'Chala bagundi' : v >= 3 ? 'Decent' : v >= 2 ? 'Meh' : 'Never again';
