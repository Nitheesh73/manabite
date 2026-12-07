import { useEffect, useMemo } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Text } from '../ui/Text';
import { useAppTheme } from '@/theme/ThemeProvider';

const BITS = ['🍛', '🌶️', '🎉', '⭐', '🫓', '☕', '🍗', '✨'];

function Bit({ i }: { i: number }) {
  const { width, height } = Dimensions.get('window');
  const t = useSharedValue(0);
  // Deterministic pseudo-random spread (render must stay pure).
  const x = useMemo(() => (((i * 137.508) % 100) / 100) * width, [i, width]);
  const drift = useMemo(() => ((((i * 73) % 21) - 10) / 10) * 60, [i]);
  useEffect(() => {
    t.value = withDelay(i * 40, withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic) }));
  }, [i, t]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.value * 0.8,
    transform: [{ translateX: x + drift * t.value }, { translateY: -40 + t.value * height * 0.7 }, { rotate: `${t.value * 360}deg` }],
  }));
  return <Animated.Text style={[styles.bit, style]}>{BITS[i % BITS.length]}</Animated.Text>;
}

/** Small, non-blocking celebration. Reduced motion shows only the message. */
export function Confetti({ message }: { message?: string }) {
  const { reduceMotion, colors } = useAppTheme();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityLiveRegion="polite">
      {!reduceMotion && Array.from({ length: 22 }, (_, i) => <Bit key={i} i={i} />)}
      {message ? (
        <Animated.View entering={FadeIn} style={[styles.msg, { backgroundColor: colors.elevated }]}>
          <Text variant="heading" center>{message}</Text>
        </Animated.View>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  bit: { position: 'absolute', top: 0, left: 0, fontSize: 26 },
  msg: { position: 'absolute', alignSelf: 'center', top: '40%', paddingHorizontal: 24, paddingVertical: 16, borderRadius: 20 },
});
