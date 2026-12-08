import { goBack } from '@/lib/nav';
import { celebrate } from '@/lib/celebrate';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Alert, toast } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { StarRating } from '@/components/ui/StarRating';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ToggleRow, YesNo } from '@/components/ui/Toggle';
import { useAuth } from '@/features/auth/AuthProvider';
import { useRestaurant, useRestaurantDishes } from '@/features/restaurants/hooks';
import { useRestaurantReviews, useUpsertRestaurantReview, type RestaurantReview as RestaurantReviewRow } from '@/features/reviews/hooks';
import { LoadingState } from '@/components/ui/States';
import { supabase } from '@/lib/supabase';
import { Chip } from '@/components/ui/Chip';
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
  const [visitedToday, setVisitedToday] = useState(false);
  const [moreDims, setMoreDims] = useState(!!existing && DIMS.some((d) => existing[d.key] != null));
  const dishes = useRestaurantDishes(id);
  const { userId } = useAuth();
  const [ordered, setOrdered] = useState<Record<string, number | null>>({});
  const toggleDish = (did: string) => setOrdered((o) => { const n = { ...o }; if (did in n) delete n[did]; else n[did] = null; return n; });

  const submit = async () => {
    if (!overall) return;
    try {
      const result = await save.mutateAsync({ overall, ...dims, body: body.trim() || null, would_visit_again: again,
        visited_on: visitedToday ? todayISO() : existing?.visited_on ?? null });
      const rated = Object.entries(ordered).filter(([, v]) => v != null);
      if (rated.length) {
        const { error } = await supabase.from('dish_reviews').upsert(rated.map(([dish_id, taste]) => ({ dish_id, user_id: userId!, taste })) as never, { onConflict: 'dish_id,user_id' });
        if (error) toast("Review saved, but some dish ratings didn't save", 'error');
      }
      if (result === 'queued') Alert.alert('Saved on your phone', 'No connection right now. We\'ll post your review automatically when you\'re back online.');
      celebrate(overall === 5 ? 'rating5' : 'success');
      goBack(router);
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
        <IconButton icon="close" label="Close" onPress={() => goBack(router)} />
      </View>
      <Text variant="caption" color="muted">This is the restaurant rating. Rate individual dishes on each dish's page.</Text>
      <Card style={{ gap: spacing.md, alignItems: 'center' }}>
        <Text variant="subheading">Overall experience *</Text>
        <StarRating value={overall} onChange={setOverall} size={40} label="Overall experience" testID="overall" />
        {overall ? <Text color="primary" variant="bodyStrong">{ratingWord(overall)}</Text> : null}
      </Card>
      <Card style={{ gap: spacing.md }}>
        <YesNo label="Would you visit again?" value={again} onChange={setAgain} />
        <TextField label="Your review (optional)" value={body} onChangeText={setBody} multiline maxLength={4000}
          placeholder="Telugu, English or both — whatever you like 🙂" />
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Text variant="subheading">What did you order?</Text>
        {dishes.data?.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {dishes.data.map((d) => <Chip key={d.id} label={d.name ?? 'Dish'} selected={d.id! in ordered} onPress={() => toggleDish(d.id!)} />)}
          </View>
        ) : <Text color="muted" variant="caption">No dishes saved here yet.</Text>}
        {Object.keys(ordered).map((did) => (
          <View key={did} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
            <Text style={{ flex: 1 }} numberOfLines={1}>{dishes.data?.find((d) => d.id === did)?.name}</Text>
            <StarRating value={ordered[did] ?? null} onChange={(v) => setOrdered({ ...ordered, [did]: v })} size={24} label="Dish rating" />
          </View>
        ))}
        <Button label="Add a dish I tried" icon="add" variant="ghost" size="sm" style={{ alignSelf: 'flex-start' }}
          onPress={() => router.push({ pathname: '/add/dish', params: { restaurantId: id } })} />
      </Card>

      <Button label={moreDims ? 'Hide detailed ratings' : 'Rate food, service, ambience…'} variant="ghost" size="sm" icon={moreDims ? 'chevron-up' : 'chevron-down'} onPress={() => setMoreDims(!moreDims)} />
      {moreDims ? (
        <Card style={{ gap: spacing.md }}>
          {DIMS.map((d) => (
            <View key={d.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
              <Text style={{ flex: 1 }}>{d.label}</Text>
              <StarRating value={dims[d.key]} onChange={(v) => setDims({ ...dims, [d.key]: v })} size={24} label={d.label} />
            </View>
          ))}
        </Card>
      ) : null}
      <ToggleRow label="I'm visiting today" hint="Adds a visit to your timeline" value={visitedToday} onChange={setVisitedToday} />
      <Button label={existing ? 'Update review' : 'Post review'} onPress={submit} disabled={!overall} loading={save.isPending} testID="review-submit" />
    </Screen>
  );
}
