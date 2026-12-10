import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Avatar } from '@/components/ui/Avatar';
import { ScalePressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { CHILI_CARDS, masalaFace, SPICES, cardColor } from '@/lib/games';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

export interface Seat { id: string; name: string; avatar_path?: string | null; avatar_preset?: string | null; accent?: string | null }

/** A gentle bob for whatever needs attention (your turn, playable card). Off with reduced motion. */
export function useBob(active: boolean, amount = -6) {
  const { reduceMotion } = useAppTheme();
  const y = useSharedValue(0);
  useEffect(() => {
    if (active && !reduceMotion) y.value = withRepeat(withSequence(withTiming(amount, { duration: 450 }), withTiming(0, { duration: 450 })), -1);
    else y.value = withTiming(0, { duration: 150 });
  }, [active, reduceMotion, amount, y]);
  return useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
}

/** Pop in when `k` changes (a new top card, a new dice face). */
export function usePop(k: unknown) {
  const { reduceMotion } = useAppTheme();
  const s = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    s.value = 0.6;
    s.value = withSpring(1, { damping: 9, stiffness: 180 });
  }, [k, reduceMotion, s]);
  return useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
}

export function MasalaCard({ card, size = 'md', onPress, playable, dim, style, colorOverride }: {
  card: string; size?: 'sm' | 'md' | 'lg'; onPress?: () => void; playable?: boolean; dim?: boolean; style?: StyleProp<ViewStyle>; colorOverride?: string;
}) {
  const face = masalaFace(card);
  const spice = SPICES[cardColor(card) ?? colorOverride ?? ''];
  const w = size === 'lg' ? 96 : size === 'sm' ? 46 : 64;
  const h = Math.round(w * 1.45);
  const bob = useBob(!!playable, -8);
  const wild = !cardColor(card);
  const body = (
    <View style={[{ width: w, height: h, borderRadius: w * 0.16, padding: 3, backgroundColor: '#FFFDF8', opacity: dim ? 0.45 : 1 },
      styles.cardShadow, playable && { borderWidth: 2, borderColor: '#F6CB55' }]}>
      <View style={{ flex: 1, borderRadius: w * 0.13, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
        backgroundColor: spice?.color ?? '#3A332D' }}>
        {wild && !spice ? (
          <View style={StyleSheet.absoluteFill}>
            {(['R', 'Y', 'G', 'P'] as const).map((k, i) => (
              <View key={k} style={{ position: 'absolute', width: '50%', height: '50%', left: i % 2 ? '50%' : 0, top: i > 1 ? '50%' : 0, backgroundColor: SPICES[k]!.color }} />
            ))}
          </View>
        ) : null}
        <View style={{ width: w * 0.78, height: h * 0.62, borderRadius: w, backgroundColor: 'rgba(255,253,248,0.92)', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-12deg' }] }}>
          <Text style={{ fontSize: w * (face.big.length > 1 && /\d|\+/.test(face.big) ? 0.34 : 0.42), lineHeight: w * 0.5, fontFamily: 'Fraunces_700Bold', color: spice?.color ?? '#3A332D', transform: [{ rotate: '12deg' }] }}>{face.big}</Text>
        </View>
        <Text style={{ position: 'absolute', top: 2, left: 4, fontSize: w * 0.17, lineHeight: w * 0.22 }}>{spice?.emoji ?? '✨'}</Text>
        {size !== 'sm' && face.small && !(wild && colorOverride) ? (
          <Text style={{ position: 'absolute', bottom: 2, alignSelf: 'center', fontSize: w * 0.13, lineHeight: w * 0.18, color: spice?.ink ?? '#FFF', fontFamily: 'PlusJakartaSans_700Bold' }} numberOfLines={1}>{face.small}</Text>
        ) : null}
      </View>
    </View>
  );
  if (!onPress) return <View style={style} accessibilityLabel={face.name}>{body}</View>;
  return (
    <Animated.View style={[bob, style]}>
      <ScalePressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${face.name}${playable ? ', playable' : ''}`} scaleTo={0.92}>
        {body}
      </ScalePressable>
    </Animated.View>
  );
}

export function CardBack({ count, size = 'md', label }: { count?: number; size?: 'sm' | 'md' | 'lg'; label?: string }) {
  const w = size === 'lg' ? 96 : size === 'sm' ? 46 : 64;
  return (
    <View style={[{ width: w, height: Math.round(w * 1.45), borderRadius: w * 0.16, backgroundColor: '#8F2213', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#FFFDF8' }, styles.cardShadow]}
      accessibilityLabel={label}>
      <Text style={{ fontSize: w * 0.4, lineHeight: w * 0.5 }}>🍛</Text>
      {count != null ? <Text style={{ color: '#FFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: w * 0.17 }}>{count}</Text> : null}
    </View>
  );
}

export function ChiliCard({ card, onPress, active, size = 'md' }: { card: string; onPress?: () => void; active?: boolean; size?: 'sm' | 'md' }) {
  const meta = CHILI_CARDS[card] ?? CHILI_CARDS.S!;
  const w = size === 'sm' ? 58 : 84;
  const bob = useBob(!!active, -5);
  const body = (
    <View style={[{ width: w, height: w * 1.4, borderRadius: 12, backgroundColor: '#FFFDF8', padding: 3 }, styles.cardShadow]}>
      <View style={{ flex: 1, borderRadius: 10, backgroundColor: meta.color, alignItems: 'center', justifyContent: 'center', padding: 4 }}>
        <Text style={{ fontSize: w * 0.42, lineHeight: w * 0.52 }}>{meta.emoji}</Text>
        <Text center numberOfLines={2} style={{ color: '#FFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: w * 0.13, lineHeight: w * 0.16 }}>{meta.name}</Text>
      </View>
    </View>
  );
  if (!onPress) return <View accessibilityLabel={`${meta.name}: ${meta.does}`}>{body}</View>;
  return (
    <Animated.View style={bob}>
      <ScalePressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${meta.name}: ${meta.does}`} scaleTo={0.92}>{body}</ScalePressable>
    </Animated.View>
  );
}

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]], 6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
};
export function Dice({ value, size = 64, rolling, color = '#D63A22' }: { value: number | null | undefined; size?: number; rolling?: boolean; color?: string }) {
  const { reduceMotion } = useAppTheme();
  const r = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    if (rolling) r.value = withRepeat(withTiming(360, { duration: 380 }), -1, false);
    else { r.value = 0; r.value = withSequence(withTiming(-18, { duration: 90 }), withSpring(0, { damping: 6 })); }
  }, [rolling, value, reduceMotion, r]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  const pip = size / 6.2;
  return (
    <Animated.View style={[{ width: size, height: size, borderRadius: size * 0.2, backgroundColor: '#FFFDF8', borderWidth: 2, borderColor: color, padding: size * 0.12 }, styles.cardShadow, spin]}
      accessibilityLabel={value ? `Dice shows ${value}` : 'Dice'}>
      {value ? (PIPS[value] ?? []).map(([row, col], i) => (
        <View key={i} style={{ position: 'absolute', width: pip, height: pip, borderRadius: pip, backgroundColor: value === 1 || value === 6 ? color : '#3A332D',
          left: size * 0.12 + col * ((size * 0.76 - pip) / 2), top: size * 0.12 + row * ((size * 0.76 - pip) / 2) }} />
      )) : <Text center style={{ fontSize: size * 0.4, lineHeight: size * 0.7 }}>🎲</Text>}
    </Animated.View>
  );
}

