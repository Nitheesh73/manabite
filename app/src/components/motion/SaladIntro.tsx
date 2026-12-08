import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Text } from '../ui/Text';
import { useAppTheme } from '@/theme/ThemeProvider';
import { palette } from '@/theme/tokens';

/** Launch intro: a salad gets tossed together in a chili-red ManaBite bowl.
 *  Original vector artwork, ~2.4 s, tap to skip. Not shown at all with reduced motion. */

const W = 280;
const H = 240;
const RIM_Y = 120; // centre of the bowl opening
const DROP_AT = 280; // ms: ingredients start falling
const TOSS_AT = 1350;
const OUT_AT = 2250;

type Bit = { x: number; y: number; delay: number; from: number; to: number; hop: number; art: ReactNode };

const leaf = (c: string, vein: string) => (
  <Svg width={46} height={34} viewBox="0 0 46 34">
    <Path d="M2 18 C8 2 30 -2 44 10 C38 28 16 36 2 18 Z" fill={c} />
    <Path d="M6 18 C18 14 30 12 40 11" stroke={vein} strokeWidth={2} fill="none" strokeLinecap="round" />
  </Svg>
);
const tomato = (
  <Svg width={34} height={26} viewBox="0 0 34 26">
    <Path d="M2 4 L32 4 C30 18 22 24 17 24 C12 24 4 18 2 4 Z" fill={palette.chili[500]} />
    <Path d="M6 7 C12 16 22 16 28 7" stroke={palette.chili[300]} strokeWidth={2} fill="none" />
    <Circle cx={12} cy={10} r={1.6} fill={palette.turmeric[100]} /><Circle cx={17} cy={12} r={1.6} fill={palette.turmeric[100]} /><Circle cx={22} cy={10} r={1.6} fill={palette.turmeric[100]} />
  </Svg>
);
const cucumber = (
  <Svg width={30} height={30} viewBox="0 0 30 30">
    <Circle cx={15} cy={15} r={14} fill={palette.curry[600]} />
    <Circle cx={15} cy={15} r={11} fill={palette.curry[100]} />
    <Circle cx={15} cy={15} r={5} fill={palette.curry[300]} />
  </Svg>
);
const carrot = (
  <Svg width={40} height={12} viewBox="0 0 40 12"><Rect x={1} y={2} width={38} height={8} rx={4} fill="#EE7A1E" /><Path d="M8 4 L8 8 M18 4 L18 8 M28 4 L28 8" stroke="#F6A55A" strokeWidth={1.5} /></Svg>
);
const onion = (
  <Svg width={30} height={30} viewBox="0 0 30 30"><Circle cx={15} cy={15} r={12} stroke="#8E3B7A" strokeWidth={4} fill="none" /><Circle cx={15} cy={15} r={6} stroke="#C47AB4" strokeWidth={2} fill="none" /></Svg>
);
const feta = (
  <Svg width={20} height={20} viewBox="0 0 20 20"><Rect x={2} y={2} width={16} height={16} rx={3} fill={palette.ivory[50]} stroke={palette.ivory[300]} strokeWidth={1.5} /></Svg>
);
const olive = (
  <Svg width={18} height={14} viewBox="0 0 18 14"><Ellipse cx={9} cy={7} rx={8} ry={6} fill="#3B2A2A" /><Ellipse cx={9} cy={7} rx={3} ry={2} fill={palette.chili[300]} /></Svg>
);

