/** Geo helpers (unit tested). */
export interface LatLng { latitude: number; longitude: number }

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.latitude * Math.PI) / 180) * Math.cos((b.latitude * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export const kmToMiles = (km: number) => km * 0.621371;

export function formatDistance(km: number, unit: 'mi' | 'km'): string {
  const v = unit === 'mi' ? kmToMiles(km) : km;
  if (v < 0.1) return unit === 'mi' ? '< 0.1 mi' : '< 100 m';
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${unit}`;
}

export function nearestCity<T extends { lat: number | null; lng: number | null }>(here: LatLng, cities: T[], maxKm = 80) {
  let best: { city: T; km: number } | null = null;
  for (const c of cities) {
    if (c.lat == null || c.lng == null) continue;
    const km = haversineKm(here, { latitude: c.lat, longitude: c.lng });
    if (km <= maxKm && (!best || km < best.km)) best = { city: c, km };
  }
  return best;
}

/** Google / Apple Maps deep links (no API key needed). */
export function directionsUrl(p: { lat?: number | null; lng?: number | null; name: string; address?: string | null }, provider: 'apple' | 'google'): string {
  const q = encodeURIComponent([p.name, p.address].filter(Boolean).join(', '));
  if (provider === 'apple') {
    return p.lat != null && p.lng != null ? `https://maps.apple.com/?daddr=${p.lat},${p.lng}&q=${q}` : `https://maps.apple.com/?q=${q}`;
  }
  return p.lat != null && p.lng != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${q}`;
}

/** Extracts what we may legitimately read from a pasted maps link: coordinates and the
 *  place name in the URL itself. No scraping or network calls. */
export function parseMapsLink(raw: string): { name?: string; lat?: number; lng?: number; url: string } | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\./, '');
  const isGoogle = /^(maps\.)?google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host) || host === 'maps.app.goo.gl' || host === 'goo.gl';
  const isApple = host === 'maps.apple.com';
  if (!isGoogle && !isApple) return null;
  const out: { name?: string; lat?: number; lng?: number; url: string } = { url: url.toString() };
  const at = url.pathname.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ?? url.href.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  const ll = url.searchParams.get('ll') ?? url.searchParams.get('q');
  if (at) {
    out.lat = Number(at[1]);
    out.lng = Number(at[2]);
  } else if (ll && /^-?\d+\.\d+,\s*-?\d+\.\d+$/.test(ll)) {
    const [a, b] = ll.split(',');
    out.lat = Number(a);
    out.lng = Number(b);
  }
  const place = url.pathname.match(/\/place\/([^/]+)/);
  const nameParam = isApple ? url.searchParams.get('q') ?? url.searchParams.get('name') : null;
  const name = place?.[1] ? decodeURIComponent(place[1].replace(/\+/g, ' ')) : nameParam;
  if (name && !/^-?\d+\.\d+,/.test(name)) out.name = name.split(',')[0]?.trim();
  return out;
}

/** Camera that fits a set of points: center of the bounding box plus a zoom that roughly contains it. */
export function fitCamera(points: LatLng[]): { latitude: number; longitude: number; zoom: number } | null {
  if (!points.length) return null;
  const lats = points.map((p) => p.latitude), lngs = points.map((p) => p.longitude);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const span = Math.max(maxLat - minLat, (maxLng - minLng) * Math.cos(((minLat + maxLat) / 2) * Math.PI / 180), 0.005);
  const zoom = Math.max(3, Math.min(15, Math.floor(Math.log2(360 / (span * 1.4)))));
  return { latitude: (minLat + maxLat) / 2, longitude: (minLng + maxLng) / 2, zoom };
}
