import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Button } from '@/components/ui/Button';
import { ScalePressable } from '@/components/ui/Pressable';
import { Text } from '@/components/ui/Text';
import { toast } from '@/components/ui/Dialog';
import type { ActArgs, ActResult } from '@/features/games/hooks';
import {
  absSquare, bombOdds, canPlay, CHILI_CARDS, chiliPlayable, DASH_COLORS, dashMovable, isSafeSquare, SPICE_KEYS, SPICES,
  sortChiliHand, sortMasalaHand, trackCell, type Game,
} from '@/lib/games';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';
import { CardBack, ChiliCard, Dice, MasalaCard, useBob, usePop, type Seat } from './Pieces';

export interface BoardProps {
  game: Game;
  mySeat: number; // -1 when watching
  hand: string[];
  seats: Seat[];
  busy: boolean;
  act: (a: ActArgs) => Promise<ActResult | undefined>;
}

const dashColor = (seat: number) => DASH_COLORS[seat] ?? '#D63A22';
const firstName = (s?: Seat) => s?.name.split(' ')[0] ?? 'Friend';

function TurnBanner({ game, mySeat, seats, extra }: { game: Game; mySeat: number; seats: Seat[]; extra?: string }) {
  const { accent, colors } = useAppTheme();
  const mine = game.state.turn === mySeat;
  const bob = useBob(mine, -3);
  return (
    <Animated.View style={[{ alignSelf: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.xs, borderRadius: radii.pill,
      backgroundColor: mine ? accent : colors.surfaceAlt }, bob]} accessibilityLiveRegion="polite">
      <Text variant="bodyStrong" style={{ color: mine ? '#FFF' : colors.text }}>
        {mine ? `Your turn!${extra ? ` ${extra}` : ''}` : `${firstName(seats[game.state.turn ?? 0])}'s turn…`}
      </Text>
    </Animated.View>
  );
}

// ------------------------------------------------------------------ Masala Match

export function MasalaBoard({ game, mySeat, hand, seats, busy, act }: BoardProps) {
  const { colors } = useAppTheme();
  const s = game.state;
  const myTurn = s.turn === mySeat;
  const [wild, setWild] = useState<string | null>(null);
  const pop = usePop(`${s.top}:${game.version}`);
  const spice = SPICES[s.color ?? ''];
  const sorted = sortMasalaHand(hand);
  const anyPlayable = myTurn && sorted.some((c) => canPlay(c, s.top, s.color));

  async function play(card: string) {
    if (!myTurn || busy) return;
    if (!canPlay(card, s.top, s.color)) { toast(`Match ${spice?.name ?? 'the spice'} ${spice?.emoji ?? ''} or the number`, 'info'); return; }
    if (card === 'W' || card === 'W4') { setWild(card); return; }
    await act({ action: 'play', card });
  }

  return (
    <View style={{ gap: spacing.md }}>
      <TurnBanner game={game} mySeat={mySeat} seats={seats} extra={myTurn ? (s.drew ? 'Play a glowing card, or pass.' : anyPlayable ? 'Tap a glowing card.' : 'No match: pick from the pot.') : undefined} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xl, paddingVertical: spacing.sm }}>
        <ScalePressable disabled={!myTurn || !!s.drew || busy} onPress={() => void act({ action: 'draw' })}
          accessibilityRole="button" accessibilityLabel={`Pot, ${s.deck ?? 0} cards. Pick one`}>
          <CardBack size="lg" count={s.deck} />
          <Text variant="micro" center color="muted" style={{ marginTop: 4 }}>{myTurn && !s.drew ? 'Tap to pick' : 'Pot'}</Text>
        </ScalePressable>
        <View style={{ alignItems: 'center' }}>
          <Animated.View style={pop}>{s.top ? <MasalaCard card={s.top} size="lg" colorOverride={s.color} /> : null}</Animated.View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: spice?.color }} />
            <Text variant="micro">{spice ? `${spice.name} ${spice.emoji}` : ''} · {s.dir === -1 ? '↺' : '↻'}</Text>
          </View>
        </View>
      </View>

      {wild ? (
        <View style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surfaceAlt }}>
          <Text variant="subheading" center>Pick a spice for your {wild === 'W4' ? 'Full meals +4' : 'Thali'}</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.sm }}>
            {SPICE_KEYS.map((k) => (
              <ScalePressable key={k} accessibilityRole="button" accessibilityLabel={SPICES[k]!.name}
                onPress={() => { const c = wild; setWild(null); void act({ action: 'play', card: c, color: k }); }}
                style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: SPICES[k]!.color, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 26, lineHeight: 32 }}>{SPICES[k]!.emoji}</Text>
              </ScalePressable>
            ))}
          </View>
          <Button label="Cancel" variant="ghost" size="sm" onPress={() => setWild(null)} />
        </View>
      ) : null}

      {mySeat >= 0 ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xs, paddingTop: spacing.sm, width: '100%' }}>
            {sorted.map((c, i) => {
              const ok = myTurn && canPlay(c, s.top, s.color);
              return <MasalaCard key={`${c}-${i}`} card={c} size={sorted.length > 10 ? 'sm' : 'md'} playable={ok && !busy} dim={myTurn && !ok} onPress={() => void play(c)} />;
            })}
          </View>
          <Text variant="caption" color="muted" center>{hand.length === 1 ? 'Last card! Mana win incoming 🙌' : `${hand.length} cards on your plate`}</Text>
          {myTurn && s.drew ? <Button label="Pass" variant="secondary" icon="play-skip-forward" onPress={() => void act({ action: 'pass' })} disabled={busy} /> : null}
        </>
      ) : <Text color="muted" center>You are watching this game.</Text>}
    </View>
  );
}

