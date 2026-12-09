import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Enter } from './Enter';
import { useAppTheme } from '@/theme/ThemeProvider';

/** Staggered "rise into place" entrance for the first few items of a list.
 *  Items past `max` (and everything under reduced motion) render plainly, so scrolling never pays for it. */
export function Rise({ index, children, max = 8, style }: { index: number; children: ReactNode; max?: number; style?: StyleProp<ViewStyle> }) {
  const { reduceMotion } = useAppTheme();
  if (reduceMotion || index >= max) return style ? <View style={style}>{children}</View> : <>{children}</>;
  return <Enter from="down" delay={index * 55} duration={380} spring style={style}>{children}</Enter>;
}
