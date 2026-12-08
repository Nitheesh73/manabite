import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { goBack } from '@/lib/nav';
import { Alert } from '@/components/ui/Dialog';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PollOptionBar } from '@/components/food/PollOptionBar';
import { Confetti } from '@/components/motion/Confetti';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useActiveGroup, useGroupMembers } from '@/features/groups/hooks';
import { useClosePoll, usePoll, useVote } from '@/features/polls/hooks';
import { useRestaurant } from '@/features/restaurants/hooks';
import { friendlyError } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import { directionsUrl } from '@/lib/geo';
import { isPollOpen, pollDeadline, summarizePoll } from '@/lib/polls';
import { spacing } from '@/theme/tokens';

function Decided({ grId, label }: { grId: string | null; label: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const r = useRestaurant(grId ?? undefined);
  return (
    <Animated.View entering={FadeIn}>
      <Card style={{ gap: spacing.sm, alignItems: 'center' }}>
        <Text variant="caption" color="muted">{t('poll.decided')}</Text>
        <Text variant="title" style={{ textAlign: 'center' }}>🎉 {label}</Text>
        {r.data ? (
          <View style={styles.row}>
            <Button label={t('poll.openPlace')} size="sm" variant="secondary" onPress={() => router.push({ pathname: '/restaurant/[id]', params: { id: r.data.id! } })} />
            <Button label={t('common.directions')} size="sm" icon="navigate" onPress={() => void Linking.openURL(directionsUrl({ ...r.data, name: r.data.name ?? label }, Platform.OS === 'ios' ? 'apple' : 'google'))} />
          </View>
        ) : null}
      </Card>
    </Animated.View>
  );
}

export default function PollScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const { group } = useActiveGroup();
  const members = useGroupMembers(group?.id);
  const poll = usePoll(id);
  const vote = useVote(id);
  const close = useClosePoll(id, group?.id);

  const memberMap = useMemo(() => new Map((members.data ?? []).map((m) => [m.user_id, m])), [members.data]);
  if (poll.error) return <Screen><ErrorState error={poll.error} onRetry={() => poll.refetch()} /></Screen>;
  if (!poll.data) return <Screen><LoadingState /></Screen>;

  const p = poll.data.poll;
  const s = summarizePoll(poll.data.results, userId);
  const open = isPollOpen(p);
  const canClose = open && (p.created_by === userId || group?.role === 'owner' || group?.role === 'admin');
  const winner = !open && s.leaders.length === 1 ? s.leaders[0] : null;
  const creator = p.created_by ? memberMap.get(p.created_by)?.profile?.display_name : null;
  const deadline = pollDeadline(p.closes_at, p.closed_at);

  const onVote = (optionId: string, mine: boolean) =>
    vote.mutate({ optionId, on: !mine }, { onError: (e) => Alert.alert(t('poll.voteFailed'), friendlyError(e)) });

  return (
    <Screen edges={[]}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <Text variant="caption" color="muted" style={{ flex: 1 }}>{creator ? t('poll.by', { name: creator }) : ''}</Text>
        {deadline ? <Text variant="caption" color={open ? 'primary' : 'muted'}>{deadline}</Text> : null}
      </SafeAreaView>
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.xs }}>
          <Text variant="title" accessibilityRole="header">{p.title}</Text>
          {p.scheduled_for ? <Text color="muted">🗓️ {formatDate(p.scheduled_for, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</Text> : null}
          <Text variant="caption" color="muted">
            {t('poll.voters', { count: s.voters })}{p.allow_multiple ? ` · ${t('poll.multiShort')}` : ''}{open && s.tie ? ` · ${t('poll.tie')}` : ''}
          </Text>
        </View>

        {winner ? <Decided grId={winner.group_restaurant_id} label={winner.label ?? ''} /> : null}
        {!open && s.tie ? <Card><Text>{t('poll.closedTie')}</Text></Card> : null}

        <View style={{ gap: spacing.sm }} accessibilityRole="radiogroup">
          {s.options.map((o) => (
            <View key={o.option_id} style={{ gap: spacing.xs }}>
              <PollOptionBar label={o.label ?? ''} pct={o.pct} count={o.vote_count ?? 0} mine={o.mine} leading={o.leading}
                disabled={!open} onPress={() => onVote(o.option_id!, o.mine)}
                trailing={o.group_restaurant_id ? <IconButton icon="information-circle-outline" label={`Open ${o.label}`}
                  onPress={() => router.push({ pathname: '/restaurant/[id]', params: { id: o.group_restaurant_id! } })} /> : null} />
              {o.voter_ids?.length ? (
                <View style={[styles.row, { paddingLeft: spacing.md }]} accessibilityLabel={`Voted: ${o.voter_ids.map((v) => memberMap.get(v)?.profile?.display_name ?? 'member').join(', ')}`}>
                  {o.voter_ids.slice(0, 8).map((v) => {
                    const m = memberMap.get(v)?.profile;
                    return <Avatar key={v} name={m?.display_name ?? '?'} path={m?.avatar_path} preset={m?.avatar_preset} accent={m?.accent_color} size={22} />;
                  })}
                  {o.voter_ids.length > 8 ? <Text variant="caption" color="muted">+{o.voter_ids.length - 8}</Text> : null}
                </View>
              ) : null}
            </View>
          ))}
        </View>

        {open ? <Text variant="caption" color="muted">{p.allow_multiple ? t('poll.hintMulti') : t('poll.hintSingle')}</Text> : null}
        {canClose ? (
          <Button label={t('poll.closeNow')} variant="secondary" icon="lock-closed" loading={close.isPending}
            onPress={() => Alert.alert(t('poll.closeConfirm'), undefined, [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('poll.closeNow'), onPress: () => close.mutate(undefined, { onError: (e) => Alert.alert(friendlyError(e)) }) },
            ])} />
        ) : null}
      </View>
      {winner ? <Confetti /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
});
