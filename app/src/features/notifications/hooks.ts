import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { notificationRoute, type AppNotification } from '@/lib/notifications';
import { subscribeShared } from '@/lib/realtime';
import { supabase } from '@/lib/supabase';
import { enablePush, ensureAndroidChannel } from './push';
import { useAuth } from '../auth/AuthProvider';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

const key = (uid: string | null) => ['notifications', uid];

/** Inbox (newest 100) kept live via realtime; RLS limits rows to the signed-in user. */
export function useNotifications() {
  const { userId } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    if (!userId) return;
    return subscribeShared(`notifs:${userId}`, [{ event: '*', table: 'notifications', filter: `user_id=eq.${userId}` }],
      () => void qc.invalidateQueries({ queryKey: key(userId) }));
  }, [userId, qc]);
  return useQuery({
    queryKey: key(userId),
    enabled: !!userId,
    staleTime: 15_000,
    queryFn: async (): Promise<AppNotification[]> => {
      const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });
}

export function useUnreadNotificationCount(): number {
  return (useNotifications().data ?? []).filter((n) => !n.read_at).length;
}

export function useMarkNotificationsRead() {
  const qc = useQueryClient();
  const { userId } = useAuth();
  return useMutation({
    mutationFn: async (ids?: string[]) => {
      const { error } = await supabase.rpc('mark_notifications_read', ids ? { p_ids: ids } : {});
      if (error) throw error;
    },
    onMutate: async (ids) => {
      const prev = qc.getQueryData<AppNotification[]>(key(userId));
      const at = new Date().toISOString();
      if (prev) qc.setQueryData(key(userId), prev.map((n) => (!ids || ids.includes(n.id) ? { ...n, read_at: n.read_at ?? at } : n)));
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key(userId), ctx.prev),
    onSettled: () => void qc.invalidateQueries({ queryKey: key(userId) }),
  });
}

/** Refresh an already-granted registration silently on launch; route notification taps. Mount once in the signed-in tree. */
export function usePushLifecycle() {
  const { userId } = useAuth();
  const router = useRouter();
  useEffect(() => { void ensureAndroidChannel().catch(() => {}); }, []);
  useEffect(() => {
    if (!userId || !Device.isDevice || Platform.OS === 'web') return;
    void Notifications.getPermissionsAsync().then(({ status }) => { if (status === 'granted') void enablePush().catch(() => {}); });
  }, [userId]);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (data: unknown) => {
      const d = (data ?? {}) as { type?: string; payload?: Record<string, unknown> };
      const route = d.type ? notificationRoute({ type: d.type, payload: (d.payload ?? {}) as never }) : null;
      router.push((route ?? '/notifications') as never);
    };
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data));
    void Notifications.getLastNotificationResponseAsync().then((r) => r && open(r.notification.request.content.data));
    return () => sub.remove();
  }, [router]);
}
