import { useEffect, useState, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';

type From = 'down' | 'up' | 'fade';

/**
 * Entrance animation that plays once. On phones this is Reanimated's layout animation. On the web,
 * Reanimated uses CSS keyframes, and browsers restart those whenever a hidden screen is shown again,
 * so every list "re-entered" after pressing Back. There we use a one-time CSS transition instead.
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
  // A CSS transition, not keyframes: it runs once on the compositor and does not restart when the screen is shown again.
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), 16);
    return () => clearTimeout(t);
  }, []);
  const shift = from === 'down' ? 14 : from === 'up' ? -14 : 0;
  const motion = {
    opacity: shown ? 1 : 0,
    transform: [{ translateY: shown ? 0 : shift }],
    transitionProperty: 'opacity, transform',
    transitionDuration: `${duration}ms`,
    transitionDelay: `${delay}ms`,
    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
  } as unknown as ViewStyle;
  return <View style={[style, motion]}>{children}</View>;
}
