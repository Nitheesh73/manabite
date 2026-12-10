import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { ChiliBoard, DashBoard, MasalaBoard, type BoardProps } from '@/components/games/Boards';
import { PlayerStrip, type Seat } from '@/components/games/Pieces';
import { Confetti } from '@/components/motion/Confetti';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Alert, toast } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { Avatar } from '@/components/ui/Avatar';
import { useAuth } from '@/features/auth/AuthProvider';
import { useSendMessage } from '@/features/chat/hooks';
import { isStale, useCreateGame, useGame, useGameAct, useGameRpc, useGroupGames, useHand, type ActArgs } from '@/features/games/hooks';
import { useGroupMembers } from '@/features/groups/hooks';
import { appLink } from '@/lib/appLink';
import { friendlyError } from '@/lib/errors';
import { DASH_COLORS, eventLine, gameMeta, NUDGE_AFTER_S, type Game } from '@/lib/games';
import { goBack } from '@/lib/nav';
import { shareText } from '@/lib/share';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

export default function GameTable() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { userId } = useAuth();
  const game = useGame(id);
  const g = game.data;
  const meta = gameMeta(g?.kind ?? 'masala');
  const [rules, setRules] = useState(false);

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <Text variant="title" style={{ flex: 1 }} accessibilityRole="header" numberOfLines={1}>{meta.emoji} {meta.title}</Text>
        <IconButton icon={rules ? 'close' : 'help-circle-outline'} label={rules ? 'Hide rules' : 'How to play'} onPress={() => setRules((r) => !r)} />
      </View>
      {rules ? (
        <Card style={{ gap: spacing.xs }}>
          <Text variant="subheading">How to play</Text>
          {meta.rules.map((r, i) => <Text key={i} variant="caption">• {r}</Text>)}
        </Card>
      ) : null}
      {game.isLoading ? <LoadingState label="Setting the table" /> : game.error || !g ? <ErrorState error={game.error} onRetry={() => void game.refetch()} /> : (
        <Table g={g} me={userId} showRules={() => setRules(true)} />
      )}
    </Screen>
  );
}

