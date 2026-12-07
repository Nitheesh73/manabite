import { View } from 'react-native';
import Animated, { useAnimatedStyle, withSequence, withSpring } from 'react-native-reanimated';
import { ScalePressable } from '../ui/Pressable';
import { Text } from '../ui/Text';
import { useAppTheme } from '@/theme/ThemeProvider';
import { motion, spacing, touchTarget } from '@/theme/tokens';

const LABELS = ['Not spicy', 'Mild', 'Medium', 'Spicy', 'Very spicy', 'Guntur level'];

function Chili({ active, level }: { active: boolean; level: number }) {
  const { reduceMotion } = useAppTheme();
  const style = useAnimatedStyle(() => ({
    opacity: active ? 1 : 0.25,
    transform: [{ rotate: active && !reduceMotion ? withSequence(withSpring(`${-12 + level * 2}deg`, motion.bouncy), withSpring('0deg', motion.spring)) : '0deg' }],
  }), [active, level, reduceMotion]);
  return <Animated.Text style={[{ fontSize: 26 }, style]}>🌶️</Animated.Text>;
}

/** 0–5 spice level with a playful chili wiggle; accessible as an adjustable control. */
export function SpicePicker({ value, onChange, label = 'Spice level' }: { value: number | null; onChange: (v: number) => void; label?: string }) {
  const v = value ?? 0;
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="caption" color="muted">{label}: {LABELS[v]}</Text>
      <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: LABELS[v] }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.max(0, Math.min(5, v + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}
        style={{ flexDirection: 'row' }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <ScalePressable key={i} haptic="selection" importantForAccessibility="no-hide-descendants" onPress={() => onChange(v === i ? 0 : i)}
            style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
            <Chili active={i <= v} level={i} />
          </ScalePressable>
        ))}
      </View>
    </View>
  );
}
