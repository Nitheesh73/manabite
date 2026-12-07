import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';

export function useSearch(groupId: string | undefined, query: string, cityId?: string | null) {
  const q = query.trim();
  return useQuery({
    queryKey: ['search', groupId, q.toLowerCase(), cityId ?? null],
    enabled: !!groupId && q.length >= 2,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('search_group', { p_group_id: groupId!, p_query: q, p_city_id: cityId ?? undefined, p_limit: 40 });
      if (error) throw error;
      return data;
    },
  });
}
