import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Messages waiting to be delivered. client_id is fixed at compose time so
 *  every retry is idempotent on the server (unique sender_id + client_id). */
export interface OutgoingMessage {
  clientId: string;
  groupId: string;
  userId: string;
  body: string;
  kind: 'text' | 'image' | 'restaurant' | 'dish';
  replyToId?: string | null;
  refGroupRestaurantId?: string | null;
  refDishId?: string | null;
  localImageUri?: string | null;
  attachmentPath?: string | null;
  mentions: string[];
  createdAt: string;
  status: 'sending' | 'failed';
  attempts: number;
}

interface OutboxState {
  items: OutgoingMessage[];
  add: (m: OutgoingMessage) => void;
  update: (clientId: string, patch: Partial<OutgoingMessage>) => void;
  remove: (clientId: string) => void;
  clear: () => void;
}

export const useOutbox = create<OutboxState>()(
  persist(
    (set) => ({
      items: [],
      add: (m) => set((s) => ({ items: [...s.items.filter((x) => x.clientId !== m.clientId), m] })),
      update: (clientId, patch) => set((s) => ({ items: s.items.map((x) => (x.clientId === clientId ? { ...x, ...patch } : x)) })),
      remove: (clientId) => set((s) => ({ items: s.items.filter((x) => x.clientId !== clientId) })),
      clear: () => set({ items: [] }),
    }),
    { name: 'manabite.outbox.v1', storage: createJSONStorage(() => Storage) },
  ),
);

export const backoffMs = (attempt: number) => Math.min(30_000, 1000 * 2 ** attempt);
