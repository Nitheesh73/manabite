import { haversineKm, type LatLng } from './geo';

export type ExploreSort = 'recommended' | 'rating' | 'recent' | 'nearest' | 'name' | 'visited';
export type ScopeKind = 'city' | 'nearby' | 'state' | 'all';
export interface ExploreFilters { scope: ScopeKind; radiusKm: number; sort: ExploreSort; categoryId: string | null }
export const DEFAULT_FILTERS: ExploreFilters = { scope: 'city', radiusKm: 40, sort: 'recommended', categoryId: null };

export interface PlaceRow {
  id: string | null; name: string | null; neighborhood?: string | null; city_name: string | null; city_id: string | null; region_code: string | null; country_code: string | null;
  lat: number | null; lng: number | null; avg_overall: number | null; review_count: number | null; would_visit_again_count: number | null;
  visit_count: number | null; created_at: string | null; category_ids: string[] | null;
}
export interface Place<T extends PlaceRow = PlaceRow> { r: T; km: number | null }
export interface City { cityId: string; regionCode: string | null; countryCode: string }

const bayes = (avg: number | null, n: number) => (avg == null || n <= 0 ? 0 : (avg * n + 3.5 * 2) / (n + 2));

/** Centre for "nearby": the phone's location if known, else the average of saved places in the chosen city (never invented). */
export function nearbyCentre<T extends PlaceRow>(rows: T[], city: City | null, here: LatLng | null): LatLng | null {
  if (here) return here;
  const pts = rows.filter((r) => city && r.city_id === city.cityId && r.lat != null && r.lng != null);
  if (!pts.length) return null;
  return { latitude: pts.reduce((a, r) => a + r.lat!, 0) / pts.length, longitude: pts.reduce((a, r) => a + r.lng!, 0) / pts.length };
}

export function applyExplore<T extends PlaceRow>(rows: T[], f: ExploreFilters, city: City | null, here: LatLng | null, query = ''): Place<T>[] {
  const q = query.trim().toLowerCase();
  const centre = nearbyCentre(rows, city, here);
  const from = f.sort === 'nearest' ? here ?? centre : centre;
  let out: Place<T>[] = rows.map((r) => ({ r, km: from && r.lat != null && r.lng != null ? haversineKm(from, { latitude: r.lat, longitude: r.lng }) : null }));
  if (city) {
    if (f.scope === 'city') out = out.filter((p) => p.r.city_id === city.cityId);
    else if (f.scope === 'state') out = out.filter((p) => p.r.region_code === city.regionCode && p.r.country_code === city.countryCode);
    else if (f.scope === 'nearby' && centre) out = out.filter((p) => p.r.city_id === city.cityId || (p.km != null && p.km <= f.radiusKm));
  }
  if (f.categoryId) out = out.filter((p) => (p.r.category_ids ?? []).includes(f.categoryId!));
  if (q) out = out.filter((p) => [p.r.name, p.r.neighborhood, p.r.city_name].some((x) => x?.toLowerCase().includes(q)));
  const by: Record<ExploreSort, (a: Place<T>, b: Place<T>) => number> = {
    recommended: (a, b) => (b.r.would_visit_again_count ?? 0) - (a.r.would_visit_again_count ?? 0) || bayes(b.r.avg_overall, b.r.review_count ?? 0) - bayes(a.r.avg_overall, a.r.review_count ?? 0),
    rating: (a, b) => bayes(b.r.avg_overall, b.r.review_count ?? 0) - bayes(a.r.avg_overall, a.r.review_count ?? 0),
    recent: (a, b) => (b.r.created_at ?? '').localeCompare(a.r.created_at ?? ''),
    nearest: (a, b) => (a.km ?? Infinity) - (b.km ?? Infinity),
    name: (a, b) => (a.r.name ?? '').localeCompare(b.r.name ?? ''),
    visited: (a, b) => (b.r.visit_count ?? 0) - (a.r.visit_count ?? 0),
  };
  return out.sort(by[f.sort]);
}

export const activeFilterCount = (f: ExploreFilters) => (f.scope !== 'city' ? 1 : 0) + (f.categoryId ? 1 : 0);
