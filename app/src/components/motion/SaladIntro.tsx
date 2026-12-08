import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing, runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Text } from '../ui/Text';
import { useAppTheme } from '@/theme/ThemeProvider';
import { palette } from '@/theme/tokens';

/** Cold-start intro (about 3.5 s, tap to skip, skipped entirely with reduced motion).
 *  1. a warm glow blooms and Bittu (the bowl) bounces up with a squash and stretch,
 *  2. salad ingredients rain in one by one while Bittu's eyes follow them,
 *  3. a double toss, Bittu blinks and blushes, curry-leaf steam draws itself,
 *  4. "ManaBite" writes in letter by letter with a spice sparkle, tagline fades up,
 *  5. everything lifts and dissolves into Home.
 *  Every motion runs on the UI thread (Reanimated); nothing re-renders React while it plays.
 *  Original vector artwork. */

const W = 280;
const H = 250;
const RIM_Y = 120;
const T = { bowl: 150, drop: 650, toss: 2000, steam: 2250, word: 2350, spark: 2950, tag: 3000, out: 3600 } as const;
const WORD = 'ManaBite';

type Bit = { x: number; y: number; delay: number; from: number; to: number; hop: number; art: ReactNode };

const AnimatedPath = Animated.createAnimatedComponent(Path);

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
    <Circle cx={15} cy={15} r={14} fill={palette.curry[600]} /><Circle cx={15} cy={15} r={11} fill={palette.curry[100]} /><Circle cx={15} cy={15} r={5} fill={palette.curry[300]} />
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
  { x: 176, y: RIM_Y - 28, delay: 110, from: 50, to: 18, hop: 0.8, art: leaf(palette.curry[300], palette.curry[100]) },
  { x: 112, y: RIM_Y - 36, delay: 220, from: -20, to: 6, hop: 1.2, art: leaf(palette.curry[600], palette.curry[300]) },
  { x: 86, y: RIM_Y - 16, delay: 360, from: 90, to: 10, hop: 0.9, art: tomato },
  { x: 160, y: RIM_Y - 12, delay: 470, from: -70, to: -18, hop: 1.1, art: cucumber },
  { x: 128, y: RIM_Y - 18, delay: 580, from: 120, to: 32, hop: 1.3, art: carrot },
  { x: 62, y: RIM_Y - 8, delay: 690, from: -90, to: 0, hop: 0.7, art: onion },
  { x: 196, y: RIM_Y - 10, delay: 790, from: 40, to: -24, hop: 1, art: tomato },
  { x: 110, y: RIM_Y - 6, delay: 890, from: 0, to: 14, hop: 1.4, art: feta },
  { x: 146, y: RIM_Y - 30, delay: 980, from: 30, to: 0, hop: 1.2, art: olive },
  { x: 98, y: RIM_Y - 40, delay: 1070, from: -30, to: 20, hop: 1.5, art: olive },
];

function Ingredient({ bit, toss }: { bit: Bit; toss: SharedValue<number> }) {
  const fall = useSharedValue(0);
  useEffect(() => {
    fall.set(withDelay(T.drop + bit.delay, withSpring(1, { damping: 10, stiffness: 110, mass: 0.8 })));
  }, [bit.delay, fall]);
  const style = useAnimatedStyle(() => ({
    opacity: fall.get() > 0.02 ? 1 : 0,
    transform: [
      { translateY: (1 - fall.get()) * -(H + 80) - toss.get() * 26 * bit.hop },
      { translateX: toss.get() * (bit.x < W / 2 ? -4 : 4) * bit.hop },
      { rotate: `${bit.from + (bit.to - bit.from) * fall.get() + toss.get() * 40 * (bit.hop - 1)}deg` },
      { scale: 0.7 + 0.3 * Math.min(1, fall.get()) },
    ],
  }));
  return <Animated.View style={[styles.bit, { left: bit.x, top: bit.y }, style]}>{bit.art}</Animated.View>;
}

