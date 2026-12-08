import { useWindowDimensions } from 'react-native';

/**
 * Screen-size classes, after Material's window size classes:
 *  compact  < 600   phones (portrait), Duo/fold folded
 *  medium   < 1024  phone landscape, fold open, Duo spanned, tablet portrait, small laptop windows
 *  expanded >= 1024 tablet landscape, laptops, desktops
 */
export type SizeClass = 'compact' | 'medium' | 'expanded';

export function sizeClassFor(width: number): SizeClass {
  return width < 600 ? 'compact' : width < 1024 ? 'medium' : 'expanded';
}

/** How many cards fit side by side in a content area this wide (cards stay at least ~320 px). */
export function columnsFor(contentWidth: number, max = 3): number {
  return Math.max(1, Math.min(max, Math.floor(contentWidth / 320)));
}

/** Readable width for forms and detail pages, and the wider width for browsing screens. */
export const READABLE_MAX = 720;
export const WIDE_MAX = 1200;

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const size = sizeClassFor(width);
  return {
    width, height, size,
    compact: size === 'compact',
    /** Navigation moves to a side rail from medium up. */
    rail: size !== 'compact',
    landscape: width > height,
  };
}
