import { useEffect, useState, type ReactNode } from 'react';
import { Animated as RNAnimated, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';

type From = 'down' | 'up' | 'fade';

/**
 * Entrance animation that plays once. On phones this is Reanimated's layout animation. On the web,
 * Reanimated uses CSS keyframes, and browsers restart those whenever a hidden screen is shown again,
 * so every list "re-entered" after pressing Back. There we drive the same motion once from JS instead.
 */
export function Enter({ from = 'down', delay = 0, duration = 350, spring = false, style, children }: {
  from?: From; delay?: number; duration?: number; spring?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  if (Platform.OS !== 'web') {
    const anim = from === 'fade' ? FadeIn.delay(delay).duration(duration)
      : spring ? (from === 'down' ? FadeInDown : FadeInUp).delay(delay).duration(duration).springify().damping(16)
        : (from === 'down' ? FadeInDown : FadeInUp).delay(delay).duration(duration);
    return <Animated.View style={style} entering={anim}>{children}</Animated.View>;
  }
  return <WebEnter from={from} delay={delay} duration={duration} style={style}>{children}</WebEnter>;
}

function WebEnter({ from, delay, duration, style, children }: { from: From; delay: number; duration: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [v] = useState(() => new RNAnimated.Value(0));
  useEffect(() => {
    const a = RNAnimated.timing(v, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [v, delay, duration]);
  const shift = from === 'down' ? 14 : from === 'up' ? -14 : 0;
  return (
    <RNAnimated.View style={[style, { opacity: v, transform: shift ? [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [shift, 0] }) }] : [] }]}>
      {children}
    </RNAnimated.View>
  );
}
