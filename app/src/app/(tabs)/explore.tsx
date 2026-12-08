import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Alert } from '@/components/ui/Dialog';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CityPicker } from '@/components/food/CityPicker';
import { RestaurantCard } from '@/components/food/RestaurantCard';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { ScalePressable } from '@/components/ui/Pressable';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useActiveGroup } from '@/features/groups/hooks';
import { useCategories, useRestaurants, type SortKey } from '@/features/restaurants/hooks';
import { formatDistance, haversineKm, type LatLng } from '@/lib/geo';
import { usePreferences } from '@/lib/preferences';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'recent', label: 'Newest' }, { key: 'rating', label: 'Top rated' }, { key: 'distance', label: 'Nearest' }, { key: 'name', label: 'A–Z' },
];

export default function Explore() {
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  const { group } = useActiveGroup();
  const city = usePreferences((s) => s.city);
  const setCity = usePreferences((s) => s.setCity);
  const [region, setRegion] = useState<{ id: string; name: string; code: string; countryCode: string } | null>(null);
  const params = useLocalSearchParams<{ category?: string }>();
  // A manual choice wins, but only until a new ?category= arrives.
  const [picked, setPicked] = useState<{ param: string | undefined; value: string | null } | null>(null);
  const category = picked && picked.param === params.category ? picked.value : params.category ?? null;
  const setCategory = (value: string | null) => setPicked({ param: params.category, value });
  const [sort, setSort] = useState<SortKey>('recent');
  const [here, setHere] = useState<LatLng | null>(null);
  const [picker, setPicker] = useState(false);
  const categories = useCategories(group?.id);
  const list = useRestaurants(group?.id, { cityId: region ? null : city?.cityId, regionId: region?.id, categoryId: category, sort: sort === 'distance' ? 'recent' : sort });
  const unit = (region?.countryCode ?? city?.countryCode ?? 'US') === 'US' ? 'mi' : 'km';

  const data = useMemo(() => {
    const rows = (list.data ?? []).map((r) => ({
      r, km: here && r.lat != null && r.lng != null ? haversineKm(here, { latitude: r.lat, longitude: r.lng }) : null,
    }));
    if (sort === 'distance') rows.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
    return rows;
  }, [list.data, here, sort]);

  const chooseSort = async (key: SortKey) => {
    if (key === 'distance' && !here) {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Location is off', 'Nearest-first sorting needs your location while the app is open. Everything else works without it.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setHere(pos.coords);
    }
    setSort(key);
  };

  const scopeLabel = region ? `All of ${region.name}` : city ? `${city.cityName}${city.regionCode ? `, ${city.regionCode}` : ''}` : 'All cities';
  const cats = (categories.data ?? []).filter((c) => c.kind !== 'tag' || ['hidden_gem', 'late_night_food', 'budget_friendly', 'vegetarian'].includes(c.slug));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={styles.header}>
        <Text variant="title" accessibilityRole="header" style={{ flex: 1 }}>Explore</Text>
        <IconButton icon="map-outline" label="Map" onPress={() => router.push('/map')} />
        <IconButton icon="search" label="Search" onPress={() => router.push('/search')} />
      </View>
      <View style={{ gap: spacing.sm }}>
        <ScalePressable onPress={() => setPicker(true)} accessibilityLabel={`Location filter: ${scopeLabel}. Change`}
          style={[styles.scope, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="location" size={18} color={accent} />
          <Text variant="bodyStrong" style={{ flex: 1 }}>{scopeLabel}</Text>
          <Ionicons name="options-outline" size={18} color={colors.textMuted} />
        </ScalePressable>
        <FlatList horizontal data={SORTS} keyExtractor={(s) => s.key} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}
          renderItem={({ item }) => <Chip label={item.label} selected={sort === item.key} onPress={() => void chooseSort(item.key)} />} />
        <FlatList horizontal data={cats} keyExtractor={(c) => c.id} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}
          renderItem={({ item }) => <Chip label={item.name} emoji={item.emoji} selected={category === item.id} onPress={() => setCategory(category === item.id ? null : item.id)} />} />
      </View>
      {list.error ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : (
        <FlatList
          data={data}
          keyExtractor={(x) => x.r.id!}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={accent} />}
          ListHeaderComponent={data.length ? <Text variant="caption" color="muted">{data.length} {data.length === 1 ? 'place' : 'places'}</Text> : undefined}
          ListEmptyComponent={list.isLoading ? <View style={{ gap: spacing.md }}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={84} radius={radii.lg} />)}</View>
            : <EmptyState emoji="🧭" title="No places match" body={category ? 'Places only show under a cuisine if they were saved with it. Clear the cuisine filter to see everything in this city.' : 'Try another city, or add a new place.'}
                action={category ? { label: 'Clear cuisine filter', onPress: () => setCategory(null) } : { label: 'Save a place', onPress: () => router.push('/add/restaurant') }} />}
          renderItem={({ item }) => <RestaurantCard item={item.r} distance={item.km != null ? formatDistance(item.km, unit) : null} />}
          initialNumToRender={8}
          windowSize={7}
        />
      )}
      <CityPicker visible={picker} onClose={() => setPicker(false)} allowAll
        onSelect={(c) => { setRegion(null); setCity(c); }} onSelectRegion={(r) => setRegion(r)} />
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  scope: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginHorizontal: spacing.lg, minHeight: 48, borderRadius: radii.lg, borderWidth: 1, paddingHorizontal: spacing.md },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg },
});
