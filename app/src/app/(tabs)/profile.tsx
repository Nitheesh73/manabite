import { AchievementsCard } from '@/components/profile/Achievements';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { StatsGrid } from '@/components/profile/StatsGrid';
import { UsTileMap } from '@/components/profile/UsTileMap';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScalePressable } from '@/components/ui/Pressable';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useActiveGroup, useGroupMembers } from '@/features/groups/hooks';
import { useMyProfile, useProfileStats } from '@/features/profile/hooks';
import { spacing } from '@/theme/tokens';

export default function ProfileTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const { userId, signOut } = useAuth();
  const { group, groups } = useActiveGroup();
  const profile = useMyProfile();
  const stats = useProfileStats(userId ?? undefined, group?.id);
  const members = useGroupMembers(group?.id);
  if (!profile.data) return <LoadingState />;
  const s = stats.data;

  return (
    <Screen padded={false}>
      <ProfileHeader p={profile.data} subtitle={group?.name} />
      <View style={{ padding: spacing.lg, gap: spacing.xl }}>
        <Button label={t('menu.editProfile')} icon="color-palette-outline" variant="secondary" onPress={() => router.push('/settings/profile')} />
        {s ? (
          <StatsGrid stats={[
            { emoji: '📍', label: 'Restaurants visited', value: s.restaurantsVisited },
            { emoji: '🧭', label: 'Places discovered', value: s.restaurantsDiscovered },
            { emoji: '🍛', label: 'Dishes rated', value: s.dishesReviewed },
            { emoji: '🗺️', label: 'States explored', value: s.statesExplored.length },
            { emoji: '🏙️', label: 'Cities explored', value: s.citiesExplored },
            { emoji: '🏆', label: s.topDish ? `Top dish: ${s.topDish.name}` : 'Top dish', value: s.topDish ? `${s.topDish.rating}★` : '–' },
          ]} />
        ) : null}
        {s ? <AchievementsCard stats={s} /> : null}
        <Card style={{ gap: spacing.md, alignItems: 'center' }}>
          <Text variant="subheading" style={{ alignSelf: 'flex-start' }}>🇺🇸 Your US food map</Text>
          <UsTileMap visited={s?.statesExplored ?? []} />
          <Text variant="caption" color="muted">States light up when you log a visit there.</Text>
        </Card>

        <SectionHeader title={`Friends in ${group?.name ?? 'your group'}`} />
        <View style={{ gap: spacing.sm }}>
          {(members.data ?? []).filter((m) => m.user_id !== userId).map((m) => (
            <ScalePressable key={m.user_id} onPress={() => router.push({ pathname: '/member/[id]', params: { id: m.user_id } })}
              accessibilityLabel={`${m.profile?.display_name}, ${m.role}`} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 }}>
              <Avatar name={m.profile?.display_name ?? ''} path={m.profile?.avatar_path} preset={m.profile?.avatar_preset} accent={m.profile?.accent_color} size={40} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{m.profile?.display_name} {m.profile?.favorite_emoji ?? ''}</Text>
                <Text variant="caption" color="muted">{[m.profile?.food_title, m.role !== 'member' ? m.role : null].filter(Boolean).join(' · ')}</Text>
              </View>
            </ScalePressable>
          ))}
        </View>

        <SectionHeader title="Settings" />
        <View style={{ gap: spacing.sm }}>
          <Button label={t('menu.group')} icon="people-outline" variant="secondary" onPress={() => router.push('/settings/group')} />
          <Button label={t('menu.journey')} icon="time-outline" variant="secondary" onPress={() => router.push('/timeline')} />
          <Button label={t('menu.wrapped')} icon="gift-outline" variant="secondary" onPress={() => router.push('/wrapped')} />
          <Button label={t('menu.collections')} icon="albums-outline" variant="secondary" onPress={() => router.push('/collections')} />
          <Button label={t('menu.notifications')} icon="notifications-outline" variant="secondary" onPress={() => router.push('/settings/notifications')} />
          <Button label={t('menu.appearance')} icon="contrast-outline" variant="secondary" onPress={() => router.push('/settings/appearance')} />
          <Button label={t('menu.privacy')} icon="shield-checkmark-outline" variant="secondary" onPress={() => router.push('/settings/account')} />
          <Button label={t('menu.guidelines')} icon="help-buoy-outline" variant="secondary" onPress={() => router.push('/legal/guidelines')} />
          {groups.length > 1 ? <Button label={t('menu.switchGroup')} icon="swap-horizontal" variant="secondary" onPress={() => router.push('/settings/group')} /> : null}
          <Button label={t('menu.signOut')} icon="log-out-outline" variant="ghost" onPress={() => Alert.alert('Sign out?', 'Cached group data will be removed from this device.', [
            { text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => void signOut() }])} />
        </View>
      </View>
    </Screen>
  );
}
