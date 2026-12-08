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

export interface CollectionSummary {
  id: string; name: string; emoji: string | null; description: string | null; visibility: 'private' | 'group';
  is_collaborative: boolean; owner_id: string | null; system_key: string | null; count: number;
}

/** Collections I can read in this group (mine + shared), system lists first. */
export function useCollections(groupId: string | undefined) {
  return useQuery({
    queryKey: ['collections', groupId],
    enabled: !!groupId,
    queryFn: async (): Promise<CollectionSummary[]> => {
      const { data, error } = await supabase.from('collections')
        .select('id, name, emoji, description, visibility, is_collaborative, owner_id, system_key, collection_items(count)')
        .eq('group_id', groupId!).order('created_at');
      if (error) throw error;
      return data.map(({ collection_items, ...c }) => ({ ...c, count: (collection_items as unknown as { count: number }[])[0]?.count ?? 0 }))
        .sort((a, b) => Number(!!b.system_key) - Number(!!a.system_key));
    },
  });
}

export function useCollectionDetail(id: string | undefined) {
  return useQuery({
    queryKey: ['collection-detail', id],
    enabled: !!id,
    queryFn: async () => {
      const { data: c, error } = await supabase.from('collections').select('*').eq('id', id!).single();
      if (error) throw error;
      const { data: items, error: iErr } = await supabase.from('collection_items').select('id, group_restaurant_id, dish_id, note').eq('collection_id', id!).order('created_at', { ascending: false });
      if (iErr) throw iErr;
      const rIds = items.map((i) => i.group_restaurant_id).filter((x): x is string => !!x);
      const dIds = items.map((i) => i.dish_id).filter((x): x is string => !!x);
      const [r, d] = await Promise.all([
        rIds.length ? supabase.from('restaurant_cards').select('*').in('id', rIds) : Promise.resolve({ data: [], error: null }),
        dIds.length ? supabase.from('dish_cards').select('*').in('id', dIds) : Promise.resolve({ data: [], error: null }),
      ]);
      if (r.error) throw r.error;
      if (d.error) throw d.error;
      return { collection: c, items, restaurants: r.data ?? [], dishes: d.data ?? [] };
    },
  });
}

export function useCreateCollection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { groupId: string; name: string; emoji?: string; description?: string; shared: boolean }) => {
      const { data, error } = await supabase.from('collections').insert({
        group_id: v.groupId, name: v.name.trim(), emoji: v.emoji || null, description: v.description?.trim() || null,
        visibility: v.shared ? 'group' : 'private', is_collaborative: v.shared,
      } as never).select('id').single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['collections'] }),
  });
}

export function useDeleteCollection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('collections').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['collections'] }),
  });
}

export function useCollectionItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ collectionId, target, on }: { collectionId: string; target: { group_restaurant_id?: string; dish_id?: string }; on: boolean }) => {
      if (on) {
        const { error } = await supabase.from('collection_items').insert({ collection_id: collectionId, ...target } as never);
        if (error && error.code !== '23505') throw error;
      } else {
        let q = supabase.from('collection_items').delete().eq('collection_id', collectionId);
        q = target.group_restaurant_id ? q.eq('group_restaurant_id', target.group_restaurant_id) : q.eq('dish_id', target.dish_id!);
        const { error } = await q; if (error) throw error;
      }
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ['collections'] }); void qc.invalidateQueries({ queryKey: ['collection-detail'] }); void qc.invalidateQueries({ queryKey: ['collection'] }); },
  });
}

/** Put a restaurant on one of my system lists (wishlist, favorites, never_again) right after saving it. */
export async function addToSystemList(groupId: string, userId: string, key: 'favorites' | 'wishlist' | 'never_again', groupRestaurantId: string) {
  const { data } = await supabase.from('collections').select('id').eq('group_id', groupId).eq('owner_id', userId).eq('system_key', key).maybeSingle();
  if (!data) return;
  const { error } = await supabase.from('collection_items').insert({ collection_id: data.id, group_restaurant_id: groupRestaurantId } as never);
  if (error && error.code !== '23505') throw error;
}
