import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import * as Crypto from 'expo-crypto';
import { useCallback, useEffect, useRef } from 'react';
import { supabase, type Tables } from '@/lib/supabase';
import { useAuth } from '../auth/AuthProvider';
import { uploadGroupImage } from '../media/upload';
import { backoffMs, useOutbox, type OutgoingMessage } from './outbox';

export type Message = Tables<'messages'>;
const PAGE = 30;
type Pages = InfiniteData<Message[], string | null>;

export function useConversation(groupId: string | undefined) {
  return useQuery({
    queryKey: ['conversation', groupId],
    enabled: !!groupId,
    staleTime: Infinity,
    queryFn: async () => {
      const { data, error } = await supabase.from('conversations').select('id').eq('group_id', groupId!).single();
      if (error) throw error;
      return data;
    },
  });
}

/** Newest-first pages using a created_at cursor (stable under concurrent inserts). */
export function useMessages(groupId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['messages', groupId],
    enabled: !!groupId,
    initialPageParam: null as string | null,
    getNextPageParam: (last: Message[]) => (last.length < PAGE ? null : last[last.length - 1]!.created_at),
    queryFn: async ({ pageParam }) => {
      let q = supabase.from('messages').select('*').eq('group_id', groupId!).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(PAGE);
      if (pageParam) q = q.lt('created_at', pageParam);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
}

function upsertIntoPages(data: Pages | undefined, msg: Message): Pages | undefined {
  if (!data) return data;
  let found = false;
  const pages = data.pages.map((p) => p.map((m) => (m.id === msg.id ? ((found = true), msg) : m)));
  if (!found && pages[0]) pages[0] = [msg, ...pages[0]];
  return { ...data, pages };
}

/** Realtime: RLS is enforced per subscriber by Supabase Realtime. */
export function useMessagesRealtime(groupId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!groupId) return;
    const ch = supabase
      .channel(`messages:${groupId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `group_id=eq.${groupId}` }, (payload) => {
        const msg = payload.new as Message;
        if (!msg?.id) return;
        qc.setQueryData<Pages>(['messages', groupId], (d) => upsertIntoPages(d, msg));
        useOutbox.getState().remove(msg.client_id);
        void qc.invalidateQueries({ queryKey: ['unread'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'message_reactions', filter: `group_id=eq.${groupId}` }, () => {
        void qc.invalidateQueries({ queryKey: ['message-reactions', groupId] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [groupId, qc]);
}

async function deliver(m: OutgoingMessage) {
  let attachmentPath = m.attachmentPath ?? null;
  if (m.localImageUri && !attachmentPath) {
    attachmentPath = await uploadGroupImage(m.groupId, m.userId, m.localImageUri);
    useOutbox.getState().update(m.clientId, { attachmentPath });
  }
  const { data, error } = await supabase.rpc('send_message', {
    p_group_id: m.groupId, p_client_id: m.clientId, p_kind: m.kind, p_body: m.body || undefined,
    p_reply_to_id: m.replyToId ?? undefined, p_ref_group_restaurant_id: m.refGroupRestaurantId ?? undefined,
    p_ref_dish_id: m.refDishId ?? undefined, p_attachment_path: attachmentPath ?? undefined, p_mentions: m.mentions,
  });
  if (error) throw error;
  return data;
}

type Timers = Map<string, ReturnType<typeof setTimeout>>;

/** One delivery attempt; schedules its own retry with exponential backoff. */
async function attemptDelivery(m: OutgoingMessage, qc: ReturnType<typeof useQueryClient>, timers: Timers): Promise<void> {
  const ob = useOutbox.getState();
  ob.update(m.clientId, { status: 'sending', attempts: m.attempts + 1 });
  try {
    const msg = await deliver(m);
    qc.setQueryData<Pages>(['messages', m.groupId], (d) => upsertIntoPages(d, msg));
    ob.remove(m.clientId);
  } catch (e) {
    const fatal = /Not a member|Invalid|not found|too large/i.test((e as Error).message ?? '');
    ob.update(m.clientId, { status: 'failed' });
    if (!fatal && m.attempts < 5) {
      const t = setTimeout(() => {
        const cur = useOutbox.getState().items.find((x) => x.clientId === m.clientId);
        if (cur) void attemptDelivery(cur, qc, timers);
      }, backoffMs(m.attempts));
      timers.set(m.clientId, t);
    }
  }
}

/** Send with optimistic outbox entry, exponential-backoff retry, and flush on reconnect. */
export function useSendMessage(groupId: string | undefined) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const attempt = useCallback((m: OutgoingMessage) => attemptDelivery(m, qc, timers.current), [qc]);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((s) => {
      if (s.isConnected) {
        for (const m of useOutbox.getState().items) if (m.groupId === groupId && m.status === 'failed') void attempt(m);
      }
    });
    const t = timers.current;
    return () => {
      unsub();
      t.forEach(clearTimeout);
    };
  }, [groupId, attempt]);

  const send = useCallback((input: Pick<OutgoingMessage, 'body' | 'kind'> & Partial<OutgoingMessage>) => {
    if (!groupId || !userId) return;
    const m: OutgoingMessage = {
      clientId: Crypto.randomUUID(), groupId, userId, mentions: [], createdAt: new Date().toISOString(),
      status: 'sending', attempts: 0, ...input,
    };
    useOutbox.getState().add(m);
    void attempt(m);
  }, [groupId, userId, attempt]);

  const retry = useCallback((clientId: string) => {
    const m = useOutbox.getState().items.find((x) => x.clientId === clientId);
    if (m) void attempt({ ...m, attempts: 0 });
  }, [attempt]);

  return { send, retry };
}

export function useMessageActions(groupId: string) {
  const qc = useQueryClient();
  const refresh = () => void qc.invalidateQueries({ queryKey: ['messages', groupId] });
  return {
    edit: useMutation({ mutationFn: async ({ id, body }: { id: string; body: string }) => {
      const { error } = await supabase.rpc('edit_message', { p_message_id: id, p_body: body });
      if (error) throw error;
    }, onSuccess: refresh }),
    remove: useMutation({ mutationFn: async (id: string) => {
      const { error } = await supabase.rpc('delete_message', { p_message_id: id });
      if (error) throw error;
    }, onSuccess: refresh }),
    pin: useMutation({ mutationFn: async ({ id, pinned }: { id: string; pinned: boolean }) => {
      const { error } = await supabase.rpc('pin_message', { p_message_id: id, p_pinned: pinned });
      if (error) throw error;
    }, onSuccess: refresh }),
  };
}

export function useMessageReactions(groupId: string | undefined) {
  return useQuery({
    queryKey: ['message-reactions', groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data, error } = await supabase.from('message_reactions').select('message_id, user_id, emoji').eq('group_id', groupId!);
      if (error) throw error;
      const map = new Map<string, { emoji: string; users: string[] }[]>();
      for (const r of data) {
        const list = map.get(r.message_id) ?? [];
        const e = list.find((x) => x.emoji === r.emoji);
        if (e) e.users.push(r.user_id); else list.push({ emoji: r.emoji, users: [r.user_id] });
        map.set(r.message_id, list);
      }
      return map;
    },
  });
}

export function useToggleMessageReaction(groupId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async ({ messageId, emoji, on }: { messageId: string; emoji: string; on: boolean }) => {
      const { error } = on
        ? await supabase.from('message_reactions').insert({ message_id: messageId, emoji, user_id: userId! } as never)
        : await supabase.from('message_reactions').delete().match({ message_id: messageId, emoji, user_id: userId! });
      if (error && error.code !== '23505') throw error;
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: ['message-reactions', groupId] }),
  });
}

export function useUnreadCounts() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['unread', userId],
    enabled: !!userId,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('unread_counts');
      if (error) throw error;
      return new Map(data.map((r) => [r.group_id, r.unread]));
    },
  });
}

export async function markRead(conversationId: string) {
  await supabase.rpc('mark_conversation_read', { p_conversation_id: conversationId });
}

/** Extracts @mentions for known member usernames / display names (unit tested). */
export function extractMentions(body: string, members: { user_id: string; username?: string | null; display_name?: string | null }[]): string[] {
  const tokens = new Set((body.match(/@([\p{L}\p{N}_.]{2,30})/gu) ?? []).map((t) => t.slice(1).toLowerCase()));
  return members
    .filter((m) => (m.username && tokens.has(m.username.toLowerCase())) || (m.display_name && tokens.has(m.display_name.toLowerCase().replace(/\s+/g, ''))))
    .map((m) => m.user_id);
}
