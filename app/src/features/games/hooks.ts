import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect } from 'react';
import { subscribeShared } from '@/lib/realtime';
import { supabase } from '@/lib/supabase';
import type { Game, GameKind } from '@/lib/games';

// games/RPCs are newer than the generated types; same pattern as features/dm.
const sb = supabase as unknown as SupabaseClient;

export function useGroupGames(groupId: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!groupId) return;
    return subscribeShared(`games:group:${groupId}`, [{ event: '*', table: 'games', filter: `group_id=eq.${groupId}` }],
      () => void qc.invalidateQueries({ queryKey: ['games', groupId] }));
  }, [groupId, qc]);
  return useQuery({
    queryKey: ['games', groupId],
    enabled: !!groupId,
    refetchInterval: 15000,
    queryFn: async (): Promise<Game[]> => {
      const { data, error } = await sb.from('games').select('*').eq('group_id', groupId!)
        .order('updated_at', { ascending: false }).limit(30);
      if (error) throw error;
      return data as Game[];
    },
  });
}

export function useGame(id: string | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!id) return;
    return subscribeShared(`games:${id}`, [{ event: 'UPDATE', table: 'games', filter: `id=eq.${id}` }], (_t, payload) => {
      const row = (payload as { new?: Game }).new;
      if (row?.id === id) {
        qc.setQueryData<Game>(['game', id], (old) => (old && old.version > row.version ? old : row));
      } else {
        void qc.invalidateQueries({ queryKey: ['game', id] });
      }
    });
  }, [id, qc]);
  const q = useQuery({
    queryKey: ['game', id],
    enabled: !!id,
    queryFn: async (): Promise<Game> => {
      const { data, error } = await sb.from('games').select('*').eq('id', id!).single();
      if (error) throw error;
      return data as Game;
    },
    // Realtime does the heavy lifting; a slow poll covers dropped sockets (phones sleeping, flaky Wi-Fi).
    refetchInterval: (query) => (query.state.data?.status === 'playing' || query.state.data?.status === 'lobby' ? 4000 : false),
  });
  return q;
}

/** My own cards. Refetched whenever the table version changes. */
export function useHand(game: Game | undefined, me: string | null) {
  const inGame = !!game && !!me && game.players.includes(me) && game.kind !== 'dash' && game.status === 'playing';
  return useQuery({
    queryKey: ['game-hand', game?.id, game?.version],
    enabled: inGame,
    placeholderData: (prev) => prev,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await sb.rpc('game_hand', { p_game: game!.id });
      if (error) throw error;
      return (data ?? []) as string[];
    },
  });
}

function useRefresh() {
  const qc = useQueryClient();
  return (id?: string) => {
    if (id) void qc.invalidateQueries({ queryKey: ['game', id] });
    void qc.invalidateQueries({ queryKey: ['games'] });
  };
}

export function useCreateGame() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ groupId, kind }: { groupId: string; kind: GameKind }) => {
      const { data, error } = await sb.rpc('game_create', { p_group_id: groupId, p_kind: kind });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => refresh(),
  });
}

type SimpleRpc = 'game_join' | 'game_start' | 'game_leave' | 'game_cancel';
export function useGameRpc(fn: SimpleRpc) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await sb.rpc(fn, { p_game: id });
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => refresh(id),
  });
}

export interface ActArgs { action: string; card?: string; color?: string; target?: number; token?: number }
export interface ActResult { drawn?: string | string[]; defused?: boolean; peek?: string[]; stolen?: string; dice?: number; won?: boolean; extra?: boolean }

export function useGameAct(game: Game | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: ActArgs): Promise<ActResult> => {
      const { data, error } = await sb.rpc('game_act', {
        p_game: game!.id, p_version: game!.version, p_action: a.action,
        p_card: a.card ?? null, p_color: a.color ?? null, p_target: a.target ?? null, p_token: a.token ?? null,
      });
      if (error) throw error;
      return (data ?? {}) as ActResult;
    },
    onSettled: () => {
      if (!game) return;
      void qc.invalidateQueries({ queryKey: ['game', game.id] });
      void qc.invalidateQueries({ queryKey: ['game-hand', game.id] });
    },
  });
}

/** A stale-table error (someone moved first) is not worth a scary dialog: the screen just refreshes. */
export const isStale = (e: unknown) => (e as { code?: string } | null)?.code === '40001';
