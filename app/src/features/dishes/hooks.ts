import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { withOfflineCache } from '@/lib/query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '../auth/AuthProvider';

export function useDish(id: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['dish', id],
    enabled: !!id,
    queryFn: () =>
      withOfflineCache(userId, `dish:${id}`, async () => {
        const { data, error } = await supabase.from('dish_cards').select('*').eq('id', id!).single();
        if (error) throw error;
        return data;
      }),
  });
}

export interface DishInput {
  group_restaurant_id: string;
  name: string;
  category_id?: string | null;
  price_cents?: number | null;
  currency?: string;
  portion?: 'small' | 'regular' | 'large' | 'family' | null;
  spice_level?: number | null;
  notes?: string | null;
  recommended_mods?: string | null;
  recommended_by?: string | null;
  is_must_try?: boolean;
  reminds_of_home?: boolean;
  photo_path?: string | null;
}

export function useSaveDish(id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: DishInput) => {
      if (id) {
        const { group_restaurant_id: _ignored, ...patch } = input;
        const { data, error } = await supabase.from('dishes').update(patch).eq('id', id).select('id').single();
        if (error) throw error;
        return data.id;
      }
      const { data, error } = await supabase.from('dishes').insert(input as never).select('id').single();
      if (error) {
        if (error.code === '23505') throw Object.assign(new Error('This dish is already saved for this restaurant.'), { code: '23505' });
        throw error;
      }
      return data.id;
    },
    onSuccess: (_id, input) => {
      void qc.invalidateQueries({ queryKey: ['dishes'] });
      void qc.invalidateQueries({ queryKey: ['restaurant', input.group_restaurant_id] });
      if (id) void qc.invalidateQueries({ queryKey: ['dish', id] });
    },
  });
}

export function useDeleteDish() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await supabase.from('dishes').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data.length) throw new Error('Only the person who added this dish or an admin can delete it.');
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['dishes'] }),
  });
}
