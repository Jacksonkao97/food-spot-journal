import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Marker } from 'react-native-maps';

import { useLatestSpotPhoto } from '@/features/entries/hooks/useEntries';
import { photoUri } from '@/features/photos/photoStorage';
import type { SpotSummary } from '@/features/spots/spot.schema';
import type { LatLng } from '@/lib/mapRegion';
import { useTheme, useThemedStyles, type ColorToken, type Theme } from '@/theme';
import { Icon, Text } from '@/ui';

export type SpotMarkerProps = {
  spot: SpotSummary;
  coordinate: LatLng;
  selected: boolean;
  onPress: () => void;
  'aria-label': string;
};

const SIZE = 52;
const SELECTED_SIZE = 74;

/** A small tilt per spot, from its id, so the pins look stuck on by hand. */
function tiltFor(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return (Math.abs(hash) % 11) - 5;
}

/** Ink for the pin's ring: regulars in the primary colour, top-rated ones in coral. */
function inkFor(spot: SpotSummary): ColorToken {
  if (spot.visitCount >= 3) return 'primary';
  if ((spot.averageRating ?? 0) >= 4.5) return 'secondary';
  return 'text';
}

/**
 * A spot on the map as a round photo of its latest meal, with its visit count.
 * The picked spot grows and gets a solid ring.
 */
export function SpotMarker({
  spot,
  coordinate,
  selected,
  onPress,
  'aria-label': label,
}: SpotMarkerProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data: photo } = useLatestSpotPhoto(spot.id);
  const ink = theme.colors[inkFor(spot)];
  const size = selected ? SELECTED_SIZE : SIZE;

  // Android draws custom markers as bitmaps: redraw while the photo loads or the size changes.
  const path = photo?.localPath;
  const look = `${selected}:${path ?? ''}`;
  const [settled, setSettled] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(look), 600);
    return () => clearTimeout(timer);
  }, [look]);
  const tracking = settled !== look;

  return (
    <Marker
      identifier={spot.id}
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      onPress={onPress}
      stopPropagation
      tracksViewChanges={tracking}
      zIndex={selected ? 1 : 0}
      aria-label={label}
    >
      <View style={[styles.box, { width: size + 10, height: size + 8 }]}>
        <View
          style={[
            styles.ring,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              transform: [{ rotate: `${tiltFor(spot.id)}deg` }],
            },
            selected
              ? { borderColor: theme.colors.primary, borderWidth: 3, borderStyle: 'solid' }
              : { borderColor: ink },
          ]}
        >
          {path ? (
            <Image
              source={{ uri: photoUri(path) }}
              style={{ width: size - 12, height: size - 12, borderRadius: (size - 12) / 2 }}
              contentFit="cover"
            />
          ) : (
            <Icon name="restaurant" size={selected ? 28 : 20} color={ink} />
          )}
        </View>
        {selected ? null : (
          <View style={[styles.count, { backgroundColor: ink }]}>
            <Text variant="labelSmall" color="onPrimary" tabular>
              ×{spot.visitCount}
            </Text>
          </View>
        )}
      </View>
    </Marker>
  );
}

const makeStyles = (t: Theme) =>
  ({
    box: { alignItems: 'center', justifyContent: 'center' },
    ring: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.surface,
      borderWidth: 2,
      borderStyle: 'dashed',
    },
    count: {
      position: 'absolute',
      right: 0,
      bottom: 0,
      minWidth: 24,
      height: 20,
      paddingHorizontal: 5,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: t.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
  }) as const;
