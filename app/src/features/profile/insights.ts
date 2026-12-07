import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { tasteCompatibility } from '@/lib/compat';

async function dishNames(ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const { data, error } = await supabase.from('dishes').select('id, name').in('id', ids);
  if (error) throw error;
  return new Map(data.map((d) => [d.id, d.name]));
}

/** My dish ratings vs a friend's, on dishes we both rated (RLS limits everything to my groups). */
export function useCompatibility(myId: string | null, otherId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['compat', myId, otherId],
    enabled: enabled && !!myId && !!otherId && myId !== otherId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('dish_reviews').select('dish_id, user_id, taste').in('user_id', [myId!, otherId!]);
      if (error) throw error;
      const mine = data.filter((r) => r.user_id === myId).map((r) => ({ target: r.dish_id, rating: r.taste }));
      const theirs = data.filter((r) => r.user_id === otherId).map((r) => ({ target: r.dish_id, rating: r.taste }));
      const shared = mine.filter((m) => theirs.some((t) => t.target === m.target)).map((m) => m.target);
      return tasteCompatibility(mine, theirs, await dishNames(shared));
    },
  });
}

/** Raw rows for the Food Wrapped summary. */
export function useWrappedData(userId: string | null, year: number) {
  return useQuery({
    queryKey: ['wrapped', userId, year],
    enabled: !!userId,
    queryFn: async () => {
      const from = `${year}-01-01`, to = `${year}-12-31`;
      const [v, d] = await Promise.all([
        supabase.from('visits').select('visited_on, group_restaurant_id').eq('user_id', userId!).gte('visited_on', from).lte('visited_on', to),
        supabase.from('dish_reviews').select('dish_id, taste, updated_at').eq('user_id', userId!).gte('updated_at', from).lte('updated_at', `${to}T23:59:59Z`),
      ]);
      if (v.error) throw v.error;
      if (d.error) throw d.error;
      const ids = [...new Set(v.data.map((x) => x.group_restaurant_id))];
      const { data: cards, error } = ids.length ? await supabase.from('restaurant_cards').select('id, name, city_name').in('id', ids) : { data: [], error: null };
      if (error) throw error;
      const byId = new Map((cards ?? []).map((c) => [c.id, c]));
      const names = await dishNames(d.data.map((x) => x.dish_id));
      return {
        visits: v.data.map((x) => ({ visited_on: x.visited_on, group_restaurant_id: x.group_restaurant_id, city: byId.get(x.group_restaurant_id)?.city_name ?? null })),
        dishes: d.data.map((x) => ({ name: names.get(x.dish_id) ?? 'a dish', taste: x.taste })),
        placeNames: new Map((cards ?? []).map((c) => [c.id!, c.name ?? ''])),
      };
    },
  });
}
