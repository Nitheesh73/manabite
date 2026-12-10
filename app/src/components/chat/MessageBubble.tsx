import { Enter } from '../motion/Enter';
import { Image } from 'expo-image';
import { isGifMessage } from '@/lib/gif';
import { useRouter } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { RatingBadge } from '../ui/RatingBadge';
import { Text } from '../ui/Text';
import type { GroupMember } from '@/features/groups/hooks';
import { useSignedUrl } from '@/features/media/useSignedUrl';
import { useDish } from '@/features/dishes/hooks';
import { useRestaurant } from '@/features/restaurants/hooks';
import { usePoll, useVote } from '@/features/polls/hooks';
import { isPollOpen, pollDeadline, summarizePoll } from '@/lib/polls';
import { PollOptionBar } from '../food/PollOptionBar';
import type { Message } from '@/features/chat/hooks';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';
import { hasPhysicalKeyboard } from '@/lib/enterToSend';

const CLICK_OPENS_MENU = hasPhysicalKeyboard();

export interface ChatItem {
  key: string;
  message: Message | null; // null for pending outbox items
  pending?: { status: 'sending' | 'failed'; clientId: string; localImageUri?: string | null };
  senderId: string | null;
  body: string | null;
  kind: Message['kind'];
  createdAt: string;
  replyToId?: string | null;
  refGroupRestaurantId?: string | null;
  refDishId?: string | null;
  refPollId?: string | null;
  attachmentPath?: string | null;
}

function SharedRestaurant({ id }: { id: string }) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const r = useRestaurant(id);
  if (!r.data) return <Text variant="caption" color="muted">Shared a place</Text>;
  return (
    <Pressable onPress={() => router.push({ pathname: '/restaurant/[id]', params: { id } })} accessibilityRole="link"
      accessibilityLabel={`Shared restaurant ${r.data.name}`} style={[styles.share, { backgroundColor: colors.surfaceAlt }]}>
      <Text variant="bodyStrong">🏠 {r.data.name}{r.data.branch_name ? ` · ${r.data.branch_name}` : ''}</Text>
      <Text variant="caption" color="muted">{[r.data.city_name, r.data.region_code].filter(Boolean).join(', ')}</Text>
      <RatingBadge avg={r.data.avg_overall} count={r.data.review_count} kind="restaurant" compact />
    </Pressable>
  );
}

function SharedDish({ id }: { id: string }) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const d = useDish(id);
  if (!d.data) return <Text variant="caption" color="muted">Shared a dish</Text>;
  return (
    <Pressable onPress={() => router.push({ pathname: '/dish/[id]', params: { id } })} accessibilityRole="link"
      accessibilityLabel={`Shared dish ${d.data.name}`} style={[styles.share, { backgroundColor: colors.surfaceAlt }]}>
      <Text variant="bodyStrong">🍛 {d.data.name}</Text>
      <Text variant="caption" color="muted">{d.data.restaurant_name} · {d.data.city_name}</Text>
      <RatingBadge avg={d.data.avg_taste} count={d.data.review_count} kind="dish" compact />
    </Pressable>
  );
}

function SharedPoll({ id, myId }: { id: string; myId: string }) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const poll = usePoll(id);
  const vote = useVote(id);
  if (!poll.data) return <Text variant="caption" color="muted">🗳️ Poll</Text>;
  const p = poll.data.poll;
  const s = summarizePoll(poll.data.results, myId);
  const open = isPollOpen(p);
  const deadline = pollDeadline(p.closes_at, p.closed_at);
  return (
    <View style={[styles.share, styles.poll, { backgroundColor: colors.surface }]}>
      <Text variant="bodyStrong">🗳️ {p.title}</Text>
      <Text variant="micro" color="muted">{[deadline, `${s.voters} voted`].filter(Boolean).join(' · ')}</Text>
      {s.options.slice(0, 4).map((o) => (
        <PollOptionBar key={o.option_id} compact label={o.label ?? ''} pct={o.pct} count={o.vote_count ?? 0} mine={o.mine} leading={o.leading}
          disabled={!open} onPress={() => vote.mutate({ optionId: o.option_id!, on: !o.mine })} />
      ))}
      <Button label={s.options.length > 4 ? `See all ${s.options.length} options` : 'Open poll'} size="sm" variant="ghost"
        onPress={() => router.push({ pathname: '/poll/[id]', params: { id } })} />
    </View>
  );
}

function Photo({ path, local }: { path?: string | null; local?: string | null }) {
  const url = useSignedUrl('media', path ?? null);
  const uri = local ?? url;
  if (!uri) return <View style={styles.photo} />;
  return <Image source={{ uri }} style={styles.photo} contentFit="cover" transition={150} accessibilityLabel="Photo" />;
}

