import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { supabase } from '@/lib/supabase';
import { useAuth } from '../auth/AuthProvider';

type SystemKey = 'favorites' | 'wishlist';

export function useSystemCollection(groupId: string | undefined, key: SystemKey) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['collection', groupId, key, userId],
    enabled: !!groupId && !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('collections')
        .select('id, collection_items(id, group_restaurant_id, dish_id)')
        .eq('group_id', groupId!).eq('owner_id', userId!).eq('system_key', key).maybeSingle();
      if (error) throw error;
      return data ? { id: data.id, items: data.collection_items } : null;
    },
  });
}

/** Optimistic heart toggle for a restaurant or dish in Favorites / Wishlist. */
export function useToggleSaved(groupId: string, key: SystemKey) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const qk = ['collection', groupId, key, userId];
  return useMutation({
    mutationFn: async ({ collectionId, target, on }: { collectionId: string; target: { group_restaurant_id?: string; dish_id?: string }; on: boolean }) => {
      if (on) {
        const { error } = await supabase.from('collection_items').insert({ collection_id: collectionId, ...target } as never);
        if (error && error.code !== '23505') throw error;
      } else {
        let q = supabase.from('collection_items').delete().eq('collection_id', collectionId);
        q = target.group_restaurant_id ? q.eq('group_restaurant_id', target.group_restaurant_id) : q.eq('dish_id', target.dish_id!);
        const { error } = await q;
        if (error) throw error;
      }
    },
    onMutate: async ({ target, on }) => {
      if (on) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await qc.cancelQueries({ queryKey: qk });
      const prev = qc.getQueryData<{ id: string; items: { id: string; group_restaurant_id: string | null; dish_id: string | null }[] }>(qk);
      if (prev) {
        const items = on
          ? [...prev.items, { id: `tmp-${Date.now()}`, group_restaurant_id: target.group_restaurant_id ?? null, dish_id: target.dish_id ?? null }]
          : prev.items.filter((i) => (target.group_restaurant_id ? i.group_restaurant_id !== target.group_restaurant_id : i.dish_id !== target.dish_id));
        qc.setQueryData(qk, { ...prev, items });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(qk, ctx.prev),
    onSettled: () => void qc.invalidateQueries({ queryKey: qk }),
  });
}
