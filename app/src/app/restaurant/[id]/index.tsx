import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActionSheetIOS, Linking, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { shareText } from '@/lib/share';
import { goBack } from '@/lib/nav';
import { Alert, toast } from '@/components/ui/Dialog';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { DishTile } from '@/components/food/DishTile';
import { siteHost } from '@/lib/monogram';
import { FoodArt } from '@/components/food/FoodArt';
import { SaveButton } from '@/components/food/HeartButton';
import { ReactionBar } from '@/components/food/ReactionBar';
import { priceLabel } from '@/components/food/RestaurantCard';
import { ReviewCard } from '@/components/food/ReviewCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { RatingBadge } from '@/components/ui/RatingBadge';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useSendMessage } from '@/features/chat/hooks';
import { ShareToChatSheet } from '@/components/chat/ShareToChatSheet';
import { appLink } from '@/lib/appLink';

import { useActiveGroup, useGroupMembers, useMemberLabel } from '@/features/groups/hooks';
import { pickImage, uploadGroupImage } from '@/features/media/upload';
import { useSignedUrl } from '@/features/media/useSignedUrl';
import { useCategories, useDeleteRestaurant, useLogVisit, useRestaurant, useRestaurantDishes, useUpdateRestaurantNotes } from '@/features/restaurants/hooks';
import { useDeleteReview, useRestaurantReviews } from '@/features/reviews/hooks';
import { friendlyError } from '@/lib/errors';
import { formatDate, todayISO } from '@/lib/format';
import { directionsUrl } from '@/lib/geo';
import { buildOrderGuide } from '@/lib/orderGuide';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

