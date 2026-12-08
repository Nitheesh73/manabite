import { useQuery } from '@tanstack/react-query';
import { AppleMaps } from 'expo-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useRouter } from 'expo-router';
import { createElement, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { RestaurantCard } from '@/components/food/RestaurantCard';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useActiveGroup } from '@/features/groups/hooks';
import { useRestaurants } from '@/features/restaurants/hooks';
import { fitCamera } from '@/lib/geo';
import { buildMapPoints } from '@/lib/mapPoints';
import { osmMapHtml } from '@/lib/osmMap';
import { usePreferences } from '@/lib/preferences';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/theme/ThemeProvider';
import { radii, spacing } from '@/theme/tokens';

/** Map of the group's saved places. iOS app: Apple Maps. Android and web: free OpenStreetMap/Leaflet
 *  (WebView on Android, an iframe on web). Places saved without a pin show near their city's centre. */
export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, accent } = useAppTheme();
  const { group } = useActiveGroup();
  const city = usePreferences((s) => s.city);
  const q = useRestaurants(group?.id, { cityId: city?.cityId ?? null, sort: 'recent', limit: 200 });
  const [selected, setSelected] = useState<string | null>(null);
  const cityIds = useMemo(() => [...new Set((q.data ?? []).filter((r) => r.lat == null && r.city_id).map((r) => r.city_id!))].sort(), [q.data]);
  const cities = useQuery({
    queryKey: ['city-coords', cityIds],
    enabled: cityIds.length > 0,
    staleTime: 3600_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('cities').select('id, lat, lng').in('id', cityIds).not('lat', 'is', null);
      if (error) throw error;
      return new Map(data.map((c) => [c.id, { lat: c.lat!, lng: c.lng! }]));
    },
  });
  const points = useMemo(
    () => buildMapPoints((q.data ?? []).map((r) => ({ id: r.id!, name: r.name ?? '', lat: r.lat, lng: r.lng, city_id: r.city_id })), cities.data ?? new Map()),
    [q.data, cities.data],
  );
  const approx = points.filter((p) => p.approx).length;
  const camera = useMemo(() => fitCamera(points.map((p) => ({ latitude: p.lat, longitude: p.lng }))), [points]);
  const chosen = (q.data ?? []).find((r) => r.id === selected) ?? null;
  const html = useMemo(() => osmMapHtml(points.map(({ id, name, lat, lng }) => ({ id, name, lat, lng })), accent), [points, accent]);

  // Web: marker taps arrive from the iframe as window messages.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const on = (e: MessageEvent) => {
      if (typeof e.data !== 'string') return;
      try { const { id } = JSON.parse(e.data) as { id?: string }; if (id && points.some((p) => p.id === id)) setSelected(id); } catch { /* ignore */ }
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [points]);

  if (q.isLoading || (cityIds.length > 0 && cities.isLoading)) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!points.length) return <EmptyState emoji="🗺️" title="No places on the map yet" body="Places with a location or a city show up here. Paste a maps link when you save one for an exact pin." action={{ label: 'Save a place', onPress: () => router.push('/add/restaurant') }} />;

  const overlay = (
    <>
      {approx ? (
        <View style={[styles.note, { backgroundColor: colors.surface, top: spacing.sm }]} pointerEvents="none">
          <Text variant="caption" color="muted">{approx === points.length ? 'Pins are near each city centre' : `${approx} of ${points.length} pins are near the city centre`}. Add a maps link to a place for its exact spot.</Text>
        </View>
      ) : null}
      {chosen ? <View style={[styles.sheet, { backgroundColor: colors.background, bottom: spacing.md + insets.bottom }]}><RestaurantCard item={chosen} /></View> : null}
    </>
  );

  if (Platform.OS === 'web') {
    return (
      <View style={styles.flex}>
        {createElement('iframe', { srcDoc: html, title: 'Map of saved places', style: { border: 0, width: '100%', height: '100%', flex: 1 }, sandbox: 'allow-scripts' })}
        {overlay}
      </View>
    );
  }
  if (Platform.OS !== 'ios') {
    return (
      <View style={styles.flex}>
        <WebView
          source={{ html, baseUrl: 'https://manabite.invalid/' }}
          originWhitelist={['https://*', 'about:*']}
          onShouldStartLoadWithRequest={(r) => r.url.startsWith('https://') || r.url.startsWith('about:')}
          onMessage={(e) => { try { const { id } = JSON.parse(e.nativeEvent.data) as { id?: string }; if (id) setSelected(id); } catch { /* ignore */ } }}
          javaScriptEnabled domStorageEnabled setSupportMultipleWindows={false}
          accessibilityLabel="Map of saved places"
        />
        {overlay}
      </View>
    );
  }
  return (
    <View style={styles.flex}>
      <AppleMaps.View
        style={styles.flex}
        cameraPosition={camera ? { coordinates: { latitude: camera.latitude, longitude: camera.longitude }, zoom: camera.zoom } : undefined}
        markers={points.map((p) => ({ id: p.id, title: p.name, coordinates: { latitude: p.lat, longitude: p.lng } }))}
        onMarkerClick={(m) => setSelected(m.id ?? null)}
      />
      {overlay}
    </View>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  sheet: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.xl, borderRadius: 16 },
  note: { position: 'absolute', left: spacing.md, right: spacing.md, padding: spacing.sm, borderRadius: radii.md, opacity: 0.95 },
});
