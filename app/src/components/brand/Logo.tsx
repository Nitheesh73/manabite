import Svg, { Circle, Path } from 'react-native-svg';
import { palette } from '@/theme/tokens';

/** ManaBite mark: a turmeric plate with a bite taken out, a chili-red bowl and a
 *  curry-leaf swirl of steam. Original artwork (vector, no licensed assets). */
export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="ManaBite logo">
      <Path d="M50 4a46 46 0 1 0 41.6 26.3a10 10 0 0 1 -13.4 -12.9A45.8 45.8 0 0 0 50 4Z" fill={palette.turmeric[500]} />
      <Circle cx={84} cy={17} r={4} fill={palette.turmeric[500]} />
      <Path d="M22 52h56c0 16-12.5 28-28 28S22 68 22 52Z" fill={palette.chili[600]} />
      <Path d="M27 61c14 4 32 4 46 0" stroke={palette.ivory[100]} strokeWidth={3} strokeLinecap="round" fill="none" />
      <Path d="M44 46c-6-7 6-11 0-19M56 46c8-6-2-12 6-20" stroke={palette.curry[600]} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Path d="M62 26c4-3 9-2 11 1c-4 3-9 2-11-1Z" fill={palette.curry[500]} />
    </Svg>
  );
}
