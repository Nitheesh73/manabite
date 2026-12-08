import { buildMapPoints } from '../mapPoints';

describe('buildMapPoints', () => {
  const cities = new Map([['c1', { lat: 37.5, lng: -122 }]]);
  it('keeps exact pins and puts name-only places near their city', () => {
    const pts = buildMapPoints([
      { id: 'a', name: 'Exact', lat: 1, lng: 2, city_id: 'c1' },
      { id: 'b', name: 'Named', lat: null, lng: null, city_id: 'c1' },
      { id: 'c', name: 'Nowhere', lat: null, lng: null, city_id: 'zz' },
    ], cities);
    expect(pts.map((p) => [p.id, p.approx])).toEqual([['a', false], ['b', true]]);
    const b = pts[1]!;
    expect(Math.abs(b.lat - 37.5)).toBeLessThan(0.02);
    expect(Math.abs(b.lng + 122)).toBeLessThan(0.02);
    expect(buildMapPoints([{ id: 'b', name: 'Named', lat: null, lng: null, city_id: 'c1' }], cities)[0]).toEqual(b);
  });
});