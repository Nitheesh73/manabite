import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Enter } from '@/components/motion/Enter';
import { Card } from '@/components/ui/Card';
import { Alert } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { ScalePressable } from '@/components/ui/Pressable';
import { Screen } from '@/components/ui/Screen';
import { EmptyState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useCreateGame, useGroupGames } from '@/features/games/hooks';
import { useActiveGroup, useGroupMembers } from '@/features/groups/hooks';
import { friendlyError } from '@/lib/errors';
import { GAMES, gameMeta, type GameKind } from '@/lib/games';
import { goBack } from '@/lib/nav';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

export default function GamesHub() {
  const router = useRouter();
  const { userId } = useAuth();
  const { colors, accent } = useAppTheme();
  const { group } = useActiveGroup();
  const games = useGroupGames(group?.id);
  const members = useGroupMembers(group?.id);
  const create = useCreateGame();
  const nameOf = (id: string | null) => {
    if (id === userId) return 'You';
    return members.data?.find((m) => m.user_id === id)?.profile?.display_name?.split(' ')[0] ?? 'A friend';
  };

  const live = (games.data ?? []).filter((g) => g.status === 'lobby' || g.status === 'playing');
  const recent = (games.data ?? []).filter((g) => g.status === 'done' && g.winner_id).slice(0, 5);

  async function open(kind: GameKind) {
    if (!group) return;
    try {
      const id = await create.mutateAsync({ groupId: group.id, kind });
      router.push({ pathname: '/games/[id]', params: { id } });
    } catch (e) {
      Alert.alert('Could not open a table', friendlyError(e));
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">Game night 🎲</Text>
      </View>
      <Text color="muted">Play live with {group?.name ?? 'your group'}. Open a table, call your friends, and may the spiciest win.</Text>

      {live.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text variant="heading">Tables open now</Text>
          {live.map((g) => {
            const meta = gameMeta(g.kind);
            const seated = userId ? g.players.includes(userId) : false;
            return (
              <ScalePressable key={g.id} onPress={() => router.push({ pathname: '/games/[id]', params: { id: g.id } })}
                accessibilityLabel={`${meta.title}, ${g.status === 'lobby' ? 'waiting for players' : 'in progress'}`}>
                <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 2, borderColor: seated ? accent : colors.border }}>
                  <Text style={{ fontSize: 30, lineHeight: 38 }}>{meta.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text variant="subheading">{meta.title}</Text>
                    <Text variant="caption" color="muted" numberOfLines={1}>
                      {g.status === 'lobby' ? `${nameOf(g.players[0] ?? null)} is waiting · ${g.players.length}/${meta.players[1]} seated` : `${g.players.map(nameOf).join(', ')} playing`}
                    </Text>
                  </View>
                  <View style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radii.pill, backgroundColor: g.status === 'lobby' ? accent : colors.surfaceAlt }}>
                    <Text variant="micro" style={{ color: g.status === 'lobby' ? '#FFF' : colors.text }}>{g.status === 'lobby' ? (seated ? 'Seated' : 'Join') : seated ? 'Resume' : 'Watch'}</Text>
                  </View>
                </Card>
              </ScalePressable>
            );
          })}
        </View>
      ) : null}

      <Text variant="heading">Start a game</Text>
      {GAMES.map((g, i) => (
        <Enter key={g.kind} delay={i * 70}>
          <ScalePressable onPress={() => void open(g.kind)} disabled={create.isPending} accessibilityLabel={`Open a ${g.title} table`}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: `${accent}1F`, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 30, lineHeight: 38 }}>{g.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="subheading">{g.title}</Text>
                <Text variant="caption" color="muted">{g.tagline}</Text>
                <Text variant="micro" style={{ color: accent, marginTop: 2 }}>{g.players[0]}-{g.players[1]} players · open a table →</Text>
              </View>
            </Card>
          </ScalePressable>
        </Enter>
      ))}

      {recent.length ? (
        <View style={{ gap: spacing.xs }}>
          <Text variant="heading">Hall of fame 🏆</Text>
          {recent.map((g) => (
            <Text key={g.id} variant="caption" color="muted">{gameMeta(g.kind).emoji} {nameOf(g.winner_id)} won {gameMeta(g.kind).title}</Text>
          ))}
        </View>
      ) : !live.length && games.isSuccess ? (
        <EmptyState emoji="🎲" title="No games yet" body="Open a table above, then tap Call friends so the group gets a link." />
      ) : null}
    </Screen>
  );
}
