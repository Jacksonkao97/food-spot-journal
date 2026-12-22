import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { placeFromPoi } from '@/features/map/poi';
import type { Coordinates } from '@/lib/geo';
import { fromLatLng, regionAround, toLatLng, WORLD_REGION } from '@/lib/mapRegion';
import { mapAppearance, useTheme, useThemedStyles, type Theme } from '@/theme';
import { Text } from '@/ui';

import type { SheetSpot } from '../addSheetSpots';

export type NewSpotMapProps = {
  pin: Coordinates | null;
  /** True once the user moved the pin; until then it marks where the phone is. */
  placed: boolean;
  /** The store the pin was put on, if the user tapped one. */
  placeName: string | null;
  /** The user's own spots, shown on the map so they can pick one instead. */
  spots: readonly SheetSpot[];
  onPlace: (location: Coordinates, name: string | null) => void;
  onSelectSpot: (spotId: string) => void;
};

/**
 * The add drawer's small map for a new spot. Drag the pin, tap the map, or tap a store on it
 * to use its place and name; tapping one of your own spots picks that spot.
 */
export function NewSpotMap({
  pin,
  placed,
  placeName,
  spots,
  onPlace,
  onSelectSpot,
}: NewSpotMapProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const mapRef = useRef<MapView>(null);

  // Without the phone's location, start around the first spot in the list.
  const [start] = useState(pin ?? spots[0] ?? null);
  // The phone's location can arrive after the map has opened.
  const centred = useRef(pin !== null);
  useEffect(() => {
    if (!pin || centred.current) return;
    centred.current = true;
    if (!placed) mapRef.current?.animateToRegion(regionAround(pin));
  }, [pin, placed]);

  return (
    <View style={styles.root}>
      <View style={styles.frame}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={start ? regionAround(start) : WORLD_REGION}
          onPress={(e) => {
            // iOS also reports marker taps here.
            if (e.nativeEvent.action === 'marker-press') return;
            onPlace(fromLatLng(e.nativeEvent.coordinate), null);
          }}
          onPoiClick={(e) => {
            const place = placeFromPoi(e);
            onPlace(place.location, place.name);
          }}
          toolbarEnabled={false}
          {...mapAppearance(theme)}
          aria-label="Map. Tap to place the new spot's pin."
        >
          {spots.map((spot) => (
            <Marker
              key={spot.id}
              identifier={spot.id}
              coordinate={toLatLng(spot)}
              pinColor={theme.colors.secondary}
              stopPropagation
              onPress={() => onSelectSpot(spot.id)}
              aria-label={`Pick ${spot.name}`}
            />
          ))}
          {pin ? (
            <Marker
              identifier="new-spot"
              coordinate={toLatLng(pin)}
              draggable
              zIndex={1}
              onDragEnd={(e) => onPlace(fromLatLng(e.nativeEvent.coordinate), null)}
              pinColor={theme.colors.primary}
              title="New spot"
            />
          ) : null}
        </MapView>
      </View>
      <Text variant="labelMedium" role="status">
        {placeName ?? (pin ? (placed ? 'Pin you placed' : 'Pin at your location') : 'No pin yet')}
      </Text>
      <Text variant="caption" color="textMuted">
        {pin
          ? 'Hold and drag the pin, or tap a store or the map.'
          : 'Tap a store or the map to place the pin.'}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { gap: t.spacing.xs },
    frame: {
      height: 200,
      marginBottom: t.spacing.xs,
      borderRadius: t.radius.lg + 2,
      overflow: 'hidden',
      backgroundColor: t.colors.surfaceMuted,
    },
    map: { flex: 1 },
  }) as const;
