import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, type Enums } from '@/lib/supabase';
import { useAuth } from '../auth/AuthProvider';

export const REPORT_REASONS: { value: Enums<'report_reason'>; label: string }[] = [
  { value: 'spam', label: 'Spam' },
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'hate', label: 'Hateful content' },
  { value: 'sexual', label: 'Sexual content' },
  { value: 'violence', label: 'Violence or threats' },
  { value: 'privacy', label: 'Shares private information' },
  { value: 'misinformation', label: 'False or misleading' },
  { value: 'other', label: 'Something else' },
];

export function useReport(groupId: string) {
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (r: { target_type: Enums<'report_target'>; target_id: string; reason: Enums<'report_reason'>; details?: string }) => {
      const { error } = await supabase.from('reports').insert({ ...r, group_id: groupId, reporter_id: userId! } as never);
      if (error && error.code !== '23505') throw error;
    },
  });
}

export function useBlockUser() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async ({ blockedId, block }: { blockedId: string; block: boolean }) => {
      const { error } = block
        ? await supabase.from('blocked_users').insert({ blocker_id: userId!, blocked_id: blockedId })
        : await supabase.from('blocked_users').delete().match({ blocker_id: userId!, blocked_id: blockedId });
      if (error && error.code !== '23505') throw error;
    },
    onSuccess: () => void qc.invalidateQueries(),
  });
}
