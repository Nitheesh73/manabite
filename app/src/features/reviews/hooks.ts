import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase, type Enums, type Tables } from '@/lib/supabase';
import { useAuth } from '../auth/AuthProvider';

export type RestaurantReview = Tables<'restaurant_reviews'>;
export type DishReview = Tables<'dish_reviews'>;

export function useRestaurantReviews(grId: string | undefined) {
  return useQuery({
    queryKey: ['reviews', 'restaurant', grId],
    enabled: !!grId,
    queryFn: async () => {
      const { data, error } = await supabase.from('restaurant_reviews').select('*').eq('group_restaurant_id', grId!).order('updated_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useDishReviews(dishId: string | undefined) {
  return useQuery({
    queryKey: ['reviews', 'dish', dishId],
    enabled: !!dishId,
    queryFn: async () => {
      const { data, error } = await supabase.from('dish_reviews').select('*').eq('dish_id', dishId!).order('updated_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export type RestaurantReviewInput = Pick<RestaurantReview, 'overall'> & Partial<Pick<RestaurantReview,
  'food' | 'service' | 'ambience' | 'cleanliness' | 'value' | 'body' | 'would_visit_again' | 'visited_on'>>;
export type DishReviewInput = Pick<DishReview, 'taste'> & Partial<Pick<DishReview,
  'authenticity' | 'portion' | 'value' | 'spice_feel' | 'body' | 'would_order_again' | 'last_ordered_on'>>;

/** Create-or-update: one review per person; editing never adds a second rating. */
export function useUpsertRestaurantReview(grId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (input: RestaurantReviewInput) => {
      const { error } = await supabase.from('restaurant_reviews')
        .upsert({ ...input, group_restaurant_id: grId, user_id: userId! } as never, { onConflict: 'group_restaurant_id,user_id' });
      if (error) throw error;
      if (input.visited_on) {
        await supabase.from('visits').upsert({ group_restaurant_id: grId, user_id: userId!, visited_on: input.visited_on } as never,
          { onConflict: 'group_restaurant_id,user_id,visited_on', ignoreDuplicates: true });
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['reviews', 'restaurant', grId] });
      void qc.invalidateQueries({ queryKey: ['restaurant', grId] });
      void qc.invalidateQueries({ queryKey: ['restaurants'] });
    },
  });
}

export function useUpsertDishReview(dishId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (input: DishReviewInput) => {
      const { error } = await supabase.from('dish_reviews')
        .upsert({ ...input, dish_id: dishId, user_id: userId! } as never, { onConflict: 'dish_id,user_id' });
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['reviews', 'dish', dishId] });
      void qc.invalidateQueries({ queryKey: ['dish', dishId] });
      void qc.invalidateQueries({ queryKey: ['dishes'] });
    },
  });
}

export function useDeleteReview(kind: 'restaurant' | 'dish', parentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const table = kind === 'restaurant' ? 'restaurant_reviews' : 'dish_reviews';
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['reviews', kind, parentId] });
      void qc.invalidateQueries({ queryKey: [kind === 'restaurant' ? 'restaurant' : 'dish', parentId] });
      void qc.invalidateQueries({ queryKey: [kind === 'restaurant' ? 'restaurants' : 'dishes'] });
    },
  });
}

export function useComments(kind: Enums<'review_kind'>, reviewId: string | undefined) {
  return useQuery({
    queryKey: ['comments', kind, reviewId],
    enabled: !!reviewId,
    queryFn: async () => {
      const { data, error } = await supabase.from('review_comments').select('*').eq('review_kind', kind).eq('review_id', reviewId!).order('created_at');
      if (error) throw error;
      return data;
    },
  });
}

export function useAddComment(kind: Enums<'review_kind'>, reviewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { body: string; parent_id?: string | null }) => {
      const { error } = await supabase.from('review_comments').insert({ review_kind: kind, review_id: reviewId, body: input.body.trim(), parent_id: input.parent_id ?? null } as never);
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['comments', kind, reviewId] }),
  });
}

export function useDeleteComment(kind: Enums<'review_kind'>, reviewId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('review_comments').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['comments', kind, reviewId] }),
  });
}

export const FOOD_REACTIONS: { kind: Enums<'food_reaction'>; emoji: string; label: string }[] = [
  { kind: 'fire', emoji: '🔥', label: 'Absolutely amazing' },
  { kind: 'drool', emoji: '🤤', label: 'Mouthwatering' },
  { kind: 'spicy', emoji: '🌶️', label: 'Super spicy' },
  { kind: 'heart', emoji: '❤️', label: 'Must try' },
  { kind: 'paisa_vasool', emoji: '💯', label: 'Paisa vasool' },
  { kind: 'yum', emoji: '😋', label: 'Delicious' },
  { kind: 'meh', emoji: '😐', label: 'Average' },
  { kind: 'never_again', emoji: '👎', label: 'Never again' },
  { kind: 'biryani_approved', emoji: '🍗', label: 'Biryani approved' },
  { kind: 'home', emoji: '🥹', label: 'Reminds me of home' },
];

export function useReactions(targetType: Enums<'reaction_target'>, targetId: string | undefined) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['reactions', targetType, targetId],
    enabled: !!targetId,
    queryFn: async () => {
      const { data, error } = await supabase.from('reactions').select('kind, user_id').eq('target_type', targetType).eq('target_id', targetId!);
      if (error) throw error;
      const counts = new Map<string, number>();
      const mine = new Set<string>();
      for (const r of data) {
        counts.set(r.kind, (counts.get(r.kind) ?? 0) + 1);
        if (r.user_id === userId) mine.add(r.kind);
      }
      return { counts, mine };
    },
  });
}

/** Optimistic toggle with rollback on failure. */
export function useToggleReaction(targetType: Enums<'reaction_target'>, targetId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const key = ['reactions', targetType, targetId];
  return useMutation({
    mutationFn: async ({ kind, on }: { kind: Enums<'food_reaction'>; on: boolean }) => {
      const { error } = on
        ? await supabase.from('reactions').insert({ target_type: targetType, target_id: targetId, kind, user_id: userId! } as never)
        : await supabase.from('reactions').delete().match({ target_type: targetType, target_id: targetId, kind, user_id: userId! });
      if (error && error.code !== '23505') throw error;
    },
    onMutate: async ({ kind, on }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<{ counts: Map<string, number>; mine: Set<string> }>(key);
      if (prev) {
        const counts = new Map(prev.counts);
        const mine = new Set(prev.mine);
        counts.set(kind, Math.max(0, (counts.get(kind) ?? 0) + (on ? 1 : -1)));
        if (on) mine.add(kind); else mine.delete(kind);
        qc.setQueryData(key, { counts, mine });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => void qc.invalidateQueries({ queryKey: key }),
  });
}