const BITS: Bit[] = [
  { x: 52, y: RIM_Y - 26, delay: 0, from: -40, to: -14, hop: 1, art: leaf(palette.curry[500], palette.curry[300]) },
  { x: 176, y: RIM_Y - 28, delay: 70, from: 50, to: 18, hop: 0.8, art: leaf(palette.curry[300], palette.curry[100]) },
  { x: 112, y: RIM_Y - 36, delay: 140, from: -20, to: 6, hop: 1.2, art: leaf(palette.curry[600], palette.curry[300]) },
  { x: 86, y: RIM_Y - 16, delay: 230, from: 90, to: 10, hop: 0.9, art: tomato },
  { x: 160, y: RIM_Y - 12, delay: 300, from: -70, to: -18, hop: 1.1, art: cucumber },
  { x: 128, y: RIM_Y - 18, delay: 370, from: 120, to: 32, hop: 1.3, art: carrot },
  { x: 62, y: RIM_Y - 8, delay: 440, from: -90, to: 0, hop: 0.7, art: onion },
  { x: 196, y: RIM_Y - 10, delay: 500, from: 40, to: -24, hop: 1, art: tomato },
  { x: 110, y: RIM_Y - 6, delay: 560, from: 0, to: 14, hop: 1.4, art: feta },
  { x: 146, y: RIM_Y - 30, delay: 610, from: 30, to: 0, hop: 1.2, art: olive },
  { x: 98, y: RIM_Y - 40, delay: 660, from: -30, to: 20, hop: 1.5, art: olive },
];

function Ingredient({ bit, toss }: { bit: Bit; toss: SharedValue<number> }) {
  const fall = useSharedValue(0);
  useEffect(() => {
    fall.value = withDelay(DROP_AT + bit.delay, withSpring(1, { damping: 9, stiffness: 140, mass: 0.7 }));
  }, [bit.delay, fall]);
  const style = useAnimatedStyle(() => ({
    opacity: fall.value > 0.02 ? 1 : 0,
    transform: [
      { translateY: (1 - fall.value) * -(H + 60) - toss.value * 26 * bit.hop },
      { translateX: toss.value * (bit.x < W / 2 ? -4 : 4) * bit.hop },
      { rotate: `${bit.from + (bit.to - bit.from) * fall.value + toss.value * 40 * (bit.hop - 1)}deg` },
    ],
  }));
  return <Animated.View style={[styles.bit, { left: bit.x, top: bit.y }, style]}>{bit.art}</Animated.View>;
}

function Sparkle({ angle, delay, color }: { angle: number; delay: number; color: string }) {
  const t = useSharedValue(0);
  useEffect(() => { t.value = withDelay(TOSS_AT + 200 + delay, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) })); }, [delay, t]);
  const style = useAnimatedStyle(() => {
    const r = 40 + 80 * t.value;
    return {
      opacity: t.value === 0 ? 0 : 1 - t.value,
      transform: [{ translateX: Math.cos(angle) * r }, { translateY: Math.sin(angle) * r * 0.7 }, { scale: 0.4 + t.value }],
    };
  });
  return <Animated.View style={[styles.spark, { backgroundColor: color }, style]} />;
}