/** Who is at the table: avatar, cards left, whose turn (glows), who is out. */
export function PlayerStrip({ seats, turn, alive, counts, status, colors: seatColors, me, badge }: {
  seats: Seat[]; turn?: number; alive?: boolean[]; counts?: number[]; status: string; colors?: string[]; me: string | null;
  badge?: (i: number) => string | null;
}) {
  const { colors, accent } = useAppTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' }}>
      {seats.map((s, i) => <SeatChip key={s.id} seat={s} active={status === 'playing' && turn === i && alive?.[i] !== false}
        out={alive?.[i] === false} count={counts?.[i]} ring={seatColors?.[i] ?? accent} isMe={s.id === me} badge={badge?.(i) ?? null}
        bg={colors.surface} border={colors.border} />)}
    </View>
  );
}

function SeatChip({ seat, active, out, count, ring, isMe, badge, bg, border }: {
  seat: Seat; active: boolean; out: boolean; count?: number; ring: string; isMe: boolean; badge: string | null; bg: string; border: string;
}) {
  const bob = useBob(active, -4);
  return (
    <Animated.View style={[{ alignItems: 'center', width: 74, paddingVertical: spacing.xs, borderRadius: radii.lg, backgroundColor: bg,
      borderWidth: active ? 2 : 1, borderColor: active ? ring : border, opacity: out ? 0.45 : 1 }, bob]}
      accessibilityLabel={`${seat.name}${isMe ? ' (you)' : ''}${active ? ', playing now' : ''}${out ? ', out' : ''}${count != null ? `, ${count} cards` : ''}`}>
      <View>
        <Avatar name={seat.name} path={seat.avatar_path} preset={seat.avatar_preset} accent={seat.accent} size={36} />
        {out ? <Text style={{ position: 'absolute', right: -6, bottom: -4, fontSize: 16 }}>💥</Text> : null}
        {active ? <Text style={{ position: 'absolute', right: -8, top: -8, fontSize: 14 }}>⭐</Text> : null}
      </View>
      <Text variant="micro" numberOfLines={1} style={{ marginTop: 2, maxWidth: 68 }}>{isMe ? 'You' : seat.name}</Text>
      {count != null ? <Text variant="micro" color="muted">{count === 1 ? '1 card!' : `${count} cards`}</Text> : null}
      {badge ? <Text variant="micro" style={{ color: ring }}>{badge}</Text> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cardShadow: { shadowColor: '#3A2A1A', shadowOpacity: 0.18, shadowRadius: 6, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
});
