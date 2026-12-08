import { AppleMaps } from 'expo-maps';
import { StyleSheet } from 'react-native';
import type { NativeMapProps } from './NativeMap';

/** iOS: Apple Maps. Kept in an .ios file so expo-maps is never loaded on Android or web. */
export function NativeMap({ points, camera, onSelect }: NativeMapProps) {
  return (
    <AppleMaps.View
      style={StyleSheet.absoluteFill}
      cameraPosition={camera ? { coordinates: { latitude: camera.latitude, longitude: camera.longitude }, zoom: camera.zoom } : undefined}
      markers={points.map((p) => ({ id: p.id, title: p.name, coordinates: { latitude: p.lat, longitude: p.lng } }))}
      onMarkerClick={(m) => onSelect(m.id ?? null)}
    />
  );
}