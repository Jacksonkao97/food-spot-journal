import type { MapStyleElement } from 'react-native-maps';

import type { Theme } from './theme';

/**
 * Google Maps "night" styling in the app's dark palette. Android's Google Maps
 * has no dark mode of its own, so without this the map stays bright in dark mode.
 */
const darkMapStyle: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#1F1A17' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#B5A89F' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#14100E' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#2B2420' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#22281F' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#3D342E' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#14100E' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#5A4A40' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#2B2420' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0E1A22' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#6B7F8C' }] },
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
