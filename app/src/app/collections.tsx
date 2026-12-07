import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { ScalePressable } from '@/components/ui/Pressable';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ToggleRow } from '@/components/ui/Toggle';
import { useCollectionItem, useCollections, useCreateCollection } from '@/features/collections/hooks';
import { useActiveGroup } from '@/features/groups/hooks';
import { friendlyError } from '@/lib/errors';
import { spacing } from '@/theme/tokens';

const EMOJIS = ['🍛', '🔥', '🌶️', '🥘', '☕', '🍰', '🎉', '🌮'];

/** Lists my + shared collections. With ?restaurant= or ?dish= it acts as a picker ("Add to collection"). */
export default function Collections() {
  const router = useRouter();
  const { restaurant, dish } = useLocalSearchParams<{ restaurant?: string; dish?: string }>();
  const target = restaurant ? { group_restaurant_id: restaurant } : dish ? { dish_id: dish } : null;
  const { group } = useActiveGroup();
  const list = useCollections(group?.id);
  const create = useCreateCollection();
  const add = useCollectionItem();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🍛');
  const [shared, setShared] = useState(false);

  const pick = (id: string) => target
    ? add.mutate({ collectionId: id, target, on: true }, { onSuccess: () => router.back(), onError: (e) => Alert.alert('Not added', friendlyError(e)) })
    : router.push(`/collection/${id}`);

  const submit = () => create.mutate({ groupId: group!.id, name, emoji, shared }, {
    onSuccess: (id) => { setCreating(false); setName(''); pick(id); },
    onError: (e) => Alert.alert('Couldn’t create', friendlyError(e)),
  });

  return (
    <Screen edges={[]}>
      {target ? <Text variant="caption" color="muted">Choose a collection to add this to.</Text> : null}
      {list.isLoading ? <LoadingState /> : list.error ? <ErrorState error={list.error} onRetry={() => void list.refetch()} /> : (
        <>
          {(list.data ?? []).map((c) => (
            <ScalePressable key={c.id} onPress={() => pick(c.id)} accessibilityLabel={`${c.name}, ${c.count} items`} scaleTo={0.99}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                <Text style={{ fontSize: 28 }}>{c.emoji ?? '📁'}</Text>
                <View style={{ flex: 1 }}>
                  <Text variant="subheading">{c.name}</Text>
                  <Text variant="caption" color="muted">{c.count} {c.count === 1 ? 'item' : 'items'} · {c.visibility === 'group' ? 'Shared with group' : 'Only me'}</Text>
                </View>
              </Card>
            </ScalePressable>
          ))}
          {list.data?.length === 0 ? <EmptyState emoji="📚" title="No collections yet" body="Make lists like “Best biryani” or “Date night”." /> : null}
        </>
      )}
      {creating ? (
        <Card style={{ gap: spacing.md }}>
          <Text variant="subheading">New collection</Text>
          <TextField label="Name" value={name} onChangeText={setName} maxLength={60} placeholder="Best biryani in DFW" autoFocus />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {EMOJIS.map((e) => <Chip key={e} label={e} selected={emoji === e} onPress={() => setEmoji(e)} />)}
          </View>
          <ToggleRow label="Share with the group" hint="Everyone can see it and add places." value={shared} onChange={setShared} />
          <Button label="Create" onPress={submit} disabled={!name.trim()} loading={create.isPending} />
          <Button label="Cancel" variant="secondary" onPress={() => setCreating(false)} />
        </Card>
      ) : <Button label="New collection" icon="add" variant="secondary" onPress={() => setCreating(true)} />}
    </Screen>
  );
}
