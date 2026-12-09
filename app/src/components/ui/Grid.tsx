import { Children, isValidElement, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { columnsFor } from '@/lib/responsive';
import { spacing } from '@/theme/tokens';

/** Lays children out in as many columns as fit (one on phones, two or three on folds, tablets and laptops). */
export function Grid({ children, gap = spacing.md, max = 3 }: { children: ReactNode; gap?: number; max?: number }) {
  const [width, setWidth] = useState(0);
  const cols = width ? columnsFor(width, max) : 1;
  const items = Children.toArray(children);
  const itemWidth = cols === 1 ? '100%' : Math.floor((width - 2 - gap * (cols - 1)) / cols);
  return (
    <View onLayout={(e) => { const v = e.nativeEvent.layout.width; if (v > 0) setWidth(v); }} style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
      {items.map((child, i) => <View key={isValidElement(child) && child.key != null ? child.key : i} style={{ width: itemWidth }}>{child}</View>)}
    </View>
  );
}
