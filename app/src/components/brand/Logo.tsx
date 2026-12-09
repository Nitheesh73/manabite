import { Mascot } from '@/components/home/Mascot';
import { Bittu } from './Bittu';

/** ManaBite mark: Bittu, the glossy biryani-bowl mascot (original vector art).
 *  Animated (bob and blink) by default; pass animated={false} for still contexts such as share cards. */
export function Logo({ size = 64, animated = true }: { size?: number; animated?: boolean }) {
  return animated ? <Mascot size={size} /> : <Bittu size={size} />;
}
