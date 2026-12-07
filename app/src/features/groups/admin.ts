import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase, type Enums } from '@/lib/supabase';

export function useInvitations(groupId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['invitations', groupId],
    enabled: !!groupId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase.from('group_invitations').select('id, code_hint, expires_at, max_uses, use_count, requires_approval, revoked_at, created_at')
        .eq('group_id', groupId!).is('revoked_at', null).gt('expires_at', new Date().toISOString()).order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function useJoinRequests(groupId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['join-requests', groupId],
    enabled: !!groupId && enabled,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('group_join_requests').select('id, user_id, created_at').eq('group_id', groupId!).eq('status', 'pending');
      if (error) throw error;
      return data;
    },
  });
}

/** Wraps an admin RPC and refreshes group-related caches afterwards. */
function useAdminRpc<TArgs>(groupId: string, fn: (a: TArgs) => PromiseLike<{ error: unknown }>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: TArgs) => {
      const { error } = await fn(a);
      if (error) throw error;
    },
    onSuccess: () => {
      for (const k of ['members', 'invitations', 'join-requests', 'groups']) void qc.invalidateQueries({ queryKey: [k] });
      void qc.invalidateQueries({ queryKey: ['members', groupId] });
    },
  });
}

export function useGroupAdmin(groupId: string) {
  return {
    createInvite: useMutation({
      mutationFn: async (o: { hours: number; maxUses: number; requiresApproval: boolean }) => {
        const { data, error } = await supabase.rpc('create_invitation', { p_group_id: groupId, p_expires_in_hours: o.hours, p_max_uses: o.maxUses, p_requires_approval: o.requiresApproval });
        if (error) throw error;
        return data as { id: string; code: string; expires_at: string };
      },
    }),
    revokeInvite: useAdminRpc(groupId, (id: string) => supabase.rpc('revoke_invitation', { p_invitation_id: id })),
    decide: useAdminRpc(groupId, (a: { id: string; approve: boolean }) => supabase.rpc('decide_join_request', { p_request_id: a.id, p_approve: a.approve })),
    setRole: useAdminRpc(groupId, (a: { userId: string; role: Enums<'group_role'> }) => supabase.rpc('set_member_role', { p_group_id: groupId, p_user_id: a.userId, p_role: a.role })),
    remove: useAdminRpc(groupId, (userId: string) => supabase.rpc('remove_member', { p_group_id: groupId, p_user_id: userId })),
    transfer: useAdminRpc(groupId, (userId: string) => supabase.rpc('transfer_ownership', { p_group_id: groupId, p_new_owner: userId })),
    leave: useAdminRpc(groupId, () => supabase.rpc('leave_group', { p_group_id: groupId })),
    deleteGroup: useAdminRpc(groupId, () => supabase.rpc('delete_group', { p_group_id: groupId })),
    rename: useAdminRpc(groupId, (a: { name: string; description: string | null }) => supabase.from('groups').update(a).eq('id', groupId)),
  };
}

/** Formats a 10-char code as XXXX-XXXX-XX for readability. */
export const formatInviteCode = (c: string) => c.replace(/(.{4})(.{4})(.{2})/, '$1-$2-$3');
