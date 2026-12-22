import type { PoiClickEvent } from 'react-native-maps';

import type { Coordinates } from '@/lib/geo';
import { fromLatLng } from '@/lib/mapRegion';

/** A store or other place labelled on the map, from `onPoiClick` (Google Maps only). */
export function placeFromPoi({ nativeEvent }: PoiClickEvent): {
  location: Coordinates;
  name: string | null;
} {
  // Google breaks long labels over several lines.
  const name = nativeEvent.name.replace(/\s+/g, ' ').trim();
  return { location: fromLatLng(nativeEvent.coordinate), name: name || null };
}
