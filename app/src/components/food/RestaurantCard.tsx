import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { ScalePressable } from '../ui/Pressable';
import { RatingBadge } from '../ui/RatingBadge';
import { Text } from '../ui/Text';
import { useMemberLabel } from '@/features/groups/hooks';
import { useSignedUrl } from '@/features/media/useSignedUrl';
import type { RestaurantCard as Card } from '@/features/restaurants/hooks';
import { useAppTheme } from '@/theme/ThemeProvider';
import { elevation, radii, spacing } from '@/theme/tokens';

export const priceLabel = (p: number | null | undefined) => (p ? '$'.repeat(p) : null);

export function RestaurantCard({ item, variant = 'row', distance }: { item: Card; variant?: 'row' | 'tile'; distance?: string | null }) {
  const router = useRouter();
  const { colors, scheme } = useAppTheme();
  const cover = useSignedUrl('media', item.cover_path);
  const place = [item.city_name, item.region_code].filter(Boolean).join(', ');
  const title = item.branch_name ? `${item.name} · ${item.branch_name}` : item.name ?? '';
  const adder = useMemberLabel(item.added_by);
  const meta = [priceLabel(item.price_level), item.neighborhood, distance, adder ? `Added by ${adder}` : null].filter(Boolean).join(' · ');
  const open = () => router.push({ pathname: '/restaurant/[id]', params: { id: item.id! } });
  const a11y = `${title}, ${place}${item.review_count ? `, rated ${Number(item.avg_overall).toFixed(1)} from ${item.review_count} ratings` : ', not rated yet'}`;

  const img = cover ? <Image source={{ uri: cover }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
    : <View style={[StyleSheet.absoluteFill, styles.placeholder, { backgroundColor: colors.surfaceAlt }]}><Text style={{ fontSize: variant === 'tile' ? 40 : 26 }}>🍽️</Text></View>;

  if (variant === 'tile') {
    return (
      <ScalePressable onPress={open} accessibilityLabel={a11y} style={[styles.tile, { backgroundColor: colors.elevated }, scheme === 'light' && elevation.card]}>
        <View style={styles.tileImg}>{img}</View>
        <View style={{ padding: spacing.md, gap: 4 }}>
          <Text variant="bodyStrong" numberOfLines={1}>{title}</Text>
          <Text variant="caption" color="muted" numberOfLines={1}>{place}</Text>
          <RatingBadge avg={item.avg_overall} count={item.review_count} kind="restaurant" compact />
        </View>
      </ScalePressable>
    );
  }
  return (
    <ScalePressable onPress={open} accessibilityLabel={a11y} scaleTo={0.985} style={[styles.row, { backgroundColor: colors.elevated, borderColor: colors.border }]}>
      <View style={styles.thumb}>{img}</View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{title}</Text>
        <Text variant="caption" color="muted" numberOfLines={1}>{[place, meta].filter(Boolean).join(' · ')}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
          <RatingBadge avg={item.avg_overall} count={item.review_count} kind="restaurant" compact />
          {item.dish_count ? <Text variant="caption" color="muted">{item.dish_count} {item.dish_count === 1 ? 'dish' : 'dishes'}</Text> : null}
        </View>
      </View>
    </ScalePressable>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, padding: spacing.sm, borderRadius: radii.lg, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center' },
  thumb: { width: 68, height: 68, borderRadius: radii.md, overflow: 'hidden' },
  tile: { width: 220, borderRadius: radii.lg, overflow: 'hidden' },
  tileImg: { height: 130, overflow: 'hidden' },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
});
