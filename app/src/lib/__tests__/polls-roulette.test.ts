import { normalizeForSearch } from '../text';
import { isPollOpen, pollDeadline, summarizePoll } from '../polls';
import { rouletteCandidates, rouletteWeight, weightedPick, type RouletteCandidate } from '../roulette';

const row = (id: string, votes: string[], sort: number) => ({ option_id: id, label: id, vote_count: votes.length, voter_ids: votes, sort_order: sort, group_restaurant_id: null });

describe('summarizePoll', () => {
  test('percentages, my vote, leader', () => {
    const s = summarizePoll([row('b', ['u1'], 1), row('a', ['u2', 'u3', 'u4'], 0)], 'u1');
    expect(s.options.map((o) => o.option_id)).toEqual(['a', 'b']);
    expect(s.options.map((o) => o.pct)).toEqual([75, 25]);
    expect(s.total).toBe(4);
    expect(s.voters).toBe(4);
    expect(s.myVotes).toEqual(['b']);
    expect(s.leaders.map((o) => o.option_id)).toEqual(['a']);
    expect(s.tie).toBe(false);
  });
  test('ties and empty polls', () => {
    expect(summarizePoll([row('a', ['u1'], 0), row('b', ['u2'], 1)], null).tie).toBe(true);
    const empty = summarizePoll([row('a', [], 0), row('b', [], 1)], 'u1');
    expect(empty.leaders).toHaveLength(0);
    expect(empty.options.every((o) => o.pct === 0)).toBe(true);
  });
  test('multi-choice voters counted once', () => {
    expect(summarizePoll([row('a', ['u1'], 0), row('b', ['u1'], 1)], 'u1').voters).toBe(1);
  });
});

test('poll deadline text and open state', () => {
  const now = Date.parse('2026-12-07T18:00:00Z');
  expect(pollDeadline('2026-12-07T18:30:00Z', null, now)).toBe('Closes in 30m');
  expect(pollDeadline('2026-12-07T21:00:00Z', null, now)).toBe('Closes in 3h');
  expect(pollDeadline('2026-12-07T17:00:00Z', null, now)).toBe('Closed');
  expect(pollDeadline(null, '2026-12-07T17:00:00Z', now)).toBe('Closed');
  expect(pollDeadline(null, null, now)).toBeNull();
  expect(isPollOpen({ closes_at: null, closed_at: null }, now)).toBe(true);
  expect(isPollOpen({ closes_at: '2026-12-07T17:00:00Z', closed_at: null }, now)).toBe(false);
});

describe('roulette', () => {
  const c = (id: string, o: Partial<RouletteCandidate> = {}): RouletteCandidate => ({
    id, avg_overall: null, review_count: 0, last_visited_on: null, category_ids: [], city_id: 'irving', ...o,
  });
  const places = [
    c('loved', { avg_overall: '4.8', review_count: 6, category_ids: ['biryani'], last_visited_on: '2026-12-01' }),
    c('ok', { avg_overall: '3.2', review_count: 2, category_ids: ['dosa'] }),
    c('new', { category_ids: ['biryani'] }),
    c('far', { city_id: 'austin', avg_overall: '4.5', review_count: 3 }),
  ];
  const today = new Date(2026, 11, 7);
  const ids = (xs: RouletteCandidate[]) => xs.map((x) => x.id);

  test('filters', () => {
    expect(ids(rouletteCandidates(places, { cityId: 'irving' }, today))).toEqual(['loved', 'ok', 'new']);
    expect(ids(rouletteCandidates(places, { categoryId: 'biryani' }, today))).toEqual(['loved', 'new']);
    expect(ids(rouletteCandidates(places, { minRating: 4 }, today))).toEqual(['loved', 'far']);
    expect(ids(rouletteCandidates(places, { untriedOnly: true }, today))).toEqual(['new']);
    expect(ids(rouletteCandidates(places, { onlyIds: new Set(['ok', 'far']) }, today))).toEqual(['ok', 'far']);
    expect(ids(rouletteCandidates(places, { skipVisitedWithinDays: 14 }, today))).toEqual(['ok', 'new', 'far']);
    expect(ids(rouletteCandidates(places, { skipVisitedWithinDays: 3 }, today))).toEqual(['loved', 'ok', 'new', 'far']);
  });

  test('weights favour loved places but never exclude others', () => {
    expect(rouletteWeight(places[0]!)).toBeGreaterThan(rouletteWeight(places[2]!));
    expect(rouletteWeight(places[2]!)).toBeGreaterThan(rouletteWeight(places[1]!));
    expect(rouletteWeight(c('awful', { avg_overall: 0.5, review_count: 10 }))).toBeGreaterThan(0);
  });

  test('weightedPick is deterministic for a given rng and covers the range', () => {
    const items = ['a', 'b', 'c'];
    const w = (x: string) => (x === 'a' ? 1 : x === 'b' ? 2 : 1);
    expect(weightedPick(items, w, () => 0)).toBe('a');
    expect(weightedPick(items, w, () => 0.3)).toBe('b');
    expect(weightedPick(items, w, () => 0.999)).toBe('c');
    expect(weightedPick([], w)).toBeNull();
    expect(weightedPick(items, () => 0, () => 0.5)).toBe('b');
  });
});

test('normalizeForSearch keeps Telugu and strips accents/punctuation', () => {
  expect(normalizeForSearch('  Café  Hyderabad-House! ')).toBe('cafe hyderabad house');
  expect(normalizeForSearch('గోంగూర మటన్')).toBe('గోంగూర మటన్');
  expect(normalizeForSearch('పైనాపిల్')).toBe('పైనాపిల్');
});
