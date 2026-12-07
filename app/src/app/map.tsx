import { AppleMaps } from 'expo-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { RestaurantCard } from '@/components/food/RestaurantCard';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { Text } from '@/components/ui/Text';
import { useActiveGroup } from '@/features/groups/hooks';
import { useRestaurants } from '@/features/restaurants/hooks';
import { fitCamera } from '@/lib/geo';
import { osmMapHtml } from '@/lib/osmMap';
import { usePreferences } from '@/lib/preferences';
import { useAppTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

/** Map of the group's saved places. UNVERIFIED on device: iOS uses Apple Maps (iOS 18+); Android uses free OpenStreetMap/Leaflet in a WebView. */
export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, accent } = useAppTheme();
  const { group } = useActiveGroup();
  const city = usePreferences((s) => s.city);
  const q = useRestaurants(group?.id, { cityId: city?.cityId ?? null, sort: 'recent', limit: 200 });
  const [selected, setSelected] = useState<string | null>(null);
  const places = useMemo(() => (q.data ?? []).filter((r) => r.lat != null && r.lng != null), [q.data]);
  const camera = useMemo(() => fitCamera(places.map((r) => ({ latitude: r.lat!, longitude: r.lng! }))), [places]);
  const chosen = places.find((r) => r.id === selected) ?? null;

  if (q.isLoading) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!places.length) return <EmptyState emoji="🗺️" title="No places on the map yet" body="Places with a location show up here. Paste a maps link when you save one." action={{ label: 'Save a place', onPress: () => router.push('/add/restaurant') }} />;

  if (Platform.OS !== 'ios') {
    // Free OpenStreetMap via Leaflet in a WebView. UNVERIFIED on device.
    const html = osmMapHtml(places.map((r) => ({ id: r.id!, name: r.name ?? '', lat: r.lat!, lng: r.lng! })), accent);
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
        {chosen ? <View style={[styles.sheet, { backgroundColor: colors.background, bottom: spacing.md + insets.bottom }]}><RestaurantCard item={chosen} /></View> : null}
      </View>
    );
  }
  return (
    <View style={styles.flex}>
      <AppleMaps.View
        style={styles.flex}
        cameraPosition={camera ? { coordinates: { latitude: camera.latitude, longitude: camera.longitude }, zoom: camera.zoom } : undefined}
        markers={places.map((r) => ({ id: r.id!, title: r.name ?? '', coordinates: { latitude: r.lat!, longitude: r.lng! } }))}
        onMarkerClick={(m) => setSelected(m.id ?? null)}
      />
      {chosen ? <View style={[styles.sheet, { backgroundColor: colors.background, bottom: spacing.md + insets.bottom }]}><RestaurantCard item={chosen} /></View> : null}
    </View>
  );
}
const styles = StyleSheet.create({ flex: { flex: 1 }, sheet: { position: 'absolute', left: spacing.md, right: spacing.md, bottom: spacing.xl, borderRadius: 16 } });