// ------------------------------------------------------------------ Chili Bomb

export function ChiliBoard({ game, mySeat, hand, seats, busy, act }: BoardProps) {
  const { colors, accent } = useAppTheme();
  const s = game.state;
  const myTurn = s.turn === mySeat && s.alive?.[mySeat] !== false;
  const [raid, setRaid] = useState(false);
  const [peek, setPeek] = useState<{ v: number; cards: string[] } | null>(null);
  const odds = bombOdds(s);
  const out = mySeat >= 0 && s.alive?.[mySeat] === false;
  const sorted = sortChiliHand(hand);
  const shake = useBob(myTurn && odds >= 0.34, -2);

  async function play(card: string) {
    if (!myTurn || busy) return;
    if (!chiliPlayable(card)) { toast(card === 'D' ? 'Curd Rice is used for you automatically when a bomb shows up 🥣' : 'Hold on to that one', 'info'); return; }
    if (card === 'T') { setRaid(true); return; }
    const r = await act({ action: 'play', card });
    if (r?.peek) setPeek({ v: game.version + 1, cards: r.peek });
  }
  async function draw() {
    setPeek(null);
    const r = await act({ action: 'draw' });
    if (!r) return;
    if (r.drawn === 'B') toast(r.defused ? 'Chili bomb! Your curd rice saved you 😮‍💨' : 'BOOM! You ate the chili bomb 💥', r.defused ? 'success' : 'error');
    else if (typeof r.drawn === 'string') toast(`You drew ${CHILI_CARDS[r.drawn]?.emoji ?? ''} ${CHILI_CARDS[r.drawn]?.name ?? ''}`, 'info');
  }

  return (
    <View style={{ gap: spacing.md }}>
      {out ? <Text variant="subheading" center>💥 You are out. Watch who survives!</Text> : (
        <TurnBanner game={game} mySeat={mySeat} seats={seats} extra={myTurn ? ((s.left ?? 1) > 1 ? `Extra spicy: ${s.left} turns to go.` : 'Play cards, then draw.') : undefined} />
      )}
      <View style={{ alignItems: 'center', gap: spacing.xs }}>
        <Animated.View style={shake}>
          <ScalePressable disabled={!myTurn || busy} onPress={() => void draw()} accessibilityRole="button" accessibilityLabel={`Draw from the pot, ${s.deck ?? 0} cards`}
            style={{ width: 120, height: 150, borderRadius: 60, backgroundColor: '#8F2213', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: myTurn ? '#F6CB55' : '#FFFDF8' }}>
            <Text style={{ fontSize: 44, lineHeight: 52 }}>🍲</Text>
            <Text style={{ color: '#FFF', fontFamily: 'PlusJakartaSans_700Bold' }}>{s.deck ?? 0} in the pot</Text>
            {myTurn ? <Text style={{ color: '#FCEAB6', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13 }}>Tap to draw</Text> : null}
          </ScalePressable>
        </Animated.View>
        <View style={{ width: 200, height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
          <View style={{ width: `${Math.round(odds * 100)}%`, height: 8, backgroundColor: odds > 0.33 ? '#B92E19' : odds > 0.15 ? '#F28C28' : '#2F7D45' }} />
        </View>
        <Text variant="micro" color="muted">Spice meter: {Math.round(odds * 100)}% chance of a bomb 🌶️</Text>
      </View>

      {peek && peek.v >= game.version ? (
        <View style={{ padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surfaceAlt, gap: spacing.sm }}>
          <Text variant="subheading" center>👀 Top of the pot (only you can see)</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: spacing.sm }}>
            {peek.cards.map((c, i) => <View key={i} style={{ alignItems: 'center' }}><ChiliCard card={c} size="sm" /><Text variant="micro">{i === 0 ? 'next' : `#${i + 1}`}</Text></View>)}
          </View>
        </View>
      ) : null}

      {raid ? (
        <View style={{ padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surfaceAlt, gap: spacing.sm }}>
          <Text variant="subheading" center>🍱 Whose tiffin are you raiding?</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm }}>
            {seats.map((p, i) => (i === mySeat || s.alive?.[i] === false || !(s.counts?.[i] ?? 0)) ? null : (
              <Button key={p.id} size="sm" variant="secondary" label={`${firstName(p)} (${s.counts?.[i]})`}
                onPress={async () => { setRaid(false); const r = await act({ action: 'play', card: 'T', target: i }); if (r?.stolen) toast(`You grabbed ${CHILI_CARDS[r.stolen]?.emoji} ${CHILI_CARDS[r.stolen]?.name} from ${firstName(p)}!`, 'success'); }} />
            ))}
          </View>
          <Button label="Cancel" variant="ghost" size="sm" onPress={() => setRaid(false)} />
        </View>
      ) : null}

      {mySeat >= 0 && !out ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm, paddingTop: spacing.sm, width: '100%' }}>
            {sorted.map((c, i) => <ChiliCard key={`${c}-${i}`} card={c} size={sorted.length > 8 ? 'sm' : 'md'} active={myTurn && chiliPlayable(c) && !busy} onPress={() => void play(c)} />)}
          </View>
          {!sorted.includes('D') ? <Text variant="caption" center style={{ color: accent }}>No curd rice left. Careful! 🥵</Text> : null}
        </>
      ) : mySeat < 0 ? <Text color="muted" center>You are watching this game.</Text> : null}
    </View>
  );
}

