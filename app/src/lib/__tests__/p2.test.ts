import { tasteCompatibility } from '../compat';
import { buildWrapped } from '../wrapped';

test('compatibility needs enough shared items and scores agreement', () => {
  const mine = [{ target: 'a', rating: 5 }, { target: 'b', rating: 4.5 }, { target: 'c', rating: 1 }, { target: 'x', rating: 3 }];
  const theirs = [{ target: 'a', rating: 5 }, { target: 'b', rating: 4 }, { target: 'c', rating: 4 }];
  const names = new Map([['a', 'Pesarattu'], ['b', 'Biryani'], ['c', 'Pani puri']]);
  const r = tasteCompatibility(mine, theirs, names)!;
  expect(r.shared).toBe(3);
  expect(r.score).toBe(Math.round((1 - (0 + 0.5 + 3) / 3 / 4.5) * 100));
  expect(r.agree).toEqual(['Pesarattu', 'Biryani']);
  expect(r.differ).toEqual(['Pani puri']);
  expect(tasteCompatibility(mine.slice(0, 2), theirs)).toBeNull();
  expect(tasteCompatibility([{ target: 'a', rating: 5 }, { target: 'b', rating: 5 }, { target: 'c', rating: 5 }], [{ target: 'a', rating: 5 }, { target: 'b', rating: 5 }, { target: 'c', rating: 5 }])!.score).toBe(100);
});

test('wrapped summarizes only the given year', () => {
  const w = buildWrapped(2026, [
    { visited_on: '2026-03-02', group_restaurant_id: 'r1', city: 'Irving' }, { visited_on: '2026-03-15', group_restaurant_id: 'r1', city: 'Irving' },
    { visited_on: '2026-07-01', group_restaurant_id: 'r2', city: 'Plano' }, { visited_on: '2025-12-31', group_restaurant_id: 'r3', city: 'Austin' }],
  [{ name: 'Biryani', taste: 4.5 }, { name: 'Dosa', taste: 5 }]);
  expect(w).toMatchObject({ visits: 3, places: 2, topPlaceId: 'r1', topPlaceVisits: 2, busiestMonth: 'March', topDish: 'Dosa', avgTaste: 4.8, cities: ['Irving', 'Plano'] });
  expect(buildWrapped(2024, [], [])).toMatchObject({ visits: 0, busiestMonth: null, topDish: null, avgTaste: null });
});