function Sparkle({ angle, delay, color, at }: { angle: number; delay: number; color: string; at: number }) {
  const t = useSharedValue(0);
  useEffect(() => { t.set(withDelay(at + delay, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }))); }, [at, delay, t]);
  const style = useAnimatedStyle(() => {
    const r = 40 + 90 * t.get();
    return { opacity: t.get() === 0 ? 0 : 1 - t.get(), transform: [{ translateX: Math.cos(angle) * r }, { translateY: Math.sin(angle) * r * 0.7 }, { scale: 0.4 + t.get() }] };
  });
  return <Animated.View style={[styles.spark, { backgroundColor: color }, style]} />;
}

/** One curry-leaf steam wisp that draws itself, then drifts and fades in a loop. */
function Steam({ d, delay }: { d: string; delay: number }) {
  const draw = useSharedValue(0);
  const drift = useSharedValue(0);
  useEffect(() => {
    draw.set(withDelay(T.steam + delay, withTiming(1, { duration: 650, easing: Easing.out(Easing.quad) })));
    drift.set(withDelay(T.steam + delay + 650, withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.quad) }), -1, true)));
  }, [delay, draw, drift]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: 60 * (1 - draw.get()), opacity: 0.85 - 0.35 * drift.get() }));
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * drift.get() }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={W} height={H}>
        <AnimatedPath d={d} stroke={palette.curry[500]} strokeWidth={5} strokeLinecap="round" fill="none" strokeDasharray={[60, 60]} animatedProps={props} />
      </Svg>
    </Animated.View>
  );
}

function Letter({ ch, i, color }: { ch: string; i: number; color: string }) {
  const t = useSharedValue(0);
  useEffect(() => { t.set(withDelay(T.word + i * 70, withSpring(1, { damping: 11, stiffness: 160 }))); }, [i, t]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, t.get() * 1.5), transform: [{ translateY: (1 - t.get()) * 24 }, { rotate: `${(1 - t.get()) * (i % 2 ? 12 : -12)}deg` }] }));
  return <Animated.View style={style}><Text variant="hero" style={{ fontSize: 40, color }}>{ch}</Text></Animated.View>;
}

