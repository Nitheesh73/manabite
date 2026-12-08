import type { ReactNode } from 'react';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useAppTheme } from '@/theme/ThemeProvider';

/** Staggered "rise into place" entrance for the first few items of a list.
 *  Items past `max` (and everything under reduced motion) render plainly, so scrolling never pays for it. */
export function Rise({ index, children, max = 8 }: { index: number; children: ReactNode; max?: number }) {
  const { reduceMotion } = useAppTheme();
  if (reduceMotion || index >= max) return <>{children}</>;
  return <Animated.View entering={FadeInDown.delay(index * 55).duration(380).springify().damping(16)}>{children}</Animated.View>;
}
