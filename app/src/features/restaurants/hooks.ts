import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { withOfflineCache } from '@/lib/query';
import { supabase, type Views } from '@/lib/supabase';
import { useAuth } from '../auth/AuthProvider';

export type RestaurantCard = Views<'restaurant_cards'>;
export type DishCard = Views<'dish_cards'>;
export type SortKey = 'recent' | 'rating' | 'name' | 'distance';

export interface RestaurantFilter {
  countryCode?: string | null;
  regionId?: string | null;
  cityId?: string | null;
  categoryId?: string | null;
  sort?: SortKey;
  limit?: number;
}

export function useRestaurants(groupId: string | undefined, f: RestaurantFilter = {}) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['restaurants', groupId, f],
    enabled: !!groupId,
    queryFn: () =>
      withOfflineCache(userId, `restaurants:${groupId}:${JSON.stringify(f)}`, async () => {
        let q = supabase.from('restaurant_cards').select('*').eq('group_id', groupId!);
        if (f.countryCode) q = q.eq('country_code', f.countryCode);
        if (f.regionId) q = q.eq('region_id', f.regionId);
        if (f.cityId) q = q.eq('city_id', f.cityId);
        if (f.categoryId) q = q.contains('category_ids', [f.categoryId]);
        if (f.sort === 'rating') q = q.order('avg_overall', { ascending: false, nullsFirst: false }).order('review_count', { ascending: false });
        else if (f.sort === 'name') q = q.order('name');
        else q = q.order('created_at', { ascending: false });
        const { data, error } = await q.limit(f.limit ?? 200);
        if (error) throw error;
        return data;
      }),
  });
}

export function useRestaurant(id: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['restaurant', id],
    enabled: !!id,
    queryFn: () =>
      withOfflineCache(userId, `restaurant:${id}`, async () => {
        const { data, error } = await supabase.from('restaurant_cards').select('*').eq('id', id!).single();
        if (error) throw error;
        return data;
      }),
  });
}

export function useRestaurantDishes(groupRestaurantId: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['dishes', 'by-restaurant', groupRestaurantId],
    enabled: !!groupRestaurantId,
    queryFn: () =>
      withOfflineCache(userId, `dishes:${groupRestaurantId}`, async () => {
        const { data, error } = await supabase.from('dish_cards').select('*').eq('group_restaurant_id', groupRestaurantId!);
        if (error) throw error;
        return data;
      }),
  });
}

export function useTopDishes(groupId: string | undefined, opts: { cityId?: string | null; limit?: number; homeOnly?: boolean } = {}) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['dishes', 'top', groupId, opts],
    enabled: !!groupId,
    queryFn: () =>
      withOfflineCache(userId, `topdishes:${groupId}:${JSON.stringify(opts)}`, async () => {
        let q = supabase.from('dish_cards').select('*').eq('group_id', groupId!).gt('review_count', 0);
        if (opts.cityId) q = q.eq('city_id', opts.cityId);
        if (opts.homeOnly) q = q.eq('reminds_of_home', true);
        const { data, error } = await q.order('avg_taste', { ascending: false }).order('review_count', { ascending: false }).limit(opts.limit ?? 10);
        if (error) throw error;
        return data;
      }),
  });
}

export function useCategories(groupId: string | undefined) {
  return useQuery({
    queryKey: ['categories', groupId],
    enabled: !!groupId,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('categories').select('*')
        .or(`group_id.is.null,group_id.eq.${groupId}`).order('kind').order('sort_order');
      if (error) throw error;
      return data;
    },
  });
}

export interface NewRestaurantInput {
  name: string;
  branch_name?: string;
  city_id: string;
  country_code: string;
  neighborhood?: string;
  address_line?: string;
  postal_code?: string;
  lat?: number | null;
  lng?: number | null;
  phone?: string;
  website?: string;
  maps_url?: string;
  provider?: 'google' | 'apple' | 'manual';
  provider_place_id?: string;
  price_level?: number | null;
  notes?: string;
  opening_hours?: string;
  visited_on?: string | null;
  category_ids?: string[];
}

export async function findDuplicates(groupId: string, i: Pick<NewRestaurantInput, 'name' | 'city_id' | 'lat' | 'lng' | 'address_line' | 'provider' | 'provider_place_id'>) {
  const { data, error } = await supabase.rpc('find_restaurant_duplicates', {
    p_group_id: groupId, p_name: i.name, p_city_id: i.city_id, p_lat: i.lat ?? undefined, p_lng: i.lng ?? undefined,
    p_provider: i.provider, p_provider_place_id: i.provider_place_id, p_address: i.address_line,
  });
  if (error) throw error;
  return data;
}

export function useCreateRestaurant(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: NewRestaurantInput) => {
      const { data, error } = await supabase.rpc('create_group_restaurant', { p_group_id: groupId, p: input as never });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['restaurants', groupId] });
      void qc.invalidateQueries({ queryKey: ['activity', groupId] });
    },
  });
}

export function useUpdateRestaurantNotes(groupRestaurantId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: { notes?: string | null; price_level?: number | null; opening_hours?: string | null; cover_path?: string | null }) => {
      const { error } = await supabase.from('group_restaurants').update(patch).eq('id', groupRestaurantId);
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['restaurant', groupRestaurantId] }),
  });
}

export function useDeleteRestaurant(groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('group_restaurants').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data.length) throw new Error('Only the person who added this place or an admin can remove it.');
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['restaurants', groupId] }),
  });
}

export function useLogVisit(groupRestaurantId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (visitedOn: string) => {
      const { error } = await supabase.from('visits').upsert({ group_restaurant_id: groupRestaurantId, user_id: userId!, visited_on: visitedOn } as never,
        { onConflict: 'group_restaurant_id,user_id,visited_on', ignoreDuplicates: true });
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['restaurant', groupRestaurantId] });
      void qc.invalidateQueries({ queryKey: ['visits'] });
    },
  });
}

/** Places in the group tagged with any "Taste of Home" cuisine, best rated first. */
export function useTasteOfHome(groupId: string | undefined, categoryIds: string[]) {
  return useQuery({
    queryKey: ['restaurants', 'taste-of-home', groupId, categoryIds],
    enabled: !!groupId && categoryIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('restaurant_cards').select('*').eq('group_id', groupId!)
        .overlaps('category_ids', categoryIds)
        .order('avg_overall', { ascending: false, nullsFirst: false }).order('review_count', { ascending: false }).limit(5);
      if (error) throw error;
      return data;
    },
  });
}
