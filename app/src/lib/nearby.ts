// Only a ~1 km rounded centre point is sent to Overpass; exact distances are computed on the phone.
// Nearby restaurants from OpenStreetMap (free). Overpass API fair use: one request per tap, small radius,
// identifying User-Agent, results cached. Data © OpenStreetMap contributors (ODbL).
export type NearbyCuisine = { key: string; label: string; emoji: string; osm: string[] };

export const NEARBY_CUISINES: NearbyCuisine[] = [
  { key: 'indian', label: 'Indian', emoji: '🍛', osm: ['indian'] },
  { key: 'biryani', label: 'Biryani', emoji: '🍚', osm: ['indian', 'biryani', 'hyderabadi', 'andhra'] },
  { key: 'south_indian', label: 'South Indian', emoji: '🥞', osm: ['south_indian', 'dosa', 'udupi', 'andhra'] },
  { key: 'pakistani', label: 'Pakistani', emoji: '🍢', osm: ['pakistani'] },
  { key: 'chinese', label: 'Chinese', emoji: '🥡', osm: ['chinese', 'indo_chinese'] },
  { key: 'mexican', label: 'Mexican', emoji: '🌮', osm: ['mexican'] },
  { key: 'pizza', label: 'Pizza', emoji: '🍕', osm: ['pizza'] },
  { key: 'burger', label: 'Burgers', emoji: '🍔', osm: ['burger'] },
  { key: 'thai', label: 'Thai', emoji: '🍜', osm: ['thai'] },
  { key: 'bbq', label: 'BBQ', emoji: '🍖', osm: ['barbecue', 'bbq'] },
  { key: 'dessert', label: 'Dessert & chai', emoji: '🍰', osm: ['ice_cream', 'dessert', 'coffee_shop', 'tea'] },
  { key: 'any', label: 'Anything', emoji: '🍽️', osm: [] },
];

export type NearbyPlace = {
  osmId: string; name: string; lat: number; lng: number; cuisine: string[];
  address: string | null; city: string | null; phone: string | null; website: string | null; distanceM: number;
};

export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function clampRadius(m: number): number { return Math.min(Math.max(Math.round(m), 500), 8000); }

export function buildOverpassQuery(lat: number, lng: number, radiusM: number, cuisine: NearbyCuisine): string {
  const r = clampRadius(radiusM);
  const area = `(around:${r},${lat.toFixed(2)},${lng.toFixed(2)})`;
  const filter = cuisine.osm.length ? `["cuisine"~"${cuisine.osm.join('|')}",i]` : '';
  return `[out:json][timeout:20];(nwr["amenity"="restaurant"]${filter}${area};nwr["amenity"="fast_food"]${filter}${area};);out center tags 60;`;
}

type OverpassEl = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

export function parseOverpass(json: unknown, origin: { lat: number; lng: number }): NearbyPlace[] {
  const els = (json as { elements?: OverpassEl[] } | null)?.elements;
  if (!Array.isArray(els)) return [];
  const out: NearbyPlace[] = [];
  for (const e of els) {
    const name = e.tags?.name?.trim();
    const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon;
    if (!name || typeof lat !== 'number' || typeof lng !== 'number') continue;
    const t = e.tags ?? {};
    const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ');
    out.push({
      osmId: `${e.type}/${e.id}`, name, lat, lng,
      cuisine: (t.cuisine ?? '').split(';').map((s) => s.trim().replace(/_/g, ' ')).filter(Boolean),
      address: street || null, city: t['addr:city'] ?? null, phone: t.phone ?? t['contact:phone'] ?? null,
      website: t.website ?? t['contact:website'] ?? null,
      distanceM: Math.round(distanceMeters(origin, { lat, lng })),
    });
  }
  return out.sort((a, b) => a.distanceM - b.distanceM);
}

export function formatMiles(m: number): string {
  const mi = m / 1609.344;
  return mi < 0.1 ? `${Math.round(m * 3.281 / 10) * 10} ft` : `${mi.toFixed(1)} mi`;
}

const cache = new Map<string, { at: number; places: NearbyPlace[] }>();
// The main public server is often overloaded (it timed out in testing), so fall back to other public instances.
export const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const PER_SERVER_MS = 12000;

/** An error whose message is already safe and friendly to show. */
export class NearbyError extends Error {}

export async function fetchNearby(lat: number, lng: number, radiusM: number, cuisine: NearbyCuisine, signal?: AbortSignal): Promise<NearbyPlace[]> {
  // Round to ~1 km so repeat taps in the same area reuse results (10 min) instead of hitting the free server.
  const key = `${lat.toFixed(2)},${lng.toFixed(2)},${clampRadius(radiusM)},${cuisine.key}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 600000) return hit.places;
  const body = `data=${encodeURIComponent(buildOverpassQuery(lat, lng, radiusM, cuisine))}`;
  let busy = false;
  for (const url of ENDPOINTS) {
    if (signal?.aborted) break;
    const ctl = new AbortController();
    const onAbort = () => ctl.abort();
    signal?.addEventListener('abort', onAbort);
    const timer = setTimeout(() => ctl.abort(), PER_SERVER_MS);
    try {
      const res = await fetch(url, {
        method: 'POST', signal: ctl.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'ManaBite/1.0 (private friends food app)' },
        body,
      });
      if (res.ok) {
        const places = parseOverpass(await res.json(), { lat, lng });
        cache.set(key, { at: Date.now(), places });
        return places;
      }
      if (res.status === 429 || res.status === 504) busy = true;
    } catch {
      busy = true; // timeout or network error: try the next server
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }
  if (signal?.aborted) throw new Error('Cancelled');
  throw new NearbyError(busy ? 'The free map servers are busy. Try again in a minute.' : 'Could not load nearby places.');
}