export const MessageBubble = memo(function MessageBubble({ item, mine, member, showAuthor, replyTo, reactions, myId, onLongPress, onRetry, onReact, renderBody }: {
  item: ChatItem; mine: boolean; member?: GroupMember; showAuthor: boolean; replyTo?: ChatItem | null;
  reactions?: { emoji: string; users: string[] }[]; myId: string;
  onLongPress: (i: ChatItem) => void; onRetry: (clientId: string) => void; onReact: (messageId: string, emoji: string, on: boolean) => void;
  renderBody: (body: string) => React.ReactNode;
}) {
  const { colors, accent, reduceMotion } = useAppTheme();
  const deleted = !!item.message?.deleted_at;
  const name = member?.profile?.display_name ?? 'Former member';
  const time = new Date(item.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const a11y = `${mine ? 'You' : name}${member?.profile?.food_title ? `, ${member.profile.food_title}` : ''}: ${deleted ? 'message deleted' : item.body ?? item.kind}. ${time}${item.pending?.status === 'failed' ? '. Not sent' : ''}`;
  return (
    <Enter from="down" duration={reduceMotion ? 0 : 180} style={[styles.row, mine && { justifyContent: 'flex-end' }]}>
      {!mine ? (showAuthor ? <Avatar name={name} path={member?.profile?.avatar_path} preset={member?.profile?.avatar_preset} accent={member?.profile?.accent_color} size={30} /> : <View style={{ width: 30 }} />) : null}
      <View style={{ maxWidth: '78%', gap: 2 }}>
        {showAuthor && !mine ? <Text variant="micro" color="muted">{name}{member?.profile?.food_title ? ` · ${member.profile.food_title}` : ''}</Text> : null}
        <Pressable onLongPress={() => !deleted && onLongPress(item)} delayLongPress={250} accessibilityLabel={a11y}
          // Laptops have no long press: a click opens the same reply/react menu.
          onPress={CLICK_OPENS_MENU ? () => !deleted && onLongPress(item) : undefined}
          accessibilityHint={deleted ? undefined : CLICK_OPENS_MENU ? 'Click for reply, reactions and more' : 'Long press for reply, reactions and more'}
          style={[styles.bubble, mine ? { backgroundColor: accent, borderBottomRightRadius: 4 } : { backgroundColor: colors.elevated, borderBottomLeftRadius: 4, borderColor: colors.border, borderWidth: StyleSheet.hairlineWidth },
            (item.kind === 'image' || isGifMessage(item.body)) && { padding: 4 },
            item.pending && { opacity: 0.75 }]}>
          {replyTo ? (
            <View style={[styles.reply, { borderColor: mine ? colors.onPrimary : accent }]}>
              <Text variant="caption" numberOfLines={2} style={{ color: mine ? colors.onPrimary : colors.textMuted }}>{replyTo.body ?? 'Attachment'}</Text>
            </View>
          ) : null}
          {item.message?.pinned_at ? <Text variant="micro" style={{ color: mine ? colors.onPrimary : colors.textMuted }}>📌 Pinned</Text> : null}
          {deleted ? <Text variant="caption" style={{ fontStyle: 'italic', color: mine ? colors.onPrimary : colors.textMuted }}>Message deleted</Text> : (
            <>
              {item.kind === 'image' ? <Photo path={item.attachmentPath} local={item.pending?.localImageUri} /> : null}
              {item.refGroupRestaurantId ? <SharedRestaurant id={item.refGroupRestaurantId} /> : null}
              {item.refDishId ? <SharedDish id={item.refDishId} /> : null}
              {item.refPollId ? <SharedPoll id={item.refPollId} myId={myId} /> : null}
              {item.body && isGifMessage(item.body) ? <Image source={{ uri: item.body.trim() }} style={styles.photo} contentFit="cover" accessibilityLabel="GIF" /> : null}
              {item.body && !item.refPollId && !isGifMessage(item.body) ? <Text style={{ color: mine ? colors.onPrimary : colors.text }}>{renderBody(item.body)}</Text> : null}
            </>
          )}
          <Text variant="micro" style={{ color: mine ? colors.onPrimary : colors.textMuted, alignSelf: 'flex-end', opacity: 0.8 }}>
            {item.message?.edited_at && !deleted ? 'edited · ' : ''}{item.pending ? (item.pending.status === 'failed' ? 'Not sent' : 'Sending…') : time}
          </Text>
        </Pressable>
        {item.pending?.status === 'failed' ? <Button label="Retry" size="sm" variant="ghost" icon="refresh" onPress={() => onRetry(item.pending!.clientId)} /> : null}
        {reactions?.length ? (
          <View style={[styles.reactions, mine && { alignSelf: 'flex-end' }]}>
            {reactions.map((r) => {
              const on = r.users.includes(myId);
              return (
                <Animated.View key={r.emoji} entering={reduceMotion ? undefined : ZoomIn.springify()}>
                  <Pressable onPress={() => item.message && onReact(item.message.id, r.emoji, !on)} accessibilityRole="togglebutton"
                    accessibilityState={{ selected: on }} accessibilityLabel={`${r.emoji} ${r.users.length}`}
                    style={[styles.react, { backgroundColor: on ? colors.surfaceAlt : colors.surface, borderColor: on ? accent : colors.border }]}>
                    <Text variant="caption">{r.emoji} {r.users.length}</Text>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        ) : null}
      </View>
    </Enter>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, paddingHorizontal: spacing.md, marginVertical: 2 },
  bubble: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.lg, gap: 4 },
  reply: { borderLeftWidth: 3, paddingLeft: spacing.sm, opacity: 0.85 },
  photo: { width: 220, height: 220, borderRadius: radii.md, backgroundColor: 'rgba(0,0,0,0.08)' },
  share: { padding: spacing.sm, borderRadius: radii.md, gap: 2, minWidth: 200 },
  poll: { gap: spacing.xs, minWidth: 250 },
  reactions: { flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  react: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radii.pill, borderWidth: 1, minHeight: 28, justifyContent: 'center' },
});