function Table({ g, me, showRules }: { g: Game; me: string | null; showRules: () => void }) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const members = useGroupMembers(g.group_id);
  const hand = useHand(g, me);
  const act = useGameAct(g);
  const join = useGameRpc('game_join');
  const start = useGameRpc('game_start');
  const leave = useGameRpc('game_leave');
  const cancel = useGameRpc('game_cancel');
  const create = useCreateGame();
  const games = useGroupGames(g.group_id);
  const chat = useSendMessage(g.group_id);
  const meta = gameMeta(g.kind);

  const seats: Seat[] = useMemo(() => g.players.map((pid) => {
    const p = members.data?.find((m) => m.user_id === pid)?.profile;
    return { id: pid, name: p?.display_name ?? 'Friend', avatar_path: p?.avatar_path, avatar_preset: p?.avatar_preset, accent: p?.accent_color };
  }), [g.players, members.data]);
  const mySeat = me ? g.players.indexOf(me) : -1;
  const host = g.players[0] === me;
  const name = (seat: number | undefined) => (seat == null ? 'Someone' : seat === mySeat ? 'You' : seats[seat]?.name.split(' ')[0] ?? 'Friend');

  // Tick so the "hurry up" button appears without needing a new update.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (g.status !== 'playing') return;
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, [g.status]);
  const idleS = (now - new Date(g.updated_at).getTime()) / 1000;

  async function run(a: ActArgs) {
    try {
      return await act.mutateAsync(a);
    } catch (e) {
      if (!isStale(e)) toast(friendlyError(e), 'error');
      return undefined;
    }
  }
  async function simple(m: typeof join, okText?: string) {
    try { await m.mutateAsync(g.id); if (okText) toast(okText, 'success'); } catch (e) { Alert.alert('Hmm', friendlyError(e)); }
  }
  function callFriends() {
    const link = appLink(`/games/${g.id}`);
    chat.send({ kind: 'text', body: `${meta.emoji} ${name(0) === 'You' ? 'I opened' : 'Join'} a ${meta.title} table! Come play 👉 ${link}` });
    toast('Posted in the group chat 📣', 'success');
  }
  function confirmLeave() {
    Alert.alert(g.status === 'playing' ? 'Leave the game?' : 'Leave the table?',
      g.status === 'playing' ? 'You will fold and the others keep playing.' : undefined,
      [{ text: 'Stay', style: 'cancel' }, { text: 'Leave', style: 'destructive', onPress: () => { void simple(leave); if (g.status !== 'playing') router.replace('/games'); } }]);
  }
  async function playAgain() {
    try {
      const id = await create.mutateAsync({ groupId: g.group_id, kind: g.kind });
      router.replace({ pathname: '/games/[id]', params: { id } });
    } catch (e) { Alert.alert('Could not open a table', friendlyError(e)); }
  }

  if (g.status === 'cancelled') {
    return (
      <Card style={{ alignItems: 'center', gap: spacing.sm }}>
        <Text style={{ fontSize: 48, lineHeight: 58 }}>🧹</Text>
        <Text variant="subheading">This table was cleared</Text>
        <Button label="Back to games" onPress={() => router.replace('/games')} />
      </Card>
    );
  }

  if (g.status === 'lobby') {
    const full = g.players.length >= meta.players[1];
    return (
      <View style={{ gap: spacing.md }}>
        <Card style={{ alignItems: 'center', gap: spacing.sm }}>
          <Text style={{ fontSize: 56, lineHeight: 66 }}>{meta.emoji}</Text>
          <Text variant="heading" center>{meta.tagline}</Text>
          <Text variant="caption" color="muted" center>{g.players.length} of {meta.players[1]} seats taken · needs {meta.players[0]}+</Text>
        </Card>
        <View style={{ gap: spacing.sm }}>
          {seats.map((s, i) => (
            <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
              <Avatar name={s.name} path={s.avatar_path} preset={s.avatar_preset} accent={s.accent} size={36} />
              <Text variant="bodyStrong" style={{ flex: 1 }}>{s.id === me ? 'You' : s.name}</Text>
              {i === 0 ? <Text variant="micro" color="muted">HOST 👑</Text> : <Text variant="micro" color="muted">ready ✅</Text>}
            </View>
          ))}
        </View>
        {mySeat < 0 ? (
          <Button label={full ? 'Table is full' : 'Join the table'} icon="enter" disabled={full} loading={join.isPending} onPress={() => void simple(join, 'You are in! 🎉')} />
        ) : host ? (
          <Button label={g.players.length < meta.players[0] ? 'Waiting for friends…' : `Start game (${g.players.length} players)`} icon="play"
            disabled={g.players.length < meta.players[0]} loading={start.isPending} onPress={() => void simple(start)} />
        ) : <Text center color="muted">Waiting for {name(0)} to start… 🍿</Text>}
        {mySeat >= 0 ? (
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button style={{ flex: 1 }} label="Call friends" icon="megaphone" variant="secondary" onPress={callFriends} />
            <Button style={{ flex: 1 }} label="Share link" icon="share-social" variant="secondary" onPress={() => void shareText(`${meta.emoji} Join my ${meta.title} table on ManaBite: ${appLink(`/games/${g.id}`)}`)} />
          </View>
        ) : null}
        <Button label="How to play" variant="ghost" icon="help-circle-outline" onPress={showRules} />
        {mySeat >= 0 ? <Button label={host && g.players.length === 1 ? 'Close table' : 'Leave table'} variant="ghost" onPress={confirmLeave} /> : null}
      </View>
    );
  }

  const s = g.state;
  const props: BoardProps = { game: g, mySeat, hand: hand.data ?? [], seats, busy: act.isPending, act: run };
  const winner = g.winner_id ? g.players.indexOf(g.winner_id) : -1;
  const rematch = g.status === 'done'
    ? (games.data ?? []).find((x) => x.kind === g.kind && x.status === 'lobby' && x.id !== g.id && x.created_at > g.updated_at)
    : undefined;
  const iAmAlive = mySeat >= 0 && s.alive?.[mySeat] !== false;

  return (
    <View style={{ gap: spacing.md }}>
      <PlayerStrip seats={seats} turn={s.turn} alive={s.alive} status={g.status} me={me}
        counts={g.kind === 'dash' ? undefined : s.counts}
        colors={g.kind === 'dash' ? seats.map((_, i) => DASH_COLORS[s.seats?.[i] ?? i] ?? '#D63A22') : undefined}
        badge={g.kind === 'dash' ? (i) => { const t = s.tokens?.[i] ?? []; const served = t.filter((p) => p === 28).length; return served ? `${'🍽️'.repeat(served)} served` : null; } : undefined} />
      <EventLine key={g.version} text={eventLine(g.kind, s.last, name)} />
      <Splash g={g} name={name} />

      {g.status === 'done' ? (
        <Card style={{ alignItems: 'center', gap: spacing.sm }}>
          <Text style={{ fontSize: 56, lineHeight: 80 }}>{winner === mySeat ? '🏆' : '🍛'}</Text>
          <Text variant="title" center>{winner === mySeat ? 'You win! Super star! ⭐' : winner >= 0 ? `${name(winner)} wins!` : 'Game over'}</Text>
          <Text color="muted" center>{winner === mySeat ? 'Treat ivvali ippudu 😄' : 'Next round lo chupinchu! 💪'}</Text>
          {rematch ? (
            <Button label={`Join ${name(g.players.indexOf(rematch.players[0] ?? ''))}'s rematch`} icon="refresh"
              onPress={() => router.replace({ pathname: '/games/[id]', params: { id: rematch.id } })} />
          ) : <Button label="Play again" icon="refresh" loading={create.isPending} onPress={() => void playAgain()} />}
          <Button label="Back to games" variant="ghost" onPress={() => router.replace('/games')} />
        </Card>
      ) : g.kind === 'masala' ? <MasalaBoard {...props} /> : g.kind === 'chili' ? <ChiliBoard {...props} /> : <DashBoard {...props} />}

      {g.status === 'done' && winner === mySeat ? <Confetti message="Winner winner, biryani dinner!" /> : null}

      {g.status === 'playing' && iAmAlive ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' }}>
          {s.turn !== mySeat && idleS > NUDGE_AFTER_S ? (
            <Button label={`Hurry ${name(s.turn)} ⏰`} variant="secondary" size="sm" onPress={async () => { const r = await run({ action: 'nudge' }); if (r) toast('Turn played for them', 'info'); }} />
          ) : null}
          <Button label="Leave game" variant="ghost" size="sm" onPress={confirmLeave} />
        </View>
      ) : null}
      {g.status === 'playing' && host ? <Button label="End game for everyone" variant="ghost" size="sm"
        onPress={() => Alert.alert('End this game?', 'Nobody wins this round.', [{ text: 'Keep playing', style: 'cancel' }, { text: 'End game', style: 'destructive', onPress: () => void simple(cancel) }])} /> : null}
    </View>
  );
}

