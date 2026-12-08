import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { ScalePressable } from '../ui/Pressable';
import { RatingBadge } from '../ui/RatingBadge';
import { Text } from '../ui/Text';
import { useMemberLabel } from '@/features/groups/hooks';
import { useSignedUrl } from '@/features/media/useSignedUrl';
import type { DishCard } from '@/features/restaurants/hooks';
import { formatMoney } from '@/lib/format';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

export function DishTile({ dish, showRestaurant = true, layout = 'row' }: { dish: DishCard; showRestaurant?: boolean; layout?: 'row' | 'tile' }) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const photo = useSignedUrl('media', dish.photo_path);
  const adder = useMemberLabel(dish.added_by);
  const recBy = useMemberLabel(dish.recommended_by);
  const price = dish.price_cents != null ? formatMoney(dish.price_cents, dish.currency ?? 'USD') : null;
  const badges = [dish.is_must_try ? '⭐ Must try' : null, dish.reminds_of_home ? '🏡 Taste of home' : null, dish.spice_level ? '🌶️'.repeat(Math.min(dish.spice_level, 5)) : null].filter(Boolean);
  const open = () => router.push({ pathname: '/dish/[id]', params: { id: dish.id! } });
  const a11y = `${dish.name}${showRestaurant ? ` at ${dish.restaurant_name}` : ''}${dish.review_count ? `, dish rating ${Number(dish.avg_taste).toFixed(1)} from ${dish.review_count}` : ''}`;
  const img = photo ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
    : <View style={[StyleSheet.absoluteFill, styles.ph, { backgroundColor: colors.surfaceAlt }]}><Text style={{ fontSize: 28 }}>🍛</Text></View>;
  if (layout === 'tile') {
    return (
      <ScalePressable onPress={open} accessibilityLabel={a11y} style={[styles.tile, { backgroundColor: colors.elevated, borderColor: colors.border }]}>
        <View style={styles.tileImg}>{img}</View>
        <View style={{ padding: spacing.sm, gap: 2 }}>
          <Text variant="bodyStrong" numberOfLines={1}>{dish.name}</Text>
          {showRestaurant ? <Text variant="caption" color="muted" numberOfLines={1}>{dish.restaurant_name} · {dish.city_name}</Text> : null}
          <RatingBadge avg={dish.avg_taste} count={dish.review_count} kind="dish" compact />
          {badges.length ? <Text variant="micro" color="muted" numberOfLines={1}>{badges.join('  ')}</Text> : null}
          {recBy ? <Text variant="micro" color="muted" numberOfLines={1}>Recommended by {recBy}</Text> : null}
        </View>
      </ScalePressable>
    );
  }
  return (
    <ScalePressable onPress={open} accessibilityLabel={a11y} scaleTo={0.985} style={[styles.row, { backgroundColor: colors.elevated, borderColor: colors.border }]}>
      <View style={styles.thumb}>{img}</View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="bodyStrong" numberOfLines={1}>{dish.name}</Text>
        {showRestaurant ? <Text variant="caption" color="muted" numberOfLines={1}>{dish.restaurant_name} · {dish.city_name}</Text> : null}
        <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', flexWrap: 'wrap' }}>
          <RatingBadge avg={dish.avg_taste} count={dish.review_count} kind="dish" compact />
          {price ? <Text variant="caption" color="muted">{price}</Text> : null}
          {recBy ? <Text variant="micro" color="muted" numberOfLines={1}>Recommended by {recBy}</Text> : adder ? <Text variant="micro" color="muted" numberOfLines={1}>Added by {adder}</Text> : null}
          {badges.map((b) => <Text key={b} variant="caption" color="muted">{b}</Text>)}
        </View>
        {dish.recommended_mods ? <Text variant="caption" numberOfLines={1}>💡 {dish.recommended_mods}</Text> : null}
      </View>
    </ScalePressable>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, padding: spacing.sm, borderRadius: radii.lg, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center' },
  thumb: { width: 60, height: 60, borderRadius: radii.md, overflow: 'hidden' },
  tile: { width: 170, borderRadius: radii.lg, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  tileImg: { height: 110, overflow: 'hidden' },
  ph: { alignItems: 'center', justifyContent: 'center' },
});
