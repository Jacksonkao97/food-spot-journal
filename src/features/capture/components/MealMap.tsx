import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { placeFromPoi } from '@/features/map/poi';
import { distanceM, type Coordinates } from '@/lib/geo';
import {
  fromLatLng,
  regionAround,
  STREET_DELTA,
  toLatLng,
  WORLD_REGION,
  type Region,
} from '@/lib/mapRegion';
import { mapAppearance, useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon } from '@/ui';

import type { SheetSpot } from '../addSheetSpots';

export type MealMapProps = {
  /** Where the meal was, or `null` until that is known. The pin is always in the middle. */
  location: Coordinates | null;
  /** Where to open the map while there is no location. */
  fallback: Coordinates | null;
  /** The user's own spots, to pick by tapping. */
  spots: readonly SheetSpot[];
  /** The user moved the pin; `placeName` is the store they tapped, if they did. */
  onMove: (location: Coordinates, placeName: string | null) => void;
  onSelectSpot: (spot: SheetSpot) => void;
};

/** Zooming nudges the middle of the map a little; closer than this isn't a move. */
const MIN_MOVE_M = 3;
const PIN_SIZE = 40;

/**
 * The add drawer's small map. The pin stays in the middle and the map moves under it: drag
 * the map, or tap somewhere (or a store) to bring that to the pin.
 */
export function MealMap({ location, fallback, spots, onMove, onSelectSpot }: MealMapProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const mapRef = useRef<MapView>(null);

  const [initialRegion] = useState<Region>(() => {
    const start = location ?? fallback;
    return start ? regionAround(start) : WORLD_REGION;
  });
  const region = useRef(initialRegion);
  // Apple Maps doesn't say whether a move was a gesture, so note drags too.
  const dragged = useRef(false);

  // Follow a location that didn't come from dragging this map: a GPS fix, a tap, a spot.
  const target = location ?? fallback;
  const lat = target?.lat;
  const lng = target?.lng;
  useEffect(() => {
    // Don't pull the map from under the user's finger; their pin wins once they let go.
    if (lat === undefined || lng === undefined || dragged.current) return;
    if (distanceM(fromLatLng(region.current), { lat, lng }) < MIN_MOVE_M) return;
    const delta = Math.min(region.current.longitudeDelta, STREET_DELTA);
    mapRef.current?.animateToRegion(regionAround({ lat, lng }, delta));
  }, [lat, lng]);

  return (
    <View style={styles.frame}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initialRegion}
        onPanDrag={() => {
          dragged.current = true;
        }}
        onRegionChangeComplete={(next, details) => {
          const byUser = details?.isGesture || dragged.current;
          dragged.current = false;
          region.current = next;
          if (!byUser) return;
          const centre = fromLatLng(next);
          if (location && distanceM(location, centre) < MIN_MOVE_M) return;
          onMove(centre, null);
        }}
        onPress={(e) => {
          // iOS also reports marker taps here.
          if (e.nativeEvent.action === 'marker-press') return;
          onMove(fromLatLng(e.nativeEvent.coordinate), null);
        }}
        onPoiClick={(e) => {
          const place = placeFromPoi(e);
          onMove(place.location, place.name);
        }}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        {...mapAppearance(theme)}
        aria-label="Map. Drag it to put the pin where you ate."
      >
        {spots.map((spot) => (
          <Marker
            key={spot.id}
            identifier={spot.id}
            coordinate={toLatLng(spot)}
            pinColor={theme.colors.secondary}
            stopPropagation
            onPress={() => onSelectSpot(spot)}
            aria-label={`Pick ${spot.name}`}
          />
        ))}
      </MapView>
      <View style={styles.pin} pointerEvents="none">
        <Icon name="place" size={PIN_SIZE} color={theme.colors.primary} />
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    frame: {
      height: 180,
      borderRadius: t.radius.lg,
      overflow: 'hidden',
      backgroundColor: t.colors.surfaceMuted,
    },
    map: { flex: 1 },
    pin: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
      // The icon's tip, not its middle, marks the place.
      transform: [{ translateY: -PIN_SIZE * 0.42 }],
    },
  }) as const;
