import { useEffect } from 'react';
import { type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii } from '@/theme/tokens';

export function Skeleton({ width = '100%', height = 16, radius = radii.sm, style }: { width?: DimensionValue; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { colors, reduceMotion } = useAppTheme();
  const o = useSharedValue(0.6);
  useEffect(() => {
    if (!reduceMotion) o.value = withRepeat(withTiming(1, { duration: 800 }), -1, true);
  }, [reduceMotion, o]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[{ width, height, borderRadius: radius, backgroundColor: colors.skeleton }, anim, style]} />;
}
