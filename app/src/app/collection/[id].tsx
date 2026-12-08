import { useTranslation } from 'react-i18next';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { goBack } from '@/lib/nav';
import { Alert } from '@/components/ui/Dialog';
import { DishTile } from '@/components/food/DishTile';
import { RestaurantCard } from '@/components/food/RestaurantCard';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { useCollectionDetail, useCollectionItem, useDeleteCollection } from '@/features/collections/hooks';
import { friendlyError } from '@/lib/errors';
import { spacing } from '@/theme/tokens';

export default function CollectionScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { userId } = useAuth();
  const q = useCollectionDetail(id);
  const del = useDeleteCollection();
  const item = useCollectionItem();
  if (q.isLoading) return <LoadingState />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const { collection: c, restaurants, dishes } = q.data;
  const mine = c.owner_id === userId;
  const canEdit = mine || c.is_collaborative;
  const empty = restaurants.length + dishes.length === 0;
  const remove = (target: { group_restaurant_id?: string; dish_id?: string }, label: string) =>
    Alert.alert(`Remove ${label}?`, undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => item.mutate({ collectionId: c.id, target, on: false }) }]);

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: `${c.emoji ?? ''} ${c.name}`.trim() }} />
      {c.description ? <Text color="muted">{c.description}</Text> : null}
      <Text variant="caption" color="muted">{c.visibility === 'group' ? (c.is_collaborative ? 'Shared · everyone can add' : 'Shared with group') : 'Only you can see this'}</Text>
      {empty ? <EmptyState emoji={c.emoji ?? '📁'} title={t('coll.nothingHere')} body={t('coll.nothingBody')} /> : null}
      {restaurants.map((r) => (
        <View key={r.id} style={{ gap: spacing.xs }}>
          <RestaurantCard item={r} />
          {canEdit ? <Button label={t('coll.remove')} size="sm" variant="secondary" onPress={() => remove({ group_restaurant_id: r.id! }, r.name ?? 'place')} /> : null}
        </View>
      ))}
      {dishes.map((d) => (
        <View key={d.id} style={{ gap: spacing.xs }}>
          <DishTile dish={d} />
          {canEdit ? <Button label={t('coll.remove')} size="sm" variant="secondary" onPress={() => remove({ dish_id: d.id! }, d.name ?? 'dish')} /> : null}
        </View>
      ))}
      {mine && !c.system_key ? (
        <Button label={t('coll.deleteIt')} variant="secondary" icon="trash-outline" onPress={() => Alert.alert('Delete this collection?', 'The places and dishes stay in the group.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: () => del.mutate(c.id, { onSuccess: () => goBack(router), onError: (e) => Alert.alert('Not deleted', friendlyError(e)) }) }])} />
      ) : null}
    </Screen>
  );
}
