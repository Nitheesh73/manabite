import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Modal } from '@/components/ui/Modal';
import { Alert } from '@/components/ui/Dialog';
import Animated, { FadeIn, SlideInRight } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { IconButton } from '../ui/IconButton';
import { Text } from '../ui/Text';
import { TextField } from '../ui/TextField';
import { addCity, locateNearestCity, useCities, useCitySearch, useRegions } from '@/features/locations/hooks';
import { friendlyError } from '@/lib/errors';
import { usePreferences, type SelectedCity } from '@/lib/preferences';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing, touchTarget } from '@/theme/tokens';

function Row({ label, sub, onPress }: { label: string; sub?: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={sub ? `${label}, ${sub}` : label}
      style={({ pressed }) => [styles.row, { borderColor: colors.border, backgroundColor: pressed ? colors.surfaceAlt : 'transparent' }]}>
      <Text style={{ flex: 1 }}>{label}</Text>
      {sub ? <Text variant="caption" color="muted">{sub}</Text> : null}
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export function CityPicker({ visible, onClose, onSelect, onSelectRegion, allowAll }: {
  visible: boolean; onClose: () => void; onSelect: (c: SelectedCity | null) => void; allowAll?: boolean;
  onSelectRegion?: (r: { id: string; code: string; name: string; countryCode: string }) => void;
}) {
  const { colors, reduceMotion } = useAppTheme();
  const recent = usePreferences((s) => s.recentCities);
  const country = 'US'; // ManaBite is US-only for now
  const [region, setRegion] = useState<{ id: string; code: string; name: string } | null>(null);
  const [filter, setFilter] = useState('');
  const [locating, setLocating] = useState(false);
  const regions = useRegions(country);
  const citySearch = useCitySearch(region ? '' : filter, country);
  const cities = useCities(region?.id ?? null);

  const f = filter.trim().toLowerCase();
  const regionList = useMemo(() => (regions.data ?? []).filter((r) => !f || r.name.toLowerCase().includes(f) || r.code.toLowerCase() === f), [regions.data, f]);
  const cityList = useMemo(() => (cities.data ?? []).filter((c) => !f || c.name.toLowerCase().includes(f)), [cities.data, f]);

  const choose = (c: SelectedCity | null) => {
    onSelect(c);
    setRegion(null);
    setFilter('');
    onClose();
  };

  const useLocation = async () => {
    setLocating(true);
    try {
      const r = await locateNearestCity();
      if (!r) {
        Alert.alert('Location unavailable', 'No problem — pick your city from the list instead.');
        return;
      }
      const reg = r.city.regions;
      choose({ cityId: r.city.id, cityName: r.city.name, regionCode: reg?.code ?? null, regionName: reg?.name ?? null, countryCode: reg?.country_code ?? 'US' });
    } catch (e) {
      Alert.alert('Location unavailable', friendlyError(e));
    } finally {
      setLocating(false);
    }
  };

  const addNewCity = async () => {
    if (!region || !filter.trim()) return;
    try {
      const c = await addCity(region.id, filter.trim());
      void cities.refetch();
      choose({ cityId: c.id, cityName: c.name, regionCode: region.code, regionName: region.name, countryCode: country });
    } catch (e) {
      Alert.alert("Couldn't add city", friendlyError(e));
    }
  };


  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'bottom']}>
        <View style={styles.header}>
          {region ? <IconButton icon="chevron-back" label="Back to states" onPress={() => { setRegion(null); setFilter(''); }} /> : <View style={{ width: touchTarget }} />}
          <Text variant="heading" style={{ flex: 1 }} center accessibilityRole="header">{region ? region.name : 'Choose a city'}</Text>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
          {!region ? (
            <>
              <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
                <Button label="Use my location" icon="navigate" size="sm" variant="secondary" loading={locating} onPress={useLocation}
                  accessibilityHint="Asks for location permission once, only to suggest the nearest city" />
                {allowAll ? <Button label="All cities" size="sm" variant="secondary" onPress={() => choose(null)} /> : null}
              </View>
              {recent.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {recent.map((c) => <Chip key={c.cityId} emoji="🕘" label={`${c.cityName}${c.regionCode ? `, ${c.regionCode}` : ''}`} onPress={() => choose(c)} />)}
                </View>
              ) : null}
            </>
          ) : null}
          <TextField label={region ? 'Search or add a city' : 'Search any city or state'} placeholder={region ? undefined : 'e.g. Irving or Texas'} value={filter} onChangeText={setFilter} autoCorrect={false} />
        </View>
        {!region ? (
          <FlatList data={regionList} keyExtractor={(r) => r.id} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled"
            ListHeaderComponent={f.length >= 2 ? (
              <View style={{ marginBottom: spacing.md }}>
                {(citySearch.data ?? []).map((c) => (
                  <Row key={c.id} label={c.name} sub={c.regions.code} onPress={() => choose({ cityId: c.id, cityName: c.name, regionCode: c.regions.code, regionName: c.regions.name, countryCode: c.regions.country_code })} />
                ))}
                {citySearch.data && !citySearch.data.length ? <Text variant="caption" color="muted" style={{ paddingVertical: spacing.sm }}>No saved city called "{filter.trim()}" yet. Pick its state below to add it.</Text> : null}
                {regionList.length ? <Text variant="caption" color="muted" style={{ marginTop: spacing.md }}>States</Text> : null}
              </View>
            ) : undefined}
            renderItem={({ item }) => <Row label={item.name} sub={item.code} onPress={() => { setRegion(item); setFilter(''); }} />} />
        ) : (
          <Animated.View entering={reduceMotion ? FadeIn : SlideInRight.springify().damping(18)} style={{ flex: 1 }}>
            <FlatList data={cityList} keyExtractor={(c) => c.id} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled"
              ListHeaderComponent={onSelectRegion ? <Row label={`All of ${region.name}`} onPress={() => { onSelectRegion({ ...region, countryCode: country }); setRegion(null); setFilter(''); onClose(); }} /> : undefined}
              renderItem={({ item }) => <Row label={item.name} onPress={() => choose({ cityId: item.id, cityName: item.name, regionCode: region.code, regionName: region.name, countryCode: country })} />}
              ListFooterComponent={filter.trim().length >= 2 && !cityList.some((c) => c.name.toLowerCase() === f) ? (
                <Button label={`Add "${filter.trim()}" to ${region.name}`} icon="add" variant="secondary" onPress={addNewCity} style={{ marginTop: spacing.md }} />
              ) : undefined} />
          </Animated.View>
        )}
      </SafeAreaView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: touchTarget + 4, borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.sm, borderRadius: radii.sm },
  list: { padding: spacing.lg, paddingBottom: 80 },
});
