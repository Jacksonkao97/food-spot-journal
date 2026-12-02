import { View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import type { Coordinates } from '@/lib/geo';
import { regionAround, toLatLng } from '@/lib/mapRegion';
import { useTheme, useThemedStyles, type Theme } from '@/theme';

export type StaticMapProps = {
  /** Where the pin goes; the map centres on it at street level. */
  coordinates: Coordinates;
  /** Height in dp. The map fills its container's width. */
  height: number;
};

/**
 * A small map with one pin, as a picture: it doesn't move, screen readers skip
 * it, and taps go to whatever sits around it. Lite mode on Android draws it as a bitmap.
 */
export function StaticMap({ coordinates, height }: StaticMapProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      <MapView
        style={[styles.map, { height }]}
        region={regionAround(coordinates)}
        liteMode
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        userInterfaceStyle={theme.scheme === 'dark' ? 'dark' : 'light'}
      >
        <Marker coordinate={toLatLng(coordinates)} />
      </MapView>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    map: { backgroundColor: t.colors.surfaceMuted },
  }) as const;
