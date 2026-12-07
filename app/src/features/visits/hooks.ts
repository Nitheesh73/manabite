import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export interface TimelineVisit {
  id: string; user_id: string; visited_on: string; notes: string | null; group_restaurant_id: string;
  restaurant: { name: string; branch_name: string | null; city_name: string | null; cover_path: string | null } | null;
}

/** Visits in the group (RLS: members only), newest first; optionally only mine. */
export function useVisits(groupId: string | undefined, userId: string | null, scope: 'mine' | 'group') {
  return useQuery({
    queryKey: ['visits', groupId, scope === 'mine' ? userId : 'group'],
    enabled: !!groupId && (scope === 'group' || !!userId),
    queryFn: async (): Promise<TimelineVisit[]> => {
      let q = supabase.from('visits').select('id, user_id, visited_on, notes, group_restaurant_id').eq('group_id', groupId!)
        .order('visited_on', { ascending: false }).limit(300);
      if (scope === 'mine') q = q.eq('user_id', userId!);
      const { data, error } = await q;
      if (error) throw error;
      const ids = [...new Set(data.map((v) => v.group_restaurant_id))];
      const { data: cards, error: cErr } = ids.length
        ? await supabase.from('restaurant_cards').select('id, name, branch_name, city_name, cover_path').in('id', ids)
        : { data: [], error: null };
      if (cErr) throw cErr;
      const byId = new Map((cards ?? []).map((c) => [c.id, c]));
      return data.map((v) => {
        const c = byId.get(v.group_restaurant_id);
        return { ...v, restaurant: c ? { name: c.name ?? '', branch_name: c.branch_name, city_name: c.city_name, cover_path: c.cover_path } : null };
      });
    },
  });
}

export function useDeleteVisit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('visits').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['visits'] }),
  });
}
