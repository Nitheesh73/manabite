import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { RestaurantCard } from '@/components/food/RestaurantCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { useActiveGroup, useGroupMembers } from '@/features/groups/hooks';
import { useRestaurants } from '@/features/restaurants/hooks';
import { usePreferences, type SelectedCity } from '@/lib/preferences';
import { spacing } from '@/theme/tokens';
import { Mascot } from './Mascot';

/** Shown when the selected city has no saved places. Only shows real group data from other cities. */
export function EmptyCity({ city, onPickCity }: { city: SelectedCity | null; onPickCity: (c: SelectedCity | null) => void }) {
  const router = useRouter();
  const { group } = useActiveGroup();
  const members = useGroupMembers(group?.id);
  const everywhere = useRestaurants(group?.id, { sort: 'recent', limit: 50 });
  const setCity = usePreferences((s) => s.setCity);
  const cities = useMemo(() => {
    const map = new Map<string, { c: SelectedCity; n: number }>();
    for (const r of everywhere.data ?? []) {
      if (!r.city_id || r.city_id === city?.cityId) continue;
      const e = map.get(r.city_id);
      if (e) e.n++; else map.set(r.city_id, { n: 1, c: { cityId: r.city_id, cityName: r.city_name ?? 'City', regionCode: r.region_code ?? null, regionName: r.region_name ?? null, countryCode: r.country_code ?? 'US' } });
    }
    return [...map.values()].sort((a, b) => b.n - a.n);
  }, [everywhere.data, city?.cityId]);
  const elsewhere = (everywhere.data ?? []).filter((r) => r.city_id !== city?.cityId).slice(0, 3);
  const small = (members.data?.length ?? 0) < 4;
  const where = city ? city.cityName : 'your group';

  return (
    <View style={{ gap: spacing.xl }}>
      <Card style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl }}>
        <Mascot size={88} />
        <Text variant="heading" center>{city ? `No places saved in ${where} yet` : 'Your food memories start here'}</Text>
        <Text color="muted" center>
          {city ? `Nobody in your group has saved a restaurant in ${where}. Be the first!` : 'Save the first place your friends loved and it will show up here.'}
        </Text>
        <Button label="Save a place" icon="add" onPress={() => router.push('/add/restaurant')} />
        {city ? <Button label="Show all locations" variant="ghost" size="sm" onPress={() => { setCity(null); onPickCity(null); }} /> : null}
      </Card>

      {cities.length ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Browse other saved cities" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {cities.slice(0, 8).map(({ c, n }) => <Chip key={c.cityId} label={`${c.cityName}${c.regionCode ? `, ${c.regionCode}` : ''} · ${n}`} onPress={() => onPickCity(c)} />)}
          </View>
        </View>
      ) : null}

      {elsewhere.length ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title="Recently saved by your group" />
          {elsewhere.map((r) => <RestaurantCard key={r.id} item={r} />)}
        </View>
      ) : null}

      {small ? (
        <Card style={{ gap: spacing.sm }}>
          <Text variant="subheading">Your group is small</Text>
          <Text color="muted">Invite friends so there are more places and reviews to explore.</Text>
          <Button label="Invite friends" icon="person-add" variant="secondary" size="sm" onPress={() => router.push('/settings/group')} />
        </Card>
      ) : null}
    </View>
  );
}
