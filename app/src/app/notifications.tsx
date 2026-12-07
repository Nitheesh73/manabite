import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { FlatList, StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { ScalePressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { useActiveGroup, useGroupMembers } from '@/features/groups/hooks';
import { useMarkNotificationsRead, useNotifications } from '@/features/notifications/hooks';
import { notificationActorId, notificationRoute, notificationText, type AppNotification } from '@/lib/notifications';
import { relativeTime } from '@/lib/format';
import { useAppTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function Notifications() {
  const { t: tr } = useTranslation();
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  const { group } = useActiveGroup();
  const members = useGroupMembers(group?.id);
  const q = useNotifications();
  const mark = useMarkNotificationsRead();
  const names = new Map((members.data ?? []).map((m) => [m.user_id, m.profile?.display_name ?? null]));
  const items = q.data ?? [];
  const unread = items.filter((n) => !n.read_at).length;

  const open = (n: AppNotification) => {
    if (!n.read_at) mark.mutate([n.id]);
    const route = notificationRoute(n);
    if (route) router.push(route as never);
  };

  return (
    <Screen scroll={false} edges={[]} padded={false}>
      {q.isLoading ? <LoadingState /> : q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : (
        <FlatList
          data={items}
          keyExtractor={(n) => n.id}
          contentContainerStyle={styles.list}
          onRefresh={() => void q.refetch()}
          refreshing={q.isRefetching}
          ListHeaderComponent={unread > 0 ? <Button label={tr('notif.markAll', { count: unread })} variant="secondary" icon="checkmark-done" onPress={() => mark.mutate(undefined)} /> : undefined}
          ListEmptyComponent={<EmptyState emoji="🔔" title={tr('notif.emptyTitle')} body={tr('notif.emptyBody')} />}
          renderItem={({ item: n }) => {
            const actor = notificationActorId(n);
            const t = notificationText(n, actor ? names.get(actor) : null);
            return (
              <ScalePressable onPress={() => open(n)} accessibilityLabel={`${t.title}${n.read_at ? '' : `, ${tr('notif.unread')}`}`} scaleTo={0.99}>
                <Card style={styles.row}>
                  <Text style={{ fontSize: 24 }}>{t.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text variant={n.read_at ? 'body' : 'subheading'} numberOfLines={2}>{t.title}</Text>
                    {t.body ? <Text variant="caption" color="muted" numberOfLines={2}>{t.body}</Text> : null}
                    <Text variant="caption" color="muted">{relativeTime(n.created_at)}</Text>
                  </View>
                  {!n.read_at ? <View style={[styles.dot, { backgroundColor: accent }]} accessibilityLabel="Unread" /> : <View style={[styles.dot, { backgroundColor: colors.border }]} />}
                </Card>
              </ScalePressable>
            );
          }}
        />
      )}
    </Screen>
  );
}
const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.huge * 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
