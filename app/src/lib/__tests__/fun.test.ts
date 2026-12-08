import { buildPassport, matchAmmaDish, moviePairing, oweLine, passportTitle, pickContenders, splitBill, suggest, weekKey } from '../fun';

const dish = (id: string, name: string, taste = 4, rc = 2) => ({ id, name, restaurant_name: 'R' + id, avg_taste: taste, review_count: rc, group_restaurant_id: 'g' + id });

describe('Amma match', () => {
  it('matches direct and synonym words, best first', () => {
    const r = matchAmmaDish('pesarattu with upma', [dish('1', 'Masala Dosa', 4), dish('2', 'Pesarattu Upma', 4.5), dish('3', 'Chicken Biryani')]);
    expect(r[0]?.dish.id).toBe('2');
    expect(r.map((x) => x.dish.id)).toContain('1');
    expect(r.map((x) => x.dish.id)).not.toContain('3');
  });
  it('empty query gives nothing', () => expect(matchAmmaDish('  ', [dish('1', 'Dosa')])).toEqual([]));
});

describe('Biryani battle', () => {
  const c = ['A', 'B', 'C', 'D'].map((n, i) => ({ id: n, name: n, rating: 4 + i / 10, reviews: 3 }));
  it('is deterministic per week and picks two different places', () => {
    const a = pickContenders(c, '2026-W50'), b = pickContenders(c, '2026-W50');
    expect(a).toEqual(b);
    expect(a![0].id).not.toBe(a![1].id);
  });
  it('needs two reviewed places', () => expect(pickContenders([c[0]!], 'w')).toBeNull());
  it('week key format', () => expect(weekKey(new Date(2026, 11, 8))).toBe('2026-W50'));
});

describe('Passport', () => {
  const places = [
    { id: 'a', region_code: 'TX', city_name: 'Irving', isIndian: true },
    { id: 'b', region_code: 'TX', city_name: 'Plano', isIndian: true },
    { id: 'c', region_code: 'CA', city_name: 'SF', isIndian: false },
    { id: 'd', region_code: null, city_name: 'X', isIndian: true },
  ];
  it('stamps only real Indian visits, once per state', () => {
    const s = buildPassport([{ restaurantId: 'a', visited_on: '2026-02-01' }, { restaurantId: 'b', visited_on: '2026-01-01' }, { restaurantId: 'c', visited_on: '2026-03-01' }, { restaurantId: 'd', visited_on: '2026-03-01' }, { restaurantId: 'zz', visited_on: '2026-03-01' }], places);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ region: 'TX', visits: 2, first: '2026-01-01' });
    expect(s[0]?.cities.sort()).toEqual(['Irving', 'Plano']);
  });
  it('titles', () => { expect(passportTitle(0)).toMatch(/empty/); expect(passportTitle(10)).toMatch(/Ambassador/); });
});

describe('Movie night', () => {
  it('maps moods and falls back', () => {
    expect(moviePairing('big mass action hero film').vibe).toBe('Mass masala');
    expect(moviePairing('zzz').snacks.length).toBe(3);
  });
});

describe('Bill settle', () => {
  it('splits evenly with exact cents and minimal transfers', () => {
    const s = splitBill([{ name: 'A', paid: 100 }, { name: 'B', paid: 0 }, { name: 'C', paid: 0 }]);
    expect(s.total).toBe(100);
    const sum = s.transfers.reduce((a, t) => a + t.amount, 0);
    expect(Math.round(sum * 100)).toBe(6666);
    expect(s.transfers.every((t) => t.to === 'A')).toBe(true);
    expect(s.biggestOwer?.owes).toBeGreaterThan(33);
  });
  it('nobody owes when equal', () => {
    const s = splitBill([{ name: 'A', paid: 10 }, { name: 'B', paid: 10 }]);
    expect(s.transfers).toEqual([]);
    expect(s.biggestOwer).toBeNull();
  });
  it('handles empty and formats line', () => {
    expect(splitBill([]).total).toBe(0);
    expect(oweLine('Ravi', 12.5)).toContain('$12.50');
  });
});

describe('type-ahead', () => {
  const d = (id: string, name: string) => ({ id, name, restaurant_name: 'R', avg_taste: 4, review_count: 1, group_restaurant_id: 'g' + id });
  it('matches half-typed dish names', () => {
    expect(matchAmmaDish('biry', [d('1', 'Chicken Biryani'), d('2', 'Masala Dosa')]).map((r) => r.dish.id)).toEqual(['1']);
    expect(matchAmmaDish('pesa', [d('1', 'Plain Dosa'), d('2', 'Idli')]).map((r) => r.dish.id)).toEqual(['1']);
  });
  it('picks a movie vibe from a partial word', () => {
    expect(moviePairing('com').vibe).toBe('Laugh riot');
    expect(moviePairing('hor').vibe).toBe('Edge of the seat');
  });
  it('suggests options starting with the typed letters first', () => {
    expect(suggest('bi', ['Chicken Biryani', 'Bisi bele bath', 'Gobi 65'])).toEqual(['Chicken Biryani', 'Bisi bele bath']);
    expect(suggest('ryan', ['Chicken Biryani'])).toEqual(['Chicken Biryani']);
    expect(suggest('', ['x'])).toEqual([]);
  });
});