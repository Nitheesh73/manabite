import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Linking, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { goBack } from '@/lib/nav';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { IconButton } from '@/components/ui/IconButton';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { friendlyError } from '@/lib/errors';
import { fetchNearby, formatMiles, NearbyError, NEARBY_CUISINES, type NearbyCuisine, type NearbyPlace } from '@/lib/nearby';
import { useAppTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

const DEFAULT_CUISINE = NEARBY_CUISINES[1]!;

type Phase = 'ask' | 'denied' | 'loading' | 'ready' | 'error';

export default function Nearby() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const [cuisine, setCuisine] = useState<NearbyCuisine>(DEFAULT_CUISINE);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [phase, setPhase] = useState<Phase>('ask');
  const [err, setErr] = useState('');

  const search = useCallback(async (c: NearbyCuisine, coords: { lat: number; lng: number } | null) => {
    try {
      let pos = coords;
      if (!pos) {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) { setPhase('denied'); return; }
        const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).catch(() => Location.getLastKnownPositionAsync());
        if (!p) throw new NearbyError("Couldn't find your location. Turn on location and try again.");
        pos = { lat: p.coords.latitude, lng: p.coords.longitude };
        setHere(pos);
      }
      setPhase('loading');
      setPlaces(await fetchNearby(pos.lat, pos.lng, 5000, c));
      setPhase('ready');
    } catch (e) { setErr(e instanceof NearbyError ? e.message : friendlyError(e)); setPhase('error'); }
  }, []);

  useEffect(() => { void Promise.resolve().then(() => search(DEFAULT_CUISINE, null)); }, [search]);

  const pick = (c: NearbyCuisine) => { setCuisine(c); setPhase('loading'); void search(c, here); };

  const save = (p: NearbyPlace) => router.push({ pathname: '/add/restaurant', params: { name: p.name, lat: String(p.lat), lng: String(p.lng), addr: p.address ?? '', cuisine: p.cuisine.join(' ') } });

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md }}>
        <IconButton icon="chevron-back" label="Back" onPress={() => goBack(router)} />
        <Text variant="title" style={{ flex: 1 }} accessibilityRole="header">Eat near me</Text>
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: spacing.sm }}>
          {NEARBY_CUISINES.map((c) => <Chip key={c.key} label={`${c.emoji} ${c.label}`} selected={c.key === cuisine.key} onPress={() => pick(c)} />)}
        </ScrollView>
      </View>
      {phase === 'loading' || phase === 'ask' ? <LoadingState label="Sniffing out the good stuff" />
        : phase === 'denied' ? <EmptyState emoji="📍" title="Location is off" body="Allow approximate location to see places near you. It is used only for this search." action={{ label: 'Try again', onPress: () => void search(cuisine, null) }} />
        : phase === 'error' ? <EmptyState emoji="🛰️" title="Couldn't load places" body={err} action={{ label: 'Retry', onPress: () => { setPhase('loading'); void search(cuisine, here); } }} />
        : places.length === 0 ? <EmptyState emoji="🍽️" title="Nothing found nearby" body="Try another cuisine or 'Anything'. OpenStreetMap coverage varies by area." />
        : (
          <FlatList
            data={places}
            keyExtractor={(p) => p.osmId}
            contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
            ListFooterComponent={<Text variant="caption" color="muted" style={{ textAlign: 'center', paddingVertical: spacing.md }} onPress={() => void Linking.openURL('https://www.openstreetmap.org/copyright')}>Place data © OpenStreetMap contributors</Text>}
            renderItem={({ item }) => (
              <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="subheading">{item.name}</Text>
                    <Text variant="caption" color="muted">{formatMiles(item.distanceM)}{item.cuisine.length ? ` · ${item.cuisine.slice(0, 3).join(', ')}` : ''}</Text>
                    {item.address ? <Text variant="caption" color="muted">{item.address}{item.city ? `, ${item.city}` : ''}</Text> : null}
                  </View>
                  <Button label="Save" size="sm" onPress={() => save(item)} />
                </View>
              </Card>
            )}
          />
        )}
    </SafeAreaView>
  );
}
