import { rankScore } from './ratings';

/** Food Roulette: filter the group's saved places, then pick one, weighted toward well-loved places (unit tested). */
export interface RouletteCandidate {
  id: string | null;
  avg_overall: number | string | null;
  review_count: number | null;
  last_visited_on: string | null;
  category_ids: string[] | null;
  city_id: string | null;
}

export interface RouletteFilter {
  cityId?: string | null;
  categoryId?: string | null;
  /** Only places rated at least this (unrated places are excluded when set). */
  minRating?: number | null;
  /** Restrict to these ids (e.g. the user's wishlist). */
  onlyIds?: ReadonlySet<string> | null;
  /** Only places nobody in the group has reviewed yet. */
  untriedOnly?: boolean;
  /** Skip places the group visited within this many days. */
  skipVisitedWithinDays?: number | null;
}

const DAY = 86_400_000;

export function rouletteCandidates<T extends RouletteCandidate>(items: T[], f: RouletteFilter, today = new Date()): T[] {
  return items.filter((r) => {
    if (!r.id) return false;
    if (f.cityId && r.city_id !== f.cityId) return false;
    if (f.categoryId && !(r.category_ids ?? []).includes(f.categoryId)) return false;
    if (f.onlyIds && !f.onlyIds.has(r.id)) return false;
    const count = r.review_count ?? 0;
    if (f.untriedOnly && count > 0) return false;
    if (f.minRating != null && (count === 0 || Number(r.avg_overall) < f.minRating)) return false;
    if (f.skipVisitedWithinDays && r.last_visited_on) {
      const visited = new Date(`${r.last_visited_on}T12:00:00`).getTime();
      if (today.getTime() - visited < f.skipVisitedWithinDays * DAY) return false;
    }
    return true;
  });
}

/** Untried places get a neutral weight; rated places scale with their confidence-adjusted score. */
export function rouletteWeight(r: RouletteCandidate): number {
  const count = r.review_count ?? 0;
  if (count === 0) return 1;
  const score = rankScore(Number(r.avg_overall), count); // ~0.5..5
  return Math.max(0.15, (score / 5) ** 2 * 2);
}

export function weightedPick<T>(items: T[], weight: (t: T) => number, rng: () => number = Math.random): T | null {
  if (!items.length) return null;
  const weights = items.map((i) => Math.max(0, weight(i)));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return items[Math.floor(rng() * items.length)] ?? null;
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]!;
    if (r < 0) return items[i]!;
  }
  return items[items.length - 1]!;
}
