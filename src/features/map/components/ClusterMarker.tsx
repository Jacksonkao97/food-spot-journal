import { View } from 'react-native';
import { Marker } from 'react-native-maps';

import type { LatLng } from '@/lib/mapRegion';
import { useThemedStyles, type Theme } from '@/theme';
import { Text } from '@/ui';

export type ClusterMarkerProps = {
  coordinate: LatLng;
  count: number;
  onPress: () => void;
};

const SIZE = 44;

/** A numbered bubble standing in for several spots. Tapping it zooms in. */
export function ClusterMarker({ coordinate, count, onPress }: ClusterMarkerProps) {
  const styles = useThemedStyles(makeStyles);

  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      onPress={onPress}
      // Keep the tap from also reaching the map, which would close the preview card.
      stopPropagation
      aria-label={`${count} spots here. Zoom in to see them.`}
    >
      <View style={styles.bubble}>
        <Text variant="label" color="onPrimary">
          {count > 99 ? '99+' : count}
        </Text>
      </View>
    </Marker>
  );
}

const makeStyles = (t: Theme) =>
  ({
    bubble: {
      minWidth: SIZE,
      height: SIZE,
      paddingHorizontal: t.spacing.sm,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.primary,
      // A ring in the surface colour keeps the bubble readable over any map tile.
      borderWidth: 3,
      borderColor: t.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
  }) as const;
