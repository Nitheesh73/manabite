import { memo, useId, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { foodEmoji } from '@/lib/foodEmoji';
import { monogram } from '@/lib/monogram';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/** Placeholder artwork for places and dishes without a photo: a warm gradient picked from the name
 *  (so each card looks different but stable) with an ivory line illustration. Original vector art. */

const THEMES = [
  ['#E2553C', '#B92E19', '#FFD9B8'], // chili
  ['#F2B53A', '#C78B0E', '#FFF1CC'], // turmeric
  ['#3E9A5B', '#1F5F35', '#D8F0DE'], // curry leaf
  ['#B4683A', '#7A3E1D', '#FBE3CF'], // tamarind
  ['#F08A3C', '#C2541A', '#FFE4CC'], // mango
  ['#8A5BB0', '#5A3480', '#EEDDF8'], // plum
] as const;

export function themeFor(seed: string | null | undefined) {
  let h = 0;
  for (const ch of seed ?? '') h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return THEMES[h % THEMES.length] ?? THEMES[0];
}

function Dish({ ink }: { ink: string }) {
  // Bowl heaped with rice, garnish and steam.
  return (
    <G>
      <Path d="M86 44 C80 38 92 33 86 26 M100 42 C94 35 106 30 100 22 M114 44 C108 38 120 33 114 26" stroke={ink} strokeWidth={3} strokeLinecap="round" fill="none" opacity={0.7} />
      <Path d="M68 74 C70 56 84 48 100 48 C116 48 130 56 132 74 Z" fill={ink} opacity={0.95} />
      <Circle cx={90} cy={62} r={2.6} fill="#2F7D45" /><Circle cx={106} cy={58} r={2.6} fill="#D63A22" /><Circle cx={116} cy={66} r={2.2} fill="#2F7D45" /><Circle cx={98} cy={68} r={2} fill="#E9A919" />
      <Path d="M58 74 H142 C140 96 122 110 100 110 C78 110 60 96 58 74 Z" fill={ink} />
      <Path d="M66 84 C86 90 114 90 134 84" stroke="#000" strokeOpacity={0.12} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Ellipse cx={100} cy={116} rx={30} ry={3.5} fill="#000" opacity={0.12} />
    </G>
  );
}

function Place({ ink }: { ink: string }) {
  // Serving cloche on a plate, with a little sparkle: "a place worth going".
  return (
    <G>
      <Circle cx={100} cy={40} r={5} fill={ink} />
      <Path d="M62 92 C62 66 80 48 100 48 C120 48 138 66 138 92 Z" fill={ink} />
      <Path d="M76 80 C78 68 86 60 96 57" stroke="#000" strokeOpacity={0.12} strokeWidth={5} strokeLinecap="round" fill="none" />
      <Rect x={50} y={92} width={100} height={8} rx={4} fill={ink} />
      <Ellipse cx={100} cy={108} rx={40} ry={3.5} fill="#000" opacity={0.12} />
      <Path d="M146 40 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 Z" fill={ink} opacity={0.85} />
      <Path d="M48 54 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" fill={ink} opacity={0.6} />
    </G>
  );
}

export const FoodArt = memo(function FoodArt({ seed, kind, logoUrl }: { seed: string | null | undefined; kind: 'dish' | 'place'; logoUrl?: string | null }) {
  const [from, to, ink] = themeFor(seed);
  // SVG gradient ids are page-global on the web: each picture needs its own, or they borrow each other's colours.
  const id = `fa${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  // A matching food emoji ("Mutton Biryani" gets a curry plate, "momos" get dumplings); the generic art otherwise.
  const emoji = foodEmoji(seed);
  const [h, setH] = useState(0);
  const [logoFailed, setLogoFailed] = useState(false);
  // Places get a round signboard logo: the restaurant's own site icon when known, else its initials, with a cuisine emoji pin.
  const badge = kind === 'place';
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={emoji || badge ? (e) => { const v = e.nativeEvent.layout.height; if (v > 0) setH(v); } : undefined}>
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 200 140" preserveAspectRatio="xMidYMid slice" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <LinearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={from} /><Stop offset="1" stopColor={to} />
        </LinearGradient>
        <RadialGradient id={`${id}r`} cx="50%" cy="45%" r="55%">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.22} /><Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={200} height={140} fill={`url(#${id}g)`} />
      {/* soft pattern of dots for texture */}
      {Array.from({ length: 7 }, (_, r) => Array.from({ length: 10 }, (_, c) => (
        <Circle key={`${r}-${c}`} cx={10 + c * 20 + (r % 2) * 10} cy={10 + r * 20} r={1.6} fill="#FFFFFF" opacity={0.12} />
      )))}
      <Rect width={200} height={140} fill={`url(#${id}r)`} />
      {emoji && !badge ? <Ellipse cx={100} cy={112} rx={34} ry={4} fill="#000" opacity={0.15} /> : null}
      {emoji || badge ? null : <Dish ink={ink} />}
    </Svg>
    {badge && h ? (() => {
      const d = Math.round(Math.min(h * 0.62, 110));
      return (
        <View style={styles.center}>
          <View style={[styles.badge, { width: d, height: d, borderRadius: d / 2, backgroundColor: ink, borderWidth: Math.max(2, d * 0.04) }]}>
            {logoUrl && !logoFailed ? (
              <Image source={{ uri: logoUrl }} style={{ width: d * 0.6, height: d * 0.6, borderRadius: d * 0.12 }} contentFit="contain" onError={() => setLogoFailed(true)} />
            ) : (
              <Text style={{ color: to, fontSize: Math.round(d * 0.4), lineHeight: Math.round(d * 0.5), fontFamily: 'PlusJakartaSans_700Bold', letterSpacing: 1 }} allowFontScaling={false}>{monogram(seed)}</Text>
            )}
            {emoji ? (
              <View style={[styles.pin, { width: d * 0.44, height: d * 0.44, borderRadius: d * 0.22, backgroundColor: ink, right: -d * 0.04, bottom: -d * 0.04 }]}>
                <Text style={{ fontSize: Math.round(d * 0.26), lineHeight: Math.round(d * 0.34) }} allowFontScaling={false}>{emoji}</Text>
              </View>
            ) : null}
          </View>
        </View>
      );
    })() : null}
    {emoji && !badge ? (
      <View style={styles.center}>
        <Text style={{ fontSize: Math.max(18, Math.round(h * 0.45)), lineHeight: Math.max(22, Math.round(h * 0.56)) }} allowFontScaling={false}>{emoji}</Text>
      </View>
    ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  badge: { alignItems: 'center', justifyContent: 'center', borderColor: 'rgba(255,255,255,0.55)', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  pin: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(0,0,0,0.08)' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
