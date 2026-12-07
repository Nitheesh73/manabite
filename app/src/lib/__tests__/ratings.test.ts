import { average, clampHalf, formatAverage, rankScore, ratingWord, starFill, valueFromTap } from '../ratings';
import { buildOrderGuide, type DishLike } from '../orderGuide';

describe('ratings', () => {
  test('clampHalf rounds to half stars within 0.5..5', () => {
    expect(clampHalf(4.3)).toBe(4.5);
    expect(clampHalf(4.2)).toBe(4);
    expect(clampHalf(0)).toBe(0.5);
    expect(clampHalf(9)).toBe(5);
    expect(clampHalf(NaN)).toBe(0.5);
  });
  test('starFill and valueFromTap', () => {
    expect([0, 1, 2, 3, 4].map((i) => starFill(i, 3.5))).toEqual(['full', 'full', 'full', 'half', 'empty']);
    expect(starFill(0, null)).toBe('empty');
    expect(valueFromTap(2, 0.2)).toBe(2.5);
    expect(valueFromTap(2, 0.8)).toBe(3);
  });
  test('average ignores nulls and rounds to 2 decimals', () => {
    expect(average([5, 4.5, null, 4])).toBe(4.5);
    expect(average([4.5, 4, 4])).toBe(4.17);
    expect(average([])).toBeNull();
  });
  test('formatAverage handles numeric strings from Postgres', () => {
    expect(formatAverage('4.25')).toBe('4.3');
    expect(formatAverage(null)).toBeNull();
    expect(formatAverage('abc')).toBeNull();
  });
  test('rankScore: many good ratings beat one perfect rating', () => {
    expect(rankScore(4.6, 10)).toBeGreaterThan(rankScore(5, 1));
    expect(rankScore(null, 3)).toBe(0);
  });
  test('ratingWord', () => {
    expect(ratingWord(5)).toBe('Adiripoyindi!');
    expect(ratingWord(1)).toBe('Never again');
  });
});

describe('buildOrderGuide', () => {
  const d = (id: string, avg: number | null, count: number, yes = 0, no = 0, must = false): DishLike => ({
    id, name: id, avg_taste: avg == null ? null : String(avg), review_count: count,
    would_order_again_count: yes, would_not_order_again_count: no, is_must_try: must,
  });
  test('puts each dish in exactly one section', () => {
    const dishes = [d('biryani', 4.8, 6, 5), d('dosa', 4.5, 2, 2), d('bad', 2.5, 3, 0, 3), d('mixed', 3.5, 2, 2), d('new', null, 0), d('meh', 4.2, 4, 0, 3)];
    const g = buildOrderGuide(dishes);
    expect(g.topRated.map((x) => x.id)).toEqual(['biryani', 'dosa']);
    expect(g.skip.map((x) => x.id)).toEqual(['bad', 'meh']);
    expect(g.friendsFavorites.map((x) => x.id)).toEqual(['mixed']);
    expect(g.unrated.map((x) => x.id)).toEqual(['new']);
    const all = [...g.topRated, ...g.skip, ...g.friendsFavorites, ...g.unrated].map((x) => x.id);
    expect(new Set(all).size).toBe(dishes.length);
  });
  test('never invents recommendations when nothing is rated', () => {
    const g = buildOrderGuide([d('a', null, 0), d('b', null, 0)]);
    expect(g.topRated).toHaveLength(0);
    expect(g.unrated).toHaveLength(2);
  });
});
