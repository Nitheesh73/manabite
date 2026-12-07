import { supabase } from './supabase';

export interface ChangeSpec { event: '*' | 'INSERT' | 'UPDATE' | 'DELETE'; table: string; filter?: string }
type Handler = (table: string, payload: unknown) => void;
interface Entry { ch: ReturnType<typeof supabase.channel>; handlers: Set<Handler> }

/**
 * Ref-counted Realtime subscription. supabase-js returns the SAME channel object for the same topic and
 * throws if `.on()` is called after `subscribe()`, so two components (e.g. two poll cards for one poll,
 * or Home + the poll screen) must share one channel instead of each building their own.
 */
export function createSharedChannels(client: Pick<typeof supabase, 'channel' | 'removeChannel'>) {
  const entries = new Map<string, Entry>();
  return function subscribeShared(topic: string, specs: ChangeSpec[], handler: Handler): () => void {
    let e = entries.get(topic);
    if (!e) {
      const handlers = new Set<Handler>();
      let ch = client.channel(topic);
      for (const s of specs) {
        ch = ch.on('postgres_changes', { event: s.event, schema: 'public', table: s.table, ...(s.filter ? { filter: s.filter } : {}) } as never,
          (payload: unknown) => handlers.forEach((h) => h(s.table, payload))) as typeof ch;
      }
      ch.subscribe();
      e = { ch, handlers };
      entries.set(topic, e);
    }
    e.handlers.add(handler);
    const mine = e;
    return () => {
      mine.handlers.delete(handler);
      if (mine.handlers.size === 0 && entries.get(topic) === mine) {
        entries.delete(topic);
        void client.removeChannel(mine.ch);
      }
    };
  };
}

export const subscribeShared = createSharedChannels(supabase);