export function SaladIntro({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const { colors, reduceMotion } = useAppTheme();
  const glow = useSharedValue(0);
  const bowl = useSharedValue(0);
  const squash = useSharedValue(1);
  const toss = useSharedValue(0);
  const tilt = useSharedValue(0);
  const look = useSharedValue(0); // eyes glance up while food rains in
  const blink = useSharedValue(1);
  const blush = useSharedValue(0);
  const star = useSharedValue(0);
  const tag = useSharedValue(0);
  const out = useSharedValue(0);
  const [played, setPlayed] = useState(reduceMotion);

  useEffect(() => {
    if (reduceMotion) return;
    glow.set(withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }));
    bowl.set(withDelay(T.bowl, withSpring(1, { damping: 12, stiffness: 90 })));
    squash.set(withDelay(T.bowl + 330, withSequence(withTiming(0.86, { duration: 120 }), withSpring(1, { damping: 5, stiffness: 220 }))));
    look.set(withDelay(T.drop, withSequence(withTiming(1, { duration: 250 }), withDelay(1000, withTiming(0, { duration: 250 })))));
    const hop = () => withSequence(withTiming(1, { duration: 190, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 230, easing: Easing.in(Easing.quad) }));
    toss.set(withDelay(T.toss, withSequence(hop(), hop())));
    tilt.set(withDelay(T.toss, withSequence(withTiming(-7, { duration: 190 }), withTiming(6, { duration: 230 }), withTiming(-4, { duration: 190 }), withSpring(0, { damping: 6 }))));
    blink.set(withDelay(T.steam + 200, withSequence(withTiming(0.1, { duration: 80 }), withTiming(1, { duration: 120 }))));
    blush.set(withDelay(T.steam, withTiming(1, { duration: 400 })));
    star.set(withDelay(T.spark, withSpring(1, { damping: 7, stiffness: 140 })));
    tag.set(withDelay(T.tag, withTiming(1, { duration: 450, easing: Easing.out(Easing.quad) })));
    const t = setTimeout(() => setPlayed(true), T.out);
    return () => clearTimeout(t);
  }, [blink, blush, bowl, glow, look, reduceMotion, squash, star, tag, tilt, toss]);

  // Leave once the show has played and the app behind is ready.
  useEffect(() => {
    if (played && ready) out.set(withTiming(1, { duration: reduceMotion ? 0 : 450, easing: Easing.in(Easing.cubic) }, (f) => { if (f) runOnJS(onDone)(); }));
  }, [played, ready, onDone, out, reduceMotion]);

  const skip = () => { if (ready) out.set(withTiming(1, { duration: 220 }, (f) => { if (f) runOnJS(onDone)(); })); else setPlayed(true); };

  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - out.get() }));
  const contentStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -30 * out.get() }, { scale: 1 + out.get() * 0.06 }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.get(), transform: [{ scale: 0.6 + 0.4 * glow.get() }] }));
  const stageStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, bowl.get() * 2),
    transform: [{ translateY: (1 - bowl.get()) * 220 }, { rotate: `${tilt.get()}deg` }, { scaleY: squash.get() }, { scaleX: 2 - squash.get() }],
  }));
  const eyesStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * look.get() }, { scaleY: blink.get() }] }));
  const blushStyle = useAnimatedStyle(() => ({ opacity: 0.55 * blush.get() }));
  const shadowStyle = useAnimatedStyle(() => ({ opacity: 0.1 * bowl.get() * bowl.get(), transform: [{ scaleX: 0.6 + 0.4 * bowl.get() - toss.get() * 0.1 }] }));
  const starStyle = useAnimatedStyle(() => ({ opacity: star.get() > 0.01 ? 1 : 0, transform: [{ scale: star.get() }, { rotate: `${star.get() * 180}deg` }] }));
  const tagStyle = useAnimatedStyle(() => ({ opacity: tag.get(), transform: [{ translateY: (1 - tag.get()) * 10 }] }));

  if (reduceMotion) return ready ? null : <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />;

  const cx = W / 2;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: colors.background }, rootStyle]}
      accessible accessibilityLabel="ManaBite is loading" accessibilityRole="progressbar">
      <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityLabel="Skip intro" />
      <Animated.View style={[styles.glow, glowStyle]} pointerEvents="none">
        <Svg width={420} height={420}>
          <Defs><RadialGradient id="introGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={palette.turmeric[300]} stopOpacity={0.45} /><Stop offset="1" stopColor={palette.turmeric[300]} stopOpacity={0} />
          </RadialGradient></Defs>
          <Circle cx={210} cy={210} r={210} fill="url(#introGlow)" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.center, contentStyle]} pointerEvents="none">
        <View style={{ width: W, height: H }}>
          <Animated.View style={[styles.shadow, shadowStyle]} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <View key={i} style={styles.sparkHome}>
              <Sparkle at={T.toss + 250} angle={(Math.PI * 2 * i) / 8 - Math.PI / 2} delay={i * 30} color={i % 2 ? palette.turmeric[300] : palette.curry[300]} />
            </View>
          ))}
          <Animated.View style={[StyleSheet.absoluteFill, stageStyle]}>
            <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
              <Ellipse cx={cx} cy={RIM_Y} rx={118} ry={24} fill={palette.chili[700]} />
              <Ellipse cx={cx} cy={RIM_Y + 4} rx={106} ry={18} fill={palette.chili[900]} opacity={0.35} />
            </Svg>
            {BITS.map((b, i) => <Ingredient key={i} bit={b} toss={toss} />)}
            <Svg width={W} height={H} style={StyleSheet.absoluteFill}>
              <G>
                <Path d={`M${cx - 118} ${RIM_Y} C${cx - 114} ${RIM_Y + 70} ${cx - 64} ${RIM_Y + 100} ${cx} ${RIM_Y + 100} C${cx + 64} ${RIM_Y + 100} ${cx + 114} ${RIM_Y + 70} ${cx + 118} ${RIM_Y} A118 24 0 0 1 ${cx - 118} ${RIM_Y} Z`} fill={palette.chili[600]} />
                <Path d={`M${cx - 118} ${RIM_Y} A118 24 0 0 0 ${cx + 118} ${RIM_Y}`} stroke={palette.chili[300]} strokeWidth={4} fill="none" />
                <Ellipse cx={cx - 78} cy={RIM_Y + 40} rx={9} ry={17} fill={palette.ivory[50]} opacity={0.18} transform={`rotate(-25 ${cx - 78} ${RIM_Y + 40})`} />
                {/* Bittu's smile */}
                <Path d={`M${cx - 22} ${RIM_Y + 62} Q${cx} ${RIM_Y + 80} ${cx + 22} ${RIM_Y + 62}`} stroke={palette.ivory[50]} strokeWidth={5} strokeLinecap="round" fill="none" />
              </G>
            </Svg>
            <Animated.View style={[styles.cheeks, blushStyle]}>
              <View style={styles.cheek} /><View style={styles.cheek} />
            </Animated.View>
            <Animated.View style={[styles.eyes, eyesStyle]}>
              <View style={styles.eye}><View style={styles.shine} /></View>
              <View style={styles.eye}><View style={styles.shine} /></View>
            </Animated.View>
          </Animated.View>
          <Steam delay={0} d={`M${cx - 30} ${RIM_Y - 44} C${cx - 40} ${RIM_Y - 56} ${cx - 20} ${RIM_Y - 66} ${cx - 30} ${RIM_Y - 82}`} />
          <Steam delay={120} d={`M${cx} ${RIM_Y - 48} C${cx - 10} ${RIM_Y - 62} ${cx + 10} ${RIM_Y - 72} ${cx} ${RIM_Y - 92}`} />
          <Steam delay={240} d={`M${cx + 30} ${RIM_Y - 44} C${cx + 40} ${RIM_Y - 56} ${cx + 20} ${RIM_Y - 66} ${cx + 30} ${RIM_Y - 82}`} />
        </View>
        <View style={styles.word}>
          {WORD.split('').map((ch, i) => <Letter key={i} ch={ch} i={i} color={i < 4 ? colors.text : palette.chili[600]} />)}
          <Animated.View style={[styles.star, starStyle]}>
            <Svg width={22} height={22} viewBox="0 0 20 20"><Path d="M10 0 L12.4 7.6 L20 10 L12.4 12.4 L10 20 L7.6 12.4 L0 10 L7.6 7.6 Z" fill={palette.turmeric[500]} /></Svg>
          </Animated.View>
        </View>
        <Animated.View style={tagStyle}>
          <Text color="muted" center>Good food. Great friends. Never forget a bite.</Text>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100, elevation: 100, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center' },
  glow: { position: 'absolute', width: 420, height: 420 },
  bit: { position: 'absolute' },
  shadow: { position: 'absolute', left: W / 2 - 80, top: RIM_Y + 96, width: 160, height: 10, borderRadius: 100, backgroundColor: '#000' },
  sparkHome: { position: 'absolute', left: W / 2 - 5, top: RIM_Y - 20 },
  spark: { width: 10, height: 10, borderRadius: 5 },
  eyes: { position: 'absolute', top: RIM_Y + 34, left: W / 2 - 34, width: 68, flexDirection: 'row', justifyContent: 'space-between' },
  eye: { width: 14, height: 18, borderRadius: 7, backgroundColor: '#2A1A14' },
  shine: { position: 'absolute', top: 3, left: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: '#FFFFFF' },
  cheeks: { position: 'absolute', top: RIM_Y + 56, left: W / 2 - 62, width: 124, flexDirection: 'row', justifyContent: 'space-between' },
  cheek: { width: 20, height: 10, borderRadius: 10, backgroundColor: palette.chili[300] },
  word: { flexDirection: 'row', marginTop: 18, alignItems: 'flex-end' },
  star: { position: 'absolute', right: -18, top: -4 },
});
