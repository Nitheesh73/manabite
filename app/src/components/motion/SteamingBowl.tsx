import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse, Path } from 'react-native-svg';
import { useAppTheme } from '@/theme/ThemeProvider';
import { palette } from '@/theme/tokens';

function Wisp({ delay, x }: { delay: number; x: number }) {
  const { colors, reduceMotion } = useAppTheme();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion) t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1));
  }, [delay, reduceMotion, t]);
  const style = useAnimatedStyle(() => ({ opacity: reduceMotion ? 0.5 : 0.8 * (1 - t.value), transform: [{ translateY: -18 * t.value }] }));
  return (
    <Animated.View style={[styles.wisp, { left: x }, style]}>
      <Svg width={10} height={26} viewBox="0 0 10 26"><Path d="M5 25 C0 19 10 14 5 8 C2 4 6 1 5 0" stroke={colors.textMuted} strokeWidth={2} fill="none" strokeLinecap="round" /></Svg>
    </Animated.View>
  );
}

/** Original steaming biryani-bowl loader (vector, no external assets). Static when reduced motion is on. */
export function SteamingBowl({ size = 96 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Wisp delay={0} x={size * 0.32} />
      <Wisp delay={500} x={size * 0.48} />
      <Wisp delay={1000} x={size * 0.62} />
      <Svg width={size} height={size} viewBox="0 0 96 96" style={StyleSheet.absoluteFill}>
        <Ellipse cx={48} cy={50} rx={34} ry={9} fill={palette.turmeric[300]} />
        <Ellipse cx={40} cy={47} rx={4} ry={2} fill={palette.chili[500]} />
        <Ellipse cx={56} cy={49} rx={3} ry={1.6} fill={palette.curry[500]} />
        <Path d="M12 50 C14 74 30 84 48 84 C66 84 82 74 84 50 Z" fill={palette.chili[600]} />
        <Path d="M18 60 C30 64 66 64 78 60" stroke={palette.turmeric[300]} strokeWidth={3} fill="none" />
      </Svg>
    </View>
  );
}
const styles = StyleSheet.create({ wisp: { position: 'absolute', top: 6 } });
