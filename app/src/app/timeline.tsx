import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { Chip } from '@/components/ui/Chip';
import { ScalePressable } from '@/components/ui/Pressable';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useActiveGroup, useGroupMembers } from '@/features/groups/hooks';
import { useDeleteVisit, useVisits, type TimelineVisit } from '@/features/visits/hooks';
import { friendlyError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { groupByMonth } from '@/lib/timeline';
import { useAppTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function Timeline() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  const { userId } = useAuth();
  const { group } = useActiveGroup();
  const members = useGroupMembers(group?.id);
  const [scope, setScope] = useState<'mine' | 'group'>('mine');
  const q = useVisits(group?.id, userId, scope);
  const del = useDeleteVisit();
  const names = new Map((members.data ?? []).map((m) => [m.user_id, m.profile?.display_name ?? 'Friend']));
  const sections = groupByMonth(q.data ?? []);

  const confirmDelete = (v: TimelineVisit) => Alert.alert('Remove this visit?', undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: () => del.mutate(v.id, { onError: (e) => Alert.alert('Not removed', friendlyError(e)) }) }]);

  return (
    <Screen scroll={false} edges={[]} padded={false}>
      <View style={styles.chips}>
        <Chip label={t('timeline.mine')} selected={scope === 'mine'} onPress={() => setScope('mine')} />
        <Chip label={t('timeline.group')} selected={scope === 'group'} onPress={() => setScope('group')} />
      </View>
      {q.isLoading ? <LoadingState /> : q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : (
        <SectionList
          sections={sections}
          keyExtractor={(v) => v.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={styles.list}
          onRefresh={() => void q.refetch()}
          refreshing={q.isRefetching}
          ListEmptyComponent={<EmptyState emoji="👣" title={t('timeline.emptyTitle')} body={t('timeline.emptyBody')} />}
          renderSectionHeader={({ section }) => <Text variant="subheading" style={{ marginTop: spacing.md }}>{section.title}</Text>}
          renderItem={({ item: v }) => (
            <ScalePressable onPress={() => router.push(`/restaurant/${v.group_restaurant_id}`)} onLongPress={v.user_id === userId ? () => confirmDelete(v) : undefined}
              accessibilityLabel={`${v.restaurant?.name ?? 'Place'}, ${formatDate(v.visited_on)}`} accessibilityHint={v.user_id === userId ? 'Long press to remove' : undefined} scaleTo={0.99}>
              <View style={styles.row}>
                <View style={[styles.dot, { backgroundColor: accent }]} />
                <View style={[styles.line, { backgroundColor: colors.border }]} />
                <View style={{ flex: 1, paddingBottom: spacing.md }}>
                  <Text variant="subheading" numberOfLines={1}>{v.restaurant?.name ?? 'Removed place'}{v.restaurant?.branch_name ? ` · ${v.restaurant.branch_name}` : ''}</Text>
                  <Text variant="caption" color="muted">
                    {formatDate(v.visited_on, { weekday: 'short', month: 'short', day: 'numeric' })}{v.restaurant?.city_name ? ` · ${v.restaurant.city_name}` : ''}
                    {scope === 'group' ? ` · ${v.user_id === userId ? 'You' : names.get(v.user_id) ?? 'Former member'}` : ''}
                  </Text>
                  {v.notes ? <Text numberOfLines={3}>{v.notes}</Text> : null}
                </View>
              </View>
            </ScalePressable>
          )}
        />
      )}
    </Screen>
  );
}
const styles = StyleSheet.create({
  chips: { flexDirection: 'row', gap: spacing.sm, padding: spacing.lg, paddingBottom: 0 },
  list: { padding: spacing.lg, paddingBottom: spacing.huge * 2 },
  row: { flexDirection: 'row', gap: spacing.md, minHeight: 56 },
  dot: { width: 12, height: 12, borderRadius: 6, marginTop: 6 },
  line: { position: 'absolute', left: 5, top: 20, bottom: 0, width: 2 },
});