export default function RestaurantDetail() {
  const { id, added } = useLocalSearchParams<{ id: string; added?: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const { colors, accent } = useAppTheme();
  const { userId } = useAuth();
  const { group } = useActiveGroup();
  const gid = group?.id ?? '';
  const isAdmin = group?.role === 'owner' || group?.role === 'admin';
  const r = useRestaurant(id);
  const dishes = useRestaurantDishes(id);
  const reviews = useRestaurantReviews(id);
  const members = useGroupMembers(gid);
  const cats = useCategories(gid);
  const del = useDeleteRestaurant(gid);
  const delReview = useDeleteReview('restaurant', id);
  const logVisit = useLogVisit(id);
  const update = useUpdateRestaurantNotes(id);
  const { send } = useSendMessage(gid);
  const cover = useSignedUrl('media', r.data?.cover_path);
  const [uploading, setUploading] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const memberMap = useMemo(() => new Map((members.data ?? []).map((m) => [m.user_id, m])), [members.data]);
  const guide = useMemo(() => buildOrderGuide(dishes.data ?? []), [dishes.data]);
  const orderList = [...guide.topRated, ...guide.friendsFavorites, ...guide.unrated];
  const [showDims, setShowDims] = useState(false);
  const myReview = reviews.data?.find((x) => x.user_id === userId);
  const adder = useMemberLabel(r.data?.added_by);
  const catMap = useMemo(() => new Map((cats.data ?? []).map((c) => [c.id, c])), [cats.data]);

  if (r.isLoading) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><LoadingState /></SafeAreaView>;
  if (r.error || !r.data) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><ErrorState error={r.error} onRetry={() => r.refetch()} /></SafeAreaView>;
  const d = r.data;
  const title = d.branch_name ? `${d.name} · ${d.branch_name}` : d.name ?? '';
  const place = [d.neighborhood, d.city_name, d.region_code].filter(Boolean).join(', ');

  const directions = () => {
    const apple = directionsUrl({ lat: d.lat, lng: d.lng, name: d.name ?? '', address: d.address_line }, 'apple');
    const google = d.maps_url ?? directionsUrl({ lat: d.lat, lng: d.lng, name: d.name ?? '', address: [d.address_line, d.city_name, d.region_code].filter(Boolean).join(', ') }, 'google');
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options: ['Apple Maps', 'Google Maps', 'Cancel'], cancelButtonIndex: 2 },
        (i) => { if (i === 0) void Linking.openURL(apple); if (i === 1) void Linking.openURL(google); });
    } else void Linking.openURL(google);
  };

  const shareToChat = () => setChatOpen(true);

  const setCover = async () => {
    try {
      const uri = await pickImage();
      if (!uri) return;
      setUploading(true);
      const path = await uploadGroupImage(gid, userId!, uri, { type: 'group_restaurant', id });
      await update.mutateAsync({ cover_path: path });
    } catch (e) {
      Alert.alert("Couldn't upload photo", friendlyError(e));
    } finally {
      setUploading(false);
    }
  };

  const more = () => {
    const canDelete = d.added_by === userId || isAdmin;
    const opts = ['Add to collection', 'Change cover photo', 'Share outside ManaBite', ...(canDelete ? ['Remove from group'] : []), 'Cancel'];
    const handle = (i: number) => {
      const o = opts[i];
      if (o === 'Add to collection') router.push({ pathname: '/collections', params: { restaurant: id } });
      if (o === 'Change cover photo') void setCover();
      if (o === 'Share outside ManaBite') void shareText(`${title} — ${place}\nShared from ManaBite`);
      if (o === 'Remove from group') Alert.alert('Remove this place?', 'Its dishes, reviews and photos in this group will be deleted.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => del.mutate(id, { onSuccess: () => goBack(router), onError: (e) => Alert.alert('Not removed', friendlyError(e)) }) },
      ]);
    };
    if (Platform.OS === 'ios') ActionSheetIOS.showActionSheetWithOptions({ options: opts, cancelButtonIndex: opts.length - 1, destructiveButtonIndex: canDelete ? opts.length - 2 : undefined }, handle);
    else Alert.alert('More', undefined, opts.slice(0, -1).map((o, i) => ({ text: o, onPress: () => handle(i) })).concat({ text: 'Cancel', onPress: () => {} }));
  };

  const dims = [
    ['Food', d.avg_food], ['Service', d.avg_service], ['Ambience', d.avg_ambience], ['Cleanliness', d.avg_cleanliness], ['Value', d.avg_value],
  ] as const;

  return (
    <Screen edges={['top']} padded={false}>
      <View style={[styles.hero, { backgroundColor: colors.surfaceAlt }]}>
        {cover ? <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} accessibilityLabel={`Photo of ${title}`} />
          : <View style={styles.heroPh}><FoodArt seed={r.data?.name ?? title} kind="place" logoUrl={siteHost(r.data?.website) ? `https://www.google.com/s2/favicons?sz=128&domain=${siteHost(r.data?.website)}` : null} />
              <Button label={uploading ? 'Uploading…' : 'Add a cover photo'} size="sm" variant="secondary" icon="camera" onPress={setCover} loading={uploading} /></View>}
        <SafeAreaView edges={[]} style={styles.heroBar}>
          <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} filled />
          <View style={{ flex: 1 }} />
          <View style={[styles.round, { backgroundColor: colors.surface }]}><SaveButton groupId={gid} target={{ group_restaurant_id: id }} list="wishlist" /></View>
          <View style={[styles.round, { backgroundColor: colors.surface }]}><SaveButton groupId={gid} target={{ group_restaurant_id: id }} /></View>
          <IconButton icon="ellipsis-horizontal" label="More options" onPress={more} filled />
        </SafeAreaView>
      </View>

      <Animated.View entering={FadeInUp.duration(300)} style={[styles.body, { backgroundColor: colors.background }]}>
        <View style={{ gap: spacing.xs }}>
          <Text variant="title" accessibilityRole="header">{title}</Text>
          <Text color="muted">{[place, priceLabel(d.price_level)].filter(Boolean).join(' · ')}</Text>
          {adder ? <Text variant="caption" color="muted">Added by {adder}</Text> : null}
          <View style={styles.wrap}>
            {(d.category_ids ?? []).map((cid) => catMap.get(cid)).filter(Boolean).map((c) => <Chip key={c!.id} label={c!.name} emoji={c!.emoji} />)}
          </View>
        </View>
        {added ? (
          <Card style={{ backgroundColor: colors.surfaceAlt, gap: spacing.sm }}>
            <Text variant="subheading">🎉 Saved! What next?</Text>
            <View style={styles.wrap}>
              <Button label="Rate it" size="sm" icon="star" onPress={() => router.push({ pathname: '/restaurant/[id]/review', params: { id } })} />
              <Button label="Add a dish" size="sm" variant="secondary" icon="fast-food" onPress={() => router.push({ pathname: '/add/dish', params: { restaurantId: id } })} />
              <Button label="Add a photo" size="sm" variant="secondary" icon="camera" onPress={setCover} />
              <Button label="I'm here today" size="sm" variant="secondary" icon="checkmark-done" onPress={() => logVisit.mutate(todayISO(), { onSuccess: () => toast('Visit saved', 'success') })} />
              <Button label="Share to chat" size="sm" variant="secondary" icon="paper-plane" onPress={shareToChat} />
            </View>
          </Card>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actions}>
          <Button label={t('common.directions')} icon="navigate" size="sm" variant="secondary" onPress={directions} />
          {d.phone ? <Button label={t('common.call')} icon="call" size="sm" variant="secondary" onPress={() => Linking.openURL(`tel:${d.phone}`)} /> : null}
          {d.website ? <Button label={t('common.website')} icon="globe-outline" size="sm" variant="secondary" onPress={() => Linking.openURL(d.website!)} /> : null}
          <Button label="I'm here today" icon="checkmark-done" size="sm" variant="secondary" loading={logVisit.isPending}
            onPress={() => logVisit.mutate(todayISO(), { onSuccess: () => Alert.alert('Visit saved', 'Malli veldama? 😄') })} />
          <Button label="Share to chat" icon="paper-plane" size="sm" variant="secondary" onPress={shareToChat} />
        </ScrollView>

        <View style={{ gap: spacing.md }}>
          <SectionHeader title={`🍽️ ${t('restaurant.whatToOrder')}`} action={{ label: t('restaurant.addDish'), onPress: () => router.push({ pathname: '/add/dish', params: { restaurantId: id } }) }} />
          {dishes.data?.length === 0 ? <Text color="muted">{t('empty.dishes')} Add what you ordered so friends know what's good.</Text> : null}
          {orderList.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.lg }}>
              {orderList.map((x) => <DishTile key={x.id} dish={x} showRestaurant={false} layout="tile" />)}
            </ScrollView>
          ) : null}
          {guide.skip.length ? (
            <View style={{ gap: spacing.sm }}>
              <Text variant="subheading">👎 Maybe skip these</Text>
              <Text variant="caption" color="muted">Only dishes friends actually rated low.</Text>
              {guide.skip.map((x) => <DishTile key={x.id} dish={x} showRestaurant={false} />)}
            </View>
          ) : null}
        </View>

        <Card style={{ gap: spacing.md }}>
          <View style={styles.rowBetween}>
            <View style={{ gap: 4 }}>
              <Text variant="caption" color="muted">Restaurant · {t('restaurant.groupAverage')}</Text>
              <RatingBadge avg={d.avg_overall} count={d.review_count} kind="restaurant" />
            </View>
            <Button label={myReview ? `You: ${myReview.overall}★ · Edit` : t('restaurant.rateRestaurant')} size="sm"
              onPress={() => router.push({ pathname: '/restaurant/[id]/review', params: { id } })} testID="rate-restaurant" />
          </View>
          {d.review_count && dims.some(([, v]) => v != null) ? <Button label={showDims ? 'Hide detailed ratings' : 'Detailed ratings'} variant="ghost" size="sm" icon={showDims ? 'chevron-up' : 'chevron-down'} onPress={() => setShowDims(!showDims)} style={{ alignSelf: 'flex-start' }} /> : null}
          {showDims && d.review_count ? dims.filter(([, v]) => v != null).map(([label, v]) => (
            <View key={label} style={styles.dim} accessible accessibilityLabel={`${label}: ${Number(v).toFixed(1)} out of 5`}>
              <Text variant="caption" style={{ width: 92 }}>{label}</Text>
              <View style={[styles.bar, { backgroundColor: colors.surfaceAlt }]}><View style={{ width: `${(Number(v) / 5) * 100}%`, height: '100%', backgroundColor: colors.star, borderRadius: 4 }} /></View>
              <Text variant="caption" style={{ width: 28, textAlign: 'right' }}>{Number(v).toFixed(1)}</Text>
            </View>
          )) : null}
          {d.would_visit_again_count ? <Text variant="caption" color="muted">{d.would_visit_again_count} of {d.review_count} would go again</Text> : null}
          <ReactionBar targetType="group_restaurant" targetId={id} />
        </Card>

        {d.last_visited_on || d.notes ? (
          <Card style={{ gap: spacing.sm, backgroundColor: colors.surfaceAlt }}>
            <Text variant="subheading">📖 {t('restaurant.lastTime')}</Text>
            {d.last_visited_on ? <Text>Last visit: {formatDate(d.last_visited_on)} · {d.visit_count} {d.visit_count === 1 ? 'visit' : 'visits'} logged</Text> : null}
            {d.notes ? <Text>{d.notes}</Text> : null}
            {d.added_by ? <Text variant="caption" color="muted">Added by {d.added_by === userId ? 'you' : memberMap.get(d.added_by)?.profile?.display_name ?? 'a former member'}</Text> : null}
          </Card>
        ) : null}

        <View style={{ gap: spacing.md }}>
          <SectionHeader title={`Reviews (${reviews.data?.length ?? 0})`} />
          {reviews.data?.map((rv) => (
            <ReviewCard key={rv.id} kind="restaurant" groupId={gid} members={memberMap} isAdmin={isAdmin}
              review={{ id: rv.id, user_id: rv.user_id, body: rv.body, updated_at: rv.updated_at, edited_at: rv.edited_at, score: rv.overall, visited_on: rv.visited_on,
                verdict: rv.would_visit_again == null ? null : rv.would_visit_again ? '✅ Would visit again' : '🚫 Would not visit again',
                details: [{ label: 'Food', value: rv.food }, { label: 'Service', value: rv.service }, { label: 'Ambience', value: rv.ambience }, { label: 'Clean', value: rv.cleanliness }, { label: 'Value', value: rv.value }] }}
              onEdit={() => router.push({ pathname: '/restaurant/[id]/review', params: { id } })}
              onDelete={() => delReview.mutate(rv.id, { onError: (e) => Alert.alert('Not deleted', friendlyError(e)) })} />
          ))}
        </View>
        {d.address_line || d.opening_hours ? (
          <Card style={{ gap: spacing.xs }}>
            {d.address_line ? <Text><Ionicons name="location-outline" color={accent} /> {[d.address_line, d.city_name, d.region_code, d.postal_code].filter(Boolean).join(', ')}</Text> : null}
            {d.opening_hours ? <Text><Ionicons name="time-outline" color={accent} /> {d.opening_hours}</Text> : null}
          </Card>
        ) : null}
      </Animated.View>
      <ShareToChatSheet visible={chatOpen} onClose={() => setChatOpen(false)}
        onGroup={() => send({ kind: 'restaurant', body: '', refGroupRestaurantId: id })}
        dmText={`📍 ${title}${d.city_name ? `, ${d.city_name}` : ''}
${appLink(`/restaurant/${id}`)}`} />
    </Screen>
  );
}
const styles = StyleSheet.create({
  hero: { height: 260, overflow: 'hidden' },
  heroPh: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: spacing.xxl },
  heroBar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md },
  round: { borderRadius: 999 },
  body: { padding: spacing.lg, gap: spacing.xl, marginTop: -radii.xl, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingRight: spacing.lg },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  dim: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bar: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
});
