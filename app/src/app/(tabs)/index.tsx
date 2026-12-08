import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Platform, RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { CityPicker } from '@/components/food/CityPicker';
import { DishTile } from '@/components/food/DishTile';
import { Rise } from '@/components/motion/Rise';
import { RestaurantCard } from '@/components/food/RestaurantCard';
import { Avatar } from '@/components/ui/Avatar';
import { Chip } from '@/components/ui/Chip';
import { Grid } from '@/components/ui/Grid';
import { ScalePressable } from '@/components/ui/Pressable';
import { Screen } from '@/components/ui/Screen';
import { IconButton } from '@/components/ui/IconButton';
import { useUnreadNotificationCount } from '@/features/notifications/hooks';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useSystemCollection } from '@/features/collections/hooks';
import { useActiveGroup } from '@/features/groups/hooks';
import { useOpenPolls } from '@/features/polls/hooks';
import { useMyProfile } from '@/features/profile/hooks';
import { useCategories, useRestaurants, useTasteOfHome, useTopDishes } from '@/features/restaurants/hooks';
import { greetingKey } from '@/lib/format';
import { EmptyCity } from '@/components/home/EmptyCity';
import { Mascot } from '@/components/home/Mascot';
import { QuickActions } from '@/components/home/QuickActions';
import { GroupSwitcher } from '@/components/food/GroupSwitcher';
import { NamePrompt } from '@/components/food/NamePrompt';
import { useDisplayName } from '@/features/profile/name';
import { mealTagline } from '@/lib/mealTime';
import { pollDeadline } from '@/lib/polls';
import { usePreferences } from '@/lib/preferences';
import { rankScore } from '@/lib/ratings';
import { useResponsive } from '@/lib/responsive';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

// Mouse users can't swipe sideways, so on web chips wrap and carousels show a scrollbar.
const WEB = Platform.OS === 'web';

const QUICK = ['biryani', 'andhra', 'hyderabadi', 'dosa', 'irani_chai', 'chicken_starters', 'indian_street_food', 'desserts'];

