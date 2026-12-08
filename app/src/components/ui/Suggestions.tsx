import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { spacing } from '@/theme/tokens';
import { Chip } from './Chip';

/** Tap-to-fill suggestion chips shown under a text box while typing. */
export function Suggestions({ items, onPick, emoji = '🔍' }: { items: string[]; onPick: (v: string) => void; emoji?: string }) {
  if (!items.length) return null;
  return (
    <Animated.View entering={FadeIn.duration(150)} accessibilityLabel="Suggestions">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {items.map((s) => <Chip key={s} label={s} emoji={emoji} onPress={() => onPick(s)} />)}
      </View>
    </Animated.View>
  );
}
