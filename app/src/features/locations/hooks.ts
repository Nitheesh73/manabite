import { useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { supabase } from '@/lib/supabase';
import { nearestCity } from '@/lib/geo';

export function useCountries() {
  return useQuery({
    queryKey: ['countries'],
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from('countries').select('*').order('sort_order');
      if (error) throw error;
      return data;
    },
  });
}

export function useRegions(countryCode: string | null) {
  return useQuery({
    queryKey: ['regions', countryCode],
    enabled: !!countryCode,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from('regions').select('*').eq('country_code', countryCode!).order('name');
      if (error) throw error;
      return data;
    },
  });
}

export function useCities(regionId: string | null) {
  return useQuery({
    queryKey: ['cities', regionId],
    enabled: !!regionId,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('cities').select('*').eq('region_id', regionId!).order('name');
      if (error) throw error;
      return data;
    },
  });
}

/** Cities by name across all regions (handles same-named cities in different states). */
export function useCitySearch(q: string, countryCode = 'US') {
  const term = q.trim();
  return useQuery({
    queryKey: ['city-search', countryCode, term.toLowerCase()],
    enabled: term.length >= 2,
    staleTime: 10 * 60_000,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await supabase.from('cities')
        .select('id, name, lat, lng, region_id, regions!inner(code, name, country_code)')
        .eq('regions.country_code', countryCode)
        .ilike('name', `%${term.replace(/[%_\\]/g, '')}%`).order('name').limit(40);
      if (error) throw error;
      // Names that start with what was typed come first ("irv" -> Irving before Fort Irvine).
      const t = term.toLowerCase();
      return [...data].sort((a, b) => Number(!a.name.toLowerCase().startsWith(t)) - Number(!b.name.toLowerCase().startsWith(t)));
    },
  });
}

export async function addCity(regionId: string, name: string) {
  const { data, error } = await supabase.from('cities').insert({ region_id: regionId, name: name.trim() }).select('*').single();
  if (error) throw error;
  return data;
}

/** Asks for when-in-use location only on explicit user action; returns null if denied. */
export async function locateNearestCity() {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (!perm.granted) return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const { data, error } = await supabase.from('cities').select('id, name, lat, lng, regions(code, name, country_code)').not('lat', 'is', null);
  if (error) throw error;
  const best = nearestCity(pos.coords, data);
  return best ? { city: best.city, coords: pos.coords } : null;
}