export function SaladIntro({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { colors, reduceMotion } = useAppTheme();
  const bowl = useSharedValue(0);
  const toss = useSharedValue(0);
  const tilt = useSharedValue(0);
  const word = useSharedValue(0);
  const out = useSharedValue(0);
  const [played, setPlayed] = useState(reduceMotion);

  useEffect(() => {
    if (reduceMotion) return;
    bowl.value = withSpring(1, { damping: 11, stiffness: 120 });
    const hop = () => withSequence(withTiming(1, { duration: 170, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 210, easing: Easing.in(Easing.quad) }));
    toss.value = withDelay(TOSS_AT, withSequence(hop(), hop()));
    tilt.value = withDelay(TOSS_AT, withSequence(
      withTiming(-7, { duration: 170 }), withTiming(6, { duration: 210 }), withTiming(-4, { duration: 170 }), withSpring(0, { damping: 6 })));
    word.value = withDelay(TOSS_AT + 250, withSpring(1, { damping: 14 }));
    const t = setTimeout(() => setPlayed(true), OUT_AT);
    return () => clearTimeout(t);
  }, [bowl, reduceMotion, tilt, toss, word]);

  // Leave once the animation has played and the app behind is ready.
  useEffect(() => {
    if (played && ready) out.value = withTiming(1, { duration: reduceMotion ? 0 : 380, easing: Easing.in(Easing.cubic) }, (f) => { if (f) runOnJS(onDone)(); });
  }, [played, ready, onDone, out, reduceMotion]);

  const skip = () => { if (ready) out.set(withTiming(1, { duration: 200 }, (f) => { if (f) runOnJS(onDone)(); })); else setPlayed(true); };

  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - out.value, transform: [{ scale: 1 + out.value * 0.08 }] }));
  const stageStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - bowl.value) * 260 }, { rotate: `${tilt.value}deg` }, { scaleX: 0.9 + 0.1 * bowl.value }],
  }));
  const wordStyle = useAnimatedStyle(() => ({ opacity: word.value, transform: [{ translateY: (1 - word.value) * 18 }] }));
  const shadowStyle = useAnimatedStyle(() => ({ opacity: 0.1 * bowl.value * bowl.value, transform: [{ scaleX: 0.6 + 0.4 * bowl.value - toss.value * 0.08 }] }));

  if (reduceMotion) return ready ? null : <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: colors.background }, rootStyle]}
      accessible accessibilityLabel="ManaBite is loading" accessibilityRole="progressbar">
      <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityLabel="Skip intro" />
      <View style={{ width: W, height: H }} pointerEvents="none">
        <Animated.View style={[styles.shadow, shadowStyle]} />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <View key={i} style={styles.sparkHome}>
            <Sparkle angle={(Math.PI * 2 * i) / 8 - Math.PI / 2} delay={i * 25} color={i % 2 ? palette.turmeric[300] : palette.curry[300]} />
          </View>
        ))}
        <Animated.View style={[StyleSheet.absoluteFill, stageStyle]}>
          {/* back of the bowl: the opening */}
          <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
            <Ellipse cx={W / 2} cy={RIM_Y} rx={118} ry={24} fill={palette.chili[700]} />
            <Ellipse cx={W / 2} cy={RIM_Y + 4} rx={106} ry={18} fill={palette.chili[900]} opacity={0.35} />
          </Svg>
          {BITS.map((b, i) => <Ingredient key={i} bit={b} toss={toss} />)}
          {/* front of the bowl, drawn over the salad */}
          <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
            <G>
              <Path d={`M${W / 2 - 118} ${RIM_Y} C${W / 2 - 114} ${RIM_Y + 70} ${W / 2 - 64} ${RIM_Y + 100} ${W / 2} ${RIM_Y + 100} C${W / 2 + 64} ${RIM_Y + 100} ${W / 2 + 114} ${RIM_Y + 70} ${W / 2 + 118} ${RIM_Y} A118 24 0 0 1 ${W / 2 - 118} ${RIM_Y} Z`}
                fill={palette.chili[600]} />
              <Path d={`M${W / 2 - 118} ${RIM_Y} A118 24 0 0 0 ${W / 2 + 118} ${RIM_Y}`} stroke={palette.chili[300]} strokeWidth={4} fill="none" />
              <Path d={`M${W / 2 - 86} ${RIM_Y + 52} C${W / 2 - 40} ${RIM_Y + 64} ${W / 2 + 40} ${RIM_Y + 64} ${W / 2 + 86} ${RIM_Y + 52}`}
                stroke={palette.ivory[100]} strokeWidth={6} strokeLinecap="round" fill="none" />
              <Ellipse cx={W / 2 - 70} cy={RIM_Y + 40} rx={10} ry={18} fill={palette.ivory[50]} opacity={0.18} transform={`rotate(-25 ${W / 2 - 70} ${RIM_Y + 40})`} />
            </G>
          </Svg>
        </Animated.View>
      </View>
      <Animated.View style={[styles.word, wordStyle]} pointerEvents="none">
        <Text variant="hero" center>ManaBite</Text>
        <Text color="muted" center>Tossing something fresh…</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, elevation: 100, alignItems: 'center', justifyContent: 'center' },
  bit: { position: 'absolute' },
  shadow: { position: 'absolute', left: W / 2 - 80, top: RIM_Y + 94, width: 160, height: 10, borderRadius: 100, backgroundColor: '#000' },
  sparkHome: { position: 'absolute', left: W / 2 - 5, top: RIM_Y - 20 },
  spark: { width: 10, height: 10, borderRadius: 5 },
  word: { marginTop: 28, gap: 4, alignItems: 'center' },
});
