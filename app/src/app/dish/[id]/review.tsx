import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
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
import { useDishReviews, useUpsertDishReview } from '@/features/reviews/hooks';
import { friendlyError } from '@/lib/errors';
import { todayISO } from '@/lib/format';
import { ratingWord } from '@/lib/ratings';
import type { Enums } from '@/lib/supabase';
import { spacing } from '@/theme/tokens';

export default function DishReviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { userId } = useAuth();
  const dish = useDish(id);
  const reviews = useDishReviews(id);
  const save = useUpsertDishReview(id);
  const existing = reviews.data?.find((r) => r.user_id === userId);
  const [taste, setTaste] = useState<number | null>(null);
  const [authenticity, setAuth] = useState<number | null>(null);
  const [portion, setPortion] = useState<number | null>(null);
  const [value, setValue] = useState<number | null>(null);
  const [spice, setSpice] = useState<Enums<'spice_feel'> | null>(null);
  const [again, setAgain] = useState<boolean | null>(null);
  const [body, setBody] = useState('');
  const [today, setToday] = useState(true);

  useEffect(() => {
    if (!existing) return;
    setTaste(existing.taste); setAuth(existing.authenticity); setPortion(existing.portion); setValue(existing.value);
    setSpice(existing.spice_feel); setAgain(existing.would_order_again); setBody(existing.body ?? ''); setToday(false);
  }, [existing]);

  const submit = async () => {
    if (!taste) return;
    try {
      await save.mutateAsync({ taste, authenticity, portion, value, spice_feel: spice, would_order_again: again, body: body.trim() || null,
        last_ordered_on: today ? todayISO() : existing?.last_ordered_on ?? null });
      router.back();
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
        <IconButton icon="close" label="Close" onPress={() => router.back()} />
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
