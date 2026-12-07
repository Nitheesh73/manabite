import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase, type Tables } from '@/lib/supabase';
import { useAuth } from '../auth/AuthProvider';

export type Profile = Tables<'profiles'>;

export function useMyProfile() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['profile', 'me', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId!).single();
      if (error) throw error;
      return data;
    },
  });
}

export function useMemberProfile(id: string | undefined) {
  return useQuery({
    queryKey: ['profile', 'member', id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from('member_profiles').select('*').eq('id', id!).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

export type ProfilePatch = Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>>;

/** Optimistic profile update so appearance changes preview instantly. */
export function useUpdateProfile() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const key = ['profile', 'me', userId];
  return useMutation({
    mutationFn: async (patch: ProfilePatch) => {
      const { data, error } = await supabase.from('profiles').update(patch).eq('id', userId!).select('*').single();
      if (error) {
        if (error.code === '23505') throw Object.assign(new Error('That username is taken.'), { code: '23505' });
        throw error;
      }
      return data;
    },
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Profile>(key);
      if (prev) qc.setQueryData(key, { ...prev, ...patch });
      return { prev };
    },
    onError: (_e, _p, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ['members'] });
    },
  });
}

/** Personal food statistics computed from real rows (RLS-scoped). */
export function useProfileStats(userId: string | undefined, groupId: string | undefined) {
  return useQuery({
    queryKey: ['profile-stats', userId, groupId],
    enabled: !!userId && !!groupId,
    queryFn: async () => {
      const [visits, added, dishReviews, helpful] = await Promise.all([
        supabase.from('visits').select('group_restaurant_id, visited_on, group_restaurants(restaurants(city_id, region_id, regions(code, country_code)))')
          .eq('user_id', userId!).eq('group_id', groupId!),
        supabase.from('group_restaurants').select('id', { count: 'exact', head: true }).eq('added_by', userId!).eq('group_id', groupId!),
        supabase.from('dish_reviews').select('dish_id, taste, dishes(name)').eq('user_id', userId!).eq('group_id', groupId!).order('taste', { ascending: false }),
        supabase.from('reactions').select('target_id', { count: 'exact', head: true }).eq('group_id', groupId!).eq('kind', 'helpful'),
      ]);
      for (const r of [visits, added, dishReviews, helpful]) if (r.error) throw r.error;
      const v = visits.data ?? [];
      const states = new Set<string>();
      const cities = new Set<string>();
      const perPlace = new Map<string, number>();
      for (const row of v) {
        const r = row.group_restaurants?.restaurants;
        if (r?.regions?.country_code === 'US' && r.regions.code) states.add(r.regions.code);
        if (r?.city_id) cities.add(r.city_id);
        perPlace.set(row.group_restaurant_id, (perPlace.get(row.group_restaurant_id) ?? 0) + 1);
      }
      const mostVisited = [...perPlace.entries()].sort((a, b) => b[1] - a[1])[0];
      return {
        restaurantsVisited: perPlace.size,
        restaurantsDiscovered: added.count ?? 0,
        dishesReviewed: dishReviews.data?.length ?? 0,
        statesExplored: [...states].sort(),
        citiesExplored: cities.size,
        topDish: dishReviews.data?.[0] ? { name: dishReviews.data[0].dishes?.name ?? '', rating: dishReviews.data[0].taste } : null,
        mostVisitedId: mostVisited?.[0] ?? null,
      };
    },
  });
}
