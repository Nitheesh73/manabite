import { zodResolver } from '@hookform/resolvers/zod';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Switch, View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { CityPicker } from '@/components/food/CityPicker';
import { Confetti } from '@/components/motion/Confetti';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/features/auth/AuthProvider';
import { useActiveGroupId } from '@/features/groups/hooks';
import { findDuplicates, useCategories, useCreateRestaurant } from '@/features/restaurants/hooks';
import { friendlyError } from '@/lib/errors';
import { todayISO } from '@/lib/format';
import { readMapsText } from '@/lib/mapsLink';
import { usePreferences, type SelectedCity } from '@/lib/preferences';
import { supabase } from '@/lib/supabase';
import { restaurantSchema, type RestaurantForm } from '@/lib/validation';
import { spacing } from '@/theme/tokens';

export default function AddRestaurant() {
  const router = useRouter();
  const groupId = useActiveGroupId();
  const { userId } = useAuth();
  const prefCity = usePreferences((s) => s.city);
  const [city, setCity] = useState<SelectedCity | null>(prefCity);
  const [picker, setPicker] = useState(false);
  const [more, setMore] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const categories = useCategories(groupId);
  const create = useCreateRestaurant(groupId);
  const { control, handleSubmit, setValue, watch, formState } = useForm<RestaurantForm>({
    resolver: zodResolver(restaurantSchema),
    defaultValues: { name: '', city_id: prefCity?.cityId ?? '', country_code: prefCity?.countryCode ?? 'US', category_ids: [], price_level: null, visited_today: true },
  });
  const selectedCats = watch('category_ids') ?? [];
  const price = watch('price_level');

  const applyLink = async (text: string | null | undefined, announce: boolean) => {
    const parsed = await readMapsText(text ?? '');
    if (!parsed) {
      if (!announce) return;
      Alert.alert('No maps link found', 'Copy a Google Maps or Apple Maps link first, then tap Paste.');
      return;
    }
    setValue('maps_url', parsed.url);
    if (parsed.name) setValue('name', parsed.name, { shouldValidate: true });
    if (parsed.lat != null) {
      setValue('lat', parsed.lat);
      setValue('lng', parsed.lng ?? null);
    }
    if (!parsed.name && announce) Alert.alert('Link saved', "We couldn't read the place name from this link, so please type it in.");
  };

  const pasteLink = async () => applyLink(await Clipboard.getStringAsync(), true);

  // Deep link / share hand-off: manabite://add/restaurant?url=<maps link> prefills the form once.
  const { url: sharedUrl } = useLocalSearchParams<{ url?: string }>();
  const handled = useRef(false);
  useEffect(() => {
    if (sharedUrl && !handled.current) { handled.current = true; void applyLink(sharedUrl, false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedUrl]);

  const save = async (form: RestaurantForm, allowDuplicate = false) => {
    try {
      if (!allowDuplicate) {
        const dups = await findDuplicates(groupId, { name: form.name, city_id: form.city_id, lat: form.lat, lng: form.lng, address_line: form.address_line });
        const strong = dups.find((d) => d.match_reason === 'likely_duplicate' || d.match_reason === 'same_place');
        const branch = dups.find((d) => d.match_reason === 'possible_branch');
        const hit = strong ?? branch;
        if (hit) {
          Alert.alert(strong ? 'Looks like this is already saved' : 'Another branch is already saved',
            `${hit.name}${hit.branch_name ? ` · ${hit.branch_name}` : ''}${hit.address_line ? `\n${hit.address_line}` : ''}\n${hit.city_name}`,
            [
              { text: 'Open saved place', onPress: () => router.replace({ pathname: '/restaurant/[id]', params: { id: hit.group_restaurant_id } }) },
              { text: 'Save as different branch', onPress: () => void save(form, true) },
              { text: 'Cancel', style: 'cancel' },
            ]);
          return;
        }
      }
      const { count } = await supabase.from('group_restaurants').select('id', { count: 'exact', head: true }).eq('added_by', userId!);
      const id = await create.mutateAsync({
        ...form, branch_name: form.branch_name || undefined, provider: 'manual',
        visited_on: form.visited_today ? todayISO() : null, category_ids: form.category_ids,
      });
      const go = () => router.replace({ pathname: '/restaurant/[id]', params: { id, added: '1' } });
      if (count === 0) {
        setCelebrate(true);
        setTimeout(go, 1400);
      } else go();
    } catch (e) {
      Alert.alert("Couldn't save", friendlyError(e));
    }
  };

  const cuisines = (categories.data ?? []).filter((c) => c.kind === 'cuisine');
  const tags = (categories.data ?? []).filter((c) => c.kind === 'tag');
  const toggleCat = (id: string) =>
    setValue('category_ids', selectedCats.includes(id) ? selectedCats.filter((x) => x !== id) : [...selectedCats, id]);

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">Save a place</Text>
        <IconButton icon="close" label="Close" onPress={() => router.back()} />
      </View>
      <Button label="Paste a Google / Apple Maps link" icon="clipboard-outline" variant="secondary" onPress={pasteLink} />
      <Card style={{ gap: spacing.md }}>
        <Controller control={control} name="name" render={({ field }) => (
          <TextField label="Restaurant name *" placeholder="e.g. Spice Coast Kitchen" value={field.value} onChangeText={field.onChange}
            error={formState.errors.name?.message} autoFocus testID="restaurant-name" />
        )} />
        <Controller control={control} name="branch_name" render={({ field }) => (
          <TextField label="Branch / location (optional)" placeholder="e.g. Irving" value={field.value ?? ''} onChangeText={field.onChange}
            hint="Different branches of the same restaurant are saved separately." />
        )} />
        <View style={{ gap: spacing.xs }}>
          <Text variant="caption" color="muted">City *</Text>
          <Button label={city ? `${city.cityName}${city.regionCode ? `, ${city.regionCode}` : ''}` : 'Choose city'} icon="location" variant="secondary"
            onPress={() => setPicker(true)} />
          {formState.errors.city_id ? <Text variant="caption" color="danger">Choose a city</Text> : null}
        </View>
        <Controller control={control} name="neighborhood" render={({ field }) => (
          <TextField label="Neighborhood / area" placeholder="e.g. Las Colinas" value={field.value ?? ''} onChangeText={field.onChange} />
        )} />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text variant="subheading">Cuisine</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {cuisines.map((c) => <Chip key={c.id} label={c.name} emoji={c.emoji} selected={selectedCats.includes(c.id)} onPress={() => toggleCat(c.id)} />)}
        </View>
        <Text variant="subheading">Price</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {[1, 2, 3, 4].map((p) => <Chip key={p} label={'$'.repeat(p)} selected={price === p} onPress={() => setValue('price_level', price === p ? null : p)} />)}
        </View>
        <Controller control={control} name="visited_today" render={({ field }) => (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text>I visited today</Text>
            <Switch value={!!field.value} onValueChange={field.onChange} accessibilityLabel="I visited today" />
          </View>
        )} />
      </Card>

      <Button label={more ? 'Hide extra details' : 'Add address, tags, contact…'} variant="ghost" icon={more ? 'chevron-up' : 'chevron-down'} onPress={() => setMore(!more)} />
      {more ? (
        <Card style={{ gap: spacing.md }}>
          <Controller control={control} name="address_line" render={({ field }) => <TextField label="Street address" value={field.value ?? ''} onChangeText={field.onChange} autoComplete="street-address" />} />
          <Controller control={control} name="postal_code" render={({ field }) => <TextField label="ZIP / postal code" value={field.value ?? ''} onChangeText={field.onChange} keyboardType="numbers-and-punctuation" error={formState.errors.postal_code?.message} />} />
          <Controller control={control} name="phone" render={({ field }) => <TextField label="Phone" value={field.value ?? ''} onChangeText={field.onChange} keyboardType="phone-pad" error={formState.errors.phone?.message} />} />
          <Controller control={control} name="website" render={({ field }) => <TextField label="Website" value={field.value ?? ''} onChangeText={field.onChange} autoCapitalize="none" keyboardType="url" error={formState.errors.website?.message} />} />
          <Controller control={control} name="maps_url" render={({ field }) => <TextField label="Maps link" value={field.value ?? ''} onChangeText={field.onChange} autoCapitalize="none" keyboardType="url" error={formState.errors.maps_url?.message} />} />
          <Controller control={control} name="opening_hours" render={({ field }) => <TextField label="Opening hours (optional)" value={field.value ?? ''} onChangeText={field.onChange} placeholder="e.g. Tue–Sun 11am–10pm" />} />
          <Text variant="subheading">Tags</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {tags.map((c) => <Chip key={c.id} label={c.name} emoji={c.emoji} selected={selectedCats.includes(c.id)} onPress={() => toggleCat(c.id)} />)}
          </View>
          <Text variant="caption" color="muted">Dietary tags like Halal or Vegan are what friends reported, not a guarantee. Check with the restaurant.</Text>
        </Card>
      ) : null}
      <Controller control={control} name="notes" render={({ field }) => (
        <TextField label="Notes for friends" placeholder="Parking tips, best time to go, what's special…" value={field.value ?? ''} onChangeText={field.onChange} multiline maxLength={2000} />
      )} />
      <Button label="Save place" icon="checkmark-circle" onPress={handleSubmit((f) => save(f))} loading={create.isPending || formState.isSubmitting} testID="restaurant-save" />
      <CityPicker visible={picker} onClose={() => setPicker(false)} onSelect={(c) => {
        if (!c) return;
        setCity(c);
        setValue('city_id', c.cityId, { shouldValidate: true });
        setValue('country_code', c.countryCode);
      }} />
      {celebrate ? <Confetti message="First Bite! 🎉" /> : null}
    </Screen>
  );
}
