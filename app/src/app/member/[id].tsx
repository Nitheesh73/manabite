import { goBack } from '@/lib/nav';
import { AchievementsCard } from '@/components/profile/Achievements';
import { useAuth } from '@/features/auth/AuthProvider';
import { useCompatibility } from '@/features/profile/insights';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RestaurantCard } from '@/components/food/RestaurantCard';
import { ReportSheet } from '@/components/food/ReportSheet';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { StatsGrid } from '@/components/profile/StatsGrid';
import { UsTileMap } from '@/components/profile/UsTileMap';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useActiveGroup } from '@/features/groups/hooks';
import { useOpenDirectChat } from '@/features/dm/hooks';
import { friendlyError } from '@/lib/errors';
import { useBlockUser } from '@/features/moderation/hooks';
import { useMemberProfile, useProfileStats } from '@/features/profile/hooks';
import { useRestaurants } from '@/features/restaurants/hooks';
import { useAppTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

export default function MemberProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { group } = useActiveGroup();
  const p = useMemberProfile(id);
  const vis = (p.data?.stats_visibility ?? {}) as Record<string, boolean>;
  const stats = useProfileStats(vis.visits ? id : undefined, group?.id);
  const all = useRestaurants(group?.id, { sort: 'rating' });
  const { userId: me } = useAuth();
  const compat = useCompatibility(me, id, p.data?.visibility !== 'private' && vis.reviews !== false);
  const block = useBlockUser();
  const openDm = useOpenDirectChat();
  const [report, setReport] = useState(false);
  const theirs = useMemo(() => (all.data ?? []).filter((r) => r.added_by === id).slice(0, 10), [all.data, id]);

  if (p.isLoading) return <LoadingState />;
  if (!p.data) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><EmptyState emoji="🔒" title="Profile unavailable" body="This person isn't in any of your groups." /></SafeAreaView>;
  const s = stats.data;

  return (
    <Screen edges={[]} padded={false}>
      <SafeAreaView edges={['top']} style={{ position: 'absolute', zIndex: 2, left: spacing.md }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} filled />
      </SafeAreaView>
      <ProfileHeader p={p.data} />
      <View style={{ padding: spacing.lg, gap: spacing.xl }}>
        {p.data.visibility === 'private' ? <Card><Text color="muted">🔒 {p.data.display_name} keeps profile details private.</Text></Card> : (
          <>
            {p.data.favorite_cuisines?.length || p.data.spice_tolerance != null ? (
              <Card style={{ gap: spacing.xs }}>
                {p.data.favorite_cuisines?.length ? <Text>❤️ Loves: {p.data.favorite_cuisines.join(', ')}</Text> : null}
                {p.data.spice_tolerance != null ? <Text>🌶️ Spice tolerance: {p.data.spice_tolerance}/5</Text> : null}
              </Card>
            ) : null}
            {compat.data ? (
              <Card style={{ gap: spacing.xs }}>
                <Text variant="subheading">🤝 Taste match: {compat.data.score}%</Text>
                <Text variant="caption" color="muted">Based on {compat.data.shared} dishes you both rated.</Text>
                {compat.data.agree.length ? <Text>You both love: {compat.data.agree.join(', ')}</Text> : null}
                {compat.data.differ.length ? <Text>You disagree on: {compat.data.differ.join(', ')}</Text> : null}
              </Card>
            ) : null}
            {s && vis.visits && vis.achievements !== false ? <AchievementsCard stats={s} /> : null}
            {s && vis.visits ? (
              <StatsGrid stats={[
                { emoji: '📍', label: 'Restaurants visited', value: s.restaurantsVisited },
                { emoji: '🧭', label: 'Places discovered', value: s.restaurantsDiscovered },
                { emoji: '🍛', label: 'Dishes rated', value: s.dishesReviewed },
              ]} />
            ) : null}
            {s && vis.map ? <Card style={{ alignItems: 'center', gap: spacing.sm }}><UsTileMap visited={s.statesExplored} size={22} /></Card> : null}
          </>
        )}
        <SectionHeader title={`Places ${p.data.display_name} recommended`} />
        {theirs.length ? theirs.map((r) => <RestaurantCard key={r.id} item={r} />) : <Text color="muted">No places added yet.</Text>}
        {me && id !== me ? <Button label={`Message ${p.data.display_name}`} icon="chatbubble-ellipses" loading={openDm.isPending}
          onPress={() => openDm.mutate(id, { onSuccess: (cid) => router.push({ pathname: '/dm/[id]', params: { id: cid, name: p.data!.display_name } }), onError: (e) => Alert.alert("Couldn't open the chat", friendlyError(e)) })} /> : null}
        <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' }}>
          <Button label="Report" variant="ghost" size="sm" onPress={() => setReport(true)} />
          <Button label="Block" variant="ghost" size="sm" onPress={() => Alert.alert(`Block ${p.data!.display_name}?`, "You won't see their messages, reviews or comments. They aren't notified.", [
            { text: 'Cancel', style: 'cancel' }, { text: 'Block', style: 'destructive', onPress: () => block.mutate({ blockedId: id, block: true }, { onSuccess: () => goBack(router) }) }])} />
        </View>
      </View>
      {group ? <ReportSheet visible={report} onClose={() => setReport(false)} groupId={group.id} targetType="profile" targetId={id} authorId={id} /> : null}
    </Screen>
  );
}
