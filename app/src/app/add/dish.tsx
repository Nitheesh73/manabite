import { goBack } from '@/lib/nav';
import { useFormDraft } from '@/lib/drafts';
import { celebrate } from '@/lib/celebrate';
import { zodResolver } from '@hookform/resolvers/zod';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { FlatList, View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { RestaurantCard } from '@/components/food/RestaurantCard';
import { SpicePicker } from '@/components/food/SpicePicker';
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
import { useDish, useSaveDish } from '@/features/dishes/hooks';
import { useActiveGroupId, useGroupMembers } from '@/features/groups/hooks';
import { pickImage, uploadGroupImage } from '@/features/media/upload';
import { useCategories, useRestaurant, useRestaurants } from '@/features/restaurants/hooks';
import { supabase } from '@/lib/supabase';
import { friendlyError } from '@/lib/errors';
import { parseMoneyToCents } from '@/lib/format';
import { suggestDishes } from '@/lib/dishNames';
import { dishSchema, type DishForm } from '@/lib/validation';
import { spacing } from '@/theme/tokens';

const CURRENCY_BY_COUNTRY: Record<string, string> = { US: 'USD', IN: 'INR', CA: 'CAD', GB: 'GBP', AU: 'AUD', AE: 'AED', SG: 'SGD', DE: 'EUR', IE: 'EUR', FR: 'EUR', IT: 'EUR', NL: 'EUR' };

const DRAFT_IGNORE = ['currency'];

export default function AddDish() {
  const { restaurantId, dishId } = useLocalSearchParams<{ restaurantId?: string; dishId?: string }>();
  const router = useRouter();
  const groupId = useActiveGroupId();
  const { userId } = useAuth();
  const [grId, setGrId] = useState<string | undefined>(restaurantId);
  const editing = useDish(dishId);
  const restaurant = useRestaurant(grId ?? editing.data?.group_restaurant_id ?? undefined);
  const list = useRestaurants(grId || dishId ? undefined : groupId, { sort: 'recent', limit: 30 });
  const cats = useCategories(groupId);
  const members = useGroupMembers(groupId);
  const saveDish = useSaveDish(dishId);
  const [localPhoto, setLocalPhoto] = useState<string | null>(null);
  const [taste, setTaste] = useState<number | null>(null);
  const [again, setAgain] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(0);
  const e = editing.data;
  const currency = CURRENCY_BY_COUNTRY[restaurant.data?.country_code ?? 'US'] ?? 'USD';

  const [more, setMore] = useState(!!dishId);
  const { control, handleSubmit, watch, formState, reset, setValue, getValues } = useForm<DishForm>({
    resolver: zodResolver(dishSchema),
    values: e ? {
      name: e.name ?? '', category_id: e.category_id, price: e.price_cents != null ? (e.price_cents / 100).toFixed(2) : '', currency: e.currency ?? currency,
      portion: (e.portion as DishForm['portion']) ?? null, spice_level: e.spice_level, notes: e.notes ?? '', recommended_mods: e.recommended_mods ?? '',
      recommended_by: e.recommended_by, is_must_try: !!e.is_must_try, reminds_of_home: !!e.reminds_of_home,
    } : undefined,
    defaultValues: { name: '', currency, is_must_try: false, reminds_of_home: false, spice_level: null, portion: null, category_id: null, recommended_by: null },
  });
  const clearDraft = useFormDraft(!dishId && grId ? `add-dish:${grId}` : null, { watch, reset, getValues }, DRAFT_IGNORE);
  const dishCats = useMemo(() => (cats.data ?? []).filter((c) => c.kind === 'dish'), [cats.data]);

  if (!grId && !dishId) {
    return (
      <Screen edges={['top', 'bottom']}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text variant="title" style={{ flex: 1 }}>Which restaurant?</Text>
          <IconButton icon="close" label="Close" onPress={() => goBack(router)} />
        </View>
        <Button label="It's a new place" icon="add" variant="secondary" onPress={() => router.replace('/add/restaurant')} />
        <FlatList scrollEnabled={false} data={list.data ?? []} keyExtractor={(r) => r.id!} contentContainerStyle={{ gap: spacing.sm }}
          renderItem={({ item }) => (
            <View>
              <RestaurantCard item={item} />
              <Button label={`Add dish to ${item.name}`} size="sm" variant="ghost" onPress={() => setGrId(item.id!)} />
            </View>
          )} />
      </Screen>
    );
  }

  const submitWith = (another: boolean) => handleSubmit(async (f) => {
    const target = grId ?? e?.group_restaurant_id;
    if (!target) return;
    setBusy(true);
    try {
      const id = await saveDish.mutateAsync({
        group_restaurant_id: target, name: f.name.trim(), category_id: f.category_id ?? null, price_cents: f.price ? parseMoneyToCents(f.price) : null,
        currency: f.currency, portion: f.portion ?? null, spice_level: f.spice_level ?? null, notes: f.notes || null, recommended_mods: f.recommended_mods || null,
        recommended_by: f.recommended_by ?? null, is_must_try: f.is_must_try, reminds_of_home: f.reminds_of_home,
      });
      if (localPhoto) {
        const photo_path = await uploadGroupImage(groupId, userId!, localPhoto, { type: 'dish', id });
        const { error: pErr } = await supabase.from('dishes').update({ photo_path }).eq('id', id);
        if (pErr) throw pErr;
      }
      if (taste) await reviewFor(id).mutateAsync({ taste, would_order_again: again });
      clearDraft();
      celebrate();
      if (another) {
        reset({ name: '', currency, is_must_try: false, reminds_of_home: false, spice_level: null, portion: null, category_id: null, recommended_by: null });
        setLocalPhoto(null); setTaste(null); setAgain(null); setSaved((n) => n + 1);
      } else router.replace({ pathname: '/dish/[id]', params: { id } });
    } catch (err) {
      Alert.alert("Couldn't save dish", friendlyError(err));
    } finally {
      setBusy(false);
    }
  });

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text variant="caption" color="muted">{dishId ? 'Edit dish' : 'Add a dish'}</Text>
          <Text variant="title" numberOfLines={1}>{restaurant.data?.name ?? '…'}</Text>
        </View>
        <IconButton icon="close" label="Close" onPress={() => goBack(router)} />
      </View>
      <Card style={{ gap: spacing.md }}>
        <Controller control={control} name="name" render={({ field }) => (
          <TextField label="Dish name *" placeholder="e.g. Gongura Chicken Biryani" value={field.value} onChangeText={field.onChange} autoFocus={!dishId}
            error={formState.errors.name?.message} testID="dish-name" />
        )} />
        {!dishId ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {suggestDishes(watch('name') ?? '').map((n) => <Chip key={n} label={n} onPress={() => setValue('name', n, { shouldValidate: true })} />)}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
          {localPhoto ? <Image source={{ uri: localPhoto }} style={{ width: 64, height: 64, borderRadius: 12 }} accessibilityLabel="Selected photo" /> : null}
          <Button label={localPhoto ? 'Change photo' : 'Add photo'} icon="camera" variant="secondary" size="sm"
            onPress={async () => { try { const u = await pickImage(); if (u) setLocalPhoto(u); } catch (err) { Alert.alert('Photo', friendlyError(err)); } }} />
          <Button label="Camera" icon="aperture" variant="ghost" size="sm"
            onPress={async () => { try { const u = await pickImage('camera'); if (u) setLocalPhoto(u); } catch (err) { Alert.alert('Camera', (err as Error).message); } }} />
        </View>
      </Card>

      {!dishId ? (
        <Card style={{ gap: spacing.md, alignItems: 'center' }}>
          <Text variant="subheading">How was it? (dish rating)</Text>
          <StarRating value={taste} onChange={setTaste} size={34} label="Dish taste rating" testID="dish-taste" />
          <YesNo label="Would you order it again?" value={again} onChange={setAgain} />
        </Card>
      ) : null}

      {!more ? <Button label="More details (price, spice, notes…)" variant="ghost" size="sm" icon="chevron-down" onPress={() => setMore(true)} /> : null}
      {more ? <>
      <Card style={{ gap: spacing.md }}>
        <Text variant="subheading">Category</Text>
        <Controller control={control} name="category_id" render={({ field }) => (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {dishCats.map((c) => <Chip key={c.id} label={c.name} emoji={c.emoji} selected={field.value === c.id} onPress={() => field.onChange(field.value === c.id ? null : c.id)} />)}
          </View>
        )} />
        <Controller control={control} name="spice_level" render={({ field }) => <SpicePicker value={field.value ?? 0} onChange={field.onChange} />} />
        <Controller control={control} name="price" render={({ field }) => (
          <TextField label={`Price (${watch('currency')})`} placeholder="16.99" keyboardType="decimal-pad" value={field.value ?? ''} onChangeText={field.onChange} error={formState.errors.price?.message} />
        )} />
        <Text variant="subheading">Portion</Text>
        <Controller control={control} name="portion" render={({ field }) => (
          <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
            {(['small', 'regular', 'large', 'family'] as const).map((p) => <Chip key={p} label={p[0]!.toUpperCase() + p.slice(1)} selected={field.value === p} onPress={() => field.onChange(field.value === p ? null : p)} />)}
          </View>
        )} />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Controller control={control} name="recommended_mods" render={({ field }) => (
          <TextField label="How to order it" placeholder="Ask for extra masala, less oil…" value={field.value ?? ''} onChangeText={field.onChange} maxLength={500} />
        )} />
        <Controller control={control} name="notes" render={({ field }) => (
          <TextField label="Taste notes" value={field.value ?? ''} onChangeText={field.onChange} multiline maxLength={2000} />
        )} />
        <Text variant="subheading">Recommended by</Text>
        <Controller control={control} name="recommended_by" render={({ field }) => (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {(members.data ?? []).map((m) => <Chip key={m.user_id} label={m.user_id === userId ? 'Me' : m.profile?.display_name ?? 'Friend'}
              selected={field.value === m.user_id} onPress={() => field.onChange(field.value === m.user_id ? null : m.user_id)} />)}
          </View>
        )} />
        <Controller control={control} name="is_must_try" render={({ field }) => <ToggleRow label="⭐ Must try" value={field.value} onChange={field.onChange} />} />
        <Controller control={control} name="reminds_of_home" render={({ field }) => <ToggleRow label="🏡 Reminds me of home" hint="Adds it to Taste of Home" value={field.value} onChange={field.onChange} />} />
      </Card>
      </> : null}
      {saved ? <Text color="muted" center>✅ {saved} dish{saved === 1 ? '' : 'es'} added. Add the next one!</Text> : null}
      <Button label={dishId ? 'Save changes' : 'Save dish'} icon="checkmark-circle" onPress={submitWith(false)} loading={busy} testID="dish-save" />
      {!dishId ? <Button label="Save & add another" icon="add-circle-outline" variant="secondary" onPress={submitWith(true)} disabled={busy} testID="dish-save-another" /> : null}
    </Screen>
  );

  function reviewFor(id: string) {
    return { mutateAsync: async (input: { taste: number; would_order_again: boolean | null }) => {
      const { error } = await supabase.from('dish_reviews').upsert({ dish_id: id, user_id: userId!, ...input } as never, { onConflict: 'dish_id,user_id' });
      if (error) throw error;
    } };
  }
}
