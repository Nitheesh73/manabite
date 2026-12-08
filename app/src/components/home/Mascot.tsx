import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable } from 'react-native';
import { toast } from '@/components/ui/Dialog';
import { cinemaLine } from '@/lib/cinemaLines';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';
import { useAppTheme } from '@/theme/ThemeProvider';

/** Bittu, ManaBite's mascot. Original friendly biryani-bowl mascot (drawn here, no third-party art). Bobs gently unless reduced motion is on. */
export function Mascot({ size = 56, tappable = false }: { size?: number; tappable?: boolean }) {
  const { reduceMotion, accent } = useAppTheme();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    y.value = withRepeat(withSequence(withTiming(-4, { duration: 900, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) })), -1);
  }, [reduceMotion, y]);
  const hop = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value + hop.value }, { scale: 1 + Math.abs(hop.value) / 80 }] }));
  const poke = () => {
    void Haptics.selectionAsync().catch(() => undefined);
    if (!reduceMotion) hop.value = withSequence(withTiming(-18, { duration: 150 }), withTiming(0, { duration: 260, easing: Easing.bounce }));
    toast(`Bittu: ${cinemaLine('greeting')}`, 'info');
  };
  return (
    <Pressable disabled={!tappable} onPress={poke} accessibilityRole={tappable ? 'button' : undefined} accessibilityLabel={tappable ? 'Bittu, the ManaBite mascot. Tap to say hi' : undefined} accessible={tappable}>
    <Animated.View style={style} accessible={false} importantForAccessibility={tappable ? 'auto' : 'no-hide-descendants'}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Path d="M12 30h40c0 13-9 22-20 22S12 43 12 30z" fill={accent} />
        <Ellipse cx="32" cy="30" rx="21" ry="7" fill="#F6C453" />
        <Circle cx="24" cy="27" r="3" fill="#78B77B" />
        <Circle cx="38" cy="26" r="2.5" fill="#E94F37" />
        <Circle cx="31" cy="29" r="2" fill="#FFF8F0" />
        <Circle cx="25" cy="40" r="2.2" fill="#202020" />
        <Circle cx="39" cy="40" r="2.2" fill="#202020" />
        <Path d="M28 45q4 3 8 0" stroke="#202020" strokeWidth="2" strokeLinecap="round" fill="none" />
        <Path d="M24 16q-3-4 0-8M32 14q-3-4 0-8M40 16q-3-4 0-8" stroke="#B0ABA5" strokeWidth="2" strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
    </Pressable>
  );
}