function EventLine({ text }: { text: string }) {
  const { colors } = useAppTheme();
  const o = useSharedValue(0);
  useEffect(() => { o.value = withTiming(1, { duration: 250 }); }, [o]);
  const st = useAnimatedStyle(() => ({ opacity: o.value, transform: [{ translateY: (1 - o.value) * 6 }] }));
  if (!text) return null;
  return (
    <Animated.View style={[{ alignSelf: 'center', paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: radii.pill, backgroundColor: colors.surfaceAlt, maxWidth: '100%' }, st]}
      accessibilityLiveRegion="polite">
      <Text variant="caption" center>{text}</Text>
    </Animated.View>
  );
}

/** Big moments get a big emoji: bombs, close calls, flipped dosas, wins. */
function Splash({ g, name }: { g: Game; name: (seat: number | undefined) => string }) {
  const { reduceMotion } = useAppTheme();
  const e = g.state.last;
  const big = !e ? null : e.ev === 'boom' ? '💥' : e.ev === 'defuse' ? '😮‍💨' : e.ev === 'capture' ? '🍳' : e.ev === 'serve' ? '🍽️'
    : e.ev === 'win' ? '🏆' : e.ev === 'play' && (e.card === 'W4' || e.card === 'A') ? '🔥' : null;
  const sc = useSharedValue(0);
  const seen = useRef(g.version);
  useEffect(() => {
    if (!big || seen.current === g.version) { seen.current = g.version; return; }
    seen.current = g.version;
    sc.value = reduceMotion ? 0 : withSequence(withSpring(1, { damping: 7 }), withDelay(600, withTiming(0, { duration: 250 })));
  }, [g.version, big, reduceMotion, sc]);
  const st = useAnimatedStyle(() => ({ opacity: sc.value, transform: [{ scale: 0.5 + sc.value }] }));
  if (!big) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', zIndex: 10 }, st]}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={{ fontSize: 120, lineHeight: 140 }}>{big}</Text>
      {e?.seat != null && e.ev === 'boom' ? <Text variant="heading">{name(e.seat)} 🌶️</Text> : null}
    </Animated.View>
  );
}
