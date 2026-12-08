import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { StarRating } from '@/components/ui/StarRating';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ToggleRow, YesNo } from '@/components/ui/Toggle';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRestaurant } from '@/features/restaurants/hooks';
import { useRestaurantReviews, useUpsertRestaurantReview, type RestaurantReview as RestaurantReviewRow } from '@/features/reviews/hooks';
import { LoadingState } from '@/components/ui/States';
import { friendlyError } from '@/lib/errors';
import { todayISO } from '@/lib/format';
import { ratingWord } from '@/lib/ratings';
import { spacing } from '@/theme/tokens';

type Dim = 'food' | 'service' | 'ambience' | 'cleanliness' | 'value';
const DIMS: { key: Dim; label: string }[] = [
  { key: 'food', label: 'Food quality' }, { key: 'service', label: 'Service' }, { key: 'ambience', label: 'Ambience' },
  { key: 'cleanliness', label: 'Cleanliness' }, { key: 'value', label: 'Value for money' },
];

export default function RestaurantReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const reviews = useRestaurantReviews(id);
  if (reviews.isLoading) return <LoadingState />;
  const existing = reviews.data?.find((x) => x.user_id === userId);
  return <ReviewForm key={existing?.id ?? 'new'} id={id} existing={existing} />;
}

function ReviewForm({ id, existing }: { id: string; existing?: RestaurantReviewRow }) {
  const router = useRouter();
  const r = useRestaurant(id);
  const save = useUpsertRestaurantReview(id);
  const [overall, setOverall] = useState<number | null>(existing?.overall ?? null);
  const [dims, setDims] = useState<Record<Dim, number | null>>({ food: existing?.food ?? null, service: existing?.service ?? null,
    ambience: existing?.ambience ?? null, cleanliness: existing?.cleanliness ?? null, value: existing?.value ?? null });
  const [body, setBody] = useState(existing?.body ?? '');
  const [again, setAgain] = useState<boolean | null>(existing?.would_visit_again ?? null);
  const [visitedToday, setVisitedToday] = useState(!existing);

  const submit = async () => {
    if (!overall) return;
    try {
      const result = await save.mutateAsync({ overall, ...dims, body: body.trim() || null, would_visit_again: again,
        visited_on: visitedToday ? todayISO() : existing?.visited_on ?? null });
      if (result === 'queued') Alert.alert('Saved on your phone', 'No connection right now. We\'ll post your review automatically when you\'re back online.');
      router.back();
    } catch (e) {
      Alert.alert("Couldn't save your review", friendlyError(e));
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text variant="caption" color="muted">{existing ? 'Edit your review' : 'Rate the restaurant'}</Text>
          <Text variant="title" numberOfLines={2}>{r.data?.name}{r.data?.branch_name ? ` · ${r.data.branch_name}` : ''}</Text>
        </View>
        <IconButton icon="close" label="Close" onPress={() => router.back()} />
      </View>
      <Text variant="caption" color="muted">This is the restaurant rating. Rate individual dishes on each dish's page.</Text>
      <Card style={{ gap: spacing.md, alignItems: 'center' }}>
        <Text variant="subheading">Overall experience *</Text>
        <StarRating value={overall} onChange={setOverall} size={40} label="Overall experience" testID="overall" />
        {overall ? <Text color="primary" variant="bodyStrong">{ratingWord(overall)}</Text> : null}
      </Card>
      <Card style={{ gap: spacing.md }}>
        {DIMS.map((d) => (
          <View key={d.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
            <Text style={{ flex: 1 }}>{d.label}</Text>
            <StarRating value={dims[d.key]} onChange={(v) => setDims({ ...dims, [d.key]: v })} size={24} label={d.label} />
          </View>
        ))}
      </Card>
      <Card style={{ gap: spacing.md }}>
        <YesNo label="Would you visit again?" value={again} onChange={setAgain} />
        <ToggleRow label="I visited today" value={visitedToday} onChange={setVisitedToday} />
        <TextField label="Your review (optional)" value={body} onChangeText={setBody} multiline maxLength={4000}
          placeholder="Telugu, English or both — whatever you like 🙂" />
      </Card>
      <Button label={existing ? 'Update review' : 'Post review'} onPress={submit} disabled={!overall} loading={save.isPending} testID="review-submit" />
    </Screen>
  );
}
