import { goBack } from '@/lib/nav';
import { celebrate } from '@/lib/celebrate';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { StarRating } from '@/components/ui/StarRating';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ToggleRow, YesNo } from '@/components/ui/Toggle';
import { useAuth } from '@/features/auth/AuthProvider';
import { useDish } from '@/features/dishes/hooks';
import { useDishReviews, useUpsertDishReview, type DishReview } from '@/features/reviews/hooks';
import { LoadingState } from '@/components/ui/States';
import { friendlyError } from '@/lib/errors';
import { todayISO } from '@/lib/format';
import { ratingWord } from '@/lib/ratings';
import type { Enums } from '@/lib/supabase';
import { spacing } from '@/theme/tokens';

export default function DishReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const reviews = useDishReviews(id);
  if (reviews.isLoading) return <LoadingState />;
  const existing = reviews.data?.find((r) => r.user_id === userId);
  return <DishReviewForm key={existing?.id ?? 'new'} id={id} existing={existing} />;
}

function DishReviewForm({ id, existing }: { id: string; existing?: DishReview }) {
  const router = useRouter();
  const dish = useDish(id);
  const save = useUpsertDishReview(id);
  const [taste, setTaste] = useState<number | null>(existing?.taste ?? null);
  const [authenticity, setAuth] = useState<number | null>(existing?.authenticity ?? null);
  const [portion, setPortion] = useState<number | null>(existing?.portion ?? null);
  const [value, setValue] = useState<number | null>(existing?.value ?? null);
  const [spice, setSpice] = useState<Enums<'spice_feel'> | null>(existing?.spice_feel ?? null);
  const [again, setAgain] = useState<boolean | null>(existing?.would_order_again ?? null);
  const [body, setBody] = useState(existing?.body ?? '');
  const [today, setToday] = useState(!existing);

  const submit = async () => {
    if (!taste) return;
    try {
      const result = await save.mutateAsync({ taste, authenticity, portion, value, spice_feel: spice, would_order_again: again, body: body.trim() || null,
        last_ordered_on: today ? todayISO() : existing?.last_ordered_on ?? null });
      if (result === 'queued') Alert.alert('Saved on your phone', 'No connection right now. We\'ll post your rating automatically when you\'re back online.');
      celebrate(taste === 5 ? 'rating5' : 'success');
      goBack(router);
    } catch (e) {
      Alert.alert("Couldn't save your rating", friendlyError(e));
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text variant="caption" color="muted">{existing ? 'Edit your dish rating' : 'Rate the dish'}</Text>
          <Text variant="title" numberOfLines={2}>{dish.data?.name}</Text>
          <Text variant="caption" color="muted">{dish.data?.restaurant_name}</Text>
        </View>
        <IconButton icon="close" label="Close" onPress={() => goBack(router)} />
      </View>
      <Card style={{ gap: spacing.md, alignItems: 'center' }}>
        <Text variant="subheading">Overall taste *</Text>
        <StarRating value={taste} onChange={setTaste} size={40} label="Overall taste" testID="taste" />
        {taste ? <Text color="primary" variant="bodyStrong">{ratingWord(taste)}</Text> : null}
      </Card>
      <Card style={{ gap: spacing.md }}>
        {([['Authenticity', authenticity, setAuth], ['Portion size', portion, setPortion], ['Value for money', value, setValue]] as const).map(([label, v, set]) => (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ flex: 1 }}>{label}</Text>
            <StarRating value={v} onChange={set} size={24} label={label} />
          </View>
        ))}
        <Text>Spice for you</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
          {([['too_mild', 'Inka konchem spicy!'], ['just_right', 'Just right'], ['too_spicy', 'Too spicy 🥵']] as const).map(([k, l]) => (
            <Chip key={k} label={l} selected={spice === k} onPress={() => setSpice(spice === k ? null : k)} />
          ))}
        </View>
      </Card>
      <Card style={{ gap: spacing.md }}>
        <YesNo label="Would you order it again?" value={again} onChange={setAgain} />
        <ToggleRow label="I had it today" value={today} onChange={setToday} />
        <TextField label="Comment (optional)" value={body} onChangeText={setBody} multiline maxLength={4000} />
      </Card>
      <Button label={existing ? 'Update rating' : 'Post rating'} onPress={submit} disabled={!taste} loading={save.isPending} />
    </Screen>
  );
}
