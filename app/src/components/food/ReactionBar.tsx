import { ScrollView, StyleSheet } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { ScalePressable } from '../ui/Pressable';
import { Text } from '../ui/Text';
import { FOOD_REACTIONS, useReactions, useToggleReaction } from '@/features/reviews/hooks';
import type { Enums } from '@/lib/supabase';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

/** Food reactions shown alongside (never instead of) numeric ratings. */
export function ReactionBar({ targetType, targetId, include }: { targetType: Enums<'reaction_target'>; targetId: string; include?: Enums<'food_reaction'>[] }) {
  const { colors, accent, reduceMotion } = useAppTheme();
  const q = useReactions(targetType, targetId);
  const toggle = useToggleReaction(targetType, targetId);
  const list = include ? [{ kind: 'helpful' as const, emoji: '👍', label: 'Helpful' }, ...FOOD_REACTIONS].filter((r) => include.includes(r.kind)) : FOOD_REACTIONS;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
      {list.map((r) => {
        const count = q.data?.counts.get(r.kind) ?? 0;
        const mine = q.data?.mine.has(r.kind) ?? false;
        return (
          <ScalePressable key={r.kind} haptic="selection" scaleTo={0.9}
            accessibilityRole="togglebutton" accessibilityState={{ selected: mine }}
            accessibilityLabel={`${r.label}${count ? `, ${count}` : ''}`}
            onPress={() => toggle.mutate({ kind: r.kind, on: !mine })}
            style={[styles.pill, { borderColor: mine ? accent : colors.border, backgroundColor: mine ? colors.surfaceAlt : 'transparent' }]}>
            <Text>{r.emoji}</Text>
            {count ? <Animated.View key={count} entering={reduceMotion ? undefined : ZoomIn.duration(180)}><Text variant="caption">{count}</Text></Animated.View> : null}
          </ScalePressable>
        );
      })}
    </ScrollView>
  );
}
const styles = StyleSheet.create({ pill: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, minWidth: 44, justifyContent: 'center', paddingHorizontal: spacing.sm, borderRadius: radii.pill, borderWidth: 1 } });
