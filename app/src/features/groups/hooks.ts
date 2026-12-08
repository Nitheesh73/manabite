import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { usePreferences } from '@/lib/preferences';
import { supabase, type Enums } from '@/lib/supabase';
import { useAuth } from '../auth/AuthProvider';

export interface MyGroup { id: string; name: string; description: string | null; avatar_path: string | null; role: Enums<'group_role'> }

export function useMyGroups() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['groups', userId],
    enabled: !!userId,
    queryFn: async (): Promise<MyGroup[]> => {
      const { data, error } = await supabase.from('group_members').select('role, groups(id, name, description, avatar_path)').eq('user_id', userId!);
      if (error) throw error;
      return data.flatMap((m) => (m.groups ? [{ ...m.groups, role: m.role }] : []));
    },
  });
}

/** The group the UI is scoped to. Falls back to the first group if the saved one is gone (e.g. removed). */
export function useActiveGroup() {
  const groups = useMyGroups();
  const activeId = usePreferences((s) => s.activeGroupId);
  const setActive = usePreferences((s) => s.setActiveGroup);
  const list = groups.data ?? [];
  const group = list.find((g) => g.id === activeId) ?? list[0] ?? null;
  useEffect(() => {
    if (groups.isSuccess && group?.id !== activeId) setActive(group?.id ?? null);
  }, [groups.isSuccess, group?.id, activeId, setActive]);
  return { group, groups: list, isLoading: groups.isLoading, error: groups.error, refetch: groups.refetch };
}

export function useActiveGroupId(): string {
  const { group } = useActiveGroup();
  if (!group) throw new Error('No active group');
  return group.id;
}

export function useGroupMembers(groupId: string | undefined) {
  return useQuery({
    queryKey: ['members', groupId],
    enabled: !!groupId,
    queryFn: async () => {
      const [{ data: members, error }, { data: profiles, error: pErr }] = await Promise.all([
        supabase.from('group_members').select('user_id, role, joined_at').eq('group_id', groupId!),
        supabase.from('member_profiles').select('*'),
      ]);
      if (error) throw error;
      if (pErr) throw pErr;
      const byId = new Map(profiles.map((p) => [p.id, p]));
      return members
        .map((m) => ({ ...m, profile: byId.get(m.user_id) ?? null }))
        .sort((a, b) => (a.profile?.display_name ?? '').localeCompare(b.profile?.display_name ?? ''));
    },
  });
}
export type GroupMember = NonNullable<ReturnType<typeof useGroupMembers>['data']>[number];

export function useCreateGroup() {
  const qc = useQueryClient();
  const setActive = usePreferences((s) => s.setActiveGroup);
  return useMutation({
    mutationFn: async (input: { name: string; description?: string }) => {
      const { data, error } = await supabase.rpc('create_group', { p_name: input.name, p_description: input.description });
      if (error) throw error;
      return data;
    },
    onSuccess: (g) => {
      setActive(g.id);
      void qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function useRedeemInvite() {
  const qc = useQueryClient();
  const setActive = usePreferences((s) => s.setActiveGroup);
  return useMutation({
    mutationFn: async (code: string) => {
      const { data, error } = await supabase.rpc('redeem_invitation', { p_code: code });
      if (error) throw error;
      return data as { status: 'joined' | 'pending' | 'already_member'; group_id: string; group_name: string };
    },
    onSuccess: (r) => {
      if (r.status !== 'pending') setActive(r.group_id);
      void qc.invalidateQueries({ queryKey: ['groups'] });
    },
  });
}

export function usePendingJoinRequests() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: ['my-join-requests', userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.from('group_join_requests').select('id, group_id, status, created_at').eq('user_id', userId!).eq('status', 'pending');
      if (error) throw error;
      return data;
    },
  });
}

/** "Added by Nitish": first name, else username, else nothing (never an email). */
export function useMemberLabel(userId: string | null | undefined): string | null {
  const { group } = useActiveGroup();
  const members = useGroupMembers(group?.id);
  if (!userId) return null;
  const p = members.data?.find((m) => m.user_id === userId)?.profile;
  const first = p?.display_name?.trim().split(/\s+/)[0];
  return first || p?.username || null;
}
