import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { formatAverage } from '@/lib/ratings';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';
import { Text } from './Text';

/** Average + count, always shown together so a single rating never looks authoritative.
 *  `kind` labels whether it is the group average, the restaurant's, or a dish's. */
export function RatingBadge({ avg, count, kind = 'group', compact }: { avg: number | string | null | undefined; count: number | null | undefined; kind?: 'group' | 'dish' | 'restaurant' | 'you'; compact?: boolean }) {
  const { colors } = useAppTheme();
  const { t } = useTranslation();
  const a = formatAverage(avg);
  const n = count ?? 0;
  const who = kind === 'you' ? 'Your rating' : kind === 'dish' ? 'Dish rating' : kind === 'restaurant' ? 'Restaurant rating' : 'Group average';
  if (!a || n === 0) {
    return <Text variant="caption" color="muted" accessibilityLabel={`${who}: no ratings yet`}>{t('common.noRatings')}</Text>;
  }
  return (
    <View style={[styles.row, { backgroundColor: colors.surfaceAlt }]} accessible
      accessibilityLabel={`${who}: ${a} out of 5 from ${n} ${n === 1 ? 'rating' : 'ratings'}`}>
      <Ionicons name={kind === 'dish' ? 'restaurant' : 'star'} size={13} color={colors.star} />
      <Text variant="caption" style={{ fontVariant: ['tabular-nums'] }}>{a}</Text>
      {!compact ? <Text variant="caption" color="muted">· {t('common.ratings', { count: n })}</Text> : <Text variant="caption" color="muted">({n})</Text>}
    </View>
  );
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radii.pill, alignSelf: 'flex-start' } });
