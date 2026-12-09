import * as Haptics from 'expo-haptics';
import { useEffect, useId } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { BittuDefs, BittuParts } from '@/components/brand/Bittu';
import { BITTU_EYES, BITTU_PARTS } from '@/components/brand/bittuArt';
import { toast } from '@/components/ui/Dialog';
import { cinemaLine } from '@/lib/cinemaLines';
import { useAppTheme } from '@/theme/ThemeProvider';

const BODY = BITTU_PARTS.filter((p) => p !== 'eyes' && p !== 'steam');
const EYE_ORIGIN = `50% ${(BITTU_EYES.cy / 256) * 100}%`;

/** Bittu, ManaBite's mascot: a glossy biryani bowl with big shiny eyes. Original artwork.
 *  Bobs and blinks gently unless reduced motion is on; tap (when tappable) for a hop and a cinema line. */
export function Mascot({ size = 56, tappable = false, steam = false }: { size?: number; tappable?: boolean; steam?: boolean }) {
  const { reduceMotion } = useAppTheme();
  const prefix = `m${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const y = useSharedValue(0);
  const blink = useSharedValue(1);
  const hop = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    const ease = Easing.inOut(Easing.quad);
    y.set(withRepeat(withSequence(withTiming(-size * 0.05, { duration: 1000, easing: ease }), withTiming(0, { duration: 1000, easing: ease })), -1));
    blink.set(withRepeat(withSequence(withDelay(3200, withTiming(0.08, { duration: 90 })), withTiming(1, { duration: 130 })), -1));
  }, [reduceMotion, y, blink, size]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() + hop.get() }, { scale: 1 + Math.abs(hop.get()) / 120 }] }));
  const eyes = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.get() }] }));
  const poke = () => {
    void Haptics.selectionAsync().catch(() => undefined);
    if (!reduceMotion) hop.set(withSequence(withTiming(-size * 0.25, { duration: 150 }), withTiming(0, { duration: 260, easing: Easing.bounce })));
    toast(`Bittu: ${cinemaLine('greeting')}`, 'info');
  };
  return (
    <Pressable disabled={!tappable} onPress={poke} accessibilityRole={tappable ? 'button' : undefined} accessibilityLabel={tappable ? 'Bittu, the ManaBite mascot. Tap to say hi' : undefined} accessible={tappable}>
      <Animated.View style={[{ width: size, height: size }, style]} accessible={false} importantForAccessibility={tappable ? 'auto' : 'no-hide-descendants'}>
        <Svg width={size} height={size} viewBox="0 0 256 256">
          <BittuDefs prefix={prefix} />
          <BittuParts parts={steam ? ['steam', ...BODY] : BODY} prefix={prefix} />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: EYE_ORIGIN }, eyes]}>
          <Svg width={size} height={size} viewBox="0 0 256 256">
            <BittuDefs prefix={`${prefix}e`} />
            <BittuParts parts={['eyes']} prefix={`${prefix}e`} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}
