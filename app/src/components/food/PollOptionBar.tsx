import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ScalePressable } from '../ui/Pressable';
import { Text } from '../ui/Text';
import { useAppTheme } from '@/theme/ThemeProvider';
import { motion, radii, spacing } from '@/theme/tokens';

/** One poll option: tappable row with an animated percentage fill. */
export function PollOptionBar({ label, pct, count, mine, leading, disabled, onPress, compact, trailing }: {
  label: string; pct: number; count: number; mine: boolean; leading: boolean; disabled?: boolean;
  onPress?: () => void; compact?: boolean; trailing?: React.ReactNode;
}) {
  const { colors, accent, reduceMotion } = useAppTheme();
  const width = useSharedValue(reduceMotion ? pct : 0);
  useEffect(() => {
    width.set(reduceMotion ? pct : withTiming(pct, { duration: motion.slow }));
  }, [pct, reduceMotion, width]);
  const fill = useAnimatedStyle(() => ({ width: `${width.value}%` }));
  return (
    <ScalePressable onPress={onPress} disabled={disabled} haptic="selection" scaleTo={0.99}
      accessibilityRole={disabled ? 'text' : 'button'} accessibilityState={{ selected: mine, disabled }}
      accessibilityLabel={`${label}, ${count} ${count === 1 ? 'vote' : 'votes'}, ${pct} percent${mine ? ', your vote' : ''}${leading ? ', leading' : ''}`}
      style={[styles.row, compact && styles.compact, { borderColor: mine ? accent : colors.border, backgroundColor: colors.surface }]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.fill, fill, { backgroundColor: mine ? accent : colors.surfaceAlt, opacity: mine ? 0.22 : 1 }]} />
      <Ionicons name={mine ? 'checkmark-circle' : 'ellipse-outline'} size={compact ? 18 : 22} color={mine ? accent : colors.textMuted} />
      <Text variant={compact ? 'body' : 'bodyStrong'} style={{ flex: 1 }} numberOfLines={2}>{leading ? '🏆 ' : ''}{label}</Text>
      {trailing}
      <Text variant="caption" color="muted">{count}</Text>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52, paddingHorizontal: spacing.md, borderRadius: radii.md, borderWidth: 1.5, overflow: 'hidden' },
  compact: { minHeight: 44, borderWidth: 1 },
  fill: { right: undefined, borderRadius: 0 },
});
