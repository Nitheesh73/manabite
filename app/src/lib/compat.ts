export interface Rated { target: string; rating: number } // rating on a 0.5-5 scale

export interface Compatibility { score: number; shared: number; agree: string[]; differ: string[] }

/**
 * Taste compatibility from items both people rated (0-100). Needs at least `min` shared items,
 * otherwise null so the UI never shows a made-up number.
 */
export function tasteCompatibility(mine: Rated[], theirs: Rated[], names: Map<string, string> = new Map(), min = 3): Compatibility | null {
  const t = new Map(theirs.map((r) => [r.target, r.rating]));
  const pairs = mine.filter((m) => t.has(m.target)).map((m) => ({ id: m.target, a: m.rating, b: t.get(m.target)!, d: Math.abs(m.rating - t.get(m.target)!) }));
  if (pairs.length < min) return null;
  const meanDiff = pairs.reduce((s, p) => s + p.d, 0) / pairs.length;
  const score = Math.round(Math.max(0, 1 - meanDiff / 4.5) * 100);
  const label = (id: string) => names.get(id) ?? 'a dish';
  const agree = [...pairs].filter((p) => p.d <= 0.5 && p.a >= 4).sort((x, y) => y.a - x.a).slice(0, 3).map((p) => label(p.id));
  const differ = [...pairs].filter((p) => p.d >= 2).sort((x, y) => y.d - x.d).slice(0, 3).map((p) => label(p.id));
  return { score, shared: pairs.length, agree, differ };
}
