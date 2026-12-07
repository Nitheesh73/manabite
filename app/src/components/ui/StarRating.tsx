import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';
import { clampHalf, starFill, valueFromTap } from '@/lib/ratings';
import { useAppTheme } from '@/theme/ThemeProvider';
import { motion } from '@/theme/tokens';
import { Text } from './Text';

interface Props {
  value: number | null;
  onChange?: (v: number) => void;
  size?: number;
  label?: string;
  testID?: string;
}

const icon = { full: 'star', half: 'star-half', empty: 'star-outline' } as const;

/** Half-star rating. Read-only when no onChange. Exposed to screen readers as an adjustable control. */
export function StarRating({ value, onChange, size = 28, label = 'Rating', testID }: Props) {
  const { colors, reduceMotion } = useAppTheme();
  const bounce = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: bounce.value }] }));
  useEffect(() => {
    if (value === 5 && onChange && !reduceMotion) bounce.value = withSequence(withSpring(1.18, motion.bouncy), withSpring(1, motion.spring));
  }, [value, onChange, reduceMotion, bounce]);

  const set = (v: number) => {
    const next = clampHalf(v);
    if (next !== value) void Haptics.selectionAsync();
    onChange?.(next);
  };
  const readable = value ? `${value} out of 5 stars` : 'Not rated';
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole={onChange ? 'adjustable' : 'image'}
      accessibilityLabel={label}
      accessibilityValue={{ text: readable }}
      accessibilityActions={onChange ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
      onAccessibilityAction={(e) => set((value ?? 0) + (e.nativeEvent.actionName === 'increment' ? 0.5 : -0.5))}
      style={styles.row}
    >
      <Animated.View style={[styles.row, anim]}>
        {[0, 1, 2, 3, 4].map((i) => {
          const fill = starFill(i, value);
          const star = <Ionicons name={icon[fill]} size={size} color={fill === 'empty' ? colors.textMuted : colors.star} />;
          if (!onChange) return <View key={i}>{star}</View>;
          return (
            <Pressable key={i} testID={testID ? `${testID}-${i}` : undefined} importantForAccessibility="no-hide-descendants"
              onPress={(e) => set(valueFromTap(i, e.nativeEvent.locationX / size))} hitSlop={4} style={{ padding: 2 }}>
              {star}
            </Pressable>
          );
        })}
      </Animated.View>
      {onChange && value === 5 ? <Text accessibilityElementsHidden importantForAccessibility="no">😊</Text> : null}
    </View>
  );
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 2 } });
