import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { subscribeShared } from '@/lib/realtime';
import { supabase } from '@/lib/supabase';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useAuth } from '../auth/AuthProvider';

// The generated types predate migration 11, so these calls use an untyped view of the same client.
const sb = supabase as unknown as SupabaseClient;

export interface DirectChat { conversation_id: string; other_id: string; last_body: string | null; last_at: string | null; unread: number }
export interface DirectMessage { id: string; conversation_id: string; sender_id: string | null; client_id: string; body: string | null; created_at: string; deleted_at: string | null }

export function useMyDirectChats() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    return subscribeShared(`dm-list:${userId}`, [{ event: 'INSERT', table: 'direct_messages' }], () => void qc.invalidateQueries({ queryKey: ['dm-chats'] }));
  }, [userId, qc]);
  return useQuery({
    queryKey: ['dm-chats', userId], enabled: !!userId,
    queryFn: async (): Promise<DirectChat[]> => {
      const { data, error } = await sb.rpc('my_direct_chats');
      if (error) throw error;
      return ((data ?? []) as DirectChat[]).sort((a, b) => (b.last_at ?? '').localeCompare(a.last_at ?? ''));
    },
  });
}

export const useDirectUnreadTotal = () => (useMyDirectChats().data ?? []).reduce((n, c) => n + c.unread, 0);

export function useOpenDirectChat() {
  return useMutation({
    mutationFn: async (otherId: string): Promise<string> => {
      const { data, error } = await sb.rpc('open_direct_chat', { p_other: otherId });
      if (error) throw error;
      return data as string;
    },
  });
}

export function useDirectMessages(conversationId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!conversationId) return;
    return subscribeShared(`dm:${conversationId}`, [{ event: '*', table: 'direct_messages', filter: `conversation_id=eq.${conversationId}` }],
      () => void qc.invalidateQueries({ queryKey: ['dm', conversationId] }));
  }, [conversationId, qc]);
  return useQuery({
    queryKey: ['dm', conversationId], enabled: !!conversationId,
    queryFn: async (): Promise<DirectMessage[]> => {
      const { data, error } = await sb.from('direct_messages').select('*').eq('conversation_id', conversationId!).order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return (data as DirectMessage[]).reverse();
    },
  });
}

export function useSendDirect(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ body, clientId }: { body: string; clientId: string }) => {
      const { error } = await sb.rpc('send_direct_message', { p_conversation_id: conversationId, p_client_id: clientId, p_body: body });
      if (error) throw error;
    },
    onSettled: () => { void qc.invalidateQueries({ queryKey: ['dm', conversationId] }); void qc.invalidateQueries({ queryKey: ['dm-chats'] }); },
  });
}

export function useDeleteDirect(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { const { error } = await sb.rpc('delete_direct_message', { p_id: id }); if (error) throw error; },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['dm', conversationId] }),
  });
}

export async function markDirectRead(conversationId: string, qc: ReturnType<typeof useQueryClient>) {
  await sb.rpc('mark_direct_read', { p_conversation_id: conversationId });
  void qc.invalidateQueries({ queryKey: ['dm-chats'] });
}
