import { rankScore } from './ratings';

export interface DishLike {
  id: string | null;
  name: string | null;
  avg_taste: number | string | null;
  review_count: number | null;
  would_order_again_count: number | null;
  would_not_order_again_count: number | null;
  is_must_try: boolean | null;
}

/** Builds the "What should I order here?" guide from genuine group ratings only.
 *  A dish appears in at most one section. */
export function buildOrderGuide<T extends DishLike>(dishes: T[]) {
  const n = (v: number | string | null) => (v == null ? null : Number(v));
  const scored = dishes.map((d) => ({ d, avg: n(d.avg_taste), count: d.review_count ?? 0 }));
  const used = new Set<string | null>();
  const skip = scored
    .filter((x) => x.count > 0 && ((x.avg ?? 5) < 3 || (x.count >= 2 && (x.d.would_not_order_again_count ?? 0) > (x.d.would_order_again_count ?? 0))))
    .sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0))
    .map((x) => x.d);
  skip.forEach((d) => used.add(d.id));
  const topRated = scored
    .filter((x) => !used.has(x.d.id) && x.count > 0 && (x.avg ?? 0) >= 4)
    .sort((a, b) => rankScore(b.avg, b.count) - rankScore(a.avg, a.count))
    .slice(0, 5)
    .map((x) => x.d);
  topRated.forEach((d) => used.add(d.id));
  const friendsFavorites = scored
    .filter((x) => !used.has(x.d.id) && ((x.d.would_order_again_count ?? 0) >= 1 || x.d.is_must_try))
    .sort((a, b) => (b.d.would_order_again_count ?? 0) - (a.d.would_order_again_count ?? 0))
    .slice(0, 5)
    .map((x) => x.d);
  friendsFavorites.forEach((d) => used.add(d.id));
  const unrated = dishes.filter((d) => !used.has(d.id));
  return { topRated, friendsFavorites, skip, unrated };
}
