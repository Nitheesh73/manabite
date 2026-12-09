import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Modal } from '@/components/ui/Modal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CityPicker } from '@/components/food/CityPicker';
import { DishTile } from '@/components/food/DishTile';
import { Rise } from '@/components/motion/Rise';
import { RestaurantCard } from '@/components/food/RestaurantCard';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Alert } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { columnsFor, WIDE_MAX } from '@/lib/responsive';
import { ScalePressable } from '@/components/ui/Pressable';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useActiveGroup } from '@/features/groups/hooks';
import { useCategories, useRestaurants, useTopDishes } from '@/features/restaurants/hooks';
import { activeFilterCount, applyExplore, DEFAULT_FILTERS, type ExploreSort, type ScopeKind } from '@/lib/explore';
import { formatDistance, type LatLng } from '@/lib/geo';
import { usePreferences } from '@/lib/preferences';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

const SORTS: { key: ExploreSort; label: string }[] = [
  { key: 'recommended', label: 'Most recommended' }, { key: 'rating', label: 'Highest rated' }, { key: 'recent', label: 'Recently added' },
  { key: 'nearest', label: 'Nearest' }, { key: 'name', label: 'A–Z' }, { key: 'visited', label: 'Most visited' },
];
const SCOPES: { key: ScopeKind; label: string }[] = [
  { key: 'city', label: 'This city' }, { key: 'nearby', label: 'Nearby' }, { key: 'state', label: 'Whole state' }, { key: 'all', label: 'Everywhere' },
];
const RADII = [{ km: 16, label: '10 mi' }, { km: 40, label: '25 mi' }, { km: 80, label: '50 mi' }];

