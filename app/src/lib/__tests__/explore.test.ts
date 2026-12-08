import { applyExplore, DEFAULT_FILTERS, type PlaceRow } from '../explore';

const row = (o: Partial<PlaceRow>): PlaceRow => ({ id: 'x', name: 'N', city_name: 'Irving', city_id: 'irving', region_code: 'TX', country_code: 'US', lat: null, lng: null,
  avg_overall: null, review_count: 0, would_visit_again_count: 0, visit_count: 0, created_at: '2026-01-01', category_ids: [], neighborhood: null, ...o });
const irving = { cityId: 'irving', regionCode: 'TX', countryCode: 'US' };
const rows = [
  row({ id: 'a', name: 'Alpha', lat: 32.81, lng: -96.95 }),
  row({ id: 'b', name: 'Bravo', city_id: 'dallas', city_name: 'Dallas', lat: 32.78, lng: -96.8, category_ids: ['hyd'] }),
  row({ id: 'c', name: 'Charlie', city_id: 'austin', city_name: 'Austin', lat: 30.27, lng: -97.74 }),
  row({ id: 'd', name: 'Delta', city_id: 'sf', city_name: 'SF', region_code: 'CA', lat: 37.77, lng: -122.4 }),
];
const ids = (f: Partial<typeof DEFAULT_FILTERS>, city = irving, here = null) => applyExplore(rows, { ...DEFAULT_FILTERS, sort: 'name', ...f }, city, here).map((p) => p.r.id);

test('exact city', () => expect(ids({})).toEqual(['a']));
test('nearby radius includes close suburbs only', () => expect(ids({ scope: 'nearby', radiusKm: 40 })).toEqual(['a', 'b']));
test('state scope', () => expect(ids({ scope: 'state' })).toEqual(['a', 'b', 'c']));
test('all scope', () => expect(ids({ scope: 'all' })).toEqual(['a', 'b', 'c', 'd']));
test('category filter', () => expect(ids({ scope: 'all', categoryId: 'hyd' })).toEqual(['b']));
test('nearest sorts by real coordinates and puts unknown last', () => {
  const r = applyExplore([...rows, row({ id: 'e', city_id: 'irving' })], { ...DEFAULT_FILTERS, scope: 'all', sort: 'nearest' }, irving, { latitude: 32.8, longitude: -96.9 });
  expect(r.map((p) => p.r.id).at(-1)).toBe('e');
  expect(r[0]!.r.id).toBe('a');
});
test('text query', () => expect(applyExplore(rows, { ...DEFAULT_FILTERS, scope: 'all' }, irving, null, 'brav').map((p) => p.r.id)).toEqual(['b']));
