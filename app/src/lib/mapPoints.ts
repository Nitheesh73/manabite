import type { MapPoint } from './osmMap';

export interface PlaceForMap { id: string; name: string; lat: number | null; lng: number | null; city_id: string | null }

function hash(s: string): number { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Places with their own pin use it. Places saved by name only sit near their city's centre, spread out a little
 *  (stable per place) so they don't stack, and are marked approximate. Places with neither are left out. */
export function buildMapPoints(places: PlaceForMap[], cityCoords: Map<string, { lat: number; lng: number }>): (MapPoint & { approx: boolean })[] {
  const out: (MapPoint & { approx: boolean })[] = [];
  for (const p of places) {
    if (p.lat != null && p.lng != null) { out.push({ id: p.id, name: p.name, lat: p.lat, lng: p.lng, approx: false }); continue; }
    const c = p.city_id ? cityCoords.get(p.city_id) : undefined;
    if (!c) continue;
    const h = hash(p.id);
    const angle = ((h % 360) * Math.PI) / 180;
    const r = 0.004 + ((h >>> 9) % 100) / 10000; // about 0.4 to 1.5 km
    out.push({ id: p.id, name: `${p.name} (approx.)`, lat: c.lat + r * Math.sin(angle), lng: c.lng + r * Math.cos(angle), approx: true });
  }
  return out;
}
