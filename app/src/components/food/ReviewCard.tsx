import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StarRating } from '../ui/StarRating';
import { Text } from '../ui/Text';
import { TextField } from '../ui/TextField';
import { ReactionBar } from './ReactionBar';
import { ReportSheet } from './ReportSheet';
import { useAuth } from '@/features/auth/AuthProvider';
import type { GroupMember } from '@/features/groups/hooks';
import { useAddComment, useComments, useDeleteComment } from '@/features/reviews/hooks';
import { friendlyError } from '@/lib/errors';
import { formatDate, relativeTime } from '@/lib/format';
import { spacing } from '@/theme/tokens';

export interface ReviewLike {
  id: string;
  user_id: string;
  body: string | null;
  updated_at: string;
  edited_at: string | null;
  score: number;
  details: { label: string; value: number | null }[];
  verdict?: string | null;
  visited_on?: string | null;
}

export function ReviewCard({ review, kind, groupId, members, isAdmin, onEdit, onDelete }: {
  review: ReviewLike; kind: 'restaurant' | 'dish'; groupId: string; members: Map<string, GroupMember>; isAdmin: boolean;
  onEdit?: () => void; onDelete?: () => void;
}) {
  const { userId } = useAuth();
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useState('');
  const [report, setReport] = useState<null | { type: 'restaurant_review' | 'dish_review' | 'review_comment'; id: string }>(null);
  const comments = useComments(kind, open ? review.id : undefined);
  const add = useAddComment(kind, review.id);
  const del = useDeleteComment(kind, review.id);
  const author = members.get(review.user_id)?.profile;
  const name = review.user_id === userId ? 'You' : author?.display_name ?? 'Former member';
  const mine = review.user_id === userId;

  const confirmDelete = () => Alert.alert('Delete review?', 'Your rating will be removed from the averages.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: onDelete },
  ]);

  return (
    <Card style={{ gap: spacing.sm }}>
      <View style={styles.row}>
        <Avatar name={author?.display_name || name} path={author?.avatar_path} preset={author?.avatar_preset} accent={author?.accent_color} size={36} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{name}{author?.food_title ? <Text variant="caption" color="muted">{`  ·  ${author.food_title}`}</Text> : null}</Text>
          <Text variant="caption" color="muted">
            {relativeTime(review.updated_at)}{review.edited_at ? ' · edited' : ''}{review.visited_on ? ` · visited ${formatDate(review.visited_on)}` : ''}
          </Text>
        </View>
        <StarRating value={review.score} size={14} label={`${name}'s rating`} />
      </View>
      {review.details.some((d) => d.value != null) ? (
        <Text variant="caption" color="muted">{review.details.filter((d) => d.value != null).map((d) => `${d.label} ${d.value}`).join(' · ')}</Text>
      ) : null}
      {review.verdict ? <Text variant="caption">{review.verdict}</Text> : null}
      {review.body ? <Text>{review.body}</Text> : null}
      <ReactionBar targetType={kind === 'restaurant' ? 'restaurant_review' : 'dish_review'} targetId={review.id} include={['helpful', 'fire', 'heart', 'home']} />
      <View style={styles.row}>
        <Button label={open ? 'Hide comments' : 'Comments'} variant="ghost" size="sm" icon="chatbubble-outline" onPress={() => setOpen(!open)} />
        <View style={{ flex: 1 }} />
        {mine && onEdit ? <Button label="Edit" variant="ghost" size="sm" onPress={onEdit} /> : null}
        {(mine || isAdmin) && onDelete ? <Button label="Delete" variant="ghost" size="sm" onPress={confirmDelete} /> : null}
        {!mine ? <Button label="Report" variant="ghost" size="sm" onPress={() => setReport({ type: kind === 'restaurant' ? 'restaurant_review' : 'dish_review', id: review.id })} /> : null}
      </View>
      {open ? (
        <View style={{ gap: spacing.sm }}>
          {comments.data?.map((c) => {
            const who = c.user_id === userId ? 'You' : members.get(c.user_id ?? '')?.profile?.display_name ?? 'Former member';
            return (
              <View key={c.id} style={[styles.comment, c.parent_id ? { marginLeft: spacing.xl } : null]}>
                <Text variant="caption"><Text variant="caption" style={{ fontWeight: '700' }}>{who}</Text>  {c.body}</Text>
                <View style={styles.row}>
                  <Text variant="micro" color="muted">{relativeTime(c.created_at)}</Text>
                  {c.user_id === userId || isAdmin ? <Button label="Delete" variant="ghost" size="sm" onPress={() => del.mutate(c.id)} /> : null}
                  {c.user_id !== userId ? <Button label="Report" variant="ghost" size="sm" onPress={() => setReport({ type: 'review_comment', id: c.id })} /> : null}
                </View>
              </View>
            );
          })}
          <TextField label="Add a comment" value={reply} onChangeText={setReply} maxLength={2000} />
          <Button label="Post comment" size="sm" disabled={!reply.trim()} loading={add.isPending}
            onPress={() => add.mutate({ body: reply }, { onSuccess: () => setReply(''), onError: (e) => Alert.alert("Couldn't post", friendlyError(e)) })} />
        </View>
      ) : null}
      <ReportSheet visible={!!report} onClose={() => setReport(null)} groupId={groupId} targetType={report?.type ?? 'restaurant_review'}
        targetId={report?.id ?? ''} authorId={review.user_id} />
    </Card>
  );
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }, comment: { gap: 2 } });
