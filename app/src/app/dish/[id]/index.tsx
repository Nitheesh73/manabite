import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { goBack } from '@/lib/nav';
import { Alert } from '@/components/ui/Dialog';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FoodArt } from '@/components/food/FoodArt';
import { SaveButton } from '@/components/food/HeartButton';
import { ReactionBar } from '@/components/food/ReactionBar';
import { ReviewCard } from '@/components/food/ReviewCard';
import { ShareCardSheet } from '@/components/food/ShareCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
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

import { useDeleteDish, useDish } from '@/features/dishes/hooks';
import { useActiveGroup, useGroupMembers, useMemberLabel } from '@/features/groups/hooks';
import { useSignedUrl } from '@/features/media/useSignedUrl';
import { useDeleteReview, useDishReviews } from '@/features/reviews/hooks';
import { friendlyError } from '@/lib/errors';
import { formatMoney } from '@/lib/format';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

const SPICE_FEEL = { too_mild: 'Too mild', just_right: 'Spice just right', too_spicy: 'Too spicy' } as const;

export default function DishDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { userId } = useAuth();
  const { group } = useActiveGroup();
  const gid = group?.id ?? '';
  const isAdmin = group?.role === 'owner' || group?.role === 'admin';
  const dish = useDish(id);
  const reviews = useDishReviews(id);
  const members = useGroupMembers(gid);
  const delReview = useDeleteReview('dish', id);
  const delDish = useDeleteDish();
  const photo = useSignedUrl('media', dish.data?.photo_path);
  const { send } = useSendMessage(gid);
  const [shareOpen, setShareOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const memberMap = useMemo(() => new Map((members.data ?? []).map((m) => [m.user_id, m])), [members.data]);
  const mine = reviews.data?.find((r) => r.user_id === userId);

  const adder = useMemberLabel(dish.data?.added_by);
  if (dish.isLoading) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><LoadingState /></SafeAreaView>;
  if (dish.error || !dish.data) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}><ErrorState error={dish.error} onRetry={() => dish.refetch()} /></SafeAreaView>;
  const d = dish.data;
  const recBy = d.recommended_by ? (d.recommended_by === userId ? 'you' : memberMap.get(d.recommended_by)?.profile?.display_name) : null;
  const canEdit = true;
  const canDelete = d.added_by === userId || isAdmin;

  return (
    <Screen edges={['top']} padded={false}>
      <View style={[styles.hero, { backgroundColor: colors.surfaceAlt }]}>
        {photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} accessibilityLabel={`Photo of ${d.name}`} />
          : <FoodArt seed={d.name} kind="dish" />}
        <SafeAreaView edges={[]} style={styles.bar}>
          <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} filled />
          <View style={{ flex: 1 }} />
          <View style={{ backgroundColor: colors.surface, borderRadius: 999 }}><SaveButton groupId={gid} target={{ dish_id: id }} /></View>
          <IconButton icon="albums-outline" label="Add to collection" onPress={() => router.push({ pathname: '/collections', params: { dish: id } })} filled />
          <IconButton icon="share-outline" label="Create a share card" onPress={() => setShareOpen(true)} filled />
        </SafeAreaView>
      </View>
      <View style={[styles.body, { backgroundColor: colors.background }]}>
        <View style={{ gap: spacing.xs }}>
          <Text variant="title" accessibilityRole="header">{d.name}</Text>
          <Button label={[d.restaurant_name, d.branch_name, d.city_name].filter((x, i, a) => x && a.indexOf(x) === i).join(' · ')} variant="ghost" size="sm" icon="restaurant-outline"
            style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} onPress={() => router.push({ pathname: '/restaurant/[id]', params: { id: d.group_restaurant_id! } })} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {d.price_cents != null ? <Text color="muted">{formatMoney(d.price_cents, d.currency ?? 'USD')}</Text> : null}
            {d.spice_level ? <Text accessibilityLabel={`Spice level ${d.spice_level} of 5`}>{'🌶️'.repeat(d.spice_level)}</Text> : null}
            {d.is_must_try ? <Text>⭐ Must try</Text> : null}
            {d.reminds_of_home ? <Text>🏡 Taste of home</Text> : null}
            {d.portion ? <Text color="muted">{d.portion} portion</Text> : null}
          </View>
        </View>

        <Card style={{ gap: spacing.md }}>
          <View style={styles.between}>
            <View style={{ gap: 4 }}>
              <Text variant="caption" color="muted">Dish · group average</Text>
              <RatingBadge avg={d.avg_taste} count={d.review_count} kind="dish" />
            </View>
            <Button label={mine ? `You: ${mine.taste}★ · Edit` : 'Rate this dish'} size="sm" onPress={() => router.push({ pathname: '/dish/[id]/review', params: { id } })} testID="rate-dish" />
          </View>
          {d.avg_authenticity != null ? <Text variant="caption" color="muted">Authenticity {Number(d.avg_authenticity).toFixed(1)} · Portion {d.avg_portion != null ? Number(d.avg_portion).toFixed(1) : '–'} · Value {d.avg_value != null ? Number(d.avg_value).toFixed(1) : '–'}</Text> : null}
          {d.review_count ? <Text variant="caption" color="muted">{d.would_order_again_count} would order again · {d.would_not_order_again_count} wouldn't</Text> : null}
          <ReactionBar targetType="dish" targetId={id} />
        </Card>

        {d.recommended_mods || d.notes || recBy || adder ? (
          <Card style={{ gap: spacing.sm, backgroundColor: colors.surfaceAlt }}>
            {d.recommended_mods ? <Text>💡 <Text variant="bodyStrong">How to order:</Text> {d.recommended_mods}</Text> : null}
            {d.notes ? <Text>{d.notes}</Text> : null}
            {recBy ? <Text variant="caption" color="muted">Recommended by {recBy}</Text> : null}
            {adder ? <Text variant="caption" color="muted">Added by {adder}</Text> : null}
          </Card>
        ) : null}

        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
          <Button label="Share to chat" icon="paper-plane" size="sm" variant="secondary" onPress={() => setChatOpen(true)} />
          {canEdit ? <Button label="Edit dish" icon="create-outline" size="sm" variant="secondary" onPress={() => router.push({ pathname: '/add/dish', params: { dishId: id } })} /> : null}
          {canDelete ? <Button label="Delete" icon="trash-outline" size="sm" variant="ghost" onPress={() => Alert.alert('Delete this dish?', 'Its ratings and comments will be removed too.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: () => delDish.mutate(id, { onSuccess: () => goBack(router), onError: (e) => Alert.alert('Not deleted', friendlyError(e)) }) },
          ])} /> : null}
        </View>

        <SectionHeader title={`Ratings (${reviews.data?.length ?? 0})`} />
        {reviews.data?.map((rv) => (
          <ReviewCard key={rv.id} kind="dish" groupId={gid} members={memberMap} isAdmin={isAdmin}
            review={{ id: rv.id, user_id: rv.user_id, body: rv.body, updated_at: rv.updated_at, edited_at: rv.edited_at, score: rv.taste, visited_on: rv.last_ordered_on,
              verdict: [rv.would_order_again == null ? null : rv.would_order_again ? '✅ Would order again' : '🚫 Would not order again', rv.spice_feel ? SPICE_FEEL[rv.spice_feel] : null].filter(Boolean).join(' · ') || null,
              details: [{ label: 'Authenticity', value: rv.authenticity }, { label: 'Portion', value: rv.portion }, { label: 'Value', value: rv.value }] }}
            onEdit={() => router.push({ pathname: '/dish/[id]/review', params: { id } })}
            onDelete={() => delReview.mutate(rv.id, { onError: (e) => Alert.alert('Not deleted', friendlyError(e)) })} />
        ))}
      </View>
      <ShareCardSheet visible={shareOpen} onClose={() => setShareOpen(false)} dish={d} photoUrl={photo} />
      <ShareToChatSheet visible={chatOpen} onClose={() => setChatOpen(false)}
        onGroup={() => send({ kind: 'dish', body: '', refDishId: id })}
        dmText={`🍽️ ${d.name}${d.restaurant_name ? ` at ${d.restaurant_name}` : ''}
${appLink(`/dish/${id}`)}`} />
    </Screen>
  );
}
const styles = StyleSheet.create({
  hero: { height: 280, overflow: 'hidden' },
  ph: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md },
  body: { padding: spacing.lg, gap: spacing.xl, marginTop: -radii.xl, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md },
});
