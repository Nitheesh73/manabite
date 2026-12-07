import type { QueryClient } from '@tanstack/react-query';
import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { drainQueue } from '@/lib/reviewQueue';
import { supabase } from '@/lib/supabase';

/** A review waiting for connectivity. Reviews are upserts (one per person per target) so a queued
 *  item is simply the latest version and re-sending it is always safe. */
export interface QueuedReview {
  key: string; // `${kind}:${targetId}`
  kind: 'restaurant' | 'dish';
  targetId: string;
  userId: string;
  input: Record<string, unknown>;
  createdAt: string;
}
interface State { items: QueuedReview[]; enqueue: (r: Omit<QueuedReview, 'key' | 'createdAt'>) => void; set: (items: QueuedReview[]) => void; clear: () => void }

export const useReviewQueue = create<State>()(persist(
  (set) => ({
    items: [],
    enqueue: (r) => set((s) => ({ items: [...s.items.filter((x) => x.key !== `${r.kind}:${r.targetId}` || x.userId !== r.userId), { ...r, key: `${r.kind}:${r.targetId}`, createdAt: new Date().toISOString() }] })),
    set: (items) => set({ items }),
    clear: () => set({ items: [] }),
  }),
  { name: 'manabite.reviewqueue.v1', storage: createJSONStorage(() => Storage) },
));

export async function sendReview(r: Pick<QueuedReview, 'kind' | 'targetId' | 'userId' | 'input'>) {
  if (r.kind === 'restaurant') {
    const { error } = await supabase.from('restaurant_reviews')
      .upsert({ ...r.input, group_restaurant_id: r.targetId, user_id: r.userId } as never, { onConflict: 'group_restaurant_id,user_id' });
    if (error) throw error;
    const visited = r.input.visited_on;
    if (typeof visited === 'string') {
      await supabase.from('visits').upsert({ group_restaurant_id: r.targetId, user_id: r.userId, visited_on: visited } as never,
        { onConflict: 'group_restaurant_id,user_id,visited_on', ignoreDuplicates: true });
    }
  } else {
    const { error } = await supabase.from('dish_reviews').upsert({ ...r.input, dish_id: r.targetId, user_id: r.userId } as never, { onConflict: 'dish_id,user_id' });
    if (error) throw error;
  }
}

let flushing = false;
/** Deliver queued reviews for this user; safe to call repeatedly. */
export async function flushReviewQueue(userId: string, qc: QueryClient): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  try {
    const mine = useReviewQueue.getState().items.filter((i) => i.userId === userId);
    if (!mine.length) return 0;
    const { done, dropped } = await drainQueue(mine, sendReview);
    const gone = new Set([...done, ...dropped]);
    useReviewQueue.getState().set(useReviewQueue.getState().items.filter((i) => !(i.userId === userId && gone.has(i.key))));
    if (done.length) for (const k of ['reviews', 'restaurant', 'restaurants', 'dish', 'dishes', 'visits']) void qc.invalidateQueries({ queryKey: [k] });
    return done.length;
  } finally { flushing = false; }
}