export default function Explore() {
  const router = useRouter();
  const { colors, accent } = useAppTheme();
  const { group } = useActiveGroup();
  const city = usePreferences((s) => s.city);
  const setCity = usePreferences((s) => s.setCity);
  const f = usePreferences((s) => s.exploreFilters) ?? DEFAULT_FILTERS;
  const setF = usePreferences((s) => s.setExploreFilters);
  const params = useLocalSearchParams<{ category?: string }>();
  // A ?category= link applies once; a manual choice wins afterwards.
  const [picked, setPicked] = useState<{ param: string | undefined; value: string | null } | null>(null);
  const category = picked && picked.param === params.category ? picked.value : params.category ?? f.categoryId;
  const setCategory = (value: string | null) => { setPicked({ param: params.category, value }); setF({ categoryId: value }); };
  const [view, setView] = useState<'places' | 'dishes'>('places');
  const [query, setQuery] = useState('');
  const [here, setHere] = useState<LatLng | null>(null);
  const [picker, setPicker] = useState(false);
  const [allCats, setAllCats] = useState(false);
  const [w, setW] = useState(0);
  const cols = w ? columnsFor(w - spacing.lg * 2) : 1;
  const colGap = cols > 1 ? { gap: spacing.md } : undefined;
  const categories = useCategories(group?.id);
  const list = useRestaurants(group?.id, { sort: 'recent', limit: 300 });
  const dishes = useTopDishes(group?.id, { cityId: f.scope === 'city' ? city?.cityId : null, limit: 60 });
  const cityRef = city ? { cityId: city.cityId, regionCode: city.regionCode, countryCode: city.countryCode } : null;
  const unit = (city?.countryCode ?? 'US') === 'US' ? 'mi' : 'km';
  const filters = { ...f, categoryId: category };
  const data = useMemo(() => applyExplore(list.data ?? [], filters, cityRef, here, query),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list.data, f.scope, f.radiusKm, f.sort, category, city?.cityId, here, query]);
  const filtered = activeFilterCount(filters);
  const dishRows = (dishes.data ?? []).filter((d) => !query.trim() || [d.name, d.restaurant_name].some((x) => x?.toLowerCase().includes(query.trim().toLowerCase())));

  const chooseSort = async (key: ExploreSort) => {
    if (key === 'nearest' && !here) {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) { Alert.alert('Location is off', 'Nearest-first sorting needs your location while the app is open. Everything else works without it.'); return; }
      setHere((await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })).coords);
    }
    setF({ sort: key });
  };
  const clearAll = () => { setCategory(null); setF({ scope: 'city' }); setQuery(''); };

  const cats = (categories.data ?? []).filter((c) => c.kind !== 'tag' || ['hidden_gem', 'late_night_food', 'budget_friendly', 'vegetarian'].includes(c.slug));
  const scopeLabel = !city ? 'All cities' : f.scope === 'state' ? `All of ${city.regionName ?? city.regionCode ?? 'state'}` : f.scope === 'all' ? 'Everywhere'
    : f.scope === 'nearby' ? `Near ${city.cityName}` : `${city.cityName}${city.regionCode ? `, ${city.regionCode}` : ''}`;
  const catName = cats.find((c) => c.id === category)?.name;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Centred at a comfortable width on big screens; results flow into 2-3 columns when they fit. */}
      <View style={{ flex: 1, width: '100%', maxWidth: WIDE_MAX, alignSelf: 'center' }} onLayout={(e) => { const v = e.nativeEvent.layout.width; if (v > 0) setW(v); }}>
      <View style={styles.header}>
        <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput value={query} onChangeText={setQuery} placeholder={view === 'places' ? 'Search saved places' : 'Search dishes'} placeholderTextColor={colors.textMuted}
            accessibilityLabel="Search" style={{ flex: 1, color: colors.text, paddingVertical: 10 }} returnKeyType="search" />
          {query ? <IconButton icon="close-circle" label="Clear search" onPress={() => setQuery('')} /> : null}
        </View>
        <IconButton icon="map-outline" label="Map view" onPress={() => router.push('/map')} />
      </View>

      <View style={{ gap: spacing.sm }}>
        <View style={styles.row}>
          <Chip label="Places" selected={view === 'places'} onPress={() => setView('places')} />
          <Chip label="Dishes" selected={view === 'dishes'} onPress={() => setView('dishes')} />
          <View style={{ flex: 1 }} />
          <ScalePressable onPress={() => setPicker(true)} accessibilityLabel={`Location: ${scopeLabel}. Change`} style={[styles.scope, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="location" size={16} color={accent} />
            <Text variant="caption" numberOfLines={1} style={{ maxWidth: 150 }}>{scopeLabel}</Text>
            <Ionicons name="chevron-down" size={14} color={colors.textMuted} />
          </ScalePressable>
        </View>

        {city ? (
          <FlatList horizontal data={SCOPES} keyExtractor={(s) => s.key} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}
            renderItem={({ item }) => <Chip label={item.label} selected={f.scope === item.key} onPress={() => setF({ scope: item.key })} />} />
        ) : null}
        {city && f.scope === 'nearby' ? (
          <View style={styles.row}>
            <Text variant="caption" color="muted">Within</Text>
            {RADII.map((r) => <Chip key={r.km} label={r.label} selected={f.radiusKm === r.km} onPress={() => setF({ radiusKm: r.km })} />)}
          </View>
        ) : null}

        <FlatList horizontal data={[{ id: '', name: 'All categories', emoji: null as string | null }, ...cats]} keyExtractor={(c) => c.id || 'all'} showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          ListFooterComponent={<Chip label="More…" onPress={() => setAllCats(true)} />}
          renderItem={({ item }) => <Chip label={item.name} emoji={item.emoji} selected={(item.id || null) === category} onPress={() => setCategory(item.id && category !== item.id ? item.id : null)} />} />

        {view === 'places' ? (
          <FlatList horizontal data={SORTS} keyExtractor={(s) => s.key} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}
            renderItem={({ item }) => <Chip label={item.label} selected={f.sort === item.key} onPress={() => void chooseSort(item.key)} />} />
        ) : null}

        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Text variant="caption" color="muted">
            {view === 'places' ? `${data.length} ${data.length === 1 ? 'place' : 'places'}` : `${dishRows.length} ${dishRows.length === 1 ? 'dish' : 'dishes'}`}
            {filtered ? ` · ${filtered} ${filtered === 1 ? 'filter' : 'filters'}` : ''}{catName ? ` · ${catName}` : ''}
          </Text>
          {filtered || query ? <Button label="Clear filters" size="sm" variant="ghost" icon="close" onPress={clearAll} /> : null}
        </View>
      </View>

      {list.error ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : view === 'places' ? (
        <FlatList
          key={`places-${cols}`}
          numColumns={cols}
          columnWrapperStyle={colGap}
          data={data}
          keyExtractor={(x) => x.r.id!}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }}
          refreshControl={<RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} tintColor={accent} />}
          ListEmptyComponent={list.isLoading ? <View style={{ gap: spacing.md }}>{[0, 1, 2].map((i) => <Skeleton key={i} height={84} radius={radii.lg} />)}</View>
            : <EmptyState emoji="🧭" title="No places match"
                body={category ? 'Places only show under a category if they were saved with it. Try clearing it first.' : f.scope !== 'all' ? 'Nothing saved here yet. Try a wider area, or add a new place.' : 'Add the first place your friends should try.'}
                action={category ? { label: 'Clear category', onPress: () => setCategory(null) } : f.scope !== 'all' ? { label: 'Search everywhere', onPress: () => setF({ scope: 'all' }) } : { label: 'Save a place', onPress: () => router.push('/add/restaurant') }} />}
          renderItem={({ item, index }) => <Rise index={index} style={cols > 1 ? { flex: 1 / cols } : undefined}><RestaurantCard item={item.r as never} distance={item.km != null && f.sort === 'nearest' ? formatDistance(item.km, unit) : null} /></Rise>}
          initialNumToRender={8}
          windowSize={7}
        />
      ) : (
        <FlatList key={`dishes-${cols}`} numColumns={cols} columnWrapperStyle={colGap} data={dishRows} keyExtractor={(d) => d.id!} contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: 120 }}
          ListEmptyComponent={dishes.isLoading ? <Skeleton height={84} radius={radii.lg} /> : <EmptyState emoji="🍛" title="No rated dishes yet" body="Rate a dish and it shows up here." />}
          renderItem={({ item, index }) => <Rise index={index} style={cols > 1 ? { flex: 1 / cols } : undefined}><DishTile dish={item} /></Rise>} />
      )}

      <Modal visible={allCats} transparent animationType="slide" onRequestClose={() => setAllCats(false)}>
        <Pressable style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }} onPress={() => setAllCats(false)}>
          <Pressable style={{ maxHeight: '75%', backgroundColor: colors.surface, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl, padding: spacing.lg, gap: spacing.md }}>
            <Text variant="heading">All categories</Text>
            <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingBottom: spacing.xl }}>
              <Chip label="All categories" selected={!category} onPress={() => { setCategory(null); setAllCats(false); }} />
              {cats.map((c) => <Chip key={c.id} label={c.name} emoji={c.emoji} selected={category === c.id} onPress={() => { setCategory(c.id); setAllCats(false); }} />)}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
      <CityPicker visible={picker} onClose={() => setPicker(false)} allowAll onSelect={(c) => { setCity(c); if (!c) setF({ scope: 'all' }); }} />
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  searchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radii.pill, borderWidth: 1, paddingLeft: spacing.md, paddingRight: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg },
  scope: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: spacing.md },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg },
});
