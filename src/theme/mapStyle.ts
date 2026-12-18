import type { MapStyleElement } from 'react-native-maps';

import type { Theme } from './theme';

/**
 * Google Maps "night" styling in the app's dark palette. Android's Google Maps
 * has no dark mode of its own, so without this the map stays bright in dark mode.
 */
const darkMapStyle: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#1C1D1E' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#A9ABAF' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#101112' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#252628' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#1E2A22' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#313336' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#101112' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#46494E' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#252628' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0F1A2A' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#6F7D90' }] },
];

/**
 * Props that make a `MapView` follow the app's light or dark theme:
 * `userInterfaceStyle` for Apple Maps on iOS, `customMapStyle` for Google Maps on Android.
 */
export function mapAppearance(theme: Theme) {
  return theme.scheme === 'dark'
    ? { userInterfaceStyle: 'dark' as const, customMapStyle: darkMapStyle }
    : { userInterfaceStyle: 'light' as const, customMapStyle: [] };
}