// ------------------------------------------------------------------ Dosa Dash

export function DashBoard({ game, mySeat, seats, busy, act }: BoardProps) {
  const { colors } = useAppTheme();
  const s = game.state;
  const myTurn = s.turn === mySeat;
  const [w, setW] = useState(0);
  const size = Math.min(w, 420);
  const cell = size / 8;
  const movable = myTurn ? dashMovable(s, mySeat) : [];
  const seatOf = (i: number) => s.seats?.[i] ?? i;
  const turnColor = DASH_COLORS[seatOf(s.turn ?? 0)];

  // Group tokens by square so stacked dosas fan out a little.
  const onBoard: { player: number; token: number; abs: number }[] = [];
  (s.tokens ?? []).forEach((pair, p) => {
    if (s.alive?.[p] === false) return;
    pair.forEach((pos, t) => { if (pos >= 0 && pos < 28) onBoard.push({ player: p, token: t, abs: absSquare(seatOf(p), pos) }); });
  });
  const stackIndex = (k: number) => onBoard.slice(0, k).filter((o) => o.abs === onBoard[k]!.abs).length;

  return (
    <View style={{ gap: spacing.md }}>
      <TurnBanner game={game} mySeat={mySeat} seats={seats} extra={myTurn ? (s.rolled ? 'Tap a bouncing dosa to move.' : 'Roll the dice!') : undefined} />
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
        {size > 0 ? (
          <View style={{ width: size, height: size, borderRadius: radii.lg, backgroundColor: '#3A332D', overflow: 'hidden' }}>
            {Array.from({ length: 28 }, (_, a) => {
              const { row, col } = trackCell(a);
              const seat = a / 7;
              const corner = isSafeSquare(a);
              return (
                <View key={a} style={{ position: 'absolute', left: col * cell + 1, top: row * cell + 1, width: cell - 2, height: cell - 2, borderRadius: cell * 0.22,
                  backgroundColor: corner ? DASH_COLORS[seat] : a % 2 ? '#F4EAD8' : '#FBF5EA', alignItems: 'center', justifyContent: 'center' }}>
                  {corner ? <Text style={{ fontSize: cell * 0.42, lineHeight: cell * 0.55 }}>🍃</Text> : null}
                </View>
              );
            })}
            {/* Batter bowls and serving plates in the middle */}
            <View style={{ position: 'absolute', left: cell * 1.2, top: cell * 1.2, width: cell * 5.6, height: cell * 5.6, flexDirection: 'row', flexWrap: 'wrap' }}>
              {[0, 1, 3, 2].map((seat) => {
                const p = (s.seats ?? []).indexOf(seat);
                const pair = p >= 0 ? s.tokens?.[p] ?? [] : [];
                return (
                  <View key={seat} style={{ width: '50%', height: '50%', padding: 4 }}>
                    <View style={{ flex: 1, borderRadius: cell * 0.6, backgroundColor: p >= 0 ? `${DASH_COLORS[seat]}33` : 'transparent', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                      {p >= 0 ? (
                        <>
                          <Text variant="micro" numberOfLines={1} style={{ color: '#FBF5EA' }}>{p === mySeat ? 'You' : firstName(seats[p])}</Text>
                          <View style={{ flexDirection: 'row', gap: 2 }}>
                            {pair.map((pos, t) => pos === -1 ? (
                              <DosaToken key={t} color={dashColor(seat)} size={cell * 0.75} movable={p === mySeat && movable.includes(t) && !busy}
                                onPress={() => void act({ action: 'move', token: t })} label={`Your dosa ${t + 1} in the bowl`} />
                            ) : pos === 28 ? <Text key={t} style={{ fontSize: cell * 0.5, lineHeight: cell * 0.62 }}>🍽️</Text> : null)}
                          </View>
                        </>
                      ) : null}
                    </View>
                  </View>
                );
              })}
            </View>
            {onBoard.map((o, k) => {
              const { row, col } = trackCell(o.abs);
              const off = stackIndex(k) * cell * 0.18;
              return (
                <View key={`${o.player}-${o.token}`} style={{ position: 'absolute', left: col * cell + cell * 0.1 + off, top: row * cell + cell * 0.1 - off }}>
                  <DosaToken color={dashColor(seatOf(o.player))} size={cell * 0.8} movable={o.player === mySeat && movable.includes(o.token) && !busy}
                    onPress={() => void act({ action: 'move', token: o.token })} label={`${o.player === mySeat ? 'Your' : `${firstName(seats[o.player])}'s`} dosa`} />
                </View>
              );
            })}
            <View pointerEvents="box-none" style={{ position: 'absolute', left: size / 2 - cell * 0.75, top: size / 2 - cell * 0.75 }}>
              <ScalePressable disabled={!myTurn || !!s.rolled || busy} onPress={() => void act({ action: 'roll' })} accessibilityRole="button" accessibilityLabel="Roll the dice">
                <Dice value={s.dice ?? s.last?.dice} size={cell * 1.5} rolling={busy && myTurn && !s.rolled} color={turnColor} />
              </ScalePressable>
            </View>
          </View>
        ) : null}
      </View>
      {myTurn && !s.rolled ? <Button label="Roll the dice 🎲" onPress={() => void act({ action: 'roll' })} loading={busy} /> : null}
      {mySeat < 0 ? <Text color="muted" center>You are watching this game.</Text> : null}
      <Text variant="micro" color="muted" center style={{ color: colors.textMuted }}>🍃 corners are safe · exact roll to serve 🍽️</Text>
    </View>
  );
}

function DosaToken({ color, size, movable, onPress, label }: { color: string; size: number; movable: boolean; onPress: () => void; label: string }) {
  const bob = useBob(movable, -size * 0.25);
  const body = (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#F6CB55', borderWidth: Math.max(2, size * 0.14), borderColor: color,
      alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 3 }}>
      <Text style={{ fontSize: size * 0.45, lineHeight: size * 0.6 }}>🥞</Text>
    </View>
  );
  if (!movable) return <View accessibilityLabel={label}>{body}</View>;
  return (
    <Animated.View style={bob}>
      <ScalePressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}. Move it`} hitSlop={8}>{body}</ScalePressable>
    </Animated.View>
  );
}
