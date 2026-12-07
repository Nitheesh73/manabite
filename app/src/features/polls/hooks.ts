import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { supabase, type Tables, type Views } from '@/lib/supabase';
import { useAuth } from '../auth/AuthProvider';

export type Poll = Tables<'polls'>;
export type PollResult = Views<'poll_results'>;
export interface PollWithResults { poll: Poll; results: PollResult[] }

export function usePoll(pollId: string | undefined, opts: { live?: boolean } = {}) {
  const qc = useQueryClient();
  const live = opts.live ?? true;
  useEffect(() => {
    if (!pollId || !live) return;
    const refresh = () => void qc.invalidateQueries({ queryKey: ['poll', pollId] });
    const ch = supabase
      .channel(`poll:${pollId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes', filter: `poll_id=eq.${pollId}` }, refresh)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'polls', filter: `id=eq.${pollId}` }, refresh)
      .subscribe();
    return () => void supabase.removeChannel(ch);
  }, [pollId, live, qc]);
  return useQuery({
    queryKey: ['poll', pollId],
    enabled: !!pollId,
    staleTime: 10_000,
    queryFn: async (): Promise<PollWithResults> => {
      const [p, r] = await Promise.all([
        supabase.from('polls').select('*').eq('id', pollId!).single(),
        supabase.from('poll_results').select('*').eq('poll_id', pollId!).order('sort_order'),
      ]);
      if (p.error) throw p.error;
      if (r.error) throw r.error;
      return { poll: p.data, results: r.data };
    },
  });
}

/** Open polls in the group (newest first), for the Home card. */
export function useOpenPolls(groupId: string | undefined) {
  return useQuery({
    queryKey: ['polls', 'open', groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const { data, error } = await supabase.from('polls').select('*').eq('group_id', groupId!).is('closed_at', null)
        .or(`closes_at.is.null,closes_at.gt.${new Date().toISOString()}`)
        .order('created_at', { ascending: false }).limit(3);
      if (error) throw error;
      return data;
    },
  });
}

export interface NewPollOption { label?: string; groupRestaurantId?: string | null }
export interface NewPoll {
  groupId: string; title: string; options: NewPollOption[]; cityId?: string | null;
  scheduledFor?: string | null; closesAt?: string | null; allowMultiple?: boolean;
}

export function useCreatePoll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: NewPoll) => {
      const { data, error } = await supabase.rpc('create_poll', {
        p_group_id: p.groupId, p_title: p.title,
        p_options: p.options.map((o) => ({ label: o.label?.trim() || undefined, group_restaurant_id: o.groupRestaurantId ?? undefined })),
        p_city_id: p.cityId ?? undefined, p_scheduled_for: p.scheduledFor ?? undefined, p_closes_at: p.closesAt ?? undefined,
        p_allow_multiple: p.allowMultiple ?? false, p_post_to_chat: true,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_d, p) => void qc.invalidateQueries({ queryKey: ['polls', 'open', p.groupId] }),
  });
}

/** Toggle a vote with an optimistic update; single-choice polls move the vote. */
export function useVote(pollId: string) {
  const qc = useQueryClient();
  const { userId } = useAuth();
  const key = ['poll', pollId];
  return useMutation({
    mutationFn: async ({ optionId, on }: { optionId: string; on: boolean }) => {
      const { error } = on
        ? await supabase.rpc('vote_poll', { p_option_id: optionId })
        : await supabase.rpc('unvote_poll', { p_option_id: optionId });
      if (error) throw error;
    },
    onMutate: async ({ optionId, on }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<PollWithResults>(key);
      if (prev && userId) {
        const single = !prev.poll.allow_multiple;
        qc.setQueryData<PollWithResults>(key, {
          ...prev,
          results: prev.results.map((r) => {
            const had = (r.voter_ids ?? []).includes(userId);
            const target = r.option_id === optionId;
            const has = target ? on : single && on ? false : had;
            if (has === had) return r;
            return { ...r, vote_count: (r.vote_count ?? 0) + (has ? 1 : -1), voter_ids: has ? [...(r.voter_ids ?? []), userId] : (r.voter_ids ?? []).filter((v) => v !== userId) };
          }),
        });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => void qc.invalidateQueries({ queryKey: key }),
  });
}

export function useClosePoll(pollId: string, groupId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('close_poll', { p_poll_id: pollId });
      if (error) throw error;
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['poll', pollId] });
      void qc.invalidateQueries({ queryKey: ['polls', 'open', groupId] });
    },
  });
}