export default function Home() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  const { group } = useActiveGroup();
  const gid = group?.id;
  const profile = useMyProfile();
  const city = usePreferences((s) => s.city);
  const setCity = usePreferences((s) => s.setCity);
  const [picker, setPicker] = useState(false);
  const [category, setCategory] = useState<string | null>(null);

  const filter = { cityId: city?.cityId ?? null, categoryId: category };
  const recent = useRestaurants(gid, { ...filter, sort: 'recent', limit: 10 });
  const top = useTopDishes(gid, { cityId: city?.cityId ?? null, limit: 10 });
  const categories = useCategories(gid);
  const tasteCats = (categories.data ?? []).filter((c) => c.is_taste_of_home && c.group_id === null);
  const taste = useTasteOfHome(gid, tasteCats.map((c) => c.id));
  const wishlist = useSystemCollection(gid, 'wishlist');
  const openPolls = useOpenPolls(gid);

  const mostLoved = useMemo(() => [...(recent.data ?? [])]
    .filter((r) => (r.review_count ?? 0) > 0)
    .sort((a, b) => rankScore(Number(b.avg_overall), b.review_count ?? 0) - rankScore(Number(a.avg_overall), a.review_count ?? 0))
    .slice(0, 6), [recent.data]);
  const wishlistItems = useMemo(() => {
    const ids = new Set(wishlist.data?.items.map((i) => i.group_restaurant_id));
    return (recent.data ?? []).filter((r) => ids.has(r.id));
  }, [wishlist.data, recent.data]);
  const { name: fullName, missing: nameMissing } = useDisplayName();
  const name = fullName.split(' ')[0] ?? '';
  // Headline follows the clock (tiffin, biryani, chai, dinner, late night) and refreshes while the app stays open.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(id); }, []);
  const tagline = mealTagline(now); // the line above already greets by name

  const quick = (categories.data ?? []).filter((c) => c.group_id === null && QUICK.includes(c.slug));
  const unreadNotifs = useUnreadNotificationCount();
  const { compact } = useResponsive(); // phones swipe the chip row; bigger web screens wrap it
  const refreshing = recent.isRefetching || top.isRefetching;

  return (
    <Screen padded={false} wide refreshControl={<RefreshControl refreshing={refreshing} tintColor={accent}
      onRefresh={() => { void recent.refetch(); void top.refetch(); void openPolls.refetch(); }} />}>
      <View style={styles.pad}>
        <Animated.View entering={FadeInDown.duration(350)} style={styles.headerRow}>
          <Mascot size={52} tappable />
          <View style={{ flex: 1 }}>
            <Text variant="caption" color="muted">{t(`greeting.${greetingKey(now.getHours())}`, { name })}</Text>
            <Text variant="title" accessibilityRole="header" numberOfLines={2} style={{ fontSize: 17, lineHeight: 22 }}>{tagline}</Text>
          </View>
          <View>
            <IconButton icon="notifications-outline" label={unreadNotifs > 0 ? `Notifications, ${unreadNotifs} unread` : 'Notifications'} onPress={() => router.push('/notifications')} />
            {unreadNotifs > 0 ? <View pointerEvents="none" style={[styles.bellDot, { backgroundColor: accent }]} /> : null}
          </View>
          <ScalePressable accessibilityLabel="Open your profile" onPress={() => router.push('/(tabs)/profile')}>
            <Avatar name={fullName || '?'} path={profile.data?.avatar_path} preset={profile.data?.avatar_preset} accent={profile.data?.accent_color} size={44} />
          </ScalePressable>
        </Animated.View>

        <GroupSwitcher />
        {nameMissing ? <NamePrompt /> : null}

        <ScalePressable onPress={() => router.push('/search')} accessibilityLabel={t('home.search')} accessibilityRole="search" scaleTo={0.99}
          style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]} testID="home-search">
          <Ionicons name="search" size={20} color={colors.textMuted} />
          <Text color="muted" style={{ flex: 1 }} numberOfLines={1}>{t('home.search')}</Text>
        </ScalePressable>

        <ScalePressable onPress={() => setPicker(true)} accessibilityLabel={`Current city: ${city ? city.cityName : 'All cities'}. Change city`} style={styles.cityRow}>
          <Ionicons name="location" size={16} color={accent} />
          <Text variant="subheading">{city ? `${city.cityName}${city.regionCode ? `, ${city.regionCode}` : ''}` : 'All cities'}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
        </ScalePressable>
      </View>

      <QuickActions />

      {WEB && !compact ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingHorizontal: spacing.lg }}>
          {quick.map((item) => <Chip key={item.id} label={item.name} emoji={item.emoji} selected={category === item.id} onPress={() => setCategory(category === item.id ? null : item.id)} />)}
        </View>
      ) : (
        <FlatList horizontal data={quick} keyExtractor={(c) => c.id} showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}
          renderItem={({ item }) => <Chip label={item.name} emoji={item.emoji} selected={category === item.id} onPress={() => setCategory(category === item.id ? null : item.id)} />} />
      )}

      <View style={[styles.pad, { gap: spacing.xxl }]}>
        {recent.error ? <ErrorState error={recent.error} onRetry={() => recent.refetch()} /> : null}

        {recent.isLoading ? (
          <View style={{ gap: spacing.md }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={84} radius={radii.lg} />)}</View>
        ) : recent.data?.length === 0 ? (
          <EmptyCity city={city} onPickCity={setCity} />
        ) : (
          <>
            {taste.data?.length ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={`🏡 ${t('home.tasteOfHome')}`} action={{ label: t('home.seeAll'), onPress: () => router.push({ pathname: '/(tabs)/explore', params: { category: tasteCats[0]?.id } }) }} />
                <Text variant="caption" color="muted">{t('home.tasteOfHomeHint')}</Text>
                <Grid>{taste.data.slice(0, 3).map((r, i) => <Rise key={r.id} index={i}><RestaurantCard item={r} /></Rise>)}</Grid>
              </View>
            ) : null}

            {openPolls.data?.length ? (
              <View style={{ gap: spacing.sm }}>
                <SectionHeader title={t('home.openPolls')} />
                {openPolls.data.map((p) => (
                  <ScalePressable key={p.id} onPress={() => router.push({ pathname: '/poll/[id]', params: { id: p.id } })} scaleTo={0.99}
                    accessibilityLabel={`${p.title}. ${pollDeadline(p.closes_at, p.closed_at) ?? ''}`}
                    style={[styles.pollRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>🗳️ {p.title}</Text>
                    <Text variant="caption" color="primary">{pollDeadline(p.closes_at, p.closed_at) ?? t('home.vote')}</Text>
                  </ScalePressable>
                ))}
              </View>
            ) : null}

            {top.data?.length ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title={t('home.topDishes')} />
                <FlatList horizontal data={top.data} keyExtractor={(d) => d.id!} showsHorizontalScrollIndicator={WEB}
                  contentContainerStyle={{ gap: spacing.md }} renderItem={({ item }) => <DishTile dish={item} layout="tile" />} />
              </View>
            ) : null}

            {mostLoved.length ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title={t('home.mostLoved')} />
                <FlatList horizontal data={mostLoved} keyExtractor={(d) => d.id!} showsHorizontalScrollIndicator={WEB}
                  contentContainerStyle={{ gap: spacing.md }} renderItem={({ item }) => <RestaurantCard item={item} variant="tile" />} />
              </View>
            ) : null}

            {wishlistItems.length ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title={`📌 ${t('home.wishlist')}`} />
                <Grid>{wishlistItems.slice(0, 3).map((r) => <RestaurantCard key={r.id} item={r} />)}</Grid>
              </View>
            ) : null}

            <View style={{ gap: spacing.md }}>
              <SectionHeader title={t('home.recentlyAdded')} action={{ label: t('home.seeAll'), onPress: () => router.push('/(tabs)/explore') }} />
              <Grid>{recent.data?.slice(0, 6).map((r, i) => <Rise key={r.id} index={i}><RestaurantCard item={r} /></Rise>)}</Grid>
            </View>
          </>
        )}
      </View>
      <CityPicker visible={picker} onClose={() => setPicker(false)} onSelect={setCity} allowAll />
    </Screen>
  );
}
const styles = StyleSheet.create({
  pad: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.md },
  bellDot: { position: 'absolute', top: 8, right: 8, width: 10, height: 10, borderRadius: 5 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 50, borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: spacing.lg },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start', minHeight: 36 },
  actions: { flexDirection: 'row', gap: spacing.md },
  action: { flex: 1, borderRadius: radii.lg, padding: spacing.lg, gap: spacing.xs, minHeight: 96 },
  pollRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md, borderRadius: radii.md, borderWidth: 1 },
});
