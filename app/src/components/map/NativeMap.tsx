import type { MapPoint } from '@/lib/osmMap';

export interface NativeMapProps {
  points: MapPoint[];
  camera: { latitude: number; longitude: number; zoom: number } | null;
  onSelect: (id: string | null) => void;
}

/** Only iOS has a native map (NativeMap.ios.tsx); other platforms use the OpenStreetMap page instead. */
export function NativeMap(_props: NativeMapProps) {
  return null;
}