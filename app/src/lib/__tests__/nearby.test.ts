import { buildOverpassQuery, clampRadius, distanceMeters, ENDPOINTS, fetchNearby, formatMiles, NEARBY_CUISINES, parseOverpass } from '../nearby';

const o = { lat: 32.9, lng: -96.9 };
describe('nearby', () => {
  it('builds a bounded query with cuisine filter', () => {
    const q = buildOverpassQuery(32.9, -96.9, 999999, NEARBY_CUISINES.find((c) => c.key === 'biryani')!);
    expect(q).toContain('around:8000,32.90,-96.90');
    expect(q).toContain('"cuisine"~"indian|biryani|hyderabadi|andhra"');
    expect(q).toContain('out center tags 60');
  });
  it('omits the filter for anything', () => {
    expect(buildOverpassQuery(1, 2, 100, NEARBY_CUISINES.at(-1)!)).not.toContain('cuisine');
    expect(clampRadius(10)).toBe(500);
  });
  it('parses nodes and ways, sorts by distance, skips unnamed', () => {
    const res = parseOverpass({ elements: [
      { type: 'way', id: 2, center: { lat: 32.95, lon: -96.9 }, tags: { name: 'Far Biryani', cuisine: 'indian;hyderabadi' } },
      { type: 'node', id: 1, lat: 32.901, lon: -96.9, tags: { name: 'Near Dosa', 'addr:housenumber': '12', 'addr:street': 'Main St', 'addr:city': 'Irving' } },
      { type: 'node', id: 3, lat: 32.9, lon: -96.9, tags: {} },
    ] }, o);
    expect(res.map((p) => p.name)).toEqual(['Near Dosa', 'Far Biryani']);
    expect(res[0]?.address).toBe('12 Main St');
    expect(res[1]?.cuisine).toEqual(['indian', 'hyderabadi']);
  });
  it('tolerates garbage', () => {
    expect(parseOverpass(null, o)).toEqual([]);
    expect(parseOverpass({ elements: 'x' }, o)).toEqual([]);
  });
  it('distances', () => {
    expect(Math.round(distanceMeters(o, { lat: 32.91, lng: -96.9 }))).toBeGreaterThan(1000);
    expect(formatMiles(1609)).toBe('1.0 mi');
  });
});

describe('fetchNearby', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => { globalThis.fetch = realFetch; });
  it('falls back to the next server when the first fails', async () => {
    const calls: string[] = [];
    globalThis.fetch = jest.fn(async (url: string) => {
      calls.push(url);
      if (url === ENDPOINTS[0]) throw new Error('timeout');
      return { ok: true, status: 200, json: async () => ({ elements: [{ type: 'node', id: 1, lat: 10, lon: 20, tags: { name: 'Spice Hut', amenity: 'restaurant' } }] }) };
    }) as never;
    const r = await fetchNearby(10, 20, 1000, NEARBY_CUISINES.at(-1)!);
    expect(calls).toEqual(ENDPOINTS.slice(0, 2));
    expect(r.map((p) => p.name)).toEqual(['Spice Hut']);
  });
  it('says busy when every server fails', async () => {
    globalThis.fetch = jest.fn(async () => ({ ok: false, status: 504 })) as never;
    await expect(fetchNearby(11, 21, 1000, NEARBY_CUISINES.at(-1)!)).rejects.toThrow('busy');
    expect(globalThis.fetch).toHaveBeenCalledTimes(ENDPOINTS.length);
  });
});